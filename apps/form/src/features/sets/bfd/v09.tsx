// 9. Snap now, sort later. Taking the picture is the whole entry. Guessing waits in a short pile you can go through when you
// have a minute, or never: a week of plain photos is already worth looking at. Learned from expense apps, where you
// photograph the receipt at the table and deal with it on the train.
import { useState } from 'react';
import { Button, Chip, Did, Field, Frame, Guess, Head, Ico, Link, Photo, Rise, Round, Side, T, Tap, useKept, useLook, V, type Kept } from './kit';
import { add, cap, FOODS, MEALS, say, START_PREFS, total, TRAINING, WEEK, type Base, type Item, type MealId, type Range } from './model';
import type { TakeProps } from '.';

type Shot = Readonly<{ id: string; of: MealId | 'blurred'; at: string; /** null is an unsorted photo; 'photo' is one kept as only a picture. */ items: readonly Item[] | 'photo' | null; words?: string }>;
type State = Base & Readonly<{ shots: readonly Shot[]; next: number }>;
const FIRST: readonly Shot[] = [{ id: 'a', of: 'eggs', at: '7:40', items: null }, { id: 'b', of: 'blurred', at: '10:15', items: null }, { id: 'c', of: 'chicken', at: '12:50', items: null }];
/** What the camera would be looking at next, in this sample. */
const LINED: readonly MealId[] = ['salmon', 'yogurt', 'lentil'];
const SEES: Record<MealId, string> = { eggs: 'scrambled eggs, toast', chicken: 'sliced chicken, cheese, salad', salmon: 'salmon, potato, peppers', yogurt: 'yogurt, blueberries', lentil: 'lentils, vegetables', oats: 'oatmeal, berries', peanut: 'peanut butter, bread', tuna: 'tuna, cheese, toast', pasta: 'spaghetti, meat sauce', tofu: 'tofu, broccoli, noodles' };

function launch(start: string | null): State {
  const base: State = { prefs: START_PREFS, view: 'home', open: null, shots: FIRST, next: 0 };
  switch (start) {
    case 'empty': return { ...base, shots: [] };
    case 'camera': return { ...base, view: 'camera' };
    case 'sort': return { ...base, view: 'sort' };
    case 'fix': return { ...base, view: 'sort', open: 'fix' };
    case 'blurred': return { ...base, view: 'sort', shots: FIRST.map((s) => (s.id === 'a' ? { ...s, items: MEALS.eggs.items } : s)) };
    case 'sorted': return { ...base, shots: FIRST.map((s) => ({ ...s, items: s.of === 'blurred' ? 'photo' : MEALS[s.of].items })) };
    case 'week': return { ...base, view: 'week' };
    case 'choices': return { ...base, view: 'choices' };
    default: return base;
  }
}
const known = (s: Shot): Range | null => (Array.isArray(s.items) ? total(s.items) : null);

export function Snap({ start }: TakeProps) {
  const kept = useKept<State>(() => launch(start)), { now } = kept;
  return (
    <Frame kept={kept} home="today" place="Food is a camera button on Today. Pictures count on their own." noTabs={now.view === 'camera' || now.view === 'sort'}>
      {now.view === 'camera' ? <Camera kept={kept} /> : now.view === 'sort' ? <Sort kept={kept} /> : now.view === 'week' ? <Week kept={kept} /> : <Home kept={kept} />}
    </Frame>
  );
}

