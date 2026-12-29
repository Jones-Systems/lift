// Pieces of the workout that several versions stand on: the set being done, its fixed controls, and what the camera sees.
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Person } from './figure/Person';
import { B, Btn, I, Rise, Round, T, Tap, Word, type Pic } from './kit';
import { DAYS, SQUAT, WORKOUT } from './model';
import { useX } from './store';

export const CREDIT = '3D body: Blender Studio, CC0. Muscle map: BodyParts3D, © The Database Center for Life Science, CC BY 4.0, adapted.';

export type Phase = 'lift' | 'rest' | 'done';
/** The set in hand. Counting never logs by itself: the person confirms. */
export function useSet(first = 1) {
  const [set, setSet] = useState(first), [count, setCount] = useState<number | null>(null), [reps, setReps] = useState<number>(SQUAT.reps), [weight, setWeight] = useState<number>(SQUAT.weight), [phase, setPhase] = useState<Phase>('lift'), [note, setNote] = useState('');
  return {
    set, count, reps, weight, phase, note, setNote, last: set >= SQUAT.sets - 1,
    /** What would be logged now. */ value: count ?? reps,
    rep: () => setCount((n) => Math.min(30, (n ?? 0) + 1)), clear: () => setCount(null),
    less: () => (count === null ? setReps((n) => Math.max(0, n - 1)) : setCount(Math.max(0, count - 1))), more: () => (count === null ? setReps((n) => Math.min(30, n + 1)) : setCount(Math.min(30, count + 1))),
    lighter: () => setWeight((n) => Math.max(0, n - 2.5)), heavier: () => setWeight((n) => n + 2.5), put: (r: number, w: number) => { setCount(r); setWeight(w); },
    confirm: () => setPhase('rest'), undo: () => setPhase('lift'), next: () => { setSet((n) => n + 1); setCount(null); setNote(''); setPhase('lift'); }, finish: () => setPhase('done'),
  };
}
export type SetState = ReturnType<typeof useSet>;

export function Chips({ x }: { x: SetState }) {
  return <B row mid g={8} accessible accessibilityLabel={`Set ${x.set + 1} of ${SQUAT.sets}`}><T s={17} f="strong" mr={4}>{`Set ${x.set + 1} of ${SQUAT.sets}`}</T>{Array.from({ length: SQUAT.sets }, (_, i) => { const done = i < x.set || (i === x.set && x.phase !== 'lift'); return <B key={i} f={1} minH={36} r={18} centre bg={done ? 'deep' : 'card'} line={i === x.set ? 'ink' : 'hair'} lineW={i === x.set ? 2 : 1}><T s={16} f="strong" c={i <= x.set ? 'ink' : 'soft'}>{done ? `${i === x.set ? x.value : SQUAT.reps}` : `${i + 1}`}</T></B>; })}</B>;
}
/** Reps and weight, then one button. They stand at the foot of every set and never move. */
export function SetFoot({ x, label, onPress, quiet }: { x: SetState; label?: string; onPress?: () => void; quiet?: ReactNode }) {
  const { tight, scale } = useX(), py = tight ? 6 : 10;
  const card = (name: string, value: string, less: () => void, more: () => void, id: string) => (
    <B f={1} bg="card" r={20} line="edge" px={10} pt={py} pb={py} accessible={false}>
      <T s={16} c="soft" lh={1.2} ml={6}>{name}</T>
      <B row mid spread><Round n="minus" size={44} id={`${id}-less`} label={`Less ${name}`} onPress={less} /><View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${name} ${value}`}><T s={scale > 1.4 ? 26 : 30} f="bold" lh={1.1} testID={id}>{value}</T></View><Round n="plus" size={44} id={`${id}-more`} label={`More ${name}`} onPress={more} /></B>
    </B>);
  return <B g={tight ? 8 : 12}>
    <B row g={12}>{card('Reps', String(x.value), x.less, x.more, 'reps')}{card('Weight, kg', String(x.weight), x.lighter, x.heavier, 'weight')}</B>
    <Btn id="confirm" label={label ?? (x.phase === 'lift' ? 'Confirm set' : x.last ? 'Finish workout' : 'Start next set')} onPress={onPress ?? (x.phase === 'lift' ? x.confirm : x.last ? x.finish : x.next)} />
    {quiet}
  </B>;
}

/** What the camera sees while it counts. The person on screen stands in for you. With reduced motion you step it yourself. */
export function CameraView({ x, height, live = true, problem, r = 22, big = true, target = SQUAT.reps, word }: { x: Pick<SetState, 'count' | 'rep'>; height?: number; live?: boolean; problem?: ReactNode; r?: number; big?: boolean; target?: number; /** What the corner says instead of the count's state. */ word?: string }) {
  const { calm } = useX(), n = x.count ?? 0, on = live && !problem && n < target;
  return <B f={height ? undefined : 1} h={height} r={r} clip bg="deep" testID="camera-view">
    <B fill><Person moving={on && !calm} at={calm && n % 2 ? 0.5 : 0} onRep={x.rep} label="What the camera sees: you, doing a back squat" /></B>
    <B p={14} row spread pointerEvents="box-none" style={{ alignItems: 'flex-start' }}>
      <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${n} reps counted`}><T s={big ? 56 : 40} f="number">{n}</T></View>
      <B bg="card" r={16} px={12} py={5}><T s={16} f="strong" lh={1.2}>{word ?? (on ? 'Counting' : n >= target ? 'Counted' : 'Ready')}</T></B>
    </B>
    {problem ? <B fill end p={12}>{problem}</B> : calm && on ? <B fill end p={12} pointerEvents="box-none"><Btn small kind="line" id="camera-step" label="Show the next rep" onPress={x.rep} /></B> : null}
  </B>;
}
/** Credit for the body, once, at the end of a page that shows it. */
export const Credit = () => <T s={13} c="soft" lh={1.3} mt={14}>{CREDIT}</T>;

