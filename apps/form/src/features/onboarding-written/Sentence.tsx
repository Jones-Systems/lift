// The way this design moves. A sentence is made of words that keep their identity: when an answer changes it, the words
// that stay glide to their new places, words that go fade where they stood, and the words that were tapped travel from the
// button into the line. When a sentence moves from being written to being part of the page, its words shrink into place.
// Only the picture moves: the finished text is in the page from the first frame, so nothing waits for it.
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { Platform, Text, View, type GestureResponderEvent, type StyleProp, type TextStyle } from 'react-native';
import type { Seg } from './copy';
import type { Question } from './model';
import { css, useReading } from './look';
import { dim, ease, PALETTES, size, time, type TypeRole } from './tokens';

const WEB = Platform.OS === 'web' && typeof document !== 'undefined';
type Box = { font?: string; color?: string; word: string; left: number; top: number; width: number; height: number };
type Spot = { left: number; top: number; width: number; height: number; at: number };

let tapped: Spot | null = null;
/** Called by an answer as it is chosen, so its words can start from there. */
export function rememberTap(event: GestureResponderEvent | undefined): void {
  if (!WEB) return;
  const el = (event?.currentTarget ?? null) as unknown as HTMLElement | null;
  if (!el?.getBoundingClientRect) return;
  const r = el.getBoundingClientRect(); tapped = { left: r.left, top: r.top, width: r.width, height: r.height, at: performance.now() };
}

const live = new Map<string, () => Box[]>();
const before = new Map<string, { boxes: Box[]; at: number }>();
/** Called just before the screen changes, so a sentence that appears again can come from where it was. */
export function rememberSentences(): void {
  if (!WEB) return;
  before.clear(); const at = performance.now();
  live.forEach((read, id) => before.set(id, { boxes: read(), at }));
}

const useLayout = WEB ? useLayoutEffect : useEffect;
/** Words on their way in or out. Each sentence clears its own when it changes again. */
type Flight = Set<HTMLElement>;
const land = (flight: Flight) => { flight.forEach((el) => el.remove()); flight.clear(); };

export type SentenceProps = {
  /** The same id on two screens means the same sentence. */ id: string; segs: readonly Seg[]; as?: TypeRole; color?: string; answerColor?: string; style?: StyleProp<TextStyle>;
  /** Makes the person's own words tappable. */ onAnswer?: (q: Question) => void; header?: boolean; testID?: string;
};

