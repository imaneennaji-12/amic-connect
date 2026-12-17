import io
import os
import re
import textwrap

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, white, black
from reportlab.lib.utils import ImageReader

from pydantic import BaseModel

from app.database.database import get_db
from app.models.event import Event
from app.models.administrator import Administrator
from app.models.activity import ActivityStatus
from app.schemas.event import EventOut
from app.api.deps import get_current_admin


router = APIRouter(
    prefix="/api/events",
    tags=["events"],
)


# ============================================================
# IDENTITÉ VISUELLE AMIC
# ============================================================

AMIC_RED = HexColor("#DD001F")
AMIC_DARK = HexColor("#071A35")
AMIC_NAVY = HexColor("#0B2345")
AMIC_BLACK = HexColor("#25252D")
AMIC_GRAY = HexColor("#667085")
AMIC_LIGHT = HexColor("#F5F5F5")
AMIC_WHITE = white

TEXT_WHITE = white
TEXT_LIGHT = HexColor("#E4E7EC")
TEXT_MUTED_ON_DARK = HexColor("#D0D5DD")

BASE_DIR = os.path.dirname(
    os.path.dirname(
        os.path.abspath(__file__)
    )
)

AMIC_LOGO_PATH = os.path.join(
    BASE_DIR,
    "assets",
    "amic-logo.png",
)


# ============================================================
# FORMAT DE L'AFFICHE
# ============================================================

POSTER_WIDTH = 1024
POSTER_HEIGHT = 549


# ============================================================
# QR CODE
# ============================================================

try:
    import qrcode

    QRCODE_AVAILABLE = True

except ImportError:
    QRCODE_AVAILABLE = False


def _build_qr_image(url: str) -> io.BytesIO:
    """
    Génère le QR code d'inscription.
    """

    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_H,
        box_size=8,
        border=2,
    )

    qr.add_data(url)
    qr.make(fit=True)

    img = qr.make_image(
        fill_color="#101828",
        back_color="white",
    )

    buffer = io.BytesIO()

    img.save(
        buffer,
        format="PNG",
    )

    buffer.seek(0)

    return buffer


# ============================================================
# UTILITAIRES
# ============================================================

def _clean_text(value) -> str:
    if value is None:
        return ""

    return " ".join(
        str(value).strip().split()
    )


def _safe_filename(value: str) -> str:
    value = _clean_text(value)

    value = re.sub(
        r"[^\w\s-]",
        "",
        value,
        flags=re.UNICODE,
    )

    value = re.sub(
        r"\s+",
        "-",
        value,
    )

    return value[:50] or "evenement"


# ============================================================
# RECHERCHE DE L'IMAGE
# ============================================================

def _find_event_image(event):
    """
    Retrouve l'image de l'événement.
    """

    if not event.image:
        return None

    original_path = str(event.image)

    possible_paths = [
        original_path,
        original_path.lstrip("/"),
        f"/app/{original_path.lstrip('/')}",
    ]

    for path in possible_paths:
        if os.path.exists(path):
            return path

    return None


# ============================================================
# IMAGE COVER
# ============================================================

def _draw_cover_image(
    c,
    image_path: str,
    x: float,
    y: float,
    width: float,
    height: float,
):
    """
    Dessine l'image en mode COVER sans déformation.
    """

    try:
        image = ImageReader(image_path)

        image_width, image_height = image.getSize()

        if image_width <= 0 or image_height <= 0:
            return

        scale = max(
            width / image_width,
            height / image_height,
        )

        draw_width = image_width * scale
        draw_height = image_height * scale

        draw_x = (
            x
            + (width - draw_width) / 2
        )

        draw_y = (
            y
            + (height - draw_height) / 2
        )

        c.saveState()

        path = c.beginPath()

        path.rect(
            x,
            y,
            width,
            height,
        )

        c.clipPath(
            path,
            stroke=0,
            fill=0,
        )

        c.drawImage(
            image,
            draw_x,
            draw_y,
            width=draw_width,
            height=draw_height,
            preserveAspectRatio=True,
            mask="auto",
        )

        c.restoreState()

    except Exception:
        pass


# ============================================================
# IMAGE ÉVÉNEMENT STYLISÉE À DROITE
# ============================================================

