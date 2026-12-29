// 10. One sitting a week. Nothing during the week. On Sunday you paint the last seven days from memory, meal by meal, and get
// back the one meal where a change would do the most. Learned from the recall interviews used in nutrition studies, and from
// painting your free hours in group scheduling tools.
import { useRef } from 'react';
import { PanResponder, View, type LayoutChangeEvent } from 'react-native';
import { Button, Chip, Did, Frame, Head, Ico, Link, Rise, T, Tap, useKept, useLook, V, type Kept } from './kit';
import { add, cap, grams, guess, middle, palms, say, START_PREFS, type Base, type Item, type Lead, type Range } from './model';
import { box } from './tokens';
import type { TakeProps } from '.';

type Meal = 'breakfast' | 'lunch' | 'dinner';
type Brush = 'little' | 'some' | 'plenty' | 'blank';
type Field = Readonly<Record<Meal, readonly Brush[]>>;
type State = Base & Readonly<{ brush: Brush; field: Field; change: string | null; last: boolean }>;
const MEALS3: readonly Meal[] = ['breakfast', 'lunch', 'dinner'];
const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const, TRAIN = [0, 3, 5];
/** What each brush stands for: toast and coffee, a sandwich, a palm or more of the main thing. */
const MEANS: Record<Brush, Readonly<{ range: Range | null; name: string; like: string; high: number }>> = {
  little: { range: [3, 9], name: 'Little', like: 'toast, fruit, coffee', high: 0.26 }, some: { range: [11, 19], name: 'Some', like: 'yogurt, a cheese sandwich', high: 0.58 }, plenty: { range: [22, 34], name: 'Plenty', like: 'a palm of fish, meat or tofu', high: 1 }, blank: { range: null, name: 'Skip', like: 'left out, not guessed', high: 0 },
};
const BRUSHES = Object.keys(MEANS) as Brush[];
const empty: Field = { breakfast: Array<Brush>(7).fill('blank'), lunch: Array<Brush>(7).fill('blank'), dinner: Array<Brush>(7).fill('blank') };
const lastWeek: Field = { breakfast: ['little', 'little', 'little', 'some', 'little', 'some', 'some'], lunch: ['some', 'some', 'plenty', 'some', 'some', 'plenty', 'blank'], dinner: ['plenty', 'plenty', 'some', 'plenty', 'plenty', 'plenty', 'some'] };
const better: Field = { breakfast: ['some', 'some', 'little', 'some', 'some', 'some', 'some'], lunch: lastWeek.lunch, dinner: lastWeek.dinner };

function launch(start: string | null): State {
  const base: State = { prefs: START_PREFS, view: 'home', open: null, brush: 'some', field: empty, change: null, last: false };
  switch (start) {
    case 'paint': return { ...base, view: 'paint' };
    case 'painted': return { ...base, view: 'paint', field: lastWeek };
    case 'read': return { ...base, view: 'read', field: lastWeek };
    case 'blank': return { ...base, view: 'read', field: empty };
    case 'next': return { ...base, view: 'next', field: better, change: 'yogurt', last: true };
    case 'choices': return { ...base, view: 'choices' };
    default: return base;
  }
}
/** The usual day for one meal: only days with an answer count, and blanks are left out rather than treated as nothing. */
function usual(row: readonly Brush[]): Range | null {
  const known = row.flatMap((b) => (MEANS[b].range ? [MEANS[b].range!] : []));
  if (!known.length) return null;
  const [a, b] = add(...known);
  return [a / known.length, b / known.length];
}
const lead1 = (r: Range, lead: Lead) => (lead === 'grams' ? grams(r) : lead === 'palms' ? palms(r) : cap(say(r, 'words', false)));

export function Sitting({ start }: TakeProps) {
  const kept = useKept<State>(() => launch(start)), { now } = kept;
  return (
    <Frame kept={kept} home="progress" place="Food is one minute on Progress, on Sundays.">
      {now.view === 'paint' ? <Paint kept={kept} /> : now.view === 'read' ? <Read kept={kept} /> : now.view === 'next' ? <Next kept={kept} /> : <Home kept={kept} />}
    </Frame>
  );
}