export function Sentence({ id, segs, as: role = 'display', color, answerColor, style, onAnswer, header, testID }: SentenceProps) {
  const { c, face, set, calm } = useReading();
  const box = useRef<Text | null>(null), last = useRef<Box[] | null>(null), flight = useRef<Flight>(new Set());
  const text = segs.map((x) => `${x.kind ?? ''}:${x.t}`).join('|'), plain = segs.map((x) => x.t).join(' ');
  const el = () => box.current as unknown as HTMLElement | null;
  const wordsOf = useCallback((): HTMLElement[] => { const root = el(); return root ? [...root.querySelectorAll<HTMLElement>('[data-w]')] : []; }, []);
  /** Places inside the paragraph once every word stands still. */
  const places = useCallback((): Box[] => {
    const root = el(); if (!root) return []; const words = wordsOf(); words.forEach((w) => w.getAnimations?.().forEach((x) => x.cancel()));
    const o = root.getBoundingClientRect(); return words.map((w) => { const r = w.getBoundingClientRect(), look = getComputedStyle(w); return { font: look.fontFamily, color: look.color, word: w.textContent ?? '', left: r.left - o.left, top: r.top - o.top, width: r.width, height: r.height }; });
  }, [wordsOf]);

  useEffect(() => {
    if (!WEB) return undefined;
    live.set(id, () => wordsOf().map((w) => { const r = w.getBoundingClientRect(); return { word: w.textContent ?? '', left: r.left, top: r.top, width: r.width, height: r.height }; }));
    const mine = flight.current; return () => { live.delete(id); land(mine); };
  }, [id, wordsOf]);

  useLayout(() => {
    if (!WEB) return;
    const root = el(); if (!root || typeof root.animate !== 'function') return;
    const words = wordsOf(), now = places(), old = last.current, from = before.get(id); last.current = now;
    if (calm) { if (old) words.forEach((w, i) => { if (old[i]?.word !== now[i].word) w.animate([{ opacity: dim.changed }, { opacity: 1 }], { duration: time.calm }); }); return; }

    if (!old && from && performance.now() - from.at < 900 && from.boxes.length) {
      // The same sentence was on the last screen, at another size.
      before.delete(id);
      const same = match(from.boxes, now);
      words.forEach((w, i) => {
        const a = same[i] === undefined ? null : from.boxes[same[i]], b = w.getBoundingClientRect();
        if (!a) { settle(w, i * time.gap); return; }
        const k = a.height / Math.max(1, b.height);
        w.animate([{ transformOrigin: 'left top', transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${k})`, opacity: 1 }, { opacity: dim.faint, offset: 0.3 }, { opacity: dim.crossing, offset: 0.55 }, { transformOrigin: 'left top', transform: 'none', opacity: 1 }], { duration: time.word + i * 7, easing: ease.settle, fill: 'backwards' });
      });
      return;
    }
    const lines = role === 'display' || role === 'title' || role === 'heading' ? null : linesOf(now);
    if (!old) {
      // On a new screen the last sentence shrinks away first, so the two never cross.
      const wait = !lines && before.size > 0 ? time.after : 0;
      words.forEach((w, i) => settle(w, lines ? time.after + lines[i] * time.line : wait + i * time.gap)); return;
    }

    land(flight.current);
    // A note that is mostly new is set again as a whole; gliding its few shared words would only look restless.
    const pairs = match(old, now), same = lines && Object.keys(pairs).length < now.length * 0.6 ? {} as Record<number, number> : pairs, kept = new Set(Object.values(same)), spot = tapped && performance.now() - tapped.at < 500 ? tapped : null; let n = 0; tapped = null;
    old.forEach((o, i) => { if (!kept.has(i)) leave(root, o, flight.current); });
    const group = spot ? words.filter((w, i) => same[i] === undefined && w.dataset.w === 'answer').map((w) => w.getBoundingClientRect()) : [], left = Math.min(...group.map((r) => r.left)), top = Math.min(...group.map((r) => r.top));
    // Where most of a line goes, the new words wait until the old ones have left.
    const clear = kept.size < old.length * 0.6 ? time.ghost * 0.8 : 0;
    words.forEach((w, i) => {
      if (same[i] !== undefined) {
        const dx = old[same[i]].left - now[i].left, dy = old[same[i]].top - now[i].top;
        if (dx || dy) w.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: time.settle, easing: ease.settle });
      } else if (spot && w.dataset.w === 'answer') travel(w, spot, left, group.length > 3 ? top : null, n++, flight.current);
      else settle(w, clear + (lines ? time.line * lines[i] : n++ * time.gap), clear > 0);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, calm, id]);

  // A turned phone or a late typeface moves every word; the next change starts from where they really are.
  useEffect(() => {
    if (!WEB || typeof ResizeObserver === 'undefined') return undefined;
    const root = el(); if (!root) return undefined;
    let width = 0;
    const watch = new ResizeObserver(() => { const next = root.clientWidth || root.getBoundingClientRect().width; if (width && next !== width) last.current = places(); width = next; }); watch.observe(root); return () => watch.disconnect();
  }, [places]);

  const base = set(role), line = [base, css({ position: 'relative', textWrap: 'pretty', fontKerning: 'normal' }), { color: color ?? c.ink }, style];
  return (
    <Text ref={box} testID={testID} style={line} accessibilityRole={header ? 'header' : undefined} {...(header ? { 'aria-level': role === 'title' || role === 'display' ? 1 : 2 } : {})} accessibilityLabel={WEB ? undefined : plain}>
      {segs.map((seg, i) => {
        const tap = seg.kind === 'answer' && seg.to && onAnswer ? () => onAnswer(seg.to!) : undefined;
        const body = seg.kind === 'blank'
          ? <Blank key="b" words={seg.t} calm={calm} />
          : seg.t.split(' ').map((w, k, all) => (
            <Text key={`${k}${w}`}><Text {...data(seg.kind === 'answer' ? 'answer' : 'plain')} style={INLINE}>{w}</Text>{k < all.length - 1 ? ' ' : ''}</Text>
          ));
        return (
          <Text key={`${i}${seg.kind ?? ''}`}>
            {seg.kind === 'answer'
              ? <Text style={{ color: answerColor ?? c.answer, fontFamily: face.answer }} onPress={tap} accessibilityRole={tap ? 'button' : undefined} accessibilityHint={tap ? 'Changes this answer' : undefined}>{body}</Text>
              : body}
            {i < segs.length - 1 ? ' ' : ''}
          </Text>
        );
      })}
    </Text>
  );
}

const INLINE = css({ display: 'inline-block', willChange: 'transform' });
const data = (w: string): object => ({ dataSet: { w } });

/** Room for words that are still to come. It is as wide as they may be, and softly lit rather than underlined. */
function Blank({ words, calm }: { words: string; calm: boolean }) {
  const { c } = useReading(), ref = useRef<Text | null>(null);
  useEffect(() => {
    const el = ref.current as unknown as HTMLElement | null; if (!WEB || calm || typeof el?.animate !== 'function') return undefined;
    const come = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: time.settle, delay: time.after, easing: ease.out, fill: 'backwards' }), run = el.animate([{ opacity: 1 }, { opacity: dim.blank }, { opacity: 1 }], { duration: 3600, delay: time.after + time.settle, iterations: 4, easing: 'ease-in-out' }); return () => { come.cancel(); run.cancel(); };
  }, [calm]);
  return (
    <Text ref={ref} accessibilityLabel="still to be written" style={[{ backgroundColor: c.blank, color: c.clear }, css({ borderRadius: size.soft / 2, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone', userSelect: 'none' })]}>{WEB ? words : '\u2003\u2003\u2003\u2003\u2003'}</Text>
  );
}

/** Which line each word stands on, counted from the top. */
function linesOf(boxes: readonly Box[]): number[] { let line = -1, top = -Infinity; return boxes.map((b) => { if (b.top > top + b.height / 2) { line += 1; top = b.top; } return line; }); }

/** A word stays itself when only its comma or full stop changes. */
const bare = (word: string) => word.replace(/[.,:]$/, '');

/** Pairs each new word with the same word in the old line, in order. */
function match(old: readonly Box[], now: readonly Box[]): Record<number, number> {
  const out: Record<number, number> = {}; const L = old.length, M = now.length, t = Array.from({ length: L + 1 }, () => new Array<number>(M + 1).fill(0));
  for (let i = L - 1; i >= 0; i -= 1) for (let j = M - 1; j >= 0; j -= 1) t[i][j] = bare(old[i].word) === bare(now[j].word) ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  for (let i = 0, j = 0; i < L && j < M;) { if (bare(old[i].word) === bare(now[j].word)) { out[j] = i; i += 1; j += 1; } else if (t[i + 1][j] >= t[i][j + 1]) i += 1; else j += 1; }
  return out;
}
function settle(w: HTMLElement, delay: number, unseen = false): void {
  w.animate([{ opacity: unseen ? 0 : dim.faint, transform: `translateY(${size.rise}px)`, filter: 'blur(3px)' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: time.settle, delay: Math.min(delay, time.latest), easing: ease.out, fill: 'backwards' });
}
function leave(root: HTMLElement, o: Box, flying: Flight): void {
  const ghost = document.createElement('span'); ghost.textContent = o.word; ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, { position: 'absolute', left: `${o.left}px`, top: `${o.top}px`, pointerEvents: 'none', whiteSpace: 'nowrap', fontFamily: o.font ?? '', color: o.color ?? '' });
  root.append(ghost); flying.add(ghost);
  ghost.animate([{ opacity: dim.ghost, transform: 'none' }, { opacity: 0, transform: `translateY(-${size.rise / 2}px)` }], { duration: time.ghost, easing: ease.leave }).onfinish = () => { ghost.remove(); flying.delete(ghost); };
}
/** A word crosses from the button that was tapped to its place in the line. A long answer keeps its shape and crosses as one phrase. */
function travel(w: HTMLElement, spot: Spot, left: number, block: number | null, n: number, flying: Flight): void {
  const to = w.getBoundingClientRect(), look = getComputedStyle(w), copy = document.createElement('span'); copy.textContent = w.textContent; copy.setAttribute('aria-hidden', 'true');
  Object.assign(copy.style, { position: 'fixed', left: `${to.left}px`, top: `${to.top}px`, zIndex: '40', pointerEvents: 'none', whiteSpace: 'nowrap', fontFamily: look.fontFamily, fontSize: look.fontSize, lineHeight: `${to.height}px`, letterSpacing: look.letterSpacing, color: look.color, transformOrigin: 'left center' });
  document.body.append(copy); flying.add(copy);
  const halo = `0 0 5px ${PALETTES.standard.paper}, 0 0 9px ${PALETTES.standard.paper}`;
  const small = 0.62, x = spot.left + size.pill - to.left + (to.left - left) * small, y = spot.top + spot.height / 2 - (to.top + to.height / 2) + (block === null ? 0 : (to.top - block) * small), delay = block === null ? n * (time.gap / 2) : 0, duration = time.word;
  copy.animate([{ transform: `translate(${x}px, ${y}px) scale(${small})`, opacity: 0, color: PALETTES.standard.paper }, { opacity: 1, color: PALETTES.standard.paper, offset: 0.18 }, { color: look.color, textShadow: halo, offset: 0.4 }, { textShadow: halo, offset: 0.85 }, { transform: 'none', opacity: 1, color: look.color, textShadow: '0 0 0 transparent' }], { duration, delay, easing: ease.settle, fill: 'backwards' }).onfinish = () => { copy.remove(); flying.delete(copy); };
  w.animate([{ opacity: 0 }, { opacity: 0, offset: 0.96 }, { opacity: 1 }], { duration: duration + delay });
}

/** Keeps a view's old place in mind and lets it glide when its height changes, instead of jumping. */
export function useGlide<T extends View>(watch: unknown, calm: boolean) {
  const ref = useRef<T | null>(null), top = useRef<number | null>(null);
  useLayout(() => {
    const el = ref.current as unknown as HTMLElement | null; if (!WEB || !el?.getBoundingClientRect) return;
    const next = el.offsetTop, was = top.current; top.current = next;
    if (was !== null && !calm && Math.abs(was - next) > 2 && typeof el.animate === 'function') el.animate([{ transform: `translateY(${was - next}px)` }, { transform: 'none' }], { duration: time.tray, easing: ease.settle });
  }, [watch, calm]);
  return ref;
}
