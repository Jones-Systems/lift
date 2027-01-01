// One movement over all the time someone has done it: where it began, where it is, how it felt, and every set.
import { useState } from 'react';
import { View } from 'react-native';
import { sayDay, shortDate } from '../../core/dates';
import { nameOf, perSide, plural, saySet } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Buttons, Empty, IconButton, Page, Section, Segments, Stack, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Line } from './charts';
import { feelName, useLearn } from './data';
import { ClipPic } from './Clip';
import { SetColumns } from './History';
import { inUnits, sayTop, sayWeight, storyOf } from './numbers';

export function Trend({ p }: { p: Params }) {
  const { s, set, go } = useForm(), styles = useStyles(), { narrow, roomy } = useLook(), [kept] = useLearn(), [what, setWhat] = useState<'top' | 'all'>('top'), [picked, setPicked] = useState<string | null>(null), [n, setN] = useState(5), { kind, times } = storyOf(s, p.id), { units } = s.profile, star = s.favorites.includes(p.id);
  const trailing = <IconButton icon="star" on={star} testID="trend-star" tone={star ? 'action' : 'ink'} label={star ? 'Take out of favorites' : 'Add to favorites'} onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== p.id) : [...f.favorites, p.id] }))} />;
  if (!times.length) return <Page testID="trend" title={nameOf(p.id)} trailing={trailing}><Empty title="Nothing logged yet" action="See the movement" onAction={() => go('movement', { id: p.id })}>Your sets show up here once you've done it.</Empty></Page>;
  const first = times[0], last = times[times.length - 1], on = times.find((x) => x.key === picked), value = (x: (typeof times)[number]) => (what === 'top' ? x.top : x.all), say = (v: number) => (what === 'top' ? sayTop(kind, v, p.id, units) : kind === 'load' ? sayWeight(v, units) : sayTop(kind, v, p.id, units));
  const words = { load: ['Heaviest set', 'All sets added up'], reps: ['Most reps in a set', 'All reps'], secs: ['Longest hold', 'All holds'] }[kind], now = on ?? last, shown = times.slice(-16), values = shown.map(value), high = Math.max(...values), low = Math.min(...values), tick = (v: number) => (kind === 'load' ? `${Math.round(inUnits(v, units)).toLocaleString('en-US')}` : `${v}`);
  return <Page testID="trend" title={nameOf(p.id)} trailing={trailing}>
    <View style={styles.chart}>
      <View accessibilityLiveRegion="polite"><Txt role="bodyStrong">{what === 'top' ? words[0] : words[1]}</Txt><Txt role={narrow && !roomy ? 'display' : 'stat'} digits testID="trend-number">{say(value(now))}</Txt>
        {on ? <Tap testID="trend-open" label={`${sayDay(on.date)}. Open that workout`} onPress={() => go('session', { id: on.session })} style={styles.date}><Txt tone="action" role="bodyStrong">{`${sayDay(on.date)}${what === 'top' ? `, ${saySet(on.best, p.id, units).split(', ')[0]}` : ''}`}</Txt></Tap>
          : <View style={styles.date}><Txt tone="soft">{times.length > 1 && value(first) !== value(last) ? `${say(value(first))} on ${shortDate(first.date)}, when you began` : `Last done on ${shortDate(last.date)}`}</Txt></View>}</View>
      {times.length > 1 ? <Line key={what} label={`${words[what === 'top' ? 0 : 1]}, each time`} points={shown.map((x) => ({ key: x.key, label: shortDate(x.date), long: sayDay(x.date), value: value(x) }))} picked={picked} onPick={setPicked} say={say} ends={[tick(high), low === high ? '' : tick(low)]} /> : <Txt>Do it once more and a line starts here.</Txt>}
      <Segments label="What to show" testID="trend-what" options={[{ id: 'top', label: kind === 'load' ? 'Heaviest' : kind === 'reps' ? 'Most reps' : 'Longest' }, { id: 'all', label: 'Whole workout' }]} value={what} onChange={setWhat} />
    </View>
    <Section title="Every time" testID="trend-log"><View>{[...times].reverse().slice(0, n).map((x, i) => { const notes = kept.felt.filter((y) => y.of === p.id && y.date === x.date); return <View key={x.key} style={[styles.time, i > 0 && styles.hair]}><Txt role="button">{sayDay(x.date)}{perSide(p.id) ? <Txt role="meta" tone="soft">{'  each side'}</Txt> : null}</Txt><SetColumns id={p.id} sets={x.sets} />
      {notes.map((y) => <View key={y.id} style={styles.felt}><View style={styles.grow}><Txt>{[y.feel && feelName(y.feel), y.words].filter(Boolean).join('. ')}</Txt></View>{y.clip ? <ClipPic felt={y} move={p.id} /> : null}</View>)}</View>; })}</View>
      {times.length > n ? <Button kind="quiet" testID="trend-more" label={`All ${plural(times.length, 'time')}`} onPress={() => setN(times.length)} /> : null}</Section>
    <Stack><Buttons><Button fill kind="quiet" icon="square-pen" testID="trend-felt" label="How it felt" onPress={() => go('felt', { id: p.id })} /><Button fill kind="quiet" icon="person-standing" label="How to do it" onPress={() => go('movement', { id: p.id })} /></Buttons></Stack>
  </Page>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, chart: { gap: space.s16 }, date: { minHeight: size.buttonSmall, justifyContent: 'center', alignSelf: 'flex-start' }, time: { gap: space.s8, paddingVertical: space.s16 }, hair: { borderTopWidth: size.line, borderTopColor: c.line }, felt: { flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.quiet, borderRadius: size.small, paddingVertical: space.s8, paddingHorizontal: space.s12 },
}));