function Home({ kept }: { kept: Kept<State> }) {
  const { go } = kept;
  return (
    <V s="px22 pt18 pb24 g22">
      <Head note="Sunday" title="Look what adds up." choices={() => go('choices')} />
      <V s="row g28"><V><T r="big">3</T><T c="soft">workouts</T></V><V><T r="big">31</T><T c="soft">sets</T></V><V><T r="big">98</T><T c="soft">minutes</T></V></V>
      <Tap id="v10-open" label="Look at the week’s food, one minute" onPress={() => go('paint')} s="bg:tint r28 px20 py18 g8">
        <V s="row center between g12"><T r="head" style={{ flexShrink: 1 }}>And the week’s food?</T><Ico n="chevron-right" /></V>
        <T>From memory, about a minute. You haven’t had to note a thing.</T>
      </Tap>
      <V s="g2"><T r="strong">Next up</T><T c="soft">Monday, Upper body, 35 minutes</T></V>
      <Link id="v10-nextweek" label="See a week with one change in it" icon="chevron-right" onPress={() => kept.change({ view: 'next', field: better, change: 'yogurt', last: true })} />
    </V>
  );
}

/** Three meals across seven days. Drag across with a brush, or tap; amounts are shown by height, never by colour alone. */
function Band({ row, meal, onPaint, tall, ghost }: { row: readonly Brush[]; meal: Meal; onPaint?: (day: number) => void; tall: number; ghost?: boolean }) {
  const { c } = useLook(), wide = useRef(1), paint = useRef(onPaint); paint.current = onPaint;
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderGrant: (e) => paint.current?.(Math.floor((e.nativeEvent.locationX / wide.current) * 7)), onPanResponderMove: (e, g) => { const from = g.x0 - left.current; paint.current?.(Math.floor(((from + g.dx) / wide.current) * 7)); }, onPanResponderTerminationRequest: () => false,
  })).current, left = useRef(0), host = useRef<View>(null);
  const measure = (e: LayoutChangeEvent) => { wide.current = e.nativeEvent.layout.width || 1; host.current?.measureInWindow((x) => { left.current = x; }); };
  return (
    <View ref={host} testID={`v10-band-${meal}`} onLayout={measure} {...(onPaint ? pan.panHandlers : null)} style={[box(c, 'row bg:quiet r18 hide'), { height: tall, touchAction: 'none' } as object]}>
      {row.map((b, i) => { const high = MEANS[b].high * tall, before = row[i - 1], after = row[i + 1], round = 14; return (
        <View key={i} pointerEvents="none" accessible accessibilityLabel={`${DAY[i]}, ${meal}: ${MEANS[b].name}`} style={box(c, 'f1 foot')}>
          {b === 'blank' ? <View style={box(c, 'center pb8')}><T r="small" c="soft">·</T></View>
            : <View style={[box(c, 'bg:main'), { height: high, borderTopLeftRadius: before && MEANS[before].high >= MEANS[b].high ? 0 : round, borderTopRightRadius: after && MEANS[after].high >= MEANS[b].high ? 0 : round }]} />}
          {ghost && b === 'little' ? <View style={[box(c, 'abs left0 right0 bg:mark'), { bottom: high, height: (MEANS.some.high - MEANS.little.high) * tall }]} /> : null}
        </View>
      ); })}
    </View>
  );
}
const Days = () => <V s="row">{DAY.map((d, i) => <V key={d} s="f1 center g2"><T r="small" c={TRAIN.includes(i) ? 'ink' : 'soft'} center>{d.charAt(0)}</T>{TRAIN.includes(i) ? <V s="w18 h3 r2 bg:main" /> : <V s="h3" />}</V>)}</V>;

