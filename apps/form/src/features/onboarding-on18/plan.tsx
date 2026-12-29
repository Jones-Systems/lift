// The first plan with a reason for every part, and the way into the first workout. A row opens to its cues, its sets
// and a swap, while the figure above does the movement. Nothing starts without the confirmation.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { FadeIn } from 'react-native-reanimated';
import { Icon } from '../shared/icons';
import { areasPhrase, choicesFor, keptEasy, DAY_NAMES, inUnits, minutesOf, swapTo, weightOf, WEIGHT_STEP, moveOf, workoutOf, workoutOn, type Answers, type Day, type Part } from './model';
import { todayOf, type FlowView } from './scene';
import type { SourceId } from './sources';
import { Head, Switch, type StepProps } from './steps';
import { pace, see, size, space } from './tokens';
import { Act, Button, Chip, Option, Reply, s, Sheet, T, useLook } from './ui';

export const doseOf = (p: Part): string => {
  const reps = [...new Set(p.sets.map((x) => x.reps))].sort((a, b) => a - b), unit = p.move.hold ? 'seconds' : 'reps';
  return `${p.sets.length} sets, ${reps.length > 1 ? `${reps[0]} to ${reps[reps.length - 1]}` : reps[0]} ${unit}${p.move.sides ? ' each side' : ''}`;
};
/** The weight in words: what was set by hand, or how to choose one. */
export const loadOf = (p: Part, a: Answers): string => {
  const set = [...new Set(p.sets.map((_, i) => weightOf(p, i, a)).filter((x): x is number => x !== null))].sort((x, y) => x - y);
  return p.move.load === 'light' && set.length ? `${set.length > 1 ? `${set[0]} to ${set[set.length - 1]}` : set[0]} ${a.units}${p.move.needs === 'dumbbells' && !p.move.sides ? ' in each hand' : ''}` : loadWords(p, a);
};
const loadWords = (p: Part, a: Answers): string => (p.move.load === 'bodyweight' ? 'bodyweight' : p.move.load === 'band' ? 'light band' : a.experience === 'regular' ? 'just under your usual weight' : 'a light weight you choose');
/** An empty barbell. */
const BAR = { lb: 45, kg: 20 } as const;
const MIN = { reps: 3, hold: 5 }, MAX = { reps: 20, hold: 60 };

export function PlanStep({ answers, answer, view, setView, undo, openSource, reveal }: StepProps) {
  const base = useRef(0), rows = useRef<Partial<Record<string, number>>>({}), show = useRef(reveal); show.current = reveal;
  // An opened row moves to the top of the words, right under the figure that now does the movement.
  useEffect(() => { if (!view.open) return undefined; const id = setTimeout(() => show.current(base.current + (rows.current[view.open!] ?? 0)), 60); return () => clearTimeout(id); }, [view.open]);
  const w = workoutOf(view.workout, answers), days = answers.days.filter((d) => workoutOn(d, answers) === view.workout).map((d) => DAY_NAMES[d]);
  return (
    <>
      <Head title="Your first plan" lead={`${answers.days.length} ${answers.days.length === 1 ? 'day' : 'days'} a week, about ${minutesOf(w.parts, answers)} minutes. Tap a movement to see it.`} />
      {answers.days.length > 1 ? <Switch left="Workout A" right="Workout B" on={view.workout === 'B'} onChange={(b) => setView({ workout: b ? 'B' : 'A', open: null })} testID="on18-workout" /> : null}
      <T role="body"><T role="strong">{w.name}.</T> {days.length ? days.join(', ') : ''}</T>
      {undo && !view.open ? <Reply text={undo.text} onUndo={undo.run} /> : null}
      <View onLayout={(e) => { base.current = e.nativeEvent.layout.y; }}>
        {w.parts.map((part) => <Row key={part.slot} onPlace={(y) => { rows.current[part.slot] = y; }} part={part} answers={answers} open={view.open === part.slot} onToggle={() => setView({ open: view.open === part.slot ? null : part.slot })} answer={answer} undo={undo} openSource={openSource} />)}
      </View>
      {w.parts.length ? null : <T role="body">Nothing in this workout is right until you have been checked. Your plan is ready when you are.</T>}
      {w.waiting.length ? <View style={v.waiting}><T role="strong">Not in it yet</T>{w.waiting.map((x) => <T key={x.slot} role="body" tone="soft">{x.name}. {x.why}</T>)}</View> : null}
    </>
  );
}

