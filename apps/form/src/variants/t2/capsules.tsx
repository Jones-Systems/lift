// The chart in Performance Lab: capsules of light that spring to a new height whenever the question changes. Drag across
// them and the light follows your thumb. The one still filling up is hollow, because its time is not over yet.
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, { runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useApp } from '../lab/app';
import { useDevice } from '../lab/device';
import { compactKg, type Metric, type Point } from '../lab/progress';
import { useReveal } from '../lab/reveal';
import { spring, Txt } from './kit';
import { Pool } from './light';
import { bars, progress } from './progress.tokens';
import { c, move } from './tokens';

export function Capsules({ points, metric, life, selected, onSelect }: { points: readonly Point[]; metric: Metric; life: boolean; selected: number; onSelect: (index: number) => void }) {
  const { reduceMotion } = useApp();
  const { width, short, large } = useDevice();
  const { ref, shown } = useReveal();
  const foot = large ? bars.footLarge : bars.foot;
  const tall = short ? bars.heightShort : bars.height;
  const room = tall - bars.numbers;
  const step = (width - bars.side * 2) / Math.max(1, points.length);
  const fat = Math.max(bars.thinnest, step * (1 - bars.gapShare));
  const max = Math.max(1, ...points.map((p) => p.value));
  const middle = (i: number) => bars.side + step * (i + 0.5);
  const pick = (x: number) => { const next = Math.max(0, Math.min(points.length - 1, Math.floor((x - bars.side) / step))); if (next !== selected) onSelect(next); };
  const scrub = Gesture.Pan().activeOffsetX([-8, 8]).failOffsetY([-12, 12]).onUpdate((event) => { runOnJS(pick)(event.x); });
  const at = useSharedValue(middle(selected));
  const target = middle(selected);
  useEffect(() => { at.value = reduceMotion ? target : withSpring(target, spring('snap')); }, [target, reduceMotion, at]);
  const follow = useAnimatedStyle(() => ({ transform: [{ translateX: at.value }] }));
  const dayWidth = large ? bars.dayWidthLarge : bars.dayWidth;
  const inside = (x: number, w: number) => Math.min(width - w - 6, Math.max(6, x - w / 2));
  const few = points.length <= 8;
  const near = large ? 3 : few ? 1 : 2;
  const numbered = (i: number) => (i === selected ? !large : !large && (few || (i % 3 === 2 && Math.abs(i - selected) > 1)));
  const dated = (i: number) => i !== selected && Math.abs(i - selected) > near - (few ? 0 : 1) && (large ? i === 0 || i === points.length - 1 : few ? i % 2 === 1 : i % 3 === 1);
  const text = (value: number) => (metric === 'kg' ? compactKg(value) : life ? `${Math.round(value / 60)} hr` : String(value));
  return (
    <View ref={ref} style={[progress.chart, { height: tall + foot }]} testID="t2-chart">
      <Reanimated.View pointerEvents="none" style={[progress.glow, { left: -bars.glow / 2, top: tall - bars.glow * 0.72 }, follow]}><Pool size={bars.glow} strength={0.26} /></Reanimated.View>
      {points.map((p, i) => {
        const h = p.value <= 0 ? 0 : Math.max(fat, (p.value / max) * room);
        return (
          <Capsule key={i} left={middle(i) - fat / 2} width={fat} tall={tall} height={h} beads={p.snack > 0 && !life ? Math.max(1, Math.round(p.snack / 2)) : 0} order={i} shown={shown} on={i === selected} hollow={p.current && !life}
            number={numbered(i) ? text(p.value) : null} />
        );
      })}
      {points.map((p, i) => (dated(i) ? <View key={p.key} pointerEvents="none" style={[progress.day, { left: inside(middle(i), dayWidth), width: dayWidth, top: tall + 6, height: foot - 8 }]}><Txt kind="axis" tone={c.soft} numberOfLines={1}>{p.label}</Txt></View> : null))}
      <View pointerEvents="none" style={[progress.chip, { left: inside(middle(selected), dayWidth + 6), width: dayWidth + 6, top: tall + 6, height: foot - 8, borderRadius: foot / 2 }]} />
      <View pointerEvents="none" style={[progress.day, { left: inside(middle(selected), dayWidth + 6), width: dayWidth + 6, top: tall + 6, height: foot - 8 }]}><Txt kind="axisOn" tone={c.onLime} numberOfLines={1}>{points[selected]?.label}</Txt></View>
      <GestureDetector gesture={scrub}>
        <View style={[progress.hit, { left: 0, width }]}>
          {points.map((p, i) => (
            <Pressable key={p.key} testID={`t2-point-${i}`} accessibilityRole="button" accessibilityState={{ selected: i === selected }} onPress={() => onSelect(i)}
              accessibilityLabel={`${p.long}, ${metric === 'kg' ? `${Math.round(p.value)} kilograms` : `${p.value} minutes${p.snack ? `, ${p.snack} of them snacks` : ''}`}`}
              style={[progress.hit, { left: bars.side + step * i, width: step }]} />
          ))}
        </View>
      </GestureDetector>
    </View>
  );
}

function Capsule({ left, width, tall, height, beads, order, shown, on, hollow, number }: { left: number; width: number; tall: number; height: number; beads: number; order: number; shown: boolean; on: boolean; hollow: boolean; number: string | null }) {
  const { reduceMotion } = useApp();
  const h = useSharedValue(reduceMotion ? height : 0);
  useEffect(() => { if (shown) h.value = reduceMotion ? height : withDelay(order * move.stagger * 0.6, withSpring(height, spring('swing'))); }, [shown, reduceMotion, height, order, h]);
  // The light slides up inside its own lane, so its round ends stay round at every height.
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: tall - h.value }] }));
  const color = on ? bars.on : bars.rest;
  const bead = Math.min(bars.bead, width - 6);
  return (
    <>
      <View pointerEvents="none" style={[progress.lane, { left, width, top: 0, height: tall, borderBottomLeftRadius: width / 2, borderBottomRightRadius: width / 2 }]}>
        <Reanimated.View style={[progress.fill, { height: tall, borderTopLeftRadius: width / 2, borderTopRightRadius: width / 2, backgroundColor: hollow ? bars.now : color }, rise]}>
          {Array.from({ length: Math.min(beads, 4) }, (_, i) => <View key={i} style={{ width: bead, height: bead, borderRadius: bead / 2, backgroundColor: on || hollow ? bars.snack : bars.snackRest }} />)}
        </Reanimated.View>
      </View>
      {hollow ? <Outline left={left} width={width} tall={tall} height={h} on={on} /> : null}
      {number ? <Reanimated.View pointerEvents="none" style={[progress.number, { left: left + width / 2 - bars.numberWidth / 2, width: bars.numberWidth }, rise]}><Txt kind={on ? 'smallStrong' : 'small'} tone={on ? c.ink : c.soft} numberOfLines={1}>{number}</Txt></Reanimated.View> : null}
    </>
  );
}
function Outline({ left, width, tall, height, on }: { left: number; width: number; tall: number; height: { value: number }; on: boolean }) {
  const edge = useAnimatedStyle(() => ({ top: tall - height.value, height: height.value }));
  return <Reanimated.View pointerEvents="none" style={[progress.lane, progress.now, { left, width, borderRadius: width / 2, borderColor: on ? bars.on : bars.rest }, edge]} />;
}
