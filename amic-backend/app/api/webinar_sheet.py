import io
import os
import re
import textwrap

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from reportlab.lib import colors
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from app.database.database import get_db
from app.models.webinar import Webinar
from app.models.administrator import Administrator
from app.api.deps import get_current_admin


router = APIRouter(
    prefix="/api/webinars",
    tags=["webinars"],
)


# ============================================================
# IDENTITÉ VISUELLE AMIC
# ============================================================

AMIC_RED = HexColor("#DD001F")
AMIC_DARK = HexColor("#101828")
AMIC_NAVY = HexColor("#0B2345")
AMIC_TEXT = HexColor("#25252D")
AMIC_GRAY = HexColor("#667085")

AMIC_BACKGROUND = HexColor("#F3F4F6")
AMIC_CARD = HexColor("#FFFFFF")
AMIC_BORDER = HexColor("#E4E7EC")

AMIC_WHITE = colors.white


PAGE_WIDTH, PAGE_HEIGHT = A4

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AMIC_LOGO_PATH = os.path.join(BASE_DIR, "assets", "amic-logo.png")


# ============================================================
# UTILITAIRES TEXTE
# ============================================================

def _clean_text(value):
    if value is None:
        return ""
    return " ".join(str(value).strip().split())


def _safe_filename(value):
    value = _clean_text(value)
    value = re.sub(r"[^\w\s-]", "", value, flags=re.UNICODE)
    value = re.sub(r"\s+", "-", value)
    return value[:60] or "webinaire"


def _format_date(value):
    if not value:
        return "—"

    months = {
        1: "janvier", 2: "février", 3: "mars", 4: "avril",
        5: "mai", 6: "juin", 7: "juillet", 8: "août",
        9: "septembre", 10: "octobre", 11: "novembre", 12: "décembre",
    }

    return f"{value.day:02d} {months[value.month]} {value.year}"


def _format_time(value):
    if not value:
        return "—"
    return value.strftime("%H:%M")


def _initials(name):
    parts = _clean_text(name).split()
    if not parts:
        return "?"
    if len(parts) == 1:
        return parts[0][0].upper()
    return (parts[0][0] + parts[1][0]).upper()


# ------------------------------------------------------------
# Wrapping mesuré par largeur réelle (points), pas par nombre
# de caractères — évite tout débordement quel que soit le texte.
# ------------------------------------------------------------

def _wrap_by_width(c, text, font_name, font_size, max_width_pt, max_lines=None):
    text = _clean_text(text)
    if not text:
        return []

    words = text.split()
    lines = []
    current = ""

    for word in words:
        candidate = f"{current} {word}".strip()
        if c.stringWidth(candidate, font_name, font_size) <= max_width_pt:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word

    if current:
        lines.append(current)

    if max_lines and len(lines) > max_lines:
        lines = lines[:max_lines]
        last = lines[-1]

        while (
            c.stringWidth(last + "…", font_name, font_size) > max_width_pt
            and len(last) > 1
        ):
            last = last[:-1].rstrip()

        lines[-1] = last + "…"

    return lines


# ============================================================
# RÉSOLUTION DES FICHIERS
# ============================================================

def _resolve_file_path(file_path):
    if not file_path:
        return None

    original_path = str(file_path).strip()
    relative_path = original_path.lstrip("/")

    possible_paths = [
        original_path,
        relative_path,
        os.path.join(os.getcwd(), relative_path),
        os.path.join("/app", relative_path),
    ]

    seen = set()

    for path in possible_paths:
        path = os.path.normpath(path)
        if path in seen:
            continue
        seen.add(path)
        if os.path.isfile(path):
            return path

    return None


def _find_speaker_photo(speaker):
    return _resolve_file_path(getattr(speaker, "photo", None))


# ============================================================
# DÉCOR DU FOND
# ============================================================

def _draw_background_design(c):
    c.setFillColor(AMIC_BACKGROUND)
    c.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, fill=1, stroke=0)

    c.setFillColor(AMIC_RED)
    c.rect(0, 0, 2.5 * mm, PAGE_HEIGHT, fill=1, stroke=0)

    c.setFillColor(HexColor("#E7E9ED"))
    c.circle(PAGE_WIDTH + 8 * mm, PAGE_HEIGHT - 18 * mm, 34 * mm, fill=1, stroke=0)

    c.setFillColor(HexColor("#E9EBEF"))
    c.circle(PAGE_WIDTH - 3 * mm, 18 * mm, 22 * mm, fill=1, stroke=0)


