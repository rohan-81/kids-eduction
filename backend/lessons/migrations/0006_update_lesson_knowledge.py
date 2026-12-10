import json
from pathlib import Path

from django.db import migrations


def update_lesson_knowledge(apps, schema_editor):
    Lesson = apps.get_model('lessons', 'Lesson')
    lessons = Lesson.objects.using(schema_editor.connection.alias)
    path = Path(__file__).resolve().parents[2] / 'data_exports' / 'lesson_knowledge_updates.json'
    updates = json.loads(path.read_text(encoding='utf-8'))

    for lesson in lessons.filter(stable_id__in=updates):
        update = updates[lesson.stable_id]
        data = {
            **(lesson.lesson_data or {}),
            'cardKnowledge': update['knowledge'],
            'cardKnowledgeJunior': update['junior'],
        }
        if 'audioPromptEn' in update:
            data['audioPromptEn'] = update['audioPromptEn']
        fields = {'lesson_data': data}
        for source, column in (
            ('exampleWord', 'example_word'), ('subtitle', 'subtitle'), ('phonetic', 'phonetic')
        ):
            if source in update:
                fields[column] = update[source]
        lessons.filter(pk=lesson.pk).update(**fields)


class Migration(migrations.Migration):
    dependencies = [('lessons', '0005_update_lesson_cards')]
    operations = [migrations.RunPython(update_lesson_knowledge, migrations.RunPython.noop)]
