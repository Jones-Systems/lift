// The first time. It starts with who you are: your name becomes your face, and it rides the same line through every answer that it will ride through every workout.
// The plan at the end names the answer each movement came from. Who you train with is asked last, and nothing is picked for you.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Image, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { announceScreen } from '../../gallery/announce';
import { movementById } from '../../movements/data/movements';
import { Figure, type Where } from '../../whole/areas/body/Figure';
import { withAccount } from '../../whole/areas/account/facts';
import { noOneYet } from '../../whole/areas/people/groups';
import type { Place as Spot } from '../../whole/core/care';
import { TODAY } from '../../whole/core/dates';
import { fromFirst } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { putWeights } from '../../whole/core/weights';
import { opening } from '../../whole/first/why/address';
import { kitArt } from '../../whole/first/why/kitArt';
import { AGES, ageBand, amountOf, AREAS, areasPhrase, buildPlan, DAYS, EXPERIENCES, GEAR, gearOf, goalOf, GOALS, HEALTH_SAMPLE, inOrder, KG, LIMITS, LIMIT_WORDS, missing, onHold, opens, PLACES, PAGE_TITLE, restOf, resultOf, route, SUGGESTED, toggle, understand, WEIGHT_RANGE, weekSays, type Answers, type InjuryArea, type LimitId, type Minutes, type PageId, type Place } from '../../whole/first/why/model';
import { Arrive, Button, Field, Icon, IconButton, Stack, Tap, Txt } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook, type TextSize } from '../../whole/look';
import { bodyCredit, figureCredit, Person, Pic } from '../../whole/person';
import { SignIn } from '../../whole/SignIn';
import { L } from '../../variants/a/theme';
import { SpotContext } from '../../whole/place';
import { Still } from './Faces';
import { Lane } from './Lane';
import { Link, Links, Part, Switch, Words } from './parts';
import { onMyOwn, withKept, withPeople } from './people';
import { Aside, Full, Mark, Marks, Pick, Picks, Points, Ruler, Stops, Top } from './pieces';
import { Write } from './Say';
import { box, face, lift, part, round, text, wash } from './tokens';

type Page = PageId | 'company'; type With = 'own' | 'code' | 'later' | null;
const plain = (t: string) => t.replace(/’/g, "'").replace(/[“”]/g, '"');
/** Your name comes first here, and the people come last. */
const pagesOf = (a: Answers): Page[] => ['welcome', 'name', ...route(a).filter((x) => x !== 'welcome' && x !== 'name'), 'company'];
const parts: readonly (readonly string[])[] = [['name', 'goals', 'experience', 'about'], ['limits', 'careful', 'check', 'pause'], ['places', 'gear-home', 'gear-gym', 'gear-outdoors'], ['week', 'time'], ['plan', 'save', 'company']];
/** The face being made. Before there is a name, it waits. */
function Mine({ name, of }: { name: string; of: number }) { const styles = useStyles(), letter = name.trim()[0]?.toUpperCase(); return <View aria-hidden style={[styles.face, { width: of, height: of, borderRadius: of / 2 }, !letter && styles.faceWait]}><Still>{letter ? <Txt role={of > 70 ? 'pageTitle' : of > 36 ? 'button' : 'caption'} tone="onAction">{letter}</Txt> : <Icon name="user-round" tone={of > 70 ? 'soft' : 'action'} box={of * 0.5} />}</Still></View>; }

const samples: Partial<Record<Page, string>> = { name: 'Call me Alex', goals: 'I want to climb stairs and keep up with the grandkids', experience: 'I did some a long time ago', about: 'I am 57 and 168 pounds', limits: 'Getting down to the floor is hard', careful: 'My right knee', check: 'No, it has been like this a while', places: 'At home', 'gear-home': 'Two dumbbells, a bench and a chair', 'gear-gym': 'Dumbbells, a bench and a cable machine', 'gear-outdoors': 'A park bench and some stairs', week: 'Monday, Wednesday and Friday', time: 'About half an hour' };

