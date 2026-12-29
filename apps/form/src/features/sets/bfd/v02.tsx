// 2. Your usual meals, one tap. Most people eat about ten different meals, so Today shows the one you are most likely
// having, as a picture, and asks nothing else. Learned from "order again" in coffee and food ordering apps.
import { Button, Chip, Did, Frame, Guess, Head, Ico, Link, Photo, Rise, Side, T, Tap, useKept, useLook, V, type Kept } from './kit';
import { add, cap, MEALS, mealRange, say, START_PREFS, TIMES, TRAINING, TUESDAY, WEEK, type Base, type MealId, type MealTime, type Range } from './model';
import type { TakeProps } from '.';

type Size = 'smaller' | 'usual' | 'bigger';
type State = Base & Readonly<{ at: MealTime; had: Partial<Record<MealTime, Readonly<{ id: MealId; size: Size }>>>; show: MealId; usual: readonly MealId[]; picking: readonly MealId[] }>;
const BY: Record<Size, number> = { smaller: 0.7, usual: 1, bigger: 1.4 };
const sized = (id: MealId, s: Size): Range => { const [a, b] = mealRange(id); return [a * BY[s], b * BY[s]]; };
const ALL = Object.keys(MEALS) as MealId[];
const likely: Record<MealTime, MealId> = { breakfast: 'yogurt', lunch: 'lentil', dinner: 'salmon' };
const often: Record<MealId, string> = { yogurt: 'Most weekdays', oats: 'Now and then', eggs: 'Weekends, mostly', peanut: 'When you’re in a hurry', lentil: 'Twice in the last week', chicken: 'Twice in the last week', tuna: 'Fridays, often', salmon: 'Last had on Tuesday', pasta: 'Twice in the last week', tofu: 'Last had on Monday' };

function launch(start: string | null): State {
  const base: State = { prefs: START_PREFS, view: 'home', open: null, at: 'breakfast', had: {}, show: 'yogurt', usual: ALL, picking: ['yogurt', 'eggs'] };
  const early = { breakfast: { id: 'yogurt', size: 'usual' } } as const;
  switch (start) {
    case 'empty': return { ...base, view: 'pick', usual: [] };
    case 'noted': return { ...base, had: early, at: 'lunch', show: 'lentil' };
    case 'evening': return { ...base, had: { ...early, lunch: { id: 'lentil', size: 'usual' } }, at: 'dinner', show: 'salmon' };
    case 'done': return { ...base, had: { ...early, lunch: { id: 'lentil', size: 'usual' }, dinner: { id: 'salmon', size: 'bigger' } }, at: 'dinner', show: 'salmon' };
    case 'week': return { ...base, view: 'week' };
    case 'choices': return { ...base, view: 'choices' };
    default: return base;
  }
}

export function Usuals({ start }: TakeProps) {
  const kept = useKept<State>(() => launch(start)), { now } = kept;
  return (
    <Frame kept={kept} home="today" place="Food is one picture on Today: the meal you’re probably having.">
      {now.view === 'pick' ? <Pick kept={kept} /> : now.view === 'week' ? <Repeats kept={kept} /> : now.view === 'else' ? <Else kept={kept} /> : <Home kept={kept} />}
    </Frame>
  );
}

