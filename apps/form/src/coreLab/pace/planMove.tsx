import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { PaperFigure } from '../../features/shared/illustration';
import type { Profile } from '../contract';
import { MotionProvider } from '../../features/shared/motionProvider';
import { PlannedGrip } from '../athlete/PlannedGrip';
import { laneOf, p, Txt, useLarge, useTextScale } from './kit';
import { moveWords, setWords, weightWord, type PaceMove, type Target } from './model';
import { settle, Stride, Tap, useStill } from './motion';
import { g } from './plan.tokens';
import { Unroll } from './planUnroll';

type Unit = Profile['unit'];
type Tone = ReturnType<typeof laneOf>;

/** Two small shoe prints, used as the mark beside a line of help. */
export function Steps({ color, size = g.stage.cue }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size * 1.2} viewBox="0 0 20 24">
      <Path d="M3 10C2 5 4 2 6.500 2S11 5 9.500 10C9 12 4 12 3 10ZM4 13.500h5c.5 3-.8 5-2.500 5S3.500 16.500 4 13.500Z" fill={color} />
      <Path d="M11.500 13C10.500 8 12.500 5 15 5s4.500 3 3 8c-.5 2-5.500 2-6.500 0ZM12.500 16.500h5c.5 3-.8 5-2.500 5s-3-2-2.500-5Z" fill={color} />
    </Svg>
  );
}

/** A small still figure in the middle of the exercise, so a curl and a hinge look different at a glance. */
export function Pose({ move, size }: { move: PaceMove; size: number }) {
  return (
    <MotionProvider reduceMotion>
      <PlannedGrip move={move}><PaperFigure movement={move.movement} size={size} decorative /></PlannedGrip>
    </MotionProvider>
  );
}

/** Keeps "8 to 10 reps" together when a line has to break. */
export const unbroken = (words: string) => words.split(' · ').map(part => part.replace(/ /g, '\u00a0')).join('\u00a0· ');

/** One exercise lane. Lanes start a little further along each time, like runners on a bend, and run off the page unless `whole`. */
export function LaneShell({ index, children, rowRef, whole }: { index: number; children: ReactNode; rowRef?: RefObject<View | null>; whole?: boolean }) {
  const tone = laneOf(index);
  return (
    <View ref={rowRef} collapsable={false} style={[s.lane, { marginLeft: index * g.lane.step, backgroundColor: tone.bed }, whole && s.wholeLane]}>
      {!whole && <View pointerEvents="none" style={[s.past, { backgroundColor: tone.bed }]} />}
      {children}
    </View>
  );
}

/** The figure at the head of a lane. It steps aside when the lane opens and the larger one takes over. */
export function LaneFigure({ move, away }: { move: PaceMove; away: boolean }) {
  const still = useStill();
  const gone = useSharedValue(away ? 1 : 0);
  useEffect(() => { gone.value = still ? (away ? 1 : 0) : withSpring(away ? 1 : 0, settle); }, [away, gone, still]);
  const motion = useAnimatedStyle(() => ({
    width: Math.max(0, g.lane.slot * (1 - gone.value)), opacity: Math.max(0, 1 - gone.value * 1.6),
    transform: [{ translateY: gone.value * 18 }, { scale: 1 - gone.value * 0.4 }],
  }));
  return (
    <Animated.View style={[s.figure, motion]} pointerEvents="none">
      <Pose move={move} size={g.lane.figure} />
    </Animated.View>
  );
}

/** One set as a step. More reps make a slightly taller step, so an exercise reads as a small climb. */
export function SetStep({ set, index, least, tone, unit, children }: {
  set: Target; index: number; least: number; tone: Tone; unit: Unit; children?: ReactNode;
}) {
  const scale = Math.max(1, useTextScale());
  return (
    <View accessible accessibilityLabel={`Set ${index + 1}. ${setWords(set, unit)}`}
      style={[s.step, { minWidth: g.set.wide * scale, minHeight: (g.set.base + Math.min(g.set.most, set.reps - least) * g.set.rise) * scale }]}>
      <Txt role="small" color={tone.deep}>{`Set ${index + 1}`}</Txt>
      <Txt role="lead">{`${set.reps} ${set.reps === 1 ? 'rep' : 'reps'}`}</Txt>
      <Txt role="small">{weightWord(set.kg, unit)}</Txt>
      {children}
    </View>
  );
}

export function SetSteps({ move, tone, unit }: { move: PaceMove; tone: Tone; unit: Unit }) {
  const least = Math.min(...move.targets.map(set => set.reps));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.steps} contentContainerStyle={s.stepRow}>
      <View pointerEvents="none" style={[s.thread, { backgroundColor: tone.fill }]} />
      {move.targets.map((set, i) => (
        <Stride key={i} index={i + 1} from="right" far={40}>
          <SetStep set={set} index={i} least={least} tone={tone} unit={unit} />
        </Stride>
      ))}
    </ScrollView>
  );
}

