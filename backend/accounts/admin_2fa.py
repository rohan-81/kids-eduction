"""RFC 6238 TOTP Two-Factor Authentication & recovery codes for Django Admin (zero external deps)."""
import base64
import hashlib
import hmac
import html
import secrets
import struct
import time
from urllib.parse import quote, urlencode

from django.conf import settings
from django.contrib.admin.views.decorators import staff_member_required
from django.db import transaction
from django.http import HttpResponse
from django.shortcuts import redirect
from django.utils import timezone
from django.utils.http import url_has_allowed_host_and_scheme

from .models import AdminTwoFactorDevice

SESSION_2FA_KEY = 'admin_2fa_verified_uid'
TOTP_STEP_SECONDS = 30
TOTP_DIGITS = 6


def generate_base32_secret(num_bytes: int = 20) -> str:
    return base64.b32encode(secrets.token_bytes(num_bytes)).decode('ascii').rstrip('=')


def _normalize_b32(secret: str) -> bytes:
    cleaned = secret.strip().replace(' ', '').upper()
    pad = (-len(cleaned)) % 8
    return base64.b32decode(cleaned + ('=' * pad), casefold=True)


def generate_totp(secret_b32: str, timestep: int | None = None) -> str:
    if timestep is None:
        timestep = int(time.time()) // TOTP_STEP_SECONDS
    key = _normalize_b32(secret_b32)
    msg = struct.pack('>Q', int(timestep))
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = (struct.unpack('>I', digest[offset:offset + 4])[0] & 0x7FFFFFFF) % (10 ** TOTP_DIGITS)
    return str(code_int).zfill(TOTP_DIGITS)


