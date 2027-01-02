// The first time someone opens the app. It begins with why they want to be strong, asks one thing at a time, and by the end the first workout
// is made. Every question is set its own way: a name typed at the size of a title, a weight on a scale, the days as needles on a line.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Image, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { announceScreen } from '../../gallery/announce';
import { clock } from '../../whole/areas/today/changes';
import { longDay } from '../../whole/core/dates';
import { nameOf, nextWorkout, plural, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { FirstLaunchProps } from '../../whole/first';
import { opening as asked } from '../../whole/first/why/address';
import { kitArt } from '../../whole/first/why/kitArt';
import { AGES, ageBand, AREAS, areasPhrase, DAYS, EXPERIENCES, GEAR, gearOf, HEALTH_SAMPLE, inOrder, KG, limitOf, LIMITS, LIMIT_WORDS, MOVES_IN, onHold, opens, PLACES, restOf, sentence, showWeight, toggle, understand, WEIGHT_RANGE, weekSays, type DayKey, type Limit, type LimitId, type PageId, type Place, type Plan } from '../../whole/first/why/model';
import { Arrive, Field, Icon, OpenLists, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { SignIn } from '../../whole/SignIn';
import { goalsFor, hearReasons, nothing, pickReason, planFor, REASONS, reasonOf, resultFor, sampleTold, sayReasons, serves, type ReasonId, type Told } from '../open/why';
import { Wordmark } from '../shared/Logo';
import { useRounds } from '../shared/person/useRounds';
import { Ask, Next, Rather, Say, Talk, type Shell } from './ask';
import { Aside, BigField, OnOff, Ruler } from './big';
import { Figure } from './Figure';
import { Act, Ground, Link, Links, Row, Rule, Serif, Steady, useGutter, Words } from './parts';
import { clear, hair, k, line, paper, rail, SAFE } from './tokens';

const STEPS = ['welcome', 'reasons', 'name', 'experience', 'age', 'weight', 'hard', 'sore', 'check', 'pause', 'places', 'gear-home', 'gear-gym', 'gear-outdoors', 'days', 'time', 'remind', 'plan', 'save', 'back'] as const;
type Step = (typeof STEPS)[number];
const TITLE: Record<Step, string> = { welcome: 'Hello', reasons: 'What for', name: 'Your name', experience: 'Strength training so far', age: 'Your age', weight: 'Your weight', hard: 'What is hard', sore: 'What to be gentle with', check: 'Is it getting worse?', pause: 'Get checked first', places: 'Where you train', 'gear-home': 'What you have at home', 'gear-gym': 'What your gym has', 'gear-outdoors': 'What is outdoors', days: 'Your days', time: 'How long', remind: 'Reminders', plan: 'Your first workout', save: 'Keep your plan', back: 'Welcome back' };
/** What the microphone pretends to hear, what an answer could sound like, and the planner's own name for the question. */
const SPOKEN: Partial<Record<Step, { say: string; like: string; page?: PageId }>> = {
  reasons: { say: 'We’re going to Italy in May, and I want to keep up with my grandkids', like: 'Like travel, golf, or getting stronger' }, name: { say: 'My name is Alex', like: 'Like “I’m Alex”', page: 'name' }, experience: { say: 'I used to go, on and off, a while ago', like: 'Like never, some years ago, or most weeks', page: 'experience' }, age: { say: 'I’m 58', like: 'Like 58', page: 'about' }, weight: { say: '168 pounds', like: 'Like 168 pounds or 76 kg', page: 'about' }, hard: { say: 'I can’t get down to the floor', like: 'Like getting down to the floor, or none', page: 'limits' }, sore: { say: 'My knee, and sometimes my lower back', like: 'Like my knee, or nothing', page: 'careful' }, check: { say: 'No, it’s been like this for years', like: 'Yes, no, or not sure', page: 'check' },
  places: { say: 'At home mostly, and outside when it’s warm', like: 'Like at home and in the park', page: 'places' }, 'gear-home': { say: 'I have dumbbells, a bench and a chair', like: 'Like dumbbells, a bench and a bike', page: 'gear-home' }, 'gear-gym': { say: 'Dumbbells, a bench and a cable machine', like: 'Like dumbbells and a cable machine', page: 'gear-gym' }, 'gear-outdoors': { say: 'A park bench and some steps', like: 'Like a park bench', page: 'gear-outdoors' }, days: { say: 'Monday, Wednesday and Friday', like: 'Like Monday and Thursday', page: 'week' }, time: { say: 'About half an hour', like: 'Like half an hour', page: 'time' },
};
const routeOf = (a: Told): Step[] => STEPS.filter((x) => (x === 'back' ? false : x === 'check' ? a.areas.length > 0 : x === 'pause' ? onHold(a) : x.startsWith('gear-') ? a.places.includes(x.slice(5) as Place) : true));
/** `step` opens one question, `with=nothing` leaves the sample answers out, `talk` opens the place to say it. */
const begin = (): { step: Step; a: Told; talk: boolean } => {
  const q = new URLSearchParams(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.search : ''), step = STEPS.find((x) => x === q.get('step')) ?? 'welcome', given = asked().answers;
  return { step, talk: q.has('talk'), a: step === 'welcome' || step === 'reasons' || q.get('with') === 'nothing' ? { ...nothing, ...(step === 'reasons' && q.get('with') !== 'nothing' ? { reasons: sampleTold.reasons, goals: sampleTold.goals } : null) } : { ...sampleTold, ...(q.get('with') ? { ...given, name: 'Alex', goals: sampleTold.goals } : null) } };
};
type Q = { a: Told; set: (patch: Partial<Told>) => void; next: () => void; /** One answer: a tap is the whole answer. */ one: (patch: Partial<Told>) => void; go: (to: Step) => void; plan: Plan; shell: Shell };

export function First({ onDone }: FirstLaunchProps) {
  const [from] = useState(begin), [step, setStep] = useState<Step>(from.step), [a, setA] = useState(from.a), [talk, setTalk] = useState(from.talk), [fixing, setFixing] = useState(false), { endFirst } = useForm(), route = routeOf(a), at = route.indexOf(step), plan = useMemo(() => planFor(a), [a]), ids = plan.moves.map((m) => m.id), spoken = SPOKEN[step], marks = useRef({ step, base: ids, entry: ids });
  if (marks.current.step !== step) marks.current = { step, base: marks.current.entry, entry: ids };
  useEffect(() => { const id = setTimeout(() => announceScreen(TITLE[step]), 0); return () => clearTimeout(id); }, [step]);
  const set: Q['set'] = (patch) => setA((was) => ({ ...was, ...patch })), to = (x: Step) => { setTalk(false); setStep(x); };
  /** Someone who came back from the plan to change one answer goes straight back to it, unless the answer asks for more. */
  const after = (now: Told) => { const list = routeOf(now), i = list.indexOf(step), follows = list[i + 1]; if (fixing && !(follows === 'check' || follows === 'pause' || follows?.startsWith('gear-'))) { setFixing(false); to('plan'); } else to(follows ?? 'save'); };
  const q: Q = { a, set, plan, next: () => (step === 'save' ? onDone(resultFor(a)) : after(a)), one: (patch) => { const now = { ...a, ...patch }; setA(now); setTimeout(() => after(now), k.answered); }, go: (x) => { setFixing(step === 'plan'); to(x); },
    shell: { at, of: route.length - 1, onBack: at > 0 ? () => to(route[at - 1]) : undefined, onTalk: spoken ? () => setTalk(true) : undefined, reply: at > 0 ? replyTo(route[at - 1], a) : null, soFar: at > STEPS.indexOf('name') && !['plan', 'save', 'pause'].includes(step) ? ids : undefined, fresh: ids.filter((x) => !marks.current.base.includes(x)) } };
  const read = (words: string): { patch: Partial<Told>; heard: string[] } => { if (step === 'reasons') { const list = hearReasons(words); return { patch: { reasons: [...a.reasons.filter((x) => x !== 'unsure' && !list.includes(x)), ...list] }, heard: list.map((x) => reasonOf(x).title) }; } return spoken?.page ? understand(spoken.page, words, a) : { patch: {}, heard: [] }; };
  return <OpenLists.Provider value><View style={useStyles().all}><Page key={step} step={step} q={q} onReturn={() => endFirst((facts) => facts)} />
    {talk && spoken ? <Talk title={step === 'reasons' ? 'What do you want strength for?' : TITLE[step]} sample={spoken.say} like={spoken.like} read={(words) => read(words).heard} onClose={() => setTalk(false)} onUse={(words) => { const { patch } = read(words); set({ ...patch, ...(patch.reasons ? { goals: goalsFor(patch.reasons) } : null) }); setTalk(false); }} /> : null}</View></OpenLists.Provider>;
}
/** A word back about the last answer: what it did, or why it was asked. */
function replyTo(step: Step, a: Told): string | null {
  const left = (Object.keys(a.limits) as LimitId[]).filter((x) => a.limits[x] !== 'help');
  switch (step) {
    case 'reasons': return a.reasons[0] && a.reasons[0] !== 'unsure' ? `Your plan starts with ${reasonOf(a.reasons[0]).echo}.` : 'That’s fine. You’ll find out as you go.';
    case 'name': return a.name.trim() ? `Good to meet you, ${a.name.trim()}.` : null;
    case 'experience': return a.experience === 'new' ? 'Then each movement is taught first.' : a.experience === 'some' ? 'Strength comes back faster than it came.' : a.experience ? 'Then you get three sets from the start.' : null;
    case 'age': return `You rest ${restOf(a)} seconds between sets, to begin with.`;
    case 'weight': return typeof a.pounds === 'number' ? 'Thanks. Only you see that.' : null;
    case 'hard': return left.length ? `Left out: ${limitOf(left[0]).echo}${left.length > 1 ? `, and ${left.length - 1} more` : ''}.` : Object.keys(a.limits).length ? 'You’ll see how to do it with help.' : 'Good. Nothing is off the table.';
    case 'sore': return a.areas.length ? `Gently around your ${areasPhrase(a.areas)}, then.` : null;
    case 'check': return a.worsening === 'no' ? `Then the plan works around your ${areasPhrase(a.areas)}.` : null;
    case 'gear-home': case 'gear-gym': case 'gear-outdoors': return `You can do ${opens(a.places.flatMap((p) => a.gear[p]).filter((x) => x !== 'none'))} movements with that.`;
    case 'days': return a.days.length ? `${plural(a.days.length, 'day')} to train, ${7 - a.days.length} to rest and rebuild.` : null;
    case 'time': return a.minutes ? `${MOVES_IN[a.minutes]} movements fit in that.` : null;
    default: return null;
  }
}
function Page({ step, q, onReturn }: { step: Step; q: Q; onReturn: () => void }) {
  switch (step) {
    case 'welcome': return <Welcome {...q} />; case 'reasons': return <Reasons {...q} />; case 'name': return <Name {...q} />; case 'experience': return <Experience {...q} />; case 'age': return <Age {...q} />; case 'weight': return <Weight {...q} />; case 'hard': return <Hard {...q} />; case 'sore': return <Sore {...q} />; case 'check': return <Check {...q} />; case 'pause': return <Pause {...q} />;
    case 'places': return <Where {...q} />; case 'gear-home': return <Gear {...q} place="home" />; case 'gear-gym': return <Gear {...q} place="gym" />; case 'gear-outdoors': return <Gear {...q} place="outdoors" />; case 'days': return <Days {...q} />; case 'time': return <Time {...q} />; case 'remind': return <Remind {...q} />; case 'plan': return <PlanMade {...q} />; case 'save': return <Save {...q} />; case 'back': return <Back {...q} onReturn={onReturn} />;
  }
}

/* ---------------- hello ---------------- */

/** The end of "Get strong for". */
const FOR: readonly { id: ReasonId; words: string }[] = [{ id: 'travel', words: 'long days out' }, { id: 'grandkids', words: 'the kids' }, { id: 'everyday', words: 'stairs and heavy bags' }, { id: 'sport', words: 'the sport you love' }];
function Welcome({ next, go }: Q) {
  const styles = useStyles(), edge = useGutter(), { calm, short, roomy, narrow } = useLook(), { height } = useWindowDimensions(), { at, pick, beat } = useRounds(FOR.length, !calm), now = FOR[at], h = Math.max(k.restFigure / 2, height - (short ? k.hello.short : roomy ? k.hello.roomy : k.hello.tall));
  return <View testID="first-welcome" style={styles.page}><Ground tone={paper.today} /><View style={[styles.brand, { left: edge }]}><Wordmark /></View>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: SAFE.top + (short ? 0 : space.s16) }}><Figure id={serves[now.id].move} h={h} beat={beat} />
      <View style={{ paddingHorizontal: edge }}><Rule ink /><Serif as={short ? 'leadShort' : 'lead'} cap={1.1} accessibilityRole="header" style={styles.forWords}>Get strong for</Serif>
        {(short ? [now] : FOR).map((x) => { const on = x.id === now.id; return <Tap key={x.id} testID={`for-${x.id}`} label={`Get strong for ${x.words}`} onPress={() => pick(FOR.indexOf(x))} style={styles.forRow}>{on ? <Arrive key={x.id} fast rise={0} side={k.tick}><Serif as={narrow ? 'titleShort' : 'title'} cap={1.1} tone="action">{x.words}</Serif></Arrive> : <Serif as="name" cap={1.2} tone="soft">{x.words}</Serif>}</Tap>; })}</View></ScrollView>
    <View style={[styles.helloFoot, { paddingHorizontal: edge }]}><Act testID="first-next" label="Make my plan" onPress={next} /><Links style={styles.mid}><Link testID="have-account" label="I have an account" onPress={() => go('back')} /></Links></View></View>;
}
/** The list is the page. What is picked carries its number, and the first one is set the largest: it leads the plan. */
function Reasons({ a, set, next, shell }: Q) {
  const styles = useStyles(), { short, roomy } = useLook(), last = a.reasons[a.reasons.length - 1], /** On the smallest phone with the largest words the answers come first, and what they do stands under them. */ tight = short && roomy;
  const shown = last ? <Arrive key={last} fast rise={0} side={k.tick} style={styles.shows}><View style={styles.showsPic}><Pic id={serves[last].move} box={short ? k.picMid : k.picBig} plain /></View><View style={styles.grow}><Txt role="bodyStrong">{nameOf(serves[last].move)}</Txt><Txt tone="soft" testID="act-says">{serves[last].does}</Txt></View></Arrive> : null;
  return <Ask shell={shell} tone={paper.people} testID="first-reasons" foot={<Next off={!a.reasons.length} onPress={next} />}><Say as="lead" why={last ? undefined : 'Pick as many as you like. The first one leads.'}>What do you want strength for?</Say>
    {tight ? null : shown}
    <View><Rule ink />{REASONS.map((r) => { const place = r.id === 'unsure' ? 0 : a.reasons.indexOf(r.id) + 1, on = a.reasons.includes(r.id); return <Tap key={r.id} role="checkbox" testID={`reason-${r.id}`} chosen={on} label={[r.title, r.detail, place ? `picked ${place}` : ''].filter(Boolean).join('. ')} onPress={() => { const reasons = pickReason(a.reasons, r.id); set({ reasons, goals: goalsFor(reasons) }); }} style={styles.reason}>
      <View style={styles.grow}><Serif as={place === 1 ? 'cue' : 'name'} cap={1.3} tone={on ? 'action' : 'ink'}>{r.title}</Serif>{roomy || short ? null : <Txt role="meta" tone="soft">{r.detail}</Txt>}</View>{place ? <Serif as="lead" cap={1.1} digits tone="action">{`${place}`}</Serif> : on ? <Icon name="check" tone="action" /> : null}</Tap>; })}</View>{tight ? shown : null}</Ask>;
}

