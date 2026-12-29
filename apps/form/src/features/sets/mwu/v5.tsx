// 5. Until it feels ready. No list, count or clock: one movement at a time and one question, the way an optician asks "better, or the
// same?". Two easy answers and you're at the bar, where the same question decides the next weight.
import { useState } from 'react';
import { LIFTS, PARTS, WIND, WORDS, type PartId, type WindId } from './data';
import { End, Saved, Shell, Stages } from './common';
import { useFlow, type Flow, type State } from './flow';
import { Bar, Box, Button, Changed, Chip, Chips, Field, Figure, Foot, Rise, RoundTap, Say, Screen, Scroll, T, Title, useRoomy, useShort } from './kit';
import type { VersionProps } from './SetMwu';

type Said = 'easy' | 'stiff';
type X = { part: PartId; said: Said[]; bar: boolean; lighter: boolean; /** How often it felt stiff the visit before. */ last: number | null };
const X0: X = { part: 'sit', said: [], bar: false, lighter: false, last: null };
const stiffIn = (x: X) => x.said.filter((s) => s === 'stiff').length;
const SLOW = 3;
/** What to do and what is asked, changing with the last answer so it never repeats itself word for word. */
const LINES: Record<'first' | 'again' | 'more', (name: string) => string> = { first: () => 'Do a few, slowly.', again: () => 'A few more, just as slowly.', more: () => 'Again, and only as far as it likes to go.' };

export function V5({ state }: VersionProps) {
  const f = useFlow<X>(state, 'coach', X0, {
    prep: { stage: 'prep' }, stiff: { stage: 'prep', x: { ...X0, said: ['stiff'] } }, slow: { stage: 'prep', x: { ...X0, said: ['stiff', 'stiff', 'stiff'] } }, hinge: { stage: 'prep', x: { ...X0, part: 'hinge', said: ['stiff', 'easy'] } },
    light: { stage: 'prep', warmed: 90, x: { ...X0, bar: true, said: ['easy', 'easy'] } },
    ready: (s: State<X>) => ({ stage: 'prep', warmed: 90, step: 2, x: { ...X0, bar: true, said: ['easy', 'easy'] }, log: [{ lift: 0, kg: 20, reps: 8, light: true }, { lift: 0, kg: 30, reps: 5, light: true }], reps: LIFTS[0].low, items: s.items }),
  }, (s) => ({ x: { ...X0, last: s.x.said.length ? stiffIn(s.x) : s.x.last } }));
  return <Stages f={f} home={<Home f={f} />} prep={f.s.x.bar ? <Weight f={f} /> : <Feel f={f} />} end={<Ending f={f} />} saved={<Saved f={f}><Next f={f} /></Saved>} />;
}

