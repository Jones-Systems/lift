// What is coming. A day is a small pile of the same soft sheets as home, one for each reason it serves. A reason that is nearly left out
// says so, and one tap gives it a movement.
import { useState } from 'react';
import { View } from 'react-native';
import { movementById, movements, searchMovements } from '../../movements/data/movements';
import { answerFor, fits, helpFor, whyNot } from '../../whole/core/care';
import { addDays, dateNumber, longDay, sayDay, shortDate, shortDay, TODAY, weekOf } from '../../whole/core/dates';
import { addMove, countSets, moveWorkout, nameOf, plannedFrom, plural, removeMove, sayMove, setSets, swapMove, workoutOn } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, PlannedMove, SetGoal, Workout } from '../../whole/core/types';
import { Button, Field, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person } from '../../whole/person';
import { chart } from '../shared/tokens';
import { Both, For, Inside, Leaf, Line, MoveLine, Part, Pill, Pills, Sets, Slider, useTone } from './parts';
import { at, gutter } from './tokens';
import { heading } from './Ready';
import { adds, standIn, chaptersOf, FEW, fix, fixFor, mainFor, Name, options, reasonById, served, shiftInside, weekShare, weekStart, type Chapter, type Reason } from './why';
import { LoadSlider } from './sliders';

export function Plan() {
  const { s, go } = useForm(), first = weekStart();
  return <Leaf testID="plan" title="Your plan">{[0, 7].map((by) => <Week key={by} from={addDays(first, by)} title={by ? 'Next week' : 'This week'} />)}<Pills><Pill testID="plan-reasons" icon="pencil" label="Change your reasons" onPress={() => go('reasons')} /></Pills>{s.profile.onHold ? <Txt tone="soft">Your plan is on hold. Nothing here starts until you say it is fine.</Txt> : null}</Leaf>;
}
function Week({ from, title }: { from: string; title: string }) {
  const { s, change } = useForm(), styles = useStyles(), share = weekShare(s, from), most = Math.max(FEW * 2, ...share.map((x) => x.sets)), thin = share.filter((x) => x.thin).map((x) => ({ ...x, fix: fixFor(s, x.reason, from) })), on = from > TODAY ? sayDay : longDay;
  return <Part title={title} side={<Txt role="meta" tone="soft">{`${shortDate(from)} to ${shortDate(addDays(from, 6))}`}</Txt>}>
    {share.length ? <View style={styles.shares}>{share.map((x) => <ShareLine key={x.reason.id} {...x} most={most} />)}</View> : null}
    {thin.map(({ reason, sets, fix: way }) => <View key={reason.id} style={styles.thin}><Txt>{sets ? `Only ${plural(sets, 'set')} for ${reason.about}.` : `Nothing for ${reason.about} yet.`}</Txt>{way ? <Pills><Pill testID={`fix-${reason.id}`} icon="plus" label={`Add ${nameOf(way.id).toLowerCase()} on ${on(way.workout.date)}`} onPress={() => change(`${nameOf(way.id)} is added on ${on(way.workout.date)}, for ${reason.about}.`, (f) => fix(f, way))} /></Pills> : null}</View>)}
    <View>{weekOf(from).map((d) => <Day key={d} date={d} w={workoutOn(s, d)} />)}</View>
  </Part>;
}
/** How many sets a week has for a reason: solid for done, light for still to come. */
function ShareLine({ reason, sets, done, most }: { reason: Reason; sets: number; done: number; most: number }) {
  const styles = useStyles(), { roomy } = useLook(), deep = useTone(reason, true);
  return <View accessible accessibilityLabel={`${Name(reason)}: ${plural(sets, 'set')}, ${done} done`} style={[styles.share, roomy && styles.shareRoomy]}><Txt role="meta" numberOfLines={roomy ? 2 : 1} style={roomy ? undefined : styles.shareName}>{Name(reason)}</Txt><View style={roomy ? styles.shareWide : styles.shareRoom}><View style={[styles.shareBar, { width: `${(sets / most) * 100}%`, backgroundColor: deep }]}><View style={[styles.shareDone, { width: `${sets ? (done / sets) * 100 : 0}%` }]} /></View></View><Txt role="meta" digits>{plural(sets, 'set')}</Txt></View>;
}
function Day({ date, w }: { date: string; w?: Workout }) {
  const { s, go } = useForm(), styles = useStyles(), today = date === TODAY, past = date < TODAY, done = w?.done ? s.sessions.find((x) => x.id === w.done) : undefined, chapters = w ? chaptersOf<{ id: string; sets: SetGoal[] }>(s, done?.moves ?? w.moves) : [];
  const open = () => { if (w?.done) go('session', { id: w.done }); else if (w) go('day', { id: w.id }); };
  return <View style={styles.day}>
    <View style={styles.date}><Txt role="caption" tone={today ? 'action' : 'soft'}>{today ? 'Today' : shortDay(date)}</Txt><Txt role="sectionTitle" tone={w || today ? 'ink' : 'soft'} digits maxFontSizeMultiplier={1.3}>{`${dateNumber(date)}`}</Txt></View>
    {w ? <Tap testID={`plan-${w.id}`} label={`${longDay(date)}, ${w.name}, ${w.done ? 'done' : `${w.minutes} minutes`}. ${chapters.map((c) => `${heading(c.reason)}: ${c.moves.map((m) => nameOf(m.id)).join(', ')}`).join('. ')}`} onPress={open} style={styles.pile}>
      <View style={styles.pileHead}><Txt role="bodyStrong" style={styles.grow}>{w.name}</Txt><Txt role="meta" tone="soft" digits>{done ? `${done.minutes} min` : [w.time, `${w.minutes} min`].filter(Boolean).join(', ')}</Txt>{w.done ? <Icon name="circle-check" tone="action" box={size.iconSmall} /> : null}</View>
      {chapters.map((c, i) => <Slab key={c.key} c={c} last={i === chapters.length - 1} first={!i} />)}</Tap>
      : <View style={styles.restLine}><Txt tone="soft" style={styles.grow}>{past ? 'Rested' : 'Rest'}</Txt>{past || s.profile.onHold ? null : <IconButton bare icon="plus" tone="soft" testID={`plan-add-${date}`} label={`Add a workout on ${longDay(date)}`} onPress={() => go('add-workout', { date })} />}</View>}
  </View>;
}
function Slab({ c, last, first }: { c: Chapter<{ id: string; sets: SetGoal[] }>; last: boolean; first: boolean }) { const styles = useStyles(), tone = useTone(c.reason), { c: color } = useLook(); return <View style={[styles.slab, first && styles.slabFirst, last && styles.slabLast, { backgroundColor: c.reason ? tone : color.quiet }]}><Txt role="caption" tone="soft">{c.reason ? Name(c.reason) : 'The rest of you'}</Txt><Txt>{c.moves.map((m) => nameOf(m.id)).join(', ')}</Txt></View>; }

