// The workout as a row of steps, for the versions that move sideways: today, a set, a rest, a set, and so on to done.
import { useEffect, useState } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import type { Flow } from './flow';
import { steps, type State } from './model';

export type Page = { kind: 'today' | 'set' | 'rest' | 'done'; m: number; set: number };
export function pagesOf(s: State): Page[] { const order = steps(s); return [{ kind: 'today', m: 0, set: 0 }, ...order.flatMap((x, i): Page[] => [{ kind: 'set', ...x }, ...(i < order.length - 1 ? [{ kind: 'rest', ...x } as Page] : [])]), { kind: 'done', m: 0, set: 0 }]; }
export const pageName = (p: Page): string => (p.kind === 'set' ? `set ${p.set + 1}` : p.kind === 'rest' ? 'save and rest' : p.kind === 'done' ? 'finish' : 'today');

/** Where you are, where you are looking, and the ways to move: the button, the edge and a swipe. */
export function usePages({ s, act }: Flow) {
  const pages = pagesOf(s), now = s.phase === 'today' ? 0 : s.phase === 'done' ? pages.length - 1 : pages.findIndex((p) => p.kind === (s.phase === 'rest' ? 'rest' : 'set') && p.m === s.m && p.set === s.set);
  const [look, setLook] = useState(now); useEffect(() => setLook(now), [now]);
  const back = look < now, forward = () => (back ? setLook(Math.min(now, look + 1)) : act({ type: s.phase === 'today' ? 'begin' : s.phase === 'ready' ? 'go' : s.phase === 'work' ? 'log' : s.phase === 'rest' ? 'skip' : 'again' }));
  const swipe = Gesture.Pan().runOnJS(true).activeOffsetX([-24, 24]).failOffsetY([-24, 24]).onEnd((e) => { if (e.translationX < -50 && s.phase !== 'done' && (back || s.phase !== 'today')) forward(); else if (e.translationX > 50 && s.phase !== 'done') setLook(Math.max(s.phase === 'today' ? 0 : 1, look - 1)); });
  const words = back ? 'Back to now' : { today: 'Start legs and arms', ready: 'Start this set', work: 'Save this set', rest: 'Start the next set', done: 'Back to today' }[s.phase];
  return { pages, now, look: Math.min(look, pages.length - 1), setLook, back, forward, swipe, words };
}
