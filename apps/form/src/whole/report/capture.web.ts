// A true picture of Form's own screen in a browser. The live screen is copied, the copy is measured and drawn to a PNG,
// and the app under it is never touched, so a workout or a timer runs on.
import type { Box, Length, Part, Shot } from './shot';

export const canPicture = true;
const ROOT = '[data-testid="form-app"], [data-testid="first"]', XHTML = 'http://www.w3.org/1999/xhtml';
const DENSITY = 2;

/* ---------------- files the picture needs inside it ---------------- */

const files = new Map<string, Promise<string>>();
/** A file as a data address. Only files this page already shows are asked for. */
function inline(url: string): Promise<string> {
  if (url.startsWith('data:')) return Promise.resolve(url);
  const had = files.get(url); if (had) return had;
  const got = fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status} for ${url}`); return r.blob(); }).then((blob) => new Promise<string>((done, fail) => {
    const reader = new FileReader(); reader.onload = () => done(String(reader.result)); reader.onerror = () => fail(reader.error); reader.readAsDataURL(blob);
  }));
  files.set(url, got); got.catch(() => files.delete(url)); return got;
}
async function looks(families: Set<string>): Promise<string> {
  const plain: string[] = [], fonts: Promise<string>[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRule[]; try { rules = Array.from(sheet.cssRules); } catch { continue; }
    for (const rule of rules) {
      if (!(rule instanceof CSSFontFaceRule)) { plain.push(rule.cssText); continue; }
      const url = /url\(["']?([^"')]+)["']?\)/.exec(rule.cssText)?.[1], family = rule.style.getPropertyValue('font-family').replace(/["']/g, '');
      if (url && families.has(family)) fonts.push(inline(new URL(url, sheet.href ?? document.baseURI).href).then((data) => rule.cssText.replace(url, data)));
    }
  }
  return [...(await Promise.all(fonts)), ...plain].join('\n');
}

/* ---------------- the copy ---------------- */

type Scroller = { live: Element; copy: HTMLElement };
function copyOf(root: HTMLElement, length: Length) {
  const copy = root.cloneNode(true) as HTMLElement, live = [root, ...Array.from(root.querySelectorAll('*'))], made = [copy, ...Array.from(copy.querySelectorAll('*'))] as HTMLElement[];
  const waits: Promise<unknown>[] = [], scrollers: Scroller[] = [], families = new Set<string>(), gone: Element[] = [];
  live.forEach((from, i) => {
    const to = made[i]; if (!to.style) return;
    const css = getComputedStyle(from); if (css.display === 'none') { gone.push(to); return; }
    css.fontFamily.split(',').forEach((f) => families.add(f.trim().replace(/["']/g, '')));
    // A movement or fade under way is held at this moment.
    if (from.getAnimations?.().length) { to.style.transform = css.transform; to.style.opacity = css.opacity; }
    to.style.transition = 'none'; to.style.animation = 'none';
    if (from instanceof HTMLCanvasElement) {
      const still = document.createElement('img'); still.setAttribute('style', to.getAttribute('style') ?? ''); still.style.opacity = css.opacity; still.className = to.className;
      still.src = from.width && from.height ? from.toDataURL() : 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='; to.replaceWith(still); return;
    }
    if (from instanceof HTMLImageElement) { to.removeAttribute('loading'); to.removeAttribute('srcset'); const src = from.currentSrc || from.src; if (src) waits.push(inline(src).then((data) => to.setAttribute('src', data), () => to.removeAttribute('src'))); return; }
    const drawn = /url\(["']?([^"')]+)["']?\)/.exec(css.backgroundImage)?.[1]; if (drawn) waits.push(inline(new URL(drawn, document.baseURI).href).then((data) => { to.style.backgroundImage = `url("${data}")`; }, () => { to.style.backgroundImage = 'none'; }));
    // A password is never in a picture, not even as dots that give away its length.
    if (from instanceof HTMLInputElement) to.setAttribute('value', from.type === 'password' ? '' : from.value);
    if (from instanceof HTMLTextAreaElement) to.textContent = from.value;
    if (/(auto|scroll)/.test(css.overflowY + css.overflowX)) scrollers.push({ live: from, copy: to });
  });
  const { clientWidth: w, clientHeight: h } = root, room = ({ live: x }: Scroller) => x.scrollHeight - x.clientHeight;
  // The page itself: the last tall scroller that can move, because what is drawn last lies on top.
  const main = [...scrollers].reverse().find((x) => room(x) > 1 && x.live.clientHeight > h * 0.3 && !x.live.closest('[aria-hidden="true"]')), long = length === 'page' && main ? main : null, more = long ? room(long) : 0;
  for (const x of scrollers) {
    const inner = x.copy.firstElementChild as HTMLElement | null, top = x === long ? 0 : x.live.scrollTop, left = x.live.scrollLeft;
    x.copy.style.overflow = 'hidden'; if (inner && (top || left)) { inner.style.position = 'relative'; inner.style.top = `${-top}px`; inner.style.left = `${-left}px`; }
  }
  gone.forEach((x) => x.remove());
  Object.assign(copy.style, { position: 'relative', width: `${w}px`, height: `${h + more}px`, flex: 'none', inset: 'auto' });
  const top = root.getBoundingClientRect().top, at = long?.live.getBoundingClientRect();
  return { copy, waits, families, w, h: h + more, long, seen: { top: long ? long.live.scrollTop : 0, height: h }, moves: at && { from: at.top - top, to: at.bottom - top } };
}
/** Lets a long page be as long as it is, sheets included. */
function stretch(long: Scroller, copy: HTMLElement) {
  for (let up = long.copy.parentElement; up && up !== copy; up = up.parentElement) up.style.maxHeight = 'none';
  if (long.copy.clientHeight < long.copy.scrollHeight - 1) { long.copy.style.height = `${long.copy.scrollHeight}px`; long.copy.style.flex = 'none'; }
}

/* ---------------- what can be pointed at ---------------- */

/** Someone's own video, live, playing or a still from it. Screens name that place `film`. */
const FILM = 'video,[data-testid="film"]';
const PRESS = ['button', 'tab', 'link', 'switch', 'checkbox', 'radio', 'menuitem', 'slider', 'adjustable'];
/** The words that show, piece by piece. The copy is not painted, so `innerText` has nothing to say. */
function visible(el: Element): string {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), found: string[] = []; for (let n = walk.nextNode(); n; n = walk.nextNode()) { const text = n.textContent?.trim(); if (text) found.push(text); }
  return found.join(', ').replace(/\s+/g, ' ');
}
/** What the part is called. A number that is only said out loud, such as a weight on a plus button, is left out (a date stays), and then the words that show make a better name than what remains. */
function nameFor(el: Element): string {
  const shows = visible(el), said = el.getAttribute('aria-label')?.trim(), kept = said?.replace(/((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) )?\d[\d.,:/]*/g, (n, date) => (date || shows.includes(n.replace(/[.,:]$/, '')) ? n : '')), name = said && (kept === said || !/[a-z]{2}/i.test(shows)) ? kept!.replace(/\s+([.,])/g, '$1').replace(/\s+/g, ' ').trim() : shows;
  return name.length > 60 ? `${name.slice(0, 58).trimEnd()}…` : name;
}
/** Words can be narrower than their line, or run past it. */
function spread(el: Element) { const range = document.createRange(); range.selectNodeContents(el); return range.getBoundingClientRect(); }
const clear = (color: string) => color === 'transparent' || /rgba\(.*,\s*0(\.\d+)?\)$/.test(color);
function partsOf(copy: HTMLElement): Part[] {
  const base = copy.getBoundingClientRect(), all = base.width * base.height, parts: (Part & { end: number })[] = [], solids: { at: number; box: Box }[] = []; let order = 0;
  const meet = (a: Box, b: Box): Box => { const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y); return { x, y, w: Math.min(a.x + a.w, b.x + b.w) - x, h: Math.min(a.y + a.h, b.y + b.h) - y }; };
  const visit = (el: Element, clip: Box, up: number | null, pressed: boolean, behind: boolean) => {
    if (el.getAttribute('data-testid') === 'chrome-status') return;
    const text = Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && !!n.textContent?.trim()), at = (order += 1), css = getComputedStyle(el), r = text ? spread(el) : el.getBoundingClientRect(), box = meet({ x: r.x - base.x, y: r.y - base.y, w: r.width, h: r.height }, clip);
    const hidden = el.getAttribute('aria-hidden') === 'true', layer = hidden && !!el.querySelector('[role],[data-testid]');
    const role = el.getAttribute('role') ?? '', tag = el.tagName.toLowerCase(), press = PRESS.includes(role), field = tag === 'input' || tag === 'textarea', film = el.matches(FILM), holds = !film && !!el.querySelector(FILM), picture = film || (!layer && !holds && (role === 'img' || role === 'image' || tag === 'img' || tag === 'svg' || (hidden && !!el.querySelector('img,svg,canvas'))));
    const solid = !clear(css.backgroundColor), card = solid && parseFloat(css.borderTopLeftRadius) >= 8;
    if (solid && box.w > 0 && box.h > 0) solids.push({ at, box });
    const kind: Part['kind'] | null = film || (press && !holds && box.h >= 140 && el.querySelector('canvas')) ? 'picture' : press ? 'button' : field ? 'field' : pressed && !picture ? null : picture ? 'picture' : text ? 'words' : card ? 'group' : null;
    let next = up, mine: (Part & { end: number }) | null = null;
    // Film always counts, however small, large or covered by its own button, so nothing of it is missed.
    if (film && box.w > 0 && box.h > 0) { mine = { ...box, id: parts.length, up, kind: 'picture', label: 'Your video', film: true, end: at, ...(behind || layer ? { behind: true } : null) }; parts.push(mine); }
    else if (kind && box.w >= (kind === 'picture' ? 32 : kind === 'words' ? 6 : 16) && box.h >= (kind === 'picture' ? 32 : 10) && box.w * box.h < all * 0.85) {
      const around = up === null ? null : parts[up], same = !!around && Math.abs(around.w - box.w) < 6 && Math.abs(around.h - box.h) < 6;
      const label = nameFor(el) || (field ? el.getAttribute('placeholder') ?? 'A box to type in' : kind === 'picture' ? 'Picture' : kind === 'group' ? 'This part' : kind === 'button' ? 'A button' : '');
      const seen = kind === 'group' ? '' : visible(el);
      // A card around a single row is that row: it takes the row's name and its words.
      if (same && around.kind === 'group' && kind !== 'group' && label) Object.assign(around, { kind, label, ...(seen && seen !== label ? { shows: seen } : null), ...(el.getAttribute('data-testid') ? { code: el.getAttribute('data-testid')! } : null) });
      if (!same && label) { next = parts.length; mine = { ...box, id: next, up, kind, label, ...(seen && seen !== label ? { shows: seen } : null), end: at, ...(el.getAttribute('data-testid') ? { code: el.getAttribute('data-testid')! } : null), ...(field && (el as HTMLInputElement).value ? { filled: true } : null), ...(tag === 'input' && ((el as HTMLInputElement).type === 'password' || /^(cc-|one-time-code|current-password|new-password)/.test(el.getAttribute('autocomplete') ?? '')) ? { secret: true } : null), ...(role === 'heading' ? { heading: true } : null), ...(role === 'slider' || role === 'adjustable' ? { amount: true } : null), ...(behind || layer ? { behind: true } : null) }; parts.push(mine); }
    }
    const inner = css.overflow !== 'visible' ? box : clip, within = pressed || (press && box.h < 140);
    if (kind !== 'picture' && !picture && inner.w > 0 && inner.h > 0) for (const child of Array.from(el.children)) visit(child, inner, next, within, behind || layer);
    if (mine) mine.end = order;
  };
  visit(copy, { x: 0, y: 0, w: base.width, h: base.height }, null, false, false);
  // Something drawn later can lie on top: the tabs, a sheet, a round button. What it hides cannot be pointed at.
  const shown = (p: Part & { end: number }): Box | null => {
    let box: Box = p;
    for (const { at, box: over } of solids) {
      if (at <= p.end) continue; if (p.film && !(over.x <= box.x && over.y <= box.y && over.x + over.w >= box.x + box.w && over.y + over.h >= box.y + box.h)) continue;
      const mid = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
      if (over.x <= box.x + 1 && over.x + over.w >= box.x + box.w - 1 && over.y > box.y && over.y < box.y + box.h && over.y + over.h >= box.y + box.h - 1) { box = { ...box, h: over.y - box.y }; if (box.h < 8) return null; }
      else if (mid.x > over.x && mid.x < over.x + over.w && mid.y > over.y && mid.y < over.y + over.h) return null;
    }
    return box;
  };
  return parts.flatMap(({ end, ...p }) => { const box = shown({ ...p, end }); return box ? [{ ...p, x: box.x, y: box.y, w: box.w, h: box.h }] : []; }).map((p, _i, kept) => ({ ...p, up: kept.some((x) => x.id === p.up) ? p.up : null }));
}

/* ---------------- drawing ---------------- */

const load = (src: string) => new Promise<HTMLImageElement>((done, fail) => { const img = new Image(); img.onload = () => done(img); img.onerror = () => fail(new Error('The picture could not be drawn')); img.src = src; });
function sheetOf(w: number, h: number) {
  // Browsers refuse very tall pictures, so a very long page is drawn a little less sharp.
  const scale = Math.min(DENSITY, 8000 / h), page = document.createElement('canvas'); page.width = Math.round(w * scale); page.height = Math.round(h * scale);
  const pen = page.getContext('2d'); if (!pen) throw new Error('No room to draw the picture'); pen.scale(scale, scale); return { page, pen };
}
/** Safari says a drawing is ready before the pictures inside it are. There it is drawn again until two in a row match, after at least one change. */
const late = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg/.test(navigator.userAgent);
async function settled(src: string, w: number, h: number, pictures: boolean): Promise<HTMLCanvasElement> {
  const img = await load(src); await img.decode?.().catch(() => undefined);
  const { page, pen } = sheetOf(w, h); pen.drawImage(img, 0, 0, w, h); if (!late || !pictures) return page;
  const small = document.createElement('canvas'); small.width = 80; small.height = Math.round((80 * h) / w); const eye = small.getContext('2d', { willReadFrequently: true })!;
  const look = () => { eye.clearRect(0, 0, small.width, small.height); eye.drawImage(page, 0, 0, small.width, small.height); return eye.getImageData(0, 0, small.width, small.height).data.join(); };
  for (let i = 0, was = look(), changed = false; i < 12; i += 1) {
    await new Promise((done) => { setTimeout(done, 60); }); pen.clearRect(0, 0, w, h); pen.drawImage(img, 0, 0, w, h);
    const now = look(); if (now === was && changed) break; changed ||= now !== was; was = now;
  }
  return page;
}
export async function takePicture(length: Length = 'view'): Promise<Shot | null> {
  const root = document.querySelector<HTMLElement>(ROOT); if (!root) return null;
  const { copy, waits, families, w, h, long, seen, moves } = copyOf(root, length), holder = document.createElement('div');
  holder.setAttribute('aria-hidden', 'true'); holder.inert = true; Object.assign(holder.style, { position: 'fixed', left: '0', top: '0', width: `${w}px`, height: '0', overflow: 'hidden', visibility: 'hidden', pointerEvents: 'none' });
  holder.append(copy); document.body.append(holder);
  let parts: Part[]; try { if (long) stretch(long, copy); parts = partsOf(copy); } finally { holder.remove(); }
  const [css] = await Promise.all([looks(families), ...waits]);
  copy.setAttribute('xmlns', XHTML); const style = document.createElement('style'); style.textContent = css; copy.prepend(style);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject x="0" y="0" width="${w}" height="${h}">${new XMLSerializer().serializeToString(copy)}</foreignObject></svg>`;
  const page = await settled(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, w, h, copy.querySelectorAll('img').length > 0);
  return { uri: page.toDataURL('image/png'), x: 0, y: 0, w, h, parts, seen, ...(moves && { moves }) };
}
export async function paintOver(shot: Shot, places: readonly Box[], color: string): Promise<string> {
  if (!places.length) return shot.uri;
  const img = await load(shot.uri), { page, pen } = sheetOf(shot.w, shot.h); pen.drawImage(img, 0, 0, shot.w, shot.h); pen.fillStyle = color;
  // Rounder than this, and the very corners of the place would show.
  for (const p of places) { pen.beginPath(); pen.roundRect(p.x - 2, p.y - 2, p.w + 4, p.h + 4, 4); pen.fill(); }
  return page.toDataURL('image/png');
}
