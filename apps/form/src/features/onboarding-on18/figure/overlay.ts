// The few words and lines over the body: names of lit muscles, each on a hairline, and the thin ring of a marked joint. Both read
// the pose and the camera that were just drawn, so a line always ends where its muscle is.
import type { Figure } from './asset';
import { MUSCLE } from '../model';
import type { FormRenderer, Outline, View } from './renderer';
import type { Group } from './stageProps';

const NS = 'http://www.w3.org/2000/svg', SIZE = 15, CELL = 8, LEAD = 1.12, MOST = 3, FAR = 96, /** Points at the very top of the screen that stay free of names whatever happens. */ KEEP = 60;
/** The part of the canvas that no words of the screen cover, in points. */
export type Free = { top: number; bottom: number; left: number; right: number };
export type Ring = { x: number; y: number; r: number; on: number };
type Name = { text: string; /** The name as it stands, on one line or two. */ rows: string[]; /** Whether it names a main muscle, and whether there was no room for it. */ main: boolean; away: boolean; /** Points of the body it may lead to. */ spots: number[]; now: number; /** How far it has come in, 0 to 1. */ shown: number; wanted: boolean; /** Where the word stands: at the left or right edge, or over the body when that fills the width. */ way: 'left' | 'right' | 'over' | null; x: number | null; y: number | null; line: SVGPathElement; end: SVGCircleElement; word: SVGTextElement };

/** A few points spread over each muscle of a group, all well inside it and near the middle of its length: whichever way the body turns, one of them faces you. */
function places(figure: Figure, off: Map<number, number>): Map<string, number[][]> {
  const at = (v: number) => [0, 1, 2].map((k) => figure.base[v * 3 + k]), far = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), sides = new Map<string, number[]>();
  for (let v = 0; v < figure.count; v += 3) if (figure.edge[v] > 0.4) { const g = figure.labels[figure.label[v]].group; if (!g) continue; const key = `${g}|${figure.base[v * 3] > 0 ? 'L' : 'R'}`; sides.set(key, [...(sides.get(key) ?? []), v]); }
  const out = new Map<string, number[][]>();
  for (const [key, whole] of sides) {
    const heights = whole.map((v) => figure.base[v * 3 + 1]).sort((a, b) => a - b), low = heights[Math.floor(heights.length * 0.2)], high = heights[Math.floor(heights.length * 0.82)], half = heights[Math.floor(heights.length * 0.54)], list = whole.filter((v) => figure.base[v * 3 + 1] >= low && figure.base[v * 3 + 1] <= high); if (!list.length) continue;
    const sum = [0, 0, 0]; for (const v of list) at(v).forEach((x, k) => { sum[k] += x / list.length; });
    const chosen = [list.reduce((a, b) => far(at(a), sum) - figure.edge[a] * 0.03 < far(at(b), sum) - figure.edge[b] * 0.03 ? a : b)], gap = list.map((v) => far(at(v), at(chosen[0])));
    while (chosen.length < 14) { let best = 0; gap.forEach((g, i) => { if (g > gap[best]) best = i; }); if (gap[best] < 0.035) break; const v = list[best]; chosen.push(v); list.forEach((x, i) => { gap[i] = Math.min(gap[i], far(at(x), at(v))); }); }
    for (const v of chosen) off.set(v, Math.abs(figure.base[v * 3 + 1] - half) / Math.max(0.02, (high - low) / 2));
    const group = key.split('|')[0]; out.set(group, [...(out.get(group) ?? []), chosen]);
  }
  return out;
}
/** Long names stand on two lines, broken where the two come out most alike. */
function broken(text: string): string[] {
  const words = text.split(' '); if (text.length < 13 || words.length < 2) return [text];
  let best = [text], most = Infinity; for (let i = 1; i < words.length; i += 1) { const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')], long = Math.max(...two.map((x) => x.length)); if (long < most) { most = long; best = two; } } return best;
}
type Spot = { s: number; off: number; x: number; y: number; facing: number; depth: number };
type Seen = { n: Name; spots: Spot[]; long: number; tall: number };
/** Where a word stands: `x` is its left edge, `y` its middle. */
type Place = { cost: number; way: 'left' | 'right' | 'over' | null; x: number; y: number; spot: Spot };
const make = <K extends keyof SVGElementTagNameMap>(tag: K, set: Record<string, string>): SVGElementTagNameMap[K] => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(set)) e.setAttribute(k, v); return e; };

