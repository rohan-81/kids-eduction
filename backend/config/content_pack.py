"""Builds the offline content pack (`content_pack_<version>.zip`) from the files in MEDIA_ROOT.

The zip is about 30 MB and is made only from files that are already in git, so it is NOT kept in
git (every new version would add another 30 MB to the repository for good). The server builds it
the first time a phone asks for it, and `python scripts/build_content_pack.py` builds it by hand.
"""
import json
import os
import re
import zipfile
from pathlib import Path

# Must match CONTENT_PACK_VERSION in src/services/contentPackService.ts. Bump both when pack
# files are replaced under the same names, so phones with an older pack download the new one.
PACK_VERSION = 'v2'
# Published Android builds still request v1 on clean installs.
SUPPORTED_PACK_VERSIONS = (PACK_VERSION, 'v1')

INCLUDE_SUBDIRS = [
    'characters',
    'app_assets',
    'audio/animals',
    'rhymes/audio',
    'stories',
]

PACK_NAME_RE = re.compile(r'^content_pack_(v\d+)\.zip$')


def pack_filename(version: str = PACK_VERSION) -> str:
    return f'content_pack_{version}.zip'


def build_pack(media_root, version: str = PACK_VERSION) -> Path:
    """Writes `<media_root>/content_pack_<version>.zip` and returns its path.

    The zip is written to a temporary file first and then moved into place, so a phone never
    receives a half-written pack and two builds at once cannot corrupt each other.
    """
    media_dir = Path(media_root)
    out_zip = media_dir / pack_filename(version)
    tmp_zip = media_dir / f'.{pack_filename(version)}.{os.getpid()}.tmp'
    manifest_files = []
    try:
        # Media files (.webp, .mp3) are already compressed; ZIP_STORED gives near-identical size
        # while eliminating slow inflate decompression in JS on mobile.
        with zipfile.ZipFile(tmp_zip, 'w', compression=zipfile.ZIP_STORED) as zf:
            for sub in INCLUDE_SUBDIRS:
                sub_dir = media_dir / sub
                if not sub_dir.exists():
                    continue
                for fp in sorted(sub_dir.rglob('*')):
                    if not fp.is_file() or fp.name.startswith('.'):
                        continue
                    arcname = fp.relative_to(media_dir).as_posix()
                    zf.write(fp, arcname)
                    manifest_files.append(arcname)
            zf.writestr('manifest.json', json.dumps({'version': version, 'file_count': len(manifest_files)}))
        os.replace(tmp_zip, out_zip)
    finally:
        if tmp_zip.exists():
            tmp_zip.unlink()
    return out_zip
