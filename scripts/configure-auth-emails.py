#!/usr/bin/env python3

import json
import os
import re
import html
from pathlib import Path
from datetime import datetime
from getpass import getpass
from urllib.request import Request, urlopen
from urllib.error import HTTPError

os.umask(0o077)

print("=" * 65)
print("AFRO TRUST INVESTMENTS LTD")
print("BRANDED AUTHENTICATION EMAIL CONFIGURATION")
print("=" * 65)

project = input("Supabase Project Reference: ").strip()
token = getpass("Supabase Personal Access Token: ").strip()

if not re.fullmatch(r"[a-z0-9]{10,40}", project):
    raise SystemExit("Invalid project reference.")

if not token:
    raise SystemExit("Access token required.")

url = (
    "https://api.supabase.com/v1/projects/"
    + project + "/config/auth"
)

headers = {
    "Authorization": f"Bearer {token}",
    "Content-Type": "application/json",
}

def request(method, payload=None):
    req = Request(
        url,
        headers=headers,
        method=method,
        data=json.dumps(payload).encode()
        if payload is not None else None,
    )

    try:
        with urlopen(req, timeout=60) as response:
            raw = response.read()
            return json.loads(raw) if raw else {}
    except HTTPError as error:
        raise SystemExit(
            f"Supabase API returned HTTP {error.code}. "
            "Check your project reference, token and permissions."
        )

NAVY = "#102A43"
ORANGE = "#E89024"

def button(label):
    return f"""
    <table role="presentation" cellspacing="0"
           cellpadding="0" style="margin:28px 0;">
      <tr>
        <td bgcolor="{ORANGE}"
            style="border-radius:6px;">
          <a href="{{{{ .ConfirmationURL }}}}"
             style="display:inline-block;padding:16px 28px;
                    color:#102A43;font-weight:bold;
                    text-decoration:none;">
            {html.escape(label)}
          </a>
        </td>
      </tr>
    </table>
    """

def template(title, content, action=None):
    return f"""
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport"
      content="width=device-width, initial-scale=1">
</head>
<body style="margin:0;background:#F1F5F9;
             font-family:Arial,Helvetica,sans-serif;
             color:#334155;">

<table role="presentation" width="100%"
       cellspacing="0" cellpadding="0">
<tr><td align="center" style="padding:30px 12px;">

<table role="presentation" width="100%"
       cellspacing="0" cellpadding="0"
       style="max-width:620px;background:#FFFFFF;
              border-radius:10px;overflow:hidden;">

<tr>
<td style="background:{NAVY};padding:32px;
           text-align:center;color:#FFFFFF;">

<h1 style="margin:0;font-size:25px;">
AFRO TRUST
</h1>

<p style="margin:8px 0;color:#FFFFFF;
          letter-spacing:3px;font-size:13px;">
INVESTMENTS LTD
</p>

<p style="color:{ORANGE};font-size:13px;">
Growing Wealth. Building Futures.
</p>

</td>
</tr>

<tr>
<td style="background:{ORANGE};height:5px;"></td>
</tr>

<tr>
<td style="padding:35px;line-height:1.7;">

<p style="font-size:12px;letter-spacing:2px;
          color:#64748B;">
ACCOUNT &amp; SECURITY SERVICES
</p>

<h2 style="color:{NAVY};font-size:24px;">
{html.escape(title)}
</h2>

{content}

{button(action) if action else ""}

<p>Kind regards,<br>
<strong>Afro Trust Investments Ltd</strong><br>
Account and Security Team</p>

</td>
</tr>

<tr>
<td style="padding:25px 35px;background:#F8FAFC;
           border-top:1px solid #E2E8F0;
           font-size:12px;color:#64748B;">

<strong>Security reminder</strong>

<p>Never share your password, verification codes
or account recovery links with anyone.</p>

<p>This is an automated account communication.
Please use our official support channels
if you require assistance.</p>

<p>Afro Trust Investments Ltd<br>
Uganda, East Africa</p>

<p>&copy; {datetime.now().year}
Afro Trust Investments Ltd.</p>

</td>
</tr>

</table>
</td></tr>
</table>
</body>
</html>
"""