/* ---------------- you ---------------- */

function Name({ a, set, next, shell }: Q) {
  const name = a.name.trim(), { short } = useLook();
  return <Ask shell={shell} tone={paper.progress} testID="first-name" foot={<Next label={name ? 'Next' : 'Maybe later'} onPress={next} />}><Say why="Your first name is enough.">What should we call you?</Say>
    <BigField as={short ? 'title' : 'count'} label="Your first name" placeholder="Name" testID="first-name-words" value={a.name} autoCapitalize="words" autoComplete="given-name" onChangeText={(words) => set({ name: words.slice(0, 30) })} onSubmitEditing={() => name && next()} /></Ask>;
}
/** Three answers that share the page between them. */
function Experience({ a, one, shell }: Q) {
  const styles = useStyles(), { short, narrow } = useLook();
  return <Ask shell={shell} tone={paper.today} testID="first-experience"><Say as="cue" why="It sets how hard you start, and how many sets.">Have you done strength training?</Say>
    <View accessibilityRole="radiogroup" style={styles.thirds}>{EXPERIENCES.map((x) => { const on = a.experience === x.id; return <Tap key={x.id} role="radio" testID={`exp-${x.id}`} chosen={on} label={`${x.label}. ${x.detail}`} onPress={() => one({ experience: x.id })} style={[styles.third, on && styles.thirdOn]}><Serif as={narrow ? 'titleShort' : short ? 'lead' : 'title'} cap={1.2} tone={on ? 'action' : 'ink'}>{x.label}</Serif><Txt tone="soft">{x.detail}</Txt></Tap>; })}</View></Ask>;
}
/** Six ages in two columns. */
function Age({ a, set, one, shell }: Q) {
  const styles = useStyles(), { roomy } = useLook();
  return <Ask shell={shell} tone={paper.rest} testID="first-age"><Say why="It sets how long you rest between sets.">How old are you?</Say>
    <View accessibilityRole="radiogroup" style={styles.grid}>{AGES.map((x) => { const on = a.age === x.id; return <Tap key={x.id} role="radio" testID={`age-${x.id}`} chosen={on} label={x.label} onPress={() => one({ age: x.id })} style={[styles.cell, roomy && styles.wide, on && styles.cellOn]}><Serif as="cue" cap={1.25} digits tone={on ? 'action' : 'ink'}>{x.label}</Serif></Tap>; })}</View>
    <View><Links><Link testID="from-health" label="Use Apple Health" spoken="Fill in age and weight from Apple Health" onPress={() => { set({ pounds: HEALTH_SAMPLE.pounds, fromHealth: true }); one({ age: ageBand(HEALTH_SAMPLE.years), pounds: HEALTH_SAMPLE.pounds, fromHealth: true }); }} /></Links><Rather why="Then you start with 75 seconds of rest, which may be more or less than you need." onYes={() => one({ age: 'private' })} /></View></Ask>;
}
/** One number, as large as the page allows, and a scale under it. */
function Weight({ a, set, next, one, shell }: Q) {
  const styles = useStyles(), { short } = useLook(), lb = typeof a.pounds === 'number' ? a.pounds : null, [least, most] = WEIGHT_RANGE[a.units], now = Math.round(a.units === 'lb' ? lb ?? 160 : (lb ?? 160) * KG), put = (n: number) => set({ pounds: a.units === 'lb' ? n : n / KG, fromHealth: false });
  return <Ask low shell={shell} tone={paper.progress} testID="first-weight" foot={<Next label={lb === null ? 'Pull to your weight' : 'Next'} off={lb === null} onPress={next} />}><Say as="cue" why="In a squat or a push-up you lift yourself too, so it counts.">What do you weigh?</Say>
    <View style={styles.huge}><Serif as={short ? 'huge' : 'clock'} cap={1} digits tone={lb === null ? 'soft' : 'ink'}>{now}</Serif><Words broad serif label="Pounds or kilograms" testID="first-units" options={[{ id: 'lb', label: 'lb' }, { id: 'kg', label: 'kg' }]} value={a.units} onChange={(units) => set({ units })} style={styles.units} /></View>
    <Ruler testID="first-weight-slide" label="Your weight" value={now} min={least} max={most} step={1} say={(n) => `${n} ${a.units}`} onChange={put} />
    {a.fromHealth ? <Txt tone="action">{`From Apple Health: ${showWeight(lb ?? 0, a.units)}. Is that right?`}</Txt> : null}
    <Rather why="Then we can’t say how much you lift in push-ups and squats. Nothing else changes." onYes={() => one({ pounds: 'private', fromHealth: false })} /></Ask>;
}