/* ---------------- one day ---------------- */

export function DayPage({ p }: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), w = s.workouts.find((x) => x.id === p.id); if (!w) return <Leaf title="Not in your plan now"><Button label="See your plan" onPress={() => go('plan')} /></Leaf>;
  const chapters = chaptersOf(s, w.moves), missing = s.profile.onHold ? [] : weekShare(s, addDays(w.date, -((new Date(`${w.date}T12:00:00Z`).getUTCDay() + 6) % 7))).filter((x) => x.sets < FEW && !chapters.some((c) => c.reason?.id === x.reason.id));
  return <Leaf testID="day" over={[sayDay(w.date), w.time].filter(Boolean).join(', ')} title={w.name}>
    <View style={styles.dayTop}><Txt tone="soft" digits>{`${w.minutes} min, ${plural(w.moves.length, 'movement')}, ${plural(countSets(w.moves), 'set')}`}</Txt>
      {w.done ? <Pills><Pill label="See what you did" onPress={() => go('session', { id: w.done! })} /></Pills> : s.live ? null : <Pills>{s.profile.onHold ? null : <Pill testID="day-start" icon="play" label={w.date === TODAY ? 'Start' : 'Do it today'} onPress={() => go('ready', { id: w.id })} />}<Pill testID="day-move" icon="calendar-days" label="Another day" onPress={() => go('move-day', { id: w.id })} /></Pills>}</View>
    <View style={styles.chapters}>{chapters.map((c) => <Group key={c.key} c={c} w={w} />)}</View>
    {missing.length && !w.done ? <Part title="Could use a little more"><View>{missing.map((x, i) => <Line key={x.reason.id} testID={`more-${x.reason.id}`} title={Name(x.reason)} sub={`${plural(x.sets, 'set')} this week`} last={i === missing.length - 1} onPress={() => go('add-move', { id: w.id, reason: x.reason.id })} />)}</View></Part> : null}
    {w.done ? null : <Pills><Pill testID="day-add" icon="plus" label="Add a movement" onPress={() => go('add-move', { id: w.id })} /></Pills>}
  </Leaf>;
}
function Group({ c, w }: { c: Chapter; w: Workout }) {
  const { s, go, change } = useForm(), styles = useStyles(), tone = useTone(c.reason), { c: color } = useLook(), locked = !!w.done, all = chaptersOf(s, w.moves).flatMap((x) => x.moves);
  return <View style={[styles.group, { backgroundColor: c.reason ? tone : color.quiet }]}><Txt role="sectionTitle" accessibilityRole="header" style={styles.groupName}>{heading(c.reason)}</Txt>
    {c.moves.map((m, i) => { const at0 = all.indexOf(m), not = locked ? null : whyNot(s, m.id), other = not ? standIn(s, m.id, all.map((x) => x.id)) : null, name = nameOf(m.id); return <View key={m.key} style={styles.move}>
      <MoveLine bare id={m.id} testID={`move-${m.id}`} sub={not ? `${not}.` : sayMove(m, s.profile.units)} last={i === c.moves.length - 1} onPress={() => go(locked ? 'movement' : 'planned', locked ? { id: m.id } : { id: w.id, key: m.key })} plain
        right={other ? undefined : locked ? undefined : <View style={styles.order}><IconButton bare icon="arrow-up" label={`${name} earlier`} testID={`up-${m.id}`} disabled={!at0} onPress={() => change(`${name} is earlier now.`, (f) => shiftInside(f, w.id, m.key, -1))} /><IconButton bare icon="arrow-down" label={`${name} later`} testID={`down-${m.id}`} disabled={at0 === all.length - 1} onPress={() => change(`${name} is later now.`, (f) => shiftInside(f, w.id, m.key, 1))} /></View>} />
      {other ? <Pills><Pill ground testID={`fix-${m.id}`} label={`${nameOf(other)} instead`} onPress={() => change(`${nameOf(other)} instead of ${name}.`, (f) => swapMove(f, w.id, m.key, other))} /></Pills> : null}</View>; })}</View>;
}

