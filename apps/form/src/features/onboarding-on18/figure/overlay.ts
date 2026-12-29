// The few words and lines over the body: names of lit muscles, each on a hairline, and the thin ring of a marked joint. Both read
// the pose and the camera that were just drawn, so a line always ends where its muscle is.
import type { Figure } from './asset';
import { GROUP_NAMES } from './groups';
import { FormRenderer, type View } from './renderer';
import type { Group } from './stageProps';

const NS = 'http://www.w3.org/2000/svg', SIZE = 15, BAND = 6, GAP = 26, MOST = 3;
/** The part of the canvas that no words of the screen cover, in points. */
export type Free = { top: number; bottom: number; left: number; right: number };
export type Ring = { x: number; y: number; r: number; on: number };
type Spot = { vertex: number; covered: boolean };
type Name = { text: string; spots: Spot[]; now: Spot | null; /** How far it has come in, 0 to 1. */ shown: number; wanted: boolean; right: boolean | null; y: number | null; line: SVGPathElement; end: SVGCircleElement; word: SVGTextElement };

/** The point deepest inside each muscle, away from every border. */
function middles(figure: Figure): number[] {
  const best = figure.labels.map(() => -1), sum = figure.labels.map(() => [0, 0, 0, 0]), score = figure.labels.map(() => -Infinity);
  for (let v = 0; v < figure.count; v += 1) { const s = sum[figure.label[v]]; for (let k = 0; k < 3; k += 1) s[k] += figure.base[v * 3 + k]; s[3] += 1; }
  for (let v = 0; v < figure.count; v += 1) { const l = figure.label[v], s = sum[l], d = Math.hypot(...[0, 1, 2].map((k) => figure.base[v * 3 + k] - s[k] / s[3])), q = Math.min(figure.edge[v], 0.6) - d * 6; if (q > score[l]) { score[l] = q; best[l] = v; } }
  return best;
}
const make = <K extends keyof SVGElementTagNameMap>(tag: K, set: Record<string, string>): SVGElementTagNameMap[K] => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(set)) e.setAttribute(k, v); return e; };

