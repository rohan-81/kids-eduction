"""
Generates the 32 KidsZone story page pictures (8 stories x 4 pages, 640x420 WebP) in the same
painted 3D style as the covers (scripts/generate_story_covers.py): each page reuses its story's
cover environment and places the 3D characters to match what happens on that page.

Usage (from the project root):
    python scripts/generate_story_pages.py . [story-crow ...]
Writes backend/media/app_assets/stories/<story>_p<page>.webp (registered in STORY_IMAGE_MAP).
After regenerating: bump STORY_ART_VERSION in src/utils/storyArt.ts and run
backend/scripts/build_content_pack.py.
"""
import inspect
import math
import sys
import textwrap
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(ROOT / 'scripts'))
_argv = sys.argv
sys.argv = [_argv[0], str(ROOT)]
import generate_story_covers as gc  # noqa: E402  (reads ROOT from sys.argv at import)
sys.argv = _argv

CHARS = ROOT / 'backend' / 'media' / 'characters'
OUT_DIR = ROOT / 'backend' / 'media' / 'app_assets' / 'stories'
P, W, H = gc.P, gc.W, gc.H


def _character(name, height, flip=False):
    """Cover loader, preferring the high-res 3D .webp renders over legacy .png sprites."""
    key = (name, height, flip)
    if key in gc._char_cache:
        return gc._char_cache[key]
    path = CHARS / f'3d_{name}.webp'
    if not path.exists():
        path = CHARS / f'3d_{name}.png'
    im = Image.open(path).convert('RGBA')
    im = im.crop(im.split()[3].point(lambda a: 255 if a > 24 else 0).getbbox())
    im = gc.strip_ground_plate(im)
    im = im.crop(im.split()[3].point(lambda a: 255 if a > 24 else 0).getbbox())
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    ph = P(height)
    im = im.resize((int(im.width * ph / im.height), ph), Image.LANCZOS)
    gc._char_cache[key] = im
    return im


gc.character = _character
_real_place = gc.place


def backdrop(scene_fn, drop=()):
    """The cover environment without its placed characters (and without the named code blocks)."""
    fn = scene_fn
    if drop:
        src = textwrap.dedent(inspect.getsource(scene_fn))
        for start, end in drop:
            a, b = src.index(start), src.index(end)
            src = src[:a] + src[b:]
        ns = dict(vars(gc))
        ns['place'] = lambda *a, **k: 0
        exec(src, ns)
        fn = ns[scene_fn.__name__]
    gc.place = lambda *a, **k: 0
    try:
        return fn()
    finally:
        gc.place = _real_place


def place(c, name, cx, ground_y, height, flip=False, shadow=True, rotate=0):
    if rotate:
        im = _character(name, height, flip).rotate(rotate, resample=Image.BICUBIC, expand=True)
    else:
        im = _character(name, height, flip)
    if shadow:
        gc.shadow(c, cx, ground_y - 2, im.width / gc.S * 0.42, max(4, height * 0.045), 0.36, blur=5)
    c.alpha_composite(im, (int(P(cx) - im.width / 2), int(P(ground_y) - im.height)))


def float_char(c, name, cx, cy, height, flip=False, rotate=0):
    """A flying / floating character: soft ground shadow far below, no contact shadow."""
    place(c, name, cx, cy, height, flip, shadow=False, rotate=rotate)


def zzz(c, x, y):
    layer = gc.new_layer()
    d = ImageDraw.Draw(layer)
    for k, s in enumerate((14, 18, 23)):
        px, py = x + k * 16, y - k * 18
        d.line([(P(px), P(py)), (P(px + s), P(py)), (P(px), P(py + s)), (P(px + s), P(py + s))],
               fill=gc.hexc('#FFFFFF', 235), width=P(3.2), joint='curve')
    c.alpha_composite(layer)


def drops(c, pts, color='#7DD3FC'):
    for (x, y) in pts:
        gc.put_ball(c, x, y, 9, 13, color, '#E0F2FE', '#0284C7')


def rain(c, seed=1, dark=0.32):
    shade = Image.new('RGBA', (W, H), (40, 52, 80, int(255 * dark)))
    c.alpha_composite(shade)
    for (x, y, s) in ((120, 40, 1.1), (300, 30, 1.3), (500, 45, 1.0)):
        gc.put_ball(c, x, y, 160 * s, 62 * s, '#64748B', '#94A3B8', '#334155')
    layer = gc.new_layer()
    d = ImageDraw.Draw(layer)
    import random
    rnd = random.Random(seed)
    for _ in range(90):
        x, y = rnd.uniform(0, 640), rnd.uniform(60, 420)
        d.line([(P(x), P(y)), (P(x - 6), P(y + 18))], fill=gc.hexc('#DBEAFE', 170), width=P(1.6))
    c.alpha_composite(layer)