/* ---------------- one movement in a day ---------------- */

/** Its sets, what it is for, and everything that can change about it. */
export function Planned({ p }: { p: Params }) {
  const { s, go, back, change, set } = useForm(), styles = useStyles(), { short, roomy } = useLook(), w = s.workouts.find((x) => x.id === p.id), m = w?.moves.find((x) => x.key === p.key), [on, setOn] = useState<number | null>(null); if (!w || !m) return <Inside><Txt>This is no longer in your plan.</Txt></Inside>;
  const units = s.profile.units, x = on === null ? undefined : m.sets[on], put = (next: SetGoal) => set((f) => setSets(f, w.id, m.key, m.sets.map((y, i) => (i === on ? next : y)))), r = mainFor(s, m.id), name = nameOf(m.id), loaded = !/body/i.test(movementById[m.id].loadLabel), help = helpFor(s, m.id);
  return <Inside testID="planned">
    <View style={roomy ? undefined : styles.planTop}>{roomy || short ? null : <View style={styles.planPic}><Person id={m.id} /></View>}<View style={styles.planWords}><For reasons={served(s, m.id)} />{r ? <Txt>{adds(r, m.id)}</Txt> : <Txt>{movementById[m.id].everyday}</Txt>}{help ? <Txt role="meta" tone="soft">{help}</Txt> : null}{m.find ? <Txt role="meta" tone="soft">You find your weight the first time you do it.</Txt> : null}</View></View>
    <View><Sets id={m.id} sets={m.sets} now={on ?? undefined} onPick={(i) => setOn(on === i ? null : i)} />
      {x ? <View style={styles.fix}>{x.secs !== undefined ? <Slider testID="plan-secs" label="Seconds" unit="sec" value={x.secs} step={5} least={5} most={300} onChange={(secs) => put({ ...x, secs })} /> : <Slider testID="plan-reps" label="Reps" unit="reps" value={x.reps ?? 0} step={1} least={1} most={60} onChange={(reps) => put({ ...x, reps })} />}
        {loaded ? <LoadSlider testID="plan-load" value={x.load} onChange={(load) => put({ ...x, load })} /> : null}</View> : null}</View>
    <Pills><Pill testID="more-sets" icon="plus" label="One set more" onPress={() => { if (m.sets.length < 6) change(`${name}: ${plural(m.sets.length + 1, 'set')}.`, (f) => setSets(f, w.id, m.key, [...m.sets, { ...m.sets[m.sets.length - 1] }])); }} />{m.sets.length > 1 ? <Pill testID="fewer-sets" icon="minus" label="One set fewer" onPress={() => { setOn(null); change(`${name}: ${plural(m.sets.length - 1, 'set')}.`, (f) => setSets(f, w.id, m.key, m.sets.slice(0, -1))); }} /> : null}</Pills>
    <View><Line testID="plan-swap" title="Swap it" sub={r ? `For another that serves ${r.about}` : 'For another like it'} onPress={() => go('add-move', { id: w.id, key: m.key, title: `Instead of ${name.toLowerCase()}` })} /><Line testID="plan-how" title="How to do it" onPress={() => go('movement', { id: m.id })} last={w.moves.length < 2} />{w.moves.length > 1 ? <Line testID="plan-out" title="Take it out" plain last onPress={() => { back(); change(`${name} is out of ${w.name}.`, (f) => removeMove(f, w.id, m.key)); }} /> : null}</View>
  </Inside>;
}

