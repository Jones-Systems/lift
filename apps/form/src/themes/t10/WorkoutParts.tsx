// Pieces every part of the workout shares: the pinned bar with one big action between back and forward, and the three steps.
import type { ReactNode } from 'react';
import { ScrollView, Text, View, type TextStyle } from 'react-native';
import { Circle, Defs, RadialGradient, Stop, Svg } from 'react-native-svg';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { EXERCISES, type SetPlan } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { logKey, mmss, sessionSteps, setText, type Action, type Session } from '../t09t10core/store';
import { Btn, Figure, Halo, Icon, RoundBtn, Txt, useBreath, useScale10, useSvgId, type IconName } from './kit';
import { dissolve, g, k, size10 } from './kit.tokens';
import { live, tint, w } from './Workout.tokens';

/** Said aloud and never seen, for changes that sighted people get from light and movement. */
export function Spoken({ children }: { children: string }) {
  return <View style={w.spoken}><Txt live>{children}</Txt></View>;
}

/** Neighbours of the set on screen, for stepping back and forth. */
export function neighbours(session: Session) {
  const steps = sessionSteps(session);
  const here = steps.findIndex((step) => step.ex === session.ex && step.set === session.set);
  return { before: steps[here - 1] ?? null, after: steps[here + 1] ?? null };
}
export const setName = (session: Session, step: { ex: number; set: number }) => `${EXERCISES[session.items[step.ex].exerciseId].name}, set ${step.set + 1}`;

export type Way = { label: string; onPress: () => void } | null;
export type Bar = { label: string; onPress: () => void; back?: Way; on?: Way; icon?: IconName; a11y?: string; glowing?: boolean; testID?: string };
/**
 * What the one big button does right now. The bar itself stays put while sets, rest and pause change above it, so focus never
 * jumps. `log` is passed in because it also sends the pulse.
 */
export function barFor(session: Session, act: (action: Action) => void, log: () => void): Bar {
  const { last } = session;
  const { before, after } = neighbours(session);
  const toLast: Way = last && { label: `Back to ${setName(session, last)}`, onPress: () => act({ type: 'goto', ex: last.ex, set: last.set }) };
  if (session.pausedAt !== null) return { label: 'Keep going', icon: 'play', testID: 't10-resume', onPress: () => act({ type: 'resume', now: Date.now() }) };
  if (session.phase === 'done') return { label: 'Finish workout', icon: 'circle-check', glowing: true, testID: 't10-finish', back: toLast, onPress: () => act({ type: 'finish', now: Date.now() }) };
  const on: Way = after && { label: `On to ${setName(session, after)}`, onPress: () => act({ type: 'step', delta: 1 }) };
  if (session.phase === 'rest') return { label: 'I’m ready', a11y: `I’m ready for ${setName(session, session)}`, testID: 't10-ready', back: toLast, on, onPress: () => act({ type: 'rest-done' }) };
  const entry = session.items[session.ex];
  const logged = logKey(entry, session.set) in session.log;
  return {
    label: logged ? 'Save change' : 'Log set', a11y: `${logged ? 'Save change to' : 'Log'} set ${session.set + 1}: ${setText(EXERCISES[entry.exerciseId], session.draft)}`, glowing: true, testID: 't10-log', on, onPress: log,
    back: before && { label: `Back to ${setName(session, before)}`, onPress: () => act({ type: 'step', delta: -1 }) },
  };
}
/** The bar pinned at the bottom. `back` and `on` step between sets; leave them undefined for a single wide action. */
export function StepBar({ label, onPress, back, on, icon, a11y, glowing, onHeight, testID }: Bar & { onHeight: (height: number) => void }) {
  const { bottom, compact } = useStage();
  const side = compact ? size10.target : live.stepButton;
  return (
    <View onLayout={(event) => onHeight(event.nativeEvent.layout.height)} style={[k.gutter, w.bar, { paddingTop: compact ? 4 : 8, paddingBottom: bottom + (compact ? 4 : 10) }]}>
      {back === undefined ? null : <RoundBtn icon="chevron-left" size={side} label={back?.label ?? 'No earlier set'} disabled={!back} tint={tint.side} onPress={() => back?.onPress()} testID="t10-back-set" />}
      <View style={w.barMain}>
        {glowing ? <Glow /> : null}
        <Btn label={label} a11y={a11y} icon={icon} onPress={onPress} testID={testID} style={[w.logBtn, { minHeight: compact ? live.logCompact : live.log }]} />
      </View>
      {on === undefined ? null : <RoundBtn icon="chevron-right" size={side} label={on?.label ?? 'No later set'} disabled={!on} tint={tint.side} onPress={() => on?.onPress()} testID="t10-next-set" />}
    </View>
  );
}