function Paint({ kept }: { kept: Kept<State> }) {
  const { short } = useLook(), { now, change, go } = kept, { field, brush } = now, latest = useRef(field), brushNow = useRef(brush); latest.current = field; brushNow.current = brush;
  const paint = (meal: Meal, day: number) => { if (day < 0 || day > 6 || latest.current[meal][day] === brushNow.current) return; const row = [...latest.current[meal]]; row[day] = brushNow.current; latest.current = { ...latest.current, [meal]: row }; change({ field: latest.current }); };
  const fill = (meal: Meal) => change({ field: { ...field, [meal]: Array<Brush>(7).fill(brush) } }, { at: 'paint', text: `${cap(meal)}, all week` }), known = MEALS3.reduce((n, m) => n + field[m].filter((b) => b !== 'blank').length, 0);
  return (
    <V s={`px22 pt18 pb20 ${short ? 'g10' : 'g16'}`}>
      <Head back="Progress" onBack={() => go('home')} choices={() => go('choices')} title="Protein, roughly?" />
      <V s="g8">
        <V s="row wrap g8" >{BRUSHES.map((b) => <Chip key={b} id={`v10-brush-${b}`} role="radio" on={brush === b} label={MEANS[b].name} onPress={() => change({ brush: b })} />)}</V>
        <T r="small" c="soft">{`${MEANS[brush].name}: ${MEANS[brush].like}`}</T>
      </V>
      {MEALS3.map((m) => <V key={m} s="g2"><V s="row center between"><T r="strong">{cap(m)}</T><Tap id={`v10-all-${m}`} label={`${MEANS[brush].name} for ${m} all week`} onPress={() => fill(m)} s="mid px6"><T r="smallStrong" c="main">Same all week</T></Tap></V><Band row={field[m]} meal={m} onPaint={(d) => paint(m, d)} tall={short ? 52 : 72} /></V>)}
      <Days />
      <V s="row wrap center between g8"><T r="small" c="soft">{known ? 'Lines mark training days' : 'Pick an amount, then drag across the days'}</T><Did at="paint" /></V>
      <Button id="v10-read" label={known ? 'What does that come to?' : 'I don’t remember any of it'} tone={known ? 'main' : 'quiet'} onPress={() => go('read')} />
    </V>
  );
}

