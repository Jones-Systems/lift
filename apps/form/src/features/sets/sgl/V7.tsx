// 7. Refined: a rehearsal. After the sets comes a small, safe version of the real thing. It is made of three settings, and the
// person makes one of them bigger at a time. Closer means the rehearsal is nearer full size, which is still not the real thing.
// The pattern is how music and theatre rehearse: a small version first, whole, and one change per run.
import { useState } from 'react';
import { View } from 'react-native';
import { CoachTab, DateLine, PlanTab, ProgressTab, TodaysWorkout, WorkoutTab } from './app';
import { GOAL_LIST, movesIn, MOVES, useKept, worrying, type GoalId, type VersionProps } from './data';
import type { MotionId } from './motions';
import { Person } from './Person';
import { k } from './tokens';
import { Appear, Btn, Changed, Chip, Chips, Col, Credit, Field, Hair, Page, Pic, Row, SeeSomeone, Sideways, T, Tap, useFrame, useLook, type TabId } from './ui';

type Dial = { name: string; steps: readonly string[] };
type Piece = { id: string; name: string; motion: MotionId; at: number; dials: readonly Dial[]; how: string; leaves: string; safe?: string };
type Run = { when: string; set: readonly number[]; how: string; real?: boolean };
type Kept = { piece: Piece | null; set: readonly number[]; runs: Run[]; status: 'on' | 'away' | 'done'; ran: boolean };
const PIECES: Record<GoalId, Piece> = {
  stairs: { id: 'stairs', name: 'Shopping up two flights', motion: 'lunge', at: 0.8, how: 'Two weights, one low step. Up and down until the steps are done.', leaves: 'Real bags swing, and there is a door at the top.', dials: [{ name: 'Bags', steps: ['2 kg each', '4 kg each', '6 kg each', '8 kg each'] }, { name: 'Steps', steps: ['10', '20', '34'] }, { name: 'Stops', steps: ['Two', 'One', 'None'] }] },
  floor: { id: 'floor', name: 'Up from the floor', motion: 'lunge', at: 0.5, how: 'Down slowly, a breath, then up through one leg.', leaves: 'At home there is a rug, and you may be holding something.', safe: 'Only with someone in the house and something solid beside you.', dials: [{ name: 'Start', steps: ['From a bench', 'From a low step', 'From two cushions', 'From the mat'] }, { name: 'Hands', steps: ['Both', 'One', 'None'] }, { name: 'Times', steps: ['Once', 'Twice', 'Three times'] }] },
  case: { id: 'case', name: 'Suitcase overhead', motion: 'reach', at: 0.5, how: 'One weight in both hands. Pick it up, pause at your chest, put it up.', leaves: 'A real case is wide, and people are waiting.', dials: [{ name: 'Weight', steps: ['4 kg', '6 kg', '8 kg', '11 kg'] }, { name: 'Up to', steps: ['Your chest', 'Your forehead', 'Overhead'] }, { name: 'Times', steps: ['Once', 'Twice'] }] },
  garden: { id: 'garden', name: 'A day in the garden', motion: 'hinge', at: 0.5, how: 'Work low, stand up, move along. No hurry.', leaves: 'A garden goes on for hours. This doesn’t.', dials: [{ name: 'Time', steps: ['5 min', '10 min', '15 min'] }, { name: 'Height', steps: ['At a bench', 'Knee height', 'Down on the mat'] }, { name: 'Load', steps: ['Nothing', '5 kg', '10 kg'] }] },
  walk: { id: 'walk', name: 'The coast path in May', motion: 'toes', at: 0.45, how: 'Up and down a low step, at walking pace.', leaves: 'The path is uneven, and it lasts all day.', dials: [{ name: 'Pack', steps: ['Empty', '3 kg', '6 kg'] }, { name: 'Time', steps: ['5 min', '10 min', '15 min'] }, { name: 'Shoes', steps: ['Gym shoes', 'The boots'] }] },
};
const own = (name: string): Piece => ({ id: 'own', name, motion: MOVES[movesIn(name)[0] ?? 'squat'].motion, at: 0.5, how: 'A small version of it, whole, from start to end.', leaves: 'Only you know what the real one adds.', dials: [{ name: 'Weight', steps: ['Nothing', 'Light', 'Nearly real'] }, { name: 'Times', steps: ['Once', 'Twice', 'Three times'] }, { name: 'Rests', steps: ['Two', 'One', 'None'] }] });
const RUNS: Run[] = [{ when: '26 February', set: [1, 1, 1], how: 'Comfortable' }, { when: '19 February', set: [1, 1, 0], how: 'About right' }, { when: '12 February', set: [1, 0, 0], how: 'About right' }, { when: '5 February', set: [0, 0, 0], how: 'Comfortable' }];
const seed = (start: VersionProps['start']): Kept => {
  const on: Kept = { piece: PIECES.stairs, set: [2, 1, 1], runs: RUNS, status: 'on', ran: false };
  if (start === 'none') return { ...on, piece: null, set: [], runs: [] };
  if (start === 'new') return { ...on, set: [0, 0, 0], runs: [] };
  if (start === 'hard') return { ...on, set: [1, 1, 1], runs: [{ when: '26 February', set: [2, 1, 1], how: 'Too much' }, { ...RUNS[1], set: [1, 1, 1] }, ...RUNS.slice(2)] };
  if (start === 'done') return { ...on, status: 'done', set: [3, 2, 2], runs: [{ when: 'Sunday', set: [], how: 'Went well', real: true }, { when: '26 February', set: [3, 2, 2], how: 'About right' }, { ...RUNS[1], set: [3, 2, 1] }, { ...RUNS[2], set: [3, 1, 1] }, { ...RUNS[3], set: [2, 1, 1] }] };
  return { ...on, status: start === 'paused' ? 'away' : 'on' };
};
/** How many settings grew since the last run. More than one, and nobody can tell which of them made it hard. */
export const grew = (set: readonly number[], last?: readonly number[]): number => (last ? set.filter((n, i) => n > (last[i] ?? 0)).length : 0);
export const smaller = (set: readonly number[]): number[] => set.map((n) => Math.max(0, n - 1));
const low = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);