/** A large surface that counts one rep for each tap. */
export function TapCount({ x, height, r = 22, note = 'Tap here for each rep' }: { x: SetState; height?: number; r?: number; note?: string }) {
  return <Tap id="tap-rep" label={`Count a rep. ${x.count ?? 0} so far`} onPress={x.rep} f={height ? undefined : 1} h={height} centre r={r} bg="card" p={12}><T s={72} f="number" testID="tap-count">{x.count ?? 0}</T><T s={17} c="soft" mid>{note}</T></Tap>;
}

/** Saying a note or numbers. Nothing listens until the button is pressed, and nothing is kept until it is confirmed. */
export function Say({ note, onText, words = 'Felt steady, left foot turned out', ask = 'Anything to remember?', bg = 'card' }: { note: string; onText: (t: string) => void; words?: string; ask?: string; bg?: string }) {
  const [hears, setHears] = useState(false);
  useEffect(() => { if (!hears) return undefined; const t = setTimeout(() => { setHears(false); onText(words); }, 1500); return () => clearTimeout(t); }, [hears]);
  return <B f={1} bg={bg} r={22} p={14} g={8} centre>{note && !hears ? <><T s={18} f="strong" mid accessibilityLiveRegion="polite">{`“${note}”`}</T><Word id="say-again" label="Say it again" s={16} onPress={() => { onText(''); setHears(true); }} style={{ alignSelf: 'center' }} /></>
    : <><T s={16} c="soft" mid accessibilityLiveRegion="polite">{hears ? 'Listening' : ask}</T><Tap id="speak" label={hears ? 'Stop listening' : 'Speak'} onPress={() => setHears((v) => !v)} centre w={64} h={64} r={64} bg={hears ? 'deep' : 'main'}><I n={hears ? 'circle-stop' : 'mic'} s={28} c={hears ? 'ink' : 'onMain'} /></Tap></>}</B>;
}
/** The one short page that may stand right before the iPhone's question. It has one way on, and no way round: the no belongs to the iPhone. */
export function Lead({ title, words, pic, onNext }: { title: string; words: string; pic: Pic; onNext: () => void }) {
  const { top, bottom } = useX();
  return <B fill bg="paper" px={26} pt={top + 24} pb={bottom} testID="lead"><Rise style={{ flex: 1, justifyContent: 'center' }}><B w={64} h={64} r={64} bg="mist" centre mb={22}><I n={pic} s={30} c="main" /></B><T s={32} f="title" head>{title}</T><T s={18} c="soft" mt={12}>{words}</T></Rise><Btn id="continue" label="Continue" onPress={onNext} /></B>;
}

/** The top of Today, as the app has it. */
export function TodayHead({ day }: { day: 0 | 1 }) { return <B row mid spread minH={48}><T s={24} f="title">form</T><T s={16} c="soft">{DAYS[day]}</T></B>; }
export function Moves({ children }: { children?: (i: number) => ReactNode }) {
  return <View>{WORKOUT.moves.map(([name, dose], i) => <View key={name}><B row mid spread minH={44} g={10}><T s={17} f="strong" style={{ flexShrink: 1 }}>{name}</T><T s={16} c="soft">{dose}</T></B>{children?.(i)}</View>)}</View>;
}
/** The end of a workout: what was done, and the way back to Today on another day. */
export function Finished({ x, children, onDone, title = 'Workout saved' }: { x: SetState; children?: ReactNode; onDone: () => void; title?: string }) {
  return <Rise><B g={6} pt={28}><T s={34} f="title" head>{title}</T><T s={17} c="soft">{`Back squat, ${SQUAT.sets} sets at ${x.weight} kg`}</T></B>{children}<B mt={24}><Btn id="to-friday" label="Skip ahead to Friday" onPress={onDone} /></B></Rise>;
}
