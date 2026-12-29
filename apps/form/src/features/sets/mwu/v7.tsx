// 7. "The usual?" Form has watched what this person keeps and skips, and offers exactly that, in one tap, as a café does for a
// regular. It then runs like the words of a song: the line you're on is large, and a tap anywhere brings the next one.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { amountSaid, before, LIFTS, list, minutes, partsFor, PARTS, shortened, usuallySkipped, VISITS, WIND, WORDS, type Item, type PartId } from './data';
import { End, Saved, Shell, Stages } from './common';
import { useFlow, type Flow } from './flow';
import { useReduceMotion } from '../../shared/motionProvider';
import { Bar, Box, Button, Changed, Chip, Chips, Figure, Foot, Rise, Say, Screen, Scroll, T, Tap, Title, useRoomy, useShort, useTheme } from './kit';
import { boxStyle, layout } from './tokens';
import type { VersionProps } from './SetMwu';

type X = { first: boolean; at: number; kept: PartId[] };
const X0: X = { first: false, at: 0, kept: [] };
const mine = (items: readonly Item[]) => items.filter((i) => i.state !== 'off');

export function V7({ state }: VersionProps) {
  const f = useFlow<X>(state, 'workout', X0, { first: { x: { ...X0, first: true }, left: [], items: partsFor('usual') }, prep: { stage: 'prep', x: { ...X0, at: 1 } }, bar: { stage: 'prep', x: { ...X0, at: 3 }, warmed: 200 } });
  return <Stages f={f} home={<Home f={f} />} prep={<Lines f={f} />} end={<Ending f={f} />} saved={<Saved f={f}><Usual f={f} /></Saved>} />;
}
function Home({ f }: { f: Flow<X> }) {
  const { x, items, feel } = f.s, on = mine(items), lights = f.steps.filter((s) => s.light), short = useShort(), roomy = useRoomy();
  const words = `${list(on.map((i, n) => (n ? PARTS[i.id].name.toLowerCase() : PARTS[i.id].name)))}${lights.length ? `. Then ${list(lights.map((l) => String(l.kg)))} kg` : ''}. About ${minutes(before(items, lights.length))} minutes.`;
  return (
    <Shell f={f} home="workout">
      <Scroll px={24}>
        <Box pt={10} g={6}><T ink="soft">{`${f.s.day}, back squat first`}</T><T kind="hero" accessibilityRole="header">{x.first ? 'You don’t have a usual yet.' : feel === 'stiff' ? 'The usual, slower?' : feel === 'warm' ? 'Just a little?' : 'The usual?'}</T><T>{x.first ? `This is a plain start: ${words.replace(/^./, (c) => c.toLowerCase())} After three visits, Form offers what you really do.` : words}</T></Box>
        {f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : null}
        {x.first ? <Figure move="hip-hinge" at={0.4} name="Hip hinge" high={short ? 180 : roomy ? 200 : 300} /> : <Why f={f} />}
      </Scroll>
      <Foot flush><Button id="start" label={x.first ? 'Start with this' : 'Yes, the usual'} onPress={() => f.go('prep', { x: { ...x, at: 0 } })} />
        <Chips mid><Chip act id="shorter" label="Shorter" onPress={() => f.put({ items: shortened(items) }, 'Just the easy squat first.')} />{feel === 'stiff' ? <Chip act id="feel-usual" label="Not that slow" onPress={() => f.arrive('usual')} /> : <Chip act id="slower" label="I’m stiff" onPress={() => f.arrive('stiff')} />}<Chip act id="none" label="Not today" onPress={f.start} /></Chips></Foot>
    </Shell>
  );
}
/** The last six visits. A full dot is something done, an open one something left. A part goes in or out right here. */
function Why({ f }: { f: Flow<X> }) {
  const ids: PartId[] = ['walk', 'hinge', 'sit', 'reach'], skipped = usuallySkipped(VISITS), short = useShort();
  return (
    <Box mt={short ? 8 : 24} g={2}>
      <T ink="soft">Your last six visits, newest on the right</T>
      {ids.map((id) => { const out = f.s.items.find((i) => i.key === id)?.state === 'off'; return (
        <Tap key={id} id={`usual-${id}`} role="checkbox" on={!out} label={`${PARTS[id].name}, done ${VISITS.filter((v) => v.did.includes(id)).length} of the last 6 visits`} onPress={() => (out ? f.bring(id) : f.skip(id))} row g={8} tall={short ? 50 : 60}>
          <Box fill={1}><T kind="name" ink={out ? 'soft' : 'ink'}>{PARTS[id].name}</T></Box><Box row g={6}>{VISITS.map((v) => <Box key={v.day} wide={18} high={18} r={9} bg={v.did.includes(id) ? (out ? 'line' : 'accent') : undefined} ring={v.did.includes(id) && !out ? 'accent' : 'line'} />)}</Box><Box wide={42} items="flex-end"><T kind="small" strong ink={out ? 'soft' : 'accent'}>{out ? 'out' : 'in'}</T></Box>
        </Tap>
      ); })}
      <Box mt={8}><T>{`${list(skipped.map((id) => PARTS[id].name))} went out after three visits without it. Tap a line to change what’s in.`}</T></Box>
    </Box>
  );
}

