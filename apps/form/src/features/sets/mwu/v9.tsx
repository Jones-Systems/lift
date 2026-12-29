// 9. Warm up in the gaps. Only the first exercise is prepared up front. Everything else gets ready while you rest from the exercise
// before it, the way a cook prepares the next dish while this one is on the stove. Two lines show the plan: sets, and rests.
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { amount, amountSaid, before, FEELS, LIFTS, minutes, PARTS, partsFor, secondsOf, WORDS, type Item, type PartId } from './data';
import { End, LiftScreen, Saved, Shell, Stages } from './common';
import { stepsOf, useFlow, type Flow, type State } from './flow';
import { Bar, Box, Button, Changed, Chip, Chips, Figure, Foot, Glyph, Rise, Say, Screen, Scroll, T, Tap, Title, useRoomy, useShort, useTheme } from './kit';
import { boxStyle } from './tokens';
import type { VersionProps } from './SetMwu';

/** What gets an exercise ready, done in the last rest of the one before it. */
const FOR: Partial<Record<number, PartId>> = { 1: 'reach', 2: 'hinge', 3: 'swing', 4: 'heel' };
type Gap = { to: number; id: PartId; state: 'on' | 'off' | 'done' };
type X = { gaps: Gap[]; open: number | null; taken: boolean };
const gapsFor = (): Gap[] => Object.entries(FOR).map(([to, id]) => ({ to: Number(to), id: id!, state: 'on' }));
const X0: X = { gaps: gapsFor(), open: null, taken: false };
const itemOf = (id: PartId): Item => ({ key: id, id, reps: PARTS[id].reps, secs: PARTS[id].secs, state: 'on' });
const upFront = (feel: 'usual' | 'warm' | 'stiff') => partsFor(feel).filter((i) => (feel === 'stiff' ? ['walk', 'sit'] : ['sit']).includes(i.key));

export function V9({ state }: VersionProps) {
  const at = (lift: number, more: Partial<State<X>> = {}) => (s: State<X>): Partial<State<X>> => { const steps = stepsOf(s, lift), step = steps.length - 1; return { stage: 'lift', lift, step, resting: true, reps: steps[step].reps, warmed: 40, log: [...LIFTS.slice(0, lift).flatMap((_, i) => stepsOf(s, i).map((x) => ({ lift: i, kg: x.kg, reps: x.reps, light: x.light }))), ...steps.slice(0, step).map((x) => ({ lift, kg: x.kg, reps: x.reps, light: x.light }))], ...more }; };
  const f = useFlow<X>(state, 'today', X0, { '': { items: upFront('usual') }, home: { items: upFront('usual') }, gap: { x: { ...X0, open: 1 }, items: upFront('usual') }, prep: { stage: 'prep', items: upFront('usual') }, rest: at(0), taken: at(0, { x: { ...X0, taken: true } }), stiff: { feel: 'stiff', items: upFront('stiff') }, warm: { feel: 'warm', items: upFront('warm') } }, (s) => ({ items: upFront('usual'), x: { ...X0, gaps: s.x.gaps.map((g) => ({ ...g, state: g.state === 'off' ? 'off' : 'on' })) } }));
  return <Stages f={f} home={<Plan f={f} />} prep={<Front f={f} />} lift={<Lifting f={f} />} end={<Ending f={f} />} saved={<Saved f={f}><Next f={f} /></Saved>} />;
}
const front = (f: Flow<X>) => f.s.items.filter((i) => i.key === 'sit' || i.key === 'walk').filter((i) => f.s.feel === 'stiff' || i.key === 'sit');
const setGap = (f: Flow<X>, to: number, patch: Partial<Gap>, note?: string) => f.own({ gaps: f.s.x.gaps.map((g) => (g.to === to ? { ...g, ...patch } : g)) }, note);

