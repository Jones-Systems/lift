// What the picture report works out: numbers for the marks, a bigger or smaller part, and where a floating button is out of the way.
import { toggleSpot, type Details, type Packet, type Page, type Report, type Spot } from '../report';
import { overlaps, partsAt, type Box, type Part } from '../shot';

/** A page also keeps the spots it had before "the whole page" was chosen, so changing one's mind brings them back. */
export type PicPage = Page & { aside?: Spot[] };
export const marked = (p: Page) => p.whole || p.spots.length > 0;

/* ---------------- pointing ---------------- */

/** Parts someone can point at. The dimmed space beside a sheet is not one of them. */
export const pointable = (page: Page) => page.shot.parts.filter((p) => !p.behind && p.code !== 'scrim');
/** The parts worth reading out in a list: without the ones that have no name of their own, tiny words, or a name that is already there in the same place. What is marked always stays. */
export const listed = (page: PicPage): Part[] => pointable(page).filter((p, i, all) => isMarked(page, p) || (p.label !== 'This part' && p.label !== 'Picture' && (p.kind !== 'words' || p.label.length > 3) && !all.some((x, j) => j < i && x.label === p.label && x.x < p.x + p.w && p.x < x.x + x.w && x.y < p.y + p.h && p.y < x.y + x.h)));
const EMPTY = 76, NEAR = 10;
/** Everything under a finger, smallest first. An empty place counts too: what is missing can be the problem. */
export function under(page: Page, x: number, y: number): (Box & { label: string; code?: string })[] {
  const parts = pointable(page), found = partsAt({ ...page.shot, parts }, x, y), { w, h } = page.shot;
  // A finger that lands in the space of a box, right beside something in it, meant that. The box is one step away: "Bigger".
  if (found[0]?.kind === 'group') { const away = (p: Box) => Math.hypot(Math.max(p.x - x, 0, x - p.x - p.w), Math.max(p.y - y, 0, y - p.y - p.h)), near = parts.filter((p) => p.kind !== 'group' && holds(found[0], p) && away(p) <= NEAR).sort((a, b) => away(a) - away(b)); return [...near.slice(0, 1), ...found]; }
  if (found.length) return found;
  return [{ x: Math.min(Math.max(0, x - EMPTY / 2), w - EMPTY), y: Math.min(Math.max(0, y - EMPTY / 2), h - EMPTY), w: EMPTY, h: EMPTY, label: 'An empty place' }];
}
const same = (a: Box, b: Box) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2 && Math.abs(a.w - b.w) < 2 && Math.abs(a.h - b.h) < 2;
const holds = (big: Box, small: Box) => big.x <= small.x + 2 && big.y <= small.y + 2 && big.x + big.w >= small.x + small.w - 2 && big.y + big.h >= small.y + small.h - 2;
/** The next bigger parts around a spot, nearest first. */
export function around(page: Page, spot: Box): Part[] {
  return pointable(page).filter((p) => holds(p, spot) && p.w * p.h > spot.w * spot.h * 1.1 && !page.spots.some((s) => same(s, p))).sort((a, b) => a.w * a.h - b.w * b.h);
}
/** The spot with another outline. Its number and words stay. */
export const reshape = (page: PicPage, id: string, to: Box & { label: string; code?: string }): PicPage => ({ ...page, spots: page.spots.map((s) => (s.id === id ? { id: s.id, words: s.words, x: to.x, y: to.y, w: to.w, h: to.h, label: to.label, ...(to.code ? { code: to.code } : null) } : s)) });
/** Marks what was tapped. A tap inside a small spot already there finds that one again. */
export function point(page: PicPage, x: number, y: number): { page: PicPage; id: string } {
  const [part] = under(page, x, y), had = page.whole ? undefined : page.spots.find((s) => same(s, part)); if (had) return { page, id: had.id };
  const next = add(page, part); return { page: next, id: next.spots.at(-1)!.id };
}
/** Marks or unmarks one part, as its line in the list does. */
export const add = (page: PicPage, part: Box & { label: string; code?: string }): PicPage => ({ ...page, ...toggleSpot(page.whole ? { ...page, spots: [] } : page, part), aside: undefined });
export const isMarked = (page: Page, part: Box) => !page.whole && page.spots.some((s) => same(s, part));
export const takeAway = (page: PicPage, id: string): PicPage => ({ ...page, spots: page.spots.filter((s) => s.id !== id) });
export const toggleWhole = (page: PicPage): PicPage => (page.whole ? { ...page, whole: false, spots: page.aside ?? [], aside: undefined } : { ...page, whole: true, aside: page.spots, spots: [] });

/* ---------------- the numbers ---------------- */

