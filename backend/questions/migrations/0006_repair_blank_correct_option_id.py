# Data migration to repair Question rows (e.g., odd-one-out) that were stored with a blank
# correct_option_id, using either their explicit valid correct_answer or the verified kidszone_data.json export.

import json
from pathlib import Path
from django.db import migrations


def repair_blank_correct_option_ids(apps, schema_editor):
    Question = apps.get_model('questions', 'Question')
    export_path = Path(__file__).resolve().parents[2] / 'data_exports' / 'kidszone_data.json'
    trusted_by_stable_id = {}
    if export_path.exists():
        try:
            data = json.loads(export_path.read_text(encoding='utf-8'))
            for row in data.get('questions', []):
                sid = str(row.get('stable_id') or '').strip()
                cid = str(row.get('correct_option_id') or '').strip()
                if sid and cid:
                    trusted_by_stable_id[sid] = (cid, row.get('options') or [])
        except Exception:
            pass

    for q in Question.objects.all():
        opts = q.options if isinstance(q.options, list) else []
        if not opts:
            continue
        opt_ids = {str(o.get('id', '')).strip() for o in opts if isinstance(o, dict) and o.get('id') is not None}
        cur_cid = str(q.correct_option_id or '').strip()
        if cur_cid in opt_ids:
            continue

        resolved = None
        raw_ans = str(q.correct_answer or '').strip()
        if raw_ans in opt_ids:
            resolved = raw_ans
        elif raw_ans:
            matches = [
                str(o.get('id', '')).strip()
                for o in opts
                if isinstance(o, dict) and str(o.get('label', '')).strip().lower() == raw_ans.lower()
            ]
            if len(matches) == 1 and matches[0] in opt_ids:
                resolved = matches[0]

        if not resolved and q.stable_id in trusted_by_stable_id:
            trusted_cid, trusted_opts = trusted_by_stable_id[q.stable_id]
            if trusted_cid in opt_ids and len(trusted_opts) == len(opts):
                resolved = trusted_cid

        if resolved:
            q.correct_option_id = resolved
            q.correct_answer = resolved
            q.save(update_fields=['correct_option_id', 'correct_answer'])


class Migration(migrations.Migration):

    dependencies = [
        ('questions', '0005_alter_question_age_group_and_more'),
    ]

    operations = [
        migrations.RunPython(repair_blank_correct_option_ids, migrations.RunPython.noop),
    ]

