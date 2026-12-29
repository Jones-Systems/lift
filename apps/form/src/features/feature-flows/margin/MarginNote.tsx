// Report a problem. The person taps the part of the workout screen that went wrong; that part stays lit and rises to the top while the
// rest goes dark, and the page asks one question about it. The same page then reads the report back, holds it for a moment after Send
// so it can be taken back, and says plainly what happened to it. What comes after Send is in Outcome.tsx, earlier reports in Reports.tsx.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { BackHandler, Platform, type View } from 'react-native';
import { useFreshPress, useHeadingFocus } from '../calm/access';
import { usePreviewScreen } from '../calm/preview';
import { Room } from '../calm/Room';
import { flow } from '../tokens';
import { Closed, restLeft } from './Closed';
import { EMPTY_NOTE, KEPT_NOTE, noteReady, SAMPLE_NOTE, SAMPLE_SCREEN, type NoteDraft } from './noteModel';
import { Outcome } from './Outcome';
import { LIGHT, report } from './report-tokens';
import { Reports } from './Reports';
import { Write, type Step } from './Write';

export const MARGIN_STATES = [
  { id: 'entry', label: 'What went wrong' },
  { id: 'note', label: 'What happened' },
  { id: 'review', label: 'Check and send' },
  { id: 'sending', label: 'Sending' },
  { id: 'sent', label: 'Received' },
  { id: 'failed', label: 'Not sure it arrived' },
  { id: 'offline', label: 'Offline' },
  { id: 'notes', label: 'Your reports' },
  { id: 'closed', label: 'Back in the workout' },
] as const;
export type MarginState = (typeof MARGIN_STATES)[number]['id'];

/** A report in the person's own list: received, or kept on this phone because it isn't finished, was not sent or was not confirmed. */
export type OwnNote = Readonly<{ id: string; note: NoteDraft; at: 'sent' | 'offline' | 'failed' | 'draft';
  /** Its words were changed after a try that may have arrived, so it is no longer the same report. */
  changed?: boolean }>;
const SAMPLE: OwnNote = { id: 'today', note: SAMPLE_NOTE, at: 'sent' };
/** One earlier report was cut off on its way, so the page for that can be reached from the list. */
const CUT_OFF: OwnNote = { id: 'cut-off', note: KEPT_NOTE, at: 'failed' };

const isStep = (at: MarginState): at is Step => at === 'entry' || at === 'note' || at === 'review' || at === 'sending';
/** Browsers know when there is no connection at all; elsewhere the send itself finds out. */
const noConnection = () => Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;

/** Where Undo goes back to. */
type Back = 'review' | 'notes' | 'failed' | 'offline';
export type HeadingRef = RefObject<View | null>;
/** What was taken out of the list last. */
export type Removed = Readonly<{ one: OwnNote }>;

