// One report: its pages, the spots on them, what is covered, and exactly what would be sent. No screen here, and no sending.
import { paintOver } from './capture';
import { overlaps, type Box, type Part, type Shot } from './shot';

export type Spot = Box & { id: string; /** What they pointed at, as the screen calls it. */ label: string; code?: string; /** What is wrong here, in their words. */ words?: string };
export type Page = {
  id: string; shot: Shot; /** The screen's own name, such as `workout`. */ screen: string; /** As people know it. */ title: string;
  spots: Spot[]; /** All of it is the problem. */ whole: boolean; /** What is wrong with all of it. */ words?: string; /** Places painted over before anything is sent. */ covers: (Box & { id: string })[];
  /** Left out of the report: the picture stays here, the page's name still goes. */ noPicture?: boolean;
};
/** `details` stays null until someone answers that question. Only a clear yes adds them. */
export type Report = { pages: Page[]; words: string; details: boolean | null };
export const emptyReport: Report = { pages: [], words: '', details: null };
export const MOST_PAGES = 5;

/* ---------------- changing one ---------------- */

const near = (a: Box, b: Box) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2 && Math.abs(a.w - b.w) < 2 && Math.abs(a.h - b.h) < 2;
let made = 0; const fresh = (kind: string) => `${kind}-${(made += 1)}`;
/** `under` is the screen that shows behind an open sheet or Coach. `names` are other people's, which start covered on every screen. */
export function newPage(shot: Shot, screen: string, title: string, under?: string, names?: readonly string[]): Page { return { id: fresh('page'), shot, screen, title, spots: [], whole: false, covers: privateParts(shot, screen, under, names).map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, id: fresh('cover') })) }; }
export const withPage = (r: Report, id: string, change: (page: Page) => Page): Report => ({ ...r, pages: r.pages.map((p) => (p.id === id ? change(p) : p)) });
/** Marks a part, or takes the mark away when it was there. Marking one means it is not the whole page any more. */
export function toggleSpot(page: Page, part: Box & { label: string; code?: string }): Page {
  const had = page.spots.find((x) => near(x, part)); if (had) return { ...page, spots: page.spots.filter((x) => x !== had) };
  return { ...page, whole: false, spots: [...page.spots, { x: part.x, y: part.y, w: part.w, h: part.h, label: part.label, ...(part.code ? { code: part.code } : null), id: fresh('spot') }] };
}
export const toggleCover = (page: Page, box: Box): Page => { const had = page.covers.find((x) => near(x, box)); return had ? { ...page, covers: page.covers.filter((x) => x !== had) } : { ...page, covers: [...page.covers, { x: box.x, y: box.y, w: box.w, h: box.h, id: fresh('cover') }] }; };

/* ---------------- private things ---------------- */

/** Screens about someone's body, health, money, account or other people. Their words start covered. */
const PRIVATE = ['body', 'sore', 'spot', 'unwell', 'health', 'weigh', 'body-weight', 'reads', 'safety', 'seen', 'limits', 'get-help', 'about-you', 'felt', 'check-in', 'account', 'your-data', 'sign-in', 'signed-out', 'delete-account', 'delete-last', 'pay', 'group', 'group-manage', 'person', 'message', 'chat-add', 'chat-log', 'trainer', 'share', 'coach', 'first'];
const TELLS = /(@\S+\.\S|body ?weight\b.*\d|\bweigh\b.*\d|\bsore\b|\bpain\b|\bhurts?\b|blood pressure|heart rate|\bdoctor\b|\binjur)/i;
/** A first guess at what someone would not want seen. It can miss things, so the person always looks last. */
export function privateParts(shot: Shot, screen: string, under = screen, names: readonly string[] = []): Part[] {
  const said = names.map((name) => name.trim()).filter(Boolean).map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), others = said.length ? new RegExp(`(^|[^\\p{L}])(${said.join('|')})(?![\\p{L}])`, 'u') : null;
  const frame = (p: Part) => !!p.code && /^(tab-|scrim|sheet-close|back|coach-button|live-strip)/.test(p.code);
  const words = (p: Part) => `${p.label} ${p.shows ?? ''}`, tells = (p: Part) => TELLS.test(words(p)) || !!others?.test(words(p)), all = (p: Part) => PRIVATE.includes(p.behind ? under : screen);
  return shot.parts.filter((p) => p.kind !== 'group' && !frame(p) && (tells(p) || (all(p) && (p.kind === 'button' ? !!p.amount || /\d|@/.test(words(p)) : !p.heading || /\d/.test(p.label)))));
}

/* ---------------- what is sent ---------------- */

export type Details = { version: string; device: string; screenSize: string; textSize: string; when: string };
export type Packet = { words: string; pages: { screen: string; title: string; whole: boolean; words?: string; spots: (Box & { label: string; code?: string; words?: string })[]; picture: string | null }[]; details: Details | null };
/** Exactly what would leave the phone, and nothing else. Show this, not a description of it. A covered spot keeps its place and loses its words. */
export async function packetOf(r: Report, details: Details, color: string): Promise<Packet> {
  return {
    words: r.words.trim(), details: r.details === true ? details : null,
    pages: await Promise.all(r.pages.map(async (p) => ({
      screen: p.screen, title: p.title, whole: p.whole, ...(p.words?.trim() ? { words: p.words.trim() } : null),
      spots: p.spots.map(({ id: _id, label, ...rest }) => ({ ...rest, label: p.covers.some((c) => overlaps(c, rest)) ? 'Covered' : label })),
      picture: p.noPicture ? null : await paintOver(p.shot, p.covers, color),
    }))),
  };
}