# ============================================================
# PHOTO CIRCULAIRE / AVATAR
# ============================================================

def _draw_circular_photo(c, image_path, center_x, center_y, radius):
    if not image_path:
        return False

    try:
        image = ImageReader(image_path)
        image_width, image_height = image.getSize()

        if image_width <= 0 or image_height <= 0:
            return False

        diameter = radius * 2
        scale = max(diameter / image_width, diameter / image_height)
        draw_width = image_width * scale
        draw_height = image_height * scale
        draw_x = center_x - draw_width / 2
        draw_y = center_y - draw_height / 2

        c.saveState()
        clip = c.beginPath()
        clip.circle(center_x, center_y, radius)
        c.clipPath(clip, stroke=0, fill=0)
        c.drawImage(
            image, draw_x, draw_y, width=draw_width, height=draw_height,
            preserveAspectRatio=True, mask="auto",
        )
        c.restoreState()

        c.setStrokeColor(AMIC_RED)
        c.setLineWidth(1.1)
        c.circle(center_x, center_y, radius, fill=0, stroke=1)

        return True

    except Exception as error:
        print("Erreur affichage photo intervenant :", error)
        return False


def _draw_avatar(c, name, center_x, center_y, radius):
    c.setFillColor(AMIC_RED)
    c.circle(center_x, center_y, radius, fill=1, stroke=0)

    c.setFillColor(AMIC_WHITE)
    c.setFont("Helvetica-Bold", 17)
    c.drawCentredString(center_x, center_y - 6, _initials(name))


# ============================================================
# HEADER
# ============================================================

def _draw_header(c):
    margin = 0 * mm
    margin_left = 18 * mm
    logo_width = 60 * mm
    logo_height = 19 * mm
    top_y = PAGE_HEIGHT - margin

    if os.path.isfile(AMIC_LOGO_PATH):
        try:
            logo = ImageReader(AMIC_LOGO_PATH)
            c.drawImage(
                logo, margin_left, top_y - logo_height,
                width=logo_width, height=logo_height,
                preserveAspectRatio=True, mask="auto",
            )
        except Exception as error:
            print("Erreur logo AMIC :", error)

# ============================================================
# BANDEAU TITRE
# ============================================================

def _draw_title_banner(c, webinar):
    margin = 18 * mm
    x = margin
    y = PAGE_HEIGHT - 58 * mm
    width = PAGE_WIDTH - 2 * margin
    height = 34 * mm

    c.setFillColor(HexColor("#D7DBE1"))
    c.roundRect(x + 1.4 * mm, y - 1.4 * mm, width, height, 5 * mm, fill=1, stroke=0)

    c.setFillColor(AMIC_RED)
    c.roundRect(x, y, width, height, 5 * mm, fill=1, stroke=0)

    c.setFillColor(AMIC_WHITE)
    c.roundRect(x + 7 * mm, y + height - 8.5 * mm, 16 * mm, 1.1 * mm, 0.5 * mm, fill=1, stroke=0)

    c.setFont("Helvetica-Bold", 7.2)
    c.drawString(x + 7 * mm, y + height - 6.5 * mm, "WEBINAIRE")

    title = _clean_text(webinar.title)
    title_max_width = width - 14 * mm
    title_lines = _wrap_by_width(c, title, "Helvetica-Bold", 15.5, title_max_width, max_lines=2)

    c.setFont("Helvetica-Bold", 15.5)
    title_y = y + height - 15.5 * mm

    for index, line in enumerate(title_lines):
        c.drawString(x + 7 * mm, title_y - index * 6.8 * mm, line)

    subtitle = _clean_text(webinar.subtitle)
    if subtitle:
        c.setFont("Helvetica-Oblique", 6.8)
        subtitle_lines = _wrap_by_width(
            c, subtitle, "Helvetica-Oblique", 6.8, title_max_width, max_lines=1
        )
        if subtitle_lines:
            c.drawString(x + 7 * mm, y + 4 * mm, subtitle_lines[0])

    return y