def _draw_stylized_event_image(
    c,
    image_path: str | None,
    center_x: float,
    center_y: float,
    width: float,
    height: float,
    angle: float = -3,
):
    """
    Image événementielle à droite.

    Style simple et propre :
    - pas d'ombre noire
    - petit décalage rouge AMIC
    - cadre blanc
    - coins arrondis
    - légère rotation
    """

    if not image_path:
        return

    try:
        image = ImageReader(image_path)

        image_width, image_height = image.getSize()

        if image_width <= 0 or image_height <= 0:
            return

        c.saveState()

        # ----------------------------------------------------
        # Position
        # ----------------------------------------------------

        c.translate(
            center_x,
            center_y,
        )

        c.rotate(angle)

        # ----------------------------------------------------
        # Petit décalage rouge AMIC
        # ----------------------------------------------------

        c.setFillColor(AMIC_RED)
        c.setFillAlpha(1)

        c.roundRect(
            -width / 2 - 5,
            -height / 2 - 5,
            width,
            height,
            18,
            fill=1,
            stroke=0,
        )

        # ----------------------------------------------------
        # Cadre blanc
        # ----------------------------------------------------

        border = 7

        c.setFillColor(
            TEXT_WHITE
        )

        c.roundRect(
            -width / 2,
            -height / 2,
            width,
            height,
            18,
            fill=1,
            stroke=0,
        )

        # ----------------------------------------------------
        # Image
        # ----------------------------------------------------

        inner_x = -width / 2 + border
        inner_y = -height / 2 + border

        inner_width = width - border * 2
        inner_height = height - border * 2

        scale = max(
            inner_width / image_width,
            inner_height / image_height,
        )

        draw_width = image_width * scale
        draw_height = image_height * scale

        draw_x = (
            inner_x
            + (inner_width - draw_width) / 2
        )

        draw_y = (
            inner_y
            + (inner_height - draw_height) / 2
        )

        path = c.beginPath()

        path.roundRect(
            inner_x,
            inner_y,
            inner_width,
            inner_height,
            12,
        )

        c.clipPath(
            path,
            stroke=0,
            fill=0,
        )

        c.drawImage(
            image,
            draw_x,
            draw_y,
            width=draw_width,
            height=draw_height,
            preserveAspectRatio=True,
            mask="auto",
        )

        c.restoreState()

    except Exception:
        pass


# ============================================================
# TITRE
# ============================================================

def _draw_event_title(
    c,
    title: str,
    x: float,
    y: float,
    width: float,
    max_lines: int = 2,
):
    """
    Titre principal AMIC :
    - plus grand
    - très gras
    - blanc
    - avec une légère ombre pour rester lisible
      même sur une photographie claire
    """

    title = _clean_text(title)

    if not title:
        title = "ÉVÉNEMENT"

    font_name = "Helvetica-Bold"

    # Taille principale plus grande.
    font_size = 44

    words = title.split()

    lines = []
    current = ""

    for word in words:

        candidate = (
            f"{current} {word}"
        ).strip()

        if c.stringWidth(
            candidate,
            font_name,
            font_size,
        ) <= width:

            current = candidate

        else:

            if current:
                lines.append(current)

            current = word

    if current:
        lines.append(current)

    # Maximum 2 lignes.
    if len(lines) > max_lines:

        lines = lines[:max_lines - 1] + [
            " ".join(
                lines[max_lines - 1:]
            )
        ]

    # Taille selon le nombre de lignes.
    if len(lines) == 1:
        font_size = 46
    else:
        font_size = 42

    # Réduction automatique si le titre est trop long.
    while (
        font_size > 28
        and any(
            c.stringWidth(
                line,
                font_name,
                font_size,
            ) > width
            for line in lines
        )
    ):
        font_size -= 1

    line_height = font_size * 1.08

    c.saveState()

    c.setFont(
        font_name,
        font_size,
    )

    for index, line in enumerate(lines):

        line_y = (
            y
            - index * line_height
        )

        # Petite ombre noire pour garder
        # une excellente lisibilité sur la photo.
        c.setFillColor(
            black
        )

        c.setFillAlpha(
            0.55
        )

        c.drawString(
            x + 2,
            line_y - 2,
            line,
        )

        # Texte principal blanc.
        c.setFillColor(
            TEXT_WHITE
        )

        c.setFillAlpha(1)

        c.drawString(
            x,
            line_y,
            line,
        )

    c.restoreState()

    return (
        y
        - len(lines) * line_height
    )