/** It is Coach who asks, so it starts in Coach. */
function Home({ f }: { f: Flow<X> }) {
  const [text, setText] = useState(''), [reply, setReply] = useState<string | null>(null), { last } = f.s.x, short = useShort(), roomy = useRoomy();
  const send = () => { const t = text.trim(); if (!t) return; setText(''); setReply(/pain|hurt|sharp|dizz/i.test(t) ? 'If it’s new or sharp, leave today and see someone about it first.' : /stiff|slow|tired|sore/i.test(t) ? 'Then we take it slowly. Begin whenever you like, and tell me how it feels as you go.' : /warm|walk|run|cycl/i.test(t) ? 'Good, you’re moving already. You could go straight to the bar.' : 'Thank you. We’ll see how it feels once you move.'); };
  return (
    <Shell f={f} home="coach">
      <Scroll>
        <Box pt={8}><T ink="soft">Coach</T><T kind="hero" accessibilityRole="header">Squats first today. How do you feel?</T></Box>
        {roomy ? null : <Figure move="chair-stand" name="Easy squat" high={short ? 130 : 290} />}
        <Box mt={8}>{reply ? <Rise><T>{reply}</T></Rise> : <T>{last === null ? 'You move a little, and tell me when it feels easy. That’s all. No count, no clock.' : last ? `Last time it felt stiff ${last === 1 ? 'once' : `${last} times`} before it felt easy. We’ll begin there again, slowly.` : 'Last time everything felt easy quickly, so I’ll ask just once before the bar.'}</T>}</Box>
      </Scroll>
      <Foot flush><Box g={8}><Button id="start" label="Let’s see" onPress={() => f.go('prep', { x: { ...X0, last } })} /><Chips mid><Chip act id="warm" label="I’m warm" onPress={() => { f.put({ stage: 'prep', x: { ...X0, last, bar: true }, lift: 0, step: 0, reps: f.steps[0].reps }); }} /><Chip act id="skip-all" label={`Straight to ${f.s.kg[0]} kg`} onPress={() => { const n = f.steps.findIndex((s) => !s.light); f.put({ stage: 'lift', lift: 0, step: n, reps: f.steps[n].reps }); }} /></Chips><Box row g={8}><Field id="coach-text" value={text} onChange={setText} hint="Or say it in your words" label="Tell Coach how you feel" onDone={send} /><RoundTap id="coach-send" icon="send" label="Send" onPress={send} /></Box></Box></Foot>
    </Shell>
  );
}
/** The two answers always stand in the same two places. */
const Answers = ({ no, yes, onNo, onYes }: { no: string; yes: string; onNo: () => void; onYes: () => void }) => { const roomy = useRoomy(); return <Box row={!roomy} g={10}><Box fill={roomy ? undefined : 1}><Button id="answer-no" bare label={no} onPress={onNo} /></Box><Box fill={roomy ? undefined : 1}><Button id="answer-yes" bare label={yes} onPress={onYes} /></Box></Box>; };

