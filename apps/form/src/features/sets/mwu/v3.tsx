// 3. It starts from what you have already done today. Walked here? Then the walk is crossed off. What is left is a short list on
// Today to tick in any order, and the bar is one tap away the whole time.
import { useState } from 'react';
import { amountSaid, before, minutes, partsFor, PARTS, WIND, WORDS, type Item, type PartId, type WindId } from './data';
import { End, Shell, Stages } from './common';
import { useFlow, type Flow, type State } from './flow';
import { Box, Button, Changed, Chip, Chips, Figure, Foot, Glyph, Marked, Say, Scroll, Side, T, Tap, Tick, Title, useShort } from './kit';
import { Still } from './stills';
import type { VersionProps } from './SetMwu';

type Before = 'walked' | 'cycled' | 'stairs' | 'sat' | 'up';
type X = { had: Before[]; open: PartId | null; room: boolean; stale: boolean };
const X0: X = { had: [], open: null, room: true, stale: false };
const HAD: readonly { id: Before; label: string; /** Parts it stands in for. */ counts?: readonly PartId[]; /** Asks for a little more instead. */ more?: boolean; say: string }[] = [
  { id: 'walked', label: 'Walked here', counts: ['walk'], say: 'Your walk counts, so the easy walk is done.' }, { id: 'cycled', label: 'Cycled', counts: ['walk', 'heel'], say: 'Cycling counts. The easy walk is done.' },
  { id: 'stairs', label: 'Took the stairs', counts: ['heel'], say: 'Stairs count for your ankles.' }, { id: 'sat', label: 'Sat for hours', more: true, say: 'A little more to begin with, then.' }, { id: 'up', label: 'Just got up', more: true, say: 'A slower start, then.' },
];
function listFor(x: X, s: Pick<State<X>, 'left' | 'items'>): { items: Item[]; feel: 'usual' | 'stiff' } {
  const had = HAD.filter((h) => x.had.includes(h.id)), feel = had.some((h) => h.more) ? 'stiff' as const : 'usual' as const, covered = x.stale ? [] : had.flatMap((h) => h.counts ?? []);
  return { feel, items: partsFor(feel, s.left).map((i) => { const was = s.items.find((o) => o.key === i.key), to = !x.room && i.key === 'walk' ? { ...i, id: 'heel' as const, secs: undefined, reps: 10 } : i; return covered.includes(i.key) ? { ...to, state: 'done' as const } : was?.state === 'done' && was.id === i.id && !HAD.some((h) => h.counts?.includes(i.key)) ? { ...to, state: 'done' as const } : to; }).filter((i, n, all) => all.findIndex((o) => o.id === i.id) === n) };
}

export function V3({ state }: VersionProps) {
  const at = (x: Partial<X>) => (s: State<X>) => { const next = { ...X0, ...x }; return { x: next, ...listFor(next, s) }; };
  const f = useFlow<X>(state, 'today', X0, { walked: at({ had: ['walked'] }), stiff: at({ had: ['up'] }), prep: at({ had: ['walked'], open: 'hinge' }), room: at({ room: false }), stale: at({ had: ['walked'], stale: true }) });
  return <Stages f={f} home={<Home f={f} />} end={<Ending f={f} />} />;
}