/* ---------------- your body ---------------- */

const SHORTER: Record<LimitId, string> = { floor: 'Getting down to the floor', kneel: 'Kneeling', lie: 'Lying on my back', overhead: 'Reaching overhead', bend: 'Bending forward', grip: 'Holding weights', stand: 'Standing for long', balance: 'Standing on one foot' };
/** What is hard, and right away what comes in its place. */
function Hard({ a, set, next, shell }: Q) {
  const styles = useStyles(), { short } = useLook(), [told, setTold] = useState(!!a.avoid), some = Object.keys(a.limits).length > 0, put = (id: LimitId, word: Limit | null) => { const limits = { ...a.limits }; if (word) limits[id] = word; else delete limits[id]; set({ limits, limitsNone: false }); };
  return <Ask shell={shell} tone={paper.people} testID="first-hard" foot={<Next label={some || a.avoid.trim() ? 'Next' : 'All fine for me'} onPress={() => { if (!some) set({ limitsNone: true }); next(); }} />}><Say as="lead" why="It is left out, and something else works the same muscles.">Is any of this hard for you?</Say>
    <View><Rule ink />{LIMITS.map((x) => { const word = a.limits[x.id], at = limitOf(x.id), id = word === 'help' ? at.move : at.instead; return <View key={x.id} style={styles.under}><Tap role="checkbox" testID={`limit-${x.id}`} chosen={!!word} label={x.label} onPress={() => put(x.id, word ? null : 'cant')} style={styles.hardRow}><Serif as="name" cap={1.3} tone={word ? 'action' : 'ink'} style={styles.grow}>{SHORTER[x.id]}</Serif>{word ? <Icon name="check" tone="action" /> : null}</Tap>
      {word ? <Arrive fast><View style={styles.hardOpen}><Words fits label={`How hard is ${x.echo}?`} testID={`how-${x.id}`} options={LIMIT_WORDS.map((w) => ({ id: w.id, label: w.id === 'cant' ? 'I can’t' : w.id === 'help' ? 'With help' : 'Rather not' }))} value={word} onChange={(w) => put(x.id, w)} /><View style={styles.shows}><Pic id={id} box={short ? k.pic : k.picMid} plain /><Txt style={styles.grow} testID="act-says">{word === 'help' ? `${nameOf(id)}, with ${at.help}.` : `${nameOf(id)} instead. ${sentence(at.why)}.`}</Txt></View></View></Arrive> : null}</View>; })}</View>
    {told ? <Field label="What a doctor or therapist told you to avoid" placeholder="In your own words" testID="first-avoid" multiline value={a.avoid} onChangeText={(avoid) => set({ avoid })} /> : <Links><Link testID="told-avoid" label="A doctor told me to avoid something" onPress={() => setTold(true)} /></Links>}</Ask>;
}
/** Parts of the body as large words in two columns. */
function Sore({ a, set, next, one, shell }: Q) {
  const styles = useStyles(), { roomy } = useLook(), some = a.areas.length > 0;
  return <Ask low shell={shell} tone={paper.rest} testID="first-sore" foot={<Next label={some ? 'Next' : 'Nothing right now'} onPress={() => { if (!some) one({ areas: [], areasNone: true, areasPrivate: false, worsening: null }); else next(); }} />}><Say why="Old injuries, sore spots or surgeries.">Anything to be gentle with?</Say>
    <View accessibilityLabel="Places" style={styles.grid}>{AREAS.map((x) => { const on = a.areas.includes(x.key); return <Tap key={x.key} role="checkbox" testID={`area-${x.key}`} chosen={on} label={x.label} onPress={() => set({ areas: toggle(a.areas, x.key), areasNone: false, areasPrivate: false, worsening: null })} style={[styles.place, roomy && styles.wide]}><View style={[styles.placeWord, on && styles.placeOn]}><Serif as="cue" cap={1.25} tone={on ? 'care' : 'ink'}>{x.label}</Serif></View></Tap>; })}</View>
    <Rather why="Then we can’t leave out movements that might hurt. Start light, and stop anything that causes pain." onYes={() => one({ areas: [], areasNone: false, areasPrivate: true, worsening: null })} /></Ask>;
}
const URGENT = ['Chest pain or pressure, severe or unusual shortness of breath, or fainting', 'Sudden weakness or numbness in your face, arm or leg, or trouble speaking', 'New numbness around your groin or buttocks, or new bladder or bowel problems', 'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine', 'A limb that looks deformed, or is cold, pale or numb'];
const Urgent = () => { const styles = useStyles(); return <Aside tone="stop"><View style={styles.urgent}><Serif as="name" tone="stop">Call 911 now for</Serif>{URGENT.map((x) => <Txt key={x} role="meta">{x}</Txt>)}<Txt role="meta" tone="soft">Form can’t assess symptoms. If you’re unsure, contact a doctor.</Txt></View></Aside>; };
function Check({ a, one, shell }: Q) {
  const styles = useStyles();
  return <Ask shell={shell} tone={paper.people} testID="first-check" foot={<View accessibilityRole="radiogroup" style={styles.answers}>{([['no', 'No, it’s been like this a while'], ['yes', 'Yes'], ['unsure', 'I’m not sure']] as const).map(([id, label]) => <Act key={id} kind="line" testID={`worse-${id}`} label={label} onPress={() => one({ worsening: id })} />)}</View>}><Say as="lead" why="If it is, someone should look at it before you train it.">{`Is your ${areasPhrase(a.areas)} new, severe or getting worse?`}</Say><Urgent /></Ask>;
}
function Pause({ a, next, shell }: Q) {
  return <Ask shell={shell} tone={paper.people} testID="first-pause" foot={<Next label="Go on" onPress={next} />}><Say why={`Someone should look at your ${areasPhrase(a.areas)} before you train it. You can still make your plan, and it waits until you’ve been seen.`}>Let’s get that checked first</Say><Urgent /></Ask>;
}

