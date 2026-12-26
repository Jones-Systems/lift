// The replay's own small clock and store. While a rep plays, the picture changes sixty times a second but almost nothing
// else on the screen does, so the moment lives here instead of in the screen's state: only the parts that show it (the
// stage, the playhead, the clock, one mark's live dot) listen, and the words and buttons around them never re-render.
//
// It moves in three ways and no others: it plays at the rep's true speed, it follows a finger exactly, or it folds the
// figure from one pose to another by its joints. Anything a person does replaces whatever was moving, at once.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { review } from './review.tokens';
import { frameAt, inStep, mixFrames, openingProgress, partStart, repMoment, repSeconds, reviewFrame, sameSecond, type RepReview, type ReviewFrame } from './reviewModel';

const TIME = review.time;

export type PlayerState = Readonly<{
  /** Which rep, and how far through it (0–1). This is the truth: the clock and the words follow it. */
  index: number; progress: number;
  /** The pose on screen right now, and how much of the path is drawn. During a fold both are still on their way. */
  frame: ReviewFrame; trail: number; head: number;
  playing: boolean;
  /** Resting at the moment the rep's headline is about: the coach's mark is on the figure. */
  landed: boolean;
  /** How many times this rep has been played to its end since it was picked, so its mark and the floor answer each one. */
  finished: number;
  /** The rep to compare with, and how far it has stepped out (0–1) from behind this one to stand beside it. */
  ghost: number | null; ghostOut: number;
  /** Whether the two are being compared. It turns off at once, while the other rep is still stepping back in. */
  comparing: boolean;
}>;

const ease = (u: number) => 1 - (1 - u) ** 3;
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export type Player = ReturnType<typeof createPlayer>;