export function First() {
  const { endFirst } = useForm(), styles = useStyles(), { calm } = useLook(), [asked] = useState(opening), [page, setPage] = useState<Page>(() => (Platform.OS === 'web' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('step') === 'company' ? 'company' : asked.page)), [a, setA] = useState<Answers>(asked.answers), [sheet, setSheet] = useState<{ title: string; body: ReactNode } | null>(null), [company, setCompany] = useState<With>(null), [email, setEmail] = useState<string | undefined>(), [joined, setJoined] = useState(false);
  const pages = pagesOf(a), at = pages.indexOf(page), set = (patch: Partial<Answers>) => setA((was) => ({ ...was, ...patch })), close = () => setSheet(null), open = (title: string, body: ReactNode) => setSheet({ title, body }), back = () => { close(); setPage(pages[Math.max(0, at - 1)]); };
  useEffect(() => { const id = setTimeout(() => announceScreen(page === 'company' ? 'Who you train with' : PAGE_TITLE[page]), 0); return () => clearTimeout(id); }, [page]);
  const finish = () => endFirst((f) => { let x = onMyOwn(fromFirst(f, { ...resultOf(a), rest: restOf(a) })); if (joined) x = withKept(withPeople(x, { ...noOneYet, joined: ['sunday'] }), { group: 'sunday' }); if (typeof a.pounds === 'number') x = putWeights(x, { weights: [{ date: TODAY, lb: Math.round(a.pounds * 10) / 10 }] }); return a.signedIn ? withAccount(x, { way: a.signedIn, email: email ?? 'alex@example.com' }) : x; });
  const next = () => { close(); if (page === 'company') finish(); else setPage(pages[at + 1]); };
  const kit: Kit = { a, set, open, close, next, company, setCompany, joined, setJoined, setEmail };
  const inside = parts.map((g) => pages.filter((x) => g.includes(x)).length).filter(Boolean), done = Math.max(0, at - 1), short = page === 'company' ? (company ? null : 'Choose one') : page === 'name' ? null : missing(page, a), wait = short ? plain(short).replace(/"/g, '') : null;
  const word = page === 'plan' ? (onHold(a) ? 'Keep it for later' : 'Keep this plan') : page === 'save' ? 'Look around first' : page === 'company' ? 'Open my plan' : page === 'name' && !a.name.trim() ? 'Go on without a name' : 'Next', Body = bodies[page];
  return <View testID="first-crew" style={styles.all}><SpotContext.Provider value={{ place: 'cover', showing: !sheet, canBack: at > 0, top: L.viewport.safeTop, bottom: L.viewport.safeBottom + space.s8 }}>
    {page === 'welcome' ? <Welcome onStart={next} onBack={() => open('Welcome back', <><Txt>Sign in the way you did before. Your plan and everything you logged come with you.</Txt><SignIn onDone={() => endFirst((f) => f)} /></>)} onSize={() => open('Text size', <Sizes />)} />
      : <Full key={page} testID={`first-${page}`} steps={inside} at={done} label={`Question ${done + 1} of ${pages.length - 1}`} rider={<Mine name={a.name} of={face.lane} />} onBack={back} later={!!wait || page === 'save' || page === 'name'} footer={<Button testID="first-next" kind={page === 'save' || (page === 'name' && !a.name.trim()) ? 'quiet' : 'main'} label={wait ?? word} disabled={!!wait} onPress={next} />}>
        <Arrive rise={calm ? 0 : undefined} style={styles.page}><Body {...kit} />{samples[page] ? <Own page={page as PageId} a={a} set={set} /> : null}</Arrive></Full>}
    {sheet ? <Pop title={sheet.title} onClose={close}>{sheet.body}</Pop> : null}
  </SpotContext.Provider></View>;
}
type Kit = { a: Answers; set: (patch: Partial<Answers>) => void; open: (title: string, body: ReactNode) => void; close: () => void; next: () => void; company: With; setCompany: (x: With) => void; joined: boolean; setJoined: (x: boolean) => void; setEmail: (x?: string) => void };
/** Any answer can be written or said. It is read back first, and only counts once you agree. */
function Own({ page, a, set }: { page: PageId; a: Answers; set: Kit['set'] }) {
  const [got, setGot] = useState<{ patch: Partial<Answers>; heard: string[]; said: string } | null>(null);
  if (got) return got.heard.length ? <Aside kind="calm" title="We heard" testID="first-heard"><Points list={got.heard.map(plain)} /><Links><Link testID="heard-yes" label="That's right" onPress={() => { set(got.patch); setGot(null); }} /><Link testID="heard-no" tone="soft" label="Try again" onPress={() => setGot(null)} /></Links></Aside> : <Aside title="We didn't get that" testID="first-heard"><Txt>{`You said "${got.said}". Say it another way, or tap an answer above.`}</Txt><Links><Link testID="heard-no" label="Try again" onPress={() => setGot(null)} /></Links></Aside>;
  return <Write testID="first-say" label="Answer in your own words" hint="Or say it your own way" send="Done" sample={samples[page] ?? ''} onSend={(said) => setGot({ ...understand(page, said, a), said })} />;
}
function Pop({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const styles = useStyles(), { calm } = useLook(), [come] = useState(() => new Animated.Value(0)); useEffect(() => { const run = Animated.timing(come, { toValue: 1, duration: motion.settle, useNativeDriver: false }); run.start(); return () => run.stop(); }, [come]);
  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.over} accessibilityViewIsModal role="dialog" aria-modal aria-label={title}><Animated.View style={[styles.cover, { opacity: come }]}><Tap label="Close" testID="scrim" down={null} onPress={onClose} style={styles.scrim}><View /></Tap></Animated.View>
    <Animated.View testID="sheet" style={[styles.sheet, { opacity: calm ? come : 1, transform: [{ translateY: come.interpolate({ inputRange: [0, 1], outputRange: [calm ? 0 : 320, 0] }) }] }]}><View style={styles.sheetTop}><Txt role="sectionTitle" accessibilityRole="header" style={styles.grow}>{title}</Txt><IconButton icon="x" label="Close" testID="sheet-close" onPress={onClose} /></View><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetIn}>{children}</ScrollView></Animated.View></KeyboardAvoidingView>;
}
const sizes: readonly { id: TextSize; label: string }[] = [{ id: 'standard', label: 'Standard' }, { id: 'large', label: 'Large' }, { id: 'largest', label: 'Largest' }];
function Sizes() { const { s, set } = useForm(); return <><Picks label="Text size">{sizes.map((x) => <Pick key={x.id} testID={`size-${x.id}`} title={x.label} on={s.prefs.text === x.id} onPress={() => set((f) => ({ ...f, prefs: { ...f.prefs, text: x.id } }))} />)}</Picks><Txt role="caption" tone="soft">{`${figureCredit} ${bodyCredit}`}</Txt></>; }

