// 8. Bring the routine you have. Form reads it as it is typed, counts what it covers, keeps every line, and offers a few
// additions one at a time. Each is accepted or refused like a suggested edit. Nothing already there is changed.
import { useMemo } from 'react';
import { Closed, FREE_KEEPS, HaveAccount, HealthAsk, Home, MemberLine, OfferDock, Resumed, SeeSomeone, StartButton, TermPick, TODAY } from './common';
import { fileOf, listed, NOTHING, planOf, SLOT_WORDS, useFlow, type Answers, type Flow, type Move, type Slot } from './flow';
import { Bar, Box, Button, Chip, Chips, Field, Figure, Foot, Glyph, Rise, Say, Screen, Scroll, T } from './kit';
import type { VersionProps } from './SetMob';

const GYM = 'Back squat 3x5 185\nBench press 4x6 135\nOverhead press 3x8 75\nBB thing 3x10 95\nBiceps curl 3x12 25', WALK = 'Walk 40 minutes most days\nStretching 1x10\nGardening on Sundays';
type Line = { id: string; name: string; sets: number; reps: number; lb: number | null; slot: Slot | null; kind: 'lift' | 'life' | 'unknown' };
const KNOWN: readonly [RegExp, Slot][] = [[/squat|leg press|chair/i, 'sit'], [/bench|push|press|dip|chest/i, 'push'], [/deadlift|rdl|hinge|bridge|swing/i, 'hinge'], [/row|pull|chin|lat |curl/i, 'pull'], [/lunge|split|step/i, 'step'], [/calf|heel/i, 'heel'], [/plank|dead bug|core|ab/i, 'trunk'], [/carry/i, 'carry']];
const LIFE = /walk|garden|stretch|yoga|swim|bike|cycl|danc|golf|class|run/i;
/** Reads one line per movement: a name, then sets by reps, then a weight. What it cannot place stays, marked as a question. */
export function readRoutine(text: string, fixed: Readonly<Record<string, Slot>> = {}): Line[] {
  return text.split('\n').map((l) => l.trim()).filter(Boolean).map((raw, i) => {
    const m = /^(.*?)(?:\s+(\d+)\s*[x×]\s*(\d+))?(?:\s*(?:@|at)?\s*(\d+(?:\.\d+)?)\s*(?:lbs?|kg)?)?$/i.exec(raw), life = LIFE.test(raw), sized = m && m[2];
    const name = (sized ? m[1] : raw).trim(), slot = fixed[name] ?? (life ? null : KNOWN.find(([find]) => find.test(name))?.[1] ?? null);
    return { id: `${i}-${name}`, name, sets: sized ? Number(m[2]) : 0, reps: sized ? Number(m[3]) : 0, lb: sized && m[4] ? Math.round(Number(m[4]) * (/kg\s*$/i.test(raw) ? 2.2046 : 1)) : null, slot, kind: life ? 'life' : slot ? 'lift' : 'unknown' };
  });
}
const SLOTS: readonly Slot[] = ['push', 'pull', 'sit', 'hinge', 'step', 'heel'];
const setsIn = (lines: readonly Line[], slot: Slot) => lines.filter((l) => l.slot === slot && !/curl/i.test(l.name)).reduce((n, l) => n + l.sets, 0);
/** At most three additions, only for parts that nothing covers. */
export function additions(lines: readonly Line[], a: Answers): Move[] {
  const order: readonly Slot[] = lines.some((l) => l.kind === 'lift') ? ['pull', 'hinge', 'step', 'heel', 'sit', 'push'] : ['sit', 'push', 'pull', 'heel'];
  return order.filter((slot) => !setsIn(lines, slot)).slice(0, 3).map((slot) => planOf({ ...a, minutes: 45 }).find((m) => m.slot === slot)!);
}
type X = { text: string; fixed: Record<string, Slot>; asIs: readonly string[]; yes: readonly Slot[]; no: readonly Slot[]; photo: boolean };
const X0: X = { text: '', fixed: {}, asIs: [], yes: [], no: [], photo: false };
const LIFTER: Answers = { ...NOTHING, place: 'gym', level: 'regular', minutes: 45, days: 3 }, WALKER: Answers = { ...NOTHING, place: 'home', level: 'new', minutes: 20, days: 2 };
const G = { text: GYM, fixed: { 'BB thing': 'pull' as const } };
const NAMED = {
  typed: { at: 'bring', x: { text: GYM } }, photo: { at: 'bring', x: { photo: true } }, read: { at: 'read', a: LIFTER, x: { text: GYM }, trail: ['bring'] }, taken: { at: 'read', a: LIFTER, x: { ...G, yes: ['hinge' as const], no: ['step' as const] }, trail: ['bring'] }, walker: { at: 'read', a: WALKER, x: { text: WALK }, trail: ['bring'] },
  health: { at: 'health', a: LIFTER, x: G, trail: ['bring', 'read'] }, stop: { at: 'stop', health: 'stop' as const, signs: [0], a: LIFTER, x: G, trail: ['bring', 'read'] }, member: { at: 'member', health: 'clear' as const, a: LIFTER, x: { ...G, yes: ['hinge' as const, 'heel' as const] }, trail: ['read'] },
  back: { at: 'read', resumed: true, a: LIFTER, x: { ...G, yes: ['hinge' as const] } }, today: { at: 'home', member: 'trial' as const, health: 'clear' as const, a: LIFTER, x: { ...G, yes: ['hinge' as const, 'heel' as const], no: ['step' as const] } },
};
const sized = (l: { sets: number; reps: number; lb?: number | null }) => (l.sets ? `${l.sets} × ${l.reps}${l.lb ? `, ${l.lb} lb` : ''}` : '');