# ============================================================
# DESCRIPTION
# ============================================================

def _draw_short_description(
    c,
    description: str,
    x: float,
    y: float,
    width: float,
):
    """
    Description très lisible :
    - blanc
    - gras
    - taille augmentée
    - légère ombre
    - petit fond sombre transparent pour
      garantir la lisibilité sur la photo
    """

    description = _clean_text(
        description
    )

    if not description:
        return y

    if len(description) > 180:
        description = (
            description[:177]
            + "..."
        )

    font_name = "Helvetica-Bold"
    font_size = 12

    words = description.split()

    lines = []
    current = ""

    for word in words:

        candidate = (
            f"{current} {word}"
        ).strip()

        if c.stringWidth(
            candidate,
            font_name,
            font_size,
        ) <= width:

            current = candidate

        else:

            if current:
                lines.append(current)

            current = word

    if current:
        lines.append(current)

    lines = lines[:3]

    line_height = 17
    background_height = (
        len(lines) * line_height + 18
    )

    # Fond sombre local derrière la description.
    c.saveState()

    c.setFillColor(
        AMIC_DARK
    )

    c.setFillAlpha(
        0.55
    )

    c.roundRect(
        x - 10,
        y - background_height + 5,
        width + 20,
        background_height,
        10,
        fill=1,
        stroke=0,
    )

    c.restoreState()

    c.saveState()

    c.setFont(
        font_name,
        font_size,
    )

    for index, line in enumerate(lines):

        line_y = (
            y
            - index * line_height
        )

        # Ombre noire.
        c.setFillColor(
            black
        )

        c.setFillAlpha(
            0.60
        )

        c.drawString(
            x + 1.5,
            line_y - 1.5,
            line,
        )

        # Texte blanc bien net.
        c.setFillColor(
            TEXT_WHITE
        )

        c.setFillAlpha(1)

        c.drawString(
            x,
            line_y,
            line,
        )

    c.restoreState()

    return (
        y
        - len(lines) * line_height
        - 8
    )


# ============================================================
# INFORMATIONS DATE / HEURE / LIEU
# ============================================================

def _draw_info_block(
    c,
    label: str,
    value: str,
    x: float,
    y: float,
    width: float,
):
    """
    Bloc inférieur :
    LABEL en rouge
    INFORMATION en blanc
    """

    c.saveState()

    # Fond sombre transparent.
    c.setFillColor(
        AMIC_DARK
    )

    c.setFillAlpha(
        0.78
    )

    c.roundRect(
        x,
        y,
        width,
        58,
        9,
        fill=1,
        stroke=0,
    )

    c.restoreState()

    # --------------------------------------------------------
    # LABEL ROUGE
    # --------------------------------------------------------

    c.setFillColor(
        AMIC_RED
    )

    c.setFont(
        "Helvetica-Bold",
        9,
    )

    c.drawString(
        x + 14,
        y + 39,
        label.upper(),
    )

    # --------------------------------------------------------
    # INFORMATION BLANCHE
    # --------------------------------------------------------

    value = _clean_text(
        value
    )

    if len(value) > 32:
        value = (
            value[:29]
            + "..."
        )

    c.setFillColor(
        TEXT_WHITE
    )

    c.setFont(
        "Helvetica-Bold",
        14,
    )

    c.drawString(
        x + 14,
        y + 17,
        value,
    )


# ============================================================
# INTERVENANTS
# ============================================================

