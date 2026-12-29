// 6. The wrist keeps the pace and the person keeps the count. During a set it says Lower, Hold, Stand with a tap at each change, the way
// a metronome helps a musician. The crown makes it slower or quicker. Afterwards it asks how many, and never claims to have counted.
import { useEffect, useRef, useState } from 'react';
import { clockText, didText, loadText, setText, MOVES } from './logic';
import { Noted, PhoneClash, Row1, setsWord, upper, useCovered, useDay, WristClash } from './bits';
import { Page, WristButton, WristScreen } from './shells';
import { useHands, useSide, useTwl, type Take } from './store';
import { REFINED } from './tokens';
import { Box, Button, I, Level, P, Tap, useCalm, useLook, W } from './ui';

/** The pace of a movement, with the lowering as long as this person likes it. */
function usePace(move: number) { const { prefs, setPref } = useTwl(), [down, hold, up] = MOVES[move].pace, mine = Number(prefs.down ?? down); return { parts: [mine, hold, up] as const, words: MOVES[move].paceWords, down: mine, slower: (by: number) => setPref('down', String(Math.min(6, Math.max(2, mine + by)))) }; }
/** Goes round the three parts once a second. With reduced motion it does not run by itself: the taps carry it and the words stand still. */
function useBeat(on: boolean, parts: readonly number[]) {
  const [beat, setBeat] = useState({ part: 0, left: parts[0], rounds: 0 }), now = useRef(parts); now.current = parts;
  useEffect(() => { if (!on) return undefined; setBeat({ part: 0, left: now.current[0], rounds: 0 }); const id = setInterval(() => setBeat((b) => (b.left > 1 ? { ...b, left: b.left - 1 } : { part: (b.part + 1) % 3, left: now.current[(b.part + 1) % 3], rounds: b.rounds + (b.part === 2 ? 1 : 0) })), 1000); return () => clearInterval(id); }, [on]);
  return beat;
}
function Wrist() {
  const { s, act, open, setOpen, go } = useTwl(), look = useLook(), calm = useCalm(), x = useSide('watch'), { t, row, last } = x, pace = usePace(row.move), running = open === 'pace' && t.phase === 'set', beat = useBeat(running, pace.parts), count = open?.startsWith('count') || open === 'fix', covered = useCovered('wrist');
  const start = () => act({ t: 'start' }), begin = () => setOpen('pace'), stop = () => setOpen('count');
  if (t.phase !== 'ready' && count) return <Count />;
  const next = () => { x.begin(); setOpen(null); };
  const hands = t.phase === 'ready' ? { pinch: start } : t.phase === 'done' ? {} : x.resting ? { pinch: next, crown: (by: number) => x.rest(by * 15) } : running ? { pinch: stop, crown: (by: number) => pace.slower(by) } : { pinch: begin, crown: (by: number) => pace.slower(by) };
  return <Screens {...{ hands, s, act, go, setOpen, look, calm, x, t, row, last, pace, running, beat, covered, start, begin, stop, next }} />;
}
type Hand = Parameters<typeof useHands>[0];
type ScreensProps = { hands: Hand; s: ReturnType<typeof useTwl>['s']; act: ReturnType<typeof useTwl>['act']; go: ReturnType<typeof useTwl>['go']; setOpen: (x: string | null) => void; look: ReturnType<typeof useLook>; calm: boolean; x: ReturnType<typeof useSide>; t: ReturnType<typeof useSide>['t']; row: ReturnType<typeof useSide>['row']; last: ReturnType<typeof useSide>['last']; pace: ReturnType<typeof usePace>; running: boolean; beat: { part: number; left: number; rounds: number }; covered: boolean; start: () => void; begin: () => void; stop: () => void; next: () => void };
function Screens({ hands, s, act, go, setOpen, look, calm, x, t, row, last, pace, running, beat, covered, start, begin, stop, next }: ScreensProps) {
  useHands(hands);
  if (t.phase === 'ready') return <WristScreen title="Form" j="between"><Box px={6} pt={6} g={4}><W s="title2">Full body</W><W s="body" soft>The watch keeps the pace. You keep the count.</W></Box><WristButton say="Begin" on={start} main id="wrist-start" /></WristScreen>;
  if (t.phase === 'done') return <WristScreen title="Done" j="between"><Box px={6} pt={6} g={4}><W s="title2">{setsWord(t.rows.filter((r) => r.did).length)}</W><W s="body" soft>As you counted them</W></Box><WristButton say="Close" on={() => { act({ t: 'clear' }); go('form'); }} main /></WristScreen>;
  if (s.clash) return <WristScreen title="Rest" j="between"><WristClash lead="Your phone had another count" /><WristButton say="Next set" on={next} main /></WristScreen>;
  if (x.resting) return (
    <WristScreen title={t.phase === 'over' ? 'Rest is over' : 'Rest'} j="between">
      <Box px={6} g={2}><W s={t.phase === 'over' ? 'title2' : 'hero'} num={t.phase !== 'over'} lines={2}>{t.phase === 'over' ? (row.n === 1 ? MOVES[row.move].name : setText(row)) : clockText(t.left)}</W><W s="cap1" soft lines={2}>{x.away ? 'Phone out of reach. The count is kept here.' : s.joined.length ? 'Your phone has it all again.' : `Then ${row.n === 1 ? MOVES[row.move].name : setText(row).toLowerCase()}`}</W></Box>
      <Box row g={6}>{last && t.phase !== 'over' ? <WristButton say="Fix the last count" quiet id="wrist-last" f={1} on={() => setOpen('count:last')}><W s="cap1" strong lines={1}>{covered ? 'Last set' : `${last.did!.reps} reps`}</W><I n="pencil" s={16} c={look.faceSoft} /></WristButton> : null}<WristButton say={t.phase === 'over' ? 'Next set' : 'Go'} main on={next} id="wrist-go" f={t.phase === 'over' ? 1 : undefined} w={t.phase === 'over' ? undefined : 64} /></Box>
    </WristScreen>
  );
  if (!running) return (
    <WristScreen title={setText(row)} j="between">
      <Box px={6} g={2}><W s="title3" font={undefined} strong lines={2}>{MOVES[row.move].name}</W><W s="cap1" soft lines={1}>{covered ? 'Your own count' : `${t.draft.reps} at ${loadText(t.draft.load)}`}</W></Box>
      <Box row a="end" g={6} px={4}>{pace.parts.map((n, i) => <Box key={pace.words[i]} f={Math.max(n, 1.7)} a="start" g={2}><W s="foot1" soft lines={1}>{pace.words[i]}</W><Box h={8} w="100%" r={4} bg={i ? look.faceQuiet : look.glow} /><W s="title3" num>{n}</W></Box>)}</Box>
      <WristButton say="Start the pace" on={begin} main id="wrist-pace" />
    </WristScreen>
  );
  return (
    <Box f={1}>
      {calm ? null : <Box at={{ r: 0, l: 0, t: 0, b: 0 }} j="end"><Level key={`${beat.part}`} tall bg={look.faceQuiet} w="100%" r={0} share={beat.part === 0 ? (beat.left - 1) / pace.parts[0] : beat.part === 2 ? 1 - (beat.left - 1) / pace.parts[2] : 0.02} slow /></Box>}
      <WristScreen title={covered ? setText(row) : `${t.draft.load ? loadText(t.draft.load) : setText(row)}`} j="between">
        {calm ? <Box px={6} g={4}>{pace.words.map((word, i) => <Box key={word} row j="between" a="baseline"><W s="title2">{word}</W><W s="title3" num soft>{pace.parts[i]}</W></Box>)}</Box> : <Box px={6}><W s="large">{pace.words[beat.part]}</W><W s="hero" num soft>{beat.left}</W></Box>}
        <WristButton say="I’m done" on={stop} main id="wrist-log" quiet />
      </WristScreen>
    </Box>
  );
}
/** How many? The person says; the crown and two large keys set it. Also used to put the last count right. */
function Count() {
  const { open, setOpen } = useTwl(), look = useLook(), x = useSide('watch'), { t, row, last } = x, fixing = (open === 'count:last' || open === 'fix') && !!last, about = fixing ? last! : row, [n, setN] = useState(fixing ? last!.did!.reps : t.draft.reps);
  const save = () => { if (fixing) x.fix(last!.id, { reps: n, load: last!.did!.load }); else x.log({ reps: n, load: t.draft.load }); setOpen(null); };
  useHands({ crown: (by) => setN((v) => Math.max(0, v + by)), pinch: save });
  return (
    <WristScreen title={fixing ? `Set ${about.n} was` : 'How many?'} j="between">
      <Box row a="center" j="between" mt={14}>
        <WristButton say="One fewer" quiet w={52} h={64} r={20} on={() => setN((v) => Math.max(0, v - 1))}><I n="minus" s={22} c={look.face} /></WristButton><W s="hero" num>{n}</W><WristButton say="One more" quiet w={52} h={64} r={20} on={() => setN((v) => v + 1)}><I n="plus" s={22} c={look.face} /></WristButton>
      </Box>
      <Box px={6}><W s="cap2" soft center lines={2}>{fixing ? MOVES[about.move].name : `${about.plan.reps} planned, ${loadText(t.draft.load)}`}</W></Box>
      <WristButton say={fixing ? 'Save' : 'Keep it'} on={save} main id="wrist-keep" />
    </WristScreen>
  );
}

