// 5. Refined: a note from you. Before leaving, someone writes two lines to themselves and picks the first small thing to do.
// On return their own words are the first screen. The end date is loose: it only brings the question back, never a workout.
import { useState } from 'react';
import { Appear, Bar, Box, Button, Choices, Field, Page, Stepper, Tabs, Tap, Txt, Undo, useScreen, useUI, useUndo, Word, type Tab, type VersionProps } from './kit';
import { kilos, lift, minutes, moveOf, movesOn, setsIn, thisWeek, WEEKS_DONE, type Move } from './model';
import { Figure } from './figure/Figure';
import { Answer, Care, CareLink, Elsewhere, Held, Session } from './parts';

type Screen = 'before' | 'write' | 'when' | 'away' | 'date' | 'return' | 'other' | 'today' | 'session' | 'done' | 'care' | 'held';
type First = 'ten' | 'short' | 'read';
const NOTE = 'The squats were starting to feel good. Begin with just those, and stop while it’s still pleasant.';
const FIRST: Record<First, { label: string; moves: Move[] }> = {
  ten: { label: 'Ten minutes of squats', moves: [moveOf(lift('squat'), 0.6, 2)] },
  short: { label: 'One short workout', moves: movesOn('tue', 0.7, 2) },
  read: { label: 'Only the note', moves: [] },
};
const STARTERS = ['What was going well: ', 'What I’d like to start with: ', 'Something to remember: '];
/** Weeks from the day they leave, 8 December. */
const WHEN = ['15 December', '22 December', '29 December', '5 January', '12 January', '19 January', '26 January', '2 February'];

