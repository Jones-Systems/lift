import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

/** Everything about the swap that is a matter of taste, in one place. */
export const cueSwap = {
  /** Full movements the large figure plays before the cues take over. */
  plays: 2,
  /** Where the small figure waits. */
  corner: 'right' as 'left' | 'right',
  /** How briskly the small figure keeps moving, against 1 for the large one. 0 lets it rest. */
  cornerSpeed: 0.6,
  /** Milliseconds the figure travels: by itself it sets off gently, and after a tap it answers at once. */
  travel: { auto: 850, tap: 520 },
  /** Reduce Motion: how long the still picture leads, and each half of the plain fade. */
  still: 5000,
  fade: 160,
  /** A second tap this soon belongs to the first, or was aimed at what stood there before. */
  settle: 350,
  /** Points a finger may slip and still mean a tap rather than a drag. */
  slip: 6,
};

/** `start` is the automatic opening. Once a person chooses, nothing changes the view but them. */
export type Swap = { view: 'figure' | 'cues'; by: 'start' | 'auto' | 'person'; plays: number };
export type SwapEvent =
  /** The figure finished one full movement. */ | 'played'
  /** Reduce Motion: the still picture has had its time. */ | 'waited'
  /** The figure cannot be drawn. */ | 'failed'
  /** Someone turned or posed the figure, so they are still looking at it. */ | 'studied'
  /** Someone asked for this view. */ | 'cues' | 'figure';

export const firstLook: Swap = { view: 'figure', by: 'start', plays: 0 };
export const laterLook: Swap = { view: 'cues', by: 'start', plays: 0 };

export function nextSwap(swap: Swap, event: SwapEvent, plays = cueSwap.plays): Swap {
  if (event === 'cues' || event === 'figure') return swap.view === event ? swap : { ...swap, view: event, by: 'person' };
  if (swap.view !== 'figure' || swap.by !== 'start') return swap;
  if (event === 'studied') return { ...swap, by: 'person' };
  const seen = event === 'played' ? swap.plays + 1 : swap.plays;
  return event === 'played' && seen < plays ? { ...swap, plays: seen } : { view: 'cues', by: 'auto', plays: seen };
}

/** One set of one exercise. Kept while the app is open, so leaving and returning changes nothing. */
export const swapSlot = (session: string, exercise: string, set: string | number) => [session, exercise, set].join('/');
const kept = new Map<string, Swap>();
/** Opens a set on a chosen view, for example from a preview link. */
export const keepSwap = (slot: string, swap: Swap) => { kept.set(slot, swap); };

type Options = {
  slot: string; /** Another set of this exercise is already done, so the figure has had its turn. */ later: boolean;
  /** Reduce Motion: nothing plays, so the still picture leads for a moment instead. */ quiet: boolean;
  /** Something covers the workout, so the still picture's moment waits. */ held?: boolean;
};
export function useCueSwap({ slot, later, quiet, held = false }: Options) {
  const open = (): Swap => kept.get(slot) ?? (later ? laterLook : firstLook);
  const [state, setState] = useState(() => ({ slot, swap: open() }));
  // A new set can arrive without this unmounting. Its own view shows from the first frame.
  const swap = state.slot === slot ? state.swap : open();
  const latest = useRef({ slot, swap });
  latest.current = { slot, swap };
  const changed = useRef(0);

  const send = useCallback((event: SwapEvent) => {
    const { slot: at, swap: from } = latest.current;
    const to = nextSwap(from, event);
    if (to === from) return;
    if (to.view !== from.view) changed.current = Date.now();
    latest.current = { slot: at, swap: to };
    kept.set(at, to);
    setState(latest.current);
  }, []);
  /** Runs a tap unless the view changed under the finger a moment ago. */
  const settled = useCallback((act: () => void) => { if (Date.now() - changed.current >= cueSwap.settle) act(); }, []);
  const show = useCallback((view: Swap['view']) => settled(() => send(view)), [send, settled]);

  const waiting = quiet && !held && swap.view === 'figure' && swap.by === 'start';
  useEffect(() => {
    if (!waiting) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const follow = (app: string) => {
      clearTimeout(timer);
      timer = app === 'active' ? setTimeout(() => send('waited'), cueSwap.still) : undefined;
    };
    follow(AppState.currentState);
    const listener = AppState.addEventListener('change', follow);
    return () => { clearTimeout(timer); listener.remove(); };
  }, [send, slot, waiting]);

  return { ...swap, send, show, settled };
}
export type CueSwapState = ReturnType<typeof useCueSwap>;
