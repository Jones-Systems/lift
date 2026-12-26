import { useEffect, useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { PaperFigure, type FigureMovement } from '../../features/shared/illustration';
import type { Profile } from '../contract';
import { experience, goals } from '../intake/model';
import { p, Txt, useLarge } from './kit';
import { Lane, run, settle, useStill } from './motion';
import { smooth } from './planWeek';
import { Strider, strideLength } from './recapStrider';
import { u } from './setup.tokens';
import { Chosen, Group, Pick, Room, type Setup, type Size } from './setupParts';

/* ---------- what matters most ---------- */

/** Something that belongs to each aim: picking things up, lifting overhead, turning up again, and a steady stance. */
const does: Record<Profile['goal'], FigureMovement> = { everyday: 'hinge', strength: 'overhead', consistency: 'squat', balance: 'split' };

function Stop({ goal, size, checked }: { goal: Profile['goal']; size: number; checked: boolean }) {
  const still = useStill();
  const on = useSharedValue(checked ? 1 : 0);
  useEffect(() => { on.value = still ? Number(checked) : withSpring(Number(checked), settle); }, [checked, on, still]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: u.bend.rest + on.value * (1 - u.bend.rest) }] }));
  return (
    <Animated.View style={[s.disc, { width: size, height: size, borderRadius: size, backgroundColor: checked ? p.color.sun : p.color.skyBed }, grow]}>
      <PaperFigure decorative movement={does[goal]} size={size * 0.88} state={checked ? 'demo' : 'still'} />
      {checked && <View style={s.tick}><Chosen on /></View>}
    </Animated.View>
  );
}

/** Four aims round one long bend of track. The lane runs as far as the one that is chosen. */
export function GoalBend({ profile, plan, update }: Setup) {
  const large = useLarge();
  const chosen = goals.findIndex(goal => goal.value === profile.goal);
  const draw = ({ width, height }: Size) => {
    const row = Math.min(u.bend.row, height / goals.length);
    const size = Math.min(u.bend.most, width * u.bend.disc, row * 0.94);
    const top = (height - row * goals.length) / 2;
    // The first and last stops sit further in, so the four of them follow the bend.
    const inset = (i: number) => u.bend.edge + (Math.abs(i - 1.5) > 1 ? width * u.bend.bow : 0);
    const spots = goals.map((_, i) => ({ x: inset(i) + size / 2, y: top + row * (i + 0.5) }));
    const whole = smooth(spots);
    return (
      <>
        <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Lane d={whole.d} length={whole.length} width={u.bend.lane} color={p.color.sky} bed={p.color.skyBed} share={chosen / (goals.length - 1)} duration={u.time.lane} />
        </Svg>
        {goals.map((goal, i) => {
          const checked = i === chosen;
          return (
            <Pick key={goal.value} label={goal.title} checked={checked} choose={() => update({ goal: goal.value })} testID={`intake-goal-${goal.value}`} give={0.985}
              style={[s.row, { top: top + row * i, height: row, paddingLeft: inset(i) }]}>
              <Stop goal={goal.value} size={size} checked={checked} />
              <View style={s.name}>
                <Txt role="lead">{goal.title}</Txt>
                {checked && !large && !!plan.total && <Txt role="detail" color={p.theme.muted}>{plan.name}</Txt>}
              </View>
            </Pick>
          );
        })}
      </>
    );
  };
  return <Group label="Focus" style={s.fill}><Room least={u.bend.least}>{draw}</Room></Group>;
}

/* ---------- where someone is starting ---------- */

const details: Record<Profile['experience'], string> = {
  new: 'I’m learning the exercises.', returning: 'I’ve taken some time away.', regular: 'I already have a routine.',
};

/** Three points up a gently rising lane. The athlete walks to the one that is chosen. */
export function RisingLane({ profile, update }: Setup) {
  const large = useLarge();
  const chosen = experience.findIndex(item => item.value === profile.experience);
  const options = experience.map((item, i) => {
    const checked = i === chosen;
    return { ...item, checked, label: `${item.title}, ${details[item.value]}`, detail: details[item.value], choose: () => update({ experience: item.value }), id: `intake-experience-${item.value}` };
  });
  const stop = (option: typeof options[number]) => (
    <View style={[s.stop, { backgroundColor: option.checked ? p.color.sun : p.theme.paper, borderColor: option.checked ? p.color.sun : p.color.sky }]}>
      {option.checked && <Icon name="check" size={p.size.icon} color={p.theme.ink} />}
    </View>
  );
  if (large) return (
    <Group label="Experience" style={s.list}>
      {options.map(option => (
        <Pick key={option.value} label={option.label} checked={option.checked} choose={option.choose} testID={option.id} style={s.option}>
          {stop(option)}
          <View style={s.name}><Txt role="strong">{option.title}</Txt><Txt role="detail" color={p.theme.muted}>{option.detail}</Txt></View>
        </Pick>
      ))}
    </Group>
  );
  return (
    <Group label="Experience" style={s.fill}>
      <Room least={u.rise.least}>
        {size => <Hill {...size} chosen={chosen}>
          {(x, y) => options.map((option, i) => (
            <Pick key={option.value} label={option.label} checked={option.checked} choose={option.choose} testID={option.id}
              style={[s.point, { width: size.width / 3 - p.space.xs, left: x(i) - size.width / 6 + p.space.xxs, top: y(i) - u.rise.stop / 2 }]}>
              {stop(option)}
              <View>
                <Txt role="strong" center>{option.title}</Txt>
                <Txt role="small" center color={p.theme.muted}>{option.detail}</Txt>
              </View>
            </Pick>
          ))}
        </Hill>}
      </Room>
    </Group>
  );
}

