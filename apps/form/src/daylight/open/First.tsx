// The first time someone opens the app. About the person first, one question at a time, and nothing to do but answer. Each answer
// gets a word back, and the first workout builds along the bottom until it is the real Today.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Image, Platform, ScrollView, View } from 'react-native';
import { announceScreen } from '../../gallery/announce';
import { clock } from '../../whole/areas/today/changes';
import { nameOf, nextWorkout, plural, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { FirstLaunchProps } from '../../whole/first';
import { opening as asked } from '../../whole/first/why/address';
import { kitArt } from '../../whole/first/why/kitArt';
import { AGES, AREAS, areasPhrase, DAYS, EXPERIENCES, GEAR, gearOf, HEALTH_SAMPLE, ageBand, inOrder, KG, limitOf, LIMITS, LIMIT_WORDS, MOVES_IN, onHold, opens, PLACES, restOf, sentence, showWeight, toggle, understand, WEIGHT_RANGE, weekSays, type DayKey, type Limit, type LimitId, type Minutes, type PageId, type Place, type Plan } from '../../whole/first/why/model';
import { Arrive, Button, Buttons, Field, Icon, Note, OpenLists, Rows, Segments, Slide, Tap, Toggle, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { SignIn } from '../../whole/SignIn';
import { Wordmark } from '../shared/Logo';
import { useRounds } from '../shared/person/useRounds';
import { Answer, Answers, Question, Talk, type Act } from './asks';
import { dayTitle } from './Days';
import { Part } from './Leads';
import { Mat } from './Mat';
import { Lit, useStage } from './parts';
import { k, SAFE, sizes } from './tokens';
import { goalsFor, hearReasons, nothing, pickReason, planFor, REASONS, reasonOf, resultFor, sampleTold, sayReasons, serves, type Told } from './why';

const STEPS = ['welcome', 'reasons', 'name', 'experience', 'age', 'weight', 'hard', 'sore', 'check', 'pause', 'places', 'gear-home', 'gear-gym', 'gear-outdoors', 'days', 'time', 'remind', 'plan', 'save', 'back'] as const;
type Step = (typeof STEPS)[number];
const TITLE: Record<Step, string> = { welcome: 'Welcome', reasons: 'What it’s for', name: 'Your name', experience: 'Experience', age: 'Your age', weight: 'Your weight', hard: 'Hard movements', sore: 'Being careful', check: 'Is it getting worse', pause: 'Get it checked first', places: 'Places', 'gear-home': 'Equipment at home', 'gear-gym': 'Equipment at the gym', 'gear-outdoors': 'Equipment outdoors', days: 'Your days', time: 'Time', remind: 'Reminders', plan: 'Your first workout', save: 'Keep your plan', back: 'Welcome back' };
const STILL: Act = { id: 'calf-raise', still: true };
/** What the microphone pretends to hear, what an answer could sound like, and the planner's own name for the question. */
const SPOKEN: Partial<Record<Step, { say: string; like: string; page?: PageId }>> = {
  reasons: { say: 'We’re going to Italy in May, and I want to keep up with my grandkids', like: 'Like travel, golf, or getting stronger' }, name: { say: 'My name is Alex', like: 'Like “I’m Alex”', page: 'name' }, experience: { say: 'I used to go, on and off, a while ago', like: 'Like never, some years ago, or most weeks', page: 'experience' }, age: { say: 'I’m 58', like: 'Like 58', page: 'about' }, weight: { say: '168 pounds', like: 'Like 168 pounds or 76 kg', page: 'about' }, hard: { say: 'I can’t get down to the floor', like: 'Like getting down to the floor, or none', page: 'limits' }, sore: { say: 'My knee, and sometimes my lower back', like: 'Like my knee, or nothing', page: 'careful' }, check: { say: 'No, it’s been like this for years', like: 'Yes, no, or not sure', page: 'check' },
  places: { say: 'At home mostly, and outside when it’s warm', like: 'Like at home and in the park', page: 'places' }, 'gear-home': { say: 'I have dumbbells, a bench and a chair', like: 'Like dumbbells, a bench and a bike', page: 'gear-home' }, 'gear-gym': { say: 'Dumbbells, a bench and a cable machine', like: 'Like dumbbells and a cable machine', page: 'gear-gym' }, 'gear-outdoors': { say: 'A park bench and some steps', like: 'Like a park bench', page: 'gear-outdoors' }, days: { say: 'Monday, Wednesday and Friday', like: 'Like Monday and Thursday', page: 'week' }, time: { say: 'About half an hour', like: 'Like half an hour', page: 'time' },
};
const routeOf = (a: Told): Step[] => STEPS.filter((x) => (x === 'back' ? false : x === 'check' ? a.areas.length > 0 : x === 'pause' ? onHold(a) : x.startsWith('gear-') ? a.places.includes(x.slice(5) as Place) : true));
const begin = (): { step: Step; a: Told; talk: boolean } => {
  const q = new URLSearchParams(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.search : ''), step = STEPS.find((x) => x === q.get('step')) ?? 'welcome', given = asked().answers;
  return { step, talk: q.has('talk'), a: step === 'welcome' || step === 'reasons' || q.get('with') === 'nothing' ? { ...nothing, ...(step === 'reasons' && q.get('with') !== 'nothing' ? { reasons: sampleTold.reasons, goals: sampleTold.goals } : null) } : { ...sampleTold, ...(q.get('with') ? { ...given, name: 'Alex', goals: sampleTold.goals } : null) } };
};
type Q = { a: Told; set: (patch: Partial<Told>) => void; next: () => void; /** One answer: a tap is the whole answer. */ one: (patch: Partial<Told>) => void; go: (to: Step) => void; plan: Plan; shell: { at: number; of: number; onBack?: () => void; onTalk?: () => void; reply?: string | null; soFar?: readonly string[] } };

export function First({ onDone }: FirstLaunchProps) {
  const [from] = useState(begin), [step, setStep] = useState<Step>(from.step), [a, setA] = useState(from.a), [talk, setTalk] = useState(from.talk), [fixing, setFixing] = useState(false), { endFirst } = useForm(), route = routeOf(a), at = route.indexOf(step), plan = useMemo(() => planFor(a), [a]), spoken = SPOKEN[step];
  useEffect(() => { const id = setTimeout(() => announceScreen(TITLE[step]), 0); return () => clearTimeout(id); }, [step]);
  const set: Q['set'] = (patch) => setA((was) => ({ ...was, ...patch })), to = (x: Step) => { setTalk(false); setStep(x); };
  /** Someone who came back from the plan to change one answer goes straight back to it, unless the answer asks for more. */
  const after = (now: Told) => { const list = routeOf(now), i = list.indexOf(step), follows = list[i + 1]; if (fixing && !(follows === 'check' || follows === 'pause' || follows?.startsWith('gear-'))) { setFixing(false); to('plan'); } else to(follows ?? 'save'); };
  const q: Q = { a, set, plan, next: () => (step === 'save' ? onDone(resultFor(a)) : after(a)), one: (patch) => { const now = { ...a, ...patch }; setA(now); setTimeout(() => after(now), k.answered); }, go: (x) => { setFixing(step === 'plan'); to(x); },
    shell: { at, of: route.length - 1, onBack: at > 0 ? () => to(route[at - 1]) : undefined, onTalk: spoken ? () => setTalk(true) : undefined, reply: at > 0 ? replyTo(route[at - 1], a) : null, soFar: at > STEPS.indexOf('name') && !['plan', 'save', 'pause'].includes(step) ? plan.moves.map((m) => m.id) : undefined } };
  const read = (words: string): { patch: Partial<Told>; heard: string[] } => { if (step === 'reasons') { const list = hearReasons(words); return { patch: { reasons: [...a.reasons.filter((x) => x !== 'unsure' && !list.includes(x)), ...list] }, heard: list.map((x) => reasonOf(x).title) }; } return spoken?.page ? understand(spoken.page, words, a) : { patch: {}, heard: [] }; };
  return <OpenLists.Provider value><View style={{ flex: 1 }}><Page key={step} step={step} q={q} onReturn={() => endFirst((facts) => facts)} />
    {talk && spoken ? <Talk title={step === 'reasons' ? 'What do you want strength for?' : TITLE[step]} sample={spoken.say} like={spoken.like} read={(words) => read(words).heard} onClose={() => setTalk(false)} onUse={(words) => { const { patch } = read(words); set({ ...patch, ...(patch.reasons ? { goals: goalsFor(patch.reasons) } : null) }); setTalk(false); }} /> : null}</View></OpenLists.Provider>;
}
/** A word back about the last answer: what it did, or why it was asked. */
function replyTo(step: Step, a: Told): string | null {
  const left = (Object.keys(a.limits) as LimitId[]).filter((x) => a.limits[x] !== 'help');
  switch (step) {
    case 'reasons': return a.reasons[0] && a.reasons[0] !== 'unsure' ? `Your plan starts with ${reasonOf(a.reasons[0]).echo}.` : 'That’s fine. You’ll find out as you go.';
    case 'name': return a.name.trim() ? `Good to meet you, ${a.name.trim()}.` : null;
    case 'experience': return a.experience === 'new' ? 'Then we teach each movement first.' : a.experience === 'some' ? 'Strength comes back faster than it came.' : a.experience ? 'Then you get three sets from the start.' : null;
    case 'age': return `You’ll start with ${restOf(a)} seconds of rest between sets.`;
    case 'weight': return typeof a.pounds === 'number' ? 'Thanks. Only you see that.' : null;
    case 'hard': return left.length ? `Left out: ${limitOf(left[0]).echo}${left.length > 1 ? `, and ${left.length - 1} more` : ''}.` : Object.keys(a.limits).length ? 'We’ll show you how, with help.' : 'Good. Nothing is off the table.';
    case 'sore': return a.areas.length ? `We’ll go gently around your ${areasPhrase(a.areas)}.` : null;
    case 'check': return a.worsening === 'no' ? `Then we train around your ${areasPhrase(a.areas)}.` : null;
    case 'places': return null;
    case 'gear-home': case 'gear-gym': case 'gear-outdoors': return `You can do ${opens(a.places.flatMap((p) => a.gear[p]).filter((x) => x !== 'none'))} movements with that.`;
    case 'days': return a.days.length ? `${plural(a.days.length, 'day')} to train, ${7 - a.days.length} to rest and rebuild.` : null;
    case 'time': return a.minutes ? `${MOVES_IN[a.minutes]} movements fit in that.` : null;
    default: return null;
  }
}
function Page({ step, q, onReturn }: { step: Step; q: Q; onReturn: () => void }) {
  switch (step) {
    case 'welcome': return <Welcome {...q} />; case 'reasons': return <Reasons {...q} />; case 'name': return <Name {...q} />; case 'experience': return <Experience {...q} />; case 'age': return <Age {...q} />; case 'weight': return <Weight {...q} />; case 'hard': return <Hard {...q} />; case 'sore': return <Sore {...q} />; case 'check': return <Check {...q} />; case 'pause': return <Pause {...q} />;
    case 'places': return <Places {...q} />; case 'gear-home': return <Gear {...q} place="home" />; case 'gear-gym': return <Gear {...q} place="gym" />; case 'gear-outdoors': return <Gear {...q} place="outdoors" />; case 'days': return <Week {...q} />; case 'time': return <Time {...q} />; case 'remind': return <Remind {...q} />; case 'plan': return <PlanMade {...q} />; case 'save': return <Save {...q} />; case 'back': return <Back {...q} onReturn={onReturn} />;
  }
}
const Next = ({ label = 'Next', off, onPress }: { label?: string; off?: boolean; onPress: () => void }) => <Button testID="first-next" label={label} disabled={off} onPress={onPress} />;
/** A question in words that opens its answer right there. */
function Ask({ q, children, testID }: { q: string; children: string; testID?: string }) { const [open, setOpen] = useState(false); return <View><Button kind="plain" small testID={testID} label={q} onPress={() => setOpen(!open)} style={{ alignSelf: 'flex-start', marginLeft: -space.s8 }} />{open ? <Arrive fast><Txt tone="soft">{children}</Txt></Arrive> : null}</View>; }
/** Leaving something out is fine. What it costs is said first, and then it is theirs to decide. */
function Rather({ why, onYes }: { why: string; onYes: () => void }) { const [open, setOpen] = useState(false); return open ? <Arrive fast><View testID="rather-why" style={{ gap: space.s12 }}><Txt>{why}</Txt><Buttons><Button fill small kind="quiet" testID="rather-yes" label="Leave it out" onPress={onYes} /><Button fill small testID="rather-no" label="I’ll answer" onPress={() => setOpen(false)} /></Buttons></View></Arrive> : <Button kind="plain" small testID="rather" label="I’d rather not say" onPress={() => setOpen(true)} style={{ alignSelf: 'flex-start', marginLeft: -space.s8 }} />; }

/* ---------------- hello ---------------- */

const SHOWN = REASONS.filter((x) => x.id !== 'unsure');
function Welcome({ next, go }: Q) {
  const styles = useStyles(), { calm } = useLook(), { short } = useLook(), h = useStage(short ? k.move : k.welcome), { at, beat } = useRounds(SHOWN.length, !calm), now = SHOWN[at];
  return <View testID="first-welcome" style={styles.page}><ScrollView showsVerticalScrollIndicator={false} style={styles.scroll}><Mat id={serves[now.id].move} h={h} top={SAFE.top + space.s40} beat={beat} warm controls={false} quiet><View style={styles.brand}><Wordmark /></View></Mat>
    <View style={styles.hello}><Arrive key={now.id} fast rise={8}><Txt role="bodyStrong" tone="action">{now.title}</Txt></Arrive><Txt role="pageTitle" accessibilityRole="header">Get strong for what you love</Txt><Txt tone="soft">A few questions about you. Tap, type or say your answers, and your plan builds as you go.</Txt></View></ScrollView>
    <View style={styles.helloFoot}><Button testID="first-next" label="Let’s start" onPress={next} /><Button kind="plain" testID="have-account" label="I already have an account" onPress={() => go('back')} /></View></View>;
}
function Reasons({ a, set, next, shell }: Q) {
  const last = a.reasons[a.reasons.length - 1];
  return <Question {...shell} testID="first-reasons" title="What do you want strength for?" line="Pick as many as you like. The first one leads." act={last ? { id: serves[last].move, says: nameOf(serves[last].move), sub: serves[last].does } : STILL} foot={<Next off={!a.reasons.length} onPress={next} />}>
    <Answers many label="What you want strength for">{REASONS.map((r) => <Answer many key={r.id} testID={`reason-${r.id}`} title={r.title} sub={r.detail} on={a.reasons.includes(r.id)} place={r.id === 'unsure' ? undefined : a.reasons.indexOf(r.id) + 1 || undefined} onPress={() => { const reasons = pickReason(a.reasons, r.id); set({ reasons, goals: goalsFor(reasons) }); }} />)}</Answers></Question>;
}

/* ---------------- you ---------------- */

function Name({ a, set, next, shell }: Q) {
  const name = a.name.trim();
  return <Question {...shell} tall testID="first-name" title="What should we call you?" line="It makes the app yours. Your first name is enough." act={STILL} foot={<><Next off={!name} onPress={next} />{name ? null : <Button kind="plain" testID="name-later" label="Maybe later" onPress={next} />}</>}>
    <Field hideLabel label="Your first name" placeholder="Your first name" testID="first-name-words" value={a.name} autoCapitalize="words" autoComplete="given-name" onChangeText={(words) => set({ name: words.slice(0, 30) })} onSubmitEditing={() => name && next()} /></Question>;
}
function Experience({ a, one, shell }: Q) {
  const now = EXPERIENCES.find((x) => x.id === a.experience);
  return <Question {...shell} tall testID="first-experience" title="Have you done strength training?" line="It sets how hard you start, and how many sets." act={now ? { id: now.move } : { id: 'sit-to-stand' }}>
    <Answers label="Experience">{EXPERIENCES.map((x) => <Answer key={x.id} testID={`exp-${x.id}`} title={x.label} sub={x.detail} on={a.experience === x.id} onPress={() => one({ experience: x.id })} />)}</Answers></Question>;
}
function Age({ a, set, one, shell }: Q) {
  return <Question {...shell} testID="first-age" title="How old are you?" line="It sets how long you rest between sets, and how your cues are worded." act={{ id: 'sit-to-stand', still: true }}>
    <Answers label="Your age">{AGES.map((x) => <Answer key={x.id} testID={`age-${x.id}`} title={x.label} on={a.age === x.id} onPress={() => one({ age: x.id })} />)}</Answers>
    <Button kind="quiet" small icon="heart" testID="from-health" label="Fill in age and weight from Apple Health" onPress={() => { set({ pounds: HEALTH_SAMPLE.pounds, fromHealth: true }); one({ age: ageBand(HEALTH_SAMPLE.years), pounds: HEALTH_SAMPLE.pounds, fromHealth: true }); }} />
    <Rather why="Then you start with 75 seconds of rest, which may be more or less than you need." onYes={() => one({ age: 'private' })} /></Question>;
}
function Weight({ a, set, next, one, shell }: Q) {
  const styles = useStyles(), { roomy } = useLook(), lb = typeof a.pounds === 'number' ? a.pounds : null, [least, most] = WEIGHT_RANGE[a.units], now = Math.round(a.units === 'lb' ? lb ?? 160 : (lb ?? 160) * KG), put = (n: number) => set({ pounds: a.units === 'lb' ? n : n / KG, fromHealth: false });
  return <Question {...shell} testID="first-weight" title="What do you weigh?" line="In a squat or a push-up you lift yourself too, so it counts." act={{ id: 'bodyweight-squat' }} foot={<Next label={lb === null ? 'Slide to your weight' : 'Next'} off={lb === null} onPress={next} />}>
    <View style={styles.bigRow}><Txt role={roomy ? 'pageTitle' : 'stat'} digits tone={lb === null ? 'soft' : 'ink'}>{now}</Txt><View style={styles.units}><Segments testID="first-units" label="Pounds or kilograms" options={[{ id: 'lb', label: 'lb' }, { id: 'kg', label: 'kg' }]} value={a.units} onChange={(units) => set({ units })} /></View></View>
    <Slide testID="first-weight-slide" label="Your weight" value={now} min={least} max={most} step={1} say={(n) => `${n} ${a.units}`} onChange={put} />
    {a.fromHealth ? <Txt role="meta" tone="action">{`From Apple Health: ${showWeight(lb ?? 0, a.units)}. Is that right?`}</Txt> : null}
    <Rather why="Then we can’t say how much you lift in push-ups and squats. Nothing else changes." onYes={() => one({ pounds: 'private', fromHealth: false })} /></Question>;
}

/* ---------------- your body ---------------- */

const SHORTER: Record<LimitId, string> = { floor: 'Getting down to the floor', kneel: 'Kneeling', lie: 'Lying on my back', overhead: 'Reaching overhead', bend: 'Bending forward', grip: 'Holding weights', stand: 'Standing for long', balance: 'Standing on one foot' };
function Hard({ a, set, next, shell }: Q) {
  const styles = useStyles(), [last, setLast] = useState<LimitId | null>((Object.keys(a.limits) as LimitId[]).at(-1) ?? null), at = last && a.limits[last] ? last : null, some = Object.keys(a.limits).length > 0, [told, setTold] = useState(!!a.avoid), put = (id: LimitId, word: Limit | null) => { const limits = { ...a.limits }; if (word) limits[id] = word; else delete limits[id]; setLast(id); set({ limits, limitsNone: false }); };
  return <Question {...shell} testID="first-hard" title="Is any of this hard for you?" line="We leave it out, and you get something else for the same muscles." act={at ? a.limits[at] === 'help' ? { id: limitOf(at).move, says: nameOf(limitOf(at).move), sub: `With ${limitOf(at).help}` } : { id: limitOf(at).instead, says: `${nameOf(limitOf(at).instead)} instead`, sub: sentence(limitOf(at).why) } : STILL} foot={<Next label={some || a.avoid.trim() ? 'Next' : 'All fine for me'} onPress={() => { if (!some) set({ limitsNone: true }); next(); }} />}>
    <Answers many label="Hard for you">{LIMITS.map((x) => { const word = a.limits[x.id]; return <View key={x.id}><Answer many testID={`limit-${x.id}`} title={SHORTER[x.id]} on={!!word} onPress={() => put(x.id, word ? null : 'cant')} />{word ? <Arrive fast><View style={styles.how}><Segments testID={`how-${x.id}`} label={`How hard is ${x.echo}?`} options={LIMIT_WORDS.map((w) => ({ id: w.id, label: w.id === 'cant' ? 'I can’t' : w.id === 'help' ? 'With help' : 'Rather not' }))} value={word} onChange={(w) => put(x.id, w)} /></View></Arrive> : null}</View>; })}</Answers>
    {told ? <Field label="What a doctor or therapist told you to avoid" placeholder="In your own words" testID="first-avoid" multiline value={a.avoid} onChangeText={(avoid) => set({ avoid })} /> : <Button kind="plain" small testID="told-avoid" label="A doctor told me to avoid something" onPress={() => setTold(true)} style={styles.start} />}</Question>;
}
function Sore({ a, set, next, one, shell }: Q) {
  const styles = useStyles(), { roomy } = useLook(), some = a.areas.length > 0;
  return <Question {...shell} testID="first-sore" title="Anything to be gentle with?" line="Old injuries, sore spots or surgeries. We pick easier movements around them." act={STILL} foot={<Next label={some ? 'Next' : 'Nothing right now'} onPress={() => { if (!some) one({ areas: [], areasNone: true, areasPrivate: false, worsening: null }); else next(); }} />}>
    <View accessibilityLabel="Places" style={styles.pairs}>{AREAS.map((x) => <View key={x.key} style={roomy ? styles.full : styles.half}><Answer many testID={`area-${x.key}`} title={x.label} on={a.areas.includes(x.key)} onPress={() => set({ areas: toggle(a.areas, x.key), areasNone: false, areasPrivate: false, worsening: null })} /></View>)}</View>
    <Rather why="Then we can’t leave out movements that might hurt. Start light, and stop anything that causes pain." onYes={() => one({ areas: [], areasNone: false, areasPrivate: true, worsening: null })} /></Question>;
}
const URGENT = ['Chest pain or pressure, severe or unusual shortness of breath, or fainting', 'Sudden weakness or numbness in your face, arm or leg, or trouble speaking', 'New numbness around your groin or buttocks, or new bladder or bowel problems', 'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine', 'A limb that looks deformed, or is cold, pale or numb'];
const Urgent = () => { const styles = useStyles(); return <View style={styles.urgent}><Txt role="bodyStrong" tone="stop">Call 911 now for</Txt>{URGENT.map((x) => <Txt key={x} role="meta">{x}</Txt>)}<Txt role="meta" tone="soft">Form can’t assess symptoms. If you’re unsure, contact a doctor.</Txt></View>; };
function Check({ a, one, shell }: Q) {
  return <Question {...shell} testID="first-check" title="Is any of it new, severe or getting worse?" line="If it is, someone should look at it before you train it." act={STILL}>
    <Answers label="Is it getting worse?">{([['no', 'No, it’s been like this a while'], ['yes', 'Yes'], ['unsure', 'I’m not sure']] as const).map(([id, label]) => <Answer key={id} testID={`worse-${id}`} title={label} on={a.worsening === id} onPress={() => one({ worsening: id })} />)}</Answers><Urgent /></Question>;
}
function Pause({ a, next, shell }: Q) {
  return <Question {...shell} testID="first-pause" title="Let’s get that checked first" line={`Someone should look at your ${areasPhrase(a.areas)} before you train it. You can still make your plan, and it waits until you’ve been seen.`} act={STILL} foot={<Next label="Go on" onPress={next} />}><Urgent /></Question>;
}

/* ---------------- where, with what and when ---------------- */

function Places({ a, set, next, shell }: Q) {
  const last = PLACES.find((p) => p.id === a.places[a.places.length - 1]);
  return <Question {...shell} tall testID="first-places" title="Where will you train?" line="Pick more than one if you like. A gym isn’t needed." act={last ? { id: last.move } : STILL} foot={<Next off={!a.places.length} onPress={next} />}>
    <Answers many label="Places">{PLACES.map((p) => <Answer many key={p.id} testID={`first-place-${p.id}`} title={p.label} on={a.places.includes(p.id)} onPress={() => set({ places: toggle(a.places, p.id) })} />)}</Answers></Question>;
}
function Gear({ a, set, next, shell, place }: Q & { place: Place }) {
  const styles = useStyles(), { roomy } = useLook(), mine = a.gear[place], none = mine.includes('none'), [last, setLast] = useState<string | null>(() => [...mine].reverse().find((x) => gearOf(x)?.move) ?? null), item = last && mine.includes(last) ? gearOf(last) : null, put = (ids: readonly string[]) => set({ gear: { ...a.gear, [place]: ids } });
  return <Question {...shell} testID={`first-gear-${place}`} title={place === 'home' ? 'What do you have at home?' : place === 'gym' ? 'What does your gym have?' : 'What can you use outdoors?'} line="None of it is needed. Each thing opens up more movements." act={item ? { id: item.move ?? 'calf-raise', still: !item.move, says: item.label, sub: item.says } : STILL} foot={<Next label={mine.length || a.gearNote[place] ? 'Next' : place === 'outdoors' ? 'Nothing, just space' : place === 'gym' ? 'I’m not sure yet' : 'Nothing yet'} onPress={() => { if (!mine.length) put(['none']); next(); }} />}>
    {GEAR[place].map((g) => <View key={g.title} style={styles.kitPart}><Txt role="bodyStrong" accessibilityRole="header">{g.title}</Txt><View style={styles.kit}>{g.items.map((id) => { const on = mine.includes(id), it = gearOf(id); return <Tap key={id} role="checkbox" chosen={on} testID={`have-${id}`} label={it.label} onPress={() => { put(toggle(mine.filter((x) => x !== 'none'), id)); setLast(id); }} style={roomy ? styles.kitWide : styles.kitOne}><View style={[styles.kitArt, on && styles.kitOn]}><Image source={kitArt[id]} resizeMode="contain" accessible={false} style={sizes.kitArt} />{on ? <View style={styles.kitTick}><Icon name="check" tone="onAction" box={size.iconSmall - 2} /></View> : null}</View><Txt role="meta" style={roomy ? styles.grow : styles.center}>{it.label}</Txt></Tap>; })}</View></View>)}
    <Field label="Something else?" placeholder="Type what it is" testID="gear-note" value={a.gearNote[place]} onChangeText={(words) => set({ gearNote: { ...a.gearNote, [place]: words }, ...(none ? { gear: { ...a.gear, [place]: [] } } : null) })} /></Question>;
}
const letter: Record<DayKey, string> = { mon: 'M', tue: 'Tu', wed: 'W', thu: 'Th', fri: 'F', sat: 'Sa', sun: 'Su' };
function Week({ a, set, next, shell, plan }: Q) {
  const styles = useStyles(), { narrow } = useLook(), many = a.days.length > 5;
  return <Question {...shell} tall testID="first-days" title="Which days suit you?" line="You can move a workout whenever life gets in the way." act={{ id: plan.moves[0]?.id ?? 'calf-raise', still: !plan.moves.length }} foot={<Next label={many && !a.keepDays ? 'Keep these days' : 'Next'} off={!a.days.length} onPress={() => { if (many) set({ keepDays: true }); next(); }} />}>
    <View accessibilityLabel="Days you train" style={styles.days}>{DAYS.map((d) => { const on = a.days.includes(d.id); return <Tap key={d.id} role="checkbox" testID={`train-${d.id}`} chosen={on} label={d.name} onPress={() => set({ days: inOrder(toggle(a.days, d.id)), keepDays: false })} style={[styles.day, narrow && sizes.dayNarrow, on && styles.dayOn]}><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'} maxFontSizeMultiplier={1.1}>{letter[d.id]}</Txt></Tap>; })}</View>
    <Txt testID="week-says" accessibilityLiveRegion="polite">{weekSays(a.days)}</Txt>
    <Ask testID="how-much" q="How much is enough?">Two days a week is enough to get stronger. Three is a little faster. Past that, rest matters as much as the lifting.</Ask></Question>;
}
function Time({ a, one, shell, plan }: Q) {
  return <Question {...shell} tall testID="first-time" title="How long do you have?" line="On a normal day. A shorter one is always a tap away." act={{ id: plan.moves[1]?.id ?? 'calf-raise', still: plan.moves.length < 2 }}>
    <Answers label="Minutes">{([20, 30, 45] as const).map((n: Minutes) => <Answer key={n} testID={`time-${n}`} title={`${n} minutes`} sub={`${MOVES_IN[n]} movements`} on={a.minutes === n} onPress={() => one({ minutes: n })} />)}</Answers></Question>;
}
const names = (days: readonly DayKey[]) => { const list = DAYS.filter((d) => days.includes(d.id)).map((d) => (days.length > 2 ? d.short : d.name)); return list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0] ?? ''; };
function Remind({ a, set, next, shell }: Q) {
  const styles = useStyles(), { roomy } = useLook();
  return <Question {...shell} testID="first-remind" title="When should we remind you?" line={`One note on the days you train: ${names(a.days)}.`} act={a.remindOn ? { id: 'standing-march' } : STILL} foot={<Next label={a.remindOn ? 'Remind me' : 'Go on without'} onPress={next} />}>
    {a.remindOn ? <View style={styles.remind}><Txt role={roomy ? 'pageTitle' : 'stat'} digits testID="remind-time">{clock(a.remindAt)}</Txt><Slide testID="remind-slide" label="Time of the reminder" value={a.remindAt} min={300} max={1260} step={15} say={clock} onChange={(remindAt) => set({ remindAt })} /></View> : <Txt tone="soft">No reminders. You can turn them on later in Settings.</Txt>}
    <Rows><Toggle testID="remind-on" title="Reminders" sub="Your phone asks you to allow them, too" on={a.remindOn} onChange={(remindOn) => set({ remindOn })} /></Rows></Question>;
}

/* ---------------- the plan ---------------- */

const because = (a: Told, plan: Plan): { id: Step; title: string; sub: string }[] => [
  { id: 'reasons', title: `For ${sayReasons(a.reasons)}`, sub: `${plan.moves[0]?.name ?? 'It'} comes first` }, { id: 'experience', title: EXPERIENCES.find((x) => x.id === a.experience)?.label ?? 'New to it', sub: `${plan.moves[0]?.sets ?? 2} sets of each` },
  ...(Object.keys(a.limits) as LimitId[]).map((x) => ({ id: 'hard' as const, title: SHORTER[x], sub: a.limits[x] === 'help' ? `With ${limitOf(x).help}` : 'Nothing here asks for it' })), ...(a.areas.length ? [{ id: 'sore' as const, title: `Your ${areasPhrase(a.areas)}`, sub: plan.onHold ? 'Waits until it’s checked' : 'Gentler movements around it' }] : []),
  { id: 'places', title: a.places.map((p) => PLACES.find((x) => x.id === p)!.label).join(' and ') || 'Anywhere', sub: 'Only what you have there' }, { id: 'time', title: `${plan.minutes} minutes`, sub: `${plan.rest} seconds of rest between sets` }, { id: 'remind', title: a.remindOn ? `A reminder at ${clock(a.remindAt)}` : 'No reminders', sub: names(a.days) },
];
/** Today as it will be: the person goes through it, and every line says what it is for. */
function PlanMade({ a, next, go, shell, plan }: Q) {
  const styles = useStyles(), { calm } = useLook(), [still, setStill] = useState(false), { at, pick, beat } = useRounds(plan.moves.length, !calm && !still), h = useStage(k.askTall), m = plan.moves[at], sets = plan.moves.reduce((n, x) => n + x.sets, 0);
  if (!m) return <Question {...shell} testID="first-plan" title="Your plan waits for now" line={`Nothing is safe to start until your ${areasPhrase(a.areas)} has been looked at.`} act={STILL} foot={<Next label="Keep my answers" onPress={next} />}><Because list={because(a, plan)} go={go} /></Question>;
  return <Question {...shell} tall testID="first-plan" reply={a.name.trim() ? `Made for you, ${a.name.trim()}` : 'Made for you'} title="Your first workout" line={`${names(a.days)} · ${plan.minutes} min · ${sets} sets`} act={{ id: m.id }} foot={<Next label={plan.onHold ? 'Keep it for later' : 'Keep this plan'} onPress={next} />} picture={<Mat id={m.id} h={h} top={SAFE.top + space.s24} beat={beat} warm controls={false} quiet bare />}>
    {plan.onHold ? <Note kind="care" icon="shield-check" title="Get checked before you start">You can read this plan now. It won’t start until you tell us you’ve been seen.</Note> : null}
    <Lit testID="plan-moves" rows={plan.moves.map((x, i) => ({ key: x.id, id: x.id, right: `${x.sets} × ${x.amount}${x.unit === 'seconds' ? ' sec' : ''}`, note: i === at ? [x.why, x.instead, x.gentler].filter(Boolean).join(' ') : undefined }))} at={at} onPick={(i) => { setStill(true); pick(i); }} />
    <Txt role="meta" tone="soft" style={styles.start}>You find your weights as you go. Nothing to work out now.</Txt>
    <Because list={because(a, plan)} go={go} /></Question>;
}
function Because({ list, go }: { list: ReturnType<typeof because>; go: (to: Step) => void }) {
  const styles = useStyles();
  return <Part title="Why it looks like this" testID="because">{list.map((x, i) => <Tap key={`${x.id}${i}`} testID={`because-${x.id}`} label={`${x.title}. ${x.sub}. Change it`} onPress={() => go(x.id)} style={styles.why}><View style={styles.grow}><Txt role="bodyStrong">{x.title}</Txt><Txt role="meta" tone="soft">{x.sub}</Txt></View><Icon name="pencil" tone="soft" box={size.iconSmall} /></Tap>)}</Part>;
}
function Save({ a, set, next, shell, plan }: Q) {
  const health = a.areas.length > 0 || !!a.avoid, [typing, setTyping] = useState(false);
  return <Question {...shell} testID="first-save" title="Keep your plan" line={typing ? undefined : 'Sign in, and it follows you to any phone. We get your name and email, nothing else.'} act={{ id: plan.moves[0]?.id ?? 'calf-raise', still: !plan.moves.length }} foot={<Button kind="plain" testID="first-next" label="Keep it on this phone" onPress={next} />}>
    <SignIn fresh onEmail={setTyping} onDone={({ by, name }) => { set({ signedIn: by, name: a.name || name || '' }); next(); }} />
    {health ? <Rows><Toggle testID="keep-health" title="Keep what to be gentle with in my account, too" sub={a.keepHealth ? 'Private. Never sold or used for ads.' : 'Off, it stays on this phone'} on={a.keepHealth} onChange={(keepHealth) => set({ keepHealth })} /></Rows> : null}</Question>;
}

/* ---------------- someone who has been here before ---------------- */

function Back({ go, onReturn }: Q & { onReturn: () => void }) {
  const styles = useStyles(), { s } = useForm(), [inside, setInside] = useState(false), h = useStage(k.askTall), w = todays(s), open = w && !w.done ? w : nextWorkout(s);
  return <View testID={inside ? 'first-returned' : 'first-back-in'} style={styles.page}><ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.scroll}><Mat id={inside && open ? open.moves[0].id : 'calf-raise'} pose={inside ? 'plays' : 'stands'} h={h} top={SAFE.top + space.s24} controls={false} quiet><View style={styles.brand}><Wordmark /></View></Mat>
    <View style={styles.hello}><Txt role="pageTitle" accessibilityRole="header">{inside ? `Hello again${s.profile.name ? `, ${s.profile.name}` : ''}` : 'Welcome back'}</Txt><Txt tone="soft">{inside ? `${plural(s.sessions.length, 'workout')} came with you.${open ? ` Next is ${open.name}, ${dayTitle(open.date).toLowerCase()}.` : ''}` : 'Sign in the way you did before. Your plan and every workout come with you.'}</Txt>{inside ? null : <SignIn onDone={() => setInside(true)} />}</View></ScrollView>
    <View style={styles.helloFoot}>{inside ? <Button testID="carry-on" label="Carry on" onPress={onReturn} /> : <Button kind="plain" testID="first-back" label="I’m new here" onPress={() => go('welcome')} />}</View></View>;
}
const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' as const }, start: { alignSelf: 'flex-start' }, page: { flex: 1, backgroundColor: c.page }, brand: { position: 'absolute', top: SAFE.top, left: size.gutter }, scroll: { flex: 1 }, hello: { paddingHorizontal: size.gutter, paddingTop: space.s8, paddingBottom: space.s16, gap: space.s8 }, helloFoot: { paddingHorizontal: size.gutter, paddingTop: space.s8, paddingBottom: SAFE.bottom, gap: space.s4 },
  bigRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s16 }, units: { ...sizes.unitPick }, how: { paddingHorizontal: space.s12, paddingBottom: space.s12 }, pairs: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -space.s12 }, half: sizes.half, full: { width: '100%' }, urgent: { gap: space.s8 },
  kitPart: { gap: space.s12 }, kit: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.s16 }, kitOne: { ...sizes.third, alignItems: 'center', gap: space.s4 }, kitWide: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: space.s12 }, kitArt: { ...sizes.kit, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, kitOn: { backgroundColor: c.chosen }, kitTick: { position: 'absolute', right: 0, top: 0, ...sizes.pickMark, borderColor: c.action, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  days: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: narrow ? space.s2 : space.s4 }, day: { ...sizes.day, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, dayOn: { backgroundColor: c.action }, remind: { gap: space.s8 }, why: { flexDirection: 'row', alignItems: 'center', gap: space.s12, ...sizes.cell, paddingVertical: roomy ? space.s8 : 0 },
}));