type Line = { id: string; big: string; small: string; item?: Item; step?: number; real?: boolean };
/** Every step to the first real set as one text. Tap to go on, or tap a line further down to jump there. */
function Lines({ f }: { f: Flow<X> }) {
  const { x, items } = f.s, { c } = useTheme(), on = mine(items), lights = f.steps.filter((s) => s.light), ref = useRef<ScrollView | null>(null), places = useRef<number[]>([]), still = useReduceMotion(), short = useShort();
  const lines: Line[] = [...on.map((i): Line => ({ id: i.key, big: `${PARTS[i.id].name}, ${amountSaid(i)}`, small: PARTS[i.id].how, item: i })), ...lights.map((l, n): Line => ({ id: `l${n}`, big: `${l.kg} kg, ${l.reps} times`, small: l.kg === 20 ? 'Just the bar.' : 'Still easy.', step: n })), { id: 'real', big: `${f.s.kg[0]} kg. This one counts.`, small: LIFTS[0].cue, real: true }];
  const at = Math.min(x.at, lines.length - 1), line = lines[at], file = line.item ? PARTS[line.item.id].file : 'back-squat' as const;
  useEffect(() => { const id = setTimeout(() => ref.current?.scrollTo?.({ y: Math.max(0, (places.current[at] ?? 0) - 4), animated: !still }), 40); return () => clearTimeout(id); }, [at, still, lines.length]);
  const go = (to: number) => {
    if (line.real && to >= at) { const n = f.steps.findIndex((s) => !s.light); f.put({ stage: 'lift', lift: 0, step: n, reps: f.steps[n].reps, resting: false }); return; }
    const next = Math.min(to, lines.length - 1), jumped = next > at + 1;
    const log = line.step !== undefined && next === at + 1 ? [...f.s.log, { lift: 0, kg: lights[line.step].kg, reps: lights[line.step].reps, light: true }] : f.s.log;
    const doing = line.item && next === at + 1 ? items.map((i) => (i.key === line.item!.key ? { ...i, state: 'done' as const } : i)) : items;
    f.put({ items: doing, log, warmed: f.s.warmed + (doing !== items && line.item?.state === 'on' ? (line.item.secs ?? (line.item.reps ?? 0) * 5) : 0), x: { ...x, at: Math.max(0, next) } }, jumped ? 'Jumped ahead.' : undefined);
  };
  return (
    <Screen bg="calm">
      <Bar onBack={() => (at ? f.own({ at: at - 1 }) : f.go('home'))} middle={`${at + 1} of ${lines.length}`} right="It hurts" onRight={f.hurts} rightId="hurts" />
      <Box fill={!file ? 0.35 : short ? 0.8 : 1.15}>{file ? <Figure key={file} move={file} empty={line.step !== undefined && lights[line.step].kg === 20} name={line.big} on="calm" fill={1} /> : <Box fill={1} mid px={24}><T kind="head" mid ink="soft">{line.item ? `${PARTS[line.item.id].why}.` : ''}</T></Box>}</Box>
      <Box fill={1}>
        <ScrollView ref={ref} showsVerticalScrollIndicator={false} contentContainerStyle={[boxStyle({ px: 24 }, c), { paddingBottom: layout.lyrics }]}>
          {lines.map((l, i) => <View key={l.id} onLayout={(e) => { places.current[i] = e.nativeEvent.layout.y; }}><Tap id={`line-${i}`} label={`${l.big}${i === at ? '. Tap when done' : ''}`} onPress={() => go(i === at ? at + 1 : i)} py={i === at ? 4 : 6} dim={i < at ? 0.4 : undefined}>{i === at ? <Rise key={at}><Title>{l.big}</Title><T>{l.small}</T></Rise> : <T kind="head" ink="soft">{l.big}</T>}</Tap></View>)}
        </ScrollView>
      </Box>
      <Foot>
        {f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : line.item ? <Box row ends wrap><Say id="swap" ink="ink" icon="repeat" label={PARTS[PARTS[line.item.id].swap].name} spoken={`Swap for ${PARTS[PARTS[line.item.id].swap].name}`} onPress={() => f.swap(line.item!.key)} /><Say id="skip" ink="ink" label="Skip" onPress={() => f.put({ items: items.map((i) => (i.key === line.item!.key ? { ...i, state: 'off' } : i)) }, `${PARTS[line.item!.id].name} skipped.`)} /></Box> : null}
        <Button id="next-line" bare label={line.real ? 'Go to the set' : 'Done, next'} onPress={() => go(at + 1)} />
      </Foot>
    </Screen>
  );
}
function Ending({ f }: { f: Flow<X> }) {
  const [open, setOpen] = useState(false);
  return (
    <End f={f}>
      <T kind="head">You usually go straight home.</T><Box mt={6}><T>So nothing is waiting here.</T></Box>
      <Say id="wind" label={open ? 'Not today after all' : 'Two quiet minutes today'} after={open ? 'chevron-up' : 'chevron-down'} onPress={() => { setOpen(!open); f.put({ wind: open ? [] : ['slow', 'breathe'] }); }} />
      {open ? <Rise><Box g={12} mt={4}>{(['slow', 'breathe'] as const).map((id) => <Box key={id}><T kind="name">{`${WIND[id].name}, a minute`}</T><T>{WIND[id].how}</T></Box>)}<T ink="soft">{WORDS.windOptional}</T></Box></Rise> : <Figure move="chair-stand" name="Standing" high={280} button={false} />}
    </End>
  );
}
/** What "the usual" is from now on, as parts to tap in and out. */
function Usual({ f }: { f: Flow<X> }) {
  const ids: PartId[] = ['walk', 'hinge', 'sit', 'reach'], left = f.s.left, today = mine(f.s.items).map((i) => i.key), gone = ids.filter((id) => !today.includes(id) && !left.includes(id));
  return (
    <Box g={10}><T>{gone.length && f.s.feel === 'usual' ? `You left out the ${list(gone.map((id) => PARTS[id].name.toLowerCase()))} today. Your usual only changes if you say so.` : 'Your usual stays as it is.'}</T>
      <Chips label="Your usual">{ids.map((id) => <Chip key={id} id={`keep-${id}`} many bare label={PARTS[id].name} on={!left.includes(id)} onPress={() => f.put({ left: left.includes(id) ? left.filter((x) => x !== id) : [...left, id] })} />)}</Chips>
    </Box>
  );
}
