/** Small colour helpers for game art (balloons, tiles) built from one base hex. */
function parseHex(hex: string): [number, number, number] {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return [128, 128, 128];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mix `a` towards `b` by `t` (0 = a, 1 = b). */
export function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = parseHex(a);
  const [r2, g2, b2] = parseHex(b);
  const m = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
  return `#${m(r1, r2)}${m(g1, g2)}${m(b1, b2)}`;
}

/** Glossy balloon colours from the A2 mockup: blue, green, orange, violet, then pink, coral, teal, sun. */
export const BALLOON_COLORS = ['#3D9BF0', '#4CC04A', '#F5A623', '#9B6CF0', '#FF6FA3', '#FF7563', '#22BFA8', '#F2C200'];
