// 2. One steady flow that leads you, like directions on a drive: what now, what next, and when you arrive at the first real set.
// Skip, stay longer or pause, and the arrival time moves. It hands over at the rack, where only you know when the bar is ready.
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { amountSaid, clockAt, FEELS, mmss, PARTS, secondsOf, WIND, WORDS, type WindId } from './data';
import { End, Shell, Stages } from './common';
import { useFlow, type Flow } from './flow';
import { Bar, Box, Button, Changed, Chip, Chips, Figure, Fill, Foot, Rise, RoundTap, Say, Screen, Scroll, T, Title, useRoomy, useShort } from './kit';
import type { MoveFile } from './person/props';
import type { VersionProps } from './SetMwu';

type X = { i: number; remain: number | null; paused: boolean; gone: number; rack: boolean; quiet: number | null; locked: boolean };
const X0: X = { i: 0, remain: null, paused: false, gone: 0, rack: false, quiet: null, locked: false };

export function V2({ state }: VersionProps) {
  const f = useFlow<X>(state, 'today', X0, { prep: { stage: 'prep', x: { ...X0, i: 1, remain: 28, gone: 132 } }, locked: { stage: 'prep', x: { ...X0, remain: 70, paused: true, locked: true, gone: 50 } }, rack: { stage: 'prep', warmed: 200, x: { ...X0, rack: true, gone: 205 } }, quiet: { stage: 'end', x: { ...X0, quiet: 0, remain: 41 } } });
  return <Stages f={f} home={<Home f={f} />} prep={<Lead f={f} />} end={f.s.x.quiet === null ? <Ending f={f} /> : <Quiet f={f} />} />;
}
const on = (f: Flow<X>) => f.s.items.filter((i) => i.state !== 'off');