/* ---------------- where, with what and when ---------------- */

/** Three words, as large as they fit. */
function Where({ a, set, next, shell }: Q) {
  const styles = useStyles(), { short } = useLook();
  return <Ask low shell={shell} tone={paper.today} testID="first-places" foot={<Next off={!a.places.length} onPress={next} />}><Say as="cue" why="Pick more than one if you like.">Where will you train?</Say>
    <View>{PLACES.map((p) => { const on = a.places.includes(p.id); return <Tap key={p.id} role="checkbox" testID={`first-place-${p.id}`} chosen={on} label={p.label} onPress={() => set({ places: toggle(a.places, p.id) })} style={styles.where}><Serif as={short ? 'countShort' : 'huge'} cap={1} tone={on ? 'action' : 'ink'} style={styles.grow}>{p.label}</Serif>{on ? <Icon name="check" tone="action" box={k.slide} /> : null}</Tap>; })}</View></Ask>;
}
function Gear({ a, set, next, shell, place }: Q & { place: Place }) {
  const styles = useStyles(), { roomy } = useLook(), mine = a.gear[place], none = mine.includes('none'), [last, setLast] = useState<string | null>(() => mine.find((x) => gearOf(x)) ?? null), item = last && mine.includes(last) ? gearOf(last) : null, put = (ids: readonly string[]) => set({ gear: { ...a.gear, [place]: ids } }), count = mine.filter((x) => x !== 'none').length;
  return <Ask shell={shell} tone={place === 'outdoors' ? paper.progress : paper.people} testID={`first-gear-${place}`} foot={<Next label={mine.length || a.gearNote[place] ? 'Next' : place === 'outdoors' ? 'Nothing, just space' : place === 'gym' ? 'I’m not sure yet' : 'Nothing yet'} onPress={() => { if (!mine.length) put(['none']); next(); }} />}><Say as="lead">{place === 'home' ? 'What do you have at home?' : place === 'gym' ? 'What does your gym have?' : 'What can you use outdoors?'}</Say>
    <View style={styles.opens}><Serif as="count" cap={1.1} digits tone="action">{`${opens(a.places.flatMap((p) => a.gear[p]).filter((x) => x !== 'none'))}`}</Serif><Txt style={styles.grow} accessibilityLiveRegion="polite" testID="act-says">{item && count ? `movements open to you. ${item.says}` : 'movements open to you with no equipment at all.'}</Txt></View>
    {GEAR[place].map((g) => <View key={g.title}><Rule ink /><Txt role="bodyStrong" accessibilityRole="header" style={styles.kitHead}>{g.title}</Txt><View style={styles.kit}>{g.items.map((id) => { const on = mine.includes(id), it = gearOf(id); return <Tap key={id} role="checkbox" chosen={on} testID={`have-${id}`} label={it.label} onPress={() => { put(toggle(mine.filter((x) => x !== 'none'), id)); setLast(id); }} style={roomy ? styles.kitWide : styles.kitOne}><Image source={kitArt[id]} resizeMode="contain" accessible={false} style={styles.kitArt} /><View style={[styles.kitName, on && styles.kitOn]}><Txt role={on ? 'bodyStrong' : 'meta'} tone={on ? 'action' : 'ink'} style={roomy ? undefined : styles.center}>{it.label}</Txt></View></Tap>; })}</View></View>)}
    <Field label="Something else?" placeholder="Type what it is" testID="gear-note" value={a.gearNote[place]} onChangeText={(words) => set({ gearNote: { ...a.gearNote, [place]: words }, ...(none ? { gear: { ...a.gear, [place]: [] } } : null) })} /></Ask>;
}
const COUNT = ['No days', 'One day', 'Two days', 'Three days', 'Four days', 'Five days', 'Six days', 'Every day'];
/** The week as needles on a line. A day you train stands up. */
function Days({ a, set, next, shell }: Q) {
  const styles = useStyles(), { short, narrow } = useLook(), many = a.days.length > 5, high = short ? k.chartShort : k.restFigure;
  return <Ask low shell={shell} tone={paper.today} testID="first-days" foot={<Next label={many && !a.keepDays ? 'Keep these days' : 'Next'} off={!a.days.length} onPress={() => { if (many) set({ keepDays: true }); next(); }} />}><Say as="cue">Which days suit you?</Say>
    <Serif as={short ? 'title' : 'count'} cap={1.05} testID="how-many">{COUNT[a.days.length]}</Serif>
    <View><View accessibilityLabel="Days you train" style={[styles.week, { height: high }]}>{DAYS.map((d) => { const on = a.days.includes(d.id); return <Tap key={d.id} role="checkbox" testID={`train-${d.id}`} chosen={on} label={d.name} onPress={() => set({ days: inOrder(toggle(a.days, d.id)), keepDays: false })} style={styles.dayTap}>{on ? <Arrive fast rise={k.slide} style={styles.needle}><View style={styles.needleHead} /><View style={styles.needleStem} /></Arrive> : <View style={styles.needleNone} />}</Tap>; })}</View><Rule ink />
      <View style={styles.week}>{DAYS.map((d) => <View key={d.id} style={styles.dayName}><Steady to={1.1}><Txt role={a.days.includes(d.id) ? 'bodyStrong' : 'body'} tone={a.days.includes(d.id) ? 'ink' : 'soft'}>{narrow ? d.short.slice(0, 2) : d.short.slice(0, 3)}</Txt></Steady></View>)}</View></View>
    <Txt testID="week-says" accessibilityLiveRegion="polite">{a.days.length === 2 || a.days.length === 3 ? `${weekSays(a.days)} That is enough to get stronger.` : weekSays(a.days)}</Txt></Ask>;
}
/** Three lengths. The one that is chosen is the large one. */
function Time({ a, one, shell }: Q) {
  const styles = useStyles(), { short, roomy } = useLook(), /** With the largest words the numbers give way, so no word is broken. */ chosen = roomy ? (short ? 'countShort' : 'count') : short ? 'huge' : 'clock', lengths = [20, 30, 45] as const;
  return <Ask low shell={shell} tone={paper.rest} testID="first-time"><Say as="lead" why={short && roomy ? undefined : 'On a normal day. A shorter one is always a tap away.'}>How long do you have?</Say>
    <View accessibilityRole="radiogroup"><Rule ink />{lengths.map((n) => { const on = a.minutes === n; return <Tap key={n} role="radio" testID={`time-${n}`} chosen={on} label={`${n} minutes, ${MOVES_IN[n]} movements`} onPress={() => one({ minutes: n })} style={styles.length}><Serif as={on ? chosen : 'countShort'} cap={1} digits tone={on ? 'action' : 'ink'}>{`${n}`}</Serif><View style={styles.grow}><Txt role="bodyStrong" tone={on ? 'action' : 'ink'}>minutes</Txt>{short && roomy ? null : <Txt tone="soft">{`${MOVES_IN[n]} movements`}</Txt>}</View>{on ? <Icon name="check" tone="action" box={k.slide} /> : null}</Tap>; })}</View></Ask>;
}
const names = (days: readonly DayKey[]) => { const list = DAYS.filter((d) => days.includes(d.id)).map((d) => (days.length > 2 ? d.short : d.name)); return list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0] ?? ''; };
function Remind({ a, set, next, shell }: Q) {
  const styles = useStyles(), { short, narrow } = useLook();
  return <Ask low shell={shell} tone={paper.people} testID="first-remind" foot={<Next label={a.remindOn ? 'Remind me' : 'Go on without'} onPress={next} />}><Say as="lead" why={a.remindOn ? `One note on the days you train: ${names(a.days)}.` : 'No notes, then. You can turn them on later.'}>When should we remind you?</Say>
    {a.remindOn ? <><Serif as={short || narrow ? 'count' : 'huge'} cap={1} digits testID="remind-time">{clock(a.remindAt)}</Serif><Ruler testID="remind-slide" label="Time of the reminder" value={a.remindAt} min={300} max={1260} step={15} tall={4} say={clock} onChange={(remindAt) => set({ remindAt })} /></> : null}
    <View><Rule ink /><View style={styles.onOff}><View style={styles.grow}><Serif as="name">Reminders</Serif><Txt role="meta" tone="soft">Your phone asks you to allow them, too</Txt></View><OnOff testID="remind-on" label="Reminders" on={a.remindOn} onChange={(remindOn) => set({ remindOn })} /></View></View></Ask>;
}

