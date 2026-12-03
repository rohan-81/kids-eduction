from django.urls import path
from .views import (
    RegisterView,
    LoginView,
    UserMeView,
    LogoutView,
    SessionView,
    DeleteAccountView,
    ForgotPasswordView,
    VerifyResetOtpView,
    ResetPasswordView,
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('me/', UserMeView.as_view(), name='user-me'),
    path('session/', SessionView.as_view(), name='session'),
    path('delete-account/', DeleteAccountView.as_view(), name='delete-account'),
    path('forgot-password/', ForgotPasswordView.as_view(), name='forgot-password'),
    path('verify-reset-otp/', VerifyResetOtpView.as_view(), name='verify-reset-otp'),
    path('reset-password/', ResetPasswordView.as_view(), name='reset-password'),
]