const SHOWN = ['suitcase-carry', 'step-up', 'goblet-squat'] as const;
function Welcome({ onStart, onBack, onSize }: { onStart: () => void; onBack: () => void; onSize: () => void }) {
  const styles = useStyles(), { calm, short, roomy } = useLook(), [i, setI] = useState(0); useEffect(() => { if (calm) return undefined; const timer = setInterval(() => setI((x) => (x + 1) % SHOWN.length), 7000); return () => clearInterval(timer); }, [calm]);
  return <View testID="first-welcome" style={styles.welcome}><ScrollView contentContainerStyle={[styles.welcomeIn, { paddingTop: L.viewport.safeTop, paddingBottom: L.viewport.safeBottom + space.s8 }]}>
    <View style={styles.welcomeTop}><Link icon="eye" testID="first-size" label="Text size" onPress={onSize} /></View>
    <View style={[styles.stage, (short || roomy) && styles.stageLow]}><Person key={SHOWN[i]} id={SHOWN[i]} /></View>
    <View style={styles.welcomeWords}><Txt role="display" accessibilityRole="header" style={short || roomy ? undefined : text.big}>Get stronger, your way</Txt><Txt>A few questions about you, then a plan made from your answers. Train alone, or next to people you know.</Txt>
      <Stack gap="s8"><Button testID="first-start" label="Let's start" onPress={onStart} /><Button kind="plain" testID="first-account" label="I already have an account" onPress={onBack} /></Stack></View></ScrollView></View>;
}

/* ---------------- you ---------------- */

