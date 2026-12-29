// 1. A sentence you write. Today keeps one running note of the day in your own words. The words themselves carry the guess:
// tap one to change it. Learned from quick-add in calendar and to-do apps, where typing plainly is the whole form.
import { useEffect, useState, type ReactNode } from 'react';
import { Chip, Did, Field, Frame, Guess, Head, Ico, Link, Rise, Round, Button, Side, Steps, T, Tap, useKept, useLook, V, type Kept } from './kit';
import { add, cap, FOODS, guess, itemsOf, MEALS, portion, read, say, START_PREFS, total, TRAINING, TUESDAY, WEEK, type Base, type Item, type Lead, type MealTime, type Piece } from './model';
import { ms } from './tokens';
import type { TakeProps } from '.';

type At = MealTime | 'snack';
type Entry = Readonly<{ id: string; at: At; pieces: readonly Piece[]; /** Only a thought for later. */ maybe?: boolean; /** Kept as words, no guess wanted. */ plain?: boolean }>;
type State = Base & Readonly<{ day: readonly Entry[]; text: string; at: At; /** Corrections by word; null leaves a word out of the guess. */ fix: Readonly<Record<string, Item | null>> }>;

const OPENING: Record<At, string> = { breakfast: 'Breakfast was', lunch: 'Lunch was', dinner: 'Dinner was', snack: 'In between, there was' };
const ORDER: readonly At[] = ['breakfast', 'lunch', 'snack', 'dinner'];
const first: Entry = { id: 'b', at: 'breakfast', pieces: read('Greek yogurt with blueberries') };
const mealWords = (id: keyof typeof MEALS) => ({ yogurt: 'Greek yogurt with blueberries', oats: 'oatmeal with milk and nuts', eggs: 'two eggs on toast', peanut: 'peanut butter on toast', lentil: 'lentil soup with vegetables', chicken: 'chicken salad with cheese', tuna: 'a tuna melt with cheese on toast', salmon: 'salmon, potatoes and peppers', pasta: 'spaghetti with meat sauce', tofu: 'tofu, broccoli and noodles' })[id];

function launch(start: string | null): State {
  const base: State = { prefs: START_PREFS, view: 'home', open: null, day: [first], text: '', at: 'lunch', fix: {} };
  switch (start) {
    case 'empty': return { ...base, day: [], at: 'breakfast' };
    case 'fix': return { ...base, text: 'lentil soup and bread', open: 'lentil soup' };
    case 'unknown': return { ...base, text: 'kofte and rice' };
    case 'evening': return { ...base, day: [first, { id: 'l', at: 'lunch', pieces: read('lentil soup and bread') }], at: 'dinner' };
    case 'week': return { ...base, view: 'week' };
    case 'choices': return { ...base, view: 'choices' };
    default: return base;
  }
}
const applied = (pieces: readonly Piece[], fix: State['fix']): readonly Piece[] => pieces.map((p) => { const k = p.text.toLowerCase(); return k in fix ? { text: p.text, ...(fix[k] ? { item: fix[k]! } : null) } : p; });

