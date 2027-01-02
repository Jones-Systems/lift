// Every movement. The person goes through the ones in view, and a line of words narrows them down by part of the body.
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import type { Gear, Level, MovementItem, Muscle } from '../../movements/contract';
import { levelMeans, levelName, levels } from '../../movements/data/levels';
import { aboutPain, movements, searchMovements } from '../../movements/data/movements';
import { muscles } from '../../movements/data/muscles';
import { families, familyName, gearChoices, gearLine, gearName } from '../../movements/find';
import { answerFor } from '../../whole/core/care';
import { nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Buttons, Chip, Chips, Field, Icon, IconButton, Note, SheetBody, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useShowing } from '../../whole/place';
import { useRounds } from '../shared/person/useRounds';
import { Leads, Part } from './Leads';
import { partsOf, Round, useStage } from './parts';
import { k, SAFE, sizes } from './tokens';

type Kept = { /** All, favorites, or one part of the body. */ of: string; gear: Gear | 'none' | null; level: Level | null; muscle: Muscle | null };
const all: Kept = { of: 'all', gear: null, level: null, muscle: null }, useKept = () => useForm().mine('openLibrary', all);
const count = (x: Kept) => [x.gear, x.level, x.muscle].filter(Boolean).length;
/** One to four short marks, for how hard it is among these. */
export function Hard({ level }: { level: Level }) { const styles = useStyles(); return <View accessible accessibilityLabel={levelName[level]} style={styles.hard}>{levels.map((x) => <View key={x} style={[styles.hardMark, { height: sizes.hardStep.height + x * 3 }, x <= level && styles.hardOn]} />)}</View>; }

