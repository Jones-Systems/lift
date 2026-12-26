// The coach's conversation, kept apart from how it looks: rest → listening → thinking → doing → done (or an
// answer in words), with undo. Speech is a scripted sample here, so words arrive on a clock; typing and the
// suggested openers go through exactly the same path. Every state accepts a tap, and closing always works.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { haptic } from '../../shared/motion';
import {
  GREETING, intentById, OPENERS, readRequest, type AppState, type Intent, type IntentId, type PageId, type Reply,
} from './model';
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
  /** The step being worked on; the change itself lands a moment after its seed is tossed. */
  step: number;
  line: string | null;
  openers: readonly IntentId[] | null;
}>;

const REST: Talk = { phase: 'rest', heard: 0, intent: null, asked: '', byVoice: true, reply: null, step: -1, line: null, openers: null };

export type Undoable = Readonly<{ reply: Reply; before: AppState; page: PageId }>;
export type Coach = ReturnType<typeof useCoach>;
/** The state a deep link opens on. It holds there, alive, until the person taps on. */
export type Opening = Readonly<{ phase: Phase; intent?: IntentId; mic?: Mic; draft?: string; line?: string; openers?: readonly IntentId[]; /** Plays the page's sample request by itself, once. */ plays?: boolean }>;

export function useCoach(app: AppState, setApp: (edit: (app: AppState) => AppState) => void, opening: Opening) {
  const latest = useRef(app);
  latest.current = app;
  const [mic] = useState<Mic>(opening.mic ?? 'on');
  const [draft, setDraft] = useState(opening.draft ?? '');
  const [undoable, setUndoable] = useState<Undoable | null>(null);
  const [talk, setTalk] = useState<Talk>(() => {
    if (opening.phase === 'rest') return REST;
    const intent = opening.intent ? intentById(opening.intent) : null;
    const reply = intent && opening.phase !== 'listening' ? intent.reply(app) : null;
    return { ...REST, phase: opening.phase, intent, asked: intent?.say ?? '', reply, line: opening.line ?? null, openers: opening.openers ?? null };
  });
  const held = useRef(opening.phase === 'listening' || opening.phase === 'thinking' || opening.phase === 'doing');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clear = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = []; }, []);
  const after = useCallback((ms: number, run: () => void) => { timers.current.push(setTimeout(run, ms)); }, []);
  useEffect(() => clear, [clear]);

  /** Tosses each change onto the page in turn, then says what is different and offers Undo. */
  const work = useCallback((reply: Reply) => {
    clear();
    if (!reply.steps.length) { setTalk((now) => ({ ...now, phase: 'answer', reply })); return; }
    const before = latest.current;
    setUndoable({ reply, before, page: before.page });
    reply.steps.forEach((step, index) => {
      const begin = () => setTalk((now) => ({ ...now, phase: 'doing', reply, step: index }));
      if (index === 0) begin(); else after(index * voice.pace.step, begin);
      after(index * voice.pace.step + voice.pace.land, () => { haptic('light'); setApp(step.apply); });
    });
    after((reply.steps.length - 1) * voice.pace.step + voice.pace.land + voice.pace.finish, () => { haptic('success'); setTalk((now) => ({ ...now, phase: 'done' })); });
  }, [after, clear, setApp]);

  /** Thinks about a request, going to the page it belongs to first. */
  const think = useCallback((intent: Intent, asked: string, byVoice: boolean) => {
    clear();
    held.current = false;
    if (intent.page && intent.page !== latest.current.page) {
      const page = intent.page;
      latest.current = { ...latest.current, page };
      setApp((now) => ({ ...now, page }));
    }
    const reply = intent.reply(latest.current);
    setDraft('');
    setTalk({ ...REST, phase: 'thinking', intent, asked, byVoice, reply });
    after(voice.pace.think, () => work(intent.reply(latest.current)));
  }, [after, clear, setApp, work]);

  const listen = useCallback(() => {
    clear();
    held.current = false;
    if (mic === 'off') { setTalk({ ...REST, phase: 'ready' }); return; }
    const intent = intentById(OPENERS[latest.current.page][0]);
    const total = intent.say.split(' ').length;
    setTalk({ ...REST, phase: 'listening', intent });
    for (let word = 1; word <= total; word += 1) after(voice.pace.firstWord + word * voice.pace.word, () => setTalk((now) => ({ ...now, heard: word })));
    after(voice.pace.firstWord + total * voice.pace.word + voice.pace.settle, () => think(intent, intent.say, true));
  }, [after, clear, mic, think]);

  useEffect(() => {
    if (opening.plays) after(voice.pace.curtain, listen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** A listening deep link hears its sentence, then waits for a tap instead of sending. */
  useEffect(() => {
    if (opening.phase !== 'listening' || !opening.intent) return;
    const total = intentById(opening.intent).say.split(' ').length;
    for (let word = 1; word <= total; word += 1) after(voice.pace.firstWord + word * voice.pace.word, () => setTalk((now) => ({ ...now, heard: word })));
    // Opening state only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** A doing deep link has made its first change and is about to make the next. */
  useEffect(() => {
    if (opening.phase !== 'doing' || !talk.reply) return;
    const { reply } = talk;
    setUndoable({ reply, before: latest.current, page: latest.current.page });
    if (reply.steps.length > 1) setApp(reply.steps[0].apply);
    setTalk((now) => ({ ...now, step: reply.steps.length > 1 ? 1 : 0 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (opening.phase !== 'done' || !talk.reply) return;
    const { reply } = talk;
    setUndoable({ reply, before: latest.current, page: latest.current.page });
    setApp((now) => reply.steps.reduce((state, step) => step.apply(state), now));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = useCallback(() => {
    clear();
    held.current = false;
    // Closing part-way through a change finishes it at once, so the page is never left half done.
    setTalk((now) => {
      if (now.phase === 'doing' && now.reply) {
        const { steps } = now.reply;
        setApp((state) => steps.slice(Math.max(0, now.step)).reduce((next, step) => step.apply(next), state));
      }
      return REST;
    });
  }, [clear, setApp]);

  const undo = useCallback(() => {
    if (!undoable) return;
    clear();
    haptic('medium');
    const { reply, before } = undoable;
    setApp((now) => reply.undo?.(now, before) ?? now);
    setUndoable(null);
    setTalk((now) => ({ ...REST, phase: 'undone', intent: now.intent, asked: now.asked, reply }));
  }, [clear, setApp, undoable]);

  const send = useCallback((text: string) => {
    const words = text.trim();
    if (!words) return;
    if (/^undo\b|put (it|that|them) back/i.test(words) && undoable) { setDraft(''); undo(); return; }
    think(readRequest(words, latest.current.page), words, false);
  }, [think, undo, undoable]);
  const choose = useCallback((id: IntentId) => { const intent = intentById(id); think(intent, intent.say, false); }, [think]);
  const open = useCallback((line?: string, openers?: readonly IntentId[]) => {
    clear();
    held.current = false;
    setTalk({ ...REST, phase: 'ready', line: line ?? null, openers: openers ?? null });
  }, [clear]);

  /** The coach button. One tap talks; a tap while listening sends; at any other time it starts listening again. */
  const tap = useCallback(() => {
    haptic('medium');
    if (draft.trim() && talk.phase !== 'rest') { send(draft); return; }
    if (talk.phase === 'listening' && talk.intent) { think(talk.intent, talk.intent.say, true); return; }
    if (talk.phase === 'thinking') { if (held.current && talk.reply) { held.current = false; work(talk.reply); } return; }
    if (talk.phase === 'doing') {
      if (!held.current || !talk.reply) return;
      held.current = false;
      const { reply, step } = talk;
      setApp(reply.steps[step].apply);
      setTalk((now) => ({ ...now, phase: 'done' }));
      return;
    }
    if (talk.phase === 'offline') return;
    listen();
  }, [draft, listen, send, setApp, talk, think, work]);
  const retry = useCallback(() => { if (talk.intent) think(talk.intent, talk.asked, talk.byVoice); }, [talk, think]);

  const words = useMemo(() => (talk.intent ? talk.intent.say.split(' ').slice(0, talk.heard) : []), [talk.intent, talk.heard]);
  const openers = talk.reply?.offers ?? talk.openers ?? OPENERS[app.page];
  return {
    ...talk, mic, draft, setDraft, words, openers, undoable, isOpen: talk.phase !== 'rest', isHeld: held.current,
    greeting: talk.line ?? GREETING[app.page], tap, close, undo, send, choose, open, retry,
    forgetChange: useCallback(() => setUndoable(null), []),
  };
}
