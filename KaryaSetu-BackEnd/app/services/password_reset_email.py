import html
import html
import os
import smtplib
from email.message import EmailMessage
from urllib.parse import quote, urlsplit


class PasswordResetEmailConfigurationError(ValueError):
    pass


class PasswordResetEmailDeliveryError(RuntimeError):
    pass


def get_password_reset_email_config():
    smtp_host = os.getenv("SMTP_HOST", "smtp-relay.brevo.com").strip()
    smtp_username = os.getenv("SMTP_USERNAME", "").strip()
    smtp_password = os.getenv("SMTP_PASSWORD", "").strip()
    sender = os.getenv("SMTP_FROM", "").strip()
    frontend_base_url = os.getenv("FRONTEND_BASE_URL", "").strip()
    smtp_use_tls = os.getenv("SMTP_USE_TLS", "true").strip().lower()

    if not smtp_username or not smtp_password or not sender or not frontend_base_url:
        raise PasswordResetEmailConfigurationError(
            "Password reset email is not configured. Set SMTP_USERNAME, "
            "SMTP_PASSWORD, SMTP_FROM, and FRONTEND_BASE_URL."
        )

    try:
        smtp_port = int(os.getenv("SMTP_PORT", "587").strip())
    except ValueError as error:
        raise PasswordResetEmailConfigurationError(
            "SMTP_PORT must be a valid port number."
        ) from error

    if not 1 <= smtp_port <= 65535:
        raise PasswordResetEmailConfigurationError(
            "SMTP_PORT must be between 1 and 65535."
        )
    if smtp_use_tls not in {"true", "false", "1", "0", "yes", "no"}:
        raise PasswordResetEmailConfigurationError(
            "SMTP_USE_TLS must be true or false."
        )

    parsed_url = urlsplit(frontend_base_url)
    if parsed_url.scheme not in {"http", "https"} or not parsed_url.netloc:
        raise PasswordResetEmailConfigurationError(
            "FRONTEND_BASE_URL must be an absolute HTTP or HTTPS URL."
        )

    return {
        "smtp_host": smtp_host,
        "smtp_port": smtp_port,
        "smtp_username": smtp_username,
        "smtp_password": smtp_password,
        "smtp_from": sender,
        "smtp_use_tls": smtp_use_tls in {"true", "1", "yes"},
        "frontend_base_url": frontend_base_url.rstrip("/"),
    }


def send_password_reset_email(email: str, token: str):
    config = get_password_reset_email_config()
    reset_url = (
        f"{config['frontend_base_url']}/?reset_token={quote(token, safe='')}"
    )
    escaped_url = html.escape(reset_url, quote=True)
    message = EmailMessage()
    message["From"] = config["smtp_from"]
    message["To"] = email
    message["Subject"] = "Reset your KaryaSetu password"
    message.set_content(
        "Use the following link to reset your KaryaSetu password. "
        "This link expires in 20 minutes:\n\n"
        f"{reset_url}\n\n"
        "If you did not request a password reset, you can ignore this email."
    )
    message.add_alternative(
        "<p>Use the link below to reset your KaryaSetu password. "
        "It expires in 20 minutes.</p>"
        f'<p><a href="{escaped_url}">Reset your password</a></p>'
        "<p>If you did not request a password reset, you can ignore this email.</p>",
        subtype="html",
    )

    try:
        smtp_class = smtplib.SMTP_SSL if config["smtp_port"] == 465 else smtplib.SMTP
        with smtp_class(
            config["smtp_host"],
            config["smtp_port"],
            timeout=10,
        ) as server:
            if config["smtp_use_tls"] and config["smtp_port"] != 465:
                server.starttls()
            server.login(config["smtp_username"], config["smtp_password"])
            server.send_message(message)
    except (smtplib.SMTPException, OSError) as error:
        raise PasswordResetEmailDeliveryError(
            "Brevo SMTP could not send the password reset email."
        ) from error