export type Item = { n: number; page: PicPage; /** Left out when it is the whole page. */ spot?: Spot; box: Box; label: string; words: string };
/** Every mark in the report, counted through all its pages. */
export function itemsOf(r: Report): Item[] {
  const items: Omit<Item, 'n'>[] = r.pages.flatMap((page) => (page.whole ? [{ page, box: { x: 0, y: 0, w: page.shot.w, h: page.shot.h }, label: 'The whole page', words: page.words ?? '' }] : page.spots.map((spot) => ({ page, spot, box: spot, label: spot.label, words: spot.words ?? '' }))));
  return items.map((x, i) => ({ ...x, n: i + 1 }));
}
export const isCovered = (page: Page, box: Box) => page.covers.some((c) => overlaps(c, box));
/** Words someone may be hurt by. Form's people do not answer right away, so the app's own help comes first. */
export const mayBeHurt = (words: string) => /\b(hurt(s|ing)?|pain(ful)?|injur\w*|faint\w*|dizz\w*|bleed\w*|can.?t breathe|short of breath|chest|fell|emergency|911)\b/i.test(words);
/** Someone telling Coach that the app is wrong, and not their body. */
export const asksToReport = (said: string) => /\breport (a |this |the )?(problem|bug|page|screen|mistake)|\b(a|this|the) bug\b|\b(app|form|page|screen|button|picture|timer|clock|text)\b.{0,24}\b(is broken|broke|is ?n.?t working|not working|does ?n.?t work|do ?n.?t work|froze|frozen|is stuck|crash\w*|looks wrong)\b/i.test(said) && !mayBeHurt(said);

/* ---------------- what goes, in words ---------------- */

export function detailLines(d: Details): [string, string][] { return [['Version', d.version], ['Phone', d.device], ['Screen', d.screenSize], ['Text size', d.textSize], ['Day', d.when]]; }
const round = (n: number) => Math.round(n);
/** Every line of the packet. The picture itself is shown, not described. */
export function packetLines(p: Packet): string[] {
  let n = 0;
  return [`Your note: ${p.words || 'none'}`, ...p.pages.flatMap((page, i) => [`Page ${i + 1}: ${page.title} (${page.screen})`, `Picture: ${page.picture ? 'yes' : 'left out'}`,
    ...(page.whole ? [`${(n += 1)}. The whole page${page.words ? `: ${page.words}` : ''}`] : []), ...page.spots.map((s) => `${(n += 1)}. ${s.label}${s.words ? `: ${s.words}` : ''} (at ${round(s.x)}, ${round(s.y)}, size ${round(s.w)} by ${round(s.h)}${s.code ? `, called ${s.code}` : ''})`)]),
  ...(p.details ? detailLines(p.details).map(([name, value]) => `${name}: ${value}`) : ['Phone details: none'])];
}

/* ---------------- out of the way ---------------- */

/** `hard` must never be covered: a control that stays where it is. `firm` are words that stay, better left in view. `soft` can scroll out from under. */
export type Things = { hard: Box[]; firm: Box[]; soft: Box[] };
export type At = { x: number; y: number };
const shared = (a: Box, b: Box, room = 0) => Math.max(0, Math.min(a.x + a.w, b.x + b.w + room) - Math.max(a.x, b.x - room)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h + room) - Math.max(a.y, b.y - room));
export const blocks = (at: At, w: number, h: number, things: Things) => things.hard.reduce((sum, b) => sum + shared({ ...at, w, h }, b), 0);
/** The nearest place to `home` that covers nothing it must not, and as little else as it can. */
export function freePlace(w: number, h: number, room: Box, home: At, things: Things, step = 8): At & { blocked: number; firm: number } {
  const xs = [...new Set([room.x, room.x + room.w - w, room.x + (room.w - w) / 2, home.x])].filter((x) => x >= room.x && x + w <= room.x + room.w + 0.5), ys: number[] = [home.y]; for (let y = room.y; y + h <= room.y + room.h; y += step) ys.push(y); ys.push(room.y + room.h - h);
  let best: (At & { blocked: number; firm: number; cost: number }) | null = null;
  for (const x of xs.length ? xs : [room.x]) for (const y of ys) {
    if (y < room.y || y + h > room.y + room.h + 0.5) continue;
    const box = { x, y, w, h }, blocked = things.hard.reduce((sum, b) => sum + shared(box, b, 4), 0), firm = things.firm.reduce((sum, b) => sum + shared(box, b), 0), soft = things.soft.reduce((sum, b) => sum + shared(box, b), 0);
    const cost = blocked * 100 + firm * 0.06 + soft * 0.004 + Math.hypot((x - home.x) * 0.5, y - home.y) * 0.25 + (blocked ? 1e5 : 0); if (!best || cost < best.cost) best = { x, y, blocked, firm, cost };
  }
  return best ? { x: best.x, y: best.y, blocked: best.blocked, firm: best.firm } : { ...home, blocked: 1, firm: 0 };
}