# ============================================================
# CARTES D'INFORMATIONS
# ============================================================

def _draw_information_cards(c, webinar, title_y):
    margin = 18 * mm
    gap = 4 * mm
    total_width = PAGE_WIDTH - 2 * margin
    card_width = (total_width - 2 * gap) / 3
    card_height = 17 * mm
    y = title_y - 24 * mm

    values = [
        ("DATE", _format_date(webinar.start_datetime)),
        (
            "HORAIRE",
            f"{_format_time(webinar.start_datetime)} – {_format_time(webinar.end_datetime)}"
            if webinar.end_datetime else _format_time(webinar.start_datetime),
        ),
        ("PLATEFORME", _clean_text(webinar.platform) or "En ligne"),
    ]

    for index, (label, value) in enumerate(values):
        x = margin + index * (card_width + gap)

        c.setFillColor(AMIC_CARD)
        c.setStrokeColor(AMIC_BORDER)
        c.setLineWidth(0.5)
        c.roundRect(x, y, card_width, card_height, 3 * mm, fill=1, stroke=1)

        c.setFillColor(AMIC_RED)
        c.setFont("Helvetica-Bold", 6.3)
        c.drawString(x + 4 * mm, y + 11 * mm, label)

        c.setFillColor(AMIC_DARK)
        c.setFont("Helvetica-Bold", 8.8)
        value_lines = _wrap_by_width(
            c, value, "Helvetica-Bold", 8.8, card_width - 8 * mm, max_lines=1
        )
        if value_lines:
            c.drawString(x + 4 * mm, y + 5 * mm, value_lines[0])

    return y


# ============================================================
# TITRE DE SECTION
# ============================================================

def _draw_section_title(c, title, x, y, width):
    c.setFillColor(AMIC_RED)
    c.roundRect(x, y - 2 * mm, 2.4 * mm, 7 * mm, 1 * mm, fill=1, stroke=0)

    c.setFillColor(AMIC_DARK)
    c.setFont("Helvetica-Bold", 10.5)
    c.drawString(x + 5 * mm, y, title)

    c.setStrokeColor(AMIC_BORDER)
    c.setLineWidth(0.5)
    c.line(x + 5 * mm, y - 3 * mm, x + width, y - 3 * mm)


# ============================================================
# AGENDA
# ============================================================

def _draw_agenda(c, agenda, x, y, width):
    _draw_section_title(c, "AGENDA", x, y, width)
    current_y = y - 11 * mm

    if not agenda:
        c.setFillColor(AMIC_GRAY)
        c.setFont("Helvetica", 7.5)
        c.drawString(x, current_y, "Aucun élément d'agenda.")
        return current_y

    text_width = width - 11 * mm

    for index, item in enumerate(agenda[:6]):
        item = _clean_text(item)
        if not item:
            continue

        circle_x = x + 4 * mm
        circle_y = current_y + 1 * mm

        c.setFillColor(AMIC_RED)
        c.circle(circle_x, circle_y, 3.3 * mm, fill=1, stroke=0)

        c.setFillColor(AMIC_WHITE)
        c.setFont("Helvetica-Bold", 6)
        c.drawCentredString(circle_x, circle_y - 2, f"{index + 1:02d}")

        c.setFillColor(AMIC_TEXT)
        c.setFont("Helvetica", 7.4)
        lines = _wrap_by_width(c, item, "Helvetica", 7.4, text_width, max_lines=2)

        for line_index, line in enumerate(lines):
            c.drawString(x + 11 * mm, current_y - line_index * 3.8 * mm, line)

        current_y -= max(1, len(lines)) * 3.8 * mm
        current_y -= 2.7 * mm

    return current_y


# ============================================================
# INTERVENANTS — liste verticale, une carte pleine largeur
# ============================================================

