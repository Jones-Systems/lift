import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { haptic } from '../../../features/shared/motion';
import { useApp, useTheme, useTight } from '../app';
import type { Section, SectionId } from '../data/state';
import { initialSettings } from '../data/state';
import { Icon } from '../parts/Icon';
import { gradient, shadow } from '../parts/paint';
import { Button, Page, T, Tap } from '../parts/ui';
import { base } from '../theme.tokens';
import { arrange as s, row as shortRow, tallRow } from './arrange.tokens';
import { sections } from './Today';

/** A tiny picture of each section, so the list looks like the page it makes. */
function Thumb({ id }: { id: SectionId }) {
  const { c, shape, composed } = useTheme();
  if (id === 'workout') return <View style={s.thumb}><View style={[s.deep, shape.small, { backgroundColor: composed ? c.onDeepAccent : c.action }]} /></View>;
  if (id === 'calendar') return <View style={s.thumb}>{[0, 1, 2, 3, 4, 5].map(i => <View key={i} style={[s.dot, { backgroundColor: i === 3 ? c.accent : c.chart3 }]} />)}</View>;
  if (id === 'progress') return <View style={[s.thumb, { alignItems: 'flex-end' }]}>{[14, 20, 17, 26, 32].map((height, i) => <View key={i} style={[s.bar, { height, backgroundColor: i === 4 ? c.chart : c.chart2 }]} />)}</View>;
  if (id === 'group') return <View style={s.thumb}><View style={[s.line, { backgroundColor: c.chart3 }]} /></View>;
  return <View style={s.thumb}><Icon name={id === 'coach' ? 'coach' : 'clock'} color={c.accentInk} size={30} /></View>;
}

/** Today, taken apart: lift a section and set it down where it belongs. */
export function Arrange() {
  const { state: { settings }, send, back, calm } = useApp();
  const { composed } = useTheme();
  const tight = useTight(), row = tight ? tallRow : shortRow;
  const shown = settings.arrangement.filter(x => x.shown), away = settings.arrangement.filter(x => !x.shown);
  const [held, hold] = useState<SectionId | null>(null);
  const place = useSharedValue<Record<string, number>>({});
  const save = (next: Section[]) => send({ type: 'arrange', sections: next });
  const key = shown.map(x => x.id).join();
  useEffect(() => { place.value = Object.fromEntries(shown.map((x, i) => [x.id, i])); }, [key]);
  const settle = (order: SectionId[]) => save([...order.map(id => ({ id, shown: true })), ...away]);
  const step = (id: SectionId, by: number) => {
    const order = shown.map(x => x.id), from = order.indexOf(id), to = from + by;
    if (to < 0 || to >= order.length) return;
    order.splice(to, 0, ...order.splice(from, 1));
    settle(order);
    AccessibilityInfo.announceForAccessibility?.(`${sections[id].name}, now ${to + 1} of ${order.length}`);
  };
  const same = JSON.stringify(settings.arrangement) === JSON.stringify(initialSettings.arrangement);
  return <Page back title="Arrange" footer={<Button label="Done" onPress={back} />}>
    <T role="title" accessibilityRole="header">Your page, your order</T>
    <T tone="soft" style={s.intro}>Lift a section by its handle, or use the arrows. Today is set this way in every version.</T>
    <View style={[s.list, { height: shown.length * row }]}>
      {shown.map((x, i) => <Strip key={x.id} id={x.id} at={i} count={shown.length} place={place} row={row} tight={tight} held={held === x.id} calm={calm}
        onHold={hold} onDrop={order => { hold(null); settle(order); }} step={step}
        hide={() => save([...shown.filter(y => y.id !== x.id), { id: x.id, shown: false }, ...away])} />)}
    </View>
    {!!away.length && <>
      <T role={composed ? 'heading' : 'subheading'} style={s.awayTitle} accessibilityRole="header">Put away</T>
      <View style={s.awayList}>{away.map(x => <PutAway key={x.id} id={x.id} show={() => save([...shown, { id: x.id, shown: true }, ...away.filter(y => y.id !== x.id)])} />)}</View>
    </>}
    {!same && <Button kind="quiet" icon="undo" label="Set it the original way" onPress={() => save(initialSettings.arrangement)} style={s.awayTitle} />}
  </Page>;
}
function PutAway({ id, show }: { id: SectionId; show: () => void }) {
  const { c, shape } = useTheme();
  return <Tap label={'Show ' + sections[id].name} onPress={show} style={[s.away, shape.small, { backgroundColor: c.sunk }]}>
    <T role="label" style={base.grow}>{sections[id].name}</T><Icon name="plus" color={c.accentInk} /><T role="label" tone="accentInk">Show</T>
  </Tap>;
}

