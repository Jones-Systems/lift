// 5. Breakfast, and nothing else. One habit, tied to something you already do, written as a single sentence you can change
// by touching it. The app says nothing about food after breakfast, and offers to stop once you no longer need it.
// Learned from habit recipes ("after I do this, I will do that").
import { Button, Chip, Did, Field, Frame, Head, Ico, Link, Rise, T, Tap, useKept, useLook, V, type Kept } from './kit';
import { useState } from 'react';
import { cap, read, itemsOf, say, START_PREFS, total, TRAINING, type Base } from './model';
import type { TakeProps } from '.';

type Part = 'after' | 'food' | 'days';
type Recipe = Readonly<Record<Part, string>>;
type State = Base & Readonly<{ recipe: Recipe; today: null | 'had' | 'other' | 'skip'; words: string; days: number; next: null | 'same' | 'lunch' | 'stop' }>;
const PARTS: Record<Part, readonly string[]> = {
  after: ['I put the kettle on', 'I feed the dog', 'I get back from my walk', 'I take my pills', 'it turns ten o’clock'],
  food: ['yogurt with fruit', 'two eggs on toast', 'oatmeal made with milk', 'peanut butter on toast', 'a glass of milk'],
  days: ['most days', 'weekdays', 'training days'],
};

function launch(start: string | null): State {
  const base: State = { prefs: { ...START_PREFS, lead: 'words', aim: null }, view: 'home', open: null, recipe: { after: 'I put the kettle on', food: 'yogurt with fruit', days: 'most days' }, today: null, words: '', days: 18, next: null };
  switch (start) {
    case 'setup': return { ...base, view: 'setup', days: 0 };
    case 'done': return { ...base, today: 'had', days: 19 };
    case 'skip': return { ...base, today: 'skip' };
    case 'back': return { ...base, view: 'back', today: 'had', days: 19 };
    case 'stopped': return { ...base, view: 'back', today: 'had', days: 19, next: 'stop' };
    case 'choices': return { ...base, view: 'choices' };
    default: return base;
  }
}
const helps = (food: string) => total(itemsOf(read(food)));

export function Breakfast({ start }: TakeProps) {
  const kept = useKept<State>(() => launch(start)), { now } = kept;
  return (
    <Frame kept={kept} home="today" place={now.next === 'stop' ? 'Breakfast is yours now. Food has left the app.' : 'Food is one line on Today, at breakfast. After that it’s gone.'}>
      {now.view === 'setup' ? <Setup kept={kept} /> : now.view === 'back' ? <Back kept={kept} /> : <Morning kept={kept} />}
    </Frame>
  );
}

/** The habit as one sentence. Touch the underlined words to change them. */
function Sentence({ kept }: { kept: Kept<State> }) {
  const { now, change } = kept, { recipe } = now, open = now.open as Part | null | undefined;
  const touch = (part: Part, tail = '') => (
    <Tap key={part} id={`v5-part-${part}`} label={`${recipe[part]}. Change`} onPress={() => change({ open: open === part ? null : part })} s="mid">
      <V s={`px6 r10 ${open === part ? 'bg:mark' : 'bg:tint'}`}><T r="title" c="main">{`${recipe[part]}${tail}`}</T></V>
    </Tap>
  );
  return (
    <V s="g14">
      <V s="g4 start"><T r="title">After</T>{touch('after')}<T r="title">I’ll have</T>{touch('food')}<T r="title">on</T>{touch('days')}</V>
      {open ? (
        <Rise key={open} s="bg:quiet r24 px8 py8">
          {PARTS[open].filter((x) => x !== recipe[open]).map((x, i) => <Tap key={x} id={`v5-pick-${i}`} label={x} onPress={() => change({ recipe: { ...recipe, [open]: x }, open: null }, { at: 'sentence', text: 'Changed' })} s="px12 py10 mid"><T>{cap(x)}</T></Tap>)}
        </Rise>
      ) : null}
      <Did at="sentence" />
    </V>
  );
}

function Setup({ kept }: { kept: Kept<State> }) {
  const { now, change } = kept;
  return (
    <V s="px22 pt18 pb24 g24">
      <Head note="One small thing" choices={() => kept.go('choices')} />
      <Sentence kept={kept} />
      <T c="soft">{`That’s ${say(helps(now.recipe.food), now.prefs.lead)}, before the day gets busy. Lunch and dinner are left alone.`}</T>
      <Button id="v5-start" label="That’s my breakfast" onPress={() => change({ view: 'home', open: null })} />
    </V>
  );
}