payload = {}

def auth_email(key, subject, title, content, action=None):
    payload[f"mailer_subjects_{key}"] = subject
    payload[f"mailer_templates_{key}_content"] = template(
        title, content, action
    )

def notification(key, subject, title, content):
    payload[f"mailer_notifications_{key}_enabled"] = True

    auth_email(
        key + "_notification",
        subject,
        title,
        content
    )

# 1. EMAIL CONFIRMATION

auth_email(
    "confirmation",
    "Welcome to Afro Trust - Verify Your Email",
    "Welcome to Afro Trust Investments",
    """
    <p>Thank you for registering with Afro Trust Investments.</p>

    <p>Our platform connects customers, businesses,
    suppliers, professionals and investment opportunities.</p>

    <p>Please verify your email address to complete
    your registration.</p>

    <p>If you did not create this account,
    you may safely ignore this email.</p>
    """,
    "Verify Email Address"
)

# 2. PASSWORD RECOVERY

auth_email(
    "recovery",
    "Afro Trust - Reset Your Password",
    "Reset Your Password",
    """
    <p>We received a request to reset the password
    associated with your Afro Trust account.</p>

    <p>Click the button below to securely create
    a new password.</p>

    <p>You do not need to remember your previous password.</p>

    <p>This recovery link is time-limited.
    If it expires, please request a new one.</p>

    <p>If you did not request a password reset,
    you may safely ignore this email.</p>
    """,
    "Reset My Password"
)

# 3. MAGIC LINK

auth_email(
    "magic_link",
    "Your Secure Afro Trust Sign-in Link",
    "Secure Account Sign-in",
    """
    <p>A secure sign-in link has been requested
    for your Afro Trust account.</p>

    <p>Use the button below to access your account.
    Do not forward this email to another person.</p>
    """,
    "Sign In Securely"
)

# 4. ACCOUNT INVITATION

auth_email(
    "invite",
    "You Are Invited to Join Afro Trust",
    "Your Afro Trust Invitation",
    """
    <p>You have been invited to join the
    Afro Trust Investments platform.</p>

    <p>Please accept your invitation to continue
    with your account setup.</p>

    <p>Your account access will depend on the
    permissions and responsibilities assigned to you.</p>
    """,
    "Accept Invitation"
)

# 5. REAUTHENTICATION

auth_email(
    "reauthentication",
    "Afro Trust Security Verification Code",
    "Verify Your Identity",
    """
    <p>Additional verification is required
    to complete a sensitive account action.</p>

    <div style="background:#F1F5F9;
                padding:25px;text-align:center;
                font-size:30px;font-weight:bold;
                letter-spacing:7px;color:#102A43;">
        {{ .Token }}
    </div>

    <p>Enter this code only on the official
    Afro Trust platform.</p>

    <p>Do not share this code with anyone.</p>
    """
)

# 6. EMAIL CHANGE

auth_email(
    "email_change",
    "Afro Trust - Confirm Your New Email Address",
    "Confirm Your New Email Address",
    """
    <p>A request has been made to change
    your registered email address.</p>

    <p>Requested email address:
    <strong>{{ .NewEmail }}</strong></p>

    <p>Please confirm this change using
    the secure button below.</p>

    <p>If you did not request this change,
    contact our support team.</p>
    """,
    "Confirm Email Change"
)

# 7. PASSWORD CHANGED

notification(
    "password_changed",
    "Afro Trust Security Alert - Password Changed",
    "Your Password Has Been Changed",
    """
    <p>The password associated with your
    Afro Trust account has been changed.</p>

    <p>If you authorized this action,
    no further action is required.</p>

    <p>If you did not make this change,
    reset your password and contact support immediately.</p>
    """
)

# 8. EMAIL CHANGED

notification(
    "email_changed",
    "Afro Trust Security Alert - Email Changed",
    "Your Email Address Has Changed",
    """
    <p>Your registered email address has changed.</p>

    <p>Previous email: {{ .OldEmail }}<br>
    New email: {{ .Email }}</p>

    <p>If you did not authorize this change,
    contact support immediately.</p>
    """
)

