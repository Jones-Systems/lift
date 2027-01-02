// One report: its pages, the spots on them, what is covered, and exactly what would be sent. No screen here, and no sending.
import { paintOver } from './capture';
import { overlaps, type Box, type Part, type Shot } from './shot';

export type Spot = Box & { id: string; /** What they pointed at, as the screen calls it. */ label: string; code?: string };
export type Cover = Box & {
  id: string; /** Shown after all. The place is kept, so one more tap hides it again. */ shown?: true; /** Hidden by the person, not by Form. */ own?: true; /** Never sent, and nobody can show it. */ never?: true; /** Their own video, or a still from it. */ film?: true;
  kind?: Kind; /** Pieces that belong together, such as a chart and its numbers, show and hide as one. */ set?: string;
};
export type Page = {
  id: string; shot: Shot; /** The screen's own name, such as `workout`. */ screen: string; /** As people know it. */ title: string;
  spots: Spot[]; /** All of it is the problem. */ whole: boolean; /** Places painted over before anything is sent. */ covers: Cover[];
  /** Left out of the report: the picture stays here, the page's name still goes. */ noPicture?: boolean;
};
export type Report = { pages: Page[]; words: string };
export const emptyReport: Report = { pages: [], words: '' };
export const MOST_PAGES = 5;

/* ---------------- changing one ---------------- */

const near = (a: Box, b: Box) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2 && Math.abs(a.w - b.w) < 2 && Math.abs(a.h - b.h) < 2;
let made = 0; const fresh = (kind: string) => `${kind}-${(made += 1)}`;
/** `under` is the screen that shows behind an open sheet or Coach. `chat` is what people have written, which starts covered on every screen. */
export function newPage(shot: Shot, screen: string, title: string, under?: string, chat?: readonly string[]): Page { return { id: fresh('page'), shot, screen, title, spots: [], whole: false, covers: coversFor(shot, screen, under, chat) }; }
export const withPage = (r: Report, id: string, change: (page: Page) => Page): Report => ({ ...r, pages: r.pages.map((p) => (p.id === id ? change(p) : p)) });
/** Marks a part, or takes the mark away when it was there. Marking one means it is not the whole page any more. */
export function toggleSpot(page: Page, part: Box & { label: string; code?: string }): Page {
  const had = page.spots.find((x) => near(x, part)); if (had) return { ...page, spots: page.spots.filter((x) => x !== had) };
  return { ...page, whole: false, spots: [...page.spots, { x: part.x, y: part.y, w: part.w, h: part.h, label: part.label, ...(part.code ? { code: part.code } : null), id: fresh('spot') }] };
}
/** Shows what is covered, or covers it again. What the person hid themselves just opens up. What is never sent stays covered. */
export function flipCover(page: Page, id: string): Page {
  const it = page.covers.find((x) => x.id === id); if (!it || it.never) return page; if (it.own) return { ...page, covers: page.covers.filter((x) => x !== it) };
  return { ...page, covers: page.covers.map((x) => { if (x !== it && (!it.set || x.set !== it.set)) return x; const { shown: _was, ...rest } = x; return it.shown ? rest : { ...rest, shown: true }; }) };
}
export const toggleCover = (page: Page, box: Box): Page => { const had = page.covers.find((x) => near(x, box)); return had ? flipCover(page, had.id) : { ...page, covers: [...page.covers, { x: box.x, y: box.y, w: box.w, h: box.h, id: fresh('cover'), own: true }] }; };
/** What is painted over right now. */
export const hiddenOn = (page: Page): Cover[] => page.covers.filter((c) => !c.shown);
/** Whether a place has words in it that are hidden. A video has none, so a part with one in it keeps its name. */
export const wordless = (page: Page, box: Box): boolean => hiddenOn(page).some((c) => !c.film && overlaps(c, box));

/* ---------------- what starts covered ---------------- */

