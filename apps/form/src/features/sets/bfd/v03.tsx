// 3. One question each evening. No log and no numbers at all: one question, one tap, one small idea for tomorrow. Leave it
// unanswered and it asks less. Learned from once-a-day mood check-ins.
import { useState } from 'react';
import { Button, Chip, Did, Field, Frame, Head, Ico, Link, Rise, T, Tap, useKept, useLook, V, type Kept } from './kit';
import { START_PREFS, TRAINING, type Base } from './model';
import type { TakeProps } from '.';

type Answer = 'most' | 'some' | 'no' | 'appetite';
type Often = 'every' | 'training' | 'sunday' | 'never';
type State = Base & Readonly<{ answer: Answer | null; idea: string | null; had: boolean | null; often: Often; hour: number }>;
const ANSWERS: readonly Readonly<{ id: Answer; words: string; back: string }>[] = [
  { id: 'most', words: 'At most meals', back: 'Then tomorrow can look like today.' },
  { id: 'some', words: 'At one or two', back: 'Breakfast is often the easy one to add to.' },
  { id: 'no', words: 'Not really today', back: 'Fine. One thing tomorrow is plenty.' },
  { id: 'appetite', words: 'I wasn’t hungry', back: 'It happens. Small and soft can be easier than a plate.' },
];
const IDEAS: Record<Answer, readonly string[]> = {
  most: ['The same breakfast again', 'Beans or fish at lunch'], some: ['Eggs at breakfast', 'Yogurt with fruit', 'Milk in the oatmeal'], no: ['Yogurt with fruit', 'Tuna on toast at lunch', 'Lentil soup'], appetite: ['A glass of milk or kefir', 'Yogurt, a few spoons', 'Egg on half a slice of toast'],
};
const OFTEN: readonly Readonly<{ id: Often; words: string }>[] = [{ id: 'every', words: 'Every evening' }, { id: 'training', words: 'Training days only' }, { id: 'sunday', words: 'Sundays only' }, { id: 'never', words: 'Only when I open it' }];

function launch(start: string | null): State {
  const base: State = { prefs: { ...START_PREFS, lead: 'words', aim: null }, view: 'lock', open: null, answer: null, idea: null, had: null, often: 'every', hour: 7 };
  switch (start) {
    case 'question': return { ...base, view: 'home' };
    case 'answered': return { ...base, view: 'home', answer: 'some' };
    case 'appetite': return { ...base, view: 'home', answer: 'appetite' };
    case 'morning': return { ...base, view: 'morning', answer: 'some', idea: 'Eggs at breakfast' };
    case 'quiet': return { ...base, view: 'quiet', often: 'sunday' };
    case 'back': return { ...base, view: 'back', answer: 'some' };
    case 'choices': return { ...base, view: 'choices' };
    default: return base;
  }
}

export function Evening({ start }: TakeProps) {
  const kept = useKept<State>(() => launch(start)), { now } = kept;
  return (
    <Frame kept={kept} home="today" place="Food is one question on Today, in the evening. The rest of the day it’s silent." noTabs={now.view === 'lock'} extra={<Asking kept={kept} />}>
      {now.view === 'lock' ? <Lock kept={kept} /> : now.view === 'morning' ? <Morning kept={kept} /> : now.view === 'quiet' ? <Quiet kept={kept} /> : now.view === 'back' ? <Back kept={kept} /> : <Question kept={kept} />}
    </Frame>
  );
}

