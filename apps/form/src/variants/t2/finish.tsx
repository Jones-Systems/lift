// The finish: the ring closes, its light runs round once, the figure jumps with both arms up and leaves its own positions
// fanned out behind it like one long photograph. Then it all stands still, and stays.
import { memo, useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useApp } from '../lab/app';
import { AREAS, type Area, type PlanItem } from '../lab/data';
import { useDevice } from '../lab/device';
import { totalsOf, weekdayOf, whole, type Entry } from '../lab/progress';
import { cheerPose, Exposed, Figure, Stand } from './figure';
import { areaTone, finish as f, finishRoom, show } from './finish.tokens';
import { Give, Primary, Roll, spring, Swing, Txt } from './kit';
import { Beads, Comet, FloorLight, RingArcs, useRingPlan } from './ring';
import { ring } from './ring.tokens';
import { c } from './tokens';

const NEVER = { reduceMotion: ReduceMotion.Never } as const;
const FAN = [-5, 5, -4, 4, -3, 3, -2, 2, -1, 1] as const;

const NTH = ['', '', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'] as const;
/** One warm sentence made only from what was recorded. */
export function warmly(entry: Entry, history: readonly Entry[]): string {
  const before = history.find((e) => e.kind === 'workout' && e.id !== entry.id && e.title === entry.title);
  const week = totalsOf(history.filter((e) => e.ago <= 2)).workouts;
  const more = before ? Math.round(entry.kg - before.kg) : 0;
  const nth = NTH[week];
  if (before && more > 0) return `That’s ${whole(more)} kg more than ${weekdayOf(before.ago) === 'Mon' ? 'on Monday' : `your last ${entry.title.toLowerCase()}`}.${nth ? ` Your ${nth} workout this week.` : ''}`;
  if (before && entry.kg > 0 && more === 0) return `The same weight as last time, steady and strong.${nth ? ` Your ${nth} workout this week.` : ''}`;
  return nth ? `Your ${nth} workout this week. Time well spent.` : 'Your first workout this week. A good start.';
}

export function Finish({ entry }: { entry: Entry }) {
  const { state, act, reduceMotion } = useApp();
  const { width, height, top, bottom, short, large } = useDevice();
  const items = useMemo<PlanItem[]>(() => entry.moves.map((m, i) => ({ key: `${m.move}-${i}`, move: m.move, sets: m.sets })), [entry]);
  const spare = height - top - bottom - finishRoom.title - (short ? finishRoom.belowShort : finishRoom.below) - finishRoom.foot;
  const size = large ? finishRoom.min : Math.round(Math.max(finishRoom.min, Math.min(finishRoom.max, width - 40, spare)));
  const plan = useRingPlan(items, size, short);
  const order = useMemo(() => new Map(plan.arcs.map((arc, i) => [`${arc.item}:${arc.set}`, i])), [plan]);
  const last = plan.arcs.length;

  // How far the closing has come, one arc at a time; numbers and jump follow on their own beats.
  const [closed, setClosed] = useState(reduceMotion ? last : 0);
  const [rolled, setRolled] = useState(reduceMotion);
  const [jumped, setJumped] = useState(reduceMotion);
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (reduceMotion) { setClosed(last); setRolled(true); setJumped(true); return undefined; }
    const timers = [
      setTimeout(() => setClosed(last), show.close), setTimeout(() => setRolled(true), show.numbers), setTimeout(() => setBeat(1), show.light), setTimeout(() => setJumped(true), show.jump),
    ];
    return () => timers.forEach(clearTimeout);
  }, [reduceMotion, last]);

  const body = size * 0.72;
  const up = useSharedValue(0);
  const fan = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) { fan.value = 1; return; }
    if (!jumped) return;
    up.value = withSequence(withTiming(1, { duration: 250, easing: Easing.out(Easing.quad), ...NEVER }), withSpring(0, { stiffness: 260, damping: 13, mass: 1, ...NEVER }));
    fan.value = withTiming(1, { duration: show.fanMs, easing: Easing.out(Easing.cubic), ...NEVER });
  }, [jumped, reduceMotion, up, fan]);
  const jump = useAnimatedStyle(() => ({ transform: [{ translateY: -up.value * body * show.height }] }));

  const kg = whole(entry.kg);
  const weighed = entry.kg > 0;
  // Same number of digits from the first frame, so the line never changes width while it rolls.
  const zero = (text: string) => (rolled ? text : text.replace(/\d/g, '0').replace('0', text[0]));
  const minutes = String(entry.minutes);
  return (
    <View style={[f.screen, { height: height - top }]} testID="t2-finished">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={f.body}>
        {short || large ? null : <View style={f.spacer} />}
        <View style={f.title}><Txt kind="heading" tone={c.lime} center accessibilityRole="header">{entry.title}, done</Txt></View>
        <View style={[f.stage, { width, height: size }]} accessible accessibilityRole="image" accessibilityLabel="Your ring is closed, and the figure is cheering with both arms up.">
          <View style={[f.layer, { width: size, height: size }]}><FloorLight size={size} id="t2done" /></View>
          {FAN.map((step) => <FanImage key={step} step={step} p={fan} size={body} />)}
          <View style={{ width: size, height: size }}>
            <RingArcs plan={plan} reduceMotion={reduceMotion} width={short ? ring.arcShort : ring.arc} lookOf={(item, set) => ((order.get(`${item}:${set}`) ?? 0) < closed ? 'done' : 'todo')} delayOf={(item, set) => (order.get(`${item}:${set}`) ?? 0) * show.closeEach} />
            <Beads plan={plan} items={items} current={-1} isDone={() => closed > 0} short={short} weightOf={(i) => items[i].sets[0].kg > 0} label={() => ''} />
            <Comet plan={plan} beat={beat} from={0} reduceMotion={reduceMotion} ms={show.lightMs} />
          </View>
          <Bezel size={size} go={jumped} />
          <Reanimated.View style={[f.layer, jump]}>
            {jumped ? <Figure move="plank" size={body} mode="celebrate" /> : <Stand size={body} />}
          </Reanimated.View>
        </View>
        <View style={f.numbers}>
          <View style={f.big}>
            <Roll value={zero(weighed ? kg : minutes)} kind={large ? 'huge' : 'mega'} label={weighed ? `${kg} kilograms lifted` : `${minutes} minutes`} />
            <Txt kind="heading" tone={c.peach} aria-hidden>{weighed ? 'kg' : 'minutes'}</Txt>
          </View>
          <View style={f.facts}>
            {weighed ? <Fact value={zero(minutes)} spoken={minutes} unit={entry.minutes === 1 ? 'minute' : 'minutes'} /> : null}
            <Fact value={zero(String(entry.sets))} spoken={String(entry.sets)} unit={entry.sets === 1 ? 'set' : 'sets'} />
            {weighed ? null : <Txt kind="heading" tone={c.soft}>all bodyweight</Txt>}
          </View>
        </View>
        {weighed && !short && !large ? <Shares entry={entry} go={rolled} /> : null}
        <Swing from="below" order={4} style={f.words}><Txt kind={short || large ? 'body' : 'strong'} center>{warmly(entry, state.history)}</Txt></Swing>
        <View style={f.spacer} />
      </ScrollView>
      <View style={[f.foot, { paddingBottom: bottom + 6 }]}>
        <Primary label="See it in your history" testID="t2-see-history" onPress={() => act({ type: 'close-finish', to: 'history' })} />
        <Give label="Done" testID="t2-finish-done" onPress={() => act({ type: 'close-finish', to: 'today' })} style={f.doneBtn}><Txt kind="strong">Done</Txt></Give>
      </View>
    </View>
  );
}
/** Where the weight went: one capsule per area, as long as its share. */
function Shares({ entry, go }: { entry: Entry; go: boolean }) {
  const areas = AREAS.filter((area) => entry.byArea[area] > 0);
  return (
    <View style={f.shares}>
      {areas.map((area, i) => <Share key={area} area={area} kg={entry.byArea[area]} order={i} go={go} />)}
    </View>
  );
}
function Share({ area, kg, order, go }: { area: Area; kg: number; order: number; go: boolean }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { if (go) p.value = reduceMotion ? 1 : withDelay(order * 110, withSpring(1, spring('swing'))); }, [go, reduceMotion, order, p]);
  const grow = useAnimatedStyle(() => ({ width: `${Math.min(100, Math.max(12, p.value * 100))}%` }));
  return (
    <View accessible accessibilityLabel={`${area}, ${whole(kg)} kilograms`} style={[f.share, { flexGrow: kg, flexBasis: 0, flexShrink: 1 }]}>
      <Reanimated.View style={[f.shareBar, { backgroundColor: areaTone[area] }, grow]} />
      <View style={f.shareText}><Txt kind="smallStrong">{area}</Txt><Txt kind="small" tone={c.soft}>{whole(kg)} kg</Txt></View>
    </View>
  );
}
function Fact({ value, spoken, unit }: { value: string; spoken: string; unit: string }) {
  return <View style={f.fact}><Roll value={value} kind="number" label={`${spoken} ${unit}`} /><Txt kind="strong" tone={c.soft} aria-hidden>{unit}</Txt></View>;
}