/** Where a setting stands: a dot for each size, filled up to the one in use. */
function Sizes({ of, at, label }: { of: number; at: number; label?: string }) {
  const look = useLook();
  return <View accessible={!!label} accessibilityLabel={label}><Row g={5}>{Array.from({ length: of }, (_, i) => <Col key={i} w={k.dot} h={k.dot} r={k.dot} bg={i <= at ? look.accent : look.line} />)}</Row></View>;
}

export default function V7({ start }: VersionProps) {
  const look = useLook(), { calm, height } = useFrame(), { s, change: set, undo, said, quiet } = useKept<Kept>(seed(start)), p = s.piece;
  const [tab, setTab] = useState<TabId>('today'), [view, setView] = useState<'home' | 'choose' | 'do' | 'how'>('home'), [open, setOpen] = useState<number | null>(null), [words, setWords] = useState(''), [worry, setWorry] = useState(false), [how, setHow] = useState<string | null>(null), [plays, setPlays] = useState(0), [playKey, setPlayKey] = useState(0), [real, setReal] = useState(false), [menu, setMenu] = useState(false);
  const last = s.runs.find((r) => !r.real), full = !!p && s.set.every((n, i) => n === p.dials[i].steps.length - 1), more = grew(s.set, last?.set), backed = p && last?.how === 'Too much' ? p.dials.filter((_, i) => s.set[i] < last.set[i]).map((d) => d.name.toLowerCase()) : [], home = () => { setView('home'); setTab('today'); setWorry(false); setHow(null); setOpen(null); setMenu(false); };
  const at = (i: number, n: number) => s.set.map((q, j) => (j === i ? n : q));
  const begin = (x: Piece) => { set({ piece: x, set: x.dials.map(() => 0), runs: [], status: 'on', ran: false }, 'Set to its smallest size.'); setWords(''); home(); };
  const save = (nextSet: readonly number[], text: string) => { set({ runs: [{ when: 'Today', set: s.set, how: how ?? 'About right' }, ...s.runs.filter((r) => r.when !== 'Today' || r.real)], set: nextSet, ran: true }, text); home(); };

  if (view === 'choose') { const known = GOAL_LIST.find((g) => g.short === words); return (
    <Page back={home} foot={worry ? null : <Btn label="Make a small version" disabled={words.trim().length < 5} onPress={() => { if (worrying(words)) setWorry(true); else begin(known ? PIECES[known.id] : own(words.trim())); }} testID="sgl-add" />}>
      {worry ? <SeeSomeone onBack={() => { setWorry(false); setWords(''); }} /> : <><T v="title" header>What would you like to rehearse?</T><Field one value={words} onChange={setWords} label="Something from your own life" placeholder="Getting the boat up the slipway" testID="sgl-goal-words" /><Chips>{GOAL_LIST.map((g) => <Chip key={g.id} label={g.short} on={words === g.short} onPress={() => setWords(g.short)} testID={`sgl-example-${g.id}`} />)}</Chips>
        {words.trim().length > 4 ? <Appear><T c="mute">{`Made of three settings: ${(known ? PIECES[known.id] : own(words)).dials.map((d) => d.name.toLowerCase()).join(', ')}. You decide how big each one is.`}</T></Appear> : null}</>}
    </Page>
  ); }
  if (view === 'do' && p) return (
    <Page back={() => setView('home')} testID="sgl-v7-do" foot={<Btn label="I’ve done it" onPress={() => setView('how')} testID="sgl-ran" />}>
      <Col r={look.radius} bg={look.soft} clip><Person motion={p.motion} at={p.at} plays={plays} playKey={playKey} onDone={() => setPlays(0)} high={Math.round(height * 0.32)} look={look.id} behind={look.soft} label={`3D person: ${p.name}`} />
        <Tap onPress={() => { setPlays(2); setPlayKey(playKey + 1); }} label="Show the movement again" center w={k.target} h={k.target} r={k.target} bg={look.paper} style={{ position: 'absolute', right: k.dot, bottom: k.dot }}><Pic name="play" c={look.accent} size={k.iconSmall} /></Tap></Col>
      <T v="title" header>Once, in your own time</T>
      {p.safe ? <T v="strong">{p.safe}</T> : null}
      <Row g={22} wrap>{p.dials.map((d, i) => <Col key={d.name}><T v="small" c="mute">{d.name}</T><T v="head">{d.steps[s.set[i]]}</T></Col>)}</Row>
      <T>{p.how}</T>
      <Credit />
    </Page>
  );
  if (view === 'how' && p) {
    const grow = p.dials.flatMap((d, i) => (s.set[i] < d.steps.length - 1 ? [{ i, to: s.set[i] + 1, d }] : [])), back = p.dials.flatMap((d, i) => (s.set[i] > 0 ? [{ i, to: s.set[i] - 1, d }] : []));
    const row = (id: string, a: string, b: string | null, press: () => void) => <Tap key={id} onPress={press} py={9} testID={id}><Row between g={12}><Col flex><T v="head">{a}</T>{b ? <T c="mute">{b}</T> : null}</Col><Pic name="arrow-right" c={look.accent} size={k.iconSmall} /></Row></Tap>;
    const one = (i: number, to: number, d: Dial) => row(`sgl-next-${i}`, d.name, `${d.steps[s.set[i]]}, next time ${low(d.steps[to])}`, () => save(at(i, to), `On Friday: ${d.name.toLowerCase()} ${low(d.steps[to])}, the rest the same.`));
    return (
      <Page back={() => { if (worry) setWorry(false); else if (how) setHow(null); else setView('do'); }} scrollKey={how ?? ''} testID="sgl-v7-how">
        {worry ? <SeeSomeone onHold={() => { set({ status: 'away' }, 'Rehearsals are on hold.'); home(); }} onBack={() => setWorry(false)} />
          : !how ? <><T v="title" header>How was it?</T><Col>{['Comfortable', 'About right', 'Too much', 'It hurt'].map((x, i) => row(`sgl-how-${i}`, x, null, () => { if (i === 3) setWorry(true); else setHow(x); }))}</Col></>
            : how === 'Too much' ? <><T v="title" header>What was too much?</T><T c="mute">It goes back one size. That is what sizes are for.</T><Col>{back.map(({ i, to, d }) => one(i, to, d))}{back.length ? row('sgl-next-all', 'All of it', 'Everything one size smaller', () => save(smaller(s.set), 'On Friday everything is one size smaller.')) : row('sgl-next-all', 'It is at its smallest', 'Leave it out for a while and keep the sets', () => { set({ status: 'away' }, 'Resting. Your sets go on.'); home(); })}</Col></>
              : <><T v="title" header>And next time?</T><T c="mute">One change at a time, so you can tell what made the difference.</T><Col>{row('sgl-next-same', 'The same again', null, () => save(s.set, 'On Friday the same again.'))}{grow.map(({ i, to, d }) => one(i, to, d))}</Col></>}
      </Page>
    );
  }
  if (tab === 'plan') return <PlanTab onTab={setTab} extra={p && s.status === 'on' ? <T c="mute">{`After the sets, today and on Friday, about 5 minutes: a rehearsal of “${p.name}”.`}</T> : null} />;
  if (tab === 'workout') return <WorkoutTab onTab={setTab} />;
  if (tab === 'coach') return <CoachTab onTab={setTab} />;
  if (tab === 'progress') return !p ? <ProgressTab onTab={setTab} /> : (
    <Page tab="progress" onTab={(t) => { quiet(); setReal(false); setTab(t); }} title="Rehearsals" testID="sgl-v7-log">
      <T c="mute">{p.name}</T><Changed text={said} onUndo={undo} />
      {s.runs.length ? <Col g={14}>
        <Row g={10}><Col flex={1.7} />{p.dials.map((d) => <Col key={d.name} flex><T v="small" c="mute" most={k.tabMost}>{d.name}</T></Col>)}</Row>
        {s.runs.map((r, i) => <Row key={`${r.when}${i}`} g={10} top><Col flex={1.7}><T v="strong">{r.when}</T><T v="small" c="mute">{r.how}</T></Col>{r.real ? <Col flex={3}><T v="strong" c="accent">For real</T></Col> : p.dials.map((d, j) => <Col key={d.name} flex pt={8}><Sizes of={d.steps.length} at={r.set[j]} label={`${d.name}: ${d.steps[r.set[j]]}`} /></Col>)}</Row>)}
      </Col> : <T>No rehearsals yet. The first one is after today’s sets.</T>}
      <Hair /><T c="mute">{`All dots filled is full size. That is still a rehearsal: ${low(p.leaves)}`}</T>
      {real ? <Appear><Col g={10}><T v="head">How did the real one go?</T><Chips>{['Went well', 'So-so', 'Harder than here', 'It hurt'].map((x) => <Chip key={x} label={x} onPress={() => { setReal(false); if (x === 'It hurt') { setView('how'); setWorry(true); return; } set({ runs: [{ when: 'Today', set: [], how: x, real: true }, ...s.runs] }, `Noted: ${x.toLowerCase()}.`); }} testID={`sgl-real-${x.replace(/\W/g, '')}`} />)}</Chips></Col></Appear> : <Btn kind="quiet" label="I did it for real" onPress={() => { quiet(); setReal(true); }} testID="sgl-real" />}
    </Page>
  );
  return (
    <Page tab="today" onTab={(t) => { quiet(); setTab(t); }} testID="sgl-v7-today">
      <DateLine>{p && s.status === 'on' ? <Tap onPress={() => setMenu(!menu)} label="Change the rehearsal" open={menu} center w={k.tap} testID="sgl-menu"><Pic name="ellipsis" c={look.accent} /></Tap> : null}</DateLine>
      {menu ? <Appear><Col px={16} py={6} r={look.radius} bg={look.soft}><Btn kind="text" label="Rehearse something else" onPress={() => { quiet(); setMenu(false); setView('choose'); }} testID="sgl-change" /><Btn kind="text" label="Rest it for a while" onPress={() => { setMenu(false); set({ status: 'away' }, 'Resting. Your sets go on, and nothing builds up.'); }} testID="sgl-away" /><Btn kind="text" label="I don’t need to rehearse this now" onPress={() => { setMenu(false); set({ status: 'done' }, 'Finished, by your own account.'); }} testID="sgl-finish" /></Col></Appear> : null}
      <Changed text={said} onUndo={undo} />
      {!p ? <Col g={14}><T v="title" header>Is there something you’d like to rehearse?</T><T>A small version of something from your own life, for the last five minutes of a workout. You make it bigger, one thing at a time.</T><Sideways g={8}>{GOAL_LIST.map((g) => <Chip key={g.id} label={g.short} onPress={() => begin(PIECES[g.id])} testID={`sgl-start-${g.id}`} />)}</Sideways><Btn kind="quiet" label="Something of my own" onPress={() => { quiet(); setView('choose'); }} testID="sgl-start" /></Col>
        : s.status === 'away' ? <Col g={12}><T v="title" header>{p.name}</T><T c="mute">Resting. When you take it up again it starts from that day, at the size you choose.</T><Btn kind="quiet" label="Take it up again" onPress={() => set({ status: 'on' }, 'Taken up again, from today.')} testID="sgl-pick-up" /><Btn kind="text" label="Take it up one size smaller" onPress={() => set({ status: 'on', set: smaller(s.set) }, 'Taken up again, one size smaller.')} testID="sgl-pick-up-small" /></Col>
          : s.status === 'done' ? <Col g={12}><T v="title" header>No more rehearsals for this one</T><T>{`${p.name}. You said you don’t need them now. The exercises stay in your plan.`}</T><Btn label="Rehearse something else" onPress={() => { quiet(); setView('choose'); }} testID="sgl-next-one" /><Btn kind="text" label="One more, to keep it" onPress={() => set({ status: 'on' }, 'Back after today’s sets.')} testID="sgl-again" /></Col>
            : <Col g={10}>
              <Col g={2}><T c="mute">{s.ran ? 'Friday, after your sets' : 'After today’s sets, a rehearsal'}</T><T v="title" header>{p.name}</T></Col>
              {backed.length && !said ? <T c="mute">{`Last time was too much. One size smaller now: ${backed.join(', ')}.`}</T> : null}
              <Col>{p.dials.map((d, i) => { const o = open === i; return (
                <Col key={d.name}>{i ? <Hair /> : null}<Tap onPress={() => { quiet(); setOpen(o ? null : i); }} open={o} py={8} label={`${d.name}: ${d.steps[s.set[i]]}. Change it.`} testID={`sgl-dial-${i}`}><Row g={12}><T c="mute" style={{ minWidth: k.mini }}>{d.name}</T><T v="head" flex>{d.steps[s.set[i]]}</T><Sizes of={d.steps.length} at={s.set[i]} /></Row></Tap>
                  {o ? <Appear><Col pb={12}><Chips>{d.steps.map((x, n) => <Chip key={x} label={x} on={n === s.set[i]} onPress={() => set({ set: at(i, n) })} testID={`sgl-size-${n}`} />)}</Chips></Col></Appear> : null}</Col>); })}</Col>
              {more > 1 ? <Appear><T c="mute">{`${more === 2 ? 'Two' : 'Three'} things are bigger than last time. If it gets hard, you won’t know which one did it.`}</T></Appear> : full ? <T c="mute">{`This is full size. What it leaves out: ${low(p.leaves)}`}</T> : null}
              {p.safe ? <T c="mute">{p.safe}</T> : null}
              <Btn label={s.ran ? 'Look at it' : 'Open the rehearsal'} onPress={() => { quiet(); setPlays(calm ? 0 : 2); setPlayKey(playKey + 1); setView('do'); }} testID="sgl-open" />
            </Col>}
      <TodaysWorkout onOpen={() => setTab('workout')} plain={!!p && s.status === 'on'} />
      {p && s.runs.length ? <Tap onPress={() => { quiet(); setTab('progress'); }} testID="sgl-log-all"><T v="small" c="accent">{s.ran ? 'Today and earlier rehearsals' : 'Earlier rehearsals'}</T></Tap> : null}
    </Page>
  );
}
