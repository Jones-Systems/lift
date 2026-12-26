// Cut-paper outlines. Shapes are given as a few corner points with soft corners, never quite square, so the pictures
// look snipped rather than ruled.

/** x, y and, when a corner is softer or sharper than the rest, its own radius. */
export type Corner = readonly [number, number, number?];

const n = (value: number) => Math.round(value * 10) / 10;

/** A closed shape through the corners, each one rounded off by `r`. */
export function snip(corners: readonly Corner[], r: number): string {
  const count = corners.length;
  const parts: string[] = [];
  corners.forEach(([x, y, own], i) => {
    const [px, py] = corners[(i + count - 1) % count];
    const [nx, ny] = corners[(i + 1) % count];
    const back = Math.hypot(px - x, py - y) || 1;
    const ahead = Math.hypot(nx - x, ny - y) || 1;
    const cut = Math.min(own ?? r, back / 2, ahead / 2);
    const inX = x + ((px - x) / back) * cut, inY = y + ((py - y) / back) * cut;
    const outX = x + ((nx - x) / ahead) * cut, outY = y + ((ny - y) / ahead) * cut;
    parts.push(`${i ? 'L' : 'M'}${n(inX)} ${n(inY)} Q${n(x)} ${n(y)} ${n(outX)} ${n(outY)}`);
  });
  return `${parts.join(' ')} Z`;
}

export const block = (x: number, y: number, w: number, h: number, r: number) => snip([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], r);

export const round = (x: number, y: number, rx: number, ry: number = rx) =>
  `M${n(x - rx)} ${n(y)} A${n(rx)} ${n(ry)} 0 1 1 ${n(x + rx)} ${n(y)} A${n(rx)} ${n(ry)} 0 1 1 ${n(x - rx)} ${n(y)} Z`;
