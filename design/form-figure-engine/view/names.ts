// Names on the figure: lines that point to the working muscles, and the name of any muscle that is tapped.
// Both read the same pose and camera the renderer drew, so a line cannot point to where a muscle used to be.
import type { Figure } from './asset';
import { PUSHES } from './looks';
import type { FormRenderer, View } from './renderer';

type Spot = { label: number; vertex: number; /** Something else, such as an arm, is in front of it. */ covered?: boolean };
type Line = { key: string; text: string; tone: 'main' | 'help' | 'tap'; spots: Spot[]; now: Spot | null };
const NS = 'http://www.w3.org/2000/svg';

/** The point deepest inside each muscle, away from every border. */
export function centres(figure: Figure): number[] {
  const best = figure.labels.map(() => -1), sum = figure.labels.map(() => [0, 0, 0, 0]);
  for (let v = 0; v < figure.count; v += 1) { const s = sum[figure.label[v]]; for (let k = 0; k < 3; k += 1) s[k] += figure.base[v * 3 + k]; s[3] += 1; }
  const score = figure.labels.map(() => -Infinity);
  for (let v = 0; v < figure.count; v += 1) { const l = figure.label[v], s = sum[l], d = Math.hypot(...[0, 1, 2].map((k) => figure.base[v * 3 + k] - s[k] / s[3])), q = Math.min(figure.edge[v], 0.6) - d * 6; if (q > score[l]) { score[l] = q; best[l] = v; } }
  return best;
}

