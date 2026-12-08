# Data migration to seed the Sticker Album catalog so fresh deploys and
# isolated test databases have the 24 default stickers without manual CLI import.

from django.db import migrations


def seed_stickers(apps, schema_editor):
    Sticker = apps.get_model('rewards', 'Sticker')
    from rewards.importing import load_sticker_records, sticker_defaults

    for idx, record in enumerate(load_sticker_records()):
        slug = record.get('slug')
        emoji = record.get('emoji')
        if not slug or not emoji:
            continue
        Sticker.objects.get_or_create(slug=slug, defaults=sticker_defaults(record, idx))


class Migration(migrations.Migration):

    dependencies = [
        ('rewards', '0005_sticker'),
    ]

    operations = [
        migrations.RunPython(seed_stickers, migrations.RunPython.noop),
    ]

