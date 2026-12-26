// A workout under way: time, pause and finish on top, the garland under them, then the set, the rest or the tea break.
import { StyleSheet, View } from 'react-native';
import { useDemo, useNow, useRoom } from '../t3t4-core/app';
import { clock, doneCount, elapsedSeconds, restLeft, sessionWorkout, totalSets, type Session } from '../t3t4-core/model';
import { Button, RoundButton, Txt } from './kit';
import { useSheet } from './stage';
import { c, size, sp, type } from './tokens';
import { Garland } from './WorkoutGarland';
import { PauseView } from './WorkoutPause';
import { RestView } from './WorkoutRest';
import { SetView } from './WorkoutSet';
import { StopHere } from './WorkoutSheets';

export function LiveView({ session }: { session: Session }) {
  const { state, act } = useDemo();
  const { open } = useSheet();
  const done = doneCount(session);
  const finish = () => {
    if (done >= totalSets(sessionWorkout(state))) act({ type: 'finish', now: Date.now() });
    else open(done ? 'Finish here?' : 'Not today?', <StopHere />);
  };
  if (session.pausedAt !== null) return <PauseView session={session} onFinish={finish} />;
  return (
    <View style={s.fill}>
      <View style={s.top}>
        <RoundButton icon="pause" label="Pause" onPress={() => act({ type: 'pause', now: Date.now() })} testID="t3-pause" />
        <Elapsed session={session} />
        <Button small tone="quiet" label="Finish" seed={12} onPress={finish} testID="t3-finish" />
      </View>
      <Garland session={session} />
      {session.phase === 'resting' ? <RestView session={session} /> : <SetView session={session} onFinish={finish} />}
    </View>
  );
}
function Elapsed({ session }: { session: Session }) {
  const now = useNow(true, 500);
  const { fontScale } = useRoom();
  const grown = Math.min(type.noteStrong.fontSize * fontScale, sp[28]);
  const seconds = elapsedSeconds(session, now);
  // Looking back at an earlier set keeps the rest running; this says how much is left.
  const rest = session.phase === 'lifting' ? restLeft(session, now) : 0;
  return (
    <View style={s.times}>
      <View accessible accessibilityRole="timer" accessibilityLabel={`Workout time ${clock(seconds)}`}><Txt role="number">{clock(seconds)}</Txt></View>
      {rest ? <Txt role="noteStrong" color={c.leaf} style={{ fontSize: grown, lineHeight: grown + sp[4] }} testID="t3-rest-line">Rest {clock(rest)}{fontScale > 1.3 ? '' : ' left'}</Txt> : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: sp[12], paddingHorizontal: size.gutter, paddingTop: sp[6] },
  times: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp[12] },
});
