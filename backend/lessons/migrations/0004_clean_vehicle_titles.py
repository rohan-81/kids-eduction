from django.db import migrations


TITLE_UPDATES = {
    'veh-car': ('Car (Automobile) • મોટરકાર • कार', 'Car • મોટરકાર • कार'),
    'veh-train': (
        'Train (Railway) • રેલગાડી (છુક છુક) • रेलगाड़ी',
        'Train • રેલગાડી • रेलगाड़ी',
    ),
    'veh-ship': (
        'Big Ship • મોટું જહાજ • पानी का जहाज़ (शिप)',
        'Big Ship • મોટું જહાજ • पानी का जहाज़',
    ),
    'veh-fire-truck': (
        'Fire Engine • અગ્નિશામક ગાડી • दमकल गाड़ी (फायर ब्रिगेड)',
        'Fire Engine • અગ્નિશામક ગાડી • दमकल गाड़ी',
    ),
}


def clean_vehicle_titles(apps, schema_editor):
    Lesson = apps.get_model('lessons', 'Lesson')
    lessons = Lesson.objects.using(schema_editor.connection.alias)
    for lesson_id, (old_title, title) in TITLE_UPDATES.items():
        lessons.filter(stable_id=lesson_id, title=old_title).update(title=title)


class Migration(migrations.Migration):
    dependencies = [('lessons', '0003_characterasset')]
    operations = [migrations.RunPython(clean_vehicle_titles, migrations.RunPython.noop)]
