// Around a workout: a pause that asks what is wrong, the sets so far, the cues, and the finish.
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, TextInput, View } from 'react-native';
import { longDay, shortDate, TODAY, weekOf } from '../../whole/core/dates';
import { correctSet, countSets, cuesFor, heaviest, nameOf, nextWorkout, originalCues, pause, perSide, plural, resume, sayAmount, sayLoad, saySet, setCues, setsDone, stopWorkout, totalLifted } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Cue, Params, Session, SetGoal } from '../../whole/core/types';
import { Arrive, Button, Buttons, Empty, Field, Icon, IconButton, SetLines, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useInputType } from '../../variants/a/theme';
import { clock } from '../shared/useTraining';
import { wash } from '../shared/tokens';
import { Slider } from './controls';
import { onDay } from './facts';
import { Cap, Lines, Page, Part } from './page';
import { capital, low, numberWord, Sentence, useBig, type Bit } from './say';
import { k } from './tokens';

/** Ways on, as lines of large words. */
function Ways({ list }: { list: { id: string; text: string; sub?: string; stop?: boolean; onPress: () => void }[] }) {
  const styles = useStyles(); return <Lines>{list.map((x) => <Tap key={x.id} testID={x.id} label={[x.text, x.sub].filter(Boolean).join('. ')} onPress={x.onPress} style={styles.way} down={styles.down}><View style={styles.grow}><Txt role="sectionTitle" tone={x.stop ? 'stop' : 'ink'}>{x.text}</Txt>{x.sub ? <Txt role="meta" tone="soft">{x.sub}</Txt> : null}</View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>)}</Lines>;
}
export function Pause() {
  const { s, set, back, home, go, change, coach } = useForm(), { finish } = useWorkout(), live = s.live; if (!live) return <Page testID="pause-sheet" still><Empty title="No workout is open" /></Page>;
  const done = setsDone(live), on = (then?: () => void) => { set((f) => resume(f, Date.now())); (then ?? back)(); }, m = live.moves[live.at];
  return <Page testID="pause-sheet" still title="Paused" action={<Button icon="play" label="Keep going" testID="resume" onPress={() => on()} />}>
    <Sentence bits={[`Paused at ${clock((live.pausedAt ?? Date.now()) - live.startedAt)}.`, done ? `${capital(numberWord(done))} ${done === 1 ? 'set is' : 'sets are'} saved.` : 'Your place is kept.']} />
    <Ways list={[
      { id: 'pause-unwell', text: 'I don’t feel well', onPress: () => go('unwell', { from: 'workout' }) },
      ...(m ? [{ id: 'pause-change', text: 'This one isn’t right for me', sub: `Swap or skip ${low(nameOf(m.id))}`, onPress: () => on(() => { back(); go('word', { kind: 'now' }); }) }] : []),
      { id: 'pause-coach', text: 'Something else', sub: 'Say it or type it below', onPress: () => coach(true) },
      { id: 'leave', text: 'Look around the app', sub: 'Your set waits for you', onPress: () => home('today') },
      ...(done ? [{ id: 'end-save', text: 'Finish here', sub: `Keeps your ${plural(done, 'set')}`, onPress: () => on(finish) }] : []),
      { id: 'end-drop', text: 'Leave without saving', stop: true, onPress: () => { home('today'); change('The workout is closed. Nothing was saved.', (f) => stopWorkout(pause(f, Date.now()))); } },
    ]} /></Page>;
}
/** Every set logged so far. Tap one to put it right. */
export function Sets() {
  const { s, set, back } = useForm(), live = s.live, [fix, setFix] = useState<string | null>(null), styles = useStyles(); if (!live) return <Page title="Sets"><Empty title="No workout is open" /></Page>;
  const moves = live.moves.filter((m) => live.done[m.key]?.length), n = setsDone(live), put = (key: string, i: number, x: SetGoal) => set((f) => correctSet(f, key, i, x));
  return <Page testID="sets" still action={<Button label="Back to your set" testID="sets-done" onPress={back} />}><Sentence bits={[n ? `You have logged ${numberWord(n)} ${n === 1 ? 'set' : 'sets'}.` : 'Nothing is logged yet.']} />
    {moves.map((m) => <View key={m.key} style={styles.block}><View style={styles.row}><Pic id={m.id} box={k.pic} plain playing={false} /><Txt role="bodyStrong">{nameOf(m.id)}</Txt></View>{live.done[m.key].map((x, i) => { const id = `${m.key}-${i}`, open = fix === id; return <View key={id}><Tap testID={`fix-${i}`} open={open} label={`Set ${i + 1}, ${saySet(x, m.id, s.profile.units)}. Change it`} onPress={() => setFix(open ? null : id)} style={styles.setLine} down={styles.down}><Txt role="meta" tone="soft">{`Set ${i + 1}`}</Txt><Txt role="bodyStrong" digits style={styles.grow}>{saySet(x, m.id, s.profile.units)}</Txt><Icon name={open ? 'chevron-up' : 'pencil'} tone="soft" box={size.iconSmall} /></Tap>
      {open ? <View style={styles.fix}><Txt role="meta" tone="soft">{x.secs !== undefined ? 'Seconds' : 'Reps'}</Txt>{x.secs !== undefined ? <Slider label="seconds" value={x.secs} min={5} max={120} step={5} say={(v) => `${v} seconds`} onChange={(secs) => put(m.key, i, { ...x, secs })} /> : <Slider label="reps" testID="fix-reps" value={x.reps ?? 1} min={1} max={20} step={1} say={(v) => `${v} reps`} onChange={(r) => put(m.key, i, { ...x, reps: r })} />}{x.load ? <><Txt role="meta" tone="soft">Weight</Txt><Slider label="weight" value={x.load} min={5} max={Math.max(60, x.load + 20)} step={5} say={(v) => sayLoad({ load: v }, m.id, s.profile.units)} onChange={(load) => put(m.key, i, { ...x, load })} /></> : null}</View> : null}</View>; })}</View>)}
    {n ? null : <Txt tone="soft">Each set shows up here after you log it.</Txt>}</Page>;
}
/** The words someone reads during a movement. Every one is edited where it stands. */
export function CuesPage({ p }: { p: Params }) {
  const { s, set, change, back } = useForm(), styles = useStyles(), type = useInputType('bodyStrong'), [words, setWords] = useState(''), list = cuesFor(s, p.id), save = (cues: Cue[]) => set((f) => setCues(f, p.id, cues)), add = () => { const text = words.trim(); if (text) { save([...list, { text, own: true }]); setWords(''); } };
  const shift = (i: number) => { const next = [...list]; [next[i - 1], next[i]] = [next[i], next[i - 1]]; save(next); };
  return <Page testID="cues-sheet" still action={<Button label="Done" testID="cues-done" onPress={back} />}><Sentence bits={[`This is what I want to read during ${low(nameOf(p.id))}.`]} />
    <Lines>{list.map((cue, i) => <View key={i} style={[styles.cue, cue.hidden && k.pressed]}><TextInput multiline testID={`cue-words-${i}`} accessibilityLabel={`Cue ${i + 1}`} value={cue.text} onChangeText={(text) => save(list.map((x, n) => (n === i ? { ...x, text } : x)))} {...type.scaling} style={[type.style, styles.input]} />
      <IconButton bare icon="arrow-up" label={`Cue ${i + 1} earlier`} disabled={!i} onPress={() => shift(i)} /><IconButton bare icon={cue.own ? 'trash-2' : cue.hidden ? 'eye-off' : 'eye'} label={cue.own ? `Delete cue ${i + 1}` : cue.hidden ? `Show cue ${i + 1}` : `Hide cue ${i + 1}`} onPress={() => (cue.own ? change('That cue is gone.', (f) => setCues(f, p.id, list.filter((_, n) => n !== i))) : save(list.map((x, n) => (n === i ? { ...x, hidden: !x.hidden } : x))))} /></View>)}</Lines>
    <Field label="Add one in your own words" placeholder="Slow on the way down" value={words} onChangeText={setWords} onSubmitEditing={add} testID="cue-new" />
    <Buttons><Button small fill kind="quiet" icon="plus" label="Add it" testID="cue-add" disabled={!words.trim()} onPress={add} />{s.cues[p.id] ? <Button small fill kind="quiet" label="Back to the originals" testID="original-cues" onPress={() => change('The original cues are back.', (f) => setCues(f, p.id, originalCues(p.id).length ? null : []))} /> : null}</Buttons></Page>;
}