/** Where it finds you: a notification that can be answered without opening the app. */
function Lock({ kept }: { kept: Kept<State> }) {
  const { change, go, now } = kept, tell = (answer: Answer) => change({ answer }, { at: 'lock', text: 'Answered. That’s it for today' });
  return (
    <V s="grow bg:quiet px16 pt64 pb24 between g24">
      <V s="center g2"><T c="soft">Thursday, December 17</T><T r="big">7:30</T></V>
      <V s="g12">
        <V up s="bg:card r24 p16 g10">
          <V s="row center g8"><V s="w26 h26 r8 bg:main center mid"><Ico n="dumbbell" c="onMain" px={16} /></V><T r="smallStrong" style={{ flex: 1 }}>Form</T><T r="small" c="soft">now</T></V>
          <Tap id="v3-open" label="Open the question" onPress={() => go('home')} s="mid"><T r="strong">Did today’s meals have some protein in them?</T></Tap>
          {now.answer ? <Did at="lock" /> : (
            <V s="row wrap g8">{ANSWERS.slice(0, 3).map((a) => <Chip key={a.id} id={`v3-lock-${a.id}`} label={a.words} onPress={() => tell(a.id)} />)}</V>
          )}
        </V>
        <T r="small" c="soft" center>{now.answer ? 'You never had to open the app.' : 'Answer here, or open it. Ignoring it is fine too.'}</T>
      </V>
      <V s="center">{now.answer ? <Link id="v3-next-morning" label="See the next morning" icon="chevron-right" onPress={() => change({ view: 'morning', idea: now.idea ?? IDEAS[now.answer!][0] })} /> : <Link id="v3-ignore" label="Ignore it for three evenings" onPress={() => change({ view: 'quiet', often: 'sunday' })} />}</V>
    </V>
  );
}

/** The whole feature: one page, one question. Your answer stays, the others step aside, and something small comes back. */
function Question({ kept }: { kept: Kept<State> }) {
  const { short } = useLook(), { now, change, go } = kept, picked = ANSWERS.find((a) => a.id === now.answer), [own, setOwn] = useState('');
  return (
    <V s="px22 pt18 pb20 g18 grow">
      <Head note={`${TRAINING.today}, done`} choices={() => go('choices')} />
      <V s={short ? 'pt0' : 'pt20'}><T r="title">Did today’s meals have some protein in them?</T></V>
      {picked ? (
        <Rise key={picked.id} s="g18">
          <V s="row wrap center gx14"><V s="row center g10"><Ico n="circle-check" /><T r="head">{picked.words}</T></V><Link id="v3-change" label="Change" onPress={() => change({ answer: null, idea: null })} /></V>
          <V s="g12">
            <T>{picked.back}</T>
            {now.idea ? <V s="bg:tint r24 px18 py14 g2"><T r="strong">{now.idea}</T><T r="small" c="soft">On Today in the morning. No reminder after that.</T><Did at="idea" /></V> : (
              <>
                <T r="strong">Something for tomorrow?</T>
                <V s="g8">{IDEAS[picked.id].map((x, i) => <Tap key={x} id={`v3-idea-${i}`} label={x} onPress={() => change({ idea: x }, { at: 'idea', text: 'Set for the morning' })} s="row center between g10 px18 py12 r26 bg:quiet"><T style={{ flexShrink: 1 }}>{x}</T><Ico n="plus" px={18} /></Tap>)}</V>
                <Field id="v3-own" label="Or something of your own" value={own} onChange={setOwn} send="Use this" onSend={() => { if (own.trim()) change({ idea: own.trim() }, { at: 'idea', text: 'Set for the morning' }); }} />
                <Link id="v3-none" label="Nothing, thanks" onPress={() => go('back')} />
              </>
            )}
            {picked.id === 'appetite' ? <T r="small" c="soft">If you’ve had little appetite for a couple of weeks, or you’re losing weight without meaning to, tell your doctor.</T> : null}
          </V>
          {now.idea ? <V s="row wrap gx20"><Link id="v3-to-morning" label="Tomorrow morning" icon="chevron-right" onPress={() => go('morning')} /><Link id="v3-to-back" label="The last two weeks" icon="chevron-right" onPress={() => go('back')} /></V> : null}
        </Rise>
      ) : (
        <V s="g4">
          {ANSWERS.map((a, i) => <Rise key={a.id} wait={i * 40}><Tap id={`v3-${a.id}`} label={a.words} role="radio" onPress={() => change({ answer: a.id })} s={`row center g14 ${short ? 'py8' : 'py14'}`}><V s="w26 h26 r13 bd2:edge" /><T r="head">{a.words}</T></Tap></Rise>)}
          <V s="pt8"><Link id="v3-skip" label="Skip tonight" onPress={() => go('back')} /></V>
        </V>
      )}
    </V>
  );
}

