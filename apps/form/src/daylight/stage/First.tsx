// The first time someone opens the app, on the same stage. One question at a time stands on the panel, and the person acts out
// the answer. The marks along the edge say how far along it is, and the round button hears or reads an answer to any question.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Image, Platform, View } from 'react-native';
import { announceScreen } from '../../gallery/announce';
import { movementById } from '../../movements/data/movements';
import { opening as asked } from '../../whole/first/why/address';
import { kitArt } from '../../whole/first/why/kitArt';
import { AGES, AREAS, areasPhrase, buildPlan, DAYS, dayMoves, daySays, EXPERIENCES, GEAR, gearOf, goalOf, GOALS, inOrder, KG, limitOf, LIMITS, missing, MOVES_IN, onHold, opens, placeOf, PLACES, resultOf, restOf, route as shared, showWeight, SUGGESTED, toggle, understand, WEIGHT_RANGE, weekSays, type Answers, type DayKey, type InjuryArea, type Limit, type Minutes, type PageId, type Place as Where0, type Plan } from '../../whole/first/why/model';
import type { FirstLaunchProps } from '../../whole/first';
import { placeName, spotAt, titlePlace, type Place } from '../../whole/core/care';
import { nextWorkout, nameOf, plural, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Button, Buttons, Icon, Slide, Tap } from '../../whole/kit';
import { Txt } from './Txt';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { SignIn } from '../../whole/SignIn';
import { Choice, Choices, Doors, Flip, Hearing, Say, Steps } from './bits';
import { Board, Part } from './Board';
import { usePointing } from './Care';
import { Frame } from './Frame';
import { sameSpot, type Where } from './joints';
import { useWalk } from './Now';
import { Dial, Lineup, Words } from './parts';
import { sayOn } from './Past';
import { Hard } from './Safe';
import { Letters } from './Settings';
import type { Scene } from './scene';
import { k, sizes, turnTo } from './tokens';

/** The steps in this version's order: the person first, their body, then where, with what, when, and the plan. */
const STEPS = ['welcome', 'name', 'goals', 'experience', 'age', 'weight', 'limits', 'careful', 'check', 'pause', 'told', 'places', 'gear-home', 'gear-gym', 'gear-outdoors', 'week', 'time', 'plan', 'save', 'back'] as const;
type Step = (typeof STEPS)[number];
const TITLE: Record<Step, string> = { welcome: 'Welcome', name: 'Your name', goals: 'What you want', experience: 'Experience', age: 'Your age', weight: 'Your weight', limits: 'Hard movements', careful: 'Being careful', check: 'Is it getting worse', pause: 'Get it checked first', told: 'Told to avoid', places: 'Places', 'gear-home': 'Equipment at home', 'gear-gym': 'Equipment at the gym', 'gear-outdoors': 'Equipment outdoors', week: 'Your week', time: 'Time', plan: 'Your first plan', save: 'Keep your plan', back: 'Welcome back' };
/** What the microphone pretends to hear. Nothing is recorded. */
const HEARD: Partial<Record<Step, string>> = { name: 'My name is Alex', goals: 'I want to get stronger, and I have two flights of stairs at home', experience: 'I used to go, on and off, a while ago', age: 'I’m 58', weight: '168 pounds', limits: 'I can’t get down to the floor', careful: 'My knee, and sometimes my lower back', check: 'No, it’s been like this for years', places: 'At home mostly, and outside when it’s warm', 'gear-home': 'I have dumbbells, a bench and a chair', 'gear-gym': 'Dumbbells, a bench and a cable machine', 'gear-outdoors': 'A park bench and some steps', week: 'Monday, Wednesday and Friday', time: 'About half an hour' };
const LIKE: Partial<Record<Step, string>> = { name: 'Your first name', goals: 'Like stairs, tennis, keeping up with the kids', experience: 'Like never, some years ago, most weeks', age: 'Like 58', weight: 'Like 168 pounds or 76 kg', limits: 'Like getting down to the floor', careful: 'Like my knee, or nothing', check: 'Yes, no, or not sure', places: 'Like at home and in the park', 'gear-home': 'Like dumbbells, a bench and a bike', 'gear-gym': 'Like dumbbells and a cable machine', 'gear-outdoors': 'Like a park bench', week: 'Like Monday and Thursday', time: 'Like half an hour' };
const STAND = { id: 'calf-raise', pose: 'stands' as const, face: turnTo.front };
const modelPage = (step: Step): PageId | null => (step === 'age' || step === 'weight' ? 'about' : step === 'told' || step === 'back' ? null : step);
const AREA: Partial<Record<Place, InjuryArea>> = { head: 'neck', neck: 'neck', shoulders: 'shoulder', 'upper-back': 'upper-back', 'lower-back': 'lower-back', elbow: 'elbow-wrist', forearms: 'elbow-wrist', wrist: 'elbow-wrist', hip: 'hip', glutes: 'hip', knee: 'knee', shin: 'ankle-foot', calves: 'ankle-foot', ankle: 'ankle-foot' };
const AT: Record<Exclude<InjuryArea, 'other'>, Place> = { neck: 'neck', shoulder: 'shoulders', 'upper-back': 'upper-back', 'lower-back': 'lower-back', 'elbow-wrist': 'elbow', hip: 'hip', knee: 'knee', 'ankle-foot': 'ankle' };
const areasOf = (spots: readonly Where[]): InjuryArea[] => [...new Set(spots.map((x) => AREA[x.place] ?? 'other'))];
type Mine = Answers & { spots: readonly Where[] };
type Set = (patch: Partial<Mine>) => void;
type Q = { a: Mine; set: Set; next: () => void; go: (to: Step) => void };

