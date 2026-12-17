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
from app.models.training import Training
from app.models.administrator import Administrator
from app.models.activity import ActivityStatus
from app.schemas.training import TrainingOut
from app.api.deps import get_current_admin


router = APIRouter(
    prefix="/api/trainings",
    tags=["trainings"],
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

    return value[:50] or "formation"


# ============================================================
# RECHERCHE DE L'IMAGE
# ============================================================

def _find_training_image(training):
    """
    Retrouve l'image de la formation.
    """

    if not training.image:
        return None

    original_path = str(training.image)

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
# IMAGE FORMATION STYLISÉE À DROITE
# ============================================================

def _draw_stylized_training_image(
    c,
    image_path: str | None,
    center_x: float,
    center_y: float,
    width: float,
    height: float,
    angle: float = -3,
):
    """
    Image de la formation à droite.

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

        c.translate(
            center_x,
            center_y,
        )

        c.rotate(angle)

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

def _draw_training_title(
    c,
    title: str,
    x: float,
    y: float,
    width: float,
    max_lines: int = 2,
):
    """
    Titre principal AMIC.
    """

    title = _clean_text(title)

    if not title:
        title = "FORMATION"

    font_name = "Helvetica-Bold"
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

    if len(lines) > max_lines:

        lines = lines[:max_lines - 1] + [
            " ".join(
                lines[max_lines - 1:]
            )
        ]

    if len(lines) == 1:
        font_size = 46
    else:
        font_size = 42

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
    Description très lisible.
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
# INFORMATIONS DATE / HEURE / LIEU / PRIX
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
        "FORMATEURS",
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

        c.drawImage(
            qr_image,
            x,
            y,
            width=size,
            height=size,
            preserveAspectRatio=True,
            mask="auto",
        )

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
    training,
    image_path: str | None,
):
    """
    Fond de l'affiche.
    """

    if image_path:

        _draw_cover_image(
            c,
            image_path,
            0,
            0,
            POSTER_WIDTH,
            POSTER_HEIGHT,
        )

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

def build_training_sheet_pdf(
    training,
) -> tuple[io.BytesIO, str]:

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

    image_path = _find_training_image(training)
    print("TRAINING IMAGE :", training.image)
    print("IMAGE PATH :", image_path)

    _draw_full_background(
        c,
        training,
        image_path,
    )

    # ========================================================
    # 2. VOILE BLEU LÉGER SUR TOUTE L'AFFICHE
    # ========================================================

    c.saveState()

    c.setFillColor(AMIC_NAVY)
    c.setFillAlpha(0.12)

    c.rect(
        0,
        0,
        POSTER_WIDTH,
        POSTER_HEIGHT,
        fill=1,
        stroke=0,
    )

    c.restoreState()

    # ========================================================
    # 3. PANNEAU GAUCHE
    # ========================================================

    c.saveState()

    c.setFillColor(AMIC_DARK)
    c.setFillAlpha(0.72)

    c.roundRect(
        35,
        135,
        535,
        315,
        20,
        fill=1,
        stroke=0,
    )

    c.restoreState()

    # ========================================================
    # 4. BANDE SUPÉRIEURE
    # ========================================================

    c.saveState()

    c.setFillColor(AMIC_DARK)
    c.setFillAlpha(0.92)

    c.rect(
        0,
        475,
        POSTER_WIDTH,
        74,
        fill=1,
        stroke=0,
    )

    c.restoreState()

    # ========================================================
    # 5. LOGO AMIC
    # ========================================================

    if os.path.exists(AMIC_LOGO_PATH):

        try:

            logo = ImageReader(
                AMIC_LOGO_PATH
            )

            c.drawImage(
                logo,
                40,
                487,
                width=155,
                height=42,
                preserveAspectRatio=True,
                mask="auto",
            )

        except Exception:
            pass

    else:

        c.setFillColor(TEXT_WHITE)
        c.setFont(
            "Helvetica-Bold",
            24,
        )

        c.drawString(
            45,
            495,
            "AMIC",
        )

    # ========================================================
    # 6. LABEL FORMATION
    # ========================================================

    c.setFillColor(AMIC_RED)

    c.setFont(
        "Helvetica-Bold",
        12,
    )

    c.drawString(
        60,
        415,
        "FORMATION",
    )

    # petit trait rouge

    c.roundRect(
        60,
        400,
        70,
        4,
        2,
        fill=1,
        stroke=0,
    )

    # ========================================================
    # 7. TITRE
    # ========================================================

    title_bottom_y = _draw_training_title(
        c,
        training.title,
        60,
        365,
        455,
        max_lines=2,
    )

    # ========================================================
    # 8. SOUS-TITRE
    # ========================================================

    subtitle = _clean_text(
        getattr(training, "subtitle", None)
    )

    if subtitle:

        c.setFillColor(
            TEXT_MUTED_ON_DARK
        )

        c.setFont(
            "Helvetica-Bold",
            13,
        )

        words = subtitle.split()

        lines = []
        current = ""

        for word in words:

            candidate = (
                f"{current} {word}"
            ).strip()

            if c.stringWidth(
                candidate,
                "Helvetica-Bold",
                13,
            ) <= 430:

                current = candidate

            else:

                if current:
                    lines.append(current)

                current = word

        if current:
            lines.append(current)

        lines = lines[:2]

        subtitle_y = title_bottom_y - 10

        for index, line in enumerate(lines):

            c.drawString(
                60,
                subtitle_y - index * 18,
                line,
            )

    # ========================================================
    # 9. DESCRIPTION
    # ========================================================

    if training.description:

        _draw_short_description(
            c,
            training.description,
            60,
            215,
            450,
        )

    # ========================================================
    # 10. IMAGE DE FORMATION À DROITE
    # ========================================================

    if image_path:

        _draw_stylized_training_image(
            c,
            image_path,
            center_x=795,
            center_y=330,
            width=350,
            height=250,
            angle=-2,
        )

    # ========================================================
    # 11. DATE EN HAUT À DROITE
    # ========================================================

    date_text = ""

    if training.start_datetime:

        date_text = training.start_datetime.strftime(
            "%d/%m/%Y"
        )

    c.setFillColor(TEXT_WHITE)

    c.setFont(
        "Helvetica-Bold",
        12,
    )

    c.drawRightString(
        965,
        503,
        date_text,
    )

    c.setFillColor(AMIC_RED)

    c.roundRect(
        900,
        487,
        65,
        3,
        1.5,
        fill=1,
        stroke=0,
    )

    # ========================================================
    # 12. BANDEAU INFÉRIEUR
    # ========================================================

    c.saveState()

    c.setFillColor(AMIC_DARK)
    c.setFillAlpha(0.96)

    c.rect(
        0,
        0,
        POSTER_WIDTH,
        105,
        fill=1,
        stroke=0,
    )

    c.restoreState()

    # ========================================================
    # 13. INFORMATIONS
    # ========================================================

    info_y = 23

    start_date = "—"
    start_time = "—"

    if training.start_datetime:

        start_date = training.start_datetime.strftime(
            "%d/%m/%Y"
        )

        start_time = training.start_datetime.strftime(
            "%H:%M"
        )

    location = (
        _clean_text(training.location)
        or "Casablanca"
    )

    price_text = (
        f"{training.price:.0f} MAD"
        if training.price is not None
        else "—"
    )

    _draw_info_block(
        c,
        "DATE",
        start_date,
        45,
        info_y,
        140,
    )

    _draw_info_block(
        c,
        "HEURE",
        start_time,
        195,
        info_y,
        120,
    )

    _draw_info_block(
        c,
        "LIEU",
        location,
        325,
        info_y,
        210,
    )

    _draw_info_block(
        c,
        "PRIX",
        price_text,
        550,
        info_y,
        125,
    )

    # ========================================================
    # 14. FORMATEURS
    # ========================================================

    if training.speakers:

        _draw_speakers(
            c,
            training.speakers,
            690,
            53,
            120,
        )

    # ========================================================
    # 15. QR CODE
    # ========================================================

    registration_url = (
        "https://app.amic.org.ma/"
        "inscription/formation/"
        f"{training.public_token}"
    )

    _draw_qr(
        c,
        registration_url,
        885,
        30,
        72,
    )

    # ========================================================
    # 16. PIED DE PAGE
    # ========================================================

    c.setFillColor(
        TEXT_MUTED_ON_DARK
    )

    c.setFont(
        "Helvetica",
        7.5,
    )

    c.drawString(
        45,
        8,
        "ASSOCIATION MAROCAINE DES INVESTISSEURS EN CAPITAL",
    )

    # ========================================================
    # 17. FIN
    # ========================================================

    c.showPage()
    c.save()

    buffer.seek(0)

    filename = (
        f"affiche-{training.id}-"
        f"{_safe_filename(training.title)}.pdf"
    )

    return buffer, filename
# ============================================================
# ROUTE POUR TÉLÉCHARGER L'AFFICHE
# ============================================================

@router.get(
    "/{training_id}/fiche.pdf"
)
def generate_training_sheet(
    training_id: int,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(
        get_current_admin
    ),
):
    training = (
        db.query(Training)
        .filter(
            Training.id == training_id
        )
        .first()
    )

    if not training:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND,
            "Formation introuvable",
        )

    buffer, filename = (
        build_training_sheet_pdf(training)
    )

    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition":
                f'attachment; filename="{filename}"'
        },
    )
class TrainingStatusUpdate(BaseModel):
    status: ActivityStatus


@router.patch(
    "/{training_id}/status",
    response_model=TrainingOut,
)
def update_training_status(
    training_id: int,
    payload: TrainingStatusUpdate,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    training = (
        db.query(Training)
        .filter(Training.id == training_id)
        .first()
    )

    if not training:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND,
            "Formation introuvable",
        )

    current_status = training.status
    new_status = payload.status

    allowed_transitions = {
        ActivityStatus.DRAFT: {ActivityStatus.PUBLISHED},
        ActivityStatus.PUBLISHED: {ActivityStatus.COMPLETED},
        ActivityStatus.COMPLETED: set(),
    }

    allowed_next_statuses = allowed_transitions.get(current_status, set())

    if new_status not in allowed_next_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Transition de statut non autorisée : "
                f"{current_status.value} → {new_status.value}. "
                f"Le cycle autorisé est : draft → published → completed."
            ),
        )

    training.status = new_status

    db.commit()
    db.refresh(training)

    return training