function Home({ kept }: { kept: Kept<State> }) {
  const { short, big } = useLook(), { now, change, go } = kept, { at, had, show } = now, lead = now.prefs.lead, done = had[at], others = now.usual.filter((id) => MEALS[id].at === at && id !== show);
  const note = (id: MealId) => { change({ had: { ...had, [at]: { id, size: 'usual' } }, show: id }, { at: 'meal', text: `${MEALS[id].short} noted` }); };
  const count = TIMES.filter((t) => had[t]).length, sum = add(...TIMES.flatMap((t) => (had[t] ? [sized(had[t]!.id, had[t]!.size)] : []))), next = TIMES.find((t) => !had[t]);
  return (
    <V s="pt18 pb20 g14">
      <V s="px22"><Head note={`${TRAINING.today} at ${TRAINING.at}`} choices={() => go('choices')} />
        <V s="row wrap gx14">{TIMES.map((t) => (
          <Tap key={t} id={`v2-${t}`} label={`${cap(t)}${had[t] ? ', noted' : ''}`} role="radio" on={t === at} onPress={() => change({ at: t, show: had[t]?.id ?? likely[t] })} s="mid">
            <V s="row center g4"><T r="head" c={t === at ? 'ink' : 'soft'}>{cap(t)}</T>{had[t] ? <Ico n="check" px={16} /> : null}</V>
          </Tap>
        ))}</V>
      </V>
      <V s="px22"><Rise key={show} s="g0"><Photo of={show} label={MEALS[show].name} s={`full r28 ${done ? (short ? 'h140' : 'h190') : short ? 'h200' : 'h290'}`} /></Rise></V>
      <V s="px22 g10">
        <V s="g2"><T r="head">{MEALS[show].name}</T><T r="small" c="soft">{`${often[show]} · ${say(sized(show, done?.size ?? 'usual'), lead, lead === 'words')}`}</T></V>
        {done ? (
          <Rise key={`${at}-done`} s="g10">
            <Did at="meal" />
            <V s="row wrap g8">{(['smaller', 'usual', 'bigger'] as const).map((x) => <Chip key={x} id={`v2-${x}`} role="radio" on={done.size === x} label={x === 'usual' ? 'As usual' : cap(x)} onPress={() => change({ had: { ...had, [at]: { id: show, size: x } } }, { at: 'meal', text: x === 'usual' ? 'Your usual amount' : `${cap(x)} than usual` })} />)}</V>
            {next ? <Button id="v2-next" tone="quiet" label={`On to ${next}`} onPress={() => change({ at: next, show: likely[next] })} /> : null}
          </Rise>
        ) : <Button id="v2-had" label={at === 'breakfast' ? 'Had this' : at === 'lunch' ? 'This for lunch' : 'This for dinner'} onPress={() => note(show)} />}
      </V>
      {done ? null : (
        <Side flush gap="g14">
          {others.map((id) => (
            <Tap key={id} id={`v2-meal-${id}`} label={`${MEALS[id].name} instead`} onPress={() => change({ show: id })} s={big ? 'w172 g6' : 'w116 g6'}>
              <Photo of={id} s="full h84 r20" /><T r="smallStrong">{MEALS[id].short}</T>
            </Tap>
          ))}
          <Tap id="v2-else" label="Something else" onPress={() => go('else')} s={big ? 'w172 g6' : 'w116 g6'}><V s="full h84 r20 bg:quiet center mid"><Ico n="plus" /></V><T r="smallStrong">Something else</T></Tap>
        </Side>
      )}
      {count === 0 ? <Again kept={kept} /> : (
        <V s="px22 g4">
          <T r="strong">{cap(`${say(sum, lead)} so far`)}</T>
          <T r="small" c="soft">{count === 3 ? 'That’s the day. Nothing more to do.' : had.lunch && at === 'dinner' ? 'Salmon or tofu would round the day out. Spaghetti’s fine too.' : 'The next meal can wait until you’ve had it.'}</T>
        </V>
      )}
      <V s="px22"><Link id="v2-week" label="The meals you repeat" icon="chevron-right" onPress={() => go('week')} /></V>
    </V>
  );
}

/** Repeating a whole day is out in the open, picture by picture, and each part can be left off. */
function Again({ kept }: { kept: Kept<State> }) {
  const { change } = kept;
  return (
    <V s="mx22 bg:quiet r24 pl14 pr16 py12 row center g12">
      <V s="row">{TUESDAY.map((id, i) => <V key={id} s={`r18 bd2:quiet hide${i ? ' ml-12' : ''}`}><Photo of={id} s="w44 h44" /></V>)}</V>
      <V s="f1"><T r="strong">Same as Tuesday?</T><T r="small" c="soft">All three meals</T></V>
      <Tap id="v2-tuesday" label="Note the same three meals as Tuesday" onPress={() => change({ had: Object.fromEntries(TUESDAY.map((id) => [MEALS[id].at, { id, size: 'usual' as const }])), at: 'dinner', show: TUESDAY[2] }, { at: 'meal', text: 'Tuesday’s three meals, today' })} s="px14 mid r22 bg:card"><T r="smallStrong" c="main">Yes</T></Tap>
    </V>
  );
}

