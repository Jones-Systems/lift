// The coach's conversation, kept apart from how it looks: rest → listening → thinking → doing → done (or an
// answer in words), with undo. Speech is a scripted sample here, so words arrive on a clock; typing and the
// suggested openers go through exactly the same path. Every state accepts a tap. Stopping
// part-way puts things back; asking for something else part-way finishes the first change, so the page is never
// left half done and Undo always reaches the last whole state.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { haptic } from '../../shared/motion';
import {
  greetingFor, intentById, openersFor, PAUSE_OPENERS, type AppState, type Intent, type IntentId, type PageId, type Part, type Reply,
} from './model';
import { understand } from './facts';
import { openPlanDay, putBackByHand } from './pages/planData';
import { showHistory } from './pages/progressModel';
import { carryOn, endRest, hold, startRest } from './pages/workoutRest';
import { hush, speak } from './speech';
import { voice } from './tokens';

export type Phase = 'rest' | 'ready' | 'listening' | 'thinking' | 'doing' | 'done' | 'answer' | 'undone' | 'offline';
export type Mic = 'on' | 'off';

type Talk = Readonly<{
  phase: Phase;
  /** Words of the sample sentence heard so far. */
  heard: number;
  intent: Intent | null;
  asked: string;
  byVoice: boolean;
  reply: Reply | null;
  /** The step being worked on; the change itself lands a moment after the light reaches it. */
  step: number;
  /** Steps that are on the page already. */
  landed: number;
  line: string | null;
  openers: readonly IntentId[] | null;
}>;

const REST: Talk = { phase: 'rest', heard: 0, intent: null, asked: '', byVoice: true, reply: null, step: -1, landed: 0, line: null, openers: null };

const PUT_BACK = /^undo\b|put (it|that|them|this|everything) back|change (it|that) back/i;
export type Undoable = Readonly<{ reply: Reply; before: AppState; page: PageId }>;
export type Coach = ReturnType<typeof useCoach>;
/** The state a deep link opens on. It holds there, alive, until the person taps on. */
export type Opening = Readonly<{
  phase: Phase; intent?: IntentId; mic?: Mic; draft?: string; line?: string; openers?: readonly IntentId[];
  /** Plays the page's sample request by itself, once. */
  plays?: boolean;
}>;

const wordsIn = (intent: Intent) => intent.say.split(' ').length;

