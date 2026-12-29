// 1. No separate warm-up. The first exercise starts from nothing and climbs to the working weight on one stair. The stair is also
// the control: tap a step to start there. Every step is done with the same controls in the same places.
import { useState } from 'react';
import { amount, LIFTS, live, PARTS, WIND, WORDS, type Item, type WindId } from './data';
import { End, LiftScreen, Menu, SetPanel, Shell, Stage, Stages, StageTop, type Any } from './common';
import { allDone, stepsOf, useFlow, type Flow, type State } from './flow';
import { Box, Button, Changed, Chip, Chips, Figure, Foot, Glyph, Scroll, T, Tap, Title, useRoomy, useShort } from './kit';
import type { VersionProps } from './SetMwu';

type X = { from: number; asked: boolean };
type Rung = { id: string; big: string; small: string; said: string; kind: 'body' | 'light' | 'real'; item?: Item; slot?: number };
const mine = (f: Any) => live(f.s.items as Item[]).filter((i) => i.key !== 'walk' && i.key !== 'reach');
function rungs(f: Any): Rung[] {
  const steps = stepsOf(f.s, 0), kg = f.s.kg[0];
  return [
    ...mine(f).map((i): Rung => ({ id: i.key, big: '0', small: PARTS[i.id].name.split(' ').pop()!.toLowerCase(), said: `${PARTS[i.id].name}, no weight, ${amount(i)}`, kind: 'body', item: i })),
    ...steps.filter((x) => x.light).map((x): Rung => ({ id: `l${x.slot}`, big: String(x.kg), small: `× ${x.reps}`, said: `${x.kg} kilos, ${x.reps} times, lighter`, kind: 'light', slot: x.slot })),
    { id: 'real', big: String(kg), small: `${LIFTS[0].sets} × ${LIFTS[0].low}`, said: `${kg} kilos, ${LIFTS[0].sets} sets of ${LIFTS[0].low}, the sets that count`, kind: 'real' },
  ];
}
/** Steps that rise to the working weight. */
function Stair({ all, at, from = 0, high, onPick }: { all: Rung[]; at: number; from?: number; high: number; onPick: (i: number) => void }) {
  const least = useRoomy() ? 74 : 56;
  return (
    <Box row items="flex-end" g={6} high={high}>
      {all.map((r, i) => {
        const now = i === at, past = i < at && i >= from, passed = i < from, share = 0.42 + (0.58 * i) / Math.max(1, all.length - 1);
        return (
          <Tap key={r.id} id={`rung-${i}`} role="tab" on={now} label={`${r.said}${past ? ', done' : passed ? ', passed over' : ''}`} onPress={() => onPick(i)} fill={1} tall={48} low items="center" pb={4} r={18} high={Math.max(least, Math.round(high * share))} bg={now ? 'ink' : passed ? undefined : r.kind === 'real' ? 'accent' : 'tint'} ring={passed ? 'line' : now ? 'ink' : r.kind === 'real' ? 'accent' : 'tint'} dim={passed ? 0.6 : undefined}>
            {past ? <Glyph name="check" ink="accent" small /> : <T kind="head" tab ink={now || r.kind === 'real' ? 'paper' : 'ink'} maxFontSizeMultiplier={1.2}>{r.big}</T>}
            <T kind="tab" ink={now || r.kind === 'real' ? 'paper' : 'soft'} numberOfLines={1}>{r.small}</T>
          </Tap>
        );
      })}
    </Box>
  );
}

/** Past the steps without a bar. */
const bodiesDone = (s: State<X>) => ({ items: s.items.map((i) => (i.state === 'on' ? { ...i, state: 'done' as const } : i)) });

