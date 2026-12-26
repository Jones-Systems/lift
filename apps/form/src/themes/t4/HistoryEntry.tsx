// One line of the history: the workout's name beside its own mountain, with the weight standing on the summit. Opening
// it shows the same weight as a range of four areas, and what was done.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { AREA_LABEL, AREAS, exerciseOf, grouped, itemSummary, plural, weekdayOf, monthOf, dateOf, type Entry } from '../t3t4-core/model';
import { dated } from './HistoryDay';
import { breeze, Hill, Icon, Press, Txt } from './kit';
import { Landmark } from './land';
import { Leaf } from './TodayMarks';
import { c, motion, size, sp } from './tokens';

export type Season = { ground: string; land: string; shade: string; name: string };

export function HistoryEntry({ entry, opened, season, top, onPress }: { entry: Entry; opened: boolean; season: Season; /** The most weight in any one entry: every mountain shares this height scale. */ top: number; onPress: () => void }) {
  const { fontScale } = useRoom();
  const big = fontScale > 1.4;
  const snack = entry.kind === 'snack';
  const facts = `${dated(entry.ms)}, ${entry.minutes} min${big && !snack ? `, ${grouped(entry.kg)} kg` : ''}`;
  return (
    <View>
      <Press expanded={opened} label={`${entry.title}, ${snack ? 'exercise snack, ' : ''}${weekdayOf(entry.ms)}, ${monthOf(entry.ms)} ${dateOf(entry.ms)} ${new Date(entry.ms).getUTCFullYear()}, ${plural(entry.minutes, 'minute')}${entry.kg ? `, ${grouped(entry.kg)} kg` : ''}`} onPress={onPress}>
        <View style={snack ? s.snack : s.row}>
          {snack ? <View style={s.leaf}><Leaf size={26} /></View> : null}
          <View style={s.words}>
            <Txt role={snack ? 'body' : 'strong'}>{entry.title}</Txt>
            <Txt color={c.soft}>{facts}</Txt>
          </View>
          {snack || big ? null : (
            <View style={s.side}>
              <Txt role="strong">{`${grouped(entry.kg)} kg`}</Txt>
              <Mountain height={Math.max(6, (entry.kg / top) * 46)} season={season} />
            </View>
          )}
          <View style={s.mark}><Icon name={opened ? 'chevron-up' : 'chevron-down'} size={22} color={c.ink} /></View>
        </View>
      </Press>
      {opened ? <EntryDetail entry={entry} season={season} /> : null}
    </View>
  );
}

function Mountain({ height: h, season }: { height: number; season: Season }) {
  const at = (x: number, up: number) => `${x} ${h - h * up}`;
  return (
    <Svg width={92} height={h}>
      <Path d={`M${at(0, 0)} L${at(16, 0.24)} L${at(24, 0.34)} L${at(36, 0.72)} L${at(45, 1)} L${at(54, 0.76)} L${at(62, 0.46)} L${at(74, 0.27)} L${at(92, 0)} Z`} fill={season.land} />
      <Path d={`M${at(45, 1)} L${at(54, 0.76)} L${at(62, 0.46)} L${at(74, 0.27)} L${at(92, 0)} L${at(56, 0)} L${at(47, 0.36)} L${at(51, 0.64)} Z`} fill={season.shade} />
    </Svg>
  );
}

/** Four peaks for legs, push, pull and core, each as high as the weight lifted there, the heaviest at full height. */
function rangeOf(entry: Entry, width: number, height: number): { d: string; peaks: { x: number; y: number }[] } {
  const most = Math.max(1, ...AREAS.map((area) => entry.byArea[area]));
  const cell = width / AREAS.length;
  const peaks = AREAS.map((area, i) => ({ x: cell * (i + 0.5), y: height - (entry.byArea[area] / most) * height }));
  let d = `M0 ${height}`;
  peaks.forEach((peak, i) => {
    const h = height - peak.y;
    const dip = Math.min(h, i + 1 < peaks.length ? height - peaks[i + 1].y : 0) * 0.42;
    d += ` L${peak.x} ${peak.y} L${peak.x + cell * 0.2} ${height - Math.max(dip, h * 0.56)} L${peak.x + cell * 0.5} ${height - dip}`;
  });
  return { d: `${d} L${width} ${height} Z`, peaks };
}