/** The arms on their way up, one position per step outward: the farther out, the earlier in the movement. */
const FanImage = memo(function FanImage({ step, p, size }: { step: number; p: SharedValue<number>; size: number }) {
  const far = Math.abs(step);
  const solved = useMemo(() => cheerPose(1 - far * 0.19), [far]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value * 1.6) * show.fanOpacity[far - 1], transform: [{ translateX: step * p.value * size * show.spread }, { translateY: far * size * 0.004 }] }));
  return <Reanimated.View pointerEvents="none" style={[f.layer, style]}><Exposed solved={solved} size={size} color={show.fanTone[far - 1]} /></Reanimated.View>;
});

/** Fine marks of light beside the ring, like the edge of a good watch. They light outward from the middle, once, and stay. */
function Bezel({ size, go }: { size: number; go: boolean }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { if (go) p.value = reduceMotion ? 1 : withDelay(show.bezel - show.jump, withTiming(1, { duration: show.bezelMs, easing: Easing.out(Easing.quad), ...NEVER })); }, [go, reduceMotion, p]);
  return <>{Array.from({ length: show.ticks * 2 }, (_, i) => <Tick key={i} i={i} size={size} p={p} />)}</>;
}
function Tick({ i, size, p }: { i: number; size: number; p: SharedValue<number> }) {
  const side = i % 2 ? Math.PI : 0;
  const step = Math.floor(i / 2) - (show.ticks - 1) / 2;
  const far = Math.abs(step) / ((show.ticks - 1) / 2);
  const angle = side + step * show.tickStep;
  const reach = size * show.tickReach;
  const long = step % 4 === 0 ? show.tickLong : show.tickShort;
  const style = useAnimatedStyle(() => {
    const lit = Math.max(0, Math.min(1, p.value * 2 - far));
    return {
      opacity: lit * (1 - far * 0.75),
      transform: [{ translateX: Math.cos(angle) * reach }, { translateY: Math.sin(angle) * reach }, { rotate: `${angle}rad` }, { scaleX: 0.3 + lit * 0.7 }],
    };
  });
  return <Reanimated.View pointerEvents="none" style={[f.tick, { width: long }, style]} />;
}
