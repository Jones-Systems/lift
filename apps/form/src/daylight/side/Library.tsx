// Every movement. The parts of the body stand down one side and stay there, and the movements for that part scroll past on the other.
import { useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import type { Gear, Level, MovementItem, Muscle } from '../../movements/contract';
import { levelMeans, levelName, levels } from '../../movements/data/levels';
import { aboutPain, movements, searchMovements } from '../../movements/data/movements';
import { muscles } from '../../movements/data/muscles';
import { families, familyName, gearChoices, gearName } from '../../movements/find';
import { answerFor } from '../../whole/core/care';
import { plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Chip, Chips, Field, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { PartNames, sayParts, Steady, Top, Word } from './parts';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

type Kept = { /** All, favorites, or one part of the body. */ of: string; gear: Gear | 'none' | null; level: Level | null; muscle: Muscle | null };
const all: Kept = { of: 'all', gear: null, level: null, muscle: null }, useKept = () => useForm().mine('sideLibrary', all), count = (x: Kept) => [x.gear, x.level, x.muscle].filter(Boolean).length;
const find = (x: Kept, query: string, stars: readonly string[]) => searchMovements(movements.filter((m) => query || x.of !== 'favorites' || stars.includes(m.id)), { query, family: query || x.of === 'all' || x.of === 'favorites' ? null : (x.of as MovementItem['family']), gear: x.gear, muscle: x.muscle, level: x.level });

export function Library({ p }: { p: Params }) {
  const { s, go, set } = useForm(), styles = useStyles(), { roomy, narrow } = useLook(), { edge, width } = useSeam(), { bottom } = useSpot(), [kept, keep] = useKept(), [query, setQuery] = useState(p.q ?? ''), asked = query.trim(), hurts = aboutPain(asked), list = useRef<ScrollView>(null), found = useMemo(() => find(kept, asked, s.favorites), [asked, kept, s.favorites]);
  // What someone can't do is left out and said so. They can still look it up by name.
  const shown = found.filter((m) => asked || answerFor(s, m.id).is !== 'never' || s.profile.onHold), out = found.length - shown.length, box = narrow ? sizes.pic : k.libraryPic;
  const rail = ([['all', 'All'], ['favorites', 'Starred'], ...families.map((x) => [x, familyName[x]])] as [string, string][]).map(([id, label]) => { const on = !asked && kept.of === id; return <Tap key={id} role="tab" testID={`family-${id}`} chosen={on} label={label} onPress={() => { keep({ of: id }); setQuery(''); list.current?.scrollTo({ y: 0, animated: false }); }} style={roomy ? [styles.chip, on && styles.chipOn] : [styles.part, { paddingLeft: edge }, on && styles.partOn]}><Steady to={narrow ? 1.15 : k.big}><Txt role={on ? 'bodyStrong' : 'body'}>{label}</Txt></Steady></Tap>; });
  const one = (m: MovementItem, i: number) => { const star = s.favorites.includes(m.id), a = answerFor(s, m.id), care = a.is === 'help' ? a.help : a.is === 'yes' ? null : a.why; return <View key={m.id} style={[styles.one, i > 0 && styles.hair]}><Tap testID={`move-${m.id}`} label={`${m.name}. ${sayParts(m.id)}. ${levelName[m.level]}${care ? `. ${care}` : ''}`} onPress={() => go('movement', { id: m.id })} style={styles.oneTap}><Pic id={m.id} box={box} plain playing={false} /><View style={styles.grow}><Txt role="bodyStrong">{m.name}</Txt>{care ? <Txt role="meta" tone="care">{care}</Txt> : <PartNames id={m.id} />}</View></Tap>
    <Tap testID={`star-${m.id}`} chosen={star} label={star ? `Take the star off ${m.name}` : `Star ${m.name}`} onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== m.id) : [...f.favorites, m.id] }))} style={styles.star}><Icon name="star" tone={star ? 'action' : 'soft'} color={star ? undefined : tone.hair} box={size.iconSmall} /></Tap></View>; };
  const words = hurts ? <View style={styles.say}><Txt>Show us where it hurts, and we work around it. No movement here treats pain.</Txt><Button kind="quiet" small testID="find-sore" label="Show where" onPress={() => go('sore')} /></View> : !shown.length ? <Txt style={styles.say}>{kept.of === 'favorites' && !asked ? 'Tap a star, and the movement waits here.' : asked ? `Nothing for “${asked}”. Try legs or back.` : 'Nothing has all of these.'}</Txt> : shown.map(one);
  return <View testID="library" style={styles.page}><Top /><View style={[styles.head, { paddingHorizontal: edge }]}><Steady to={k.big}><Txt role="display" accessibilityRole="header">Movements</Txt></Steady><View style={styles.find}><View style={styles.grow}><Field hideLabel label="Search movements" placeholder={roomy || narrow ? 'Search' : 'Name, muscle or equipment'} value={query} onChangeText={setQuery} testID="find" /></View>{asked ? <Tap testID="find-clear" label="Clear the search" onPress={() => setQuery('')} style={styles.round}><Icon name="x" /></Tap> : <Tap testID="filters" label={count(kept) ? `Filters, ${count(kept)} on` : 'Filters'} onPress={() => go('library-filter')} style={[styles.round, count(kept) > 0 && styles.roundOn]}><Icon name="settings-2" tone="action" /></Tap>}</View></View>
    {roomy ? <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={styles.chips} contentContainerStyle={{ paddingHorizontal: edge, gap: space.s20 }}>{rail}</ScrollView> : null}
    <View style={styles.sides}>{roomy ? null : <View style={[styles.rail, { width: Math.round(width * k.index) }]}><ScrollView showsVerticalScrollIndicator={false} accessibilityRole="tablist" accessibilityLabel="Part of the body" contentContainerStyle={{ paddingVertical: space.s12, paddingBottom: bottom }}>{rail}</ScrollView></View>}
      <ScrollView ref={list} testID="library-scroll" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.grow} contentContainerStyle={{ paddingLeft: roomy ? edge : space.s8, paddingRight: space.s4, paddingBottom: bottom }}>{count(kept) && !asked ? <Word testID="clear" icon="x" label={[kept.gear && gearName[kept.gear], kept.level && levelName[kept.level], kept.muscle && muscles[kept.muscle].short].filter(Boolean).join(', ')} spoken="Clear the filters" onPress={() => keep({ ...all, of: kept.of })} /> : null}{words}{out && !asked ? <Word testID="left-out" label={`${plural(out, 'movement')} left out for you`} onPress={() => go('limits')} /> : null}</ScrollView></View></View>;
}
/** Equipment, how hard and which muscle. The list behind it changes as you choose. */
export function Filters(_: { p: Params }) {
  const { s, back } = useForm(), styles = useStyles(), { edge } = useSeam(), [kept, keep] = useKept(), n = find(kept, '', s.favorites).length;
  const part = (title: string, children: React.ReactNode) => <View style={styles.part1}><Txt role="sectionTitle">{title}</Txt>{children}</View>;
  return <View testID="library-filter" style={styles.sheet}><ScrollView style={styles.shrink} contentContainerStyle={{ paddingHorizontal: edge, paddingBottom: space.s12, gap: space.s16 }}>
    {part('Equipment', <Chips label="Equipment">{gearChoices.map((x) => <Chip key={x} role="checkbox" testID={`gear-${x}`} label={gearName[x]} on={kept.gear === x} onPress={() => keep({ gear: kept.gear === x ? null : x })} />)}</Chips>)}
    {part('How hard', <><Chips label="How hard">{levels.map((x) => <Chip key={x} role="checkbox" testID={`level-${x}`} label={levelName[x]} on={kept.level === x} onPress={() => keep({ level: kept.level === x ? null : x })} />)}</Chips>{kept.level ? <Txt role="meta" tone="soft">{levelMeans[kept.level]}</Txt> : null}</>)}
    {part('Muscle', <Chips label="Muscle">{(Object.keys(muscles) as Muscle[]).map((x) => <Chip key={x} role="checkbox" testID={`muscle-${x}`} label={muscles[x].short} on={kept.muscle === x} onPress={() => keep({ muscle: kept.muscle === x ? null : x })} />)}</Chips>)}</ScrollView>
    <View style={[styles.sheetFoot, { paddingHorizontal: edge }]}>{count(kept) ? <Button fill kind="quiet" testID="filter-clear" label="Clear" onPress={() => keep({ gear: null, level: null, muscle: null })} /> : null}<Button fill testID="filter-done" label={`Show ${n}`} onPress={back} /></View></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, head: { gap: space.s8, paddingBottom: space.s12 }, find: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, round: { ...sizes.step, alignItems: 'center', justifyContent: 'center' }, roundOn: { backgroundColor: tone.control }, chips: { flexGrow: 0 }, chip: { minHeight: size.target, justifyContent: 'center' }, chipOn: { ...sizes.partTop, borderBottomColor: c.ink },
  sides: { flex: 1, flexDirection: 'row' }, rail: { backgroundColor: tone.today, borderTopRightRadius: sizes.fieldEnd.borderTopRightRadius }, part: { minHeight: size.target, justifyContent: 'center', marginRight: 0 }, partOn: { backgroundColor: c.page, ...sizes.partOn }, say: { padding: space.s8, gap: space.s12 }, one: { flexDirection: 'row', alignItems: 'center' }, hair: { ...sizes.hairline, borderTopColor: tone.hair }, oneTap: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingVertical: space.s8 }, star: { ...sizes.step, alignItems: 'center', justifyContent: 'center' },
  sheet: { flexShrink: 1, paddingBottom: space.s32 }, part1: { gap: space.s8 }, sheetFoot: { flexDirection: 'row', gap: space.s12, paddingTop: space.s8 },
}));
