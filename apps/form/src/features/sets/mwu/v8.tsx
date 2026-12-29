// 8. The lighter sets, worked out. For people who think in numbers: change the working weight and every step before it moves, with
// the plates to add on each side. Going up only ever adds plates. The few minutes before the bar are one line underneath.
import { useState } from 'react';
import { amount, BAR, before, FEELS, LIFTS, lightsOf, minutes, PARTS, platesBetween, shortened, partsFor, WIND, WORDS, type Item } from './data';
import { End, Saved, Shell, Stages } from './common';
import { realSets, useFlow, type Flow } from './flow';
import { Bar, Box, Button, Changed, Chip, Chips, Figure, Foot, Glyph, Marked, RoundTap, Say, Screen, Scroll, Side, Switch, T, Tap, Tick, Title, useRoomy, useShort } from './kit';
import type { VersionProps } from './SetMwu';

type X = { look: number; unknown: number | null; big: boolean };
const X0: X = { look: 0, unknown: null, big: false };
const WITH_BAR = LIFTS.map((_, i) => i).filter((i) => !LIFTS[i].each);

export function V8({ state }: VersionProps) {
  const f = useFlow<X>(state, 'plan', X0, { new: { x: { ...X0, look: 2, unknown: 2 } }, plates: (s) => ({ x: { ...X0, big: true }, kg: s.kg.map((k, i) => (i ? k : 60)) }), heavy: (s) => ({ kg: s.kg.map((k, i) => (i ? k : 100)) }), prep: { stage: 'prep' } });
  return <Stages f={f} home={<Sheet f={f} />} prep={<Body f={f} />} end={<Ending f={f} />} saved={<Saved f={f}><Next f={f} /></Saved>} />;
}
const onItems = (f: Flow<X>) => f.s.items.filter((i) => i.state !== 'off');

function Sheet({ f }: { f: Flow<X> }) {
  const { x, kg, feel, dropped } = f.s, l = LIFTS[x.look], at = kg[x.look], unknown = x.unknown === x.look, short = useShort(), roomy = useRoomy();
  const lights = unknown ? [{ kg: 20, reps: 8 }, { kg: 25, reps: 5 }, { kg: 30, reps: 5 }] : lightsOf(x.look, at, feel), out = (i: number) => dropped.includes(`${x.look}-${i}`), high = short ? 118 : 158;
  const all = [...lights.map((s, i) => ({ ...s, i, real: false, off: !unknown && out(i) })), ...(unknown ? [] : [{ kg: at, reps: l.low, i: -1, real: true, off: false }])], top = Math.max(...all.map((s) => s.kg)), kept = all.filter((s) => !s.off);
  const step = x.big ? 10 : 2.5, move = (by: number) => { const to = x.big ? Math.round((at + by * step) / 10) * 10 : at + by * step; if (to < BAR || to > 250) return; f.put({ kg: kg.map((k, i) => (i === x.look ? to : k)) }); };
  const items = onItems(f), mins = minutes(before(items, 0));
  return (
    <Shell f={f} home="plan">
      <Scroll>
        <Box row ends pt={8}><Title>Before the work</Title><T ink="soft">{f.s.day}</T></Box>
        <Box mt={8}><Side label="Exercises" g={6}>{WITH_BAR.map((i) => <Tap key={i} id={`lift-${i}`} role="tab" on={x.look === i} label={`${LIFTS[i].name}, ${kg[i]} kilos`} onPress={() => f.own({ look: i })} mid px={14} tall={46} r={20} bg={x.look === i ? 'ink' : 'tint'}><T strong ink={x.look === i ? 'paper' : 'ink'} tab>{`${LIFTS[i].short} ${x.unknown === i ? '?' : kg[i]}`}</T></Tap>)}</Side></Box>
        <Box row ends mt={12}>
          <Box fill={1}><T ink="soft">{unknown ? 'No working weight yet' : 'Working weight'}</T><Box row base g={6} live><T kind="figure" tab>{unknown ? '20+' : String(at)}</T><T kind="head">kg</T></Box></Box>
          {unknown ? null : <Box row g={8}><RoundTap id="kg-less" icon="minus" label="Less weight" onPress={() => move(-1)} /><RoundTap id="kg-more" icon="plus" label="More weight" onPress={() => move(1)} /></Box>}
        </Box>
        <Marked mark={all.map((s) => `${s.kg}${s.off}`).join()} r={20}><Box row items="flex-end" g={8} high={roomy ? high + 96 : high + 52} mt={4}>
          {all.map((s, n) => { const prev = kept[kept.findIndex((k) => k.i === s.i) - 1], add = s.off ? [] : platesBetween(prev?.kg ?? BAR, s.kg); return (
            <Tap key={`${s.i}-${n}`} id={`bar-${s.i}`} label={`${s.kg} kilos, ${s.reps} reps${s.off ? ', left out' : s.real ? ', the sets that count' : ', lighter set'}${add.length ? `. Add ${add.join(' and ')} on each side` : ''}`} onPress={() => { if (s.real || unknown) return; f.put({ dropped: s.off ? dropped.filter((d) => d !== `${x.look}-${s.i}`) : [...dropped, `${x.look}-${s.i}`] }, s.off ? `${s.kg} kg is back.` : `${s.kg} kg left out.`); }} fill={1} low items="center" g={4}>
              <T kind="small" ink="soft" tab numberOfLines={1}>{s.off ? 'out' : add.length ? `+${add.join('+')}` : 'bar'}</T>
              <Box wide="100%" high={Math.max(50, high * (s.kg / top))} r={18} bg={s.real ? 'accent' : s.off ? undefined : 'calm'} ring={s.off ? 'line' : undefined} mid><T kind="head" tab ink={s.real ? 'onAccent' : s.off ? 'soft' : 'ink'} strike={s.off}>{s.kg}</T></Box>
              <T kind="small" tab strong={s.real} numberOfLines={1}>{s.real ? `${l.sets} × ${s.reps}` : `× ${s.reps}`}</T>
            </Tap>
          ); })}
        </Box></Marked>
        <Box tall={48} row>{f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : <T kind="small" ink="soft">{unknown ? 'Go up by 5 kg until it starts to feel like work. That becomes your weight.' : x.look ? 'You’re moving by now, so one lighter set at most.' : 'Plates to add each side. Tap a step to drop it.'}</T>}</Box>
        <Side label="About the weights"><Chip act id="unknown" label={unknown ? 'I know my weight' : 'Not sure of my weight'} onPress={() => f.own({ unknown: unknown ? null : x.look })} /><Chip act id="plates" label={x.big ? 'We have small plates' : 'No small plates here'} onPress={() => f.put({ x: { ...x, big: !x.big }, kg: x.big ? kg : kg.map((k, i) => (LIFTS[i].each ? k : Math.max(BAR, Math.floor(k / 10) * 10))) }, x.big ? 'Steps of 2.5 kg again.' : 'Weights now go in tens, always down.')} /></Side>
        <Box mt={18} g={8}><T kind="head">{items.length ? `First, ${mins} min without the bar` : 'Nothing before the bar'}</T>{items.length ? <T ink="soft">{items.map((i) => `${PARTS[i.id].name}, ${amount(i)}`).join(' · ')}</T> : null}
          <Side label="How you arrive">{FEELS.map((o) => <Chip key={o.id} id={`feel-${o.id}`} label={o.label} on={feel === o.id} onPress={() => f.arrive(o.id)} />)}{items.length > 1 ? <Chip act id="shorter" label="Shorter" onPress={() => f.put({ items: shortened(f.s.items) }, 'Just the easy squat.')} /> : null}{items.length ? <Chip act id="no-body" label="None" onPress={() => f.put({ items: f.s.items.map((i) => ({ ...i, state: 'off' })) }, 'Straight to the bar.')} /> : <Chip act id="body-back" label="Put it back" onPress={() => f.put({ items: partsFor(feel, f.s.left) })} />}</Side>
        </Box>
      </Scroll>
      <Foot flush><Button id="start" label={items.length ? `Start, ${PARTS[items[0].id].name.toLowerCase()} first` : `Start at ${f.steps[0].kg} kg`} onPress={() => (items.length ? f.go('prep') : f.start())} /></Foot>
    </Shell>
  );
}

/** One end of the bar with every plate the lighter sets and the first real set will need, in the order they go on. The walk is when to fetch them. */
function Load({ load }: { load: readonly { plate: number; to: number }[] }) {
  const last = load[load.length - 1].to;
  return (
    <Box fill={1} mid g={16} px={20}>
      <Box row label={`One end of the bar: ${load.map((l) => `${l.plate} for ${l.to}`).join(', ')}`}>
        <Box wide={72} high={12} r={6} bg="soft" />
        <Box row g={6}>{load.map((l, n) => <Box key={n} wide={40} high={Math.min(170, 84 + l.plate * 5)} r={12} bg={l.to === last ? 'accent' : 'ink'} mid><T kind="name" ink={l.to === last ? 'onAccent' : 'paper'} tab>{l.plate}</T></Box>)}</Box>
        <Box wide={28} high={12} r={6} bg="soft" />
      </Box>
      <Box g={2}><T kind="head" mid>Bring these back with you</T><T mid>{`For each side: ${load.map((l, n) => `${l.plate} kg ${n ? 'more ' : ''}for ${l.to}`).join(', ')}.`}</T></Box>
    </Box>
  );
}

