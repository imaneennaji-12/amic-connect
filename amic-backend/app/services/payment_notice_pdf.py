import io
import os
from datetime import datetime

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)


AMIC_RED = colors.HexColor("#DD001F")
AMIC_NAVY = colors.HexColor("#101828")
AMIC_GRAY = colors.HexColor("#667085")
AMIC_BACKGROUND = colors.HexColor("#F3F4F6")
AMIC_CARD = colors.white
AMIC_BORDER = colors.HexColor("#E4E7EC")
LIGHT_GRAY = colors.HexColor("#F9FAFB")

PAGE_WIDTH, PAGE_HEIGHT = A4

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AMIC_LOGO_PATH = os.path.join(BASE_DIR, "assets", "amic-logo.png")


# ============================================================
# FOND ET LOGO — dessinés sur chaque page via onPage
# ============================================================

def _draw_page_decoration(c, doc, show_logo=True):
    c.saveState()

    # Fond général
    c.setFillColor(AMIC_BACKGROUND)
    c.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, fill=1, stroke=0)

    # Bande rouge verticale discrète (identité AMIC)
    c.setFillColor(AMIC_RED)
    c.rect(0, 0, 2.5 * mm, PAGE_HEIGHT, fill=1, stroke=0)

    # Cercles décoratifs, cohérents avec les autres fiches AMIC
    c.setFillColor(colors.HexColor("#E7E9ED"))
    c.circle(PAGE_WIDTH + 8 * mm, PAGE_HEIGHT - 18 * mm, 34 * mm, fill=1, stroke=0)

    c.setFillColor(colors.HexColor("#E9EBEF"))
    c.circle(PAGE_WIDTH - 3 * mm, 18 * mm, 22 * mm, fill=1, stroke=0)

    # Carte blanche qui accueille le contenu (zone imprimable)
    card_margin = 12 * mm
    c.setFillColor(AMIC_CARD)
    c.setStrokeColor(AMIC_BORDER)
    c.setLineWidth(0.6)
    c.roundRect(
        card_margin,
        card_margin,
        PAGE_WIDTH - 2 * card_margin,
        PAGE_HEIGHT - 2 * card_margin,
        4 * mm,
        fill=1,
        stroke=1,
    )

    # Logo AMIC en haut à droite — première page uniquement
    if show_logo:
        logo_width = 42 * mm
        logo_height = 13 * mm
        logo_x = PAGE_WIDTH - card_margin - logo_width - 6 * mm
        logo_y = PAGE_HEIGHT - card_margin - logo_height - 6 * mm

        if os.path.isfile(AMIC_LOGO_PATH):
            try:
                logo = ImageReader(AMIC_LOGO_PATH)
                c.drawImage(
                    logo,
                    logo_x,
                    logo_y,
                    width=logo_width,
                    height=logo_height,
                    preserveAspectRatio=True,
                    mask="auto",
                )
            except Exception:
                pass

    # Pied de page discret
    c.setFillColor(AMIC_GRAY)
    c.setFont("Helvetica", 7)
    c.drawCentredString(
        PAGE_WIDTH / 2,
        9 * mm,
        "AMIC — Association Marocaine des Investisseurs en Capital",
    )
    c.drawRightString(
        PAGE_WIDTH - card_margin - 6 * mm,
        9 * mm,
        f"Page {doc.page}",
    )

    c.restoreState()


def _draw_first_page_decoration(c, doc):
    _draw_page_decoration(c, doc, show_logo=True)


def _draw_later_page_decoration(c, doc):
    _draw_page_decoration(c, doc, show_logo=False)