function Feel({ f }: { f: Flow<X> }) {
  const { x } = f.s, p = PARTS[x.part], here = x.part === 'sit' ? x.said : x.said.slice(x.said.lastIndexOf('easy') + 1), stiff = here.length, slow = stiff >= SLOW && !x.lighter;
  const secs = 40 * Math.max(1, x.said.length + 1);
  const easy = () => { const said = [...x.said, 'easy' as const]; if ((x.part === 'sit' || x.part === 'step') && x.last !== 0) f.put({ x: { ...x, said, part: 'hinge' } }); else f.put({ x: { ...x, said, bar: true }, warmed: secs, lift: 0, step: 0, reps: f.steps[0].reps }); };
  return (
    <Screen bg="calm">
      <Bar close onBack={() => f.go('home')} right="It hurts" onRight={f.hurts} rightId="hurts" />
      <Box px={24} g={6} key={`${x.part}-${stiff}`}><Rise><Title>{`${p.name}. ${LINES[stiff === 0 ? 'first' : stiff === 1 ? 'again' : 'more'](p.name)}`}</Title><Box mt={6}><T ink="soft">{`${p.why}.`}</T></Box></Rise></Box>
      <Box fill={1}>{p.file ? <Figure key={p.file} move={p.file} name={p.name} on="calm" fill={1} /> : <Box fill={1} mid px={24}><T kind="head" mid>{p.how}</T></Box>}</Box>
      <Foot>
        {slow ? <Rise><Box bg="card" r={22} p={16} g={8} mb={8}><T strong>Some days stay slow.</T><T>{`Make the squats ${f.s.kg[0] - 5} kg today?`}</T><Box row wrap g={8}><Chip act id="lighter" label="Yes, lighter" onPress={() => f.put({ kg: f.s.kg.map((k, i) => (i ? k : k - 5)), x: { ...x, lighter: true } }, `${f.s.kg[0] - 5} kg today.`)} /><Chip act id="keep" label={`Keep ${f.s.kg[0]} kg`} onPress={() => f.own({ lighter: true })} /></Box></Box></Rise> : <Box items="center" mb={4}>{f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : <T kind="head" mid>{stiff ? 'Easier than before?' : 'How does that feel?'}</T>}</Box>}
        <Answers no={stiff ? 'About the same' : 'Still stiff'} yes={stiff ? 'Easier' : 'Easy'} onNo={() => f.own({ said: [...x.said, 'stiff'] })} onYes={easy} />
        <Box row ends wrap><Say id="swap" ink="ink" label="Something else" onPress={() => f.put({ x: { ...x, part: p.swap } }, `${PARTS[p.swap].name} instead.`)} /><Say id="enough" ink="ink" label="I’m ready for the bar" onPress={() => f.put({ x: { ...x, bar: true }, warmed: x.said.length ? secs : 0, lift: 0, step: 0, reps: f.steps[0].reps })} /></Box>
      </Foot>
    </Screen>
  );
}
function Weight({ f }: { f: Flow<X> }) {
  const { now, steps } = f; if (!now) return null;
  const done = !now.light, before = f.s.log[f.s.log.length - 1], again = f.s.log.length > f.s.step;
  return (
    <Screen bg="calm">
      <Bar onBack={() => f.put({ x: { ...f.s.x, bar: false }, log: [], step: 0 })} right="It hurts" onRight={f.hurts} rightId="hurts" />
      <Box px={24} g={6} key={`${f.s.step}-${f.s.log.length}`}><Rise><Title>{done ? `You’re ready. ${now.kg} kg is next.` : now.kg === 20 ? (again ? 'The bar again, just as slowly.' : 'Now the bar, with nothing on it.') : `${now.kg} kg, ${now.reps} times.`}</Title><Box mt={6}><T ink="soft">{done ? 'The next one counts. Nothing else changes.' : 'The same movement you just did.'}</T></Box></Rise></Box>
      <Figure move="back-squat" empty={now.kg === 20} name="Back squat" on="calm" fill={1} />
      <Foot>
        {done ? <Button id="first-real" label="To the first real set" onPress={() => f.go('lift', { resting: false })} /> : <><Box items="center" mb={4}><T kind="head" mid>How heavy was that?</T></Box>
          <Answers no="Not light yet" yes="Light" onNo={() => f.put({ log: [...f.s.log, { lift: 0, kg: now.kg, reps: now.reps, light: true }] }, 'Same weight once more.')} onYes={f.logSet} />
          <Say id="enough" ink="ink" mid label={`Go to ${f.s.kg[0]} kg now`} onPress={() => { const n = steps.findIndex((s) => !s.light); f.put({ stage: 'lift', step: n, reps: steps[n].reps }); }} /></>}
        {done && before ? <Box items="center"><T kind="small" ink="soft">{`${f.s.log.length} lighter ${f.s.log.length === 1 ? 'set' : 'sets'} on the way here`}</T></Box> : null}
      </Foot>
    </Screen>
  );
}
/** The same kind of question at the end. "Nothing" is a full answer. */
function Ending({ f }: { f: Flow<X> }) {
  const [where, setWhere] = useState<WindId | 'none' | null>(null), w = where && where !== 'none' ? WIND[where] : null;
  return (
    <End f={f}>
      <T kind="head">Does anything still feel tight?</T>
      <Box mt={12}><Chips label="Still tight">{([['none', 'No, nothing'], ['calf', 'My calves'], ['chest', 'My chest'], ['breathe', 'I’m out of breath']] as const).map(([id, label]) => <Chip key={id} id={`tight-${id}`} label={label} on={where === id} onPress={() => { setWhere(id); f.put({ wind: id === 'none' ? [] : [id] }); }} />)}</Chips></Box>
      {where === 'none' ? <Box mt={16}><Rise><T>Then you’re finished.</T></Rise></Box> : w ? <Box mt={16} key={where}><Rise><T kind="name">{w.name}</T><Box mt={4}><T>{`${w.how} Until it feels easier, or a minute at most.`}</T></Box></Rise></Box> : <Box mt={16}><T ink="soft">{WORDS.windOptional}</T></Box>}
      <Figure move="chair-stand" name="Standing" high={250} button={false} />
    </End>
  );
}
function Next({ f }: { f: Flow<X> }) {
  const stiff = stiffIn(f.s.x);
  return <T>{stiff ? `It felt stiff ${stiff === 1 ? 'once' : `${stiff} times`} before it felt easy. Next time begins there again, slowly.` : 'Everything felt easy quickly. Next time asks you just once.'}</T>;
}