def _draw_speakers(c, speakers, x, y, width):
    _draw_section_title(c, "INTERVENANTS", x, y, width)
    current_y = y - 12 * mm

    if not speakers:
        c.setFillColor(AMIC_GRAY)
        c.setFont("Helvetica", 7.5)
        c.drawString(x, current_y, "Aucun intervenant renseigné.")
        return current_y

    speakers = sorted(
        speakers,
        key=lambda speaker: (getattr(speaker, "display_order", 0) or 0),
    )[:3]

    card_height = 30 * mm
    card_gap = 4 * mm
    photo_radius = 10 * mm
    photo_margin = 6 * mm
    text_x_offset = photo_margin + photo_radius * 2 + 6 * mm
    text_width = width - text_x_offset - 6 * mm

    for speaker in speakers:
        card_y = current_y - card_height

        c.setFillColor(AMIC_CARD)
        c.setStrokeColor(AMIC_BORDER)
        c.setLineWidth(0.5)
        c.roundRect(x, card_y, width, card_height, 3.5 * mm, fill=1, stroke=1)

        full_name = _clean_text(getattr(speaker, "full_name", ""))
        title = _clean_text(getattr(speaker, "title", ""))
        organization = _clean_text(getattr(speaker, "organization", ""))
        bio = _clean_text(getattr(speaker, "bio", ""))

        photo_x = x + photo_margin + photo_radius
        photo_y = card_y + card_height / 2

        photo_path = _find_speaker_photo(speaker)
        displayed = False

        if photo_path:
            displayed = _draw_circular_photo(c, photo_path, photo_x, photo_y, photo_radius)

        if not displayed:
            _draw_avatar(c, full_name, photo_x, photo_y, photo_radius)

        text_x = x + text_x_offset
        text_top = card_y + card_height - 7 * mm

        c.setFillColor(AMIC_DARK)
        c.setFont("Helvetica-Bold", 9)
        name_lines = _wrap_by_width(c, full_name, "Helvetica-Bold", 9, text_width, max_lines=1)
        if name_lines:
            c.drawString(text_x, text_top, name_lines[0])

        extra = " — ".join(filter(None, [title, organization]))
        extra_bottom = text_top

        if extra:
            c.setFillColor(AMIC_RED)
            c.setFont("Helvetica-Bold", 6.8)
            extra_lines = _wrap_by_width(
                c, extra, "Helvetica-Bold", 6.8, text_width, max_lines=1
            )
            extra_y = text_top - 5 * mm
            if extra_lines:
                c.drawString(text_x, extra_y, extra_lines[0])
            extra_bottom = extra_y

        if bio:
            c.setFillColor(AMIC_GRAY)
            c.setFont("Helvetica", 6.4)
            bio_lines = _wrap_by_width(
                c, bio, "Helvetica", 6.4, text_width, max_lines=3
            )
            bio_y = extra_bottom - 5.5 * mm

            for bio_index, line in enumerate(bio_lines):
                c.drawString(text_x, bio_y - bio_index * 3 * mm, line)

        current_y -= card_height + card_gap

    return current_y


# ============================================================
# THÈMES / OBJECTIFS
# ============================================================

def _draw_bullet_section(c, title, items, x, y, width):
    _draw_section_title(c, title, x, y, width)
    current_y = y - 10 * mm

    if not items:
        c.setFillColor(AMIC_GRAY)
        c.setFont("Helvetica", 7.5)
        c.drawString(x, current_y, "Aucune information.")
        return current_y

    text_width = width - 6 * mm

    for item in items[:5]:
        item = _clean_text(item)
        if not item:
            continue

        c.setFillColor(AMIC_RED)
        c.circle(x + 1.5 * mm, current_y + 1 * mm, 1.1 * mm, fill=1, stroke=0)

        c.setFillColor(AMIC_TEXT)
        c.setFont("Helvetica", 7.3)
        lines = _wrap_by_width(c, item, "Helvetica", 7.3, text_width, max_lines=2)

        for line_index, line in enumerate(lines):
            c.drawString(x + 6 * mm, current_y - line_index * 3.6 * mm, line)

        current_y -= max(1, len(lines)) * 3.6 * mm
        current_y -= 2 * mm

    return current_y


# ============================================================
# BLOC INSCRIPTION — uniquement le lien, pas de QR, pas de meet
# ============================================================

