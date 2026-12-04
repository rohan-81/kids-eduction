from django.db import migrations

EAGLE = '\U0001F985'
CROW = '\U0001F426\u200D\u2B1B'


def use_crow(apps, schema_editor):
    """The Clever Crow was illustrated with an eagle."""
    Story = apps.get_model('stories', 'Story')
    StoryScene = apps.get_model('stories', 'StoryScene')
    Story.objects.filter(slug='story-crow', cover_image=EAGLE).update(cover_image=CROW)
    for scene in StoryScene.objects.filter(story_id='story-crow', illustration__contains=EAGLE):
        scene.illustration = scene.illustration.replace(EAGLE, CROW)
        scene.save(update_fields=['illustration'])


class Migration(migrations.Migration):

    dependencies = [
        ('stories', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(use_crow, migrations.RunPython.noop),
    ]