function Morning({ kept }: { kept: Kept<State> }) {
  const { short } = useLook(), { now, change, go } = kept, { recipe, today } = now, [words, setWords] = useState('');
  return (
    <V s={`px22 pt18 pb24 grow ${short ? 'g18' : 'g28'}`}>
      <Head note="Thursday morning" choices={() => go('choices')} />
      {today === null || today === 'other' && !now.words ? (
        <>
          <V s="g10"><T r="title">Good morning.</T><T r="lead">{`After ${recipe.after.replace(/^I /, 'you ').replace(/ my /, ' your ')}: ${recipe.food}.`}</T></V>
          {today === 'other' ? (
            <Rise s="g10"><T>What was it instead?</T><V s="row wrap g8">{['two eggs on toast', 'just coffee', 'oatmeal made with milk'].map((x) => <Chip key={x} id={`v5-else-${x.split(' ').slice(-1)[0]}`} label={cap(x)} onPress={() => change({ words: x }, { at: 'today', text: 'Noted' })} />)}</V><Field id="v5-words" label="Or a few words" value={words} onChange={setWords} onSend={() => { if (words.trim()) change({ words: words.trim() }, { at: 'today', text: 'Noted' }); }} /></Rise>
          ) : (
            <V s="g12"><Button id="v5-had" label="Had it" onPress={() => change({ today: 'had', days: now.days + 1 }, { at: 'today', text: 'Had it' })} /><V s="row wrap gx24"><Link id="v5-else" label="Something else" onPress={() => change({ today: 'other', words: '' })} /><Link id="v5-skip" label="Not this morning" onPress={() => change({ today: 'skip' }, { at: 'today', text: 'Not today' })} /></V></V>
          )}
        </>
      ) : (
        <Rise key={today} s="g14">
          <T r="title">{today === 'skip' ? 'Another morning, then.' : 'That’s food done for today.'}</T>
          <Did at="today" />
          {today === 'skip' ? (
            <V s="bg:quiet r24 px18 py16 g10"><T>If mornings are hard, the plan can move. It doesn’t have to be a plate, or early.</T>
              <V s="row wrap g8"><Chip id="v5-later" label="Ten o’clock instead" onPress={() => change({ recipe: { ...recipe, after: 'it turns ten o’clock' }, today: null }, { at: 'sentence', text: 'Moved to ten o’clock' })} /><Chip id="v5-drink" label="Just a glass of milk" onPress={() => change({ recipe: { ...recipe, food: 'a glass of milk' }, today: null }, { at: 'sentence', text: 'A glass of milk, then' })} /></V>
              <T r="small" c="soft">Little appetite for weeks, or losing weight without trying? That’s one for your doctor.</T></V>
          ) : <T c="soft">{now.words ? `${cap(now.words)}. Nothing else to note.` : 'Nothing else to note until tomorrow. Lunch and dinner are yours.'}</T>}
        </Rise>
      )}
      <Did at="sentence" />
      <V s="grow foot g16">
        <V s="g2"><T r="head">{`${TRAINING.today}, ${TRAINING.minutes} minutes`}</T><T c="soft">{`This evening at ${TRAINING.at}`}</T></V>
        <V s="row wrap gx24"><Link id="v5-change" label="Change my breakfast" onPress={() => go('setup')} /><Link id="v5-back" label="Looking back" icon="chevron-right" onPress={() => go('back')} /></V>
      </V>
    </V>
  );
}

const NEXT = [['same', 'Keep it as it is'], ['lunch', 'Do the same for lunch'], ['stop', 'I’ve got this. Stop asking']] as const;
/** Only mornings that happened are counted, and only upward. Then the app offers to step out of the way. */
function Back({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept;
  return (
    <V s="px22 pt18 pb24 g22">
      <Head back="Today" onBack={() => go('home')} />
      <V s="g6">{now.prefs.lead === 'words' ? <T r="title">Most mornings since the first of December.</T> : <><T r="big">{String(now.days)}</T><T r="title">mornings since you started.</T></>}<T c="soft">Mostly yogurt. Eggs on Sundays. The mornings in between don’t undo anything.</T></V>
      {now.next === 'stop' ? (
        <Rise s="bg:tint r28 px20 py18 g8"><Did at="next" /><T r="head">Then it’s yours.</T><T>Form won’t mention breakfast again. If you ever want it back, it’s under Coach.</T><Link id="v5-restart" label="Actually, keep asking" onPress={() => change({ next: 'same' }, { at: 'next', text: 'Still here at breakfast' })} /></Rise>
      ) : (
        <V s="g8"><T r="strong">What would you like now?</T>
          {NEXT.map(([id, words]) => <Tap key={id} id={`v5-next-${id}`} label={words} role="radio" on={now.next === id} onPress={() => change({ next: id }, { at: 'next', text: id === 'lunch' ? 'Lunch gets its own sentence on Sunday' : id === 'same' ? 'Nothing changes' : 'No more asking' })} s={`row center between g10 px18 py14 r26 ${now.next === id ? 'bg:tint' : 'bg:quiet'}`}><T r="strong" style={{ flexShrink: 1 }}>{words}</T>{now.next === id ? <Ico n="check" /> : <Ico n="chevron-right" c="soft" />}</Tap>)}
          <Did at="next" />
        </V>
      )}
    </V>
  );
}