function Morning({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept;
  return (
    <V s="px22 pt18 pb20 g22">
      <Head note="Friday" title="Good morning." choices={() => go('choices')} />
      <V s="bg:tint r28 px20 py18 g12">
        <T r="small" c="soft">You picked this last night</T><T r="head">{now.idea ?? 'Eggs at breakfast'}</T>
        {now.had === null ? <V s="row wrap g10"><Button id="v3-had" label="Had it" onPress={() => change({ had: true }, { at: 'had', text: 'Good to know' })} /><Button id="v3-nothad" tone="line" label="Not today" onPress={() => change({ had: false }, { at: 'had', text: 'Gone. It won’t come back' })} /></V> : <Did at="had" />}
        {now.had !== null ? <T r="small" c="soft">Nothing else about food until tonight.</T> : null}
      </V>
      <V s="g4"><T r="head">Rest day</T><T c="soft">Full body is tomorrow at 9:00 AM.</T></V>
      <Link id="v3-week" label="What you’ve said lately" icon="chevron-right" onPress={() => go('back')} />
    </V>
  );
}

/** Three evenings without an answer, and it steps back by itself. */
function Quiet({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept;
  return (
    <V s="px22 pt18 pb20 g18">
      <Head note="Sunday" title="I’ve been asking too often." choices={() => go('choices')} />
      <T>Three evenings went by without an answer, so I stopped. From now on it’s Sundays, unless you’d like something else.</T>
      <V s="g8">{OFTEN.map((o) => <Choice key={o.id} words={o.words} on={now.often === o.id} id={`v3-often-${o.id}`} onPress={() => change({ often: o.id }, { at: 'often', text: o.words })} />)}</V>
      <Did at="often" />
      <Button id="v3-answer-now" tone="quiet" label="Answer for today" onPress={() => change({ view: 'home', answer: null, idea: null })} />
    </V>
  );
}
const Choice = ({ words, on, id, onPress }: { words: string; on: boolean; id: string; onPress: () => void }) => (
  <Tap id={id} label={words} role="radio" on={on} onPress={onPress} s={`row center g12 px14 mx-14 py8 r20${on ? ' bg:tint' : ''}`}><V s={`w22 h22 r11 center mid ${on ? 'bg:main' : 'bd2:edge'}`}>{on ? <Ico n="check" c="onMain" px={14} /> : null}</V><T>{words}</T></Tap>
);
function Asking({ kept }: { kept: Kept<State> }) {
  const { now, change } = kept;
  return <V s="g4"><T r="head">When it asks</T>{OFTEN.map((o) => <Choice key={o.id} words={o.words} on={now.often === o.id} id={`v3-set-${o.id}`} onPress={() => change({ often: o.id }, { at: 'asks', text: o.words })} />)}<Did at="asks" /></V>;
}

function Back({ kept }: { kept: Kept<State> }) {
  const { go, change } = kept;
  return (
    <V s="px22 pt18 pb20 g18">
      <Head title="Most evenings, most meals." back="Today" onBack={() => go('home')} />
      <T r="lead">You answered on nine of the last fourteen evenings. Six times it was most meals, twice it was one or two, and once you weren’t hungry.</T>
      <T>On the lighter days it was usually breakfast that had none.</T>
      <V s="bg:quiet r24 px18 py14 g8"><T r="strong">Want help with just breakfast?</T><V s="row wrap g8"><Chip id="v3-bf" label="One idea each Sunday" onPress={() => change({}, { at: 'bf', text: 'First one this Sunday' })} /><Chip id="v3-bf-no" label="No, this is enough" onPress={() => go('home')} /></V><Did at="bf" /></V>
      <T r="small" c="soft">The other five evenings are just evenings.</T>
    </V>
  );
}
