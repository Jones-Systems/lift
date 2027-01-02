// Doing a workout. A set is a sentence with two enormous numbers. The middle changes: the person, the cues, or a rest. The sentence and its button never move.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, TextInput, View } from 'react-native';
import { useTraining, useTurns, type Training } from '../shared/useTraining';
import { chart, lift, wash } from '../shared/tokens';
import { lastTime, cuesFor, nameOf, perSide, plural, sayAmount, sayLoad, saySet, setCues, setDraft } from '../../whole/core/facts';
import { shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Facts, Live, Params, PlannedMove, SetGoal } from '../../whole/core/types';
import { Arrive, Button, Empty, Icon, IconButton, SetLines, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { useTurn } from '../../movements/useTurn';
import { useInputType } from '../../variants/a/theme';
import { CallBig, Strip, useCoached, Walk, type Coached } from './Coaching';
import { Slider } from './controls';
import { BASE, Cap, FOLDED, useVoice } from './page';
import { capital, low, numberWord, Sentence, Word, type Bit } from './say';
import { huge, k } from './tokens';

export function Workout({ p }: { p: Params }) {
  const t = useTraining(), { home } = useForm(), { top } = useSpot(), styles = useStyles(), m = t.move ?? t.live?.moves.at(-1);
  if (!t.live || !m) return <View testID="workout" style={[styles.page, { paddingTop: top + space.s24 }]}><View style={styles.gutter}><Empty title="No workout is open" action="Go to Today" onAction={() => home('today')} /></View></View>;
  return <Doing key={t.move ? m.key : 'done'} t={t} live={t.live} m={m} still={p.call} />;
}
function Doing({ t, live, m, still }: { t: Training; live: Live; m: PlannedMove; /** Holds one call-out, to be looked at. */ still?: string }) {
  const coached = useCoached(t, m, still), walking = coached.coach.walk?.id === m.id && !t.resting && !t.done;
  const { s, go, coach } = useForm(), { top, showing } = useSpot(), { dock, live: line, setLive } = useVoice(), styles = useStyles(), { roomy, short } = useLook(), turns = useTurns(m.id, m.key, t.held || t.resting || !showing || walking || !!coached.big), [tall, setTall] = useState(BASE), [slide, setSlide] = useState(false), set = live.set + 1, of = m.sets.length;
  const [strip, setStrip] = useState(0); useEffect(() => { if (showing) dock(tall + (coached.open ? strip : 0)); }, [showing, tall, strip, coached.open, dock]);
  useEffect(() => { line.current = { on: coached.coach.on, say: coached.coach.say, press: coached.press }; }); useEffect(() => { setLive(coached.coach.on); }, [coached.coach.on, setLive]); useEffect(() => () => { line.current = null; setLive(false); }, [line, setLive]);
  // A workout that was stopped from somewhere else, such as by asking for help, comes back to its pause and never just runs on.
  const waits = useRef(false); waits.current = showing && t.paused; useEffect(() => { if (!showing || !t.paused) return undefined; const timer = setTimeout(() => { if (waits.current) go('pause'); }, 80); return () => clearTimeout(timer); }, [showing, t.paused, go]);
  const place = `${live.set}-${live.phase}`; useEffect(() => { setSlide(false); }, [place]);
  const name = low(nameOf(m.id)), now: Bit = { id: 'now', text: roomy || short ? nameOf(m.id) : name, hint: 'Swap it, skip it, or say that something hurts', onPress: () => go('word', { kind: 'now' }) }, sets: Bit = { id: 'sets', text: `${set}\u00A0of\u00A0${of}`, spoken: `Set ${set} of ${of}`, hint: 'Shows the sets you have logged', onPress: () => go('sets') };
  const bits: Bit[] = t.done ? ['That was every set.'] : short ? [now, ', set', sets] : [...(roomy ? [] : [t.resting ? 'Next,' : 'Now,']), now, roomy ? ',' : ', set', sets, ...(perSide(m.id) ? [', each side'] : [])];
  // On a small phone the slide takes the sentence's line, and with large text the sentence takes the line of marks at the top, so the cues lead. The numbers and Log stay put.
  const said = <Sentence role={short ? 'bodyStrong' : 'sectionTitle'} bits={bits} />, aside = short && roomy && !t.done, rest = t.resting && !t.done;
  return <View testID="workout" style={[styles.page, { paddingTop: top }]}>{rest ? <Arrive fast rise={0} style={styles.warm}><View style={styles.warmFill} /></Arrive> : null}
    <View style={styles.top}><IconButton bare icon="pause" label="Pause" testID="pause" onPress={() => { t.pause(); go('pause'); }} />{aside ? <View style={styles.fill}><Cap max={1.15}>{said}</Cap></View> : <><Steps live={live} warm={rest} /><Cap max={1.3}><Txt role="bodyStrong" digits accessibilityLabel={`${t.elapsed} so far`}>{t.elapsed}</Txt></Cap></>}</View>
    <View style={styles.middle}>{t.done ? <View style={styles.fillCenter}><Txt role="body" tone="soft">{`${plural(Object.values(live.done).reduce((n, x) => n + x.length, 0), 'set')} logged. Nothing is left to do.`}</Txt></View>
      : t.resting ? <Rest key={place} t={t} m={m} live={live} /> : coached.big ? <CallBig big={coached.big} id={m.id} small={coached.open && short} onStop={coached.pace.on ? coached.pace.stop : undefined} /> : walking ? <Walk coach={coached.coach} m={m} /> : turns.person ? <Large key={m.key} m={m} live={coached} onCues={turns.showCues} cue={cuesFor(s, m.id).find((x) => !x.hidden)?.text} /> : <Cues key={m.key} m={m} live={coached} onPerson={turns.showPerson} />}</View>
    {coached.open && !t.done ? <Arrive fast rise={16}><View onLayout={(e) => setStrip(e.nativeEvent.layout.height)}><Strip live={coached} /></View></Arrive> : null}
    <View onLayout={(e) => setTall(e.nativeEvent.layout.height)} style={[styles.dock, { paddingBottom: short ? FOLDED : BASE + k.actionGap }]}>
      {aside || (short && slide && !t.done) ? null : <View style={styles.gutterless}>{said}</View>}
      {t.done ? <Button label="Finish" testID="finish" onPress={t.finish} /> : <><Numbers t={t} m={m} slide={short || coached.open ? slide : true} onSlide={setSlide} />
        <View style={styles.act}>{t.resting ? <Button icon="play" testID="skip-rest" label={aside ? 'Start' : `Start set ${set}`} spoken={`Start set ${set}`} onPress={t.rest.skip} style={styles.fill} /> : <Button icon="check" testID="log" label={aside ? 'Log' : `Log set ${set}`} spoken={`Log set ${set}`} onPress={() => t.log()} style={styles.fill} />}
          {short ? <Tap testID="coach-button" label="Coach. Say or type a change" onPress={() => coach(true)} style={styles.coach}><Icon name={coached.coach.on ? 'pencil' : 'mic'} tone="action" /></Tap> : null}</View></>}
    </View>
  </View>;
}
/** Each movement is one long mark, filled set by set. */
function Steps({ live, warm }: { live: Live; /** On the color of a rest. */ warm: boolean }) {
  const styles = useStyles(), at = Math.min(live.at, live.moves.length - 1);
  return <View accessible accessibilityLabel={`Movement ${at + 1} of ${live.moves.length}`} style={styles.steps}>{live.moves.map((m, i) => { const done = live.done[m.key]?.length ?? 0; return <View key={m.key} style={[styles.move, { flex: m.sets.length }]}>{m.sets.map((_, n) => <View key={n} style={[styles.step, warm && styles.stepWarm, n < done && styles.stepOn, i === live.at && n === live.set && styles.stepNow, n === 0 && styles.stepFirst, n === m.sets.length - 1 && styles.stepLast]} />)}</View>; })}</View>;
}
/** "8 reps with 30 lb." Tap a number, and the slide is for that one. Both stay where they are through the whole workout. */
function Numbers({ t, m, slide, onSlide }: { t: Training; m: PlannedMove; slide: boolean; onSlide: (open: boolean) => void }) {
  const { s } = useForm(), styles = useStyles(), { roomy, narrow, short } = useLook(), [at, setAt] = useState<'count' | 'load'>('count'), count = t.timed ? t.draft.secs ?? 0 : t.draft.reps ?? 0, find = !!m.find && t.draft.load === null, load = t.draft.load, units = s.profile.units, style = narrow || short || roomy ? huge.numberSmall : huge.number, hot = at === 'load' && t.loaded ? 'load' : 'count', lit = (id: string) => slide && hot === id;
  const number = (id: 'count' | 'load', text: string, unit: string, label: string) => <Tap testID={`set-${id}`} label={`${label}, ${text} ${unit}`} hint="Changes it with a slide" chosen={lit(id)} onPress={() => { setAt(id); onSlide(!(slide && hot === id)); }} style={[styles.number, lit(id) && styles.hot]}><Txt role="stat" digits maxFontSizeMultiplier={1} style={style}>{text}</Txt></Tap>;
  const [value, unit] = load ? sayLoad({ load }, m.id, units).split(/ (.*)/) : ['?', units], word = `${t.timed ? 'sec' : count === 1 ? 'rep' : 'reps'}${t.loaded ? ',' : ''}`, sided = short && perSide(m.id);
  const slider = !slide ? null : hot === 'load' ? <Slider label="weight" testID="slide-load" value={load ?? 5} min={5} max={Math.max(60, (load ?? 0) + 20)} step={5} say={(n) => sayLoad({ load: n }, m.id, units)} onChange={(n) => t.change({ load: n })} />
    : t.timed ? <Slider label="seconds" testID="slide-count" value={count} min={5} max={120} step={5} say={(n) => `${n} seconds`} onChange={(n) => t.change({ secs: n })} /> : <Slider label="reps" testID="slide-count" value={count} min={1} max={20} step={1} say={(n) => `${n} reps`} onChange={(n) => t.change({ reps: n })} />;
  return <View style={styles.numbers}>{short ? slider : null}
    <Cap max={roomy && narrow ? 1 : 1.2}><View style={styles.numberLine}>{t.timed && !roomy ? <Txt role="sectionTitle" style={styles.unit}>Hold</Txt> : null}{number('count', `${t.hold.on ? t.hold.left : count}`, t.timed ? 'seconds' : 'reps', t.timed ? 'Seconds' : 'Reps')}{sided ? <View style={styles.sided}><Txt role="bodyStrong">{word}</Txt><Txt role="caption" tone="soft">each side</Txt></View> : <Txt role="sectionTitle" style={styles.unit}>{word}</Txt>}
      {t.loaded ? <>{number('load', value, unit, 'Weight')}{/ /.test(unit) && narrow ? <View style={styles.sided}><Txt role="bodyStrong">{unit.split(' ')[0]}</Txt><Txt role="caption" tone="soft">each</Txt></View> : <><Txt role="sectionTitle" style={styles.unit}>{unit.split(' ')[0]}</Txt>{/ /.test(unit) ? <Txt role="bodyStrong" style={styles.unit}>each</Txt> : null}</>}</> : null}
      {t.timed && !t.resting ? <IconButton icon={t.hold.on ? 'circle-stop' : 'timer'} tone="action" label={t.hold.on ? 'Stop the clock' : 'Start the clock'} testID="hold" onPress={t.hold.on ? t.hold.stop : t.hold.start} /> : null}</View></Cap>
    {short ? null : slider}{find && hot === 'count' && !short ? <Txt role="meta" tone="soft">Tap the weight and pick one that feels easy. You can change it after any set.</Txt> : null}
  </View>;
}

/* ---------------- the middle ---------------- */

/** A new movement, in full. Drag to turn. */
function Large({ m, cue, live, onCues }: { m: PlannedMove; cue?: string; live: Coached; onCues: () => void }) {
  const styles = useStyles(), { calm, short } = useLook(), turning = useTurn(calm);
  return <View testID="person-large" style={styles.fill} {...turning.handlers}><Arrive fast rise={0} style={styles.fill}><Person id={m.id} turn={turning.turn} /></Arrive>
    <Tap testID="show-cues" label={`Show the cues. ${cue ?? ''}`} onPress={onCues} style={styles.corner}><Txt role="bodyStrong" tone="action">Cues</Txt>{short ? null : <Txt role="caption" numberOfLines={3}>{cue ?? 'Add your own'}</Txt>}</Tap><View style={styles.ways}><Ways live={live} /></View></View>;
}
/** Two things Coach can do right now, in one tap each. */
function Ways({ live }: { live: Coached }) {
  const styles = useStyles(), { roomy, short } = useLook(); if (!live.canWalk && !live.pace.can) return null;
  return <Cap max={1.4}><View style={[styles.waysRow, roomy && styles.underTall]}>{live.canWalk ? <Word mark={{ id: 'walk', text: short && !roomy ? 'show me how' : 'walk me through it', icon: 'play', hint: 'Coach goes through every cue by itself', onPress: live.walk }} /> : null}{live.pace.can ? <Word mark={{ id: 'pace', text: 'count with me', hint: 'Coach says down and up for slow reps', onPress: live.pace.start }} /> : null}</View></Cap>;
}
/** The cues are the page. Tap one to change its words right there; tap the small person to see the movement again. */
function Cues({ m, live, onPerson }: { m: PlannedMove; live: Coached; onPerson: () => void }) {
  const { s, set, go } = useForm(), styles = useStyles(), { short, roomy } = useLook(), [edit, setEdit] = useState<number | null>(null), role = short ? 'body' as const : 'sectionTitle' as const, type = useInputType(role), all = cuesFor(s, m.id), cues = all.map((x, i) => ({ ...x, i })).filter((x) => !x.hidden), last = lastTime(s, m.id), then = last?.sets[s.live?.set ?? 0] ?? last?.sets.at(-1), box = short ? k.cornerShort : k.corner;
  const line = (x: (typeof cues)[number]) => edit === x.i ? <TextInput autoFocus multiline testID={`cue-${x.i}-words`} accessibilityLabel={`Cue ${x.i + 1}`} value={x.text} onChangeText={(text) => set((f) => setCues(f, m.id, all.map((y, n) => (n === x.i ? { ...y, text } : y))))} onBlur={() => setEdit(null)} {...type.scaling} style={[type.style, styles.input]} /> : <Tap testID={`cue-${x.i}`} label={x.text} hint="Changes the words" onPress={() => setEdit(x.i)} style={styles.cue}><Txt role={role} style={short ? undefined : styles.cueWords}>{x.text}</Txt></Tap>;
  return <ScrollView testID="cues-large" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.cues}>
    <View style={styles.lead}><Tap testID="show-person" label="Show the movement large" onPress={onPerson} style={[styles.square, { width: box, height: box }]}><Pic id={m.id} box={box} plain /></Tap><View style={styles.grow}>{cues[0] ? line(cues[0]) : <Txt tone="soft">No cues here. Add your own.</Txt>}</View></View>
    {cues.slice(1).map((x, i) => <Arrive key={x.i} rise={12 + i * 8}><View style={styles.cueLine}>{line(x)}</View></Arrive>)}
    <Ways live={live} />
    <View style={[styles.under, roomy && styles.underTall]}><View style={styles.grow}><Txt role="meta" tone="soft">{last ? `Last time, ${shortDate(last.date)}` : 'Your first time with this one'}</Txt>{/* With Coach in the way there is room for the one set that matters now. */}{live.open && then ? <Txt role="bodyStrong" digits>{capital(`${saySet(then, m.id, s.profile.units).replace(', ', ' with ')}.`)}</Txt> : last ? <SetLines id={m.id} sets={last.sets} tight /> : null}</View>{short && !roomy ? <IconButton icon="pencil" label="Edit cues" testID="edit-cues" onPress={() => go('cues', { id: m.id })} /> : <Button small kind="quiet" icon="pencil" label="Edit cues" testID="edit-cues" onPress={() => go('cues', { id: m.id })} />}</View>
  </ScrollView>;
}
/** A rest has its own warm color, a light that breathes, and one sentence a pen runs through until it is time. Then something to say about the set just done. */
function Rest({ t, m, live }: { t: Training; m: PlannedMove; live: Live }) {
  const { s, set } = useForm(), styles = useStyles(), { short, narrow, roomy } = useLook(), same = live.set > 0, small = short || narrow || roomy, [felt, setFelt] = useState<Felt | null>(null), [from] = useState(live.draft), did = same ? live.done[m.key]?.at(-1) : undefined, last = lastTime(s, m.id)?.sets[live.set], cue = cuesFor(s, m.id).find((x) => !x.hidden)?.text, units = s.profile.units;
  const words = (same ? `Then set ${numberWord(live.set + 1)} of ${low(nameOf(m.id))}.` : `Then something new: ${low(nameOf(m.id))}.`).split(' '), inked = Math.max(1, Math.ceil((1 - t.rest.share) * words.length)), say = (id: Felt) => { setFelt(id); set((f) => shiftNext(f, from, id)); };
  const now = live.draft, changed = now.load !== from.load ? sayLoad(now, m.id, units) : sayAmount(now);
  return <ScrollView testID="rest" contentContainerStyle={styles.rest}>
    <View style={styles.restTop}><Breath small={small} /><Txt role="stat" digits testID="rest-left" maxFontSizeMultiplier={1} accessibilityLabel={`${t.rest.words} left to rest`} style={small ? huge.restSmall : huge.rest}>{t.rest.words}</Txt><Cap max={1.25}><Button small kind="quiet" icon="plus" label="30 sec" spoken="30 more seconds" testID="more-rest" onPress={() => t.rest.more(30)} style={styles.more} /></Cap></View>
    <View style={styles.restSay}><BreathWord /><View accessible accessibilityLabel={words.join(' ')} style={styles.inkLine}>{words.map((w, i) => <View key={i} style={styles.inkWord}>{i < inked ? <Arrive fast rise={0} style={[styles.pen, i === 0 && styles.penFirst, i === inked - 1 && styles.penLast]}><View /></Arrive> : null}<Txt role={small ? 'sectionTitle' : 'pageTitle'}>{w}</Txt></View>)}</View></View>
    {did ? <View style={styles.restNote}><Sentence role={short ? 'bodyStrong' : 'sectionTitle'} testID="rest-felt" bits={[`That was ${saySet(did, m.id, units).replace(', ', ' with ')}. It felt`, ...FELT.map((id): Bit => ({ id: `felt-${id}`, text: id, on: felt === id, hint: 'Changes your next set', onPress: () => say(id) })), '.']} />
      <Txt testID="rest-next" accessibilityLiveRegion="polite">{felt && felt !== 'right' ? `Then your next set is ${changed}.` : felt ? 'Then your next set stays as it is.' : last ? `${short ? 'Last time:' : 'Last time this one was'} ${saySet(last, m.id, units).replace(', ', ' with ')}.` : left(t.setsLeft)}</Txt></View>
      : <View style={[styles.restNew, roomy && styles.underTall]}>{short ? null : <Pic id={m.id} box={k.picBig} plain />}<View style={styles.grow}>{cue ? <Txt role={small ? 'bodyStrong' : 'sectionTitle'}>{cue}</Txt> : null}<Txt>{left(t.setsLeft)}</Txt></View></View>}
  </ScrollView>;
}
const left = (n: number) => (n === 1 ? 'One set to go.' : `${capital(numberWord(n))} sets to go.`);
type Felt = 'easy' | 'right' | 'hard';
const FELT: readonly Felt[] = ['easy', 'right', 'hard'];
/** What someone says about a set changes the next one by one small step: 5 lb, or two reps, or five seconds. Saying something else starts again from the plan. */
export function shiftNext(f: Facts, from: SetGoal, felt: Felt): Facts {
  const by = felt === 'easy' ? 1 : felt === 'hard' ? -1 : 0, load = from.load && (from.load > 5 || by > 0) ? from.load + 5 * by : from.load;
  return setDraft(f, load !== from.load || !by ? { ...from, load } : from.secs !== undefined ? { ...from, secs: Math.max(5, from.secs + 5 * by) } : { ...from, reps: Math.max(1, (from.reps ?? 8) + 2 * by) });
}
/** In for four seconds, out for six. Everyone with less motion sees the words only. */
const IN = 4000, OUT = 6000;
function Breath({ small }: { small: boolean }) {
  const styles = useStyles(), { calm } = useLook(), [at] = useState(() => new Animated.Value(0));
  useEffect(() => { if (calm) return undefined; const to = (toValue: number, duration: number) => Animated.timing(at, { toValue, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: false }), run = Animated.loop(Animated.sequence([to(1, IN), to(0, OUT)])); run.start(); return () => run.stop(); }, [at, calm]);
  return <Animated.View aria-hidden pointerEvents="none" style={[styles.breath, small ? k.breathSmall : k.breath, small ? k.breathSmallSpot : k.breathSpot, { transform: [{ scale: at.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1.06] }) }] }]} />;
}
function BreathWord() {
  const { calm, short } = useLook(), [out, setOut] = useState(false);
  useEffect(() => { if (calm) return undefined; const timer = setTimeout(() => setOut(!out), out ? OUT : IN); return () => clearTimeout(timer); }, [out, calm]);
  return <Txt role={short ? 'bodyStrong' : 'sectionTitle'} tone="action" accessibilityLabel="Breathe slowly.">{calm ? 'Breathe slowly.' : out ? 'Breathe out.' : 'Breathe in.'}</Txt>;
}

