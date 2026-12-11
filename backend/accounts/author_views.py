from django import forms
from django.contrib.auth.forms import PasswordChangeForm
from django.contrib.auth.hashers import make_password
from django.middleware.csrf import rotate_token
from django.shortcuts import redirect, render
from django.utils import timezone
from django.utils.crypto import constant_time_compare
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods, require_POST
from rest_framework.throttling import BaseThrottle

from .models import WebAuthor
from .views import _clear_bucket, _increment_bucket


SESSION_KEY = 'web_author'
SESSION_SECONDS = 8 * 60 * 60
LOGIN_WINDOW_SECONDS = 15 * 60


class WebAuthorLoginForm(forms.Form):
    username = forms.CharField(max_length=150, widget=forms.TextInput(attrs={'autocomplete': 'username'}))
    password = forms.CharField(
        max_length=4096, strip=False, widget=forms.PasswordInput(attrs={'autocomplete': 'current-password'}),
    )


def _current_author(request):
    session = request.session.get(SESSION_KEY)
    if not session:
        return None
    author = WebAuthor.objects.filter(pk=session['id'], is_active=True).first()
    if (
        author
        and session['expires'] > timezone.now().timestamp()
        and constant_time_compare(session['hash'], author.get_session_auth_hash())
    ):
        return author
    request.session.pop(SESSION_KEY, None)
    return None


def _start_session(request, author):
    request.session.cycle_key()
    rotate_token(request)
    request.session[SESSION_KEY] = {
        'id': author.pk,
        'hash': author.get_session_auth_hash(),
        'expires': int(timezone.now().timestamp()) + SESSION_SECONDS,
    }


@never_cache
@require_http_methods(['GET', 'POST'])
def author_login(request):
    if _current_author(request):
        return redirect('author-home')
    form = WebAuthorLoginForm(request.POST if request.method == 'POST' else None)
    status = 200
    if request.method == 'POST' and form.is_valid():
        username = form.cleaned_data['username'].lower()
        ip = BaseThrottle().get_ident(request) or 'unknown'
        account_network = f'{username}|{ip}'
        if (
            _increment_bucket('author_network', ip, LOGIN_WINDOW_SECONDS) > 50
            or _increment_bucket('author_login', account_network, LOGIN_WINDOW_SECONDS) > 10
            or _increment_bucket('author_account', username, LOGIN_WINDOW_SECONDS) > 20
        ):
            form.add_error(None, 'Too many sign-in attempts. Please try again later.')
            status = 429
        else:
            author = WebAuthor.objects.filter(username__iexact=username, is_active=True).first()
            password = form.cleaned_data['password']
            if author and author.check_password(password):
                _clear_bucket('author_login', account_network)
                _clear_bucket('author_account', username)
                WebAuthor.objects.filter(pk=author.pk).update(last_login=timezone.now())
                _start_session(request, author)
                return redirect('author-home')
            if author is None:
                make_password(password)
            form.add_error(None, 'Invalid author username or password.')
    return render(request, 'accounts/author_form.html', {
        'heading': 'Author sign in', 'form': form, 'submit_label': 'Sign in',
    }, status=status)


@never_cache
@require_http_methods(['GET'])
def author_home(request):
    author = _current_author(request)
    if author is None:
        return redirect('author-login')
    return render(request, 'accounts/author_home.html', {'author': author})


@never_cache
@require_http_methods(['GET', 'POST'])
def author_password_change(request):
    author = _current_author(request)
    if author is None:
        return redirect('author-login')
    form = PasswordChangeForm(author, request.POST if request.method == 'POST' else None)
    if request.method == 'POST' and form.is_valid():
        form.save()
        _start_session(request, author)
        return redirect('author-home')
    return render(request, 'accounts/author_form.html', {
        'heading': 'Change author password', 'form': form, 'submit_label': 'Change password',
    })


@never_cache
@require_POST
def author_logout(request):
    if request.session.pop(SESSION_KEY, None) is not None:
        request.session.cycle_key()
        rotate_token(request)
    return redirect('author-login')
