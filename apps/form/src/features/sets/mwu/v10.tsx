// 10. Check first, like a pilot moving the controls before take-off. Try the three movements this day is made of. Only what feels
// tight gets time, so on a good day there is almost no warm-up at all. The same three can be tried again at the end.
import { useState } from 'react';
import { amount, LIFTS, list, minutes, PARTS, secondsOf, WORDS, type Item, type PartId } from './data';
import { End, Saved, Shell, Stages } from './common';
import { useFlow, type Flow } from './flow';
import { Bar, Box, Button, Changed, Chip, Chips, Figure, Foot, Glyph, Rise, Say, Screen, Scroll, T, Tap, Tick, Title, useRoomy, useShort } from './kit';
import type { VersionProps } from './SetMwu';

type Felt = 'free' | 'tight';
type CheckId = 'sit' | 'hinge' | 'reach';
type X = { /** The answers of the visit before. */ last: Record<CheckId, Felt>; felt: Partial<Record<CheckId, Felt>>; now: CheckId; after: Partial<Record<CheckId, Felt>>; again: CheckId | null; lighter: CheckId[]; swaps: PartId[]; skip: PartId[] };
const X0: X = { last: { sit: 'free', hinge: 'tight', reach: 'free' }, felt: {}, now: 'sit', after: {}, again: null, lighter: [], swaps: [], skip: [] };
const CHECKS: readonly { id: CheckId; name: string; ask: string; serves: readonly number[]; words: string }[] = [
  { id: 'sit', name: 'Squat', ask: 'Squat down once, without weight.', serves: [0], words: 'the squat' }, { id: 'hinge', name: 'Hinge', ask: 'Push your hips back once, and stand up.', serves: [2, 3], words: 'the row and deadlift' }, { id: 'reach', name: 'Reach', ask: 'Lift both arms up once.', serves: [1], words: 'the bench press' },
];
const say: Record<Felt, string> = { free: 'moves freely', tight: 'a bit tight' };
const tightOf = (x: X) => CHECKS.filter((k) => x.felt[k.id] === 'tight');
/** What helps a movement that feels tight: the movement itself, and one that goes with it. */
const partsOf = (id: CheckId): readonly PartId[] => (id === 'sit' ? ['sit', 'heel'] : id === 'hinge' ? ['hinge', 'swing'] : ['reach', 'circle']);
function prepFor(x: X): Item[] { const ids: PartId[] = tightOf(x).flatMap((k) => [...partsOf(k.id)]); return ids.map((id) => ({ key: id, id, reps: PARTS[id].reps, secs: PARTS[id].secs, state: x.skip.includes(id) ? 'off' as const : 'on' as const })); }

export function V10({ state }: VersionProps) {
  const some: X = { ...X0, felt: { sit: 'free', hinge: 'tight', reach: 'free' } };
  const f = useFlow<X>(state, 'today', X0, {
    '': { items: [] }, home: { items: [] }, check: { stage: 'prep', items: [], x: { ...X0, felt: { sit: 'free' }, now: 'hinge' } }, result: { stage: 'prep', items: prepFor(some), x: some }, prep: { stage: 'prep', items: prepFor(some), x: { ...some, again: 'hinge' } },
    recheck: { stage: 'prep', items: prepFor(some).map((i) => ({ ...i, state: 'done' })), warmed: 120, x: { ...some, again: 'hinge' } }, free: { stage: 'prep', items: [], x: { ...X0, felt: { sit: 'free', hinge: 'free', reach: 'free' } } }, saved: { x: some }, end: { x: some },
  }, (s) => ({ items: [], x: { ...X0, last: { ...s.x.last, ...s.x.felt } } }));
  const all = CHECKS.every((k) => f.s.x.felt[k.id]);
  return <Stages f={f} home={<Home f={f} />} prep={!all ? <Check f={f} /> : f.s.x.again ? <Loosen f={f} /> : <Result f={f} />} end={<Ending f={f} />} saved={<Saved f={f}><Next f={f} /></Saved>} />;
}
const toBar = (f: Flow<X>) => f.start();
const answer = (f: Flow<X>, id: CheckId, felt: Felt) => { const x = { ...f.s.x, felt: { ...f.s.x.felt, [id]: felt } }, next = CHECKS.find((k) => !x.felt[k.id]); f.put({ x: { ...x, now: next?.id ?? id }, items: prepFor(x) }); };

