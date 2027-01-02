// What is in a planned workout, and every way to change it. Plan and a workout's own page both show this.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { helpFor, mayChoose } from '../../core/care';
import { TODAY } from '../../core/dates';
import { cuesFor, nameOf, perSide, plural, removeMove, sayAmount, sayLoad, sayMove, saySet, setSets } from '../../core/facts';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import type { PlannedMove, SetGoal, Workout } from '../../core/types';
import { Arrive, Button, Buttons, Icon, IconButton, Note, Row, Rows, Section, Segments, Stack, Stepper, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Person, Pic } from '../../person';
import { useShowing } from '../../place';
import { Log } from './Log';
import { Order } from './Order';
import { canGo, capital, dayIs, dayWord, edit, goTo, keepAnyway, leaveOut, loggedOn, modeOf, place, placeName, placeOf, placesOf, sayPlace, sayShifts, setMode, setOrder, shiftsFor, SHORT, swapsFor, workAround, type Mode } from './changes';
import { sizes } from './tokens';

const MOST = 6, CUE = 4200;
const modes = [{ id: 'plan', label: 'As planned' }, { id: 'light', label: 'Lighter' }, { id: 'short', label: 'Shorter' }] as const;
const said: Record<Mode, (name: string) => string> = { plan: (n) => `${n} is back as planned.`, light: (n) => `${n} is lighter: less weight, or fewer reps.`, short: (n) => `${n} is now ${SHORT} minutes: 3 movements, 2 sets each.` };

/** Everything about one workout below its title. */
export function WorkoutPlan({ w, opened }: { w: Workout; /** A movement that is open from the start. */ opened?: string }) {
  const { s, go, change } = useForm(), { start } = useWorkout(), { roomy, narrow } = useLook(), [open, setOpen] = useState<string | null>(opened ?? null), [order, setOrdering] = useState(false), log = w.done ? loggedOn(s, w.date) : undefined, hold = s.profile.onHold, today = w.date === TODAY, mode = modeOf(s, w.id), going = s.live?.workoutId === w.id, missed = dayIs(s, w.date) === 'missed';
  if (log) return <Stack gap="s20"><Log moves={log.moves} /><Button kind="quiet" label="Open it in Progress" testID="open-log" onPress={() => go('session', { id: log.id })} /></Stack>;
  // Beside the title there is no room for this at large text.
  const turn = going || w.moves.length < 2 ? undefined : order ? 'Done' : 'Change order', flip = () => { setOrdering(!order); setOpen(null); };
  const bring = () => { const shifts = shiftsFor(s, w.id, TODAY); change(sayShifts(shifts), (f) => place(f, shifts)); };
  return <Stack gap="s24">
    {hold ? <Note kind="care" icon="shield-check" title="Check with a doctor first">You can read your plan and move days in the meantime.</Note> : null}
    <Buttons>{going ? <Button fill icon="play" testID="day-start" label="Back to your workout" onPress={() => start()} /> : <>
      {hold ? null : today ? <Button fill icon="play" testID="day-start" label="Start" onPress={() => start(w)} /> : canGo(s, w.id, TODAY) ? <Button fill testID="day-today" label="Do it today" onPress={bring} /> : null}
      <Button fill kind="quiet" icon="calendar-days" testID="day-move" label="Move" spoken={`Move ${w.name} to another day`} onPress={() => go('move-day', { id: w.id })} /></>}</Buttons>
    <Places w={w} />
    {going ? null : <Around w={w} />}
    {going || hold ? null : <Segments testID="mode" label="How much" options={narrow ? modes.map((x) => (x.id === 'plan' ? { ...x, label: 'Planned' } : x)) : modes} value={mode} onChange={(how) => change(said[how](w.name), (f) => setMode(f, w.id, how))} />}
    <Section title={plural(w.moves.length, 'movement')} action={roomy ? undefined : turn} onAction={flip}>
      {roomy && turn ? <Button small kind="quiet" label={turn} onPress={flip} /> : null}
      {order ? <Order moves={w.moves} onOrder={(keys, words) => change(words, (f) => setOrder(f, w.id, keys))} /> : <Rows>{w.moves.map((m) => <Move key={m.key} w={w} m={m} open={open === m.key} locked={going} onOpen={() => setOpen(open === m.key ? null : m.key)} />)}</Rows>}
      {going ? <Txt tone="soft">This one is under way, so change it from the workout itself.</Txt> : order ? null : <Button kind="quiet" icon="plus" testID="day-add" label="Add a movement" onPress={() => go('add-move', { id: w.id })} />}
    </Section>
    {going ? null : <Button kind="plain" testID="leave-out" label={missed ? 'Let this one go' : 'Take this workout out of the plan'} onPress={() => change(`${w.name} is out of your plan ${dayWord(w.date) === 'today' ? 'for today' : `for ${dayWord(w.date)}`}.`, (f) => leaveOut(f, w.id))} />}
  </Stack>;
}