export function V1({ state }: VersionProps) {
  const f = useFlow<X>(state, 'workout', { from: 0, asked: false }, {
    prep: { stage: 'lift' }, body: { stage: 'lift' }, light: bodiesDone, rest: bodiesDone, away: bodiesDone,
    heavy: (s) => ({ stage: 'lift', items: s.items.map((i) => (i.state === 'on' ? { ...i, state: 'done' as const } : i)), step: 2, reps: 8, warmed: 80, log: allDone(s).slice(0, 2) }),
    set: (s) => ({ items: s.items.map((i) => (i.state === 'on' ? { ...i, state: 'done' as const } : i)) , stage: 'lift', step: 2, reps: 8, warmed: 80, log: allDone(s).slice(0, 2), x: { from: 0, asked: true } }),
  });
  return <Stages f={f} home={<Home f={f} />} lift={<Climb f={f} />} end={<Ending f={f} />} />;
}

function Home({ f }: { f: Flow<X> }) {
  const all = rungs(f), at = Math.min(f.s.x.from, all.length - 1), r = all[at], short = useShort(), roomy = useRoomy();
  const begin = () => {
    const gone = all.slice(0, at), bodies = gone.filter((g) => g.item).map((g) => g.item!.key), lights = gone.filter((g) => g.slot !== undefined).map((g) => `0-${g.slot}`), dropped = [...f.s.dropped, ...lights], steps = stepsOf({ ...f.s, dropped }, 0);
    f.put({ items: f.s.items.map((i) => (bodies.includes(i.key) ? { ...i, state: 'off' } : i)), dropped, stage: 'lift', lift: 0, step: 0, reps: steps[0].reps });
  };
  const feel = (id: 'usual' | 'stiff') => f.put({ x: { ...f.s.x, from: 0 }, feel: id, items: f.s.items.some((i) => i.key === 'heel') ? f.s.items.filter((i) => i.key !== 'heel') : [{ key: 'heel', id: 'heel', reps: 10, state: 'on' }, ...f.s.items] }, id === 'stiff' ? 'Two more easy steps at the bottom.' : 'Back to the usual stair.');
  return (
    <Shell f={f} home="workout">
      <Scroll>
        <Box pt={8}><Title>Back squat comes first.</Title></Box>
        <Box mt={6}><T ink="soft">{`It starts from nothing and climbs to ${f.s.kg[0]} kg. No separate warm-up.`}</T></Box>
        <Figure key={r.kind} empty={r.big === '20'} move={r.kind === 'body' ? PARTS[r.item!.id].file ?? 'chair-stand' : 'back-squat'} name={r.said} high={short ? 150 : roomy ? 180 : 268} />
        <Stair all={all} at={at} from={at} high={short ? 124 : 156} onPick={(from) => f.own({ from })} />
        <Box mt={8} tall={48} row>{f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : <Box shrink><T ink="soft">{at ? `Already warm? Then ${r.kind === 'real' ? 'go straight to the sets that count' : 'start here'}.` : 'Tap a step to start higher up.'}</T></Box>}</Box>
        <Box row wrap g={8}><Chip act id="stiff" label={f.s.feel === 'stiff' ? 'Not so stiff after all' : 'Stiff today, add steps'} onPress={() => feel(f.s.feel === 'stiff' ? 'usual' : 'stiff')} /></Box>
      </Scroll>
      <Foot flush><Button id="start" label={r.kind === 'body' ? `Start with the ${PARTS[r.item!.id].name.toLowerCase()}` : `Start at ${r.big} kg`} onPress={begin} /></Foot>
    </Shell>
  );
}

