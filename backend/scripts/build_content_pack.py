"""
Builds backend/media/content_pack_v2.zip containing all compressed remote media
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

from config.content_pack import PACK_VERSION, build_pack  # noqa: E402

MEDIA_DIR = BACKEND_DIR / 'media'


def main() -> Path:
    out = build_pack(MEDIA_DIR, PACK_VERSION)
    print(f"Built {out} ({out.stat().st_size / 1048576.0:.2f} MB)")
    return out


if __name__ == '__main__':
    main()
