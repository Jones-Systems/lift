// The first time someone opens the app. It starts with why they want to get strong. Every question is one full page of color with
// wide answers, a staircase at the top goes up with each one, and at the end the plan stands there as the real Today will.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Image, Platform, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import { announceScreen } from '../../gallery/announce';
import { useInputType } from '../../variants/a/theme';
import { clock } from '../../whole/areas/today/changes';
import { longDay } from '../../whole/core/dates';
import { nameOf, nextWorkout, plural, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { FirstLaunchProps } from '../../whole/first';
import { opening } from '../../whole/first/why/address';
import { kitArt } from '../../whole/first/why/kitArt';
import { AGES, AREAS, areasPhrase, DAYS, EXPERIENCES, GEAR, gearOf, inOrder, KG, LIMITS, LIMIT_WORDS, limitOf, MOVES_IN, onHold, PLACES, restOf, toggle, understand, WEIGHT_RANGE, weekSays, type DayKey, type LimitId, type PageId, type Place, type Plan } from '../../whole/first/why/model';
import { Arrive, Icon, Slide, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { REASONS, reasonOf } from '../../whole/paywall/reasons';
import { SignIn } from '../../whole/SignIn';
import { Wordmark } from '../shared/Logo';
import { useRounds } from '../shared/person/useRounds';
import { wash } from '../shared/tokens';
import { Band, Scroll, useGrow, type Tone } from './alive';
import { Ask, Flip } from './Lead';
import { Hero } from './Hero';
import { Line } from './Lines';
import { pickReason, Why } from './More';
import { join } from './say';
import { Stand } from './Stand';
import { big, gutter, k, SAFE, sizes } from './tokens';
import { goalsFor, hearReasons, nothing, planFor, resultFor, sampleTold, SHOWN, type Told } from './why';
import { Act, Big, Choose, Count, Head, Pad, Round, Title, Word } from './words';

const STEPS = ['welcome', 'reasons', 'name', 'experience', 'age', 'weight', 'hard', 'sore', 'check', 'pause', 'places', 'gear-home', 'gear-gym', 'gear-outdoors', 'days', 'time', 'remind', 'plan', 'save', 'back'] as const;
type Step = (typeof STEPS)[number];
const NAMES: Record<Step, string> = { welcome: 'Welcome', reasons: 'What it’s for', name: 'Your name', experience: 'Experience', age: 'Your age', weight: 'Your weight', hard: 'Hard movements', sore: 'Being careful', check: 'Is it getting worse', pause: 'Get it checked first', places: 'Places', 'gear-home': 'What you have at home', 'gear-gym': 'What the gym has', 'gear-outdoors': 'What you can use outdoors', days: 'Your days', time: 'Time', remind: 'Reminders', plan: 'Your first workout', save: 'Keep your plan', back: 'Welcome back' };
/** What the microphone pretends to hear in this preview, and the planner's own name for the question. */
const SPOKEN: Partial<Record<Step, { say: string; page?: PageId }>> = { reasons: { say: 'A big trip in May, and I want to keep up with my grandkids' }, name: { say: 'My name is Alex', page: 'name' }, experience: { say: 'I used to go, on and off, a while ago', page: 'experience' }, age: { say: 'I’m 58', page: 'about' }, weight: { say: '168 pounds', page: 'about' }, hard: { say: 'I can’t get down to the floor', page: 'limits' }, sore: { say: 'My knee, and sometimes my lower back', page: 'careful' }, places: { say: 'At home mostly, and outside when it’s warm', page: 'places' }, 'gear-home': { say: 'I have dumbbells, a bench and a chair', page: 'gear-home' }, days: { say: 'Monday, Wednesday and Friday', page: 'week' }, time: { say: 'About half an hour', page: 'time' } };
const TONE: readonly Tone[] = ['aqua', 'leaf', 'sun', 'fresh', 'glow'];
const routeOf = (a: Told): Step[] => STEPS.filter((x) => (x === 'back' ? false : x === 'check' ? a.areas.length > 0 : x === 'pause' ? onHold(a) : x.startsWith('gear-') ? a.places.includes(x.slice(5) as Place) : true));
const begin = (): { step: Step; a: Told } => { const q = new URLSearchParams(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.search : ''), step = STEPS.find((x) => x === q.get('step')) ?? 'welcome', bare = step === 'welcome' || q.get('with') === 'nothing'; return { step, a: bare ? nothing : { ...sampleTold, ...(q.get('with') ? { ...opening().answers, name: 'Alex', goals: sampleTold.goals } : null) } }; };
type Q = { a: Told; set: (patch: Partial<Told>) => void; next: () => void; /** A tap is the whole answer. */ one: (patch: Partial<Told>) => void; go: (to: Step) => void; plan: Plan; frame: { at: number; of: number; onBack?: () => void; onTalk?: () => void } };

export function First({ onDone }: FirstLaunchProps) {
  const [from] = useState(begin), [step, setStep] = useState<Step>(from.step), [a, setA] = useState(from.a), [talk, setTalk] = useState(false), [fixing, setFixing] = useState(false), { endFirst } = useForm(), route = routeOf(a), at = route.indexOf(step), plan = useMemo(() => planFor(a), [a]), spoken = SPOKEN[step], timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => { const id = setTimeout(() => announceScreen(NAMES[step]), 0); return () => clearTimeout(id); }, [step]); useEffect(() => () => clearTimeout(timer.current), []);
  const set: Q['set'] = (patch) => setA((was) => ({ ...was, ...patch })), to = (x: Step) => { clearTimeout(timer.current); setTalk(false); setStep(x); };
  /** Someone who came back from the plan to change one answer goes straight back to it, unless the answer asks for more. */
  const after = (now: Told) => { const list = routeOf(now), follows = list[list.indexOf(step) + 1]; if (fixing && !(follows === 'check' || follows === 'pause' || follows?.startsWith('gear-'))) { setFixing(false); to('plan'); } else to(follows ?? 'save'); };
  const q: Q = { a, set, plan, next: () => (step === 'save' ? onDone(resultFor(a)) : after(a)), one: (patch) => { const now = { ...a, ...patch }; setA(now); clearTimeout(timer.current); timer.current = setTimeout(() => after(now), k.answered); }, go: (x) => { setFixing(step === 'plan'); to(x); }, frame: { at, of: route.length - 1, onBack: at > 0 ? () => to(route[at - 1]) : undefined, onTalk: spoken ? () => setTalk(true) : undefined } };
  const read = (words: string): { patch: Partial<Told>; heard: string[] } => { if (step === 'reasons') { const list = hearReasons(words); return { patch: list.length ? { reasons: list, goals: goalsFor(list) } : {}, heard: list.map((x) => reasonOf(x).title) }; } return spoken?.page ? understand(spoken.page, words, a) : { patch: {}, heard: [] }; };
  return <View style={sizes.fill}><Page key={step} step={step} q={q} onReturn={() => endFirst((f) => f)} />{talk && spoken ? <Talk sample={spoken.say} read={(words) => read(words).heard} onClose={() => setTalk(false)} onUse={(words) => { set(read(words).patch); setTalk(false); }} /> : null}</View>;
}
function Page({ step, q, onReturn }: { step: Step; q: Q; onReturn: () => void }) {
  switch (step) {
    case 'welcome': return <Welcome {...q} />; case 'reasons': return <Reasons {...q} />; case 'name': return <Name {...q} />; case 'experience': return <Experience {...q} />; case 'age': return <Age {...q} />; case 'weight': return <Weight {...q} />; case 'hard': return <Hard {...q} />; case 'sore': return <Sore {...q} />; case 'check': return <Check {...q} />; case 'pause': return <Pause {...q} />;
    case 'places': return <Places {...q} />; case 'gear-home': return <Gear {...q} place="home" />; case 'gear-gym': return <Gear {...q} place="gym" />; case 'gear-outdoors': return <Gear {...q} place="outdoors" />; case 'days': return <Week {...q} />; case 'time': return <Time {...q} />; case 'remind': return <Remind {...q} />; case 'plan': return <Made {...q} />; case 'save': return <Save {...q} />; case 'back': return <Back {...q} onReturn={onReturn} />;
  }
}

/* ---------------- what every question stands on ---------------- */

/** One small step for each question. They go up as the answers come. */
function Stairs({ at, of }: { at: number; of: number }) { const styles = useStyles(); return <View accessible accessibilityLabel={`Question ${at} of ${of}`} style={styles.stairs}>{Array.from({ length: of }, (_, i) => <View key={i} style={[styles.stair, { height: k.stair + ((i + 1) / of) * k.stairUp }, i < at && styles.stairOn]} />)}</View>; }
const SAFETY = ['first-check', 'first-pause', 'first-plan'];
function Question({ at, of, onBack, onTalk, title, line, children, foot, testID }: Q['frame'] & { title: string; line?: string; children?: ReactNode; foot?: ReactNode; testID: string }) {
  const styles = useStyles(), tone = TONE[at % TONE.length], { roomy, short } = useLook(), /** With the largest words on a small phone only what keeps someone safe is said. */ said = roomy && short && !SAFETY.includes(testID) ? undefined : line, [high, setHigh] = useState(100);
  return <View testID={testID} style={styles.page}><Scroll testID={`${testID}-scroll`} foot={foot ? high : SAFE.bottom + space.s24}><Band id="ask" first tone={tone} style={styles.ask}><View style={[styles.top, { paddingTop: SAFE.top }]}>{onBack ? <Round icon="chevron-left" on="white" label="Back to the last question" testID="first-back" onPress={onBack} /> : <View style={styles.side} />}<Stairs at={at} of={of} />{onTalk ? <Round icon="mic" on="white" label="Say or type your answer" testID="talk" onPress={onTalk} /> : <View style={styles.side} />}</View>
      <View style={styles.words}><Title maxFontSizeMultiplier={roomy ? 1.5 : undefined}>{title}</Title>{said ? <Txt>{said}</Txt> : null}</View></Band>{children}</Scroll>
    {foot ? <View onLayout={(e) => setHigh(Math.round(e.nativeEvent.layout.height))} style={styles.foot}>{foot}</View> : null}</View>;
}
const Next = ({ label = 'Next', off, onPress }: { label?: string; off?: boolean; onPress: () => void }) => <Act testID="first-next" label={label} disabled={off} onPress={onPress} />;
/** One answer from edge to edge. It turns green when it is picked. */
export function Wide({ title, sub, on, many, onPress, testID, left, children }: { left?: ReactNode; title: string; sub?: string; on: boolean; many?: boolean; onPress: () => void; testID: string; children?: ReactNode }) {
  const styles = useStyles();
  return <View style={[styles.wide, on && styles.wideOn]}><Tap role={many ? 'checkbox' : 'radio'} chosen={on} testID={testID} label={[title, sub].filter(Boolean).join('. ')} onPress={onPress} style={styles.wideTap}>{left}<View style={styles.grow}><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'}>{title}</Txt>{sub ? <Txt role="meta" tone={on ? 'onAction' : 'soft'}>{sub}</Txt> : null}</View>{on ? <Icon name="check" tone="onAction" /> : many ? <Icon name="plus" tone="action" /> : null}</Tap>{children}</View>;
}
/** Leaving something out is fine. What it costs is said first. */
function Rather({ why, onYes }: { why: string; onYes: () => void }) { const [open, setOpen] = useState(false); return <Pad tight>{open ? <Arrive fast><Txt>{why}</Txt><Word testID="rather-yes" label="Leave it out" onPress={onYes} /></Arrive> : <Word testID="rather" label="I’d rather not say" onPress={() => setOpen(true)} />}</Pad>; }

/* ---------------- why ---------------- */

const WHY = REASONS.filter((x) => x.id !== 'unsure');
/** One huge word for each reason, with the person doing it right in front. */
function Welcome({ next, go }: Q) {
  const styles = useStyles(), { calm, short, roomy, width: w } = useLook(), [room, setRoom] = useState(0), { at, beat } = useRounds(WHY.length, !calm), now = WHY[at], { word, move } = SHOWN[now.id], as = Math.min((w - gutter * 2) / (word.length * 0.46), short ? big.hero : big.behindShort);
  return <View testID="first-welcome" style={[styles.page, styles.hello]}><View style={styles.brand}><Wordmark /></View>
    <View style={styles.title}><Title maxFontSizeMultiplier={roomy ? 1.1 : undefined}>Get strong for what you love</Title></View>
    <View onLayout={(e) => setRoom(e.nativeEvent.layout.height)} style={styles.grow}>{room > k.helloLeast ? <><Arrive key={now.id} fast rise={40} style={styles.word}><Big as={as} cap={1} tone="action" accessibilityLabel={now.title}>{word}</Big></Arrive><View style={styles.front}><Stand id={move} w={w} h={room - as * 0.42} beat={beat} warm plain testID="hello-person" /></View></> : null}</View>
    <View style={styles.helloFoot}>{roomy ? null : <Arrive key={now.id} fast><Txt role="sectionTitle" style={styles.center}>{now.title}</Txt></Arrive>}<Act testID="first-next" label="Start with why" onPress={next} /><Word testID="have-account" label={roomy ? 'I have an account' : 'I already have an account'} onPress={() => go('back')} style={sizes.middle} /></View></View>;
}
function Reasons({ a, set, next, frame }: Q) {
  return <Question {...frame} testID="first-reasons" title="Why do you want to get strong?" line="Pick as many as you like. The first one leads your plan." foot={<Next off={!a.reasons.length} onPress={next} />}>{REASONS.map((r) => <Why key={r.id} id={r.id} list={a.reasons} onPick={(id) => { const reasons = pickReason(a.reasons, id); set({ reasons, goals: goalsFor(reasons) }); }} />)}</Question>;
}

/* ---------------- you ---------------- */

function Name({ a, set, next, frame }: Q) {
  const styles = useStyles(), type = useInputType('pageTitle'), { c } = useLook(), name = a.name.trim();
  return <Question {...frame} testID="first-name" title="What should we call you?" foot={<Next label={name ? 'Next' : 'Maybe later'} onPress={next} />}><View style={styles.field}><TextInput testID="first-name-words" accessibilityLabel="Your first name" placeholder="First name" placeholderTextColor={c.soft} value={a.name} autoCapitalize="words" autoComplete="given-name" onChangeText={(words) => set({ name: words.slice(0, 30) })} onSubmitEditing={() => name && next()} {...type.scaling} style={[type.style, styles.input, { color: c.ink }]} /></View></Question>;
}
const Experience = ({ a, one, frame }: Q) => <Question {...frame} testID="first-experience" title="Have you lifted weights before?" line="It sets how hard you start.">{EXPERIENCES.map((x) => <Wide key={x.id} testID={`exp-${x.id}`} title={x.label} sub={x.detail} on={a.experience === x.id} onPress={() => one({ experience: x.id })} />)}</Question>;
const Age = ({ a, one, frame }: Q) => <Question {...frame} testID="first-age" title="How old are you?" line="It sets how long you rest between sets.">{AGES.map((x) => <Wide key={x.id} testID={`age-${x.id}`} title={x.label} on={a.age === x.id} onPress={() => one({ age: x.id })} />)}<Rather why="Then you start with 75 seconds of rest. You can change it any time." onYes={() => one({ age: 'private' })} /></Question>;
function Weight({ a, set, next, one, frame }: Q) {
  const styles = useStyles(), { short } = useLook(), lb = typeof a.pounds === 'number' ? a.pounds : null, [least, most] = WEIGHT_RANGE[a.units], now = Math.round(a.units === 'lb' ? lb ?? 160 : (lb ?? 160) * KG);
  return <Question {...frame} testID="first-weight" title="What do you weigh?" line="In a squat or a push-up you lift yourself too." foot={<Next label={lb === null ? 'Slide to your weight' : 'Next'} off={lb === null} onPress={next} />}><View style={styles.dial}><View style={styles.base}><Big as={short ? big.hero : big.giant} cap={1}>{now}</Big><Choose testID="first-units" label="Pounds or kilograms" options={[{ id: 'lb', label: 'lb' }, { id: 'kg', label: 'kg' }]} value={a.units} onChange={(units) => set({ units })} /></View><Slide testID="first-weight-slide" label="Your weight" value={now} min={least} max={most} step={1} say={(n) => `${n} ${a.units}`} onChange={(n) => set({ pounds: a.units === 'lb' ? n : n / KG, fromHealth: false })} /></View><Rather why="Then we can’t count your own weight in push-ups and squats. Nothing else changes." onYes={() => one({ pounds: 'private', fromHealth: false })} /></Question>;
}

/* ---------------- your body ---------------- */

const SHORTER: Record<LimitId, string> = { floor: 'Getting down to the floor', kneel: 'Kneeling', lie: 'Lying on my back', overhead: 'Reaching overhead', bend: 'Bending forward', grip: 'Holding weights', stand: 'Standing for long', balance: 'Standing on one foot' };
function Hard({ a, set, next, frame }: Q) {
  const styles = useStyles(), some = Object.keys(a.limits).length > 0;
  return <Question {...frame} testID="first-hard" title="Is any of this hard for you?" line="You get something else for the same muscles." foot={<Next label={some ? 'Next' : 'All fine for me'} onPress={() => { if (!some) set({ limitsNone: true }); next(); }} />}>{LIMITS.map((x) => { const word = a.limits[x.id], put = (v: typeof word | null) => { const limits = { ...a.limits }; if (v) limits[x.id] = v; else delete limits[x.id]; set({ limits, limitsNone: false }); }; return <Wide many key={x.id} testID={`limit-${x.id}`} title={SHORTER[x.id]} on={!!word} onPress={() => put(word ? null : 'cant')}>{word ? <Arrive fast><View style={styles.how}><Choose tone="green" testID={`how-${x.id}`} label={`How hard is ${x.echo}?`} options={LIMIT_WORDS.map((w) => ({ id: w.id, label: w.id === 'cant' ? 'I can’t' : w.id === 'help' ? 'With help' : 'Rather not' }))} value={word} onChange={put} /></View></Arrive> : null}</Wide>; })}</Question>;
}
function Sore({ a, set, next, one, frame }: Q) {
  const styles = useStyles(), { roomy } = useLook(), some = a.areas.length > 0;
  return <Question {...frame} testID="first-sore" title="Anything to be gentle with?" line="Old injuries, sore spots or surgeries." foot={<Next label={some ? 'Next' : 'Nothing right now'} onPress={() => { if (!some) set({ areasNone: true, areasPrivate: false, worsening: null }); next(); }} />}><View style={styles.pairs}>{AREAS.map((x) => <View key={x.key} style={roomy ? styles.full : styles.half}><Wide many testID={`area-${x.key}`} title={x.label} on={a.areas.includes(x.key)} onPress={() => set({ areas: toggle(a.areas, x.key), areasNone: false, areasPrivate: false, worsening: null })} /></View>)}</View><Rather why="Then we can’t leave out movements that might hurt. Start light, and stop anything that causes pain." onYes={() => one({ areas: [], areasNone: false, areasPrivate: true, worsening: null })} /></Question>;
}
const URGENT = ['Chest pain or pressure, severe or unusual shortness of breath, or fainting', 'Sudden weakness or numbness in your face, arm or leg, or trouble speaking', 'New numbness around your groin or buttocks, or new bladder or bowel problems', 'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine', 'A limb that looks deformed, or is cold, pale or numb'];
const Urgent = () => <Band id="urgent" tone="sun" first><Pad tight><Txt role="sectionTitle" tone="stop">Call 911 now for</Txt>{URGENT.map((x) => <Txt key={x}>{x}</Txt>)}<Txt role="meta" tone="soft">Form can’t assess symptoms. If you’re unsure, contact a doctor.</Txt></Pad></Band>;
const Check = ({ a, one, frame }: Q) => <Question {...frame} testID="first-check" title="Is any of it new, severe or getting worse?" line="If it is, someone should look at it before you train it.">{([['no', 'No, it’s been like this a while'], ['yes', 'Yes'], ['unsure', 'I’m not sure']] as const).map(([id, label]) => <Wide key={id} testID={`worse-${id}`} title={label} on={a.worsening === id} onPress={() => one({ worsening: id })} />)}<Urgent /></Question>;
const Pause = ({ a, next, frame }: Q) => <Question {...frame} testID="first-pause" title="Let’s get that checked first" line={`Someone should look at your ${areasPhrase(a.areas)} before you train it. You can still make your plan. It waits until you’ve been seen.`} foot={<Next label="Go on" onPress={next} />}><Urgent /></Question>;

/* ---------------- where, with what and when ---------------- */

const Places = ({ a, set, next, frame }: Q) => <Question {...frame} testID="first-places" title="Where will you train?" line="Pick more than one if you like." foot={<Next off={!a.places.length} onPress={next} />}>{PLACES.map((p) => <Wide many key={p.id} testID={`first-place-${p.id}`} title={p.label} on={a.places.includes(p.id)} onPress={() => set({ places: toggle(a.places, p.id) })} />)}</Question>;
function Gear({ a, set, next, frame, place }: Q & { place: Place }) {
  const styles = useStyles(), mine = a.gear[place], put = (ids: readonly string[]) => set({ gear: { ...a.gear, [place]: ids } });
  return <Question {...frame} testID={`first-gear-${place}`} title={place === 'home' ? 'What do you have at home?' : place === 'gym' ? 'What does your gym have?' : 'What can you use outdoors?'} line="None of it is needed." foot={<Next label={mine.length ? 'Next' : 'Nothing yet'} onPress={() => { if (!mine.length) put(['none']); next(); }} />}>
    {GEAR[place].map((g, i) => <Band key={g.title} id={g.title} first tone={i % 2 ? 'leaf' : 'white'}><Pad tight><Head>{g.title}</Head><View style={styles.kit}>{g.items.map((id) => { const on = mine.includes(id), it = gearOf(id); return <Tap key={id} role="checkbox" chosen={on} testID={`have-${id}`} label={it.label} onPress={() => put(toggle(mine.filter((x) => x !== 'none'), id))} style={[styles.thing, on && styles.wideOn]}><Image source={kitArt[id]} resizeMode="contain" accessible={false} style={sizes.kitArt} /><Txt role="meta" tone={on ? 'onAction' : 'ink'} style={styles.center}>{it.label}</Txt></Tap>; })}</View></Pad></Band>)}</Question>;
}
/** The week as tall columns, the way Plan shows it. A tap raises a day. */
function Week({ a, set, next, frame }: Q) {
  const styles = useStyles(), { short, roomy, narrow } = useLook(), many = a.days.length > 5;
  return <Question {...frame} testID="first-days" title="Which days suit you?" line="You can move a workout whenever life gets in the way." foot={<Next label={many && !a.keepDays ? 'Keep these days' : 'Next'} off={!a.days.length} onPress={() => { if (many) set({ keepDays: true }); next(); }} />}>
    <View style={[styles.days, { height: short ? k.daysShort : k.days }]}>{DAYS.map((d) => <Day key={d.id} name={roomy && narrow ? d.short.slice(0, 2) : d.short} spoken={d.name} on={a.days.includes(d.id)} testID={`train-${d.id}`} onPress={() => set({ days: inOrder(toggle(a.days, d.id)), keepDays: false })} />)}</View>
    <Pad tight><View style={styles.base}><Count to={a.days.length} as={big.work} /><Txt role="sectionTitle">{a.days.length === 1 ? 'day a week' : 'days a week'}</Txt></View><Txt testID="week-says" accessibilityLiveRegion="polite">{weekSays(a.days)}</Txt><Ask testID="how-much" q="How much is enough?">Two days a week is enough to get stronger. Three is a little faster. Past that, rest matters as much as the lifting.</Ask></Pad></Question>;
}
function Day({ name, spoken, on, onPress, testID }: { name: string; spoken: string; on: boolean; onPress: () => void; testID: string }) {
  const styles = useStyles(), { calm, c } = useLook(), [at] = useState(() => new Animated.Value(on ? 1 : 0)); useEffect(() => { const run = Animated.timing(at, { toValue: on ? 1 : 0, duration: calm ? 1 : k.move, useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm, on]);
  return <Tap role="checkbox" chosen={on} testID={testID} label={spoken} onPress={onPress} style={styles.day}><View style={styles.dayRoom}><Animated.View style={[styles.dayBar, { height: at.interpolate({ inputRange: [0, 1], outputRange: ['14%', '100%'] }), backgroundColor: at.interpolate({ inputRange: [0, 1], outputRange: [wash.leafDeep, c.action] }) }]} /></View><Txt role={on ? 'bodyStrong' : 'body'} tone={on ? 'action' : 'ink'} maxFontSizeMultiplier={1.1} numberOfLines={1} style={styles.center}>{name}</Txt></Tap>;
}
const Time = ({ a, one, frame }: Q) => { const styles = useStyles(); return <Question {...frame} testID="first-time" title="How long do you have?" line="On a normal day. A shorter one is always a tap away.">{([20, 30, 45] as const).map((n, i) => { const on = a.minutes === n, tone = on ? 'onAction' as const : 'ink' as const; return <View key={n} style={[styles.wide, on && styles.wideOn]}><Tap role="radio" chosen={on} testID={`time-${n}`} label={`${n} minutes, ${MOVES_IN[n]} movements`} onPress={() => one({ minutes: n })} style={styles.long}><View style={styles.longNumber}><Count to={n} as={big.large} cap={1} tone={tone} after={i * 90} /></View><View style={styles.grow}><Txt role="sectionTitle" tone={tone}>minutes</Txt><Txt tone={tone} maxFontSizeMultiplier={1.4}>{`${MOVES_IN[n]} movements`}</Txt></View></Tap></View>; })}</Question>; };
const daysOf = (days: readonly DayKey[]) => join(DAYS.filter((d) => days.includes(d.id)).map((d) => (days.length > 2 ? d.short : d.name)));
function Remind({ a, set, next, frame }: Q) {
  const styles = useStyles(), { short } = useLook(), [time, half] = clock(a.remindAt).split(' ');
  return <Question {...frame} testID="first-remind" title="When should we remind you?" line={`Once on the days you train: ${daysOf(a.days)}.`} foot={<Next label={a.remindOn ? 'Remind me' : 'Go on without'} onPress={next} />}><View style={styles.dial}>{a.remindOn ? <><View testID="remind-time" accessible accessibilityLabel={clock(a.remindAt)} style={styles.base}><Big as={short ? big.large : big.hero} cap={1}>{time}</Big><Txt role="sectionTitle">{half}</Txt></View><Slide testID="remind-slide" label="Time of the reminder" value={a.remindAt} min={300} max={1260} step={15} say={clock} onChange={(remindAt) => set({ remindAt })} /></> : null}<Flip testID="remind-on" title="Reminders" sub="Your phone asks you to allow them, too" on={a.remindOn} onChange={(remindOn) => set({ remindOn })} /></View></Question>;
}

/* ---------------- the plan ---------------- */

/** Today as it will be: how long, what it is for, the person going through it, and why each part is there. */
function Made({ a, next, go, plan, frame }: Q) {
  const styles = useStyles(), { calm, roomy, short } = useLook(), { at, pick, beat } = useRounds(plan.moves.length, !calm), m = plan.moves[at], name = a.name.trim(), [high, setHigh] = useState<number>(k.keep + space.s24), { height: H } = useWindowDimensions(), small = short || roomy;
  const why: { id: Step; title: string; sub: string }[] = [{ id: 'reasons', title: `For ${join(a.reasons.slice(0, 2).map((x) => reasonOf(x).echo))}`, sub: `${plan.moves[0]?.name ?? 'It'} comes first` }, { id: 'experience', title: EXPERIENCES.find((x) => x.id === a.experience)?.label ?? 'New to it', sub: `${plan.moves[0]?.sets ?? 2} sets of each` }, ...(Object.keys(a.limits) as LimitId[]).map((x) => ({ id: 'hard' as const, title: SHORTER[x], sub: a.limits[x] === 'help' ? `With ${limitOf(x).help}` : 'Nothing here asks for it' })), ...(a.areas.length ? [{ id: 'sore' as const, title: `Your ${areasPhrase(a.areas)}`, sub: plan.onHold ? 'Waits until it’s checked' : 'Gentler movements around it' }] : []), { id: 'places', title: join(a.places.map((p) => PLACES.find((x) => x.id === p)!.label)) || 'Anywhere', sub: 'Only what you have there' }, { id: 'days', title: daysOf(a.days) || 'Your days', sub: a.remindOn ? `A reminder at ${clock(a.remindAt)}` : 'No reminders' }, { id: 'time', title: `${plan.minutes} minutes`, sub: `${restOf(a)} seconds of rest between sets` }];
  if (!m) return <Question {...frame} testID="first-plan" title="Your plan waits for now" line={`Nothing is safe to start until your ${areasPhrase(a.areas)} has been looked at.`} foot={<Next label="Keep my answers" onPress={next} />}><Because list={why} go={go} /></Question>;
  return <View testID="first-plan" style={styles.page}><Scroll foot={high}><Band id="top" tone="dawn" first person><View style={[styles.top, { paddingTop: SAFE.top }]}>{frame.onBack ? <Round icon="chevron-left" on="white" label="Back to the last question" testID="first-back" onPress={frame.onBack} /> : null}<Stairs at={frame.at} of={frame.of} /><View style={styles.side} /></View>
      <Hero above={name ? (roomy ? `Made for ${name}` : `Made for you, ${name}`) : 'Made for you'} title="Your first workout" life={small ? undefined : `For ${reasonOf(a.reasons[0] ?? 'unsure').echo}`} number={plan.minutes} unit="minutes" id={m.id} beat={beat} rest={-40} fit={small ? { free: H - SAFE.top - k.line - high, under: 0 } : undefined} onSwipe={(way) => pick((at + way + plan.moves.length) % plan.moves.length)} /></Band>
    {plan.onHold ? <Band id="hold" tone="sun" first><Pad tight><Txt role="sectionTitle">Get checked before you start</Txt><Txt>You can read this plan now. It starts once you tell us you’ve been seen.</Txt></Pad></Band> : null}
    <Band id="moves" first testID="plan-moves">{plan.moves.map((x, i) => { const on = i === at; return <Tap key={x.id} testID={`plan-move-${i}`} chosen={on} label={`${x.name}. ${x.sets} sets of ${x.amount} ${x.unit}. ${x.why}`} onPress={() => pick(i)} style={[styles.move, on && styles.moveOn]}><View style={styles.grow}><Txt role="bodyStrong" tone={on ? 'action' : 'ink'}>{x.name}</Txt>{on ? <Arrive fast><Txt role="meta">{[x.why, x.instead, x.gentler].filter(Boolean).join(' ')}</Txt></Arrive> : null}</View><Txt role="meta" digits tone="soft">{`${plural(x.sets, 'set')} of ${x.amount}${x.unit === 'seconds' ? ' sec' : ''}`}</Txt></Tap>; })}</Band>
    <Because list={why} go={go} /></Scroll><View onLayout={(e) => setHigh(Math.round(e.nativeEvent.layout.height))} style={[styles.foot, roomy && styles.footTight]}><Next label={plan.onHold ? 'Keep it for later' : 'Keep this plan'} onPress={next} /></View></View>;
}
const Because = ({ list, go }: { list: readonly { id: Step; title: string; sub: string }[]; go: (to: Step) => void }) => <Band id="because" tone="leaf" testID="because"><Pad tight><Head>Why it looks like this</Head><View>{list.map((x, i) => <Line key={`${x.id}${i}`} testID={`because-${x.id}`} title={x.title} sub={x.sub} right={<Icon name="pencil" tone="action" box={size.iconSmall} />} onPress={() => go(x.id)} />)}</View></Pad></Band>;
function Save({ a, set, next, frame }: Q) {
  const styles = useStyles(), health = a.areas.length > 0 || !!a.avoid, [typing, setTyping] = useState(false);
  return <Question {...frame} testID="first-save" title="Keep your plan" line={typing ? undefined : 'Sign in, and it follows you to any phone. We get your name and email, nothing else.'} foot={<Word testID="first-next" label="Keep it on this phone" onPress={next} style={sizes.middle} />}><View style={styles.sign}><SignIn fresh onEmail={setTyping} onDone={({ by, name }) => { set({ signedIn: by, name: a.name || name || '' }); next(); }} />{health ? <Flip testID="keep-health" title="Keep what to be gentle with in my account, too" sub={a.keepHealth ? 'Private. Never sold or used for ads.' : 'Off, it stays on this phone'} on={a.keepHealth} onChange={(keepHealth) => set({ keepHealth })} /> : null}</View></Question>;
}
/** Someone who has been here before. Everything they did comes back, counted. */
function Back({ go, onReturn }: Q & { onReturn: () => void }) {
  const styles = useStyles(), { s } = useForm(), [inside, setInside] = useState(false), w = todays(s), open = w && !w.done ? w : nextWorkout(s);
  return <View testID={inside ? 'first-returned' : 'first-back-in'} style={styles.page}><Scroll foot={SAFE.bottom + space.s64 + space.s32}><Band id="top" first tone="dawn"><View style={styles.brand}><Wordmark /></View><View style={styles.words}><Title>{inside ? `Hello again${s.profile.name ? `, ${s.profile.name}` : ''}` : 'Welcome back'}</Title>{inside ? <><View style={styles.base}><Count to={s.sessions.length} as={big.hero} cap={1} /><Txt role="sectionTitle">workouts came with you</Txt></View>{open ? <Txt>{`Next is ${open.name}, ${longDay(open.date)}.`}</Txt> : null}</> : <Txt>Sign in the way you did before. Your plan and every workout come with you.</Txt>}</View></Band>{inside ? null : <View style={styles.sign}><SignIn onDone={() => setInside(true)} /></View>}</Scroll><View style={styles.foot}>{inside ? <Act testID="carry-on" label="Carry on" onPress={onReturn} /> : <Word testID="first-back" label="I’m new here" onPress={() => go('welcome')} style={sizes.middle} />}</View></View>;
}

/* ---------------- saying it ---------------- */

/** Saying it or typing it. The words show as they come, and what was understood shows before it counts. */
function Talk({ sample, read, onUse, onClose }: { sample: string; read: (words: string) => string[]; onUse: (words: string) => void; onClose: () => void }) {
  const styles = useStyles(), { calm, c } = useLook(), type = useInputType('sectionTitle'), all = sample.split(' '), [n, setN] = useState(calm ? all.length : -2), [typing, setTyping] = useState(false), [typed, setTyped] = useState(''), words = typing ? typed : all.slice(0, Math.max(0, n)).join(' '), ended = typing || n >= all.length, got = ended && words.trim() ? read(words) : [];
  useEffect(() => { if (typing || calm) return undefined; const timer = setInterval(() => setN((x) => Math.min(all.length, x + 1)), 300); return () => clearInterval(timer); }, [all.length, calm, typing]);
  return <View role="dialog" aria-modal aria-label="Say or type your answer" accessibilityViewIsModal style={styles.over}><Tap testID="talk-scrim" label="Close" onPress={onClose} down={null} style={styles.scrim}><View /></Tap><Arrive rise={80}><View testID="first-talk" style={styles.talk}><View style={styles.talkHead}><Txt role="bodyStrong" tone="onAction" style={styles.grow}>{typing ? 'Type it in your own words' : ended ? 'Here is what we heard' : 'Listening'}</Txt><Round icon="x" on="green" label="Close" testID="talk-close" onPress={onClose} /></View>
    {typing ? <TextInput testID="talk-words" accessibilityLabel="Your answer" autoFocus multiline value={typed} onChangeText={setTyped} {...type.scaling} style={[type.style, styles.talkInput, { color: c.ink }]} /> : <Txt role="pageTitle" tone="onAction" accessibilityLiveRegion="polite">{words || '…'}</Txt>}
    {got.length ? <Txt tone="onAction">{`So that’s: ${got.join(', ')}.`}</Txt> : typing && typed.trim() ? <Txt tone="onAction">We can’t match that to an answer yet.</Txt> : null}
    <Act on="green" testID="talk-use" label="Use it" disabled={!got.length} onPress={() => onUse(words)} />{typing ? null : <Word tone="onAction" testID="talk-type" icon="pencil" label={ended ? 'Fix the words' : 'Type it'} onPress={() => { setTyped(ended ? words : ''); setTyping(true); }} style={sizes.middle} />}<Txt role="caption" tone="onAction">Sample words. Nothing is recorded here.</Txt></View></Arrive></View>;
}
const useStyles = makeStyles(({ c, short, roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' }, page: { flex: 1, backgroundColor: c.panel }, ask: { paddingBottom: space.s16 }, top: { flexDirection: 'row', alignItems: 'center', gap: space.s16, paddingHorizontal: space.s16 }, side: { width: sizes.round.width, height: sizes.round.height }, stairs: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: space.s2 }, stair: { flex: 1, backgroundColor: c.panel }, stairOn: { backgroundColor: c.action },
  words: { paddingHorizontal: gutter, paddingTop: space.s12, gap: space.s4 }, foot: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.panel, paddingHorizontal: gutter, paddingTop: space.s8, paddingBottom: short ? space.s16 : SAFE.bottom }, footTight: { paddingBottom: space.s16 },
  wide: { borderBottomWidth: sizes.hair, borderBottomColor: c.line }, wideOn: { backgroundColor: c.action }, wideTap: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: short ? sizes.row.minHeight : sizes.answer.minHeight, paddingHorizontal: gutter, paddingVertical: space.s8 }, how: { paddingHorizontal: gutter, paddingBottom: space.s8 }, pairs: { flexDirection: 'row', flexWrap: 'wrap' }, half: sizes.half1, full: sizes.full1,
  hello: { backgroundColor: wash.aquaDeep }, brand: { paddingTop: SAFE.top + space.s8, paddingHorizontal: gutter }, title: { paddingHorizontal: gutter, paddingTop: space.s8 }, word: { position: 'absolute', left: gutter, top: space.s8 }, front: { position: 'absolute', left: 0, bottom: 0 }, helloFoot: { backgroundColor: c.panel, paddingHorizontal: gutter, paddingTop: space.s16, paddingBottom: short ? space.s12 : SAFE.bottom, gap: space.s8 },
  field: { paddingHorizontal: gutter, paddingVertical: space.s24 }, input: { backgroundColor: wash.leaf, paddingHorizontal: space.s16, paddingVertical: space.s16 }, dial: { paddingHorizontal: gutter, paddingTop: space.s16 }, base: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.s12 },
  kit: { flexDirection: 'row', flexWrap: 'wrap' }, thing: { ...(roomy || narrow ? sizes.half1 : sizes.third), alignItems: 'center', gap: space.s4, padding: space.s8 }, days: { flexDirection: 'row', gap: space.s4, paddingHorizontal: gutter, paddingTop: space.s20 }, day: { flex: 1, minWidth: 0, gap: space.s4 }, dayRoom: { flex: 1, justifyContent: 'flex-end' }, dayBar: {},
  long: { flexDirection: 'row', alignItems: 'center', gap: space.s20, paddingHorizontal: gutter, paddingVertical: short ? space.s4 : space.s12 }, longNumber: { minWidth: sizes.longLead.width }, move: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: sizes.row.minHeight, paddingHorizontal: gutter, paddingVertical: space.s8, borderBottomWidth: sizes.hair, borderBottomColor: c.line }, moveOn: { backgroundColor: wash.leafPale }, sign: { paddingHorizontal: gutter, paddingTop: space.s20, gap: space.s12 },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.scrim }, talk: { backgroundColor: c.action, paddingHorizontal: gutter, paddingTop: space.s16, paddingBottom: SAFE.bottom, gap: space.s12 }, talkHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, talkInput: { backgroundColor: c.panel, padding: space.s12, minHeight: size.target * 2 },
}));
