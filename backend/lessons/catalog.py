"""
Which completion ids are real.

The app reports finished lessons, stories and rhymes by id in one list. Only ids that exist in the
shipped content (data_exports/kidszone_data.json) or in the database may count toward certificates,
stars or coins; anything else is an invented id.
"""
import json
import logging
from functools import lru_cache
from pathlib import Path

from rhymes.models import Rhyme
from stories.models import Story

from .models import Lesson

logger = logging.getLogger(__name__)

EXPORT_FILE = Path(__file__).resolve().parent.parent / 'data_exports' / 'kidszone_data.json'
RHYME_PREFIX = 'rhyme-'


def _rhyme_completion_id(slug):
    """The app completes a rhyme as 'rhyme-<id>' (see app/rhymes.tsx)."""
    return RHYME_PREFIX + slug.removeprefix(RHYME_PREFIX)


@lru_cache(maxsize=1)
def _exported_ids():
    try:
        data = json.loads(EXPORT_FILE.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        logger.exception('Content export is unreadable; only database content is recognised')
        return frozenset()
    ids = {lesson['id'] for group in data.get('lessons', {}).values() for lesson in group}
    ids.update(story['id'] for story in data.get('stories', []))
    ids.update(_rhyme_completion_id(rhyme['slug']) for rhyme in data.get('rhymes', []))
    return frozenset(ids)


def known_completion_ids(slugs):
    """The subset of `slugs` that are real lessons, stories or rhymes."""
    slugs = set(slugs)
    known = slugs & _exported_ids()
    rest = slugs - known
    if rest:  # content added by an admin after the last export
        known.update(Lesson.objects.filter(stable_id__in=rest).values_list('stable_id', flat=True))
        known.update(Story.objects.filter(slug__in=rest).values_list('slug', flat=True))
        rhymes = {s.removeprefix(RHYME_PREFIX) for s in rest if s.startswith(RHYME_PREFIX)}
        if rhymes:
            known.update(
                rest & {_rhyme_completion_id(s) for s in Rhyme.objects.filter(slug__in=rhymes).values_list('slug', flat=True)}
            )
    return known