export function Note({ start }: TakeProps) {
  const kept = useKept<State>(() => launch(start)), { short, big } = useLook(), { now, change, go } = kept, lead = now.prefs.lead;
  const real = now.day.filter((e) => !e.maybe && !e.plain), sum = add(...real.map((e) => total(itemsOf(e.pieces)))), had = new Set(now.day.map((e) => e.at));
  const pieces = applied(read(now.text), now.fix), writing = now.text.trim() !== '';
  const keep = (plain: boolean) => {
    const entry: Entry = { id: now.at === 'snack' ? `s${now.day.length}` : now.at, at: now.at, pieces, ...(plain ? { plain } : null) };
    const next = ORDER.find((x) => x !== 'snack' && x !== now.at && !had.has(x)) ?? 'snack';
    change({ day: [...now.day.filter((e) => e.id !== entry.id), entry].sort((a, b) => ORDER.indexOf(a.at) - ORDER.indexOf(b.at)), text: '', fix: {}, at: next, open: null }, { at: entry.id, text: plain ? 'Kept as words' : 'Kept' });
  };
  return (
    <Frame kept={kept} home="today" place="Food is a note on Today. You write, it guesses." foot={now.view === 'home' ? <Writing kept={kept} writing={writing} onKeep={() => keep(false)} /> : null}>
      {now.view === 'week' ? <Week kept={kept} /> : (
        <V s="px22 pt18 pb16 g18">
          <Head note={`${TRAINING.today} at ${TRAINING.at}`} title="Thursday, so far" choices={() => go('choices')} />
          {now.day.length || writing ? null : <T r="lead" c="soft">Nothing written yet. A few words is plenty, and an empty day is fine too.</T>}
          {/* On a small screen the earlier lines step aside while you write. */}
          {writing && (short || big) ? null : now.day.map((e) => <Line key={e.id} e={e} lead={lead} kept={kept} />)}
          {writing ? <Draft kept={kept} pieces={pieces} onKeep={() => keep(false)} onPlain={() => keep(true)} /> : null}
          {!writing && real.length ? (
            <V s="g10 pt4">
              {real.length > 1 ? <T r="head">{lead === 'words' ? cap(`${say(sum, lead)} so far`) : cap(`${say(sum, lead, false)} so far`)}</T> : null}
              {had.has('dinner') ? null : had.has('lunch') ? <RoundOut kept={kept} /> : <T c="soft">That’s protein, guessed from your words. Tap the line to put it right.</T>}
            </V>
          ) : null}
          {writing ? null : (
            <V s="g6 pt12">
              <T r="head" c="soft">Wednesday</T>
              <T c="soft">Oatmeal with milk and nuts. Chicken salad with cheese. Spaghetti with meat sauce.</T>
              <V s="row wrap gx24"><Link id="v1-yesterday" label="Have the chicken salad again" icon="repeat" onPress={() => change({ text: mealWords('chicken'), at: had.has('lunch') ? 'dinner' : 'lunch', fix: {}, open: null })} /><Link id="v1-week" label="Read the last week" icon="chevron-right" onPress={() => go('week')} /></V>
            </V>
          )}
        </V>
      )}
    </Frame>
  );
}

/** A line of the day. Tapping it puts it back in the writing line, corrections and all. */
function Line({ e, lead, kept }: { e: Entry; lead: Lead; kept: Kept<State> }) {
  const { change, now } = kept, words = e.pieces.map((p) => p.text).join('');
  const again = () => change({ day: now.day.filter((x) => x.id !== e.id), text: words, at: e.at, open: null, fix: Object.fromEntries(e.pieces.flatMap((p) => (p.item ? [[p.text.toLowerCase(), p.item]] : []))) }, { at: 'draft', text: 'Opened to change' });
  return (
    <Rise s="g2">
      <Tap id={`v1-line-${e.id}`} label={`${OPENING[e.at]} ${words}. Change it`} onPress={again} s="g4">
        <T r="lead" c={e.maybe ? 'soft' : 'ink'}>{e.maybe ? `Dinner might be ${words}.` : `${OPENING[e.at]} ${words}.`}</T>
        {e.plain ? <T r="small" c="soft">Words only</T> : <Guess range={total(itemsOf(e.pieces))} lead={lead} tail={lead === 'words'} />}
      </Tap>
      {e.maybe ? <V s="row wrap g10"><Chip id="v1-had" label="Had it" on onPress={() => change({ day: now.day.map((x) => (x.id === e.id ? { ...x, maybe: false } : x)) }, { at: e.id, text: 'Dinner’s in' })} /><Chip id="v1-notit" label="Changed my mind" onPress={() => change({ day: now.day.filter((x) => x.id !== e.id) })} /></V> : null}
      <Did at={e.id} />
    </Rise>
  );
}

