// 4. Sorted at the shop. If the protein is in the house, dinner looks after itself, so this take plans the week's basket and
// never asks what you ate. It counts meals, not grams. Learned from grocery lists and meal-kit week pickers.
import { Button, Chip, Did, Frame, Head, Ico, Link, Rise, Round, Side, Steps, T, Tap, useGlide, useKept, V, type Kept } from './kit';
import { Animated } from 'react-native';
import { useLook } from './kit';
import { box } from './tokens';
import { cap, covers, say, STAPLES, START_PREFS, TRAINING, type Base, type Staple } from './model';
import type { TakeProps } from '.';

type State = Base & Readonly<{ people: number; basket: Readonly<Record<string, number>>; swaps: Readonly<Record<string, string>>; got: readonly string[]; gone: readonly string[] }>;
const MEALS_WEEK = 14;
const LAST: Readonly<Record<string, number>> = { eggs: 1, chicken: 1, lentils: 1, tuna: 1 };
const of = (id: string) => STAPLES.find((s) => s.id === id)!;
const nameOf = (s: State, id: string) => s.swaps[id] ?? of(id).name;
const covered = (s: State) => Object.entries(s.basket).reduce((n, [id, k]) => n + covers(of(id), s.people) * k, 0);

function launch(start: string | null): State {
  const base: State = { prefs: { ...START_PREFS, lead: 'palms', aim: null }, view: 'plan', open: null, people: 1, basket: { eggs: 1, lentils: 1 }, swaps: {}, got: [], gone: [] };
  const full = { eggs: 1, lentils: 1, salmon: 1, tuna: 1 };
  switch (start) {
    case 'basket': return { ...base, view: 'home' };
    case 'empty': return { ...base, view: 'home', basket: {} };
    case 'list': return { ...base, view: 'list', basket: full };
    case 'out': return { ...base, view: 'list', basket: full, got: ['eggs'], open: 'salmon' };
    case 'midweek': return { ...base, view: 'house', basket: full, got: Object.keys(full), gone: ['salmon'] };
    case 'choices': return { ...base, view: 'choices' };
    default: return base;
  }
}

export function Shop({ start }: TakeProps) {
  const kept = useKept<State>(() => launch(start)), { now } = kept;
  return (
    <Frame kept={kept} home="plan" homeView="plan" place="Food is a shopping list on Plan. Nobody asks what you ate.">
      {now.view === 'plan' ? <Week kept={kept} /> : now.view === 'list' ? <List kept={kept} /> : now.view === 'house' ? <House kept={kept} /> : <Basket kept={kept} />}
    </Frame>
  );
}

function Week({ kept }: { kept: Kept<State> }) {
  const { go } = kept, days = [['Mon', 'Upper body', true], ['Thu', TRAINING.today, false], ['Sat', 'Full body', false]] as const;
  return (
    <V s="px22 pt18 pb20 g24">
      <T r="title">{'Your week,\nyour pace.'}</T>
      <V s="g12">{days.map(([day, what, done]) => <V key={day} s="row center g14"><V s="w44"><T r="strong">{day}</T></V><V s="f1"><T>{what}</T></V>{done ? <V s="row center g4"><Ico n="check" px={18} /><T r="small" c="soft">Done</T></V> : <T r="small" c="soft">{day === 'Thu' ? `Today, ${TRAINING.at}` : '9:00 AM'}</T>}</V>)}</V>
      <Tap id="v4-open" label="Plan the week’s protein shop" onPress={() => go('home')} s="bg:tint r28 px20 py18 g6">
        <V s="row center between g12"><T r="head" style={{ flexShrink: 1 }}>Shop for the week</T><Ico n="chevron-right" /></V>
        <T>Pick a few things with protein on the way to the store. After that, food needs nothing from you.</T>
      </Tap>
      <Link id="v4-house" label="What’s still in the house" icon="chevron-right" onPress={() => go('house')} />
    </V>
  );
}

