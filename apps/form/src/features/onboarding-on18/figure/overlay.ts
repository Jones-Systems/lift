// The few words and lines over the body: names of lit muscles, each on a hairline, and the thin ring of a marked joint. Both read
// the pose and the camera that were just drawn, so a line always ends where its muscle is.
import type { Figure } from './asset';
import { GROUP_NAMES } from './groups';
import type { FormRenderer, Outline, View } from './renderer';
import type { Group } from './stageProps';

const NS = 'http://www.w3.org/2000/svg', SIZE = 15, CELL = 8, GAP = 26, MOST = 3, FAR = 96, /** Points at the very top of the screen that stay free of names whatever happens. */ KEEP = 60;
/** The part of the canvas that no words of the screen cover, in points. */
export type Free = { top: number; bottom: number; left: number; right: number };
export type Ring = { x: number; y: number; r: number; on: number };
type Name = { text: string; /** Points of the body it may lead to. */ spots: number[]; now: number; /** How far it has come in, 0 to 1. */ shown: number; wanted: boolean; /** Where the word stands: at the left or right edge, or over the body when that fills the width. */ way: 'left' | 'right' | 'over' | null; x: number | null; y: number | null; line: SVGPathElement; end: SVGCircleElement; word: SVGTextElement };

/** A few points spread over each muscle, all well inside it: whichever way the body turns, one of them faces you. */
function places(figure: Figure): number[][] {
  const inside: number[][] = figure.labels.map(() => []), at = (v: number) => [0, 1, 2].map((k) => figure.base[v * 3 + k]), far = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let v = 0; v < figure.count; v += 3) if (figure.edge[v] > 0.4) inside[figure.label[v]].push(v);
  return inside.map((list) => {
    if (!list.length) return []; const sum = [0, 0, 0]; for (const v of list) at(v).forEach((x, k) => { sum[k] += x / list.length; });
    const chosen = [list.reduce((a, b) => far(at(a), sum) - figure.edge[a] * 0.03 < far(at(b), sum) - figure.edge[b] * 0.03 ? a : b)], gap = list.map((v) => far(at(v), at(chosen[0])));
    while (chosen.length < 6) { let best = 0; gap.forEach((g, i) => { if (g > gap[best]) best = i; }); if (gap[best] < 0.05) break; const v = list[best]; chosen.push(v); list.forEach((x, i) => { gap[i] = Math.min(gap[i], far(at(x), at(v))); }); }
    return chosen;
  });
}
const make = <K extends keyof SVGElementTagNameMap>(tag: K, set: Record<string, string>): SVGElementTagNameMap[K] => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(set)) e.setAttribute(k, v); return e; };