def _draw_registration_footer(c, webinar):
    margin = 18 * mm
    x = margin
    y = 12 * mm
    width = PAGE_WIDTH - 2 * margin
    height = 28 * mm

    c.setFillColor(AMIC_CARD)
    c.setStrokeColor(AMIC_BORDER)
    c.setLineWidth(0.6)
    c.roundRect(x, y, width, height, 5 * mm, fill=1, stroke=1)

    c.setFillColor(AMIC_RED)
    c.roundRect(x, y + height - 10 * mm, width, 10 * mm, 5 * mm, fill=1, stroke=0)
    c.rect(x, y + height - 10 * mm, width, 5 * mm, fill=1, stroke=0)

    c.setFillColor(AMIC_WHITE)
    c.setFont("Helvetica-Bold", 10)
    c.drawString(x + 8 * mm, y + height - 7 * mm, "INSCRIPTION")

    registration_url = (
        f"{os.environ.get('PUBLIC_APP_URL', 'https://app.amic.org.ma').rstrip('/')}/inscription/webinaire/"
        f"{webinar.public_token}"
    )

    text_x = x + 8 * mm
    text_width = width - 16 * mm

    c.setFillColor(AMIC_DARK)
    c.setFont("Helvetica", 9)
    url_lines = _wrap_by_width(c, registration_url, "Helvetica", 9, text_width, max_lines=1)
    url_y = y + 14 * mm

    if url_lines:
        c.drawString(text_x, url_y, url_lines[0])
        c.linkURL(
            registration_url,
            (text_x, url_y - 1.5 * mm, x + width - 8 * mm, url_y + 4.5 * mm),
            relative=0,
        )

    if webinar.contact:
        c.setFillColor(AMIC_GRAY)
        c.setFont("Helvetica", 6.5)
        contact_lines = _wrap_by_width(
            c, f"Contact : {_clean_text(webinar.contact)}",
            "Helvetica", 6.5, text_width, max_lines=1,
        )
        if contact_lines:
            c.drawString(text_x, y + 6 * mm, contact_lines[0])


# ============================================================
# FICHE WEBINAIRE
# ============================================================

def build_webinar_sheet_pdf(webinar):
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    c.setTitle(_clean_text(webinar.title))

    _draw_background_design(c)
    _draw_header(c)

    title_y = _draw_title_banner(c, webinar)
    info_y = _draw_information_cards(c, webinar, title_y)

    margin = 18 * mm
    gap = 8 * mm
    available_width = PAGE_WIDTH - 2 * margin - gap

    left_width = available_width * 0.52
    right_width = available_width - left_width

    left_x = margin
    right_x = left_x + left_width + gap

    content_y = info_y - 9 * mm

    agenda_bottom = _draw_agenda(c, webinar.agenda, left_x, content_y, left_width)
    speakers_bottom = _draw_speakers(c, webinar.speakers, right_x, content_y, right_width)

    description = _clean_text(webinar.description)

    if description:
        description_y = min(agenda_bottom, content_y - 55 * mm) - 4 * mm

        if description_y > 120 * mm:
            _draw_section_title(c, "À PROPOS DU WEBINAIRE", left_x, description_y, left_width)

            desc_width = left_width - 2 * mm
            desc_lines = _wrap_by_width(
                c, description, "Helvetica", 6.8, desc_width, max_lines=4
            )

            c.setFillColor(AMIC_TEXT)
            c.setFont("Helvetica", 6.8)
            text_y = description_y - 10 * mm

            for index, line in enumerate(desc_lines):
                c.drawString(left_x, text_y - index * 3.4 * mm, line)

    lower_y = min(101 * mm, agenda_bottom, speakers_bottom) - 3 * mm

    if lower_y < 46 * mm:
        lower_y = 46 * mm

    _draw_bullet_section(c, "THÈMES CLÉS", webinar.key_topics, left_x, lower_y, left_width)
    _draw_bullet_section(c, "OBJECTIFS", webinar.objectives, right_x, lower_y, right_width)

    _draw_registration_footer(c, webinar)

    c.showPage()
    c.save()
    buffer.seek(0)

    filename = f"fiche-webinaire-{webinar.id}-{_safe_filename(webinar.title)}.pdf"
    return buffer, filename


# ============================================================
# ROUTE DOWNLOAD
# ============================================================

@router.get("/{webinar_id}/fiche.pdf")
def generate_webinar_sheet(
    webinar_id: int,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    webinar = db.query(Webinar).filter(Webinar.id == webinar_id).first()

    if not webinar:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Webinaire introuvable",
        )

    buffer, filename = build_webinar_sheet_pdf(webinar)

    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )