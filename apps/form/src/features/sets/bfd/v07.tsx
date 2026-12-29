// 7. Before you order. Food only comes up when you ask Coach, in the moment it is hardest to judge: a menu. Coach reads the
// menu and writes its guesses in the margin, on the menu itself. Learned from camera translation, which writes over the page
// you are looking at instead of taking you to another one.
import { useEffect, useState } from 'react';
import { Button, Chip, Did, Field, Frame, Head, Ico, Link, Rise, Side, T, Tap, useKept, useLook, V, type Kept } from './kit';
import { amountWord, cap, grams, palms, say, START_PREFS, type Base, type Lead, type Range } from './model';
import { ms } from './tokens';
import type { TakeProps } from '.';

type Mood = 'all' | 'fish' | 'nomeat' | 'small';
type Dish = Readonly<{ id: string; name: string; with: string; range: Range | null; moods: readonly Mood[]; ask?: string; /** Lost to glare in the photo. */ lost?: boolean }>;
type State = Base & Readonly<{ place: 'photo' | 'diner'; mood: Mood; pick: string | null; more: boolean; ate: null | 'all' | 'half' | 'other'; found: boolean; chat: readonly string[] }>;
/** An invented menu. The guesses use ordinary restaurant portions of each main food. */
const MENU: readonly Readonly<{ part: string; dishes: readonly Dish[] }>[] = [
  { part: 'Specials', dishes: [{ id: 'mussels', name: 'Mussels in cider', with: 'fries', range: [20, 32], moods: ['fish'], lost: true }] },
  { part: 'To start', dishes: [{ id: 'soup', name: 'White bean soup', with: 'rosemary, bread', range: [11, 18], moods: ['nomeat', 'small'], ask: 'A larger bowl, as a main' }, { id: 'beets', name: 'Roasted beets', with: 'goat cheese, walnuts', range: [7, 12], moods: ['nomeat', 'small'] }] },
  { part: 'Mains', dishes: [
    { id: 'chicken', name: 'Half roast chicken', with: 'potatoes, greens', range: [38, 56], moods: [], ask: 'Half to take home' }, { id: 'trout', name: 'Pan-fried trout', with: 'beans, lemon', range: [28, 40], moods: ['fish'], ask: 'Beans on the side, a double helping' },
    { id: 'risotto', name: 'Mushroom risotto', with: 'parmesan', range: [9, 15], moods: ['nomeat'], ask: 'An egg or some beans on top' }, { id: 'lentils', name: 'Lentils and roast squash', with: 'yogurt, herbs', range: [16, 26], moods: ['nomeat', 'small'] }] },
];
const DISHES = MENU.flatMap((m) => m.dishes);
/** No menu to hand: what this kind of place usually has. */
const DINER: readonly Dish[] = [{ id: 'omelette', name: 'Omelette', with: 'three eggs, toast', range: [22, 30], moods: ['nomeat'] }, { id: 'tunamelt', name: 'Tuna melt', with: 'fries', range: [24, 36], moods: ['fish'] }, { id: 'turkey', name: 'Turkey sandwich', with: 'soup', range: [22, 34], moods: [] }, { id: 'chili', name: 'Bowl of chili', with: 'crackers', range: [14, 24], moods: ['small'] }];
const MOODS: readonly (readonly [Mood, string])[] = [['fish', 'Fish tonight'], ['nomeat', 'No meat'], ['small', 'Not very hungry']];

function launch(start: string | null): State {
  const base: State = { prefs: { ...START_PREFS, lead: 'palms', aim: null }, view: 'home', open: null, place: 'photo', mood: 'all', pick: null, more: false, ate: null, found: false, chat: [] };
  switch (start) {
    case 'menu': return { ...base, view: 'menu' };
    case 'dish': return { ...base, view: 'menu', open: 'trout' };
    case 'glare': return { ...base, view: 'menu', open: 'mussels' };
    case 'none': return { ...base, view: 'menu', place: 'diner' };
    case 'later': return { ...base, view: 'later', pick: 'trout' };
    case 'back': return { ...base, view: 'back', pick: 'trout', ate: 'all' };
    case 'choices': return { ...base, view: 'choices' };
    default: return base;
  }
}

