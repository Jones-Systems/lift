// A planned workout as rows: each movement with every set in view. A row opens where it stands to see, swap, move or take out.
import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { movementById, movements, searchMovements } from '../../movements/data/movements';
import { useInputType } from '../../variants/a/theme';
import { answerFor } from '../../whole/core/care';
import { settle } from '../../whole/areas/body/plan';
import { addDays, dateNumber, longDay, shortDay, TODAY } from '../../whole/core/dates';
import { addMove, cuesFor, lastTime, moveWorkout, nameOf, removeMove, shiftMove, shorten, swapMove, workoutOn } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { PlannedMove, Workout } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { wash } from '../shared/tokens';
import type { Picking } from './Bar';
import { CueLine } from './Cues';
import { goodToAdd, MOST, moreSets, near } from './edits';
import { useGlance, useOpen } from './glance';
import { Act, Big, each, Last, Link, Sets, Steady, Unfold, useKeepInView } from './parts';
import { sizes } from './tokens';

/* ---------------- choosing a movement ---------------- */

/** A few that fit, then every movement by name. What someone can't do says why and can't be picked. */
export function Finder({ offers, taken, onPick, label, onAll }: { /** Opens all of them, by body part and equipment. */ onAll?: () => void; offers: readonly string[]; taken: readonly string[]; onPick: (id: string) => void; label: string }) {
  const { s } = useForm(), styles = useStyles(), { c } = useLook(), type = useInputType('body'), [words, setWords] = useState(''), asked = words.trim();
  const list = asked ? searchMovements(movements, { query: asked }).filter((m) => !taken.includes(m.id)).slice(0, 8).map((m) => m.id) : offers;
  return <View testID="finder" accessibilityLabel={label} style={styles.finder}>
    {list.map((id) => { const a = answerFor(s, id), never = a.is === 'never', note = never || a.is === 'rather' ? a.why : a.help ?? movementById[id].everyday; return <Tap key={id} testID={`pick-${id}`} disabled={never} label={`${nameOf(id)}. ${note ?? ''}`} onPress={() => onPick(id)} style={styles.offer}><Pic id={id} box={sizes.picSmall} plain playing={!never} /><View style={styles.grow}><Txt role="bodyStrong" tone={never ? 'soft' : 'ink'}>{nameOf(id)}</Txt><Txt role="meta" tone="soft">{note}</Txt></View>{never ? null : <Icon name="plus" tone="action" />}</Tap>; })}
    {asked && !list.length ? <Txt tone="soft">No movement by that name. Try a part of the body, like legs or back.</Txt> : null}
    <View style={styles.search}><Icon name="search" tone="soft" box={size.iconSmall} /><TextInput testID="find" accessibilityLabel="Find any movement" placeholder="Find any movement" placeholderTextColor={c.soft} value={words} onChangeText={setWords} {...type.scaling} style={[type.style, styles.input]} /></View>
    {onAll ? <Link testID="finder-all" label="Look through every movement" onPress={onAll} /> : null}
  </View>;
}

/* ---------------- one movement ---------------- */