export function NoteFromYou({ start }: VersionProps) {
  const { skin, short, roomy, h } = useUI(), [tab, setTab] = useState<Tab>('today'), open: Screen = start === 'before' || start === 'away' || start === 'date' || start === 'care' ? start : 'return';
  const [screen, setScreen] = useState<Screen>(open), [text, setText] = useState(start === 'before' || start === 'none' ? '' : NOTE), [first, setFirst] = useState<First>('ten'), when = useUndo(4), [reply, setReply] = useState(''), [kept, setKept] = useState(false), [moves, setMoves] = useState<Move[]>(FIRST.ten.moves);
  useScreen(`${tab}-${screen}`);
  const leaving = screen === 'before' || screen === 'write' || screen === 'when' || screen === 'away' || screen === 'date', written = text.trim().length > 0;
  const [home, setHome] = useState<Screen>(leaving ? open : 'return'), to = (s: Screen) => { if (['before', 'away', 'date', 'return', 'today', 'held', 'done'].includes(s)) setHome(s); setScreen(s); };
  const go = (t: Tab) => { setTab(t); setScreen(home); }, tabs = <Tabs tab={tab} onTab={go} />;
  const begin = (m: Move[]) => { setMoves(m); setTab('today'); to(m.length ? 'session' : 'today'); };

  if (screen === 'care') return <Care onBack={() => setScreen(home === 'care' ? 'return' : home)} onHold={() => { setTab('today'); to('held'); }} onCleared={() => to('return')} />;
  if (screen === 'session') return <Session moves={moves} note={text === NOTE ? 'Your note said to stop while it’s still pleasant.' : undefined} onHurt={() => setScreen('care')} onDone={() => to('done')} onStop={(l) => to(l.length ? 'done' : 'return')} />;
  if (screen === 'write') return (
    <Page top={<Bar back="Back" onBack={() => setScreen('before')} />} gap={short ? 12 : 20} foot={<Button testID="sbk-to-when" label={written ? 'Next' : 'Leave without a note'} onPress={() => setScreen('when')} />}>
      <Txt role="title" header>A few lines for when you’re back</Txt>
      <Field testID="sbk-note" tone="read" lines={short ? 3 : 4} value={text} onChange={setText} label="Your note" placeholder="Dear me," />
      {written ? null : <Box gap={2}>{STARTERS.map((s) => <Box row key={s}><Word label={s.replace(/: $/, '')} onPress={() => setText(s)} /></Box>)}</Box>}
      <Txt strong>And waiting with it</Txt>
      <Choices testID="sbk-first" label="What waits with the note" value={first} onChange={setFirst} options={(['ten', 'short', 'read'] as const).map((id) => ({ id, label: FIRST[id].label }))} />
      <Txt role="small" soft>Only you can read this.</Txt>
    </Page>
  );
  if (screen === 'when') return (
    <Page top={<Bar back="Back" onBack={() => setScreen('write')} />} gap={22} foot={<Button testID="sbk-leave" label="Pause from today" onPress={() => to('away')} />}>
      <Txt role="title" header>Back around when?</Txt>
      <Txt>A guess is fine. On that day Form asks once whether you’d like more time. It won’t plan a workout.</Txt>
      <Box p={20} gap={12} round={skin.corner} bg={skin.field}><Txt role="read" center>{`Around ${WHEN[when.now]}`}</Txt><Stepper on testID="sbk-when" label="Weeks away" value={`${when.now + 1} ${when.now ? 'weeks' : 'week'}`} less={when.now <= 0} more={when.now >= WHEN.length - 1} onLess={() => when.set(when.now - 1)} onMore={() => when.set(when.now + 1)} /></Box>
      <Txt soft>Your goals pause too. The weeks in between ask for nothing, and nothing is added to the weeks after.</Txt>
    </Page>
  );
  if (tab !== 'today') return <Elsewhere tab={tab} onTab={go} gap="five-weeks" share={leaving ? 1 : 0.7} sets={leaving ? 9 : 2} moves={leaving ? undefined : moves.length ? moves : undefined} onStart={() => begin(moves.length ? moves : movesOn('tue', 0.7, 2))} onHurt={() => setScreen('care')} change={leaving && home === 'before' ? { label: 'Going away for a while?', go: () => { setTab('today'); setScreen('write'); } } : { label: 'Read my note', go: () => { setTab('today'); to('return'); } }} />;
  if (screen === 'held') return <Held tabs={tabs} onCleared={() => to('return')} />;
  if (screen === 'before') return (
    <Page tabs={tabs} gap={18} foot={<Button testID="sbk-start" kind="quiet" label="Start today’s workout" onPress={() => begin(movesOn('tue'))} />}>
      <Txt role="small" soft>{`Tuesday 8 December, week ${WEEKS_DONE}`}</Txt><Txt role="title" header>Legs and pull</Txt>
      <Txt>Goblet squat 20 kg, dumbbell row 16 kg, shoulder press 10 kg. About 35 minutes.</Txt>
      <Tap testID="sbk-going" label="Going away for a while?" onPress={() => setScreen('write')} p={22} gap={6} round={skin.corner} bg={skin.field}><Txt role="read">Going away for a while?</Txt><Txt soft>Pause the plan, and leave yourself a note for when you’re back.</Txt></Tap>
    </Page>
  );
  if (screen === 'away' || screen === 'date') return (
    <Page tabs={tabs} gap={18} foot={screen === 'date' ? <><Button testID="sbk-more-time" label="A bit longer" onPress={() => { when.set(Math.min(WHEN.length - 1, when.now + 2), `Paused until around ${WHEN[Math.min(WHEN.length - 1, when.now + 2)]}.`); to('away'); }} /><Button testID="sbk-back-now" kind="quiet" label="I’m back" onPress={() => to('return')} /></> : <Button testID="sbk-back-now" kind="quiet" label="I’m back" onPress={() => to('return')} />}>
      <Txt role="small" soft>{screen === 'date' ? WHEN[when.now] : `Paused, week ${WEEKS_DONE} done`}</Txt>
      <Txt role="title" header>{screen === 'date' ? 'Would you like more time?' : 'Everything is paused'}</Txt>
      <Txt>{screen === 'date' ? 'You guessed you might be back about now. A date can’t know that, so nothing starts by itself. If you don’t answer, the pause goes on.' : `Your plan and your goals wait until around ${WHEN[when.now]}, or whenever you open Form and say you’re back.`}</Txt>
      <Undo what={when.what} onUndo={when.undo} />
      {screen === 'away' ? <Box row wrap gap={22} gy={0}><Word testID="sbk-change-note" label={written ? 'Change my note' : 'Write a note'} onPress={() => setScreen('write')} /><Word testID="sbk-change-date" label="Change the date" onPress={() => setScreen('when')} /></Box> : null}
      {screen === 'away' ? <Box row><Word testID="sbk-skip-ahead" label="See what happens on that day" onPress={() => to('date')} /></Box> : null}
    </Page>
  );
  if (screen === 'other') return (
    <Page top={<Bar back="My note" onBack={() => setScreen('return')} />} gap={18}>
      <Txt role="title" header>Something else, then</Txt><Txt soft>What you picked before leaving was a guess too.</Txt>
      <Box gap={6}><Answer title="One short workout" about={`Three lifts, lighter, about ${minutes(setsIn(FIRST.short.moves))} minutes`} onPress={() => begin(FIRST.short.moves)} testID="sbk-other-short" /><Answer title="The plan as it was" about="Your December weights, about 35 minutes" onPress={() => begin(movesOn('tue'))} testID="sbk-other-full" /><Answer title="Not today" about="The note stays here until you want it" onPress={() => to('today')} testID="sbk-other-none" /></Box>
    </Page>
  );
  if (screen === 'done' || screen === 'today') return (
    <Page tabs={tabs} gap={20} foot={screen === 'today' ? <Button testID="sbk-read" label={written ? 'Read my note' : 'See my last page'} onPress={() => to('return')} /> : undefined}>
      <Txt role="title" header>{screen === 'done' ? `Week ${thisWeek()} has begun` : 'No hurry'}</Txt>
      <Txt>{screen === 'done' ? 'Thursday has a short, lighter workout. If you’re away again by then, it waits.' : 'Nothing is planned until you pick something. If you go away again, your note goes back where it was.'}</Txt>
      {screen === 'done' ? kept ? <Appear><Box gap={8} p={22} round={skin.corner} bg={skin.field}><Txt role="read" aside>{reply}</Txt><Box row between><Txt role="small" soft>Kept for next time</Txt><Word testID="sbk-undo" icon="undo-2" label="Undo" onPress={() => setKept(false)} /></Box></Box></Appear>
        : <Box gap={12}><Txt strong>A line for next time, if you like</Txt><Field testID="sbk-reply" value={reply} onChange={setReply} label="A line for next time" placeholder="Today I noticed" lines={2} /><Button kind="quiet" disabled={!reply.trim()} label="Keep it" onPress={() => setKept(true)} /></Box> : null}
    </Page>
  );
  const pick = FIRST[written ? first : 'ten'];
  return (
    <Page tabs={tabs} bg={skin.field} gap={short ? 14 : 24} foot={<><Button testID="sbk-begin" label={pick.moves.length ? pick.label : 'Choose something small'} onPress={() => (pick.moves.length ? begin(pick.moves) : setScreen('other'))} /><Button testID="sbk-other" kind="plain" label="Something else" onPress={() => setScreen('other')} /></>}>
      <Txt role="small" soft>{written ? 'You wrote this on 8 December' : 'Your last page, 8 December'}</Txt>
      <Appear from={10}><Txt role="read" size={written ? (text.length > 110 ? 26 : 30) : 26} header>{written ? text : `Goblet squat ${kilos(20)}, three sets of eight. Dumbbell row ${kilos(16)}. Shoulder press ${kilos(10)}.`}</Txt></Appear>
      <Txt>{written ? `The note asked for ${first === 'ten' ? 'ten minutes with a light squat' : first === 'short' ? 'one short workout' : 'nothing else'}. Your plan and ${WEEKS_DONE} weeks are as they were.` : 'You left without a note, so this is simply what you did last. It’s a record, not a target for today.'}</Txt>
      <CareLink onPress={() => setScreen('care')} />
      {short || roomy || !pick.moves.length ? null : <Figure move="squat" playing={false} ground={skin.field} mat={skin.tint} height={Math.round(h * 0.25)} label="A goblet squat, half way down" />}
    </Page>
  );
}