export function createPlayer(reps: readonly RepReview[], start: { index: number; progress?: number; landed?: boolean }) {
  const first = start.progress ?? openingProgress(reps[start.index]);
  let state: PlayerState = {
    index: start.index, progress: first, frame: reviewFrame(reps[start.index], first), trail: first, head: first,
    playing: false, landed: start.landed ?? false, finished: 0, ghost: null, ghostOut: 0, comparing: false,
  };
  let calm = false;
  let raf: number | null = null;
  let last: number | null = null;
  /** The fold in hand: where it started, how far along it is, and whether it ends on the rep's moment. */
  let fold: { from: PlayerState; at: number; ms: number; trailFrom: number; landed: boolean } | null = null;
  let stride: { from: number; to: number; at: number } | null = null;
  const listeners = new Set<() => void>();

  const set = (next: Partial<PlayerState>) => {
    state = { ...state, ...next };
    for (const listener of listeners) listener();
  };
  const rep = () => reps[state.index];

  const wake = () => { if (raf === null) { last = null; raf = requestAnimationFrame(tick); } };

  function tick(now: number) {
    raf = null;
    // A tab that was hidden comes back where it was, not at the end of the rep.
    const elapsed = last === null ? 0 : Math.min(now - last, 250);
    last = now;
    const next: { -readonly [K in keyof PlayerState]?: PlayerState[K] } = {};
    let over = false;
    if (fold) {
      fold.at += elapsed;
      const u = ease(Math.min(1, fold.at / fold.ms));
      const target = frameAt(rep(), state.progress);
      next.frame = mixFrames(fold.from.frame, target, u);
      next.trail = fold.trailFrom + (state.progress - fold.trailFrom) * u;
      next.head = fold.from.head + (state.progress - fold.from.head) * u;
      if (fold.at >= fold.ms) { next.landed = fold.landed; fold = null; }
    } else if (state.playing) {
      const progress = Math.min(1, state.progress + elapsed / (repSeconds(rep()) * 1000));
      next.progress = progress; next.head = progress; next.trail = progress;
      next.frame = frameAt(rep(), progress);
      over = progress >= 1;
      if (over) { next.playing = false; next.finished = state.finished + 1; }
    }
    if (stride) {
      stride.at += elapsed;
      next.ghostOut = stride.from + (stride.to - stride.from) * ease(Math.min(1, stride.at / TIME.ghostMs));
      if (stride.at >= TIME.ghostMs) { if (stride.to === 0) next.ghost = null; stride = null; }
    }
    set(next);
    if (over) rest();
    if (fold || state.playing || stride) { raf ??= requestAnimationFrame(tick); } else last = null;
  }

  /** Folds from whatever is on screen to a moment of a rep. With Reduce Motion it is simply there. */
  function foldTo(index: number, progress: number, options: { ms?: number; redraw?: boolean; landed?: boolean; play?: boolean } = {}) {
    const from = state;
    const landed = !!options.landed;
    const finished = index === from.index ? from.finished : 0;
    if (calm) {
      fold = null;
      set({ index, progress, frame: reviewFrame(reps[index], progress), trail: progress, head: progress, playing: false, landed, finished });
      return;
    }
    fold = { from, at: 0, ms: options.ms ?? TIME.foldMs, trailFrom: options.redraw ? 0 : from.trail, landed };
    // `playing` is already true while the figure folds back to the start, so the button answers the tap straight away.
    set({ index, progress, playing: !!options.play, landed: false, trail: fold.trailFrom, finished });
    wake();
  }

  /** After a rep has played out: one with a moment to look at folds back to it; any other stays standing. */
  function rest() {
    if (rep().verdict === 'look' || rep().before) foldTo(state.index, openingProgress(rep()), { landed: true });
  }

  const player = {
    reps,
    get: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    /** Reduce Motion: every change is a cut to its end state. */
    setCalm(value: boolean) { calm = value; if (value) player.pause(); },
    /** Stops a replay where it is. A fold that is under way still arrives, so the figure is never left half-way. */
    pause() { if (state.playing) set({ playing: false }); },
    /** From the start when the rep is finished or resting on its moment; otherwise from where it was left. */
    play() {
      if (state.landed || state.progress >= 1) foldTo(state.index, 0, { ms: TIME.restartMs, play: true });
      else { fold = null; set({ playing: true, landed: false }); wake(); }
    },
    /** The one button: play or stop, or the next moment under Reduce Motion. */
    toggle() { if (calm) player.step(); else if (state.playing) player.pause(); else player.play(); },
    /** Folds back to the start and plays the whole rep once. */
    replay() { foldTo(state.index, 0, { play: true }); },
    /** Exactly where the finger is: never smoothed, never late. */
    seek(value: number) {
      const progress = clamp01(value);
      fold = null;
      set({ progress, head: progress, trail: progress, frame: reviewFrame(rep(), progress), playing: false, landed: false });
    },
    jump(value: number) { foldTo(state.index, clamp01(value), { ms: TIME.restartMs }); },
    pick(index: number) {
      // A rep is never compared with itself.
      if (index === state.ghost) { stride = null; set({ ghost: null, ghostOut: 0, comparing: false }); }
      foldTo(index, openingProgress(reps[index]), { redraw: true, landed: true });
    },
    /** Reduce Motion's play button: on to the next named moment of the rep, then around again. */
    step() {
      const up = partStart(rep(), 'up');
      const moment = openingProgress(rep());
      const stops = [0, moment, partStart(rep(), 'pause') + 0.0001, up + (1 - up) * 0.5, 1].sort((a, b) => a - b);
      const progress = stops.find((stop) => stop > state.progress + 0.001) ?? 0;
      foldTo(state.index, progress, { landed: Math.abs(progress - moment) < 0.001 });
    },
    compare(ghost: number | null) {
      const to = ghost === null ? 0 : 1;
      if (calm) { stride = null; set({ ghost, ghostOut: to, comparing: ghost !== null }); return; }
      stride = { from: state.ghostOut, to, at: 0 };
      set({ ghost: ghost ?? state.ghost, comparing: ghost !== null });
      wake();
    },
    stop() { if (raf !== null) cancelAnimationFrame(raf); raf = null; fold = null; stride = null; },
    /** The rep beside it, at the same point of the lift, or at the same second when it is the pace that is compared. */
    ghostFrame(bySecond: boolean): ReviewFrame | null {
      if (state.ghost === null || state.ghost === state.index) return null;
      const other = reps[state.ghost];
      const target = frameAt(other, (bySecond ? sameSecond : inStep)(rep(), state.progress, other));
      return mixFrames(state.frame, target, state.ghostOut);
    },
  };
  return player;
}

/** A player that lives as long as its screen and follows the Reduce Motion setting. */
export function useReviewPlayer(reps: readonly RepReview[], start: { index: number; progress?: number; landed?: boolean }): Player {
  const reduce = useReduceMotion();
  // The starting place is read once: later choices belong to the player.
  const player = useMemo(() => createPlayer(reps, start), [reps]);
  useEffect(() => { player.setCalm(reduce); }, [player, reduce]);
  useEffect(() => () => player.stop(), [player]);
  return player;
}

/** Moves to `value` under a finger, and ticks once when that crosses into another part of the rep. */
export function scrubTo(player: Player, value: number) {
  const before = player.get();
  const rep = player.reps[before.index];
  if (repMoment(rep, value).part !== repMoment(rep, before.progress).part) haptic('selection');
  player.seek(value);
}

/** Listens to one part of the replay. Return a number, a string or a kept object, so unrelated ticks change nothing. */
export function usePlayer<V>(player: Player, select: (state: PlayerState) => V): V {
  return useSyncExternalStore(player.subscribe, () => select(player.get()), () => select(player.get()));
}