const REPLIES: readonly (readonly [RegExp, string])[] = [
  [/kid|share|split/i, 'Sharing is easy: order two things with fish, beans or chicken in them and pass them round.'], [/wine|drink|beer/i, 'Order what you like. It doesn’t change these guesses.'], [/hungry|appetite|full/i, 'The lentils or the soup are smaller. Half to take home works for anything.'],
  [/most|protein/i, 'By a rough guess, the chicken has the most, then the trout. All of them count.'], [/kidney|diet|doctor/i, 'Follow what your doctor or dietitian told you over anything here. I can read the menu out, without suggestions.'],
];
const answer = (q: string) => REPLIES.find(([re]) => re.test(q))?.[1] ?? 'I can only go by the menu for now. Tell me fish, no meat, or not very hungry, and I’ll point.';

export function Menu({ start }: TakeProps) {
  const kept = useKept<State>(() => launch(start)), { now, change } = kept, [words, setWords] = useState('');
  const send = () => { const q = words.trim(); if (!q) return; setWords(''); const place = /diner|cafe|café|pub|bar/i.test(q); change(now.view === 'home' && place ? { view: 'menu', place: 'diner' } : { chat: [...now.chat, q] }); };
  return (
    <Frame kept={kept} home="coach" place="Food only comes up when you ask Coach, such as before ordering." foot={now.view === 'home' || now.view === 'menu' ? <V s="px22 pt6 pb10 bg:page"><Field id="v7-ask" label={now.view === 'home' ? 'Or say where you’re eating' : 'Ask about this menu'} value={words} onChange={setWords} onSend={send} /></V> : null}>
      {now.view === 'menu' ? <Reading kept={kept} /> : now.view === 'later' ? <Later kept={kept} /> : now.view === 'back' ? <Places kept={kept} /> : now.view === 'photo' ? <Taking kept={kept} /> : <Home kept={kept} />}
    </Frame>
  );
}

function Home({ kept }: { kept: Kept<State> }) {
  const { short } = useLook(), { now, change, go } = kept;
  return (
    <V s={`px22 pt18 pb16 ${short ? 'g16' : 'g24'}`}>
      <Head note="Coach" title="Eating out tonight?" choices={() => go('choices')} />
      <T>Show me the menu and I’ll pencil in roughly how much protein each dish has. You choose; I only read.</T>
      <V s="g10"><Button id="v7-photo" icon="search" label="Read a menu" onPress={() => go('photo')} /><Button id="v7-none" tone="quiet" label="No menu yet, it’s a diner" onPress={() => change({ view: 'menu', place: 'diner' })} /></V>
      <Talk chat={now.chat} />
      <V s="g2"><T r="strong">Last time out</T><Tap id="v7-last" label="The Corner Table, trout. Open" onPress={() => change({ view: 'back', pick: now.pick ?? 'trout' })} s="row center between"><T c="soft">Corner Table: pan-fried trout</T><Ico n="chevron-right" px={18} /></Tap></V>
      <V s="g2"><T r="strong">Or something about training</T><T c="soft">{'Lower body at 5:45. Ask to move it, or make it shorter.'}</T></V>
    </V>
  );
}
function Talk({ chat }: { chat: readonly string[] }) {
  return <>{chat.map((q, i) => <Rise key={i} s="g8"><V s="selfend bg:main r22 px16 py10 xw300"><T c="onMain">{q}</T></V><V s="self bg:quiet r22 px16 py10 xw320"><T>{answer(q)}</T></V></Rise>)}</>;
}