/** The one breathing thing while you train: light gathering behind the Log button. */
function Glow() {
  const breath = useBreath(true, 4600);
  const style = useAnimatedStyle(() => ({ opacity: 0.25 + breath.value * 0.75, transform: [{ scaleX: 0.94 + breath.value * 0.08 }] }));
  return <Reanimated.View pointerEvents="none" style={[w.logGlow, style]} />;
}

/** A ball of light: white where it is hottest, its own colour at the rim. Holds an icon or a number. */
export function Ball({ size, color, children }: { size: number; color: string; children?: ReactNode }) {
  const id = useSvgId();
  return (
    <View style={[w.moon, { width: size, height: size, borderRadius: size / 2, boxShadow: `0 0 ${Math.round(size * 0.5)}px ${color}59` }]}>
      <View pointerEvents="none" style={k.cover}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs><RadialGradient id={id} cx="0.38" cy="0.32" r="0.72"><Stop offset="0" stopColor={g.white} /><Stop offset="0.5" stopColor={color} /><Stop offset="1" stopColor={color} stopOpacity={0.84} /></RadialGradient></Defs>
          <Circle cx={50} cy={50} r={50} fill={`url(#${id})`} />
        </Svg>
      </View>
      <View>{children}</View>
    </View>
  );
}

/** "9:04" with digits that hold still as they change and a colon that sits close. */
export function Clock({ seconds, size, color = g.ink }: { seconds: number; size?: number; color?: string }) {
  const [minutes, rest] = mmss(seconds).split(':');
  const colon: TextStyle = { fontVariant: ['proportional-nums'] };
  return (
    <Txt role={size ? 'giant' : 'heading'} color={color} style={[w.digits, size ? { fontSize: size, lineHeight: size * 1.08, letterSpacing: -size * 0.03 } : null]}>
      {minutes}<Text style={colon}>:</Text>{rest}
    </Txt>
  );
}

/** Fills the space between the journey and the bar. Fixed when everything fits, scrolling when text is large. */
export function Room({ children, scroll }: { children: ReactNode; scroll: boolean }) {
  if (!scroll) return <View style={[k.fill, k.gutter]}>{children}</View>;
  return <ScrollView style={[k.fill, dissolve(0, 0)]} showsVerticalScrollIndicator={false} contentContainerStyle={[k.gutter, w.roomLarge]}>{children}</ScrollView>;
}

/** How to do a move, opened from the set screen. */
export function HowTo({ exerciseId, sets }: { exerciseId: string; sets?: readonly SetPlan[] }) {
  const exercise = EXERCISES[exerciseId];
  const { of } = useScale10();
  const orb = live.stepOrb * Math.min(1.5, of('strong'));
  return (
    <View style={w.steps}>
      <View style={w.sheetFigure}>
        <View pointerEvents="none" style={k.absolute}><Halo size={live.sheetFigure * 1.2} color={g.violetDeep} opacity={0.5} /></View>
        <Figure exerciseId={exerciseId} size={live.sheetFigure} />
        <View style={w.hintSide}><Icon name="chevrons-left-right" size={size10.iconSmall} color={g.soft} /><Txt role="label" color={g.soft}>Drag to turn</Txt></View>
      </View>
      {exercise.steps.map((step, index) => (
        <View key={step} style={w.step}>
          <Ball size={orb} color={g.mint}><Txt role="strong" color={tint.onMint}>{index + 1}</Txt></Ball>
          <View style={k.fill}><Txt>{step}</Txt></View>
        </View>
      ))}
      <Txt color={g.soft}>Feel it in: {exercise.feel.toLowerCase()}</Txt>
      {sets ? (
        <View style={w.sets}>
          <Txt role="heading" heading>Your sets</Txt>
          {sets.map((set, index) => (
            <View key={index} style={w.setRow}><View style={w.setDot} /><Txt role="strong">Set {index + 1}</Txt><View style={k.fill}><Txt color={g.soft}>{setText(exercise, set)}</Txt></View></View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