function Plan({ f }: { f: Flow<X> }) {
  const { x, feel } = f.s, { c } = useTheme(), first = front(f).filter((i) => i.state !== 'off'), gaps = x.gaps.filter((g) => g.state !== 'off'), short = useShort(), roomy = useRoomy(), W = roomy ? 210 : 138;
  const lead = minutes(before(first, f.steps.filter((s) => s.light).length)), saves = minutes(gaps.reduce((n, g) => n + secondsOf(itemOf(g.id)), 0)), open = x.gaps.find((g) => g.to === x.open), p = open ? PARTS[open.id] : null;
  const arrive = (id: typeof feel) => f.put({ feel: id, items: upFront(id), dropped: [] });
  return (
    <Shell f={f} home="today">
      <Scroll>
        <Box pt={8}><T ink="soft">{`${f.s.day}, full-body strength`}</T><Box row base g={8}><T kind="figure" tab>{String(lead)}</T><T kind="head">{`min to the first real set`}</T></Box>
          <T>{gaps.length ? `The other ${saves} min of getting ready happen while you rest anyway.` : 'You’ll simply rest between sets. That’s fine too.'}</T></Box>
        {short || roomy ? null : <Figure key={p?.file ?? 'chair-stand'} move={p?.file ?? 'chair-stand'} name={p?.name ?? 'Easy squat'} high={230} />}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[boxStyle({ out: 20 }, c), { flexGrow: 0 }]} contentContainerStyle={{ paddingHorizontal: 20 }} accessibilityLabel="The workout, with what you do in each rest">
          <Box g={8} mt={8}>
            <Box row g={6}>{f.s.order.map((i) => <Box key={i} wide={W} tall={62} r={20} bg={i === 0 ? 'accent' : 'tint'} px={14} py={8}><T strong ink={i === 0 ? 'onAccent' : 'ink'} numberOfLines={1}>{LIFTS[i].short}</T><T kind="small" tab ink={i === 0 ? 'onAccent' : 'soft'}>{`${LIFTS[i].sets} × ${LIFTS[i].low}`}</T></Box>)}</Box>
            <Box row g={6}>{f.s.order.slice(1).map((to, n) => { const g = x.gaps.find((y) => y.to === to)!, off = g.state === 'off', on = x.open === to; return (
              <Box key={to} wide={W} ml={n === 0 ? 72 : 0}><Tap id={`gap-${to}`} open={on} label={`${PARTS[g.id].name}, ${amountSaid(itemOf(g.id))}, for the ${LIFTS[to].short.toLowerCase()}, while you rest${off ? ', left out' : ''}`} onPress={() => f.own({ open: on ? null : to })} tall={56} r={20} px={12} py={6} bg={on ? 'ink' : off ? undefined : 'calm'} ring={off && !on ? 'line' : undefined}><T kind="small" strong ink={on ? 'paper' : off ? 'soft' : 'ink'} strike={off} numberOfLines={1}>{PARTS[g.id].name}</T><T kind="tab" ink={on ? 'paper' : 'soft'} numberOfLines={1}>{off ? 'just rest' : 'while you rest'}</T></Tap></Box>
            ); })}</Box>
          </Box>
        </ScrollView>
        <Box mt={10}>{open && p ? <Rise key={`${open.to}${open.id}${open.state}`}><Box g={6}><T>{`${amountSaid(itemOf(open.id)).replace(/^./, (ch) => ch.toUpperCase())}, in the last rest before the ${LIFTS[open.to].name.toLowerCase()}. ${p.how}`}</T><Box row wrap g={8}>{open.state === 'off' ? <Chip act id="gap-on" label="Put it back" onPress={() => setGap(f, open.to, { state: 'on' })} /> : <><Chip act id="swap" label={`${PARTS[p.swap].name} instead`} onPress={() => setGap(f, open.to, { id: p.swap }, 'Swapped.')} /><Chip act id="gap-off" label="Just rest" onPress={() => setGap(f, open.to, { state: 'off' }, 'You’ll just rest there.')} /></>}</Box></Box></Rise> : <T ink="soft">Tap a rest to see what’s in it.</T>}{f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : null}</Box>
        <Box mt={14}><Chips label="How you arrive">{FEELS.map((o) => <Chip key={o.id} id={`feel-${o.id}`} label={o.label} on={feel === o.id} onPress={() => arrive(o.id)} />)}{gaps.length ? <Chip act id="no-gaps" label="No, I’ll just rest" onPress={() => f.own({ gaps: x.gaps.map((g) => ({ ...g, state: 'off' })), open: null }, 'Every rest is only a rest.')} /> : null}</Chips></Box>
      </Scroll>
      <Foot flush><Button id="start" label="Start" onPress={() => (first.length ? f.go('prep') : f.start())} /></Foot>
    </Shell>
  );
}
function Front({ f }: { f: Flow<X> }) {
  const all = front(f), cur = all.find((i) => i.state === 'on'), { start } = f, lights = f.steps.filter((s) => s.light);
  if (!cur) return null; const p = PARTS[cur.id], rest = all.filter((i) => i.state === 'on').length > 1, next = () => { f.did(cur.key); if (!rest) start(); };
  return (
    <Screen bg="calm">
      <Bar onBack={() => f.go('home')} middle="Only this up front" right="It hurts" rightId="hurts" onRight={f.hurts} />
      <Box px={20} g={2}><Title>{`${p.name}, ${amountSaid(cur)}`}</Title><T>{p.how}</T><T ink="soft">{`${p.why}.`}</T></Box>
      <Box fill={1}>{p.file ? <Figure key={p.file} move={p.file} name={p.name} on="calm" fill={1} /> : null}</Box>
      <Foot>{f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : null}<Button id="front-done" label={rest ? 'Done, next' : `Done. Bar next, ${lights[0]?.kg ?? f.s.kg[0]} kg`} onPress={next} /><Box row ends wrap><Say id="swap" ink="ink" icon="repeat" label={PARTS[p.swap].name} spoken={`Swap for ${PARTS[p.swap].name}`} onPress={() => f.swap(cur.key)} /><Say id="skip" ink="ink" label="Skip to the bar" onPress={start} /></Box></Foot>
    </Screen>
  );
}
/** The last rest of an exercise carries the part for the next one. The set controls underneath stay as they are. */
function Lifting({ f }: { f: Flow<X> }) {
  const { s } = f, then = s.order[s.order.indexOf(s.lift) + 1], lastRest = s.resting && s.step === f.steps.length - 1 && f.steps.length > 1, single = s.resting && s.step === 0 && LIFTS[s.lift].sets === 1, to = lastRest ? then : single ? s.lift : undefined;
  const gap = to === undefined ? undefined : s.x.gaps.find((g) => g.to === to && g.state !== 'off'), p = gap ? PARTS[gap.id] : null, done = gap?.state === 'done', opening = s.resting && s.step === 0, later = s.order[s.order.indexOf(s.lift) + 1];
  const taken = () => { const at = s.order.indexOf(s.lift), order = [...s.order]; const a = lastRest ? at + 1 : at; if (order[a + 1] === undefined) return; [order[a], order[a + 1]] = [order[a + 1], order[a]]; const lift = lastRest ? s.lift : order[a]; f.put({ order, lift, ...(lastRest ? {} : { step: 0, reps: stepsOf(s, lift)[0].reps }), x: { ...s.x, taken: true } }, `${LIFTS[order[a]].name} first, then the ${LIFTS[order[a + 1]].short.toLowerCase()}.`); };
  const canTake = (lastRest && then !== undefined && s.order[s.order.indexOf(then) + 1] !== undefined) || (opening && later !== undefined);
  return <LiftScreen f={f} resting={p?.file && !done ? { file: p.file, name: p.name } : null} aside={gap && p ? (
    <Rise key={`${gap.to}${gap.state}${gap.id}`}><Box bg="card" r={22} px={16} py={12} g={4}><T strong>{done ? `${p.name}, done` : `Meanwhile: ${amount(itemOf(gap.id))} × ${p.name.toLowerCase()}`}</T><T kind="small" ink="soft">{`For the ${LIFTS[gap.to].name.toLowerCase()}, ${lastRest ? 'which is next' : 'now'}.`}</T>
      <Box row wrap g={6} mt={4}>{done ? null : <><Chip act id="gap-done" label="Did it" onPress={() => f.put({ x: { ...s.x, gaps: s.x.gaps.map((g) => (g.to === gap.to ? { ...g, state: 'done' } : g)) }, warmed: s.warmed + secondsOf(itemOf(gap.id)) })} /><Chip act id="gap-rest" label="Just rest" onPress={() => setGap(f, gap.to, { state: 'off' }, 'Just resting.')} /></>}{canTake && lastRest ? <Chip act id="taken" label={`${LIFTS[then].short} is taken`} onPress={taken} /> : null}</Box></Box></Rise>
  ) : canTake && opening ? <Box items="flex-start"><Chip act bare id="taken" label={`${LIFTS[s.lift].short} is taken`} onPress={taken} /></Box> : null} />;
}
function Ending({ f }: { f: Flow<X> }) {
  const did = f.s.wind.includes('slow');
  return (
    <End f={f}>
      <T kind="head">One gap left</T>
      <Box mt={6} g={6}><T>Put your plates away slowly. That’s a wind-down too, and it needs doing anyway.</T><T ink="soft">{WORDS.windOptional}</T></Box>
      <Tap id="wind" role="checkbox" on={did} label="I put them away slowly" onPress={() => f.put({ wind: did ? [] : ['slow'] })} row g={12} bg="calm" r={22} px={16} mt={14} tall={64}><Box fill={1}><T kind="name">Plates away, one slow minute</T></Box>{did ? <Glyph name="check" ink="accent" /> : null}</Tap>
      <Figure move="romanian-deadlift" name="Putting the bar down" high={250} button={false} />
    </End>
  );
}
function Next({ f }: { f: Flow<X> }) {
  const did = f.s.x.gaps.filter((g) => g.state === 'done').length, off = f.s.x.gaps.filter((g) => g.state === 'off');
  return <T>{off.length ? `You chose to just rest before the ${LIFTS[off[0].to].short.toLowerCase()}. Next time that rest starts empty, and one tap fills it.` : did ? `You used ${did} of 4 rests. They’re offered again in the same places.` : 'The same four rests are offered again, and just as easy to ignore.'}</T>;
}