/** The first exercise, step by step. Without a bar, with a light bar and at full weight it is the same screen. */
function Climb({ f }: { f: Flow<X> }) {
  const { s } = f, short = useShort(), roomy = useRoomy(), [menu, setMenu] = useState(false), bodies = mine(f), body = s.lift === 0 ? bodies.find((i) => i.state === 'on') : undefined, all = rungs(f), lights = f.steps.filter((x) => x.light).length;
  const at = body ? bodies.indexOf(body) : bodies.length + Math.min(s.step, lights);
  const pick = (i: number) => { if (i <= at) return; const skip = bodies.slice(0, i).filter((b) => b.state === 'on').map((b) => b.key), step = Math.max(0, i - bodies.length); f.put({ items: s.items.map((x) => (skip.includes(x.key) ? { ...x, state: 'off' } : x)), step, reps: f.steps[step].reps }, 'Went up the stair.'); };
  const stair = s.lift === 0 && !short && !roomy ? <Stair all={all} at={at} high={92} onPick={pick} /> : undefined;
  if (!body) {
    const first = s.lift === 0 && !s.resting && f.now && !f.now.light && f.now.n === 1 && lights > 0 && !s.x.asked;
    return <LiftScreen f={f} strip={stair} asks={first} aside={first ? <Box row wrap g={8}><T strong>{`How was ${f.steps[lights - 1].kg} kg?`}</T><Chip act bare id="light-ok" label="Light" onPress={() => f.own({ asked: true })} /><Chip act bare id="light-heavy" label="Heavy" onPress={() => { const kg = s.kg.map((k, i) => (i === 0 ? k - 5 : k)); f.put({ kg, x: { ...s.x, asked: true } }, `${kg[0]} kg today, not ${s.kg[0]}.`); }} /></Box> : null} />;
  }
  const p = PARTS[body.id], other = PARTS[p.swap];
  return (
    <Stage lower above={menu ? <Menu f={f} onClose={() => setMenu(false)} /> : null} figure={p.file ? <Figure key={p.file} move={p.file} name={p.name} on="calm" fill={1} /> : <Box fill={1} mid px={24}><T kind="figure" tab>{amount(body)}</T></Box>}
      over={<><StageTop f={f} tag="Exercise 1 of 5" onPause={() => setMenu(true)} />{roomy ? null : <Box px={20}><T mid>{`${p.why}.`}</T></Box>}<Box fill={1} low={!roomy} items="flex-start" px={12} pt={roomy ? 6 : 0} pb={8}><Chip act bare id="swap" label={`${other.name} instead`} onPress={() => f.swap(body.key)} /></Box></>}>
      <SetPanel title={p.name} state="No weight" sub={s.note ? <Changed text={s.note} onUndo={f.undo} /> : roomy ? `${p.why}. ${p.how}` : p.how} strip={stair} reps={body.secs ? body.secs / 60 : body.reps ?? 8} repsUnit={body.secs ? 'min' : 'reps'} onReps={(by) => f.put({ items: s.items.map((i) => (i.key !== body.key ? i : i.secs ? { ...i, secs: Math.max(60, i.secs + by * 60) } : { ...i, reps: Math.max(1, (i.reps ?? 8) + by) })) })} kg={0} button="Done" tick onPress={() => f.did(body.key)} />
    </Stage>
  );
}

/** Two steps back down, there to use or to walk past. */
function Ending({ f }: { f: Flow<X> }) {
  const [open, setOpen] = useState<WindId>('slow'), ids: WindId[] = ['slow', 'calf'], w = WIND[open], done = f.s.wind.includes(open);
  return (
    <End f={f}>
      <T kind="head">Two steps down, if you like</T>
      <Box row items="flex-end" g={8} mt={12} high={132}>
        <Box fill={1} high={132} r={20} bg="accent" low items="center" pb={10}><Glyph name="check" ink="onAccent" /><T kind="tab" ink="onAccent">the workout</T></Box>
        {ids.map((id, i) => <Tap key={id} id={`wind-${id}`} role="tab" on={open === id} label={WIND[id].name} onPress={() => setOpen(id)} fill={1} high={i ? 58 : 94} r={20} low items="center" pb={10} bg={open === id ? 'ink' : 'tint'}>{f.s.wind.includes(id) ? <Glyph name="check" ink={open === id ? 'paper' : 'accent'} small /> : null}<T kind="tab" ink={open === id ? 'paper' : 'ink'} numberOfLines={1}>{WIND[id].name}</T></Tap>)}
      </Box>
      <Box mt={16} g={4}><T kind="name">{`${w.name}, a minute`}</T><T>{w.how}</T><T ink="soft">{`${w.why}. ${WORDS.windOptional}`}</T></Box>
      <Box mt={8}><Chips><Chip id="wind-did" many label={done ? 'Did it' : 'I did this'} on={done} onPress={() => f.put({ wind: done ? f.s.wind.filter((x) => x !== open) : [...f.s.wind, open] })} /></Chips></Box>
    </End>
  );
}
