import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { PaperFigure } from '../../features/shared/illustration';
import type { Profile } from '../contract';
import { MotionProvider } from '../../features/shared/motionProvider';
import { PlannedGrip } from '../athlete/PlannedGrip';
import { laneFor, p, Txt, useLarge, useTextScale } from './kit';
import { moveWords, setWords, weightWord, type PaceMove, type Target } from './model';
import { settle, Tap, useStill } from './motion';
import { g } from './plan.tokens';
import { Unroll } from './planUnroll';

type Unit = Profile['unit'];
type Tone = ReturnType<typeof laneFor>;

/** The mark beside a line of help. */
export function Steps({ color, size = g.stage.cue }: { color: string; size?: number }) {
  return <Svg width={size} height={size * 2} viewBox="0 0 10 20"><Circle cx={5} cy={11} r={4} fill={color} /></Svg>;
}

/** A small still figure in the middle of the exercise, so a curl and a hinge look different at a glance. */
export function Pose({ move, size }: { move: PaceMove; size: number }) {
  return (
    <MotionProvider reduceMotion>
      <PlannedGrip move={move}><PaperFigure movement={move.movement} size={size} decorative /></PlannedGrip>
    </MotionProvider>
  );
}

/** Short facts on one line, "3 sets · 8 to 10 reps", that break between facts. The dot before a fact is cut off where a line starts. */
export function Facts({ facts, role = 'detail', color = p.theme.muted }: { facts: readonly string[]; role?: 'detail' | 'body'; color?: string }) {
  const dot = p.space.m * Math.max(1, useTextScale());
  return (
    <View style={s.facts}>
      <View style={[s.factRow, { marginLeft: -dot }]}>
        {facts.map(fact => (
          <View key={fact} style={[s.fact, { paddingLeft: dot }]}>
            <View style={[s.factDot, { width: dot }]}><Txt role={role} color={color}>·</Txt></View>
            <Txt role={role} color={color}>{fact}</Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

export const MoveFacts = ({ move, unit, color }: { move: PaceMove; unit: Unit; color?: string }) => <Facts facts={moveWords(move, unit).split(' · ')} color={color} />;

/** The figure on the lane's round end. It makes way when the lane opens and the larger one takes over. */
function Cap({ move, tone, away, done }: { move: PaceMove; tone: Tone; away: SharedValue<number>; done?: boolean }) {
  const motion = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - away.value * 1.5), transform: [{ scale: 1 - away.value * 0.25 }, { translateY: away.value * 14 }],
  }));
  return (
    <Animated.View style={[s.cap, { backgroundColor: tone.fill }, motion]} pointerEvents="none">
      <Pose move={move} size={g.lane.figure} />
      {done && <View style={s.tick}><Icon name="check" size={g.lane.mark} color={p.theme.paper} /></View>}
    </Animated.View>
  );
}

/** One set as a step. More reps make a slightly taller step, so an exercise reads as a small climb. */
function SetStep({ set, index, least, tone, unit }: { set: Target; index: number; least: number; tone: Tone; unit: Unit }) {
  const scale = Math.max(1, useTextScale());
  return (
    <View accessible accessibilityLabel={`Set ${index + 1}. ${setWords(set, unit)}`}
      style={[s.step, { minWidth: g.set.wide * scale, minHeight: (g.set.base + Math.min(g.set.most, set.reps - least) * g.set.rise) * scale }]}>
      <Txt role="small" color={tone.deep}>{`Set ${index + 1}`}</Txt>
      <Txt role="lead">{`${set.reps} ${set.reps === 1 ? 'rep' : 'reps'}`}</Txt>
      <Txt role="small">{weightWord(set.kg, unit)}</Txt>
    </View>
  );
}

function SetSteps({ move, tone, unit }: { move: PaceMove; tone: Tone; unit: Unit }) {
  const least = Math.min(...move.targets.map(set => set.reps));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.steps} contentContainerStyle={s.stepRow}>
      {move.targets.map((set, i) => <SetStep key={i} set={set} index={i} least={least} tone={tone} unit={unit} />)}
    </ScrollView>
  );
}

/** The moving figure on a disc of its own colour. Figures that lie down fill only the lower part of their square. */
export function Stage({ move, tone, size, moving = true }: { move: PaceMove; tone: Tone; size: number; moving?: boolean }) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg style={StyleSheet.absoluteFill} width={size} height={size} viewBox="0 0 100 100">
        <Circle cx={50} cy={50} r={46} fill={tone.fill} />
        <Path d="M12.500 62 A39.500 39.500 0 1 1 87.500 62" fill="none" stroke={p.theme.paper} strokeWidth={1.6} strokeLinecap="round" opacity={0.6} />
        <Ellipse cx={50} cy={94} rx={46} ry={5} fill={p.theme.paper} opacity={0.85} />
      </Svg>
      <PlannedGrip move={move}>
        <PaperFigure movement={move.movement} size={size} state={moving ? 'demo' : 'still'} label={`${move.name}, shown by a paper athlete`} />
      </PlannedGrip>
    </View>
  );
}

/** Grows from the size of the lane's round end to its own, as if the small figure had stepped forward. */
function Forward({ children, high }: { children: ReactNode; high: number }) {
  const still = useStill();
  const near = useSharedValue(still ? 1 : 0);
  useEffect(() => { near.value = still ? 1 : withSpring(1, settle); }, [near, still]);
  const motion = useAnimatedStyle(() => {
    const size = g.stage.from + (1 - g.stage.from) * near.value;
    return { transform: [{ translateX: -high * (1 - size) / 2 }, { translateY: -high * (1 - size) / 2 }, { scale: size }] };
  });
  return <Animated.View style={[s.forward, motion]}>{children}</Animated.View>;
}