export function V8({ state }: VersionProps) {
  const raw = useFlow<X>(8, 'bring', X0, NAMED, state), { x, a } = raw.s, lines = useMemo(() => readRoutine(x.text, x.fixed), [x.text, x.fixed]), offers = useMemo(() => additions(lines, a), [lines, a]);
  const own: Move[] = [...lines.filter((l) => l.kind !== 'life' && l.sets).map((l) => ({ slot: `${l.slot ?? 'sit'}-${l.id}` as Slot, name: l.name, sets: l.sets, reps: l.reps, cue: 'The way you always do it', from: 'level' as const, why: l.lb ? `${l.lb} lb, from your routine.` : 'From your routine.', guess: false, lb: l.lb, file: fileOf(l.name) })), ...offers.filter((m) => x.yes.includes(m.slot))];
  const f: Flow<X> = { ...raw, s: { ...raw.s, own: own.length ? own : null } }, { s } = f;
  if (s.closed) return <Closed f={f} />;
  switch (s.at) {
    case 'read': return <Read f={f} lines={lines} offers={offers} />;
    case 'health': return <HealthAsk f={f} title="Check before the first day" onClear={() => f.go('member')} onStop={() => f.go('stop')} />;
    case 'stop': return <SeeSomeone f={f} onSeen={() => f.go('member')} onLook={() => f.go('home')} />;
    case 'member': return <Member f={f} lines={lines} />;
    case 'home': return <Home f={f} coach={['Is anything missing?', 'I only have ten minutes']} planTop={<Box mt={8}><Say id="edit-routine" icon="pencil" label="Edit my routine" onPress={() => f.go('read')} /></Box>}><Today f={f} lines={lines} offers={offers} /></Home>;
    default: return <Bring f={f} lines={lines} />;
  }
}