/** Seven lunches and seven dinners as one line that fills up. */
function Filled({ n }: { n: number }) {
  const { c } = useLook(), at = useGlide(Math.min(1, n / MEALS_WEEK));
  return <V s="h14 r7 bg:quiet hide"><Animated.View style={[box(c, 'h14 r7 bg:main'), { width: at.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></V>;
}

function Basket({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept, n = covered(now), { basket } = now, put = (id: string, k: number) => { const next = { ...basket }; if (k > 0) next[id] = k; else delete next[id]; change({ basket: next }, { at: id, text: k > (basket[id] ?? 0) ? `${of(id).name} in` : k ? 'One fewer' : `${of(id).name} out` }); };
  const left = STAPLES.filter((s) => !basket[s.id]), none = Object.keys(basket).length === 0;
  return (
    <V s="px22 pt18 pb20 g18">
      <Head back="Plan" onBack={() => go('plan')} choices={() => go('choices')} title={none ? 'Nothing in the basket yet' : n >= MEALS_WEEK ? 'That’s the week sorted' : `${cap(numberWord(n))} of 14 meals sorted`} />
      <V s="g8"><Filled n={n} /><T r="small" c="soft">{`Seven lunches, seven dinners. A meal here has ${now.prefs.lead === 'grams' ? 'around 20 to 25 g of protein' : now.prefs.lead === 'palms' ? 'about a palm of protein' : 'plenty of protein'} for each of you.`}</T></V>
      <V s="row wrap center g8"><T r="strong">Cooking for</T>{[1, 2, 4].map((p) => <Chip key={p} id={`v4-for-${p}`} role="radio" on={now.people === p} label={['', 'Me', 'Two', '', 'Four'][p]} onPress={() => change({ people: p })} />)}</V>
      {none ? <V s="bg:quiet r24 px18 py14 g8"><T>Last week was eggs, chicken thighs, lentils and tuna.</T><V s="row"><Chip id="v4-last" icon="repeat" label="Same as last week" onPress={() => change({ basket: LAST }, { at: 'eggs', text: 'Last week’s list' })} /></V></V> : null}
      <V s="g14">{Object.entries(basket).map(([id, k]) => (
        <Rise key={id} s="g2">
          <V s="row wrap center between g8"><V s="shrink"><T r="strong">{nameOf(now, id)}</T><T r="small" c="soft">{`${cap(of(id).pack)} · ${plural(covers(of(id), now.people) * k)}`}</T></V>
            <Steps id={`v4-${id}`} what={of(id).name} value={String(k)} onLess={() => put(id, k - 1)} onMore={() => put(id, k + 1)} more={k < 4} /></V>
          <Did at={id} />
        </Rise>
      ))}</V>
      {left.length ? <V s="g10"><T r="strong">{none ? 'Or start with' : 'Add'}</T><Side>{left.map((s) => <Chip key={s.id} id={`v4-add-${s.id}`} icon="plus" label={`${s.name}, ${plural(covers(s, now.people))}`} onPress={() => put(s.id, 1)} />)}</Side></V> : null}
      {none ? null : <Button id="v4-list" label="Take the list" onPress={() => go('list')} />}
    </V>
  );
}
const numberWord = (n: number) => ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen'][n] ?? String(n);
const plural = (n: number) => `${n} ${n === 1 ? 'meal' : 'meals'}`;

/** In the store: big lines in the order of the aisles. If something is out, the swap opens right there. */
function List({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept, items = Object.keys(now.basket).map(of), aisles = [...new Set(items.map((s) => s.aisle))], all = items.every((s) => now.got.includes(s.id));
  const row = (s: Staple) => { const got = now.got.includes(s.id), open = now.open === s.id; return (
    <V key={s.id} s="g6">
      <V s="row center g6">
        <Tap id={`v4-got-${s.id}`} label={`${nameOf(now, s.id)}, ${s.pack}`} role="checkbox" on={got} onPress={() => change({ got: got ? now.got.filter((x) => x !== s.id) : [...now.got, s.id], open: null })} s="row center g14 f1 py6">
          <V s={`w30 h30 r15 center mid ${got ? 'bg:main' : 'bd2:edge'}`}>{got ? <Ico n="check" c="onMain" px={18} /> : null}</V>
          <V s="f1"><T r="head" c={got ? 'soft' : 'ink'}>{nameOf(now, s.id)}</T><T r="small" c="soft">{`${now.basket[s.id] > 1 ? `${now.basket[s.id]} of ` : ''}${s.pack}`}</T></V>
        </Tap>
        {got ? null : <Tap id={`v4-out-${s.id}`} label={`They’re out of ${nameOf(now, s.id)}`} onPress={() => change({ open: open ? null : s.id })} s="px12 mid"><T r="smallStrong" c="main">{open ? 'Close' : 'None left'}</T></Tap>}
      </V>
      {open ? <Rise s="bg:quiet r24 px16 py14 g10 ml44"><T>Same job in the kitchen:</T><V s="row wrap g8">{s.also.map((x) => <Chip key={x} id={`v4-swap-${x.split(' ').slice(-1)[0].toLowerCase()}`} label={x} onPress={() => change({ swaps: { ...now.swaps, [s.id]: x }, open: null }, { at: `swap-${s.id}`, text: `${x} instead` })} />)}<Chip id="v4-without" label="Do without" onPress={() => { const next = { ...now.basket }; delete next[s.id]; change({ basket: next, open: null }, { at: 'list', text: `${s.name} off the list` }); }} /></V></Rise> : null}
      <V s="ml44"><Did at={`swap-${s.id}`} /></V>
    </V>
  ); };
  return (
    <V s="px22 pt18 pb20 g20">
      <Head title="At the store" back="Basket" onBack={() => go('home')} />
      <Did at="list" />
      {aisles.map((a) => <V key={a} s="g8"><T r="smallStrong" c="soft">{a}</T>{items.filter((s) => s.aisle === a).map(row)}</V>)}
      {all ? <Rise s="g10"><T>That’s {plural(covered(now))} sorted. Nothing to note until the next shop.</T><Button id="v4-done" label="Done" onPress={() => change({ view: 'house', open: null })} /></Rise> : null}
    </V>
  );
}

/** Midweek: what is probably left, and a dinner from it. Nothing here is asked for, only offered. */
function House({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept, stock = Object.keys(now.basket), here = stock.filter((id) => !now.gone.includes(id));
  const dinners: readonly (readonly [string, readonly string[]])[] = [['Lentil soup, with an egg on top', ['lentils', 'eggs']], ['Tuna and beans on toast', ['tuna']], ['Omelette and greens', ['eggs']], ['Chicken thighs, rice, whatever’s green', ['chicken']], ['Salmon and potatoes', ['salmon']]];
  const can = dinners.filter(([, need]) => need.every((id) => here.includes(id))).slice(0, 2);
  return (
    <V s="px22 pt18 pb20 g20">
      <Head note="Thursday" back="Plan" onBack={() => go('plan')} choices={() => go('choices')} title="Probably still in the house" />
      {here.length ? <V s="g8">{here.map((id) => <V key={id} s="row center between g10"><V s="shrink"><T r="strong">{nameOf(now, id)}</T><T r="small" c="soft">{{ soon: 'Better soon', week: 'Fine this week', long: 'Keeps' }[of(id).keeps]}</T></V><Tap id={`v4-gone-${id}`} label={`${nameOf(now, id)} is used up`} onPress={() => change({ gone: [...now.gone, id] }, { at: 'house', text: `${nameOf(now, id)} used up` })} s="px14 mid r22 bg:quiet"><T r="smallStrong">Used up</T></Tap></V>)}</V> : <T c="soft">All used up, by the look of it. Time for a shop.</T>}
      <Did at="house" />
      {can.length ? <V s="bg:tint r28 px20 py18 g8"><T r="strong">{`Tonight, after ${TRAINING.today.toLowerCase()}, could be`}</T>{can.map(([d]) => <T key={d} r="head">{d}</T>)}<T r="small" c="soft">{cap(say([20, 26], now.prefs.lead))} each. Or something else entirely.</T></V> : null}
      <V s="row wrap g10"><Button id="v4-next" tone={here.length ? 'quiet' : 'main'} label="Start next week’s list" onPress={() => change({ view: 'home', basket: {}, got: [], gone: [], swaps: {} }, { at: 'house', text: 'New list' })} /></V>
      <V s="row g8"><Round id="v4-lock" icon="lock" label="Food is private" onPress={() => go('choices')} tone="bg:clear" /><V s="f1 mid"><T r="small" c="soft">Your list stays on your phone.</T></V></V>
    </V>
  );
}
