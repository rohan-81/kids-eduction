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

/** Soft P3 balloon colours (05_game): rose, indigo, green, blue, peach, then sun, teal, pink. */
export const BALLOON_COLORS = ['#F2667D', '#8480EC', '#4CC38A', '#5AA8F2', '#F9A06A', '#F2B93B', '#3CC2B4', '#EE7BB8'];
