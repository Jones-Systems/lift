// 2. Standard: the hard part. A goal is a few moments in a row, shown by the 3D person. The person marks the moment that is
// hard, the plan leans that way, and getting closer means the mark moves. The pattern is a musician marking the hard bars.
import { useState } from 'react';
import { CoachTab, DateLine, PlanTab, ProgressTab, TodaysWorkout, WorkoutTab } from './app';
import { change, GOAL_LIST, GOALS, MOVES, movesIn, understand, useKept, worrying, type GoalId, type MoveId, type Part, type VersionProps } from './data';
import type { MotionId } from './motions';
import { Person } from './Person';
import { k } from './tokens';
import { Appear, Btn, Changed, Chip, Chips, Col, Credit, Field, Hair, Page, Pair, Pic, Row, SeeSomeone, Sideways, T, Tap, useFrame, useLook, type TabId } from './ui';

type Mark = { when: string; part: string | null };
type Kept = { goal: GoalId | null; own: string | null; parts: readonly Part[]; marks: Mark[]; move: MoveId | null; status: 'none' | 'on' | 'away' | 'done' };
const NONE: Kept = { goal: null, own: null, parts: [], marks: [], move: null, status: 'none' };
const seed = (start: VersionProps['start']): Kept => {
  if (start === 'none') return NONE;
  const on: Kept = { goal: 'floor', own: null, parts: GOALS.floor.parts, marks: [{ when: '12 January', part: 'push' }, { when: '9 February', part: 'foot' }], move: 'lunge', status: 'on' };
  if (start === 'new') return { ...on, marks: [], move: null };
  if (start === 'hard') return { ...on, marks: [...on.marks, { when: 'Today', part: 'push' }], move: 'pushup' };
  return start === 'paused' ? { ...on, status: 'away' } : start === 'done' ? { ...on, status: 'done', marks: [...on.marks, { when: 'Today', part: null }], move: null } : on;
};
const MOMENTS: { id: MotionId; name: string; at: number; moves: MoveId[] }[] = [
  { id: 'low', name: 'Get down low', at: 0.5, moves: ['squat'] }, { id: 'lunge', name: 'One foot in front, then up', at: 0.55, moves: ['lunge'] }, { id: 'hinge', name: 'Bend and pick up', at: 0.5, moves: ['deadlift'] },
  { id: 'reach', name: 'Reach overhead', at: 0.5, moves: ['press'] }, { id: 'toes', name: 'Push off your toes', at: 0.45, moves: ['calf'] }, { id: 'floor', name: 'Push up off the floor', at: 0.02, moves: ['pushup'] },
];

