// 8. Clinical: every set has a job. The week has a fixed number of sets, and the person shares them out between what they
// want. Moving a set changes the plan, and the change is shown before it is used. The pattern is envelope budgeting.
import { useState } from 'react';
import { CoachTab, DateLine, FRIDAYS, PlanTab, ProgressTab, TODAYS, TodaysWorkout, WorkoutTab } from './app';
import { change, GOAL_LIST, GOALS, MOVES, movesIn, useKept, worrying, type MoveId, type VersionProps } from './data';
import { k } from './tokens';
import { Appear, Btn, Changed, Chip, Chips, Col, Field, Grow, Page, Pair, Pic, Row, SeeSomeone, Sheet, Step, T, Tap, useLook, type TabId } from './ui';

type Job = { id: string; name: string; moves: MoveId[]; sets: number; done: number; view?: string };
type Kept = { total: number; jobs: Job[]; ask: boolean; /** Rested: no sets, and nothing waiting to be made up. */ away: Job[] };
/** Kept back for what no goal uses, so pulling, pushing and legs never drop out of the week. */
const KEEP = 6, REST: MoveId[] = ['row', 'pushup', 'squat', 'calf'], VIEWS = ['Easier', 'The same', 'Harder', 'It hurts'];
const STAIRS: Job = { id: 'stairs', name: GOALS.stairs.short, moves: ['carry', 'lunge'], sets: 12, done: 7, view: 'The same' }, CASE: Job = { id: 'case', name: GOALS.case.short, moves: ['deadlift', 'press'], sets: 8, done: 4 };
const seed = (start: VersionProps['start']): Kept => {
  if (start === 'none') return { total: 30, jobs: [], ask: false, away: [] };
  if (start === 'new') return { total: 30, jobs: [{ ...STAIRS, sets: 6, done: 0, view: undefined }], ask: false, away: [] };
  if (start === 'paused' || start === 'done') return { total: 30, jobs: [CASE], ask: false, away: start === 'paused' ? [STAIRS] : [] };
  return { total: 30, jobs: start === 'hard' ? [{ ...STAIRS, done: 4, view: 'Harder' }, { ...CASE, done: 2 }] : [STAIRS, CASE], ask: start === 'hard', away: [] };
};
/** Shares a job's sets over its movements, first ones first. */
export function share(sets: number, moves: readonly MoveId[]): Partial<Record<MoveId, number>> { return Object.fromEntries(moves.map((m, i) => [m, Math.floor(sets / moves.length) + (i < sets % moves.length ? 1 : 0)])); }
export const spare = (x: Pick<Kept, 'total' | 'jobs'>) => x.total - x.jobs.reduce((n, j) => n + j.sets, 0);
function week(x: Kept): Partial<Record<MoveId, number>> {
  const out: Partial<Record<MoveId, number>> = {}; for (const part of [...x.jobs.map((j) => share(j.sets, j.moves)), share(spare(x), REST)]) for (const [m, n] of Object.entries(part) as [MoveId, number][]) out[m] = (out[m] ?? 0) + n; return out;
}

