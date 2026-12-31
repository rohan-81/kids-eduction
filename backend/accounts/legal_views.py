import html
from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.middleware.csrf import get_token
from django.http import HttpResponse
from django.views import View
from django.db import transaction
from rest_framework.throttling import BaseThrottle
from .legal_copy import legal_text
from .views import (
    LOGIN_MAX_FAILURES, LOGIN_WINDOW_SECONDS, _increment_bucket, _is_bucket_limited,
    _clear_bucket, _revoke_all_user_tokens, _send_delete_code, _verify_otp_for_user,
)

User = get_user_model()



def _requested_language(request):
    language = request.GET.get('lang', 'en')
    return language if language in ('en', 'gu', 'hi') else 'en'


def _html_shell(title: str, body: str, language: str) -> HttpResponse:
    page = f"""<!DOCTYPE html>
<html lang="{language}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{html.escape(title)} - Clevo Kids</title>
  <style>
    body {{ font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #FAF9F6; color: #1E293B; margin: 0; padding: 24px 16px; }}
    .card {{ max-width: 760px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 20px; padding: 28px; box-shadow: 0 4px 20px rgba(15, 23, 42, 0.05); }}
    h1 {{ margin-top: 0; color: #0F172A; font-size: 26px; }}
    h2 {{ color: #1E293B; font-size: 18px; margin-top: 22px; }}
    p, li {{ line-height: 1.6; color: #475569; }}
    .badge {{ display: inline-block; background: #EFF6FF; color: #1D4ED8; border: 1px solid #BFDBFE; border-radius: 999px; padding: 6px 14px; font-weight: 700; font-size: 13px; margin-bottom: 12px; }}
    .alert {{ padding: 12px 14px; border-radius: 12px; margin: 14px 0; font-weight: 600; }}
    .alert-ok {{ background: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0; }}
    .alert-err {{ background: #FEF2F2; color: #991B1B; border: 1px solid #FECACA; }}
    label {{ display: block; font-weight: 600; margin-top: 12px; margin-bottom: 6px; }}
    input[type="text"], input[type="password"] {{ width: 100%; box-sizing: border-box; padding: 11px 12px; border: 1px solid #CBD5E1; border-radius: 10px; font-size: 15px; }}
    button {{ margin-top: 18px; background: #DC2626; color: #FFFFFF; border: none; border-radius: 12px; padding: 12px 20px; font-size: 15px; font-weight: 700; cursor: pointer; }}
    a {{ color: #0284C7; }}
  </style>
</head>
<body>
  <div class="card">
    {body}
  </div>
</body>
</html>"""
    return HttpResponse(page, content_type='text/html; charset=utf-8', headers={'Content-Language': language})


class PublicPrivacyPolicyView(View):
    def get(self, request):
        language = _requested_language(request)
        safe_email = html.escape(settings.SUPPORT_EMAIL or '')
        support_heading = legal_text(language, '8. Contact Support')
        email_label = legal_text(language, 'Email:')
        contact = f'<h2>{support_heading}</h2><p>{email_label} <a href="mailto:{safe_email}">{safe_email}</a></p>' if safe_email else ''
        settings_label = legal_text(language, 'Settings &gt; Data Management')
        delete_label = legal_text(language, 'Public Account Deletion Page')
        deletion_help = legal_text(
            language,
            'Parents can permanently delete their account and all associated child profiles inside the app ({settings}) or via our {deletion_page}.',
        ).format(
            settings=f'<strong>{settings_label}</strong>',
            deletion_page=f'<a href="/delete-account/?lang={language}">{delete_label}</a>',
        )
        body = f"""
        <div class="badge">{legal_text(language, 'Clevo Kids Family Privacy Policy')}</div>
        <h1>{legal_text(language, 'Privacy Policy')}</h1>
        <p><strong>{legal_text(language, 'Zero Ads &amp; Zero Tracking:')}</strong> {legal_text(language, 'Clevo Kids contains no third-party advertisements, no behavioral analytics, and never sells personal data.')}</p>
        <h2>{legal_text(language, '1. Information We Collect')}</h2>
        <ul>
          <li><strong>{legal_text(language, 'Guest Mode:')}</strong> {legal_text(language, 'Child nicknames, age group, avatar, and learning progress stay strictly on your device.')}</li>
          <li><strong>{legal_text(language, 'Parent Account:')}</strong> {legal_text(language, 'Parent username, email address (for cloud sync &amp; OTP password reset), hashed password, and child learning progress.')}</li>
        </ul>
        <h2>{legal_text(language, '2. Permissions &amp; Voice (TTS)')}</h2>
        <p>{legal_text(language, 'Clevo Kids does not request microphone or camera permissions and never records children&apos;s voices. Lessons and stories are read aloud by the device&apos;s own speech voice or by recorded audio included in the app; no text or child name is sent to our server or any other service to create speech. On the website (a computer browser), if the browser has no Gujarati or Hindi voice, an open-source voice model is downloaded from Hugging Face and runs inside the browser; only the model files are requested, and no text or child data goes to our server or to Hugging Face. The mobile app uses only the phone&apos;s voice and audio included in the app.')}</p>
        <h2>{legal_text(language, '3. Infrastructure &amp; Data Hosting')}</h2>
        <p>{legal_text(language, 'Cloud account data is hosted on managed cloud infrastructure (Render application server and managed PostgreSQL database) with HTTPS encryption in transit.')}</p>
        <h2>{legal_text(language, '4. Parent Controls')}</h2>
        <p>{legal_text(language, 'Some parent settings use a Parental Gate or an optional profile PIN.')}</p>
        <h2>{legal_text(language, '5. Account &amp; Data Deletion')}</h2>
        <p>{deletion_help}</p>
        <h2>{legal_text(language, '6. Consent &amp; Your Rights')}</h2>
        <p>{legal_text(language, 'A parent or guardian (18+) gives consent when an account is created, and we keep a record of it. You can ask to see, correct or erase your and your child&apos;s data. You can withdraw consent at any time by deleting the account. Leaderboard consent can be switched off in Settings.')}</p>
        <h2>{legal_text(language, '7. Retention &amp; Grievances')}</h2>
        <p>{legal_text(language, 'Data is kept while the account exists and is removed when you delete the account. For questions or complaints write to our support email; we reply within 90 days. If you are not satisfied, you may complain to the Data Protection Board of India.')}</p>
        {contact}
        """
        return _html_shell(legal_text(language, 'Privacy Policy'), body, language)


