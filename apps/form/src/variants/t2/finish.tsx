// The finish: the ring is closed. A light runs round it once and sets the marks beside it as it passes, while the figure
// rises onto the toes and opens its arms. Then it all stands still, and stays.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { useApp } from '../lab/app';
import { AREAS, type Area, type PlanItem } from '../lab/data';
import { useDevice } from '../lab/device';
import { totalsOf, weekdayOf, whole, type Entry } from '../lab/progress';
import { Rise } from './figure';
import { areaTone, finish as f, finishRoom, show } from './finish.tokens';
import { Give, Primary, Roll, Txt } from './kit';
import { Beads, FloorLight, Halo, RingArcs, Round, useRingPlan } from './ring';
import { ring } from './ring.tokens';
import { c } from './tokens';

const NEVER = { reduceMotion: ReduceMotion.Never } as const;

const NTH = ['', '', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'] as const;
/** One warm sentence made only from what was recorded. */
export function warmly(entry: Entry, history: readonly Entry[]): string {
  const before = history.find((e) => e.kind === 'workout' && e.id !== entry.id && e.title === entry.title);
  const week = totalsOf(history.filter((e) => e.ago <= 2)).workouts;
  const more = before ? Math.round(entry.kg - before.kg) : 0;
  const nth = NTH[week];
  if (before && more > 0) return `That’s ${whole(more)} kg more than ${weekdayOf(before.ago) === 'Mon' ? 'on Monday' : `your last ${entry.title.toLowerCase()}`}.${nth ? ` Your ${nth} workout this week.` : ''}`;
  if (before && entry.kg > 0 && more === 0) return `The same weight as last time, and steady.${nth ? ` Your ${nth} workout this week.` : ''}`;
  return nth ? `Your ${nth} workout this week. Time well spent.` : 'Your first workout this week. A good start.';
}

export function Finish({ entry }: { entry: Entry }) {
  const { state, act, reduceMotion } = useApp();
  const { width, height, top, bottom, short, large } = useDevice();
  const items = useMemo<PlanItem[]>(() => entry.moves.map((m, i) => ({ key: `${m.move}-${i}`, move: m.move, sets: m.sets })), [entry]);
  const spare = height - top - bottom - finishRoom.title - (short ? finishRoom.belowShort : finishRoom.below) - finishRoom.foot;
  const size = large ? finishRoom.large : Math.round(Math.max(finishRoom.min, Math.min(finishRoom.max, width - 40, spare)));
  const plan = useRingPlan(items, size, short);
  const kg = whole(entry.kg);
  const words = warmly(entry, state.history);
  const weighed = entry.kg > 0;
  const minutes = String(entry.minutes);

  const [go, setGo] = useState(reduceMotion);
  const turn = useSharedValue(reduceMotion ? 1 : 0);
  const halo = useSharedValue(reduceMotion ? ring.haloRest : 0);
  useEffect(() => {
    if (reduceMotion) { turn.value = 1; halo.value = ring.haloRest; return undefined; }
    turn.value = withDelay(show.light, withTiming(1, { duration: show.lightMs, easing: Easing.inOut(Easing.sin), ...NEVER }));
    halo.value = withDelay(show.light + show.lightMs * 0.94, withSequence(withTiming(1, { duration: 260, ...NEVER }), withTiming(ring.haloRest, { duration: show.haloMs, easing: Easing.out(Easing.quad), ...NEVER })));
    const timer = setTimeout(() => setGo(true), show.light);
    return () => clearTimeout(timer);
  }, [reduceMotion, turn, halo]);
  return (
    <View style={[f.screen, { height: height - top }]} testID="t2-finished">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={f.body}>
        {short || large ? null : <View style={f.spacer} />}
        <View style={f.title}><Txt kind="heading" tone={c.lime} center accessibilityRole="header">{entry.title}, done</Txt></View>
        <View style={[f.stage, { width, height: size }]} accessible accessibilityRole="image" accessibilityLabel="Your ring is closed. The figure stands tall with open arms.">
          <View style={[f.layer, { width: size, height: size }]}><FloorLight size={size} id="t2done" /></View>
          <Bezel size={size} turn={turn} />
          <View style={[f.ringBox, { width: size, height: size }]}>
            <Halo plan={plan} lit={halo} />
            <RingArcs plan={plan} reduceMotion={reduceMotion} width={short ? ring.arcShort : ring.arc} lookOf={closed} />
            <Rise size={size * 0.72} go={go} />
            <Beads plan={plan} items={items} current={-1} isDone={() => true} short={short} weightOf={(i) => items[i].sets[0].kg > 0} label={() => ''} />
            {reduceMotion ? null : <Round plan={plan} turn={turn} />}
          </View>
        </View>
        <Settle>
          <View style={f.big}>
            <Roll value={weighed ? kg : minutes} kind={large ? 'huge' : 'mega'} label={weighed ? `${kg} kilograms lifted` : `${minutes} minutes`} />
            <Txt kind="heading" tone={c.peach} aria-hidden>{weighed ? 'kg' : 'minutes'}</Txt>
          </View>
          <View style={f.facts}>
            {weighed ? <Fact value={minutes} unit={entry.minutes === 1 ? 'minute' : 'minutes'} /> : null}
            <Fact value={String(entry.sets)} unit={entry.sets === 1 ? 'set' : 'sets'} />
            {weighed ? null : <Txt kind="heading" tone={c.soft}>all bodyweight</Txt>}
          </View>
        </Settle>
        {weighed && !short && !large ? <Shares entry={entry} /> : null}
        <View style={f.words}><Txt kind={large ? 'body' : 'smallStrong'} center>{large || width < finishRoom.twoLines ? words : words.replace('. ', '.\n')}</Txt></View>
        <View style={f.spacer} />
      </ScrollView>
      <View style={[f.foot, { paddingBottom: bottom + 6 }]}>
        <Primary label="See it in your history" testID="t2-see-history" onPress={() => act({ type: 'close-finish', to: 'history' })} />
        <Give label="Done" testID="t2-finish-done" onPress={() => act({ type: 'close-finish', to: 'today' })} style={f.doneBtn}><Txt kind="strong">Done</Txt></Give>
      </View>
    </View>
  );
}
const closed = () => 'done' as const;
/** The figures are true from the first moment. They only come to rest, once, without a bounce. */
function Settle({ children }: { children: ReactNode }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { p.value = reduceMotion ? 1 : withTiming(1, { duration: show.settleMs, easing: Easing.out(Easing.cubic), ...NEVER }); }, [reduceMotion, p]);
  const style = useAnimatedStyle(() => ({ opacity: 0.35 + p.value * 0.65, transform: [{ translateY: (1 - p.value) * show.settleBy }] }));
  return <Reanimated.View style={[f.numbers, style]}>{children}</Reanimated.View>;
}
/** Where the weight went: one capsule per area, as long as its share. */
function Shares({ entry }: { entry: Entry }) {
  const areas = AREAS.filter((area) => entry.byArea[area] > 0);
  return (
    <View style={f.shares}>
      {areas.map((area, i) => <Share key={area} area={area} kg={entry.byArea[area]} order={i} />)}
    </View>
  );
}
function Share({ area, kg, order }: { area: Area; kg: number; order: number }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { p.value = reduceMotion ? 1 : withDelay(show.light + order * show.shareEach, withTiming(1, { duration: show.shareMs, easing: Easing.out(Easing.cubic), ...NEVER })); }, [reduceMotion, order, p]);
  const grow = useAnimatedStyle(() => ({ width: `${Math.min(100, Math.max(12, p.value * 100))}%` }));
  return (
    <View accessible accessibilityLabel={`${area}, ${whole(kg)} kilograms`} style={[f.share, { flexGrow: kg, flexBasis: 0, flexShrink: 1 }]}>
      <Reanimated.View style={[f.shareBar, { backgroundColor: areaTone[area] }, grow]} />
      <View style={f.shareText}><Txt kind="smallStrong">{area}</Txt><Txt kind="small" tone={c.soft}>{whole(kg)} kg</Txt></View>
    </View>
  );
}
function Fact({ value, unit }: { value: string; unit: string }) {
  return <View style={f.fact}><Roll value={value} kind="number" label={`${value} ${unit}`} /><Txt kind="strong" tone={c.soft} aria-hidden>{unit}</Txt></View>;
}