function Else({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept;
  return (
    <V s="px22 pt18 pb24 g14">
      <Head choices={() => go('choices')} title={`Something else for ${now.at}`} back="Today" onBack={() => go('home')} />
      <T c="soft">Any meal, any time of day.</T>
      {ALL.filter((id) => id !== now.show).map((id) => (
        <Tap key={id} id={`v2-any-${id}`} label={`${MEALS[id].name}, note it`} onPress={() => change({ had: { ...now.had, [now.at]: { id, size: 'usual' } }, show: id, view: 'home' }, { at: 'meal', text: `${MEALS[id].short} noted` })} s="row center g14">
          <Photo of={id} s="w72 h56 r16" /><V s="f1"><T r="strong">{MEALS[id].name}</T><Guess range={mealRange(id)} lead={now.prefs.lead} tail={now.prefs.lead === 'words'} /></V>
        </Tap>
      ))}
      <V s="bg:quiet r24 px16 py12"><T r="small" c="soft">Eating out, or not on the list? Pick the closest. Close is close enough.</T></V>
    </V>
  );
}

/** The first time: no history, so you point at the breakfasts you really eat. */
function Pick({ kept }: { kept: Kept<State> }) {
  const { now, change } = kept, { picking } = now, choices: readonly MealId[] = ['yogurt', 'eggs', 'oats', 'peanut', 'tuna', 'lentil'];
  return (
    <V s="px22 pt18 pb24 g16">
      <Head choices={() => kept.go('choices')} note="Food" title="Which breakfasts do you really eat?" />
      <T c="soft">Pick up to four. Lunch and dinner fill in as you go.</T>
      <V s="row wrap between gy14">{choices.map((id) => { const on = picking.includes(id); return (
        <Tap key={id} id={`v2-pick-${id}`} label={MEALS[id].name} role="checkbox" on={on} onPress={() => change({ picking: on ? picking.filter((x) => x !== id) : [...picking, id].slice(-4) })} s="g6 half">
          <V><Photo of={id} s={`full h104 r22${on ? ' bd3:main' : ''}`} />{on ? <V s="abs top10 right10 w26 h26 r13 bg:main center mid"><Ico n="check" c="onMain" px={16} /></V> : null}</V>
          <T r="smallStrong">{MEALS[id].short}</T>
        </Tap>
      ); })}</V>
      <Button id="v2-picked" label={picking.length ? `Use ${picking.length === 1 ? 'this one' : `these ${['', '', 'two', 'three', 'four'][picking.length]}`}` : 'Pick at least one'} disabled={!picking.length} onPress={() => change({ usual: [...picking, ...ALL.filter((id) => MEALS[id].at !== 'breakfast')], show: picking[0], view: 'home' })} />
    </V>
  );
}

/** Looking back means seeing what you repeat, not a score. */
function Repeats({ kept }: { kept: Kept<State> }) {
  const { big } = useLook(), { now, change, go } = kept, tally = new Map<MealId, number>();
  WEEK.forEach((d) => d.meals.forEach((id) => tally.set(id, (tally.get(id) ?? 0) + 1)));
  const top = [...tally].sort((a, b) => b[1] - a[1]), times = ['', 'once', 'twice', 'three times', 'four times'];
  return (
    <V s="px22 pt18 pb24 g16">
      <Head choices={() => go('choices')} title={`${['', 'One meal', 'Two meals', 'Three meals', 'Four meals', 'Five meals', 'Six meals', 'Seven meals', 'Eight meals', 'Nine meals', 'Ten meals'][top.length]} made your week`} back="Today" onBack={() => go('home')} />
      <V s="g6"><Photo of={top[0][0]} s="full h170 r28" /><T r="head">{`${MEALS[top[0][0]].short}, ${times[top[0][1]]}`}</T><Guess range={mealRange(top[0][0])} lead={now.prefs.lead} tail={now.prefs.lead === 'words'} /></V>
      <Side gap="g14">{top.slice(1).map(([id, n]) => <V key={id} s={big ? 'w172 g6' : 'w116 g6'}><Photo of={id} s="full h84 r20" /><T r="smallStrong">{MEALS[id].short}</T><T r="small" c="soft">{cap(times[n])}</T></V>)}</Side>
      <V s="bg:quiet r24 px16 py14 g8">
        <T>Of last week’s breakfasts, oatmeal had the least protein. An egg beside it changes that, if you’d like one.</T>
        <V s="row wrap g8"><Chip id="v2-tweak" label="Suggest that next time" onPress={() => change({}, { at: 'tweak', text: 'It’ll show under oatmeal' })} /></V>
        <Did at="tweak" />
      </V>
      <T r="small" c="soft">Sunday was empty, and that’s all there is to say about it.</T>
    </V>
  );
}