export class Overlay {
  readonly svg: SVGSVGElement; private readonly at: Map<string, number[][]>; /** How far each point lies from the middle of its muscle: 0 at the middle, 1 near an end. */ private readonly off = new Map<number, number>(); /** Height of the letters, in points. */ private size = SIZE; private names: Name[] = []; private rings: SVGCircleElement[] = []; private seen: Outline | null = null; private key = ''; private wait = 0;
  constructor(private readonly renderer: FormRenderer, private readonly figure: Figure) {
    this.svg = make('svg', { 'aria-hidden': 'true' }); Object.assign(this.svg.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none' }); this.at = places(figure, this.off);
  }
  /** Names these groups. A name that stays keeps its place. */
  set(main: readonly Group[], help: readonly Group[], scale = 1): void {
    const groups = [...main, ...help];
    if (this.size !== SIZE * scale) { this.size = SIZE * scale; for (const n of this.names) this.letter(n.word, n.rows); }
    const texts = [...new Set(groups.map((g) => MUSCLE[g].name))].slice(0, MOST); for (const n of this.names) n.wanted = texts.includes(n.text);
    for (const n of this.names) n.main = main.some((g) => MUSCLE[g].name === n.text);
    for (const text of texts) {
      if (this.names.some((n) => n.text === text)) continue;
      const spots = groups.filter((g) => MUSCLE[g].name === text).flatMap((g) => (this.at.get(g) ?? []).flat()), rows = broken(text);
      const line = make('path', { fill: 'none', 'stroke-width': '1' }), end = make('circle', { r: '2.5' }), word = make('text', { 'paint-order': 'stroke', 'stroke-width': '5', 'stroke-opacity': '0.5', 'stroke-linejoin': 'round' });
      word.style.fontFamily = 'AtkinsonNext600, AtkinsonNext, "Atkinson Hyperlegible Next", system-ui, sans-serif'; word.style.letterSpacing = '0.01em'; this.letter(word, rows); this.svg.append(line, end, word);
      this.names.push({ text, rows, main: main.some((g) => MUSCLE[g].name === text), away: false, spots, now: -1, shown: 0, wanted: true, way: null, x: null, y: null, line, end, word });
    }
  }
  private letter(word: SVGTextElement, rows: readonly string[]): void { word.setAttribute('font-size', this.size.toFixed(1)); word.replaceChildren(...rows.map((t, i) => { const line = make('tspan', { x: '0', dy: i ? `${LEAD}em` : '0' }); line.textContent = t; return line; })); }
  /** Whether an arm, a leg or the other side of the body stands in front of a point. */
  private hidden(o: Outline, x: number, y: number, depth: number): boolean {
    const c = Math.floor(x / o.cell), r = Math.floor(y / o.cell); let near = Infinity;
    for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (r + i >= 0 && r + i < o.rows && c + j >= 0 && c + j < o.cols) near = Math.min(near, o.near[(r + i) * o.cols + c + j]);
    return near < depth - 0.075;
  }
  /**
   * Finds a place for all names at once: at the left or right edge, each side in the order of its muscles so that no two lines cross,
   * or over a body that fills the width. Every way to share them out is tried, and there are never more than sixty-four.
   */
  private settle(there: readonly Seen[], o: Outline, free: Free, v: View, wide: readonly number[], highest: number, lowest: number): Place[] {
    const edge = (right: boolean, from: number, to: number): number => { let x = right ? -Infinity : Infinity; for (let r = Math.floor(from / CELL); r <= Math.floor(to / CELL); r += 1) if (r >= 0 && r < o.rows) x = right ? Math.max(x, o.reach[r * 2 + 1]) : Math.min(x, o.reach[r * 2]); return x; };
    const high = (from: number, to: number): number => { for (let r = 0; r < o.rows; r += 1) for (let c = Math.max(0, Math.floor(from / CELL)); c <= Math.min(o.cols - 1, Math.floor(to / CELL)); c += 1) if (o.near[r * o.cols + c] < Infinity || o.busy[r * o.cols + c]) return r * CELL; return lowest; };
    // On a wide screen the names stay near the body instead of going out to the edges.
    const own = there.map(({ n, spots, long, tall }) => {
      const nearest = Math.min(...spots.map((p) => p.depth)), west = Math.max(free.left + 16, wide[0] - FAR - long), east = Math.min(v.w - free.right - 16, wide[1] + FAR + long), options: Place[] = [];
      for (const way of ['right', 'left'] as const) {
        const right = way === 'right', x = right ? east - long : west; let best: Place | null = null, first = Infinity;
        for (const spot of spots) {
          // The line should leave the body by the short way, and needs room to come in from the side.
          const side = edge(right, spot.y - 6, spot.y + 2), across = Math.max(0, right ? side - spot.x : spot.x - side), room = right ? x - 8 - spot.x : spot.x - (x + long + 8);
          const cost = -spot.facing * 60 + spot.off * 28 + (spot.depth - nearest) * 120 - (spot.s === n.now ? 46 : 0) + across * 1.4 + (n.way === way ? 0 : 30) + (room < 16 ? 160 + (16 - room) * 4 : 0);
          // The nearest height at which the word stands free of the body, a hand or a chair.
          for (let step = -6; step <= 6; step += 1) {
            const y = spot.y - 4 + step * 13; if (y - tall / 2 < highest || y + tall / 2 > lowest) continue; const by = edge(right, y - tall / 2 - 3, y + tall / 2 + 3), spare = right ? x - by - 12 : by - x - long - 12;
            const rank = cost + Math.abs(y - spot.y) * 0.75 + (spare < 0 ? 200 - spare * 6 : 0); if (rank < first) { first = rank; best = { cost, way, x, y, spot }; }
          }
        }
        if (best) options.push(best);
      }
      let best: Place | null = null; for (const spot of spots) for (const lean of [0.5, 0.2, 0.8]) {
        const x = Math.min(east - long, Math.max(west, spot.x - long * lean)), y = high(x - 4, x + long + 4) - 12 - tall / 2; if (y - tall / 2 < highest || spot.x < x + 6 || spot.x > x + long - 6) continue;
        const cost = -spot.facing * 60 + spot.off * 28 + (spot.depth - nearest) * 120 - (spot.s === n.now ? 46 : 0) + 90 + (spot.y - y) * 1.8 + (n.way === 'over' ? 0 : 30); if (!best || cost < best.cost) best = { cost, way: 'over', x, y, spot };
      }
      // A name that finds no decent place stays away. A helping muscle gives way sooner than a main one.
      if (best) options.push(best); options.push({ cost: n.main ? 330 : 230, way: null, x: 0, y: 0, spot: spots[0] }); return options;
    });
    let least = Infinity, chosen: Place[] = own.map((x) => x[0]); const all = own.reduce((n, x) => n * x.length, 1);
    for (let c = 0; c < all; c += 1) {
      let rest = c, cost = 0; const now = own.map((x) => { const p = { ...x[rest % x.length] }; rest = Math.floor(rest / x.length); cost += p.cost; return p; });
      for (const way of ['right', 'left'] as const) {
        const row = now.map((p, i) => ({ p, i })).filter((e) => e.p.way === way).sort((a, b) => a.p.spot.y - b.p.spot.y), apart = (k: number) => (there[row[k].i].tall + there[row[k + 1].i].tall) / 2 + 11; if (!row.length) continue;
        const half = (k: number) => there[row[k].i].tall / 2; row.forEach((e, k) => { e.p.y = Math.min(lowest - half(k), Math.max(highest + half(k), e.p.y)); });
        // Two that stand too close push each other apart by the same amount, then the lower and upper limits hold.
        for (let turn = 0; turn < 8; turn += 1) for (let k = 0; k + 1 < row.length; k += 1) { const lack = apart(k) - (row[k + 1].p.y - row[k].p.y); if (lack > 0) { row[k].p.y -= lack / 2; row[k + 1].p.y += lack / 2; } }
        row[0].p.y = Math.max(highest + half(0), row[0].p.y); for (let k = 0; k + 1 < row.length; k += 1) row[k + 1].p.y = Math.max(row[k + 1].p.y, row[k].p.y + apart(k)); const last = row.length - 1; if (row[last].p.y > lowest - half(last)) cost += 200;
        row.forEach((e, k) => {
          const { long } = there[e.i], right = way === 'right', by = edge(right, e.p.y - half(k) - 3, e.p.y + half(k) + 3), spare = right ? e.p.x - by - 12 : by - e.p.x - long - 12, was = there[e.i].n;
          cost += Math.abs(e.p.y - e.p.spot.y) * 0.75 + (spare < 0 ? 200 - spare * 6 : 0) + (was.way === way && was.y !== null ? Math.abs(was.y - e.p.y) * 0.2 : 0);
        });
      }
      const over = now.map((p, i) => ({ p, i })).filter((e) => e.p.way === 'over'); over.forEach((e, k) => {
        for (const f of now.map((p, i) => ({ p, i }))) {
          if (f.i === e.i || !f.p.way || (f.p.way === 'over' && over.findIndex((x) => x.i === f.i) > k)) continue; const a = there[e.i], b = there[f.i];
          if (Math.abs(e.p.y - f.p.y) < (a.tall + b.tall) / 2 + 6 && e.p.x < f.p.x + b.long + 8 && e.p.x + a.long > f.p.x - 8) cost += 300;
          const inner = f.p.way === 'right' ? f.p.x : f.p.x + b.long, x = e.p.spot.x; if (f.p.way !== 'over' && (x - f.p.spot.x) * (x - inner) < 0 && f.p.y > e.p.y - 4 && Math.min(f.p.y, f.p.spot.y) < e.p.spot.y) cost += 160;
        }
      });
      if (cost < least) { least = cost; chosen = now; }
    }
    return chosen;
  }
  /** Draws everything once more. Returns whether something is still on its way. */
  draw(v: View, moment: number, free: Free, ms: number, visible: number, ink: string, line: string, wall: string, ring: string, rings: readonly Ring[], calm: boolean, steady: boolean, /** The top of a bench: what lies lower is behind it. */ bench: number, /** Points on furniture and weights, which a word should not cover either. */ things: readonly (readonly number[])[]): boolean {
    let more = false; const { size } = this, key = [moment, v.w, v.h, v.yaw, v.pitch, v.distance, v.lens, v.rise, v.shift, ...v.focus].join();
    // While everything moves, looking anew twenty times a second is enough.
    this.wait -= ms; if (this.names.length && key !== this.key) { if (this.wait <= 0 || !this.seen) { this.key = key; this.seen = this.renderer.outline(v, CELL, things); this.wait = 50; } else more = true; } const outline = this.seen;
    const lowest = v.h - free.bottom - 10, highest = Math.max(free.top, KEEP) + 6, there: Seen[] = [];
    const wide = [Infinity, -Infinity]; if (outline) for (let r = 0; r < outline.rows; r += 1) { wide[0] = Math.min(wide[0], outline.reach[r * 2]); wide[1] = Math.max(wide[1], outline.reach[r * 2 + 1]); }
    for (const n of [...this.names]) {
      // A name stays with the point it leads to until that one clearly turns away, so it does not jump about.
      const spots = n.spots.map((s) => ({ s, off: this.off.get(s) ?? 1, ...this.renderer.project(s, v) })).filter((p) => p.facing > (p.s === n.now ? 0.12 : 0.3) && p.y > highest && p.y < lowest + 10 && !!outline && !this.hidden(outline, p.x, p.y, p.depth) && (!bench || this.renderer.where(p.s)[1] > bench + 0.04));
      // While the camera is on its way the names step back, and come up again as it arrives.
      const want = n.wanted && !n.away && spots.length && steady && visible > 0.99 ? 1 : 0; if (n.shown !== want) { n.shown = calm ? want : Math.min(1, Math.max(0, n.shown + Math.sign(want - n.shown) * ms / (want ? 380 : 160))); more = true; }
      if (n.shown === 0 && !n.wanted) { n.line.remove(); n.end.remove(); n.word.remove(); this.names.splice(this.names.indexOf(n), 1); continue; }
      if (spots.length && outline && (n.wanted || n.shown > 0)) there.push({ n, spots, long: Math.max(...[...n.word.children].map((t) => (t as SVGTSpanElement).getComputedTextLength())) || n.rows[0].length * size * 0.53, tall: size * (1 + LEAD * (n.rows.length - 1)) });
      n.line.setAttribute('stroke', line); n.end.setAttribute('fill', line); n.word.setAttribute('fill', ink); n.word.setAttribute('stroke', wall);
      n.line.style.opacity = String(Math.min(1, n.shown * 3) * 0.9); n.end.style.opacity = String(Math.min(1, n.shown * 3)); n.word.style.opacity = String(Math.max(0, n.shown * 1.7 - 0.7)); if (!spots.length && n.shown === 0) { n.x = n.y = null; n.way = null; n.now = -1; }
    }
    if (outline && there.length) this.settle(there, outline, free, v, wide, highest, lowest).forEach((best, i) => {
      const { n, long, tall } = there[i]; if (n.away !== !best.way) { n.away = !best.way; more = true; } if (!best.way) return; const to = best.spot, over = best.way === 'over', right = best.way === 'right', turned = n.way !== best.way; n.now = to.s; n.way = best.way;
      // A name slides to its place. One that changes sides goes there at once, for it would have to pass over the body.
      if (n.y === null || n.x === null || turned || n.shown < 0.05 || calm) { n.x = best.x; n.y = best.y; } else { const k = 1 - Math.exp(-ms / 130); n.x += (best.x - n.x) * k; n.y += (best.y - n.y) * k; if (Math.abs(best.y - n.y) + Math.abs(best.x - n.x) > 0.4) more = true; }
      // `y` is the middle of the word. The line grows out of the muscle and the word follows.
      const y = over ? n.y + tall / 2 + 5 : n.y, k = n.shown * n.shown * (3 - 2 * n.shown), from = over ? to.x : right ? n.x - 8 : n.x + long + 8, bend = Math.max(10, Math.abs(y - to.y) * 0.5);
      const kx = over ? to.x : right ? Math.min(from, Math.max(to.x + 4, from - bend)) : Math.max(from, Math.min(to.x - 4, from + bend)), a = Math.hypot(kx - to.x, y - to.y), b = Math.abs(from - kx);
      n.line.setAttribute('d', `M${to.x.toFixed(1)} ${to.y.toFixed(1)}L${kx.toFixed(1)} ${y.toFixed(1)}H${from.toFixed(1)}`); n.line.setAttribute('stroke-dasharray', `${((a + b) * k).toFixed(1)} ${(a + b + 9).toFixed(1)}`);
      n.end.setAttribute('cx', to.x.toFixed(1)); n.end.setAttribute('cy', to.y.toFixed(1)); n.word.setAttribute('y', (n.y - tall / 2 + size * 0.83).toFixed(1));
      // Words on the right end at one line, words on the left begin at one.
      const x = right ? n.x + long : n.x; n.word.setAttribute('text-anchor', right ? 'end' : 'start'); n.word.setAttribute('x', x.toFixed(1)); for (const t of n.word.children) t.setAttribute('x', x.toFixed(1));
    });
    while (this.rings.length < rings.length) { const c = make('circle', { fill: 'none', 'stroke-width': '1.5' }); this.svg.prepend(c); this.rings.push(c); }
    this.rings.forEach((c, i) => { const r = rings[i]; c.style.display = r && r.on > 0.01 ? '' : 'none'; if (!r) return; c.setAttribute('cx', r.x.toFixed(1)); c.setAttribute('cy', r.y.toFixed(1)); c.setAttribute('r', (r.r * (1.25 - 0.25 * r.on)).toFixed(1)); c.setAttribute('stroke', ring); c.style.opacity = String(r.on * visible * 0.9); });
    return more;
  }
}
