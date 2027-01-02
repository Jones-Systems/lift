// Every movement, as one wide shelf for each part of the body: how many there are in a huge number, and the people doing them in a
// line that slides. A search or a filter turns it into one list.
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import type { Gear, Level, MovementItem, Muscle } from '../../movements/contract';
import { levelMeans, levelName, levels } from '../../movements/data/levels';
import { aboutPain, movements, searchMovements } from '../../movements/data/movements';
import { muscles } from '../../movements/data/muscles';
import { families, familyName, gearChoices, gearLine, gearName } from '../../movements/find';
import { answerFor } from '../../whole/core/care';
import { plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Field, Icon, SheetBody, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Band, Rise, Scroll, type Tone } from './alive';
import { Line } from './Lines';
import { partsOf } from './say';
import { big, gutter, sizes } from './tokens';
import { Top } from './Top';
import { Act, Choose, Count, Pad, Round, Title, Word } from './words';

type Kept = { gear: Gear | null; level: Level | null; muscle: Muscle | null };
const all: Kept = { gear: null, level: null, muscle: null }, useKept = () => useForm().mine('aliveLibrary', all), count = (x: Kept) => [x.gear, x.level, x.muscle].filter(Boolean).length;
const TONES: readonly Tone[] = ['aqua', 'sun', 'leaf', 'glow', 'fresh'];
const look = (q: string, k: Kept) => searchMovements(movements, { query: q, family: null, gear: k.gear, muscle: k.muscle, level: k.level });