const firstStep = (): { step: Step; talk: boolean; a: Mine } => {
  const q = new URLSearchParams(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.search : ''), at = asked(), named = STEPS.find((x) => x === q.get('step')) ?? (at.page === 'about' ? 'age' : (at.page as Step)), from = at.page === 'welcome' && named !== 'welcome' ? { ...at.answers, name: 'Alex' } : at.answers;
  return { step: named, talk: !!at.talking, a: { ...from, name: named === 'welcome' || named === 'name' ? from.name : from.name || 'Alex', spots: from.areas.flatMap((x) => (x === 'other' ? [] : [{ place: AT[x] }])) } };
};
const routeOf = (a: Mine): Step[] => { const on = shared(a) as readonly string[]; return STEPS.filter((x) => x !== 'back' && (x === 'age' || x === 'weight' || x === 'told' || on.includes(x))); };
/** Why Next waits, said on the button itself. */
const waits = (step: Step, a: Mine): string | null => step === 'age' ? (a.age ? null : 'Choose your age') : step === 'weight' ? (a.pounds === null ? 'Set your weight' : null) : step === 'told' || step === 'back' ? null : step === 'careful' ? (a.spots.length || a.areas.length || a.areasNone || a.areasPrivate ? null : 'Touch a place, or “Nothing”') : step === 'limits' ? null : missing(step as PageId, a);

export function First({ onDone }: FirstLaunchProps) {
  const [begun] = useState(firstStep), [step, setStep] = useState<Step>(begun.step), [a, setA] = useState<Mine>(begun.a), [talk, setTalk] = useState(begun.talk), { endFirst } = useForm(), route = routeOf(a), at = route.indexOf(step);
  const set: Set = (patch) => setA((was) => ({ ...was, ...patch })), go = (to: Step) => { setTalk(false); setStep(to); };
  useEffect(() => { const id = setTimeout(() => announceScreen(TITLE[step]), 0); return () => clearTimeout(id); }, [step]);
  const done = (last: Mine) => { const wait = onHold(last), body = last.spots.length ? { body: { sore: last.spots.map((x) => spotAt(x.place, wait ? 'wait' : 'careful', x.side)), other: false, avoid: last.avoid.trim() } } : undefined; onDone({ ...resultOf(last), rest: restOf(last), ...(body ? { areas: body } : null) }); };
  const next = () => { if (step === 'save') done(a); else go(route[at + 1] ?? 'save'); }, q: Q = { a, set, next, go };
  const edge = step === 'back' ? <View style={{ flex: 1 }} /> : <Along at={at} of={route.length} onBack={at > 0 ? () => go(route[at - 1]) : undefined} />, heard = HEARD[step];
  return <Frame own={NONE} opening={{ edge, body: talk && heard ? <Told key={`talk-${step}`} step={step} {...q} onClose={() => setTalk(false)} /> : <Page key={step} step={step} {...q} onReturn={() => endFirst((facts) => facts)} />, corner: heard ? <Corner on={talk} onPress={() => setTalk(!talk)} /> : null }} />;
}
const NONE: ReadonlySet<string> = new Set();
function Corner({ on, onPress }: { on: boolean; onPress: () => void }) { const styles = useStyles(); return <Tap testID="talk" label={on ? 'Back to the choices' : 'Say or type your answer'} chosen={on} onPress={onPress} style={styles.corner}><Icon name={on ? 'x' : 'mic'} tone="onAction" /></Tap>; }
/** One mark for each question, and the way back to the one before. */
function Along({ at, of, onBack }: { at: number; of: number; onBack?: () => void }) {
  const styles = useStyles();
  return <View style={styles.along}>{onBack ? <Tap testID="first-back" label="Back to the last question" onPress={onBack} style={styles.back}><Icon name="chevron-left" tone="action" /></Tap> : null}<View accessible accessibilityLabel={`Step ${at + 1} of ${of}`} style={styles.marks}>{Array.from({ length: of }, (_, i) => <View key={i} style={[styles.mark, i <= at && styles.markOn]} />)}</View></View>;
}
function Page({ step, onReturn, ...q }: Q & { step: Step; onReturn: () => void }) {
  switch (step) {
    case 'welcome': return <Welcome {...q} />; case 'name': return <Name {...q} />; case 'goals': return <Goals {...q} />; case 'experience': return <Experience {...q} />; case 'age': return <Age {...q} />; case 'weight': return <Weight {...q} />;
    case 'limits': return <Limits {...q} />; case 'careful': return <Careful {...q} />; case 'check': return <Check {...q} />; case 'pause': return <Pause {...q} />; case 'told': return <Avoid {...q} />; case 'places': return <Places {...q} />;
    case 'gear-home': return <Gear {...q} place="home" />; case 'gear-gym': return <Gear {...q} place="gym" />; case 'gear-outdoors': return <Gear {...q} place="outdoors" />;
    case 'week': return <Week {...q} />; case 'time': return <Time {...q} />; case 'plan': return <PlanPage {...q} />; case 'save': return <Save {...q} />; case 'back': return <Back onReturn={onReturn} />;
  }
}
/** Next waits for an answer and says so. It never goes on by itself. */
const Next = ({ step, a, next, label = 'Next' }: { step: Step; a: Mine; next: () => void; label?: string }) => { const wait = waits(step, a); return <Button testID="first-next" label={wait ?? label} disabled={!!wait} onPress={next} />; };