const SWAPS = ['beans', 'chicken', 'tofu', 'egg', 'cod'];
const ScrollChips = ({ words, children }: { words: string; children: ReactNode }) => <V s="g8"><T r="small" c="soft">{words}</T><V s="mx-22"><Side flush gap="g8">{children}</Side></V></V>;
/** The sentence while it is being written: every food in it can be tapped, before anything is kept. */
function Draft({ kept, pieces, onKeep, onPlain }: { kept: Kept<State>; pieces: readonly Piece[]; onKeep: () => void; onPlain: () => void }) {
  const { now, change } = kept, { fix } = now, open = pieces.find((p) => p.item && p.text.toLowerCase() === now.open), stuck = pieces.find((p) => p.unknown), items = itemsOf(pieces), set = (key: string, item: Item | null) => change({ fix: { ...fix, [key]: item } });
  const key = open?.text.toLowerCase() ?? '';
  return (
    <Rise s="g12">
      <Side gap="g8">{ORDER.map((x) => <Chip key={x} id={`v1-at-${x}`} role="radio" on={now.at === x} label={x === 'snack' ? 'In between' : cap(x)} onPress={() => change({ at: x })} />)}</Side>
      <V s="row wrap center">
        <T r="lead">{`${OPENING[now.at]} `}</T>
        {pieces.map((p, i) => (p.item || p.unknown ? (
          <Tap key={i} id={`v1-word-${p.text.toLowerCase().replace(/ /g, '-')}`} label={p.item ? `${p.text}, read as ${portion(p.item)}. Change` : `${p.text}, not known yet`} onPress={() => change({ open: now.open === p.text.toLowerCase() ? null : p.text.toLowerCase() })} s="mid">
            <V s={`px8 py2 mx1 r10 ${p.unknown ? 'bg:quiet' : now.open === p.text.toLowerCase() ? 'bg:mark' : 'bg:tint'}`}><T r="lead">{p.text}</T></V>
          </Tap>
        ) : <T key={i} r="lead">{p.text.replace(/ /g, '\u00a0')}</T>))}
      </V>
      {open?.item ? (
        <Rise key={key} s="bg:quiet r24 px16 py14 g10 hide">
          <V s="row wrap center between g8"><T r="strong">{cap(FOODS[open.item.food].name)}</T><Guess range={guess(open.item)} lead={now.prefs.lead} tail={false} /></V>
          <Steps id="v1-much" what={FOODS[open.item.food].name} value={portion(open.item)} less={open.item.n > 0.5} more={open.item.n < 6} onLess={() => set(key, { ...open.item!, n: open.item!.n - 0.5, sure: true })} onMore={() => set(key, { ...open.item!, n: open.item!.n + 0.5, sure: true })} />
          <ScrollChips words={`Not ${FOODS[open.item.food].name}?`}>{SWAPS.filter((x) => x !== open.item!.food).slice(0, 4).map((x) => <Chip key={x} id={`v1-swap-${x}`} label={cap(FOODS[x].name)} onPress={() => set(key, { food: x, n: 1 })} />)}<Chip id="v1-leave" label="Leave it out" onPress={() => set(key, null)} /></ScrollChips>
        </Rise>
      ) : stuck ? (
        <Rise key={stuck.text} s="bg:quiet r24 px16 py14 g10">
          <T>{`I don’t know “${stuck.text}” yet. Closest to?`}</T>
          <V s="row wrap g8">{['beef', 'chicken', 'lentils'].map((x) => <Chip key={x} id={`v1-near-${x}`} label={cap(FOODS[x].name)} onPress={() => set(stuck.text.toLowerCase(), { food: x, n: 1 })} />)}<Chip id="v1-justword" label="Just keep the word" onPress={() => set(stuck.text.toLowerCase(), null)} /></V>
        </Rise>
      ) : null}
      <T r="strong" accessibilityLiveRegion="polite">{!items.length ? 'No guess needed. Your words are enough.' : stuck ? `Without the ${stuck.text.toLowerCase()}, ${say(total(items), now.prefs.lead)}` : `${cap(say(total(items), now.prefs.lead))}, a guess`}</T>
      <V s="row wrap center gx14 gy6"><Button id="v1-keep" label="Keep it" onPress={onKeep} />{items.length ? <Link mid id="v1-plain" label="Keep only the words" onPress={onPlain} /> : null}</V>
      <Did at="draft" />
    </Rise>
  );
}