export function MarginNote({ state, hidden, onMembership }: {
  state: MarginState;
  /** Another flow is showing in front of it. */
  hidden?: boolean; onMembership?: () => void;
}) {
  const [at, setAt] = useState<MarginState>(state);
  const [draft, setDraft] = useState<NoteDraft>(state === 'note' || state === 'review' || state === 'sending' ? SAMPLE_NOTE : EMPTY_NOTE);
  /** The kept report being written on. It stays in the list until the changed one has gone. */
  const [editing, setEditing] = useState<OwnNote | null>(null);
  const [mail, setMail] = useState<OwnNote>(state === 'failed' ? CUT_OFF : state === 'offline' ? { ...SAMPLE, id: 'kept', at: 'offline' } : SAMPLE);
  const [from, setFrom] = useState<Back>('review');
  /** The wait for Undo is over. */
  const [going, setGoing] = useState(false);
  const [takenBack, setTakenBack] = useState(false);
  const [received, setReceived] = useState(false);
  const [own, setOwn] = useState<readonly OwnNote[]>([CUT_OFF]);
  const [removed, setRemoved] = useState<Removed | null>(null);
  /** Where Your reports was opened from. */
  const [came, setCame] = useState<'entry' | 'closed'>('entry');
  /** The report that was put away when the person went back to the workout. */
  const [put, setPut] = useState<string | null>(null);
  /** Sets finished back in the workout. */
  const [finished, setFinished] = useState(0);
  /** When the rest that is running in the workout ends. The page a report is written on shows the moment the person left. */
  const [ends, setEnds] = useState<number | null>(null);
  const [left, setLeft] = useState<number>(SAMPLE_SCREEN.restLeft);
  /** Where the page a report is written on was opened from. */
  const [wroteFrom, setWroteFrom] = useState<'entry' | 'notes' | 'closed'>('entry');
  const count = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stop = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = []; }, []);
  /** Ends the wait early. */
  const sendNow = useRef<() => void>(() => undefined);
  usePreviewScreen(hidden ? null : `margin-${at}`);
  const newId = () => { count.current += 1; return `new-${count.current}`; };

  const send = useCallback((note: OwnNote, back: Back) => {
    stop();
    setMail(note);
    setFrom(back);
    setGoing(false);
    setTakenBack(false);
    setAt('sending');
    const settle = (one: OwnNote) => {
      setMail(one);
      setOwn((was) => [one, ...was.filter((each) => each.id !== one.id)]);
      setRemoved(null);
      setDraft(EMPTY_NOTE);
      setEditing(null);
    };
    const go = () => {
      stop();
      if (noConnection()) {
        // A report that may already have arrived stays “not sure”: this try not going says nothing about the first one.
        settle({ ...note, at: note.at === 'failed' ? 'failed' : 'offline' });
        setAt('offline');
        return;
      }
      setGoing(true);
      timers.current.push(setTimeout(() => { settle({ ...note, at: 'sent' }); setReceived(true); setAt('sent'); }, flow.margin.sendMs));
    };
    sendNow.current = go;
    timers.current.push(setTimeout(go, report.motion.holdMs));
  }, [stop]);
  const undo = () => { stop(); setTakenBack(from === 'review'); setAt(from); };
  // Opened straight on this page, the send runs as it would after a tap.
  const opened = useRef(state === 'sending');
  useEffect(() => {
    if (opened.current) { opened.current = false; send({ id: 'today', note: SAMPLE_NOTE, at: 'draft' }, 'review'); }
    return stop;
  }, [send, stop]);

  const written = (): OwnNote => ({
    id: editing?.id ?? newId(), note: draft, at: editing?.at ?? 'draft',
    changed: editing?.at === 'failed' && (editing.changed || JSON.stringify(editing.note) !== JSON.stringify(draft)),
  });
  const sendDraft = () => send(written(), 'review');
  /** Nothing written is ever dropped: leaving the page puts it in the list, to finish later. */
  const stash = () => {
    if (!noteReady(draft)) { setEditing(null); return null; }
    const one = written();
    setOwn((was) => [one, ...was.filter((each) => each.id !== one.id)]);
    setDraft(EMPTY_NOTE);
    setEditing(null);
    return one.id;
  };
  const step = (next: MarginState) => { setTakenBack(false); if (next === 'entry') setWroteFrom('entry'); setAt(next); };
  const look = () => { if (ends !== null) setLeft(restLeft(ends)); };
  const reports = (origin: 'entry' | 'closed') => { setCame(origin); step('notes'); };
  const close = () => { setPut(stash()); setReceived(false); step('closed'); };
  const keep = () => { setOwn((was) => (was.some((one) => one.id === mail.id) ? was : [mail, ...was])); reports('closed'); };
  const again = () => { look(); setReceived(false); step('entry'); };
  const edit = (one: OwnNote, origin: 'notes' | 'closed') => { look(); setEditing(one); setDraft(one.note); setWroteFrom(origin); step('note'); };
  /** Back from the writing page. What was changed is kept in the list. */
  const leave = () => { if (wroteFrom === 'closed') close(); else if (wroteFrom === 'notes') { stash(); step('notes'); } else step('entry'); };

  const waiting = own.find((one) => one.id === put && one.at !== 'sent') ?? null;

  const back = at === 'note' ? leave : at === 'notes' ? () => step(came) : at === 'review' ? () => step('note') : null;
  const goBack = useRef(back);
  goBack.current = back;
  useEffect(() => {
    if (Platform.OS !== 'android' || hidden) return undefined;
    const pressed = BackHandler.addEventListener('hardwareBackPress', () => { goBack.current?.(); return goBack.current !== null; });
    return () => pressed.remove();
  }, [hidden]);

  // A new page often puts its button where the last one was, so the second half of a double tap must not press it unread.
  const fresh = useFreshPress(`${at}:${hidden}`);
  const heading = useHeadingFocus(`${at}:${hidden}`);

  return (
    <Room tone="deep" light={LIGHT[at]} testID={`margin-screen-${at}`}>
      {isStep(at) ? (
        <Write step={at} draft={at === 'sending' ? mail.note : draft} going={going} takenBack={takenBack} left={left} finished={finished} heading={heading} fresh={fresh} onDraft={setDraft} onStep={step}
          onSend={sendDraft} onUndo={undo} onSendNow={() => sendNow.current()} onReports={() => { stash(); reports('entry'); }} onClose={close} onLeave={leave} />
      ) : at === 'closed' ? (
        <Closed received={received} ends={ends} onEnds={setEnds} finished={finished} onFinished={setFinished} waiting={waiting} heading={heading} onContinue={fresh(() => { if (waiting) edit(waiting, 'closed'); })} onReport={fresh(again)} onReports={fresh(() => reports('closed'))} onMembership={onMembership ? fresh(onMembership) : undefined} />
      ) : at === 'notes' ? (
        <Reports own={own} removed={removed} heading={heading} fresh={fresh} onBack={() => step(came)} onNew={again} onOwn={setOwn} onRemoved={setRemoved} onEdit={(one) => edit(one, 'notes')}
          onSend={(one) => send(one, 'notes')} onOpen={(one) => { setMail(one); step(one.at === 'offline' ? 'offline' : 'failed'); }} />
      ) : (
        <Outcome state={at} unsure={mail.at === 'failed'} changed={!!mail.changed} note={mail.note} heading={heading} onRetry={fresh(() => send(mail, at === 'offline' ? 'offline' : 'failed'))} onKeep={fresh(keep)}
          onDone={fresh(() => step('closed'))} onReports={fresh(() => reports('closed'))} />
      )}
    </Room>
  );
}
