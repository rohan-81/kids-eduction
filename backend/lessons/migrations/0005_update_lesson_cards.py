import json
from pathlib import Path

from django.db import migrations


def update_lesson_cards(apps, schema_editor):
    alias = schema_editor.connection.alias
    Lesson = apps.get_model('lessons', 'Lesson')
    Category = apps.get_model('lessons', 'Category')
    payload_path = Path(__file__).resolve().parents[2] / 'data_exports' / 'lesson_card_updates.json'
    updates = json.loads(payload_path.read_text(encoding='utf-8'))
    for lesson in Lesson.objects.using(alias).filter(stable_id__in=updates):
        update = updates[lesson.stable_id]
        fields = {'lesson_data': dict(lesson.lesson_data or {})}
        if 'title' in update:
            fields['title'] = update['title']
        if 'knowledge' in update:
            fields['lesson_data']['cardKnowledge'] = update['knowledge']
        if 'prompt' in update:
            fields['lesson_data']['cardPrompt'] = update['prompt']
        Lesson.objects.using(alias).filter(pk=lesson.pk).update(**fields)

    Category.objects.using(alias).filter(slug='gk-states').update(
        title='States, Territories & Capitals',
        title_gujarati='રાજ્યો, કેન્દ્રશાસિત પ્રદેશો અને પાટનગર',
        title_hindi='राज्य, केंद्रशासित प्रदेश और राजधानियाँ',
        description='Indian states, union territories and their capitals',
    )


class Migration(migrations.Migration):
    dependencies = [('lessons', '0004_clean_vehicle_titles')]
    operations = [migrations.RunPython(update_lesson_cards, migrations.RunPython.noop)]
