// 4. Sorted at the shop. If the protein is in the house, dinner looks after itself, so this take fills the week at the store and
// never asks what you ate. The week is one stack fourteen meals tall; each thing you buy takes up the meals it covers, and the
// space left over is the week still open. Learned from storage bars on phones, where you see at a glance what fills the room.
import { Animated } from 'react-native';
import type { ReactNode } from 'react';
import { Button, Chip, Did, Frame, Head, Ico, Link, Rise, Side, Steps, T, Tap, useGlide, useKept, useLook, V, type Kept } from './kit';
import { cap, covers, say, STAPLES, START_PREFS, TRAINING, type Base, type Staple } from './model';
import { box } from './tokens';
import type { TakeProps } from '.';

type State = Base & Readonly<{ people: number; basket: Readonly<Record<string, number>>; swaps: Readonly<Record<string, string>>; got: readonly string[]; gone: readonly string[] }>;
const MEALS_WEEK = 14;
const LAST: Readonly<Record<string, number>> = { eggs: 1, chicken: 1, lentils: 1, salmon: 1 };
const of = (id: string) => STAPLES.find((s) => s.id === id)!;
const nameOf = (s: State, id: string) => s.swaps[id] ?? of(id).name;
const mealsOf = (s: State, id: string) => covers(of(id), s.people) * s.basket[id];
const covered = (s: State) => Object.keys(s.basket).reduce((n, id) => n + mealsOf(s, id), 0);