class PublicDeleteAccountView(View):
    def _render_form(self, request, message: str = '', is_error: bool = False, status: int = 200) -> HttpResponse:
        csrf_token = html.escape(get_token(request))
        alert = ''
        if message:
            cls = 'alert-err' if is_error else 'alert-ok'
            alert = f'<div class="alert {cls}">{html.escape(legal_text(_requested_language(request), message))}</div>'
        language = _requested_language(request)
        safe_email = html.escape(settings.SUPPORT_EMAIL or '')
        contact = f'<a href="mailto:{safe_email}">{safe_email}</a> &middot;' if safe_email else ''
        body = f"""
        <h1>{legal_text(language, 'Delete Clevo Kids Parent Account')}</h1>
        <p>{legal_text(language, 'This permanently deletes your Parent account, all child profiles, learning progress, coins, stars, and session tokens.')}</p>
        {alert}
        <form method="post" action="/delete-account/?lang={language}">
          <input type="hidden" name="csrfmiddlewaretoken" value="{csrf_token}" />
          <label for="identifier">{legal_text(language, 'Parent Username or Email')}</label>
          <input id="identifier" name="identifier" type="text" required autocomplete="username" />
          <label for="password">{legal_text(language, 'Password')}</label>
          <input id="password" name="password" type="password" autocomplete="current-password" />
          <p>{legal_text(language, 'If you signed up with Google, request a code and enter it below.')}</p>
          <label for="otp">{legal_text(language, 'Email deletion code')}</label>
          <input id="otp" name="otp" type="text" inputmode="numeric" maxlength="6" autocomplete="one-time-code" />
          <label style="display:flex;align-items:center;gap:8px;font-weight:500;">
            <input type="checkbox" name="confirm" value="yes" required />
            {legal_text(language, 'I understand this permanently deletes my account and all child data.')}
          </label>
          <button type="submit">{legal_text(language, 'Permanently Delete Account')}</button>
          <button type="submit" name="action" value="send_code" formnovalidate>{legal_text(language, 'Send deletion code')}</button>
        </form>
        <p style="margin-top:20px;">{legal_text(language, 'Need help?')} {contact} <a href="/privacy-policy/?lang={language}">{legal_text(language, 'Privacy Policy')}</a>.</p>
        """
        response = _html_shell(legal_text(language, 'Delete Account'), body, language)
        response.status_code = status
        return response

    def get(self, request):
        return self._render_form(request)

    def post(self, request):
        identifier = (request.POST.get('identifier') or '').strip()[:254]
        password = request.POST.get('password') or ''
        otp = (request.POST.get('otp') or '').strip()
        send_code = request.POST.get('action') == 'send_code'
        confirm = request.POST.get('confirm') == 'yes'
        if not identifier or (not send_code and (not confirm or not (password or otp))):
            return self._render_form(request, 'Enter your username or email and confirm with your password or email code.', is_error=True)

        ip = BaseThrottle().get_ident(request)
        if _increment_bucket('web_delete_ip', ip, LOGIN_WINDOW_SECONDS) > LOGIN_MAX_FAILURES:
            return self._render_form(request, 'Too many attempts. Please try again later.', is_error=True, status=429)

        user_obj = User.objects.filter(username__iexact=identifier, is_active=True).first()
        if not user_obj and '@' in identifier:
            user_obj = User.objects.filter(email__iexact=identifier, is_active=True).order_by('id').first()
        if send_code:
            if user_obj and not user_obj.has_usable_password():
                _send_delete_code(user_obj)
            return self._render_form(request, 'If the account uses Google sign-in, a deletion code will be emailed.')

        bucket = str(user_obj.pk) if user_obj else identifier
        if _is_bucket_limited('web_delete_account', bucket, LOGIN_MAX_FAILURES, LOGIN_WINDOW_SECONDS):
            return self._render_form(request, 'Too many attempts. Please try again later.', is_error=True, status=429)
        if user_obj and not user_obj.has_usable_password():
            authed, _ = _verify_otp_for_user(otp, '', consume=True, user=user_obj, purpose='delete')
        else:
            authed = authenticate(request, username=user_obj.username if user_obj else identifier, password=password) if password else None
        if not authed or not user_obj or authed.pk != user_obj.pk:
            _increment_bucket('web_delete_account', bucket, LOGIN_WINDOW_SECONDS)
            return self._render_form(request, 'Invalid credentials or expired deletion code.', is_error=True)

        with transaction.atomic():
            _revoke_all_user_tokens(authed)
            authed.delete()
            _clear_bucket('web_delete_account', bucket)
        return self._render_form(request, 'Your Clevo Kids Parent account and all associated child data have been permanently deleted.')
