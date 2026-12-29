// 7. Refined: what's different now? Coach asks one thing, and it isn't why. The answer becomes a sentence about this week, and
// every underlined part of that sentence can be changed. Forget it, and Form forgets.
import { useState } from 'react';
import { Appear, Box, Button, Choices, Field, Page, Tabs, Txt, Undo, useScreen, useType, useUI, useUndo, Word, type Tab, type VersionProps } from './kit';
import { movesOn, named, needsCare, placeMoves, thisWeek, type Move, type Place } from './model';
import { Answer, Care, Elsewhere, Held, Session } from './parts';
import { layout } from './tokens';

type Screen = 'ask' | 'days' | 'place' | 'week' | 'today' | 'session' | 'done' | 'care' | 'held';
type DayPick = 'one' | 'two' | 'three';
type Mins = '10' | '20' | '30' | '40';
type How = 'lighter' | 'same' | 'none';
type Week = { days: DayPick; mins: Mins; place: Place; how: How };
const DAYS: Record<DayPick, string> = { one: 'just today', two: 'today and Saturday', three: 'today, Thursday and Saturday' };
const HOW: Record<How, string> = { lighter: 'lighter than before', same: 'with December’s weights', none: 'with no weight at all' };
const START: Week = { days: 'two', mins: '20', place: 'gym', how: 'lighter' };
const FLOOR: Move[] = [
  { id: 'squat', shows: 'air', name: 'Squat to a chair', kg: null, step: 1, sets: 2, reps: 8, cue: 'Touch the chair lightly, then stand tall.' },
  { id: 'pushup', shows: null, name: 'Push-up at a counter', kg: null, step: 1, sets: 2, reps: 6, cue: 'Hands on the counter, one long line.' },
  { id: 'lunge', shows: 'calf', name: 'Calf raise', kg: null, step: 1, sets: 1, reps: 10, cue: 'Rise, pause, lower slowly.' },
];
const capital = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
function movesFor(w: Week): Move[] {
  const most = w.mins === '10' ? 1 : w.mins === '20' ? 2 : 3;
  if (w.place === 'none' || w.how === 'none') return FLOOR.slice(0, most);
  const share = w.how === 'same' ? 1 : 0.7, list = movesOn('tue', share, w.mins === '40' ? 3 : 2).slice(0, most);
  return list.map((m) => (w.place === 'home' && m.id === 'press' ? { ...m, shows: null, name: 'Floor press', cue: 'Lie on your back, lower slowly, press evenly.' } : m));
}

