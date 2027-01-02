// Every movement, by what it is for. Look by equipment, by part of the body or by muscle, keep favorites, and put one into a workout.
import { useState } from 'react';
import { View } from 'react-native';
import { levelMeans, levelName, levels, muscles, type Level, type MovementItem, type Muscle } from '../../movements';
import { aboutPain } from '../../movements/data/movements';
import { families, familyName, find, gearChoices, gearName, waysOut, type Active } from '../../movements/find';
import { BodyPair } from '../../whole/areas/snacks/Figure';
import { weekParts } from '../../whole/areas/snacks/week';
import { answerFor } from '../../whole/core/care';
import { longDay, TODAY } from '../../whole/core/dates';
import { addMove, nameOf, plural, swapMove } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { Field, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Inside, Pill, Pills } from './parts';
import { Band, Mark, OneOf, Pile, turn, type Tone } from './Pile';
import { at } from './tokens';
import { adds, anything, keep, keptBy, leadOf, mainFor, reasonsOf, type Finding } from './why';

export const findingOf = (f: Facts): Finding => keptBy(f).find ?? anything;
const useFinding = () => { const { s, set } = useForm(), now = findingOf(s); return [now, (next: Partial<Finding>) => set((f) => keep(f, { find: { ...findingOf(f), ...next } }))] as const; };
const byName: Record<Finding['by'], string> = { reason: 'By reason', part: 'By body part', level: 'Gentlest first', name: 'A to Z' };
type Group = { key: string; title: string; sub?: string; tone: Tone; lead?: string; items: MovementItem[] };

/** Movements in bands. A search keeps its own order, the best match first. */
function groupsOf(f: Facts, items: MovementItem[], by: Finding['by'], searching: boolean): Group[] {
  if (searching) return [{ key: 'found', title: plural(items.length, 'movement'), tone: 'aqua' as const, items }].filter((g) => g.items.length);
  const gentle = (a: MovementItem, b: MovementItem) => a.level - b.level, much = (list: MovementItem[]) => [...list].sort(gentle);
  if (by === 'name') return [{ key: 'name', title: 'A to Z', tone: 'aqua' as const, items: [...items].sort((a, b) => a.name.localeCompare(b.name)) }].filter((g) => g.items.length);
  if (by === 'level') return levels.map((x, i): Group => ({ key: `level-${x}`, title: levelName[x], sub: levelMeans[x], tone: turn[i % 3], items: items.filter((m) => m.level === x) })).filter((g) => g.items.length);
  if (by === 'part') return families.map((x, i): Group => ({ key: x, title: familyName[x], tone: turn[i % 3], items: much(items.filter((m) => m.family === x)) })).filter((g) => g.items.length);
  const reasons = reasonsOf(f), mine = reasons.map((r): Group => ({ key: r.id, title: `For ${r.about}`, tone: r.tone, lead: leadOf(f, r), items: much(items.filter((m) => mainFor(f, m.id)?.id === r.id)) }));
  return [...mine, { key: 'rest', title: reasons.length ? 'For all the rest of you' : 'Every movement', tone: 'white' as const, items: much(items.filter((m) => !mainFor(f, m.id))) }].filter((g) => g.items.length);
}
const SOME = 5;
/** With nothing left, what one wider choice would bring back. */
const wider: Record<Active['key'], string> = { query: 'Without those words', favorites: 'Not only favorites', gear: 'Any equipment', family: 'The whole body', muscle: 'Any muscle', level: 'Any level' };