function Strip({ id, at, count, place, row, tight, held, calm, onHold, onDrop, step, hide }: {
  id: SectionId; at: number; count: number; row: number; tight: boolean; place: SharedValue<Record<string, number>>; held: boolean; calm: boolean;
  onHold: (id: SectionId) => void; onDrop: (order: SectionId[]) => void; step: (id: SectionId, by: number) => void; hide: () => void;
}) {
  const { c, composed, shape, shadow: lift, motion } = useTheme();
  const top = useSharedValue(at * row), start = useSharedValue(0), up = useSharedValue(0);
  const slide = { duration: calm ? 0 : motion.settle * 0.7, easing: Easing.bezier(0.3, 0.7, 0.2, 1), reduceMotion: ReduceMotion.Never };
  const live = useRef(false);
  useEffect(() => { if (!live.current) top.value = withTiming(at * row, slide); }, [at, row]);
  const grab = (on: boolean) => { live.current = on; if (on) { haptic('selection'); onHold(id); } };
  const drop = (map: Record<string, number>) => { live.current = false; onDrop((Object.keys(map) as SectionId[]).sort((a, b) => map[a] - map[b])); };
  const pan = Gesture.Pan().minDistance(0)
    .onStart(() => { start.value = top.value; up.value = withTiming(1, { duration: 140 }); runOnJS(grab)(true); })
    .onUpdate(e => {
      top.value = Math.max(-10, Math.min((count - 1) * row + 10, start.value + e.translationY));
      const now = place.value, from = now[id], to = Math.max(0, Math.min(count - 1, Math.round(top.value / row)));
      if (to === from) return;
      const next: Record<string, number> = {};
      for (const k in now) next[k] = k === id ? to : from < to && now[k] > from && now[k] <= to ? now[k] - 1 : from > to && now[k] >= to && now[k] < from ? now[k] + 1 : now[k];
      place.value = next;
    })
    .onFinalize(() => {
      up.value = withTiming(0, { duration: 200 });
      top.value = withTiming((place.value[id] ?? at) * row, { duration: 220 });
      runOnJS(drop)(place.value);
    });
  const other = useSharedValue(at);
  const style = useAnimatedStyle(() => {
    const goal = place.value[id] ?? at;
    // Neighbours glide to make room; the held strip follows the finger exactly.
    if (up.value === 0 && goal !== other.value) { other.value = goal; top.value = withTiming(goal * row, slide); }
    else if (goal !== other.value) other.value = goal;
    return { transform: [{ translateY: top.value }, { scale: 1 + 0.025 * up.value }, { rotate: (composed ? -0.6 : 0.8) * up.value + 'deg' }] };
  });
  const deep = id === 'workout' && composed;
  const ink = deep ? c.onDeep : c.ink;
  const handle = <GestureDetector gesture={pan} touchAction="none" userSelect="none">
    <View style={tight ? s.tallHandle : s.handle} testID={'handle-' + id} aria-hidden><Icon name="move" color={deep ? c.onDeepSoft : c.soft} /></View>
  </GestureDetector>;
  const name = <View style={base.grow}><T role="label" color={ink} numberOfLines={2}>{sections[id].name}</T></View>;
  const buttons = <View style={[s.moves, tight && s.right]}>
    <Tap label={'Move ' + sections[id].name + ' up'} disabled={at === 0} onPress={() => step(id, -1)} style={s.step}><Icon name="up" color={ink} /></Tap>
    <Tap label={'Move ' + sections[id].name + ' down'} disabled={at === count - 1} onPress={() => step(id, 1)} style={s.step}><Icon name="down" color={ink} /></Tap>
    {id === 'workout' ? <View style={s.step} /> : <Tap label={'Put away ' + sections[id].name} onPress={hide} style={s.step}><Icon name="hide" color={ink} /></Tap>}
  </View>;
  return <Reanimated.View style={[s.item, tight && s.tall, { zIndex: held ? 5 : 1 }, style]}>
    <View style={[s.strip, tight && s.stackStrip, shape.small, { backgroundColor: deep ? c.deep : c.raised }, deep && gradient(`linear-gradient(100deg, ${c.deepHi}, ${c.deep} 60%, ${c.deepLo})`), shadow(held ? lift.float : lift.raised)]}>
      {tight ? <><View style={s.titleRow}>{handle}{name}</View>{buttons}</> : <>{handle}<Thumb id={id} />{name}{buttons}</>}
    </View>
  </Reanimated.View>;
}
