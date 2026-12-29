// 6. One paragraph, then the phone goes down. The warm-up is written the way a friend would tell you. Any underlined words can be
// changed or taken out. Then it stands there in letters you can read from the floor, and waits.
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { before, LIFTS, minutes, partsFor, PARTS, type Feel, type Item, type PartId } from './data';
import { End, Saved, Shell, Stages } from './common';
import { useFlow, type Flow } from './flow';
import { Box, Button, Changed, Chip, Chips, Figure, Foot, Rise, Say, Screen, Scroll, T, Title, useTheme } from './kit';
import { wordStyle } from './tokens';
import type { VersionProps } from './SetMwu';

type X = { open: PartId | 'light' | null; far: boolean; away: number; started: number };
const X0: X = { open: null, far: false, away: 0, started: 0 };
const NUMBER = ['no', 'once', 'twice', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const times = (n = 8) => (n < 3 ? NUMBER[n] : `${NUMBER[n] ?? n} times`);
/** Each part as words in a sentence. */
const TOLD: Record<PartId, (i: Item) => string> = {
  walk: (i) => `walk for ${NUMBER[Math.round((i.secs ?? 120) / 60)] === 'once' ? 'a minute' : NUMBER[Math.round((i.secs ?? 120) / 60)] === 'twice' ? 'two minutes' : 'three minutes'}`,
  hinge: (i) => `bend at the hips ${times(i.reps)}`, sit: (i) => `squat down and stand up ${times(i.reps)}`, reach: (i) => `reach up high ${times(i.reps)}`, heel: (i) => `rise onto your toes ${times(i.reps)}`,
  step: (i) => `step back ${times(i.reps)} with each leg`, swing: (i) => `swing each leg ${times(i.reps)}`, circle: (i) => `circle your arms ${times(i.reps)}`,
};
const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

export function V6({ state }: VersionProps) {
  const f = useFlow<X>(state, 'today', X0, { word: { x: { ...X0, open: 'hinge' } }, prep: { stage: 'prep', x: { ...X0, far: true } }, away: { stage: 'prep', x: { ...X0, far: true, away: 25 } }, empty: (s) => ({ items: s.items.map((i) => ({ ...i, state: 'off' })), dropped: ['0-0', '0-1'] }) });
  return <Stages f={f} home={<Page f={f} />} prep={<Far f={f} />} end={<Ending f={f} />} saved={<Saved f={f} />} />;
}
function sentences(f: Flow<X>) {
  const on = f.s.items.filter((i) => i.state !== 'off'), lights = f.steps.filter((s) => s.light), bar = lights.filter((l) => l.kg === 20).length, up = lights.filter((l) => l.kg > 20);
  const light = [bar ? `the empty bar ${bar > 1 ? 'eight times, twice over' : 'eight times'}` : '', ...up.map((l) => `${l.kg} kg ${times(l.reps)}`)].filter(Boolean).join(', then ');
  return { on, light };
}
/** The paragraph. `large` is for reading from where you stand. */
function Paragraph({ f, large }: { f: Flow<X>; large?: boolean }) {
  const { name, scale, c } = useTheme(), { on, light } = sentences(f), open = f.s.x.open;
  const base = { ...wordStyle({ kind: 'title' }, name, scale), fontSize: (large ? 33 : 27) * Math.min(scale, 1.35), lineHeight: 46 * Math.min(scale, 1.35) };
  const word = (id: PartId | 'light', text: string) => (large ? <Text key={id}>{text}</Text> : (
    <Text key={id} testID={`word-${id}`} accessibilityRole="link" accessibilityState={{ expanded: open === id }} onPress={() => f.own({ open: open === id ? null : id })} style={{ textDecorationLine: 'underline', textDecorationColor: open === id ? c.accent : c.line, color: open === id ? c.accent : c.ink, ...({ textUnderlineOffset: '7px', textDecorationThickness: '2px', cursor: 'pointer' } as object) }}>{text}</Text>
  ));
  if (!on.length && !light) return <Text style={base}>{`Straight to ${f.s.kg[0]} kg, then. That’s fine too.`}</Text>;
  return (
    <Text style={base}>
      {on.map((i, n) => [n === 0 ? '' : n === on.length - 1 ? (on.length > 2 ? ', and ' : ' and ') : ', ', word(i.key, n ? TOLD[i.id](i) : cap(TOLD[i.id](i)))])}{on.length ? '. ' : ''}
      {light ? [on.length ? 'Then squat ' : 'Squat ', word('light', light), '. '] : null}
    </Text>
  );
}
function Page({ f }: { f: Flow<X> }) {
  const { x, items, feel } = f.s, item = items.find((i) => i.key === x.open && i.state !== 'off'), p = item ? PARTS[item.id] : null, { light, on } = sentences(f), mins = minutes(before(items, f.steps.filter((s) => s.light).length)), off = items.filter((i) => i.state === 'off');
  const ask = (id: Feel) => f.put({ feel: id, items: partsFor(id, f.s.left), dropped: [], x: X0 }, id === 'warm' ? 'Shorter, since you’re warm.' : id === 'stiff' ? 'Longer and slower.' : 'As usual again.');
  return (
    <Shell f={f} home="today">
      <Scroll px={24}>
        <Box pt={12} mb={10}><T ink="soft">{on.length || light ? `Before the squats, about ${mins} min` : 'Before the squats'}</T></Box>
        <Paragraph f={f} />
        <Box mt={10}>
          {item && p ? <Rise key={`${item.key}-${item.id}`}><Box bg="calm" r={24} clip>{p.file ? <Figure move={p.file} name={p.name} on="calm" high={180} /> : null}<Box p={16} g={8}><T>{`${p.why}. ${p.how}`}</T><Box row wrap g={8}><Chip act bare id="swap" label={`${PARTS[p.swap].name} instead`} onPress={() => f.swap(item.key)} />{item.reps && item.reps > 5 ? <Chip act bare id="fewer" label="Fewer" onPress={() => f.put({ items: items.map((i) => (i.key === item.key ? { ...i, reps: 5 } : i)) }, 'Five is plenty.')} /> : null}<Chip act bare id="skip" label="Take it out" onPress={() => f.put({ items: items.map((i) => (i.key === item.key ? { ...i, state: 'off' } : i)), x: { ...x, open: null } }, `${p.name} taken out.`)} /></Box></Box></Box></Rise>
            : x.open === 'light' ? <Rise><Box bg="calm" r={24} p={16} g={8}><T>{`Worked out from your ${f.s.kg[0]} kg. The same movement, with less on it.`}</T><Box row wrap g={8}><Chip act bare id="light-one" label="Just one of them" onPress={() => f.put({ dropped: f.steps.filter((s) => s.light).slice(0, -1).map((s) => `0-${s.slot}`) }, 'One lighter set.')} /><Chip act bare id="light-none" label="Take them out" onPress={() => f.put({ dropped: f.steps.filter((s) => s.light).map((s) => `0-${s.slot}`), x: { ...x, open: null } }, 'No lighter sets.')} /></Box></Box></Rise>
            : <Box tall={48} row>{f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : <T ink="soft">{on.length || light ? 'Tap any underlined words to change them.' : 'You can still add something.'}</T>}</Box>}
          {item && f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : null}
        </Box>
        <Box mt={12}><Chips>{feel !== 'warm' ? <Chip act id="feel-warm" label="I’m warm already" onPress={() => ask('warm')} /> : null}{feel !== 'stiff' ? <Chip act id="feel-stiff" label="I’m stiff today" onPress={() => ask('stiff')} /> : null}{feel !== 'usual' ? <Chip act id="feel-usual" label="As usual" onPress={() => ask('usual')} /> : null}{off.length && feel === 'usual' ? <Chip act id="bring" label={`Add ${PARTS[off[0].id].name.toLowerCase()}`} onPress={() => f.bring(off[0].key)} /> : null}</Chips></Box>
      </Scroll>
      <Foot flush><Button id="start" label={on.length || light ? 'I’ll do it now' : `To ${f.s.kg[0]} kg`} onPress={() => (on.length || light ? f.go('prep', { x: { ...x, open: null, far: true, away: 0 } }) : ready(f, 0))} /></Foot>
    </Shell>
  );
}
/** Form can't know what you did while the phone lay there, so it keeps the minutes and marks no lighter sets. */
function ready(f: Flow<X>, secs: number) { const n = f.steps.findIndex((s) => !s.light); f.put({ stage: 'lift', lift: 0, step: n, reps: f.steps[n].reps, warmed: secs, resting: false }); }
function Far({ f }: { f: Flow<X> }) {
  const [secs, setSecs] = useState(f.s.x.away * 60), long = secs >= 20 * 60;
  useEffect(() => { const id = setInterval(() => setSecs((n) => n + 1), 1000); return () => clearInterval(id); }, []);
  return (
    <Screen bg="calm">
      <Scroll px={24} mid>
        {long ? <Rise><Box mb={20} g={4}><Title>{`Welcome back. It’s been ${Math.round(secs / 60)} minutes.`}</Title><T>If you’ve cooled down again, one lighter set is enough.</T><Box row wrap g={8} mt={8}><Chip act bare id="one-light" label="One lighter set, then" onPress={() => { const n = Math.max(0, f.steps.findIndex((s) => !s.light) - 1); f.put({ stage: 'lift', lift: 0, step: n, reps: f.steps[n].reps, warmed: 240 }); }} /></Box></Box></Rise> : <Box mb={12}><T ink="soft">Put the phone down where you can see it.</T></Box>}
        <Paragraph f={f} large />
      </Scroll>
      <Foot><Button id="ready" bare label={`I’m ready for ${f.s.kg[0]} kg`} onPress={() => ready(f, Math.min(secs, 600) || 60)} /><Box row ends wrap><Say id="reread" ink="ink" label="Change something" onPress={() => f.go('home')} /><Say id="hurts" ink="ink" label="It hurts" onPress={f.hurts} /></Box></Foot>
    </Screen>
  );
}
function Ending({ f }: { f: Flow<X> }) {
  const { name, scale } = useTheme(), size = 25 * Math.min(scale, 1.35);
  return <End f={f} title={`${LIFTS.length} exercises, all done.`}><Text style={{ ...wordStyle({ kind: 'title' }, name, scale), fontSize: size, lineHeight: size * 1.5 }}>If you like, walk slowly for a minute and stretch your calves against a wall. Or just go home. The workout is finished either way.</Text><Figure move="heel-raise" name="Standing" high={270} button={false} /></End>;
}