export function WhatsDifferent({ start }: VersionProps) {
  const { skin, short, roomy } = useUI(), type = useType(), again = start === 'again';
  const [tab, setTab] = useState<Tab>('coach'), [screen, setScreen] = useState<Screen>(start === 'care' ? 'care' : start === 'week' ? 'week' : 'ask'), week = useUndo<Week>(START), [part, setPart] = useState<keyof Week | null>(null), [said, setSaid] = useState<string | null>(null), [draft, setDraft] = useState(''), [forgot, setForgot] = useState(false);
  useScreen(`${tab}-${screen}`);
  const w = week.now, moves = movesFor(w), how: How = w.place === 'none' ? 'none' : w.how;
  const change = (to: Partial<Week>, what: string) => { week.set({ ...w, ...to }, what); setPart(null); };
  const send = () => {
    const text = draft.trim(); if (!text) return; setDraft(''); setForgot(false);
    if (needsCare(text)) { setSaid(null); setScreen('care'); return; }
    const less = /less time|busy|tired|short|work|kids|baby|caring|care for/i.test(text), away = /travel|hotel|away|holiday|trip/i.test(text), home = /home|dumbbell/i.test(text);
    week.set({ ...START, mins: less ? '10' : '20', days: less ? 'one' : 'two', place: away ? 'none' : home ? 'home' : 'gym' }); setSaid(text); setScreen('week');
  };
  const forget = () => { setSaid(null); week.set(START); setForgot(true); setPart(null); setScreen('ask'); };
  const go = (t: Tab) => {
    setTab(t); if (screen === 'held') return;
    if (t === 'today' && screen !== 'done') setScreen('today');
    if (t === 'coach') setScreen(screen === 'today' ? 'week' : screen === 'done' ? 'ask' : screen);
  }, tabs = <Tabs tab={tab} onTab={go} />, talk = (s: Screen) => { setTab('coach'); setScreen(s); }, size = short ? 24 : 27;
  const phrase = (id: keyof Week, words: string) => <Txt role="read" accent under onPress={() => setPart(part === id ? null : id)} testID={`sbk-part-${id}`} label={`Change: ${words}`} style={[type('read', { size }), TALL]}>{words}</Txt>;

  if (screen === 'care') return <Care onBack={() => talk('ask')} onHold={() => { setTab('today'); setScreen('held'); }} onCleared={() => { week.set({ ...START, days: 'one', mins: '10' }); talk('week'); }} />;
  if (screen === 'session') return <Session moves={moves} onHurt={() => setScreen('care')} onDone={() => { setTab('today'); setScreen('done'); }} onStop={(l) => { setTab('today'); setScreen(l.length ? 'done' : 'today'); }} />;
  if (tab === 'plan' || tab === 'progress' || tab === 'workout') return <Elsewhere tab={tab} onTab={go} gap="five-weeks" share={0.7} sets={2} moves={moves} onStart={() => setScreen('session')} onHurt={() => setScreen('care')} change={{ label: 'Tell Coach what’s different', go: () => talk('ask') }} />;
  if (screen === 'held') return <Held tabs={tabs} onCleared={() => talk('week')} />;
  if (tab === 'today') return (
    <Page tabs={tabs} gap={20} foot={screen === 'done' ? <Button testID="sbk-more" kind="quiet" label="Change something with Coach" onPress={() => talk('week')} /> : <Button testID="sbk-start" label={`Start, about ${w.mins} min`} onPress={() => setScreen('session')} />}>
      <Txt role="small" soft>{`Tuesday 12 January, week ${thisWeek()}`}</Txt>
      <Txt role="title" header>{screen === 'done' ? 'That’s today done' : `${w.mins} minutes, ${placeMoves[w.place].words.replace('wherever I am', 'anywhere')}`}</Txt>
      <Txt role="read">{screen === 'done' ? (w.days === 'one' ? 'Nothing else is planned this week. Coach asks once more, next time you open Form.' : 'Saturday is next. If that changes, it waits, and nothing is added to it.') : `${moves.map((m) => m.name).join(', ')}.`}</Txt>
      {screen === 'done' ? null : <Box row><Word testID="sbk-coach" label="Something’s different after all" onPress={() => talk('ask')} /></Box>}
    </Page>
  );
  if (screen === 'days') return (
    <Page tabs={tabs} gap={short ? 14 : 22} foot={<Button testID="sbk-days-ok" label="See the week" onPress={() => setScreen('week')} />}>
      <Txt role="title" header>What fits this week?</Txt>
      <Box gap={10}><Txt strong>Days</Txt><Choices testID="sbk-days" label="Days" value={w.days} onChange={(days) => week.set({ ...w, days })} options={(['one', 'two', 'three'] as const).map((id) => ({ id, label: capital(DAYS[id]) }))} /></Box>
      <Box gap={10}><Txt strong>Minutes each time</Txt><Choices testID="sbk-mins" label="Minutes" value={w.mins} onChange={(mins) => week.set({ ...w, mins })} options={(['10', '20', '30', '40'] as const).map((id) => ({ id, label: id }))} /></Box>
      <Txt soft>Only this week. Coach asks again before the next one.</Txt>
    </Page>
  );
  if (screen === 'place') return (
    <Page tabs={tabs} gap={12}>
      <Txt role="title" header>Where will you train?</Txt>
      {(['gym', 'home', 'none'] as const).map((p) => <Answer key={p} testID={`sbk-place-${p}`} title={p === 'gym' ? 'At a gym' : p === 'home' ? 'At home, with dumbbells' : 'Anywhere, with nothing'} about={capital(placeMoves[p].moves)} onPress={() => { week.set({ ...w, place: p }); setScreen('week'); }} />)}
    </Page>
  );
  if (screen === 'week') return (
    <Page tabs={tabs} gap={short ? 10 : 18} foot={<Button testID="sbk-use" label="That works" onPress={() => { setPart(null); setTab('today'); setScreen('today'); }} />}>
      <Txt role="small" soft>{said ? `You wrote: ${said}` : 'This week, if it suits you'}</Txt>
      <Txt role="read" size={size} header style={TALL}>
        Train {phrase('days', DAYS[w.days])}, for {phrase('mins', `${w.mins} minutes`)} {phrase('place', placeMoves[w.place].words)}, {phrase('how', HOW[how])}.
      </Txt>
      {part ? (
        <Appear key={part} from={6}><Box p={16} round={skin.corner} bg={skin.field}>
          {part === 'days' ? <Choices on testID="sbk-to" label="Days" value={w.days} onChange={(days) => change({ days }, `Now ${DAYS[days]}.`)} options={(['one', 'two', 'three'] as const).map((id) => ({ id, label: DAYS[id] }))} /> : null}
          {part === 'mins' ? <Choices on testID="sbk-to" label="Minutes" value={w.mins} onChange={(mins) => change({ mins }, `Now ${mins} minutes.`)} options={(['10', '20', '30', '40'] as const).map((id) => ({ id, label: id }))} /> : null}
          {part === 'place' ? <Choices on testID="sbk-to" label="Place" value={w.place} onChange={(place) => change({ place }, `Now ${placeMoves[place].words}.`)} options={(['gym', 'home', 'none'] as const).map((id) => ({ id, label: placeMoves[id].words }))} /> : null}
          {part === 'how' ? <Choices on testID="sbk-to" label="Weights" value={how} onChange={(next) => change({ how: next, place: next !== 'none' && w.place === 'none' ? 'gym' : w.place }, `Now ${HOW[next]}.`)} options={(['none', 'lighter', 'same'] as const).map((id) => ({ id, label: HOW[id] }))} /> : null}
        </Box></Appear>
      ) : <Txt soft>Tap anything underlined to change it. Lighter is a suggestion, not a rule.</Txt>}
      <Undo what={week.what} onUndo={week.undo} />
      {part && short ? null : (
        <Box gap={short ? 8 : 14}>
          <Box gap={2}><Txt strong>Today</Txt><Txt>{`${moves.map(named).join(', ')}.`}</Txt></Box>
          <Box gap={2}><Txt strong>{w.days === 'one' ? 'After that' : w.days === 'two' ? 'Saturday' : 'Thursday and Saturday'}</Txt><Txt>{w.days === 'one' ? 'Nothing is planned until you say so.' : 'The same length. If you’re away again, it waits.'}</Txt></Box>
        </Box>
      )}
      <Box row wrap gap={22} gy={0}><Word testID="sbk-reask" label="Something else is different" onPress={() => setScreen('ask')} /><Word testID="sbk-forget" label="Forget what I told you" onPress={forget} /></Box>
    </Page>
  );
  return (
    <Page tabs={tabs} gap={short ? 10 : 14} foot={<Field testID="sbk-ask" value={draft} onChange={setDraft} onSend={send} label="Tell Coach in your own words" placeholder={roomy ? 'Your words' : 'Or in your own words'} />}>
      <Txt role="title" header>{again ? 'Same as last time, or different?' : 'Is anything different now?'}</Txt>
      <Txt soft>{forgot ? 'Forgotten. Nothing you told Coach was kept.' : again ? 'You were away again after two days. Coach only asks so the week fits.' : 'You don’t have to say why you were away. This is only so the week fits.'}</Txt>
      <Box gap={short ? 2 : 6} t={4}>
        <Answer testID="sbk-same" title={again ? 'The same as last time' : 'Nothing much'} about={again ? 'Today and Saturday, 20 minutes' : 'The same days and the same place'} onPress={() => { setForgot(false); setSaid(null); week.set(START); setScreen('week'); }} />
        <Answer testID="sbk-time" title="My days or my time" about="Fewer days, or shorter ones" onPress={() => { setSaid(null); setScreen('days'); }} />
        <Answer testID="sbk-place" title="Where I train" about="Other equipment, or none" onPress={() => { setSaid(null); setScreen('place'); }} />
        <Answer testID="sbk-health" title="My health, or something hurts" about="Coach won’t ask for details" onPress={() => { setSaid(null); setScreen('care'); }} />
      </Box>
    </Page>
  );
}
/** Underlined words are targets too, so their lines stand far enough apart for a finger. */
const TALL = { lineHeight: layout.finger } as const;
