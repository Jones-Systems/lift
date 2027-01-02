// The live coach, for any part of the workout screen to read. However many parts use it there is one session and one clock. It is
// kept outside the shared facts, so Undo puts a weight back without taking the conversation with it.
// In this preview no microphone opens and nothing makes a sound: voices are samples and the coach's words are only shown.
import { useEffect, useSyncExternalStore } from 'react';
import { nameOf, pause } from '../../../whole/core/facts';
import { useForm, type Form } from '../../../whole/core/store';
import type { Facts } from '../../../whole/core/types';
import { accountOf } from '../../../whole/areas/account/facts';
import type { Pick } from '../../../whole/areas/people/coachTalk';
import { aboutStart } from '../../../whole/areas/people/about';
import { replyAbout, type Leg } from '../../../whole/areas/body/heard';
import { type CallOut } from './callouts';
import { replyTo, sampleSaid, type Act, type Reply } from './reply';
import { walkFor } from './scripts';
import * as S from './session';
import type { Ended, Hears, Line, Mic, Session, Step } from './session';

export type { CallOut, Ended, Hears, Line, Mic, Step };
/** Kept between workouts. `begin` lets a link open a moment, and `still` holds it there to be looked at. */
export type LiveKept = { guideSeen: boolean; mic: Mic; begin?: Partial<Session> & { still?: boolean } };
export const liveStart: LiveKept = { guideSeen: false, mic: 'hold' };
/** A ready-made moment for an address, such as `liveAs({ mic: 'always', muted: true })`. The phone has already said yes to the microphone. */
export const liveAs = (begin: LiveKept['begin'] = {}, guideSeen = true) => (f: Facts): Facts => ({ ...f, areas: { ...f.areas, live: { ...f.areas.live, guideSeen, mic: begin.mic ?? 'hold', begin }, account: { ...f.areas.account, asks: { ...accountOf(f).asks, mic: begin.refused ? 'off' : 'on' } } } });

export type LiveCoach = {
  on: boolean; /** Only a walk-through runs, with no microphone. */ solo: boolean; start: () => void; end: () => void; mic: Mic; setMic: (mic: Mic) => void; muted: boolean; setMuted: (muted: boolean) => void;
  hears: Hears; /** The coach's words, shown as they are said. */ line: string | null; lines: readonly Line[]; talk: () => void; stopTalk: () => void; secondsLeft: number; guideSeen: boolean;
  /** The coach is saying `line` right now. */ talking: boolean;
  /** Answers to tap, and the same words typed instead of said. */ picks: readonly Pick[]; say: (words: string) => void;
  /** Asked on screen only: always listening was not sure it was meant. Nothing has changed. */ ask: string | null;
  /** Why it is over, once it is. `line` says so too. */ ended: Ended | null; /** Music is turned down, never stopped. */ musicQuiet: boolean;
  locked: boolean; setLocked: (locked: boolean) => void; /** A call took the microphone. */ interrupt: () => void; guideDone: () => void;
  /** Says a call-out, so the coach never hears itself. Show `words` large yourself. */ callOut: (call: CallOut) => void;
  /** The walk-through. `cue` is the written cue to light, null for the opening and closing. */
  walk: { id: string; cue: string | null; words: string; step: number; of: number; paused: boolean } | null;
  canWalk: (id: string) => boolean; startWalk: (id?: string) => void; pauseWalk: (paused: boolean) => void; againWalk: () => void; skipStep: () => void; stopWalk: () => void;
};

/** The workout screen's own ways to log a set, end the rest or the warm-up, and call out slow reps. Leave one out when it can't be done right now. */
export type LiveActs = Partial<Record<Act, () => void>>;
const TICK = 250;
type Store = { x: Session; picks: readonly Pick[]; /** The sore leg it asked about last. */ asks?: Leg; form: Form; workout: number; still: boolean; acts?: LiveActs; place: string; users: number; timer?: ReturnType<typeof setInterval>; tell: Set<() => void>; put: (x: Session) => void };
const stores = new WeakMap<object, Store>();
const keptOf = (f: Facts): LiveKept => ({ ...liveStart, ...(f.areas.live as Partial<LiveKept> | undefined) });
function storeFor(form: Form): Store {
  let st = stores.get(form.coach); if (st) return st;
  const made: Store = { x: S.fresh(), picks: [], form, workout: 0, still: false, place: '', users: 0, tell: new Set(), put: (x) => { if (x === made.x) return; made.x = x; made.tell.forEach((f) => f()); } };
  stores.set(form.coach, made); st = made; return st;
}
const keep = (st: Store, patch: Partial<LiveKept>) => st.form.set((f) => ({ ...f, areas: { ...f.areas, live: { ...f.areas.live, ...patch } } }));
const covered = (st: Store) => { const { live, nav } = st.form.s; return !live || live.pausedAt !== null || !!nav.sheet || nav.coach; };

