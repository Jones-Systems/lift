// Name tags on the 3D body: soft pills that point to a working muscle, fill with its colour as it works and pop while it
// really pushes. They read the same pose and camera the renderer drew, so a tag cannot point to where a muscle used to be.
// Adapted from design/form-figure-engine/view/names.ts.
import { stage as G, tagStyle as S } from '../tokens';
import type { Figure } from './asset';
import { PUSHES } from './looks';
import type { FormRenderer, View } from './renderer';

type Tone = 'main' | 'help';
type Spot = { vertex: number; /** Something else, such as an arm, is in front of it. */ covered: boolean };
type Tag = { group: string; tone: Tone; spots: Spot[]; now: Spot | null; pill: HTMLDivElement; fill: HTMLDivElement; line: SVGPathElement; dot: SVGCircleElement; y: number | null; wide: number };
const NS = 'http://www.w3.org/2000/svg';

/** The point deepest inside each muscle, away from every border. */
function centres(figure: Figure): number[] {
  const best = figure.labels.map(() => -1), sum = figure.labels.map(() => [0, 0, 0, 0]), score = figure.labels.map(() => -Infinity);
  for (let v = 0; v < figure.count; v += 1) { const s = sum[figure.label[v]]; for (let k = 0; k < 3; k += 1) s[k] += figure.base[v * 3 + k]; s[3] += 1; }
  for (let v = 0; v < figure.count; v += 1) { const l = figure.label[v], s = sum[l], d = Math.hypot(...[0, 1, 2].map((k) => figure.base[v * 3 + k] - s[k] / s[3])), q = Math.min(figure.edge[v], 0.6) - d * 6; if (q > score[l]) { score[l] = q; best[l] = v; } }
  return best;
}

export class Tags {
  readonly layer: HTMLDivElement;
  private readonly svg: SVGSVGElement; private readonly at: number[]; private tags: Tag[] = []; private turn = 0;
  constructor(private readonly renderer: FormRenderer, private readonly figure: Figure) {
    this.layer = document.createElement('div'); this.layer.setAttribute('aria-hidden', 'true'); Object.assign(this.layer.style, S.layer);
    this.svg = document.createElementNS(NS, 'svg'); Object.assign(this.svg.style, S.lines); this.layer.append(this.svg); this.at = centres(figure);
  }
  set(groups: Record<Tone, readonly string[]>, name: (group: string) => string, colours: Record<Tone, string>): void {
    for (const t of this.tags) { t.pill.remove(); t.line.remove(); t.dot.remove(); }
    this.tags = (['main', 'help'] as const).flatMap((tone) => groups[tone].map((group) => {
      const pill = document.createElement('div'), fill = document.createElement('div'), text = document.createElement('span'), line = document.createElementNS(NS, 'path'), dot = document.createElementNS(NS, 'circle');
      Object.assign(pill.style, S.pill); Object.assign(fill.style, S.fill, { background: colours[tone] }); Object.assign(text.style, S.text); text.textContent = name(group);
      for (const e of [line, dot]) { e.setAttribute('stroke', S.lineColour); e.setAttribute('stroke-width', S.lineWidth); } line.setAttribute('fill', 'none'); line.setAttribute('stroke-linecap', 'round'); dot.setAttribute('fill', colours[tone]); dot.setAttribute('r', S.dotRadius);
      pill.append(fill, text); this.svg.append(line, dot); this.layer.append(pill);
      return { group, tone, pill, fill, line, dot, now: null, y: null, wide: pill.offsetWidth, spots: this.figure.labels.flatMap((l, i) => i && (l.group === group || l.over === group) && this.at[i] >= 0 ? [{ vertex: this.at[i], covered: false }] : []) };
    }));
    this.turn = 0;
  }
  /** Looks for an arm or leg in front of one spot at a time, so the cost per frame stays small. */
  private look(v: View): void {
    const spots = this.tags.flatMap((t) => t.spots); if (!spots.length) return; this.turn += 1; if (this.turn % 6) return;
    const s = spots[this.turn / 6 % spots.length], at = this.renderer.project(s.vertex, v); if (at.facing < 0.08) return;
    const front = this.renderer.pick(at.x, at.y, v, 6, 0.024), own = front >= 0 && this.figure.label[front] === this.figure.label[s.vertex];
    s.covered = front >= 0 && !own && this.renderer.project(front, v).depth < at.depth - 0.06;
  }
  /** `level` says how hard each group works now. Returns whether a tag is still sliding to its place. */
  draw(v: View, box: { top: number; bottom: number; /** Where the buttons on the right begin. */ buttons: number; /** Keep the names above a body that lies low, clear of its face. */ above?: boolean }, level: (group: string) => number, opacity: number): boolean {
    this.layer.style.opacity = String(opacity); if (!this.tags.length) return false;
    this.look(v); let sliding = false; const mid = v.x + v.w / 2;
    const placed = this.tags.flatMap((tag) => {
      // Stay with the current side until it clearly turns away, so a tag does not jump between left and right.
      const at = tag.spots.map((s) => ({ s, ...this.renderer.project(s.vertex, v) })).map((p) => ({ ...p, rank: p.facing - (p.s.covered ? 2 : 0) + (p.s === tag.now ? 0.3 : 0) })).sort((a, b) => b.rank - a.rank)[0];
      const shown = !!at && !at.s.covered && at.facing >= (at.s === tag.now ? 0.02 : 0.15); tag.now = shown ? at.s : null;
      for (const e of [tag.pill, tag.line, tag.dot]) e.style.opacity = shown ? '1' : '0';
      return shown ? [{ tag, x: at.x, y: at.y }] : [];
    });
    for (const right of [false, true]) {
      const col = placed.filter((p) => (p.x >= mid) === right).sort((a, b) => a.y - b.y); let low = box.top;
      const ys = col.map((p) => { const y = box.above ? low : Math.max(low, p.y - S.lift); low = y + S.step; return y; }), over = Math.max(0, low - S.step + S.high - box.bottom), lifted = right ? Math.max(over, Math.min(low - S.step + S.high - box.buttons, (ys[0] ?? 0) - box.top)) : over;
      col.forEach(({ tag, x, y: py }, i) => {
        const to = ys[i] - lifted, aside = right && to + S.high > box.buttons ? G.tagAside : 0, k = level(tag.group), push = k >= PUSHES; if (!tag.wide) tag.wide = tag.pill.offsetWidth;
        tag.y = tag.y === null ? to : tag.y + (to - tag.y) * 0.2; if (Math.abs(to - tag.y) > 0.3) sliding = true;
        const left = right ? v.x + v.w - S.margin - aside - tag.wide : v.x + S.margin, from = right ? left : left + tag.wide, cy = tag.y + S.high / 2, bend = right ? from - S.bend : from + S.bend;
        tag.pill.style.transform = `translate(${left.toFixed(1)}px,${tag.y.toFixed(1)}px) scale(${push ? S.pop : 1})`; tag.pill.style.color = push ? S.onColour : S.ink; tag.fill.style.transform = `scaleX(${push ? 1 : 0})`;
        tag.line.setAttribute('d', `M${from.toFixed(1)} ${cy.toFixed(1)}C${bend.toFixed(1)} ${cy.toFixed(1)} ${((bend + x) / 2).toFixed(1)} ${py.toFixed(1)} ${x.toFixed(1)} ${py.toFixed(1)}`); tag.dot.setAttribute('cx', x.toFixed(1)); tag.dot.setAttribute('cy', py.toFixed(1));
      });
    }
    return sliding;
  }
}