export function MoveRow({ w, m, at, picking, open, onOpen, past, still }: { w: Workout; m: PlannedMove; at: number; picking: Picking; open: boolean; onOpen: () => void; /** Shows the last time in place of the plan. */ past?: boolean; /** Done, or only to read. */ still?: boolean }) {
  const { s } = useForm(), styles = useStyles(), { narrow, roomy } = useLook(), last = past ? lastTime(s, m.id) : null, name = nameOf(m.id), note = each(m.id), done = w.done ? s.sessions.find((x) => x.id === w.done)?.moves.find((x) => x.id === m.id)?.sets : undefined;
  const sets = done ?? picking.shown(w.id, m), { floor } = useGlance(), held = useKeepInView(picking.pick?.workout === w.id && picking.pick.key === m.key, floor);
  return <View testID={`row-${m.id}`} style={styles.row}>
    <View ref={held} collapsable={false} style={styles.held}><View style={styles.beside}>
      <Tap label={`${name}, picture`} onPress={onOpen} style={styles.pic}><Pic id={m.id} box={narrow ? sizes.picSmall : sizes.pic} plain /></Tap>
      <View style={styles.grow}>
        <Tap testID={`open-${m.id}`} label={`${name}${note ? `, ${note}` : ''}`} open={open} onPress={onOpen} style={styles.name}><View style={styles.title}><Big as={sizes.name}>{name}</Big>{note ? <Txt role="meta" tone="soft">{note}</Txt> : null}</View><Icon name={open ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap>
        {roomy ? null : <Marks {...{ w, m, sets, last, past, done, still, picking, open }} />}
      </View>
    </View>
    {roomy ? <Marks {...{ w, m, sets, last, past, done, still, picking, open }} /> : null}</View>
    <Unfold open={open}><Inside w={w} m={m} at={at} still={still || !!w.done} onGone={onOpen} /></Unfold>
  </View>;
}
function Marks({ w, m, sets, last, past, done, still, picking, open }: { w: Workout; m: PlannedMove; sets: PlannedMove['sets']; last: ReturnType<typeof lastTime>; past?: boolean; done?: PlannedMove['sets']; still?: boolean; picking: Picking; open: boolean }) {
  const { change } = useForm();
  if (past) return last ? <Sets id={m.id} sets={last.sets} kinds="last" /> : <Txt tone="soft">First time</Txt>;
  return <Sets id={m.id} sets={sets} find={m.find} testID={`set-${m.id}`} kinds={done ? 'done' : (i) => (picking.isOn(w.id, m.key, i) ? 'picked' : 'plan')} onPick={done || still ? undefined : (i) => picking.choose(w.id, m, i)} more={open && !done && !still && m.sets.length < MOST ? () => change(`${nameOf(m.id)}: one more set.`, (f) => moreSets(f, w.id, m.key)) : undefined} />;
}
/** What a row holds when it is open: how it is done, the last time, and what can change. */
function Inside({ w, m, at, still, onGone }: { w: Workout; m: PlannedMove; at: number; still?: boolean; onGone: () => void }) {
  const { s, change } = useForm(), open = useOpen(), styles = useStyles(), { roomy, narrow } = useLook(), [swap, setSwap] = useState(false), name = nameOf(m.id), a = answerFor(s, m.id), help = a.help ?? (a.why ? `${a.why}.` : null), taken = w.moves.map((x) => x.id), cues = cuesFor(s, m.id).filter((x) => !x.hidden);
  return <View style={styles.inside}>
    <View style={roomy || narrow ? styles.stack : styles.show}><View style={roomy || narrow ? styles.personWide : styles.person}><Person id={m.id} /></View><View style={[styles.cues, !(roomy || narrow) && styles.grow]}>{cues.map((x) => <CueLine key={x.text} plain text={x.text} />)}{help ? <Txt tone="care">{help}</Txt> : null}{m.why ? <Txt tone="soft">{m.why}</Txt> : null}</View></View>
    <Last id={m.id} />
    {still ? null : swap ? <View style={styles.stack}><Finder onAll={() => open('library', { to: w.id, swap: m.key })} label={`Instead of ${name}`} offers={near(s, m.id, taken)} taken={taken} onPick={(id) => { setSwap(false); change(`${nameOf(id)} instead of ${name}.`, (f) => swapMove(f, w.id, m.key, id)); }} /><Link label={`Keep ${name}`} onPress={() => setSwap(false)} /></View>
      : <View style={styles.acts}><Act testID={`swap-${m.id}`} icon="repeat" label="Swap" onPress={() => setSwap(true)} />
        {at ? <Act icon="arrow-up" label="Earlier" spoken={`Do ${name} earlier`} testID={`earlier-${m.id}`} onPress={() => change(`${name} is now earlier.`, (f) => shiftMove(f, w.id, m.key, -1))} /> : null}{at < w.moves.length - 1 ? <Act icon="arrow-down" label="Later" spoken={`Do ${name} later`} testID={`later-${m.id}`} onPress={() => change(`${name} is now later.`, (f) => shiftMove(f, w.id, m.key, 1))} /> : null}
        {w.moves.length > 1 ? <Act icon="trash-2" label="Take out" spoken={`Take out ${name}`} testID={`out-${m.id}`} onPress={() => { onGone(); change(`${name} is out of ${w.name}.`, (f) => removeMove(f, w.id, m.key)); }} /> : null}</View>}
    <Link testID={`about-${m.id}`} label={`Everything about ${name.toLowerCase()}`} onPress={() => open('movement', { id: m.id })} />
  </View>;
}

/* ---------------- a whole workout ---------------- */

/** The rows of a planned workout, then what can change about the whole of it. */
export function WorkoutRows({ w, picking, past, still, part, startOpen }: { w: Workout; picking: Picking; past?: boolean; still?: boolean; /** Opens with this ready. */ part?: 'move' | 'add' | null; startOpen?: string }) {
  const { s, change } = useForm(), open = useOpen(), styles = useStyles(), [row, setRow] = useState<string | null>(startOpen ?? null), [ask, setAsk] = useState<'move' | 'add' | null>(part ?? null), fixed = still || !!w.done, taken = w.moves.map((m) => m.id);
  const rows = w.moves.map((m, i) => <MoveRow key={m.key} w={w} m={m} at={i} picking={picking} past={past} still={still} open={row === m.key} onOpen={() => setRow(row === m.key ? null : m.key)} />);
  if (fixed) return <View>{rows}</View>;
  const whole = <View key="whole" style={styles.foot}>
    <View style={styles.acts}><Act testID="add" icon="plus" label="Add" spoken="Add a movement" on={ask === 'add'} onPress={() => setAsk(ask === 'add' ? null : 'add')} /><Act testID="move" icon="calendar-days" label="Another day" on={ask === 'move'} onPress={() => setAsk(ask === 'move' ? null : 'move')} />
      {w.minutes > 20 ? <Act testID="shorter" icon="timer" label="Only 20 min" onPress={() => change(`${w.name} is now 20 minutes.`, (f) => shorten(f, w.id))} /> : null}</View>
    <Unfold open={ask === 'add'}><View style={styles.ask}><Finder onAll={() => open('library', { to: w.id })} label="Add a movement" offers={goodToAdd(s, w.moves)} taken={taken} onPick={(id) => { setAsk(null); change(`${nameOf(id)} is in ${w.name}.`, (f) => addMove(f, w.id, id)); }} /></View></Unfold>
    <Unfold open={ask === 'move'}><Days w={w} onDone={() => setAsk(null)} /></Unfold>
  </View>;
  // Opened to change the whole of it: that comes first, and the movements follow.
  return <View>{past ? null : <Unfit w={w} />}{part ? [whole, ...rows] : [...rows, whole]}</View>;
}
/** A movement in the plan that no longer suits what they told Form: why, and one tap to put in ones that do. */
function Unfit({ w }: { w: Workout }) {
  const { s, change } = useForm(), styles = useStyles(), fitted = useMemo(() => settle(s).workouts.find((x) => x.id === w.id)?.moves ?? w.moves, [s, w]);
  // Only what the plan itself would change, so a movement someone chose to keep is never brought up again.
  const out = w.moves.filter((m) => !fitted.some((x) => x.id === m.id)).map((m) => ({ id: m.id, a: answerFor(s, m.id) })).filter((x) => x.a.is === 'never' || x.a.is === 'rather');
  if (!out.length) return null;
  return <View testID={`unfit-${w.id}`} style={styles.unfit}>{out.map((x) => <Txt key={x.id} tone="care"><Txt role="bodyStrong" tone="care">{`${nameOf(x.id)} ${x.a.is === 'never' ? 'doesn’t' : 'may not'} suit you now. `}</Txt>{`${x.a.why}.`}</Txt>)}
    <View style={styles.beside}><Act testID="fit-plan" icon="repeat" label={out.length > 1 ? 'Swap them for ones that fit' : 'Swap it for one that fits'} onPress={() => change('Your plan fits what you told Form.', (f) => settle(f))} /></View></View>;
}
/** The next days as tall round marks. A day that has a workout changes places with this one. */
function Days({ w, onDone }: { w: Workout; onDone: () => void }) {
  const { s, change } = useForm(), styles = useStyles(), days = Array.from({ length: 12 }, (_, i) => addDays(TODAY, i));
  return <View style={styles.ask}><View style={styles.days}>{days.map((d) => { const there = workoutOn(s, d), here = d === w.date, shut = !!there?.done; return <Tap key={d} testID={`to-${d}`} disabled={here || shut} chosen={here} label={`${longDay(d)} ${dateNumber(d)}${here ? ', it is here now' : there ? `, changes places with ${there.name}` : ', free'}`} onPress={() => { onDone(); change(`${w.name} is now on ${d === TODAY ? 'today' : longDay(d)}.${there ? ` ${there.name} took its place.` : ''}`, (f) => moveWorkout(f, w.id, d)); }} style={[styles.day, there && styles.dayTaken, here && styles.dayHere]}>
    <Steady to={1.1}><Txt role="caption" tone={here ? 'onAction' : 'soft'}>{shortDay(d)}</Txt><Txt role="bodyStrong" digits tone={here ? 'onAction' : 'ink'}>{`${dateNumber(d)}`}</Txt></Steady></Tap>; })}</View>
    <Txt role="meta" tone="soft">A day in green already has a workout. The two change places.</Txt></View>;
}
const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, unfit: { gap: space.s8, paddingTop: space.s8, paddingBottom: space.s12 }, row: { paddingVertical: sizes.rowGap, gap: space.s8 }, held: { gap: space.s8 }, beside: { flexDirection: 'row', gap: narrow ? space.s8 : space.s12 }, pic: { justifyContent: 'flex-start' }, name: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingBottom: space.s8 }, title: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.s8 },
  inside: { paddingTop: space.s16, paddingBottom: space.s12, gap: space.s16 }, show: { flexDirection: 'row', gap: space.s16, alignItems: 'center' }, stack: { gap: space.s12 }, person: { ...sizes.beside, ...sizes.person }, personWide: { ...sizes.person }, cues: { gap: space.s8 }, acts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  finder: { gap: space.s4 }, offer: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: sizes.day1.minHeight, paddingVertical: space.s4 }, search: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: space.s16, backgroundColor: wash.leafPale, ...sizes.field, marginTop: space.s4 }, input: { flex: 1, minWidth: 0, color: c.ink, paddingVertical: space.s12, outlineWidth: 0 },
  foot: { paddingTop: space.s12, gap: space.s4 }, ask: { paddingTop: space.s12, gap: space.s12 }, days: { flexDirection: 'row', flexWrap: 'wrap', gap: roomy ? space.s12 : space.s8 }, day: { ...sizes.dayPick, alignItems: 'center', justifyContent: 'center', backgroundColor: wash.leafPale }, dayTaken: { backgroundColor: c.quietDown }, dayHere: { backgroundColor: c.action },
}));