/* ---------------- the plan ---------------- */

const because = (a: Told, plan: Plan): { id: Step; title: string; sub: string }[] => [
  { id: 'reasons', title: `For ${sayReasons(a.reasons)}`, sub: `${plan.moves[0]?.name ?? 'It'} comes first` }, { id: 'experience', title: EXPERIENCES.find((x) => x.id === a.experience)?.label ?? 'New to it', sub: `${plan.moves[0]?.sets ?? 2} sets of each` },
  ...(Object.keys(a.limits) as LimitId[]).map((x) => ({ id: 'hard' as const, title: SHORTER[x], sub: a.limits[x] === 'help' ? `With ${limitOf(x).help}` : 'Nothing here asks for it' })), ...(a.areas.length ? [{ id: 'sore' as const, title: `Your ${areasPhrase(a.areas)}`, sub: plan.onHold ? 'Waits until it’s checked' : 'Gentler movements around it' }] : []),
  { id: 'places', title: a.places.map((p) => PLACES.find((x) => x.id === p)!.label).join(' and ') || 'Anywhere', sub: 'Only what you have there' }, { id: 'time', title: `${plan.minutes} minutes`, sub: `${plan.rest} seconds of rest between sets` }, { id: 'remind', title: a.remindOn ? `A reminder at ${clock(a.remindAt)}` : 'No reminders', sub: names(a.days) },
];
/** Today as it will be: the person goes through it, and the name that grows says what it is for. */
function PlanMade({ a, next, go, shell, plan }: Q) {
  const styles = useStyles(), edge = useGutter(), { calm, short, roomy, narrow } = useLook(), { height } = useWindowDimensions(), [still, setStill] = useState(false), { at, pick, beat } = useRounds(plan.moves.length, !calm && !still), m = plan.moves[at];
  if (!m) return <Ask shell={shell} tone={paper.people} testID="first-plan" foot={<Next label="Keep my answers" onPress={next} />}><Say why={`Nothing is safe to start until your ${areasPhrase(a.areas)} has been looked at.`}>Your plan waits for now</Say><Because list={because(a, plan)} go={go} /></Ask>;
  return <View testID="first-plan" style={styles.page}><Ground tone={paper.today} /><ScrollView testID="first-plan-scroll" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: SAFE.top, paddingBottom: space.s24 }}>
    <View style={{ paddingHorizontal: edge }}><View testID="first-back" style={styles.planBack}><Link icon="chevron-left" label="Back" onPress={() => shell.onBack?.()} /></View><Txt role="bodyStrong" tone="action" testID="reply">{a.name.trim() ? `Made for you, ${a.name.trim()}` : 'Made for you'}</Txt><Serif as={short ? 'leadShort' : 'title'} cap={narrow ? 1.05 : 1.15} accessibilityRole="header">Your first workout</Serif><Txt tone="soft" digits>{`${names(a.days)}, ${plan.minutes} minutes`}</Txt></View>
    <Figure id={m.id} h={short || roomy ? k.restFigure * 0.62 : Math.min(height * 0.33, k.restFigure * 1.2)} beat={beat} />
    <View style={[styles.planBody, { paddingHorizontal: edge }]}>{plan.onHold ? <Aside tone="care"><Txt role="bodyStrong" tone="care">Get checked before you start</Txt><Txt>You can read this plan now. It won’t start until you tell us you’ve been seen.</Txt></Aside> : null}
      <View testID="plan-moves"><Rule ink />{plan.moves.map((x, i) => { const on = i === at, much = `${x.sets} x ${x.amount}${x.unit === 'seconds' ? ' sec' : ''}`; return <Tap key={x.id} testID={`plan-${i}`} chosen={on} label={`${x.name}, ${much}`} onPress={() => { setStill(true); pick(i); }} style={styles.planRow}><View style={styles.planName}><Serif as={on ? 'lead' : 'name'} cap={narrow ? 1.1 : 1.3} style={styles.grow}>{x.name}</Serif><Txt role="meta" tone="soft" digits>{much}</Txt></View>{on ? <Arrive fast><Txt>{[x.why, x.instead, x.gentler].filter(Boolean).join(' ')}</Txt></Arrive> : null}</Tap>; })}<Txt tone="soft" style={styles.planNote}>You find your weights as you go.</Txt></View>
      <Because list={because(a, plan)} go={go} /></View></ScrollView>
    <View style={[styles.helloFoot, { paddingHorizontal: edge }]}><Next label={plan.onHold ? 'Keep it for later' : 'Keep this plan'} onPress={next} /></View></View>;
}
function Because({ list, go }: { list: ReturnType<typeof because>; go: (to: Step) => void }) {
  return <View testID="because"><Txt role="sectionTitle" accessibilityRole="header">Why it looks like this</Txt><Rule ink />{list.map((x, i) => <Row key={`${x.id}${i}`} serif={false} testID={`because-${x.id}`} title={x.title} sub={x.sub} spoken={`${x.title}. ${x.sub}. Change it`} onPress={() => go(x.id)} />)}</View>;
}
function Save({ a, set, next, shell }: Q) {
  const styles = useStyles(), health = a.areas.length > 0 || !!a.avoid, [typing, setTyping] = useState(false);
  return <Ask low shell={shell} tone={paper.progress} testID="first-save" foot={<Act kind="line" testID="first-next" label="Keep it on this phone" onPress={next} />}><Say why={typing ? undefined : 'Sign in, and it follows you to any phone. We get your name and email, nothing else.'}>Keep your plan</Say>
    <SignIn fresh onEmail={setTyping} onDone={({ by, name }) => { set({ signedIn: by, name: a.name || name || '' }); next(); }} />
    {health ? <View style={styles.onOff}><View style={styles.grow}><Txt role="bodyStrong">Keep what to be gentle with, too</Txt><Txt role="meta" tone="soft">{a.keepHealth ? 'Private. Never sold or used for ads.' : 'Off, it stays on this phone.'}</Txt></View><OnOff testID="keep-health" label="Keep what to be gentle with in my account, too" on={a.keepHealth} onChange={(keepHealth) => set({ keepHealth })} /></View> : null}</Ask>;
}