export default function V2({ start }: VersionProps) {
  const look = useLook(), { height, calm } = useFrame(), { s, change: set, undo, said, quiet } = useKept<Kept>(seed(start));
  const first = s.marks.at(-1)?.part ?? s.parts[0]?.id ?? null;
  const [tab, setTab] = useState<TabId>('today'), [view, setView] = useState<'home' | 'goal' | 'choose' | 'own' | 'still'>(s.status === 'on' ? 'goal' : 'home'), [at, setAt] = useState<string | null>(first), [plays, setPlays] = useState(calm ? 0 : 1), [playKey, setPlayKey] = useState(0);
  const [words, setWords] = useState(''), [picked, setPicked] = useState<MotionId[]>([]), [worry, setWorry] = useState(false), [menu, setMenu] = useState(false);
  const part = s.parts.find((p) => p.id === at) ?? s.parts[0], hard = s.marks.at(-1)?.part ?? null, hardPart = s.parts.find((p) => p.id === hard), name = s.own ?? (s.goal ? GOALS[s.goal].words : '');
  const due = s.status === 'on' && s.marks.length > 0 && s.marks.at(-1)?.when !== 'Today';
  const show = (id: string) => { setAt(id); setPlays(calm ? 0 : 1); setPlayKey((x) => x + 1); };
  const begin = (parts: readonly Part[], goal: GoalId | null, own: string | null) => { quiet(); set({ goal, own, parts, marks: [], move: null, status: 'on' }); setAt(parts[0].id); setPlays(calm ? 0 : 1); setPlayKey((x) => x + 1); setView('goal'); };
  const mark = (p: Part) => { const m = p.moves[0]; set({ marks: [...s.marks.filter((x) => x.when !== 'Today'), { when: 'Today', part: p.id }], move: m }, `${MOVES[m].name}: one more set on ${MOVES[m].days.replace(', ', ' and ')}.`); };
  const home = () => { setMenu(false); setView('home'); setTab('today'); };

  if (view === 'choose') return (
    <Page back={home} title="What would you like to do more easily?" testID="sgl-choose">
      {GOAL_LIST.map((g) => (
        <Tap key={g.id} onPress={() => begin(g.parts, g.id, null)} testID={`sgl-pick-${g.id}`} label={g.words}>
          <Row g={14}><Col w={76} h={76} r={k.target} bg={look.soft} clip><Person motion={g.parts[1].motion} at={g.parts[1].at} high={76} look={look.id} behind={look.soft} label="" /></Col><T flex>{g.words}</T></Row>
        </Tap>
      ))}
      <Btn kind="quiet" label="Something else" onPress={() => { setWords(''); setPicked([]); setWorry(false); setView('own'); }} testID="sgl-own" />
      <Credit />
    </Page>
  );
  if (view === 'own') {
    const heard = movesIn(words), known = words.trim().length > 5, auto = MOMENTS.filter((m) => heard.includes(m.moves[0])).map((m) => m.id), on = picked.length ? picked : auto;
    const next = () => { if (worrying(words)) { setWorry(true); return; } begin(MOMENTS.filter((m) => on.includes(m.id)).map((m) => ({ id: m.id, name: m.name, motion: m.id, at: m.at, moves: m.moves })), null, words.trim()); };
    return (
      <Page back={() => setView('choose')} title="In your own words" foot={worry ? null : <Btn label="Show me the parts" disabled={!known || !on.length} why={known ? 'Pick at least one moment that is in it.' : undefined} onPress={next} testID="sgl-next" />}>
        {worry ? <SeeSomeone onBack={() => { setWorry(false); setWords(''); }} /> : <>
          <Field value={words} onChange={setWords} label="What you would like to do" placeholder="Get in and out of the rowing boat" testID="sgl-goal-words" />
          {known ? <Appear><Col g={12}><T v="strong">{understand(words).some((h) => h.move) ? 'Form thinks these moments are in it. Is that right?' : 'Which of these moments are in it?'}</T>
            <Row wrap g={12}>{MOMENTS.map((m) => { const yes = on.includes(m.id); return <Tap key={m.id} role="checkbox" on={yes} label={m.name} onPress={() => setPicked(yes ? on.filter((x) => x !== m.id) : [...on, m.id])} w="30%" g={6}><Col h={96} r={look.radius} bg={yes ? look.tint : look.soft} clip><Person motion={m.id} at={m.at} high={96} look={look.id} behind={yes ? look.tint : look.soft} label="" /></Col><Row g={4} top>{yes ? <Pic name="check" c={look.accent} size={k.iconSmall} /> : null}<T v="small" c={yes ? 'accent' : 'mute'} flex>{m.name}</T></Row></Tap>; })}</Row></Col></Appear> : null}
          <Credit />
        </>}
      </Page>
    );
  }
  if (view === 'goal' && part) {
    const isHard = hard === part.id;
    return (
      <Page testID="sgl-v2-goal" back={home} backLabel="Today" right={<Tap onPress={() => setMenu(!menu)} label="Change this goal" open={menu} center w={k.tap} testID="sgl-menu"><Pic name="ellipsis" c={look.accent} /></Tap>}
        foot={due && !said ? <Pair g={8}><Col flex><Btn kind="quiet" label="Still hard here" onPress={() => { show(hard ?? part.id); setView('still'); }} testID="sgl-still" /></Col><Col flex><Btn label="It has moved" onPress={() => { set({ marks: [...s.marks, { when: 'Today', part: null }] }, 'Tap the part that is hard now, or leave it if nothing is.'); }} testID="sgl-moved" /></Col></Pair>
          : isHard ? null : <Btn label="This is the hard part" onPress={() => mark(part)} testID="sgl-mark" />} g={12}>
        {menu ? <Appear><Col px={16} py={6} r={look.radius} bg={look.soft}>
          <Btn kind="text" label="Choose something else" onPress={() => { setMenu(false); setView('choose'); }} testID="sgl-change" />
          <Btn kind="text" label="Rest this goal" onPress={() => { set({ status: 'away' }, 'Resting. The extra set is out and nothing builds up.'); home(); }} testID="sgl-away" />
          <Btn kind="text" label="Nothing about it is hard now" onPress={() => { set({ marks: [...s.marks.filter((x) => x.when !== 'Today'), { when: 'Today', part: null }], move: null, status: 'done' }); home(); }} testID="sgl-finish" />
        </Col></Appear> : null}
        <T v="strong" c="mute">{name}</T>
        <Col r={look.radius} bg={look.soft} clip>
          <Person motion={part.motion} at={part.at} plays={plays} playKey={playKey} onDone={() => setPlays(0)} high={Math.round(height * (height < k.tallPhone ? 0.23 : 0.3))} look={look.id} behind={look.soft} marks={isHard} label={`3D person: ${part.name}`} />
          <Tap onPress={() => show(part.id)} label="Show the movement again" center w={k.target} h={k.target} r={k.target} bg={look.paper} style={{ position: 'absolute', right: k.dot, bottom: k.dot }}><Pic name="play" c={look.accent} size={k.iconSmall} /></Tap>
        </Col>
        <Row g={10} between><T v="title" header flex>{part.name}</T>{isHard ? <Row g={6}><Pic name="flag" c={look.accent} size={k.iconSmall} /><T v="small" c="accent">Hard part</T></Row> : null}</Row>
        <Changed text={said} onUndo={undo} />
        {isHard && !said ? <T v="small" c="mute">{`${MOVES[part.moves[0]].name} trains this: ${change(part.moves[0])}.`}</T> : null}
        {!s.marks.length && !said ? <T v="small" c="mute">Go through the parts. Where does it get hard?</T> : null}
        <Sideways g={10} label="The parts, in order">{s.parts.map((p, i) => { const on = p.id === part.id, h = hard === p.id; return (
          <Tap key={p.id} onPress={() => show(p.id)} on={on} label={`${i + 1}. ${p.name}${h ? ', the hard part' : ''}`} w={124} g={6} testID={`sgl-part-${p.id}`}>
            <Col h={98} r={look.radius} bg={on ? look.tint : look.soft} clip><Person motion={p.motion} at={p.at} high={98} look={look.id} behind={on ? look.tint : look.soft} label="" />{h ? <Col style={{ position: 'absolute', left: k.dot, top: k.dot }}><Pic name="flag" c={look.accent} size={k.iconSmall} /></Col> : null}</Col>
            <T v="small" c={on ? 'accent' : 'mute'}>{p.name}</T>
          </Tap>); })}</Sideways>
        {s.marks.length > 1 ? <Col g={8} mt={8}><T v="strong">Where it was hard</T>{s.marks.map((m) => <Row key={m.when} g={12} top><T v="small" c="mute" style={{ minWidth: k.dateCol }}>{m.when}</T><T flex>{s.parts.find((p) => p.id === m.part)?.name ?? 'Nowhere in particular'}</T></Row>)}</Col> : null}
        <Hair />
        <T v="small" c="mute">{s.goal === 'floor' ? 'Practise the parts here. Try the whole thing only with someone in the house and something solid beside you.' : 'Form can see what you lift, not how this goes at home. That part is yours to say.'}</T>
        <Credit />
      </Page>
    );
  }
  if (view === 'still' && hardPart) {
    const other = hardPart.moves.find((m) => m !== s.move) ?? (hardPart.moves[0] === 'squat' ? 'lunge' : 'squat'), keep = () => set({ marks: [...s.marks, { when: 'Today', part: hard }] }, 'Noted: still hard in the same place.');
    return (
      <Page back={() => setView('goal')} title="Same place as three weeks ago">
        {worry ? <SeeSomeone onHold={() => { set({ status: 'away' }, 'On hold. The extra set is out.'); home(); }} onBack={() => setWorry(false)} /> : <>
          <T>{`${hardPart.name} is still the hard part. In those weeks: ${MOVES[s.move ?? hardPart.moves[0]].plain}, ${change(s.move ?? hardPart.moves[0])}. More weight doesn’t always show up here straight away, and sometimes it doesn’t.`}</T>
          <Btn label="Keep going the same way" onPress={() => { keep(); setView('goal'); }} testID="sgl-keep" />
          <Btn kind="quiet" label={`Try ${MOVES[other].plain} for it instead`} onPress={() => { set({ marks: [...s.marks, { when: 'Today', part: hard }], move: other }, `The extra set is now ${MOVES[other].name.toLowerCase()}.`); setView('goal'); }} testID="sgl-swap" />
          <Btn kind="text" label="It hurts when I do this" onPress={() => setWorry(true)} testID="sgl-hurts" />
        </>}
      </Page>
    );
  }
  if (tab === 'plan') return <PlanTab onTab={setTab} extra={s.status === 'on' && s.move ? <Tap onPress={() => setView('goal')} p={16} r={look.radius} bg={look.tint}><T v="strong">{`One more set of ${MOVES[s.move].plain}`}</T><T v="small" c="mute">{`Because this is the hard part: ${hardPart?.name.toLowerCase() ?? ''}`}</T></Tap> : null} />;
  if (tab === 'workout') return <WorkoutTab onTab={setTab} />;
  if (tab === 'coach') return <CoachTab onTab={setTab} />;
  if (tab === 'progress') return <ProgressTab onTab={setTab} />;
  return (
    <Page tab="today" onTab={setTab} testID="sgl-v2-today">
      <DateLine /><Changed text={said} onUndo={undo} />
      {s.status === 'on' && part ? (
        <Tap onPress={() => setView('goal')} testID="sgl-open-goal" label={`Open your goal: ${name}`} g={12}>
          <T v="title">{name}</T>
          <Row g={14} r={look.radius} bg={look.soft} clip><Col w={128}><Person motion={(hardPart ?? part).motion} at={(hardPart ?? part).at} high={132} look={look.id} behind={look.soft} label="" /></Col><Col flex g={2}><T v="small" c="mute">{hardPart ? 'The hard part now' : 'Not marked yet'}</T><T v="strong">{hardPart?.name ?? 'Where does it get hard?'}</T></Col></Row>
        </Tap>
      ) : s.status === 'away' ? <Col g={10}><T v="head" c="mute">{name}</T><T c="mute">Resting. Your plan is back to its usual sets. When you pick this up, you mark the hard part afresh.</T><Btn kind="quiet" label="Pick it up again" onPress={() => { set({ status: 'on' }, 'Picked up again, starting from today.'); setView('goal'); }} testID="sgl-pick-up" /></Col>
        : s.status === 'done' ? <Col g={10}><T v="title">No hard part left</T><T>{`${name}. That is how you see it today. Form keeps the movements in your plan at their usual sets.`}</T><Btn label="Look at another one" onPress={() => setView('choose')} testID="sgl-next-one" /><Btn kind="quiet" label="It’s hard again somewhere" onPress={() => { set({ status: 'on' }); setView('goal'); }} /></Col>
          : <Col g={12}><T v="title">Is there something you’d like to do more easily?</T><T c="mute">Pick it, see the parts it is made of, and mark the one that is hard. Your plan leans that way.</T><Btn label="Choose something" onPress={() => setView('choose')} testID="sgl-start" /></Col>}
      <TodaysWorkout onOpen={() => setTab('workout')} note={s.status === 'on' && s.move ? `With one more set of ${MOVES[s.move].plain}` : undefined} />
      {s.status === 'on' ? <Credit /> : null}
    </Page>
  );
}
