// The first time. It starts from what someone wants to be able to do, and the plan piles up at the bottom of every question as they answer:
// one soft band for each thing they want, with the movements that serve it. Nothing moves on by itself, and every answer can be said or typed.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Image, Platform, ScrollView, View } from 'react-native';
import { announceScreen } from '../../gallery/announce';
import { L } from '../../variants/a/theme';
import { Composer, Talking } from '../../whole/areas/people/Composer';
import { longDay } from '../../whole/core/dates';
import { lastTime, nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { FirstLaunchProps } from '../../whole/first';
import { kitArt } from '../../whole/first/why/kitArt';
import { AGES, AREAS, DAYS, EXPERIENCES, GEAR, gearOf, LIMIT_WORDS, LIMITS, PLACES, SUGGESTED, toggle, understand, weekSays, WEIGHT_RANGE, KG, type Minutes, type PageId as AskId, type Place } from '../../whole/first/why/model';
import { Button, Field, Icon, IconButton, Slide, Tap, Txt } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook, type TextSize } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { SpotContext } from '../../whole/place';
import { SignIn } from '../../whole/SignIn';
import { Wordmark } from '../shared/Logo';
import { hearWants, makePlan, nothing, resultFrom, sampleTold, sayPart, waitsFor, type Made, type Part, type Told } from './begin';
import { Pill, Pills, Sets, Slider } from './parts';
import { Band, Mark, OneOf, useWash } from './Pile';
import { at, gutter } from './tokens';
import { kinds, line, Name, reasonsOf, sayLine, type Reason } from './why';
import { sayTime } from './times';