type Fix = Readonly<{ id: string; name: string; range: Range }>;
const fixOf = (id: string, name: string, item: Item): Fix => ({ id, name, range: guess(item) });
/** Three small additions for whichever meal has the least, from the same food table as every other guess. */
const FIXES: Readonly<Record<Meal, readonly Fix[]>> = {
  breakfast: [fixOf('yogurt', 'Greek yogurt, a small pot', { food: 'greek', n: 1 }), fixOf('egg', 'Two eggs', { food: 'egg', n: 2 }), fixOf('milk', 'A glass of milk', { food: 'milk', n: 1 })],
  lunch: [fixOf('tuna', 'Half a can of tuna', { food: 'tuna', n: 0.5 }), fixOf('beans', 'Beans in the salad', { food: 'beans', n: 1 }), fixOf('cheese', 'A slice of cheese', { food: 'cheese', n: 1 })],
  dinner: [fixOf('salmon', 'Salmon, a small fillet', { food: 'salmon', n: 1 }), fixOf('tofu', 'Firm tofu, half a cup', { food: 'tofu', n: 1 }), fixOf('lentils', 'Lentils, half a bowl', { food: 'lentils', n: 0.5 })],
};
/** One answer: the meal with the least, and three ways to change only that. */
function Read({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept, lead = now.prefs.lead, rows = MEALS3.flatMap((m) => { const r = usual(now.field[m]); return r ? [{ m, r }] : []; }), low = [...rows].sort((a, b) => middle(a.r) - middle(b.r))[0], fixes = low ? FIXES[low.m] : [], pick = fixes.find((f) => f.id === now.change);
  if (!rows.length) return (
    <V s="px22 pt18 pb24 g18"><Head choices={() => go('choices')} back="The week" onBack={() => go('paint')} title="Nothing to add up" /><T>That’s an honest answer. There’s no catching up to do, and next Sunday starts clean.</T><T c="soft">If one meal is easier to remember, breakfast alone is enough.</T><Button id="v10-tryone" tone="quiet" label="Just do breakfast" onPress={() => change({ view: 'paint', brush: 'little' })} /><Link id="v10-leave" label="Leave it this week" onPress={() => go('home')} /></V>
  );
  const day = add(...rows.map((x) => x.r)), most = Math.max(...rows.map((x) => x.r[1])) + 4;
  return (
    <V s="px22 pt18 pb24 g18">
      <Head back="The week" onBack={() => go('paint')} choices={() => go('choices')} />
      <V s="g2"><T r={lead === 'grams' ? 'big' : 'title'}>{lead1(day, lead)}</T><T c="soft">{`protein on a usual day, ${rows.length === 3 ? 'from memory' : `counting only ${rows.map((x) => x.m).join(' and ')}`}`}</T></V>
      <V s="g12">{rows.map(({ m, r }) => <V key={m} s="g4"><V s="row between"><T r={m === low.m ? 'strong' : 'body'}>{cap(m)}</T><T r="strong">{lead1(r, lead)}</T></V>
        <V s="h14 r7 bg:quiet hide">{m === low.m && pick ? <V s="abs h14 r7 bg:mark" style={{ width: `${((r[1] + pick.range[1]) / most) * 100}%` }} /> : null}<V s="abs h14 r7 bg:main" style={{ width: `${(middle(r) / most) * 100}%` }} /></V></V>)}</V>
      <V s="g8"><T r="head">{`One change, at ${low.m}`}</T><T c="soft">It has the least, so it has the most room. Pick one, or none.</T>
        <V s="g8">{fixes.map((f) => { const on = now.change === f.id; return <Tap key={f.id} id={`v10-fix-${f.id}`} label={`${f.name}, ${say(f.range, lead)}`} role="radio" on={on} onPress={() => change({ change: on ? null : f.id }, { at: 'fix', text: on ? 'No change this week' : 'Yours for the week' })} s={`row wrap center between gx10 px16 py12 r22 ${on ? 'bg:tint' : 'bg:quiet'}`}><T r="strong">{f.name}</T><T r="smallStrong" c="main">{lead === 'grams' ? `+ ${grams(f.range)}` : cap(say(f.range, lead, false))}</T></Tap>; })}</V>
        <Did at="fix" />
      </V>
      <Button id="v10-finish" label={pick ? 'See you next Sunday' : 'Leave it as it is'} onPress={() => go('home')} />
    </V>
  );
}
/** The Sunday after: last week behind this one, and the change described, not graded. */
function Next({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept, lead = now.prefs.lead, before = usual(lastWeek.breakfast)!, after = usual(now.field.breakfast)!;
  return (
    <V s="px22 pt18 pb24 g18">
      <Head choices={() => go('choices')} back="Progress" onBack={() => go('home')} title="Breakfast changed." />
      <T>{`You tried yogurt on most mornings. Breakfast went from ${lead === 'words' ? 'a little protein to some' : `${lead1(before, lead)} to ${lead1(after, lead)}`}.`}</T>
      <V s="g6"><T r="small" c="soft">The week before</T><Band row={lastWeek.breakfast} meal="breakfast" tall={56} /></V>
      <V s="g6"><T r="small" c="soft">This week</T><Band row={now.field.breakfast} meal="breakfast" tall={56} /><Days /></V>
      <V s="g8"><T r="strong">Keep going with it?</T><V s="row wrap g8"><Chip id="v10-keep" label="Keep it" onPress={() => change({}, { at: 'next', text: 'Same again this week' })} /><Chip id="v10-lunch" label="Try lunch next" onPress={() => change({}, { at: 'next', text: 'Lunch, this week' })} /><Chip id="v10-stop" label="Stop here" onPress={() => change({}, { at: 'next', text: 'Stopped. No more Sundays' })} /></V><Did at="next" /></V>
      <T r="small" c="soft">From memory, so it’s a rough picture. It’s only for you.</T>
    </V>
  );
}
