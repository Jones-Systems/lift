// The first time. It begins with why, and someone stands beside each question to show what an answer means. Where there is no movement to
// show, a field of color says what the answer does. At the end they go through the plan it made, and each choice stands beside what it did.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Image, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { announceScreen } from '../../gallery/announce';
import { clock } from '../../whole/areas/today/changes';
import { nameOf, nextWorkout, plural, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { SetGoal } from '../../whole/core/types';
import type { FirstLaunchProps } from '../../whole/first';
import { opening as asked } from '../../whole/first/why/address';
import { kitArt } from '../../whole/first/why/kitArt';
import { AGES, AREAS, areasPhrase, DAYS, EXPERIENCES, GEAR, gearOf, HEALTH_SAMPLE, ageBand, inOrder, KG, limitOf, LIMITS, LIMIT_WORDS, MOVES_IN, onHold, opens, PLACES, placeOf, restOf, sentence, showWeight, toggle, understand, WEIGHT_RANGE, weekSays, type DayKey, type Limit, type LimitId, type Minutes, type PageId, type Place, type Plan } from '../../whole/first/why/model';
import { Arrive, Field, Icon, OpenLists, Slide, Tap, Toggle, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { SignIn } from '../../whole/SignIn';
import { Talk } from '../open/asks';
import { goalsFor, hearReasons, nothing, pickReason, planFor, REASONS, reasonOf, resultFor, sampleTold, sayReasons, serves, type Told } from '../open/why';
import { Wordmark } from '../shared/Logo';
import { useRounds } from '../shared/person/useRounds';
import { Beside } from './Beside';
import { Choices, Facing, Says } from './Facing';
import { Split, type Act } from './Split';
import { Big, Part, PartNames, partsOf, Steady, Word, Words } from './parts';
import { Button } from './Press';
import { Stand, useSeam } from './Stand';
import { k, SAFE, sizes, tone } from './tokens';

const STEPS = ['welcome', 'reasons', 'experience', 'hard', 'sore', 'check', 'pause', 'places', 'gear-home', 'gear-gym', 'gear-outdoors', 'days', 'time', 'age', 'weight', 'name', 'remind', 'plan', 'save', 'back'] as const;
type Step = (typeof STEPS)[number];
const TITLE: Record<Step, string> = { welcome: 'Welcome', reasons: 'What do you want to be strong for?', experience: 'Have you lifted before?', hard: 'Is any of this hard for you?', sore: 'Anything sore?', check: 'Is it new or getting worse?', pause: 'Let’s get that checked first', places: 'Where will you train?', 'gear-home': 'What is at home?', 'gear-gym': 'What does your gym have?', 'gear-outdoors': 'What is outdoors?', days: 'Which days?', time: 'How long do you have?', age: 'How old are you?', weight: 'What do you weigh?', name: 'What should we call you?', remind: 'When should we remind you?', plan: 'Your first workout', save: 'Keep your plan', back: 'Welcome back' };
/** What the microphone pretends to hear, what an answer could sound like, and the planner's own name for the question. */
const SPOKEN: Partial<Record<Step, { say: string; like: string; page?: PageId }>> = {
  reasons: { say: 'We’re going to Italy in May, and I want to keep up with my grandkids', like: 'Like travel, golf, or getting stronger' }, experience: { say: 'I used to go, on and off, a while ago', like: 'Like never, some years ago, or most weeks', page: 'experience' }, hard: { say: 'I can’t get down to the floor', like: 'Like getting down to the floor, or none', page: 'limits' }, sore: { say: 'My knee, and sometimes my lower back', like: 'Like my knee, or nothing', page: 'careful' }, check: { say: 'No, it’s been like this for years', like: 'Yes, no, or not sure', page: 'check' },
  places: { say: 'At home mostly, and outside when it’s warm', like: 'Like at home and in the park', page: 'places' }, 'gear-home': { say: 'I have dumbbells, a bench and a chair', like: 'Like dumbbells, a bench and a bike', page: 'gear-home' }, 'gear-gym': { say: 'Dumbbells, a bench and a cable machine', like: 'Like dumbbells and a cable machine', page: 'gear-gym' }, 'gear-outdoors': { say: 'A park bench and some steps', like: 'Like a park bench', page: 'gear-outdoors' }, days: { say: 'Monday, Wednesday and Friday', like: 'Like Monday and Thursday', page: 'week' }, time: { say: 'About half an hour', like: 'Like half an hour', page: 'time' }, age: { say: 'I’m 58', like: 'Like 58', page: 'about' }, weight: { say: '168 pounds', like: 'Like 168 pounds or 76 kg', page: 'about' }, name: { say: 'My name is Alex', like: 'Like “I’m Alex”', page: 'name' },
};
const routeOf = (a: Told): Step[] => STEPS.filter((x) => (x === 'back' ? false : x === 'check' ? a.areas.length > 0 : x === 'pause' ? onHold(a) : x.startsWith('gear-') ? a.places.includes(x.slice(5) as Place) : true));
const begin = (): { step: Step; a: Told; talk: boolean } => {
  const q = new URLSearchParams(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.search : ''), step = STEPS.find((x) => x === q.get('step')) ?? 'welcome', given = asked().answers, bare = q.get('with') === 'nothing';
  return { step, talk: q.has('talk'), a: step === 'welcome' || bare ? nothing : step === 'reasons' ? { ...nothing, reasons: sampleTold.reasons, goals: sampleTold.goals } : { ...sampleTold, ...(q.get('with') ? { ...given, name: 'Alex', goals: sampleTold.goals } : null) } };
};
type Q = { step: Step; a: Told; set: (patch: Partial<Told>) => void; next: () => void; /** A tap is the whole answer. */ one: (patch: Partial<Told>) => void; go: (to: Step) => void; plan: Plan; at: number; of: number; onBack?: () => void; onTalk?: () => void };

export function First({ onDone }: FirstLaunchProps) {
  const [from] = useState(begin), [step, setStep] = useState<Step>(from.step), [a, setA] = useState(from.a), [talk, setTalk] = useState(from.talk), [fixing, setFixing] = useState(false), { endFirst } = useForm(), route = routeOf(a), at = route.indexOf(step), plan = useMemo(() => planFor(a), [a]), spoken = SPOKEN[step];
  useEffect(() => { const id = setTimeout(() => announceScreen(TITLE[step]), 0); return () => clearTimeout(id); }, [step]);
  const set: Q['set'] = (patch) => setA((was) => ({ ...was, ...patch })), to = (x: Step) => { setTalk(false); setStep(x); };
  // Someone who came back from the plan to change one answer goes straight back to it, unless the answer asks for more.
  const after = (now: Told) => { const list = routeOf(now), follows = list[list.indexOf(step) + 1]; if (fixing && !(follows === 'check' || follows === 'pause' || follows?.startsWith('gear-'))) { setFixing(false); to('plan'); } else to(follows ?? 'save'); };
  const q: Q = { step, a, set, plan, at, of: route.length - 1, next: () => (step === 'save' ? onDone(resultFor(a)) : after(a)), one: (patch) => { const now = { ...a, ...patch }; setA(now); setTimeout(() => after(now), k.answered); }, go: (x) => { setFixing(step === 'plan'); to(x); }, onBack: step === 'back' ? () => to('welcome') : at > 0 ? () => to(route[at - 1]) : undefined, onTalk: spoken ? () => setTalk(true) : undefined };
  const read = (words: string): { patch: Partial<Told>; heard: string[] } => { if (step === 'reasons') { const list = hearReasons(words), reasons = [...a.reasons.filter((x) => x !== 'unsure' && !list.includes(x)), ...list]; return { patch: { reasons, goals: goalsFor(reasons) }, heard: list.map((x) => reasonOf(x).title) }; } return spoken?.page ? understand(spoken.page, words, a) : { patch: {}, heard: [] }; };
  return <OpenLists.Provider value><View style={{ flex: 1 }}><Page key={step} q={q} onReturn={() => endFirst((facts) => facts)} />
    {talk && spoken ? <Talk title={TITLE[step]} sample={spoken.say} like={spoken.like} read={(words) => read(words).heard} onClose={() => setTalk(false)} onUse={(words) => { set(read(words).patch); setTalk(false); }} /> : null}</View></OpenLists.Provider>;
}
function Page({ q, onReturn }: { q: Q; onReturn: () => void }) {
  switch (q.step) {
    case 'welcome': return <Welcome {...q} />; case 'reasons': return <Reasons {...q} />; case 'experience': return <Experience {...q} />; case 'hard': return <Hard {...q} />; case 'sore': return <Sore {...q} />; case 'check': return <Check {...q} />; case 'pause': return <Pause {...q} />; case 'places': return <Places {...q} />;
    case 'gear-home': return <Gear {...q} place="home" />; case 'gear-gym': return <Gear {...q} place="gym" />; case 'gear-outdoors': return <Gear {...q} place="outdoors" />; case 'days': return <Week {...q} />; case 'time': return <Time {...q} />; case 'age': return <Age {...q} />; case 'weight': return <Weight {...q} />; case 'name': return <Name {...q} />; case 'remind': return <Remind {...q} />; case 'plan': return <PlanMade {...q} />; case 'save': return <Save {...q} />; case 'back': return <Back {...q} onReturn={onReturn} />;
  }
}
const Next = ({ label = 'Next', off, onPress }: { label?: string; off?: boolean; onPress: () => void }) => <Button testID="first-next" label={label} disabled={off} onPress={onPress} />;

/* ---------------- a question ---------------- */

/** The way back, how far along it is, and saying it out loud. */
function Head({ at, of, onBack, onTalk, title }: Pick<Q, 'at' | 'of' | 'onBack' | 'onTalk'> & { title: string }) {
  const styles = useStyles(), { edge } = useSeam();
  return <View style={{ paddingHorizontal: edge }}><View style={styles.head}>{onBack ? <Tap testID="first-back" label="Back to the last question" onPress={onBack} style={styles.round}><Icon name="chevron-left" /></Tap> : <View style={styles.round} />}<View accessible accessibilityLabel={`Question ${at} of ${of}`} style={styles.rail}><View style={[styles.railOn, { width: `${Math.round((Math.max(0, at) / of) * 100)}%` }]} /></View>{onTalk ? <Tap testID="talk" label="Say or type your answer" onPress={onTalk} style={[styles.round, styles.end]}><Icon name="mic" tone="action" /></Tap> : <View style={styles.round} />}</View><Steady to={k.words}><Txt role="pageTitle" accessibilityRole="header">{title}</Txt></Steady></View>;
}
/** One question. Someone, or a field of color, on the left stays in view while the answers on the right scroll past. */
function Ask({ q, title = TITLE[q.step], who, left, tint, children, foot: own, testID, under, wide, answered }: { wide?: boolean; /** One tap answers it and goes on. Someone who comes back to it can also just go on. */ answered?: boolean; q: Q; title?: string; who?: Act; /** Without a movement to show: what the answer does. */ left?: ReactNode; tint?: string; children?: ReactNode; foot?: ReactNode; testID: string; /** Needs the whole width. */ under?: ReactNode }) {
  const styles = useStyles(), { edge } = useSeam(), [had] = useState(answered), foot = own ?? (had ? <Next onPress={q.next} /> : null);
  return <View testID={testID} style={styles.page}><Head {...q} title={title} />
    {who ? <Split wide={wide} who={who} tint={tint} testID={testID}>{children}</Split>
      : <ScrollView testID={`${testID}-scroll`} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.grow} contentContainerStyle={styles.room}><Facing tint={tint} left={left} h={k.askLeast} style={styles.fills}>{children}</Facing>{under ? <View style={{ paddingHorizontal: edge }}>{under}</View> : null}</ScrollView>}
    {foot ? <View style={[styles.foot, { paddingHorizontal: edge }]}>{foot}</View> : null}</View>;
}
/** Leaving something out is fine. What it costs is said first. */
function Rather({ why, onYes }: { why: string; onYes: () => void }) { const [open, setOpen] = useState(false); return open ? <Arrive fast><View testID="rather-why"><Txt role="meta">{why}</Txt><Word testID="rather-yes" label="Leave it out" onPress={onYes} /></View></Arrive> : <Word testID="rather" tone="soft" label="I’d rather not say" onPress={() => setOpen(true)} />; }

/* ---------------- hello ---------------- */

const SHOWN = REASONS.filter((x) => x.id !== 'unsure'), SHORT: Record<string, string> = { travel: 'Long days out', grandkids: 'Kids and grandkids', everyday: 'Stairs and heavy bags', sport: 'The sport you love', stronger: 'Being strong', unsure: 'Not sure yet' };
function Welcome({ next, go }: Q) {
  const styles = useStyles(), { calm, roomy, short } = useLook(), { height } = useWindowDimensions(), { seam, gap, edge, width } = useSeam(), { at, beat, pick } = useRounds(SHOWN.length, !calm), now = SHOWN[at], [low, setLow] = useState(160), h = height - SAFE.top - low, [listTop, setListTop] = useState(0), [ys, setYs] = useState<Record<string, number>>({}), y = ys[now.id];
  return <View testID="first-welcome" style={styles.page}><View style={[styles.hero, { height: h }]}>
    <Stand id={serves[now.id].move} w={width} h={h} upright beat={beat} muscle={partsOf(serves[now.id].move)[0]} to={!roomy && y !== undefined ? { x: seam + gap, y: listTop + y + sizes.welcome.minHeight / 2 } : null} />
    <View style={[styles.fromSeam, { left: seam + gap, right: edge }]}><Steady to={k.cue}><Wordmark /><Txt role={short || roomy ? 'pageTitle' : 'display'} accessibilityRole="header" style={styles.hello}>Get strong for</Txt></Steady><View onLayout={(e) => setListTop(e.nativeEvent.layout.y)}>{SHOWN.map((x, i) => <View key={x.id} onLayout={(e) => { const top = e.nativeEvent.layout.y; setYs((was) => (was[x.id] === top ? was : { ...was, [x.id]: top })); }}><Tap testID={`for-${x.id}`} chosen={i === at} label={SHORT[x.id]} onPress={() => pick(i)} style={styles.forLine}><Steady to={k.cue}><Txt role={i === at ? 'bodyStrong' : 'body'} style={i === at ? sizes.heavy : undefined}>{SHORT[x.id]}</Txt></Steady></Tap></View>)}</View></View></View>
    <View onLayout={(e) => setLow(e.nativeEvent.layout.height)} style={[styles.foot, { paddingHorizontal: edge }]}><Button testID="first-next" label="Make my plan" onPress={next} /><Button kind="plain" testID="have-account" label="I have an account" onPress={() => go('back')} /></View></View>;
}
function Reasons(q: Q) {
  const { a, set, next } = q, last = a.reasons[a.reasons.length - 1];
  return <Ask q={q} testID="first-reasons" who={last ? { id: serves[last].move, says: nameOf(serves[last].move), sub: serves[last].does } : { id: 'calf-raise', still: true, says: 'Pick one or more' }} foot={<Next off={!a.reasons.length} onPress={next} />}>
    <Choices many testID="reason" label="What you want to be strong for" options={REASONS.map((r) => ({ id: r.id, label: r.title }))} value={a.reasons} onPick={(id) => { const reasons = pickReason(a.reasons, id); set({ reasons, goals: goalsFor(reasons) }); }} /></Ask>;
}
function Experience(q: Q) {
  const { a, one } = q, now = EXPERIENCES.find((x) => x.id === a.experience);
  return <Ask q={q} answered={!!a.experience} testID="first-experience" who={now ? { id: now.move, says: now.id === 'regular' ? '3 sets of each' : '2 sets of each', sub: now.id === 'new' ? 'Each movement is shown first' : now.id === 'some' ? 'A little lighter than you remember' : 'Harder ones from the start' } : { id: 'calf-raise', still: true, says: 'This sets where you start' }}>
    <Choices testID="exp" label="Lifting before" options={EXPERIENCES.map((x) => ({ id: x.id, label: x.label, sub: x.detail }))} value={a.experience ? [a.experience] : []} onPick={(experience) => one({ experience })} /></Ask>;
}

/* ---------------- your body ---------------- */

const SHORTER: Record<LimitId, string> = { floor: 'Getting to the floor', kneel: 'Kneeling', lie: 'Lying on my back', overhead: 'Reaching overhead', bend: 'Bending forward', grip: 'Holding weights', stand: 'Standing for long', balance: 'One foot' };
function Hard(q: Q) {
  const { a, set, next } = q, styles = useStyles(), [last, setLast] = useState<LimitId | null>((Object.keys(a.limits) as LimitId[]).at(-1) ?? null), at = last && a.limits[last] ? last : null, some = Object.keys(a.limits).length > 0, [told, setTold] = useState(!!a.avoid), put = (id: LimitId, word: Limit | null) => { const limits = { ...a.limits }; if (word) limits[id] = word; else delete limits[id]; setLast(id); set({ limits, limitsNone: false }); };
  return <Ask q={q} testID="first-hard" who={at ? a.limits[at] === 'help' ? { id: limitOf(at).move, says: nameOf(limitOf(at).move), sub: `With ${limitOf(at).help}` } : { id: limitOf(at).instead, says: `${nameOf(limitOf(at).instead)} instead`, sub: sentence(limitOf(at).why) } : { id: 'calf-raise', still: true, says: 'Tap what is hard, and it is left out' }} foot={<Next label={some || a.avoid.trim() ? 'Next' : 'All fine for me'} onPress={() => { if (!some) set({ limitsNone: true }); next(); }} />}>
    <Choices many testID="limit" label="Hard for you" options={LIMITS.map((x) => ({ id: x.id, label: SHORTER[x.id] }))} value={Object.keys(a.limits) as LimitId[]} onPick={(id) => put(id, a.limits[id] ? null : 'cant')} end={(id) => <Words testID={`how-${id}`} label={`How hard is ${limitOf(id).echo}?`} options={LIMIT_WORDS.map((w) => ({ id: w.id, label: w.id === 'cant' ? 'Can’t' : w.id === 'help' ? 'With help' : 'Rather not' }))} value={a.limits[id] ?? null} onChange={(w) => put(id, w)} style={styles.how} />} />
    {told ? <Field label="What a doctor said to avoid" placeholder="In your own words" testID="first-avoid" multiline value={a.avoid} onChangeText={(avoid) => set({ avoid })} /> : <Word testID="told-avoid" label="A doctor said to avoid something" onPress={() => setTold(true)} />}</Ask>;
}
function Sore(q: Q) {
  const { a, set, next, one } = q, some = a.areas.length > 0;
  return <Ask q={q} testID="first-sore" tint={tone.rest} left={<Says icon={some ? 'heart' : undefined} words={some ? `We go easy on your ${areasPhrase(a.areas)}` : 'Old injuries, sore spots, surgeries'} sub={some ? 'Gentler movements around it' : 'Tap any, and we work around them'} />} foot={<Next label={some ? 'Next' : 'Nothing is sore'} onPress={() => { if (!some) one({ areas: [], areasNone: true, areasPrivate: false, worsening: null }); else next(); }} />}>
    <Choices many testID="area" label="Places" options={AREAS.map((x) => ({ id: x.key, label: x.label }))} value={a.areas} onPick={(id) => set({ areas: toggle(a.areas, id), areasNone: false, areasPrivate: false, worsening: null })} />
    <Rather why="Then we can’t leave out what might hurt. Start light, and stop if it hurts." onYes={() => one({ areas: [], areasNone: false, areasPrivate: true, worsening: null })} /></Ask>;
}
const URGENT = ['Chest pain or pressure, severe or unusual shortness of breath, or fainting', 'Sudden weakness or numbness in your face, arm or leg, or trouble speaking', 'New numbness around your groin or buttocks, or new bladder or bowel problems', 'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine', 'A limb that looks deformed, or is cold, pale or numb'];
const Urgent = () => <Part title="Call 911 now for">{URGENT.map((x) => <Txt key={x} role="meta">{x}</Txt>)}<Txt role="meta" tone="soft">Form can’t assess symptoms. If you’re unsure, contact a doctor.</Txt></Part>;
function Check(q: Q) {
  const { a, one } = q;
  return <Ask q={q} answered={!!a.worsening} testID="first-check" tint={tone.rest} left={<Says icon="heart" words={`Your ${areasPhrase(a.areas)}`} sub="If it is, someone should look at it before you train it" />} under={<Urgent />}>
    <Choices testID="worse" label="Is it getting worse?" options={[{ id: 'no', label: 'No, it’s been like this' }, { id: 'yes', label: 'Yes' }, { id: 'unsure', label: 'I’m not sure' }]} value={a.worsening ? [a.worsening] : []} onPick={(worsening) => one({ worsening })} /></Ask>;
}
function Pause(q: Q) {
  return <Ask q={q} testID="first-pause" tint={tone.rest} left={<Says icon="shield-check" words={`Have someone look at your ${areasPhrase(q.a.areas)}`} />} under={<Urgent />} foot={<Next label="Go on" onPress={q.next} />}><Txt>You can still make your plan. It waits until you’ve been seen.</Txt></Ask>;
}

/* ---------------- where, with what and when ---------------- */

function Places(q: Q) {
  const { a, set, next } = q, last = a.places.at(-1), at = last ? placeOf(last) : null;
  return <Ask q={q} testID="first-places" who={at ? { id: at.move, says: nameOf(at.move), sub: at.id === 'home' ? 'A chair is enough' : at.id === 'gym' ? 'With a bench and dumbbells' : 'Fresh air and no equipment' } : { id: 'calf-raise', still: true, says: 'A gym isn’t needed' }} foot={<Next off={!a.places.length} onPress={next} />}>
    <Choices many testID="first-place" label="Places" options={PLACES.map((p) => ({ id: p.id, label: p.label }))} value={a.places} onPick={(id) => set({ places: toggle(a.places, id) })} /></Ask>;
}
function Gear({ place, ...q }: Q & { place: Place }) {
  const { a, set, next } = q, styles = useStyles(), mine = a.gear[place], [last, setLast] = useState<string | null>(() => [...mine].reverse().find((x) => gearOf(x)?.move) ?? null), item = last && mine.includes(last) ? gearOf(last) : null, put = (ids: readonly string[]) => set({ gear: { ...a.gear, [place]: ids } }), many = opens(a.places.flatMap((p) => a.gear[p]).filter((x) => x !== 'none'));
  return <Ask wide q={q} testID={`first-gear-${place}`} who={item?.move ? { id: item.move, says: nameOf(item.move), sub: `${many} movements with what you have` } : { id: 'bodyweight-squat', says: `${many} movements with what you have` }} foot={<Next label={mine.length || a.gearNote[place] ? 'Next' : place === 'outdoors' ? 'Just space' : place === 'gym' ? 'I’m not sure yet' : 'Nothing yet'} onPress={() => { if (!mine.length) put(['none']); next(); }} />}>
    {GEAR[place].map((g) => <View key={g.title} accessibilityLabel={g.title}>{g.items.map((id) => { const on = mine.includes(id), it = gearOf(id); return <Tap key={id} role="checkbox" chosen={on} testID={`have-${id}`} label={it.label} onPress={() => { put(toggle(mine.filter((x) => x !== 'none'), id)); setLast(id); }} style={[styles.kit, on && styles.kitOn]}><Image source={kitArt[id]} resizeMode="contain" accessible={false} style={sizes.kitArt} /><Txt role="bodyStrong" style={styles.grow}>{it.label}</Txt>{on ? <Icon name="check" tone="action" box={size.iconSmall} /> : null}</Tap>; })}</View>)}
    <Field label="Something else?" placeholder="Type it" testID="gear-note" value={a.gearNote[place]} onChangeText={(words) => set({ gearNote: { ...a.gearNote, [place]: words }, ...(mine.includes('none') ? { gear: { ...a.gear, [place]: [] } } : null) })} /></Ask>;
}
function Week(q: Q) {
  const { a, set, next } = q, n = a.days.length;
  return <Ask q={q} testID="first-days" tint={tone.days} left={<Says testID="week-says" big={`${n}`} words={n === 1 ? 'day to train' : 'days to train'} sub={n ? n > 5 ? weekSays(a.days) : `${7 - n} to rest and rebuild` : 'Two is enough to get stronger'} />} foot={<Next label={n > 5 && !a.keepDays ? 'Keep these days' : 'Next'} off={!n} onPress={() => { if (n > 5) set({ keepDays: true }); next(); }} />}>
    <Choices many testID="train" label="Days you train" options={DAYS.map((d) => ({ id: d.id, label: d.name }))} value={a.days} onPick={(id) => set({ days: inOrder(toggle(a.days, id)), keepDays: false })} /></Ask>;
}
function Time(q: Q) {
  const { a, one, plan } = q, n = a.minutes ?? 30;
  return <Ask q={q} answered={!!a.minutes} testID="first-time" tint={tone.work} left={<Says big={`${MOVES_IN[n]}`} words={`movements in ${n} minutes`} sub={plan.moves.slice(0, MOVES_IN[n]).map((m) => m.name).join(', ')} />}>
    <Choices testID="time" label="Minutes" options={(['20', '30', '45'] as const).map((id) => ({ id, label: `${id} minutes`, sub: id === '20' ? 'Short and full' : id === '30' ? 'Most people start here' : 'More for each part' }))} value={a.minutes ? [`${a.minutes}` as '20' | '30' | '45'] : []} onPick={(id) => one({ minutes: Number(id) as Minutes })} /></Ask>;
}
function Age(q: Q) {
  const { a, set, one } = q;
  return <Ask q={q} answered={!!a.age} testID="first-age" tint={tone.rest} left={<Says big={`${restOf(a)}`} words="seconds of rest between sets" sub="You can change it any time" />} under={<Word testID="from-health" icon="heart" label="Fill in from Apple Health" onPress={() => { set({ pounds: HEALTH_SAMPLE.pounds, fromHealth: true }); one({ age: ageBand(HEALTH_SAMPLE.years), pounds: HEALTH_SAMPLE.pounds, fromHealth: true }); }} />}>
    <Choices testID="age" label="Your age" options={AGES.map((x) => ({ id: x.id, label: x.label }))} value={a.age && a.age !== 'private' ? [a.age] : []} onPick={(age) => one({ age })} />
    <Rather why="Then you start with 75 seconds of rest." onYes={() => one({ age: 'private' })} /></Ask>;
}
function Weight(q: Q) {
  const { a, set, next, one } = q, styles = useStyles(), lb = typeof a.pounds === 'number' ? a.pounds : null, [least, most] = WEIGHT_RANGE[a.units], now = Math.round(a.units === 'lb' ? lb ?? 160 : (lb ?? 160) * KG), push = Math.round(now * 0.64);
  return <Ask q={q} testID="first-weight" tint={tone.numbers} left={<Says big={`${now}`} words={a.units === 'lb' ? 'pounds' : 'kilograms'} sub={a.fromHealth ? `From Apple Health: ${showWeight(lb ?? 0, a.units)}` : undefined} />} foot={<Next label={lb === null ? 'Slide to your weight' : 'Next'} off={lb === null} onPress={next} />} under={<View style={styles.slide}><Slide testID="first-weight-slide" label="Your weight" value={now} min={least} max={most} step={1} say={(n) => `${n} ${a.units}`} onChange={(n) => set({ pounds: a.units === 'lb' ? n : n / KG, fromHealth: false })} /><Rather why="Then we can’t say how much you lift in push-ups and squats." onYes={() => one({ pounds: 'private', fromHealth: false })} /></View>}>
    <Txt>{`In a push-up you lift about ${push} of it, so it counts as weight.`}</Txt><Words testID="first-units" label="Pounds or kilograms" options={[{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilograms' }]} value={a.units} onChange={(units) => set({ units })} style={styles.how} /></Ask>;
}
function Name(q: Q) {
  const { a, set, next } = q, name = a.name.trim();
  return <Ask q={q} testID="first-name" tint={tone.done} left={<Says big="Hi" words={name || 'there'} />} foot={<Next label={name ? 'Next' : 'Skip for now'} onPress={next} />}>
    <Field hideLabel label="Your first name" placeholder="First name" testID="first-name-words" value={a.name} autoCapitalize="words" autoComplete="given-name" onChangeText={(words) => set({ name: words.slice(0, 30) })} onSubmitEditing={() => name && next()} /></Ask>;
}
const names = (days: readonly DayKey[]) => { const list = DAYS.filter((d) => days.includes(d.id)).map((d) => (days.length > 2 ? d.short : d.name)); return list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0] ?? ''; };
function Remind(q: Q) {
  const { a, set, next } = q, styles = useStyles(), [time, half] = clock(a.remindAt).split(' ');
  return <Ask q={q} testID="first-remind" tint={tone.days} left={a.remindOn ? <Says testID="remind-time" big={time} words={half} sub={names(a.days)} /> : <Says words="No reminders" sub="They are in Settings if you want them later" />} foot={<Next label={a.remindOn ? 'Remind me' : 'Go on without'} onPress={next} />} under={a.remindOn ? <View style={styles.slide}><Slide testID="remind-slide" label="Time of the reminder" value={a.remindAt} min={300} max={1260} step={15} say={clock} onChange={(remindAt) => set({ remindAt })} /></View> : null}>
    <Toggle testID="remind-on" title="Reminders" sub="Only on days you train" on={a.remindOn} onChange={(remindOn) => set({ remindOn })} /></Ask>;
}

/* ---------------- the plan ---------------- */

const because = (a: Told, plan: Plan): { id: Step; said: string; did: string }[] => [
  { id: 'reasons', said: sentence(sayReasons(a.reasons)), did: `${plan.moves[0]?.name ?? 'It'} comes first` }, { id: 'experience', said: EXPERIENCES.find((x) => x.id === a.experience)?.label ?? 'I’m new to it', did: `${plan.moves[0]?.sets ?? 2} sets of each` },
  ...(Object.keys(a.limits) as LimitId[]).map((x) => ({ id: 'hard' as const, said: `${SHORTER[x]} is hard`, did: a.limits[x] === 'help' ? `With ${limitOf(x).help}` : 'Nothing here asks for it' })), ...(a.areas.length ? [{ id: 'sore' as const, said: `Sore ${areasPhrase(a.areas)}`, did: plan.onHold ? 'Waits until it’s checked' : 'Gentler movements around it' }] : []),
  { id: 'places', said: a.places.map((p) => placeOf(p).label).join(' and ') || 'Anywhere', did: 'Only what you have there' }, { id: 'time', said: `${plan.minutes} minutes`, did: plural(plan.moves.length, 'movement') }, { id: 'days', said: names(a.days) || 'No days yet', did: plural(a.days.length, 'workout') + ' a week' }, { id: 'remind', said: a.remindOn ? `Remind me at ${clock(a.remindAt)}` : 'No reminders', did: a.remindOn ? 'Only on days you train' : 'Your phone stays quiet' },
];
/** What they said on one side, what it did on the other. A tap changes it. */
function Because({ list, go }: { list: ReturnType<typeof because>; go: (to: Step) => void }) {
  const styles = useStyles(), { roomy } = useLook(), { seam, gap, edge } = useSeam();
  return <View testID="because">{roomy ? null : <View style={styles.pair}><Txt role="sectionTitle" style={{ width: seam + gap - edge }}>You said</Txt><Txt role="sectionTitle" style={styles.grow}>So you get</Txt></View>}{list.map((x, i) => <Tap key={`${x.id}${i}`} testID={`because-${x.id}`} label={`${x.said}. ${x.did}. Change it`} onPress={() => go(x.id)} style={[styles.pair, styles.hair, roomy && styles.stack]}><View style={roomy ? undefined : { width: seam - edge }}><Txt role="bodyStrong">{x.said}</Txt></View>{roomy ? null : <View style={{ width: gap }} />}<Txt style={roomy ? undefined : styles.grow}>{x.did}</Txt><Icon name="pencil" tone="action" box={size.iconSmall} /></Tap>)}</View>;
}
function PlanMade(q: Q) {
  const { a, next, go, plan } = q, styles = useStyles(), { height } = useWindowDimensions(), { edge } = useSeam(), { short } = useLook(), sets = plan.moves.reduce((n, x) => n + x.sets, 0), name = a.name.trim();
  if (!plan.moves.length) return <Ask q={q} testID="first-plan" title="Your plan waits for now" tint={tone.rest} left={<Says icon="shield-check" words={`Have your ${areasPhrase(a.areas)} looked at first`} />} foot={<Next label="Keep my answers" onPress={next} />} under={<Because list={because(a, plan)} go={go} />} />;
  const moves = plan.moves.map((m) => ({ key: m.id, id: m.id, find: m.weighted, sets: Array.from({ length: m.sets }, (): SetGoal => ({ ...(m.unit === 'seconds' ? { secs: m.amount } : { reps: m.amount }), load: null })) }));
  return <View testID="first-plan" style={styles.page}><Head {...q} title={name ? `Your plan, ${name}` : 'Your plan'} /><ScrollView testID="first-plan-scroll" showsVerticalScrollIndicator={false} style={styles.grow} contentContainerStyle={styles.room}>
    <Beside moves={moves} h={Math.max(k.stageLeast, height - SAFE.top - k.row * 2 - k.foot - SAFE.bottom - (short ? 0 : k.peek))} head={<View style={styles.planHead}><Txt role="exerciseTitle">Full body</Txt><Txt role="bodyStrong" tone="action">{`For ${sayReasons(a.reasons, 1)}`}</Txt>{short ? null : <Txt role="meta">{`${names(a.days)}`}</Txt>}<Txt role="meta">{`${plan.minutes} min, ${sets} sets`}</Txt></View>} />
    <View style={{ paddingHorizontal: edge }}>{plan.onHold ? <Txt tone="care">You can look at it now. It starts when you’ve been seen.</Txt> : null}<Because list={because(a, plan)} go={go} /></View></ScrollView>
    <View style={[styles.foot, { paddingHorizontal: edge }]}><Next label={plan.onHold ? 'Keep it for later' : 'Keep this plan'} onPress={next} /></View></View>;
}
function Save(q: Q) {
  const { a, set, next, plan } = q, styles = useStyles(), health = a.areas.length > 0 || !!a.avoid;
  return <Ask q={q} testID="first-save" tint={tone.done} left={<Says big={`${plan.moves.length}`} words="movements" sub={`${names(a.days)}, ${plan.minutes} min`} />} foot={<Button kind="plain" testID="first-next" label="Keep it on this phone" onPress={next} />} under={<View style={styles.sign}><SignIn fresh onDone={({ by, name }) => { set({ signedIn: by, name: a.name || name || '' }); next(); }} />{health ? <Toggle testID="keep-health" title="Keep what is sore in my account" sub={a.keepHealth ? 'Private. Never sold or used for ads.' : 'Off, it stays on this phone'} on={a.keepHealth} onChange={(keepHealth) => set({ keepHealth })} /> : null}</View>}>
    <Txt>Sign in, and it comes with you to any phone. We get your name and email, nothing else.</Txt></Ask>;
}
/* ---------------- someone who has been here before ---------------- */
function Back({ onReturn, ...q }: Q & { onReturn: () => void }) {
  const styles = useStyles(), { s } = useForm(), [inside, setInside] = useState(false), w = todays(s), open = w && !w.done ? w : nextWorkout(s);
  return <Ask q={q} testID={inside ? 'first-returned' : 'first-back-in'} title={inside ? `Hello again${s.profile.name ? `, ${s.profile.name}` : ''}` : TITLE.back} tint={tone.done} left={inside ? <Says big={`${s.sessions.length}`} words="workouts came with you" /> : <Says icon="user-round" words="Your plan and every workout come with you" />} foot={inside ? <Button testID="carry-on" label="Carry on" onPress={onReturn} /> : undefined} under={inside ? null : <View style={styles.sign}><SignIn onDone={() => setInside(true)} /></View>}>
    <Txt>{inside ? open ? `Next is ${open.name.toLowerCase()}, ${open.minutes} minutes.` : 'Your plan is ready when you are.' : 'Sign in the way you did before.'}</Txt></Ask>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  page: { flex: 1, backgroundColor: c.page, paddingTop: SAFE.top }, grow: { flex: 1, minWidth: 0 }, head: { flexDirection: 'row', alignItems: 'center', minHeight: size.target }, round: { width: size.buttonSmall, minHeight: size.target, justifyContent: 'center', marginLeft: -space.s4 }, end: { alignItems: 'flex-end', marginLeft: 0 }, rail: { flex: 1, ...sizes.mark, backgroundColor: tone.hair, overflow: 'hidden' }, railOn: { height: '100%', backgroundColor: c.action },
  fills: { flexGrow: 1 }, room: { flexGrow: 1, paddingTop: space.s12, paddingBottom: space.s24, gap: space.s16 }, foot: { paddingTop: space.s8, paddingBottom: SAFE.bottom, backgroundColor: c.page }, hero: { overflow: 'hidden' }, fromSeam: { position: 'absolute', top: space.s8 }, hello: { marginTop: space.s16, marginBottom: space.s8 }, forLine: { ...sizes.welcome, justifyContent: 'center' },
  how: { paddingBottom: space.s4 }, kit: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: space.s8, marginHorizontal: -space.s8, ...sizes.setRow }, kitOn: { backgroundColor: tone.today }, slide: { gap: space.s8 }, pair: { flexDirection: 'row', alignItems: 'center', minHeight: size.target, paddingVertical: space.s8 }, hair: { ...sizes.hairline, borderTopColor: tone.hair }, stack: { flexWrap: 'wrap', columnGap: space.s8 }, planHead: { paddingBottom: space.s12 }, sign: { gap: space.s16, paddingTop: roomy ? 0 : space.s8 },
}));