function Home({ f }: { f: Flow<X> }) {
  const lights = f.steps.filter((s) => s.light).length, short = useShort(), roomy = useRoomy();
  return (
    <Shell f={f} home="today" bg="calm">
      <Scroll>
        <Box row ends pt={8} items="flex-start"><Box shrink><T ink="soft">{`${f.s.day}, ${clockAt(0)}`}</T><T kind="hero" accessibilityRole="header">{`First real set at ${clockAt(f.seconds)}`}</T></Box></Box>
        <Box mt={6}><T>{`${on(f).map((i) => PARTS[i.id].name.toLowerCase()).join(', ').replace(/^./, (c) => c.toUpperCase())}${lights ? `, then ${lights === 1 ? 'one lighter set' : `${lights} lighter sets`} of squats` : ''}.`}</T></Box>
        {roomy ? <Box high={16} /> : <Figure move="hip-hinge" at={0.55} name="Hip hinge" on="calm" high={short ? 160 : 330} />}
        <Chips label="How you arrive" mid>{FEELS.map((x) => <Chip key={x.id} id={`feel-${x.id}`} bare label={x.label} on={f.s.feel === x.id} onPress={() => f.arrive(x.id)} />)}</Chips>
      </Scroll>
      <Foot flush><Button id="start" icon="play" label="Start, and follow along" onPress={() => f.go('prep', { x: X0 })} /><Say id="to-bar" mid label="Skip it, take me to the bar" onPress={() => f.put({ stage: 'prep', x: { ...X0, rack: true } })} /></Foot>
    </Shell>
  );
}
/** One second at a time while it is not paused. Leaving the app pauses it. */
function useTicks(f: Flow<X>, from: number, onEnd: () => void) {
  const { paused, remain } = f.s.x, now = remain ?? from;
  useEffect(() => { if (paused) return undefined; const id = setTimeout(() => (now <= 1 ? onEnd() : f.tick({ remain: now - 1, gone: f.s.x.gone + 1 })), 1000); return () => clearTimeout(id); }); // eslint-disable-line react-hooks/exhaustive-deps -- one tick per render
  useEffect(() => { if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined; const hide = () => { if (document.hidden) f.own({ paused: true, locked: true }); }; document.addEventListener('visibilitychange', hide); return () => document.removeEventListener('visibilitychange', hide); }, [f]);
  return now;
}
/** The part that leads: a line with a stretch for every part, the person moving along, and one row of controls. */
function Along({ f, parts, i, left, title, why, how, file, next, onStep, onStay, children }: { f: Flow<X>; parts: number[]; i: number; left: number; title: string; why: string; how: string; file?: MoveFile; next: string; onStep: (by: 1 | -1) => void; onStay: () => void; children?: React.ReactNode }) {
  const { paused, locked } = f.s.x;
  return (
    <>
      <Box px={20} row g={6} mt={2} mb={14}>{parts.map((secs, n) => <Box key={n} fill={Math.max(0.4, secs / 60)}><Fill share={n < i ? 1 : n > i ? 0 : 1 - left / Math.max(secs, left)} /></Box>)}</Box>
      <Box px={20} g={2}><Title>{title}</Title><T>{how}</T><T ink="soft">{why}</T></Box>
      <Box fill={1}>{file ? <Figure key={file} move={file} name={title} on="calm" fill={1} loop={!paused} button={false} /> : <Box fill={1} mid><T kind="figure" tab>{mmss(left)}</T></Box>}</Box>
      {locked ? <Rise><Box px={20} pb={8} items="center"><T strong mid>{`Paused while you were away. ${mmss(left)} left here.`}</T></Box></Rise> : f.s.note ? <Box px={20} items="center"><Changed text={f.s.note} onUndo={f.undo} /></Box> : null}
      <Foot>
        <Box row ends><Box wide={96}>{file ? <T kind="title" tab>{mmss(left)}</T> : null}</Box><Box row g={10}><RoundTap id="prev" icon="chevron-left" label="Go back a part" bg="card" off={i === 0} onPress={() => onStep(-1)} /><RoundTap id="play" icon={paused ? 'play' : 'pause'} label={paused ? 'Carry on' : 'Pause'} bg="card" onPress={() => f.own({ paused: !paused, locked: false })} /><RoundTap id="next" icon="chevron-right" label="Skip to the next part" bg="card" onPress={() => onStep(1)} /></Box></Box>
        <Box row ends wrap><T ink="soft">{`Next: ${next}`}</T><Say id="stay" label="Stay longer" onPress={onStay} /></Box>
        {children}
      </Foot>
    </>
  );
}
function Lead({ f }: { f: Flow<X> }) {
  const all = on(f), { x } = f.s, at = Math.min(x.i, all.length - 1), item = all[at], full = item ? secondsOf(item) : 0, last = at >= all.length - 1;
  const step = (by: 1 | -1) => { if (by > 0 && last) f.put({ x: { ...x, rack: true, remain: null }, warmed: x.gone }); else f.own({ i: Math.max(0, at + by), remain: null, locked: false }); };
  const left = useTicks({ ...f, s: { ...f.s, x: { ...x, paused: x.paused || x.rack } } }, full, () => step(1)), lights = f.steps.filter((s) => s.light).length;
  const ahead = (x.rack ? 0 : left + all.slice(at + 1).reduce((n, i) => n + secondsOf(i), 0)) + lights * 60, first = f.steps[0];
  if (x.rack || !item) return (
    <Screen bg="calm">
      <Bar onBack={() => (x.gone ? f.own({ rack: false, i: at }) : f.go('home'))} middle={`First real set at ${clockAt(x.gone + ahead)}`} right="It hurts" onRight={f.hurts} rightId="hurts" />
      <Box px={20} pt={8} g={6}><Title>{x.gone ? 'Now the bar. You lead from here.' : 'Straight to the bar.'}</Title><T>{first.kg === 20 ? 'Nothing on it yet. Eight slow squats when you’re set up.' : `Put on ${first.kg} kg. ${first.reps} slow squats when you’re set up.`}</T></Box>
      <Figure move="back-squat" empty={first.kg === 20} name="Back squat" on="calm" fill={1} button={false} />
      <Foot><Button id="at-rack" label="I’m at the rack" onPress={f.start} /></Foot>
    </Screen>
  );
  const p = PARTS[item.id], follows = all[at + 1];
  return (
    <Screen bg="calm">
      <Bar close onBack={() => f.go('home')} middle={`First real set at ${clockAt(x.gone + ahead)}`} right="It hurts" onRight={f.hurts} rightId="hurts" />
      <Along f={f} parts={all.map(secondsOf)} i={at} left={left} title={p.name} why={`${p.why}.`} how={item.secs ? p.how : `About ${amountSaid(item)}. ${p.how}`} file={p.file} next={follows ? PARTS[follows.id].name.toLowerCase() : 'the bar'} onStep={step} onStay={() => f.own({ remain: left + 20 }, '20 seconds more.')}>
        <Say id="swap" icon="repeat" ink="ink" label={`${PARTS[p.swap].name} instead`} onPress={() => f.put({ items: f.s.items.map((i) => (i.key === item.key ? { ...i, id: p.swap, reps: PARTS[p.swap].reps, secs: PARTS[p.swap].secs } : i)), x: { ...x, remain: null } }, `Swapped for ${PARTS[p.swap].name.toLowerCase()}.`)} />
      </Along>
    </Screen>
  );
}

const QUIET: readonly WindId[] = ['slow', 'breathe'];
function Ending({ f }: { f: Flow<X> }) {
  return (
    <End f={f}>
      <Figure move="arm-reach" name="Standing" high={250} button={false} />
      <Box mt={8} g={4}><T kind="head">Two quiet minutes</T><T>A slow walk, then easy breathing. Leave whenever you want.</T><T ink="soft">{WORDS.windOptional}</T></Box>
      <Box mt={12}><Button id="wind" quiet icon="play" label="Follow along" onPress={() => f.own({ quiet: 0, remain: null, paused: false })} /></Box>
    </End>
  );
}
function Quiet({ f }: { f: Flow<X> }) {
  const at = f.s.x.quiet ?? 0, w = WIND[QUIET[at]], over = () => f.put({ wind: [...QUIET.slice(0, at + 1)], x: { ...f.s.x, quiet: null, remain: null } });
  const step = (by: 1 | -1) => { const to = at + by; if (to >= QUIET.length) over(); else f.own({ quiet: Math.max(0, to), remain: null }); }, left = useTicks(f, w.secs, () => step(1));
  return (
    <Screen bg="calm">
      <Bar close onBack={over} middle="Winding down" right="Save now" rightId="save-now" onRight={f.save} />
      <Along f={f} parts={QUIET.map((id) => WIND[id].secs)} i={at} left={left} title={w.name} how={w.how} why={`${w.why}.`} next={QUIET[at + 1] ? WIND[QUIET[at + 1]].name.toLowerCase() : 'that’s all'} onStep={step} onStay={() => f.own({ remain: left + 20 }, '20 seconds more.')} />
    </Screen>
  );
}