def verify_totp_code(
    secret_b32: str,
    submitted_code: str,
    last_timestep: int | None = None,
    window: int = 1,
    now: float | None = None,
) -> tuple[bool, int | None]:
    code = (submitted_code or '').strip().replace(' ', '')
    if not code.isdigit() or len(code) != TOTP_DIGITS:
        return False, None
    current_step = int((now if now is not None else time.time()) // TOTP_STEP_SECONDS)
    for delta in range(-window, window + 1):
        step = current_step + delta
        if last_timestep is not None and step <= last_timestep:
            continue
        expected = generate_totp(secret_b32, step)
        if hmac.compare_digest(code, expected):
            return True, step
    return False, None


def _hash_recovery_code(user_id: int, raw_code: str) -> str:
    normalized = raw_code.strip().upper().replace('-', '')
    msg = f'admin2fa:{user_id}:{normalized}'.encode('utf-8')
    return hmac.new(settings.SECRET_KEY.encode('utf-8'), msg, hashlib.sha256).hexdigest()


def generate_recovery_codes(user_id: int, count: int = 8) -> tuple[list[str], list[str]]:
    raw_codes: list[str] = []
    hashed: list[str] = []
    for _ in range(count):
        token = secrets.token_hex(4).upper()
        formatted = f'{token[:4]}-{token[4:]}'
        raw_codes.append(formatted)
        hashed.append(_hash_recovery_code(user_id, formatted))
    return raw_codes, hashed


def build_otpauth_uri(user, secret_b32: str) -> str:
    label = quote(f'ClevoKidsAdmin:{user.username}')
    query = urlencode({'secret': secret_b32, 'issuer': 'ClevoKidsAdmin', 'digits': TOTP_DIGITS, 'period': TOTP_STEP_SECONDS})
    return f'otpauth://totp/{label}?{query}'


def _admin_prefix() -> str:
    return '/' + (getattr(settings, 'ADMIN_URL_PATH', 'admin/') or 'admin/').lstrip('/')


def _safe_next(request, fallback: str) -> str:
    nxt = (request.GET.get('next') or request.POST.get('next') or '').strip()
    if nxt and url_has_allowed_host_and_scheme(nxt, allowed_hosts={request.get_host()}, require_https=request.is_secure()):
        return nxt
    return fallback


class AdminTwoFactorMiddleware:
    """Requires TOTP verification on admin routes once a staff user enables 2FA (or when ADMIN_REQUIRE_2FA is True)."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        prefix = _admin_prefix()
        if request.path.startswith(prefix):
            rel = request.path[len(prefix):].lstrip('/')
            exempt = rel.startswith(('login/', 'logout/', '2fa/', 'jsi18n/'))
            user = getattr(request, 'user', None)
            if not exempt and user is not None and user.is_authenticated and user.is_staff:
                device = AdminTwoFactorDevice.objects.filter(user=user, is_enabled=True).first()
                if device is not None:
                    if request.session.get(SESSION_2FA_KEY) != user.pk:
                        return redirect(f'{prefix}2fa/verify/?next={quote(request.get_full_path())}')
                elif getattr(settings, 'ADMIN_REQUIRE_2FA', False):
                    return redirect(f'{prefix}2fa/setup/?next={quote(request.get_full_path())}')
        return self.get_response(request)


def _render_html(title: str, body: str, status: int = 200) -> HttpResponse:
    page = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{html.escape(title)}</title>
  <style>
    body {{ font-family: system-ui, -apple-system, sans-serif; background: #F8FAFC; color: #0F172A; margin: 0; padding: 32px 16px; }}
    .card {{ max-width: 480px; margin: 0 auto; background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 14px; padding: 24px; }}
    h1 {{ font-size: 20px; margin: 0 0 12px 0; }}
    p {{ font-size: 14px; color: #334155; line-height: 1.5; }}
    .secret {{ background: #F1F5F9; padding: 10px 12px; border-radius: 8px; font-family: monospace; font-size: 14px; word-break: break-all; margin: 12px 0; }}
    .err {{ background: #FEE2E2; color: #991B1B; padding: 10px 12px; border-radius: 8px; font-size: 13px; margin-bottom: 12px; }}
    .codes {{ display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 12px 0; font-family: monospace; font-size: 13px; }}
    .code-item {{ background: #F8FAFC; border: 1px solid #CBD5E1; padding: 6px 8px; border-radius: 6px; text-align: center; }}
    input[type="text"] {{ width: 100%; box-sizing: border-box; padding: 10px 12px; font-size: 16px; border: 1px solid #94A3B8; border-radius: 8px; margin-bottom: 12px; }}
    button {{ background: #1D4ED8; color: #FFFFFF; border: none; border-radius: 8px; padding: 10px 16px; font-size: 14px; font-weight: 600; cursor: pointer; }}
  </style>
</head>
<body>
  <div class="card">{body}</div>
</body>
</html>"""
    return HttpResponse(page, status=status)


@staff_member_required
def admin_2fa_setup_view(request):
    prefix = _admin_prefix()
    next_url = _safe_next(request, prefix)
    device, _ = AdminTwoFactorDevice.objects.get_or_create(
        user=request.user,
        defaults={'secret_b32': generate_base32_secret()},
    )
    error = ''
    if request.method == 'POST':
        code = request.POST.get('code', '')
        ok, step = verify_totp_code(device.secret_b32, code, device.last_timestep)
        if not ok:
            error = 'Invalid authenticator code. Check your 6-digit TOTP app and try again.'
        else:
            raw_recovery, hashes = generate_recovery_codes(request.user.pk)
            device.is_enabled = True
            device.last_timestep = step
            device.enabled_at = timezone.now()
            device.recovery_hashes = hashes
            device.save(update_fields=['is_enabled', 'last_timestep', 'enabled_at', 'recovery_hashes'])
            request.session[SESSION_2FA_KEY] = request.user.pk
            codes_html = ''.join(f'<div class="code-item">{html.escape(c)}</div>' for c in raw_recovery)
            return _render_html(
                'Admin 2FA Enabled',
                f'<h1>Two-Factor Authentication Enabled</h1>'
                f'<p>Store these single-use recovery codes safely. They are only shown once:</p>'
                f'<div class="codes">{codes_html}</div>'
                f'<p><a href="{html.escape(next_url)}">Continue to Clevo Kids Admin</a></p>',
            )

    from django.middleware.csrf import get_token
    csrf_tok = html.escape(get_token(request))
    csrf_input = f'<input type="hidden" name="csrfmiddlewaretoken" value="{csrf_tok}">'
    uri = build_otpauth_uri(request.user, device.secret_b32)
    err_html = f'<div class="err">{html.escape(error)}</div>' if error else ''
    return _render_html(
        'Enable Admin 2FA',
        f'<h1>Enroll Admin Two-Factor Authentication</h1>'
        f'<p>Add this TOTP key to Google Authenticator or Authy, then confirm with a 6-digit code:</p>'
        f'<div class="secret">Secret: {html.escape(device.secret_b32)}<br/><small>{html.escape(uri)}</small></div>'
        f'{err_html}'
        f'<form method="post">{csrf_input}'
        f'<input type="hidden" name="next" value="{html.escape(next_url)}">'
        f'<input type="text" name="code" inputmode="numeric" autocomplete="one-time-code" placeholder="6-digit TOTP code" required>'
        f'<button type="submit">Activate 2FA</button></form>',
    )


@staff_member_required
def admin_2fa_verify_view(request):
    prefix = _admin_prefix()
    next_url = _safe_next(request, prefix)
    device = AdminTwoFactorDevice.objects.filter(user=request.user, is_enabled=True).first()
    if device is None:
        return redirect(f'{prefix}2fa/setup/?next={quote(next_url)}')

    error = ''
    if request.method == 'POST':
        submitted = (request.POST.get('code') or '').strip()
        ok, step = verify_totp_code(device.secret_b32, submitted, device.last_timestep)
        if ok:
            device.last_timestep = step
            device.save(update_fields=['last_timestep'])
            request.session[SESSION_2FA_KEY] = request.user.pk
            return redirect(next_url)

        candidate_hash = _hash_recovery_code(request.user.pk, submitted)
        with transaction.atomic():
            locked = AdminTwoFactorDevice.objects.select_for_update().get(pk=device.pk)
            hashes = list(locked.recovery_hashes or [])
            matched_idx = next((idx for idx, h in enumerate(hashes) if hmac.compare_digest(h, candidate_hash)), None)
            if matched_idx is not None:
                hashes.pop(matched_idx)
                locked.recovery_hashes = hashes
                locked.save(update_fields=['recovery_hashes'])
                request.session[SESSION_2FA_KEY] = request.user.pk
                return redirect(next_url)

        error = 'Invalid verification or recovery code.'

    from django.middleware.csrf import get_token
    csrf_tok = html.escape(get_token(request))
    err_html = f'<div class="err">{html.escape(error)}</div>' if error else ''
    return _render_html(
        'Admin 2FA Verification',
        f'<h1>Two-Factor Verification Required</h1>'
        f'<p>Enter a 6-digit code from your authenticator app or an 8-character recovery code.</p>'
        f'{err_html}'
        f'<form method="post"><input type="hidden" name="csrfmiddlewaretoken" value="{csrf_tok}">'
        f'<input type="hidden" name="next" value="{html.escape(next_url)}">'
        f'<input type="text" name="code" autocomplete="one-time-code" placeholder="123456 or ABCD-1234" required>'
        f'<button type="submit">Verify</button></form>',
        status=401 if error else 200,
    )
