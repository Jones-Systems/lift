// The days with nothing left to plan: one that is done, shown with every set, and one for resting.
import { useEffect } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import type { HistoryEntry, HistoryItem } from '../core/history';
import { EXERCISES, loadText, repsText, SNACKS } from '../core/library';
import { doneOn } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { Glyph, MoveBall, Mover, Splash, springOf, Squash, Swing, Txt, useCalm } from './kit';
import { SHOULDER } from './PlanPage';
import { ballShare } from './PlanSets';
import { c, hue as hues, hueOf, radius, sp, time, type Hue } from './tokens';

export const REST: Hue = hues.sky;

/* ---------------- done ---------------- */

export function DoneBands({ entry, end }: { entry: HistoryEntry; end: React.ReactNode }) {
  return (
    <View style={s.stack}>
      {entry.items.map((item, n) => <Swing key={`${item.exerciseId}-${n}`} from="below" order={n} distance={sp[60]}><DoneBand item={item} order={n} /></Swing>)}
      <View style={s.end}>{end}</View>
    </View>
  );
}

function DoneBand({ item, order }: { item: HistoryItem; order: number }) {
  const hue = hueOf(item.exerciseId);
  const { name } = EXERCISES[item.exerciseId];
  const heaviest = Math.max(...item.sets.map((set) => set.kg));
  const said = item.sets.map((set) => `${repsText(item.exerciseId, set.reps)}, ${loadText(item.exerciseId, set.kg)}`).join('; ');
  return (
    <View style={[s.band, { backgroundColor: hue.base }]} accessible accessibilityLabel={`${name}, ${item.sets.length} ${item.sets.length === 1 ? 'set' : 'sets'} done: ${said}`}>
      <Mover id={item.exerciseId} hue={hue} size={sp[80]} floor={false} fit />
      <View style={s.bandWords}>
        <Txt role="heading" color={hue.on}>{name}</Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.doneSets}>
          {item.sets.map((set, n) => <DoneSet key={n} order={order + n} reps={set.reps} load={set.kg > 0 ? loadText(item.exerciseId, set.kg) : 'bodyweight'} size={Math.round(sp[48] * ballShare(set.kg, heaviest))} hue={hue} />)}
        </ScrollView>
      </View>
    </View>
  );
}

/** A finished set drops into its place. */
function DoneSet({ order, reps, load, size, hue }: { order: number; reps: number; load: string; size: number; hue: Hue }) {
  const calm = useCalm();
  const drop = useSharedValue(calm ? 0 : -sp[44]);
  useEffect(() => { drop.value = calm ? 0 : withDelay(order * time.stagger, withSpring(0, springOf('bounce'))); }, [calm, drop, order]);
  const land = useAnimatedStyle(() => ({ transform: [{ translateY: drop.value }, { scaleY: 1 - Math.max(0, drop.value) * 0.03 }] }));
  return (
    <View style={s.doneSet}>
      <Reanimated.View style={[s.doneBall, { minWidth: Math.max(size, sp[36]), minHeight: Math.max(size, sp[36]), backgroundColor: hue.on }, land]}>
        <Txt role="strong" color={hue.base}>{String(reps)}</Txt>
      </Reanimated.View>
      <Txt role="small" color={hue.on}>{load}</Txt>
    </View>
  );
}

/* ---------------- rest ---------------- */

/** Two large quiet circles that rise behind the words, once. */
export function RestSun() {
  const across = Math.min(useWindowDimensions().width, 402);
  return (
    <View pointerEvents="none" aria-hidden style={s.sky}>
      {([[1.05, REST.tint], [0.62, REST.wash]] as const).map(([part, color], n) => <Disc key={color} size={across * 0.8 * part} color={color} order={n} />)}
    </View>
  );
}
function Disc({ size, color, order }: { size: number; color: string; order: number }) {
  const calm = useCalm();
  const up = useSharedValue(calm ? 0 : size * 0.35);
  useEffect(() => { up.value = calm ? 0 : withDelay(order * time.stagger * 2, withSpring(0, springOf('heavy'))); }, [calm, up, order]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: up.value }] }));
  return <Reanimated.View style={[s.disc, { width: size, height: size, borderRadius: size / 2, right: -size * 0.36, bottom: -size / 2 }, { backgroundColor: color }, rise]} />;
}

/** One exercise snack for a quiet day. Logging always counts for today, so it says so on any other day. */
export function RestSnack({ app, day }: { app: FormApp; day: number }) {
  const { large } = useThemeText();
  const snack = SNACKS[Math.abs(day) % SNACKS.length];
  const tone = hueOf(snack.exerciseId);
  const times = doneOn(app.state, 0).filter((entry) => entry.title === snack.name).length;
  return (
    <View style={s.snack}>
      <Txt role="heading" header>{`Got ${snack.minutes} minutes now?`}</Txt>
      <Squash label={`${snack.name}, ${snack.minutes} minutes. ${snack.line}${times ? ' Done today.' : ''}`} hint="Adds it to today" onPress={() => app.act({ type: 'snack', snack })}
        style={[s.bite, large && s.biteLarge, { backgroundColor: tone.wash }]}>
        <View><MoveBall id={snack.exerciseId} size={sp[96]} playing /><Splash beat={times} color={tone.base} size={sp[96]} /></View>
        <View style={s.grow}>
          <Txt role="lead">{snack.name}</Txt>
          <Txt role="body" color={tone.deep}>{times ? 'Done, and counted for today.' : snack.line}</Txt>
          {times ? null : <View style={s.mark}><Glyph name="check" size={18} color={tone.deep} weight={3.6} /><Txt role="smallStrong" color={tone.deep}>{`Mark done, ${snack.minutes} min`}</Txt></View>}
        </View>
        {times ? <View style={[s.tick, { backgroundColor: tone.base }]}><Glyph name="check" size={24} color={tone.on} weight={3.6} /></View> : null}
      </Squash>
    </View>
  );
}

const s = StyleSheet.create({
  mark: { flexDirection: 'row', alignItems: 'center', gap: sp[6], alignSelf: 'flex-start', minHeight: sp[32], paddingHorizontal: sp[12], marginTop: sp[6], borderRadius: radius.pill, backgroundColor: c.white },
  grow: { flexGrow: 1, flexShrink: 1 },
  stack: { overflow: 'hidden' },
  end: { backgroundColor: c.paper, borderTopLeftRadius: SHOULDER, borderTopRightRadius: SHOULDER },
  band: {
    flexDirection: 'row', alignItems: 'center', gap: sp[14], paddingLeft: sp[20], paddingTop: sp[14], paddingBottom: SHOULDER + sp[14], marginBottom: -SHOULDER,
    borderTopLeftRadius: SHOULDER, borderTopRightRadius: SHOULDER,
  },
  bandWords: { flex: 1, gap: sp[8] },
  doneSets: { gap: sp[6], paddingRight: sp[20], alignItems: 'flex-end' },
  doneSet: { alignItems: 'center', gap: sp[4], minWidth: sp[64] },
  doneBall: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  sky: { ...StyleSheet.absoluteFill },
  disc: { position: 'absolute' },
  snack: { paddingHorizontal: sp[24], gap: sp[12] },
  bite: { flexDirection: 'row', alignItems: 'center', gap: sp[14], minHeight: sp[120], padding: sp[12], paddingRight: sp[20], borderRadius: radius.card },
  biteLarge: { flexDirection: 'column', alignItems: 'flex-start' },
  tick: { width: sp[48], height: sp[48], borderRadius: sp[24], alignItems: 'center', justifyContent: 'center' },
});