export function useCoach(app: AppState, setApp: (edit: (app: AppState) => AppState) => void, opening: Opening) {
  const latest = useRef(app);
  latest.current = app;
  const [mic, setMic] = useState<Mic>(opening.mic ?? 'on');
  const [sound, setSound] = useState(false);
  const [draft, setDraft] = useState(opening.draft ?? '');
  /** Changes that can still be put back, newest last. */
  const [changes, setChanges] = useState<readonly Undoable[]>([]);
  const [noteHidden, setNoteHidden] = useState(false);
  /** Said beside a change that was put back without opening the coach. */
  const [back, setBack] = useState<Undoable | null>(null);
  /** The workout is waiting for the person, whatever they go on to ask about. */
  const [paused, setPaused] = useState(opening.openers === PAUSE_OPENERS);
  /** Goes up when the text box should take the cursor, and when a tap finds the coach busy. */
  const [focus, setFocus] = useState(0);
  const [nudge, setNudge] = useState(0);
  const [talk, setTalk] = useState<Talk>(() => {
    if (opening.phase === 'rest') return REST;
    const intent = opening.intent ? intentById(opening.intent) : null;
    const reply = intent && opening.phase !== 'listening' ? intent.reply(app) : null;
    return { ...REST, phase: opening.phase, intent, asked: intent?.say ?? '', reply, line: opening.line ?? null, openers: opening.openers ?? null };
  });
  const live = useRef(talk);
  live.current = talk;
  const undoable = changes[changes.length - 1] ?? null;
  const held = useRef(opening.phase === 'listening' || opening.phase === 'thinking' || opening.phase === 'doing');
  /** The running workout someone left to ask about another page. Closing the coach takes them back to it. */
  const home = useRef<PageId | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clear = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = []; held.current = false; }, []);
  const after = useCallback((ms: number, run: () => void) => { timers.current.push(setTimeout(run, ms)); }, []);
  useEffect(() => clear, [clear]);

  const edit = useCallback((change: (app: AppState) => AppState) => { latest.current = change(latest.current); setApp(change); }, [setApp]);
  /** Lands whatever is left of a change at once. */
  const finish = useCallback(() => {
    const { phase, reply, landed } = live.current;
    if (phase === 'doing' && reply) edit((now) => reply.steps.slice(landed).reduce((next, step) => step.apply(next), now));
  }, [edit]);
  /** Puts the newest change back, however far it got. */
  const putBack = useCallback(() => {
    if (!undoable) return;
    edit((now) => undoable.reply.undo?.(now, undoable.before) ?? now);
    if (undoable.reply.logs) endRest();
    setChanges((all) => all.slice(0, -1));
  }, [edit, undoable]);

  /** Makes each change on the page in turn, then says what is different and offers Undo. */
  const work = useCallback((reply: Reply) => {
    clear();
    // Pain or illness stops the workout's clock, and it stays stopped until the person carries on.
    if (reply.calm && latest.current.workout.status === 'active') setPaused(true);
    if (!reply.steps.length) { setTalk((now) => ({ ...now, phase: 'answer', reply })); return; }
    const before = latest.current;
    setChanges((all) => [...all, { reply, before, page: home.current ?? before.page }]);
    setNoteHidden(false);
    reply.steps.forEach((step, index) => {
      const begin = () => setTalk((now) => ({ ...now, phase: 'doing', reply, step: index }));
      if (index === 0) begin(); else after(index * voice.pace.step, begin);
      after(index * voice.pace.step + voice.pace.land, () => { haptic('light'); setApp(step.apply); setTalk((now) => ({ ...now, landed: index + 1 }));
        if (reply.logs) startRest(reply.logs, latest.current.workout.restSeconds);
      });
    });
    after((reply.steps.length - 1) * voice.pace.step + voice.pace.land + voice.pace.finish, () => { haptic('success'); setTalk((now) => ({ ...now, phase: 'done' })); });
  }, [after, clear, setApp]);

  /** What the person has said hurts. From then on a plain "swap" keeps clear of it. */
  const sore = useRef<Part | null>(null);
  /** Thinks about a request, going to the page it belongs to first. */
  const think = useCallback((asks: Intent, asked: string, byVoice: boolean) => {
    if (asks.part) sore.current = asks.part;
    const intent = asks.id === 'swap-sets' && sore.current ? intentById(`ease:${sore.current}`) : asks;
    clear();
    finish();
    const { page: here, workout } = latest.current;
    if (intent.page && intent.page !== here && intent.also !== here) {
      const { page } = intent;
      if (here === 'workout' && workout.status === 'active') home.current = here;
      edit((now) => ({ ...now, page }));
    }
    if (intent.open === 'history') showHistory(); else if (intent.open) openPlanDay(intent.open);
    const reply = intent.reply(latest.current);
    setDraft('');
    setTalk({ ...REST, phase: 'thinking', intent, asked, byVoice, reply });
    after(voice.pace.think, () => work(intent.reply(latest.current)));
  }, [after, clear, edit, finish, work]);

  /** The sample sentence arrives word by word, after a pause long enough to pick a suggestion instead. */
  const hear = useCallback((intent: Intent, from: number) => {
    const total = wordsIn(intent);
    for (let word = 1; word <= total; word += 1) after(from + word * voice.pace.word, () => setTalk((now) => ({ ...now, heard: word })));
    return from + total * voice.pace.word;
  }, [after]);
  const listen = useCallback((soon?: 'soon') => {
    clear();
    setBack(null);
    if (mic === 'off') { setTalk({ ...REST, phase: 'ready' }); setFocus((n) => n + 1); return; }
    const intent = intentById(openersFor(latest.current)[0]);
    setTalk({ ...REST, phase: 'listening', intent });
    after(hear(intent, soon ? voice.pace.heldWord : voice.pace.firstWord) + voice.pace.settle, () => think(intent, intent.say, true));
  }, [after, clear, hear, mic, think]);

  /* Deep links open on a state that is already under way. */
  useEffect(() => {
    if (opening.plays) after(voice.pace.curtain, () => listen('soon'));
    // A listening link hears its sentence, then waits for a tap instead of sending.
    if (opening.phase === 'listening' && opening.intent) hear(intentById(opening.intent), voice.pace.heldWord);
    const { reply } = talk;
    if (!reply?.steps.length || (opening.phase !== 'doing' && opening.phase !== 'done')) return;
    // A doing link has made its first change and is about to make the next.
    const made = opening.phase === 'done' ? reply.steps.length : reply.steps.length - 1;
    setChanges([{ reply, before: latest.current, page: latest.current.page }]);
    edit((now) => reply.steps.slice(0, made).reduce((state, step) => step.apply(state), now));
    setTalk((now) => ({ ...now, step: Math.min(made, reply.steps.length - 1), landed: made }));
    // Opening state only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Closes and keeps what was asked for. `stay` is for someone who has just chosen another page themselves. */
  const close = useCallback((stay?: 'stay') => {
    clear();
    finish();
    const back = home.current;
    home.current = null;
    if (back && stay !== 'stay') edit((now) => ({ ...now, page: back }));
    setDraft('');
    setPaused(false);
    setTalk(REST);
  }, [clear, edit, finish]);
  /** The cross. Part-way through a change it means stop, so the change goes back. */
  const dismiss = useCallback(() => {
    if (live.current.phase !== 'doing') { close(); return; }
    clear();
    putBack();
    // What was half done has gone back, and the page says so.
    setBack(undoable);
    live.current = REST;
    close();
  }, [clear, close, putBack, undoable]);

  const undo = useCallback(() => {
    if (!undoable) return;
    haptic('medium');
    const { reply } = undoable;
    // From the note on the page the change simply goes back, in full view: the coach stays out of the way.
    if (live.current.phase === 'rest') {
      putBack();
      setBack(undoable);
      return;
    }
    clear();
    putBack();
    setTalk((now) => ({ ...REST, phase: 'undone', intent: now.intent, asked: now.asked, reply }));
  }, [clear, putBack, undoable]);
  /** "Not what I said": anything changed goes back, and the words go into the text box to be put right. */
  const correct = useCallback(() => {
    clear();
    const { phase, asked } = live.current;
    if (phase === 'doing' || phase === 'done') putBack();
    setTalk({ ...REST, phase: 'ready', line: 'What should it say?' });
    setDraft(asked);
    setFocus((n) => n + 1);
  }, [clear, putBack]);

  const send = useCallback((text: string) => {
    const words = text.trim();
    if (!words) return;
    if (PUT_BACK.test(words) && undoable) { setDraft(''); undo(); return; }
    // Nothing of the coach's to put back: something changed by hand on Plan is what they mean.
    if (PUT_BACK.test(words)) {
      const done = latest.current.page === 'plan' && putBackByHand();
      setDraft('');
      setTalk({ ...REST, phase: 'answer', asked: words, byVoice: false, reply: { looking: [], lookingSay: '', steps: [], headline: done ? 'It’s back as it was.' : 'There’s nothing to put back.', why: done ? 'Everything else on your plan is the same.' : 'I haven’t changed anything since you last looked.', offers: [] } });
      return;
    }
    const { phase, reply } = live.current;
    const asks = understand(words, latest.current.page, latest.current, phase === 'answer' ? reply?.offers ?? [] : []);
    if (latest.current.workout.status === 'active') {
      if (asks.id === 'pause') { hold(); setPaused(true); }
      if (asks.id === 'resume') { carryOn(); setPaused(false); }
    }
    think(asks, words, false);
  }, [think, undo, undoable]);
  /** Back to the workout, clock and all. A change just made is kept. */
  const goOn = useCallback(() => { carryOn(); setPaused(false); close(); }, [close]);
  /** Another good answer to the same request: the last change goes back and this one is made in its place, straight away. */
  const instead = useCallback((id: IntentId) => {
    const intent = intentById(id);
    clear();
    putBack();
    const reply = intent.reply(latest.current);
    setTalk((now) => ({ ...now, phase: 'doing', reply, step: 0, landed: 0 }));
    work(reply);
  }, [clear, putBack, work]);
  /** A tapped suggestion is not something they said, so nothing is quoted back. */
  const choose = useCallback((id: IntentId) => think(intentById(id), '', false), [think]);
  const open = useCallback((line?: string, openers?: readonly IntentId[]) => {
    clear();
    finish();
    setTalk({ ...REST, phase: 'ready', line: line ?? null, openers: openers ?? null });
    setPaused(openers === PAUSE_OPENERS);
    setBack(null);
  }, [clear, finish]);
  /** Back from Settings with the microphone allowed. */
  const allowMic = useCallback(() => { setMic('on'); open('That’s better. Now I can hear you.'); }, [open]);

  /** The coach button. One tap talks; a tap while listening sends; at any other time it starts listening again. */
  const tap = useCallback(() => {
    haptic('medium');
    const { phase, intent, reply, step } = talk;
    if (draft.trim() && phase !== 'rest') { send(draft); return; }
    if (phase === 'listening' && intent) { think(intent, intent.say, true); return; }
    if (phase === 'thinking' && held.current && reply) { held.current = false; work(reply); return; }
    if (phase === 'doing' && held.current && reply) {
      held.current = false;
      setApp(reply.steps[step].apply);
      setTalk((now) => ({ ...now, phase: 'done', landed: reply.steps.length }));
      return;
    }
    if (phase === 'thinking' || phase === 'doing' || phase === 'offline') { setNudge((n) => n + 1); return; }
    listen();
  }, [draft, listen, send, setApp, talk, think, work]);
  const retry = useCallback(() => { if (talk.intent) think(talk.intent, talk.asked, talk.byVoice); }, [talk, think]);

  /* What was put back is said for a moment beside where it happened, then the note goes. */
  useEffect(() => {
    if (!back) return undefined;
    const id = setTimeout(() => setBack(null), voice.pace.back);
    return () => clearTimeout(id);
  }, [back]);

  /* With reading aloud on, each answer is spoken once as it arrives; closing the coach or listening stops it. */
  const settled = talk.phase === 'done' || talk.phase === 'answer' ? talk.reply : null;
  useEffect(() => {
    if (sound && settled) speak(`${settled.headline} ${settled.why}`); else hush();
    return hush;
  }, [sound, settled]);

  const words = useMemo(() => (talk.intent ? talk.intent.say.split(' ').slice(0, talk.heard) : []), [talk.intent, talk.heard]);
  const openers = talk.reply?.offers ?? talk.openers ?? openersFor(app);
  return {
    ...talk, mic, sound, draft, setDraft, words, openers, undoable, isOpen: talk.phase !== 'rest', isHeld: held.current, focus, nudge, noteHidden,
    greeting: talk.line ?? greetingFor(app), pausing: talk.phase === 'ready' && talk.openers === PAUSE_OPENERS, paused: paused && app.workout.status === 'active', back, goOn, tap, close, dismiss, undo, correct, send, choose, instead, open, retry, allowMic,
    toggleSound: useCallback(() => setSound((on) => !on), []),
    hideNote: useCallback(() => setNoteHidden(true), []),
  };
}
