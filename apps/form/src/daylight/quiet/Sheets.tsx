// What slides up during a workout: a pause that asks what would help, the whole workout with every set logged so far, another movement,
// one number, and your own cues.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { bringNow, moreNow, stepOf, instead } from '../../whole/areas/workout/moves';
import { answerFor } from '../../whole/core/care';
import { correctSet, cuesFor, fewerNow, lighterNow, nameOf, plural, resume, sayLoad, saySet, setCues, setsDone, skipMove, stopWorkout, pause, swapNow } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Cue, Facts, Live, Params, SetGoal } from '../../whole/core/types';
import { Field, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { Act, Count, Link, Links, Row, Rule, Serif, SetTable, useGutter, Words, partsOf } from './parts';
import { clear, fade, hair, k, line } from './tokens';
import type { ReactNode } from 'react';

/** The inside of anything that slides up. */
export function Inside({ children, footer, testID }: { children: ReactNode; footer?: ReactNode; testID?: string }) {
  const styles = useStyles(), edge = useGutter(), { bottom } = useSpot();
  return <><ScrollView testID={testID} keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={[styles.inside, { paddingHorizontal: edge, paddingBottom: footer ? space.s12 : bottom + space.s16 }]}>{children}</ScrollView>{footer ? <View style={{ paddingHorizontal: edge, paddingBottom: bottom + space.s8, paddingTop: space.s8 }}>{footer}</View> : null}</>;
}
const None = () => <Inside><Txt tone="soft">No workout is open.</Txt></Inside>;

export function Pause() {
  const { s, set, back, home, go, change, coach } = useForm(), { finish } = useWorkout(), styles = useStyles(), live = s.live; if (!live) return <None />;
  const on = () => set((f) => resume(f, Date.now())), m = live.moves[live.at], done = setsDone(live), act = (words: string, make: (f: Facts) => Facts) => { back(); on(); change(words, make); }, units = s.profile.units;
  return <Inside testID="pause-sheet" footer={<Act testID="resume" label="Keep going" onPress={() => { on(); back(); }} />}>
    <Txt tone="soft">{done ? `${plural(done, 'set')} logged. Your place is kept. What would help?` : 'Your place is kept. What would help?'}</Txt>
    <View><Rule ink />
      {m && live.draft.load && live.draft.load > 5 ? <Row testID="lighter" title="It’s too heavy" sub={`5 ${units} lighter from here`} onPress={() => act(`${nameOf(m.id)} is lighter now.`, (f) => lighterNow(f))} /> : null}
      {m ? <Row testID="swap" title={`I’d rather not do ${nameOf(m.id).toLowerCase()}`} sub="Choose another for the same part" onPress={() => { on(); go('change', { part: 'swap' }); }} /> : null}
      {m && m.sets.length - live.set > 1 ? <Row testID="fewer" title="I’m short on time" sub="One set fewer of this one" onPress={() => act('One set fewer.', fewerNow)} /> : null}
      <Row testID="hurts" tone="stop" title="Something hurts" sub="Stop first, then we look at it" onPress={() => go('sore', { from: 'workout', ...(m ? { id: m.id } : null) })} />
      <Row testID="unwell" tone="stop" title="I don’t feel well" onPress={() => go('unwell', { from: 'workout' })} />
      <Row testID="ask" title="Something else" sub="Ask Coach" onPress={() => coach(true)} />
    </View>
    <Links style={styles.end}>{done ? <Link testID="end-save" label="Finish here and save" onPress={() => { on(); finish(); }} /> : null}<Link testID="leave" label="Look around the app" onPress={() => home('today')} /><Link testID="end-drop" tone="stop" label="End without saving" onPress={() => { home('today'); change('Workout closed. Nothing was saved.', (f) => stopWorkout(pause(f, Date.now()))); }} /></Links></Inside>;
}

export function Change({ p }: { p: Params }) {
  const { s, back, go, change } = useForm(), { finish } = useWorkout(), styles = useStyles(), live = s.live, m = live?.moves[live.at], swap = p.part === 'swap'; if (!live) return <None />;
  const act = (words: string, make: (f: Facts) => Facts) => { back(); change(words, make); };
  if (swap && m) { const name = nameOf(m.id), list = instead(s, m.id, live.moves.map((x) => x.id)).slice(0, 6); return <Inside testID="change-sheet"><Txt tone="soft">{`In place of ${name.toLowerCase()}. Sets you have done stay as they are.`}</Txt><View><Rule ink />{list.map(({ id, why }) => <Row key={id} testID={`now-${id}`} left={<Pic id={id} box={k.pic} plain />} title={nameOf(id)} sub={answerFor(s, id).help ?? why} onPress={() => act(`${nameOf(id)} instead of ${name.toLowerCase()}.`, (f) => swapNow(f, id))} />)}</View>{list.length ? null : <Txt>Nothing else here suits you for that part. You can skip it.</Txt>}<Links><Link testID="all-moves" label="Look through every movement" onPress={() => go('library', { live: '1' })} /><Link label={`Keep ${name.toLowerCase()}`} onPress={back} /></Links></Inside>; }
  return <Inside testID="change-sheet" footer={setsDone(live) ? <Act kind="line" testID="finish-early" label={m ? 'Finish here' : 'Finish'} onPress={finish} /> : undefined}>
    <Whole live={live} onNow={(i) => act(`${nameOf(live.moves[i].id)} is next.`, (f) => bringNow(f, i))} />
    {m ? <View style={styles.part}><Txt role="sectionTitle">{nameOf(m.id)}</Txt><Links><Link testID="swap" label="Swap it" onPress={() => go('change', { part: 'swap' })} />{live.draft.load && live.draft.load > 5 ? <Link testID="lighter" label="Lighter" onPress={() => act(`${nameOf(m.id)} is lighter now.`, (f) => lighterNow(f))} /> : null}<Link testID="more-sets" label="One more set" disabled={m.sets.length >= 6} onPress={() => act('One more set.', moreNow)} /><Link testID="fewer" label="One set fewer" disabled={m.sets.length - live.set < 2} onPress={() => act('One set fewer.', fewerNow)} /><Link testID="skip" label="Skip it" onPress={() => act(`Skipped ${nameOf(m.id).toLowerCase()}.`, skipMove)} /></Links></View> : null}</Inside>;
}
/** Every movement in order. What is done can be corrected; what is still to come can go first. */
function Whole({ live, onNow }: { live: Live; onNow: (i: number) => void }) {
  const { s, change } = useForm(), styles = useStyles(), [fix, setFix] = useState<string | null>(null), units = s.profile.units;
  return <View><Rule ink />{live.moves.map((m, i) => { const sets = live.done[m.key] ?? [], now = i === live.at, past = i < live.at, at = sets.findIndex((_, n) => fix === `${m.key}-${n}`), set = sets[at], put = (x: SetGoal) => change(`${nameOf(m.id)}, set ${at + 1}: ${saySet(x, m.id, units)}.`, (f) => correctSet(f, m.key, at, x));
    return <View key={m.key} style={styles.whole}><View style={styles.wholeHead}><Serif as="name" tone={past && !sets.length ? 'soft' : 'ink'} style={styles.grow}>{nameOf(m.id)}</Serif>{past ? <Txt role="meta" tone="soft">{sets.length ? 'Done' : 'Skipped'}</Txt> : now ? <Txt role="bodyStrong">{`Now, set ${live.set + 1} of ${m.sets.length}`}</Txt> : <Link testID={`now-${i}`} label="Do it now" spoken={`Do ${nameOf(m.id)} now`} onPress={() => onNow(i)} />}</View>
      {sets.length ? <SetTable id={m.id} sets={sets} done={sets.length} picked={at} testID={`fix-${m.id}`} onPick={(n) => setFix(fix === `${m.key}-${n}` ? null : `${m.key}-${n}`)} /> : past || now ? null : <Txt role="meta" tone="soft">{`${plural(m.sets.length, 'set')}. ${partsOf(m.id)}`}</Txt>}
      {set ? <SetCounts id={m.id} set={set} name="fix" onChange={put} /> : null}</View>; })}</View>;
}
/** Reps or seconds, and the weight, side by side. */
export function SetCounts({ id, set, onChange, name }: { id: string; set: SetGoal; onChange: (x: SetGoal) => void; name: string }) {
  const { s } = useForm(), styles = useStyles(), units = s.profile.units, step = stepOf(id, set.load ?? 0), timed = set.secs !== undefined, show = set.load ? (units === 'kg' ? Math.round(set.load / 2.205) : set.load) : 0;
  return <View style={styles.counts}>{timed ? <Count small testID={`${name}-secs`} label="seconds" value={`${set.secs}`} unit="seconds" lessOff={(set.secs ?? 0) <= 5} onLess={() => onChange({ ...set, secs: (set.secs ?? 5) - 5 })} onMore={() => onChange({ ...set, secs: (set.secs ?? 0) + 5 })} /> : <Count small testID={`${name}-reps`} label="reps" value={`${set.reps ?? 0}`} unit="reps" lessOff={(set.reps ?? 0) <= 1} onLess={() => onChange({ ...set, reps: (set.reps ?? 1) - 1 })} onMore={() => onChange({ ...set, reps: (set.reps ?? 0) + 1 })} />}
    {set.load || movementById[id]?.gear.includes('dumbbells') ? <Count small testID={`${name}-weight`} label="weight" value={`${show}`} unit={sayLoad({ load: 10 }, id, units).replace(/^\d+ /, '')} lessOff={!set.load} onLess={() => onChange({ ...set, load: (set.load ?? 0) - step > 0 ? (set.load ?? 0) - step : null })} onMore={() => onChange({ ...set, load: (set.load ?? 0) + step })} /> : null}</View>;
}

/** One number of the set under way: every usual choice on one line, and the large number over it. */
export function Amount({ what }: { what: 'load' | 'reps' | 'secs' }) {
  const { s, set, back } = useForm(), styles = useStyles(), live = s.live, m = live?.moves[live.at], units = s.profile.units; if (!live || !m) return <None />;
  const now = live.draft[what] ?? 0, step = what === 'reps' ? 1 : 5, top = what === 'reps' ? 20 : what === 'secs' ? 90 : 100, list = [...new Set([...Array.from({ length: top / step }, (_, i) => (i + 1) * step), ...(now ? [now] : [])])].sort((a, b) => a - b), put = (n: number | null) => set((f) => (f.live ? { ...f, live: { ...f.live, draft: { ...f.live.draft, [what]: n } } } : f)), say = (n: number) => (what === 'load' && units === 'kg' ? Math.round(n / 2.205) : n);
  return <Inside testID="amount" footer={<Act testID="amount-done" label="Done" onPress={back} />}><Txt tone="soft">{`${nameOf(m.id)}, set ${live.set + 1}`}</Txt>
    <View style={styles.counts}><Count testID="amount-now" label={what === 'load' ? 'weight' : what} value={`${say(now)}`} unit={what === 'load' ? sayLoad({ load: 10 }, m.id, units).replace(/^\d+ /, '') : what === 'secs' ? 'seconds' : 'reps'} lessOff={now <= step} onLess={() => put(now - step)} onMore={() => put(now + step)} /></View>
    <Words serif testID="amount" label="Choose" options={list.map((n) => ({ id: `${n}`, label: `${say(n)}` }))} value={`${now}`} onChange={(n) => put(Number(n))} />
    {what === 'load' ? <Links><Link testID="no-weight" label="No weight" onPress={() => { put(null); back(); }} /></Links> : null}</Inside>;
}

/** Tap the words and change them. */
export function Cues({ p }: { p: Params }) {
  const { s, set, change } = useForm(), styles = useStyles(), { scale } = useLook(), [words, setWords] = useState(''), list = cuesFor(s, p.id); if (!movementById[p.id]) return null;
  const save = (cues: Cue[]) => set((f) => setCues(f, p.id, cues)), shift = (i: number, by: number) => { const next = [...list]; [next[i], next[i + by]] = [next[i + by], next[i]]; save(next); }, add = () => { const said = words.trim(); if (!said || list.some((x) => x.text === said)) return; save([...list, { text: said, own: true }]); setWords(''); };
  return <Inside testID="cues-sheet"><Txt tone="soft">{`For ${nameOf(p.id).toLowerCase()}. Tap the words to change them.`}</Txt><View><Rule ink />{list.map((x, i) => <View key={i} style={styles.cue}><View style={x.hidden ? styles.dim : undefined}><Field hideLabel label={`Cue ${i + 1}`} value={x.text} multiline onChangeText={(next) => save(list.map((y, n) => (n === i ? { ...y, text: next } : y)))} style={[styles.words, { minHeight: k.small * Math.min(scale, 1.5) }]} /></View>
      <View style={styles.tools}><Link testID={`hide-${i + 1}`} label={x.hidden ? 'Show' : 'Hide'} spoken={`${x.hidden ? 'Show' : 'Hide'} cue ${i + 1}`} onPress={() => save(list.map((y, n) => (n === i ? { ...y, hidden: !y.hidden } : y)))} />{x.own ? <Link tone="stop" label="Delete" spoken={`Delete cue ${i + 1}`} onPress={() => change('Cue deleted.', (f) => setCues(f, p.id, list.filter((_, n) => n !== i)))} /> : null}<View style={styles.grow} /><IconButton bare icon="arrow-up" label={`Cue ${i + 1} earlier`} disabled={!i} onPress={() => shift(i, -1)} /><IconButton bare icon="arrow-down" label={`Cue ${i + 1} later`} disabled={i === list.length - 1} onPress={() => shift(i, 1)} /></View></View>)}</View>
    <View style={styles.add}><View style={styles.grow}><Field hideLabel label="Add your own cue" placeholder="Add your own" value={words} onChangeText={setWords} onSubmitEditing={add} testID="cue-new" style={styles.field} /></View><Link testID="cue-add" label="Add" disabled={!words.trim()} onPress={add} /></View>
    {s.cues[p.id] ? <Links><Link testID="original-cues" label="Back to the originals" onPress={() => change('The original cues are back.', (f) => setCues(f, p.id, null))} /></Links> : null}</Inside>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, scroll: { flexGrow: 0, flexShrink: 1 }, inside: { gap: space.s16 }, end: { paddingBottom: space.s4 }, part: { gap: 0 }, whole: { paddingVertical: space.s12, borderBottomWidth: line.thin, borderBottomColor: hair }, wholeHead: { flexDirection: 'row', flexWrap: roomy ? 'wrap' : 'nowrap', alignItems: 'center', gap: space.s12 }, counts: { flexDirection: 'row', gap: space.s12, paddingVertical: space.s4 },
  field: { backgroundColor: clear, borderWidth: 0, borderBottomWidth: line.mid, borderColor: c.ink, borderRadius: 0, paddingHorizontal: 0 }, cue: { borderBottomWidth: line.thin, borderBottomColor: hair, paddingVertical: space.s4 }, dim: { opacity: fade.dim }, words: { backgroundColor: clear, borderWidth: 0, paddingHorizontal: 0 }, tools: { flexDirection: 'row', alignItems: 'center', gap: space.s20 }, add: { flexDirection: 'row', alignItems: 'center', gap: space.s16 },
}));
