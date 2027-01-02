// Every movement, and who does it. Your group stands over it, so you can look through what someone else trains with. Each part of the body is one line, gentle first and hardest last.
import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import type { Gear, Level, MovementItem, Muscle } from '../../movements/contract';
import { extremeCare, levelMeans, levelName, levels } from '../../movements/data/levels';
import { aboutPain, movementById, movements, searchMovements } from '../../movements/data/movements';
import { muscles } from '../../movements/data/muscles';
import { families, familyName, gearChoices, gearLine, gearName } from '../../movements/find';
import { Figure, type Where } from '../../whole/areas/body/Figure';
import { answerFor, insteadOf, mayChoose, type Place } from '../../whole/core/care';
import { nameOf, plural, swapMove, swapNow } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { Field, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Face, Still } from './Faces';
import { Below, Link, Links, Paper, Part } from './parts';
import { useCrew, type Pal } from './people';
import { Aside, Pick, Picks, Top } from './pieces';
import { Hearing } from './Say';
import { box, clear, face, part, round, wash } from './tokens';

const plain = (t?: string | null) => t?.replace(/’/g, "'") ?? undefined;
type Look = { /** Whose: everything, favorites, your own, or a person in the group. */ of: string; family: string; gear: Gear | 'none' | null; muscle: Muscle | null; level: Level | null; sort: 'area' | 'level' | 'name' };
const all: Look = { of: 'all', family: 'all', gear: null, muscle: null, level: null, sort: 'area' };
const useLibrary = () => useForm().mine('crewLibrary', all);
const does = (p: Pal) => new Set([...(p.going?.moves ?? []), ...p.shared.flatMap((x) => x.moves)].map((m) => m.id));
/** The heart, the same wherever a movement is named. */
export function Heart({ id, bare = true }: { id: string; bare?: boolean }) { const { s, set } = useForm(), on = s.favorites.includes(id); return <IconButton bare={bare} icon="heart" tone={on ? 'action' : 'soft'} on={on} testID={`heart-${id}`} label={on ? `${nameOf(id)} is a favorite. Take it off` : `Make ${nameOf(id)} a favorite`} onPress={() => set((f) => ({ ...f, favorites: on ? f.favorites.filter((x) => x !== id) : [...f.favorites, id] }))} />; }
/** How hard it is among the movements here, as one to four short marks. */
export function Hard({ level }: { level: Level }) { const styles = useStyles(); return <View style={styles.hard}>{levels.map((x) => <View key={x} style={[styles.hardMark, x <= level && styles.hardOn]} />)}</View>; }

