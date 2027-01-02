// The panels a workout opens: what a pause can help with, changing this movement, the whole workout so far, and typing a number.
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useInputType } from '../../variants/a/theme';
import { useLiveCoach, type Mic } from '../../whole/areas/people/live';
import { bringNow, instead, laterNow, canWait, moreNow, yours } from '../../whole/areas/workout/moves';
import { shortDate, longDay } from '../../whole/core/dates';
import { correctSet, fewerNow, lastTime, lighterNow, nameOf, pause, plural, resume, sayLoad, saySet, setDraft, setsDone, setsPlanned, skipMove, stopWorkout, swapNow, timesDone } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params, SetGoal } from '../../whole/core/types';
import { Icon, SheetBody, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { wash } from '../shared/tokens';
import { goTo } from '../shared/order';
import { Line } from './Lines';
import { sayStory } from '../../whole/areas/learn/numbers';
import { partsOf } from './say';
import { big, sizes } from './tokens';
import { Act, Big, Choose, Round, Word } from './words';

/** What a pause can help with. Closing it carries on. */
export function Pause() {
  const { s, set, back, home, go, coach, change } = useForm(), { finish } = useWorkout(), styles = useStyles(), live = s.live; if (!live) return <SheetBody><Txt>No workout is open.</Txt></SheetBody>;
  const done = setsDone(live), of = setsPlanned(live), on = () => { set((f) => resume(f, Date.now())); back(); };
  return <SheetBody testID="pause-sheet" footer={<Act icon="play" testID="resume" label="Keep going" onPress={on} />}>
    <View style={styles.ends}><Big as={big.hero} cap={1}>{done}</Big><Txt role="sectionTitle" style={styles.base}>{`of ${of} sets done`}</Txt></View>
    <View><Line testID="tired" icon="timer" title="I’m short on time" sub={of - done > 2 ? 'Take a set off each movement that’s left' : 'You’re almost there'} onPress={of - done > 2 ? () => { on(); change('One set less of each movement still to come.', (f) => (f.live ? { ...f, live: { ...f.live, moves: f.live.moves.map((m, i) => (i > f.live!.at && m.sets.length > 1 ? { ...m, sets: m.sets.slice(0, -1) } : m)) } } : f)); } : on} />
      <Line testID="heavy" icon="dumbbell" title="It feels too heavy" sub="5 lb less for the sets left here" onPress={() => { on(); change('5 lb lighter for this movement.', (f) => lighterNow(f)); }} />
      <Line testID="not-right" icon="repeat" title="I need a different movement" onPress={() => go('change', { part: 'swap' })} />
      <Line testID="ask-coach" icon="message-circle" title="Ask Coach" onPress={() => coach(true)} />
      <Line testID="unwell" icon="shield-check" tone="stop" title="Something hurts, or I feel unwell" onPress={() => go('unwell', { from: 'workout' })} />
      <Line testID="leave" icon="house" title="Look around the app" sub="Your workout waits at the bottom of every page" onPress={() => home('today')} /></View>
    <View style={styles.row}>{done ? <Word testID="end-save" label="Finish now and save" onPress={() => { set((f) => resume(f, Date.now())); finish(); }} /> : null}<Word testID="end-drop" tone="stop" label="Leave without saving" onPress={() => { home('today'); change('Workout closed. Nothing was saved.', (f) => stopWorkout(pause(f, Date.now()))); }} /></View>
  </SheetBody>;
}
/** One movement: make it easier or harder, move it, or do something else. */
export function Change({ p }: { p: Params }) {
  const { s, back, go, change } = useForm(), [swap, setSwap] = useState(p.part === 'swap'), live = s.live, m = live?.moves[live.at]; if (!live || !m) return <SheetBody><Txt>Every set is done.</Txt></SheetBody>;
  const name = nameOf(m.id), loaded = m.sets.some((x) => x.load), act = (words: string, make: Parameters<typeof change>[1]) => { back(); change(words, make); };
  if (swap) return <Swaps from={m.id} taken={live.moves.map((x) => x.id)} note={live.set ? 'Sets you’ve done stay as they are.' : undefined} onUse={(id) => act(`${nameOf(id)} instead of ${name}.`, (f) => swapNow(f, id))} />;
  return <SheetBody testID="change-sheet"><View>
    <Line testID="swap" icon="repeat" title={`Do something else instead of ${name.toLowerCase()}`} onPress={() => setSwap(true)} />
    {loaded ? <Line testID="lighter" icon="minus" title="5 lb lighter" onPress={() => act('5 lb lighter for the sets left.', (f) => lighterNow(f))} /> : null}
    <Line testID="fewer" icon="minus" title="One set less" onPress={() => act('One set less.', fewerNow)} />{m.sets.length < 6 ? <Line testID="more-sets" icon="plus" title="One more set" onPress={() => act('One more set.', moreNow)} /> : null}
    {canWait(live) ? <Line testID="later" icon="arrow-down" title="Do it later" sub={`${nameOf(live.moves[live.at + 1].id)} comes first`} onPress={() => act(`${nameOf(live.moves[live.at + 1].id)} first.`, laterNow)} /> : null}
    <Line testID="skip" icon="chevron-right" title="Skip it today" onPress={() => act(`Skipped ${name}.`, skipMove)} />
    <Line testID="hurts" icon="shield-check" tone="stop" title="Something hurts" onPress={() => go('sore', { from: 'workout', id: m.id })} /></View></SheetBody>;
}
/** Movements that can take another's place, the closest first. Only ones that suit this person. */
export function Swaps({ from, taken, note, onUse }: { from: string; taken: readonly string[]; note?: string; onUse: (id: string) => void }) {
  const { s, go } = useForm(), list = instead(s, from, taken), own = yours(s, from, taken);
  return <SheetBody testID="swaps">{note ? <Txt tone="soft">{note}</Txt> : null}<View>{list.map((x) => <Line key={x.id} testID={`use-${x.id}`} left={<Pic id={x.id} box={sizes.pic} plain />} title={nameOf(x.id)} sub={`${partsOf(x.id)}. ${x.why}`} right={<Icon name="plus" tone="action" />} onPress={() => onUse(x.id)} />)}</View>
    {own.length ? <View><Txt role="bodyStrong">Yours to choose</Txt>{own.map((x) => <Line key={x.id} testID={`use-${x.id}`} left={<Pic id={x.id} box={sizes.pic} plain />} title={nameOf(x.id)} sub={x.why} right={<Icon name="plus" tone="soft" />} onPress={() => onUse(x.id)} />)}</View> : null}
    {list.length || own.length ? null : <Txt>Nothing close suits you right now. You can skip this one.</Txt>}<Word testID="see-library" label="See every movement" onPress={() => go('library')} /></SheetBody>;
}
/** Everything in this workout: what is done, what is left. Any of it can come next, and any set can be put right. */
export function WholeLine({ p }: { p: Params }) {
  const { s, set, back, change, go } = useForm(), { finish } = useWorkout(), styles = useStyles(), { roomy } = useLook(), [fix, setFix] = useState<string | null>(p.fix ?? null), live = s.live, { units } = s.profile; if (!live) return <SheetBody><Txt>No workout is open.</Txt></SheetBody>;
  return <SheetBody testID="line-sheet" footer={setsDone(live) ? <Act kind="quiet" testID="finish-early" label="Finish now and save" onPress={finish} /> : undefined}><View>{live.moves.map((m, i) => { const did = live.done[m.key] ?? [], now = i === live.at, left = m.sets.length - did.length; return <View key={m.key} style={styles.move}>
    <View style={styles.row}><Pic id={m.id} box={48} plain playing={false} /><View style={styles.grow}><Txt role="bodyStrong" tone={now ? 'action' : 'ink'}>{nameOf(m.id)}</Txt><Txt role="meta" tone="soft" digits>{left ? `${did.length} of ${m.sets.length} sets${now ? ', you’re here' : ''}` : 'Done'}</Txt></View>
      {now ? <Word testID="change-this" label="Change" onPress={() => go('change')} /> : left ? <Word testID={`do-${i}`} label="Do it now" spoken={`Do ${nameOf(m.id)} now`} onPress={() => { back(); change(`${nameOf(m.id)} is up now.`, (f) => (i > live.at ? bringNow(f, i) : goTo(f, i))); }} /> : <Icon name="check" tone="action" />}</View>
    {did.length ? <View style={[styles.sets, roomy && styles.setsTall]}>{did.map((x, n) => { const key = `${m.key}-${n}`; return <Tap key={key} testID={`logged-${i}-${n}`} label={`Set ${n + 1}, ${saySet(x, m.id, units)}. Change it`} open={fix === key} onPress={() => setFix(fix === key ? null : key)} style={[styles.chip, fix === key && styles.chipOn]}><Txt role="bodyStrong" digits>{[x.secs !== undefined ? `${x.secs} s` : x.reps, x.load ? sayLoad(x, m.id, units).split(' ')[0] : ''].filter(Boolean).join(' × ')}</Txt></Tap>; })}</View> : null}
    {did.map((x, n) => (fix === `${m.key}-${n}` ? <SetDials key={n} id={m.id} set={x} onChange={(next) => set((f) => correctSet(f, m.key, n, next))} /> : null))}
  </View>; })}</View></SheetBody>;
}
/** Less and more for the reps or seconds, and for the weight, of one set. */
export function SetDials({ id, set: x, onChange, testID = 'fix' }: { id: string; set: SetGoal; onChange: (set: SetGoal) => void; testID?: string }) {
  const { s } = useForm(), styles = useStyles(), timed = x.secs !== undefined, [n, ...unit] = sayLoad(x, id, s.profile.units).split(' ');
  return <View style={styles.dials}><Small testID={`${testID}-amount`} label={timed ? 'seconds' : 'reps'} value={`${timed ? x.secs : x.reps ?? 0}`} less={() => onChange(timed ? { ...x, secs: Math.max(5, x.secs! - 5) } : { ...x, reps: Math.max(1, (x.reps ?? 1) - 1) })} more={() => onChange(timed ? { ...x, secs: x.secs! + 5 } : { ...x, reps: (x.reps ?? 0) + 1 })} />
    {x.load === null ? null : <Small testID={`${testID}-load`} label={unit.join(' ')} value={n} less={() => onChange({ ...x, load: Math.max(5, x.load! - 5) })} more={() => onChange({ ...x, load: x.load! + 5 })} />}</View>;
}
export function Small({ label, value, less, more, testID }: { label: string; value: string; less: () => void; more: () => void; testID: string }) {
  const styles = useStyles();
  return <View accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: `${value} ${label}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'increment' ? more : less)()} style={styles.small}><Round icon="minus" testID={`${testID}-down`} label={`Less ${label}`} onPress={less} /><View style={styles.smallMid}><Big as={value.length > 3 ? big.unit : big.small} cap={1.2}>{value}</Big><Txt role="caption" tone="soft" maxFontSizeMultiplier={1.3} numberOfLines={1}>{label}</Txt></View><Round icon="plus" testID={`${testID}-up`} label={`More ${label}`} onPress={more} /></View>;
}
/** Every time this movement was done, newest first, as it was logged. */
export function Last({ p }: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), id = p.id ?? '', list = timesDone(s, id).slice(0, 8);
  return <SheetBody testID="last-sheet"><View><Txt role="exerciseTitle">{nameOf(id)}</Txt><Txt tone="soft">{sayStory(s, id)}</Txt></View>{list.length ? <View>{list.map((x) => <View key={x.session} style={styles.move}><Txt role="bodyStrong">{`${longDay(x.date)}, ${shortDate(x.date)}`}</Txt>{x.sets.map((y, i) => <View key={i} style={styles.logLine}><Txt tone="soft" digits>{`Set ${i + 1}`}</Txt><Txt role="bodyStrong" digits>{saySet(y, id, s.profile.units)}</Txt></View>)}</View>)}</View> : <Txt>Nothing logged yet. Today is the first time.</Txt>}<Word testID="last-more" label="See how it has gone" onPress={() => go('trend', { id })} /></SheetBody>;
}
/** Types a number straight in. */
export function Amount({ what }: { what: 'load' | 'reps' | 'secs' }) {
  const { s, set, back } = useForm(), styles = useStyles(), { c } = useLook(), type = useInputType('stat'), live = s.live, now = live?.draft[what] ?? null, kg = what === 'load' && s.profile.units === 'kg', [words, setWords] = useState(now ? `${kg ? Math.round(now / 2.205) : now}` : ''), n = Number(words.replace(/[^\d.]/g, '')), id = live?.moves[live.at]?.id ?? '', last = lastTime(s, id)?.sets ?? [];
  const save = (v: number) => { if (v > 0) set((f) => setDraft(f, { [what]: kg ? Math.round(v * 2.205) : v })); back(); }, quick = what === 'load' ? [...new Set([...last.map((x) => x.load ?? 0), (now ?? 10) - 5, (now ?? 10) + 5, (now ?? 10) + 10])] : what === 'reps' ? [6, 8, 10, 12, 15] : [20, 30, 45, 60];
  return <SheetBody footer={<Act testID="amount-save" label={n ? `Use ${n} ${what === 'load' ? s.profile.units : what === 'reps' ? 'reps' : 'seconds'}` : 'Close'} onPress={() => save(n)} />}>
    <TextInput testID="amount" accessibilityLabel={what === 'load' ? 'Weight' : what} value={words} onChangeText={setWords} keyboardType="numeric" autoFocus selectTextOnFocus onSubmitEditing={() => save(n)} {...type.scaling} style={[type.style, styles.amount, { color: c.ink }]} />
    <View style={styles.quick}>{quick.filter((x) => x > 0).sort((a, b) => a - b).map((x) => <Act key={x} small kind="quiet" testID={`amount-${x}`} label={`${kg ? Math.round(x / 2.205) : x}`} onPress={() => save(kg ? Math.round(x / 2.205) : x)} />)}</View></SheetBody>;
}
const MICS: readonly { id: Mic; label: string; sub: string }[] = [{ id: 'hold', label: 'Hold to talk', sub: 'It hears you only while you hold. Or tap once to start, and once to stop.' }, { id: 'always', label: 'Always', sub: 'Just talk. One tap mutes it. If it isn’t sure you meant it, it asks on the screen and changes nothing.' }, { id: 'off', label: 'Off', sub: 'Coach still talks and counts. You type or tap to answer.' }];
export function HandsFree() {
  const { back, go } = useForm(), coach = useLiveCoach();
  return <SheetBody testID="hands-free" footer={<Act testID="hands-done" label={coach.on ? 'Done' : 'Start coaching'} onPress={() => { if (!coach.on) coach.start(); back(); }} />}>
    <View><Line icon="timer" title="Calls out the time" sub="Holds at 20, 10 and 5 seconds, and slow reps down and up" /><Line icon="dumbbell" title="Changes your workout" sub="“This feels heavy.” “Swap this one.” You can always undo." /><Line icon="message-circle" title="Answers you" sub="“What did I do last time?”" /></View>
    <View><Txt role="bodyStrong">How it hears you</Txt><Choose testID="mic" label="How Coach hears you" options={MICS} value={coach.mic} onChange={coach.setMic} /><Txt tone="soft">{MICS.find((x) => x.id === coach.mic)!.sub}</Txt></View>
    {coach.hears.why === 'refused' ? <Word testID="mic-ask" label="Let it use the microphone" onPress={() => go('ask-mic')} /> : null}</SheetBody>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, ends: { flexDirection: 'row', alignItems: 'baseline', gap: space.s8 }, base: { flexShrink: 1 }, row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: space.s12 }, move: { borderTopWidth: sizes.hair, borderTopColor: c.line, paddingVertical: space.s12, gap: space.s8 },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, setsTall: { flexDirection: 'column' }, chip: { minHeight: size.buttonSmall, justifyContent: 'center', paddingHorizontal: space.s12, backgroundColor: wash.leafPale }, chipOn: { backgroundColor: wash.leafDeep }, logLine: { flexDirection: 'row', justifyContent: 'space-between', gap: space.s12 },
  dials: { flexDirection: 'row', gap: space.s12, flexWrap: 'wrap' }, small: { flexDirection: 'row', flexGrow: 1, alignItems: 'center', justifyContent: 'space-between' }, smallMid: { alignItems: 'center', minWidth: space.s48 }, amount: { textAlign: 'center', backgroundColor: wash.leaf, paddingVertical: space.s16 }, quick: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
}));