def heart(c, x, y, r=14, color='#F43F5E'):
    gc.put_ball(c, x - r * 0.45, y, r * 1.2, r * 1.1, color, '#FDA4AF', '#BE123C')
    gc.put_ball(c, x + r * 0.45, y, r * 1.2, r * 1.1, color, '#FDA4AF', '#BE123C')
    layer = gc.new_layer()
    ImageDraw.Draw(layer).polygon([(P(x - r * 1.0), P(y + r * 0.2)), (P(x + r * 1.0), P(y + r * 0.2)), (P(x), P(y + r * 1.25))],
                                  fill=gc.hexc(color))
    c.alpha_composite(layer)


def rope_net(c, cx, top, bottom, half_w):
    """A hunter's rope net draped over a character (diamond mesh with knots)."""
    layer = gc.new_layer()
    d = ImageDraw.Draw(layer)
    rope = gc.hexc('#8B5A2B', 235)
    step = 22
    for k in range(-12, 13):
        x0 = cx + k * step
        d.line([(P(x0 - (bottom - top) * 0.55), P(bottom)), (P(x0), P(top))], fill=rope, width=P(3))
        d.line([(P(x0 + (bottom - top) * 0.55), P(bottom)), (P(x0), P(top))], fill=rope, width=P(3))
    mask = Image.new('L', (W, H), 0)
    ImageDraw.Draw(mask).ellipse([P(cx - half_w), P(top), P(cx + half_w), P(bottom + (bottom - top) * 0.9)], fill=255)
    mask = mask.crop((0, 0, W, P(bottom))).resize((W, P(bottom)))
    full = Image.new('L', (W, H), 0)
    full.paste(mask, (0, 0))
    layer.putalpha(Image.composite(layer.split()[3], Image.new('L', (W, H), 0), full))
    c.alpha_composite(layer)
    gc.tube(c, [(cx - half_w + 6 + k * (2 * half_w - 12) / 40, bottom - 2) for k in range(41)], 6, '#8B5A2B', '#C08A57', '#5C3A1A')
    gc.put_ball(c, cx, top + 4, 16, 14, '#8B5A2B', '#C08A57', '#5C3A1A')


def bow(c, x, y, size=1.0, angle=0.0):
    """A dropped bow and arrow, drawn (no person)."""
    layer = gc.new_layer()
    d = ImageDraw.Draw(layer)
    r = 46 * size
    d.arc([P(x - r), P(y - r), P(x + r), P(y + r)], 200, 340, fill=gc.hexc('#8B5A2B'), width=P(6 * size))
    a0, a1 = math.radians(200), math.radians(340)
    p0 = (x + r * math.cos(a0), y + r * math.sin(a0))
    p1 = (x + r * math.cos(a1), y + r * math.sin(a1))
    d.line([(P(p0[0]), P(p0[1])), (P(p1[0]), P(p1[1]))], fill=gc.hexc('#F5F5F4'), width=P(1.6))
    d.line([(P(x - r * 1.1), P(y - 6 * size)), (P(x + r * 1.2), P(y - 6 * size))], fill=gc.hexc('#A16207'), width=P(3 * size))
    d.polygon([(P(x + r * 1.2), P(y - 12 * size)), (P(x + r * 1.45), P(y - 6 * size)), (P(x + r * 1.2), P(y))], fill=gc.hexc('#64748B'))
    if angle:
        layer = layer.rotate(angle, resample=Image.BICUBIC, center=(P(x), P(y)))
    c.alpha_composite(layer)


def sparkles(c, pts, color='#FFFFFF'):
    for (x, y, r) in pts:
        gc.sparkle(c, x, y, r, color)