const useStyles = makeStyles(({ c, short, roomy }) => ({
  page: { flex: 1, backgroundColor: c.page }, gutter: { paddingHorizontal: k.gutter }, gutterless: { paddingHorizontal: space.s8 }, fill: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, fillCenter: { flex: 1, justifyContent: 'center', paddingHorizontal: k.gutter },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: space.s8, paddingRight: k.gutter, minHeight: size.target }, steps: { flex: 1, flexDirection: 'row', gap: space.s8 }, move: { flexDirection: 'row', gap: k.setGap }, step: { flex: 1, ...k.step, borderRadius: 0, backgroundColor: c.line }, stepFirst: { borderTopLeftRadius: k.step.borderRadius, borderBottomLeftRadius: k.step.borderRadius }, stepLast: { borderTopRightRadius: k.step.borderRadius, borderBottomRightRadius: k.step.borderRadius }, stepOn: { backgroundColor: c.action }, stepNow: { backgroundColor: chart.rail },
  middle: { flex: 1, minHeight: 0 }, dock: { backgroundColor: c.panel, ...k.panel, gap: short || roomy ? space.s8 : space.s12, ...lift.mid },
  numbers: { gap: short ? 0 : space.s4 }, numberLine: { flexDirection: 'row', alignItems: 'flex-end', flexWrap: 'wrap', paddingHorizontal: space.s8, columnGap: space.s8 }, number: { paddingHorizontal: space.s8, borderBottomWidth: k.under, borderBottomColor: c.action, borderTopLeftRadius: k.markRadius, borderTopRightRadius: k.markRadius, backgroundColor: wash.leaf, minWidth: size.target, alignItems: 'center' }, hot: { backgroundColor: c.chosen }, unit: { paddingBottom: space.s8 },
  corner: { position: 'absolute', left: k.gutter, top: space.s8, width: short ? undefined : k.picBig - space.s12, minHeight: size.target, justifyContent: 'center', gap: space.s2, backgroundColor: wash.leafPale, borderRadius: k.cornerRadius, padding: space.s12 }, square: { borderRadius: k.cornerRadius, backgroundColor: wash.leafPale, overflow: 'hidden' },
  cues: { paddingHorizontal: k.gutter, paddingTop: space.s8, paddingBottom: space.s16, gap: short ? space.s8 : space.s12 }, lead: { flexDirection: 'row', gap: space.s16, alignItems: 'center' }, cue: { minHeight: short ? 0 : size.target, justifyContent: 'center' }, cueWords: { flexShrink: 1 }, cueLine: { borderTopWidth: k.hair, borderTopColor: c.line, paddingTop: short ? space.s8 : space.s12 }, input: { color: c.ink, ...k.noRing, backgroundColor: wash.leaf, borderRadius: k.markRadius, paddingHorizontal: space.s8, ...k.input },
  under: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s12, borderTopWidth: k.hair, borderTopColor: c.line, paddingTop: space.s12 }, underTall: { flexDirection: 'column', alignItems: 'flex-start' },
  ways: { position: 'absolute', left: k.gutter, right: k.gutter, bottom: space.s8 }, waysRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s12 },
  warm: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }, warmFill: { flex: 1, backgroundColor: wash.glow }, stepWarm: { backgroundColor: wash.sun }, act: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, coach: { width: size.button, height: size.button, borderRadius: size.button / 2, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' },
  sided: { paddingBottom: space.s4 }, more: { backgroundColor: wash.white },
  rest: { flexGrow: 1, paddingHorizontal: k.gutter, paddingTop: short ? 0 : space.s16, paddingBottom: space.s16, gap: short ? space.s8 : space.s20 }, restTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s8 }, breath: { position: 'absolute', backgroundColor: wash.sun },
  restSay: { gap: short ? 0 : space.s4 }, inkLine: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 0, marginLeft: -space.s4 }, inkWord: { paddingHorizontal: space.s4 }, pen: { position: 'absolute', left: 0, top: space.s2, bottom: 0, backgroundColor: wash.white, right: 0 }, penFirst: { borderTopLeftRadius: k.markRadius, borderBottomLeftRadius: k.markRadius }, penLast: { borderTopRightRadius: k.markRadius, borderBottomRightRadius: k.markRadius }, restNote: { gap: space.s8 }, restNew: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s16, flexGrow: 1 },
}));