function run(st: Store) {
  if (st.timer || st.still) return;
  st.timer = setInterval(() => {
    const { s } = st.form; if (!st.x.on) { stop(st); return; }
    const [x, said] = S.step(st.x, Date.now(), () => sampleSaid(s, st.x.turn, true), covered(st)); if (x.solo && !x.walk) { st.put({ ...S.fresh(x.mic), used: x.used }); stop(st); return; } st.put(x); if (said) heard(st, said, true);
  }, TICK);
}
const stop = (st: Store) => { clearInterval(st.timer); st.timer = undefined; };

/** Acts on what was said. Words that were for someone else are dropped and never kept. */
function heard(st: Store, said: string, open: boolean) {
  const { form } = st, now = Date.now(); if (!form.s.live || !said.trim()) { st.picks = []; st.put({ ...st.x, ask: null }); return; }
  const r: Reply = replyTo(form.s, replyAbout(said, st.asks), (form.s.areas.coach as { notes?: string[] } | undefined)?.notes ?? aboutStart.notes, open, now, st.acts && { log: !!st.acts.log, ready: !!st.acts.ready, pace: !!st.acts.pace }); if (open && !r.line && !r.ask && !r.walk) return;
  st.picks = r.picks ?? []; st.asks = r.asks; let x: Session = { ...st.x, lines: open || !st.x.lines.length || st.x.lines.at(-1)!.words !== said ? [...st.x.lines, { who: 'you', words: said }] : st.x.lines, ask: r.ask ?? null };
  if (r.help) { st.put(S.speak(S.stopWalk(x), r.line!, now)); form.set((f) => pause(f, now)); form.go(r.help, { from: 'workout', ...(r.sign ? { sign: r.sign } : null) }); return; }
  if (r.undo) { if (form.s.notice?.before) form.undo(); else r.line = 'There’s nothing to put back.'; }
  const own = r.act && st.acts?.[r.act]; if (own) own(); else if (r.change) form.change(...r.change);
  if (r.keep) form.set(r.keep);
  if (r.remember) { const about = { ...aboutStart, ...(form.s.areas.coach as Partial<typeof aboutStart> | undefined) }, { remember } = r; form.set((f) => ({ ...f, areas: { ...f.areas, coach: { ...f.areas.coach, notes: [...about.notes.filter((n) => n !== remember), remember] } } })); }
  if (r.walk) { const id = form.s.live.moves[form.s.live.at]?.id, steps = id ? walkFor(form.s, id) : null; x = steps ? S.startWalk(x, id!, steps) : S.speak(x, `The cues for ${nameOf(id ?? '').toLowerCase()} are on your screen. Take them one at a time.`, now); }
  if (r.line) x = S.speak(x, r.line, now); st.put(x); if (r.go) form.go(r.go);
}