function launch(start: string | null): State {
  const base: State = { prefs: { ...START_PREFS, lead: 'palms', aim: null }, view: 'plan', open: null, people: 1, basket: {}, swaps: {}, got: [], gone: [] };
  const full = { eggs: 1, lentils: 1, salmon: 1, tuna: 1 };
  switch (start) {
    case 'empty': return { ...base, view: 'home' };
    case 'basket': return { ...base, view: 'home', basket: { eggs: 1, lentils: 1, salmon: 1 } };
    case 'two': return { ...base, view: 'home', people: 2, basket: full, open: 'lentils' };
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
  const { big } = useLook(), { now, change, go } = kept, days = [['Mon', 'Upper body', true], ['Thu', TRAINING.today, false], ['Sat', 'Full body', false]] as const, started = Object.keys(now.basket).length > 0;
  return (
    <V s="px22 pt18 pb20 g24">
      <Head note="Plan" title={'Your week,\nyour pace.'} choices={() => go('choices')} />
      <V s="g12">{days.map(([day, what, done]) => <V key={day} s={big ? 'g2' : 'row center g14'}><V s={big ? '' : 'w44'}><T r="strong">{day}</T></V><V s={big ? '' : 'f1'}><T>{what}</T></V>{done ? <V s="row center g4"><Ico n="check" px={18} /><T r="small" c="soft">Done</T></V> : <T r="small" c="soft">{day === 'Thu' ? `Today, ${TRAINING.at}` : '9:00 AM'}</T>}</V>)}</V>
      <V s="bg:tint r28 px20 py18 g12">
        <V s="g4"><T r="head">Food for the week</T><T>{started ? `${cap(plural(covered(now)))} sorted so far.` : 'Pick a few things with protein at the store. After that, food needs nothing from you.'}</T></V>
        <Button id="v4-open" label={started ? 'Back to the basket' : 'Fill the week'} onPress={() => go('home')} />
        {started ? null : <V s="g4"><T r="small" c="soft">Last week: eggs, chicken thighs, lentils and salmon</T><Link id="v4-last" icon="repeat" label="Buy the same again" onPress={() => change({ basket: LAST, view: 'home' }, { at: 'stack', text: 'Last week’s shop' })} /></V>}
      </V>
      {started ? <Link id="v4-house" label="What’s still in the house" icon="chevron-right" onPress={() => go('house')} /> : null}
    </V>
  );
}

/** One thing in the stack, as tall as the meals it covers. Opening it grows it in place. */
function Block({ meals, unit, open, tone, children }: { meals: number; unit: number; open?: boolean; tone: string; children: ReactNode }) {
  const { c, scale } = useLook(), at = useGlide(Math.max(meals * unit, meals ? 26 + 28 * scale : 0));
  return <Animated.View style={[box(c, `r20 hide ${tone}`), { minHeight: at }, open ? null : { height: at }]}>{children}</Animated.View>;
}

function Basket({ kept }: { kept: Kept<State> }) {
  const { short, scale } = useLook(), { now, change, go } = kept, { basket, open } = now, n = covered(now), left = Math.max(0, MEALS_WEEK - n), ids = Object.keys(basket), none = !ids.length, unit = Math.round((short ? 19 : 26) * Math.max(1, scale * 0.85));
  const put = (id: string, k: number) => { const next = { ...basket }; if (k > 0) next[id] = k; else delete next[id]; change({ basket: next, open: k > 0 && id in basket ? id : null }, { at: 'stack', text: k <= 0 ? `${nameOf(now, id)} out` : k > (basket[id] ?? 0) ? `${nameOf(now, id)} in` : 'One fewer' }); };
  return (
    <V s={`px22 pt18 pb20 ${short ? 'g10' : 'g14'}`}>
      <Head back="Plan" onBack={() => go('plan')} choices={() => go('choices')} title={none ? 'An open week' : left ? `${n} of 14 sorted` : 'That’s the week sorted'} />
      <V s="row wrap center g8"><T c="soft">Cooking for</T>{[1, 2, 4].map((p) => <Chip key={p} id={`v4-for-${p}`} role="radio" on={now.people === p} label={['', 'Me', 'Two', '', 'Four'][p]} onPress={() => change({ people: p })} />)}</V>
      <V s="g4">
        {left ? <Block meals={left} unit={unit} tone="bg:quiet"><V s="f1 px18 mid"><T c="soft">{none ? 'Seven lunches and seven dinners. Add something below and see how far it goes.' : left < 3 ? `${cap(plural(left))} open` : `${cap(plural(left))} still open. Leftovers and eating out count too.`}</T></V></Block> : <T r="small" c="soft">{n > MEALS_WEEK ? `And ${plural(n - MEALS_WEEK)} spare for next week or the freezer.` : 'Nothing left to think about.'}</T>}
        {ids.map((id, i) => { const on = open === id, m = mealsOf(now, id), tall = m * unit > 30 + 54 * scale; return (
          <Block key={id} meals={m} unit={unit} open={on} tone={i % 2 ? 'bg:tint' : 'bg:line'}>
            <Tap id={`v4-${id}`} label={`${nameOf(now, id)}, ${plural(m)}. Change`} onPress={() => change({ open: on ? null : id })} s={`row between g12 px18 py12 ${on ? '' : 'grow'} ${tall ? 'start' : 'center'}`}>
              <V s="shrink"><T r={tall ? 'head' : 'strong'}>{nameOf(now, id)}</T>{tall || on ? <T r="small" c="soft">{`${basket[id] > 1 ? `${basket[id]} × ` : ''}${of(id).pack}`}</T> : null}</V><T r="strong" c="main">{plural(m)}</T>
            </Tap>
            {on ? <Rise s="row wrap center between g8 px14 pb12"><Steps id={`v4-${id}-n`} what={of(id).name} tone="bg:card" value={String(basket[id])} onLess={() => put(id, basket[id] - 1)} onMore={() => put(id, basket[id] + 1)} more={basket[id] < 4} /><Link mid id={`v4-${id}-off`} label="Take it out" onPress={() => put(id, 0)} /></Rise> : null}
          </Block>
        ); })}
      </V>
      <Did at="stack" />
      <Side gap="g8">{STAPLES.filter((s) => !basket[s.id]).map((s) => <Chip key={s.id} id={`v4-add-${s.id}`} icon="plus" label={`${s.name}, ${covers(s, now.people)} ${covers(s, now.people) === 1 ? 'meal' : 'meals'}`} hint={`Add ${s.name}, ${plural(covers(s, now.people))}`} onPress={() => put(s.id, 1)} />)}</Side>
      {none ? <Link id="v4-same" icon="repeat" label="Same as last week" onPress={() => change({ basket: LAST }, { at: 'stack', text: 'Last week’s shop' })} /> : <Button id="v4-list" label="Take the list" onPress={() => go('list')} />}
      <T r="small" c="soft">{`A meal here means ${now.prefs.lead === 'grams' ? 'around 22 g of protein' : now.prefs.lead === 'palms' ? 'about a palm of protein' : 'plenty of protein'} for each of you.`}</T>
    </V>
  );
}
const numberWord = (n: number) => ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen'][n] ?? String(n);
const plural = (n: number) => `${numberWord(n)} ${n === 1 ? 'meal' : 'meals'}`;

/** In the store: big lines in the order of the aisles. If something is out, the swap opens right there. */
function List({ kept }: { kept: Kept<State> }) {
  const { short } = useLook(), { now, change, go } = kept, items = Object.keys(now.basket).map(of), aisles = [...new Set(items.map((s) => s.aisle))], all = items.length > 0 && items.every((s) => now.got.includes(s.id));
  const row = (s: Staple) => { const got = now.got.includes(s.id), open = now.open === s.id; return (
    <V key={s.id} s="g6">
      <V s="row center g6">
        <Tap id={`v4-got-${s.id}`} label={`${nameOf(now, s.id)}, ${s.pack}`} role="checkbox" on={got} onPress={() => change({ got: got ? now.got.filter((x) => x !== s.id) : [...now.got, s.id], open: null })} s="row center g14 f1 py6">
          <V s={`w30 h30 r15 center mid ${got ? 'bg:main' : 'bd2:edge'}`}>{got ? <Ico n="check" c="onMain" px={18} /> : null}</V>
          <V s="f1"><T r="head" c={got ? 'soft' : 'ink'}>{nameOf(now, s.id)}</T><T r="small" c="soft">{`${now.basket[s.id] > 1 ? `${now.basket[s.id]} × ` : ''}${s.pack}`}</T></V>
        </Tap>
        {got ? null : <Tap id={`v4-out-${s.id}`} label={`They’re out of ${nameOf(now, s.id)}`} onPress={() => change({ open: open ? null : s.id })} s="px12 mid"><T r="smallStrong" c="main">{open ? 'Close' : 'None left'}</T></Tap>}
      </V>
      {open ? <Rise s="bg:quiet r24 px16 py14 g10 ml44"><T>Same job in the kitchen:</T><V s="row wrap g8">{s.also.map((x) => <Chip key={x} id={`v4-swap-${x.split(' ').slice(-1)[0].toLowerCase()}`} label={x} onPress={() => change({ swaps: { ...now.swaps, [s.id]: x }, open: null }, { at: `swap-${s.id}`, text: `${x} instead` })} />)}<Chip id="v4-without" label="Do without" onPress={() => { const next = { ...now.basket }; delete next[s.id]; change({ basket: next, open: null }, { at: 'list', text: `${s.name} off the list` }); }} /></V></Rise> : null}
      <V s="ml44"><Did at={`swap-${s.id}`} /></V>
    </V>
  ); };
  return (
    <V s={`px22 pt18 pb20 ${short ? 'g12' : 'g20'}`}>
      <Head title="At the store" back="Basket" onBack={() => go('home')} choices={() => go('choices')} />
      <Did at="list" />
      {items.length ? aisles.map((a) => <V key={a} s="g8"><T r="smallStrong" c="soft">{a}</T>{items.filter((s) => s.aisle === a).map(row)}</V>) : <T c="soft">Nothing on the list. That’s allowed.</T>}
      {all ? <Rise s="g10"><T>{`That’s ${plural(covered(now))} sorted. Nothing to note until the next shop.`}</T><Button id="v4-done" label="Done" onPress={() => change({ view: 'house', open: null })} /></Rise> : null}
    </V>
  );
}

const DINNERS: readonly (readonly [string, readonly string[]])[] = [['Lentil soup, with an egg on top', ['lentils', 'eggs']], ['Salmon and potatoes', ['salmon']], ['Chicken thighs, rice and greens', ['chicken']], ['Tuna on toast, with tomatoes', ['tuna']], ['Omelette and greens', ['eggs']], ['Tofu noodles', ['tofu']], ['Black bean chili', ['beans']]];
const KEEPS = { soon: 'Better in the next day or two', week: 'Fine all week', long: 'Keeps' } as const;
/** Midweek: what is probably left, and a dinner from it. Nothing here is asked for, only offered. */
function House({ kept }: { kept: Kept<State> }) {
  const { short } = useLook(), { now, change, go } = kept, here = Object.keys(now.basket).filter((id) => !now.gone.includes(id)), can = DINNERS.filter(([, need]) => need.every((id) => here.includes(id) && !now.swaps[id])).slice(0, 2);
  return (
    <V s="px22 pt18 pb20 g18">
      <Head note="Thursday" back="Plan" onBack={() => go('plan')} choices={() => go('choices')} title={here.length ? 'Probably still in the house' : 'Time for a shop'} />
      {can.length ? <V s="g6"><T c="soft">{`Tonight, after ${TRAINING.today.toLowerCase()}, could be`}</T>{can.map(([d]) => <T key={d} r="head">{d}</T>)}<T r="small" c="soft">{`${cap(say([20, 26], now.prefs.lead))} each. Or something else entirely.`}</T></V> : null}
      {here.length ? <V s="g4">{here.map((id, i) => { const on = now.open === id; return (
        <Block key={id} meals={Math.max(2, mealsOf(now, id) - 1)} unit={short ? 22 : 28} open={on} tone={i % 2 ? 'bg:tint' : 'bg:line'}>
          <Tap id={`v4-here-${id}`} label={`${nameOf(now, id)}. Open`} onPress={() => change({ open: on ? null : id })} s={`row center between g12 px18 py12 ${on ? '' : 'grow'}`}><V s="shrink"><T r="strong">{nameOf(now, id)}</T>{of(id).keeps === 'long' && !on ? null : <T r="small" c="soft">{KEEPS[of(id).keeps]}</T>}</V><Ico n={on ? 'chevron-up' : 'chevron-down'} c="soft" px={18} /></Tap>
          {on ? <Rise s="px14 pb12 row"><Chip id={`v4-gone-${id}`} label="It’s used up" onPress={() => change({ gone: [...now.gone, id], open: null }, { at: 'house', text: `${nameOf(now, id)} used up` })} /></Rise> : null}
        </Block>
      ); })}</V> : <T c="soft">All used up, by the look of it.</T>}
      <Did at="house" />
      <Button id="v4-next" tone={here.length ? 'quiet' : 'main'} label="Start next week’s list" onPress={() => change({ view: 'home', basket: {}, got: [], gone: [], swaps: {}, open: null }, { at: 'stack', text: 'A new week' })} />
      <V s="row center g8"><Ico n="lock" c="soft" px={18} /><T r="small" c="soft">Only you can see this list.</T></V>
    </V>
  );
}
