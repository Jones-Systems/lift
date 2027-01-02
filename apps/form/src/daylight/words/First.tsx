// The first launch: someone writes one paragraph about themselves, a sentence at a time, and the plan grows out of it under their eyes.
// Any word already said can be tapped and changed. Nothing is saved or sent from here.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScrollView, TextInput, View, Platform } from 'react-native';
import { announceScreen } from '../../gallery/announce';
import { Figure, type Where } from '../../whole/areas/body/Figure';
import { sayPlace, type Place as BodyPlace } from '../../whole/core/care';
import { nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { FirstLaunchProps } from '../../whole/first';
import { opening } from '../../whole/first/why/address';
import { AGES, amountOf, AREAS, areasPhrase, buildPlan, DAYS, daySays, EXPERIENCES, GEAR, gearOf, GOALS, inOrder, KG, LIMITS, missing, onHold, opens, PAGE_TITLE, PLACES, resultOf, route, showWeight, toggle, understand, weekSays, type Answers, type DayKey, type GoalId, type InjuryArea, type Limit, type LimitId, type Minutes, type PageId, type Place, type Update } from '../../whole/first/why/model';
import { Arrive, Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { SignIn } from '../../whole/SignIn';
import { useInputType } from '../../variants/a/theme';
import { Wordmark } from '../shared/Logo';
import { lift, wash } from '../shared/tokens';
import { Bank, Slider } from './controls';
import { Hear } from './Listen';
import { Cap, SAFE_BOTTOM, SAFE_TOP } from './page';
import { capital, low, sayList, Sentence, type Bit } from './say';
import { bar, k } from './tokens';

/* ---------------- how each answer is said ---------------- */

const WANT: Record<GoalId, string> = { stronger: 'get stronger', muscle: 'build muscle', sport: 'be ready for my sport', energy: 'have more energy', work: 'be strong for my work', family: 'keep up with my family', back: 'get back after time off', stairs: 'climb stairs easily', steady: 'feel steadier on my feet', independent: 'stay independent' };
const DONE: Record<string, string> = { new: 'new to me', some: 'something I’ve done on and off', regular: 'part of most weeks' };
const AGE: Record<string, string> = { under35: 'under 35', 35: '35 to 44', 45: '45 to 54', 55: '55 to 64', 65: '65 to 74', 75: '75 or over' };
const DOING: Record<LimitId, string> = { floor: 'getting down to the floor', kneel: 'kneeling', lie: 'lying on my back', overhead: 'reaching overhead', bend: 'bending forward', grip: 'holding weights', stand: 'standing for long', balance: 'balancing on one foot' };
const HOW: Record<Limit, string> = { cant: 'I can’t', help: 'I can with help', rather: 'I’d rather not' };
const AT: Record<Place, string> = { home: 'at home', gym: 'at a gym', outdoors: 'outdoors' };
/** Each place on the body, as the plan groups them. */
const AREA: Partial<Record<BodyPlace, InjuryArea>> = { neck: 'neck', shoulders: 'shoulder', 'upper-back': 'upper-back', 'lower-back': 'lower-back', elbow: 'elbow-wrist', forearms: 'elbow-wrist', wrist: 'elbow-wrist', hip: 'hip', glutes: 'hip', 'front-thighs': 'hip', 'back-thighs': 'hip', knee: 'knee', shin: 'ankle-foot', calves: 'ankle-foot', ankle: 'ankle-foot' };
const SPOT: Partial<Record<InjuryArea, BodyPlace>> = { neck: 'neck', shoulder: 'shoulders', 'upper-back': 'upper-back', 'lower-back': 'lower-back', 'elbow-wrist': 'elbow', hip: 'hip', knee: 'knee', 'ankle-foot': 'ankle' };
const PART: Record<InjuryArea, string> = { neck: 'neck', shoulder: 'shoulder', 'upper-back': 'upper back', 'lower-back': 'lower back', 'elbow-wrist': 'elbow or wrist', hip: 'hip', knee: 'knee', 'ankle-foot': 'ankle or foot', other: 'somewhere else' };
const thing = (id: string) => { const x = low(gearOf(id).label); return /s$|plates$/.test(x) ? x : `a${/^[aeiou]/.test(x) ? 'n' : ''} ${x}`; };
const list = (items: readonly string[]) => sayList(items);

/* ---------------- the pages, name first ---------------- */

const ORDER: readonly PageId[] = ['welcome', 'name', 'goals', 'experience', 'about', 'limits', 'careful', 'check', 'pause', 'places', 'gear-home', 'gear-gym', 'gear-outdoors', 'week', 'time', 'plan', 'save'];
const pagesFor = (a: Answers) => { const on = route(a); return ORDER.filter((p) => on.includes(p)); };
/** What is said so far, each sentence with the words that change it. `now` is left out: it is the large one. */
function told(a: Answers, now: PageId | null, go: (page: PageId) => void): { page: PageId; bits: Bit[] }[] {
  const mark = (page: PageId, text: string): Bit => ({ id: `told-${page}`, text, hint: 'Goes back to this', onPress: () => go(page) }), out: { page: PageId; bits: Bit[] }[] = [], add = (page: PageId, ok: unknown, ...bits: Bit[]) => { if (ok && (!now || ORDER.indexOf(page) < ORDER.indexOf(now))) out.push({ page, bits }); };
  add('name', a.name.trim(), 'I’m', mark('name', a.name.trim()), '.');
  add('goals', a.goals.length || a.goalNote, 'I want to', mark('goals', a.goals.length ? list(a.goals.map((g) => WANT[g])) : a.goalNote), '.');
  add('experience', a.experience, 'Strength training is', mark('experience', DONE[a.experience ?? 'new']), '.');
  add('about', a.age && a.pounds !== null, ...(a.age === 'private' && a.pounds === 'private' ? [mark('about', 'My age and weight'), 'stay with me.'] : ['I’m', mark('about', [a.age === 'private' ? '' : AGE[a.age ?? '55'], typeof a.pounds === 'number' ? showWeight(a.pounds, a.units) : ''].filter(Boolean).join(' and ')), '.']));
  const limits = Object.keys(a.limits) as LimitId[];
  add('limits', limits.length || a.limitsNone || a.avoid, ...(limits.length ? [mark('limits', capital(list(limits.map((x) => DOING[x])))), limits.length > 1 ? 'are hard for me.' : 'is hard for me.'] : [mark('limits', 'Nothing'), 'is hard for me.']));
  add('careful', a.areas.length || a.areasNone || a.areasPrivate, ...(a.areas.length ? ['My', mark('careful', list(a.areas.map((x) => PART[x]))), a.areas.length > 1 ? 'need care.' : 'needs care.'] : a.areasPrivate ? ['Sore spots', mark('careful', 'stay with me'), '.'] : [mark('careful', 'Nothing'), 'is sore.']));
  add('places', a.places.length, 'I train', mark('places', list(a.places.map((p) => AT[p]))), '.');
  for (const p of a.places) add(`gear-${p}`, a.gear[p].length || a.gearNote[p], `${capital(AT[p])} I have`, mark(`gear-${p}`, [...a.gear[p].filter((x) => x !== 'none').map(thing), a.gearNote[p]].filter(Boolean).length ? list([...a.gear[p].filter((x) => x !== 'none').map(thing), a.gearNote[p]].filter(Boolean)) : 'nothing yet'), '.');
  add('week', a.days.length, 'I have time on', mark('week', list(inOrder(a.days).map((d) => DAYS.find((x) => x.id === d)!.name))), '.');
  add('time', a.minutes, 'Each time I have', mark('time', `${a.minutes} minutes`), '.');
  return out;
}
/** What someone might say here. The preview uses no microphone. */
const SAID: Partial<Record<PageId, string>> = { name: 'I’m Alex', goals: 'I want to get stronger and climb the stairs easily', experience: 'I did some a while ago', about: 'I’m 57 and about 168 pounds', limits: 'I can’t get down to the floor', careful: 'My knee', check: 'No', places: 'At home', 'gear-home': 'I have dumbbells and a chair', 'gear-gym': 'Dumbbells and a cable machine', 'gear-outdoors': 'Just the stairs', week: 'Monday, Wednesday and Friday', time: 'Half an hour' };

export function First({ onDone }: FirstLaunchProps) {
  const styles = useStyles(), { endFirst, say, s, set: put } = useForm(), { short, roomy } = useLook(), [start] = useState(opening), [page, setPage] = useState<PageId>(start.page), [a, setA] = useState<Answers>(() => (start.page === 'welcome' || start.page === 'name' ? start.answers : { ...start.answers, name: start.answers.name || 'Alex' })), [hear, setHear] = useState<'heard' | 'silent' | null>(start.talking), [here, setHere] = useState(() => Platform.OS === 'web' && new URLSearchParams(window.location?.search ?? '').get('with') === 'back'), now = useRef(a), view = useRef<ScrollView>(null), [spot, setSpot] = useState(0), [tall, setTall] = useState(0); now.current = a;
  const set = useCallback<Update>((patch) => setA((was) => ({ ...was, ...(typeof patch === 'function' ? patch(was) : patch) })), []), go = useCallback((to: PageId) => { setPage(to); }, []);
  const pages = pagesFor(a), at = pages.indexOf(page), by = (n: 1 | -1) => { const to = pagesFor(now.current); go(to[Math.max(0, Math.min(to.length - 1, to.indexOf(page) + n))]); }, finish = () => onDone(resultOf({ ...now.current, name: now.current.name.trim() }));
  useEffect(() => { const id = setTimeout(() => announceScreen(here ? 'Welcome back' : PAGE_TITLE[page]), 0); return () => clearTimeout(id); }, [page, here]);
  // The words already said move up and out of the way, with the last of them still in view.
  const said = told(a, page, go), peek = said.length ? (short || roomy ? 0 : space.s40 + space.s8 + space.s2) : 0, whole = page === 'plan' || page === 'save' || page === 'welcome';
  useEffect(() => { const id = setTimeout(() => view.current?.scrollTo({ y: whole ? 0 : Math.max(0, spot - peek), animated: false }), 0); return () => clearTimeout(id); }, [page, spot, peek, whole]);
  const wait = missing(page, a), plan = useMemo(() => buildPlan(a), [a]), grown = !whole && page !== 'name' && page !== 'pause' && a.goals.length > 0 && !(short || roomy);
  if (here) return <Back onClose={() => setHere(false)} onIn={(name) => { endFirst((f) => f); say(`Welcome back${name ? `, ${name}` : ''}. Everything is where you left it.`); }} />;
  if (hear) return <Hear key={page} sample={SAID[page] ?? 'I want to get stronger'} silent={hear === 'silent'} prompt={ASKS[page] ?? 'Say it in your own words'} onClose={() => setHear(null)} onType={() => setHear(null)} onWords={(words) => { set(understand(page, words, now.current).patch); setHear(null); }} />;
  const bg = page === 'pause' ? wash.sun : ['limits', 'careful', 'check'].includes(page) ? wash.sand : ['places', 'gear-home', 'gear-gym', 'gear-outdoors'].includes(page) ? wash.leaf : ['week', 'time'].includes(page) ? wash.sun : page === 'plan' || page === 'save' ? wash.paper : wash.aqua;
  return <View testID="words-first" style={[styles.page, { backgroundColor: bg }]}>
    <View style={[styles.head, { paddingTop: SAFE_TOP }]}>{at > 0 ? <IconButton bare icon="chevron-left" label="Back" testID="first-back" onPress={() => by(-1)} /> : <View style={styles.mark}><Wordmark /></View>}<View style={styles.grow} />
      {page === 'welcome' ? <Tap testID="have-plan" label="I already have a plan. Sign in" onPress={() => setHere(true)} style={styles.link}><Cap max={1.5}><Txt role="bodyStrong" tone="action">Sign in</Txt></Cap></Tap> : <View accessible accessibilityLabel={`Sentence ${at} of ${pages.length - 1}`} style={styles.far}><View style={[styles.farIn, { width: `${(at / (pages.length - 1)) * 100}%` }]} /></View>}</View>
    <ScrollView ref={view} testID="first-scroll" keyboardShouldPersistTaps="handled" style={styles.grow} onLayout={(e) => setTall(e.nativeEvent.layout.height)} contentContainerStyle={[styles.body, whole ? null : { minHeight: tall + Math.max(0, spot - peek) }]}>
      {said.length && page !== 'plan' && page !== 'save' ? <Sentence testID="told" role="bodyStrong" tone="soft" bits={said.flatMap((x) => x.bits)} /> : null}
      <View onLayout={(e) => setSpot(e.nativeEvent.layout.y)}><Arrive key={page} rise={18} style={styles.ask}><Ask page={page} a={a} set={set} go={go} /></Arrive></View>
      {page === 'save' ? <Save a={a} set={set} finish={finish} /> : null}
    </ScrollView>
    {page === 'save' ? null : <View style={styles.dock}>
      {grown && plan.moves.length ? <View accessible accessibilityLabel={`Your plan so far: ${plan.moves.map((m) => m.name).join(', ')}`} testID="so-far" style={styles.soFar}><Txt role="meta" tone="soft" style={styles.soFarWords}>Your plan so far</Txt>{plan.moves.slice(0, 5).map((m) => <Arrive key={m.id} rise={14}><Pic id={m.id} box={k.picSmall} plain /></Arrive>)}</View> : null}
      <View style={styles.act}><Button testID="first-next" label={page === 'welcome' ? roomy ? 'Start' : 'Start with my name' : page === 'plan' ? 'Keep this plan' : wait ? (page === 'name' ? 'Type your name' : wait) : 'Next'} disabled={!!wait} onPress={() => by(1)} style={styles.grow} />
        {SAID[page] ? <Tap testID="first-talk" label="Say it instead" onPress={() => setHear('heard')} style={styles.mic}><Icon name="mic" tone="action" /></Tap> : null}</View>
      {page === 'name' ? <Button kind="plain" testID="name-later" label="Not now" onPress={() => by(1)} style={styles.skip} /> : page === 'welcome' ? <Tap testID="text-size" label={`Words are ${s.prefs.text} size. Make them ${s.prefs.text === 'standard' ? 'larger' : 'standard'}`} onPress={() => put((f) => ({ ...f, prefs: { ...f.prefs, text: f.prefs.text === 'standard' ? 'large' : 'standard' } }))} style={styles.skipTap}><Cap max={1.35}><Txt role="bodyStrong" tone="action">{s.prefs.text === 'standard' ? 'Make the words larger' : 'Make the words smaller'}</Txt></Cap></Tap> : null}
    </View>}
  </View>;
}
const ASKS: Partial<Record<PageId, string>> = { name: 'What should we call you?', goals: 'What do you want?', experience: 'Have you done this before?', about: 'How old are you, and what do you weigh?', limits: 'What is hard for you?', careful: 'What is sore?', check: 'Is it new, severe or getting worse?', places: 'Where do you train?', week: 'Which days?', time: 'How long each time?' };

/* ---------------- the large sentence, and its words ---------------- */

const blank = (id: string, text: string): Bit => ({ id: `blank-${id}`, text, hint: 'Choose below', onPress: () => {} });
/** What an answer gives back: a person showing it, and what it does. */
function Echo({ id, children }: { id?: string; children: string }) { const styles = useStyles(), { short } = useLook(); return <View style={styles.echo} accessibilityLiveRegion="polite">{id ? <Arrive key={id} rise={12}><Pic id={id} box={short ? k.pic : k.corner} plain /></Arrive> : null}<Txt style={styles.grow}>{children}</Txt></View>; }

function Ask({ page, a, set, go }: { page: PageId; a: Answers; set: Update; go: (p: PageId) => void }): ReactNode {
  const styles = useStyles(), { short } = useLook(), [lit, setLit] = useState<string | null>(null), [which, setWhich] = useState<'age' | 'weight'>('age');
  if (page === 'welcome') return <Welcome />;
  if (page === 'name') return <NameAsk a={a} set={set} />;
  if (page === 'goals') {
    const last = GOALS.find((g) => g.id === (lit ?? a.goals.at(-1)) && a.goals.includes(g.id)) ?? GOALS.find((g) => g.id === a.goals.at(-1));
    return <><Sentence bits={['I want to', a.goals.length || a.goalNote ? { id: 'goals', text: a.goals.length ? list(a.goals.map((g) => WANT[g])) : a.goalNote, on: true, onPress: () => {} } : blank('goals', 'what?'), '.']} />
      <Bank small label="What you want. Choose any that fit" testID="goal" list={GOALS.map((g) => ({ id: g.id, text: WANT[g.id], on: a.goals.includes(g.id) }))} onPick={(id) => { setLit(id); set((x) => ({ goals: toggle(x.goals, id as GoalId) })); }} />
      {last ? <Echo id={last.move}>{`${nameOf(last.move)} ${last.why}`}</Echo> : <Txt tone="soft">Choose any that fit. The first one leads your plan.</Txt>}</>;
  }
  if (page === 'experience') { const x = EXPERIENCES.find((e) => e.id === a.experience); return <><Sentence bits={['Strength training is', x ? { id: 'experience', text: DONE[x.id], on: true, onPress: () => {} } : blank('experience', 'what to me?'), '.']} /><Bank one label="Experience" testID="experience" list={EXPERIENCES.map((e) => ({ id: e.id, text: DONE[e.id], on: a.experience === e.id }))} onPick={(id) => set({ experience: id as Answers['experience'] })} />{x ? <Echo id={x.move}>{x.back}</Echo> : null}</>; }
  if (page === 'about') return <AboutAsk a={a} set={set} which={which} setWhich={setWhich} />;
  if (page === 'limits') {
    const on = Object.keys(a.limits) as LimitId[], last = LIMITS.find((x) => x.id === (lit && on.includes(lit as LimitId) ? lit : on.at(-1)));
    return <><Sentence bits={on.length ? [{ id: 'limits', text: capital(list(on.map((x) => DOING[x]))), on: true, onPress: () => {} }, on.length > 1 ? 'are hard for me.' : 'is hard for me.'] : a.limitsNone ? [{ id: 'limits', text: 'Nothing', on: true, onPress: () => {} }, 'is hard for me.'] : [blank('limits', 'What'), 'is hard for me?']} />
      <Bank small label="What is hard. Choose any that fit" testID="limit" list={[...LIMITS.map((x) => ({ id: x.id as string, text: DOING[x.id], on: !!a.limits[x.id] })), { id: 'none', text: 'nothing', on: a.limitsNone }]} onPick={(id) => { setLit(id); set((x) => { if (id === 'none') return { limits: {}, limitsNone: !x.limitsNone }; const { [id as LimitId]: had, ...rest } = x.limits; return { limits: had ? rest : { ...x.limits, [id]: 'cant' }, limitsNone: false }; }); }} />
      {on.length ? <View style={styles.hows}>{on.map((id) => <View key={id} style={styles.how}><Txt role="bodyStrong">{capital(DOING[id])}</Txt><Bank one small label={`${capital(DOING[id])}. How is it?`} testID={`how-${id}`} list={(['cant', 'help', 'rather'] as const).map((w) => ({ id: w, text: HOW[w], on: a.limits[id] === w }))} onPick={(w) => set((x) => ({ limits: { ...x.limits, [id]: w as Limit } }))} /></View>)}</View> : null}
      {last && on.length ? <Echo id={a.limits[last.id] === 'help' ? last.move : last.instead}>{a.limits[last.id] === 'help' ? `You can still do ${low(nameOf(last.move))}, with ${last.help}.` : `Instead of ${low(nameOf(last.move))} you get ${low(nameOf(last.instead))}. It ${last.why}.`}</Echo> : <Txt tone="soft">Your plan leaves it out, or gives you help with it.</Txt>}</>;
  }
  if (page === 'careful') return <CarefulAsk a={a} set={set} />;
  if (page === 'check') return <><Sentence bits={[`Is the pain in my ${areasPhrase(a.areas)} new, severe or getting worse?`]} /><Bank one label="Is it new, severe or getting worse?" testID="check" list={[{ id: 'no', text: 'no', on: a.worsening === 'no' }, { id: 'yes', text: 'yes', on: a.worsening === 'yes' }, { id: 'unsure', text: 'I’m not sure', on: a.worsening === 'unsure' }]} onPick={(id) => set({ worsening: id as Answers['worsening'] })} /><Txt>{a.worsening === 'no' ? 'Good. Your plan starts gently there, and you can say how it feels at any time.' : a.worsening ? 'Then someone should look at it first. We show you what that means next.' : 'This is the one answer we can’t guess. It changes what is safe to start with.'}</Txt></>;
  if (page === 'pause') return <><Sentence bits={[`Get your ${areasPhrase(a.areas)} looked at first.`]} /><Txt role="sectionTitle">A doctor or physical therapist can tell you what is fine to do. Form keeps your plan ready, and your workouts wait until you say you have been seen.</Txt><Txt>Nothing you told us is lost. Go on, and you can look around and read while you wait.</Txt><Txt role="bodyStrong" tone="stop">Chest pain, sudden weakness or trouble breathing? In the US, call 911 now.</Txt></>;
  if (page === 'places') return <><Sentence bits={['I train', a.places.length ? { id: 'places', text: list(a.places.map((p) => AT[p])), on: true, onPress: () => {} } : blank('places', 'where?'), '.']} /><Bank label="Where you train. Choose any" testID="place" list={PLACES.map((p) => ({ id: p.id, text: AT[p.id], on: a.places.includes(p.id) }))} onPick={(id) => set((x) => ({ places: PLACES.map((p) => p.id).filter((p) => (p === id ? !x.places.includes(p) : x.places.includes(p))) }))} /><Txt tone="soft">{a.places.length > 1 ? 'We ask about each place by itself, because what you have there differs.' : 'Choose more than one if you move around.'}</Txt></>;
  if (page.startsWith('gear-')) {
    const p = page.slice(5) as Place, on = a.gear[p], real = on.filter((x) => x !== 'none'), last = real.at(-1), n = opens([...PLACES.filter((x) => a.places.includes(x.id)).flatMap((x) => a.gear[x.id])]);
    return <><Sentence bits={[`${capital(AT[p])} I have`, real.length ? { id: 'gear', text: list(real.map(thing)), on: true, onPress: () => {} } : on.includes('none') ? { id: 'gear', text: 'nothing yet', on: true, onPress: () => {} } : blank('gear', 'what?'), '.']} />
      {last ? <Echo id={gearOf(last).move}>{`${gearOf(last).says} You can do ${n} of our movements now.`}</Echo> : null}
      {GEAR[p].map((g) => <View key={g.title} style={styles.group}><Txt role="bodyStrong" tone="soft">{g.title}</Txt><Bank small label={g.title} testID="gear" list={g.items.map((id) => ({ id, text: low(gearOf(id).label), on: on.includes(id) }))} onPick={(id) => set((x) => ({ gear: { ...x.gear, [p]: toggle(x.gear[p].filter((y) => y !== 'none'), id) } }))} /></View>)}
      <Bank small label="Or" testID="gear" list={[{ id: 'none', text: 'nothing yet', on: on.includes('none') }]} onPick={() => set((x) => ({ gear: { ...x.gear, [p]: x.gear[p].includes('none') ? [] : ['none'] } }))} /></>;
  }
  if (page === 'week') {
    const near = (lit ?? inOrder(a.days)[0]) as DayKey | undefined, d = near ? daySays(near, a.days) : null;
    return <><Sentence bits={['I have time on', a.days.length ? { id: 'days', text: list(inOrder(a.days).map((x) => DAYS.find((y) => y.id === x)!.name)), on: true, onPress: () => {} } : blank('days', 'which days?'), '.']} />
      <View style={styles.week}>{DAYS.map((x) => { const on = a.days.includes(x.id); return <Tap key={x.id} role="checkbox" chosen={on} label={x.name} testID={`first-${x.id}`} onPress={() => { setLit(x.id); set((y) => ({ days: inOrder(toggle(y.days, x.id)), keepDays: false })); }} style={[styles.day, on && styles.dayOn]}><Cap max={1.25}><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'}>{x.short}</Txt></Cap></Tap>; })}</View>
      <Txt role="sectionTitle">{weekSays(a.days)}</Txt>{d && a.days.length ? <Txt tone="soft">{`${d.name}: ${d.says}`}</Txt> : null}</>;
  }
  if (page === 'time') { const n = a.minutes ?? 30, moves = buildPlan(a, n).moves; return <><Sentence bits={['Each time I have', a.minutes ? { id: 'time', text: `${n} minutes`, on: true, onPress: () => {} } : blank('time', 'how long?'), '.']} /><Bank one label="How long each time" testID="time" list={([20, 30, 45] as const).map((m) => ({ id: `${m}`, text: `${m} minutes`, on: a.minutes === m }))} onPick={(id) => set({ minutes: Number(id) as Minutes })} /><View style={styles.row}>{moves.map((m) => <Arrive key={m.id} rise={12} style={styles.one}><Pic id={m.id} box={short ? k.pic : k.effect} plain /><Txt role="caption">{`${m.sets} sets`}</Txt></Arrive>)}</View><Txt>{`That is ${moves.length} movements, with time to rest between sets and a warm-up.`}</Txt></>; }
  if (page === 'plan') return <PlanAsk a={a} set={set} go={go} />;
  return <Sentence bits={[a.name.trim() ? `${a.name.trim()}, where should we keep your plan?` : 'Where should we keep your plan?']} />;
}
/** Three people who want three things. It shows the whole idea: words change, and the person does something else. */
const SHOWN: readonly [words: string, move: string][] = [['get up from the floor', 'glute-bridge'], ['carry the shopping', 'suitcase-carry'], ['climb stairs easily', 'step-up'], ['get stronger', 'goblet-squat']];
function Welcome() {
  const styles = useStyles(), { calm, short, roomy } = useLook(), [i, setI] = useState(calm ? 3 : 0), [words, move] = SHOWN[i];
  useEffect(() => { if (calm) return undefined; const id = setInterval(() => setI((x) => (x + 1) % SHOWN.length), 3200); return () => clearInterval(id); }, [calm]);
  return <><Sentence bits={['I want to', { id: 'shown', text: words, hint: 'Shows another one', onPress: () => setI((i + 1) % SHOWN.length) }, '.']} />
    <Arrive key={move} rise={0} style={{ height: roomy ? k.personShort / 2 : short ? k.personShort - space.s24 : k.person }}><Person id={move} /></Arrive>
    <Txt role={short || roomy ? 'bodyStrong' : 'sectionTitle'} style={styles.grow}>Tell Form about you, a sentence at a time. It makes a strength plan that fits, and you can change any word later.</Txt></>;
}
function NameAsk({ a, set }: { a: Answers; set: Update }) {
  const styles = useStyles(), type = useInputType('display'), { c } = useLook();
  return <><Sentence bits={['My name is']} /><TextInput autoFocus testID="first-name" accessibilityLabel="Your name" autoCapitalize="words" autoComplete="given-name" maxLength={30} placeholder="Your name" placeholderTextColor={c.soft} value={a.name} onChangeText={(name) => set({ name })} {...type.scaling} style={[type.style, styles.name]} /><Txt>{a.name.trim() ? `Hello, ${a.name.trim()}. We use your name when we talk to you, and your people see it if you join a group.` : 'We use it when we talk to you. A first name is enough.'}</Txt></>;
}
/** Two numbers in one sentence. Tap a word and the slide below is for that one. */
function AboutAsk({ a, set, which, setWhich }: { a: Answers; set: Update; which: 'age' | 'weight'; setWhich: (x: 'age' | 'weight') => void }) {
  const styles = useStyles(), { c } = useLook(), at = AGES.findIndex((x) => x.id === a.age), pounds = typeof a.pounds === 'number' ? a.pounds : 165, kg = a.units === 'kg', own = a.age === 'private' ? 'not saying' : a.age ? AGE[a.age] : 'how old?', w = a.pounds === 'private' ? 'not saying' : typeof a.pounds === 'number' ? showWeight(a.pounds, a.units) : 'how much?';
  return <><Sentence bits={['I’m', { id: 'age', text: own, on: which === 'age', onPress: () => setWhich('age') }, 'and weigh', { id: 'weight', text: w, on: which === 'weight', onPress: () => setWhich('weight') }, '.']} />
    {which === 'age' ? <><Slider big label="age" testID="age" value={at < 0 ? 3 : at} min={0} max={AGES.length - 1} step={1} say={(n) => AGES[n].label} onChange={(n) => set({ age: AGES[n].id })} ends={['under 35', '75 or over']} />
      <Txt>{a.age && a.age !== 'private' ? `Your rests start at ${AGES[at].rest} seconds. Strength comes back at every age, and it is never too late to build it.` : 'It sets how long you rest between sets to begin with.'}</Txt></>
      : <><Slider big label="body weight" testID="weight" value={Math.round(kg ? pounds * KG : pounds)} min={kg ? 36 : 80} max={kg ? 181 : 400} step={1} say={(n) => `${n} ${a.units}`} onChange={(n) => set({ pounds: kg ? n / KG : n })} ends={kg ? ['36 kg', '181 kg'] : ['80 lb', '400 lb']} />
        <Txt>You see how it changes over time if you want to. It never sets how hard you train, and nobody else sees it.</Txt></>}
    <View style={styles.links}>{which === 'weight' ? <Tap testID="first-units" label={kg ? 'Use pounds' : 'Use kilograms'} onPress={() => set({ units: kg ? 'lb' : 'kg' })} style={styles.link}><Txt role="bodyStrong" style={{ color: c.action }}>{kg ? 'Use pounds' : 'Use kilograms'}</Txt></Tap> : null}
      <Tap testID="first-private" label="I’d rather not say" onPress={() => { set(which === 'age' ? { age: 'private' } : { pounds: 'private' }); if (which === 'age') setWhich('weight'); }} style={styles.link}><Txt role="bodyStrong" tone="action">I’d rather not say</Txt></Tap></View></>;
}
/** Point at the body, or pick the word. */
function CarefulAsk({ a, set }: { a: Answers; set: Update }) {
  const { short, roomy } = useLook(), [picked, setPicked] = useState<Where | null>(null), flip = (id: InjuryArea) => set((x) => ({ areas: toggle(x.areas, id), areasNone: false, areasPrivate: false, worsening: null }));
  return <><Sentence bits={a.areas.length ? ['My', { id: 'areas', text: list(a.areas.map((x) => PART[x])), on: true, onPress: () => {} }, a.areas.length > 1 ? 'need care.' : 'needs care.'] : a.areasNone ? [{ id: 'areas', text: 'Nothing', on: true, onPress: () => {} }, 'is sore.'] : [blank('areas', 'What'), 'is sore, or was hurt before?']} />
    <Figure tall={short || roomy ? k.personShort : k.figure} kept={a.areas.flatMap((x) => (SPOT[x] ? [{ place: SPOT[x]! }] : []))} picked={picked} testID="first-figure" onPick={(x) => { const id = AREA[x.place]; if (!id) { set({ areas: toggle(a.areas, 'other'), areasNone: false, worsening: null }); return; } setPicked(a.areas.includes(id) ? null : x); flip(id); }} />
    <Bank small label="Sore spots. Choose any that fit" testID="area" list={[...AREAS.map((x) => ({ id: x.key as string, text: PART[x.key], on: a.areas.includes(x.key) })), { id: 'none', text: 'nothing', on: a.areasNone }, { id: 'private', text: 'I’d rather not say', on: a.areasPrivate }]} onPick={(id) => { if (id === 'none') set({ areas: [], areasNone: !a.areasNone, areasPrivate: false, worsening: null }); else if (id === 'private') set({ areas: [], areasPrivate: !a.areasPrivate, areasNone: false, worsening: null }); else flip(id as InjuryArea); }} />
    <Txt tone="soft">{picked ? `Your ${sayPlace(picked)} gets a gentler start.` : 'Point at it, or choose the word.'}</Txt></>;
}
/** The answer to everything they said: the week, each movement with its reason, and their own words, still open to change. */
function PlanAsk({ a, set, go }: { a: Answers; set: Update; go: (p: PageId) => void }) {
  const styles = useStyles(), plan = buildPlan(a), days = inOrder(a.days), { short, roomy } = useLook(), who = a.name.trim();
  return <><Sentence bits={[plan.onHold ? `${who ? `${who}, this` : 'This'} waits for you until you have been seen.` : `${who ? `${who}, this` : 'This'} is your plan: ${low(plan.name)}.`]} />
    <Sentence role="sectionTitle" testID="plan-when" bits={['On', { id: 'plan-days', text: list(days.map((d) => DAYS.find((x) => x.id === d)!.name)), onPress: () => go('week') }, ', about', { id: 'plan-time', text: `${plan.minutes} minutes`, onPress: () => go('time') }, `, with ${plan.rest} seconds of rest between sets.`]} />
    {plan.moves.length ? <View>{plan.moves.map((m) => { const to = m.swaps[0]; return <View key={m.id} style={styles.move} testID={`plan-${m.id}`}><Pic id={m.id} box={short || roomy ? k.pic : k.cornerShort} plain /><View style={styles.grow}><Txt role="sectionTitle">{m.name}</Txt><Txt role="bodyStrong" digits>{amountOf(m)}</Txt><Txt role="meta">{[m.why, m.instead, m.gentler].filter(Boolean).join(' ')}</Txt>
      {to ? <Tap testID={`first-swap-${m.id}`} label={`Use ${nameOf(to)} instead`} onPress={() => set((x) => ({ swaps: { ...x.swaps, [Object.keys(x.swaps).find((y) => x.swaps[y] === m.id) ?? m.id]: to } }))} style={styles.swap}><Txt role="bodyStrong" tone="action">{`Use ${low(nameOf(to))} instead`}</Txt></Tap> : null}</View></View>; })}</View> : null}
    {plan.leftOut.length ? <View style={styles.group}>{plan.leftOut.map((x) => <Txt key={x.name} tone="soft">{`${x.name}. ${x.why}`}</Txt>)}</View> : null}
    {plan.moves.some((m) => m.weighted) ? <Txt>You don’t need to know your weights yet. In your first workout you pick one that feels easy, and we go from there.</Txt> : null}
    <View style={styles.because}><Txt role="sectionTitle">Because you said</Txt><Sentence testID="told" role="bodyStrong" tone="soft" bits={told(a, null, go).flatMap((x) => x.bits)} /></View></>;
}
function Save({ a, set, finish }: { a: Answers; set: Update; finish: () => void }) {
  const styles = useStyles(), health = a.areas.length > 0 || Object.keys(a.limits).length > 0 || !!a.avoid;
  return <View style={styles.ask}><Txt>Sign in, and your plan comes with you to a new phone. Without it, everything stays on this one.</Txt>
    {health ? <Sentence role="sectionTitle" testID="keep-health" bits={['What I said about my body', { id: 'health', text: a.keepHealth ? 'is kept with my account' : 'stays on this phone', hint: 'Changes where it is kept', onPress: () => set((x) => ({ keepHealth: !x.keepHealth })) }, '.']} /> : null}
    <SignIn fresh onDone={finish} /><Button kind="plain" testID="first-later" label="Not now. Show me Today" onPress={finish} /></View>;
}
/** Someone who has been here before goes to the plan they already have. */
function Back({ onClose, onIn }: { onClose: () => void; onIn: (name: string) => void }) {
  const styles = useStyles(), { short, roomy } = useLook();
  return <View testID="welcome-back" style={[styles.page, { backgroundColor: wash.aqua }]}><View style={[styles.head, { paddingTop: SAFE_TOP }]}><IconButton bare icon="chevron-left" label="Back" testID="first-back" onPress={onClose} /></View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}><Sentence bits={['Welcome back.']} /><Txt role="sectionTitle">Sign in the way you did before. Your plan and every workout come with you.</Txt>{short || roomy ? null : <View style={{ height: k.personShort }}><Person id="standing-march" /></View>}<SignIn onDone={(who) => onIn(who.name ?? '')} /></ScrollView></View>;
}

const useStyles = makeStyles(({ c, short, roomy, narrow }) => ({
  page: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, head: { flexDirection: 'row', alignItems: 'center', minHeight: k.head, paddingLeft: space.s8, paddingRight: k.gutter, gap: space.s12 }, mark: { paddingLeft: space.s12 }, link: { minHeight: size.target, justifyContent: 'center' }, links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s24 },
  far: { width: k.wave, ...k.step, backgroundColor: wash.white, overflow: 'hidden' }, farIn: { height: '100%', backgroundColor: c.action },
  body: { paddingHorizontal: k.gutter, paddingTop: space.s8, paddingBottom: space.s24, gap: short ? space.s16 : space.s24, width: '100%', maxWidth: k.wide, alignSelf: 'center' }, ask: { gap: short ? space.s12 : space.s20 }, echo: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, group: { gap: space.s8 }, hows: { gap: space.s16 }, how: { gap: space.s8 },
  dock: { backgroundColor: c.panel, ...k.panel, ...lift.mid, paddingBottom: SAFE_BOTTOM + bar.lift, gap: space.s8 }, act: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, mic: { width: size.button, height: size.button, borderRadius: size.button / 2, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, skip: { alignSelf: 'center' }, skipTap: { minHeight: size.target, alignItems: 'center', justifyContent: 'center' },
  soFar: { flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingHorizontal: space.s8 }, soFarWords: { flex: 1 },
  name: { color: c.ink, ...k.noRing, minHeight: k.row, borderBottomWidth: k.under, borderBottomColor: c.action, backgroundColor: wash.white, borderTopLeftRadius: k.markRadius, borderTopRightRadius: k.markRadius, paddingHorizontal: space.s12 },
  week: { flexDirection: 'row', flexWrap: roomy ? 'wrap' : 'nowrap', gap: space.s4 }, day: { flex: roomy ? undefined : 1, minWidth: k.actionGap * 3, minHeight: k.track.height, paddingHorizontal: roomy ? space.s12 : 0, borderRadius: narrow ? k.markRadius : k.cornerRadius, alignItems: 'center', justifyContent: 'center', backgroundColor: wash.white }, dayOn: { backgroundColor: c.action },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, one: { alignItems: 'center' }, move: { flexDirection: 'row', gap: space.s12, paddingVertical: space.s12, borderTopWidth: k.hair, borderTopColor: c.line }, swap: { minHeight: size.target, justifyContent: 'center', alignSelf: 'flex-start' }, because: { gap: space.s12, paddingTop: space.s16 },
}));