/** All the parts on one screen, as numbers to tap. It never asks for one before another. */
function Body({ f }: { f: Flow<X> }) {
  const items = onItems(f), [pick, setPick] = useState<string | null>(null), cur: Item | undefined = items.find((i) => i.key === pick) ?? items.find((i) => i.state === 'on') ?? items[0], done = items.every((i) => i.state === 'done'), first = f.steps[0];
  if (!cur) return null; const p = PARTS[cur.id], load = f.steps.filter((s, n) => s.light || n === 0 || f.steps[n - 1].light).flatMap((s, n, all) => platesBetween(n ? all[n - 1].kg : BAR, s.kg).map((plate) => ({ plate, to: s.kg })));
  return (
    <Screen bg="calm">
      <Bar onBack={() => f.go('home')} middle={`${items.filter((i) => i.state === 'done').length} of ${items.length}`} right="It hurts" rightId="hurts" onRight={f.hurts} />
      <Box px={20} g={2}><Title>{p.name}</Title><T>{p.how}</T><T ink="soft">{`${p.why}.`}</T></Box>
      <Box fill={1}>{p.file ? <Figure key={p.file} move={p.file} name={p.name} on="calm" fill={1} /> : cur.id === 'walk' && load.length ? <Load load={load} /> : <Box fill={1} mid><T kind="figure" tab>{amount(cur)}</T></Box>}</Box>
      <Foot>
        <Box row g={8} mb={4}>{items.map((i) => { const did = i.state === 'done', now = i.key === cur.key; return <Tap key={i.key} id={`num-${i.key}`} role="tab" on={now} label={`${PARTS[i.id].name}, ${amount(i)}${did ? ', done' : ''}`} onPress={() => setPick(i.key)} fill={1} mid tall={64} r={20} bg={now ? 'ink' : 'card'}>{did ? <Glyph name="check" ink={now ? 'paper' : 'accent'} small /> : <T kind="head" tab ink={now ? 'paper' : 'ink'}>{i.secs ? `${i.secs / 60}′` : i.reps}</T>}<T kind="tab" ink={now ? 'paper' : 'soft'} numberOfLines={1}>{PARTS[i.id].name}</T></Tap>; })}</Box>
        {f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : null}
        <Button id="body-done" label={done ? `To the bar, ${first.kg} kg × ${first.reps}` : 'Done'} onPress={() => { if (done) f.start(); else { f.did(cur.key); setPick(null); } }} />
        <Box row ends wrap><Say id="swap" ink="ink" icon="repeat" label={PARTS[p.swap].name} spoken={`Swap for ${PARTS[p.swap].name}`} onPress={() => f.swap(cur.key)} />{done ? null : <Say id="to-bar" ink="ink" label="Go to the bar" onPress={f.start} />}</Box>
      </Foot>
    </Screen>
  );
}
function Ending({ f }: { f: Flow<X> }) {
  const { log, wind } = f.s, did = wind.includes('slow');
  return (
    <End f={f}>
      <Box row g={24} mb={12}>{([[realSets(log), 'count'], [log.length - realSets(log), 'lighter']] as const).map(([n, w]) => <Box key={w}><T kind="figure" tab>{String(n)}</T><T ink="soft">{w}</T></Box>)}</Box>
      {LIFTS.map((l, i) => { const mine = log.filter((e) => e.lift === i), real = mine.filter((e) => !e.light); return mine.length ? <Box key={l.id} row ends base tall={44} g={8}><T kind="name">{l.short}</T><Box row base g={8} shrink><T kind="small" ink="soft" tab>{mine.filter((e) => e.light).map((e) => e.kg).join(', ')}</T><T strong tab>{real.length ? `${real[0].kg} kg × ${real.map((e) => e.reps).join(', ')}` : 'lighter only'}</T></Box></Box> : null; })}
      <Box mt={12}><Switch id="wind" label="A slow minute of walking" line={did ? 'Noted as a minute. Not a set.' : `${WIND.slow.why}. ${WORDS.windOptional}`} on={did} onPress={() => f.put({ wind: did ? [] : ['slow'] })} /></Box>
    </End>
  );
}
function Next({ f }: { f: Flow<X> }) {
  const [took, take] = useState(false), kg = f.s.kg[0], more = lightsOf(0, kg + 2.5, 'usual');
  return <Box g={8}><T>{took ? `Squats at ${kg} kg on Friday. The steps before it are ${more.length ? lightsOf(0, kg, 'usual').map((l) => l.kg).join(' and ') : 'none'}.` : `Squats stay at ${kg} kg. If today was comfortable, Friday can be ${kg + 2.5}, and the steps before it follow.`}</T><Chips>{took ? <Chip act bare id="next-undo" label={`Back to ${kg - 2.5} kg`} onPress={() => { f.put({ kg: f.s.kg.map((k, i) => (i ? k : k - 2.5)) }); take(false); }} /> : <Chip act bare id="next-more" label={`Make it ${kg + 2.5} kg`} onPress={() => { f.put({ kg: f.s.kg.map((k, i) => (i ? k : k + 2.5)) }); take(true); }} />}</Chips>{f.s.dropped.length ? <Box row g={8}><Tick on /><T kind="small">You left out a step today. It’s offered again next time.</T></Box> : null}</Box>;
}
