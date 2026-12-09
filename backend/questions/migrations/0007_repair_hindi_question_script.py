from django.db import migrations


GUJARATI_TO_HINDI = str.maketrans('૦૧૨૩૪૫૬૭૮૯', '०१२३४५६७८९')


def repair_text(value):
    if isinstance(value, str):
        return value.translate(GUJARATI_TO_HINDI).replace('इनમેં', 'इनमें')
    return value


def repair_hindi_questions(apps, schema_editor):
    Question = apps.get_model('questions', 'Question')
    rows = Question.objects.using(schema_editor.connection.alias)
    fields = ('question_text', 'audio_text', 'display_visual', 'explanation', 'hint')
    for question in rows.filter(language='hi').iterator():
        updates = {}
        for field in fields:
            original = getattr(question, field)
            repaired = repair_text(original)
            if repaired != original:
                updates[field] = repaired
        if isinstance(question.options, list):
            options = [
                {**option, 'label': repair_text(option['label'])}
                if isinstance(option, dict) and 'label' in option else option
                for option in question.options
            ]
            if options != question.options:
                updates['options'] = options
            ids = {str(option.get('id')) for option in options if isinstance(option, dict)}
            repaired_answer = repair_text(question.correct_answer)
            if question.correct_answer not in ids and repaired_answer != question.correct_answer:
                updates['correct_answer'] = repaired_answer
        if updates:
            rows.filter(pk=question.pk).update(**updates)


class Migration(migrations.Migration):
    dependencies = [('questions', '0006_repair_blank_correct_option_id')]
    operations = [migrations.RunPython(repair_hindi_questions, migrations.RunPython.noop)]