function Home({ f }: { f: Flow<X> }) {
  const short = useShort(), roomy = useRoomy(), { last } = f.s.x, before = CHECKS.filter((k) => last[k.id] === 'tight');
  return (
    <Shell f={f} home="today">
      <Scroll>
        <Box pt={8} g={6}><T ink="soft">{`${f.s.day}, full-body strength`}</T><T kind="hero" accessibilityRole="header">Three movements, once each.</T><T>{f.s.day === 'Tuesday' ? 'Say how each one feels. Only what’s tight gets time before the bar.' : before.length ? `Last time ${list(before.map((k) => `the ${k.name.toLowerCase()}`))} felt a bit tight. See how it is today.` : 'Last time all three moved freely. See how it is today.'}</T></Box>
        {roomy ? <Box high={16} /> : <Figure move="chair-stand" at={0.45} name="Easy squat" high={short ? 150 : 300} />}
        <Box row ends g={8}>{CHECKS.map((k) => <Box key={k.id} fill={1} items="center" py={10} r={20} bg="tint"><T strong>{k.name}</T><T kind="tab" ink="soft" mid>{`for ${k.words.replace('the ', '').replace(' and deadlift', ', deadlift')}`}</T></Box>)}</Box>
      </Scroll>
      <Foot flush><Button id="start" label="Check how I move" onPress={() => f.go('prep', { x: { ...X0, last }, items: [] })} /><Box row mid wrap g={8}><Chip act id="as-last" label="Same as last time" onPress={() => { const x: X = { ...X0, last, felt: last }; f.put({ stage: 'prep', x, items: prepFor(x) }); }} /><Chip act id="no-check" label="Warm, skip it" onPress={() => { const step = Math.max(0, f.steps.filter((s) => s.light).length - 1); f.put({ stage: 'lift', lift: 0, step, reps: f.steps[step].reps, items: [] }); }} /></Box></Foot>
    </Shell>
  );
}
function Check({ f }: { f: Flow<X> }) {
  const { x } = f.s, k = CHECKS.find((c) => c.id === x.now)!, roomy = useRoomy(), file = PARTS[k.id].file!;
  return (
    <Screen bg="calm">
      <Bar onBack={() => f.go('home')} right="Skip the rest" rightId="skip-check" onRight={() => f.put({ x: { ...x, felt: { sit: 'free', hinge: 'free', reach: 'free', ...x.felt } }, items: prepFor(x) })} />
      <Box px={20} g={2}><Title>{k.ask}</Title><T ink="soft">{`The movement in ${k.words}.`}</T></Box>
      <Figure key={file} move={file} name={k.name} on="calm" fill={1} />
      <Foot>
        <Box row g={8} mb={6}>{CHECKS.map((c) => <Tap key={c.id} id={`check-${c.id}`} role="tab" on={c.id === k.id} label={`${c.name}${x.felt[c.id] ? `, ${say[x.felt[c.id]!]}` : ''}`} onPress={() => f.own({ now: c.id })} fill={1} mid tall={56} r={20} bg={c.id === k.id ? 'ink' : 'card'}><T strong ink={c.id === k.id ? 'paper' : 'ink'}>{c.name}</T>{x.felt[c.id] ? <T kind="tab" ink={c.id === k.id ? 'paper' : x.felt[c.id] === 'tight' ? 'careInk' : 'accent'}>{x.felt[c.id] === 'tight' ? 'tight' : 'free'}</T> : null}</Tap>)}</Box>
        <Box row={!roomy} g={8}><Box fill={roomy ? undefined : 1}><Button id="felt-tight" bare label="A bit tight" onPress={() => answer(f, k.id, 'tight')} /></Box><Box fill={roomy ? undefined : 1}><Button id="felt-free" bare label="Moves freely" onPress={() => answer(f, k.id, 'free')} /></Box></Box>
        <Say id="hurts" mid ink="ink" label="It hurts" onPress={f.hurts} />
      </Foot>
    </Screen>
  );
}
function Result({ f }: { f: Flow<X> }) {
  const { x, items } = f.s, tight = tightOf(x), on = items.filter((i) => i.state === 'on'), secs = on.reduce((n, i) => n + secondsOf(i), 0), lights = f.steps.filter((s) => s.light), free = 3 - tight.length;
  const change = (patch: Partial<X>, note?: string) => { const next = { ...x, ...patch }; f.put({ x: next, items: prepFor(next) }, note); };
  return (
    <Screen>
      <Bar onBack={() => f.put({ x: { ...x, felt: {}, now: 'sit' }, items: [] })} middle="Your check" />
      <Scroll>
        <Box row base g={8}><T kind="figure" tab>{String(free)}</T><T kind="head">of 3 move freely</T></Box>
        <Box mt={4} mb={14}><T>{tight.length ? `Only ${list(tight.map((k) => `the ${k.name.toLowerCase()}`))} needs time: about ${minutes(secs)} min.` : 'Nothing needs extra time today. The lighter sets are enough.'}</T></Box>
        {CHECKS.map((k) => { const t = x.felt[k.id] === 'tight', mine = items.filter((i) => partsOf(k.id).includes(i.key)); return (
          <Box key={k.id} bg={t ? 'calm' : undefined} r={22} px={t ? 16 : 0} py={t ? 12 : 4} mb={t ? 8 : 0}>
            <Tap id={`flip-${k.id}`} label={`${k.name}, ${say[x.felt[k.id]!]}. Tap to change`} onPress={() => change({ felt: { ...x.felt, [k.id]: t ? 'free' : 'tight' } }, `${k.name}: ${say[t ? 'free' : 'tight']}.`)} row ends g={8}><T kind="name">{k.name}</T><Box row g={6}><T ink={t ? 'careInk' : 'accent'} strong>{say[x.felt[k.id]!]}</T>{t ? null : <Glyph name="check" ink="accent" small />}</Box></Tap>
            {mine.map((i) => <Box key={i.key} row ends g={8}><Box fill={1}><T ink={i.state === 'off' ? 'soft' : 'ink'} strike={i.state === 'off'}>{`${PARTS[i.id].name}, ${amount(i)}`}</T></Box><Say id={`part-${i.key}`} label={i.state === 'off' ? 'Put back' : 'Leave out'} spoken={`${i.state === 'off' ? 'Put back' : 'Leave out'} ${PARTS[i.id].name}`} onPress={() => change({ skip: i.state === 'off' ? x.skip.filter((s) => s !== i.key) : [...x.skip, i.key] })} /></Box>)}
          </Box>
        ); })}
        <Box mt={12} g={2}><T kind="name">Then the bar</T><T tab>{`${lights.map((l) => `${l.kg} kg × ${l.reps}`).join(', ')}, then ${f.s.kg[0]} kg`}</T></Box>
        {f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : null}
      </Scroll>
      <Foot><Button id="loosen" label={on.length ? `Start with the ${PARTS[on[0].id].name.toLowerCase()}` : 'Go to the bar'} onPress={() => (on.length ? f.own({ again: tight[0].id }) : toBar(f))} />{on.length ? <Say id="to-bar" mid label="Go to the bar anyway" onPress={() => toBar(f)} /> : null}</Foot>
    </Screen>
  );
}
/** The parts for what was tight, and then the same check once more. */
function Loosen({ f }: { f: Flow<X> }) {
  const { x, items } = f.s, cur = items.find((i) => i.state === 'on'), tight = tightOf(x), k = tight.find((c) => !x.after[c.id]), roomy = useRoomy(), short = useShort(), [pick, setPick] = useState<PartId | null>(null);
  const settle = (felt: Felt) => { if (!k) return; const after = { ...x.after, [k.id]: felt }, more = tight.some((c) => !after[c.id]); if (felt === 'tight' && !x.lighter.includes(k.id)) { f.own({ after, lighter: [...x.lighter, k.id] }); return; } if (more) f.own({ after }); else f.put({ x: { ...x, after }, stage: 'lift', lift: 0, step: 0, reps: f.steps[0].reps }); };
  const show = items.find((i) => i.key === pick && i.state !== 'off') ?? cur, doing = tight.find((c) => cur && partsOf(c.id).includes(cur.key));
  if (cur && show && doing) { const p = PARTS[show.id]; return (
    <Screen>
      <Bar onBack={() => f.own({ again: null })} right="It hurts" rightId="hurts" onRight={f.hurts} />
      <Scroll>
        <Title>{`Two things for ${doing.words}`}</Title>
        <Box bg="calm" r={24} clip mt={12} mb={10}>{p.file ? <Figure key={p.file} move={p.file} name={p.name} on="calm" high={short ? 200 : 320} /> : <Box high={short ? 120 : 180} mid px={24}><T kind="head" mid>{p.how}</T></Box>}</Box>
        {items.filter((i) => partsOf(doing.id).includes(i.key)).map((i) => { const q = PARTS[i.id], did = i.state === 'done', out = i.state === 'off'; return (
          <Box key={i.key} row g={10}>
            <Tap id={`tick-${i.key}`} role="checkbox" on={did} label={`${q.name}, ${amount(i)}`} onPress={() => { setPick(null); if (out) f.bring(i.key); else f.did(i.key, !did); }} mid wide={48} tall={68}><Tick on={did} off={out} /></Tap>
            <Tap id={`see-${i.key}`} label={`Show ${q.name}`} onPress={() => setPick(i.key)} fill={1} tall={68} py={8}><T kind="name" ink={did || out ? 'soft' : 'ink'} strike={did}>{`${q.name}, ${amount(i)}`}</T><T kind="small" ink="soft">{out ? 'Left out. Tap the ring to put it back' : q.how}</T></Tap>
          </Box>
        ); })}
        <Box row wrap g={8} mt={8}><Chip act id="swap" label={`${PARTS[p.swap].name} instead`} onPress={() => f.swap(show.key)} /><Chip act id="skip" label={`Skip the ${p.name.toLowerCase()}`} onPress={() => { setPick(null); f.skip(show.key); }} /></Box>
        {f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : null}
      </Scroll>
      <Foot><Button id="part-done" icon="check" label={`Did the ${PARTS[cur.id].name.toLowerCase()}`} onPress={() => { setPick(null); f.did(cur.key); }} /></Foot>
    </Screen>
  ); }
  const still = tight.filter((c) => x.after[c.id] === 'tight'), low = still[still.length - 1];
  if (!k) return (
    <Screen bg="calm">
      <Bar onBack={() => f.own({ again: null })} />
      <Scroll mid><Title>{low ? 'Still a bit tight. That happens.' : 'Good to go.'}</Title><Box mt={8} g={12}><T>{low ? `You can keep the plan, or make ${low.words} 5 kg lighter today.` : 'The bar is next.'}</T>{f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : null}</Box></Scroll>
      <Foot>{low && !f.s.note ? <Button id="lighter" bare label="5 kg lighter today" onPress={() => f.put({ kg: f.s.kg.map((n, i) => (low.serves.includes(i) ? Math.max(20, n - 5) : n)) }, `${low.serves.map((i) => `${LIFTS[i].short} ${Math.max(20, f.s.kg[i] - 5)} kg`).join(', ')} today.`)} /> : null}<Button id="keep-plan" label={low && !f.s.note ? 'Keep the plan, go to the bar' : 'Go to the bar'} onPress={() => toBar(f)} /></Foot>
    </Screen>
  );
  return (
    <Screen bg="calm">
      <Bar onBack={() => f.own({ again: null })} right="It hurts" rightId="hurts" onRight={f.hurts} />
      <Box px={20} g={2}><Title>{`And now? ${k.ask}`}</Title><T ink="soft">Before, it felt a bit tight.</T></Box>
      <Figure key={PARTS[k.id].file} move={PARTS[k.id].file!} name={k.name} on="calm" fill={1} />
      <Foot><Box row={!roomy} g={8}><Box fill={roomy ? undefined : 1}><Button id="after-tight" bare label="Still tight" onPress={() => settle('tight')} /></Box><Box fill={roomy ? undefined : 1}><Button id="after-free" bare label="Better" onPress={() => settle('free')} /></Box></Box></Foot>
    </Screen>
  );
}
/** The same three once more, just to look. Nothing to pass. */
function Ending({ f }: { f: Flow<X> }) {
  const { x } = f.s, [end, setEnd] = useState<Partial<Record<CheckId, Felt>>>({}), [at, setAt] = useState<CheckId>('sit');
  return (
    <End f={f}>
      <T kind="head">Try the same three again?</T><T ink="soft">Just to notice. There’s nothing to pass.</T>
      <Figure key={PARTS[at].file} move={PARTS[at].file!} name={PARTS[at].name} high={210} />
      {CHECKS.map((k) => <Box key={k.id} row ends g={8} tall={56}><Tap id={`look-${k.id}`} label={`Show ${k.name}`} onPress={() => setAt(k.id)} fill={1} low={false} g={0}><T kind="name" ink={at === k.id ? 'accent' : 'ink'}>{k.name}</T><T kind="small" ink="soft">{x.felt[k.id] ? `Before: ${say[x.felt[k.id]!]}` : 'Not checked before'}</T></Tap><Chips>{(['tight', 'free'] as const).map((v) => <Chip key={v} id={`end-${k.id}-${v}`} label={v === 'free' ? 'Freely' : 'Tight'} on={end[k.id] === v} onPress={() => { setAt(k.id); setEnd({ ...end, [k.id]: v }); }} />)}</Chips></Box>)}
      <Box mt={12}><T ink="soft">{`A slow walk is enough of a wind-down. ${WORDS.windOptional}`}</T></Box>
    </End>
  );
}
function Next({ f }: { f: Flow<X> }) {
  const tight = tightOf(f.s.x); return <T>{tight.length ? `${tight[0].name} felt tight today, and last time too. It comes first in Friday’s check.` : 'Everything moved freely. Friday starts with the same quick check, or you can skip it.'}</T>;
}