/** The switches. `chat` is anything written to a friend, a trainer or Coach. `body` is body weight, symptoms, body pictures and notes about pain. Everything else shows. */
export const START_COVERED = { chat: true, body: true };
export type Kind = keyof typeof START_COVERED;
/** Screens about someone's body and health. */
const BODY = ['body', 'sore', 'spot', 'unwell', 'health', 'weigh', 'body-weight', 'reads', 'safety', 'seen', 'limits', 'get-help', 'about-you', 'felt', 'check-in'];
const TELLS = /(body ?weight\b.*\d|\bweigh\b.*\d|\bsore\b|\bpain\b|\bhurts?\b|blood pressure|heart rate|\bdoctor\b|\binjur)/i;
/** Boxes where someone writes to a person or to Coach. */
const WRITING = /^(group|reply|pro|coach)-(input|words)$/;
const SECRET = /pass(word|code)|card number|security code|\bcv[cv]\b/i, CARD = /(?:\d[ -]?){13,19}/;
const plain = (text: string) => text.replace(/\s+/g, ' ').trim();
const words = (p: Part) => plain(`${p.label} ${p.shows ?? ''}`), frame = (p: Part) => !!p.code && /^(tab-|scrim|sheet-close|back|coach-button|live-strip)/.test(p.code);
/** Passwords, card numbers and someone's own video. Form says video stays on the phone, so a report never holds any of it. */
export const neverSent = (p: Part) => !!p.film || !!p.secret || (p.kind === 'field' && SECRET.test(p.label)) || CARD.test(words(p));
/** A short message could be part of any word, so it has to stand alone or come right after a name. */
const holdsChat = (p: Part, chat: readonly string[]) => { const all = words(p), alone = [p.label, p.shows ?? ''].map(plain); return chat.some((said) => { const text = plain(said); return text.length >= 12 ? all.includes(text) : alone.includes(text) || all.includes(`: ${text}`); }); };
/** Why a part starts covered, or nothing when it shows. */
export function coverKind(p: Part, screen: string, under = screen, chat: readonly string[] = []): Kind | null {
  if (p.kind === 'group' || frame(p)) return null; if (START_COVERED.chat && ((p.kind === 'field' && !!p.filled && WRITING.test(p.code ?? '')) || (p.kind !== 'picture' && holdsChat(p, chat)))) return 'chat';
  const body = TELLS.test(words(p)) || (BODY.includes(p.behind ? under : screen) && (p.kind === 'button' ? !!p.amount || /\d|@/.test(words(p)) : !p.heading || /\d/.test(p.label))); return START_COVERED.body && body ? 'body' : null;
}
const TOUCH = 14, touches = (a: Box, b: Box) => overlaps({ x: a.x - TOUCH, y: a.y - TOUCH, w: a.w + TOUCH * 2, h: a.h + TOUCH * 2 }, b);
/** Room for an eye after the end of a line, so it does not sit on the words once they show. */
const EYE = 42;
function coversFor(shot: Shot, screen: string, under?: string, chat?: readonly string[]): Cover[] {
  const made: Cover[] = [], lines = new Map<Cover, Part>();
  for (const p of shot.parts) {
    const never = p.kind !== 'group' && neverSent(p), kind = never ? null : coverKind(p, screen, under, chat); if (!never && !kind) continue;
    const c: Cover = { x: p.x, y: p.y, w: p.w, h: p.h, id: fresh('cover'), ...(never ? { never } : null), ...(p.film ? { film: true as const } : null), ...(kind ? { kind, set: '' } : null) }; if (kind) c.set = c.id;
    // Pieces of one thing get one switch: everything about the body that lies close together, and chat only where it overlaps.
    for (const had of kind ? [...made] : []) if (had.kind === kind && had.set !== c.set && (kind === 'body' ? touches(had, c) : overlaps(had, c))) { const old = had.set; made.forEach((x) => { if (x.set === old) x.set = c.set; }); }
    made.push(c); if (p.kind === 'words') lines.set(c, p);
  }
  for (const [c, p] of lines) {
    if (c.never || made.some((x) => x !== c && x.set === c.set && x.w * x.h >= c.w * c.h)) continue;
    const around = shot.parts.find((x) => x.id === p.up), edge = around && around.kind === 'group' ? around.x + around.w - 6 : shot.w - 8, more = Math.min(EYE, edge - c.x - c.w), room = { x: c.x + c.w, y: c.y, w: more, h: c.h };
    if (more > 0 && !shot.parts.some((x) => x !== p && x.kind !== 'group' && overlaps(x, room))) c.w += more;
  }
  return made;
}

/* ---------------- what is sent ---------------- */

export type Details = { version: string; device: string; screenSize: string; textSize: string; when: string };
export type Packet = { words: string; pages: { screen: string; title: string; whole: boolean; spots: (Box & { label: string; code?: string })[]; picture: string | null }[]; details: Details };
/** Exactly what would leave the phone, and nothing else. Show this, not a description of it. A covered spot keeps its place and loses its words. */
export async function packetOf(r: Report, details: Details, color: string): Promise<Packet> {
  return {
    words: r.words.trim(), details,
    pages: await Promise.all(r.pages.map(async (p) => ({
      screen: p.screen, title: p.title, whole: p.whole,
      spots: p.spots.map(({ id: _id, label, ...rest }) => ({ ...rest, label: wordless(p, rest) ? 'Hidden' : label })),
      picture: p.noPicture ? null : await paintOver(p.shot, hiddenOn(p), color),
    }))),
  };
}
