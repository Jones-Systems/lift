// 6. Refined: a letter for later. The goal is written once, closed, and left alone until a day the person chose. Nothing is
// asked in between. On the day they read their own words and say whether it is still like that. The pattern is a letter to
// your future self.
import { useState } from 'react';
import { CoachTab, DateLine, PlanTab, ProgressTab, TodaysWorkout, WorkoutTab } from './app';
import { change, MOVES, movesIn, useKept, worrying, type MoveId, type VersionProps } from './data';
import { k } from './tokens';
import { Appear, Btn, Changed, Chip, Chips, Col, Dot, Field, Hair, Page, Pic, Private, Row, SeeSomeone, Step, T, Tap, useLook, type TabId } from './ui';

type Letter = { written: string; opens: string; lines: readonly [string, string, string]; more?: string; answer?: string; plan: boolean };
type Kept = { now: Letter | null; day: boolean; old: Letter[]; /** Said on Plan after an exercise was swapped because of a letter. */ swap?: string };
const STARTS = ['Right now,', 'I’d like', 'It would mean'] as const, HINTS = ['getting up from the floor takes a hand on the sofa and some planning.', 'to get down and up without thinking about it.', 'I could just say yes.'] as const;
const FIRST: Letter = { written: '12 January', opens: 'today', plan: true, lines: ['getting up from the floor takes a hand on the sofa and a bit of planning. I stay in my chair when the little ones play on the rug.', 'to get down there and up again without thinking about it.', 'I could just say yes when they ask.'] };
const OLDER: Letter = { written: '4 October', opens: '3 January', plan: false, answer: 'Not any more', lines: ['I avoid the top shelf.', 'to put the big pan away by myself.', 'not having to ask.'] };
const seed = (start: VersionProps['start']): Kept => {
  if (start === 'none') return { now: null, day: false, old: [] };
  if (start === 'new' || start === 'going' || start === 'paused') return { now: { ...FIRST, opens: '1 June', plan: start !== 'paused', written: start === 'new' ? 'today' : '12 January' }, day: false, old: start === 'new' ? [] : [OLDER] };
  return { now: FIRST, day: true, old: [OLDER] };
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const inWeeks = (n: number) => { const d = new Date(Date.UTC(2027, 2, 2 + n * 7)); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
const end = (s: string) => (/[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
const movesOf = (l: Letter): MoveId[] => { const m = movesIn(l.lines.join(' ')); return m.length ? m.slice(0, 2) : ['squat']; };

function Read({ letter }: { letter: Letter }) {
  return <Col g={16}>{letter.lines.map((x, i) => <T key={i} v="head" style={{ textAlign: 'left' }}>{`${STARTS[i]} ${end(x)}`}</T>)}{letter.more ? <T v="head">{`P.S. ${end(letter.more)}`}</T> : null}</Col>;
}

export default function V6({ start }: VersionProps) {
  const look = useLook(), { s, change: set, undo, said, quiet } = useKept<Kept>(seed(start)), letter = s.now;
  const [tab, setTab] = useState<TabId>('today'), [view, setView] = useState<'home' | 'write' | 'when' | 'read' | 'after' | 'closed' | 'old'>(start === 'paused' ? 'closed' : start === 'hard' || start === 'done' ? 'after' : 'home'), [lines, setLines] = useState<[string, string, string]>(['', '', '']), [weeks, setWeeks] = useState(13), [pick, setPick] = useState(false), [plan, setPlan] = useState(true);
  const [answer, setAnswer] = useState<string | null>(start === 'hard' ? 'Yes, still' : start === 'done' ? 'Not any more' : null), [worry, setWorry] = useState(false), [ps, setPs] = useState<string | null>(null), [old, setOld] = useState(0), [turn, setTurn] = useState<string | null>(null);
  const home = () => { setView('home'); setTab('today'); setWorry(false); setPs(null); }, write = (from?: Letter) => { quiet(); setLines(from ? [...from.lines] : ['', '', '']); setWeeks(13); setPick(false); setView('write'); };

  if (view === 'write') return (
    <Page back={home} foot={worry ? null : <Btn label="Choose when to open it" disabled={lines[0].trim().length < 6 || lines[1].trim().length < 4} why="Two lines are enough. The third is up to you." onPress={() => { if (worrying(lines.join(' '))) setWorry(true); else setView('when'); }} testID="sgl-next" />} testID="sgl-v6-write">
      {worry ? <SeeSomeone onBack={() => { setWorry(false); setLines(['', '', '']); }} /> : <>
        <T v="title" header>To me, later</T>
        {STARTS.map((x, i) => <Col key={x} g={2}><T v="head" c="accent">{x}</T><Field quiet serif value={lines[i]} onChange={(v) => setLines(lines.map((y, j) => (j === i ? v : y)) as [string, string, string])} label={x} placeholder={HINTS[i]} testID={`sgl-line-${i}`} /><Hair /></Col>)}
        <Private />
      </>}
    </Page>
  );
  if (view === 'when') {
    const moves = movesOf({ ...FIRST, lines }), close = () => { set({ now: { written: 'today', opens: inWeeks(weeks), lines: [lines[0], lines[1], lines[2].trim() || 'I’d enjoy it.'], plan }, day: false }, `Closed until ${inWeeks(weeks)}.`); home(); };
    return (
      <Page back={() => setView('write')} foot={<Btn label="Close the letter" onPress={close} testID="sgl-close-letter" />}>
        <T v="title" header>When shall it open?</T>
        <Col g={4}>{[[13, 'In three months'], [26, 'In six months']].map(([n, label]) => <Tap key={n} role="radio" on={!pick && weeks === n} onPress={() => { setPick(false); setWeeks(n as number); }} py={10} testID={`sgl-when-${n}`}><Row g={12}><Dot on={!pick && weeks === n} /><Col flex><T v="strong">{label}</T><T c="mute">{inWeeks(n as number)}</T></Col></Row></Tap>)}
          <Tap role="radio" on={pick} onPress={() => setPick(true)} py={10} testID="sgl-when-pick"><Row g={12}><Dot on={pick} /><T v="strong" flex>A day I choose</T></Row></Tap></Col>
        {pick ? <Appear><Step wide what="when it opens" value={inWeeks(weeks)} onLess={() => setWeeks(weeks - 1)} onMore={() => setWeeks(weeks + 1)} lessOff={weeks <= 4} moreOff={weeks >= 52} /></Appear> : null}
        <Hair />
        <Tap role="checkbox" on={plan} onPress={() => setPlan(!plan)} testID="sgl-use-plan"><Row g={12} top><Dot on={plan} /><T flex>{`Let it steer my plan. Form keeps ${moves.map((m) => MOVES[m].plain).join(' and ')} in because of it.`}</T></Row></Tap>
        <T v="small" c="mute">Until that day Form doesn’t ask about it.</T>
      </Page>
    );
  }
  if (view === 'read' && letter) return (
    <Page back={home} testID="sgl-v6-read">
      {worry ? <SeeSomeone onHold={() => { set({ now: { ...letter, plan: false } }, 'It no longer steers your plan.'); home(); }} onBack={() => setWorry(false)} /> : <>
        <T c="mute">{`Written ${letter.written === 'today' ? 'today' : `on ${letter.written}`}`}</T>
        <Read letter={letter} />
        <Hair my={6} />
        <T v="title" header>Is it still like that?</T>
        <Col g={0}>{['Not any more', 'Partly', 'Yes, still', 'I can do less than then'].map((x, i) => <Tap key={x} onPress={() => { if (i === 3) { setWorry(true); return; } setAnswer(x); setTurn(null); setView('after'); }} py={9} testID={`sgl-still-${i}`}><Row between><T v="head">{x}</T><Pic name="arrow-right" c={look.accent} size={k.iconSmall} /></Row></Tap>)}</Col>
      </>}
    </Page>
  );
  if (view === 'after' && letter) {
    const moves = movesOf(letter), other: MoveId = moves[0] === 'squat' ? 'lunge' : 'squat', file = (then: () => void) => { set({ now: null, day: false, old: [{ ...letter, answer: answer ?? undefined, opens: '2 March' }, ...s.old] }, 'Kept with your other letters.'); then(); };
    return (
      <Page back={() => setView('read')} testID="sgl-v6-after">
        <T v="title" header>{answer === 'Not any more' ? 'Then this letter has done its work' : answer === 'Partly' ? 'Partly is an answer too' : 'Then it’s good to know'}</T>
        <T c="mute">While it was closed</T>
        <Col g={8}><T>17 workouts.</T>{moves.map((m) => <T key={m}>{`${MOVES[m].name}: ${change(m)}.`}</T>)}</Col>
        <T v="small" c="mute">That is what Form can count. What it changed at home is in your answer, not in these numbers.</T>
        {answer === 'Yes, still' ? <Col g={10}><T v="head">What would you change?</T><Chips>{['The exercises for it', 'The wish itself', 'Nothing, more time'].map((x) => <Chip key={x} label={x} on={turn === x} onPress={() => setTurn(x)} testID={`sgl-turn-${x[0]}${x.length}`} />)}</Chips>{turn === 'The exercises for it' ? <Appear><Btn label={`Trade ${MOVES[moves[0]].plain} for ${MOVES[other].plain}`} onPress={() => { set({ now: { ...letter, opens: '1 June' }, day: false, swap: `${MOVES[other].name} takes the place of ${MOVES[moves[0]].name.toLowerCase()} from Friday, because of your letter.` }, `From Friday: ${MOVES[other].plain}, not ${MOVES[moves[0]].plain}. The letter is closed until 1 June.`); home(); }} testID="sgl-swap" /></Appear> : null}</Col> : null}
        <Hair />
        {turn === 'Nothing, more time' || answer === 'Partly' ? <Btn label="Close it again until 1 June" onPress={() => { set({ now: { ...letter, opens: '1 June' }, day: false }, 'Closed again until 1 June.'); home(); }} testID="sgl-again" /> : null}
        <Btn kind={answer === 'Not any more' || turn === 'The wish itself' ? 'main' : 'quiet'} label="Write the next letter" onPress={() => file(() => write(turn === 'The wish itself' ? letter : undefined))} testID="sgl-next-one" />
        <Btn kind="text" label="Keep it, and leave it at that" onPress={() => file(home)} testID="sgl-file" />
      </Page>
    );
  }
  if (view === 'closed' && letter) return (
    <Page back={home} testID="sgl-v6-closed">
      <T v="title" header>{`Closed until ${letter.opens}`}</T>
      <T>{letter.plan ? `Because of it, ${movesOf(letter).map((m) => MOVES[m].plain).join(' and ')} stay in your plan. Form asks nothing else.` : 'It doesn’t touch your plan, and Form asks nothing about it.'}</T>
      {ps === null ? <Btn kind="quiet" label="Add a line without opening it" onPress={() => setPs('')} testID="sgl-ps" /> : worrying(ps) ? <SeeSomeone onBack={() => setPs('')} /> : <Appear><Col g={10}><Field value={ps} onChange={setPs} label="A line to add" placeholder="Today I sat on the rug for an hour." testID="sgl-ps-words" /><Btn label="Slip it in" disabled={ps.trim().length < 3} onPress={() => { set({ now: { ...letter, more: [letter.more, end(ps)].filter(Boolean).join(' ') } }, 'Slipped in. You’ll read it on the day.'); home(); }} testID="sgl-ps-save" /></Col></Appear>}
      <Hair />
      <Btn kind="text" label="Open it early" onPress={() => { quiet(); setView('read'); }} testID="sgl-early" />
      <Btn kind="text" label={letter.plan ? 'Stop it steering my plan' : 'Let it steer my plan'} onPress={() => { set({ now: { ...letter, plan: !letter.plan } }, letter.plan ? 'It is only a letter now.' : 'It steers your plan from today.'); home(); }} testID="sgl-away" />
      <Btn kind="text" label="Throw it away unread" onPress={() => { set({ now: null }, 'Thrown away.'); home(); }} testID="sgl-throw" />
    </Page>
  );
  if (view === 'old' && s.old[old]) return <Page back={() => { setView('home'); setTab('progress'); }}><T c="mute">{`Written on ${s.old[old].written}, opened on ${s.old[old].opens}`}</T><Read letter={s.old[old]} />{s.old[old].answer ? <><Hair my={6} /><T c="mute">On the day you said</T><T v="head">{s.old[old].answer}</T></> : null}</Page>;

  if (tab === 'plan') return <PlanTab onTab={setTab} extra={s.swap ? <T c="mute">{s.swap}</T> : null} />;
  if (tab === 'workout') return <WorkoutTab onTab={setTab} />;
  if (tab === 'coach') return <CoachTab onTab={setTab} />;
  if (tab === 'progress') return <ProgressTab onTab={setTab} under={<Col g={4}><T v="head">Letters</T>{s.old.length ? s.old.map((x, i) => <Tap key={x.written} onPress={() => { setOld(i); setView('old'); }} testID={`sgl-old-${i}`}><Row between g={12}><Col flex><T>{x.written}</T><T v="small" c="mute">{x.answer ?? 'Not answered'}</T></Col><Pic name="arrow-right" c={look.accent} size={k.iconSmall} /></Row></Tap>) : <T c="mute">Letters you have opened are kept here.</T>}</Col>} />;
  return (
    <Page tab="today" onTab={setTab} testID="sgl-v6-today">
      <DateLine /><Changed text={said} onUndo={undo} />
      {letter && s.day ? <Col g={16} p={24} r={look.radius} bg={look.tint}>
        <T c="mute">{`Written on ${letter.written}`}</T><T v="title" header>Your letter opens today</T><Btn label="Read it" onPress={() => { quiet(); setView('read'); }} testID="sgl-open" />
        <Btn kind="text" label="Not today, in a week" onPress={() => set({ day: false, now: { ...letter, opens: '9 March' } }, 'It waits until 9 March.')} testID="sgl-later" />
      </Col> : null}
      <TodaysWorkout onOpen={() => setTab('workout')} />
      {letter && !s.day ? <Tap onPress={() => { quiet(); setView('closed'); }} testID="sgl-closed" label={`Your letter, closed until ${letter.opens}`}><Row g={12}><Pic name="mail" c={look.accent} /><T flex c="mute">{`A letter from you, closed until ${letter.opens}`}</T><Pic name="arrow-right" c={look.accent} size={k.iconSmall} /></Row></Tap> : null}
      {!letter ? <Col g={12}><T v="title" header>Write to yourself, for later</T><T>Say how something goes today and how you’d like it to go. Close it. Read it on a day you choose, and see what has changed.</T><Btn label="Write a letter" onPress={() => write()} testID="sgl-start" /></Col> : null}
    </Page>
  );
}
