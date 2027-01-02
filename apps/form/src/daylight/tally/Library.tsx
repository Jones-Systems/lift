// Movements: body parts and equipment as round marks with how many fit inside. The counts follow each other. A movement opens where it stands.
import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { aboutPain, movementById, movements, searchMovements } from '../../movements/data/movements';
import { muscles } from '../../movements/data/muscles';
import { families, familyName, gearChoices, gearLine, gearName } from '../../movements/find';
import type { Family, Filters, Level, MovementItem, Muscle } from '../../movements/contract';
import { useInputType } from '../../variants/a/theme';
import { answerFor, fits } from '../../whole/core/care';
import { addMove, cuesFor, nameOf, plural, swapMove, swapNow, timesDone, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, IconButton, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { wash } from '../shared/tokens';
import { CueLine } from './Cues';
import { useOpen } from './glance';
import { Act, Band, Big, Flat, Last, Link, Words } from './parts';
import { Aside, Counts, Opens, Title } from './more';
import { gutter, sizes } from './tokens';

type Want = { gear: NonNullable<Filters['gear']> | null; family: Family | null; muscle: Muscle | null; level: Level | null; star: boolean };
const none: Want = { gear: null, family: null, muscle: null, level: null, star: false }, SOME = 8;
const hard = [{ id: 'any', label: 'Any' }, { id: '1', label: 'Gentle' }, { id: '2', label: 'Steady' }, { id: '3', label: 'Challenging' }] as const;
/** `to` is a workout to add to, and `swap` the movement in it that gives up its place. */
export function Library({ p }: { p: Params }) {
  const { s, change, back } = useForm(), open = useOpen(), styles = useStyles(), { c } = useLook(), type = useInputType('body'), [want, setWant] = useState<Want>({ ...none, star: p.show === 'star' }), [words, setWords] = useState(p.find ?? ''), [by, setBy] = useState(p.show === 'muscle' || p.show === 'level' ? p.show : null), [sort, setSort] = useState<'gentle' | 'name'>(p.show === 'sort' ? 'name' : 'gentle'), [row, setRow] = useState<string | null>(null), [every, setEvery] = useState(false), [left, setLeft] = useState(false);
  const now = p.to === 'live', w = p.to ? s.workouts.find((x) => x.id === p.to) : undefined, mine = now ? s.live?.moves ?? [] : w?.moves ?? [], out = now ? mine[s.live!.at] : mine.find((m) => m.key === p.swap), picking = now || !!w, old = out && movementById[out.id];
  const pick = (patch: Partial<Want>) => { setWant({ ...want, ...patch }); setRow(null); setEvery(false); };
  const { fit, not } = useMemo(() => { const taken = new Set(mine.map((m) => m.id)), all = movements.filter((m) => !picking || !taken.has(m.id)); return { fit: all.filter((m) => fits(s, m.id) && m.level < 4), not: all.filter((m) => !fits(s, m.id)) }; }, [s.profile, s.areas, picking, mine]); // eslint-disable-line react-hooks/exhaustive-deps
  const found = (list: MovementItem[], x: Want) => searchMovements(list.filter((m) => !x.star || s.favorites.includes(m.id)), { query: words, gear: x.gear, family: x.family, muscle: x.muscle, level: x.level });
  const pain = aboutPain(words), list = pain ? [] : found(fit, want), close = (m: MovementItem) => (old ? m.main.filter((x) => old.main.includes(x)).length * 2 + Number(m.family === old.family) : 0), rows = words.trim() ? list : [...list].sort((a, b) => close(b) - close(a) || (sort === 'name' ? a.name.localeCompare(b.name) : a.level - b.level || a.name.localeCompare(b.name))), shown = every ? rows : rows.slice(0, SOME), none1 = !list.length && !pain;
  const choose = (id: string) => { if (now) change(`${nameOf(id)} instead of ${nameOf(out!.id)}.`, (f) => swapNow(f, id)); else if (w && out) change(`${nameOf(id)} instead of ${nameOf(out.id)}.`, (f) => swapMove(f, w.id, out.key, id)); else if (w) change(`${nameOf(id)} is in ${w.name}.`, (f) => addMove(f, w.id, id)); back(); };
  return <Flat testID="library"><View style={styles.main}>
    <Title sub={picking ? 'Only movements that suit you are here.' : not.length ? `${not.length} are left out for you. They’re at the end, with why.` : undefined}>{out ? `Instead of ${nameOf(out.id).toLowerCase()}` : w ? `Add to ${w.name.toLowerCase()}` : 'Movements'}</Title>
    <View style={styles.search}><Icon name="search" tone="soft" box={size.iconSmall} /><TextInput testID="library-find" accessibilityLabel="Find a movement" placeholder="Find one by name" placeholderTextColor={c.soft} value={words} onChangeText={(x) => { setWords(x); setEvery(false); }} {...type.scaling} style={[type.style, styles.input]} />{words ? <IconButton bare icon="x" label="Clear the words" onPress={() => setWords('')} /> : null}</View>
    <Counts testID="family" label="Part of the body" value={want.family} onChange={(family) => pick({ family, muscle: null })} options={families.map((id) => ({ id, label: familyName[id], n: found(fit, { ...want, family: id, muscle: null }).length }))} />
    <Counts testID="gear" label="What you use" value={want.gear} onChange={(gear) => pick({ gear })} options={gearChoices.map((id) => ({ id, label: gearName[id], n: found(fit, { ...want, gear: id }).length }))} />
    <View style={styles.acts}><Act testID="by-star" icon="star" label={want.star ? 'Starred only' : `${s.favorites.length} starred`} on={want.star} onPress={() => pick({ star: !want.star })} /><Act testID="by-muscle" icon="activity" label={want.muscle ? muscles[want.muscle].short : 'Muscle'} on={by === 'muscle' || !!want.muscle} onPress={() => setBy(by === 'muscle' ? null : 'muscle')} /><Act testID="by-level" icon="settings-2" label={want.level ? hard.find((x) => x.id === `${want.level}`)!.label : 'How hard'} on={by === 'level' || !!want.level} onPress={() => setBy(by === 'level' ? null : 'level')} /></View>
    {by === 'muscle' ? <Words label="One muscle" testID="muscle" options={[{ id: 'any', label: 'Any' }, ...(Object.keys(muscles) as Muscle[]).filter((m) => m === want.muscle || found(fit, { ...want, muscle: m }).length).map((id) => ({ id, label: muscles[id].short }))]} value={want.muscle ?? 'any'} onChange={(x) => pick({ muscle: x === 'any' ? null : (x as Muscle) })} /> : null}
    {by === 'level' ? <Words label="How hard" testID="level" options={hard} value={want.level ? (`${want.level}` as '1' | '2' | '3') : 'any'} onChange={(x) => pick({ level: x === 'any' ? null : (Number(x) as Level) })} /> : null}
  </View>
  <View style={styles.list}>
    <View style={styles.listHead}><Big as={sizes.name} accessibilityRole="header" digits style={styles.grow}>{pain ? 'Something hurts' : plural(list.length, 'movement')}</Big>{list.length > 1 && !words.trim() ? <Words label="Sort by" testID="library-sort" options={[{ id: 'gentle', label: old ? 'Closest' : 'Gentle first' }, { id: 'name', label: 'A to Z' }]} value={sort} onChange={setSort} /> : null}</View>
    {pain ? <><Txt>Tell Form where, and it leaves out what leans on that spot.</Txt><Button label="Show where it hurts" onPress={() => open('sore')} style={styles.left} /></> : null}
    {none1 ? <><Txt tone="soft">{want.star && !s.favorites.length ? 'Star a movement and it stays here.' : 'Nothing fits all of that.'}</Txt><Link testID="clear" label="Show every movement" onPress={() => { setWant(none); setWords(''); }} /></> : null}
    {shown.map((m) => <Row key={m.id} m={m} open={row === m.id} onOpen={() => setRow(row === m.id ? null : m.id)} onPick={picking ? () => choose(m.id) : undefined} swap={!!out} />)}
    {rows.length > shown.length ? <Link testID="library-all" label={`Show all ${rows.length}`} onPress={() => setEvery(true)} /> : null}
  </View>
  {not.length && !picking ? <Band><Opens testID="left-out" title={`${not.length} left out for you`} sub="Because of what you told Form" open={left} onPress={() => setLeft(!left)}><View>{(left ? not : []).map((m) => { const a = answerFor(s, m.id); return <Opens key={m.id} testID={`out-${m.id}`} title={m.name} sub={a.why} onPress={() => open('movement', { id: m.id })} />; })}</View><Link label="Change what you told Form" onPress={() => open('limits')} /></Opens></Band> : null}
  </Flat>;
}
function Row({ m, open, onOpen, onPick, swap }: { m: MovementItem; open: boolean; onOpen: () => void; onPick?: () => void; swap: boolean }) {
  const { s, set, change } = useForm(), go = useOpen(), styles = useStyles(), { narrow } = useLook(), star = s.favorites.includes(m.id), help = answerFor(s, m.id).help, today = todays(s), can = !onPick && !s.live && !!today && !today.done && !today.moves.some((x) => x.id === m.id), done = timesDone(s, m.id).length > 0;
  return <Opens testID={`lib-${m.id}`} title={m.name} sub={help ?? m.everyday} left={<Pic id={m.id} box={narrow ? sizes.picSmall : sizes.pic} plain />} end={star ? <Icon name="star" tone="action" box={size.iconSmall} /> : undefined} open={open} onPress={onOpen}>
    <View style={styles.cues}>{cuesFor(s, m.id).filter((x) => !x.hidden).map((x) => <CueLine key={x.text} plain text={x.text} />)}</View>
    <Txt role="meta" tone="soft">{[gearLine(m.gear), m.main.map((x) => muscles[x].short.toLowerCase()).join(', ')].join('. Works the ')}</Txt>
    {done ? <Last id={m.id} /> : null}
    {onPick ? <Button testID={`choose-${m.id}`} label={swap ? 'Use this one' : 'Add this one'} onPress={onPick} /> : null}
    <View style={styles.acts}>{can ? <Act testID={`lib-add-${m.id}`} icon="plus" label="Add to today" onPress={() => change(`${m.name} is in ${today!.name}.`, (f) => addMove(f, today!.id, m.id))} /> : null}<Act testID={`lib-star-${m.id}`} icon="star" label={star ? 'Starred' : 'Star it'} on={star} onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== m.id) : [...f.favorites, m.id] }))} /><Act testID={`lib-more-${m.id}`} icon="person-standing" label="How to do it" onPress={() => go('movement', { id: m.id })} /></View>
  </Opens>;
}
const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, left: { alignSelf: 'flex-start' }, main: { paddingHorizontal: gutter, paddingTop: space.s8, gap: space.s16 }, acts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, cues: { gap: space.s8 }, list: { paddingHorizontal: gutter, paddingTop: space.s24 }, listHead: roomy || narrow ? {} : { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingLeft: space.s16, backgroundColor: wash.leafPale, ...sizes.field }, input: { flex: 1, minWidth: 0, color: c.ink, paddingVertical: space.s12, outlineWidth: 0 },
}));