const VIEW = 132;
export function EntryDetail({ entry, season }: { entry: Entry; season: Season }) {
  const { reduceMotion } = useDemo();
  const { width, fontScale } = useRoom();
  const wide = width - sp[10] * 2;
  const up = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { up.value = reduceMotion ? 1 : withTiming(1, { duration: motion.drift, easing: breeze }); }, [up, reduceMotion]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleY: up.value }] }));
  const ride = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 60 }] }));
  const land = rangeOf(entry, wide, VIEW - 40);
  const lifted = AREAS.filter((area) => entry.byArea[area] > 0);
  const done = entry.did ?? entry.exerciseIds.map((exerciseId) => ({ exerciseId, sets: [] }));
  const pictured = entry.kg > 0 && fontScale <= 1.4;
  return (
    <Hill color={season.ground} seed={dateOf(entry.ms) + 5} crest={16} style={[s.detail, !pictured && s.plain]}>
      {pictured ? (
        <View accessible accessibilityLabel={lifted.map((area) => `${AREA_LABEL[area]} ${grouped(entry.byArea[area])} kg`).join(', ')} style={s.view}>
          <Reanimated.View style={[s.land, grow]}><Svg width={wide} height={VIEW - 40}><Path d={land.d} fill={season.land} /></Svg></Reanimated.View>
          {AREAS.map((area, i) => entry.byArea[area] > 0 ? (
            <Reanimated.View key={area} style={[s.peak, { left: (wide / 4) * i, width: wide / 4, top: land.peaks[i].y + 18 }, ride]}><Txt role="strong" center>{`${grouped(entry.byArea[area])} kg`}</Txt></Reanimated.View>
          ) : null)}
        </View>
      ) : null}
      <View style={[s.ground, { backgroundColor: season.shade }]}>
        {pictured ? <View style={s.areas}>{AREAS.map((area) => <Txt key={area} color={c.onForest} center style={s.area}>{AREA_LABEL[area]}</Txt>)}</View> : null}
        {!pictured && entry.kg > 0 ? <Txt color={c.onForest}>{lifted.map((area) => `${AREA_LABEL[area]} ${grouped(entry.byArea[area])} kg`).join(', ')}</Txt> : null}
        <Txt role="strong" color={c.onForest}>{`${plural(entry.sets, 'set')} in ${plural(entry.minutes, 'minute')}`}</Txt>
        {done.map(({ exerciseId, sets }, i) => {
          const words = sets.length ? itemSummary({ uid: '', exerciseId, sets }) : null;
          return <View key={i} style={s.exercise}><Landmark index={i} size={40} /><View style={s.words}><Txt role="strong" color={c.onForest}>{exerciseOf(exerciseId).name}</Txt>{words ? <Txt color={c.onForest}>{`${words.sets}, ${words.reps}, ${words.load.toLowerCase()}`}</Txt> : null}</View></View>;
        })}
      </View>
    </Hill>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: sp[10], minHeight: sp[72], paddingHorizontal: sp[20], paddingVertical: sp[8] },
  snack: { flexDirection: 'row', alignItems: 'center', gap: sp[10], minHeight: sp[56], paddingHorizontal: sp[20], paddingVertical: sp[4] }, leaf: { width: sp[28], flexShrink: 0 },
  words: { flex: 1 }, mark: { flexShrink: 0 }, side: { alignItems: 'center' },
  plain: { paddingTop: sp[24] }, detail: { marginHorizontal: sp[10], marginBottom: sp[16] }, view: { height: VIEW }, land: { position: 'absolute', left: 0, bottom: 0, transformOrigin: 'bottom' }, peak: { position: 'absolute' },
  ground: { borderBottomLeftRadius: size.crest, borderBottomRightRadius: size.crest, paddingHorizontal: sp[18], paddingTop: sp[10], paddingBottom: sp[20], gap: sp[8] }, areas: { flexDirection: 'row', marginHorizontal: -sp[18] }, area: { flex: 1 },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: sp[10] },
});
