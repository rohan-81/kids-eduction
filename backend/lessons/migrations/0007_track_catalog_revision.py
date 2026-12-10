from django.db import migrations


def install_revision_tracker(apps, schema_editor):
    schema_editor.execute(
        'CREATE TABLE lessons_catalog_revision ('
        'id INTEGER PRIMARY KEY CHECK (id = 1), revision BIGINT NOT NULL)'
    )
    schema_editor.execute('INSERT INTO lessons_catalog_revision VALUES (1, 0)')
    update_revision = 'UPDATE lessons_catalog_revision SET revision = revision + 1 WHERE id = 1'
    if schema_editor.connection.vendor == 'postgresql':
        schema_editor.execute(
            'CREATE FUNCTION lessons_bump_catalog_revision() RETURNS trigger '
            f'LANGUAGE plpgsql AS $$ BEGIN {update_revision}; RETURN NULL; END; $$'
        )
        schema_editor.execute(
            'CREATE TRIGGER lessons_track_catalog_revision '
            'AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON lessons_lesson '
            'FOR EACH STATEMENT EXECUTE FUNCTION lessons_bump_catalog_revision()'
        )
    elif schema_editor.connection.vendor == 'sqlite':
        for event in ('INSERT', 'UPDATE', 'DELETE'):
            schema_editor.execute(
                f'CREATE TRIGGER lessons_track_catalog_{event.lower()} AFTER {event} ON lessons_lesson '
                f'BEGIN {update_revision}; END'
            )


def uninstall_revision_tracker(apps, schema_editor):
    if schema_editor.connection.vendor == 'postgresql':
        schema_editor.execute('DROP TRIGGER lessons_track_catalog_revision ON lessons_lesson')
        schema_editor.execute('DROP FUNCTION lessons_bump_catalog_revision()')
    elif schema_editor.connection.vendor == 'sqlite':
        for event in ('insert', 'update', 'delete'):
            schema_editor.execute(f'DROP TRIGGER lessons_track_catalog_{event}')
    schema_editor.execute('DROP TABLE lessons_catalog_revision')


class Migration(migrations.Migration):
    dependencies = [('lessons', '0006_update_lesson_knowledge')]
    operations = [migrations.RunPython(install_revision_tracker, uninstall_revision_tracker)]
