// Moving through a layout: where you are with a way back, a small set of exercises one after another, and a clock.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { picksIn, type State, type Action } from './model';
import type { MoveId } from './person/poses';

/** Tells a page that frames this one which version shows. */
export function announce(title: string): void { if (Platform.OS === 'web') window.parent?.postMessage({ type: 'form-preview:screen', screen: title }, '*'); }
export const VERSION_TITLE = { now: '' };

export type Path<S extends string> = { step: S; go: (next: S) => void; back: () => void; canBack: boolean; way: 'on' | 'back' };
export function usePath<S extends string>(first: S, trail: readonly S[] = []): Path<S> {
  const [at, setAt] = useState<{ list: readonly S[]; way: 'on' | 'back' }>({ list: [...trail, first], way: 'on' }), step = at.list[at.list.length - 1];
  useEffect(() => { const id = setTimeout(() => announce(VERSION_TITLE.now), 0); return () => clearTimeout(id); }, [step]);
  const go = useCallback((next: S) => setAt((x) => (x.list[x.list.length - 1] === next ? x : { list: [...x.list, next], way: 'on' })), []);
  const back = useCallback(() => setAt((x) => (x.list.length > 1 ? { list: x.list.slice(0, -1), way: 'back' } : x)), []);
  return { step, go, back, canBack: at.list.length > 1, way: at.way };
}

/** The chosen exercises, one after another. Leaving one out or stopping for pain moves on without losing the rest. */
export function useSmall(s: State, act: (a: Action) => void, onEnd: () => void) {
  const picks = picksIn(s), [passed, setPassed] = useState<readonly MoveId[]>([]), left = picks.filter((m) => !s.done.includes(m) && !passed.includes(m) && !s.sore.includes(m));
  const move = left[0] ?? null, [play, setPlay] = useState(1), end = useRef(onEnd); end.current = onEnd;
  const after = (n: number) => { if (n <= 1) end.current(); else setPlay((p) => p + 1); };
  return {
    picks, left, move, play, show: () => setPlay((p) => p + 1), at: Math.max(0, picks.length - left.length),
    done: () => { if (move) { act({ type: 'done', move }); after(left.length); } },
    skip: () => { if (move) { setPassed((p) => [...p, move]); after(left.length); } },
    sore: () => { if (move) { act({ type: 'sore', move }); after(left.length); } },
    bringBack: () => { setPassed([]); setPlay((p) => p + 1); }, passed,
  };
}

/** Counts whole seconds up while it runs. */
export function useSeconds(running: boolean, from = 0): number {
  const [n, setN] = useState(from);
  useEffect(() => { if (!running) return undefined; setN(from); const t0 = Date.now(), id = setInterval(() => setN(from + Math.floor((Date.now() - t0) / 1000)), 200); return () => clearInterval(id); }, [running, from]);
  return n;
}

/** Moves on by itself a moment after an answer, so the answer is seen first. Going anywhere else by hand cancels it. */
export function useLater(still: boolean, wait = 420) {
  const id = useRef<ReturnType<typeof setTimeout> | null>(null), stop = useCallback(() => { if (id.current) clearTimeout(id.current); id.current = null; }, []);
  useEffect(() => stop, [stop]);
  return { stop, later: useCallback((next: () => void) => { stop(); id.current = setTimeout(next, still ? 0 : wait); }, [stop, still, wait]) };
}