export default function V8({ start }: VersionProps) {
  const look = useLook(), { s, change: set, undo, said, quiet } = useKept<Kept>(seed(start)), [draft, setDraft] = useState<Kept | null>(null);
  const [tab, setTab] = useState<TabId>('plan'), [open, setOpen] = useState<string | null>(null), [adding, setAdding] = useState(false), [words, setWords] = useState(''), [worry, setWorry] = useState(false), [free, setFree] = useState<{ sets: number; name: string } | null>(start === 'done' ? { sets: STAIRS.sets, name: STAIRS.name } : null);
  const now = draft ?? s, left = spare(now), before = week(s), after = week(now), diffs = (Object.keys(MOVES) as MoveId[]).filter((m) => (before[m] ?? 0) !== (after[m] ?? 0)), changed = draft !== null && diffs.length > 0;
  const tones = [look.accent, look.mid, look.pale], tone = (i: number) => tones[i % tones.length];
  const edit = (id: string, by: number) => { quiet(); setDraft({ ...now, jobs: now.jobs.map((j) => (j.id === id ? { ...j, sets: j.sets + by } : j)) }); }, use = (next: Kept, text: string) => { set(next, text); setDraft(null); };
  const drop = (j: Job, text: string, free_?: boolean) => { set({ jobs: s.jobs.filter((x) => x.id !== j.id), away: free_ ? s.away : [...s.away, { ...j, done: 0 }] }, text); setDraft(null); setOpen(null); if (free_) setFree({ sets: j.sets, name: j.name }); };
  const add = () => {
    if (worrying(words)) { setWorry(true); return; } const known = GOAL_LIST.find((g) => g.short === words), moves = known ? [...new Set(known.parts.flatMap((p) => p.moves))].slice(0, 2) : movesIn(words).slice(0, 2), give = Math.min(free?.sets ?? 4, left - KEEP);
    setDraft({ ...now, jobs: [...now.jobs, { id: known?.id ?? `own${now.jobs.length}`, name: words.trim(), moves: moves.length ? moves : ['squat'], sets: Math.max(1, give), done: 0 }] }); setAdding(false); setWords(''); setFree(null); quiet();
  };
  const full = left <= KEEP;

  if (tab === 'today') return <Page tab="today" onTab={setTab} title="Legs and pulling"><DateLine /><TodaysWorkout onOpen={() => setTab('workout')} />{s.jobs.length ? <Col g={4}><T v="strong">Today’s 14 sets</T><T c="mute">{`${s.jobs.map((j) => `${j.moves.filter((m) => TODAYS.includes(m)).reduce((n, m) => n + MOVES[m].sets, 0)} for ${j.name.toLowerCase()}`).join(', ')}, the rest for general strength.`}</T></Col> : null}</Page>;
  if (tab === 'workout') return <WorkoutTab onTab={setTab} line={(m) => { const j = s.jobs.find((x) => x.moves.includes(m)); return <T v="small" c={j ? 'accent' : 'mute'}>{j?.name ?? 'General strength'}</T>; }} />;
  if (tab === 'coach') return <CoachTab onTab={setTab} />;
  if (tab === 'progress') return <ProgressTab onTab={setTab} under={s.jobs.length ? <Col g={10}><T v="head">Sets done this week</T>{s.jobs.map((j) => <Col key={j.id} g={5}><Row between><T flex>{j.name}</T><T v="strong">{`${j.done} of ${j.sets}`}</T></Row><Col bg={look.soft} r={k.track}><Grow to={Math.min(1, j.done / Math.max(1, j.sets))} h={k.track} bg={look.accent} /></Col></Col>)}<T v="small" c="mute">Sets are the work you put in. They don’t show whether the stairs feel easier.</T></Col> : null} />;
  return (
    <Col flex testID="sgl-v8">
      <Page tab="plan" onTab={(t) => { quiet(); setTab(t); }} g={12} foot={changed ? <Pair g={8}><Col flex><Btn kind="quiet" label="Leave it" onPress={() => setDraft(null)} testID="sgl-discard" /></Col><Col flex><Btn label="Use this" onPress={() => use(now, 'Your week is changed from today.')} testID="sgl-use" /></Col></Pair> : null}>
        <Row between top>
          <Col flex><T v="big">{`${now.total} sets`}</T><T c="mute">{`This week, in ${2} workouts of about ${Math.round(now.total * 1.17)} min`}</T></Col>
          <Tap onPress={() => { quiet(); setOpen(open === 'week' ? null : 'week'); }} open={open === 'week'} label="Change how many sets the week has" center w={k.target} h={k.target} r={k.target} bg={look.soft} testID="sgl-week"><Pic name="settings-2" c={look.accent} size={k.iconSmall} /></Tap>
        </Row>
        {open === 'week' ? <Appear><Col g={8}><T v="small" c="mute">How big is this week?</T><Chips>{[30, 24, 18].map((n) => <Chip key={n} label={`${n} sets`} on={now.total === n} onPress={() => setDraft({ ...now, total: n, jobs: now.jobs.map((j) => ({ ...j, sets: Math.max(1, Math.round(j.sets * n / now.total)) })) })} testID={`sgl-total-${n}`} />)}</Chips></Col></Appear> : null}
        <Row h={k.bar} g={2}>{[...now.jobs.map((j, i) => ({ id: j.id, n: j.sets, c: tone(i) })), { id: 'rest', n: left, c: look.line }].map((x) => <Col key={x.id} h={k.bar} bg={x.c} r={6} style={{ flexGrow: x.n, flexBasis: 0 }} />)}</Row>
        <Changed text={said} onUndo={undo} />
        {s.ask && !draft ? <Appear><Col g={10} p={16} r={look.radius} bg={look.soft}><T v="strong">Last week 13 of 30 sets happened.</T><T v="small" c="mute">Nothing to catch up on. Is this week a normal one?</T><Row g={8} wrap><Chip bg={look.panel} label="Keep 30" onPress={() => set({ ask: false }, 'Kept at 30 sets.')} /><Chip bg={look.panel} label="Make it 18" onPress={() => { set({ ask: false }); setDraft({ ...s, ask: false, total: 18, jobs: s.jobs.map((j) => ({ ...j, sets: Math.round(j.sets * 0.6) })) }); }} testID="sgl-lighter" /></Row></Col></Appear> : null}
        {free ? <Appear><Col g={10} p={16} r={look.radius} bg={look.tint}><T v="strong">{`${free.sets} sets are free, now that “${free.name}” is finished`}</T><Row g={8} wrap>{now.jobs.map((j) => <Chip key={j.id} bg={look.panel} label={`Give them to ${j.name.toLowerCase()}`} onPress={() => { setDraft({ ...now, jobs: now.jobs.map((x) => (x.id === j.id ? { ...x, sets: x.sets + free.sets } : x)) }); setFree(null); quiet(); }} testID={`sgl-free-${j.id}`} />)}<Chip bg={look.panel} label="Something new" onPress={() => { quiet(); setAdding(true); }} /><Chip bg={look.panel} label="General strength" onPress={() => { setFree(null); quiet(); }} /></Row></Col></Appear> : null}
        <Col r={look.radius} bg={look.panel} px={16} py={6} style={look.id === 'clinical' ? ({ boxShadow: k.shadow } as object) : null}>
          {now.jobs.map((j, i) => { const o = open === j.id, split = share(j.sets, j.moves); return (
            <Col key={j.id} py={8} g={4}>
              <Row g={10}>
                <Tap flex onPress={() => { quiet(); setWorry(false); setOpen(o ? null : j.id); }} open={o} label={`${j.name}, ${j.sets} sets`} testID={`sgl-job-${j.id}`}><Row g={10}><Col w={k.dot} h={k.icon} r={4} bg={tone(i)} /><T v="strong" flex>{j.name}</T></Row></Tap>
                <Step what={`sets for ${j.name}`} value={String(j.sets)} onLess={() => edit(j.id, -1)} onMore={() => edit(j.id, 1)} lessOff={j.sets <= 1} moreOff={full} />
              </Row>
              <T v="small" c="mute">{j.moves.map((m) => `${MOVES[m].name} ${split[m]}`).join(', ')}</T>
              {o ? <Appear><Col g={10} pt={6} pb={6}>{worry ? <SeeSomeone onHold={() => { setWorry(false); drop(j, `${j.name} is on hold. Its sets went to general strength.`); }} onBack={() => setWorry(false)} /> : <>
                {j.moves.map((m) => <T key={m} v="small">{`${MOVES[m].name}: ${change(m)}. ${MOVES[m].not}`}</T>)}
                <T v="small" c="mute">In real life, compared with last month</T><Chips>{VIEWS.map((v) => <Chip key={v} label={v} on={j.view === v} onPress={() => { if (v === 'It hurts') { setWorry(true); return; } set({ jobs: s.jobs.map((x) => (x.id === j.id ? { ...x, view: v } : x)) }); if (draft) setDraft({ ...draft, jobs: draft.jobs.map((x) => (x.id === j.id ? { ...x, view: v } : x)) }); }} testID={`sgl-view-${v.replace(/\W/g, '')}`} />)}</Chips>
                {j.view === 'Harder' ? <T v="small" c="mute">Harder happens. More sets may not be the answer, so nothing changes unless you change it. If it stays, ask a doctor or physio.</T> : null}
                <Row g={18} wrap><Btn wide={false} kind="text" label="Rest it" onPress={() => drop(j, `${j.name} rests. Its sets went to general strength and nothing builds up.`)} testID="sgl-away" /><Btn wide={false} kind="text" label="I can do this now" onPress={() => drop(j, `${j.name}: finished.`, true)} testID="sgl-finish" /></Row>
              </>}</Col></Appear> : null}
            </Col>); })}
          <Row g={10} py={8}><Col w={k.dot} h={k.icon} r={4} bg={look.line} /><Col flex><T v="strong">General strength</T><T v="small" c="mute">{full ? `Form keeps ${KEEP} back for pulling, pushing and legs` : 'Rows, push-ups, squats, calf raises'}</T></Col><Col w={k.target}><T v="strong" center>{left}</T></Col></Row>
          {now.away.map((j) => <Row key={j.id} between g={10}><T c="mute" flex>{`${j.name}, resting`}</T><Btn wide={false} kind="text" label="Take it up again" disabled={full} onPress={() => { quiet(); setDraft({ ...now, away: now.away.filter((x) => x.id !== j.id), jobs: [...now.jobs, { ...j, sets: Math.max(1, Math.min(j.sets, left - KEEP)) }] }); }} testID="sgl-pick-up" /></Row>)}
        </Col>
        {changed ? <Appear key={diffs.join()}><Col g={4} p={16} r={look.radius} bg={look.tint}><T v="strong">What changes</T>{diffs.map((m) => <Row key={m} between><T flex>{MOVES[m].name}</T><T>{`${before[m] ?? 0} → ${after[m] ?? 0} sets`}</T></Row>)}</Col></Appear> : null}
        {!now.jobs.length && !draft ? <T c="mute">All of them are for general strength, which is a fine reason. You can also give some to something from your own life.</T> : null}
        {free ? null : <Btn kind="quiet" icon="plus" label={now.jobs.length ? 'Add another' : 'Give some sets a job'} disabled={full || now.jobs.length >= 3} why={now.jobs.length >= 3 ? 'Three at a time, so each gets enough sets to matter.' : 'Take a set from one of the others first.'} onPress={() => { quiet(); setAdding(true); }} testID="sgl-start" />}
      </Page>
      {adding ? <Sheet label="Give sets a job" onClose={() => { setAdding(false); setWorry(false); }}>
        {worry ? <SeeSomeone onBack={() => { setWorry(false); setWords(''); }} /> : <>
          <T v="title" header>What are they for?</T>
          <Field one value={words} onChange={setWords} label="Something from your own life" placeholder="Lifting the bike onto the car" testID="sgl-goal-words" />
          <Chips>{GOAL_LIST.filter((g) => !now.jobs.some((j) => j.id === g.id)).map((g) => <Chip key={g.id} label={g.short} on={words === g.short} onPress={() => setWords(g.short)} testID={`sgl-example-${g.id}`} />)}</Chips>
          {words.trim().length > 4 ? <Appear><T v="small" c="mute">{`Its sets go to ${(GOAL_LIST.find((g) => g.short === words)?.parts.flatMap((p) => p.moves) ?? (movesIn(words).length ? movesIn(words) : (['squat'] as MoveId[]))).filter((x, i, a) => a.indexOf(x) === i).slice(0, 2).map((m) => MOVES[m].plain).join(' and ')}. ${FRIDAYS.length ? 'You see the change before you use it.' : ''}`}</T></Appear> : null}
          <Btn label={`Give it ${Math.max(1, Math.min(free?.sets ?? 4, left - KEEP))} sets`} disabled={words.trim().length < 5} onPress={add} testID="sgl-add" />
        </>}
      </Sheet> : null}
    </Col>
  );
}