const TOP = L.viewport.safeTop, BOTTOM = L.viewport.safeBottom;
const pages = ['want', 'before', 'hard', 'sore', 'where', 'when', 'you', 'plan', 'keep'] as const;
type Ask = (typeof pages)[number]; type PageId = 'welcome' | Ask | 'sign-in' | 'again';
const names: Record<PageId, string> = { welcome: 'Welcome', want: 'What you want to do', before: 'What you have done', hard: 'What is hard', sore: 'What is sore', where: 'Where you train', when: 'Your days', you: 'About you', plan: 'Your plan', keep: 'Keep your plan', 'sign-in': 'Sign in', again: 'Welcome back' };
const states: Record<string, Partial<Told>> = {
  floor: { limits: { floor: 'cant', balance: 'help' }, limitsNone: false }, knee: { areas: ['knee'], areasNone: false, worsening: 'no' }, hold: { areas: ['lower-back'], areasNone: false, worsening: 'yes' }, gym: { places: ['home', 'gym'], gear: { home: ['chair'], gym: ['dumbbells', 'bench', 'cable'], outdoors: [] }, experience: 'regular', minutes: 45 }, six: { days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'] },
  own: { picks: [{ id: 'own-dance', kind: 'tennis', title: 'Dance all night at the wedding' }, { id: 'steady', kind: 'steady' }] }, all: { limits: { floor: 'cant', overhead: 'rather', grip: 'help', bend: 'cant' }, limitsNone: false, areas: ['shoulder'], areasNone: false, worsening: 'no' },
};
/** Opens one page by its address, for looking at it: `&first&step=plan&with=floor`. Sample answers only. */
function opening(): { page: PageId; told: Told; talk: boolean } {
  const q = new URLSearchParams(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.search : ''), page = (Object.keys(names) as PageId[]).find((x) => x === q.get('step')), state = q.get('with');
  return { page: page ?? 'welcome', told: page && state !== 'nothing' ? { ...sampleTold, ...(state ? states[state] : null) } : nothing, talk: q.has('talk') };
}
type Set = (patch: Partial<Told>) => void;
type Inside = { a: Told; set: Set; made: Made; reasons: Reason[] };

export function First({ onDone }: FirstLaunchProps) {
  const { s, endFirst } = useForm(), [asked] = useState(opening), [page, setPage] = useState<PageId>(asked.page), [a, setA] = useState(asked.told), [talk, setTalk] = useState(asked.talk), { calm } = useLook(), styles = useStyles(), made = useMemo(() => makePlan(a, s), [a, s]), reasons = useMemo(() => reasonsOf({ areas: { reasons: { picks: [...a.picks] } }, sessions: [] }), [a.picks]), set: Set = (patch) => setA((was) => ({ ...was, ...patch }));
  useEffect(() => { const id = setTimeout(() => announceScreen(names[page]), 0); return () => clearTimeout(id); }, [page]);
  const [t] = useState(() => new Animated.Value(1)); useEffect(() => { t.setValue(0); const run = Animated.timing(t, { toValue: 1, duration: calm ? motion.quick : motion.settle, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [calm, page, t]);
  const i = pages.indexOf(page as Ask), back = () => setPage(i > 0 ? pages[i - 1] : 'welcome'), next = () => { if (page === 'keep') onDone(resultFrom(a, made)); else setPage(pages[i + 1]); }, inside: Inside = { a, set, made, reasons };
  const body = page === 'welcome' ? <Welcome onStart={() => setPage('want')} onAccount={() => setPage('sign-in')} /> : page === 'sign-in' ? <Account onBack={() => setPage('welcome')} onIn={() => setPage('again')} /> : page === 'again' ? <Again onDone={() => endFirst((f) => f)} />
    : <Question key={page} page={page as Ask} {...inside} t={t} onBack={back} onNext={next} talk={talk} onTalk={setTalk} />;
  return <SpotContext.Provider value={{ place: 'cover', top: TOP, bottom: BOTTOM, canBack: true, showing: true }}><View testID="first-launch" style={styles.all}>{body}</View></SpotContext.Provider>;
}

/* ---------------- hello ---------------- */

function Welcome({ onStart, onAccount }: { onStart: () => void; onAccount: () => void }) {
  const styles = useStyles(), { short, roomy } = useLook(), aqua = useWash('aqua'), sun = useWash('sun');
  return <View testID="welcome" style={[styles.all, { backgroundColor: aqua }]}><ScrollView contentContainerStyle={[styles.grows, { paddingTop: TOP + space.s8 }]}>
    <View style={styles.helloTop}><Wordmark /><Sizes /></View>
    <View style={styles.hello}><Txt role={short || roomy ? 'pageTitle' : 'display'} accessibilityRole="header">What do you want to be able to do?</Txt><View style={styles.helloWords}><Txt style={styles.grow}>{`${short ? '' : 'Climb the stairs without stopping. Carry it all in one trip. '}Tell Form, and it makes your workouts for that.`}</Txt>{short && !roomy ? <View style={at.bandSmall}><Person id="step-up" /></View> : null}</View>{short && roomy ? <Button kind="plain" small testID="first-account" label="I have an account" onPress={onAccount} /> : null}</View>
    {roomy || short ? null : <View style={[styles.helloPerson, at.stage]}><Person id="step-up" /></View>}</ScrollView>
    <View style={[styles.helloFoot, { backgroundColor: sun, paddingBottom: BOTTOM + space.s8 }]}><Button testID="first-start" label="Start" onPress={onStart} />{short && roomy ? null : <Button kind="plain" testID="first-account" label="I have an account" onPress={onAccount} />}{short || roomy ? null : <Txt role="meta" tone="soft" style={styles.middle}>About three minutes. You can change every answer later.</Txt>}</View>
  </View>;
}
const sizes: readonly TextSize[] = ['standard', 'large', 'largest'];
/** Text size from the very first screen. One tap each, and the page shows it at once. */
function Sizes() { const { s, set } = useForm(), { roomy } = useLook(), now = Math.max(0, sizes.indexOf(s.prefs.text)), next = sizes[(now + 1) % sizes.length]; return <Pill ground testID="text-size" label={roomy ? 'Smaller' : 'Larger text'} spoken={now === 2 ? 'Smaller text' : 'Larger text'} onPress={() => set((f) => ({ ...f, prefs: { ...f.prefs, text: next } }))} />; }

function Account({ onBack, onIn }: { onBack: () => void; onIn: () => void }) {
  const styles = useStyles();
  return <View testID="first-sign-in" style={styles.all}><View style={[styles.bar, { paddingTop: TOP }]}><IconButton bare icon="chevron-left" label="Back" testID="first-back" onPress={onBack} /></View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.grows}><View style={styles.ask}><Txt role="pageTitle" accessibilityRole="header">Welcome back</Txt><Txt tone="soft">Sign in the way you did before. Your plan, your reasons and everything you logged come with you.</Txt></View>
      <Band tone="aqua"><SignIn onDone={onIn} /></Band></ScrollView></View>;
}
/** Someone who was here before sees what they came for and where they left it, not the questions again. */
function Again({ onDone }: { onDone: () => void }) {
  const { s } = useForm(), styles = useStyles(), reasons = reasonsOf(s), last = s.sessions.find((x) => !x.snack), m = last?.moves[0];
  return <View testID="first-again" style={styles.all}><ScrollView contentContainerStyle={[styles.grows, { paddingTop: TOP + space.s24 }]}><View style={styles.ask}><Txt role="pageTitle" accessibilityRole="header">{`Welcome back${s.profile.name ? `, ${s.profile.name}` : ''}`}</Txt><Txt tone="soft">Everything is where you left it.</Txt></View>
    {reasons.map((r, i) => <Band key={r.id} tone={r.tone} title={r.title} sub={sayLine(s, r) ?? (line(s, r).length ? null : 'Nothing counted yet')} move={kinds[r.kind].leads.find((id) => lastTime(s, id)) ?? kinds[r.kind].leads[0]} live={!i} />)}
    {last && m ? <Band title={`Last time, ${longDay(last.date)}`}><View><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Sets id={m.id} sets={m.sets} /></View>{last.moves.length > 1 ? <Txt tone="soft">{`And ${plural(last.moves.length - 1, 'more movement')}.`}</Txt> : null}</Band> : null}</ScrollView>
    <View style={[styles.foot, { paddingBottom: BOTTOM + space.s8 }]}><Button testID="again-go" label="Go to today" onPress={onDone} /></View></View>;
}

/* ---------------- a question, and the plan so far ---------------- */

const asks: Record<Ask, { title: string; why: string; talk?: AskId | 'want'; sample?: string }> = {
  want: { title: 'What do you want to be able to do?', why: 'Choose as many as you like. The first three lead your plan.', talk: 'want', sample: 'I want to climb the stairs without stopping, and I’d like to get back to tennis' },
  before: { title: 'Have you done strength training before?', why: 'This sets where you begin. You never have to guess what you can lift.', talk: 'experience', sample: 'I used to go, on and off, a while ago' },
  hard: { title: 'Is any of this hard for you?', why: 'Your plan works around it. Tap one to say how.', talk: 'limits', sample: 'I can’t get down to the floor and my balance isn’t great' },
  sore: { title: 'Is anywhere sore, or hurt before?', why: 'Form goes easy there, or leaves it alone.', talk: 'careful', sample: 'My right knee, and sometimes my lower back' },
  where: { title: 'Where will you train, and with what?', why: 'Every movement uses only what you have. Nothing is fine too.', talk: 'places', sample: 'At home, with dumbbells and a bench' },
  when: { title: 'Which days suit you?', why: 'Muscles rebuild on the days between.', talk: 'week', sample: 'Monday, Wednesday and Saturday, about half an hour' },
  you: { title: 'A little about you', why: 'Skip anything you’d rather not say.', talk: 'about', sample: 'I’m 58 and I weigh 168 pounds' },
  plan: { title: 'This is your plan', why: '' }, keep: { title: 'Keep your plan', why: 'Sign in and it comes with you to any phone.' },
};
function missing(page: Ask, a: Told): string | null {
  return page === 'want' ? (a.picks.length ? null : 'Choose at least one') : page === 'before' ? (a.experience ? null : 'Choose the closest one') : page === 'hard' ? (a.limitsNone || Object.keys(a.limits).length || a.avoid ? null : 'Choose any, or none') : page === 'sore' ? (a.areas.length ? (a.worsening ? null : 'Answer the last one') : a.areasNone || a.areasPrivate ? null : 'Choose any, or none') : page === 'where' ? (!a.places.length ? 'Choose a place' : a.places.every((p) => a.gear[p].length || a.gearNote[p]) ? null : 'Say what you have there') : page === 'when' ? (!a.days.length ? 'Choose your days' : a.minutes ? null : 'Choose how long') : null;
}
function Question({ page, a, set, made, reasons, t, onBack, onNext, talk, onTalk }: Inside & { page: Ask; t: Animated.Value; onBack: () => void; onNext: () => void; talk: boolean; onTalk: (on: boolean) => void }) {
  const styles = useStyles(), { calm, roomy, short } = useLook(), ask = asks[page], i = pages.indexOf(page), no = missing(page, a), shown = page === 'plan' ? made.days[0].parts[0]?.id ?? null : null, said = (words: string) => { set(fromWords(page, ask.talk, words, a)); onTalk(false); }, scroll = useRef<ScrollView>(null);
  return <View testID={`ask-${page}`} style={styles.all}>
    <View style={[styles.bar, { paddingTop: TOP }]}><IconButton bare icon="chevron-left" label="Back" testID="first-back" onPress={onBack} />
      <View accessible accessibilityLabel={`Question ${i + 1} of ${pages.length}`} style={styles.beads}>{pages.map((x, n) => <View key={x} style={[styles.bead, n < i && styles.beadDone, n === i && styles.beadNow]} />)}</View>
      {ask.talk ? <Pill testID="say-it" icon="mic" label={roomy ? 'Say' : 'Say it'} spoken="Say or type your answer" onPress={() => onTalk(true)} /> : <View style={styles.noTalk} />}</View>
    <ScrollView ref={scroll} testID="first-scroll" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.grows}>
      <Animated.View style={[styles.grows, { opacity: t, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [calm ? 0 : space.s24, 0] }) }] }]}>
        <View style={[styles.ask, page === 'plan' && shown && !roomy ? styles.askWith : null]}><View style={page === 'plan' ? styles.grow : undefined}><Txt role={short || roomy ? 'sectionTitle' : 'pageTitle'} accessibilityRole="header">{page === 'plan' && made.hold ? 'Your plan waits for now' : ask.title}</Txt>{page === 'plan' ? <Txt tone="soft">{made.hold ? `Have someone look at your ${waitsFor(a)} first. Then tell Form what they said, and it makes your plan.` : planSays(a, made)}</Txt> : <Txt tone="soft">{ask.why}</Txt>}</View>{page === 'plan' && shown && !roomy ? <View style={at.headPersonShort}><Person id={shown} /></View> : null}</View>
        {page === 'want' ? <Want a={a} set={set} made={made} /> : page === 'before' ? <Before a={a} set={set} /> : page === 'hard' ? <Hard a={a} set={set} /> : page === 'sore' ? <Sore a={a} set={set} /> : page === 'where' ? <Where a={a} set={set} /> : page === 'when' ? <When a={a} set={set} /> : page === 'you' ? <You a={a} set={set} /> : page === 'plan' ? <PlanMade a={a} set={set} made={made} reasons={reasons} /> : <Keep a={a} set={set} />}
      </Animated.View></ScrollView>
    {page === 'plan' || page === 'keep' ? null : <SoFar made={made} reasons={reasons} a={a} page={page} />}
    <View style={[styles.foot, { paddingBottom: BOTTOM + space.s8 }]}><Button testID="first-next" label={no ?? (page === 'plan' ? 'Keep this plan' : page === 'keep' ? 'See today' : 'Next')} disabled={!!no} onPress={onNext} /></View>
    {talk && ask.talk ? <Say title={ask.title} sample={ask.sample ?? ''} onSend={said} onClose={() => onTalk(false)} hear={(w) => heardAs(page, ask.talk, w, a)} /> : null}
  </View>;
}
const planSays = (a: Told, made: Made) => `${plural(a.days.length || 2, 'day')} a week, about ${made.minutes} minutes. ${a.notes.length ? 'What you said in your own words is kept for Coach.' : 'You find your weights in the first workout.'}`;