export class Overlay {
  readonly svg: SVGSVGElement; private readonly at: number[][]; private readonly middles: ReadonlySet<number>; private names: Name[] = []; private rings: SVGCircleElement[] = []; private seen: Outline | null = null; private key = ''; private wait = 0;
  constructor(private readonly renderer: FormRenderer, private readonly figure: Figure) {
    this.svg = make('svg', { 'aria-hidden': 'true' }); Object.assign(this.svg.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none' }); this.at = places(figure); this.middles = new Set(this.at.flatMap((list) => list.slice(0, 1)));
  }
  /** Names these groups. A name that stays keeps its place. */
  set(groups: readonly Group[]): void {
    const texts = [...new Set(groups.map((g) => GROUP_NAMES[g]))].slice(0, MOST); for (const n of this.names) n.wanted = texts.includes(n.text);
    for (const text of texts) {
      if (this.names.some((n) => n.text === text)) continue;
      const spots = this.figure.labels.flatMap((l, i) => i && GROUP_NAMES[l.group as Group] === text ? this.at[i] : []);
      const line = make('path', { fill: 'none', 'stroke-width': '1' }), end = make('circle', { r: '2.5' }), word = make('text', { 'font-size': String(SIZE), 'paint-order': 'stroke', 'stroke-width': '5', 'stroke-opacity': '0.5', 'stroke-linejoin': 'round' });
      word.style.fontFamily = 'AtkinsonNext600, AtkinsonNext, "Atkinson Hyperlegible Next", system-ui, sans-serif'; word.style.letterSpacing = '0.01em'; word.textContent = text; this.svg.append(line, end, word);
      this.names.push({ text, spots, now: -1, shown: 0, wanted: true, way: null, x: null, y: null, line, end, word });
    }
  }
  /** Whether an arm, a leg or the other side of the body stands in front of a point. */
  private hidden(o: Outline, x: number, y: number, depth: number): boolean {
    const c = Math.floor(x / o.cell), r = Math.floor(y / o.cell); let near = Infinity;
    for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (r + i >= 0 && r + i < o.rows && c + j >= 0 && c + j < o.cols) near = Math.min(near, o.near[(r + i) * o.cols + c + j]);
    return near < depth - 0.07;
  }
  /** Draws everything once more. Returns whether something is still on its way. */
  draw(v: View, moment: number, free: Free, ms: number, visible: number, ink: string, line: string, wall: string, ring: string, rings: readonly Ring[], calm: boolean, steady: boolean, /** The top of a bench: what lies lower is behind it. */ bench: number): boolean {
    let more = false; const names = this.names, used: { x0: number; x1: number; y: number; /** Where a line comes up to it from below. */ line: number | null; way: 'left' | 'right' | 'over'; /** The muscle's own place. */ at: number }[] = [], key = [moment, v.w, v.h, v.yaw, v.pitch, v.distance, v.lens, v.rise, v.shift, ...v.focus].join();
    // While everything moves, looking anew twenty times a second is enough.
    this.wait -= ms; if (names.length && key !== this.key) { if (this.wait <= 0 || !this.seen) { this.key = key; this.seen = this.renderer.outline(v, CELL); this.wait = 50; } else more = true; } const outline = this.seen;
    const lowest = v.h - free.bottom - 10, highest = Math.max(free.top, KEEP) + SIZE + 6;
    const wide = [Infinity, -Infinity]; if (outline) for (let r = 0; r < outline.rows; r += 1) { wide[0] = Math.min(wide[0], outline.reach[r * 2]); wide[1] = Math.max(wide[1], outline.reach[r * 2 + 1]); }
    for (const n of [...names]) {
      // A name stays with the point it leads to until that one clearly turns away, so it does not jump about.
      const seen = n.spots.map((s) => ({ s, middle: this.middles.has(s), ...this.renderer.project(s, v) })).filter((p) => p.facing > (p.s === n.now ? 0.12 : 0.3) && p.y > highest - SIZE && p.y < lowest + 10 && !!outline && !this.hidden(outline, p.x, p.y, p.depth) && (!bench || this.renderer.where(p.s)[1] > bench + 0.04)), good = seen.length > 0;
      // While the camera is on its way the names step back, and come up again as it arrives.
      const want = n.wanted && good && steady && visible > 0.99 ? 1 : 0; if (n.shown !== want) { n.shown = calm ? want : Math.min(1, Math.max(0, n.shown + Math.sign(want - n.shown) * ms / (want ? 380 : 160))); more = true; }
      if (n.shown === 0 && !n.wanted) { n.line.remove(); n.end.remove(); n.word.remove(); this.names.splice(this.names.indexOf(n), 1); continue; }
      if (good && outline) {
        const long = n.word.getComputedTextLength() || n.text.length * SIZE * 0.53;
        // The free place nearest to the muscle: beside the body at a height where the word fits between the body and the edge.
        const edge = (right: boolean, from: number, to: number): number => { let x = right ? -Infinity : Infinity; for (let r = Math.floor(from / CELL); r <= Math.floor(to / CELL); r += 1) if (r >= 0 && r < outline.rows) x = right ? Math.max(x, outline.reach[r * 2 + 1]) : Math.min(x, outline.reach[r * 2]); return x; };
        const high = (from: number, to: number): number => { for (let r = 0; r < outline.rows; r += 1) for (let c = Math.max(0, Math.floor(from / CELL)); c <= Math.min(outline.cols - 1, Math.floor(to / CELL)); c += 1) if (outline.near[r * outline.cols + c] < Infinity) return r * CELL; return lowest; };
        const taken = (x0: number, x1: number, y: number, line: number | null) => used.some((u) => (Math.abs(u.y - y) < GAP && x0 < u.x1 + 10 && x1 > u.x0 - 10) || (u.line !== null && y > u.y && u.line > x0 - 6 && u.line < x1 + 6) || (line !== null && u.y > y && line > u.x0 - 6 && line < u.x1 + 6));
        // On a wide screen the names stay near the body instead of going out to the edges.
        const west = Math.max(free.left + 16, wide[0] - FAR - long), east = Math.min(v.w - free.right - 16, wide[1] + FAR + long); let best: { cost: number; way: 'left' | 'right' | 'over'; x: number; y: number; spot: (typeof seen)[number] } = { cost: Infinity, way: 'right', x: east - long, y: seen[0].y, spot: seen[0] };
        for (const spot of seen) {
          const near = -spot.facing * 34 - (spot.middle ? 30 : 0) - (spot.s === n.now ? 46 : 0);
          for (const way of ['right', 'left'] as const) {
            // The line should leave the body by the short way.
            const right = way === 'right', side = edge(right, spot.y - 6, spot.y + 2), across = Math.max(0, right ? side - spot.x : spot.x - side), x = right ? east - long : west, /** How far the point lies out past the inner end of the word. A line needs room to come in from the side. */ room = right ? x - 8 - spot.x : spot.x - (x + long + 8), own = near + across * 1.8 + (n.way === way ? 0 : 30) + (room < 16 ? 160 + (16 - room) * 4 : 0);
            for (let step = -12; step <= 12; step += 1) {
              const y = spot.y - 10 + step * 13; if (y < highest || y > lowest || taken(x, x + long, y, null)) continue;
              const by = edge(right, y - SIZE - 4, y + 8), spare = (right ? east - Math.max(by, free.left) : Math.min(by, v.w - free.right) - west) - long - 14;
              // Names on one side stand in the order of their muscles, or their lines would cross.
              const crossed = used.some((u) => u.way === way && (u.at - spot.y) * (u.y - y) < 0) ? 140 : 0;
              const cost = own + crossed + Math.abs(step) * 9 + (spare < 0 ? 300 - spare * 6 : 0) + (n.way === way && n.y !== null ? Math.abs(n.y - y) * 0.3 : 0); if (cost < best.cost) best = { cost, way, x, y, spot };
            }
          }
          // Over a body that fills the width, the word stands above its muscle with the line straight down.
          for (const lean of [0.5, 0.2, 0.8]) for (let lane = 0; lane < MOST; lane += 1) {
            const x = Math.min(east - long, Math.max(west, spot.x - long * lean)), y = high(x - 4, x + long + 4) - 14 - lane * (GAP + 2); if (y < highest || spot.x < x + 6 || spot.x > x + long - 6 || taken(x, x + long, y, spot.x)) continue;
            const cost = near + 90 + (spot.y - y) * 1.3 + (n.way === 'over' ? 0 : 30); if (cost < best.cost) best = { cost, way: 'over', x, y, spot };
          }
        }
        const to = best.spot, over = best.way === 'over', right = best.way === 'right', turned = n.way !== best.way; n.now = to.s; n.way = best.way; used.push({ x0: best.x, x1: best.x + long, y: best.y, line: over ? to.x : null, way: best.way, at: to.y });
        // A name slides to its place. One that changes sides goes there at once, for it would have to pass over the body.
        if (n.y === null || n.x === null || turned || n.shown < 0.05 || calm) { n.x = best.x; n.y = best.y; } else { const k = 1 - Math.exp(-ms / 130); n.x += (best.x - n.x) * k; n.y += (best.y - n.y) * k; if (Math.abs(best.y - n.y) + Math.abs(best.x - n.x) > 0.4) more = true; }
        const y = over ? n.y + 7 : n.y - SIZE * 0.33, k = n.shown * n.shown * (3 - 2 * n.shown), from = over ? to.x : right ? n.x - 8 : n.x + long + 8;
        // The line grows out of the muscle and the word follows.
        const bend = Math.max(10, Math.abs(y - to.y) * 0.5), kx = over ? to.x : right ? Math.min(from, Math.max(to.x + 4, from - bend)) : Math.max(from, Math.min(to.x - 4, from + bend)), a = Math.hypot(kx - to.x, y - to.y), b = Math.abs(from - kx);
        n.line.setAttribute('d', `M${to.x.toFixed(1)} ${to.y.toFixed(1)}L${kx.toFixed(1)} ${y.toFixed(1)}H${from.toFixed(1)}`); n.line.setAttribute('stroke-dasharray', `${((a + b) * k).toFixed(1)} ${(a + b + 9).toFixed(1)}`);
        n.end.setAttribute('cx', to.x.toFixed(1)); n.end.setAttribute('cy', to.y.toFixed(1)); n.word.setAttribute('x', n.x.toFixed(1)); n.word.setAttribute('y', n.y.toFixed(1));
      }
      n.line.setAttribute('stroke', line); n.end.setAttribute('fill', line); n.word.setAttribute('fill', ink); n.word.setAttribute('stroke', wall);
      n.line.style.opacity = String(Math.min(1, n.shown * 3) * 0.9); n.end.style.opacity = String(Math.min(1, n.shown * 3)); n.word.style.opacity = String(Math.max(0, n.shown * 1.7 - 0.7)); if (!good && n.shown === 0) { n.x = n.y = null; n.way = null; n.now = -1; }
    }
    while (this.rings.length < rings.length) { const c = make('circle', { fill: 'none', 'stroke-width': '1.5' }); this.svg.prepend(c); this.rings.push(c); }
    this.rings.forEach((c, i) => { const r = rings[i]; c.style.display = r && r.on > 0.01 ? '' : 'none'; if (!r) return; c.setAttribute('cx', r.x.toFixed(1)); c.setAttribute('cy', r.y.toFixed(1)); c.setAttribute('r', (r.r * (1.25 - 0.25 * r.on)).toFixed(1)); c.setAttribute('stroke', ring); c.style.opacity = String(r.on * visible * 0.9); });
    return more;
  }
}
