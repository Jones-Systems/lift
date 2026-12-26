// The top line of the workout: leave it running, the time so far, and pause.
import { StyleSheet, View } from 'react-native';
import { clock, plural } from '../session/catalog';
import { elapsedSeconds, type Session } from '../session/model';
import { useNow, type Act } from '../session/useSession';
import { G } from './tokens';
import { RoundButton, Txt } from './ui';
import { useTrackRoom } from './workout-track';
import { TONE, W, type Tone } from './workout.tokens';

/** "12 minutes and 5 seconds", for a screen reader. */
export const spokenTime = (seconds: number) => `${plural(Math.floor(seconds / 60), 'minute')} and ${plural(seconds % 60, 'second')}`;

export function WorkoutBar({ session, act, tone = 'white' }: { session: Session; act: Act; tone?: Tone }) {
  const { gutter } = useTrackRoom();
  const paint = TONE[tone];
  return (
    <View style={[s.bar, { paddingHorizontal: gutter }]}>
      <RoundButton icon="chevron-left" label="Back to Today, and keep the workout running" fill={paint.fill} color={paint.onFill} onPress={() => act({ type: 'go', to: 'today' })} />
      <Timer session={session} color={paint.ink} />
      <RoundButton icon="pause" label="Pause or get help" fill={paint.fill} color={paint.onFill} onPress={() => act({ type: 'pause', now: Date.now() })} />
    </View>
  );
}

function Timer({ session, color }: { session: Session; color: string }) {
  const seconds = elapsedSeconds(session, useNow(session.runningFrom !== null, 500));
  return <Txt as="heading" tabular color={color} accessibilityRole="timer" accessibilityLabel={`${spokenTime(seconds)} so far`}>{clock(seconds)}</Txt>;
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: W.bar, gap: G.m3 },
});
