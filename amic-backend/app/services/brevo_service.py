import base64
import html
import logging
import os
import re

import httpx


logger = logging.getLogger(__name__)

BREVO_API_URL = "https://api.brevo.com/v3/smtp/email"
EMAIL_PATTERN = re.compile(r"(?i)[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}")


def _mask_emails(value: str) -> str:
    return EMAIL_PATTERN.sub("***@***", value)

# Couleurs et identité AMIC, cohérentes avec le reste de la plateforme
AMIC_RED = "#DD001F"
AMIC_NAVY = "#101828"

# Logo hébergé publiquement : Brevo (comme tous les clients mail) ne peut PAS
# afficher une image servie depuis localhost ou un chemin relatif — il faut
# une URL publique (ex. votre logo déjà uploadé sur /uploads, exposé via un
# vrai domaine en prod). Configurable via variable d'env.
AMIC_LOGO_URL = os.getenv(
    "AMIC_LOGO_URL",
    "https://amic.org.ma/wp-content/uploads/2023/01/Logo-300x83.png",
)

# Coordonnées AMIC pour le pied de page — reprises telles quelles de votre
# signature institutionnelle actuelle. Configurables si elles changent.
AMIC_ADDRESS_LINE1 = os.getenv(
    "AMIC_ADDRESS_LINE1",
    "Business Center EST Anfa Place, Bd de la Corniche, 20000 Casablanca — P2, Niveau 0, bureau 027",
)
AMIC_ADDRESS_LINE2 = os.getenv(
    "AMIC_ADDRESS_LINE2",
    "Siège social : 23, Bd. Mohamed Abdou, Quartier Palmiers, 20340 Casablanca",
)
AMIC_PHONE = os.getenv("AMIC_PHONE", "+212 (0)6 51 14 24 80")
AMIC_WEBSITE = os.getenv("AMIC_WEBSITE", "www.amic.org.ma")


# ============================================================
# Envoi d'un email via Brevo
# ============================================================

def send_email(
    recipient_email: str,
    recipient_name: str,
    subject: str,
    html_content: str,
    attachment_content: bytes | None = None,
    attachment_name: str | None = None,
):
    api_key = os.getenv("BREVO_API_KEY")
    sender_email = os.getenv("BREVO_SENDER_EMAIL")
    sender_name = os.getenv("BREVO_SENDER_NAME", "AMIC")

    if not api_key:
        raise RuntimeError("BREVO_API_KEY n'est pas configurée")

    if not sender_email:
        raise RuntimeError("BREVO_SENDER_EMAIL n'est pas configurée")

    attachment = []

    if attachment_content:
        encoded_file = base64.b64encode(attachment_content).decode("utf-8")
        attachment.append(
            {
                "name": attachment_name or "fiche-evenement.pdf",
                "content": encoded_file,
            }
        )

    payload = {
        "sender": {"name": sender_name, "email": sender_email},
        "to": [{"email": recipient_email, "name": recipient_name}],
        "subject": subject,
        "htmlContent": html_content,
    }

    if attachment:
        payload["attachment"] = attachment

    headers = {
        "accept": "application/json",
        "api-key": api_key,
        "content-type": "application/json",
    }

    response = httpx.post(BREVO_API_URL, json=payload, headers=headers, timeout=10)
    try:
        response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        provider_code = "unknown"
        provider_message = "No error details returned"
        try:
            error_body = exc.response.json()
            if isinstance(error_body, dict):
                provider_code = str(error_body.get("code", provider_code))[:100]
                provider_message = _mask_emails(
                    str(error_body.get("message", provider_message))[:300]
                )
        except (ValueError, TypeError):
            pass
        logger.error(
            "Brevo a refusé l'envoi (HTTP %s, code=%s): %s",
            response.status_code,
            provider_code,
            provider_message,
        )
        raise

    return response.json()


# ============================================================
# Pied de page AMIC réutilisable (signature institutionnelle)
# ============================================================
def _amic_email_footer() -> str:
    return f"""
    <div style="margin-top:24px; font-family:Arial, Helvetica, sans-serif; font-size:12px; color:#667085; line-height:1.7;">
      <strong style="color:{AMIC_NAVY};">AMIC</strong> — Association Marocaine des Investisseurs en Capital<br>
      {AMIC_ADDRESS_LINE1}<br>
      {AMIC_ADDRESS_LINE2}<br>
      Tél : <a href="tel:{AMIC_PHONE.replace(' ', '').replace('(0)', '')}" style="color:{AMIC_RED}; text-decoration:none;">{AMIC_PHONE}</a>
      &nbsp;·&nbsp;
      Site : <a href="https://{AMIC_WEBSITE}" style="color:{AMIC_RED}; text-decoration:none;">{AMIC_WEBSITE}</a>
    </div>
    """


# ============================================================
# Gabarit de base : header logo + carte de contenu + footer
# ============================================================

