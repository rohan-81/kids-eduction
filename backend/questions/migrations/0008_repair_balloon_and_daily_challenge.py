# Data migration to remove unwanted English balloon labels from Gujarati and Hindi
# balloon-pop prompts and ensure multilingual daily-challenge rows stay synced on existing DBs.

import json
import re
from pathlib import Path
from django.db import migrations


BALLOON_EN_PAREN_RE = re.compile(r'\s*\([A-Za-z][A-Za-z\s]*Balloon\)', re.IGNORECASE)


def _strip_balloon_en(text):
    if not isinstance(text, str):
        return text
    cleaned = BALLOON_EN_PAREN_RE.sub('', text)
    return re.sub(r'\s{2,}', ' ', cleaned).strip()


def repair_balloon_and_daily_challenge(apps, schema_editor):
    Question = apps.get_model('questions', 'Question')
    using_alias = schema_editor.connection.alias
    rows = Question.objects.using(using_alias)

    # 1. Strip unwanted English parentheticals from gu/hi balloon-pop rows while preserving IDs & answers.
    for q in rows.filter(question_type='balloon-pop', language__in=['gu', 'hi']).iterator():
        updates = {}
        new_text = _strip_balloon_en(q.question_text)
        if new_text != q.question_text:
            updates['question_text'] = new_text
        new_audio = _strip_balloon_en(q.audio_text)
        if new_audio != q.audio_text:
            updates['audio_text'] = new_audio
        if updates:
            rows.filter(pk=q.pk).update(**updates)

    # 2. On databases that already have daily-challenge content seeded, ensure gu/hi/en rows exist.
    if not rows.filter(question_type='daily-challenge').exists():
        return

    export_path = Path(__file__).resolve().parents[2] / 'data_exports' / 'kidszone_data.json'
    if not export_path.exists():
        return

    try:
        data = json.loads(export_path.read_text(encoding='utf-8'))
    except Exception:
        return

    for q_data in data.get('questions', []):
        if q_data.get('game_type') != 'daily-challenge':
            continue
        stable_id = str(q_data.get('stable_id') or '').strip()
        if not stable_id:
            continue
        defaults = {
            'question_type': 'daily-challenge',
            'category': q_data.get('category', 'general'),
            'language': q_data.get('language', 'gu'),
            'age_group': q_data.get('age_group', 'all'),
            'question_text': q_data.get('question_text', ''),
            'options': q_data.get('options', []),
            'correct_answer': str(q_data.get('correct_answer', '')),
            'correct_option_id': str(q_data.get('correct_option_id', '')),
            'points': q_data.get('points', 15),
            'difficulty': q_data.get('difficulty', 1),
            'is_active': True,
        }
        rows.update_or_create(stable_id=stable_id, defaults=defaults)


class Migration(migrations.Migration):

    dependencies = [
        ('questions', '0007_repair_hindi_question_script'),
    ]

    operations = [
        migrations.RunPython(repair_balloon_and_daily_challenge, migrations.RunPython.noop),
    ]