/** `id` and `key` come from a workout: then tapping a movement puts it there in place of that one. `id` alone adds it. */
export function Library({ p }: { p: Params }) {
  const { s, go, back, home, change } = useForm(), [f, setF] = useFinding(), [query, setQuery] = useState(''), [open, setOpen] = useState<'gear' | 'family' | null>(null), [all, setAll] = useState<string[]>([]), [left, setLeft] = useState(false);
  const w = p.id ? s.workouts.find((x) => x.id === p.id && !x.done) : undefined, from = w?.moves.find((m) => m.key === p.key), filters = { query, gear: f.gear, family: f.family, muscle: f.muscle, level: f.level }, kept = { view: 'list' as const, sort: 'area' as const, favorites: s.favorites, limits: false };
  const found = find(filters, f.star, kept), never = found.filter((m) => !['yes', 'help'].includes(answerFor(s, m.id).is)), good = found.filter((m) => !never.includes(m) && !(w && w.moves.some((x) => x.id === m.id))), groups = groupsOf(s, good, f.by, !!query.trim()), hurts = aboutPain(query);
  const drop = (key: Active['key']) => { if (key === 'query') setQuery(''); else if (key === 'favorites') setF({ star: false }); else setF({ [key]: null }); };
  const take = (id: string) => { if (!w) return; const day = w.date === TODAY ? 'today' : longDay(w.date); home('plan'); go('day', { id: w.id }); change(from ? `${nameOf(id)} instead of ${nameOf(from.id)}.` : `${nameOf(id)} is in ${day}.`, (x) => (from ? swapMove(x, w.id, from.key, id) : addMove(x, w.id, id))); };
  const pick = (key: 'gear' | 'family') => setOpen(open === key ? null : key);
  return <Pile testID="library" title={from ? `Instead of ${nameOf(from.id).toLowerCase()}` : w ? `Add to ${w.date === TODAY ? 'today' : longDay(w.date)}` : 'Every movement'} intro={w ? 'Tap one to put it in.' : undefined}>
    <Band>
      <Field hideLabel label="Find a movement" placeholder="Find a movement" value={query} onChangeText={setQuery} testID="library-search" />
      <Pills>
        <Pill testID="by-gear" icon={open === 'gear' ? 'chevron-up' : 'chevron-down'} label={f.gear ? gearName[f.gear] : 'Equipment'} on={!!f.gear} onPress={() => pick('gear')} />
        <Pill testID="by-family" icon={open === 'family' ? 'chevron-up' : 'chevron-down'} label={f.family ? familyName[f.family] : 'Body part'} on={!!f.family} onPress={() => pick('family')} />
        <Pill testID="by-muscle" label={f.muscle ? muscles[f.muscle].short : 'Muscle'} on={!!f.muscle} onPress={() => go('library-muscle')} />
        <Pill testID="by-level" label={f.level ? levelName[f.level] : 'How hard'} on={!!f.level} onPress={() => go('library-level')} />
        <Pill testID="by-star" icon="star" label="Favorites" on={f.star} onPress={() => setF({ star: !f.star })} />
      </Pills>
      {open === 'gear' ? <OneOf quiet label="Equipment" testID="gear" value={f.gear ?? 'any'} options={[{ id: 'any' as const, label: 'Anything' }, ...gearChoices.map((id) => ({ id, label: gearName[id] }))]} onChange={(id) => { setF({ gear: id === 'any' ? null : id }); setOpen(null); }} /> : null}
      {open === 'family' ? <OneOf quiet label="Body part" testID="family" value={f.family ?? 'any'} options={[{ id: 'any' as const, label: 'All of me' }, ...families.map((id) => ({ id, label: familyName[id] }))]} onChange={(id) => { setF({ family: id === 'any' ? null : id }); setOpen(null); }} /> : null}
      <Count n={good.length} out={never.length} by={query.trim() ? null : f.by} onBy={() => go('library-sort')} />
    </Band>
    {hurts ? <Band tone="care" title="Does something hurt?" sub="Show Form where. It works around the spot, and tells you when to see someone."><Pills><Pill ground testID="library-sore" label="Show where" onPress={() => go('sore')} /></Pills></Band> : null}
    {groups.map((g, i) => { const shown = all.includes(g.key) || g.items.length <= SOME + 1 ? g.items : g.items.slice(0, SOME); return <Band key={g.key} tone={g.tone} title={g.title} sub={g.sub} testID={`group-${g.key}`} move={query.trim() || f.by === 'name' ? null : g.lead ?? g.items[0].id} live={!i}>
      <View>{shown.map((m, n) => <One key={m.id} m={m} pick={w ? () => take(m.id) : undefined} last={n === shown.length - 1} by={f.by} />)}</View>
      {shown.length < g.items.length ? <Pills><Pill ground={g.tone !== 'white'} testID={`all-${g.key}`} label={`All ${g.items.length}`} spoken={`Show all ${g.items.length}, ${g.title}`} onPress={() => setAll([...all, g.key])} /></Pills> : null}</Band>; })}
    {!good.length && !hurts ? <Band tone="sun" title={f.star && !s.favorites.length ? 'No favorites yet' : 'Nothing fits all of that'} sub={f.star && !s.favorites.length ? 'Tap a star beside a movement to keep it here.' : undefined}><Pills>{waysOut(filters, f.star, kept).slice(0, 3).map((x) => <Pill ground key={x.key} testID={`without-${x.key}`} label={`${wider[x.key]}: ${x.count}`} onPress={() => drop(x.key)} />)}</Pills></Band> : null}
    {never.length ? <Band tone="paper" title={`Left out for now: ${never.length}`} sub="By what you told Form about your body."><Pills><Pill ground testID="left-out" icon={left ? 'chevron-up' : 'chevron-down'} label={left ? 'Hide them' : 'Which, and why'} onPress={() => setLeft(!left)} /><Pill ground testID="to-limits" label="Change what’s hard" onPress={() => go('limits')} /></Pills>
      {left ? <View>{never.map((m, i) => <Left key={m.id} m={m} last={i === never.length - 1} onPress={() => (w ? back() : go('movement', { id: m.id }))} />)}</View> : null}</Band> : null}
  </Pile>;
}
function Count({ n, out, by, onBy }: { n: number; /** Left out by what they said about their body. */ out: number; by: Finding['by'] | null; onBy: () => void }) {
  const styles = useStyles();
  return <View style={styles.count}><Txt role="meta" tone="soft" testID="library-count" accessibilityLiveRegion="polite">{`${plural(n, 'movement')}${out ? `, ${out} left out for you` : ''}`}</Txt>{by ? <Tap testID="library-by" label={`${byName[by]}. Change the order`} onPress={onBy} style={styles.by}><Txt role="bodyStrong" tone="action">{byName[by]}</Txt></Tap> : null}</View>;
}
/** One movement. Its line opens it, and the star keeps it. */
function One({ m, last, pick, by }: { m: MovementItem; last: boolean; pick?: () => void; by: Finding['by'] }) {
  const { s, go, set } = useForm(), styles = useStyles(), { roomy } = useLook(), r = mainFor(s, m.id), help = answerFor(s, m.id).help, star = s.favorites.includes(m.id), why = (r && adds(r, m.id)) ?? m.everyday;
  return <View style={[styles.one, !last && styles.under]}><Tap testID={`open-${m.id}`} label={`${m.name}. ${why}${pick ? ' Put it in' : ''}`} onPress={pick ?? (() => go('movement', { id: m.id }))} style={styles.oneIn}>{roomy ? null : <Pic id={m.id} box={at.dockRound} plain />}
    <View style={styles.grow}><Txt role="bodyStrong">{m.name}</Txt><Txt role="meta">{r && by !== 'reason' ? `For ${r.about}. ${why}` : why}</Txt>{help ? <Txt role="meta" tone="soft">{help}</Txt> : null}</View></Tap>
    {pick ? null : <View style={styles.edge}><IconButton bare icon="star" on={star} tone={star ? 'action' : 'soft'} label={star ? `Take ${m.name} out of favorites` : `Keep ${m.name} as a favorite`} testID={`star-${m.id}`} onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== m.id) : [...f.favorites, m.id] }))} /></View>}</View>;
}
/** Left out. No picture of it, only its name and the reason in their own terms. */
function Left({ m, last, onPress }: { m: MovementItem; last: boolean; onPress: () => void }) {
  const { s } = useForm(), styles = useStyles(), a = answerFor(s, m.id);
  return <Tap label={`${m.name}. ${a.why}`} testID={`left-${m.id}`} onPress={onPress} style={[styles.left, !last && styles.under]}><Txt role="bodyStrong">{m.name}</Txt><Txt role="meta" tone="soft">{a.is === 'rather' ? `${a.why}. Yours to choose.` : `${a.why}.`}</Txt></Tap>;
}

