// 4. Standard: what it's for. There is no goal screen. Every exercise in the workout carries its reason, the reason opens in the
// space where the cue stands, and the one question is asked while resting after it. The set controls never move.
import { useEffect, useState } from 'react';
import { CoachTab, DateLine, PlanTab, ProgressTab, TODAYS, TodaysWorkout } from './app';
import { amount, change, MOVES, useKept, worrying, type MoveId, type VersionProps } from './data';
import { Person } from './Person';
import { k } from './tokens';
import { Appear, Btn, Changed, Chip, Chips, Col, Credit, Field, Grow, Hair, Page, Pic, Row, SeeSomeone, Step, T, Tap, useFrame, useLook, type TabId } from './ui';

type Reason = { id: string; ing: string; ask: string; resting?: boolean };
type Kept = { reasons: Reason[]; of: Partial<Record<MoveId, string>>; said: { reason: string; when: string; how: string }[]; logged: { id: MoveId; kg: number; reps: number }[]; /** A finished reason, named until its exercises get another. */ freed?: string };
const REASON: Record<string, Reason> = {
  stairs: { id: 'stairs', ing: 'carrying the shopping upstairs', ask: 'Carried any shopping up lately?' }, floor: { id: 'floor', ing: 'getting up from the floor', ask: 'Been down on the floor lately?' },
  case: { id: 'case', ing: 'lifting the suitcase', ask: 'Lifted a suitcase or a heavy box lately?' }, garden: { id: 'garden', ing: 'a day in the garden', ask: 'Had an afternoon in the garden lately?' }, walk: { id: 'walk', ing: 'long days of walking', ask: 'Been on a longer walk lately?' },
};
const FITS: Record<MoveId, string[]> = { squat: ['garden', 'floor'], lunge: ['stairs', 'floor', 'walk'], deadlift: ['case', 'garden'], carry: ['stairs'], press: ['case'], row: ['case'], pushup: ['floor'], calf: ['walk', 'stairs'] };
const HOW = ['Easier than before', 'About the same', 'Harder', 'Haven’t done it'];
const seed = (start: VersionProps['start']): Kept => {
  const base: Kept = { reasons: [REASON.stairs, REASON.case], of: { lunge: 'stairs', carry: 'stairs', deadlift: 'case', row: 'case', press: 'case' }, logged: [], said: [{ reason: 'stairs', when: '12 February', how: 'About the same' }, { reason: 'case', when: '5 February', how: 'Haven’t done it' }, { reason: 'stairs', when: '22 January', how: 'About the same' }] };
  if (start === 'none') return { reasons: [], of: {}, said: [], logged: [] };
  if (start === 'new') return { ...base, said: [] };
  if (start === 'hard') return { ...base, said: [{ reason: 'stairs', when: 'Friday', how: 'Harder' }, ...base.said] };
  if (start === 'paused') return { ...base, reasons: [{ ...REASON.stairs, resting: true }, REASON.case] };
  return start === 'done' ? { ...base, reasons: [REASON.case], of: { deadlift: 'case', row: 'case', press: 'case' }, freed: REASON.stairs.ing } : base;
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function V4({ start }: VersionProps) {
  const look = useLook(), { calm, height } = useFrame(), stage = Math.max(k.stageLeast, Math.round(height * k.stage)), { s, change: set, undo, said, quiet } = useKept<Kept>(seed(start));
  const [tab, setTab] = useState<TabId>('workout'), [run, setRun] = useState<'off' | 'set' | 'rest' | 'end'>('off'), [i, setI] = useState(0), [n, setN] = useState(1), [kg, setKg] = useState(MOVES[TODAYS[0]].history.at(-1) ?? 0), [reps, setReps] = useState(8), [left, setLeft] = useState(75);
  const [side, setSide] = useState<'cue' | 'why'>('cue'), [open, setOpen] = useState<MoveId | null>(null), [own, setOwn] = useState<string | null>(null), [worry, setWorry] = useState(false), [asked, setAsked] = useState<string[]>([]), [page, setPage] = useState<string | null>(start === 'paused' ? 'stairs' : null), [leaving, setLeaving] = useState(false), [touched, setTouched] = useState<MoveId | null>(null);
  const id = TODAYS[i], m = MOVES[id], why = (x: MoveId) => { const r = s.reasons.find((y) => y.id === s.of[x]); return r && !r.resting ? r : undefined; }, reason = why(id), unit = m.unit === 'reps' ? '' : m.each ? ' kg each' : ' kg';
  useEffect(() => { if (run !== 'rest') return undefined; const t = setInterval(() => setLeft((x) => Math.max(0, x - 1)), 1000); return () => clearInterval(t); }, [run]);
  const load = (x: number) => { setI(x); setN(1); setKg(MOVES[TODAYS[x]].history.at(-1) ?? 0); setReps(parseInt(MOVES[TODAYS[x]].reps, 10)); setSide('cue'); };
  const log = () => { set({ logged: [...s.logged, { id, kg, reps }] }); setLeft(75); setRun(n === m.sets && i === TODAYS.length - 1 ? 'end' : 'rest'); };
  const on = () => { if (n < m.sets) setN(n + 1); else load(i + 1); quiet(); setRun('set'); };
  const give = (x: MoveId, r: Reason | null) => { setOpen(null); setOwn(null); setTouched(x); set({ freed: undefined, reasons: r && !s.reasons.some((y) => y.id === r.id) ? [...s.reasons, r] : s.reasons, of: { ...s.of, [x]: r?.id } }, r ? `${MOVES[x].name} is for ${r.ing}.` : `${MOVES[x].name} needs no special reason.`); };
  const answer = (how: string) => { if (!reason) return; setAsked([...asked, reason.id]); if (how === 'Harder' ) setSide('why'); set({ said: [{ reason: reason.id, when: 'Today', how }, ...s.said] }, `Noted: ${how.toLowerCase()}.`); };

  const chooser = (x: MoveId) => {
    const options = [...new Set([...s.reasons.filter((r) => !r.resting).map((r) => r.id), ...FITS[x]])].map((r) => s.reasons.find((y) => y.id === r) ?? REASON[r]).filter(Boolean);
    return (
      <Appear><Col g={12} p={16} r={look.radius} bg={look.soft}>
        {worry ? <SeeSomeone onBack={() => { setWorry(false); setOwn(''); }} /> : <>
          <T v="small" c="mute">{MOVES[x].like}</T>
          <Chips>{options.map((r) => <Chip key={r.id} bg={look.paper} label={cap(r.ing)} on={s.of[x] === r.id} onPress={() => give(x, r)} testID={`sgl-for-${r.id}`} />)}<Chip bg={look.paper} label="No special reason" on={!s.of[x]} onPress={() => give(x, null)} testID="sgl-for-none" /></Chips>
          {own === null ? <Btn kind="text" label="Something else" onPress={() => setOwn('')} testID="sgl-own" /> : <Row g={8}><Col flex><Field one value={own} onChange={setOwn} label="What is it for?" placeholder="lifting the canoe" testID="sgl-goal-words" /></Col><Btn wide={false} label="Use" disabled={own.trim().length < 4} onPress={() => { if (worrying(own)) { setWorry(true); return; } const ing = own.trim().replace(/^for /i, ''); give(x, { id: ing, ing, ask: `Any news about ${ing}?` }); }} testID="sgl-use" /></Row>}
        </>}
      </Col></Appear>
    );
  };

  if (page) {
    const r = s.reasons.find((x) => x.id === page) ?? REASON[page], mine = (Object.keys(s.of) as MoveId[]).filter((x) => s.of[x] === page), told = s.said.filter((x) => x.reason === page);
    return (
      <Page back={() => { setPage(null); quiet(); }} title={cap(r.ing)} testID="sgl-v4-reason">
        <Changed text={said} onUndo={undo} />
        <Col g={12}>{mine.map((x) => <Col key={x} g={1}><T v="strong">{MOVES[x].name}</T><T>{cap(change(x))}</T><T v="small" c="mute">{MOVES[x].not}</T></Col>)}</Col>
        <T v="small" c="mute">That is what you lift. Whether {r.ing} got easier is what you say below.</T>
        <Hair />
        <T v="head">What you said while resting</T>
        {told.length ? told.map((x, j) => <Row key={j} g={12} between><T>{x.how}</T><T v="small" c="mute">{x.when}</T></Row>) : <T c="mute">Nothing yet. Form asks at most once a workout, after the last set of one of these.</T>}
        {told[0]?.how === 'Harder' ? <T v="small" c="mute">Harder happens. If it keeps getting harder, or it hurts, ask a doctor or physio.</T> : null}
        <Col mt={8} g={0}>
          {r.resting ? <Btn label="Use this reason again" onPress={() => set({ reasons: s.reasons.map((x) => (x.id === r.id ? { ...x, resting: false } : x)) }, 'Back in the workout, starting from today.')} testID="sgl-pick-up" /> : <Btn kind="text" label="Rest this reason for a while" onPress={() => set({ reasons: s.reasons.map((x) => (x.id === r.id ? { ...x, resting: true } : x)) }, 'Resting. The exercises stay, the reason and the question are gone.')} testID="sgl-away" />}
          <Btn kind="text" label="I don’t need a reason for this any more" onPress={() => { const of = { ...s.of }; mine.forEach((x) => delete of[x]); set({ reasons: s.reasons.filter((x) => x.id !== r.id), of, freed: r.ing }, 'Finished. The exercises stay in your plan.'); setTouched(null); setPage(null); setTab('workout'); }} testID="sgl-finish" />
        </Col>
      </Page>
    );
  }
  if (run === 'end') {
    const count = (r: string | undefined) => s.logged.filter((x) => s.of[x.id] === r).length, groups = [...s.reasons.map((r) => [r.ing, count(r.id)] as const), ['no special reason, which is reason enough', count(undefined)] as const].filter(([, c]) => c);
    return (
      <Page title="Done for today" foot={<Btn label="Close" onPress={() => { setRun('off'); load(0); set({ logged: [] }); setTab('today'); }} testID="sgl-close" />}>
        {groups.map(([ing, c]) => <Row key={ing} g={16} base><T v="big">{c}</T><T flex>{`${c === 1 ? 'set' : 'sets'} for ${ing}`}</T></Row>)}
        <T c="mute">Your sets are saved in Progress.</T>
      </Page>
    );
  }
  if (run !== 'off') {
    const resting = run === 'rest', lastSet = n === m.sets, question = resting && lastSet && reason && !asked.length, answered = resting && asked.length > 0 && said, next = lastSet ? MOVES[TODAYS[i + 1]]?.name : `set ${n + 1}`;
    return (
      <Page testID="sgl-v4-set" g={10} back={() => setLeaving(!leaving)} backLabel="Leave" right={<T v="small" c="mute">{`${i + 1} of ${TODAYS.length}`}</T>} foot={resting ? <Btn label={left ? 'Skip the rest' : 'Next'} onPress={on} testID="sgl-log" /> : <Btn label="Log set" onPress={log} testID="sgl-log" />}>
        {leaving ? <Changed text="Leave this workout? The sets you logged are kept." onUndo={undefined} /> : null}
        {leaving ? <Row g={8}><Col flex><Btn kind="quiet" label="Stay" onPress={() => setLeaving(false)} /></Col><Col flex><Btn kind="quiet" label="Leave" onPress={() => { setLeaving(false); setRun('off'); load(0); }} testID="sgl-leave" /></Col></Row> : null}
        <T v="title" header>{m.name}</T>
        <Col h={stage} r={look.radius} bg={question || answered || side === 'why' ? look.tint : look.soft} clip>
          {question ? <Appear><Col p={16} g={10}><T v="strong">{reason.ask}</T><Row wrap g={8}>{HOW.map((h, j) => <Chip key={h} bg={look.paper} label={h} onPress={() => answer(h)} testID={`sgl-answer-${j}`} />)}</Row></Col></Appear>
            : answered ? <Col p={16} g={8}><T v="strong">{said}</T><T>{s.said[0].how === 'Harder' ? 'If it stays that way or hurts, ask a doctor or physio. The workout goes on as planned.' : 'The workout goes on as planned.'}</T><Tap onPress={() => { undo(); setAsked([]); }} testID="sgl-undo"><T v="strong" c="accent">Undo</T></Tap></Col>
              : side === 'cue' ? <Row flex><Col flex p={16} g={8}><T v="head">{m.cue}</T>{reason ? <Tap onPress={() => setSide('why')} testID="sgl-why" label={`For ${reason.ing}. Show why.`}><T c="accent">{`For ${reason.ing}`}</T></Tap> : <Tap onPress={() => setSide('why')} testID="sgl-why"><T c="accent">What is it for?</T></Tap>}</Col><Col w={190}><Person motion={m.motion} at={0.5} plays={calm || resting ? 0 : 1} playKey={i} high={stage} look={look.id} behind={look.soft} marks label={`3D person doing a ${m.name.toLowerCase()}`} /></Col></Row>
                : <Col p={16} g={6}>{reason ? <><T v="strong">{cap(reason.ing)}</T><T>{`${m.like} ${cap(change(id))}.`}</T><T v="small" c="mute">{m.not}</T></> : <><T v="strong">Yours to say</T><T>{m.like}</T><T v="small" c="mute">Add a reason from the workout list, or leave it as it is.</T></>}<Tap onPress={() => setSide('cue')} testID="sgl-cue"><T c="accent">Back to the cue</T></Tap></Col>}
        </Col>
        <Col g={10} mt={4}>
          <Row between><T v="strong">{resting ? `Next: ${next}` : `Set ${n} of ${m.sets}`}</T>{resting ? <T v="strong" c="accent">{`Rest ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</T> : null}</Row>
          <Grow to={resting ? left / 75 : n / m.sets} h={k.track} bg={look.accent} />
          {m.unit === 'kg' ? <Row between><T c="mute">Weight</T><Step what="weight" value={`${kg}${unit}`} onLess={() => setKg(Math.max(0, kg - 1))} onMore={() => setKg(kg + 1)} /></Row> : null}
          <Row between><T c="mute">Reps</T><Step what="reps" value={String(reps)} onLess={() => setReps(Math.max(1, reps - 1))} onMore={() => setReps(reps + 1)} /></Row>
        </Col>
      </Page>
    );
  }
  if (tab === 'today') { const names = s.reasons.filter((r) => !r.resting && TODAYS.some((x) => s.of[x] === r.id)).map((r) => r.ing); return <Page tab="today" onTab={setTab} title="Legs and pulling today"><DateLine /><TodaysWorkout onOpen={() => setTab('workout')} />{names.length ? <T c="mute">{`Part of it is for ${names.join(' and ')}.`}</T> : null}<Credit /></Page>; }
  if (tab === 'plan') return <PlanTab onTab={setTab} />;
  if (tab === 'coach') return <CoachTab onTab={setTab} />;
  if (tab === 'progress') return <ProgressTab onTab={setTab} under={s.reasons.length ? <Col g={4}><T v="head">What you train for</T>{s.reasons.map((r) => <Tap key={r.id} onPress={() => { quiet(); setPage(r.id); }} testID={`sgl-reason-${r.id}`}><Row between g={10}><T flex c={r.resting ? 'mute' : 'ink'}>{cap(r.ing)}{r.resting ? ', resting' : ''}</T><Pic name="arrow-right" c={look.accent} size={k.iconSmall} /></Row></Tap>)}</Col> : null} />;
  return (
    <Page title="Legs and pulling" tab="workout" onTab={setTab} testID="sgl-v4-list" foot={<Btn label="Start workout" onPress={() => { load(0); setAsked([]); quiet(); setRun('set'); }} testID="sgl-start-workout" />} g={14}>
      {!s.reasons.length ? <T c="mute">Each exercise can say what it’s for. Tap one to give it a reason from your own life. None is fine too.</T> : null}
      {said && !touched ? <Changed text={said} onUndo={undo} /> : null}
      {s.freed ? <T c="mute">{`${cap(s.freed)} doesn’t need a reason any more. Tap an exercise to train it for something else, or leave it.`}</T> : null}
      {TODAYS.map((x) => { const r = why(x), o = open === x; return (
        <Col key={x} g={8}>
          <Row g={12}>
            <Col w={k.mini} h={k.mini} r={k.mini} bg={look.soft} clip><Person motion={MOVES[x].motion} at={0.52} high={k.mini} wide={k.mini} look={look.id} behind={look.soft} label="" /></Col>
            <Col flex><Row between g={8}><T v="strong" flex>{MOVES[x].name}</T><T v="small" c="mute">{`${MOVES[x].sets} × ${MOVES[x].reps}`}</T></Row>
              <Tap onPress={() => { quiet(); setOwn(null); setOpen(o ? null : x); }} open={o} testID={`sgl-reason-of-${x}`} label={`${MOVES[x].name}: ${r ? `for ${r.ing}` : 'no reason given'}. Change it.`}><Row g={6}><T c={r ? 'accent' : 'mute'}>{r ? `For ${r.ing}` : amount(x)}</T><Pic name={o ? 'chevron-up' : 'chevron-down'} c={r ? look.accent : look.mute} size={k.iconSmall} /></Row></Tap></Col>
          </Row>
          {o ? chooser(x) : touched === x ? <Changed text={said} onUndo={undo} /> : null}
        </Col>); })}
      <Credit />
    </Page>
  );
}
