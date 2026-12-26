import logging
import smtplib
from email.message import EmailMessage
from html import escape

from app.core.config import settings

log = logging.getLogger("landfall")


def send_invite(to: str, workspace: str, inviter: str, link: str) -> bool:
    """True if a mail server took the message. The app shows a copyable link either way."""
    s = settings()
    if not s.smtp_host or not s.mail_from:
        return False
    m = EmailMessage()
    m["From"], m["To"], m["Subject"] = s.mail_from, to, f"Join {' '.join(workspace.split())} on Landfall"
    m.set_content(f"{inviter} invited you to {workspace} on Landfall.\n\nOpen this link to join:\n{link}\n\nIt works once and expires in 7 days.\n")
    m.add_alternative(f"""<div style="background:#ffe0dc;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#12384a">
<div style="max-width:480px;margin:0 auto;background:#fffdf8;border:1px solid #12384a;padding:32px"><p style="margin:0 0 28px;font-weight:800">Landfall</p>
<h1 style="margin:0 0 14px;font-size:32px;line-height:1.05">Join {escape(workspace)}</h1><p style="margin:0 0 26px;font-size:16px;line-height:1.5">{escape(inviter)}
   invited you.</p>
<a href="{escape(link)}" style="display:inline-block;background:#c8361f;color:#ffffff;padding:15px 24px;border-radius:99px;font-weight:800;text-decoration:none">See the invite</a>
<p style="margin:26px 0 0;font-size:14px;line-height:1.5">This link works once and expires in 7 days.</p></div></div>""", subtype="html")
    try:
        with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=8) as smtp:
            if s.smtp_user:
                smtp.starttls()
                smtp.login(s.smtp_user, s.smtp_password)
            smtp.send_message(m)
        return True
    except (OSError, smtplib.SMTPException) as e:
        log.warning("invite email failed", extra={"error": type(e).__name__})
        return False