function Home({ kept }: { kept: Kept<State> }) {
  const { short } = useLook(), { now, change, go } = kept, { shots } = now, waiting = shots.filter((s) => s.items === null), done = shots.flatMap((s) => { const r = known(s); return r ? [r] : []; }), last = shots[shots.length - 1], rest = shots.slice(0, -1).reverse();
  return (
    <V s="pb18 g14">
      <V s="px22 pt18"><Head note={`Thursday. ${TRAINING.today}, ${TRAINING.at}`} choices={() => go('choices')} title={shots.length ? `${cap(['no', 'one', 'two', 'three', 'four', 'five'][shots.length] ?? String(shots.length))} ${shots.length === 1 ? 'picture' : 'pictures'} today` : 'No pictures today'} /></V>
      {last ? (
        <V s="g4">
          <Shown shot={last} kept={kept} tall={short ? 'h200' : 'h280'} />
          {rest.length ? <V s="row g4">{rest.slice(0, 3).map((s) => <V key={s.id} s="f1"><Shown shot={s} kept={kept} tall="h124" small /></V>)}</V> : null}
        </V>
      ) : <V s="px22"><V s="bg:quiet r28 px20 py24 g6"><T>A picture of a plate is a complete note. Take it and get on with eating.</T><T r="small" c="soft">Or don’t. Days without pictures just aren’t shown.</T></V></V>}
      <V s="px22 g12">
        <Did at="shots" />
        <V s="row center g12"><Button id="v9-camera" icon="circle-dot" label="Snap a meal" grow onPress={() => go('camera')} /></V>
        {waiting.length ? (
          <Tap id="v9-sort" label={`Sort ${waiting.length} pictures`} onPress={() => go('sort')} s="row center between g12 px18 py12 r24 bg:tint"><V s="f1"><T r="strong">{`Sort ${waiting.length === 1 ? 'this one' : `these ${waiting.length}`} when you like`}</T><T r="small" c="soft">About ten seconds each. They keep.</T></V><Ico n="chevron-right" /></Tap>
        ) : done.length ? <V s="g2"><T r="strong">{cap(say(add(...done), now.prefs.lead))}</T><T r="small" c="soft">{`From ${done.length} of ${shots.length} pictures, all guesses. Dinner’s still to come.`}</T></V> : null}
        <Link id="v9-week" label="The week in pictures" icon="chevron-right" onPress={() => go('week')} />
        {shots.length ? <Link id="v9-words" label="No camera handy? Use words" onPress={() => change({ view: 'camera', open: 'words' })} /> : null}
      </V>
    </V>
  );
}
/** One picture, edge to edge. Its guess appears only once it has been sorted. */
function Shown({ shot, kept, tall, small }: { shot: Shot; kept: Kept<State>; tall: string; small?: boolean }) {
  const { now, change } = kept, r = known(shot), open = now.open === shot.id;
  return (
    <Tap id={`v9-shot-${shot.id}`} label={`${shot.at}, ${shot.words ?? (shot.of === 'blurred' ? 'an unclear picture' : MEALS[shot.of].name)}${r ? `, ${say(r, now.prefs.lead)}` : ''}`} onPress={() => change({ open: open ? null : shot.id })}>
      {shot.words ? <V s={`${tall} bg:tint center mid px16`}><T r={small ? 'small' : 'lead'} center>{`“${shot.words}”`}</T></V> : <Photo of={shot.of} s={`full ${tall}`} />}
      <V s="abs left10 bottom10 row wrap g6 right10"><V s="bg:card r14 px10 py4"><T r="smallStrong">{open ? 'Remove?' : shot.at}</T></V>{r && !small ? <V s="bg:card r14 px10 py4"><T r="smallStrong" c="main">{cap(say(r, now.prefs.lead, false))}</T></V> : null}
        {open ? <Tap id="v9-remove" label="Remove this picture" onPress={() => change({ shots: now.shots.filter((s) => s.id !== shot.id), open: null }, { at: 'shots', text: 'Removed' })} s="bg:main r22 px14 mid"><T r="smallStrong" c="onMain">Remove</T></Tap> : null}</V>
    </Tap>
  );
}

