// Report a problem. The person taps the part of the workout screen that went wrong; that part stays lit and rises to the top while the
// rest goes dark, and the page asks one question about it. The same page then reads the report back, holds it for a moment after Send
// so it can be taken back, and says plainly what happened to it. What comes after Send is in Outcome.tsx, earlier reports in Reports.tsx.
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, View } from 'react-native';
import { useFreshPress, useHeadingFocus } from '../calm/access';
import { usePreviewScreen } from '../calm/preview';
import { Room } from '../calm/Room';
import { flow } from '../tokens';
import { EMPTY_NOTE, KEPT_NOTE, SAMPLE_NOTE, type NoteDraft } from './noteModel';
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
] as const;
export type MarginState = (typeof MARGIN_STATES)[number]['id'];

/** A report after Send: received, or kept on this phone because it was not sent or not confirmed. */
export type OwnNote = Readonly<{ id: string; note: NoteDraft; at: 'sent' | 'offline' | 'failed' }>;
const SAMPLE: OwnNote = { id: 'today', note: SAMPLE_NOTE, at: 'sent' };
/** One earlier report was cut off on its way, so the page for that can be reached from the list. */
const CUT_OFF: OwnNote = { id: 'cut-off', note: KEPT_NOTE, at: 'failed' };

const isStep = (at: MarginState): at is Step => at === 'entry' || at === 'note' || at === 'review' || at === 'sending';
/** Browsers know when there is no connection at all; elsewhere the send itself finds out. */
const noConnection = () => Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;

export function MarginNote({ state }: { state: MarginState }) {
  const [at, setAt] = useState<MarginState>(state);
  const [draft, setDraft] = useState<NoteDraft>(state === 'note' || state === 'review' || state === 'sending' ? SAMPLE_NOTE : EMPTY_NOTE);
  const [mail, setMail] = useState<OwnNote>(state === 'failed' ? CUT_OFF : state === 'offline' ? { ...SAMPLE, id: 'kept', at: 'offline' } : SAMPLE);
  /** Where Undo goes back to, and whether the short wait for it is over. */
  const [from, setFrom] = useState<'review' | 'notes' | 'failed' | 'offline'>('review');
  const [going, setGoing] = useState(false);
  const [own, setOwn] = useState<readonly OwnNote[]>([CUT_OFF]);
  const count = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stop = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = []; }, []);
  usePreviewScreen(`margin-${at}`);

  const send = useCallback((note: OwnNote, back: typeof from) => {
    stop();
    setMail(note);
    setFrom(back);
    setGoing(false);
    setAt('sending');
    timers.current.push(setTimeout(() => {
      if (noConnection()) {
        const kept = { ...note, at: 'offline' as const };
        setMail(kept);
        setOwn((was) => [kept, ...was.filter((one) => one.id !== note.id)]);
        setDraft(EMPTY_NOTE);
        setAt('offline');
        return;
      }
      setGoing(true);
      timers.current.push(setTimeout(() => {
        setOwn((was) => [{ ...note, at: 'sent' }, ...was.filter((one) => one.id !== note.id)]);
        setDraft(EMPTY_NOTE);
        setAt('sent');
      }, flow.margin.sendMs));
    }, report.motion.holdMs));
  }, [stop]);
  const undo = () => { stop(); setAt(from); };
  // Opened straight on this page, the send runs as it would after a tap.
  const opened = useRef(state === 'sending');
  useEffect(() => {
    if (opened.current) { opened.current = false; send({ id: 'today', note: SAMPLE_NOTE, at: 'sent' }, 'review'); }
    return stop;
  }, [send, stop]);

  const sendDraft = () => { count.current += 1; send({ id: `new-${count.current}`, note: draft, at: 'sent' }, 'review'); };
  /** It waits in the list, word for word. */
  const keep = () => {
    setOwn((was) => (was.some((one) => one.id === mail.id) ? was : [mail, ...was]));
    setAt('notes');
  };
  const again = () => { setDraft(EMPTY_NOTE); setAt('entry'); };
  const edit = (one: OwnNote) => { setOwn((was) => was.filter((each) => each.id !== one.id)); setDraft(one.note); setAt('review'); };

  const back = at === 'note' || at === 'notes' ? 'entry' : at === 'review' ? 'note' : null;
  useEffect(() => {
    if (Platform.OS !== 'android' || !back) return undefined;
    const pressed = BackHandler.addEventListener('hardwareBackPress', () => { setAt(back); return true; });
    return () => pressed.remove();
  }, [back]);

  // A new page often puts its button where the last one was, so the second half of a double tap must not press it unread.
  const fresh = useFreshPress(at);
  const heading = useHeadingFocus(at);

  return (
    <Room tone="deep" light={LIGHT[at]} testID={`margin-screen-${at}`}>
      {isStep(at) ? (
        <Write step={at} draft={at === 'sending' ? mail.note : draft} going={going} heading={heading} fresh={fresh} onDraft={setDraft} onStep={setAt}
          onSend={sendDraft} onUndo={undo} onReports={() => setAt('notes')} />
      ) : at === 'notes' ? (
        <Reports own={own} heading={heading} fresh={fresh} onBack={() => setAt('entry')} onNew={again} onOwn={setOwn} onEdit={edit}
          onSend={(one) => send(one, 'notes')} onOpen={(one) => { setMail(one); setAt(one.at === 'offline' ? 'offline' : 'failed'); }} />
      ) : (
        <Outcome state={at} note={mail.note} heading={heading} onRetry={fresh(() => send(mail, at === 'offline' ? 'offline' : 'failed'))} onKeep={fresh(keep)} onDone={fresh(again)} onReports={fresh(() => setAt('notes'))} />
      )}
    </Room>
  );
}

export type HeadingRef = React.RefObject<View | null>;
