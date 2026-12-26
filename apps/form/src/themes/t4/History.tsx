// History: each month is a stretch of country in its own season, and every entry stands on it as a small mountain. Older
// months are added a few at a time, so a long history stays light.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDemo, useRoom } from '../t3t4-core/app';
import { grouped, historyMonths, plural, type Entry } from '../t3t4-core/model';
import { dated, readSpan } from './HistoryDay';
import { Choice, Hill, Rise, RoundButton, SignButton, Txt } from './kit';
import { Scene } from './land';
import { EntryDetail, HistoryEntry, type Season } from './HistoryEntry';
import { Page } from './stage';
import { c, size, sp } from './tokens';

const SEASONS: Record<'spring' | 'summer' | 'autumn' | 'winter', Season & { band: string; ink: string }> = {
  spring: { name: 'spring', band: c.sage, ink: c.ink, ground: c.mist, land: c.moss, shade: c.forest }, summer: { name: 'summer', band: c.sun, ink: c.ink, ground: c.dawn, land: c.fern, shade: c.forest },
  autumn: { name: 'autumn', band: c.clayPale, ink: c.ink, ground: c.clayPale, land: c.clay, shade: c.bark }, winter: { name: 'winter', band: c.lakePale, ink: c.ink, ground: c.lakePale, land: c.lake, shade: c.pine },
};
const seasonOf = (ms: number) => SEASONS[(['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'] as const)[new Date(ms).getUTCMonth()]];
const FILTERS = [{ id: 'all', label: 'Everything' }, { id: 'workout', label: 'Workouts' }, { id: 'snack', label: 'Snacks' }] as const;
type Filter = (typeof FILTERS)[number]['id'];
const STRIDE = 2;

export function History() {
  const { state, go } = useDemo();
  const { width, compact, fontScale } = useRoom();
  const big = fontScale > 1.4;
  const [filter, setFilter] = useState<Filter>('all');
  const [shown, setShown] = useState(STRIDE);
  const focused = state.history.find((entry) => entry.id === state.historyFocus);
  // The newest entries open where they stand; an older one is brought to the top, so nobody has to go looking for it.
  const near = !!focused && state.history.indexOf(focused) < 3;
  const [openId, setOpenId] = useState<string | null>(near && focused ? focused.id : null);
  const [pinned, setPinned] = useState<Entry | null>(!near && focused ? focused : null);
  // Coming from a mark in Progress shows just the days behind it.
  const [span, setSpan] = useState(() => readSpan(state.historyFocus));
  const top = useMemo(() => Math.max(1, ...state.history.map((entry) => entry.kg)), [state.history]);
  const months = historyMonths(span ? state.history.filter((entry) => entry.ms >= span.from && entry.ms < span.to) : state.history, filter);
  const rest = months.length - shown;
  const oneMonth = !!span && months.length === 1 && span.title.startsWith(months[0].title);
  return (
    <Page id="history" color={c.day} flush skyTop={c.dawn} sky={<Scene width={width} height={big ? 330 : compact ? 150 : 176} seed={27} sun={0.86} />}>
      <View style={[s.head, { minHeight: big ? 250 : compact ? 104 : 126 }]}>
        <RoundButton icon="arrow-left" label="Back to Progress" color={c.day} onPress={() => go('progress')} />
        <View style={s.fill}><Txt role="title" accessibilityRole="header">History</Txt><Txt role="strong">{`${plural(state.history.filter((entry) => entry.kind === 'workout').length, 'workout')} so far`}</Txt></View>
      </View>
      <Hill color={c.day} seed={41} crest={20} flush style={s.sheet}>
        <View accessibilityRole="tablist" style={s.filters}>{FILTERS.map((one) => <Choice key={one.id} label={one.label} selected={filter === one.id} onPress={() => { setFilter(one.id); setShown(STRIDE); setOpenId(null); }} />)}</View>
        {span ? (
          <View style={s.pinned}><View style={s.fill}><Txt role="heading">{oneMonth ? 'One month' : span.title}</Txt></View><SignButton small point={false} tone="quiet" label="Show all" onPress={() => setSpan(null)} /></View>
        ) : null}
        {span && !months.length ? <Txt style={s.none}>{filter === 'snack' ? 'No exercise snacks in these days.' : 'No workouts in these days.'}</Txt> : null}
        {pinned ? (
          <View>
            <View style={s.pinned}><View style={s.fill}><Txt role="heading">{pinned.title}</Txt><Txt color={c.soft}>{`${dated(pinned.ms)}, ${pinned.minutes} min${pinned.kg ? `, ${grouped(pinned.kg)} kg` : ''}`}</Txt></View><RoundButton icon="x" label="Put this entry back" onPress={() => setPinned(null)} /></View>
            <EntryDetail entry={pinned} season={seasonOf(pinned.ms)} />
          </View>
        ) : null}
        {months.slice(0, shown).map((month, i) => {
          const season = seasonOf(month.entries[0].ms);
          const workouts = month.entries.filter((entry) => entry.kind === 'workout').length;
          const snacks = month.entries.length - workouts;
          return (
            <View key={`${filter}-${month.key}`} style={s.month}>
              <Rise order={i < STRIDE ? i : 0} from={26}>
                <Hill color={season.band} seed={60 + i * 3} crest={18} flush style={s.band}>
                  <Txt role="title" color={season.ink} accessibilityRole="header">{month.title}</Txt>
                  <Txt color={season.ink}>{[workouts ? plural(workouts, 'workout') : '', snacks ? plural(snacks, 'snack') : '', month.kg ? `${grouped(month.kg)} kg` : '', `${grouped(month.minutes)} min`].filter(Boolean).join(', ')}</Txt>
                </Hill>
              </Rise>
              {month.entries.map((entry) => <HistoryEntry key={entry.id} entry={entry} season={season} top={top} opened={openId === entry.id} onPress={() => setOpenId(openId === entry.id ? null : entry.id)} />)}
            </View>
          );
        })}
        {rest > 0 ? <SignButton label="Earlier months" tone="quiet" icon="chevron-down" point={false} hint={`${plural(rest, 'month')} further back`} onPress={() => setShown(shown + STRIDE)} style={s.earlier} />
          : span ? null : <Txt center color={c.soft} style={s.start}>This is where your history begins.</Txt>}
      </Hill>
    </Page>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, head: { flexDirection: 'row', alignItems: 'flex-start', gap: sp[14], paddingHorizontal: size.gutter, paddingTop: sp[12] },
  sheet: { paddingTop: sp[20] }, filters: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: sp[8] },
  pinned: { flexDirection: 'row', alignItems: 'center', gap: sp[10], paddingHorizontal: size.gutter, paddingVertical: sp[10] },
  month: { paddingTop: sp[8] }, band: { paddingTop: sp[24], paddingBottom: sp[12], paddingHorizontal: size.gutter, marginBottom: sp[6] },
  none: { paddingHorizontal: size.gutter, paddingVertical: sp[16] }, earlier: { marginHorizontal: size.gutter, marginTop: sp[20] }, start: { paddingTop: sp[24], paddingHorizontal: size.gutter },
});