const IDEAS: readonly (readonly [string, string])[] = [['Salmon and potatoes', 'salmon, potatoes and peppers'], ['Tofu noodles', 'tofu, broccoli and noodles'], ['Eggs and beans', 'two eggs with beans on toast']];
/** Late in the day: three dinners that would round it out. Choosing one only pencils it in. */
function RoundOut({ kept }: { kept: Kept<State> }) {
  const { now, change } = kept;
  return (
    <V s="g8">
      <T c="soft">Any of these would round the day out. Or whatever you feel like.</T>
      <Side gap="g8">{IDEAS.map(([label, words]) => <Chip key={label} id={`v1-idea-${label.split(' ')[0].toLowerCase()}`} icon="plus" label={label} onPress={() => change({ day: [...now.day, { id: 'dinner', at: 'dinner', pieces: read(words), maybe: true }] }, { at: 'dinner', text: 'Pencilled in' })} />)}</Side>
    </V>
  );
}

const SPOKEN = ['two eggs', ' and two slices', ' of toast'];
function Writing({ kept, writing, onKeep }: { kept: Kept<State>; writing: boolean; onKeep: () => void }) {
  const { now, change } = kept, { reduce } = useLook(), [heard, setHeard] = useState<number | null>(null);
  useEffect(() => {
    if (heard === null) return undefined;
    if (heard >= SPOKEN.length) { setHeard(null); return undefined; }
    const timer = setTimeout(() => { change({ text: SPOKEN.slice(0, reduce ? SPOKEN.length : heard + 1).join(''), fix: {} }); setHeard(reduce ? null : heard + 1); }, reduce ? 0 : ms.listen * 2);
    return () => clearTimeout(timer);
  }, [heard, reduce, change]);
  const offer = now.at === 'dinner' ? ['chicken, rice and salad', 'a bowl of chili'] : now.at === 'breakfast' ? ['two eggs on toast', 'oatmeal with milk'] : ['lentil soup and bread', 'a tuna sandwich', 'kofte and rice'];
  const last = MEALS[TUESDAY.find((id) => MEALS[id].at === now.at) ?? 'lentil'];
  return (
    <V s="bg:page px22 pt6 pb10 g10">
      {writing ? null : (
        <Side>
          <Chip id="v1-same" icon="repeat" label={`Same as Tuesday: ${last.short.toLowerCase()}`} onPress={() => change({ text: mealWords(last.id), fix: {} })} />
          {offer.map((x) => <Chip key={x} id={`v1-say-${x.split(' ').slice(-1)[0]}`} label={`“${x}”`} onPress={() => change({ text: x, fix: {} })} />)}
        </Side>
      )}
      <Field id="v1-field" label={heard === null ? `${now.at === 'snack' ? 'Anything else' : cap(now.at)}, in a few words` : 'Listening'} send="Keep it" value={now.text} onChange={(text) => change({ text, open: null })} onSend={onKeep}
        left={writing ? null : <V s="ml-10"><Round id="v1-mic" icon={heard === null ? 'mic' : 'circle-stop'} label={heard === null ? 'Say it instead' : 'Stop listening'} onPress={() => setHeard(heard === null ? 0 : null)} /></V>} />
    </V>
  );
}

function Week({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept, days = [...WEEK].reverse();
  return (
    <V s="px22 pt18 pb24 g20">
      <Head choices={() => go('choices')} title="Your last week, as you wrote it" back="Today" onBack={() => go('home')} />
      {days.map(({ day, meals }) => (
        <V key={day} s="g4">
          <T r="head">{day}</T>
          {meals.length ? (
            <>
              <T>{`${cap(meals.map(mealWords).join('. ').replace(/\. (\w)/g, (_, a: string) => `. ${a.toUpperCase()}`))}.`}</T>
              <Guess range={add(...meals.map((id) => total(MEALS[id].items)))} lead={now.prefs.lead} />
              {day === 'Tuesday' || day === 'Wednesday' ? <Link id={`v1-again-${day.toLowerCase()}`} icon="repeat" label={`Have ${day}’s lunch again`} onPress={() => change({ view: 'home', at: 'lunch', fix: {}, text: mealWords(meals[1]) })} /> : null}
            </>
          ) : <T c="soft">Nothing written. It doesn’t change anything.</T>}
        </V>
      ))}
      <V s="row g8"><Ico n="lock" c="soft" px={18} /><T r="small" c="soft">Only you can read this.</T></V>
    </V>
  );
}