function Row({ onPlace, part, answers, open, onToggle, answer, undo, openSource }: { onPlace: (y: number) => void; part: Part; answers: Answers; open: boolean; onToggle: () => void; answer: StepProps['answer']; undo: StepProps['undo']; openSource: StepProps['openSource'] }) {
  const { p, calm } = useLook(), { move } = part, [chosen, setChosen] = useState(0), [swapping, setSwapping] = useState(false);
  const others = choicesFor(part.slot, answers);
  return (
    <View onLayout={(e) => onPlace(e.nativeEvent.layout.y)} style={[v.row, open && { backgroundColor: p.quiet }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${move.name}, ${doseOf(part)}, ${loadOf(part, answers)}`} onPress={onToggle} testID={`on18-part-${part.slot}`} style={({ pressed }) => [v.rowHead, pressed && { opacity: see.dim }]}>
        <View style={s.fill}><T role="option">{move.name}</T><T role="small" tone="soft">{doseOf(part)}, {loadOf(part, answers)}</T></View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="inline" color={p.ink} />
      </Pressable>
      {open ? (
        <Reanimated.View entering={calm ? undefined : FadeIn.duration(pace.reply)} style={v.open}>
          <T role="body">{part.why}{part.eased ? ` ${part.eased}` : ''}</T>
          {move.shownNote ? <T role="small" tone="soft">{move.shownNote}</T> : null}
          <SetEditor part={part} answers={answers} answer={answer} chosen={Math.min(chosen, part.sets.length - 1)} onChoose={setChosen} />
          {undo ? <Reply text={undo.text} onUndo={undo.run} /> : null}
          <View style={v.cues}>{move.cues.map((c) => <T key={c} role="body" tone="soft">{c}</T>)}</View>
          {swapping ? <View accessibilityRole="radiogroup" accessibilityLabel="Swap for">{others.map((o) => <Option key={o.id} label={o.name} detail={o.load === 'bodyweight' ? 'Bodyweight' : o.load === 'band' ? 'Band' : 'With a weight'} on={o.id === move.id} onPress={() => { if (o.id !== move.id) answer(swapTo(answers, part.slot, o.id), `${move.name} becomes ${o.name.toLowerCase()}.`); setSwapping(false); }} testID={`on18-swap-${o.id}`} />)}{others.length < 2 ? <T role="small" tone="soft">There is one version for what you have. Add equipment to see more.</T> : null}</View> : null}
          <View style={s.replyActs}><Act label={swapping ? 'Keep this one' : 'Swap this movement'} onPress={() => setSwapping(!swapping)} testID="on18-swap" /><Act label="Why this many" onPress={() => openSource('effort', `Your plan: ${doseOf(part)}, and each set ends when one or two more would still be possible. The number of sets and reps is form’s own starting point.`)} testID="on18-why" /></View>
        </Reanimated.View>
      ) : null}
    </View>
  );
}
/** Every set of one movement. Tap a set, then change only that one. Used in the plan and while training. */
export function SetEditor({ part, answers, answer, chosen, onChoose, logged = [] }: { part: Part; answers: Answers; answer: StepProps['answer']; chosen: number; onChoose: (i: number) => void; logged?: readonly string[] }) {
  const { move } = part, hold = !!move.hold, kind = hold ? 'hold' : 'reps', by = hold ? 5 : 1, now = part.sets[chosen] ?? part.sets[0], unit = hold ? 'seconds' : 'reps', weight = weightOf(part, chosen, answers), jump = WEIGHT_STEP[answers.units];
  const setReps = (n: number) => { const to = Math.max(MIN[kind], Math.min(MAX[kind], n)); if (to !== now.reps) answer({ reps: { ...answers.reps, [now.key]: to } }, `Set ${chosen + 1} is now ${to} ${unit}.`); };
  const setWeight = (n: number) => { if (n >= jump) answer({ weights: { ...answers.weights, [now.key]: n } }, `Set ${chosen + 1}${part.sets.slice(chosen + 1).some((x) => !answers.weights[x.key]) ? ' and the sets after it are' : ' is'} now ${n} ${answers.units}.`); };
  return (
    <View style={v.editor}>
      <View style={v.sets} accessibilityRole="radiogroup" accessibilityLabel="Sets">{part.sets.map((x, i) => { const w = weightOf(part, i, answers), done = logged.includes(x.key); return <Chip key={x.key} label={`${x.reps}${hold ? ' s' : ''}${w && move.load === 'light' ? ` × ${w} ${answers.units}` : ''}`} detail={done ? 'Logged' : `Set ${i + 1}`} spoken={`Set ${i + 1}, ${x.reps} ${unit}${done ? ', logged' : ''}`} on={i === chosen} onPress={() => onChoose(i)} style={v.set} testID={`on18-set-${i}`} />; })}</View>
      <Stepper name={hold ? 'Seconds' : 'Reps'} value={`${now.reps}`} onLess={() => setReps(now.reps - by)} onMore={() => setReps(now.reps + by)} testID="on18-reps" set={chosen + 1} />
      {move.load === 'light' ? <Stepper name="Weight" value={weight ? `${weight}` : 'Not set'} unit={<Act label={answers.units} spoken={`Weights in ${answers.units === 'lb' ? 'pounds' : 'kilograms'}. Change`} onPress={() => { const to = answers.units === 'lb' ? 'kg' : 'lb'; answer({ units: to, weights: inUnits(answers.weights, to) }); }} testID="on18-units" />} onLess={() => setWeight((weight ?? 0) - jump)} onMore={() => setWeight(weight ? weight + jump : move.needs === 'barbell' ? BAR[answers.units] : jump)} testID="on18-weight" set={chosen + 1} /> : null}
    </View>
  );
}
function Stepper({ name, value, unit, onLess, onMore, testID, set }: { name: string; value: string; unit?: ReactNode; onLess: () => void; onMore: () => void; testID: string; set: number }) {
  return (
    <View style={v.stepper}>
      <View style={v.stepName}><T role="body">{name}</T>{unit}</View>
      <Round label={`Less, ${name.toLowerCase()} in set ${set}`} icon="minus" onPress={onLess} testID={`${testID}-less`} />
      <View style={v.value} accessibilityLiveRegion="polite"><T role="heading" style={s.center}>{value}</T></View>
      <Round label={`More, ${name.toLowerCase()} in set ${set}`} icon="plus" onPress={onMore} testID={`${testID}-more`} />
    </View>
  );
}
/** A tap is one step. Holding it goes on until the finger lifts. */
const Round = ({ label, icon, onPress, testID }: { label: string; icon: 'plus' | 'minus'; onPress: () => void; testID: string }) => {
  const { p } = useLook(), run = useRef(onPress), going = useRef<ReturnType<typeof setInterval> | null>(null); run.current = onPress;
  const stop = () => { if (going.current) clearInterval(going.current); going.current = null; };
  useEffect(() => stop, []);
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onLongPress={() => { stop(); going.current = setInterval(() => run.current(), pace.repeat); }} onPressOut={stop} testID={testID} style={({ pressed }) => [v.round, { borderColor: p.edge }, pressed && { backgroundColor: p.pressed }]}><Icon name={icon} size="inline" color={p.ink} /></Pressable>;
};

const todayIndex = () => (new Date().getDay() + 6) % 7;
/** Days from now to the next training day after today. `today` can be passed in for tests. */
export const nextIn = (a: Answers, today = todayIndex()): number => { for (let i = 1; i < 8; i += 1) if (a.days.includes(((today + i) % 7) as Day)) return i; return 1; };
const dayIn = (n: number) => (n === 1 ? 'Tomorrow' : DAY_NAMES[(todayIndex() + n) % 7]);

/** The next training day after today and the workout that waits there. */
export const nextWords = (a: Answers): string => { const n = nextIn(a); return `${n === 1 ? 'tomorrow' : DAY_NAMES[(todayIndex() + n) % 7]}, ${a.days.length > 1 ? `workout ${workoutOn(((todayIndex() + n) % 7) as Day, a) ?? 'B'}` : 'the same workout'}`; };
/** Whether a clinician should look first, before anything in the plan. */
export const seeFirst = (a: Answers): boolean => (a.worsening === 'yes' || a.worsening === 'unsure') && a.areas.includes('other');

export function StartStep({ answers, view, setView }: StepProps) {
  const next = nextIn(answers), wait = seeFirst(answers);
  useEffect(() => { if (wait) setView({ when: null, remind: 'none' }); }, [wait]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!workoutOf('A', answers).parts.length) return null;
  if (view.booked) return <View style={v.side}><Button kind="quiet" label="Open it now" onPress={() => setView({ booked: false, when: 0 })} testID="on18-open-now" /></View>;
  return (
    <View>
      <View accessibilityRole="radiogroup">
        <Option label="Today" detail="Look at it first" on={view.when === 0} onPress={() => setView({ when: 0 })} testID="on18-when-today" />
        <Option label={dayIn(next)} detail="Your next training day" on={view.when === next} onPress={() => setView({ when: next })} testID="on18-when-next" />
        <Option label="Later" detail="It waits for you" on={view.when === null} onPress={() => setView({ when: null, remind: 'none' })} testID="on18-when-later" />
      </View>
      {view.when ? <View style={v.remind}><T role="strong">A reminder?</T><View accessibilityRole="radiogroup">{(['morning', 'evening', 'none'] as const).map((r) => <Option key={r} label={{ morning: '7:30 AM', evening: '5:30 PM', none: 'None' }[r]} on={view.remind === r} onPress={() => setView({ remind: r })} style={v.tight} testID={`on18-remind-${r}`} />)}</View></View> : null}
    </View>
  );
}
StartStep.Head = ({ answers, view }: StepProps) => <Head side title={!workoutOf('A', answers).parts.length ? 'Get checked first' : view.booked ? 'It is ready when you are' : 'When is your first workout?'} />;
StartStep.Reply = ({ answers, view, setView }: StepProps) => {
  if (!workoutOf('A', answers).parts.length) return <T role="body">Everything in the first workout loads something that is new, severe or getting worse. See a clinician first. Your answers stay here, and the plan fills in when you change that answer.</T>;
  const logged = view.log.length; if (logged && !view.booked && view.when === 0) return <T role="body">You stopped after {logged} {logged === 1 ? 'set' : 'sets'}. They are kept, and you can go on from there.</T>;
  if (view.booked) return <Reply text={view.when ? `Set for ${dayIn(view.when).toLowerCase() === 'tomorrow' ? 'tomorrow' : dayIn(view.when)}${view.remind === 'none' ? ', without a reminder' : `, with a reminder at ${view.remind === 'morning' ? '7:30 AM' : '5:30 PM'}`}. It never starts by itself.` : 'No day set. You will find it under Today, and it never starts by itself.'} onUndo={() => setView({ booked: false })} />;
  const w = todayOf(answers, view);
  if (seeFirst(answers)) return <T role="body">Have what you marked checked by a clinician before you begin. The plan waits for you.</T>;
  return <T role="body" tone="soft">{w.name}: {w.parts.length} movements, about {minutesOf(w.parts, answers)} minutes. Opening it does not start it.</T>;
};

export function ConfirmSheet({ answers, view, onClose, onBegin, onSource }: { answers: Answers; view: FlowView; onClose: () => void; onBegin: () => void; onSource: (id: SourceId) => void }) {
  const w = todayOf(answers, view.finished ? { ...view, skipped: [] } : view), easy = keptEasy(answers), logged = view.finished ? 0 : view.log.length;
  return (
    <Sheet title={`Workout A: ${w.name.toLowerCase()}`} onClose={onClose} testID="on18-confirm"
      footer={<>{w.parts.length ? <Button label={logged ? 'Continue this workout' : 'Begin this workout'} onPress={onBegin} testID="on18-begin" /> : null}<Button kind="plain" label="Not now" onPress={onClose} testID="on18-not-now" /></>}>
      <T role="body" tone="soft">About {minutesOf(w.parts, answers)} minutes. Stop whenever you like; what you did still counts.{logged ? ` You have logged ${logged} ${logged === 1 ? 'set' : 'sets'} so far.` : ''}</T>
      <View style={v.list}>{w.parts.map((x) => <View key={x.slot} style={v.listRow}><T role="strong" style={s.fill}>{x.move.name}</T><T role="body" tone="soft">{doseOf(x)}</T></View>)}</View>
      {answers.worsening === 'yes' || answers.worsening === 'unsure' ? <T role="strong">{seeFirst(answers) ? 'Have what you marked checked by a clinician before you begin.' : 'Have what is new, severe or getting worse checked by a clinician. The movements that load it are left out until then.'}</T> : null}
      {easy.length ? <T role="body">Chosen to go easy on your {areasPhrase(easy)}.</T> : null}
      <View><T role="body">If you have a known heart, metabolic or kidney condition, or chest pain or breathlessness with effort, check with a clinician before you begin.</T><Act label="Where this advice comes from" onPress={() => onSource('check')} /></View>
    </Sheet>
  );
}
export const moveName = (id: string) => moveOf(id).name;

const v = StyleSheet.create({
  waiting: { gap: space.xs }, row: { borderRadius: size.radius, marginHorizontal: -space.m }, rowHead: { minHeight: size.target + space.l, flexDirection: 'row', alignItems: 'center', gap: space.m, paddingHorizontal: space.m, paddingVertical: space.s },
  open: { paddingHorizontal: space.m, paddingBottom: space.m, gap: space.m }, sets: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s, alignItems: 'center' }, set: { minWidth: size.set, paddingHorizontal: space.s }, editor: { gap: space.s }, stepper: { flexDirection: 'row', alignItems: 'center', gap: space.xs }, stepName: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.m }, value: { minWidth: size.set + space.m }, cues: { gap: space.xs },
  round: { width: size.target, height: size.target, borderRadius: size.pill, borderWidth: size.line, alignItems: 'center', justifyContent: 'center' }, side: { padding: space.s }, remind: { paddingTop: space.m, paddingLeft: space.m }, tight: { minHeight: size.target, paddingVertical: space.xs },
  list: { gap: space.m }, listRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.m },
});