/** The place a swap goes: the movement now in a workout, or one in a plan. */
function swapping(s: Facts, p: Params) {
  if (p.live && s.live) { const m = s.live.moves[s.live.at]; return m ? { id: m.id, have: s.live.moves.map((x) => x.id), make: (to: string) => (f: Facts) => swapNow(f, to) } : null; }
  const w = p.id ? s.workouts.find((x) => x.id === p.id) : undefined, m = w?.moves.find((x) => x.key === p.key); return w && m ? { id: m.id, have: w.moves.map((x) => x.id), make: (to: string) => (f: Facts) => swapMove(f, w.id, m.key, to) } : null;
}
export function Library({ p }: { p: Params }) {
  const { s, go, back, change } = useForm(), { pals } = useCrew(), styles = useStyles(), { roomy } = useLook(), [kept, keep] = useLibrary(), [query, setQuery] = useState(p.q ?? ''), [talking, setTalking] = useState(false), swap = swapping(s, p), [near, setNear] = useState(!!swap);
  const k = swap ? { ...kept, of: near ? 'all' : kept.of, family: near ? movementById[swap.id]?.family ?? 'all' : kept.family } : kept, asked = query.trim(), hurts = aboutPain(asked), mine = new Set(s.sessions.flatMap((x) => x.moves.map((m) => m.id))), pal = pals.find((x) => x.id === k.of), whose = pal ? does(pal) : null, set = (patch: Partial<Look>) => { setNear(false); keep(near && swap ? { ...all, family: k.family, ...patch } : patch); };
  const base = movements.filter((m) => m.id !== swap?.id && !swap?.have.includes(m.id) && (k.of === 'all' || (k.of === 'favorites' ? s.favorites.includes(m.id) : k.of === 'mine' ? mine.has(m.id) : whose?.has(m.id) ?? true))), found = hurts ? [] : searchMovements(base, { query: asked, family: asked || k.family === 'all' ? null : (k.family as MovementItem['family']), gear: k.gear, muscle: k.muscle, level: k.level });
  // What they can't do is never offered. What they would rather skip shows when they look for it by name, or already do it.
  const list = found.filter((m) => { const a = answerFor(s, m.id).is; return s.profile.onHold ? !swap : a !== 'never' && (a !== 'rather' || !!asked || k.of !== 'all'); }), out = found.length - list.length, tight = !!(asked || k.gear || k.muscle || k.level || k.of !== 'all' || k.family !== 'all' || swap || k.sort !== 'area'), best = swap ? insteadOf(s, swap.id, swap.have) : null, filtered = !!(k.gear || k.muscle || k.level || (!swap && k.family !== 'all') || k.of !== 'all');
  const press = (id: string) => { if (!swap) go('movement', { id }); else { back(); change(`${nameOf(id)} instead of ${nameOf(swap.id)}.`, swap.make(id)); } };
  const sorted = asked ? list : [...list].sort((a, b) => Number(b.id === best) - Number(a.id === best) || (k.sort === 'name' ? a.name.localeCompare(b.name) : a.level - b.level)), groups = asked || k.sort === 'name' || swap ? [['', sorted]] as const : k.sort === 'level' ? levels.map((x) => [levelName[x], sorted.filter((m) => m.level === x)] as const) : families.map((x) => [familyName[x], sorted.filter((m) => m.family === x)] as const);
  const people: [string, string, ReactNode][] = [['all', 'All', <View key="a" style={[styles.badge, { backgroundColor: wash.leaf }]}><Icon name="dumbbell" tone="action" /></View>], ['favorites', 'Favorites', <View key="f" style={[styles.badge, { backgroundColor: wash.sun }]}><Icon name="heart" tone="care" /></View>], ...(mine.size ? [['mine', 'You', <Face key="m" me of={face.pal} />] as [string, string, ReactNode]] : []), ...pals.filter((x) => does(x).size).map((x): [string, string, ReactNode] => [x.id, x.name, <Face key={x.id} pal={{ ...x, today: undefined }} all={pals} of={face.pal} />])];
  const choice = (id: string, label: string, chosen: string | null) => <Tap key={id} testID={`by-${id}`} label={chosen ? `${label}: ${chosen}. Change it` : `Choose ${label.toLowerCase()}`} onPress={() => { set({}); go(`library-${id}`); }} style={styles.choice}><Txt role={chosen ? 'bodyStrong' : 'body'} tone={chosen ? 'action' : 'soft'}>{chosen ?? label}</Txt><Icon name="chevron-down" tone={chosen ? 'action' : 'soft'} box={size.iconSmall} /></Tap>;
  return <Paper testID="library" back>
    <Top title={swap ? `Instead of ${nameOf(swap.id).toLowerCase()}` : 'Movements'} />
    {s.profile.onHold ? <Aside title="On hold for now">Check with a doctor first. You can still look around.</Aside> : null}
    {talking ? <Hearing testID="find" sample="Something for my back" send="Look" onDone={(x) => { setTalking(false); if (x) setQuery(x); }} /> : <View style={styles.row}><View style={styles.grow}><Field hideLabel label="Search movements" placeholder={roomy ? 'Search' : 'Name, body part or everyday task'} value={query} onChangeText={setQuery} testID="find" /></View>{asked ? <IconButton icon="x" label="Clear the search" testID="find-clear" onPress={() => setQuery('')} /> : <IconButton icon="mic" label="Say what you are looking for" testID="find-mic" onPress={() => setTalking(true)} />}</View>}
    {asked ? null : <>
      {swap ? null : <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel="Whose movements" style={styles.out} contentContainerStyle={styles.whose}>{people.map(([id, name, mark]) => <Tap key={id} role="radio" testID={`of-${id}`} chosen={k.of === id} label={id === 'all' ? 'All movements' : id === 'favorites' ? 'Your favorites' : id === 'mine' ? 'Movements you have done' : `What ${name} has shared`} onPress={() => set({ of: id, ...(id === 'all' ? null : { family: 'all' }) })} style={styles.who}><View style={[styles.ring, k.of === id && styles.ringOn]}><Still>{mark}</Still></View><Txt role="caption" tone={k.of === id ? 'ink' : 'soft'}>{name}</Txt></Tap>)}</ScrollView>}
      {k.of === 'all' ? <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel="Part of the body" style={styles.out} contentContainerStyle={styles.slide}>{['all', ...families].map((x) => <Tap key={x} role="radio" testID={`family-${x}`} chosen={k.family === x} label={x === 'all' ? 'Whole body' : familyName[x as MovementItem['family']]} onPress={() => set({ family: x })} style={styles.choice}><Txt role={k.family === x ? 'bodyStrong' : 'body'} tone={k.family === x ? 'ink' : 'soft'}>{x === 'all' ? 'Whole body' : familyName[x as MovementItem['family']]}</Txt><View style={[styles.under, k.family === x && styles.underOn]} /></Tap>)}</ScrollView> : null}</>}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.out, styles.close]} contentContainerStyle={styles.slide}>{choice('gear', 'Equipment', k.gear && gearName[k.gear])}{choice('muscle', 'Muscle', k.muscle && muscles[k.muscle].name)}{choice('level', 'How hard', k.level && levelName[k.level])}{swap ? null : choice('sort', 'Order', k.sort === 'area' ? null : k.sort === 'level' ? 'Gentle first' : 'A to Z')}</ScrollView>
    {tight && !hurts ? <View style={styles.counted}><Txt tone="soft" accessibilityLiveRegion="polite" style={styles.grow}>{pal && list.length ? `${plural(list.length, 'movement')} ${pal.name} has shared` : plural(list.length, 'movement')}</Txt>{filtered ? <Link testID="clear" label="Clear" onPress={() => { setNear(false); keep({ ...all, sort: k.sort }); }} /> : null}</View> : null}
    {hurts ? <Aside title="Something hurts?"><Txt>Show us where, and we will work around it. We can't pick a movement to treat pain.</Txt><Links><Link testID="find-sore" label="Show where" onPress={() => go('sore')} /></Links></Aside>
      : !list.length ? <Txt>{k.of === 'favorites' && !s.favorites.length ? 'Tap the heart on a movement, and it waits here.' : out ? `${plural(out, 'movement')} fit your search, but not what you told us about your body.` : asked ? `Nothing for "${asked}". Try a part of the body, like legs or back.` : 'Nothing has all of these. Clear one of them.'}</Txt>
      : tight || roomy ? groups.map(([title, items]) => items.length ? <Rows key={title} title={title} items={items} best={best} swap={!!swap} onPress={press} /> : null) : groups.map(([title, items]) => items.length ? <Shelf key={title} title={title} items={items} onPress={press} /> : null)}
    {out && list.length ? <Links><Link tone="soft" icon="shield-check" testID="left-out" label={`${plural(out, 'movement')} left out for you`} onPress={() => go('limits')} /></Links> : null}
  </Paper>;
}
/** One part of the body along a line: gentle where it starts, hardest at the end. */
function Shelf({ title, items, onPress }: { title: string; items: readonly MovementItem[]; onPress: (id: string) => void }) {
  const styles = useStyles();
  return <Part title={title}><ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.out} contentContainerStyle={styles.shelf}>{items.map((m, i) => { const first = !i || items[i - 1].level !== m.level; return <Tap key={m.id} testID={`move-${m.id}`} label={`${m.name}, ${levelName[m.level]}, ${gearLine(m.gear)}`} onPress={() => onPress(m.id)} style={styles.stand}><View style={styles.picture}><Pic id={m.id} box={box.now} plain playing={false} /></View>
    <View style={styles.rail}><View style={[styles.railLine, !i && styles.railFirst, i === items.length - 1 && styles.railLast]} /><View style={[styles.railDot, first && styles.railOn]} /></View><Txt role="bodyStrong" style={styles.center}>{m.name}</Txt><Txt role="caption" tone="soft" style={styles.center}>{first ? levelName[m.level] : ' '}</Txt></Tap>; })}</ScrollView></Part>;
}
function Rows({ title, items, best, swap, onPress }: { title: string; items: readonly MovementItem[]; best: string | null; swap: boolean; onPress: (id: string) => void }) {
  const { s, go } = useForm(), { roomy } = useLook(), styles = useStyles();
  return <Part title={title || undefined}><View>{items.map((m, i) => { const a = answerFor(s, m.id), line = m.id === best ? 'Closest to what you had' : plain(a.is === 'help' ? a.help : a.is === 'rather' ? `${a.why}. Up to you.` : undefined) ?? gearLine(m.gear); return <View key={m.id} style={[styles.move, i === items.length - 1 && styles.last]}><Tap testID={`${swap ? 'pick' : 'move'}-${m.id}`} label={`${m.name}. ${line}. ${levelName[m.level]}`} onPress={() => onPress(m.id)} style={styles.moveTap}>{roomy ? null : <Pic id={m.id} box={box.pic} plain />}<View style={styles.grow}><Txt role="bodyStrong">{m.name}</Txt><Txt role="meta" tone="soft">{line}</Txt><View style={styles.level}><Hard level={m.level} /><Txt role="caption" tone="soft">{levelName[m.level]}</Txt></View></View></Tap>{swap ? <IconButton bare icon="eye" tone="soft" testID={`see-${m.id}`} label={`See how ${m.name} is done`} onPress={() => go('movement', { id: m.id })} /> : <Heart id={m.id} />}</View>; })}</View></Part>;
}

