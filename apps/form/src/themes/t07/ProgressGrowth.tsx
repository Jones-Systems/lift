// How far each movement's weight has come: a ribbon as thick as the load, from the first weight to today's.
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { HistoryEntry } from '../core/history';
import { useInView } from '../core/inview';
import { EXERCISES, loadText, numberText, type ExerciseId } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { Glyph, MoveBall, springOf, Txt, useCalm } from './kit';
import { useRoom } from './ProgressChart';
import { growth } from './ProgressMath';
import { c, hueOf, sp, time } from './tokens';

const APath = Reanimated.createAnimatedComponent(Path);
const THICK = sp[36];
const HEAD = sp[60];
/** How far the ball rolls to its place. */
const AWAY = sp[44];

export function Growth({ history, order }: { history: readonly HistoryEntry[]; order: readonly ExerciseId[] }) {
  const rows = useMemo(() => order.flatMap((id) => { const grown = growth(history, id); return grown ? [{ id, ...grown }] : []; }), [history, order]);
  if (!rows.length) return null;
  const up = rows.every((row) => row.latest >= row.first);
  return (
    <View style={s.section}>
      <View>
        <Txt role="heading" header>{up ? 'Stronger than you started' : 'How your weights have moved'}</Txt>
        <Txt role="body" color={c.soft}>{`Your heaviest set in ${rows[0].since}, and now.`}</Txt>
      </View>
      <View style={s.rows}>{rows.map((row) => <Grown key={row.id} {...row} />)}</View>
    </View>
  );
}

/** A ribbon as thick as the load. It starts as thin as the first weight all along, then swells as its ball rolls up to size. */
function Grown({ id, first, latest }: { id: ExerciseId; first: number; latest: number }) {
  const { ref, onLayout, seen } = useInView();
  const calm = useCalm();
  const { large } = useThemeText();
  const width = useRoom() + sp[16];
  const tone = hueOf(id);
  const at = useSharedValue(calm ? 1 : 0);
  useEffect(() => { if (seen) at.value = calm ? 1 : withDelay(time.stagger * 2, withSpring(1, springOf('heavy'))); }, [seen, calm, at]);
  const most = Math.max(first, latest);
  const thin = Math.max(sp[8], (THICK * first) / most);
  const thick = Math.max(sp[8], (THICK * latest) / most);
  const end = width - HEAD / 2;
  const small = Math.min(1, first / most);
  const full = latest / most;
  const shape = (p: number) => {
    'worklet';
    const t = Math.max(4, thin + (thick - thin) * p);
    const floor = HEAD - 4;
    const x = end + (Math.min(1, p) - 1) * AWAY;
    return `M${thin / 2} ${floor}A${thin / 2} ${thin / 2} 0 0 1 ${thin / 2} ${floor - thin}C${x * 0.5} ${floor - thin} ${x * 0.5} ${floor - t} ${x} ${floor - t}V${floor}Z`;
  };
  const props = useAnimatedProps(() => ({ d: shape(at.value) }), [thin, thick, end]);
  // The ball grows from the first load's share of the heaviest, always resting on the ribbon's floor.
  const roll = useAnimatedStyle(() => {
    const size = Math.max(0.7, small + (full - small) * at.value);
    return { transform: [{ translateX: (at.value - 1) * AWAY }, { translateY: ((1 - size) * HEAD) / 2 }, { scale: size }, { rotate: `${((at.value - 1) * AWAY) / (HEAD / 2)}rad` }] };
  });
  const each = EXERCISES[id].each ? ' each' : '';
  const loads = first === latest ? `${loadText(id, latest)}, steady` : `${numberText(first)} to ${loadText(id, latest)}`;
  return (
    <View ref={ref} onLayout={onLayout} accessible accessibilityLabel={`${EXERCISES[id].name}: from ${numberText(first)} to ${numberText(latest)} kilograms${each}`}>
      <View style={[s.said, large ? s.saidLarge : null]}><Txt role="strong">{EXERCISES[id].short}</Txt><Txt role="body" color={c.soft}>{loads}</Txt></View>
      <View style={large ? null : s.under}>
        <Svg width={width} height={HEAD}><APath animatedProps={props} d={shape(at.value)} fill={tone.base} /></Svg>
        <Reanimated.View style={[s.puller, roll]}><MoveBall id={id} size={HEAD} /></Reanimated.View>
        {latest > first && !large ? <View style={s.rise} aria-hidden><Glyph name="up" size={18} color={tone.on} weight={4} /></View> : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  section: { paddingHorizontal: sp[24], paddingTop: sp[28], gap: sp[12] },
  rows: { gap: sp[18] },
  said: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp[10] },
  saidLarge: { flexDirection: 'column' },
  under: { marginTop: -sp[24] },
  puller: { position: 'absolute', right: 0, top: 0 },
  rise: { position: 'absolute', right: HEAD + sp[8], bottom: sp[12] },
});