/** The plan as it stands, one thin band for each thing they want. It says what the last answer changed. */
function SoFar({ made, reasons, a, page }: { made: Made; reasons: Reason[]; a: Told; page: Ask }) {
  const styles = useStyles(), { short, roomy } = useLook(), parts = made.days[0].parts, key = parts.map((p) => p.id).join(), was = useRef<{ key: string; ids: string[] }>({ key, ids: parts.map((p) => p.id) }), [news, setNews] = useState<string | null>(null);
  useEffect(() => { if (was.current.key === key) return; const ids = parts.map((p) => p.id), came = ids.filter((id) => !was.current.ids.includes(id)), went = was.current.ids.filter((id) => !ids.includes(id)); was.current = { key, ids }; setNews(came.length && went.length ? `${nameOf(came[0])} now, not ${nameOf(went[0]).toLowerCase()}.` : came.length ? `${nameOf(came[0])} is in.` : went.length ? `${nameOf(went[0])} is out.` : null); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!reasons.length || (short && roomy && !news && !made.hold)) return null; const one = short || roomy, basics = parts.filter((p) => !p.reason);
  if (made.hold) return <View testID="so-far" style={styles.soFar}><Strip tone="care" title="Your plan waits" words={`until someone looks at your ${waitsFor(a)}`} /></View>;
  if (one) return <View testID="so-far" style={styles.soFar}><Strip tone={reasons[0].tone} title={roomy ? '' : news ? 'Your plan:' : 'Your plan so far:'} words={news ?? plural(parts.length, 'movement')} /></View>;
  return <View testID="so-far" style={styles.soFar}><View style={styles.soFarHead}><Txt role="meta" tone="soft">{page === 'want' ? 'Your plan, as you choose' : 'Your plan so far'}</Txt>{news ? <Txt role="meta" tone="action" accessibilityLiveRegion="polite" testID="plan-news" style={styles.news}>{news}</Txt> : null}</View>
    {reasons.map((r) => <Strip key={r.id} tone={r.tone} title={Name(r)} words={parts.filter((p) => p.reason?.id === r.id).map((p) => nameOf(p.id)).join(', ') || 'shares the others'} />)}{basics.length ? <Strip tone="sand" title="The rest of you" words={basics.map((p) => nameOf(p.id)).join(', ')} /> : null}</View>;
}
function Strip({ tone, title, words }: { tone: Parameters<typeof useWash>[0]; title: string; words: string }) { const styles = useStyles(), ground = useWash(tone); return <View style={[styles.strip, { backgroundColor: ground }]}><Txt role="meta" numberOfLines={1} maxFontSizeMultiplier={1.5}>{title ? <Txt role="bodyStrong" maxFontSizeMultiplier={1.5}>{`${title}  `}</Txt> : null}{words}</Txt></View>; }

/* ---------------- said or typed ---------------- */

function heardAs(page: Ask, kind: AskId | 'want' | undefined, text: string, a: Told): string[] {
  if (!text.trim() || !kind) return []; if (kind === 'want') return hearWants(text).map((p) => p.title ?? kinds[p.kind].title); const list = understand(kind, text, a).heard;
  if (page === 'where') { const at0 = understand('places', text, a), places = (at0.patch.places ?? a.places) as Place[], p = places[0] ?? 'home'; return [...at0.heard, ...understand(`gear-${p}`, text, a).heard.filter((x) => !x.startsWith('Also'))]; }
  return page === 'when' ? [...list, ...understand('time', text, a).heard] : list;
}
function fromWords(page: Ask, kind: AskId | 'want' | undefined, text: string, a: Told): Partial<Told> {
  if (kind === 'want') { const more = hearWants(text).filter((p) => !a.picks.some((x) => x.id === p.id)); return { picks: [...a.picks, ...more] }; }
  const r = understand(kind!, text, a); if (page === 'when') return { ...r.patch, ...understand('time', text, a).patch };
  if (page === 'where') { const places = (r.patch.places ?? (a.places.length ? a.places : ['home'])) as Place[], gear = understand(`gear-${places[0]}`, text, a); return { ...r.patch, places, ...(gear.heard.some((x) => !x.startsWith('Also')) ? gear.patch : null) }; }
  return r.heard.length ? r.patch : { notes: [...a.notes, text.trim()] };
}
function Say({ title, sample, onSend, onClose, hear }: { title: string; sample: string; onSend: (words: string) => void; onClose: () => void; hear: (words: string) => string[] }) {
  const styles = useStyles(), [typing, setTyping] = useState(false), [words, setWords] = useState(''), got = hear(words);
  return <View style={styles.over} accessibilityViewIsModal><Tap label="Close" testID="say-close" onPress={onClose} down={null} style={styles.scrim}><View /></Tap><View testID="say" style={[styles.say, { paddingBottom: BOTTOM + space.s12 }]}><View style={styles.sayHead}><Txt role="sectionTitle" style={styles.grow}>{title}</Txt><IconButton bare icon="x" label="Close" onPress={onClose} /></View>
    {typing ? <><Composer testID="first" focus label="Your answer" value={words} onChange={setWords} onSend={onSend} onTalk={() => setTyping(false)} />{words.trim() ? <Txt tone="soft">{got.length ? `Form fills in: ${got.join('. ')}.` : 'Form keeps this for Coach, in your words.'}</Txt> : null}</> : <Talking testID="first" sample={sample} sendLabel="Use this" onSend={onSend} onClose={() => setTyping(true)} />}</View></View>;
}

/* ---------------- the questions ---------------- */

/** The page under the last band, so a short list of bands never stops in the middle of the screen. */
function Fill({ white }: { white?: boolean }) { const styles = useStyles(), { c } = useLook(); return <View style={[styles.end, { backgroundColor: white ? c.panel : c.page }]} />; }
type Q = { a: Told; set: Set };
/** Each thing is a band. Chosen ones take their tone, and the person in the last one moves. */
function Want({ a, set, made }: Q & { made: Made }) {
  const styles = useStyles(), [last, setLast] = useState(a.picks.at(-1)?.id ?? ''), [own, setOwn] = useState(''), { roomy } = useLook(), ids = Object.keys(kinds), tone = (id: string) => (['aqua', 'sun', 'leaf'] as const)[a.picks.findIndex((p) => p.id === id)] ?? 'sand';
  const flip = (id: string) => { const on = a.picks.some((p) => p.id === id); setLast(on ? '' : id); set({ picks: on ? a.picks.filter((p) => p.id !== id) : [...a.picks, { id, kind: id }] }); }, add = () => { const more = own.trim(); if (!more) return; const title = more[0].toUpperCase() + more.slice(1), like = hearWants(more)[0]; set({ picks: [...a.picks, { id: `own-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, kind: like.kind, title }] }); setOwn(''); };
  return <><Band><Field hideLabel label="In your own words" placeholder="In your own words" value={own} onChangeText={setOwn} onSubmitEditing={add} testID="want-own" />{own.trim().length > 2 ? <Pills><Pill testID="want-add" icon="plus" label="Add this" onPress={add} /></Pills> : null}
      {a.picks.filter((p) => p.title).map((p) => <Mark key={p.id} role="checkbox" title={p.title!} sub={`Uses movements like “${kinds[p.kind].title}”`} on onPress={() => set({ picks: a.picks.filter((x) => x.id !== p.id) })} last />)}</Band>
    {ids.map((id, i) => { const on = a.picks.some((p) => p.id === id); return <WantBand key={id} id={id} on={on} live={last === id} ground={on ? tone(id) : i % 2 ? 'paper' : 'white'} onPress={() => flip(id)} picture={!roomy} gives={made.days.flatMap((d) => d.parts).find((p) => p.reason?.id === id) ?? null} />; })}<Fill /></>;
}
function WantBand({ id, on, live, ground, onPress, picture, gives }: { id: string; on: boolean; live: boolean; ground: Parameters<typeof useWash>[0]; onPress: () => void; picture: boolean; gives: Part | null }) {
  const styles = useStyles(), color = useWash(ground), { narrow } = useLook(), k = kinds[id], lead = k.leads[0], box = narrow ? at.bandSmall.width - space.s20 : at.bandPic;
  return <Tap testID={`want-${id}`} role="checkbox" chosen={on} label={k.title} onPress={onPress} style={[styles.want, { backgroundColor: color }]}><View style={[styles.wantRing, on && styles.wantOn]}>{on ? <Icon name="check" tone="onAction" box={size.iconSmall} /> : null}</View><View style={styles.grow}><Txt role={narrow ? 'button' : 'sectionTitle'}>{k.title}</Txt>{on ? <Txt role="meta">{gives ? `${nameOf(gives.id)}. ${gives.why}` : 'Later ones share what the first three bring.'}</Txt> : null}</View>{picture ? <View style={{ width: box, height: box }}>{live ? <Person id={lead} /> : <Pic id={lead} box={box} start plain />}</View> : null}</Tap>;
}
function Before({ a, set }: Q) {
  const tones = ['leaf', 'aqua', 'sun'] as const;
  return <>{EXPERIENCES.map((x, i) => { const on = a.experience === x.id; return <Band key={x.id} tone={tones[i]} move={x.move} live={on} beside><Mark testID={`before-${x.id}`} title={x.label} sub={x.detail} on={on} last onPress={() => set({ experience: x.id })} />{on ? <Txt role="meta" testID="before-back">{x.back}</Txt> : null}</Band>; })}</>;
}
function Hard({ a, set }: Q) {
  const { narrow } = useLook();
  const [open, setOpen] = useState<string | null>(null), styles = useStyles(), { roomy } = useLook(), on = LIMITS.find((x) => x.id === open), word = on && a.limits[on.id];
  return <><Band tone="aqua">{LIMITS.map((x, i) => { const said = a.limits[x.id]; return <View key={x.id} style={i < LIMITS.length - 1 && styles.under}><Tap testID={`hard-${x.id}`} label={`${x.label}${said ? `, ${LIMIT_WORDS.find((w) => w.id === said)!.label}` : ''}`} open={open === x.id} onPress={() => setOpen(open === x.id ? null : x.id)} style={styles.line}><Txt role={said ? 'bodyStrong' : 'body'} style={styles.grow}>{x.label}</Txt>{said ? <Txt role="meta" tone="action">{LIMIT_WORDS.find((w) => w.id === said)!.label}</Txt> : null}<Icon name={open === x.id ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap>
      {open === x.id ? <View style={styles.opened}>{roomy || narrow ? null : <View style={at.bandSmall}><Person id={word === 'cant' || word === 'rather' ? x.instead : x.move} /></View>}<View style={styles.openWords}><Pills>{LIMIT_WORDS.map((w) => <Pill key={w.id} ground role="radio" testID={`hard-${x.id}-${w.id}`} label={w.label} on={said === w.id} onPress={() => { const { [x.id]: _, ...rest } = a.limits; set({ limits: said === w.id ? rest : { ...a.limits, [x.id]: w.id }, limitsNone: false }); }} />)}</Pills><Txt role="meta">{word === 'help' ? `Kept, with ${x.help}.` : word ? `${nameOf(x.instead)} instead. It ${x.why}.` : `${nameOf(x.move)} asks for it.`}</Txt></View></View> : null}</View>; })}
      <Mark testID="hard-none" role="checkbox" title="None of these" on={a.limitsNone} last onPress={() => { setOpen(null); set({ limits: {}, limitsNone: !a.limitsNone }); }} /></Band>
    <Band tone="sun" title="Told to avoid something?" sub="By a doctor or therapist, in your own words."><Field hideLabel label="What you were told to avoid" placeholder="No twisting" value={a.avoid} onChangeText={(avoid) => set({ avoid })} testID="hard-avoid" />{a.avoid.trim() ? <Txt role="meta">Coach keeps this. Form can’t check your plan against it, so skip anything that goes against it.</Txt> : null}</Band></>;
}
function Sore({ a, set }: Q) {
  const any = a.areas.length > 0;
  return <><Band tone="aqua"><Pills>{AREAS.map((x) => <Pill key={x.key} ground testID={`sore-${x.key}`} label={x.label} on={a.areas.includes(x.key)} onPress={() => set({ areas: toggle(a.areas, x.key), areasNone: false, areasPrivate: false, worsening: null })} />)}</Pills>
      {any ? null : <View><Mark testID="sore-none" role="checkbox" title="Nothing right now" on={a.areasNone} onPress={() => set({ areas: [], areasNone: true, areasPrivate: false, worsening: null })} /><Mark testID="sore-private" role="checkbox" title="I’d rather not say" on={a.areasPrivate} last onPress={() => set({ areas: [], areasNone: false, areasPrivate: true, worsening: null })} /></View>}</Band>
    {any ? <Band tone="sun" title="Is any of it new, severe or getting worse?"><OneOf testID="worse" label="Is it getting worse" options={[{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes' }, { id: 'unsure', label: 'I’m not sure' }]} value={a.worsening} onChange={(worsening) => set({ worsening })} />{a.worsening && a.worsening !== 'no' ? <Txt>Then have a doctor or physical therapist look at it first. Form keeps your answers and waits. If you have chest pain, trouble breathing or feel faint, call 911 now.</Txt> : null}</Band> : null}
    <Band title={any ? undefined : 'Why we ask'} sub="It stays on this phone. Form doesn’t diagnose anything, and it never shares this with your group." /><Fill white /></>;
}
function Where({ a, set }: Q) {
  const styles = useStyles(), tones = ['aqua', 'sun', 'leaf'] as const, { roomy } = useLook(), pick = (p: Place, id: string) => set({ gear: { ...a.gear, [p]: id === 'none' ? (a.gear[p].includes('none') ? [] : ['none']) : toggle(a.gear[p].filter((x) => x !== 'none'), id) } });
  return <>{PLACES.map((p, i) => { const on = a.places.includes(p.id), art = p.id === 'outdoors' ? 'parkbench' : p.id; return <Band key={p.id} tone={tones[i]}>
    <View style={styles.place}><View style={styles.grow}><Mark testID={`place-${p.id}`} role="checkbox" title={p.label} on={on} last onPress={() => set({ places: PLACES.map((x) => x.id).filter((x) => (x === p.id ? !on : a.places.includes(x))) })} /></View>{roomy ? null : <Image source={kitArt[art]} resizeMode="contain" style={at.placeArt} accessible={false} />}</View>
    {on ? <>{GEAR[p.id].map((g) => <View key={g.title} style={styles.gear}><Txt role="meta" tone="soft">{g.title}</Txt><View style={styles.kit}>{g.items.map((id) => <Gear key={id} id={id} on={a.gear[p.id].includes(id)} onPress={() => pick(p.id, id)} testID={`gear-${p.id}-${id}`} />)}</View></View>)}<Mark testID={`gear-${p.id}-none`} role="checkbox" title="None of these. Just me" on={a.gear[p.id].includes('none')} last onPress={() => pick(p.id, 'none')} /></> : null}</Band>; })}<Fill /></>;
}
function Gear({ id, on, onPress, testID }: { id: string; on: boolean; onPress: () => void; testID: string }) {
  const styles = useStyles(), { roomy } = useLook(), g = gearOf(id);
  return <Tap testID={testID} role="checkbox" chosen={on} label={g.label} onPress={onPress} style={[styles.item, roomy && styles.itemWide]}><View style={[styles.itemArt, on && styles.itemOn]}><Image source={kitArt[id]} resizeMode="contain" style={at.gearArt} accessible={false} />{on ? <View style={styles.itemTick}><Icon name="check" tone="onAction" box={size.iconSmall} /></View> : null}</View><Txt role={on ? 'bodyStrong' : 'meta'} style={[styles.middle, roomy && styles.itemWords]}>{g.label}</Txt></Tap>;
}
function When({ a, set }: Q) {
  const styles = useStyles(), { roomy, narrow } = useLook(), many = a.days.length >= 6;
  return <><Band tone="aqua"><View style={styles.week}>{DAYS.map((d) => { const on = a.days.includes(d.id); return <Tap key={d.id} testID={`day-${d.id}`} role="checkbox" chosen={on} label={d.name} onPress={() => set({ days: toggle(a.days, d.id), keepDays: false })} style={[styles.dayTap, on && styles.dayOn, (roomy || narrow) && styles.dayWide]}><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'} maxFontSizeMultiplier={1.4}>{d.short}</Txt></Tap>; })}</View>
      <Txt testID="week-says">{weekSays(a.days)}</Txt>{many ? <Txt role="meta" tone="soft">This is our own suggestion. You can keep them all.</Txt> : null}{a.days.length ? null : <Pills><Pill ground testID="days-suggest" label="Suggest some for me" onPress={() => set({ days: [SUGGESTED[0], SUGGESTED[2], SUGGESTED[3]] })} /></Pills>}</Band>
    <Band tone="sun" title="How long each time?"><OneOf testID="minutes" label="How long" options={[20, 30, 45].map((n) => ({ id: `${n}`, label: `${n} minutes` }))} value={a.minutes ? `${a.minutes}` : null} onChange={(n) => set({ minutes: Number(n) as Minutes })} />{a.minutes ? <Txt>{`Room for ${{ 20: 'four', 30: 'five', 45: 'seven' }[a.minutes]} movements, with a rest after every set.`}</Txt> : null}</Band>
    <Band title="Want a reminder?" sub={a.remind === null ? 'Only on the days you train. Off until you turn it on.' : `At ${sayTime(a.remind)} on the days you train.`}><Mark testID="remind" role="switch" title="Remind me" on={a.remind !== null} last onPress={() => set({ remind: a.remind === null ? 420 : null })} />{a.remind === null ? null : <Slide testID="remind-at" label="Reminder time" value={a.remind} min={300} max={1320} step={15} say={sayTime} onChange={(remind) => set({ remind })} />}</Band><Fill white /></>;
}
function You({ a, set }: Q) {
  const styles = useStyles(), kg = a.units === 'kg', [lo, hi] = WEIGHT_RANGE[a.units], lb = typeof a.pounds === 'number' ? a.pounds : null, now = lb === null ? null : Math.round(kg ? lb * KG : lb), put = (n: number) => set({ pounds: kg ? n / KG : n });
  return <><Band tone="aqua" title="What should we call you?"><Field hideLabel label="Your first name" placeholder="First name" value={a.name} onChangeText={(name) => set({ name: name.slice(0, 30) })} autoCapitalize="words" testID="you-name" /></Band>
    <Band tone="sun" title="Your age" sub={a.age && a.age !== 'private' ? `You start with ${AGES.find((x) => x.id === a.age)!.rest} seconds of rest between sets.` : 'It sets how long you rest between sets. Nothing else.'}><Pills>{AGES.map((x) => <Pill key={x.id} ground role="radio" testID={`age-${x.id}`} label={x.label} on={a.age === x.id} onPress={() => set({ age: a.age === x.id ? null : x.id })} />)}<Pill ground role="radio" testID="age-private" label="I’d rather not say" on={a.age === 'private'} onPress={() => set({ age: 'private' })} /></Pills></Band>
    <Band title="Your weight" sub="Standing up, climbing and push-ups all lift your own weight, so this is part of your starting point.">{now === null ? <Pills><Pill testID="weight-add" label="Add it" onPress={() => set({ pounds: 165 })} /><Pill testID="weight-private" label="I’d rather not say" on={a.pounds === 'private'} onPress={() => set({ pounds: a.pounds === 'private' ? null : 'private' })} /></Pills> : <><Slider testID="weight" label="Your weight" unit={a.units} value={now} step={1} least={lo} most={hi} fine onChange={put} /><Pills style={styles.start}><OneOf testID="units" label="Units" options={[{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilograms' }]} value={a.units} onChange={(units) => set({ units })} /><Pill testID="weight-clear" label="Leave it out" onPress={() => set({ pounds: null })} /></Pills></>}</Band><Fill white /></>;
}

/* ---------------- the plan, opened ---------------- */

function PlanMade({ a, set, made, reasons }: Q & { made: Made; reasons: Reason[] }) {
  const styles = useStyles(), [day, setDay] = useState(0), [open, setOpen] = useState<string | null>(null), { roomy } = useLook(), d = made.days[Math.min(day, made.days.length - 1)], groups: { r: Reason | null; parts: Part[] }[] = [...reasons.map((r) => ({ r: r as Reason | null, parts: d.parts.filter((p) => p.reason?.id === r.id) })), { r: null, parts: d.parts.filter((p) => !p.reason) }].filter((g) => g.parts.length);
  if (made.hold) return <><Band tone="care" title="What to ask them"><Txt>Is it all right for me to do strength training? Is there anything I should leave out, or keep light?</Txt></Band><Band title="Still open to you" sub="You can look through every movement, and your reasons are kept. If you have chest pain, trouble breathing or feel faint, call 911 now." /></>;
  return <>{made.days.length > 1 ? <View style={styles.days}><OneOf testID="plan-day" label="Workout" options={made.days.map((x, i) => ({ id: `${i}`, label: i ? 'Second day' : 'First day' }))} value={`${day}`} onChange={(x) => { setDay(Number(x)); setOpen(null); }} /></View> : null}
    {groups.map(({ r, parts }) => <Band key={r?.id ?? 'rest'} tone={r ? r.tone : 'white'} title={r ? r.title : 'For all the rest of you'}>{parts.map((p, i) => <View key={p.id} style={i < parts.length - 1 && styles.under}><Tap testID={`made-${p.id}`} label={`${nameOf(p.id)}, ${sayPart(p)}. ${p.why}`} open={open === p.id} onPress={() => setOpen(open === p.id ? null : p.id)} style={styles.made}>{roomy ? null : <Pic id={p.id} box={at.dockRound} start plain />}<View style={styles.grow}><Txt role="button">{nameOf(p.id)}</Txt><Txt digits>{sayPart(p)}</Txt><Txt role="meta">{p.why}</Txt>{p.instead ? <Txt role="meta" tone="action">{p.instead}</Txt> : null}{p.help ? <Txt role="meta" tone="action">{p.help}</Txt> : null}</View><Icon name={open === p.id ? 'chevron-up' : 'repeat'} tone="action" box={size.iconSmall} /></Tap>
      {open === p.id ? <View style={styles.swaps}><Txt role="bodyStrong">Do another instead</Txt>{p.swaps.length ? <Pills>{p.swaps.slice(0, 4).map((to) => <Pill key={to} ground testID={`made-swap-${to}`} label={nameOf(to)} onPress={() => { const first = Object.entries(a.swaps).find(([, v]) => v === p.id)?.[0] ?? p.id; set({ swaps: { ...a.swaps, [first]: to === first ? '' : to } }); setOpen(null); }} />)}</Pills> : <Txt role="meta">Nothing else fits what you have right now.</Txt>}</View> : null}</View>)}</Band>)}
    <Fill /></>;
}
function Keep({ a, set }: Q) {
  const [who, setWho] = useState(a.signedIn), styles = useStyles();
  return <><Band tone="aqua">{who ? <><View style={styles.in}><Icon name="check" tone="action" /><Txt role="sectionTitle">You’re signed in</Txt></View><Txt>Your plan is kept.</Txt></> : <SignIn fresh onDone={(x) => { setWho(x.by); set({ signedIn: x.by, ...(!a.name.trim() && x.name ? { name: x.name.split(' ')[0] } : null) }); }} />}</Band>
    <Band title={a.name.trim() ? `That’s everything, ${a.name.trim()}` : 'What should we call you?'} sub={a.name.trim() ? (who ? null : 'You can also go on without an account. Your plan then stays on this phone.') : undefined}>{a.name.trim() ? null : <Field hideLabel label="Your first name" placeholder="First name" value={a.name} onChangeText={(name) => set({ name })} testID="keep-name" />}</Band><Fill white /></>;
}

const useStyles = makeStyles(({ c, roomy, short }) => ({
  all: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, grows: { flexGrow: 1 }, middle: { textAlign: 'center' as const }, start: { alignItems: 'center' },
  helloTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: gutter }, hello: { paddingHorizontal: gutter, paddingTop: short ? space.s16 : space.s32, gap: space.s12 }, helloWords: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, helloPerson: { flexGrow: 1 }, helloFoot: { borderTopLeftRadius: at.shoulder, borderTopRightRadius: at.shoulder, paddingHorizontal: gutter, paddingTop: space.s24, gap: space.s4 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: gutter - space.s12, paddingRight: gutter }, beads: { flex: 1, flexDirection: 'row', alignItems: 'center', ...at.beadGap }, bead: { flex: 1, height: at.bead.height, borderRadius: at.bead.borderRadius, backgroundColor: c.line }, beadDone: { backgroundColor: c.action }, beadNow: { flex: 2, height: at.beadNow.height, borderRadius: at.beadNow.borderRadius, backgroundColor: c.action }, noTalk: { width: size.target },
  ask: { paddingHorizontal: gutter, paddingTop: space.s12, paddingBottom: at.over + space.s16, gap: space.s4 }, askWith: { flexDirection: 'row', alignItems: 'center', paddingBottom: at.over }, end: { minHeight: at.over, borderTopLeftRadius: at.shoulder, borderTopRightRadius: at.shoulder, marginTop: -at.over, flexGrow: 1 },
  foot: { paddingHorizontal: gutter, paddingTop: space.s12, backgroundColor: c.panel }, soFar: { backgroundColor: c.panel, borderTopWidth: at.line, borderTopColor: c.line, paddingTop: roomy || short ? 0 : space.s8 }, soFarHead: { flexDirection: 'row', justifyContent: 'space-between', gap: space.s12, paddingHorizontal: gutter, paddingBottom: space.s4 }, news: { flexShrink: 1, textAlign: 'right' as const }, strip: { borderTopLeftRadius: at.stripRound, borderTopRightRadius: at.stripRound, marginBottom: -at.stripLap, paddingHorizontal: gutter, paddingTop: space.s4, paddingBottom: at.stripLap + space.s4 },
  want: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: at.wantHigh, borderTopLeftRadius: at.shoulder, borderTopRightRadius: at.shoulder, marginTop: -at.over, paddingHorizontal: gutter, paddingTop: space.s8, paddingBottom: at.over + space.s8 }, wantRing: { ...at.ring, ...at.ringSquare, borderColor: c.soft, alignItems: 'center', justifyContent: 'center' }, wantOn: { backgroundColor: c.action, borderColor: c.action },
  line: { minHeight: size.button, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 }, under: { borderBottomWidth: at.line, borderBottomColor: c.stageDeep }, opened: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingBottom: space.s16 }, openWords: { flex: 1, gap: space.s8 },
  place: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, gear: { gap: space.s8 }, kit: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, item: { width: at.gearWide, alignItems: 'center', gap: space.s4 }, itemWide: { width: '100%', flexDirection: 'row', gap: space.s12 }, itemWords: { flex: 1, textAlign: 'left' as const }, itemArt: { borderRadius: size.card, padding: space.s4, borderWidth: at.ring.borderWidth, borderColor: c.panel, backgroundColor: c.panel }, itemOn: { borderColor: c.action }, itemTick: { position: 'absolute', right: -space.s4, top: -space.s4, ...at.ring, borderWidth: 0, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s4 }, dayTap: { flex: 1, minHeight: size.button, borderRadius: size.card, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, dayOn: { backgroundColor: c.action }, dayWide: { flex: undefined, minWidth: at.stageShort.height / 3, paddingHorizontal: space.s8 },
  days: { paddingHorizontal: gutter, paddingBottom: at.over + space.s12, marginTop: -space.s12 }, made: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s12 }, swaps: { gap: space.s8, paddingBottom: space.s16 }, in: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, scrim: { flex: 1, backgroundColor: c.scrim }, say: { backgroundColor: c.panel, borderTopLeftRadius: at.shoulder, borderTopRightRadius: at.shoulder, paddingHorizontal: gutter, paddingTop: space.s20, gap: space.s12, maxHeight: '85%' as const }, sayHead: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s8 },
}));