/* ---------------- choosing ---------------- */

const gearSays: Record<Gear | 'none', string> = { dumbbells: 'One or two of them', none: 'Only your own weight', bench: 'Flat or tilted', chair: 'One that stays still', step: 'A stair works too', wall: 'To lean on or push against' };
const near: Partial<Record<Place, Muscle>> = { neck: 'upper-back', elbow: 'front-arms', wrist: 'forearms', hip: 'glutes', knee: 'front-thighs', shin: 'calves', ankle: 'calves' };
function Chosen({ title, options, value, onPick, lead, testID }: { title: string; options: readonly { id: string; label: string; sub?: string }[]; value: string | null; onPick: (id: string | null) => void; lead?: ReactNode; testID: string }) {
  return <Below testID={testID}>{lead}<Picks label={title}>{options.map((x) => <Pick key={x.id} testID={`${testID}-${x.id}`} title={x.label} sub={x.sub} on={value === x.id || (!value && x.id === 'any')} onPress={() => onPick(x.id === 'any' ? null : x.id)} />)}</Picks></Below>;
}
export function ByGear() { const { back } = useForm(), [k, keep] = useLibrary(); return <Chosen testID="gear" title="Equipment" value={k.gear} options={[{ id: 'any', label: 'Anything' }, ...gearChoices.map((x) => ({ id: x, label: gearName[x], sub: gearSays[x] }))]} onPick={(x) => { keep({ gear: x as Gear }); back(); }} />; }
export function ByLevel() { const { back } = useForm(), [k, keep] = useLibrary(); return <Chosen testID="level" title="How hard" value={k.level ? `${k.level}` : null} options={[{ id: 'any', label: 'Any' }, ...levels.map((x) => ({ id: `${x}`, label: levelName[x], sub: x === 4 ? `${levelMeans[x]} ${extremeCare}` : levelMeans[x] }))]} onPick={(x) => { keep({ level: x ? (Number(x) as Level) : null }); back(); }} />; }
export function BySort() { const { back } = useForm(), [k, keep] = useLibrary(); return <Chosen testID="sort" title="Order" value={k.sort} options={[{ id: 'area', label: 'By part of the body' }, { id: 'level', label: 'Gentle first' }, { id: 'name', label: 'A to Z' }]} onPick={(x) => { keep({ sort: x as Look['sort'] }); back(); }} />; }
/** Point at the part you want to work, or read the names. */
export function ByMuscle() {
  const { back } = useForm(), styles = useStyles(), { short, roomy } = useLook(), [k, keep] = useLibrary(), pick = (muscle: Muscle | null) => { keep({ muscle }); back(); }, at = (w: Where) => { const m = (w.place in muscles ? w.place : near[w.place]) as Muscle | undefined; if (m) pick(m); };
  return <Chosen testID="muscle" title="Muscle" value={k.muscle} options={[{ id: 'any', label: 'Any' }, ...(Object.keys(muscles) as Muscle[]).map((x) => ({ id: x, label: muscles[x].name, sub: muscles[x].daily }))]} onPick={(x) => pick(x as Muscle | null)} lead={roomy ? null : <View><Figure testID="muscle-figure" tall={short ? box.figureShort : box.figure} kept={[]} picked={k.muscle ? { place: k.muscle } : null} onPick={at} /></View>} />;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, center: { textAlign: 'center' as const }, out: { marginHorizontal: -size.gutter },
  whose: { paddingHorizontal: size.gutter - space.s8, gap: space.s4 }, who: { minWidth: face.mark, alignItems: 'center', gap: space.s4 }, ring: { borderWidth: face.ring, borderColor: clear, borderRadius: box.full, padding: box.thin }, ringOn: { borderColor: c.action }, badge: { width: face.pal, height: face.pal, borderRadius: face.pal / 2, alignItems: 'center', justifyContent: 'center' },
  slide: { paddingHorizontal: size.gutter, gap: space.s20 }, close: { marginTop: -space.s16 }, under: { position: 'absolute', left: 0, right: 0, bottom: space.s4, height: box.underline, borderRadius: box.underline }, underOn: { backgroundColor: c.action }, choice: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s4 }, counted: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target },
  shelf: { paddingHorizontal: size.gutter - space.s8 }, stand: { width: box.figure / 3, alignItems: 'center', paddingHorizontal: space.s4 }, picture: { height: box.now, justifyContent: 'flex-end' }, rail: { alignSelf: 'stretch', height: space.s24, marginHorizontal: -space.s4, alignItems: 'center', justifyContent: 'center' }, railLine: { position: 'absolute', left: 0, right: 0, height: box.thin, backgroundColor: c.line }, railFirst: { left: part.half }, railLast: { right: part.half }, railDot: { width: box.goalMark, height: box.goalMark, borderRadius: box.goalMark, backgroundColor: c.quietDown }, railOn: { backgroundColor: c.action, width: box.nowDot, height: box.nowDot, borderRadius: box.nowDot },
  move: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: box.hair, borderBottomColor: c.line }, last: { borderBottomWidth: 0 }, moveTap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s12 }, level: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingTop: space.s4 }, hard: { flexDirection: 'row', gap: space.s2 }, hardMark: { width: roomy ? space.s16 : space.s12, height: box.dotOn, borderRadius: round.small, backgroundColor: c.line }, hardOn: { backgroundColor: c.action },
}));