/** Only the workout screen passes `acts`. */
export function useLiveCoach(acts?: LiveActs): LiveCoach {
  const form = useForm(), st = storeFor(form); st.form = form; const { s } = form, kept = keptOf(s), live = s.live, move = live ? live.moves[live.at] : undefined, place = live ? `${live.at}-${live.set}-${live.phase}` : '';
  const x = useSyncExternalStore((f) => { st.tell.add(f); return () => { st.tell.delete(f); }; }, () => st.x, () => st.x);
  const passed = !!acts; useEffect(() => { if (acts) st.acts = acts; }); useEffect(() => (passed ? () => { st.acts = undefined; } : undefined), [passed, st]);
  // Leaving the workout turns the microphone off at once.
  useEffect(() => { st.users += 1; return () => { st.users -= 1; setTimeout(() => { if (st.users || !st.x.on) return; st.put(S.end(st.x, 'gone')); stop(st); st.form.say(S.END.gone); }, 0); }; }, [st]);
  useEffect(() => { if (!live && st.x.on) { st.put(S.end(st.x, 'gone')); stop(st); st.form.say(S.END.gone); } }, [live, st]);
  // Another movement, a set that was logged, or a rest ends the walk-through that was under way.
  useEffect(() => { if (st.place === place) return; st.place = place; st.put(S.stopWalk(st.x)); }, [place, st]);
  const offline = accountOf(s).offline; useEffect(() => { if (offline && st.x.on) { st.put(S.end(st.x, 'offline')); stop(st); } }, [offline, st]);
  const { begin } = kept; useEffect(() => { if (!begin || !live) return; const { still, ...patch } = begin; st.workout = live.startedAt; st.still = !!still; st.put({ ...S.fresh(patch.mic ?? 'hold'), on: true, at: Date.now(), quietFrom: Date.now(), ...patch }); keep(st, { begin: undefined }); if (st.x.on) run(st); }, [begin, live, st]);
  // The phone asks for the microphone the first time it is needed, with the reason first.
  const asks = accountOf(s).asks.mic, allowed = () => { if (asks !== 'unasked') return true; form.go('ask-mic'); return false; };
  /** Always listening can't start until the phone has said yes. Holding asks when it is first held. */
  const blocked = (mic: Mic) => asks === 'off' || (asks === 'unasked' && mic === 'always');
  const no = blocked(x.mic); useEffect(() => { if (st.x.on && st.x.refused !== no) st.put({ ...st.x, refused: no }); }, [no, st, x.on]);
  const act = (next: Session) => { st.still = false; st.put(next); if (next.on) run(st); };
  const w = x.walk;
  return {
    on: x.on, solo: !!x.solo, mic: x.on ? x.mic : kept.mic, muted: x.muted, hears: S.hears(x), line: x.ask ?? x.line, lines: x.lines, secondsLeft: S.secondsLeft(x), guideSeen: kept.guideSeen, talking: !!x.speaking, picks: st.picks, ask: x.ask, ended: x.ended, musicQuiet: S.musicQuiet(x), locked: x.locked,
    start: () => {
      if (!live || (x.on && !x.solo)) return; const now = Date.now(), same = st.workout === live.startedAt; st.workout = live.startedAt; st.picks = [];
      const next: Session = { ...S.fresh(kept.mic), on: true, greeted: false, refused: blocked(kept.mic), at: now, quietFrom: now, used: same ? x.used : 0, told: same ? x.told : [], lines: same ? x.lines : [] };
      if (offline) { st.put(S.end(next, 'offline')); return; } if (next.used >= S.LIMIT) { st.put(S.end(next, 'time')); return; }
      act(next); if (!kept.guideSeen) form.go('live-guide');
    },
    end: () => { st.picks = []; st.put(S.end(st.x, 'asked')); stop(st); },
    setMic: (mic) => { keep(st, { mic }); if (st.x.on) act(S.setMic(st.x, mic)); if (mic === 'always') allowed(); }, setMuted: (muted) => act(S.setMuted(st.x, muted)),
    talk: () => { if (x.on && x.mic !== 'off' && !x.refused && !allowed()) return; st.picks = []; act(S.talk(st.x, sampleSaid(s, st.x.turn, false), Date.now())); },
    stopTalk: () => { const was = st.x.held, [next, said] = S.stopTalk(st.x); act(next); if (said) heard(st, said, false); else if (was) act(S.show(st.x, 'I didn’t hear anything. Hold, and then talk.')); },
    say: (words) => { st.picks = []; if (!words.trim()) { act(S.giveWay(st.x, Date.now())); return; } act({ ...S.hush(st.x), walk: S.repeat(st.x.walk), ask: null }); heard(st, words, false); },
    setLocked: (locked) => act(S.lock(st.x, locked)), interrupt: () => act(S.interrupt(st.x)),
    guideDone: () => { if (!keptOf(st.form.s).guideSeen) keep(st, { guideSeen: true }); },
    callOut: (call) => { if (st.x.on && !st.x.held) act(S.speak(S.hush(st.x), call.long ?? call.words, Date.now())); },
    walk: w ? { id: w.id, cue: w.steps[w.i].cue, words: w.steps[w.i].words, step: w.i, of: w.steps.length, paused: w.paused } : null,
    canWalk: (id) => !!walkFor(s, id), startWalk: (id = move?.id ?? '') => { const steps = walkFor(s, id), now = Date.now(); if (!steps || !live) return; if (!st.x.on) { st.workout = live.startedAt; st.put({ ...S.fresh('off'), on: true, solo: true, at: now, quietFrom: now }); } act(S.startWalk(st.x, id, steps)); },
    pauseWalk: (paused) => act(S.pauseWalk(st.x, paused)), againWalk: () => act(S.againWalk(st.x)), skipStep: () => act(S.skipStep(st.x)), stopWalk: () => { act(S.stopWalk(st.x)); if (st.x.solo) { st.put(S.fresh(kept.mic)); stop(st); } },
  };
}