/** One tap to do this workout in another place. Nothing shows for someone who trains in one place. */
export function Places({ w }: { w: Workout }) {
  const { s, change } = useForm(), list = placesOf(s, w.id); if (!list.length || w.done || s.live?.workoutId === w.id) return null;
  return <Segments testID="where" label="Where" options={list.map((id) => ({ id, label: placeName(s, id) }))} value={placeOf(s, w.id)} onChange={(to) => change(sayPlace(s, w.id, to), (f) => goTo(f, w.id, to))} />;
}

/** Shown only when something in the workout does not suit this person: how many, one button to change them, and each reason behind a tap. */
export function Around({ w, left }: { w: Workout; /** Keeps the button on the left, where the round Coach button would cover it. */ left?: boolean }) {
  const { s, go, change } = useForm(), styles = useStyles(), { roomy, narrow } = useLook(), [why, setWhy] = useState(false), swaps = swapsFor(s, w); if (!swaps.length) return null;
  const many = swaps.length > 1, any = swaps.some((x) => x.to), stuck = !any && w.moves.length === 1, title = `${plural(swaps.length, 'movement')} to ${any ? 'swap' : stuck ? 'change' : 'leave out'}`;
  const fix = () => (stuck ? go('add-move', { id: w.id, key: swaps[0].m.key }) : change(`${w.name} now works around that.`, (f) => edit(f, w.id, (x) => workAround(x, w.id))));
  return <Note kind="care"><View style={styles.around}>
    <View style={roomy || narrow || left ? styles.aroundUnder : styles.aroundLine}>
      <Tap testID="why" label={`${title}. ${many ? 'They' : 'It'} may not suit you now.`} hint={why ? 'Hides the reasons' : 'Shows the reasons'} open={why} onPress={() => setWhy(!why)} style={styles.aroundWords}><Txt role="bodyStrong" tone="care">{title}</Txt><View style={styles.aroundWhy}><Txt role="meta" tone="care">{why ? 'Hide why' : 'See why'}</Txt><Icon name={why ? 'chevron-up' : 'chevron-down'} tone="care" box={size.iconSmall} /></View></Tap>
      <Button small kind="quiet" testID="work-around" style={styles.onChosen} label={stuck ? 'Choose another' : `${any ? 'Swap' : 'Take'} ${many ? 'them' : 'it'}${any ? '' : ' out'}`} onPress={fix} /></View>
    {why ? <Arrive fast rise={0} style={styles.reasons}>{swaps.map(({ m, why: reason, to }) => <View key={m.key} style={styles.reason}>
      <Txt role="bodyStrong" tone="care">{nameOf(m.id)}</Txt><Txt tone="care">{`${reason}. ${to ? `${nameOf(to)} could take its place.` : stuck ? 'You could choose another.' : 'You could leave it out for now.'}`}</Txt>
      {mayChoose(s, m.id) ? <Button small kind="quiet" style={styles.keep} testID={`keep-${m.id}`} label="Keep it" spoken={`Keep ${nameOf(m.id)}`} onPress={() => change(`${nameOf(m.id)} stays in your plan.`, (f) => keepAnyway(f, [m.id]))} /> : null}</View>)}</Arrive> : null}
  </View></Note>;
}

function Move({ w, m, open, locked, onOpen }: { w: Workout; m: PlannedMove; open: boolean; locked: boolean; onOpen: () => void }) {
  const { s } = useForm(), name = nameOf(m.id), units = s.profile.units;
  return <View><Row testID={`move-${m.id}`} left={open ? undefined : <Pic id={m.id} />} title={name} sub={open ? `${plural(m.sets.length, 'set')}${perSide(m.id) ? ', each side' : ''}` : sayMove(m, units)} open={open} onPress={onOpen} />{open ? <Arrive rise={0} fast><Opened w={w} m={m} locked={locked} /></Arrive> : null}</View>;
}