/** One exercise: a short lane, and everything that rolls out of it. Each lane starts a little further along, like the start of a race on a bend. */
export function MoveLane({ move, index, unit, open, toggle, swap, rowRef, onTall, done, children }: {
  move: PaceMove; index: number; unit: Unit; open: boolean; toggle(): void; swap(): void; done?: boolean;
  /** `onTall` gives the full height of the opened lane as soon as it is known. */
  rowRef?: RefObject<View | null>; onTall?(height: number): void; children?: ReactNode;
}) {
  const tone = laneFor(move);
  const large = useLarge();
  const scale = Math.max(1, useTextScale());
  const still = useStill();
  const [inner, setInner] = useState(0);
  const top = useRef<number>(g.lane.high);
  const stage = large ? Math.min(g.stage.most, inner) : Math.min(g.stage.most, inner * g.stage.share);
  const away = useSharedValue(open ? 1 : 0);
  useEffect(() => { away.value = still ? Number(open) : withSpring(Number(open), settle); }, [away, open, still]);
  const words = useAnimatedStyle(() => ({ transform: [{ translateX: -(g.lane.cap - p.space.s) * away.value }] }));
  return (
    <View ref={rowRef} collapsable={false} style={[s.lane, { marginLeft: Math.min(g.lane.most, index) * g.lane.step, backgroundColor: tone.bed }]}>
      <View pointerEvents="none" style={[s.past, { backgroundColor: tone.bed }]} />
      <View onLayout={event => { top.current = event.nativeEvent.layout.height; }}>
        <Tap testID={`plan-move-${move.id}`} label={`${move.name}. ${moveWords(move, unit)}${done ? '. Done today' : ''}`} hint={open ? 'Closes the details' : 'Shows how to do it and every set'}
          state={{ expanded: open }} feel="selection" give={0.985} onPress={toggle} style={s.row}>
          <Cap move={move} tone={tone} away={away} done={done} />
          <Animated.View style={[s.words, words]}>
            <Txt role="lead">{move.name}</Txt>
            <MoveFacts move={move} unit={unit} color={tone.deep} />
          </Animated.View>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={p.size.icon} color={tone.deep} />
        </Tap>
      </View>
      <Unroll open={open} roll={tone.fill} onTall={high => onTall?.(top.current + high)}>
        <View style={s.panel}>
          <View style={[s.how, large && s.stack]} onLayout={event => setInner(event.nativeEvent.layout.width)}>
            {inner > 0 && <Forward high={stage}><Stage move={move} tone={tone} size={stage} /></Forward>}
            <View style={large ? s.gap : s.cues}>
              {(move.cues ?? [move.cue]).slice(0, 3).map(cue => (
                <View key={cue} style={s.cue}><Steps color={tone.deep} size={g.stage.cue * scale} /><Txt role="detail" style={s.fill}>{cue}</Txt></View>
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
    </View>
  );
}

const s = StyleSheet.create({
  lane: { borderTopLeftRadius: g.lane.corner, borderBottomLeftRadius: g.lane.corner, marginRight: -p.space.l, paddingRight: g.lane.tail },
  // The lane carries on past the page, so it never comes loose from the edge while it settles.
  past: { position: 'absolute', top: 0, bottom: 0, right: -g.lane.bleed, width: g.lane.bleed + g.lane.tail },
  row: { minHeight: g.lane.high, flexDirection: 'row', alignItems: 'center', gap: p.space.s, paddingLeft: p.space.xs + p.space.xxs, paddingVertical: p.space.s },
  cap: { width: g.lane.cap, height: g.lane.cap, borderRadius: g.lane.cap / 2, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: g.lane.pop },
  tick: {
    position: 'absolute', right: -p.space.xs, bottom: -p.space.xxs, width: g.lane.tick, height: g.lane.tick, borderRadius: g.lane.tick / 2,
    backgroundColor: p.theme.ink, alignItems: 'center', justifyContent: 'center',
  },
  words: { flex: 1 },
  facts: { overflow: 'hidden' },
  factRow: { flexDirection: 'row', flexWrap: 'wrap' },
  fact: { flexShrink: 1 },
  factDot: { position: 'absolute', left: 0, alignItems: 'center' },
  panel: { paddingBottom: p.space.ml, gap: p.space.m },
  how: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, marginLeft: p.space.m },
  stack: { flexDirection: 'column', alignItems: 'stretch' },
  forward: { alignSelf: 'flex-start' },
  cues: { flex: 1, gap: p.space.s },
  gap: { gap: p.space.s },
  cue: { flexDirection: 'row', gap: p.space.s },
  fill: { flex: 1 },
  steps: { flexGrow: 0, marginRight: -g.lane.tail },
  stepRow: { gap: p.space.s, paddingLeft: p.space.m, paddingRight: p.space.xl, alignItems: 'flex-end' },
  step: {
    backgroundColor: p.theme.paper, borderRadius: p.radius.m, paddingHorizontal: p.space.sm, paddingVertical: p.space.s,
    alignItems: 'center', justifyContent: 'center',
  },
  after: { paddingLeft: p.space.m, flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
  swap: {
    flexShrink: 1, minHeight: p.size.touch, borderRadius: p.radius.xl, backgroundColor: p.theme.card, paddingHorizontal: p.space.ml, paddingVertical: p.space.s,
    flexDirection: 'row', alignItems: 'center', gap: p.space.s,
  },
});