function Name({ a, set }: Kit) {
  const styles = useStyles(), { short, roomy } = useLook();
  return <><View style={styles.middle}><Mine name={a.name} of={short || roomy ? face.pick : face.big + space.s32} /></View><Top title={a.name.trim() ? `Hello, ${a.name.trim()}` : 'What should we call you?'} sub="This is you in the app. Coach uses your name, and so does anyone you train with." /><Field hideLabel label="Your first name" placeholder="Your first name" value={a.name} maxLength={30} autoCapitalize="words" autoComplete="given-name" onChangeText={(name) => set({ name })} testID="name-type" /></>;
}
function Goals({ a, set }: Kit) {
  const { roomy } = useLook();
  return <><Top title="What do you want to be stronger for?" sub="Pick as many as you like. The first one leads your plan." /><Picks label="What you want">{GOALS.map((g) => { const at = a.goals.indexOf(g.id); return <Pick key={g.id} many testID={`goal-${g.id}`} title={g.label} sub={at === 0 ? 'Leads your plan' : undefined} on={at > -1} onPress={() => set({ goals: toggle(a.goals, g.id) })}><View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s12 }}>{roomy ? null : <Pic id={g.move} box={box.pic} plain />}<Txt tone="soft" style={{ flex: 1 }}>{plain(`The ${movementById[g.move].name.toLowerCase()} ${g.why}`)}</Txt></View></Pick>; })}</Picks>{a.goalNote ? <Aside kind="calm"><Txt>{`"${a.goalNote}"`}</Txt><Links><Link tone="soft" label="Take it out" onPress={() => set({ goalNote: '' })} /></Links></Aside> : null}</>;
}
function Experience({ a, set }: Kit) {
  return <><Top title="How much strength training have you done?" sub="This sets how gently you begin." /><Picks label="How much">{EXPERIENCES.map((e) => <Pick key={e.id} testID={`level-${e.id}`} title={plain(e.label)} sub={e.detail} on={a.experience === e.id} onPress={() => set({ experience: e.id })}><Txt>{plain(e.back)}</Txt></Pick>)}</Picks></>;
}
function Skip({ why, yes, close }: { why: string; yes: () => void; close: () => void }) { return <><Txt>{why}</Txt><Stack gap="s8"><Button testID="skip-yes" label="Leave it out" onPress={() => { yes(); close(); }} /><Button kind="quiet" testID="skip-no" label="I'll answer it" onPress={close} /></Stack></>; }
function About({ a, set, open, close }: Kit) {
  const age = AGES.find((x) => x.id === a.age), pounds = typeof a.pounds === 'number' ? a.pounds : null, unit = a.units, [low, high] = WEIGHT_RANGE[unit], shown = pounds === null ? null : Math.round(unit === 'lb' ? pounds : pounds * KG), put = (n: number) => set({ pounds: unit === 'lb' ? n : n / KG, fromHealth: false }), start = unit === 'lb' ? 170 : 77;
  return <><Top title="Your age and weight" sub="Age sets how long you rest. Weight tells us how much your legs and arms lift already." /><Links><Link icon={a.fromHealth ? 'check' : 'heart'} testID="first-health" label={a.fromHealth ? 'Filled in from Apple Health' : 'Fill in from Apple Health'} onPress={() => open('From Apple Health', <><Txt role="button">{`Age ${HEALTH_SAMPLE.years}, ${HEALTH_SAMPLE.pounds} lb`}</Txt><Txt tone="soft">We read these two once, to fill in this page. This preview shows a sample.</Txt><Stack gap="s8"><Button testID="health-use" label="Use these" onPress={() => { set({ age: ageBand(HEALTH_SAMPLE.years), pounds: HEALTH_SAMPLE.pounds, fromHealth: true }); close(); }} /><Button kind="quiet" label="I'll enter them myself" onPress={close} /></Stack></>)} /></Links>
    <Part title="How old are you?"><Words testID="age" label="Age" options={AGES.map((x) => ({ id: x.id, label: x.label }))} value={age?.id ?? null} onChange={(id) => set({ age: id, fromHealth: false })} />{age ? <Txt tone="soft">{`You start with ${age.rest} seconds of rest between sets.`}</Txt> : a.age === 'private' ? <Txt tone="soft">Left out. You start with 75 seconds of rest.</Txt> : <Links><Link tone="soft" testID="age-skip" label="I would rather not say" onPress={() => open('Leave out your age?', <Skip why="That's fine. You start with 75 seconds of rest between sets, and can change it any time." close={close} yes={() => set({ age: 'private' })} />)} /></Links>}</Part>
    <Part title="How much do you weigh?" trailing={<Words testID="unit" label="Pounds or kilograms" options={[{ id: 'lb', label: 'lb' }, { id: 'kg', label: 'kg' }]} value={unit} onChange={(units) => set({ units })} />}><Ruler testID="first-weight" label="weight" value={shown === null ? (a.pounds === 'private' ? 'Left out' : 'Slide') : `${shown}`} unit={shown === null ? undefined : unit} downOff={shown !== null && shown <= low} upOff={shown !== null && shown >= high} onStep={(by) => put(Math.min(high, Math.max(low, (shown ?? start) + by)))} onType={(x) => { const n = Number(x.replace(/[^\d.]/g, '')); if (!n || n < low || n > high) return false; put(Math.round(n)); return true; }} />
      {a.pounds === 'private' ? null : <Links><Link tone="soft" testID="weight-skip" label="I would rather not say" onPress={() => open('Leave out your weight?', <Skip why="That's fine. You begin with the easiest versions, and find your level in your first workout." close={close} yes={() => set({ pounds: 'private' })} />)} /></Links>}</Part></>;
}

/* ---------------- your body ---------------- */