/** The moving figure on a bend of its own lane. Figures that lie down fill only the lower part of their square. */
export function Stage({ move, tone, size, moving = true }: { move: PaceMove; tone: Tone; size: number; moving?: boolean }) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg style={StyleSheet.absoluteFill} width={size} height={size} viewBox="0 0 100 100">
        <Circle cx={50} cy={50} r={46} fill={tone.fill} />
        <Path d="M14 74 V48 A36 36 0 0 1 86 48 V74M24 84 V48 A26 26 0 0 1 76 48 V84" fill="none" stroke={p.theme.paper} strokeWidth={2} strokeLinecap="round" opacity={0.65} />
        <Ellipse cx={50} cy={94} rx={46} ry={5} fill={p.theme.paper} opacity={0.85} />
      </Svg>
      <PlannedGrip move={move}>
        <PaperFigure movement={move.movement} size={size} state={moving ? 'demo' : 'still'} label={`${move.name}, shown by a paper athlete`} />
      </PlannedGrip>
    </View>
  );
}

/** The short row and everything that rolls out of it. */
export function MoveLane({ move, index, unit, open, toggle, swap, rowRef, onTall, children }: {
  move: PaceMove; index: number; unit: Unit; open: boolean; toggle(): void; swap(): void;
  rowRef?: RefObject<View | null>; onTall?(height: number): void; children?: ReactNode;
}) {
  const tone = laneOf(index);
  const large = useLarge();
  const [inner, setInner] = useState(0);
  const stage = large ? Math.min(g.stage.most, inner) : Math.min(g.stage.most, inner * g.stage.share);
  return (
    <LaneShell index={index} rowRef={rowRef}>
      <Tap testID={`plan-move-${move.id}`} label={`${move.name}. ${moveWords(move, unit)}`} hint={open ? 'Closes the details' : 'Shows how to do it and every set'}
        state={{ expanded: open }} feel="selection" give={0.985} onPress={toggle} style={s.row}>
        <LaneFigure move={move} away={open} />
        <View style={s.words}>
          <Txt role="lead">{move.name}</Txt>
          <Txt role="detail" color={tone.deep}>{unbroken(moveWords(move, unit))}</Txt>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={p.size.icon} color={tone.deep} />
      </Tap>
      <Unroll open={open} roll={tone.fill} onTall={onTall}>
        <View style={s.panel}>
          <View style={[s.how, large && s.stack]} onLayout={event => setInner(event.nativeEvent.layout.width)}>
            {inner > 0 && <Stage move={move} tone={tone} size={stage} />}
            <View style={s.cues}>
              {(move.cues ?? [move.cue]).slice(0, 3).map(cue => (
                <View key={cue} style={s.cue}><View style={s.print}><Steps color={tone.deep} /></View><Txt role="detail" style={s.fill}>{cue}</Txt></View>
              ))}
            </View>
          </View>
          <SetSteps move={move} tone={tone} unit={unit} />
          <View style={s.after}>
            <Tap testID={`plan-swap-${move.id}`} label={`Swap ${move.name} for another exercise`} onPress={swap} style={s.swap}>
              <Icon name="repeat" size={p.size.iconS} color={p.theme.ink} />
              <Txt role="strong">Swap this exercise</Txt>
            </Tap>
            {children}
          </View>
        </View>
      </Unroll>
    </LaneShell>
  );
}

const s = StyleSheet.create({
  lane: { borderTopLeftRadius: g.lane.corner, borderBottomLeftRadius: g.lane.corner, marginRight: -p.space.l, paddingRight: g.lane.tail },
  // The lane carries on past the page, so it never comes loose from the edge while it settles.
  past: { position: 'absolute', top: 0, bottom: 0, right: -g.lane.bleed, width: g.lane.bleed + g.lane.tail },
  wholeLane: { marginRight: 0, paddingRight: p.space.l, borderRadius: g.lane.corner },
  row: { minHeight: g.lane.high, flexDirection: 'row', alignItems: 'center', gap: p.space.s, paddingLeft: p.space.sm, paddingVertical: p.space.s },
  figure: { height: g.lane.figure, marginTop: -g.lane.pop - p.space.s, marginBottom: -p.space.s, alignItems: 'center' },
  words: { flex: 1, paddingLeft: p.space.xs },
  panel: { paddingBottom: p.space.ml, gap: p.space.m },
  how: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, marginLeft: p.space.m },
  stack: { flexDirection: 'column', alignItems: 'stretch' },
  cues: { flex: 1, gap: p.space.s },
  cue: { flexDirection: 'row', gap: p.space.s },
  print: { paddingTop: p.space.xxs },
  fill: { flex: 1 },
  steps: { flexGrow: 0, marginRight: -g.lane.tail },
  stepRow: { gap: p.space.s, paddingLeft: p.space.m, paddingRight: p.space.xl, alignItems: 'flex-end' },
  thread: { position: 'absolute', left: 0, right: p.space.ml, borderRadius: p.radius.pill, bottom: p.space.l, height: g.set.thread },
  step: {
    backgroundColor: p.theme.paper, borderRadius: p.radius.m, paddingHorizontal: p.space.sm, paddingVertical: p.space.s,
    alignItems: 'center', justifyContent: 'center',
  },
  after: { paddingLeft: p.space.m, flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
  swap: {
    minHeight: p.size.touch, borderRadius: p.radius.xl, backgroundColor: p.theme.card, paddingHorizontal: p.space.ml, paddingVertical: p.space.s,
    flexDirection: 'row', alignItems: 'center', gap: p.space.s,
  },
});
