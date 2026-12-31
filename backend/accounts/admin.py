from django import forms
from django.contrib import admin
from django.contrib.auth.password_validation import validate_password

from .models import ConsentRecord, WebAuthor


class WebAuthorAdminForm(forms.ModelForm):
    new_password = forms.CharField(
        required=False, strip=False, widget=forms.PasswordInput(attrs={'autocomplete': 'new-password'}),
        help_text='Set an initial password or leave blank to keep the existing password.',
    )

    class Meta:
        model = WebAuthor
        fields = ('username', 'is_active', 'new_password')

    def clean_new_password(self):
        password = self.cleaned_data['new_password']
        if not password:
            if not self.instance.pk:
                raise forms.ValidationError('An initial password is required.')
            return password

        validate_password(password, WebAuthor(username=self.cleaned_data.get('username', '')))
        return password

    def save(self, commit=True):
        author = super().save(commit=False)
        if self.cleaned_data['new_password']:
            author.set_password(self.cleaned_data['new_password'])
        if commit:
            author.save()
        return author


@admin.register(WebAuthor)
class WebAuthorAdmin(admin.ModelAdmin):
    form = WebAuthorAdminForm
    list_display = ('username', 'is_active')
    search_fields = ('username',)


@admin.register(ConsentRecord)
class ConsentRecordAdmin(admin.ModelAdmin):
    list_display = ('user', 'notice_version', 'method', 'language', 'created_at')
    search_fields = ('user__username', 'user__email')
    readonly_fields = ('user', 'notice_version', 'method', 'language', 'created_at')

    def has_add_permission(self, request):
        return False