def axe(c, x, y, color, size=1.0):
    """A 3D-shaded axe with wooden handle and curved metallic blade (gold, silver or iron)."""
    pal = {
        'gold': [('#FFF7C2', 0), ('#FDE047', 0.35), ('#F59E0B', 0.7), ('#C2690C', 1)],
        'silver': [('#FFFFFF', 0), ('#E2E8F0', 0.4), ('#94A3B8', 0.75), ('#475569', 1)],
        'iron': [('#CBD5E1', 0), ('#64748B', 0.45), ('#334155', 0.8), ('#1E293B', 1)],
    }[color]
    edge_c = {'gold': '#FFFDE7', 'silver': '#FFFFFF', 'iron': '#E2E8F0'}[color]
    collar = {'gold': ('#F2B630', '#FFF3B0', '#9A6416'),
              'silver': ('#CBD5E1', '#FFFFFF', '#475569'),
              'iron': ('#64748B', '#CBD5E1', '#1E293B')}[color]
    if color == 'gold':
        gc.glow(c, x + 22 * size, y + 26 * size, 58 * size, '#FFE27A', 0.75)
    # Wooden handle
    gc.tube(c, [(x + k * 0.14 * size, y + 86 * size - k * 1.45 * size) for k in range(0, 62)],
            5.5 * size, '#A16207', '#DDB088', '#5C2E0E')
    # Curved blade head matching the woodcutter cover
    bx, by = x + 6 * size, y + 14 * size
    blade_pts = [(bx - 2 * size, by - 11 * size), (bx + 18 * size, by - 14 * size)]
    for k in range(21):
        ang = -1.05 + k * 2.1 / 20
        blade_pts.append((bx + (24 + math.cos(ang) * 28) * size, by + (math.sin(ang) * 28) * size))
    blade_pts += [(bx + 18 * size, by + 14 * size), (bx - 2 * size, by + 11 * size)]
    mask = Image.new('L', (W, H), 0)
    ImageDraw.Draw(mask).polygon([(P(px), P(py)) for px, py in blade_pts], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(P(0.5)))
    crop = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    band_h = max(16, P(58 * size))
    band = gc.vgrad([(p, hex_c) for (hex_c, p) in pal], (W, band_h))
    crop.paste(band, (0, max(0, P(by - 28 * size))))
    crop.putalpha(mask)
    c.alpha_composite(crop)
    edge = gc.new_layer()
    ImageDraw.Draw(edge).arc([P(bx - 6 * size), P(by - 28 * size), P(bx + 52 * size), P(by + 28 * size)],
                             -60, 60, fill=gc.hexc(edge_c, 225), width=max(2, P(2.2 * size)))
    c.alpha_composite(edge.filter(ImageFilter.GaussianBlur(P(0.6))))
    gc.put_ball(c, bx + 4 * size, by, 14 * size, 24 * size, *collar)


# ------------------------------------------------------------------ story pages

def crow(page):
    c = backdrop(gc.scene_crow)
    if page == 1:
        float_char(c, 'crow', 230, 190, 150, rotate=8)
        gc.glow(c, 530, 60, 110, '#FFE680', 0.6)
    elif page == 2:
        place(c, 'crow', 290, 275, 160)
    elif page == 3:
        place(c, 'crow', 300, 275, 160)
        gc.put_ball(c, 380, 150, 18, 14, '#A8A29E', '#E7E5E4', '#57534E')
        layer = gc.new_layer()
        ImageDraw.Draw(layer).line([(P(372), P(132)), (P(378), P(146))], fill=gc.hexc('#FFFFFF', 200), width=P(2))
        c.alpha_composite(layer)
    else:
        place(c, 'crow', 330, 275, 165)
        drops(c, [(400, 130), (440, 125), (420, 112)])
        sparkles(c, [(250, 90, 8), (560, 150, 7), (380, 80, 6)])
    return c


def lion_mouse(page):
    c = backdrop(gc.scene_lion_mouse)
    if page == 1:
        place(c, 'lion', 220, 258, 170)
        zzz(c, 290, 120)
        place(c, 'mouse', 330, 258, 70, flip=True)
    elif page == 2:
        place(c, 'lion', 220, 255, 195)
        place(c, 'mouse', 345, 257, 86, flip=True)
    elif page == 3:
        place(c, 'lion', 270, 255, 185)
        rope_net(c, 270, 60, 258, 120)
    else:
        place(c, 'lion', 230, 255, 190)
        gc.tube(c, [(360 + k * 3, 256 - (k % 3)) for k in range(30)], 4, '#8B5A2B', '#C08A57', '#5C3A1A')
        place(c, 'mouse', 340, 257, 86, flip=True)
        heart(c, 285, 80)
    return c


def tortoise_hare(page):
    c = backdrop(gc.scene_tortoise_hare)
    if page == 1:
        place(c, 'tortoise', 230, 262, 125)
        place(c, 'hare', 370, 250, 170, flip=True)
    elif page == 2:
        place(c, 'hare', 450, 250, 170)
        place(c, 'tortoise', 150, 262, 105)
    elif page == 3:
        place(c, 'hare', 160, 250, 140, rotate=70)
        zzz(c, 205, 150)
        place(c, 'tortoise', 400, 262, 125)
    else:
        place(c, 'tortoise', 520, 262, 130)
        place(c, 'hare', 260, 250, 160)
        sparkles(c, [(520, 110, 9), (470, 140, 6), (580, 160, 7)], '#FFF7C2')
    return c


