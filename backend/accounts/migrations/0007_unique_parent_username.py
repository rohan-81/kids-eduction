from django.conf import settings
from django.db import migrations
from django.db.models import Count
from django.db.models.functions import Lower


def check_usernames(apps, schema_editor):
    users = apps.get_model(settings.AUTH_USER_MODEL).objects.using(schema_editor.connection.alias)
    if users.values(normalized_username=Lower('username')).annotate(total=Count('pk')).filter(total__gt=1).exists():
        raise RuntimeError(
            'Case-insensitive parent usernames are already duplicated. Resolve those usernames '
            'before applying the unique index. No accounts were changed by this migration.'
        )


class Migration(migrations.Migration):
    dependencies = [
        ('accounts', '0006_web_author'),
        ('auth', '0012_alter_user_first_name_max_length'),
    ]

    operations = [
        migrations.RunPython(check_usernames, migrations.RunPython.noop),
        migrations.RunSQL(
            'CREATE UNIQUE INDEX accounts_parent_username_ci ON auth_user (LOWER(username))',
            'DROP INDEX accounts_parent_username_ci',
        ),
    ]
