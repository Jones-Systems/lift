import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { Session } from '../../../contract';
import { useSession } from '../../../training/useSession';
import { WeightWheel } from '../../../training/WeightWheel';
import { SetPath } from '../SetPath';
import { useDawn, type CoachTopic } from '../state';
import { DawnScroll } from '../motion';
import { Button, d, Head, theme, Txt, useGutter } from '../ui';
import { Log } from '../workout/Log';
import { MoveSheet } from '../workout/MoveSheet';
import { NotWorking, Pause, Unwell, type Help } from '../workout/Pause';
import { Rest } from '../workout/Rest';
import { Review } from '../workout/Review';
import { TypeNumber } from '../workout/SetControls';
import { Top } from '../workout/Top';

type Over = Help | 'reps' | 'kg' | 'wheel' | { move: string };

/** A workout under way: logging, resting, pausing with help, and the look before saving. */
export function Workout({ open }: { open?: 'rest' | 'pause' }) {
  const { active, plan, go } = useDawn();
  const session = active!;
  if (session.plan.moves.length) return <Live session={session} open={open} />;
  return (
    <DawnScroll>
      <Head title={plan.name} back={go.back} />
      <View style={s.empty}>
        <Txt role="lead">{session.plan.reason}</Txt>
        <Button label="Ask the coach" icon="message-circle" onPress={() => go.coach()} />
      </View>
    </DawnScroll>
  );
}

function Live({ session, open }: { session: Session; open?: 'rest' | 'pause' }) {
  const { design, reduced, profile, setProfile, history, setActive, save, cues, go, report, stopping, carryOn } = useDawn();
  const topic = useRef<CoachTopic>('open');
  const state = useSession({
    design, reduced, profile, session, history, change: setActive, save, back: go.today,
    openCoach: () => go.coach(topic.current), setUnit: unit => setProfile({ ...profile, unit }),
  });
  const { next, draft, rest, screen, unit } = state;
  const { entries, plan } = session;
  const window = useWindowDimensions();
  const gutter = useGutter();
  const short = window.height < 700;
  const [over, setOver] = useState<Over>();
  const [note, setNote] = useState<{ text: string; count: number; before: Session }>();
  const close = () => setOver(undefined);

  const first = useRef(open);
  useEffect(() => {
    if (first.current === 'rest' && !entries.length) state.confirm();
    if (first.current === 'pause') state.pause();
    first.current = undefined;
    // Only the address that opened this page asks for a state, and only once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // With every set in there is nothing left to log, so the look before saving comes by itself.
  const complete = !next && entries.length > 0;
  const { review } = state;
  useEffect(() => { if (complete && screen === 'workout') review(); }, [complete, screen, review]);

  // Someone who stops because they feel unwell goes straight to saving, wherever they said so.
  useEffect(() => { if (stopping && entries.length && screen !== 'review') review(); }, [entries.length, review, screen, stopping]);

  const showing = screen === 'paused' ? 'pause' : screen === 'review' || complete ? 'review' : rest.status ? 'rest' : 'workout';
  useEffect(() => { report(showing); }, [report, showing]);

  const ask = (about: CoachTopic) => { topic.current = about; close(); state.coach(); };
  const choose = (changed: Session, text: string) => {
    setNote({ text, count: entries.length, before: session });
    state.setEdit(undefined);
    setActive(changed);
    close();
    if (screen === 'paused') state.resume();
  };
  const reopening = useRef(false);
  const changeBack = () => {
    if (!note) return;
    reopening.current = screen === 'review';
    const { pending: _draft, ...record } = note.before;
    state.setEdit(undefined);
    setActive({ ...record, seconds: session.seconds });
    setNote(undefined);
  };
  // Taking back a change that had ended the workout leads to the set it brings back, not to the look before saving.
  const { cancelReview } = state;
  useEffect(() => {
    if (!reopening.current || !next || screen !== 'review') return;
    reopening.current = false;
    cancelReview();
  }, [cancelReview, next, screen]);
  const changed = note && note.count === entries.length ? { text: note.text, undo: changeBack } : undefined;
  const shown = typeof over === 'object' ? plan.moves.find(move => move.id === over.move) : undefined;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.page} testID="workout">
      <Top state={state} back={screen === 'review' && !complete && !stopping ? state.cancelReview : state.leave} />
      {showing !== 'review' && (
        <View style={{ paddingHorizontal: gutter }}><SetPath plan={plan} entries={entries} onMove={move => setOver({ move })} /></View>
      )}
      {showing === 'review' ? <Review state={state} session={session} note={changed} calm={stopping} goBack={() => { carryOn(); state.cancelReview(); }} />
        : showing === 'pause' ? (
          <Pause session={session} seconds={state.elapsed()} short={short} resume={state.resume} leave={state.leave} help={setOver} coach={() => ask('open')} />
        ) : showing === 'rest' ? <Rest state={state} session={session} note={changed} short={short} covered={!!over} main={cues[next?.move.id ?? '']} preview={move => setOver({ move })} />
          : next && draft && (
            <Log key={`${next.move.id}-${entries.length}`} state={state} set={next} draft={draft} session={session} history={history} main={cues[next.move.id]} short={short} covered={!!over}
              note={changed} type={setOver} wheel={() => setOver('wheel')} ask={() => ask('open')} />
          )}
      {over === 'unwell' && <Unwell sets={entries.length} close={close} stop={() => { close(); go.stop(); }} coach={() => ask('unwell')} />}
      {over === 'not-working' && next && draft && (
        <NotWorking move={next.move} number={next.number} draft={draft} session={session} profile={profile} unit={unit} close={close} coach={() => ask('not-working')} choose={choose} />
      )}
      {shown && <MoveSheet move={shown} session={session} profile={profile} unit={unit} main={cues[shown.id]} draft={shown.id === next?.move.id ? draft : undefined} close={close} choose={choose} />}
      {draft && (over === 'reps' || over === 'kg') && <TypeNumber field={over} draft={draft} unit={unit} close={close} update={state.setEdit} />}
      {draft && over === 'wheel' && (
        <WeightWheel theme={theme} unit={unit} kg={draft.kg} onCancel={close} onType={() => setOver('kg')} onDone={kg => { state.setEdit({ ...draft, kg }); close(); }} />
      )}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  empty: { gap: d.gap.lg, padding: d.gap.page },
});