function Home({ f }: { f: Flow<X> }) {
  const { x, items } = f.s, todo = items.filter((i) => i.state === 'on'), mins = minutes(before(items, 0)), lights = f.steps.filter((s) => s.light), short = useShort();
  const change = (next: X, note: string) => f.put({ x: next, ...listFor(next, f.s), warmed: 0 }, note);
  const covered = (i: Item) => !x.stale && HAD.some((h) => x.had.includes(h.id) && h.counts?.includes(i.key));
  return (
    <Shell f={f} home="today">
      <Scroll>
        <Box pt={8}><T ink="soft">Tuesday, back squat first</T><Title>What have you done already?</Title></Box>
        <Box mt={12}><Side label="Already today">{HAD.map((h) => <Chip key={h.id} id={`had-${h.id}`} many label={h.label} on={x.had.includes(h.id)} onPress={() => { const has = x.had.includes(h.id); change({ ...x, stale: false, had: has ? x.had.filter((y) => y !== h.id) : [...x.had.filter((y) => !(h.more && HAD.find((z) => z.id === y)?.more)), h.id] }, has ? 'Back as it was.' : h.say); }} />)}</Side></Box>
        {f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : x.stale ? <Changed text="Your walk was 40 minutes ago, so the easy walk is back." onUndo={() => change({ ...x, stale: false }, 'Your walk counts.')} /> : <Box tall={16} />}
        <Marked mark={String(todo.length)}><Box row base ends><T kind="head">{todo.length ? `Left to do: about ${mins} min` : 'Nothing left to do first'}</T></Box></Marked>
        <Box mt={4}>{items.map((i) => {
          const p = PARTS[i.id], done = i.state === 'done', off = i.state === 'off', open = x.open === i.key;
          return (
            <Box key={i.key}>
              <Box row g={12}>
                <Tap id={`tick-${i.key}`} role="checkbox" on={done} label={`${p.name}, ${amountSaid(i)}`} onPress={() => (off ? f.bring(i.key) : f.did(i.key, !done))} mid wide={48} tall={60}><Tick on={done} off={off} /></Tap>
                <Tap id={`open-${i.key}`} open={open} label={`${p.name}. ${p.why}`} onPress={() => f.own({ open: open ? null : i.key })} fill={1} row g={8} tall={short ? 58 : 66}>
                  <Box fill={1}><T kind="name" ink={off || done ? 'soft' : 'ink'} strike={done}>{`${p.name}${off ? '' : `, ${amountSaid(i)}`}`}</T><T kind="small" ink="soft">{off ? 'You usually skip this. Tap the ring to add it' : covered(i) ? 'Counted from before' : p.why}</T></Box>
                  {p.file && !off ? <Still move={p.file} size={58} /> : null}<Glyph name={open ? 'chevron-up' : 'chevron-down'} ink="soft" small />
                </Tap>
              </Box>
              {open ? <Box bg="calm" r={24} clip mb={8}>{p.file ? <Figure move={p.file} name={p.name} on="calm" high={210} /> : null}<Box p={16} g={4}><T>{p.how}</T><Box row wrap g={8} mt={4}><Chip act bare id="swap" label={`${PARTS[p.swap].name} instead`} onPress={() => f.swap(i.key)} /><Chip act bare id="skip" label="Leave it out" onPress={() => f.put({ items: items.map((o) => (o.key === i.key ? { ...o, state: 'off' } : o)), x: { ...x, open: null } }, `${p.name} left out.`)} /></Box></Box></Box> : null}
            </Box>
          );
        })}</Box>
        <Box row wrap g={8} mt={8}>{x.room ? <Chip act id="room" label="No room to walk here" onPress={() => change({ ...x, room: false }, 'Then heel raises, on the spot.')} /> : null}{todo.length > 1 ? <Chip act id="short" label="Just one thing" onPress={f.shorten} /> : null}</Box>
      </Scroll>
      <Foot flush><Button id="start" label={todo.length && f.s.warmed ? 'That’ll do, go to the bar' : 'Go to the bar'} onPress={f.start} /><Box items="center"><T kind="small" ink="soft" mid>{lights.length ? `Starts light: ${lights.map((l) => `${l.kg} kg × ${l.reps}`).join(', then ')}` : `Starts at ${f.s.kg[0]} kg`}</T></Box></Foot>
    </Shell>
  );
}
/** The same kind of list at the other end: anything ticked is fine, and so is nothing. */
function Ending({ f }: { f: Flow<X> }) {
  const ids: WindId[] = ['slow', 'calf', 'chest'], [way, setWay] = useState<string | null>(null);
  return (
    <End f={f}>
      <T kind="head">How are you getting home?</T>
      <Box mt={10} mb={12}><Chips label="Going home">{['Walking', 'Cycling', 'By car or bus'].map((w) => <Chip key={w} id={`home-${w}`} label={w} on={way === w} onPress={() => { setWay(w); f.put({ wind: w === 'By car or bus' ? f.s.wind.filter((i) => i !== 'slow') : ['slow', ...f.s.wind.filter((i) => i !== 'slow')] }); }} />)}</Chips></Box>
      {way ? <T>{way === 'By car or bus' ? 'Then a slow minute on your feet first might feel good.' : `${way} home slowly is your wind-down. Nothing else to do.`}</T> : <T ink="soft">{WORDS.windOptional}</T>}
      <Box mt={8}>{ids.map((id) => { const did = f.s.wind.includes(id); return <Tap key={id} id={`wind-${id}`} role="checkbox" on={did} label={WIND[id].name} onPress={() => f.put({ wind: did ? f.s.wind.filter((w) => w !== id) : [...f.s.wind, id] })} row g={12} tall={64}><Tick on={did} /><Box fill={1}><T kind="name" ink={did ? 'soft' : 'ink'} strike={did}>{`${WIND[id].name}, a minute`}</T><T kind="small" ink="soft">{WIND[id].how}</T></Box></Tap>; })}</Box>
      {f.s.wind.length ? <Say id="wind-clear" label="Clear these" onPress={() => { setWay(null); f.put({ wind: [] }); }} /> : null}
    </End>
  );
}