/* ---------------- the choices with more in them ---------------- */

/** Point at the body, or pick the muscle by name. */
export function LibraryMuscle() {
  const { s, back } = useForm(), [f, setF] = useFinding(), styles = useStyles(), pick = (muscle: Muscle | null) => { setF({ muscle }); back(); };
  return <Inside testID="library-muscle"><View style={styles.bodies}><BodyPair parts={weekParts(s).map((x) => ({ ...x, done: 0, reps: 0, planned: 0 }))} chosen={f.muscle} onPick={pick} /></View>
    <Pills><Pill role="radio" testID="muscle-any" label="Any muscle" on={!f.muscle} onPress={() => pick(null)} />{(Object.keys(muscles) as Muscle[]).map((m) => <Pill key={m} role="radio" testID={`muscle-${m}`} label={muscles[m].short} on={f.muscle === m} onPress={() => pick(m)} />)}</Pills></Inside>;
}
export function LibraryLevel() {
  const { back } = useForm(), [f, setF] = useFinding(), pick = (level: Level | null) => { setF({ level }); back(); };
  return <Inside testID="library-level"><View><Mark testID="level-any" title="Any" on={!f.level} onPress={() => pick(null)} />{levels.map((x, i) => <Mark key={x} testID={`level-${x}`} title={levelName[x]} sub={levelMeans[x]} on={f.level === x} last={i === levels.length - 1} onPress={() => pick(x)} />)}</View></Inside>;
}
export function LibrarySort() {
  const { back } = useForm(), [f, setF] = useFinding(), ids = Object.keys(byName) as Finding['by'][];
  return <Inside testID="library-sort"><View>{ids.map((x, i) => <Mark key={x} testID={`sort-${x}`} title={byName[x]} on={f.by === x} last={i === ids.length - 1} onPress={() => { setF({ by: x }); back(); }} />)}</View></Inside>;
}

const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, count: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }, by: { minHeight: size.target, justifyContent: 'center' }, bodies: { alignSelf: 'stretch' },
  one: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, edge: { marginRight: -space.s12 }, oneIn: { flex: 1, minWidth: 0, ...at.rowPad, minHeight: size.target + space.s8, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, under: { borderBottomWidth: at.line, borderBottomColor: c.stageDeep }, left: { ...at.rowPad, minHeight: size.target, justifyContent: 'center', ...(roomy && { gap: space.s4 }) },
}));
