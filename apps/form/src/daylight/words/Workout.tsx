// Doing a workout. A set is a sentence with two enormous numbers. The middle changes: the person, the cues, or a rest. The sentence and its button never move.
import { useEffect, useState } from 'react';
import { ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import { useTraining, useTurns, type Training } from '../shared/useTraining';
import { chart, lift, wash } from '../shared/tokens';
import { lastTime, cuesFor, nameOf, perSide, plural, sayLoad, setCues } from '../../whole/core/facts';
import { shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Live, PlannedMove } from '../../whole/core/types';
import { Arrive, Button, Empty, IconButton, SetLines, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { useTurn } from '../../movements/useTurn';
import { useInputType } from '../../variants/a/theme';
import { Slider } from './controls';
import { BASE, Cap, useVoice } from './page';
import { low, numberWord, Sentence, type Bit } from './say';
import { huge, k } from './tokens';

export function Workout() {
  const t = useTraining(), { home } = useForm(), { top } = useSpot(), styles = useStyles(), m = t.move ?? t.live?.moves.at(-1);
  if (!t.live || !m) return <View testID="workout" style={[styles.page, { paddingTop: top + space.s24 }]}><View style={styles.gutter}><Empty title="No workout is open" action="Go to Today" onAction={() => home('today')} /></View></View>;
  return <Doing key={t.move ? m.key : 'done'} t={t} live={t.live} m={m} />;
}
function Doing({ t, live, m }: { t: Training; live: Live; m: PlannedMove }) {
  const { s, go } = useForm(), { top, showing } = useSpot(), { dock } = useVoice(), styles = useStyles(), { roomy, short } = useLook(), turns = useTurns(m.id, m.key, t.held || t.resting || !showing), [tall, setTall] = useState(BASE), set = live.set + 1, of = m.sets.length;
  useEffect(() => { if (showing) dock(tall); }, [showing, tall, dock]);
  const name = low(nameOf(m.id)), bits: Bit[] = t.done ? ['That was every set.'] : [...(roomy ? [] : [t.resting ? 'Next,' : 'Now,']), { id: 'now', text: roomy ? nameOf(m.id) : name, hint: 'Swap it, skip it, or say that something hurts', onPress: () => go('word', { kind: 'now' }) }, roomy ? ',' : ', set', { id: 'sets', text: `${set}\u00A0of\u00A0${of}`, spoken: `Set ${set} of ${of}`, hint: 'Shows the sets you have logged', onPress: () => go('sets') }, ...(perSide(m.id) && !(roomy && short && t.resting) ? [', each side'] : [])];
  return <View testID="workout" style={[styles.page, { paddingTop: top }]}>
    <View style={styles.top}><IconButton bare icon="pause" label="Pause" testID="pause" onPress={() => { t.pause(); go('pause'); }} /><Steps live={live} /><Cap max={1.3}><Txt role="bodyStrong" digits accessibilityLabel={`${t.elapsed} so far`}>{t.elapsed}</Txt></Cap></View>
    <View style={styles.middle}>{t.done ? <View style={styles.fillCenter}><Txt role="body" tone="soft">{`${plural(Object.values(live.done).reduce((n, x) => n + x.length, 0), 'set')} logged. Nothing is left to do.`}</Txt></View>
      : t.resting ? <Rest t={t} m={m} live={live} /> : turns.person ? <Large m={m} onCues={turns.showCues} cue={cuesFor(s, m.id).find((x) => !x.hidden)?.text} /> : <Cues m={m} onPerson={turns.showPerson} />}</View>
    <View onLayout={(e) => setTall(e.nativeEvent.layout.height)} style={[styles.dock, { paddingBottom: BASE + k.actionGap }]}>
      <View style={styles.gutterless}><Sentence role="sectionTitle" bits={bits} /></View>
      {t.done ? <Button label="Finish" testID="finish" onPress={t.finish} /> : <><Numbers t={t} m={m} />
        {t.resting ? <Button icon="play" testID="skip-rest" label={`Start set ${set}`} onPress={t.rest.skip} /> : <Button icon="check" testID="log" label={`Log set ${set}`} onPress={() => t.log()} />}</>}
    </View>
  </View>;
}
/** Each movement is one long mark, filled set by set. */
function Steps({ live }: { live: Live }) {
  const styles = useStyles(), at = Math.min(live.at, live.moves.length - 1);
  return <View accessible accessibilityLabel={`Movement ${at + 1} of ${live.moves.length}`} style={styles.steps}>{live.moves.map((m, i) => { const done = live.done[m.key]?.length ?? 0; return <View key={m.key} style={[styles.move, { flex: m.sets.length }]}>{m.sets.map((_, n) => <View key={n} style={[styles.step, n < done && styles.stepOn, i === live.at && n === live.set && styles.stepNow, n === 0 && styles.stepFirst, n === m.sets.length - 1 && styles.stepLast]} />)}</View>; })}</View>;
}
/** "8 reps with 30 lb." Tap a number, and the slide under it is for that one. Both stay where they are through the whole workout. */
function Numbers({ t, m }: { t: Training; m: PlannedMove }) {
  const { s } = useForm(), styles = useStyles(), { roomy, narrow, short } = useLook(), [at, setAt] = useState<'count' | 'load'>('count'), [touched, setTouched] = useState(false), /** In a rest with little room the countdown comes first; the slide waits for a tap on a number. */ slide = touched || !(roomy && short && t.resting), count = t.timed ? t.draft.secs ?? 0 : t.draft.reps ?? 0, find = !!m.find && t.draft.load === null, load = t.draft.load, units = s.profile.units, style = narrow || short || roomy ? huge.numberSmall : huge.number, hot = at === 'load' && t.loaded ? 'load' : 'count';
  const number = (id: 'count' | 'load', text: string, unit: string, label: string) => <Tap testID={`set-${id}`} label={`${label}, ${text} ${unit}`} hint="Changes it with the slide below" chosen={hot === id} onPress={() => { setAt(id); setTouched(true); }} style={[styles.number, hot === id && styles.hot]}><Txt role="stat" digits maxFontSizeMultiplier={1} style={style}>{text}</Txt></Tap>;
  const [value, unit] = load ? sayLoad({ load }, m.id, units).split(/ (.*)/) : ['?', units];
  return <View style={styles.numbers}>
    <Cap max={roomy && narrow ? 1 : 1.2}><View style={styles.numberLine}>{t.timed && !roomy ? <Txt role="sectionTitle" style={styles.unit}>Hold</Txt> : null}{number('count', `${t.hold.on ? t.hold.left : count}`, t.timed ? 'seconds' : 'reps', t.timed ? 'Seconds' : 'Reps')}<Txt role="sectionTitle" style={styles.unit}>{`${t.timed ? 'sec' : count === 1 ? 'rep' : 'reps'}${t.loaded ? ',' : ''}`}</Txt>
      {t.loaded ? <>{number('load', value, unit, 'Weight')}<Txt role="sectionTitle" style={styles.unit}>{unit.split(' ')[0]}</Txt>{/ /.test(unit) ? <Txt role="bodyStrong" style={styles.unit}>each</Txt> : null}</> : null}
      {t.timed && !t.resting ? <IconButton icon={t.hold.on ? 'circle-stop' : 'timer'} tone="action" label={t.hold.on ? 'Stop the clock' : 'Start the clock'} testID="hold" onPress={t.hold.on ? t.hold.stop : t.hold.start} /> : null}</View></Cap>
    {!slide ? null : hot === 'load' ? <Slider label="weight" testID="slide-load" value={load ?? 5} min={5} max={Math.max(60, (load ?? 0) + 20)} step={5} say={(n) => sayLoad({ load: n }, m.id, units)} onChange={(n) => t.change({ load: n })} />
      : t.timed ? <Slider label="seconds" testID="slide-count" value={count} min={5} max={120} step={5} say={(n) => `${n} seconds`} onChange={(n) => t.change({ secs: n })} /> : <Slider label="reps" testID="slide-count" value={count} min={1} max={20} step={1} say={(n) => `${n} reps`} onChange={(n) => t.change({ reps: n })} />}
    {find && hot === 'count' ? <Txt role="meta" tone="soft">{short || roomy ? 'Pick an easy weight.' : 'Tap the weight and pick one that feels easy. You can change it after any set.'}</Txt> : null}
  </View>;
}

/* ---------------- the middle ---------------- */

/** A new movement, in full. Drag to turn. */
function Large({ m, cue, onCues }: { m: PlannedMove; cue?: string; onCues: () => void }) {
  const styles = useStyles(), { calm, short } = useLook(), turning = useTurn(calm);
  return <View testID="person-large" style={styles.fill} {...turning.handlers}><Arrive fast rise={0} style={styles.fill}><Person id={m.id} turn={turning.turn} /></Arrive>
    <Tap testID="show-cues" label={`Show the cues. ${cue ?? ''}`} onPress={onCues} style={styles.corner}><Txt role="bodyStrong" tone="action">Cues</Txt>{short ? null : <Txt role="caption" numberOfLines={3}>{cue ?? 'Add your own'}</Txt>}</Tap></View>;
}
/** The cues are the page. Tap one to change its words right there; tap the small person to see the movement again. */
function Cues({ m, onPerson }: { m: PlannedMove; onPerson: () => void }) {
  const { s, set, go } = useForm(), styles = useStyles(), { short, roomy } = useLook(), [edit, setEdit] = useState<number | null>(null), role = short ? 'body' as const : 'sectionTitle' as const, type = useInputType(role), all = cuesFor(s, m.id), cues = all.map((x, i) => ({ ...x, i })).filter((x) => !x.hidden), last = lastTime(s, m.id), box = short ? k.cornerShort : k.corner;
  const line = (x: (typeof cues)[number]) => edit === x.i ? <TextInput autoFocus multiline testID={`cue-${x.i}-words`} accessibilityLabel={`Cue ${x.i + 1}`} value={x.text} onChangeText={(text) => set((f) => setCues(f, m.id, all.map((y, n) => (n === x.i ? { ...y, text } : y))))} onBlur={() => setEdit(null)} {...type.scaling} style={[type.style, styles.input]} /> : <Tap testID={`cue-${x.i}`} label={x.text} hint="Changes the words" onPress={() => setEdit(x.i)} style={styles.cue}><Txt role={role} style={short ? undefined : styles.cueWords}>{x.text}</Txt></Tap>;
  return <ScrollView testID="cues-large" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.cues}>
    <View style={styles.lead}><Tap testID="show-person" label="Show the movement large" onPress={onPerson} style={[styles.square, { width: box, height: box }]}><Pic id={m.id} box={box} plain /></Tap><View style={styles.grow}>{cues[0] ? line(cues[0]) : <Txt tone="soft">No cues here. Add your own.</Txt>}</View></View>
    {cues.slice(1).map((x, i) => <Arrive key={x.i} rise={12 + i * 8}><View style={styles.cueLine}>{line(x)}</View></Arrive>)}
    <View style={[styles.under, roomy && styles.underTall]}><View style={styles.grow}><Txt role="meta" tone="soft">{last ? `Last time, ${shortDate(last.date)}` : 'Your first time with this one'}</Txt>{last ? <SetLines id={m.id} sets={last.sets} tight /> : null}</View><Button small kind="quiet" icon="pencil" label="Edit cues" testID="edit-cues" onPress={() => go('cues', { id: m.id })} /></View>
  </ScrollView>;
}
/** A rest is one sentence. Its words fill with ink as the time goes, so a glance says how much is left. */
function Rest({ t, m, live }: { t: Training; m: PlannedMove; live: Live }) {
  const styles = useStyles(), { c, short, narrow, roomy } = useLook(), { height } = useWindowDimensions(), same = live.set > 0, [room, setRoom] = useState(0), small = short || narrow || roomy;
  const words = `${same ? `Breathe out slowly. Then set ${numberWord(live.set + 1)} of ${low(nameOf(m.id))}` : `Breathe out slowly. Then something new, ${low(nameOf(m.id))}`}.`.split(' ').slice(0, short ? 3 : undefined), gone = 1 - t.rest.share, inked = Math.floor(gone * words.length + 0.001);
  return <View testID="rest" style={styles.rest}>
    <View style={styles.restTop}><Txt role="stat" digits testID="rest-left" maxFontSizeMultiplier={1} accessibilityLabel={`${t.rest.words} left to rest`} style={small ? huge.restSmall : huge.rest}>{t.rest.words}</Txt><Button small kind="quiet" icon="plus" label="30 sec" spoken="30 more seconds" testID="more-rest" onPress={() => t.rest.more(30)} /></View>
    {short && roomy ? null : <View accessible accessibilityLabel={words.join(' ')} style={styles.inkLine}>{words.map((w, i) => <Txt key={i} role={short ? 'body' : small ? 'sectionTitle' : 'pageTitle'} style={[styles.ink, { color: i < inked ? c.ink : chart.rail }]}>{w}</Txt>)}</View>}
    {height < 700 || roomy ? null : <View onLayout={(e) => setRoom(Math.floor(e.nativeEvent.layout.height))} style={styles.restPic}>{room >= k.sliver ? <Pic id={m.id} box={Math.min(k.picHuge, room)} plain /> : null}</View>}
  </View>;
}

const useStyles = makeStyles(({ c, short, roomy }) => ({
  page: { flex: 1, backgroundColor: c.page }, gutter: { paddingHorizontal: k.gutter }, gutterless: { paddingHorizontal: space.s8 }, fill: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, fillCenter: { flex: 1, justifyContent: 'center', paddingHorizontal: k.gutter },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: space.s8, paddingRight: k.gutter, minHeight: size.target }, steps: { flex: 1, flexDirection: 'row', gap: space.s8 }, move: { flexDirection: 'row', gap: k.setGap }, step: { flex: 1, ...k.step, borderRadius: 0, backgroundColor: c.line }, stepFirst: { borderTopLeftRadius: k.step.borderRadius, borderBottomLeftRadius: k.step.borderRadius }, stepLast: { borderTopRightRadius: k.step.borderRadius, borderBottomRightRadius: k.step.borderRadius }, stepOn: { backgroundColor: c.action }, stepNow: { backgroundColor: chart.rail },
  middle: { flex: 1, minHeight: 0 }, dock: { backgroundColor: c.panel, ...k.panel, gap: short || roomy ? space.s8 : space.s12, ...lift.mid },
  numbers: { gap: short ? 0 : space.s4 }, numberLine: { flexDirection: 'row', alignItems: 'flex-end', flexWrap: 'wrap', paddingHorizontal: space.s8, columnGap: space.s8 }, number: { paddingHorizontal: space.s8, borderBottomWidth: k.under, borderBottomColor: c.action, borderTopLeftRadius: k.markRadius, borderTopRightRadius: k.markRadius, backgroundColor: wash.leaf, minWidth: size.target, alignItems: 'center' }, hot: { backgroundColor: c.chosen }, unit: { paddingBottom: space.s8 },
  corner: { position: 'absolute', left: k.gutter, top: space.s8, width: short ? undefined : k.picBig - space.s12, minHeight: size.target, justifyContent: 'center', gap: space.s2, backgroundColor: wash.leafPale, borderRadius: k.cornerRadius, padding: space.s12 }, square: { borderRadius: k.cornerRadius, backgroundColor: wash.leafPale, overflow: 'hidden' },
  cues: { paddingHorizontal: k.gutter, paddingTop: space.s8, paddingBottom: space.s16, gap: short ? space.s8 : space.s12 }, lead: { flexDirection: 'row', gap: space.s16, alignItems: 'center' }, cue: { minHeight: short ? 0 : size.target, justifyContent: 'center' }, cueWords: { flexShrink: 1 }, cueLine: { borderTopWidth: k.hair, borderTopColor: c.line, paddingTop: short ? space.s8 : space.s12 }, input: { color: c.ink, ...k.noRing, backgroundColor: wash.leaf, borderRadius: k.markRadius, paddingHorizontal: space.s8, ...k.input },
  under: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s12, borderTopWidth: k.hair, borderTopColor: c.line, paddingTop: space.s12 }, underTall: { flexDirection: 'column' },
  rest: { flex: 1, paddingHorizontal: k.gutter, paddingTop: short ? 0 : space.s16, gap: short ? space.s4 : space.s12, overflow: 'hidden' }, restTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s12, flexWrap: 'wrap' }, inkLine: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s8 }, ink: { paddingBottom: 0 }, restPic: { flex: 1, minHeight: 0, alignItems: 'flex-end', justifyContent: 'flex-end' },
}));