/* ---------------- someone who has been here before ---------------- */

function Back({ go, onReturn }: Q & { onReturn: () => void }) {
  const styles = useStyles(), edge = useGutter(), { s } = useForm(), { short } = useLook(), [inside, setInside] = useState(false), w = todays(s), open = w && !w.done ? w : nextWorkout(s);
  return <View testID={inside ? 'first-returned' : 'first-back-in'} style={styles.page}><Ground tone={paper.progress} /><View style={[styles.brand, { left: edge }]}><Wordmark /></View><ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.backRoom, { paddingHorizontal: edge }]}>
    {inside && open ? <Figure id={open.moves[0].id} h={k.restFigure} /> : null}<Serif as={inside ? 'title' : short ? 'countShort' : 'huge'} cap={1.05} accessibilityRole="header">{inside ? `Hello again${s.profile.name ? `, ${s.profile.name}` : ''}` : 'Welcome back'}</Serif>
    <Txt tone="soft">{inside ? `${plural(s.sessions.length, 'workout')} came with you.${open ? ` Next is ${open.name.toLowerCase()}, on ${longDay(open.date)}.` : ''}` : 'Sign in the way you did before. Your plan and every workout come with you.'}</Txt>{inside ? null : <SignIn onDone={() => setInside(true)} />}</ScrollView>
    <View style={[styles.helloFoot, { paddingHorizontal: edge }]}>{inside ? <Act testID="carry-on" label="Carry on" onPress={onReturn} /> : <Act kind="line" testID="first-new" label="I’m new here" onPress={() => go('welcome')} />}</View></View>;
}
const useStyles = makeStyles(({ c, roomy, short }) => ({
  all: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, mid: { justifyContent: 'center' }, center: { textAlign: 'center' as const }, page: { flex: 1, backgroundColor: c.panel }, brand: { position: 'absolute', zIndex: 1, top: SAFE.top }, helloFoot: { paddingTop: space.s8, paddingBottom: SAFE.bottom },
  forWords: { paddingTop: short ? space.s4 : space.s12 }, forRow: { minHeight: short ? undefined : k.slide, justifyContent: 'center' }, under: { borderBottomWidth: line.thin, borderBottomColor: hair },
  shows: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, showsPic: { flexShrink: 0 }, reason: { minHeight: k.tap, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: short ? space.s4 : space.s8, borderBottomWidth: line.thin, borderBottomColor: hair },
  thirds: { flexGrow: 1 }, third: { flexGrow: 1, minHeight: k.dayRow, justifyContent: 'center', borderTopWidth: line.thin, borderTopColor: rail, paddingVertical: space.s8 }, thirdOn: { borderTopWidth: line.heavy, borderTopColor: c.action },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s16 }, cell: { width: '46%' as const, flexGrow: 1, minHeight: short ? k.tap : k.picBig, justifyContent: 'flex-end', borderBottomWidth: line.thin, borderBottomColor: rail, paddingBottom: space.s8 }, cellOn: { borderBottomWidth: line.heavy, borderBottomColor: c.action }, wide: { width: '100%' },
  huge: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }, units: { width: k.corner }, hardRow: { minHeight: k.tap + space.s4, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, hardOpen: { gap: space.s8, paddingBottom: space.s12 },
  place: { width: '46%' as const, flexGrow: 1, minHeight: k.tap, justifyContent: 'center' }, placeWord: { alignSelf: 'flex-start', borderBottomWidth: line.heavy, borderBottomColor: clear }, placeOn: { borderBottomColor: c.care }, urgent: { gap: space.s8 }, answers: { gap: space.s8 },
  where: { flexDirection: 'row', alignItems: 'center', borderTopWidth: line.thin, borderTopColor: rail, paddingVertical: space.s4, minHeight: k.dayRow }, opens: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, kitHead: { paddingVertical: space.s8 }, kit: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.s12 }, kitOne: { width: '33.33%' as const, alignItems: 'center', gap: space.s4, paddingHorizontal: space.s4 }, kitWide: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: space.s12 }, kitArt: { width: k.picMid, height: k.picMid }, kitName: { borderBottomWidth: line.heavy, borderBottomColor: clear, paddingBottom: space.s2 }, kitOn: { borderBottomColor: c.action },
  week: { flexDirection: 'row' }, dayTap: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' }, needle: { height: '86%' as const, alignItems: 'center' }, needleHead: { width: k.small / 2, height: k.small / 2, borderRadius: k.small, backgroundColor: c.action }, needleStem: { flex: 1, width: line.heavy, backgroundColor: c.action }, needleNone: { width: k.head1, height: k.head1, borderRadius: k.head1, borderWidth: line.mid, borderColor: rail, marginBottom: space.s8 }, dayName: { flex: 1, alignItems: 'center', paddingTop: space.s8 },
  length: { flexDirection: 'row', alignItems: 'center', gap: space.s16, borderBottomWidth: line.thin, borderBottomColor: hair, paddingVertical: space.s4, minHeight: k.dayRow }, onOff: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 },
  planBack: { alignSelf: 'flex-start' }, planBody: { gap: space.s24 }, planRow: { paddingVertical: space.s8, borderBottomWidth: line.thin, borderBottomColor: hair, minHeight: k.tap, justifyContent: 'center' }, planName: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'baseline' as const, gap: roomy ? 0 : space.s12 }, planNote: { paddingTop: space.s8 }, backRoom: { flexGrow: 1, justifyContent: 'flex-end', paddingTop: SAFE.top + k.tap, paddingBottom: space.s16, gap: space.s16 },
}));