/** The movement in full: the person, every set, and the cues passing along the bottom. */
function Opened({ w, m, locked }: { w: Workout; m: PlannedMove; locked: boolean }) {
  const { s, go, change } = useForm(), styles = useStyles(), { roomy, narrow } = useLook(), [large, setLarge] = useState(false), [editing, setEditing] = useState<number | null>(null), name = nameOf(m.id), units = s.profile.units, stacked = large || roomy || narrow;
  const save = (sets: SetGoal[], words: string) => change(words, (f) => edit(f, w.id, (x) => setSets(x, w.id, m.key, sets)));
  const set = editing === null ? undefined : m.sets[editing];
  return <View style={styles.opened}>
    <View style={stacked ? styles.under : styles.beside}>
      <View style={[styles.picture, stacked && styles.pictureLarge]}><Person id={m.id} />{roomy || narrow ? null : <View style={styles.corner}><IconButton icon={large ? 'x' : 'maximize-2'} testID="enlarge" label={large ? 'Make the picture smaller' : 'Make the picture larger'} onPress={() => setLarge(!large)} /></View>}</View>
      <View style={stacked ? styles.setsWide : styles.sets}>{m.sets.map((x, i) => {
        const inside = <><Txt role="meta" tone="soft" digits style={styles.number}>{`${i + 1}`}</Txt><View style={stacked ? styles.setBeside : styles.setWords}><Txt role="bodyStrong" digits>{sayAmount(x)}</Txt>{x.load ? <Txt role={stacked ? 'bodyStrong' : 'meta'} tone={stacked ? 'ink' : 'soft'} digits>{sayLoad(x, m.id, units)}</Txt> : m.find ? <Txt role="meta" tone="soft">Find your weight</Txt> : null}</View></>;
        return locked ? <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${saySet(x, m.id, units)}`} style={styles.set}>{inside}</View>
          : <Tap key={i} testID={`set-${i + 1}`} label={`Set ${i + 1}, ${saySet(x, m.id, units)}`} hint="Change this set" chosen={editing === i} onPress={() => setEditing(editing === i ? null : i)} style={[styles.set, styles.setTap, editing === i && styles.setOn]}>{inside}<Icon name={editing === i ? 'chevron-up' : 'pencil'} tone="soft" box={space.s16} /></Tap>;
      })}</View>
    </View>
    {set && editing !== null ? <SetEditor key={editing} id={m.id} set={set} number={editing + 1} many={m.sets.length} find={!!m.find} onSave={(next, all) => { setEditing(null); save(m.sets.map((x, i) => (all || i === editing ? { ...x, ...next } : x)), all ? `${name}: every set is ${saySet(next, m.id, units)}.` : `${name}, set ${editing + 1}: ${saySet(next, m.id, units)}.`); }} /> : null}
    <CueLine id={m.id} />
    {helpFor(s, m.id) ? <Note kind="care" icon="shield-check">{helpFor(s, m.id)}</Note> : null}
    {m.why ? <Txt tone="soft">{m.why}</Txt> : null}
    {locked ? null : <>
      <View style={styles.count}><Txt role="bodyStrong" style={styles.grow}>Sets</Txt><View style={styles.counter}><Stepper testID="sets" label={`sets of ${name}`} value={`${m.sets.length}`} downOff={m.sets.length <= 1} upOff={m.sets.length >= MOST}
        onDown={() => { setEditing(null); save(m.sets.slice(0, -1), `${name}: ${plural(m.sets.length - 1, 'set')}.`); }} onUp={() => save([...m.sets, { ...m.sets[m.sets.length - 1] }], `${name}: ${plural(m.sets.length + 1, 'set')}.`)} /></View></View>
      <Buttons><Button fill small kind="quiet" icon="repeat" testID={`swap-${m.id}`} label="Swap" spoken={`Swap ${name} for another movement`} onPress={() => go('add-move', { id: w.id, key: m.key })} /><Button fill small kind="quiet" icon="person-standing" label="How to do it" onPress={() => go('movement', { id: m.id })} /></Buttons>
      {w.moves.length > 1 ? <Button small kind="plain" testID={`out-${m.id}`} label="Take it out" spoken={`Take ${name} out of this workout`} onPress={() => change(`${name} is out of this workout.`, (f) => edit(f, w.id, (x) => removeMove(x, w.id, m.key)))} /> : null}
    </>}
  </View>;
}
function SetEditor({ id, set, number, many, find, onSave }: { id: string; set: SetGoal; number: number; many: number; find: boolean; onSave: (set: SetGoal, all: boolean) => void }) {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook(), [draft, setDraft] = useState(set), timed = draft.secs !== undefined, loaded = draft.load !== null || find, [amount, unit] = [draft.load ? sayLoad(draft, id, s.profile.units).split(' ')[0] : 'Later', draft.load ? sayLoad(draft, id, s.profile.units).split(' ').slice(1).join(' ') : 'in the workout'];
  return <Arrive fast rise={0} style={styles.editor}><View style={roomy ? styles.under : styles.steppers}>
    {timed ? <Stepper testID="edit-amount" label={`seconds, set ${number}`} value={`${draft.secs}`} unit="seconds" downOff={draft.secs! <= 5} onDown={() => setDraft({ ...draft, secs: draft.secs! - 5 })} onUp={() => setDraft({ ...draft, secs: draft.secs! + 5 })} /> : <Stepper testID="edit-amount" label={`reps, set ${number}`} value={`${draft.reps ?? 0}`} unit="reps" downOff={(draft.reps ?? 1) <= 1} onDown={() => setDraft({ ...draft, reps: (draft.reps ?? 2) - 1 })} onUp={() => setDraft({ ...draft, reps: (draft.reps ?? 0) + 1 })} />}
    {loaded ? <Stepper testID="edit-load" label={`weight, set ${number}`} value={amount} unit={unit} downOff={!draft.load || (draft.load <= 5 && !find)} onDown={() => setDraft({ ...draft, load: (draft.load ?? 0) > 5 ? draft.load! - 5 : null })} onUp={() => setDraft({ ...draft, load: (draft.load ?? 0) + 5 })} /> : null}</View>
    <Buttons><Button fill small testID="save-set" label={`Save set ${number}`} onPress={() => onSave(draft, false)} />{many > 1 ? <Button fill small kind="quiet" testID="save-all" label="Use for all" spoken="Use this for every set" onPress={() => onSave(draft, true)} style={styles.onChosen} /> : null}</Buttons></Arrive>;
}
/** One cue at a time, passing along the bottom. With less motion, or large text, they are all listed. */
function CueLine({ id }: { id: string }) {
  const { s } = useForm(), styles = useStyles(), { calm, roomy } = useLook(), showing = useShowing(), [at, setAt] = useState(0), cues = cuesFor(s, id).filter((x) => !x.hidden), still = calm || roomy;
  useEffect(() => { if (still || !showing || cues.length < 2) return undefined; const timer = setTimeout(() => setAt((x) => (x + 1) % cues.length), CUE); return () => clearTimeout(timer); }, [at, still, showing, cues.length]);
  if (!cues.length) return null;
  if (still) return <Stack gap="s4">{cues.map((x) => <Txt key={x.text}>{x.text}</Txt>)}</Stack>;
  const cue = cues[at % cues.length];
  return <Tap testID="cue-line" label={`Cues. ${cues.map((x) => x.text).join(' ')}`} hint="Shows the next one" onPress={() => setAt((at + 1) % cues.length)} style={styles.cue}><Arrive key={cue.text} side={24} rise={0} style={styles.grow}><Txt role="bodyStrong">{cue.text}</Txt></Arrive><View style={styles.dots}>{cues.map((x, i) => <View key={x.text} style={[styles.dot, i === at % cues.length && styles.dotOn]} />)}</View></Tap>;
}
export const facts = (w: Workout) => [capital(dayWord(w.date)), w.time].filter(Boolean).join(', ');

const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  around: { flex: 1, minWidth: 0, gap: space.s12 }, aroundLine: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, aroundUnder: { gap: space.s8, alignItems: 'flex-start' }, aroundWords: { flexGrow: 1, flexShrink: 1, minWidth: 0, minHeight: size.target, justifyContent: 'center' }, aroundWhy: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, reasons: { gap: space.s16 }, reason: { gap: space.s4 }, keep: { alignSelf: 'flex-start', backgroundColor: c.panel },
  grow: { flex: 1, minWidth: 0 }, opened: { paddingHorizontal: space.s16, paddingBottom: space.s16, gap: space.s16 }, beside: { flexDirection: 'row', gap: space.s12 }, under: { gap: space.s12 },
  picture: { ...sizes.half, borderRadius: size.card, backgroundColor: c.stage, overflow: 'hidden', alignSelf: 'flex-start' }, pictureLarge: { aspectRatio: undefined, ...sizes.whole, ...(narrow && sizes.wholeNarrow) }, corner: { position: 'absolute', right: space.s4, bottom: space.s4 },
  sets: { flex: 1, minWidth: 0, justifyContent: 'center' }, setsWide: { alignSelf: 'stretch' }, set: { ...sizes.set, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: space.s8, borderRadius: size.small }, setTap: {}, setOn: { backgroundColor: c.chosen }, number: sizes.setNumber, setWords: { flex: 1, minWidth: 0 }, setBeside: { flex: 1, minWidth: 0, flexDirection: roomy ? 'column' : 'row', gap: roomy ? 0 : space.s16 },
  editor: { gap: space.s16, backgroundColor: c.chosen, borderRadius: size.card, padding: narrow ? space.s12 : space.s16 }, steppers: { flexDirection: 'row', gap: narrow ? space.s8 : space.s20 }, onChosen: { backgroundColor: c.panel },
  count: { flexDirection: 'row', alignItems: 'center', gap: space.s16 }, counter: { flexDirection: 'row', flex: 1 },
  cue: { ...sizes.cue, flexDirection: 'row', alignItems: 'center', gap: space.s12, borderTopWidth: size.line, borderTopColor: c.line, paddingTop: space.s12 }, dots: { flexDirection: 'row', gap: space.s4 }, dot: { ...sizes.dot, backgroundColor: c.stageDeep }, dotOn: { backgroundColor: c.action },
}));
