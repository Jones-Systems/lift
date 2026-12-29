// The rest of the app round a goal, so each take can be found where it lives: a small Today, Plan, Workout, Coach and
// Progress for the sample person. A take replaces the tabs it changes and leaves the others as they are.
import { useState, type ReactNode } from 'react';
import { amount, MOVES, TODAY, type MoveId } from './data';
import { Person } from './Person';
import { k } from './tokens';
import { Btn, Chips, Chip, CoachAsks, Col, Grow, Hair, Page, Pic, Row, T, Tap, useFrame, useLook, type TabId } from './ui';

export const TODAYS: readonly MoveId[] = ['squat', 'lunge', 'deadlift', 'row', 'pushup'];
export const FRIDAYS: readonly MoveId[] = ['squat', 'lunge', 'carry', 'press', 'pushup', 'calf'];
export const setsOf = (ids: readonly MoveId[]) => ids.reduce((n, id) => n + MOVES[id].sets, 0);

/** Today's workout: its movements shown by the 3D person, as on the app's own Today. It opens the workout and never starts it. */
export function TodaysWorkout({ onOpen, note, plain }: { onOpen: () => void; note?: string; /** One line, without the figures. */ plain?: boolean }) {
  const look = useLook(), { width } = useFrame(), size = Math.min(k.mini, Math.floor((width - look.gutter * 2 - 32) / TODAYS.length) - 5);
  return (
    <Tap onPress={onOpen} testID="sgl-open-workout" p={16} r={look.radius} bg={look.soft} label="Open today’s workout" g={10}>
      <Row g={14}>
        <Col flex g={2}><T v="strong">Legs and pulling</T><T v="small" c="mute">{note ?? `35 min · ${setsOf(TODAYS)} sets`}</T></Col>
        <Pic name="arrow-right" c={look.accent} size={k.iconSmall} />
      </Row>
      {plain ? null : <Row between>{TODAYS.map((id) => <Col key={id} w={size} h={size} r={size} bg={look.paper} clip><Person motion={MOVES[id].motion} at={0.52} high={size} wide={size} look={look.id} behind={look.paper} label="" /></Col>)}</Row>}
    </Tap>
  );
}
const WEEK = [['Mon', 1], ['Tue', 2], ['Wed', 3], ['Thu', 4], ['Fri', 5], ['Sat', 6], ['Sun', 7]] as const;
/** The app's week, quietly: today filled, the other training day tinted. */
export function DateLine({ children }: { children?: ReactNode }) {
  const look = useLook();
  return (
    <Col g={8}>
      <Row between minH={k.tap}><T v="small" c="mute">{TODAY}</T>{children}</Row>
      <Row between>{WEEK.map(([d, n]) => <Col key={d} center g={4}><T v="tag" c="mute" most={k.tabMost}>{d}</T><Col center w={k.day} h={k.day} r={k.day} bg={n === 2 ? look.accent : n === 5 ? look.tint : undefined}><T v="small" most={k.tabMost} c={n === 2 ? 'on' : 'ink'}>{n}</T></Col></Col>)}</Row>
    </Col>
  );
}

type TabProps = { onTab: (t: TabId) => void; extra?: ReactNode; under?: ReactNode };
export function PlanTab({ onTab, extra, under }: TabProps) {
  const day = (name: string, ids: readonly MoveId[]) => (
    <Col g={6}><Row between><T v="head">{name}</T><T v="small" c="mute">{`${setsOf(ids)} sets`}</T></Row><T c="mute">{ids.map((id) => MOVES[id].name).join(', ')}</T></Col>
  );
  return <Page title="Plan" tab="plan" onTab={onTab}>{extra}{day('Today', TODAYS)}<Hair />{day('Friday', FRIDAYS)}<Hair /><Col g={6}><T v="head">Sunday</T><T c="mute">A walk, as long as you like</T></Col>{under}</Page>;
}
export function WorkoutTab({ onTab, extra, line }: TabProps & { line?: (id: MoveId) => ReactNode }) {
  const [on, setOn] = useState(false), [at, setAt] = useState(0), look = useLook(), id = TODAYS[Math.floor(at / 3)] ?? TODAYS[0], m = MOVES[id];
  if (on) return (
    <Page back={() => setOn(false)} backLabel="Leave workout" foot={<Btn label={at >= TODAYS.length * 3 - 1 ? 'Finish' : 'Log set'} onPress={() => { if (at >= TODAYS.length * 3 - 1) { setOn(false); setAt(0); } else setAt(at + 1); }} testID="sgl-log" />}>
      <T v="title" header>{m.name}</T>{line?.(id)}<T c="mute">{m.cue}</T>
      <Row g={26} mt={16}><Col><T v="big">{amount(id).replace('no weight', '0 kg')}</T><T v="small" c="mute">weight</T></Col></Row>
      <T v="head">{`Set ${(at % 3) + 1} of ${m.sets}, ${m.reps}`}</T>
      <Grow to={(at % 3 + 1) / m.sets} h={k.track} bg={look.accent} />
    </Page>
  );
  return (
    <Page title="Legs and pulling" tab="workout" onTab={onTab} foot={<Btn label="Start workout" onPress={() => { setAt(0); setOn(true); }} testID="sgl-start-workout" />}>
      {extra}
      {TODAYS.map((x) => <Col key={x} g={2}><Row between g={12}><T v="strong" flex>{MOVES[x].name}</T><T v="small" c="mute">{`${MOVES[x].sets} × ${MOVES[x].reps}`}</T></Row>{line?.(x) ?? <T v="small" c="mute">{amount(x)}</T>}</Col>)}
    </Page>
  );
}
export function CoachTab({ onTab, extra }: TabProps) {
  const [said, setSaid] = useState<string | null>(null);
  const reply: Record<string, string> = { 'I have less time': 'Then do the first three movements. That is a full workout too. Nothing else in the week moves.', 'My legs are tired': 'Take two sets instead of three today, with the same weights.' };
  return (
    <Page title="Coach" tab="coach" onTab={onTab}>
      {extra}
      <CoachAsks ask="How is today looking?" answers={['I have less time', 'My legs are tired', 'All good']} said={said} onSay={setSaid} />
      {said ? <Col g={4}><T v="strong">{`You: ${said}`}</T><T>{reply[said] ?? 'Good to know. Today stays as it is.'}</T></Col> : null}
    </Page>
  );
}
export function ProgressTab({ onTab, extra, under }: TabProps) {
  const [id, setId] = useState<MoveId>('squat'), look = useLook(), m = MOVES[id], top = Math.max(...m.history);
  return (
    <Page title="Progress" tab="progress" onTab={onTab}>
      {extra}
      <Chips>{(['squat', 'deadlift', 'carry', 'press'] as MoveId[]).map((x) => <Chip key={x} label={MOVES[x].name} on={x === id} onPress={() => setId(x)} />)}</Chips>
      <Col g={8}>
        <T v="head">{amount(id)}</T>
        <Row g={6} end h={96}>{m.history.map((n, i) => <Col key={i} flex h={96} style={{ justifyContent: 'flex-end' }}><Grow tall to={Math.max(0.06, n / top)} h={14} bg={i === m.history.length - 1 ? look.accent : look.line} r={5} /></Col>)}</Row>
        <T v="small" c="mute">{`Nine weeks. ${amount(id, 0)} in January.`}</T>
      </Col>
      {under}
    </Page>
  );
}