/* ---------------- moving, adding, swapping ---------------- */

export function MoveDay({ p }: { p: Params }) {
  const { s, back, change } = useForm(), w = s.workouts.find((x) => x.id === p.id); if (!w) return null;
  const days = Array.from({ length: 11 }, (_, i) => addDays(TODAY, i)).filter((d) => d !== w.date && !workoutOn(s, d)?.done);
  return <Inside testID="move-day"><Txt tone="soft">{`${w.name} is on ${w.date === TODAY ? 'today' : longDay(w.date)}. A day that is taken changes places with it.`}</Txt><View>{days.map((d, i) => { const there = workoutOn(s, d); return <Line key={d} testID={`to-${d}`} title={sayDay(d)} sub={there ? `Changes places with ${there.name}` : undefined} right={there ? undefined : 'Free'} plain last={i === days.length - 1} onPress={() => { back(); change(`${w.name} is on ${d === TODAY ? 'today' : longDay(d)} now.`, (f) => moveWorkout(f, w.id, d)); }} />; })}</View></Inside>;
}
/** A movement for a day, or instead of another. The same reason always comes first. */
export function AddMove({ p }: { p: Params }) {
  const { s, back, go, change } = useForm(), [query, setQuery] = useState(''), coming = s.workouts.filter((x) => !x.done && x.date >= TODAY).sort((a, b) => a.date.localeCompare(b.date)), [day, setDay] = useState(p.id ?? coming[0]?.id), w = s.workouts.find((x) => x.id === day), from = w?.moves.find((m) => m.key === p.key), r = p.reason ? reasonById(s, p.reason) ?? null : from ? mainFor(s, from.id) : null, { roomy } = useLook();
  if (!w) return <Inside><Txt>There is no workout to add it to. Put one in your plan first.</Txt><Button kind="quiet" label="See your plan" onPress={() => go('plan')} /></Inside>;
  const taken = w.moves.map((m) => m.id), same = r ? options(s, r, taken) : [], family = from ? movementById[from.id]?.family : null, found = query.trim() ? searchMovements(movements, { query }).filter((m) => !taken.includes(m.id)) : null;
  const like = family ? movements.filter((m) => m.family === family && fits(s, m.id) && !taken.includes(m.id) && !same.slice(0, 5).includes(m)).slice(0, 4) : [], rest = r || from ? [] : movements.filter((m) => fits(s, m.id) && !taken.includes(m.id));
  const pick = (id: string) => { const words = from ? `${nameOf(id)} instead of ${nameOf(from.id)}.` : `${nameOf(id)} is in ${w.date === TODAY ? 'today' : longDay(w.date)}.`; back(); change(words, (f) => (from ? swapMove(f, w.id, from.key, id) : addMove(f, w.id, id))); };
  const row = (id: string, sub: string | null | undefined, last: boolean) => { const a = answerFor(s, id); return <MoveLine key={id} id={id} testID={`pick-${id}`} plain last={last} sub={a.is === 'never' ? `${a.why}, so Form leaves it out for now.` : a.is === 'rather' ? `${a.why}. Yours to choose.` : [a.help ? sub?.replace(/\.?$/, '.') : sub, a.help].filter(Boolean).join(' ')} onPress={a.is === 'never' ? undefined : () => pick(id)} right={a.is === 'never' ? undefined : <Txt role="meta" tone="soft">{roomy ? '' : amount(id)}</Txt>} />; };
  return <Inside testID="add-move">
    {p.id ? null : <Pills>{coming.slice(0, 4).map((x) => <Pill key={x.id} role="radio" testID={`on-${x.id}`} on={x.id === w.id} label={x.date === TODAY ? 'Today' : longDay(x.date)} onPress={() => setDay(x.id)} />)}</Pills>}
    <Field hideLabel label="Find a movement" placeholder="Find a movement" value={query} onChangeText={setQuery} testID="find-move" />
    {found ? found.length ? <View>{found.map((m, i) => row(m.id, mainFor(s, m.id) ? heading(mainFor(s, m.id)) : m.everyday, i === found.length - 1))}</View> : <Txt>No movement by that name. Try a part of the body, such as legs or back.</Txt>
      : <>{same.length ? <Part title={`${from ? 'Also for' : 'For'} ${r!.about}`}><View>{same.slice(0, 5).map((m, i) => row(m.id, adds(r!, m.id), i === Math.min(5, same.length) - 1))}</View></Part> : r ? <Txt>{`Nothing else for ${r.about} suits you right now.`}</Txt> : null}
        {like.length ? <Part title="Works the same part of you"><View>{like.map((m, i) => row(m.id, m.everyday, i === like.length - 1))}</View></Part> : null}
        <Pills><Pill testID="all-movements" label="Look by equipment or muscle" onPress={() => { back(); go('library', { id: w.id, ...(from ? { key: from.key } : {}) }); }} /></Pills>
        {rest.length ? <View>{rest.map((m, i) => row(m.id, mainFor(s, m.id) ? heading(mainFor(s, m.id)) : m.everyday, i === rest.length - 1))}</View> : null}</>}
  </Inside>;
}
const amount = (id: string) => { const m: PlannedMove = plannedFrom(id); return `${m.sets.length} × ${m.sets[0].secs ? `${m.sets[0].secs} sec` : m.sets[0].reps}`; };