/** Fine marks of light beside the ring, like the edge of a good watch. The light sets each one as it passes, and they stay. */
function Bezel({ size, turn }: { size: number; turn: SharedValue<number> }) {
  return <>{Array.from({ length: show.ticks * 2 }, (_, i) => <Tick key={i} i={i} size={size} turn={turn} />)}</>;
}
function Tick({ i, size, turn }: { i: number; size: number; turn: SharedValue<number> }) {
  const side = i % 2 ? Math.PI : 0;
  const step = Math.floor(i / 2) - (show.ticks - 1) / 2;
  const far = Math.abs(step) / ((show.ticks - 1) / 2);
  const angle = side + step * show.tickStep;
  const fromTop = ((angle * 180) / Math.PI + 90 + 360) % 360;
  const reach = size * show.tickReach;
  const long = step % 4 === 0 ? show.tickLong : show.tickShort;
  const calm = 1 - far * 0.7;
  const style = useAnimatedStyle(() => {
    const past = turn.value * 360 - fromTop;
    const lit = Math.max(0, Math.min(1, past / 9));
    const flare = lit * Math.max(0, 1 - past / 38);
    return {
      opacity: lit * (calm + (1 - calm) * flare),
      transform: [{ translateX: Math.cos(angle) * reach }, { translateY: Math.sin(angle) * reach }, { rotate: `${angle}rad` }, { scaleX: 0.4 + lit * 0.6 + flare * 0.5 }],
    };
  });
  return <Reanimated.View pointerEvents="none" style={[f.tick, { width: long }, style]} />;
}
