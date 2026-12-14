import html
import os
import smtplib
from email.message import EmailMessage


class EmailConfigurationError(ValueError):
    pass


class EmailDeliveryError(RuntimeError):
    pass


def get_smtp_config():
    smtp_host = os.getenv("SMTP_HOST", "smtp-relay.brevo.com").strip()
    smtp_username = os.getenv("SMTP_USERNAME", "").strip()
    smtp_password = os.getenv("SMTP_PASSWORD", "").strip()
    sender = os.getenv("SMTP_FROM", "").strip()
    smtp_use_tls = os.getenv("SMTP_USE_TLS", "true").strip().lower()

    if not smtp_username or not smtp_password or not sender:
        raise EmailConfigurationError(
            "Email delivery is not configured. Set SMTP_USERNAME, "
            "SMTP_PASSWORD, and SMTP_FROM."
        )

    try:
        smtp_port = int(os.getenv("SMTP_PORT", "587").strip())
    except ValueError as error:
        raise EmailConfigurationError("SMTP_PORT must be a valid port number.") from error

    if not 1 <= smtp_port <= 65535:
        raise EmailConfigurationError("SMTP_PORT must be between 1 and 65535.")
    if smtp_use_tls not in {"true", "false", "1", "0", "yes", "no"}:
        raise EmailConfigurationError("SMTP_USE_TLS must be true or false.")

    return {
        "smtp_host": smtp_host,
        "smtp_port": smtp_port,
        "smtp_username": smtp_username,
        "smtp_password": smtp_password,
        "smtp_from": sender,
        "smtp_use_tls": smtp_use_tls in {"true", "1", "yes"},
    }


def _send_email(email: str, subject: str, text_body: str, html_body: str):
    config = get_smtp_config()
    message = EmailMessage()
    message["From"] = config["smtp_from"]
    message["To"] = email
    message["Subject"] = subject
    message.set_content(text_body)
    message.add_alternative(html_body, subtype="html")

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
        raise EmailDeliveryError("The SMTP server could not send the email.") from error


def send_password_reset_code(email: str, code: str):
    text_body = (
        "Use this 6-digit code to reset your KaryaSetu password: "
        f"{code}\n\n"
        "The code expires in 10 minutes. If you did not request a reset, "
        "you can ignore this email."
    )
    html_body = (
        "<p>Use this 6-digit code to reset your KaryaSetu password:</p>"
        f"<p><strong>{html.escape(code)}</strong></p>"
        "<p>The code expires in 10 minutes. If you did not request a reset, "
        "you can ignore this email.</p>"
    )
    _send_email(email, "Reset your KaryaSetu password", text_body, html_body)


def send_registration_verification_code(email: str, code: str):
    text_body = (
        "Use this 6-digit code to verify your KaryaSetu email address: "
        f"{code}\n\n"
        "The code expires in 10 minutes. If you did not start this registration, "
        "you can ignore this email."
    )
    html_body = (
        "<p>Use this 6-digit code to verify your KaryaSetu email address:</p>"
        f"<p><strong>{html.escape(code)}</strong></p>"
        "<p>The code expires in 10 minutes. If you did not start this registration, "
        "you can ignore this email.</p>"
    )
    _send_email(
        email,
        "Verify your KaryaSetu email address",
        text_body,
        html_body,
    )