def _amic_email_wrapper(inner_html: str) -> str:
    return f"""
    <html>
      <body style="margin:0; padding:0; background-color:#ffffff; font-family:Arial, Helvetica, sans-serif;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;">

          <!-- Bandeau logo -->
          <tr>
            <td style="background-color:{AMIC_NAVY}; padding:20px 24px;">
              <img src="{AMIC_LOGO_URL}" alt="AMIC" height="32" style="display:block; height:32px;">
            </td>
          </tr>

          <!-- Contenu + signature -->
          <tr>
            <td style="padding:32px 24px;">
              {inner_html}
              {_amic_email_footer()}
              <div style="margin-top:20px; font-family:Arial, Helvetica, sans-serif; font-size:11px; color:#98a2b3;">
                Cet email vous est envoyé par l'AMIC suite à votre inscription à l'un de nos événements.
              </div>
            </td>
          </tr>

        </table>
      </body>
    </html>
    """
# ============================================================
# Email de confirmation d'inscription
# ============================================================

def send_registration_confirmation_email(
    recipient_email: str,
    recipient_name: str,
    activity_title: str,
    activity_date: str,
    activity_location: str | None = None,
    attachment_content: bytes | None = None,
    attachment_name: str | None = None,
):
    recipient_name = html.escape(recipient_name)
    activity_title = html.escape(activity_title)
    activity_date = html.escape(activity_date)
    location_row = ""
    if activity_location:
        activity_location = html.escape(activity_location)
        location_row = f"""
        <tr>
          <td style="padding:6px 0; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY};">
            <strong style="color:{AMIC_RED};">Lieu&nbsp;:</strong> {activity_location}
          </td>
        </tr>
        """

    inner_html = f"""
      <p style="margin:0 0 4px; font-family:Arial, Helvetica, sans-serif; font-size:12px; font-weight:bold; letter-spacing:0.05em; text-transform:uppercase; color:{AMIC_RED};">
        Inscription confirmée
      </p>

      <h1 style="margin:0 0 20px; font-family:Arial, Helvetica, sans-serif; font-size:20px; color:{AMIC_NAVY};">
        {activity_title}
      </h1>

      <p style="margin:0 0 16px; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY}; line-height:1.6;">
        Bonjour {recipient_name},<br><br>
        Nous avons le plaisir de vous confirmer votre inscription à cette activité organisée par l'AMIC.
      </p>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f9fafb; border-radius:8px; padding:16px 20px; margin:0 0 20px;">
        <tr>
          <td style="padding:6px 0; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY};">
            <strong style="color:{AMIC_RED};">Date&nbsp;:</strong> {activity_date}
          </td>
        </tr>
        {location_row}
      </table>

      {f'<p style="margin:0 0 4px; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY}; line-height:1.6;">La fiche complète de l’activité est jointe à cet email au format PDF.</p>' if attachment_content else ''}

      <p style="margin:24px 0 0; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY};">
        Cordialement,<br>
        <strong>L'équipe AMIC</strong>
      </p>
    """

    html_content = _amic_email_wrapper(inner_html)

    try:
        result = send_email(
            recipient_email=recipient_email,
            recipient_name=recipient_name,
            subject=f"Confirmation de votre inscription — {activity_title}",
            html_content=html_content,
            attachment_content=attachment_content,
            attachment_name=attachment_name,
        )

        logger.info(
            "Email de confirmation envoyé avec succès à %s pour l'événement '%s'",
            _mask_emails(recipient_email),
            activity_title,
        )

        return result

    except Exception:
        logger.exception(
            "Échec de l'envoi de l'email de confirmation à %s pour l'événement '%s'",
            _mask_emails(recipient_email),
            activity_title,
        )
        return None

  # ============================================================
# Email d'envoi de la fiche de paiement
# ============================================================

def send_payment_notice_email(
    recipient_email: str,
    recipient_name: str,
    activity_title: str,
    amount: str,
    attachment_content: bytes,
    attachment_name: str,
):
    recipient_name = html.escape(recipient_name)
    activity_title = html.escape(activity_title)
    amount = html.escape(amount)
    inner_html = f"""
      <p style="margin:0 0 4px; font-family:Arial, Helvetica, sans-serif; font-size:12px; font-weight:bold; letter-spacing:0.05em; text-transform:uppercase; color:{AMIC_RED};">
        Paiement
      </p>

      <h1 style="margin:0 0 20px; font-family:Arial, Helvetica, sans-serif; font-size:20px; color:{AMIC_NAVY};">
        {activity_title}
      </h1>

      <p style="margin:0 0 16px; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY}; line-height:1.6;">
        Bonjour {recipient_name},<br><br>
        Votre inscription à l'événement a bien été enregistrée.
      </p>

      <table
        role="presentation"
        width="100%"
        cellpadding="0"
        cellspacing="0"
        style="background-color:#f9fafb; border-radius:8px; padding:16px 20px; margin:0 0 20px;"
      >
        <tr>
          <td style="padding:6px 0; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY};">
            <strong style="color:{AMIC_RED};">Montant à régler&nbsp;:</strong>
            {amount} MAD
          </td>
        </tr>
      </table>

      <p style="margin:0 0 16px; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY}; line-height:1.6;">
        Vous trouverez en pièce jointe votre fiche de paiement contenant
        les informations nécessaires pour effectuer le virement bancaire.
      </p>

      <p style="margin:0 0 16px; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY}; line-height:1.6;">
        Après avoir effectué le virement, veuillez conserver votre justificatif
        de paiement.
      </p>

      <p style="margin:24px 0 0; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY};">
        Cordialement,<br>
        <strong>L'équipe AMIC</strong>
      </p>
    """

    html_content = _amic_email_wrapper(inner_html)

    try:
        result = send_email(
            recipient_email=recipient_email,
            recipient_name=recipient_name,
            subject=f"Fiche de paiement — {activity_title}",
            html_content=html_content,
            attachment_content=attachment_content,
            attachment_name=attachment_name,
        )

        logger.info(
            "Fiche de paiement envoyée avec succès à %s pour l'événement '%s'",
            _mask_emails(recipient_email),
            activity_title,
        )

        return result

    except Exception:
        logger.exception(
            "Échec de l'envoi de la fiche de paiement à %s pour l'événement '%s'",
            _mask_emails(recipient_email),
            activity_title,
        )
        return None
    # ============================================================
