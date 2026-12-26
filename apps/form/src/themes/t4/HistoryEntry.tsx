// One line of the trail log: the workout's own small mountain skyline standing on the ground beside its name. Opening it
// brings the skyline up close, with what was done.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { AREA_LABEL, AREAS, exerciseOf, grouped, plural, shortDate, weekdayOf, monthOf, dateOf, type Entry } from '../t3t4-core/model';
import { breeze, Hill, Icon, Press, Txt } from './kit';
import { Landmark } from './land';
import { Acorn, skylineOf } from './ProgressMarks';
import { c, motion, sp } from './tokens';

/** One height scale for every entry, so a taller skyline always means more weight in that area. */
export const TOP_KG = 1500;
export type Season = { ground: string; land: string; shade: string; name: string };

export function HistoryEntry({ entry, opened, season, onPress }: { entry: Entry; opened: boolean; season: Season; onPress: () => void }) {
  const { fontScale } = useRoom();
  const big = fontScale > 1.4;
  const snack = entry.kind === 'snack';
  const facts = `${shortDate(entry.ms)}, ${entry.minutes} min`;
  const small = skylineOf(entry, 104, 40, TOP_KG);
  return (
    <View>
      <Press expanded={opened} label={`${entry.title}, ${snack ? 'exercise snack, ' : ''}${weekdayOf(entry.ms)}, ${monthOf(entry.ms)} ${dateOf(entry.ms)}, ${plural(entry.minutes, 'minute')}${entry.kg ? `, ${grouped(entry.kg)} kg` : ''}`} onPress={onPress}>
        <View style={snack ? s.snack : s.row}>
          {snack ? <View style={s.acorn}><Acorn size={26} /></View> : null}
          <View style={s.words}>
            <Txt role={snack ? 'body' : 'strong'}>{entry.title}</Txt>
            <Txt role="note" color={c.soft}>{facts}</Txt>
          </View>
          {snack ? null : (
            <View style={s.side}>
              <Txt role="noteStrong">{`${grouped(entry.kg)} kg`}</Txt>
              {big ? null : <Svg width={104} height={34} viewBox="0 6 104 34"><Path d={small.d} fill={opened ? season.shade : season.land} /></Svg>}
            </View>
          )}
          <Icon name={opened ? 'chevron-up' : 'chevron-down'} size={20} color={c.ink} />
        </View>
      </Press>
      {opened ? <EntryDetail entry={entry} season={season} /> : null}
    </View>
  );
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
  const land = skylineOf(entry, wide, VIEW - 40, Math.max(1, ...AREAS.map((area) => entry.byArea[area])));
  const lifted = AREAS.filter((area) => entry.byArea[area] > 0);
  return (
    <Hill color={season.ground} seed={dateOf(entry.ms) + 5} crest={16} style={s.detail}>
      {entry.kg > 0 && fontScale <= 1.4 ? (
        <View accessible accessibilityLabel={lifted.map((area) => `${AREA_LABEL[area]} ${grouped(entry.byArea[area])} kg`).join(', ')} style={s.view}>
          <Reanimated.View style={[s.land, grow]}><Svg width={wide} height={VIEW - 40}><Path d={land.d} fill={season.land} /></Svg></Reanimated.View>
          {AREAS.map((area, i) => entry.byArea[area] > 0 ? (
            <Reanimated.View key={area} style={[s.peak, { left: (wide / 4) * i, width: wide / 4, top: land.peaks[i].y + 18 }, ride]}><Txt role="noteStrong" center>{`${grouped(entry.byArea[area])} kg`}</Txt></Reanimated.View>
          ) : null)}
        </View>
      ) : null}
      <View style={[s.ground, { backgroundColor: season.shade }]}>
        {entry.kg > 0 && fontScale <= 1.4 ? <View style={s.areas}>{AREAS.map((area) => <Txt key={area} role="note" color={c.onForest} center style={s.area}>{AREA_LABEL[area]}</Txt>)}</View> : null}
        {fontScale > 1.4 && entry.kg > 0 ? <Txt color={c.onForest}>{lifted.map((area) => `${AREA_LABEL[area]} ${grouped(entry.byArea[area])} kg`).join(', ')}</Txt> : null}
        <Txt role="strong" color={c.onForest}>{`${plural(entry.sets, 'set')} in ${plural(entry.minutes, 'minute')}`}</Txt>
        {entry.exerciseIds.map((id, i) => <View key={id} style={s.exercise}><Landmark index={i} size={34} done /><Txt color={c.onForest} style={s.words}>{exerciseOf(id).name}</Txt></View>)}
      </View>
    </Hill>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: sp[10], minHeight: sp[72], paddingHorizontal: sp[20], paddingVertical: sp[8] },
  snack: { flexDirection: 'row', alignItems: 'center', gap: sp[10], minHeight: sp[56], paddingHorizontal: sp[20], paddingVertical: sp[4] }, acorn: { width: sp[28] },
  words: { flex: 1 }, side: { alignItems: 'flex-end' },
  detail: { marginHorizontal: sp[10], marginBottom: sp[16] }, view: { height: VIEW }, land: { position: 'absolute', left: 0, bottom: 0, transformOrigin: 'bottom' }, peak: { position: 'absolute' },
  ground: { paddingHorizontal: sp[18], paddingTop: sp[10], paddingBottom: sp[20], gap: sp[8] }, areas: { flexDirection: 'row', marginHorizontal: -sp[18] }, area: { flex: 1 },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: sp[10] },
});