/** Point, press, done. No guess is shown here, so nothing has to be judged before eating. */
function Camera({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept, [words, setWords] = useState(''), of = LINED[now.next % LINED.length];
  const keep = (shot: Omit<Shot, 'id' | 'at' | 'items'>) => change({ shots: [...now.shots, { ...shot, id: `n${now.next}`, at: '6:55', items: null }], next: now.next + 1, view: 'home', open: null }, { at: 'shots', text: shot.words ? 'Kept, as words' : 'Kept. Enjoy your meal' });
  return (
    <V s="grow px22 pt18 pb24 g16">
      <Head choices={() => go('choices')} back="Today" onBack={() => go('home')} />
      {now.open === 'words' ? <V s="g12"><T r="title">A few words will do</T><Field id="v9-field" label="Soup and bread at work" value={words} onChange={setWords} send="Keep these words" onSend={() => { if (words.trim()) keep({ of, words: words.trim() }); }} /><Link id="v9-tocamera" label="Use the camera" onPress={() => change({ open: null })} /></V> : (
        <>
          <Photo of={of} s="full r28 grow mh300" label={`The camera, pointed at ${MEALS[of].name.toLowerCase()}`} />
          <V s="center g10"><Tap id="v9-shutter" label="Take the picture" onPress={() => keep({ of })} s="w76 h76 r38 bd4:main center mid"><V s="w58 h58 r29 bg:main" /></Tap><T r="small" c="soft" center>Kept in Form, not in your photo library</T></V>
        </>
      )}
    </V>
  );
}

const OTHER: Readonly<Record<string, readonly string[]>> = { egg: ['tofu', 'cottage'], chicken: ['tofu', 'turkey', 'cod'], salmon: ['cod', 'chicken', 'tofu'], cheese: ['cottage', 'hummus'], greek: ['yogurt', 'cottage'], lentils: ['beans', 'chickpeas'] };
/** The pile. One picture at a time, its guess below it, everything changeable before anything is kept. */
function Sort({ kept }: { kept: Kept<State> }) {
  const { short } = useLook(), { now, change, go } = kept, lead = now.prefs.lead, pile = now.shots.filter((s) => s.items === null), shot = pile[0], sorted = now.shots.length - pile.length, [draft, setDraft] = useState<{ id: string; items: readonly Item[] } | null>(null), [words, setWords] = useState('');
  if (!shot) return (
    <V s="grow px22 pt18 pb24 g18"><Head choices={() => go('choices')} back="Today" onBack={() => go('home')} title="All sorted" /><Did at="sort" /><T>{`${cap(say(add(...now.shots.flatMap((s) => { const r = known(s); return r ? [r] : []; })), lead))} across the day so far, as a guess.`}</T><Button id="v9-back" label="Back to Today" onPress={() => go('home')} /></V>
  );
  const clear = shot.of !== 'blurred' && !shot.words, items = draft?.id === shot.id ? draft.items : clear ? MEALS[shot.of as MealId].items : [], fixing = now.open === 'fix', file = (next: Shot['items'], text: string) => { setWords(''); change({ shots: now.shots.map((s) => (s.id === shot.id ? { ...s, items: next } : s)), open: null }, { at: 'sort', text }); };
  const main = items.find((i) => FOODS[i.food].main), size = (by: number) => setDraft({ id: shot.id, items: MEALS[shot.of as MealId].items.map((i) => ({ ...i, food: items[MEALS[shot.of as MealId].items.indexOf(i)]?.food ?? i.food, n: i.n * by })) }), scale = clear && items[0] ? items[0].n / MEALS[shot.of as MealId].items[0].n : 1;
  return (
    <V s="grow pb20 g14">
      <V s="px22 pt18"><Head choices={() => go('choices')} back="Today" onBack={() => go('home')}><V s="row center between"><T r="small" c="soft">{`${sorted + 1} of ${now.shots.length}, ${shot.at}`}</T><Did at="sort" /></V></Head></V>
      {shot.words ? <V s="mx22 bg:tint r28 px20 py24"><T r="lead">{`“${shot.words}”`}</T></V> : <Photo of={shot.of} s={`full ${short ? 'h210' : 'h330'}`} />}
      <Rise key={shot.id} s="px22 g12">
        {clear ? (
          <>
            <V s="g2"><T r="head">{lead === 'words' ? cap(say(total(items), lead)) : cap(say(total(items), lead, false))}</T><T c="soft">{`Looks like ${items.map((i) => (i.food === main?.food && draft ? FOODS[i.food].name : null)).filter(Boolean).join(', ') || SEES[shot.of as MealId]}. Just a guess.`}</T></V>
            <V s="row wrap g8">{([['Small', 0.7], ['Medium', 1], ['Large', 1.4]] as const).map(([w, by]) => <Chip key={w} id={`v9-size-${w.toLowerCase()}`} role="radio" on={Math.abs(scale - by) < 0.05} label={w} onPress={() => size(by)} />)}</V>
            {fixing && main ? <Rise s="bg:quiet r24 px16 py14 g8"><T>{`Not ${FOODS[main.food].name}? Then it’s`}</T><V s="row wrap g8">{(OTHER[main.food] ?? ['chicken', 'tofu', 'beans']).map((f) => <Chip key={f} id={`v9-is-${f}`} label={cap(FOODS[f].name)} onPress={() => { setDraft({ id: shot.id, items: items.map((i) => (i === main ? { food: f, n: 1 } : i)) }); change({ open: null }); }} />)}</V></Rise> : null}
            <V s="row wrap center gx12 gy4"><Button id="v9-right" label="Keep this guess" onPress={() => file(items, 'Sorted')} />{fixing ? null : <Link mid id="v9-wrong" label="That’s not it" onPress={() => change({ open: 'fix' })} />}</V>
            <Link id="v9-photo" label="No guess, just the picture" onPress={() => file('photo', 'Kept as a picture')} />
          </>
        ) : (
          <>
            <V s="g2"><T r="head">{shot.words ? 'Your words are enough' : 'Too blurred to guess'}</T><T c="soft">{shot.words ? 'Keep them as they are, or pick what’s closest.' : 'I won’t make something up. Do you remember?'}</T></V>
            <Side gap="g8">{([['A latte', [{ food: 'milk', n: 1 }]], ['Peanut butter toast', MEALS.peanut.items], ['Yogurt', MEALS.yogurt.items], ['A bowl of soup', MEALS.lentil.items]] as const).map(([w, next]) => <Chip key={w} id={`v9-was-${w.split(' ').slice(-1)[0].toLowerCase()}`} label={w} onPress={() => file(next, `${w}, then`)} />)}</Side>
            <V s="row wrap center gx14"><Button id="v9-keep" tone="quiet" label={shot.words ? 'Keep the words' : 'Keep the picture anyway'} onPress={() => file('photo', 'Kept')} /><Link mid id="v9-bin" label="Remove it" onPress={() => change({ shots: now.shots.filter((s) => s.id !== shot.id) }, { at: 'sort', text: 'Removed' })} /></V>
          </>
        )}
      </Rise>
    </V>
  );
}

/** Seven days as they looked. The one sentence says only what anyone could see in the pictures. */
function Week({ kept }: { kept: Kept<State> }) {
  const { big } = useLook(), { now, go, change } = kept, days = [...WEEK].reverse().filter((d) => d.meals.length), open = now.open as MealId | null;
  return (
    <V s="pb20 g14">
      <V s="px22 pt18"><Head choices={() => go('choices')} back="Today" onBack={() => go('home')} title="Your week, as it looked" /><T c="soft">Fish twice, lentils twice, yogurt three times. Tap a picture for its guess.</T></V>
      <V s="g4">{days.map((d) => (
        <V key={d.day} s="row g4 center"><V s={big ? 'w86 pl22 mid' : 'w58 pl22 mid'}><T r="smallStrong">{d.day.slice(0, 3)}</T></V>
          {d.meals.map((m) => <Tap key={m} id={`v9-w-${d.day.slice(0, 3).toLowerCase()}-${m}`} label={`${d.day}, ${MEALS[m].name}`} onPress={() => change({ open: open === m ? null : m })} s="f1"><Photo of={m} s={`full h92${open === m ? ' bd3:main' : ''}`} /></Tap>)}
          {d.meals.length < 3 ? <V s="f1" /> : null}
        </V>
      ))}</V>
      <V s="px22 g8">
        {open ? <Rise key={open} s="bg:quiet r24 px16 py12 row center between g10"><V s="f1"><T r="strong">{MEALS[open].name}</T><Guess range={total(MEALS[open].items)} lead={now.prefs.lead} /></V><Round id="v9-w-close" icon="x" label="Close" tone="bg:clear" onPress={() => change({ open: null })} /></Rise> : null}
        <T r="small" c="soft">Pictures clear themselves after 30 days unless you keep one. Sunday had none, so it isn’t here.</T>
      </V>
    </V>
  );
}