def _draw_speakers(
    c,
    speakers,
    x: float,
    y: float,
    width: float,
):
    """
    Affichage simple et propre des intervenants.
    """

    if not speakers:
        return

    speakers = list(
        speakers
    )[:3]

    # --------------------------------------------------------
    # LABEL
    # --------------------------------------------------------

    c.setFillColor(
        AMIC_RED
    )

    c.setFont(
        "Helvetica-Bold",
        9,
    )

    c.drawString(
        x,
        y + 25,
        "INTERVENANTS",
    )

    column_width = (
        width
        / max(len(speakers), 1)
    )

    for index, speaker in enumerate(
        speakers
    ):

        full_name = _clean_text(
            getattr(
                speaker,
                "full_name",
                "",
            )
        )

        title = _clean_text(
            getattr(
                speaker,
                "title",
                "",
            )
        )

        organization = _clean_text(
            getattr(
                speaker,
                "organization",
                "",
            )
        )

        if not full_name:
            continue

        item_x = (
            x
            + index * column_width
        )

        # ----------------------------------------------------
        # Barre rouge
        # ----------------------------------------------------

        c.setFillColor(
            AMIC_RED
        )

        c.roundRect(
            item_x,
            y - 1,
            3,
            30,
            1.5,
            fill=1,
            stroke=0,
        )

        # ----------------------------------------------------
        # NOM
        # ----------------------------------------------------

        name = (
            full_name
            if len(full_name) <= 22
            else full_name[:19] + "..."
        )

        c.setFillColor(
            TEXT_WHITE
        )

        c.setFont(
            "Helvetica-Bold",
            10,
        )

        c.drawString(
            item_x + 10,
            y + 13,
            name,
        )

        # ----------------------------------------------------
        # FONCTION / ORGANISATION
        # ----------------------------------------------------

        extra = " — ".join(
            filter(
                None,
                [
                    title,
                    organization,
                ],
            )
        )

        if extra:

            if len(extra) > 25:
                extra = (
                    extra[:22]
                    + "..."
                )

            c.setFillColor(
                TEXT_MUTED_ON_DARK
            )

            c.setFont(
                "Helvetica",
                7.5,
            )

            c.drawString(
                item_x + 10,
                y + 2,
                extra,
            )


# ============================================================
# QR CODE
# ============================================================

def _draw_qr(
    c,
    url: str,
    x: float,
    y: float,
    size: float,
):
    """
    QR code avec cadre blanc et texte d'inscription.
    """

    if not QRCODE_AVAILABLE:
        return

    try:

        qr_buffer = _build_qr_image(
            url
        )

        qr_image = ImageReader(
            qr_buffer
        )

        padding = 12
        label_height = 34

        box_x = (
            x
            - padding
        )

        box_y = (
            y
            - label_height
        )

        box_width = (
            size
            + padding * 2
        )

        box_height = (
            size
            + label_height
            + padding
        )

        # ----------------------------------------------------
        # Cadre blanc
        # ----------------------------------------------------

        c.setFillColor(
            AMIC_WHITE
        )

        c.roundRect(
            box_x,
            box_y,
            box_width,
            box_height,
            9,
            fill=1,
            stroke=0,
        )

        # ----------------------------------------------------
        # QR
        # ----------------------------------------------------

        c.drawImage(
            qr_image,
            x,
            y,
            width=size,
            height=size,
            preserveAspectRatio=True,
            mask="auto",
        )

        # ----------------------------------------------------
        # Texte
        # ----------------------------------------------------

        c.setFillColor(
            AMIC_DARK
        )

        c.setFont(
            "Helvetica-Bold",
            8,
        )

        c.drawCentredString(
            x + size / 2,
            y - 14,
            "SCANNEZ POUR",
        )

        c.drawCentredString(
            x + size / 2,
            y - 25,
            "VOUS INSCRIRE",
        )

    except Exception:
        pass


# ============================================================
# FOND
# ============================================================

def _draw_full_background(
    c,
    event,
    image_path: str | None,
):
    """
    Fond de l'affiche :

    - photo visible et naturelle
    - très léger voile AMIC
    - pas de dégradé lourd
    - panneau sombre uniquement derrière le texte
    """

    if image_path:

        # ----------------------------------------------------
        # PHOTO PLEIN ÉCRAN
        # ----------------------------------------------------

        _draw_cover_image(
            c,
            image_path,
            0,
            0,
            POSTER_WIDTH,
            POSTER_HEIGHT,
        )

        # ----------------------------------------------------
        # VOILE BLEU TRÈS LÉGER
        # ----------------------------------------------------

        c.saveState()

        c.setFillColor(
            AMIC_NAVY
        )

        c.setFillAlpha(
            0.08
        )

        c.rect(
            0,
            0,
            POSTER_WIDTH,
            POSTER_HEIGHT,
            fill=1,
            stroke=0,
        )

        c.restoreState()

    else:

        c.setFillColor(
            AMIC_DARK
        )

        c.rect(
            0,
            0,
            POSTER_WIDTH,
            POSTER_HEIGHT,
            fill=1,
            stroke=0,
        )


