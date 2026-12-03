from django.db import migrations

# (story, scene, wrong text, corrected text)
FIXES = [
    ('story-lion-mouse', 2, 'સિંહ ગુસ્સે થઈને ઉંદરને', 'સિંહે ગુસ્સે થઈને ઉંદરને'),
    ('story-ant-dove', 4, 'તેનો નિશાન ચૂકી ગયો', 'તેનું નિશાન ચૂકી ગયું'),
    ('story-fox-grapes', 2, 'ઝૂમખાં ખૂબ ઊંચાઈ પર હતા.', 'ઝૂમખાં ખૂબ ઊંચાઈ પર હતાં.'),
    ('story-crow', 2, 'માટીનો કૂંજો (ઘડો)', 'માટીનો ઘડો'),
]


def fix_text(apps, schema_editor):
    """Gujarati grammar fixes, so the page text matches the narration recordings."""
    StoryScene = apps.get_model('stories', 'StoryScene')
    for story_id, number, wrong, right in FIXES:
        for scene in StoryScene.objects.filter(story_id=story_id, scene_number=number, text_gujarati__contains=wrong):
            scene.text_gujarati = scene.text_gujarati.replace(wrong, right)
            scene.save(update_fields=['text_gujarati'])


class Migration(migrations.Migration):

    dependencies = [
        ('stories', '0002_crow_story_art'),
    ]

    operations = [
        migrations.RunPython(fix_text, migrations.RunPython.noop),
    ]