/* ---------------- the finish ---------------- */

const feels: [NonNullable<Session['feel']>, string, string][] = [['easy', 'easy', 'Form can offer a little more next time.'], ['right', 'just right', 'Next time stays about the same.'], ['hard', 'hard', 'Form can offer a little less next time.']];
export function Finish() {
  const { s, set, go, home } = useForm(), styles = useStyles(), { calm, narrow } = useLook(), big = useBig(), x = s.sessions.find((y) => y.date === TODAY) ?? s.sessions[0]; if (!x) return <Page testID="finish"><Empty title="Nothing to show yet" action="Go to Today" onAction={() => home('today')} /></Page>;
  const total = totalLifted(x.moves), best = heaviest(x.moves), week = weekOf(TODAY), planned = s.workouts.filter((w) => week.includes(w.date)), done = planned.filter((w) => w.done).length, next = nextWorkout(s), feel = feels.find((f) => f[0] === x.feel), units = s.profile.units, sum = units === 'kg' ? Math.round(total / 2.205) : total;
  const parts: [string, boolean][] = total ? [['You lifted', false], [`${sum.toLocaleString('en-US')} ${units === 'kg' ? 'kilograms' : 'pounds'}`, true], [`in ${plural(x.minutes, 'minute')}.`, false]] : [['You did', false], [plural(countSets(x.moves), 'set'), true], [`in ${plural(x.minutes, 'minute')}.`, false]];
  return <Page testID="finish" still root title={`${longDay(x.date)}, ${shortDate(x.date)}`} action={<Buttons><Button fill testID="finish-done" label="Done" onPress={() => home('today')} /><Button fill kind="quiet" icon="share" testID="finish-share" label="Share" onPress={() => go('share', { id: x.id })} /></Buttons>}>
    <View style={styles.praise}><Txt role={big}>{s.profile.name ? `Well done, ${s.profile.name}.` : 'Well done.'}</Txt><View testID="finish-total" accessible accessibilityLabel={parts.map((y) => y[0]).join(' ')} style={styles.lit}>{parts.map(([text, lit], i) => <Lit key={text} text={text} on={lit} wait={calm ? 0 : 350 + i * 320} />)}</View></View>
    <View style={styles.parade}>{x.moves.map((m, i) => <Pop key={`${m.id}-${i}`} wait={calm ? 0 : 1100 + i * 140}><Pic id={m.id} box={narrow ? k.picSmall : k.pic} plain /><View style={styles.tick}><Icon name="check" tone="onAction" box={space.s12} /></View></Pop>)}</View>
    <Part><View style={styles.week} accessible accessibilityLabel={`${done} of ${planned.length} ${planned.length === 1 ? 'workout' : 'workouts'} this week`}>{week.map((d) => { const w = planned.find((y) => y.date === d); return <View key={d} style={styles.weekDay}><View style={[styles.dot, w && styles.dotPlan, w?.done && styles.dotDone]}>{w?.done ? <Icon name="check" tone="onAction" box={space.s16} /> : null}</View><Cap max={1.3}><Txt role="caption" tone="soft">{longDay(d)[0]}</Txt></Cap></View>; })}</View>
      <Sentence role="sectionTitle" bits={[x.snack ? 'Short ones count too.' : done >= planned.length && planned.length ? 'That was every workout of your week.' : `That is ${numberWord(done)} of ${numberWord(planned.length)} this week.`, ...(next ? [`${next.name} is next,`, { id: 'when', text: onDay(next.date, shortDate), onPress: () => go('word', { kind: 'when', id: next.id }) } as Bit, '.'] : [])]} /></Part>
    <Part><Sentence role="sectionTitle" bits={['It felt', ...feels.map(([id, text]): Bit => ({ id: `feel-${id}`, text, on: x.feel === id, hint: 'Says how it felt', onPress: () => set((f) => ({ ...f, sessions: f.sessions.map((y) => (y.id === x.id ? { ...y, feel: id } : y)) })) })), '.']} />{feel ? <Txt tone="soft">{feel[2]}</Txt> : null}</Part>
    <Part>{best ? <Sentence role="sectionTitle" bits={[`Your heaviest set was ${low(nameOf(best.id))}, ${sayAmount(best.set)} with ${sayLoad(best.set, best.id, units)}.`]} /> : null}<DoneLog session={x} /><Button small kind="quiet" testID="finish-view" label="View workout" style={styles.left} onPress={() => { home('progress'); go('session', { id: x.id }); }} /></Part>
  </Page>;
}
/** What someone did, movement by movement, each set with its reps and weight. */
export function DoneLog({ session, only }: { session: Pick<Session, 'moves'>; only?: string }) {
  const styles = useStyles(), { go } = useForm(); return <Lines label="What you did">{session.moves.filter((m) => !only || m.id === only).map((m, i) => <Tap key={`${m.id}-${i}`} testID={`did-${m.id}`} label={`${nameOf(m.id)}. ${m.sets.map((x, n) => `Set ${n + 1}, ${saySet(x, m.id)}`).join('. ')}`} onPress={() => go('movement', { id: m.id })} style={styles.did} down={styles.down}><Pic id={m.id} box={k.pic} plain playing={false} /><View style={styles.grow}><Txt role="bodyStrong">{`${nameOf(m.id)}${perSide(m.id) ? ', each side' : ''}`}</Txt><SetLines tight id={m.id} sets={m.sets} /></View></Tap>)}</Lines>;
}
/** A phrase that comes up, and is then marked from left to right, as with a pen. */
function Lit({ text, on, wait }: { text: string; on: boolean; wait: number }) {
  const styles = useStyles(), { calm } = useLook(), big = useBig(), [at] = useState(() => new Animated.Value(calm ? 1 : 0)), [pen] = useState(() => new Animated.Value(calm ? 1 : 0));
  useEffect(() => { if (calm) { at.setValue(1); pen.setValue(1); return undefined; } const run = Animated.sequence([Animated.delay(wait), Animated.timing(at, { toValue: 1, duration: 420, useNativeDriver: false }), Animated.timing(pen, { toValue: on ? 1 : 0, duration: 700, useNativeDriver: false })]); run.start(); return () => run.stop(); }, [at, pen, on, wait, calm]);
  return <Animated.View style={[styles.litWord, { opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) }] }]}>{on ? <Animated.View style={[styles.pen, { width: pen.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /> : null}<Txt role={big} digits>{text}</Txt></Animated.View>;
}
function Pop({ children, wait }: { children: ReactNode; wait: number }) {
  const { calm } = useLook(), styles = useStyles(), [at] = useState(() => new Animated.Value(calm ? 1 : 0));
  useEffect(() => { if (calm) { at.setValue(1); return undefined; } const run = Animated.sequence([Animated.delay(wait), Animated.spring(at, { toValue: 1, friction: 6, tension: 90, useNativeDriver: false })]); run.start(); return () => run.stop(); }, [at, wait, calm]);
  return <Animated.View style={[styles.pop, { opacity: at.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scale: at.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}>{children}</Animated.View>;
}

const useStyles = makeStyles(({ c, short, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, left: { alignSelf: 'flex-start' }, down: { backgroundColor: wash.leafPale }, way: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: short ? k.rowTight : k.row, paddingVertical: space.s8, borderBottomWidth: k.hair, borderBottomColor: wash.leaf },
  fix: { paddingVertical: space.s12, gap: space.s4 }, block: { gap: 0 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, setLine: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target, borderBottomWidth: k.hair, borderBottomColor: wash.leaf },
  cue: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: k.hair, borderBottomColor: wash.leaf, paddingVertical: space.s8 }, input: { flex: 1, minWidth: 0, minHeight: k.row - space.s8, color: c.ink, ...k.noRing, backgroundColor: wash.leafPale, borderRadius: k.markRadius, paddingHorizontal: space.s12, paddingVertical: space.s8 },
  praise: { gap: space.s4 }, lit: { flexDirection: 'row', flexWrap: 'wrap', columnGap: k.markGap, rowGap: k.smallGap }, litWord: { paddingHorizontal: k.smallGap, marginLeft: -k.smallGap }, pen: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: wash.glow, borderRadius: k.markRadius },
  parade: { flexDirection: 'row', flexWrap: 'wrap', gap: narrow ? space.s8 : space.s12 }, pop: { alignItems: 'center' }, tick: { width: space.s20, height: space.s20, borderRadius: space.s12, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', justifyContent: 'space-between' }, weekDay: { alignItems: 'center', gap: space.s4 }, dot: { ...k.week, backgroundColor: wash.leafPale, alignItems: 'center', justifyContent: 'center' }, dotPlan: { backgroundColor: c.chosen }, dotDone: { backgroundColor: c.action },
  did: { flexDirection: 'row', gap: space.s12, paddingVertical: space.s12, borderBottomWidth: k.hair, borderBottomColor: wash.leaf },
}));