function Hill({ width, height, chosen, children }: Size & { chosen: number; children(x: (i: number) => number, y: (i: number) => number): ReactNode }) {
  const still = useStill();
  const h = u.rise;
  const figure = Math.min(h.most, Math.max(h.small, Math.min(width * h.figure, (height - h.words) * 0.66)));
  const climb = Math.max(48, Math.min(width * h.climb, height - h.words - figure * 0.96));
  const total = figure * 0.96 + climb + h.words;
  const base = (height - total) / 2 + figure * 0.96 + climb;
  // The same gentle curve places the lane, the stops and the walker.
  const level = (t: number) => { 'worklet'; const k = (t - h.at[0]) / (h.at[2] - h.at[0]); return base - climb * (k + 0.04 * Math.sin(k * Math.PI * 2)); };
  const lane = smooth(Array.from({ length: 15 }, (_, i) => { const t = -0.1 + i * 1.2 / 14; return { x: t * width, y: level(t) }; }));
  const at = useSharedValue<number>(h.at[chosen]);
  const phase = useSharedValue(0); const pace = useSharedValue(0); const cheer = useSharedValue(0); const hop = useSharedValue(0);
  const drive = useMemo(() => ({ phase, pace, cheer, hop }), [phase, pace, cheer, hop]);
  const facing = useSharedValue(1);
  useEffect(() => {
    const to = h.at[chosen];
    const far = Math.abs(to - at.value);
    if (still || far < 0.01) { at.value = to; return; }
    const steps = Math.max(1, Math.round(far * width / (figure * strideLength.stroll)));
    const time = 380 + steps * 360;
    facing.value = to > at.value ? 1 : -1;
    pace.value = withSequence(withTiming(1, run(140)), withTiming(1, run(time - 320)), withTiming(0, run(240)));
    phase.value = withTiming(Math.round(phase.value) + steps, run(time));
    at.value = withTiming(to, run(time), done => { if (done) facing.value = 1; });
    return () => { [at, phase, pace, hop].forEach(cancelAnimation); };
  }, [at, chosen, facing, figure, h, hop, pace, phase, still, width]);
  const walk = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * width - figure / 2 }, { translateY: level(at.value) - figure * 0.94 - h.stop * 0.3 }, { scaleX: facing.value }] }));
  const sun = width * h.sun;
  return (
    <>
      <Svg width={width} height={height} style={[StyleSheet.absoluteFill, s.spill]} pointerEvents="none">
        <Circle cx={width * 0.5} cy={base - climb * 0.5 - figure * 0.5} r={sun} fill={p.color.sunBed} />
        <Lane d={lane.d} length={lane.length} width={h.lane} color={p.color.sky} bed={p.color.skyBed} share={(h.at[chosen] + 0.1) / 1.2} duration={900} cap="butt" />
      </Svg>
      {children(i => h.at[i] * width, i => level(h.at[i]))}
      <Animated.View pointerEvents="none" style={[s.walker, walk]}><Strider size={figure} gait="stroll" drive={drive} /></Animated.View>
    </>
  );
}

const s = StyleSheet.create({
  fill: { flexGrow: 1 },
  spill: { overflow: 'visible' },
  row: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: p.space.ml, paddingRight: p.space.l },
  disc: { alignItems: 'center', justifyContent: 'center' },
  tick: { position: 'absolute', right: -p.space.xs, bottom: 0 },
  name: { flex: 1 },
  walker: { position: 'absolute', left: 0, top: 0 },
  point: { position: 'absolute', alignItems: 'center', gap: p.space.s, minHeight: p.size.touch },
  stop: { width: u.rise.stop, height: u.rise.stop, borderRadius: u.rise.stop, borderWidth: u.progress.rim, alignItems: 'center', justifyContent: 'center' },
  list: { gap: p.space.ml, flexGrow: 1, justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: p.size.big },
});