export function Library({ p }: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), [kept, keep] = useKept(), [query, setQuery] = useState(p.q ?? ''), asked = query.trim(), hurts = aboutPain(asked), on = count(kept);
  // What someone can't do is left out and said so. They can still look it up by name.
  const found = useMemo(() => look(asked, kept), [asked, kept]), list = found.filter((m) => asked || answerFor(s, m.id).is !== 'never' || s.profile.onHold), out = found.length - list.length, stars = list.filter((m) => s.favorites.includes(m.id));
  const shelves: { id: string; name: string; items: readonly MovementItem[] }[] = [...(stars.length ? [{ id: 'favorites', name: 'Favorites', items: stars }] : []), ...families.map((x) => ({ id: x as string, name: familyName[x], items: list.filter((m) => m.family === x) })).filter((x) => x.items.length)];
  return <Scroll testID="library">
    <Band id="find" tone="dawn" first><Top /><View style={styles.find}><Title>Movements</Title><View style={styles.row}><View style={styles.grow}><Field hideLabel label="Search movements" placeholder={roomy ? 'Search' : 'Name, muscle or equipment'} value={query} onChangeText={setQuery} testID="find" style={styles.white} /></View>{asked ? <Round on="white" icon="x" label="Clear the search" testID="find-clear" onPress={() => setQuery('')} /> : <Round on={on ? 'green' : 'white'} icon="settings-2" label={on ? `Filters, ${on} on` : 'Filters'} testID="filters" onPress={() => go('library-filter')} />}</View>
      {on ? <View style={styles.row}><Txt role="bodyStrong" style={styles.grow}>{[kept.gear && gearName[kept.gear], kept.level && levelName[kept.level], kept.muscle && muscles[kept.muscle].name].filter(Boolean).join(', ')}</Txt><Word testID="clear" label="Clear" onPress={() => keep(all)} /></View> : null}</View></Band>
    {hurts ? <Band id="hurts" tone="sun" first><Pad tight><Txt role="sectionTitle">Something hurts?</Txt><Txt>Show us where, and we’ll work around it. We can’t pick a movement to treat pain.</Txt><Act small testID="find-sore" label="Show where" onPress={() => go('sore')} /></Pad></Band>
      : asked || on || roomy ? <Band id="list" first><Pad tight><Txt tone="soft">{list.length ? plural(list.length, 'movement') : asked ? `Nothing for “${asked}”. Try a part of the body, like legs or back.` : 'Nothing has all of these. Clear one of them.'}</Txt><View>{list.map((m) => { const a = answerFor(s, m.id); return <Line key={m.id} testID={`move-${m.id}`} left={<Pic id={m.id} box={sizes.pic} plain playing={false} />} title={m.name} sub={a.is === 'yes' ? partsOf(m.id) : (a.is === 'help' ? a.help : a.why) ?? partsOf(m.id)} onPress={() => go('movement', { id: m.id })} />; })}</View></Pad></Band>
      : shelves.map((x, i) => <Band key={x.id} id={x.id} testID={`shelf-${x.id}`} first={i === 0} tone={TONES[i % TONES.length]}><Shelf name={x.name} items={x.items} /></Band>)}
    {out && !asked ? <Band id="out"><Pad tight><Word icon="shield-check" testID="left-out" label={`${plural(out, 'movement')} left out for you`} onPress={() => go('limits')} /></Pad></Band> : null}
  </Scroll>;
}
function Shelf({ name, items }: { name: string; items: readonly MovementItem[] }) {
  const { s, go } = useForm(), styles = useStyles();
  return <View style={styles.shelf}><View style={styles.base}><Count to={items.length} as={big.work} cap={1.1} /><Txt role="sectionTitle" accessibilityRole="header">{name}</Txt></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.slide}>{items.map((m, i) => { const a = answerFor(s, m.id), star = s.favorites.includes(m.id); return <Rise key={m.id} side={i < 5 ? 40 : 0} from={0} after={Math.min(i, 5) * 60}><Tap testID={`move-${m.id}`} label={`${m.name}. ${partsOf(m.id)}. ${gearLine(m.gear)}. ${levelName[m.level]}${star ? '. A favorite' : ''}${a.is === 'help' ? `. ${a.help}` : ''}`} onPress={() => go('movement', { id: m.id })} style={styles.one}><Pic id={m.id} box={sizes.shelfPic} plain playing={false} /><View style={styles.name}>{star ? <Icon name="star" tone="action" box={14} /> : null}<Txt role="bodyStrong" style={styles.shrink}>{m.name}</Txt></View><Txt role="caption" tone={a.is === 'help' ? 'care' : 'soft'}>{a.is === 'help' ? a.help : partsOf(m.id)}</Txt></Tap></Rise>; })}</ScrollView></View>;
}
/** Equipment, how hard and which muscle. The list behind it changes as you choose. */
export function Filters(_: { p: Params }) {
  const { back } = useForm(), styles = useStyles(), [kept, keep] = useKept(), n = look('', kept).length, any = { id: 'any', label: 'Any' } as const;
  return <SheetBody testID="library-filter" footer={<Act testID="filter-done" label={`Show ${n}`} onPress={back} />}>
    <View style={styles.part}><Txt role="sectionTitle">Equipment</Txt><Choose testID="gear" label="Equipment" options={[any, ...gearChoices.map((x) => ({ id: x as string, label: gearName[x] }))]} value={kept.gear ?? 'any'} onChange={(x) => keep({ gear: x === 'any' ? null : (x as Gear) })} /></View>
    <View style={styles.part}><Txt role="sectionTitle">How hard</Txt><Choose testID="level" label="How hard" options={[any, ...levels.map((x) => ({ id: `${x}`, label: levelName[x] }))]} value={`${kept.level ?? 'any'}`} onChange={(x) => keep({ level: x === 'any' ? null : (Number(x) as Level) })} />{kept.level ? <Txt role="meta" tone="soft">{levelMeans[kept.level]}</Txt> : null}</View>
    <View style={styles.part}><Txt role="sectionTitle">Muscle</Txt><Choose testID="muscle" label="Muscle" options={[any, ...(Object.keys(muscles) as Muscle[]).map((x) => ({ id: x as string, label: muscles[x].name }))]} value={kept.muscle ?? 'any'} onChange={(x) => keep({ muscle: x === 'any' ? null : (x as Muscle) })} /></View>
  </SheetBody>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, find: { paddingHorizontal: gutter, paddingBottom: space.s16, gap: space.s8 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, white: { backgroundColor: c.panel }, part: { gap: space.s4 },
  shelf: { paddingTop: space.s12, paddingBottom: space.s16, gap: space.s4 }, base: { flexDirection: 'row', alignItems: 'baseline', gap: space.s12, paddingHorizontal: gutter }, slide: { paddingHorizontal: gutter, gap: space.s16 }, one: { width: sizes.shelfPic, gap: space.s2 }, name: { flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingTop: space.s4 },
}));