def monkey_crocodile(page):
    c = backdrop(gc.scene_monkey_crocodile)
    if page in (1, 4):
        place(c, 'monkey', 195, 145, 135, shadow=False)
        if page == 4:
            sparkles(c, [(260, 60, 7), (130, 50, 6)])
    else:
        place(c, 'monkey', 450, 262, 105, shadow=False)
        if page == 3:
            gc.glow(c, 470, 120, 34, '#FFF3B0', 1.0)
            gc.put_ball(c, 470, 120, 26, 30, '#FDE047', '#FFFDE8', '#EAB308')
    return c


def ant_dove(page):
    c = backdrop(gc.scene_ant_dove)
    if page == 1:
        place(c, 'dove', 175, 245, 165)
        place(c, 'ant', 470, 312, 62, shadow=False)
        drops(c, [(450, 290), (500, 286)], '#BAE6FD')
    elif page == 2:
        float_char(c, 'dove', 330, 190, 140, rotate=-6)
        place(c, 'ant', 445, 295, 80)
    elif page == 3:
        place(c, 'dove', 175, 245, 165)
        zzz(c, 230, 110)
        bow(c, 540, 330, 1.0, angle=-10)
        place(c, 'ant', 420, 330, 56, shadow=False)
    else:
        float_char(c, 'dove', 250, 150, 140, rotate=-10)
        bow(c, 540, 360, 0.9, angle=160)
        place(c, 'ant', 420, 330, 60, shadow=False)
        sparkles(c, [(320, 90, 8), (180, 120, 6), (380, 140, 6)])
    return c


_NO_GOLD = (('    # golden axe floating', '    grass_tufts(c, 290, 415'),)


def woodcutter(page):
    if page == 1:
        c = backdrop(gc.scene_woodcutter, drop=_NO_GOLD)
        place(c, 'woodcutter', 230, 280, 190)
        drops(c, [(450, 200), (470, 188), (430, 192)], '#BAE6FD')
        return c
    c = backdrop(gc.scene_woodcutter, drop=_NO_GOLD)
    place(c, 'woodcutter', 170, 280, 185)
    float_char(c, 'fairy', 440, 230, 160)
    if page == 2:
        axe(c, 520, 120, 'gold')
    elif page == 3:
        axe(c, 510, 110, 'silver')
        axe(c, 560, 140, 'iron', 0.9)
    else:
        axe(c, 290, 150, 'gold', 0.9)
        axe(c, 330, 160, 'silver', 0.9)
        axe(c, 370, 170, 'iron', 0.9)
        sparkles(c, [(300, 90, 8), (560, 80, 7), (400, 110, 6)], '#FFF7C2')
    return c


def fox_grapes(page):
    c = backdrop(gc.scene_fox_grapes)
    if page == 1:
        place(c, 'fox', 220, 275, 185)
    elif page == 2:
        float_char(c, 'fox', 300, 225, 175, rotate=12)
        gc.shadow(c, 300, 300, 60, 7, 0.25, 6)
    elif page == 3:
        place(c, 'fox', 260, 280, 150, rotate=-12)
        drops(c, [(320, 150), (205, 150)], '#BAE6FD')
    else:
        place(c, 'fox', 470, 275, 175, flip=True)
    return c


def kind_sparrow(page):
    c = backdrop(gc.scene_kind_sparrow)
    if page == 1:
        place(c, 'sparrow', 215, 235, 150)
        rain(c, 1, 0.26)
    elif page == 2:
        rain(c, 2, 0.3)
        place(c, 'sparrow', 215, 235, 150)
        float_char(c, 'butterfly', 400, 230, 80, rotate=-15)
    elif page == 3:
        place(c, 'sparrow', 230, 235, 155)
        float_char(c, 'butterfly', 300, 215, 70)
        heart(c, 265, 75, 12)
    else:
        rb = _character('rainbow', 160)
        c.alpha_composite(rb, (int(P(440) - rb.width / 2), int(P(200) - rb.height)))
        place(c, 'sparrow', 215, 235, 150)
        float_char(c, 'butterfly', 380, 200, 85)
        sparkles(c, [(300, 70, 8), (520, 60, 7)], '#FFF7C2')
    return c


STORIES = {
    'story-crow': crow,
    'story-lion-mouse': lion_mouse,
    'story-tortoise-hare': tortoise_hare,
    'story-monkey-crocodile': monkey_crocodile,
    'story-ant-dove': ant_dove,
    'story-honest-woodcutter': woodcutter,
    'story-fox-grapes': fox_grapes,
    'story-kind-sparrow': kind_sparrow,
}

if __name__ == '__main__':
    only = sys.argv[2:]
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for story_id, draw in STORIES.items():
        if only and story_id not in only:
            continue
        for page in range(1, 5):
            img = gc.finish(draw(page))
            out = OUT_DIR / f"{story_id.replace('-', '_')}_p{page}.webp"
            img.save(out, 'WEBP', quality=82, method=6)
            print('generated', out.name, img.size, out.stat().st_size // 1024, 'KB')