# Email de confirmation d'inscription à un webinaire
# (inclut le lien de participation, contrairement aux events/trainings)
# ============================================================

def send_webinar_confirmation_email(
    recipient_email: str,
    recipient_name: str,
    webinar_title: str,
    activity_date: str,
    platform: str | None,
    meeting_url: str | None,
    meeting_password: str | None = None,
    access_instructions: str | None = None,
    attachment_content: bytes | None = None,
    attachment_name: str | None = None,
):
    recipient_name = html.escape(recipient_name)
    webinar_title = html.escape(webinar_title)
    activity_date = html.escape(activity_date)
    platform = html.escape(platform) if platform else None
    meeting_url = html.escape(meeting_url, quote=True) if meeting_url else None
    meeting_password = html.escape(meeting_password) if meeting_password else None
    access_instructions = html.escape(access_instructions) if access_instructions else None
    platform_row = ""
    if platform:
        platform_row = f"""
        <tr>
          <td style="padding:6px 0; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY};">
            <strong style="color:{AMIC_RED};">Plateforme&nbsp;:</strong> {platform}
          </td>
        </tr>
        """

    meeting_url_row = ""
    if meeting_url:
        meeting_url_row = f"""
        <tr>
          <td style="padding:6px 0; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY};">
            <strong style="color:{AMIC_RED};">Lien de participation&nbsp;:</strong>
            <a href="{meeting_url}" style="color:{AMIC_RED}; text-decoration:none;">{meeting_url}</a>
          </td>
        </tr>
        """

    password_row = ""
    if meeting_password:
        password_row = f"""
        <tr>
          <td style="padding:6px 0; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY};">
            <strong style="color:{AMIC_RED};">Mot de passe&nbsp;:</strong> {meeting_password}
          </td>
        </tr>
        """

    instructions_block = ""
    if access_instructions:
        instructions_block = f"""
      <p style="margin:0 0 16px; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY}; line-height:1.6;">
        {access_instructions}
      </p>
        """

    inner_html = f"""
      <p style="margin:0 0 4px; font-family:Arial, Helvetica, sans-serif; font-size:12px; font-weight:bold; letter-spacing:0.05em; text-transform:uppercase; color:{AMIC_RED};">
        Inscription confirmée
      </p>

      <h1 style="margin:0 0 20px; font-family:Arial, Helvetica, sans-serif; font-size:20px; color:{AMIC_NAVY};">
        {webinar_title}
      </h1>

      <p style="margin:0 0 16px; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY}; line-height:1.6;">
        Bonjour {recipient_name},<br><br>
        Nous avons le plaisir de vous confirmer votre inscription à ce webinaire organisé par l'AMIC.
      </p>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f9fafb; border-radius:8px; padding:16px 20px; margin:0 0 20px;">
        <tr>
          <td style="padding:6px 0; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY};">
            <strong style="color:{AMIC_RED};">Date&nbsp;:</strong> {activity_date}
          </td>
        </tr>
        {platform_row}
        {meeting_url_row}
        {password_row}
      </table>

      {instructions_block}

      <p style="margin:0 0 16px; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY}; line-height:1.6;">
        Vous trouverez ci-joint la fiche complète du webinaire au format PDF.
      </p>

      <p style="margin:24px 0 0; font-family:Arial, Helvetica, sans-serif; font-size:14px; color:{AMIC_NAVY};">
        Cordialement,<br>
        <strong>L'équipe AMIC</strong>
      </p>
    """

    html_content = _amic_email_wrapper(inner_html)

    try:
        result = send_email(
            recipient_email=recipient_email,
            recipient_name=recipient_name,
            subject=f"Confirmation de votre inscription — {webinar_title}",
            html_content=html_content,
            attachment_content=attachment_content,
            attachment_name=attachment_name,
        )

        logger.info(
            "Email de confirmation webinaire envoyé avec succès à %s pour '%s'",
            _mask_emails(recipient_email),
            webinar_title,
        )

        return result

    except Exception:
        logger.exception(
            "Échec de l'envoi de l'email de confirmation webinaire à %s pour '%s'",
            _mask_emails(recipient_email),
            webinar_title,
        )
        return None