# ============================================================
# GÉNÉRATION DE L'AFFICHE
# ============================================================

def build_event_sheet_pdf(
    event,
) -> tuple[io.BytesIO, str]:
    """
    Affiche AMIC moderne, claire et simple :

    - photo événementielle en fond
    - grande photo stylisée à droite
    - titre blanc gras sans ombre
    - date blanche en haut à droite
    - labels rouges
    - informations blanches
    - QR code conservé
    """

    buffer = io.BytesIO()

    c = canvas.Canvas(
        buffer,
        pagesize=(
            POSTER_WIDTH,
            POSTER_HEIGHT,
        ),
    )

    # ========================================================
    # 1. IMAGE DE FOND
    # ========================================================

    image_path = _find_event_image(
        event
    )

    _draw_full_background(
        c,
        event,
        image_path,
    )

    # ========================================================
    # 2. BANDE INFÉRIEURE
    # ========================================================

    c.saveState()

    c.setFillColor(
        AMIC_DARK
    )

    c.setFillAlpha(
        0.82
    )

    c.rect(
        0,
        0,
        POSTER_WIDTH,
        112,
        fill=1,
        stroke=0,
    )

    c.restoreState()

    # ========================================================
    # 3. VOILE À GAUCHE POUR LE TITRE
    # ========================================================

    c.saveState()

    c.setFillColor(
        AMIC_DARK
    )

    c.setFillAlpha(
        0.42
    )

    c.roundRect(
        40,
        155,
        540,
        250,
        16,
        fill=1,
        stroke=0,
    )

    c.restoreState()

    # ========================================================
    # 4. LOGO AMIC
    # ========================================================

    if os.path.exists(
        AMIC_LOGO_PATH
    ):

        try:

            c.saveState()

            c.setFillColor(
                TEXT_WHITE
            )

            c.setFillAlpha(
                0.96
            )

            c.roundRect(
                35,
                475,
                170,
                55,
                9,
                fill=1,
                stroke=0,
            )

            c.restoreState()

            logo = ImageReader(
                AMIC_LOGO_PATH
            )

            c.drawImage(
                logo,
                48,
                483,
                width=145,
                height=40,
                preserveAspectRatio=True,
                mask="auto",
            )

        except Exception:
            pass

    else:

        c.setFillColor(
            TEXT_WHITE
        )

        c.setFont(
            "Helvetica-Bold",
            22,
        )

        c.drawString(
            45,
            495,
            "AMIC",
        )

    # ========================================================
    # 5. DATE EN HAUT À DROITE
    # ========================================================

    start_datetime = (
        event.start_datetime
    )

    date_text = (
        start_datetime
        .strftime("%d %B %Y")
        .upper()
    )

    months = {
        "JANUARY": "JANVIER",
        "FEBRUARY": "FÉVRIER",
        "MARCH": "MARS",
        "APRIL": "AVRIL",
        "MAY": "MAI",
        "JUNE": "JUIN",
        "JULY": "JUILLET",
        "AUGUST": "AOÛT",
        "SEPTEMBER": "SEPTEMBRE",
        "OCTOBER": "OCTOBRE",
        "NOVEMBER": "NOVEMBRE",
        "DECEMBER": "DÉCEMBRE",
    }

    for english, french in months.items():

        date_text = date_text.replace(
            english,
            french,
        )

    c.saveState()

    # Date blanche, simple et nette.
    c.setFillColor(
        TEXT_WHITE
    )

    c.setFillAlpha(1)

    c.setFont(
        "Helvetica-Bold",
        11,
    )

    c.drawRightString(
        975,
        505,
        date_text,
    )

    # Petit trait rouge sous la date.
    c.setFillColor(
        AMIC_RED
    )

    c.rect(
        905,
        487,
        68,
        3,
        fill=1,
        stroke=0,
    )

    c.restoreState()

    # ========================================================
    # 6. TITRE CENTRE-GAUCHE
    # ========================================================

    title_bottom_y = _draw_event_title(
        c,
        event.title,
        60,
        300,
        500,
        max_lines=2,
    )

    # ========================================================
    # 7. DESCRIPTION
    # ========================================================

    if event.description:

        _draw_short_description(
            c,
            event.description,
            60,
            max(
                205,
                title_bottom_y - 15,
            ),
            480,
        )

    # ========================================================
    # 8. GRANDE IMAGE STYLISÉE À DROITE
    # ========================================================

    if image_path:

        _draw_stylized_event_image(
            c,
            image_path,
            center_x=795,
            center_y=335,
            width=355,
            height=245,
            angle=-3,
        )

    # ========================================================
    # 9. INFORMATIONS DU BAS
    # ========================================================

    info_y = 25

    start_date = (
        event.start_datetime
        .strftime("%d/%m/%Y")
    )

    start_time = (
        event.start_datetime
        .strftime("%H:%M")
    )

    location = (
        _clean_text(
            event.location
        )
        or "Casablanca"
    )

    _draw_info_block(
        c,
        "DATE",
        start_date,
        55,
        info_y,
        160,
    )

    _draw_info_block(
        c,
        "HEURE",
        start_time,
        235,
        info_y,
        140,
    )

    _draw_info_block(
        c,
        "LIEU",
        location,
        395,
        info_y,
        260,
    )

    # ========================================================
    # 10. INTERVENANTS
    # ========================================================

    if event.speakers:

        _draw_speakers(
            c,
            event.speakers,
            680,
            54,
            145,
        )

    # ========================================================
    # 11. QR CODE
    # ========================================================

    registration_url = (
        "https://app.amic.org.ma/"
        "inscription/evenement/"
        f"{event.public_token}"
    )

    _draw_qr(
        c,
        registration_url,
        890,
        30,
        72,
    )

    # ========================================================
    # 12. SIGNATURE AMIC
    # ========================================================

    c.setFillColor(
        TEXT_MUTED_ON_DARK
    )

    c.setFont(
        "Helvetica",
        7.5,
    )

    c.drawString(
        55,
        10,
        "ASSOCIATION MAROCAINE DES INVESTISSEURS EN CAPITAL",
    )

    # ========================================================
    # FIN DU PDF
    # ========================================================

    c.showPage()
    c.save()

    buffer.seek(0)

    filename = (
        f"affiche-{event.id}-"
        f"{_safe_filename(event.title)}.pdf"
    )

    return buffer, filename