function Bring({ f, lines }: { f: Flow<X>; lines: readonly Line[] }) {
  const { text, photo } = f.s.x, lifts = lines.filter((l) => l.kind === 'lift').length, life = lines.filter((l) => l.kind === 'life').length, odd = lines.filter((l) => l.kind === 'unknown').length;
  const put = (t: string, a: Answers) => f.put({ a, x: { text: t, photo: false, fixed: {}, yes: [], no: [], asIs: [] } });
  const next = () => f.go('read', { a: lifts ? { ...LIFTER, place: /barbell|bench|rack|squat \d/i.test(text) || lifts > 2 ? 'gym' : 'weights' } : WALKER });
  return (
    <Screen>
      <Bar onLater={text ? f.later : undefined} />
      <Scroll>
        <T kind="title" accessibilityRole="header">What do you do now?</T><Box mt={4} mb={12}><T ink="soft">One thing per line, the way you’d write it down. Form keeps it and looks for gaps.</T></Box>
        <Field tall id="routine" label="Your routine, one thing per line" hint={'Bench press 4x6 135\nWalk most days'} value={text} onChange={(t) => f.put({ x: { text: t } })} />
        <Box mt={10} tall={28} live>{lines.length ? <T strong>{[lifts && `${lifts} ${lifts === 1 ? 'movement' : 'movements'} read`, life && `${life} everyday ${life === 1 ? 'thing' : 'things'}`, odd && `${odd} to check`].filter(Boolean).join(', ')}</T> : <T ink="soft">Or start from one of these</T>}</Box>
        <Box mt={8}><Chips label="Start from"><Chip id="sample-gym" label="Gym notes" on={text === GYM} onPress={() => put(GYM, LIFTER)} /><Chip id="sample-walk" label="I mostly walk" on={text === WALK} onPress={() => put(WALK, WALKER)} /><Chip id="sample-photo" label="Photo of a page" on={photo} onPress={() => f.put({ x: { photo: !photo } })} />{text ? <Chip id="clear" label="Clear" on={false} onPress={() => put('', NOTHING)} /> : null}</Chips></Box>
        {photo ? <Rise><Box bg="care" r={16} p={14} mt={12} g={4}><T strong ink="careInk">That page was too blurred to read.</T><T kind="small">Two lines came through. Try again in better light, or type the rest.</T><Box row wrap g={16}><Say id="photo-keep" label="Keep the two lines" onPress={() => put('Back squat 3x5 185\nBench press 4x6 135', LIFTER)} /><Say id="photo-no" ink="ink" label="Type instead" onPress={() => f.put({ x: { photo: false } })} /></Box></Box></Rise> : null}
      </Scroll>
      <Foot><Button id="bring-next" label={lines.length ? 'See what it covers' : 'I do nothing regular yet'} quiet={!lines.length} onPress={next} /><HaveAccount f={f} /></Foot>
    </Screen>
  );
}
/** Sets for each part of the body's work, as bars from one line. Added sets sit at the end of the same bar. */
function Cover({ lines, added }: { lines: readonly Line[]; added: readonly Move[] }) {
  const most = Math.max(4, ...SLOTS.map((s) => setsIn(lines, s) + added.filter((m) => m.slot === s).reduce((n, m) => n + m.sets, 0)));
  return (
    <Box g={6}>{SLOTS.map((slot) => {
      const now = setsIn(lines, slot), more = added.filter((m) => m.slot === slot).reduce((n, m) => n + m.sets, 0);
      return <Box key={slot} row g={10} label={`${SLOT_WORDS[slot]}: ${now + more} sets a workout`} tall={28}><Box wide={80}><T kind="small" ink={now + more ? 'ink' : 'soft'}>{SLOT_WORDS[slot]}</T></Box><Box fill={1} row g={2}>{now ? <Box tall={12} bg="accent" r={4} fill={now / most} /> : null}{more ? <Rise fill={more / most}><Box tall={12} r={4} ring="accent" /></Rise> : null}<Box fill={Math.max(0.001, 1 - (now + more) / most)} /></Box><Box wide={28}><T strong tab end ink={now + more ? 'ink' : 'soft'}>{now + more}</T></Box></Box>;
    })}</Box>
  );
}
function Read({ f, lines, offers }: { f: Flow<X>; lines: readonly Line[]; offers: readonly Move[] }) {
  const { yes, no, asIs, fixed } = f.s.x, taken = offers.filter((m) => yes.includes(m.slot)), open = offers.filter((m) => !yes.includes(m.slot) && !no.includes(m.slot)), current = open[0], push = setsIn(lines, 'push'), pull = setsIn(lines, 'pull'), lifter = lines.some((l) => l.kind === 'lift');
  const reason = (m: Move) => (m.slot === 'pull' && push ? `You have ${push} sets of pushing and ${pull ? `only ${pull}` : 'none'} of pulling.` : lifter ? `Nothing here works on ${m.slot === 'hinge' ? 'the back of your legs' : m.slot === 'step' ? 'one leg at a time' : m.slot === 'heel' ? 'calves and ankles' : SLOT_WORDS[m.slot].toLowerCase()}.` : m.why);
  return (
    <Screen foot={current ? 'calm' : undefined}>
      <Bar onBack={f.canBack ? f.back : undefined} onLater={f.later} />
      <Scroll>
        <Resumed f={f} text="Your routine, as you left it." />
        <T kind="title" accessibilityRole="header">{lifter ? 'What a workout covers now.' : lines.length ? 'Keep all of that.' : 'Then we start with three.'}</T>
        <Box mb={10}><T ink="soft">{lifter ? 'Sets for each part, from your own lines.' : lines.length ? 'It counts. Two short strength workouts a week can stand beside it.' : 'One at a time. Refuse any of them.'}</T></Box>
        {lifter ? <Box mb={16}><Cover lines={lines} added={taken} /></Box> : null}
        <Box>{lines.map((l) => (
          <Box key={l.id}>
            <Box row ends g={12} tall={42}><Box shrink fill={1}><T kind="name">{l.name}</T></Box><T ink="soft" tab>{l.kind === 'life' ? 'Stays' : sized(l)}</T></Box>
            {l.kind === 'unknown' && !asIs.includes(l.name) ? <Rise><Box bg="care" r={14} p={12} mb={6} g={8}><T kind="small" ink="careInk">{`What is “${l.name}”?`}</T><Chips label="What is it" g={6}>{([['pull', 'A row'], ['hinge', 'A deadlift'], ['sit', 'A squat']] as const).map(([slot, w]) => <Chip key={slot} id={`is-${slot}`} bare label={w} on={false} onPress={() => f.put({ x: { fixed: { ...fixed, [l.name]: slot } } })} />)}<Chip id="is-asis" bare label="Leave it as it is" on={false} onPress={() => f.put({ x: { asIs: [...asIs, l.name] } })} /></Chips></Box></Rise> : null}
          </Box>
        ))}
        {taken.map((m) => <Rise key={m.slot}><Box row ends g={12} tall={48}><Box row g={8} shrink fill={1}><Glyph name="plus" ink="accent" small /><Box shrink><T kind="name">{m.name}</T></Box></Box><T ink="soft" tab>{`${m.sets} × ${m.reps}`}</T><Say id={`drop-${m.slot}`} label="Undo" icon="undo-2" spoken={`Undo ${m.name}`} onPress={() => f.put({ x: { yes: yes.filter((x) => x !== m.slot) } })} /></Box></Rise>)}</Box>
        {!lifter && current?.file ? <Figure key={current.file} move={current.file} name={current.name} tall={220} fill={1} once /> : null}
      </Scroll>
      {current ? (
        <Box px={20} pt={14} pb={6} g={6} bg="calm">
          <Rise key={current.slot}><Box g={2}><Box row ends><T kind="small" ink="soft">Suggested addition</T><T kind="small" ink="soft" tab>{`${offers.length - open.length + 1} of ${offers.length}`}</T></Box><Box row ends g={12} base><Box shrink><T kind="head">{current.name}</T></Box><T strong tab>{`${current.sets} × ${current.reps}`}</T></Box><T>{reason(current)}</T></Box></Rise>
          <Box row g={10} mt={4}><Box fill={1}><Button id="add" label="Add it" onPress={() => f.put({ x: { yes: [...yes, current.slot] } })} /></Box><Box fill={1}><Button id="refuse" bare label="No thanks" onPress={() => f.put({ x: { no: [...no, current.slot] } })} /></Box></Box>
          <Say id="read-next" label="Go on without deciding" mid ink="ink" onPress={() => f.go(f.s.member !== 'none' ? 'home' : 'health')} />
        </Box>
      ) : (
        <Foot>{no.length ? <Say id="no-back" plain mid ink="soft" label={`${no.length} refused. Show ${no.length === 1 ? 'it' : 'them'} again`} onPress={() => f.put({ x: { no: [] } })} /> : null}<Button id="read-next" label={taken.length ? `Keep it, with ${taken.length} added` : 'Keep it as it is'} onPress={() => f.go(f.s.member !== 'none' ? 'home' : 'health')} /></Foot>
      )}
    </Screen>
  );
}
function Member({ f, lines }: { f: Flow<X>; lines: readonly Line[] }) {
  const n = f.s.x.yes.length, rows: readonly [string, boolean, boolean][] = [['Your own routine and its log', true, true], [n === 1 ? 'The one addition, in week one' : n ? `The ${n} additions, in week one` : 'Suggestions in week one', true, true], ['New suggestions as you train', false, true], ['Weights that follow your last sets', false, true], ['Coach and the 3D person', false, true]];
  const mark = (yes: boolean) => <Box wide={56} items="center">{yes ? <Glyph name="check" ink="accent" /> : <Glyph name="minus" ink="soft" small />}</Box>;
  return (
    <Screen>
      <Bar onBack={f.canBack ? f.back : undefined} />
      <Scroll>
        <T kind="title" accessibilityRole="header">Keeping your routine here is free.</T><Box mt={4} mb={14}><T>{lines.length ? 'It was yours before you came. Membership pays for what Form adds to it.' : 'So are any single workouts. Membership pays for what Form adds.'}</T></Box>
        <Box row><Box fill={1} /><Box wide={56} items="center"><T kind="small" strong>Free</T></Box><Box wide={72} items="center"><T kind="small" strong ink="accent">Member</T></Box></Box>
        {rows.map(([what, free, member]) => <Box key={what} row tall={42} label={`${what}. ${free ? 'Free' : 'Membership only'}`}><Box fill={1} shrink><T>{what}</T></Box>{mark(free)}<Box wide={72} items="center">{mark(member)}</Box></Box>)}
        <Box mt={14}><TermPick f={f} /></Box>
      </Scroll>
      <OfferDock f={f} no="Not now, just my routine" onDone={() => f.go('home', { tab: 'today' })} />
    </Screen>
  );
}
function Today({ f, lines, offers }: { f: Flow<X>; lines: readonly Line[]; offers: readonly Move[] }) {
  const own = lines.filter((l) => l.kind !== 'life' && l.sets), life = lines.filter((l) => l.kind === 'life'), taken = offers.filter((m) => f.s.x.yes.includes(m.slot)), sets = [...own, ...taken].reduce((n, l) => n + l.sets, 0);
  return (
    <Box fill={1}>
      <Scroll>
        <Box pt={8} g={2}><T ink="soft">{TODAY}</T><T kind="title" accessibilityRole="header">{f.s.done ? 'Logged.' : own.length ? 'Your workout, day 1' : 'A first short workout'}</T></Box>
        <Box row wrap g={24} mt={10} mb={8}><Box><T kind="figure" tab>{own.length + taken.length}</T><T kind="small" ink="soft">{own.length + taken.length === 1 ? 'movement' : 'movements'}</T></Box><Box><T kind="figure" tab>{sets}</T><T kind="small" ink="soft">{sets === 1 ? 'set' : 'sets'}</T></Box>{taken.length ? <Box><T kind="figure" tab ink="accent">{taken.length}</T><T kind="small" ink="soft">added by Form</T></Box> : null}</Box>
        {own.map((l) => <Box key={l.id} row ends g={12} tall={44}><Box shrink fill={1}><T kind="name">{l.name}</T></Box><T tab ink="soft">{sized(l)}</T></Box>)}
        {taken.map((m) => <Box key={m.slot} row ends g={12} tall={44}><Box row g={8} shrink fill={1}><Glyph name="plus" ink="accent" small /><Box shrink><T kind="name">{m.name}</T></Box></Box><T tab ink="soft">{`${m.sets} × ${m.reps}`}</T></Box>)}
        {life.length ? <Box mt={12}><T ink="soft">{`Also this week: ${listed(life.map((l) => l.name.toLowerCase()))}.`}</T></Box> : null}
        {!own.length && !taken.length ? <Box mt={8}><T>{`You refused every addition, so there is nothing to start. ${FREE_KEEPS[1]} still works.`}</T><Say id="see-again" label="See the suggestions again" onPress={() => f.go('read', { x: { no: [] } })} /></Box> : null}
      </Scroll>
      <Box px={20} g={2} pb={6}>{own.length + taken.length ? <StartButton f={f} /> : null}<MemberLine f={f} /></Box>
    </Box>
  );
}