const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, shares: { gap: space.s8 }, share: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, shareRoomy: { flexDirection: 'column', alignItems: 'flex-start', gap: space.s4, paddingBottom: space.s8 }, shareWide: { alignSelf: 'stretch' }, shareName: { flex: 2 }, shareRoom: { flex: 3 }, shareBar: { ...at.share, overflow: 'hidden', borderWidth: at.line, borderColor: c.line }, shareDone: { height: '100%', backgroundColor: chart.bar }, thin: { gap: space.s8 },
  day: { flexDirection: 'row', gap: space.s8, paddingVertical: space.s8 }, date: { ...at.day }, pile: { flex: 1 }, pileHead: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingBottom: space.s8, minHeight: size.target - space.s12, flexWrap: roomy ? 'wrap' : 'nowrap' }, restLine: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: size.target },
  slab: { paddingVertical: at.slab.paddingVertical, paddingHorizontal: at.slab.paddingHorizontal }, slabFirst: { borderTopLeftRadius: at.slab.borderRadius, borderTopRightRadius: at.slab.borderRadius }, slabLast: { borderBottomLeftRadius: at.slab.borderRadius, borderBottomRightRadius: at.slab.borderRadius },
  dayTop: { gap: space.s12 }, chapters: { gap: space.s8, marginHorizontal: -gutter + space.s8 }, group: { borderRadius: at.sheetRound, paddingHorizontal: space.s16, paddingVertical: space.s16 }, groupName: { paddingBottom: space.s4 }, move: {}, order: { flexDirection: 'row' },
  planTop: { flexDirection: 'row', gap: space.s16, alignItems: 'center' }, planPic: { width: at.mini, height: at.mini }, planWords: { flex: 1, gap: space.s8 }, fix: { gap: space.s8, paddingVertical: space.s8 },
}));