/** Lining up the menu. It is read once, on the tap, and the photo is not kept. */
function Taking({ kept }: { kept: Kept<State> }) {
  const { reduce } = useLook(), { change, go } = kept, [taken, setTaken] = useState(false);
  useEffect(() => { if (!taken) return undefined; const t = setTimeout(() => change({ view: 'menu', place: 'photo' }), reduce ? 0 : ms.move * 3); return () => clearTimeout(t); }, [taken, reduce, change]);
  return (
    <V s="px22 pt18 pb20 g16 grow">
      <Head choices={() => go('choices')} back="Coach" onBack={() => go('home')} />
      <V up s="bg:card r8 px24 py26 g14 grow mid">{MENU.map((m) => <V key={m.part} s="g8 center"><T r="head">{m.part}</T>{m.dishes.map((d) => <T key={d.id} r="small" c={d.lost ? 'mark' : 'soft'} center>{`${d.name}, ${d.with}`}</T>)}</V>)}</V>
      <T center c="soft" accessibilityLiveRegion="polite">{taken ? 'Reading it…' : 'Fit the whole page in. The photo isn’t kept.'}</T>
      <Button id="v7-shutter" label="Read this page" disabled={taken} onPress={() => setTaken(true)} />
    </V>
  );
}

const margin = (r: Range, lead: Lead) => (lead === 'grams' ? grams(r) : lead === 'palms' ? palms(r) : amountWord(r).replace(' of', ''));
/** The menu as a menu. Guesses sit in its margin; a mood lifts the dishes that fit and leaves the rest readable. */
function Reading({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept, { mood, open } = now, lead = now.prefs.lead, parts = now.place === 'photo' ? MENU : [{ part: 'Usually on the menu', dishes: DINER }];
  const fits = (d: Dish) => mood === 'all' || d.moods.includes(mood), all = parts.flatMap((p) => p.dishes), n = all.filter((d) => fits(d) && !d.lost).length;
  return (
    <V s="px22 pt18 pb16 g14">
      <Head back="Coach" onBack={() => go('home')} choices={() => go('choices')} title={now.place === 'photo' ? 'Corner Table' : 'At a diner'} />
      <Side gap="g8">{MOODS.map(([id, words]) => <Chip key={id} id={`v7-mood-${id}`} role="radio" on={mood === id} label={words} onPress={() => change({ mood: mood === id ? 'all' : id })} />)}</Side>
      <T c="soft" accessibilityLiveRegion="polite">{mood === 'all' ? now.place === 'photo' ? 'Protein, guessed for a usual plate.' : 'What diners usually have. The real menu may differ.' : `${n === 1 ? 'One of these fits' : `${cap(['none', 'one', 'two', 'three', 'four'][n] ?? String(n))} of these fit`}. The rest are still there.`}</T>
      <V up s="bg:card r24 px18 py16 g12">
        {parts.map((p) => (
          <V key={p.part} s="g2">
            <T r="head">{p.part}</T>
            {p.dishes.map((d) => { const on = open === d.id, dim = mood !== 'all' && !fits(d); return (
              <V key={d.id} s={on ? 'bg:tint r20 mx-10 px10' : ''}>
                <Tap id={`v7-${d.id}`} label={d.lost && !now.found ? 'A line I couldn’t read' : `${d.name}, ${d.range ? say(d.range, lead) : ''}`} onPress={() => change({ open: on ? null : d.id, more: false })} s="row between g12 py8">
                  {d.lost && !now.found ? <V s="f1"><T r="strong" c="soft">Lost in the glare</T><T r="small" c="soft">I couldn’t read this line</T></V> : <V s="f1"><T r={mood !== 'all' && fits(d) ? 'strong' : dim ? 'body' : 'strong'} c={dim ? 'soft' : 'ink'}>{d.name}</T><T r="small" c="soft">{d.with}</T></V>}
                  {d.range && !(d.lost && !now.found) ? <V s="xw116 pt2"><T r="smallStrong" c={dim ? 'soft' : 'main'} style={{ textAlign: 'right' }}>{margin(d.range, lead)}</T></V> : null}
                </Tap>
                {on ? (d.lost && !now.found ? (
                  <Rise s="pb12 g8"><T r="small">What does it say?</T><V s="row wrap g8"><Chip id="v7-mussels-yes" label="Mussels in cider" onPress={() => change({ found: true }, { at: 'mussels', text: 'Added to the menu' })} /><Chip id="v7-skip-line" label="Never mind" onPress={() => change({ open: null })} /></V></Rise>
                ) : (
                  <Rise s="pb12 g10">{d.ask ? <T>{`You could ask for: ${d.ask.charAt(0).toLowerCase()}${d.ask.slice(1)}.`}</T> : null}<Button id="v7-have" label="I’ll have this" onPress={() => change({ pick: d.id, view: 'later', open: null }, { at: 'later', text: `${d.name}, noted` })} /></Rise>
                )) : null}
                <Did at={d.id} />
              </V>
            ); })}
          </V>
        ))}
      </V>
      <Talk chat={now.chat} />
    </V>
  );
}

const pickOf = (id: string | null) => [...DISHES, ...DINER].find((d) => d.id === id) ?? DISHES[3];
function Later({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept, d = pickOf(now.pick), half = d.range ? ([d.range[0] / 2, d.range[1] / 2] as const) : null;
  return (
    <V s="px22 pt18 pb24 g22">
      <Head choices={() => go('choices')} back="Coach" onBack={() => go('home')} title={now.ate ? 'Thanks. That’s all.' : 'Enjoy it.'} />
      <Did at="later" />
      <V s="g4"><T r="head">{d.name}</T>{d.range && now.ate !== 'other' ? <T c="soft">{`${cap(say(now.ate === 'half' ? half! : d.range, now.prefs.lead))}, a guess`}</T> : null}</V>
      {now.ate ? <T>{now.ate === 'other' ? 'Then the guess is gone too. Nothing kept.' : 'It’s with your dinners, only for you.'}</T> : <V s="g10"><T>Afterwards, if you want the guess to be closer:</T><V s="row wrap g8"><Chip id="v7-all" label="Ate most of it" onPress={() => change({ ate: 'all' }, { at: 'later', text: 'Most of it' })} /><Chip id="v7-half" label="About half" onPress={() => change({ ate: 'half' }, { at: 'later', text: 'About half' })} /><Chip id="v7-other" label="Had something else" onPress={() => change({ ate: 'other' }, { at: 'later', text: 'Changed' })} /></V></V>}
      <V s="row wrap gx24">{now.ate ? null : <Link id="v7-menu-again" label="Back to the menu" onPress={() => go('menu')} />}<Link id="v7-places" label="Places you’ve been" icon="chevron-right" onPress={() => go('back')} /></V>
    </V>
  );
}
/** Coming back: the same place remembers what you had, so next time starts there. */
function Places({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept, d = pickOf(now.pick);
  return (
    <V s="px22 pt18 pb24 g22">
      <Head back="Coach" onBack={() => go('home')} choices={() => go('choices')} title="Where you’ve eaten" />
      <V s="bg:tint r28 px20 py18 g8"><T r="head">Corner Table</T><T>{`${d.name}, last Friday.`}</T><V s="row wrap g8"><Chip id="v7-same" icon="repeat" label="Same again" onPress={() => change({ pick: d.id, ate: null, view: 'later' }, { at: 'later', text: `${d.name}, noted` })} /><Chip id="v7-reopen" label="Open the menu" onPress={() => change({ view: 'menu', place: 'photo' })} /></V></V>
      <V s="g2"><T r="head">Lucky Noodle</T><T c="soft">Tofu noodles, twice in November</T></V>
      <V s="g2"><T r="head">Harbor Diner</T><T c="soft">Omelette and toast</T></V>
      <T r="small" c="soft">Only the dish is kept. Not the place on a map, the bill, or who you were with.</T>
    </V>
  );
}