function Strip() {
  const { s } = useTwl(), look = useLook(), x = useSide('phone'), { t, row } = x, pace = usePace(row.move), covered = useCovered('lock'), over = t.phase === 'over';
  if (t.phase === 'done') return <P s="lead" strong tight>Full body, done</P>;
  return (
    <Box g={10}>
      <Box row a="center" g={10}>
        <Box f={1}><P s="lead" strong tight lines={1}>{x.resting ? (over ? 'Rest is over' : 'Resting') : MOVES[row.move].name}</P><P s="small" soft tight lines={1}>{x.away ? 'Watch out of reach. The pace goes on there.' : `${setText(row)}${covered ? '' : `, ${didText(t.draft)}`}`}</P></Box>
        {x.resting && !over ? <P s="big" num tight>{clockText(t.left)}</P> : <Tap id="strip-log" say={over ? 'Next set' : 'Done, as planned'} on={() => (over ? x.begin() : x.log())} minH={48} px={20} r={24} j="center" bg={look.action}><P s="body" strong tight c={look.onAction}>{over ? 'Next set' : 'Done'}</P></Tap>}
      </Box>
      {x.resting ? <Box h={6} r={3} bg={look.quiet} hide><Level share={x.share} bg={look.action} h={6} r={3} slow /></Box> : <Box row g={6}>{pace.parts.map((n, i) => <Box key={pace.words[i]} f={n} g={4}><Box h={6} r={3} bg={i ? look.line : look.action} /><P s="small" soft tight lines={1}>{pace.words[i]} {n}</P></Box>)}</Box>}
      {s.note?.kind === 'fix' ? <P s="small" soft tight>Last count changed to {s.note.text}</P> : null}
    </Box>
  );
}
const Lead = () => { const look = useLook(), { row, resting } = useSide('phone'), pace = usePace(row.move); return <P s="small" strong tight c={look.glow} lines={1}>{resting ? 'Rest' : pace.parts.join('·')}</P>; };
const Trail = () => { const look = useLook(), { t, row, resting } = useSide('phone'); return <P s="small" strong tight num font={look.strong} c={look.face} lines={1}>{resting ? (t.phase === 'over' ? 'Go' : clockText(t.left)) : `${row.n}/${row.of}`}</P>; };
function Island() {
  const look = useLook(), x = useSide('phone'), { t, row } = x, pace = usePace(row.move);
  return <Box pt={46} px={22} pb={20} g={10}><Box row j="between"><P s="lead" strong tight c={look.face} lines={1}>{x.resting ? 'Rest' : MOVES[row.move].name}</P><P s="lead" num tight font={look.strong} c={look.glow}>{x.resting ? clockText(t.left) : setText(row)}</P></Box><Box row g={6}>{pace.parts.map((n, i) => <Box key={pace.words[i]} f={n} g={4}><Box h={6} r={3} bg={i ? look.faceQuiet : look.glow} /><P s="small" tight c={look.faceSoft} lines={1}>{pace.words[i]} {n}</P></Box>)}</Box></Box>;
}
function LockWidget() {
  const d = useDay();
  return <Box w={172} h={76} j="center" testID="lock-widget"><P s="small" soft tight lines={1}>{d.day === 'missed' ? 'Whenever you like' : `${d.next.day} at ${d.next.time}`}</P><P s="lead" tight font={useLook().title} lines={1}>Upper body</P></Box>;
}
/** The quietest widget of the ten: on a free day it only says that it is free. */
function Widget() {
  const d = useDay(), { row } = useSide('phone'), { act, go } = useTwl();
  if (d.busy) return <Box f={1} j="between"><P s="head" tight lines={3}>{MOVES[row.move].name}</P><P s="small" soft tight>{setText(row)}</P></Box>;
  if (d.ready) return <Tap say="Open Full body" on={() => { act({ t: 'start' }); go('wrist'); }} f={1} j="between"><P s="head" tight>Full body</P><P s="small" soft tight>36 minutes, at your own pace</P></Tap>;
  return <Box f={1} j="between"><P s="head" tight lines={3}>{d.done ? 'Done for today' : d.day === 'missed' ? 'Upper body, when you’re ready' : 'A free day'}</P><P s="small" soft tight lines={2}>{d.day === 'missed' ? 'It starts where you left off' : `Next is ${d.next.day}`}</P></Box>;
}
/** Found on the movement’s own page: its pace, and feeling it on the wrist. */
function Form() {
  const { s, act, go, setOpen } = useTwl(), look = useLook(), x = useSide('phone'), pace = usePace(0), on = s.parts.watch;
  const key = (say: string, icon: 'minus' | 'plus', by: number) => <Tap say={say} id={`pace-${icon}`} on={() => pace.slower(by)} w={54} h={54} r={27} a="center" j="center" bg={look.quiet}><I n={icon} c={look.action} /></Tap>;
  return (
    <Page title="Romanian deadlift" lead="Slow on the way down, a short hold, then stand."
      foot={on ? <><Button say={x.busy ? 'Back to the watch' : 'Try it on the watch'} id="form-start" on={() => { if (!x.busy) act({ t: 'start' }); go('wrist'); if (x.t.phase !== 'rest') setOpen('pace'); }} /><Button say="Turn the pace off" plain id="turn-off" on={() => act({ t: 'parts', parts: { watch: false, lock: false, home: false }, text: 'The pace is off, everywhere' })} /></> : <Button say="Feel it on my wrist" id="turn-on" on={() => act({ t: 'parts', parts: { watch: true, lock: true, home: true } })} />}>
      <Noted kinds={['parts', 'fix']} /><PhoneClash />
      <Box g={14}>
        <Box row g={6}>{pace.parts.map((n, i) => <Box key={pace.words[i]} f={n} g={8}><Box h={56} r={16} bg={i ? look.quiet : look.action} a="center" j="center"><P s="head" num c={i ? look.ink : look.onAction}>{n}</P></Box><P s="small" soft lines={1}>{pace.words[i]}</P></Box>)}</Box>
        <Box row a="center" j="between">{key('One second quicker down', 'minus', -1)}<P s="body" center>{upper(`${pace.down} seconds on the way down`)}</P>{key('One second slower down', 'plus', 1)}</Box>
      </Box>
      <P s="body" soft>The watch taps you at each change. It can’t see your reps, so you tell it how many when you finish.</P>
      {on ? <Box><Row1 name="Show the pace on the lock screen" on={s.parts.lock} change={(v) => act({ t: 'parts', parts: { lock: v } })} /><Row1 name="Cover reps and weights when locked" id="part-hide" on={s.hide} change={(v) => act({ t: 'hide', on: v })} /></Box> : null}
    </Page>
  );
}
export const V6: Take = { n: 6, title: '6. Refined: the wrist keeps the pace', look: REFINED, lead: 'wrist', feels: { over: 'two slow taps, rest is over', log: 'one tap, count kept' }, Wrist, Strip, Lead, Trail, Island, Widget, LockWidget, widget: 'small', Form };