export class Names {
  private readonly svg: SVGSVGElement; private readonly at: number[]; private lines: Line[] = []; private tapped: Line | null = null; private turn = 0; private nodes = new Map<string, { path: SVGPathElement; dot: SVGCircleElement; text: SVGTextElement; pill: SVGRectElement; track: SVGRectElement; fill: SVGRectElement; y: number }>();
  /** The muscle groups to stress. Every other name steps back while there are any. */
  lead: readonly string[] = []; /** Muscles that are busy all the way through. They have no moment of their own, but their names must not look idle. */ busy: readonly string[] = [];
  /** Per muscle group: how hard it works now, for a meter under each name. Null draws plain names. */ meters: Record<string, number> | null = null;
  constructor(host: HTMLElement, private readonly renderer: FormRenderer, private readonly figure: Figure) {
    this.svg = document.createElementNS(NS, 'svg'); this.svg.id = 'names'; this.svg.setAttribute('aria-hidden', 'true'); host.append(this.svg); this.at = centres(figure);
  }
  /** Looks for an arm or leg in front of one spot at a time, so the cost per frame stays small. */
  private look(v: View): void {
    const spots = this.lines.flatMap((l) => l.spots); if (!spots.length) return; this.turn += 1; if (this.turn % 3) return;
    const s = spots[this.turn / 3 % spots.length], at = this.renderer.project(s.vertex, v); if (at.facing < 0.08) return;
    const front = this.renderer.pick(at.x, at.y, v, 4); s.covered = front >= 0 && this.renderer.project(front, v).depth < at.depth - 0.045;
  }
  /** One line per muscle group; it can point to the left or the right muscle, whichever faces the viewer, unless only one side is meant. */
  set(groups: { main: string[]; help: string[] }, title: (group: string) => string, side?: 'L' | 'R'): void {
    this.tapped = null;
    this.lines = (['main', 'help'] as const).flatMap((tone) => groups[tone].map((g) => ({ key: tone + g, tone, text: title(g), now: null, spots: this.figure.labels.flatMap((l, i) => i && (l.group === g || l.over === g) && (!side || l.side === side) && this.at[i] >= 0 ? [{ label: i, vertex: this.at[i] }] : []) })));
  }
  /** Names the muscle under a point. Returns its name, or null where there is none. */
  tap(x: number, y: number, v: View): string | null {
    const vertex = this.renderer.pick(x, y, v), label = vertex < 0 ? 0 : this.figure.label[vertex]; this.tapped = null;
    if (!label) return null;
    this.tapped = { key: 'tap', tone: 'tap', text: this.figure.labels[label].name, spots: [{ label, vertex }], now: null }; return this.tapped.text;
  }
  clear(): void { this.tapped = null; }
  /** Returns whether a name is still sliding to its place, so a still figure is drawn until none is. */
  draw(views: readonly View[], show: boolean): boolean {
    const seen = new Set<string>(), one = views.length === 1; let sliding = false;
    if (show && one) this.look(views[0]);
    const list = [...(show && one ? this.lines : []), ...(this.tapped ? [this.tapped] : [])];
    views.forEach((v, vi) => {
      const placed = list.flatMap((line) => {
        // Stay with the current side until it clearly turns away, so a name does not jump between left and right.
        const at = line.spots.map((s) => ({ s, ...this.renderer.project(s.vertex, v) })).map((p) => ({ ...p, rank: p.facing - (p.s.covered ? 2 : 0) + (p.s === line.now ? 0.25 : 0) })).sort((a, b) => b.rank - a.rank)[0];
        if (!at || at.s.covered || at.facing < (at.s === line.now ? 0.08 : 0.2)) { if (one) line.now = null; return []; }
        if (one) line.now = at.s; return [{ line, x: at.x, y: at.y }];
      });
      const mid = v.x + v.w / 2, size = one ? 15 : 14, gap = size + (this.meters ? 17 : 9);
      for (const right of [false, true]) {
        const col = placed.filter((p) => (p.x >= mid) === right).sort((a, b) => a.y - b.y); let low = v.y + 74;
        const ys = col.map((p) => { const y = Math.max(low, p.y - 14); low = y + gap; return y; }), over = Math.max(0, low - gap - (v.y + v.h - 34));
        col.forEach((p, i) => {
          const id = vi + p.line.key, y = ys[i] - over, tx = right ? v.x + v.w - 12 : v.x + 12; seen.add(id); let n = this.nodes.get(id);
          if (!n) { const box = () => document.createElementNS(NS, 'rect'); n = { path: document.createElementNS(NS, 'path'), dot: document.createElementNS(NS, 'circle'), text: document.createElementNS(NS, 'text'), pill: box(), track: box(), fill: box(), y }; this.svg.append(n.path, n.dot, n.track, n.fill, n.pill, n.text); n.dot.setAttribute('r', '3.5'); this.nodes.set(id, n); }
          if (n.text.textContent !== p.line.text) n.text.textContent = p.line.text;
          n.y += (y - n.y) * 0.25; if (Math.abs(y - n.y) > 0.3) sliding = true; n.text.setAttribute('font-size', String(size)); n.text.setAttribute('x', String(tx)); n.text.setAttribute('y', String(n.y)); n.text.setAttribute('text-anchor', right ? 'end' : 'start');
          const long = p.line.text.length * size * 0.54 + 7, from = right ? tx - long : tx + long, bend = right ? Math.max(p.x + 6, from - 14) : Math.min(p.x - 6, from + 14);
          n.path.setAttribute('d', `M${from} ${n.y - size * 0.32}H${bend}L${p.x} ${p.y}`); n.dot.setAttribute('cx', String(p.x)); n.dot.setAttribute('cy', String(p.y));
          const level = p.line.tone === 'tap' ? undefined : this.meters?.[p.line.key.slice(4)], push = level !== undefined && level >= PUSHES, wide = n.text.getComputedTextLength(), x0 = right ? tx - wide : tx;
          for (const e of [n.pill, n.track, n.fill]) e.style.display = level === undefined ? 'none' : '';
          if (level !== undefined) {
            for (const [e, x, y, w, h, r] of [[n.pill, x0 - 8, n.y - size - 1, wide + 16, size + 9, 8], [n.track, x0, n.y + 5, wide, 4, 2], [n.fill, right ? tx - wide * level : x0, n.y + 5, wide * level, 4, 2]] as const) { for (const [k, q] of [['x', x], ['y', y], ['width', w], ['height', h], ['rx', r]] as const) e.setAttribute(k, String(q)); }
            for (const [e, k] of [[n.path, ''], [n.dot, ''], [n.text, ''], [n.pill, ' pill'], [n.track, ' track'], [n.fill, ' fill']] as const) e.setAttribute('class', p.line.tone + k + (push ? ' push' : ''));
          } else for (const e of [n.path, n.dot, n.text]) e.setAttribute('class', p.line.tone + (!this.lead.length || p.line.tone === 'tap' ? '' : this.lead.some((g) => p.line.key === p.line.tone + g) ? ' lead' : this.busy.some((g) => p.line.key === p.line.tone + g) ? '' : ' rest'));
        });
      }
    });
    for (const [id, n] of this.nodes) if (!seen.has(id)) { for (const e of [n.path, n.dot, n.text, n.pill, n.track, n.fill]) e.remove(); this.nodes.delete(id); }
    return sliding;
  }
}