export class Overlay {
  readonly svg: SVGSVGElement; private readonly at: number[]; private names: Name[] = []; private rings: SVGCircleElement[] = []; private turn = 0;
  constructor(private readonly renderer: FormRenderer, private readonly figure: Figure) {
    this.svg = make('svg', { 'aria-hidden': 'true' }); Object.assign(this.svg.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none' }); this.at = middles(figure);
  }
  /** Names these groups. A name that stays keeps its place. */
  set(groups: readonly Group[]): void {
    const texts = [...new Set(groups.map((g) => GROUP_NAMES[g]))].slice(0, MOST); for (const n of this.names) n.wanted = texts.includes(n.text);
    for (const text of texts) {
      if (this.names.some((n) => n.text === text)) continue;
      const spots = this.figure.labels.flatMap((l, i) => i && GROUP_NAMES[l.group as Group] === text && this.at[i] >= 0 ? [{ vertex: this.at[i], covered: false }] : []);
      const line = make('path', { fill: 'none', 'stroke-width': '1' }), end = make('circle', { r: '2.5' }), word = make('text', { 'font-size': String(SIZE), 'paint-order': 'stroke', 'stroke-width': '4', 'stroke-linejoin': 'round' });
      word.style.fontFamily = 'AtkinsonNext600, AtkinsonNext, "Atkinson Hyperlegible Next", system-ui, sans-serif'; word.style.letterSpacing = '0.01em'; word.textContent = text; this.svg.append(line, end, word);
      this.names.push({ text, spots, now: null, shown: 0, wanted: true, right: null, y: null, line, end, word });
    }
  }
  /** Looks for an arm or leg in front of one spot at a time, so the cost of a frame stays small. */
  private look(v: View): void {
    const spots = this.names.flatMap((n) => n.spots); if (!spots.length) return; this.turn += 1;
    const s = spots[this.turn % spots.length], at = this.renderer.project(s.vertex, v); if (at.facing < 0.08) return;
    const front = this.renderer.pick(at.x, at.y, v, 5); s.covered = front >= 0 && this.renderer.project(front, v).depth < at.depth - 0.05;
  }
  /** Draws everything once more. Returns whether something is still on its way. */
  draw(v: View, free: Free, ms: number, visible: number, ink: string, line: string, wall: string, ring: string, rings: readonly Ring[], calm: boolean): boolean {
    let more = false; this.look(v); const names = this.names, outline = names.length ? this.renderer.outline(v, BAND) : null, used: { right: boolean; y: number }[] = [];
    const lowest = v.h - free.bottom - 10, highest = free.top + SIZE + 6;
    for (const n of [...names]) {
      const seen = n.spots.map((s) => ({ s, ...this.renderer.project(s.vertex, v) })).map((p) => ({ ...p, rank: p.facing - (p.s.covered ? 2 : 0) + (p.s === n.now ? 0.3 : 0) })).sort((a, b) => b.rank - a.rank)[0];
      const good = !!seen && !seen.s.covered && seen.facing > (seen.s === n.now ? 0.05 : 0.2) && seen.y > highest - 10 && seen.y < lowest + 10; n.now = good ? seen.s : null;
      const want = n.wanted && good && visible > 0.99 ? 1 : 0; if (n.shown !== want) { n.shown = calm ? want : Math.min(1, Math.max(0, n.shown + Math.sign(want - n.shown) * ms / (want ? 380 : 160))); more = true; }
      if (n.shown === 0 && !n.wanted) { n.line.remove(); n.end.remove(); n.word.remove(); this.names.splice(this.names.indexOf(n), 1); continue; }
      if (good && outline) {
        const long = n.word.getComputedTextLength() || n.text.length * SIZE * 0.53;
        // The free place nearest to the muscle: beside the body at a height where the word fits between the body and the edge.
        const room = (right: boolean, y: number): number => { let edge = right ? -Infinity : Infinity; for (let r = Math.floor((y - SIZE - 4) / BAND); r <= Math.floor((y + 8) / BAND); r += 1) { if (r < 0 || r * 2 >= outline.length) continue; edge = right ? Math.max(edge, outline[r * 2 + 1]) : Math.min(edge, outline[r * 2]); } return right ? v.w - free.right - 16 - Math.max(edge, free.left) : Math.min(edge, v.w - free.right) - free.left - 16; };
        let best = { cost: Infinity, right: seen.x > (free.left + v.w - free.right) / 2, y: seen.y };
        for (const right of [true, false]) for (let step = -14; step <= 14; step += 1) {
          const y = seen.y - 14 + step * 12; if (y < highest || y > lowest || used.some((u) => u.right === right && Math.abs(u.y - y) < GAP)) continue;
          const spare = room(right, y) - long - 14, across = right ? (outline[Math.floor(seen.y / BAND) * 2 + 1] ?? seen.x) - seen.x : seen.x - (outline[Math.floor(seen.y / BAND) * 2] ?? seen.x);
          const cost = Math.abs(step) * 9 + Math.max(0, across) * 0.6 + (spare < 0 ? 400 - spare * 6 : 0) + (n.right === right ? 0 : 40) + (n.y !== null ? Math.abs(n.y - y) * 0.35 : 0); if (cost < best.cost) best = { cost, right, y };
        }
        n.right = best.right; used.push({ right: best.right, y: best.y }); if (n.y === null || n.shown < 0.05 || calm) n.y = best.y; else { n.y += (best.y - n.y) * (1 - Math.exp(-ms / 130)); if (Math.abs(best.y - n.y) > 0.4) more = true; }
        const tx = n.right ? v.w - free.right - 16 : free.left + 16, from = n.right ? tx - long - 8 : tx + long + 8, y = n.y - SIZE * 0.33, k = n.shown * n.shown * (3 - 2 * n.shown);
        // The line grows out of the muscle and the word follows.
        const kx = n.right ? Math.max(seen.x + 4, from - Math.max(10, Math.abs(y - seen.y) * 0.5)) : Math.min(seen.x - 4, from + Math.max(10, Math.abs(y - seen.y) * 0.5)), a = Math.hypot(kx - seen.x, y - seen.y), b = Math.abs(from - kx);
        n.line.setAttribute('d', `M${seen.x.toFixed(1)} ${seen.y.toFixed(1)}L${kx.toFixed(1)} ${y.toFixed(1)}H${from.toFixed(1)}`); n.line.setAttribute('stroke-dasharray', `${((a + b) * k).toFixed(1)} ${(a + b + 9).toFixed(1)}`);
        n.end.setAttribute('cx', seen.x.toFixed(1)); n.end.setAttribute('cy', seen.y.toFixed(1)); n.word.setAttribute('x', String(tx)); n.word.setAttribute('y', n.y.toFixed(1)); n.word.setAttribute('text-anchor', n.right ? 'end' : 'start');
      }
      n.line.setAttribute('stroke', line); n.end.setAttribute('fill', line); n.word.setAttribute('fill', ink); n.word.setAttribute('stroke', wall);
      n.line.style.opacity = String(Math.min(1, n.shown * 3) * 0.9); n.end.style.opacity = String(Math.min(1, n.shown * 3)); n.word.style.opacity = String(Math.max(0, n.shown * 1.7 - 0.7)); if (!good && n.shown === 0) n.y = null;
    }
    while (this.rings.length < rings.length) { const c = make('circle', { fill: 'none', 'stroke-width': '1.5' }); this.svg.prepend(c); this.rings.push(c); }
    this.rings.forEach((c, i) => { const r = rings[i]; c.style.display = r && r.on > 0.01 ? '' : 'none'; if (!r) return; c.setAttribute('cx', r.x.toFixed(1)); c.setAttribute('cy', r.y.toFixed(1)); c.setAttribute('r', (r.r * (1.25 - 0.25 * r.on)).toFixed(1)); c.setAttribute('stroke', ring); c.style.opacity = String(r.on * visible * 0.9); });
    return more;
  }
}
