"""
Builds the supported offline content packs in backend/media containing all compressed remote media
(characters, app_assets, animal audio, rhymes audio, stories) so the mobile app
can download everything in a single fast request on first launch and work 100% offline.

The zip is not kept in git. The server also builds it by itself the first time a phone asks
for it (see config/media.py), so running this script is only needed to build it ahead of time,
e.g. as the last step of the Render build command.

Usage:
    python backend/scripts/build_content_pack.py
"""
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from config.content_pack import SUPPORTED_PACK_VERSIONS, build_pack  # noqa: E402

MEDIA_DIR = BACKEND_DIR / 'media'


def main() -> None:
    for version in SUPPORTED_PACK_VERSIONS:
        out = build_pack(MEDIA_DIR, version)
        print(f"Built {out} ({out.stat().st_size / 1048576.0:.2f} MB)")


if __name__ == '__main__':
    main()