# ============================================================
# ROUTE POUR TÉLÉCHARGER L'AFFICHE
# ============================================================

@router.get(
    "/{event_id}/fiche.pdf"
)
def generate_event_sheet(
    event_id: int,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(
        get_current_admin
    ),
):
    event = (
        db.query(Event)
        .filter(
            Event.id == event_id
        )
        .first()
    )

    if not event:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND,
            "Événement introuvable",
        )

    buffer, filename = (
        build_event_sheet_pdf(event)
    )

    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition":
                f'attachment; filename="{filename}"'
        },
    )


# ============================================================
# MISE À JOUR DU STATUT DE L'ÉVÉNEMENT
# ============================================================

class EventStatusUpdate(BaseModel):
    status: ActivityStatus


@router.patch(
    "/{event_id}/status",
    response_model=EventOut,
)
def update_event_status(
    event_id: int,
    payload: EventStatusUpdate,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(
        get_current_admin
    ),
):
    event = (
        db.query(Event)
        .filter(
            Event.id == event_id
        )
        .first()
    )

    if not event:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND,
            "Événement introuvable",
        )

    current_status = event.status
    new_status = payload.status

    # ========================================================
    # TRANSITIONS AUTORISÉES
    # ========================================================

    allowed_transitions = {
        ActivityStatus.DRAFT: {
            ActivityStatus.PUBLISHED,
        },
        ActivityStatus.PUBLISHED: {
            ActivityStatus.COMPLETED,
        },
        ActivityStatus.COMPLETED: set(),
    }

    allowed_next_statuses = allowed_transitions.get(
        current_status,
        set(),
    )

    if new_status not in allowed_next_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Transition de statut non autorisée : "
                f"{current_status.value} → {new_status.value}. "
                f"Le cycle autorisé est : "
                f"draft → published → completed."
            ),
        )

    event.status = new_status

    db.commit()
    db.refresh(event)

    return event