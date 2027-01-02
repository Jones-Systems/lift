// The questions of the first launch. Every one says why it is asked, and what is worth knowing stands in plain view below it.
import { useState, type ComponentType, type ReactNode } from 'react';
import { Image, Linking, View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { Figure, type Where } from '../../whole/areas/body/Figure';
import { spotsFrom, type Place as Spot } from '../../whole/core/care';
import { AGES, ageBand, amountOf, AREAS, areasPhrase, buildPlan, DAYS, daySays, EXPERIENCES, GEAR, gearOf, GOALS, goalOf, HEALTH_SAMPLE, inOrder, KG, LIMIT_WORDS, limitOf, LIMITS, list, onHold, opens, placeOf, PLACES, sentence, SUGGESTED, toggle, WEIGHT_RANGE, weekSays, type DayKey, type InjuryArea, type LimitId, type Minutes, type PageId, type Place, type Planned } from '../../whole/first/why/model';
import type { SetGoal } from '../../whole/core/types';
import { kitArt } from '../../whole/first/why/kitArt';
import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { bodyCredit, figureCredit, Person, Pic } from '../../whole/person';
import { SignIn } from '../../whole/SignIn';
import { wash } from '../shared/tokens';
import { Question, Skip, useFlow } from './First';
import { useGlance } from './glance';
import { Aside, Counts, Main, Numbered, OnOff, Opens, Picks, Round, Tape, Title, Type } from './more';
import { Act, Band, Big, Flat, Link, Mark, Part, Sets, Steady, Words } from './parts';
import { gutter, sizes } from './tokens';

/** What to ask out loud on each page, and what this preview pretends to hear. */
export const asks: Partial<Record<PageId, { ask: string; hint: string; sample: string }>> = {
  goals: { ask: 'What do you want to be stronger for?', hint: 'For example: stairs, tennis, keeping up with the kids', sample: 'I want to get stronger, and I have two flights of stairs at home' },
  experience: { ask: 'How much strength training have you done?', hint: 'For example: never, some years ago, most weeks', sample: 'I used to go, on and off, a while ago' },
  about: { ask: 'Your age and weight', hint: 'For example: I’m 58 and I weigh 168 pounds', sample: 'I’m 58 and I weigh 168 pounds' },
  limits: { ask: 'What is hard for you?', hint: 'For example: I can’t get down to the floor', sample: 'I can’t get down to the floor and my balance isn’t great' },
  careful: { ask: 'Anything to be careful about?', hint: 'For example: my right knee, or nothing', sample: 'My right knee, and sometimes my lower back' },
  check: { ask: 'Is any of it new, severe or getting worse?', hint: 'Say yes, no, or not sure', sample: 'No, it’s been like this for years' },
  places: { ask: 'Where will you train?', hint: 'For example: at home and in the park', sample: 'At home mostly, and outside when it’s warm' },
  'gear-home': { ask: 'What do you have at home?', hint: 'For example: dumbbells, a bench and a bike', sample: 'I have dumbbells, a bench and a cable machine' },
  'gear-gym': { ask: 'What does your gym have?', hint: 'For example: cables, a leg press and dumbbells', sample: 'It has cables, a leg press and lots of dumbbells' },
  'gear-outdoors': { ask: 'What can you use outdoors?', hint: 'For example: a park bench and some steps', sample: 'There’s a bench and some steps' },
  week: { ask: 'Which days suit you?', hint: 'For example: Monday, Wednesday and Saturday', sample: 'Monday, Wednesday and Saturday' },
  time: { ask: 'How long do you have?', hint: 'For example: half an hour', sample: 'About half an hour' },
  name: { ask: 'What should we call you?', hint: 'For example: Sam', sample: 'Call me Sam' },
};
const low = (words: string) => `${words[0].toLowerCase()}${words.slice(1)}`;
/** Something worth knowing, with where it comes from. */
function Fact({ title, children, from, url }: { title: string; children: string; from?: string; url?: string }) {
  return <Part title={title}><Txt>{children}</Txt>{from && url ? <Link label={from} spoken={`Read the source: ${from}`} onPress={() => { void Linking.openURL(url); }} /> : null}</Part>;
}
/** The sets of a first plan as marks. Their weights are still to be found. */
export const marksOf = (m: Planned): SetGoal[] => Array.from({ length: m.sets }, () => (m.unit === 'seconds' ? { secs: m.amount, load: null } : { reps: m.amount, load: null }));

/* ---------------- hello ---------------- */

function Welcome() {
  const { next, account } = useFlow(), styles = useStyles(), { roomy } = useLook();
  return <Flat testID="first-welcome"><View style={styles.stage}><Person id="goblet-squat" /></View>
    <Main><View style={styles.sample}><Txt role="bodyStrong">Goblet squat</Txt><Sets id="goblet-squat" after={500} sets={[{ reps: 10, load: 25 }, { reps: 8, load: 30 }, { reps: 8, load: 30 }]} kinds="done" /><Txt role="meta" tone="soft">{roomy ? 'Each round mark is one set.' : 'Each round mark is one set. Your whole workout fits on one page like this.'}</Txt></View>
      <Title sub="Tell us about your life, your body and what you have to train with. You get a first workout that fits, and a coach who changes it as you change.">Get stronger, with a plan that fits you</Title>
      <Button testID="first-next" label="Let’s start" onPress={next} /><Button testID="first-account" kind="quiet" label="I already have an account" onPress={account} /></Main>
    <Band><Fact title="Why strength" from="Peterson and others, 2010" url="https://doi.org/10.1016/j.arr.2010.03.004">Across 47 studies of people over 50, those who did strength training became about a quarter to a third stronger.</Fact><Part title="How it works"><Numbered calm of={['Answer a few questions. Tap, type or talk.', 'See your plan change with every answer.', 'Train when you’re ready. Coach is there for every set.']} /></Part><Txt role="caption" tone="soft">{`${bodyCredit}. ${figureCredit}`}</Txt></Band></Flat>;
}
/** Someone who has been here before goes to the plan they already have. */
function Known({ onIn }: { onIn: () => void }) {
  return <Flat testID="first-known"><Main gap="wide"><Title sub="Sign in the way you did before. Your plan, your workouts and your coach come with you.">Welcome back</Title><SignIn onDone={onIn} /></Main></Flat>;
}

/* ---------------- you ---------------- */

/** The mark holds the order: the first one chosen leads the plan. */
function Goals() {
  const { a, set } = useFlow(), styles = useStyles(), last = a.goals.at(-1), goal = last && goalOf(last);
  return <Question title="What do you want to be stronger for?" sub="Choose as many as you like. Number 1 leads your plan." says={goal ? `${goal.label}: the ${low(movementById[goal.move].name)} ${goal.why}` : null}
    more={<Fact title="It is not too late" from="Peterson and others, 2010" url="https://doi.org/10.1016/j.arr.2010.03.004">Adults over 50 who did strength training got much stronger, whatever age they began at. Strength is what stairs, bags and sport all ask for.</Fact>}>
    <View style={styles.goals}>{GOALS.map((g) => { const at = a.goals.indexOf(g.id), on = at >= 0; return <Tap key={g.id} role="checkbox" chosen={on} testID={`goal-${g.id}`} label={on ? `${g.label}, number ${at + 1}` : g.label} onPress={() => set((x) => ({ goals: toggle(x.goals, g.id) }))} style={styles.goal}><View style={[styles.order, on && styles.orderOn]}>{on ? <Steady to={1.2}><Txt role="bodyStrong" digits tone="onAction">{`${at + 1}`}</Txt></Steady> : null}</View><Txt role={on ? 'bodyStrong' : 'body'} style={styles.grow}>{g.label}</Txt></Tap>; })}</View>
    {a.goalNote ? <Opens testID="goal-note" title={`“${a.goalNote}”`} sub="In your words. Tap to take it out" icon="x" onPress={() => set({ goalNote: '' })} /> : null}
  </Question>;
}
function Experience() {
  const { a, set } = useFlow(), { narrow } = useLook(), chosen = EXPERIENCES.find((x) => x.id === a.experience);
  return <Question title="How much strength training have you done?" sub="This sets which version of each movement you begin with, and how many sets." says={chosen?.back}
    more={<Fact title="Strength comes back" from="Halonen and others, 2024" url="https://doi.org/10.1111/sms.14739">In one study, adults trained, stopped for ten weeks and started again. They got their strength back quickly. They were in their early thirties on average, so give yourself time.</Fact>}>
    <Picks testID="level" label="How much training" value={a.experience} onChange={(id) => set({ experience: id as 'new' })} options={EXPERIENCES.map((x) => ({ id: x.id, title: x.label, sub: `${x.detail}. You begin with the ${low(movementById[x.move].name)}.`, left: <Pic id={x.move} box={narrow ? sizes.picSmall : sizes.mini * 0.7} plain /> }))} />
  </Question>;
}
function About() {
  const { a, set, pop } = useFlow(), styles = useStyles(), { roomy } = useLook(), age = AGES.find((x) => x.id === a.age), kg = a.units === 'kg', pounds = typeof a.pounds === 'number' ? a.pounds : null, shown = Math.round(kg ? (pounds ?? 170) * KG : pounds ?? 170), range = WEIGHT_RANGE[a.units], put = (v: number) => set({ pounds: kg ? v / KG : v, fromHealth: false });
  const skip = (what: 'age' | 'weight') => pop({ title: what === 'age' ? 'Leave out your age?' : 'Leave out your weight?', body: <Skip onSkip={() => set(what === 'age' ? { age: 'private' } : { pounds: 'private' })} says={what === 'age' ? 'That’s fine. It gets a little less accurate: everyone begins with 75 seconds of rest then, and you can change it in any workout.' : 'That’s fine. It gets a little less accurate: you begin with the easiest version of sit-to-stands and push-ups, and your first workout finds your level.'} /> });
  const fill = () => pop({ title: 'From Apple Health', body: <FromHealth onUse={() => { set({ age: ageBand(HEALTH_SAMPLE.years), pounds: HEALTH_SAMPLE.pounds, fromHealth: true }); pop(null); }} onNo={() => pop(null)} /> });
  const says = age && pounds ? `Your rests begin at ${age.rest} seconds, and push-ups begin at a wall or a bench, because they lift your own weight.` : age ? `Rest between sets begins at ${age.rest} seconds. You can change it.` : a.age === 'private' ? 'Left out. Rest begins at 75 seconds.' : null;
  return <Question title="Your age and weight" sub="Age sets your first rests. Weight sets where movements that lift your own body begin." says={says}>
    <View style={styles.row}><Act testID="first-health" icon={a.fromHealth ? 'check' : 'heart'} label={a.fromHealth ? 'Filled in from Apple Health' : 'Fill in from Apple Health'} onPress={fill} /></View>
    <View><Txt role="bodyStrong">How old are you?</Txt><Words label="Your age" testID="age" options={AGES.map((x) => ({ id: x.id, label: x.label }))} value={age?.id ?? null} onChange={(id) => set({ age: id, fromHealth: false })} />{a.age === 'private' ? <Txt tone="soft">Left out.</Txt> : <Link label="I would rather not say" testID="age-skip" onPress={() => skip('age')} />}</View>
    <View style={styles.weight}><View style={[styles.between, roomy && styles.stacked]}><Txt role="bodyStrong" style={roomy ? undefined : styles.grow}>How much do you weigh?</Txt><Words label="Pounds or kilograms" testID="unit" options={[{ id: 'lb', label: 'lb' }, { id: 'kg', label: 'kg' }]} value={a.units} onChange={(units) => set({ units })} /></View>
      <Big as={sizes.clock} digits testID="weight-value" tone={pounds ? 'ink' : 'soft'}>{a.pounds === 'private' ? 'Left out' : `${shown} ${a.units}`}</Big>
      <Tape testID="weight" label="Your weight" value={shown} min={range[0]} max={range[1]} every={10} say={(v) => `${v} ${a.units}`} name={(v) => `${v}`} onChange={put} />
      {pounds === null && a.pounds !== 'private' ? <View style={styles.row}><Act testID="weight-right" icon="check" label={`${shown} ${a.units} is right`} onPress={() => put(shown)} /></View> : null}{a.pounds === 'private' ? null : <Link label="I would rather not say" testID="weight-skip" onPress={() => skip('weight')} />}</View>
  </Question>;
}
const FromHealth = ({ onUse, onNo }: { onUse: () => void; onNo: () => void }) => <><Txt role="bodyStrong">{`Age ${HEALTH_SAMPLE.years}, weight ${HEALTH_SAMPLE.pounds} lb`}</Txt><Txt tone="soft">We read these two once, to fill in this page. This preview shows sample numbers.</Txt><Button testID="health-use" label="Use these" onPress={onUse} /><Button testID="health-no" kind="quiet" label="I’ll enter them myself" onPress={onNo} /></>;

/* ---------------- your body ---------------- */

function Limits() {
  const { a, set } = useFlow(), styles = useStyles(), { narrow } = useLook(), [last, setLast] = useState<LimitId | null>(null), on = last && a.limits[last] ? limitOf(last) : null;
  const says = a.limitsNone ? 'Good. Every kind of movement is open to you. Tell Coach any time that changes.' : on ? (a.limits[on.id] === 'help' ? `The ${low(movementById[on.move].name)} stays, with ${on.help}.` : `The ${low(movementById[on.move].name)} is out. The ${low(movementById[on.instead].name)} takes its place. It ${on.why}.`) : null;
  return <Question title="Is any of this hard for you?" sub="Whatever you can’t do, we swap for something that trains the same muscles." says={says}>
    <OnOff testID="limits-none" title="None of these" on={a.limitsNone} onChange={(yes) => { setLast(null); set({ limitsNone: yes, limits: {} }); }} />
    {LIMITS.map((l) => { const word = a.limits[l.id], swapped = word === 'cant' || word === 'rather', move = swapped ? l.instead : l.move; return <View key={l.id} testID={`hard-${l.id}`} style={styles.limit}><Pic key={move} id={move} box={narrow ? sizes.picSmall : sizes.pic} plain /><View style={styles.grow}><Txt role="bodyStrong">{l.label}</Txt>
      <Words label={l.label} testID={`hard-${l.id}`} options={LIMIT_WORDS} value={word ?? null} onChange={(id) => { setLast(l.id); set((x) => { const limits = { ...x.limits }; if (limits[l.id] === id) delete limits[l.id]; else limits[l.id] = id; return { limits, limitsNone: false }; }); }} style={styles.close} />{word ? <Txt role="meta" tone="care">{swapped ? `You get the ${low(movementById[l.instead].name)} instead.` : `You have ${l.help}.`}</Txt> : null}</View></View>; })}
    <View style={styles.told}><Big as={sizes.name}>Has a doctor or therapist told you to avoid anything?</Big><Type testID="told" label="In your own words" sample="Lifting over my head" value={a.avoid} onChange={(avoid) => set({ avoid, ...(avoid ? { limitsNone: false } : null) })} />{a.avoid ? <Txt tone="soft">Coach goes through this with you before your first workout. Until then, skip anything that goes against it.</Txt> : <Txt tone="soft">Leave it empty if nobody has.</Txt>}</View>
  </Question>;
}
const areaOf: Partial<Record<Spot, InjuryArea>> = { neck: 'neck', head: 'neck', shoulders: 'shoulder', chest: 'other', middle: 'other', 'upper-back': 'upper-back', 'lower-back': 'lower-back', 'front-arms': 'elbow-wrist', 'back-arms': 'elbow-wrist', elbow: 'elbow-wrist', forearms: 'elbow-wrist', wrist: 'elbow-wrist', hip: 'hip', glutes: 'hip', 'front-thighs': 'other', 'back-thighs': 'other', knee: 'knee', shin: 'ankle-foot', calves: 'ankle-foot', ankle: 'ankle-foot' };
function Careful() {
  const { a, set, pop } = useFlow(), styles = useStyles(), { short, roomy, narrow } = useLook(), flip = (key: InjuryArea) => set((x) => ({ areas: toggle(x.areas, key), areasNone: false, areasPrivate: false, worsening: null })), last = a.areas.at(-1), stacked = roomy || narrow;
  const says = a.areas.length ? `Gentler versions for your ${areasPhrase(a.areas)}. One question about that next.` : a.areasNone ? 'Good. If something starts to hurt, tell Coach and that day changes.' : a.areasPrivate ? 'Left out. Stop any movement that hurts.' : null;
  const point = (w: Where) => { const key = areaOf[w.place]; if (key) flip(key); };
  const pick = (key: InjuryArea, label: string) => { const on = a.areas.includes(key); return <Tap key={key} role="checkbox" chosen={on} testID={`area-${key}`} label={label} onPress={() => flip(key)} style={styles.area}><Round small on={on} /><Txt role={on ? 'bodyStrong' : 'body'} style={styles.grow}>{label}</Txt></Tap>; };
  return <Question title="Anything to be careful about?" sub="Old injuries, sore spots or surgery. Point at the person or tap the words. This is not a diagnosis." says={says}>
    <View style={stacked ? styles.stacked : styles.map}><View style={stacked ? undefined : sizes.mapWide}><Figure testID="first-figure" tall={short ? sizes.figShort : 340} kept={spotsFrom(a.areas, false)} picked={last ? spotsFrom([last], false)[0] ?? null : null} onPick={point} /></View>
      <View style={stacked ? undefined : styles.grow}>{AREAS.map((x) => pick(x.key, x.key === 'other' ? 'Somewhere else' : x.label))}<Tap role="checkbox" chosen={a.areasNone} testID="area-none" label="Nothing right now" onPress={() => set((x) => ({ areas: [], areasNone: !x.areasNone, areasPrivate: false, worsening: null }))} style={styles.area}><Round small on={a.areasNone} /><Txt role={a.areasNone ? 'bodyStrong' : 'body'} style={styles.grow}>Nothing right now</Txt></Tap></View></View>
    {a.areas.length || a.areasNone || a.areasPrivate ? null : <Link label="I would rather not say" testID="areas-skip" onPress={() => pop({ title: 'Leave this out?', body: <Skip onSkip={() => set({ areas: [], areasNone: false, areasPrivate: true, worsening: null })} says="Then we can’t leave out movements that might hurt you. Start light, and stop any movement that causes pain. You can tell Coach later." /> })} />}
  </Question>;
}
const FLAGS = ['Chest pain or pressure, severe or unusual shortness of breath, or fainting', 'Sudden weakness or numbness in your face, arm or leg, or trouble speaking', 'New numbness around your groin or buttocks, or new bladder or bowel problems', 'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine', 'A limb that looks deformed, or is cold, pale or numb'] as const;
const Urgent = () => <Part title="Get help now for any of these"><Txt>Stop exercising and call 911 or go to an emergency department.</Txt>{FLAGS.map((x) => <Aside key={x} icon="circle-alert">{x}</Aside>)}<Txt tone="soft">Form can’t judge symptoms. If you’re unsure, ask a doctor.</Txt></Part>;
function Check() {
  const { a, set } = useFlow(), areas = areasPhrase(a.areas);
  return <Question title="Is any of it new, severe or getting worse?" sub={`About your ${areas}. If it is, someone should look at it first.`} says={a.worsening === 'no' ? `Then we train around your ${areas}, gently to begin with.` : a.worsening ? 'Then the next page matters. Please read it.' : null} more={<Urgent />}>
    <Picks testID="worse" label="New, severe or getting worse" value={a.worsening} onChange={(id) => set({ worsening: id as 'no' })} options={[{ id: 'no', title: 'No, it has been like this a while' }, { id: 'yes', title: 'Yes' }, { id: 'unsure', title: 'I’m not sure' }]} />
  </Question>;
}
function Pause() {
  const { a } = useFlow(), areas = areasPhrase(a.areas);
  return <Question bare ready next="Go on" title="Let’s get that checked first" more={<Urgent />}><Aside>{`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${areas}.`}</Aside><Txt>You can still see your plan. We leave those movements out, and it won’t offer to start until you tell us you’ve been seen.</Txt></Question>;
}

/* ---------------- where, and with what ---------------- */

const placeArt: Record<Place, string> = { home: 'home', gym: 'gym', outdoors: 'parkbench' };
function Places() {
  const { a, set } = useFlow(), at = a.places.map((p) => placeOf(p).at);
  const says = a.places.length > 1 ? `Your plan can move between them. Train ${at.slice(0, -1).join(', ')} or ${at.at(-1)}, and the movements change to fit.` : a.places.length ? `Next, what you have ${at[0]}. An empty list still makes a good plan.` : null;
  return <Question title="Where will you train?" sub="Choose every place you use. We ask what each one has, and plan around what is really there." says={says} more={<Fact title="You don’t need a gym">Your legs, hips, chest and middle can all be trained with your own body, a chair and a wall. A pair of dumbbells or a band adds pulling, which is hard to train without anything.</Fact>}>
    <Picks many testID="place" label="Where you train" value={a.places} onChange={(id) => set((x) => ({ places: PLACES.map((p) => p.id).filter((p) => (p === id) !== x.places.includes(p)) }))} options={PLACES.map((p) => ({ id: p.id, title: p.label, left: <Kit id={placeArt[p.id]} /> }))} />
  </Question>;
}
const Kit = ({ id, on }: { id: string; on?: boolean }) => { const styles = useStyles(); return <View aria-hidden style={[styles.kit, on && styles.kitOn]}><Image source={kitArt[id]} resizeMode="contain" accessible={false} style={{ width: sizes.kitPic, height: sizes.kitPic }} />{on ? <View style={styles.kitTick}><Icon name="check" tone="onAction" box={14} /></View> : null}</View>; };
function Gear({ place }: { place: Place }) {
  const { a, set } = useFlow(), styles = useStyles(), mine = a.gear[place], none = mine.includes('none'), last = mine.length && !none ? gearOf(mine[mine.length - 1]) : null, put = (next: readonly string[]) => set((x) => ({ gear: { ...x.gear, [place]: next } }));
  const title = place === 'home' ? 'What do you have at home?' : place === 'gym' ? 'What does your gym have?' : 'What can you use outdoors?', says = none ? `That is enough to begin. ${opens([])} of our movements need nothing at all.` : last ? `${last.says} That makes ${opens(mine)} movements you can do here.` : a.gearNote[place] ? 'Coach will know about that too.' : null;
  return <Question title={title} sub="Tap everything you can use. Nothing here is needed." says={says}>
    <OnOff testID="gear-none" title={place === 'outdoors' ? 'Nothing, just space' : place === 'gym' ? 'I’m not sure yet' : 'Nothing yet'} on={none} onChange={(yes) => put(yes ? ['none'] : [])} />
    {GEAR[place].map((g) => <Part key={g.title} title={g.title}><View style={styles.kits}>{g.items.map((id) => { const on = mine.includes(id), it = gearOf(id); return <Tap key={id} role="checkbox" chosen={on} testID={`gear-${id}`} label={it.label} onPress={() => put(toggle(mine.filter((x) => x !== 'none'), id))} style={styles.kitOne}><Kit id={id} on={on} /><Steady to={1.5}><Txt role={on ? 'bodyStrong' : 'meta'} style={styles.center}>{it.label}</Txt></Steady></Tap>; })}</View></Part>)}
    <Part title="Something else?"><Type testID="gear-other" label="Type what it is" sample="A stair climber" value={a.gearNote[place]} onChange={(words) => set((x) => ({ gearNote: { ...x.gearNote, [place]: words } }))} /></Part>
  </Question>;
}

/* ---------------- your week ---------------- */

function Week() {
  const { a, set } = useFlow(), styles = useStyles(), { narrow, roomy } = useLook(), many = a.days.length >= 6, [last, setLast] = useState<DayKey | null>(null), about = last ?? inOrder(a.days)[0], said = about ? daySays(about, a.days) : null;
  return <Question title="Which days suit you?" sub="Tap a day to train on it. We suggest at least two rest days a week, because muscles rebuild between workouts." says={many && a.keepDays ? 'Your week, your call. Worn out one day? Skip it or tell Coach, and the plan carries on.' : weekSays(a.days)}
    more={<><Fact title="How much is enough" from="CDC activity guidance for adults" url="https://www.cdc.gov/physical-activity-basics/guidelines/adults.html">Health guidance for adults asks for muscle work on at least two days a week. Two good workouts count. A third gives you more practice.</Fact><Fact title="Why rest days matter" from="Phillips and others, 1997" url="https://doi.org/10.1152/ajpendo.1997.273.1.E99">After you lift, your muscles go on rebuilding for up to two days. That was measured in a small study of eight people. Two rest days a week is our own suggestion.</Fact></>}>
    <View style={[styles.week, roomy && styles.weekTall]}>{DAYS.map((d) => { const on = a.days.includes(d.id); return <Tap key={d.id} role="checkbox" chosen={on} testID={`day-${d.id}`} label={`${d.name}, ${on ? 'train' : 'rest'}`} onPress={() => { setLast(d.id); set((x) => ({ days: inOrder(toggle(x.days, d.id)), keepDays: false })); }} style={roomy ? styles.dayLine : styles.day}><View style={[narrow ? sizes.weekMarkNarrow : sizes.weekMark, styles.dayMark, on && styles.orderOn]}>{on ? <Icon name="check" tone="onAction" box={size.iconSmall} /> : null}</View><Steady to={roomy ? 2 : 1.15}><Txt role={on ? 'bodyStrong' : 'body'} tone={on ? 'ink' : 'soft'}>{roomy ? d.name : d.short}</Txt></Steady></Tap>; })}</View>
    {many && !a.keepDays ? <View testID="week-many" style={styles.many}><Aside>{`${a.days.length === 7 ? 'Seven' : 'Six'} days is a lot of training. Walking, stretching and sport still fit on rest days.`}</Aside><Button small testID="week-five" label="Make it five days" onPress={() => { setLast(null); set({ days: SUGGESTED }); }} /><Link testID="week-keep" label={`Keep all ${a.days.length === 7 ? 'seven' : 'six'}`} onPress={() => set({ keepDays: true })} /></View> : said ? <View><Txt role="bodyStrong">{`${said.name}: ${said.train ? 'train' : 'rest'}`}</Txt><Txt>{said.says}</Txt></View> : null}
  </Question>;
}
const TIMES: readonly Minutes[] = [20, 30, 45];
function Time() {
  const { a, set } = useFlow(), styles = useStyles(), minutes = a.minutes ?? 30, plan = buildPlan(a, minutes), less = minutes === 20 ? [] : buildPlan(a, minutes === 30 ? 20 : 30).moves.map((m) => m.id), added = plan.moves.filter((m) => !less.includes(m.id));
  const says = !a.minutes ? null : minutes === 20 ? 'What matters most to you comes first, so a short day still counts.' : added.length ? `The extra time adds the ${list(added.map((m) => low(m.name)))}.` : 'The extra time gives you longer rests and no rush.';
  return <Question title="How long do you have for a workout?" sub="The time you really have on a normal day. On a busy one, ask for the short version." says={says} more={<Fact title="Is a short workout worth it?" from="Gjestvang and others, 2021" url="https://doi.org/10.3389/fpsyg.2021.638928">Yes, if it is the one you’ll do. In a study of 250 new gym members, enjoying it was the strongest sign of who kept coming.</Fact>}>
    <Counts testID="time" compact label="Minutes" value={a.minutes ? (`${a.minutes}` as '20') : null} onChange={(m) => set({ minutes: m ? (Number(m) as Minutes) : null })} options={TIMES.map((n) => ({ id: `${n}` as '20', label: 'min', n }))} />
    <Part title={`What fits in ${minutes} minutes`}><View style={styles.fits}>{plan.moves.map((m) => <View key={m.id} style={styles.fit}><Pic id={m.id} box={sizes.picSmall} plain /><Txt style={styles.grow}>{m.name}</Txt><Sets id={m.id} sets={marksOf(m)} kinds="plan" box="small" /></View>)}</View></Part>
  </Question>;
}

/* ---------------- the plan ---------------- */

function PlanPage() {
  const { a, set } = useFlow(), styles = useStyles(), { narrow, roomy } = useLook(), plan = buildPlan(a), [row, setRow] = useState<string | null>(null), [swap, setSwap] = useState(false), days = inOrder(a.days).map((d) => DAYS.find((x) => x.id === d)!.name);
  const made = [a.goals.length ? `led by ${goalOf(a.goals[0]).echo}` : null, a.places.length ? `for training ${list(a.places.map((p) => placeOf(p).at))}` : null].filter(Boolean).join(', ');
  return <Question bare ready next={plan.onHold ? 'Keep this plan for later' : 'Keep this plan'} title={plan.name} sub={`${days.length ? `${list(days)}, ` : ''}${plan.minutes} minutes each. ${made ? `${sentence(made)}.` : ''}`}
    more={<><Fact title="We don’t guess your weights">A short assessment and your first workouts find your starting weights, so you never begin with something too heavy.</Fact><Fact title="The plan moves with you">After each workout you say how hard it felt. The next one goes up, stays, or eases off. Sore, busy or traveling? Tell Coach and that day changes.</Fact>{a.avoid ? <Fact title="Told to avoid">{`“${a.avoid}” Coach goes through this with you first. Skip anything here that goes against it.`}</Fact> : null}</>}>
    {plan.onHold ? <View testID="first-hold" style={styles.many}><Aside>Get checked before you start. You can read this plan now. It won’t offer to start until you tell us a clinician has seen you.</Aside>{plan.leftOut.map((x) => <Txt key={x.name} role="meta" tone="soft">{`${x.name}: ${low(x.why)}`}</Txt>)}</View> : null}
    <View>{plan.moves.map((m) => { const open = row === m.id, was = Object.keys(a.swaps).find((key) => a.swaps[key] === m.id) ?? m.id, why = [m.why, m.instead, m.gentler].filter(Boolean) as string[]; return <Opens key={m.id} testID={`plan-${m.id}`} big title={m.name} sub={narrow || roomy ? amountOf(m) : m.instead ? 'Chosen around what’s hard for you' : m.gentler ? 'Gentler to begin' : m.perSide ? 'each side' : undefined} left={<Pic id={m.id} box={narrow ? sizes.picSmall : sizes.pic} plain />} end={narrow || roomy ? undefined : <Sets id={m.id} sets={marksOf(m)} kinds="plan" box="small" />} open={open} onPress={() => { setSwap(false); setRow(open ? null : m.id); }}>
      <><View style={styles.show}>{open ? <Person id={m.id} /> : null}</View>{why.map((x) => <Txt key={x}>{x}</Txt>)}<Txt tone="soft">{m.weighted ? 'Your weight is found in your first workout.' : 'No weight needed.'}</Txt>
        {m.swaps.length ? swap ? <View style={styles.swaps}>{m.swaps.map((to) => <Act key={to} testID={`swap-${to}`} label={movementById[to].name} onPress={() => { set((x) => { const swaps = { ...x.swaps }; if (to === was) delete swaps[was]; else swaps[was] = to; return { swaps }; }); setSwap(false); setRow(to); }} />)}</View> : <Link testID="plan-swap" label="Swap this one" onPress={() => setSwap(true)} /> : null}</></Opens>; })}</View>
  </Question>;
}
function Save() {
  const { a, set, next } = useFlow(), styles = useStyles(), health = a.areas.length > 0 || !!a.avoid;
  return <Question bare ready next="Look around first" title="Keep your plan" sub="Sign in and your plan, your workouts and your coach follow you to any phone. We get your name and email, nothing else.">
    <SignIn fresh onDone={({ by, name }) => { set({ signedIn: by, name: a.name || name || '' }); next(); }} />
    {health ? <View style={styles.told}><OnOff testID="keep-health" title="Save what I need to be careful with, too" sub={a.keepHealth ? 'It will be saved.' : 'Off. It stays on this phone, so Form can still leave out what is hard or sore.'} on={a.keepHealth} onChange={(keepHealth) => set({ keepHealth })} /><Txt role="meta" tone="soft">{`Form keeps it private in your account to prepare and explain your plan. It isn’t sold, shared or used for ads. It is not medical clearance.${onHold(a) && !a.keepHealth ? ' Your plan still waits until you’ve been seen.' : ''}`}</Txt></View> : null}
  </Question>;
}
function Name() {
  const { a, set } = useFlow(), styles = useStyles(), [given] = useState(!!a.signedIn && !!a.name), plan = buildPlan(a), first = inOrder(a.days)[0];
  return <Question bare next="Open my plan" title={given ? `Shall we call you ${a.name || '…'}?` : 'What should we call you?'} sub={given ? 'This came from your sign-in. Change it here if you go by something else.' : 'Coach uses it to talk to you.'}>
    <Type testID="first-name-words" label="Your first name" value={a.name} onChange={(name) => set({ name })} />
    <Part title={a.name.trim() ? `${a.name.trim()}, this is ready` : 'This is ready'}><View style={styles.ready}>{plan.moves.map((m, i) => <Mark key={m.id} n={m.sets} kind="done" label="" after={200 + i * 120} />)}</View><Txt>{`${plan.moves.length} movements, ${plan.moves.reduce((n, m) => n + m.sets, 0)} sets${first ? `, ${inOrder(a.days).length} ${a.days.length === 1 ? 'day' : 'days'} a week` : ''}.`}</Txt></Part>
  </Question>;
}

export const pages: Record<PageId, ComponentType> & { known: ComponentType<{ onIn: () => void }> } = {
  welcome: Welcome, goals: Goals, experience: Experience, about: About, limits: Limits, careful: Careful, check: Check, pause: Pause, places: Places, 'gear-home': () => <Gear place="home" />, 'gear-gym': () => <Gear place="gym" />, 'gear-outdoors': () => <Gear place="outdoors" />, week: Week, time: Time, plan: PlanPage, save: Save, name: Name, known: Known,
};
const useStyles = makeStyles(({ c, short, roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row' }, between: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, stacked: { flexDirection: 'column', alignItems: 'stretch', gap: space.s8 }, center: { textAlign: 'center' as const },
  stage: { ...(short ? sizes.stageShort : sizes.stage), backgroundColor: c.stage }, sample: { gap: space.s8 }, show: { ...(short ? sizes.personShort : sizes.person), backgroundColor: c.stage, marginHorizontal: -gutter },
  goals: { flexDirection: 'row', flexWrap: 'wrap' }, goal: { width: roomy || narrow ? '100%' : sizes.goal.width, flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button, paddingRight: space.s8 }, order: { ...sizes.round, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quietDown }, orderOn: { backgroundColor: c.action },
  weight: { gap: space.s8 }, limit: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' }, close: { columnGap: space.s14 }, told: { gap: space.s8 }, map: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' }, area: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.buttonSmall },
  kits: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.s16 }, kitOne: { width: roomy ? '50%' : narrow ? '33.33%' : '25%', alignItems: 'center', gap: space.s4, paddingHorizontal: space.s4 }, kit: { ...sizes.kitMark, alignItems: 'center', justifyContent: 'center', backgroundColor: wash.leafPale, flexShrink: 0 }, kitOn: { backgroundColor: c.chosen, borderWidth: sizes.stroke, borderColor: c.action }, kitTick: { position: 'absolute', right: 0, top: 0, ...sizes.seenDot, alignItems: 'center', justifyContent: 'center', backgroundColor: c.action },
  week: { flexDirection: 'row', justifyContent: 'space-between' }, weekTall: { flexDirection: 'column' }, day: { alignItems: 'center', gap: space.s4, minHeight: size.target }, dayLine: { flexDirection: 'row', alignItems: 'center', gap: space.s16, minHeight: size.button }, dayMark: { alignItems: 'center', justifyContent: 'center', backgroundColor: c.quietDown }, many: { gap: space.s8, alignItems: 'flex-start' },
  fits: { gap: space.s8 }, fit: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, swaps: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, ready: { flexDirection: 'row', flexWrap: 'wrap', gap: sizes.markGap },
}));
