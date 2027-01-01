// Between two sets. The room breathes at an easy pace, the seconds stand alone, and what comes next is already in view.
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../shared/icons';
import { Person } from './body/Person';
import { useFlow } from './flow';
import { gap, size } from './settings';
import { Button, Txt, Undo, useEnv } from './ui';
import { rowAt, rowText, type Change, type Session } from './workout-model';
import { Arrive, Roll, useFrame, useLeft, type Place, type WorkoutClock } from './workout-parts';
import { HowBody } from './workout-set';
import { dim } from './tokens';

export function RestView({ session, send, clock, inward, onSkip, onPlace, glides }: { glides: boolean; session: Session; send: (c: Change) => void; clock: WorkoutClock; inward: boolean; onSkip: () => void; onPlace: (p: Place) => void }) {
  const { answers } = useFlow(), { calm, big, scale, tone, openSheet } = useEnv(), { height } = useFrame(), insets = useSafeAreaInsets(), small = height < 640, next = session.parts[session.at.part], row = rowAt(session), done = session.from ? session.parts[session.from.part] : null, same = session.from?.part === session.at.part, body = { width: small ? 82 : 124, height: small ? 92 : 156 };
  const logged = done && session.from ? <Arrive y={-10} style={big ? s.loggedBig : s.logged}><View style={big ? null : s.fill} accessibilityLiveRegion="polite"><Txt role="smallStrong">{`Set ${session.from.set + 1} logged`}</Txt><Txt role="small" soft>{rowText(rowAt(session, session.from), done.move, answers.unit)}</Txt></View><Undo testID="on16-workout-undo" onPress={() => send(session.note ? { type: 'undo' } : { type: 'go', to: session.from! })} label={session.note ? 'Undo' : 'Change'} /></Arrive> : null;
  const middle = (
    <Arrive faint delay={70} y={8} style={[s.middle, !big && s.fill]}>
      <Breath inward={inward} />
      <Left clock={clock} small={small} />
      {big ? <Txt role="small" soft align="center">seconds left</Txt> : null}
      <View style={s.quarter}>
        <Quarter label="− 15 s" a11y="15 seconds less" testID="on16-rest-less" onPress={() => clock.setLeft(clock.left - 15)} />{big ? null : <Txt role="small" soft align="center">{small ? 'seconds' : 'seconds left'}</Txt>}<Quarter label="+ 15 s" a11y="15 seconds more" testID="on16-rest-more" onPress={() => clock.setLeft(clock.left + 15)} />
      </View>
    </Arrive>
  );
  const coming = (
    <Pressable testID="on16-rest-how" accessibilityRole="button" accessibilityLabel={`Next, ${next.move.name}, ${rowText(row, next.move, answers.unit)}. Open the how-to`} onPress={() => openSheet({ title: next.move.name, testID: 'how-sheet', body: <HowBody move={next.move} loaded={row.load !== null} /> })} style={({ pressed }) => [s.next, { minHeight: body.height + gap.s16 }, big && s.nextBig, pressed && { opacity: dim.workoutRest.inline.opacity }]}>
      {!glides ? <Person move={next.move.figure} mode={calm ? 'still' : 'play'} at={1} easier={next.move.easier} scene={next.move.scene} load={row.load !== null} tone="paper" person="two" reduceMotion={calm} label={`${next.move.name}, shown by a person`} style={body} /> : <View style={body} />}
      <View style={big ? null : s.fill} testID="on16-rest-next"><Txt role="small">{same ? `Next, set ${session.at.set + 1} of ${next.sets.length}` : 'Next movement'}</Txt><Txt role={small && scale > 1 ? 'strong' : 'heading'}>{next.move.name}</Txt><Txt role="small">{rowText(row, next.move, answers.unit)}</Txt></View>
      {big ? null : <Icon name="info" size={24} color={tone.soft} />}
    </Pressable>
  );
  const actions = <View style={s.actions}><Button kind="soft" icon={big ? undefined : 'arrow-left'} label="Back" onPress={() => send({ type: 'back' })} testID="on16-step-back" /><Button fill label={big ? 'Skip' : 'Skip rest'} a11y="Skip rest" onPress={onSkip} testID="on16-rest-skip" /></View>, pad = { paddingBottom: insets.bottom + gap.s12 };
  if (big) return <View style={s.fill}><ScrollView style={s.fill} contentContainerStyle={s.column} showsVerticalScrollIndicator={false}>{middle}{logged}{coming}</ScrollView><View style={[s.column, s.foot, pad]}>{actions}</View></View>;
  return (
    <View style={[s.fill, s.column, pad]}>
      {logged}{middle}
      <View onLayout={(e) => { const at = e.nativeEvent.layout; onPlace({ x: at.x, y: at.y + (at.height - body.height) / 2, ...body }); }}>{coming}</View>
      {actions}
    </View>
  );
}

function Left({ clock, small }: { clock: WorkoutClock; small: boolean }) {
  const left = useLeft(clock), { scale, big } = useEnv(), k = big ? (small ? 0.4 : 0.56) : small ? (scale > 1 ? 0.48 : 0.62) : left > 99 ? 0.86 : 1.04, fit = Math.min(scale, 1.2) * k;
  return <View accessible accessibilityRole="timer" accessibilityLabel={`${left} seconds of rest left`}><Roll value={Math.round(left / 15)}><Txt role="clock" align="center" testID="on16-rest-left" style={{ fontSize: 148 * fit, lineHeight: 150 * fit }}>{left}</Txt></Roll></View>;
}
function Quarter({ label, a11y, onPress, testID }: { label: string; a11y: string; onPress: () => void; testID: string }) {
  const { tone } = useEnv();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={a11y} onPress={onPress} style={({ pressed }) => [s.quarterButton, { backgroundColor: pressed ? tone.liftOn : tone.lift }]}><Txt role="strong">{label}</Txt></Pressable>;
}
/** The two words change places with the light. With reduced motion one still sentence takes their place. */
function Breath({ inward }: { inward: boolean }) {
  const { calm } = useEnv(), k = useSharedValue(inward ? 1 : 0);
  useEffect(() => { k.value = withTiming(inward ? 1 : 0, { duration: 900 }); }, [inward, k]);
  const a = useAnimatedStyle(() => ({ opacity: Math.max(0, k.value * 2 - 1) })), b = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - k.value * 2) }));
  if (calm) return <Txt soft align="center">Breathe at your own pace</Txt>;
  return <View accessible accessibilityLabel="An easy breath: five seconds in, five seconds out"><Reanimated.View style={a}><Txt role="heading" align="center">Breathe in</Txt></Reanimated.View><Reanimated.View style={[StyleSheet.absoluteFill, b]}><Txt role="heading" align="center">Breathe out</Txt></Reanimated.View></View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 }, column: { paddingHorizontal: size.gutter, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' },
  logged: { flexDirection: 'row', alignItems: 'center', gap: gap.s12, minHeight: size.target }, middle: { justifyContent: 'center', gap: gap.s4 },
  quarter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: gap.s16 }, quarterButton: { minWidth: dim.workoutRest.quarterButton.minWidth, minHeight: size.target, borderRadius: size.target / 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: gap.s12 },
  foot: { paddingTop: gap.s8 }, loggedBig: { alignItems: 'flex-start', marginTop: gap.s16 }, nextBig: { flexDirection: 'column', alignItems: 'flex-start' }, next: { flexDirection: 'row', alignItems: 'center', gap: gap.s16, paddingVertical: gap.s8 }, actions: { flexDirection: 'row', gap: gap.s12, paddingTop: gap.s4 },
});