def build_payment_notice_pdf(
    event,
    registration,
) -> tuple[io.BytesIO, str]:
    """
    Génère la fiche de paiement d'une inscription.

    Cette fiche est utilisée uniquement pour les événements/formations
    payants. Aucun paiement en ligne n'est effectué par cette fonction.
    """

    buffer = io.BytesIO()

    # --------------------------------------------------------
    # Document — marges ajustées pour tenir dans la carte de fond
    # --------------------------------------------------------

    content_margin = 22 * mm

    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=content_margin,
        leftMargin=content_margin,
        topMargin=32 * mm,
        bottomMargin=20 * mm,
        title=f"Fiche de paiement - {event.title}",
        author="AMIC",
    )

    styles = getSampleStyleSheet()

    # --------------------------------------------------------
    # Styles
    # --------------------------------------------------------

    kicker_style = ParagraphStyle(
        "PaymentKicker",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=9,
        leading=11,
        textColor=AMIC_RED,
        alignment=TA_LEFT,
        spaceAfter=2 * mm,
    )

    title_style = ParagraphStyle(
        "PaymentTitle",
        parent=styles["Title"],
        fontName="Helvetica-Bold",
        fontSize=22,
        leading=26,
        textColor=AMIC_NAVY,
        alignment=TA_LEFT,
        spaceAfter=3 * mm,
    )

    subtitle_style = ParagraphStyle(
        "PaymentSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=10,
        leading=14,
        textColor=AMIC_GRAY,
        alignment=TA_LEFT,
        spaceAfter=9 * mm,
    )

    section_style = ParagraphStyle(
        "PaymentSection",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=11.5,
        leading=14,
        textColor=AMIC_RED,
        spaceBefore=6 * mm,
        spaceAfter=3 * mm,
    )

    normal_style = ParagraphStyle(
        "PaymentNormal",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=10,
        leading=14,
        textColor=AMIC_NAVY,
    )

    small_style = ParagraphStyle(
        "PaymentSmall",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.5,
        leading=12,
        textColor=AMIC_GRAY,
    )

    amount_label_style = ParagraphStyle(
        "PaymentAmountLabel",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8.5,
        leading=11,
        textColor=colors.white,
        alignment=TA_CENTER,
    )

    amount_style = ParagraphStyle(
        "PaymentAmount",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=22,
        leading=26,
        textColor=colors.white,
        alignment=TA_CENTER,
    )

    table_label_style = ParagraphStyle(
        "TableLabel",
        parent=normal_style,
        fontName="Helvetica-Bold",
        fontSize=9,
        textColor=AMIC_GRAY,
    )

    info_table_style = TableStyle(
        [
            ("BACKGROUND", (0, 0), (0, -1), LIGHT_GRAY),
            ("BOX", (0, 0), (-1, -1), 0.6, AMIC_BORDER),
            ("INNERGRID", (0, 0), (-1, -1), 0.4, AMIC_BORDER),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("LEFTPADDING", (0, 0), (-1, -1), 9),
            ("RIGHTPADDING", (0, 0), (-1, -1), 9),
            ("TOPPADDING", (0, 0), (-1, -1), 7),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ]
    )

    # --------------------------------------------------------
    # Contenu
    # --------------------------------------------------------

    story = []

    story.append(Paragraph("FICHE DE PAIEMENT", kicker_style))
    story.append(Paragraph(event.title or "Activité AMIC", title_style))
    story.append(
        Paragraph(
            "Informations nécessaires pour effectuer le règlement par virement bancaire.",
            subtitle_style,
        )
    )

    # --------------------------------------------------------
    # Informations participant
    # --------------------------------------------------------

    story.append(Paragraph("Participant", section_style))

    participant = registration.participant
    participant_name = (
        f"{participant.first_name or ''} {participant.last_name or ''}"
    ).strip()

    participant_data = [
        [Paragraph("Nom complet", table_label_style), Paragraph(participant_name or "-", normal_style)],
        [Paragraph("Email", table_label_style), Paragraph(participant.email or "-", normal_style)],
    ]

    if participant.phone:
        participant_data.append(
            [Paragraph("Téléphone", table_label_style), Paragraph(participant.phone, normal_style)]
        )

    if participant.organization:
        participant_data.append(
            [Paragraph("Organisation", table_label_style), Paragraph(participant.organization, normal_style)]
        )

    participant_table = Table(participant_data, colWidths=[42 * mm, 108 * mm])
    participant_table.setStyle(info_table_style)
    story.append(participant_table)

    # --------------------------------------------------------
    # Informations activité
    # --------------------------------------------------------

    story.append(Paragraph("Activité", section_style))

    event_date = "-"
    if event.start_datetime:
        event_date = event.start_datetime.strftime("%d/%m/%Y à %H:%M")
    if event.end_datetime:
        event_date += " - " + event.end_datetime.strftime("%H:%M")

    event_data = [
        [Paragraph("Intitulé", table_label_style), Paragraph(event.title or "-", normal_style)],
        [Paragraph("Date / heure", table_label_style), Paragraph(event_date, normal_style)],
        [Paragraph("Lieu", table_label_style), Paragraph(event.location or "-", normal_style)],
    ]

    if event.city:
        event_data.append(
            [Paragraph("Ville", table_label_style), Paragraph(event.city, normal_style)]
        )

    event_table = Table(event_data, colWidths=[42 * mm, 108 * mm])
    event_table.setStyle(info_table_style)
    story.append(event_table)

    # --------------------------------------------------------
    # Montant — bandeau rouge plein, plus travaillé
    # --------------------------------------------------------

    story.append(Paragraph("Montant à régler", section_style))

    price = event.price or 0

    amount_table = Table(
        [
            [Paragraph("MONTANT TOTAL", amount_label_style)],
            [Paragraph(f"{price:.2f} MAD", amount_style)],
        ],
        colWidths=[150 * mm],
    )

    amount_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), AMIC_RED),
                ("TOPPADDING", (0, 0), (-1, 0), 8),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 2),
                ("TOPPADDING", (0, 1), (-1, 1), 2),
                ("BOTTOMPADDING", (0, 1), (-1, 1), 10),
            ]
        )
    )

    story.append(amount_table)

    # --------------------------------------------------------
    # Coordonnées bancaires
    # --------------------------------------------------------

    story.append(Paragraph("Informations de paiement", section_style))

    payment_data = [
        [Paragraph("Bénéficiaire", table_label_style), Paragraph(event.payment_beneficiary or "-", normal_style)],
        [Paragraph("Banque", table_label_style), Paragraph(event.payment_bank or "-", normal_style)],
        [Paragraph("RIB", table_label_style), Paragraph(event.payment_rib or "-", normal_style)],
    ]

    if event.payment_method:
        payment_data.insert(
            0,
            [Paragraph("Méthode", table_label_style), Paragraph(event.payment_method, normal_style)],
        )

    if event.payment_swift:
        payment_data.append(
            [Paragraph("SWIFT", table_label_style), Paragraph(event.payment_swift, normal_style)]
        )

    if event.payment_due_date:
        due_date = event.payment_due_date.strftime("%d/%m/%Y")
        payment_data.append(
            [Paragraph("Date limite", table_label_style), Paragraph(due_date, normal_style)]
        )

    payment_table = Table(payment_data, colWidths=[42 * mm, 108 * mm])
    payment_table.setStyle(info_table_style)
    story.append(payment_table)

    # --------------------------------------------------------
    # Instructions
    # --------------------------------------------------------

    if event.payment_instructions:
        story.append(Paragraph("Instructions", section_style))
        instructions = str(event.payment_instructions).replace("\n", "<br/>")
        story.append(Paragraph(instructions, normal_style))

    # --------------------------------------------------------
    # Référence
    # --------------------------------------------------------

    story.append(Paragraph("Référence de l'inscription", section_style))
    story.append(Paragraph(f"<b>AMIC-{registration.id:06d}</b>", normal_style))

    story.append(Spacer(1, 6 * mm))

    story.append(
        Paragraph(
            "Après avoir effectué le virement, veuillez conserver votre justificatif "
            "de paiement. La validation du paiement est effectuée par AMIC.",
            small_style,
        )
    )

    # --------------------------------------------------------
    # Génération — logo affiché uniquement sur la première page
    # --------------------------------------------------------

    doc.build(
        story,
        onFirstPage=_draw_first_page_decoration,
        onLaterPages=_draw_later_page_decoration,
    )

    buffer.seek(0)

    # --------------------------------------------------------
    # Nom du fichier
    # --------------------------------------------------------

    safe_title = (
        "".join(
            char for char in (event.title or "evenement")
            if char.isalnum() or char in " -_"
        )
        .strip()
        .replace(" ", "-")
    )
    safe_title = safe_title[:50] or "evenement"

    filename = f"fiche-paiement-{event.id}-{registration.id}-{safe_title}.pdf"

    return buffer, filename