export function Library({ p }: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), { calm, roomy } = useLook(), showing = useShowing(), h = useStage(k.page), [kept, keep] = useKept(), [query, setQuery] = useState(p.q ?? ''), asked = query.trim(), hurts = aboutPain(asked), set = (patch: Partial<Kept>) => keep(patch);
  const found = useMemo(() => searchMovements(movements.filter((m) => asked || kept.of !== 'favorites' || s.favorites.includes(m.id)), { query: asked, family: asked || kept.of === 'all' || kept.of === 'favorites' ? null : (kept.of as MovementItem['family']), gear: kept.gear, muscle: kept.muscle, level: kept.level }), [asked, kept.gear, kept.level, kept.muscle, kept.of, s.favorites]);
  // What someone can't do is left out and said so. They can still look it up by name.
  const list = found.filter((m) => asked || answerFor(s, m.id).is !== 'never' || s.profile.onHold), out = found.length - list.length, stars = s.favorites.filter((id) => list.some((m) => m.id === id)), show = stars.length > 1 && kept.of === 'all' && !asked ? stars : list.slice(0, 8).map((m) => m.id), ids = show.length ? show : ['calf-raise'], { at, beat } = useRounds(ids.length, showing && !calm), now = ids[at];
  const groups: [string, readonly MovementItem[]][] = asked || kept.of !== 'all' ? [['', list]] : families.map((x) => [familyName[x], list.filter((m) => m.family === x)]);
  return <Leads testID="library" mat={{ id: now, h, top: SAFE.top, beat, warm: show.length > 0, pose: show.length ? 'plays' : 'stands', controls: false, quiet: true, shift: 0.18, onTap: () => show.length && go('movement', { id: now }) }} onMat={show.length ? <View pointerEvents="none" style={styles.onMat}><Txt role="bodyStrong">{nameOf(now)}</Txt><Txt role="meta" tone="soft">{partsOf(now)}</Txt></View> : null}>
    <View style={styles.first}><Txt role="pageTitle" accessibilityRole="header">Movements</Txt>
      <View style={styles.find}><View style={styles.grow}><Field hideLabel label="Search movements" placeholder={roomy ? 'Search' : 'Name, muscle or equipment'} value={query} onChangeText={setQuery} testID="find" /></View>{asked ? <IconButton icon="x" label="Clear the search" testID="find-clear" onPress={() => setQuery('')} /> : <IconButton icon="settings-2" on={count(kept) > 0} label={count(kept) ? `Filters, ${count(kept)} on` : 'Filters'} testID="filters" onPress={() => go('library-filter')} />}</View>
      {asked ? null : <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" accessibilityLabel="Part of the body" style={styles.out} contentContainerStyle={styles.slide}>{([['all', 'All'], ['favorites', 'Favorites'], ...families.map((x) => [x, familyName[x]])] as [string, string][]).map(([id, label]) => <Tap key={id} role="tab" testID={`family-${id}`} chosen={kept.of === id} label={label} onPress={() => set({ of: id })} style={styles.tab}><Txt role={kept.of === id ? 'bodyStrong' : 'body'} tone={kept.of === id ? 'ink' : 'soft'}>{label}</Txt><View style={[styles.under, kept.of === id && styles.underOn]} /></Tap>)}</ScrollView>}
      {asked || count(kept) || out ? <View style={styles.counted}><Txt role="meta" tone="soft" accessibilityLiveRegion="polite" style={styles.grow}>{[plural(list.length, 'movement'), kept.gear && gearName[kept.gear], kept.level && levelName[kept.level], kept.muscle && muscles[kept.muscle].name].filter(Boolean).join(' · ')}</Txt>{count(kept) ? <Button small kind="plain" testID="clear" label="Clear" onPress={() => set({ ...all, of: kept.of })} /> : null}</View> : null}</View>
    {hurts ? <Note kind="care" icon="shield-check" title="Something hurts?"><Txt tone="care">Show us where, and we’ll work around it. We can’t pick a movement to treat pain.</Txt><Button small kind="quiet" testID="find-sore" label="Show where" onPress={() => go('sore')} style={styles.start} /></Note>
      : !list.length ? <Txt>{kept.of === 'favorites' && !asked ? 'Tap the star on a movement, and it waits here.' : asked ? `Nothing for “${asked}”. Try a part of the body, like legs or back.` : 'Nothing has all of these. Clear one of them.'}</Txt>
      : groups.map(([title, items]) => items.length ? <Part key={title} title={title || undefined}><View>{items.map((m) => <One key={m.id} m={m} />)}</View></Part> : null)}
    {out && !asked ? <Button kind="plain" small icon="shield-check" testID="left-out" label={`${plural(out, 'movement')} left out for you`} onPress={() => go('limits')} style={styles.start} /> : null}
  </Leads>;
}
function One({ m }: { m: MovementItem }) {
  const { s, go, set } = useForm(), styles = useStyles(), { roomy } = useLook(), star = s.favorites.includes(m.id), a = answerFor(s, m.id), care = a.is === 'help' ? a.help : a.is === 'yes' ? null : a.why;
  return <View style={styles.row}><Tap testID={`move-${m.id}`} label={`${m.name}. ${partsOf(m.id)}. ${gearLine(m.gear)}. ${levelName[m.level]}${care ? `. ${care}` : ''}`} onPress={() => go('movement', { id: m.id })} style={styles.rowTap}>{roomy ? null : <Round id={m.id} small />}<View style={styles.grow}><Txt role="bodyStrong">{m.name}</Txt><Txt role="meta" tone="soft">{[partsOf(m.id), m.gear.length ? gearLine(m.gear) : ''].filter(Boolean).join(' · ')}</Txt>{care ? <Txt role="meta" tone="care">{care}</Txt> : null}</View><Hard level={m.level} /></Tap>
    <IconButton bare icon="star" on={star} tone={star ? 'action' : 'soft'} testID={`star-${m.id}`} label={star ? `${m.name} is a favorite. Take it out` : `Make ${m.name} a favorite`} onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== m.id) : [...f.favorites, m.id] }))} /></View>;
}
/** Equipment, how hard and which muscle, on one panel. The list behind it changes as you choose. */
export function Filters(_: { p: Params }) {
  const { back } = useForm(), styles = useStyles(), [kept, keep] = useKept(), n = searchMovements(movements, { query: '', family: kept.of === 'all' || kept.of === 'favorites' ? null : (kept.of as MovementItem['family']), gear: kept.gear, muscle: kept.muscle, level: kept.level }).length;
  return <SheetBody testID="library-filter" footer={<Buttons>{count(kept) ? <Button fill kind="quiet" testID="filter-clear" label="Clear" onPress={() => keep({ gear: null, level: null, muscle: null })} /> : null}<Button fill testID="filter-done" label={`Show ${n}`} onPress={back} /></Buttons>}>
    <View style={styles.part}><Txt role="bodyStrong">Equipment</Txt><Chips label="Equipment">{gearChoices.map((x) => <Chip key={x} role="checkbox" testID={`gear-${x}`} label={gearName[x]} on={kept.gear === x} onPress={() => keep({ gear: kept.gear === x ? null : x })} />)}</Chips></View>
    <View style={styles.part}><Txt role="bodyStrong">How hard</Txt><Chips label="How hard">{levels.map((x) => <Chip key={x} role="checkbox" testID={`level-${x}`} label={levelName[x]} on={kept.level === x} onPress={() => keep({ level: kept.level === x ? null : x })} />)}</Chips>{kept.level ? <Txt role="meta" tone="soft">{levelMeans[kept.level]}</Txt> : null}</View>
    <View style={styles.part}><Txt role="bodyStrong">Muscle</Txt><Chips label="Muscle">{(Object.keys(muscles) as Muscle[]).map((x) => <Chip key={x} role="checkbox" testID={`muscle-${x}`} label={muscles[x].name} on={kept.muscle === x} onPress={() => keep({ muscle: kept.muscle === x ? null : x })} />)}</Chips></View>
  </SheetBody>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' }, part: { gap: space.s8 }, first: { gap: space.s8 }, onMat: { position: 'absolute', left: size.gutter, bottom: k.curve + space.s12 }, find: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, out: { marginHorizontal: -size.gutter }, slide: { paddingHorizontal: size.gutter, gap: space.s24 },
  tab: { minHeight: size.target, justifyContent: 'center' }, under: { position: 'absolute', left: 0, right: 0, bottom: space.s4, ...sizes.tabLine }, underOn: { backgroundColor: c.action }, counted: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  row: { flexDirection: 'row', alignItems: 'center' }, rowTap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s12, ...sizes.row }, hard: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s2 }, hardMark: { ...sizes.hard, backgroundColor: c.quietDown }, hardOn: { backgroundColor: c.action },
}));