# 9. PHONE CHANGED

notification(
    "phone_changed",
    "Afro Trust Security Alert - Phone Number Changed",
    "Your Phone Number Has Changed",
    """
    <p>Your registered phone number has changed.</p>

    <p>Previous number: {{ .OldPhone }}<br>
    New number: {{ .Phone }}</p>

    <p>Contact support if you did not authorize
    this change.</p>
    """
)

# 10. MFA ENROLLED

notification(
    "mfa_factor_enrolled",
    "Afro Trust - New Security Method Added",
    "Additional Account Protection",
    """
    <p>A new authentication method has been
    added to your account.</p>

    <p>Verification method: {{ .FactorType }}</p>

    <p>If you did not authorize this action,
    contact support immediately.</p>
    """
)

# 11. MFA REMOVED

notification(
    "mfa_factor_unenrolled",
    "Afro Trust Security Alert - Security Method Removed",
    "Authentication Method Removed",
    """
    <p>An authentication method has been removed
    from your account.</p>

    <p>Removed method: {{ .FactorType }}</p>

    <p>Review your account security if you did
    not authorize this action.</p>
    """
)

# 12. IDENTITY LINKED

notification(
    "identity_linked",
    "Afro Trust - New Sign-in Method Linked",
    "New Sign-in Method",
    """
    <p>A new sign-in method has been linked
    to your Afro Trust account.</p>

    <p>Provider: {{ .Provider }}<br>
    Account: {{ .Email }}</p>

    <p>Contact support if this action was unauthorized.</p>
    """
)

# 13. IDENTITY UNLINKED

notification(
    "identity_unlinked",
    "Afro Trust Security Alert - Sign-in Method Removed",
    "Sign-in Method Removed",
    """
    <p>A sign-in method has been removed
    from your Afro Trust account.</p>

    <p>Provider: {{ .Provider }}<br>
    Account: {{ .Email }}</p>

    <p>Contact support if you did not authorize
    this action.</p>
    """
)

# BACKUP EXISTING CONFIGURATION

print("\nRetrieving existing email configuration...")

current = request("GET")

missing = sorted(set(payload) - set(current))

if missing:
    print("\nUnsupported or unavailable settings:")
    for key in missing:
        print(" -", key)

    raise SystemExit(
        "Stopped before making changes. "
        "Review the available API configuration."
    )

stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")

backup = (
    Path.home()
    / "afro-trust-secure-backups"
    / "auth-email-templates"
    / stamp
)

backup.mkdir(parents=True, exist_ok=False)

previous = {
    key: current[key]
    for key in payload
}

(backup / "original-templates.json").write_text(
    json.dumps(previous, indent=2),
    encoding="utf-8"
)

(backup / "new-templates.json").write_text(
    json.dumps(payload, indent=2),
    encoding="utf-8"
)

(backup / "recovery-preview.html").write_text(
    payload["mailer_templates_recovery_content"],
    encoding="utf-8"
)

print("\nPASS: Existing configuration backed up.")
print("Backup:", backup)

print("\nTemplates prepared:", 13)
print("Configuration settings:", len(payload))
print("Project:", project)

confirm = input(
    "\nApply branded email templates? (yes/no): "
).strip().lower()

if confirm != "yes":
    raise SystemExit("Cancelled. No remote changes made.")

request("PATCH", payload)

verified = request("GET")

differences = [
    key for key, value in payload.items()
    if verified.get(key) != value
]

if differences:
    print("\nWARNING: Verification differences:")
    for key in differences:
        print(" -", key)

    raise SystemExit(
        "Review the remote configuration. "
        "Original templates are backed up."
    )

print("\n" + "=" * 65)
print("PASS: AFRO TRUST EMAIL CONFIGURATION COMPLETE")
print("=" * 65)

print("13 branded email templates configured.")
print("7 security notifications enabled.")
print("Existing templates backed up.")
print("Remote configuration verified.")
print("No user records or passwords modified.")
print("No SMTP or redirect settings modified.")
print("\nBackup location:", backup)