/* ---------------- you ---------------- */
function Welcome({ next, go }: Q) {
  return <Board testID="first-welcome" title="Strength that fits you" line="Tell us about you, and watch a plan take shape. It takes about five minutes." scene={{ id: 'goblet-squat', title: 'Hello', brand: true }} shelf={<View style={{ marginHorizontal: size.gutter }}><Letters label="Words this size?" /></View>} stacked foot={<Button testID="first-next" label="Let’s start" onPress={next} />} also={<Button kind="quiet" testID="have-account" label="I already have an account" onPress={() => go('back')} />} />;
}
function Name({ a, set, next }: Q) {
  const name = a.name.trim();
  return <Board testID="first-name" title="What should we call you?" line="Coach uses it when you train, and so does your group if you join one." scene={{ ...STAND, title: name ? `Hi, ${name}` : 'Nice to meet you' }} foot={<Button testID="first-next" label={name ? 'Next' : 'Type it'} disabled={!name} onPress={next} />} also={name ? null : <Button kind="quiet" testID="name-later" label="Later" spoken="Add your name later" onPress={next} />} under={<View style={{ marginHorizontal: size.gutter }}><Say hideLabel label="Your first name" placeholder="Your first name" testID="first-name-words" value={a.name} onChange={(words) => set({ name: words.replace(/^my name is\s+/i, '').slice(0, 30) })} sample="Alex" /></View>} />;
}
function Goals({ a, set, next }: Q) {
  const last = a.goals.length ? goalOf(a.goals[a.goals.length - 1]) : null;
  return <Board testID="first-goals" start="half" title="What do you want strength for?" line="Choose as many as you like. The first one leads your plan." scene={last ? { id: last.move, title: last.label, line: `${nameOf(last.move)} ${last.why}` } : { ...STAND, title: a.name ? `So, ${a.name}` : 'It starts with you' }} foot={<Next step="goals" a={a} next={next} />}>
    <Choices label="What you want">{GOALS.map((g) => <Choice many key={g.id} testID={`goal-${g.id}`} title={g.label} on={a.goals.includes(g.id)} onPress={() => set({ goals: toggle(a.goals, g.id) })} />)}</Choices>
    <Say label="Or in your own words" placeholder="Like carrying my own bags" testID="goal-note" value={a.goalNote} onChange={(goalNote) => set({ goalNote })} sample="Carrying my own bags" /></Board>;
}
function Experience({ a, set, next }: Q) {
  const on = EXPERIENCES.find((x) => x.id === a.experience);
  return <Board testID="first-experience" start="half" title="How much strength training have you done?" line="It sets where you begin: how hard, and how many sets." scene={on ? { id: on.move, title: 'You’d begin here', line: nameOf(on.move) } : { ...STAND, title: 'Any answer is fine' }} foot={<Next step="experience" a={a} next={next} />}>
    <Choices label="Experience">{EXPERIENCES.map((x) => <Choice key={x.id} testID={`exp-${x.id}`} title={x.label} sub={x.detail} on={a.experience === x.id} onPress={() => set({ experience: x.id })} />)}</Choices>{on ? <Txt tone="soft">{on.back}</Txt> : null}</Board>;
}
/** A short reason, and then it is theirs to decide. */
function useRather(why: string, skip: () => void): [ReactNode, ReactNode] {
  const [on, setOn] = useState(false);
  return [on ? <View testID="rather-why" accessibilityLiveRegion="polite" style={{ gap: space.s12 }}><Txt role="button">Leave this out?</Txt><Txt>{why}</Txt><Buttons><Button fill small kind="quiet" testID="rather-yes" label="Leave it out" onPress={() => { setOn(false); skip(); }} /><Button fill small testID="rather-no" label="I’ll answer" onPress={() => setOn(false)} /></Buttons></View> : null, <Button key="rather" kind="plain" small testID="rather" label="I’d rather not say" onPress={() => setOn(true)} />];
}
function Age({ a, set, next }: Q) {
  const [why, link] = useRather('Then you start with 75 seconds of rest between sets. You can change it any time.', () => set({ age: 'private' })), on = AGES.find((x) => x.id === a.age), rest = a.age ? restOf(a) : null;
  return <Board testID="first-age" start="half" title="How old are you?" line="It sets one thing: how long you rest between sets at first." scene={rest ? { ...STAND, number: true, title: `${rest} seconds`, line: 'to rest after each set, to start with' } : { ...STAND, title: 'Rest is part of it' }} foot={<Next step="age" a={a} next={next} />}>
    {why ?? <><Choices label="Your age">{AGES.map((x) => <Choice key={x.id} testID={`age-${x.id}`} title={x.label} on={on?.id === x.id} onPress={() => set({ age: x.id })} />)}</Choices>{a.age === 'private' ? <Txt tone="soft">Left out. That’s fine.</Txt> : link}</>}</Board>;
}
function Weight({ a, set, next }: Q) {
  const [why, link] = useRather('Then Form can’t say how your body weight counts in push-ups and squats. Nothing else changes.', () => set({ pounds: 'private' })), [words, setWords] = useState(''), lb = typeof a.pounds === 'number' ? a.pounds : null, [least, most] = WEIGHT_RANGE[a.units], shown = lb === null ? null : Math.round(a.units === 'lb' ? lb : lb * KG), put = (n: number) => set({ pounds: a.units === 'lb' ? n : n / KG, fromHealth: false }), at = shown ?? (a.units === 'lb' ? 160 : 73);
  return <Board testID="first-weight" start="half" title="What do you weigh?" line="In movements like a squat you also lift yourself. Only you see this." scene={{ ...STAND, number: shown !== null, title: shown === null ? 'Roughly is fine' : showWeight(lb!, a.units), line: shown === null ? undefined : 'You can change it any time' }} foot={<Next step="weight" a={a} next={next} />} under={<View style={{ marginHorizontal: size.gutter }}><Words<'lb' | 'kg'> label="Pounds or kilograms" testID="first-units" options={[{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilograms' }]} value={a.units} onChange={(units) => set({ units })} /></View>}>
    {why ?? <><Dial testID="first-pounds" label="your weight" unit={a.units === 'lb' ? 'pounds' : 'kilograms'} value={`${at}`} less={() => put(Math.max(least, at - 1))} more={() => put(Math.min(most, at + 1))} /><Slide testID="first-weight-slide" label="Your weight" value={at} min={least} max={most} step={1} say={(n) => `${n} ${a.units}`} onChange={put} />
      <Say label="Or type it" placeholder={a.units === 'lb' ? 'Like 168' : 'Like 76'} testID="first-weight-words" value={words} numeric sample="168" onChange={(x) => { setWords(x); const n = Number(x.replace(/[^\d.]/g, '')); if (n >= least && n <= most) put(n); }} />{a.pounds === 'private' ? <Txt tone="soft">Left out. That’s fine.</Txt> : link}</>}</Board>;
}

/* ---------------- your body ---------------- */
function Limits({ a, set, next }: Q) {
  const [at, setAt] = useState(0), said = Object.keys(a.limits).length, last = at === LIMITS.length - 1;
  return <Hard testID="first-limits" title="Is any of this hard for you?" at={at} onAt={setAt} word={(x) => a.limits[x] ?? 'fine'} onWord={(x, w) => { const limits = { ...a.limits }; if (w === 'fine') delete limits[x]; else limits[x] = w as Limit; set({ limits, limitsNone: false }); }}
    foot={<Button testID="first-next" label={said ? 'That’s all' : 'All fine'} spoken={said ? 'That’s all. Go on' : 'All of it is fine for me. Go on'} onPress={() => { if (!said) set({ limitsNone: true }); next(); }} />} also={last ? null : <Button kind="quiet" testID="limit-next" label="Next one" onPress={() => setAt(at + 1)} />}>
    <Txt tone="soft">What you can’t do is left out, and you get something for the same muscles. You can change this any time.</Txt></Hard>;
}
function Careful({ a, set, next }: Q) {
  const [why, link] = useRather('Then we can’t leave out movements that might hurt you. Start light, and stop any movement that causes pain.', () => set({ spots: [], areas: [], areasNone: false, areasPrivate: true, worsening: null })), { choose, side, setSide, face, turned } = usePointing(a.spots[0] ?? null), put = (spots: readonly Where[]) => set({ spots, areas: areasOf(spots), areasNone: false, areasPrivate: false, worsening: null });
  const point = (x: Where) => { const has = a.spots.some((y) => sameSpot(x, y)); if (!has) choose(x); put(has ? a.spots.filter((y) => !sameSpot(x, y)) : [...a.spots, x]); }, last = a.spots.at(-1), has = (key: InjuryArea) => a.areas.includes(key), name = (key: InjuryArea) => AREAS.find((x) => x.key === key)!.label;
  return <Board testID="first-careful" title="Anything to be careful about?" line="Old injuries, sore spots or surgeries. Touch the person where it is." scene={{ ...STAND, face, title: last ? titlePlace(last) : side === 'front' ? 'The front' : 'The back', line: last ? `${a.spots.length > 1 ? `And ${plural(a.spots.length - 1, 'more', 'more')}. ` : ''}Touch it again to take it off` : undefined, marks: a.spots.map((x) => ({ ...x, on: x === last })) }} acts={{ point, turned }}
    under={<View style={{ marginHorizontal: size.gutter }}><Words<'front' | 'back'> label="Side of the body" testID="side-of" options={[{ id: 'front', label: 'Front' }, { id: 'back', label: 'Back' }]} value={side} onChange={setSide} /></View>} foot={<Button testID="first-next" label={a.spots.length || a.areasPrivate ? 'Next' : 'Touch a place'} disabled={!!waits('careful', a) || (a.areasNone && !a.spots.length)} onPress={next} />} also={a.spots.length ? null : <Button kind="quiet" testID="careful-none" label="Nothing" spoken="Nothing to be careful about. Go on" onPress={() => { set({ areas: [], areasNone: true, areasPrivate: false, worsening: null }); next(); }} />}>
    {why ?? <><Part title="Or pick it here"><Choices label="Places">{AREAS.filter((x) => x.key !== 'other').map(({ key }) => <Choice many key={key} testID={`area-${key}`} title={name(key)} on={has(key)} onPress={() => { const x = { place: AT[key as Exclude<InjuryArea, 'other'>] }; if (has(key)) put(a.spots.filter((y) => AREA[y.place] !== key)); else { choose(x); put([...a.spots, x]); } }} />)}</Choices></Part>{a.areasPrivate ? <Txt tone="soft">Left out. Stop any movement that causes pain.</Txt> : link}<Txt role="meta" tone="soft">{`This isn’t a diagnosis. ${last ? `We’ll choose gentler movements around your ${areasPhrase(a.areas)}.` : ''}`}</Txt></>}</Board>;
}
const nearBy = (a: Mine): Scene => { const last = a.spots.at(-1); return { ...STAND, face: last && ['upper-back', 'lower-back', 'glutes', 'back-thighs', 'calves', 'back-arms'].includes(last.place) ? turnTo.back : turnTo.front, title: last ? placeName(last.place) : 'Your body', marks: a.spots.map((x) => ({ ...x, on: x === last })), near: !!last }; };
const urgent = ['Chest pain or pressure, severe or unusual shortness of breath, or fainting', 'Sudden weakness or numbness in your face, arm or leg, or trouble speaking', 'New numbness around your groin or buttocks, or new bladder or bowel problems', 'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine', 'A limb that looks deformed, or is cold, pale or numb'];
const Urgent = () => <Part title="Call 911 now for"><Steps loose tone="stop" of={urgent} /><Txt role="meta" tone="soft">Form can’t assess symptoms. If you’re unsure, contact a doctor.</Txt></Part>;
function Check({ a, set, next }: Q) {
  return <Board testID="first-check" start="half" title="Is any of it new, severe or getting worse?" line="If it is, it should be looked at before you train it." scene={nearBy(a)} foot={<Next step="check" a={a} next={next} />}>
    <Choices label="Is it getting worse?">{([['no', 'No, it’s been like this a while'], ['yes', 'Yes'], ['unsure', 'I’m not sure']] as const).map(([id, label]) => <Choice key={id} testID={`worse-${id}`} title={label} on={a.worsening === id} onPress={() => set({ worsening: id })} />)}</Choices>{a.worsening === 'no' ? <Txt tone="soft">{`Then we train around your ${areasPhrase(a.areas)}, gently to begin with.`}</Txt> : null}<Urgent /></Board>;
}
function Pause({ a, next }: Q) {
  return <Board testID="first-pause" start="half" title="Let’s get that checked first" line={`Someone should look at your ${areasPhrase(a.areas)} before you train it.`} scene={nearBy(a)} foot={<Button testID="first-next" label="Go on" onPress={next} />}><Txt>You can still make your plan and read it. It won’t start until you tell us you’ve been seen.</Txt><Urgent /></Board>;
}
function Avoid({ a, set, next }: Q) {
  const some = a.avoid.trim();
  return <Board testID="first-told" start="half" title="Has a doctor or therapist told you to avoid anything?" scene={{ ...STAND, title: some ? 'Good to know' : 'In their words', line: some ? 'Coach goes through it with you before your first workout' : undefined }} foot={<Button testID="first-next" label={some ? 'Next' : 'No, go on'} onPress={next} />}>
    <Say hideLabel label="What you were told to avoid" placeholder="In your own words, or leave it empty" testID="first-avoid" multiline value={a.avoid} onChange={(avoid) => set({ avoid })} sample="No heavy lifting over my head" />{some ? <Txt tone="soft">Until you have gone through it, skip anything that goes against it.</Txt> : null}</Board>;
}

/* ---------------- where, with what, and when ---------------- */
function Places({ a, set, next }: Q) {
  const last = a.places.at(-1);
  return <Board testID="first-places" start="half" title="Where will you train?" line="Any mix. Next you say what you have in each one." scene={last ? { id: placeOf(last).move, title: placeOf(last).label, line: nameOf(placeOf(last).move) } : { ...STAND, title: 'Anywhere works' }} foot={<Next step="places" a={a} next={next} />}>
    <Choices label="Places">{PLACES.map((p) => <Choice many key={p.id} testID={`first-place-${p.id}`} title={p.label} on={a.places.includes(p.id)} onPress={() => set({ places: toggle(a.places, p.id) })} />)}</Choices><Txt tone="soft">You don’t need a gym. Your own body, a chair and a wall already train most of you.</Txt></Board>;
}
function Gear({ a, set, next, place }: Q & { place: Where0 }) {
  const styles = useStyles(), { roomy } = useLook(), mine = a.gear[place], none = mine.includes('none'), [last, setLast] = useState<string | null>(() => mine.findLast((x) => x !== 'none') ?? null), item = last && mine.includes(last) ? gearOf(last) : null, n = opens(mine.filter((x) => x !== 'none')), put = (next: readonly string[]) => set({ gear: { ...a.gear, [place]: next } });
  return <Board testID={`first-gear-${place}`} start="half" title={place === 'home' ? 'What do you have at home?' : place === 'gym' ? 'What does your gym have?' : 'What can you use outdoors?'} line="Nothing here is needed. Each thing opens up more movements." scene={item?.move ? { id: item.move, title: item.label, line: nameOf(item.move) } : { ...STAND, number: !none && mine.length > 0, title: none ? 'That’s enough' : mine.length ? plural(n, 'movement') : 'Just you', line: item ? item.says : `${opens([])} movements need nothing at all` }} foot={<Next step={`gear-${place}`} a={a} next={next} />}>
    <Choice many testID="gear-none" title={place === 'outdoors' ? 'Nothing, just space' : place === 'gym' ? 'I’m not sure yet' : 'Nothing yet'} on={none} onPress={() => { put(none ? [] : ['none']); setLast(null); }} />
    {GEAR[place].map((g) => <Part key={g.title} title={g.title}><View style={styles.things}>{g.items.map((id) => { const on = mine.includes(id), it = gearOf(id); return <Tap key={id} role="checkbox" chosen={on} testID={`have-${id}`} label={it.label} onPress={() => { put(toggle(mine.filter((x) => x !== 'none'), id)); setLast(id); }} style={[styles.thing, roomy && styles.thingWide]}><Image source={kitArt[id]} resizeMode="contain" accessible={false} style={styles.art} /><Txt role={roomy ? 'bodyStrong' : 'meta'} tone={on ? 'action' : 'ink'} style={roomy ? styles.grow : styles.center}>{it.label}</Txt>{on ? <View style={roomy ? null : styles.have}><Icon name="circle-check" tone="action" box={size.iconSmall} /></View> : null}</Tap>; })}</View></Part>)}
    <Say label="Something else?" placeholder="Type what it is" testID="gear-note" value={a.gearNote[place]} onChange={(words) => set({ gearNote: { ...a.gearNote, [place]: words } })} sample="A sandbag" /></Board>;
}
/** The week is the answer: on a training day someone trains in it, on a rest day someone sits. */
function Week({ a, set, next }: Q) {
  const styles = useStyles(), { roomy } = useLook(), order = inOrder(a.days), [last, setLast] = useState<DayKey | null>(order[0] ?? null), about = last ? daySays(last, a.days) : null, n = order.length, move = (d: DayKey) => (a.days.includes(d) ? dayMoves[order.indexOf(d)] : 'sit-to-stand');
  return <Board testID="first-week" start="half" title="Which days suit you?" line="We suggest two rest days a week or more. That is when muscle rebuilds." scene={about ? { id: move(last!), pose: about.train ? 'plays' : 'settles', title: about.name, line: about.train ? 'You train' : 'You rest' } : { id: 'sit-to-stand', pose: 'settles', title: 'Any days', line: 'They don’t have to be the same each week' }} foot={<Next step="week" a={a} next={next} />}
    under={<View style={styles.week}>{DAYS.map((d) => { const on = a.days.includes(d.id); return <Tap key={d.id} role="checkbox" chosen={on} testID={`train-${d.id}`} label={`${d.name}, ${on ? 'train' : 'rest'}`} onPress={() => { set({ days: inOrder(toggle(a.days, d.id)), keepDays: false }); setLast(d.id); }} style={styles.day}><Txt role={roomy ? 'caption' : 'bodyStrong'} tone={on ? 'action' : 'soft'} maxFontSizeMultiplier={1.05}>{roomy ? d.short.slice(0, 2) : d.short}</Txt><View style={on ? null : sizes.faded}><Pic id={move(d.id)} box={k.day} plain playing={false} /></View><View style={[styles.dayMark, on && styles.markOn]} /></Tap>; })}</View>}>
    <Txt role="button" testID="week-says">{n >= 6 && a.keepDays ? 'Your week, your call. Worn out one day? Skip it, and the plan carries on.' : weekSays(a.days)}</Txt>
    {n >= 6 && !a.keepDays ? <Buttons><Button fill small testID="week-five" label="Make it five" onPress={() => { set({ days: SUGGESTED }); setLast(null); }} /><Button fill small kind="quiet" testID="week-keep" label={`Keep all ${n === 7 ? 'seven' : 'six'}`} onPress={() => set({ keepDays: true })} /></Buttons> : null}
    {about ? <Txt tone="soft">{about.says}</Txt> : null}</Board>;
}
/** The time is shown as what fits in it. */
function Time({ a, set, next }: Q) {
  const plan = buildPlan(a), { at, pick, walk } = useWalk(plan.moves.length, plan.moves.length - 1), m = plan.moves[Math.min(at, plan.moves.length - 1)];
  return <Board testID="first-time" start="half" title="How long do you have for a workout?" line="On a normal day. A shorter one is always a tap away." scene={m ? { id: m.id, title: m.name, line: a.minutes ? `Fits in ${a.minutes} minutes` : 'For example' } : { ...STAND, title: 'Your time' }} acts={{ walk: plan.moves.length > 1 ? walk : undefined }} foot={<Next step="time" a={a} next={next} />} shelf={plan.moves.length ? <Lineup testID="fits" label={`What fits in ${plan.minutes} minutes`} ids={plan.moves.map((x) => x.id)} at={Math.min(at, plan.moves.length - 1)} onPick={pick} /> : undefined}>
    <Choices label="Minutes">{([20, 30, 45] as const).map((n: Minutes) => <Choice key={n} testID={`time-${n}`} title={`${n} minutes`} sub={`${MOVES_IN[n]} movements`} on={a.minutes === n} onPress={() => { set({ minutes: n }); pick(buildPlan(a, n).moves.length - 1); }} />)}</Choices></Board>;
}

/* ---------------- the plan ---------------- */
/** Each answer beside what it did to the plan. Tapping one goes back to it. */
function because(a: Mine, plan: Plan): { id: Step; title: string; sub: string }[] {
  const limits = Object.keys(a.limits) as (keyof typeof a.limits)[], owned = a.places.flatMap((p) => a.gear[p]).filter((x) => x !== 'none');
  return [
    ...(a.goals.length ? [{ id: 'goals' as const, title: goalOf(a.goals[0]).label, sub: `${plan.moves.find((m) => m.why.includes(goalOf(a.goals[0]).echo))?.name ?? plan.moves[0]?.name ?? 'Your plan'} leads` }] : []),
    { id: 'experience', title: EXPERIENCES.find((x) => x.id === a.experience)?.label ?? 'New to it', sub: `${plan.moves[0]?.sets ?? 2} sets of each` }, { id: 'age', title: AGES.find((x) => x.id === a.age)?.label ?? 'Age left out', sub: `${plan.rest} seconds of rest` },
    ...limits.map((x) => ({ id: 'limits' as const, title: limitOf(x).label, sub: a.limits[x] === 'help' ? `With ${limitOf(x).help}` : 'Nothing here asks for it' })), ...(a.areas.length ? [{ id: 'careful' as const, title: `Your ${areasPhrase(a.areas)}`, sub: plan.onHold ? 'Waits until it’s checked' : plan.moves.some((m) => m.gentler) ? 'Gentler to begin' : 'Worked around' }] : []),
    { id: 'places', title: a.places.map((p) => placeOf(p).label).join(' and ') || 'Anywhere', sub: owned.length ? `With ${owned.slice(0, 2).map((x) => gearOf(x).label.toLowerCase()).join(' and ')}${owned.length > 2 ? ' and more' : ''}` : 'With no equipment' }, { id: 'week', title: inOrder(a.days).map((d) => DAYS.find((x) => x.id === d)!.short).join(', '), sub: `${plan.minutes} minutes each` },
  ];
}
function PlanPage({ a, set, next, go }: Q) {
  const styles = useStyles(), plan = useMemo(() => buildPlan(a), [a]), n = plan.moves.length, { at, pick, walk } = useWalk(n), i = Math.min(at, n - 1), m = plan.moves[i], [swapping, setSwapping] = useState(false);
  if (!m) return <Board testID="first-plan" start="half" title="Your plan waits for now" line={`Nothing is safe to start until your ${areasPhrase(a.areas)} has been looked at.`} scene={nearBy(a)} foot={<Button testID="first-next" label="Keep my answers" onPress={next} />}><Doors list={because(a, plan).map((x) => ({ id: `because-${x.id}`, title: x.title, sub: x.sub, onPress: () => go(x.id) }))} /></Board>;
  const original = Object.keys(a.swaps).find((key) => a.swaps[key] === m.id) ?? m.id, notes = [m.instead, m.gentler].filter(Boolean) as string[];
  return <Board testID="first-plan" start="half" title={plan.name} line={`${m.why}${notes.length ? ` ${notes.join(' ')}` : ''}`} scene={{ id: m.id, title: m.name, line: `${m.sets} sets of ${m.amount}${m.unit === 'seconds' ? ' seconds' : ''}${m.perSide ? ' each side' : ''}, ${i + 1} of ${n}` }} acts={{ walk: n > 1 ? (by) => { setSwapping(false); walk?.(by); } : undefined }} shelf={<Lineup testID="plan-moves" label="Your first workout" ids={plan.moves.map((x) => x.id)} at={i} onPick={(x) => { setSwapping(false); pick(x); }} />} foot={<Button testID="first-next" label={plan.onHold ? 'Keep it for later' : 'Keep this plan'} onPress={next} />}>
    {plan.onHold ? <Part title="Get checked before you start"><Txt>You can read this plan now. It won’t start until you tell us you’ve been seen.</Txt>{plan.leftOut.map((x) => <Txt key={x.name} tone="soft">{`${x.name}: ${x.why.charAt(0).toLowerCase()}${x.why.slice(1)}`}</Txt>)}</Part> : null}
    {m.swaps.length ? swapping ? <Part title="Do this instead"><View style={styles.things}>{m.swaps.map((id) => <Tap key={id} testID={`first-swap-${id}`} label={`Use ${nameOf(id)}`} onPress={() => { set({ swaps: { ...a.swaps, [original]: id } }); setSwapping(false); }} style={styles.thing}><Pic id={id} box={k.cast} plain playing={false} /><Txt role="meta" style={styles.center}>{nameOf(id)}</Txt></Tap>)}</View></Part> : <Buttons><Button fill small kind="quiet" testID="first-swap" label="Something else here" onPress={() => setSwapping(true)} /></Buttons> : null}
    <Part title="Made from your answers"><Doors list={because(a, plan).map((x, j) => ({ id: `because-${x.id}${j}`, title: x.title, sub: x.sub, onPress: () => go(x.id) }))} /><Txt role="meta" tone="soft">{`Tap one to change it. ${movementById[m.id]?.gear.includes('dumbbells') ? 'You find your weights in your first workout.' : ''}`}</Txt></Part></Board>;
}
function Save({ a, set, next }: Q) {
  const health = a.areas.length > 0 || !!a.avoid, [typing, setTyping] = useState(false), lead = buildPlan(a).moves[0]?.id;
  return <Board testID="first-save" start="half" title="Keep your plan" line={typing ? undefined : 'Sign in and it follows you to any phone. We get your name and email, nothing else.'} scene={{ ...(lead ? { id: lead } : STAND), title: a.name ? `Ready, ${a.name}` : 'You’re ready' }} foot={<Button kind="quiet" testID="first-next" label="Keep it on this phone" onPress={next} />}>
    <SignIn fresh onEmail={setTyping} onDone={({ by, name }) => { set({ signedIn: by, name: a.name || name || '' }); next(); }} />
    {health ? <View><Flip testID="keep-health" title="Keep what to be careful with in my account, too" on={a.keepHealth} onChange={(keepHealth) => set({ keepHealth })} /><Txt role="meta" tone="soft">{a.keepHealth ? 'It’s private, and never sold, shared or used for ads.' : 'Off, it stays on this phone, and Form still works around it here.'}</Txt></View> : null}</Board>;
}

/* ---------------- someone who has been here before ---------------- */
function Back({ onReturn }: { onReturn: () => void }) {
  const { s } = useForm(), [inside, setInside] = useState(false), w = todays(s), open = w && !w.done ? w : nextWorkout(s), last = s.sessions[0], { at, pick, walk } = useWalk(open?.moves.length ?? 0);
  if (!inside) return <Board testID="first-back-in" start="half" title="Welcome back" line="Sign in the way you did before. Your plan and every workout come with you." scene={{ ...STAND, title: 'Good to see you' }}><SignIn onDone={() => setInside(true)} /></Board>;
  return <Board testID="first-returned" title={s.profile.name ? `Hello again, ${s.profile.name}` : 'Hello again'} line={`${plural(s.sessions.length, 'workout')} came with you.${last ? ` The last was ${last.name}, ${sayOn(last.date)}.` : ''}`} scene={open ? { id: open.moves[at].id, title: open === w ? 'Today' : sayOn(open.date), line: `${open.name}, ${plural(open.minutes, 'minute')}` } : { ...STAND, title: 'Your week is free' }} acts={{ walk: open && open.moves.length > 1 ? walk : undefined }} shelf={open ? <Lineup testID="back-moves" label={open.name} ids={open.moves.map((m) => m.id)} at={at} onPick={pick} /> : undefined} foot={<Button testID="carry-on" label="Carry on" onPress={onReturn} />} />;
}

/* ---------------- said or typed ---------------- */
function Told({ step, a, set, next, onClose }: Q & { step: Step; onClose: () => void }) {
  const [words, setWords] = useState(''), [hearing, setHearing] = useState(true), [heard, setHeard] = useState<ReturnType<typeof understand> | null>(null), page = modelPage(step);
  const read = (text: string) => { setHearing(false); setWords(text); const got = page ? understand(page, text, a) : { patch: {}, heard: [] }; setHeard(got); }, got = heard?.heard.length ? heard : null;
  const use = () => { if (!got) return; const areas = got.patch.areas; set({ ...got.patch, ...(areas ? { spots: areas.flatMap((x) => (x === 'other' ? [] : [{ place: AT[x] }])) } : null) }); onClose(); };
  return <Board testID="first-talk" start="half" levels={['half', 'full']} title={TITLE[step]} line="Say it or type it. You see what we understood before it counts." scene={{ ...STAND, title: got ? 'Is this right?' : hearing ? 'Go ahead' : 'In your words' }} foot={got ? <Buttons><Button fill kind="quiet" testID="talk-again" label="Say it again" onPress={() => { setHeard(null); setWords(''); setHearing(true); }} /><Button fill testID="talk-use" label="Yes, use it" onPress={use} /></Buttons> : hearing ? <Button kind="quiet" testID="talk-type" label="Type it instead" onPress={() => setHearing(false)} /> : <Button testID="talk-read" label="Read it" disabled={!words.trim()} onPress={() => read(words)} />}>
    {got ? <View style={{ gap: space.s8 }}><Txt tone="soft">{`You said: “${words}”`}</Txt>{got.heard.map((x) => <Txt key={x} role="sectionTitle">{x}</Txt>)}</View> : hearing ? <Hearing sample={HEARD[step]!} onDone={(text) => (text ? read(text) : onClose())} /> : <><Say label="Your answer" testID="talk-words" placeholder={LIKE[step]} multiline value={words} onChange={(x) => { setWords(x); setHeard(null); }} sample={HEARD[step]!} />{heard ? <Txt tone="care" accessibilityLiveRegion="polite">{`We didn’t catch an answer to this one. ${LIKE[step]}.`}</Txt> : null}</>}
  </Board>;
}
const useStyles = makeStyles(({ c, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' as const }, corner: { ...sizes.round, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' }, along: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: size.gutter }, back: { ...sizes.further, borderLeftWidth: 0, justifyContent: 'center', alignItems: 'flex-start' }, marks: { flex: 1, flexDirection: 'row', ...sizes.sets }, mark: { flex: 1, ...sizes.meter, backgroundColor: c.quietDown }, markOn: { backgroundColor: c.action },
  things: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.s16 }, thing: { width: narrow ? '50%' : '33.33%', alignItems: 'center', gap: space.s4, paddingHorizontal: space.s4 }, thingWide: { width: '100%', flexDirection: 'row', gap: space.s12 }, art: { ...sizes.art }, have: { position: 'absolute', top: 0, right: space.s16 },
  week: { flexDirection: 'row', marginHorizontal: size.gutter - space.s4 }, day: { flex: 1, minWidth: 0, alignItems: 'center', gap: space.s4, minHeight: size.target }, dayMark: { ...sizes.mark },
}));