function Hard({ a, set }: Kit) {
  const styles = useStyles(), { roomy } = useLook(), [open, setOpen] = useState<LimitId | null>(null);
  const say = (id: LimitId, word: Answers['limits'][LimitId] | null) => { const limits = { ...a.limits }; if (word) limits[id] = word; else delete limits[id]; set({ limits, limitsNone: false }); };
  return <><Top title="Is any of this hard for you?" sub="We swap in something that works the same part. Tap one, then say how hard." /><Picks label="What is hard"><Pick many testID="limit-none" title="None of these" on={a.limitsNone} onPress={() => { set({ limitsNone: !a.limitsNone, limits: {} }); setOpen(null); }} />
    {LIMITS.map((l) => { const word = a.limits[l.id], on = !!word || open === l.id, out = word === 'cant' || word === 'rather'; return <Pick key={l.id} many testID={`hard-${l.id}`} left={roomy ? undefined : <Pic id={l.move} box={box.pic} plain playing={open === l.id && !word} />} title={l.label.replace(/\bmy\b/, 'my')} on={on} onPress={() => { if (on) { say(l.id, null); setOpen(null); } else { setOpen(l.id); set({ limitsNone: false }); } }}><View style={styles.asked}><Words testID={`hard-${l.id}`} label={l.label} options={LIMIT_WORDS.map((w) => ({ id: w.id, label: plain(w.label) }))} value={word ?? null} onChange={(id) => say(l.id, id)} />{word ? <View style={styles.row}>{roomy || !out ? null : <Pic id={l.instead} box={box.pic} plain />}<Txt tone="soft" style={styles.grow}>{out ? `You get the ${movementById[l.instead].name.toLowerCase()} instead. It ${l.why}.` : `We keep it, with ${l.help}.`}</Txt></View> : null}</View></Pick>; })}</Picks>
    <Part title="Told to avoid something?">{a.avoid ? <><Txt role="bodyStrong">{`"${a.avoid}"`}</Txt><Txt tone="soft">Coach goes through this with you before your first workout.</Txt><Links><Link tone="soft" testID="avoid-out" label="Take it out" onPress={() => set({ avoid: '' })} /></Links></> : <Write testID="avoid" label="What a doctor or therapist told you to avoid" hint="By a doctor or therapist" send="Keep it" sample="No lifting over my head for now" onSend={(avoid) => set({ avoid, limitsNone: false })} />}</Part></>;
}
const areaAt: Partial<Record<Spot, InjuryArea>> = { head: 'neck', neck: 'neck', shoulders: 'shoulder', 'upper-back': 'upper-back', 'lower-back': 'lower-back', elbow: 'elbow-wrist', wrist: 'elbow-wrist', forearms: 'elbow-wrist', 'front-arms': 'elbow-wrist', 'back-arms': 'elbow-wrist', hip: 'hip', glutes: 'hip', knee: 'knee', 'front-thighs': 'knee', shin: 'ankle-foot', calves: 'ankle-foot', ankle: 'ankle-foot' };
const spotOf: Record<InjuryArea, Where['place'] | null> = { neck: 'neck', shoulder: 'shoulders', 'upper-back': 'upper-back', 'lower-back': 'lower-back', 'elbow-wrist': 'elbow', hip: 'hip', knee: 'knee', 'ankle-foot': 'ankle', other: null };
function Careful({ a, set, open, close }: Kit) {
  const { short, roomy } = useLook(), press = (key: InjuryArea) => set({ areas: toggle(a.areas, key), areasNone: false, areasPrivate: false, worsening: null }), last = a.areas.at(-1), spot = last && spotOf[last];
  return <><Top title="Anything to be careful with?" sub="Old injuries, sore spots or surgery. Point to it, or tap the name." />{roomy ? null : <Figure testID="first-figure" tall={short ? box.figureShort : box.figure} kept={a.areas.flatMap((x) => (spotOf[x] ? [{ place: spotOf[x]! }] : []))} picked={spot ? { place: spot } : null} onPick={(w) => press(areaAt[w.place] ?? 'other')} />}
    <Picks label="Where"><Pick many testID="area-none" title="Nothing right now" on={a.areasNone} onPress={() => set({ areas: [], areasNone: !a.areasNone, areasPrivate: false, worsening: null })} />{AREAS.map((x) => <Pick key={x.key} many testID={`area-${x.key}`} title={x.key === 'other' ? 'Somewhere else' : x.label} on={a.areas.includes(x.key)} onPress={() => press(x.key)} />)}</Picks>
    {a.areas.length ? <Txt>{`We'll be gentler with your ${areasPhrase(a.areas)}. One question about that comes next.`}</Txt> : a.areasPrivate ? <Txt>Left out. Start light, and stop anything that hurts.</Txt> : <Links><Link tone="soft" testID="areas-skip" label="I would rather not say" onPress={() => open('Leave this out?', <Skip why="Then we can't leave out movements that might hurt you. Start light, and stop anything that causes pain. You can tell Coach later." close={close} yes={() => set({ areas: [], areasNone: false, areasPrivate: true, worsening: null })} />)} /></Links>}</>;
}
const FLAGS = ['Chest pain or pressure, severe or unusual shortness of breath, or fainting', 'Sudden weakness or numbness in your face, arm or leg, or trouble speaking', 'New numbness around your groin or buttocks, or new bladder or bowel problems', 'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine', 'A limb that looks deformed, or is cold, pale or numb'];
const Urgent = ({ open }: { open: Kit['open'] }) => <Links><Link icon="shield-alert" tone="stop" testID="first-urgent" label="When to get urgent care" onPress={() => open('Get help now', <><Txt role="bodyStrong" tone="stop">Stop and call 911, or go to an emergency department, if you have any one of these:</Txt><Points icon="shield-alert" tone="stop" list={FLAGS} /><Txt tone="soft">Form can't assess symptoms. If you are not sure, contact a clinician.</Txt></>)} /></Links>;
const worse = [{ id: 'no', label: "No, it's been like this a while" }, { id: 'yes', label: 'Yes' }, { id: 'unsure', label: "I'm not sure" }] as const;
function Check({ a, set, open }: Kit) { return <><Top title="Is any of it new, severe or getting worse?" sub={`About your ${areasPhrase(a.areas)}. If it is, get it checked before you train it.`} /><Picks label="Is it getting worse">{worse.map((x) => <Pick key={x.id} testID={`worse-${x.id}`} title={x.label} on={a.worsening === x.id} onPress={() => set({ worsening: x.id })}>{x.id === 'no' ? <Txt tone="soft">{`Then we train around your ${areasPhrase(a.areas)}, gently to begin with.`}</Txt> : undefined}</Pick>)}</Picks><Urgent open={open} /></>; }
function Pause({ a, open }: Kit) { return <><Top title="Let's get that checked first" /><Aside>{`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${areasPhrase(a.areas)}.`}</Aside><Txt>You can still finish and see your plan. It leaves those movements out, and waits to start until you tell us you've been seen.</Txt><Urgent open={open} /></>; }

/* ---------------- your days ---------------- */

const Art = ({ id }: { id: string }) => <Image source={kitArt[id]} resizeMode="contain" accessible={false} style={{ width: box.dateCol, height: box.dateCol }} />;
function Places({ a, set }: Kit) { return <><Top title="Where will you train?" sub="Pick every place that fits. We ask what each one has next." /><Marks label="Places">{PLACES.map((p) => <Mark key={p.id} role="checkbox" testID={`place-${p.id}`} inner={<Art id={p.id === 'outdoors' ? 'parkbench' : p.id} />} title={p.label} chosen={a.places.includes(p.id)} onPress={() => set({ places: PLACES.map((q) => q.id).filter((q) => (q === p.id ? !a.places.includes(q) : a.places.includes(q))) })} />)}</Marks>{a.places.length > 1 ? <Txt>Your plan can move between them, and the movements change to fit.</Txt> : null}</>; }
const gear = (place: Place) => function Gear({ a, set }: Kit) {
  const mine = a.gear[place], none = mine.includes('none'), put = (next: readonly string[]) => set({ gear: { ...a.gear, [place]: next } });
  return <><Top title={place === 'home' ? 'What do you have at home?' : place === 'gym' ? 'What does your gym have?' : 'What can you use outdoors?'} sub="None of it is needed. Each thing opens up more movements." /><Picks label="Nothing"><Pick many testID="gear-none" title={place === 'outdoors' ? 'Nothing, just space' : place === 'gym' ? "I'm not sure yet" : 'Nothing yet'} on={none} onPress={() => put(none ? [] : ['none'])} /></Picks>
    {GEAR[place].map((g) => <Part key={g.title} title={plain(g.title)}><Marks label={g.title}>{g.items.map((id) => <Mark key={id} role="checkbox" tone="plain" testID={`gear-${id}`} inner={<Art id={id} />} title={gearOf(id).label} chosen={mine.includes(id)} onPress={() => put(toggle(mine.filter((x) => x !== 'none'), id))} />)}</Marks></Part>)}
    {mine.length ? <Txt role="bodyStrong" accessibilityLiveRegion="polite">{none ? `That's enough to begin. ${opens([])} movements need nothing at all.` : `You can do ${opens(mine)} movements with this.`}</Txt> : null}{a.gearNote[place] ? <Txt tone="soft">{`Also: ${a.gearNote[place]}`}</Txt> : null}</>;
};
/** The week as one line. Your face stands on every day you train. */
function Week({ a, set }: Kit) {
  const styles = useStyles(), { roomy } = useLook(), many = a.days.length >= 6, press = (id: (typeof DAYS)[number]['id']) => set({ days: inOrder(toggle(a.days, id)), keepDays: false });
  return <><Top title="Which days suit you?" sub="Leave at least two to rest. Muscles rebuild on the days between." />{roomy ? <Picks label="Days">{DAYS.map((d) => <Pick key={d.id} many testID={`day-${d.id}`} title={d.name} on={a.days.includes(d.id)} onPress={() => press(d.id)} />)}</Picks>
    : <View style={styles.week}><View style={styles.weekLine} />{DAYS.map((d) => { const on = a.days.includes(d.id); return <Tap key={d.id} role="checkbox" testID={`day-${d.id}`} chosen={on} label={`${d.name}, ${on ? 'train' : 'rest'}`} onPress={() => press(d.id)} style={styles.day}><Txt role="meta" tone={on ? 'ink' : 'soft'} style={on && styles.strong}>{d.short}</Txt><View style={styles.daySpot}>{on ? <Mine name={a.name} of={face.stops} /> : <View style={styles.dayDot} />}</View></Tap>; })}</View>}
    {many && !a.keepDays ? <Aside title={a.days.length === 7 ? 'Seven days is a lot' : 'Six days is a lot'}><Txt>{plain(weekSays(a.days))}</Txt><Links><Link testID="week-five" label="Make it five" onPress={() => set({ days: SUGGESTED })} /><Link tone="soft" testID="week-keep" label={`Keep all ${a.days.length === 7 ? 'seven' : 'six'}`} onPress={() => set({ keepDays: true })} /></Links></Aside> : <Txt accessibilityLiveRegion="polite">{many ? 'Your week, your call. Worn out one day? Skip it, and the plan carries on.' : plain(weekSays(a.days))}</Txt>}</>;
}
const times = ([20, 30, 45] as const).map((x) => ({ id: `${x}` as '20', label: `${x} min` }));
function Time({ a, set }: Kit) {
  const plan = useMemo(() => (a.minutes ? buildPlan(a, a.minutes) : null), [a]);
  return <><Top title="How long do you have?" sub="On a normal day. Any day can be made shorter." /><Stops testID="time" label="Minutes" rider={<Mine name={a.name} of={face.stops} />} options={times} value={a.minutes ? (`${a.minutes}` as '20') : null} onChange={(x) => set({ minutes: Number(x) as Minutes })} />{plan ? <Arrive key={plan.minutes} fast><Part title={`${plan.moves.length} movements fit`}><Lane mine groups={plan.moves.map((m) => m.sets)} done={0} rider={<Mine name={a.name} of={face.lane} />} label={`${plan.moves.length} movements`} /><Txt tone="soft">{plan.moves.map((m, i) => (i ? m.name.toLowerCase() : m.name)).join(', ')}.</Txt></Part></Arrive> : null}</>;
}

/* ---------------- the plan ---------------- */

function PlanPage({ a, set }: Kit) {
  const styles = useStyles(), { roomy } = useLook(), plan = useMemo(() => buildPlan(a), [a]), [swap, setSwap] = useState<string | null>(null), days = inOrder(a.days).map((d) => DAYS.find((x) => x.id === d)!.name);
  return <><Top title={plan.name} kicker={a.name.trim() ? `Made for ${a.name.trim()}` : 'Made from your answers'} sub={`${days.length > 1 ? `${days.slice(0, -1).join(', ')} and ${days.at(-1)}` : days[0] ?? ''}, ${plan.minutes} minutes each`} /><Lane mine groups={plan.moves.map((m) => m.sets)} done={0} rider={<Mine name={a.name} of={face.lane} />} label="Your first workout" />
    {plan.onHold ? <Aside title="Get checked before you start"><Txt>You can read this plan now. It waits to start until you tell us a clinician has seen you.</Txt>{plan.leftOut.map((x) => <Txt key={x.name}>{`${x.name}: ${x.why[0].toLowerCase()}${x.why.slice(1)}`}</Txt>)}</Aside> : null}
    <View>{plan.moves.map((m) => { const from = Object.keys(a.swaps).find((k) => a.swaps[k] === m.id) ?? m.id, goal = a.goals.find((g) => m.why.startsWith(`You chose ${goalOf(g).echo}`)); return <View key={m.id} testID={`plan-${m.id}`} style={styles.move}>{roomy ? null : <Pic id={m.id} box={box.now} plain />}<View style={styles.grow}><Txt role="button">{m.name}</Txt><Txt role="meta" tone="soft">{amountOf(m)}</Txt>
      <Txt>{goal ? plain(m.why.replace(/^You chose [^.]+\. /, '')) : plain(m.why)}</Txt>{goal ? <Because>{`You said: ${goalOf(goal).label.toLowerCase()}`}</Because> : null}{m.instead ? <Because>{plain(m.instead)}</Because> : null}{m.gentler ? <Because>{plain(m.gentler)}</Because> : null}
      {m.swaps.length ? swap === m.id ? <Links>{m.swaps.map((to) => <Link key={to} testID={`swap-to-${to}`} label={movementById[to].name} onPress={() => { const swaps = { ...a.swaps }; if (to === from) delete swaps[from]; else swaps[from] = to; set({ swaps }); setSwap(null); }} />)}</Links> : <Links><Link tone="soft" testID={`swap-${m.id}`} label="Swap it" spoken={`Swap ${m.name}`} onPress={() => setSwap(m.id)} /></Links> : null}</View></View>; })}</View>
    <Txt>We don't guess your weights. You find them in your first workout, starting light.</Txt>{a.avoid ? <Aside kind="calm" title={`You were told to avoid: "${a.avoid}"`}>Coach goes through this with you first.</Aside> : null}</>;
}
const Because = ({ children }: { children: string }) => <View style={{ flexDirection: 'row', gap: space.s8, paddingTop: space.s4 }}><Icon name="check" tone="action" box={size.iconSmall} /><Txt role="meta" tone="action" style={{ flex: 1 }}>{children}</Txt></View>;
function Save({ a, set, next, setEmail }: Kit) {
  const health = a.areas.length > 0 || !!a.avoid;
  return <><Top title="Keep your plan" sub="Sign in, and your plan follows you to any phone. We get your name and email, nothing else." />{health ? <View><Switch testID="keep-health" title="Save what to be careful with, too" sub="Kept privately in your account. Never sold, shared or used for ads" on={a.keepHealth} onChange={(keepHealth) => set({ keepHealth })} />{a.keepHealth ? null : <Txt role="meta" tone="soft">Off keeps it on this phone only.</Txt>}</View> : null}<SignIn fresh onDone={({ by, name, email }) => { set({ signedIn: by, name: a.name || name || '' }); setEmail(email); next(); }} /></>;
}
function Company({ a, company, setCompany, joined, setJoined }: Kit) {
  const styles = useStyles(), [wrong, setWrong] = useState(false), look = (x: string) => { const ok = x.replace(/[^a-z0-9]/gi, '').toUpperCase() === 'SUNDA2746'; setJoined(ok); setWrong(!ok); }, pick = (x: With) => { setCompany(x); if (x !== 'code') setJoined(false); };
  return <><View style={styles.middle}><View style={styles.pair}><Mine name={a.name} of={face.big} /><View style={[styles.face, styles.faceWait, styles.other, company === 'own' && styles.gone]}><Icon name={joined ? 'users-round' : 'plus'} tone={joined ? 'action' : 'soft'} /></View></View></View><Top title="Who do you train with?" sub="The app works just as well for one. Nobody sees anything until you choose to share it." />
    <Picks label="Who with"><Pick testID="with-own" title="On my own" sub="Your earlier workouts keep you company" on={company === 'own'} onPress={() => pick('own')} /><Pick testID="with-code" title="People I know" sub="I have a code from them" on={company === 'code'} onPress={() => pick('code')}>{joined ? <Txt role="bodyStrong" tone="action">You are joining Sunday lifters. They see your name, and nothing else yet.</Txt> : <><Write testID="first-code" label="Code" hint="Code from a friend" send="Look" sample="SUNDA-2746" onSend={look} />{wrong ? <Txt tone="care">No group has that code. In this preview, try SUNDA-2746. You can also join later.</Txt> : null}</>}</Pick><Pick testID="with-later" title="Decide later" on={company === 'later'} onPress={() => pick('later')} /></Picks></>;
}
const bodies: Record<Page, (kit: Kit) => ReactNode> = { welcome: () => null, name: Name, goals: Goals, experience: Experience, about: About, limits: Hard, careful: Careful, check: Check, pause: Pause, places: Places, 'gear-home': gear('home'), 'gear-gym': gear('gym'), 'gear-outdoors': gear('outdoors'), week: Week, time: Time, plan: PlanPage, save: Save, company: Company };
const useStyles = makeStyles(({ c, short }) => ({
  all: { flex: 1, backgroundColor: c.panel }, page: { gap: space.s24 }, grow: { flex: 1, minWidth: 0 }, strong: { fontWeight: '700' as const }, middle: { alignItems: 'center' }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, asked: { gap: space.s8 },
  face: { backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' }, faceWait: { backgroundColor: wash.leafPale, borderWidth: box.thin, borderStyle: 'dashed', borderColor: c.soft }, pair: { flexDirection: 'row' }, other: { width: face.big, height: face.big, borderRadius: face.big / 2, marginLeft: -space.s16 }, gone: { display: 'none' },
  welcome: { flex: 1, backgroundColor: wash.sand }, welcomeIn: { flexGrow: 1 }, welcomeTop: { alignItems: 'flex-end', paddingHorizontal: size.gutter }, stage: { flex: 1, minHeight: box.figure }, stageLow: { minHeight: box.shortLow }, welcomeWords: { backgroundColor: c.panel, borderTopLeftRadius: round.sheet, borderTopRightRadius: round.sheet, paddingHorizontal: size.gutter, paddingTop: short ? space.s20 : space.s32, paddingBottom: space.s8, marginBottom: -space.s8, gap: short ? space.s12 : space.s20 },
  week: { flexDirection: 'row' }, weekLine: { position: 'absolute', left: space.s20, right: space.s20, bottom: face.stops / 2, height: box.underline, backgroundColor: c.line }, day: { flex: 1, alignItems: 'center', gap: space.s8, minHeight: size.button }, daySpot: { height: face.stops, justifyContent: 'center' }, dayDot: { width: box.nowDot, height: box.nowDot, borderRadius: box.nowDot, backgroundColor: c.panel, borderWidth: box.thin, borderColor: c.soft },
  move: { flexDirection: 'row', gap: space.s16, paddingVertical: space.s16, borderTopWidth: box.hair, borderTopColor: c.line },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, scrim: { flex: 1, backgroundColor: c.scrim }, sheet: { maxHeight: part.most, backgroundColor: c.panel, borderTopLeftRadius: round.sheet, borderTopRightRadius: round.sheet, ...lift.high }, sheetTop: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: size.gutter, paddingRight: space.s12, paddingTop: space.s16, paddingBottom: space.s12 }, sheetIn: { paddingHorizontal: size.gutter, paddingBottom: L.viewport.safeBottom + space.s16, gap: space.s16 },
}));
