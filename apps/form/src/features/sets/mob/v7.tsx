// 7. Two people, one phone. Each answers three short questions on their own turn while the other looks away. Only the days
// and the order of the workout are shared. What one person says about their body is never told to the other.
import { useState } from 'react';
import { Closed, HaveAccount, HealthAsk, Home, kept, MemberLine, OfferDock, PlanLine, Resumed, SeeSomeone, StartButton, TODAY, TopicChips, useSheet } from './common';
import { lower, difference, listed, movesOf, NOTHING, ORDER, planOf, PRICE, settle, SLOT_WORDS, useFlow, WEEK, type Answers, type Core, type Flow, type Health, type Level, type Patch } from './flow';
import { Bar, Box, Button, Field, Foot, Glyph, Rise, Say, Screen, Scroll, T, Tap } from './kit';
import type { VersionProps } from './SetMob';

type One = { name: string; a: Answers; health: Health; swap?: Core['swap']; left?: Core['left'] };
type X = { mode: 'two' | 'one' | 'apart' | null; turn: 0 | 1; q: 0 | 1; people: readonly [One, One]; tell: boolean; mine: 0 | 1 | null };
const nobody = (name = ''): One => ({ name, a: { ...NOTHING, minutes: 20, days: 2 }, health: 'unasked' });
const X0: X = { mode: null, turn: 0, q: 0, people: [nobody(), nobody()], tell: false, mine: null };
const ALEX: One = { name: 'Alex', a: { place: 'home', minutes: 20, days: 2, level: 'some', care: [] }, health: 'clear' }, SAM: One = { name: 'Sam', a: { place: 'home', minutes: 20, days: 2, level: 'new', care: ['knees'] }, health: 'clear' };
const BOTH: X = { ...X0, mode: 'two', people: [ALEX, SAM] };
const NAMED = {
  names: { at: 'names', x: { mode: 'two' as const }, trail: ['who'] }, turn: { at: 'turn', x: { mode: 'two' as const, people: [{ ...ALEX, a: NOTHING }, nobody('Sam')] as const }, trail: ['who', 'names'] }, pass: { at: 'pass', x: { ...BOTH, turn: 1 as const, people: [ALEX, nobody('Sam')] as const }, trail: ['who', 'names'] },
  health: { at: 'health', x: { ...BOTH, turn: 1 as const }, trail: ['names'] }, stop: { at: 'stop', signs: [0], health: 'stop' as const, x: { ...BOTH, turn: 1 as const }, trail: ['names'] }, together: { at: 'together', x: BOTH, trail: ['names'] }, held: { at: 'together', x: { ...BOTH, people: [ALEX, { ...SAM, health: 'stop' as const }] as const }, trail: ['names'] },
  member: { at: 'member', x: BOTH, trail: ['together'] }, back: { at: 'pass', resumed: true, x: { ...BOTH, turn: 1 as const, people: [ALEX, nobody('Sam')] as const } }, today: { at: 'home', member: 'trial' as const, health: 'clear' as const, a: ALEX.a, x: BOTH }, alone: { at: 'home', member: 'free' as const, health: 'clear' as const, a: ALEX.a, x: { ...BOTH, mode: 'one' as const } },
};
const edit = (f: Flow<X>, i: 0 | 1, patch: Partial<One>): readonly [One, One] => { const next = [...f.s.x.people] as [One, One]; next[i] = { ...next[i], ...patch }; return next; };

/** One person's own plan inside the shared start: what they change stays theirs. */
function planFlow(f: Flow<X>, i: 0 | 1): Flow<X> {
  const p = f.s.x.people[i], keep = (patch: Partial<One>, more: Patch<X> = {}) => f.put({ ...more, ...(i === 0 && patch.a ? { a: patch.a } : {}), x: { people: edit(f, i, patch) } });
  return {
    ...f, s: { ...f.s, a: p.a, swap: p.swap ?? {}, left: p.left ?? [] },
    put: (patch) => (patch.swap || patch.left ? keep({ ...(patch.swap ? { swap: patch.swap } : {}), ...(patch.left ? { left: patch.left } : {}) }) : f.put(patch)),
    answer: (patch) => { const a = { ...p.a, ...patch }; keep({ a }, { before: p.a, note: difference(p.a, a) }); }, undo: () => { if (f.s.before) keep({ a: f.s.before }, { before: null, note: null }); },
  };
}
/** Both do the same parts in the same order. A part someone left out is simply a rest for them. */
const turnsOf = (people: readonly [One, One], minutes: Answers['minutes']) => people.map((p) => ({ name: p.name, moves: movesOf({ a: { ...p.a, minutes }, own: null, swap: p.swap ?? {}, left: [] }).map((m) => (p.left?.includes(m.slot) ? { ...m, sets: 0 } : m)) }));
/** A shared phone does not show whose knees are whose until one of them asks. */
function Whose({ f }: { f: Flow<X> }) {
  return <Scroll><Box pt={8} g={4} mb={12}><T kind="title" accessibilityRole="header">Whose plan?</T><T>The other looks away for a moment.</T></Box>{f.s.x.people.map((p, i) => <Tap key={p.name + i} id={`whose-${i}`} onPress={() => f.put({ x: { mine: i as 0 | 1 } })} row ends g={12} tall={62}><T kind="head">{p.name}</T><Glyph name="chevron-right" ink="soft" small /></Tap>)}</Scroll>;
}

export function V7({ state }: VersionProps) {
  const f = useFlow<X>(7, 'who', X0, NAMED, state), { s } = f, { turn, people, mode } = s.x, me = people[turn], you = people[turn ? 0 : 1], two = mode === 'two';
  const after = (health: Health) => { const next = edit(f, turn, { health }); if (two && turn === 0) f.go('pass', { x: { people: next, turn: 1, q: 0 }, signs: [], health: 'unasked' }); else if (two) f.go('together', { x: { people: next }, a: next[0].a, signs: [], health: next[0].health }); else f.go(mode === 'apart' ? 'invite' : 'member', { x: { people: next }, a: next[0].a, health }); };
  if (s.closed) return <Closed f={f} />;
  switch (s.at) {
    case 'names': return (
      <Screen>
        <Bar onBack={f.back} onLater={f.later} />
        <Scroll><T kind="title" accessibilityRole="header">What should we call you both?</T><Box mt={6} mb={18}><T ink="soft">Only used to say whose turn it is.</T></Box>
          <Box g={12}><Field id="name-0" label="First person" hint="First person" value={people[0].name} onChange={(name) => f.put({ x: { people: edit(f, 0, { name }) } })} /><Field id="name-1" label="Second person" hint="Second person" value={people[1].name} onChange={(name) => f.put({ x: { people: edit(f, 1, { name }) } })} /></Box></Scroll>
        <Foot><Button id="names-next" label="Start with the first" onPress={() => f.go('turn', { x: { turn: 0, q: 0, people: [{ ...people[0], name: people[0].name.trim() || 'First person' }, { ...people[1], name: people[1].name.trim() || 'Second person' }] } })} /></Foot>
      </Screen>
    );
    case 'pass': return (
      <Screen bg="calm">
        <Bar onBack={f.canBack ? f.back : undefined} onLater={f.later} />
        <Box px={20}><Resumed f={f} bg="card" text={`${you.name} is done. ${me.name} is next.`} /></Box>
        <Box fill={1} />
        <Box px={20} g={10}><T kind="hero" accessibilityRole="header">{`Pass the phone to ${me.name}.`}</T><T>{`${you.name}’s answers are closed now. ${me.name}, yours will be too.`}</T></Box>
        <Box fill={1} />
        <Foot><Button id="im-here" bare label={`I’m ${me.name}`} onPress={() => f.go('turn', { x: { q: 0 } })} /><Say id="not-now-two" mid ink="ink" label={`${me.name} will do this another day`} onPress={() => f.go('member', { x: { mode: 'one' }, a: people[0].a, health: people[0].health })} /></Foot>
      </Screen>
    );
    case 'turn': return <Turn f={f} />;
    case 'health': return <HealthAsk f={f} title={two ? `${me.name}, one last thing` : 'One last thing'} why={two ? `${you.name} won’t see this, whatever you choose.` : undefined} onClear={() => after('clear')} onStop={() => f.go('stop')} />;
    case 'stop': return <SeeSomeone f={f} onSeen={() => after('seen')} onLook={() => after('stop')} />;
    case 'invite': return <Invite f={f} />;
    case 'together': return <Together f={f} />;
    case 'member': return <Member f={f} />;
    case 'home': return <Home f={f} pair={two && people[1].health !== 'stop' ? turnsOf(people, s.a.minutes) : undefined} gate={two && s.x.mine === null ? <Whose f={f} /> : undefined} planFor={two && s.x.mine !== null ? planFlow(f, s.x.mine) : undefined} planTop={two && s.x.mine !== null ? <Box mt={4}><Say id="hide-plan" icon="eye-off" label={`Hide ${people[s.x.mine].name}’s plan`} onPress={() => f.put({ x: { mine: null }, note: null, before: null })} /></Box> : undefined} price={mode === 'two' ? `${PRICE.two} a year` : undefined}><Today f={f} /></Home>;
    default: return (
      <Screen>
        <Box px={20} pt={24} g={8}><T kind="hero" accessibilityRole="header">Who is starting?</T><T>Two people can share the days and keep everything else to themselves.</T></Box>
        <Box fill={1} />
        <Box px={20} g={4}>
          {([['two', 'Two of us, here together', 'One phone, two turns, about three minutes.'], ['apart', 'Two of us, in different places', 'You start now and send an invitation.'], ['one', 'Just me', 'You can add someone later.']] as const).map(([id, label, more]) => (
            <Tap key={id} id={`who-${id}`} label={`${label}. ${more}`} onPress={() => f.go(id === 'two' ? 'names' : 'turn', { x: { mode: id, turn: 0, q: 0, people: id === 'two' ? people : [nobody('You'), nobody('The other person')] } })} row ends g={12} py={12} tall={72}><Box shrink fill={1} g={2}><T kind="head">{label}</T><T ink="soft">{more}</T></Box><Glyph name="chevron-right" ink="soft" small /></Tap>
          ))}
        </Box>
        <Box fill={1} /><Foot><HaveAccount f={f} /></Foot>
      </Screen>
    );
  }
}

const RISE: readonly [Level, string, string][] = [['new', 'I use my hands', 'Starts with a chair and a wall.'], ['some', 'Yes, with some effort', 'Starts with slower versions.'], ['regular', 'Easily, and I train', 'Starts with harder versions and more sets.']];
/** Two questions on one person's own turn. The other person is asked to look away. */
function Turn({ f }: { f: Flow<X> }) {
  const { turn, q, people, mode } = f.s.x, me = people[turn], set = (a: Partial<Answers>) => f.put({ x: { people: edit(f, turn, { a: { ...me.a, ...a } }) } }), chosen = RISE.find(([id]) => id === me.a.level);
  const mine: Flow<X> = { ...f, s: { ...f.s, a: me.a }, answer: (patch) => set(patch) };
  return (
    <Screen>
      <Bar onBack={q ? () => f.put({ x: { q: 0 } }) : f.back} onLater={f.later} middle={mode === 'two' ? `${me.name}, just you` : undefined} />
      <Scroll keyed={`${turn}${q}`}>
        {q === 0 ? <Rise key="a"><T kind="title" accessibilityRole="header">Can you stand up from a chair without your hands?</T><Box mt={16} g={2} out={10}>{RISE.map(([id, label, sets]) => <Tap key={id} id={`rise-${id}`} role="radio" on={me.a.level === id} label={label} onPress={() => set({ level: id })} px={14} py={12} r={16} bg={me.a.level === id ? 'calm' : undefined} tall={58} g={2}><T kind="head">{label}</T>{me.a.level === id ? <Rise><T>{sets}</T></Rise> : null}</Tap>)}</Box></Rise>
          : <Rise key="b"><T kind="title" accessibilityRole="header">Does anything need care?</T><Box mt={6} mb={16}><T ink="soft">{mode === 'two' ? `Only you see this. ${people[turn ? 0 : 1].name} just sees a workout.` : 'Your plan works around it.'}</T></Box><TopicChips f={mine} topic="care" />{me.a.care?.length ? <Rise key={me.a.care.join()}><Box mt={18}><T>{`You get ${listed(planOf(me.a).filter((m) => m.from === 'care').map((m) => lower(m.name))) || 'the same movements, a little easier'} instead.`}</T></Box></Rise> : null}</Rise>}
      </Scroll>
      <Foot><Button id="turn-next" quiet={q === 0 ? !chosen : me.a.care === null} label={(q === 0 ? !chosen : me.a.care === null) ? 'Skip this' : 'Next'} onPress={() => (q === 0 ? f.put({ x: { q: 1 } }) : f.go('health', { signs: [] }))} /></Foot>
    </Screen>
  );
}
/** What is shared: days, length and the order of the work. Each person opens their own version after saying who they are. */
function Together({ f }: { f: Flow<X> }) {
  const { people, mine, tell } = f.s.x, held = people.filter((p) => p.health === 'stop'), a = settle(people[0].a), days = WEEK[a.days], person = mine === null ? null : people[mine];
  const setDays = (n: 1 | 2 | 3) => { const next = people.map((p) => ({ ...p, a: { ...p.a, days: n } })) as unknown as readonly [One, One]; f.put({ x: { people: next }, a: next[0].a }); };
  return (
    <Screen>
      <Bar onBack={f.canBack ? f.back : undefined} onLater={f.later} />
      <Scroll>
        <T kind="title" accessibilityRole="header">{held.length ? `${people.find((p) => p.health !== 'stop')?.name ?? people[0].name} starts first.` : `${listed(days)}, together.`}</T>
        <Box mt={6} mb={14}><T>{held.length === 1 ? `${held[0].name} joins later. The place is kept, and the days stay the same.` : held.length ? 'You both start later. Your places are kept.' : 'The same order at the same time. Each of you has your own version.'}</T></Box>
        <Box row g={8} wrap>{([1, 2, 3] as const).map((n) => <Tap key={n} id={`days-${n}`} role="radio" on={a.days === n} onPress={() => setDays(n)} px={16} mid r={14} bg={a.days === n ? 'ink' : 'tint'}><T ink={a.days === n ? 'paper' : 'ink'}>{n === 1 ? 'Once a week' : n === 2 ? 'Twice' : 'Three times'}</T></Tap>)}</Box>
        <Box mt={18}>{ORDER[20].map((slot, i) => { const m = person && planOf(person.a).find((x) => x.slot === slot); return <Box key={slot} row g={14} tall={48}><T kind="head" ink="accent" tab>{i + 1}</T><Box shrink fill={1}><T kind="name">{SLOT_WORDS[slot]}</T></Box>{m ? <Rise key={m.name}><T ink="soft" end>{m.name}</T></Rise> : null}</Box>; })}</Box>
        <Box row wrap g={8}>{people.map((p, i) => <Tap key={p.name + i} id={`mine-${i}`} on={mine === i} onPress={() => f.put({ x: { mine: mine === i ? null : (i as 0 | 1) } })} row g={8} px={14} r={14} bg={mine === i ? 'calm' : undefined}><Glyph name={mine === i ? 'eye-off' : 'eye'} small ink="accent" /><T kind="name" ink="accent">{mine === i ? 'Hide mine' : `I’m ${p.name}, show mine`}</T></Tap>)}</Box>
        <Tap id="tell" role="checkbox" on={tell} onPress={() => f.put({ x: { tell: !tell } })} row g={12} mt={10} tall={56}><Box mid wide={28} tall={28} r={9} bg={tell ? 'accent' : 'tint'}>{tell ? <Glyph name="check" ink="onAccent" small /> : null}</Box><Box shrink fill={1}><T>Tell each other when a workout is done</T><T kind="small" ink="soft">Only that it happened. Off unless you both want it.</T></Box></Tap>
      </Scroll>
      <Foot><Button id="together-next" label="These days suit us" onPress={() => f.go('member')} /></Foot>
    </Screen>
  );
}
function Invite({ f }: { f: Flow<X> }) {
  const [sent, setSent] = useState(false), open = useSheet();
  return (
    <Screen>
      <Bar onBack={f.back} onLater={f.later} />
      <Scroll><T kind="title" accessibilityRole="header">{sent ? 'Your invitation is on its way.' : 'Send the invitation.'}</T><Box mt={8} g={12}><T>{sent ? 'You don’t have to wait. Your own plan is ready, and the days line up once they join.' : 'They answer on their own phone. You will see one thing: whether they joined.'}</T><Box bg="tint" r={18} p={16}><T>“I’m starting short strength workouts on Tuesdays and Fridays. Want to do the same days?”</T></Box></Box></Scroll>
      <Foot>{sent ? <Button id="invite-next" label="Go on with mine" onPress={() => f.go('member', { x: { mode: 'apart' } })} /> : <Button id="invite-send" label="Choose who to send it to" onPress={() => open({ title: 'Share', body: (close) => <Box g={12} pb={8}><T>Your phone’s own share sheet opens here. This preview sends nothing.</T><Button id="invite-sent" label="Done" onPress={() => { close(); setSent(true); }} /></Box> })} />}<Say id="invite-skip" mid label="Start alone for now" onPress={() => f.go('member', { x: { mode: 'one' } })} /></Foot>
    </Screen>
  );
}
function Member({ f }: { f: Flow<X> }) {
  const { mode, people } = f.s.x, two = mode !== 'one', year = f.s.term === 'year';
  return (
    <Screen>
      <Bar onBack={f.canBack ? f.back : undefined} />
      <Scroll>
        <T kind="title" accessibilityRole="header">{two ? 'One membership, two people.' : 'Membership, for one.'}</T>
        <Box mt={16} row g={8} base wrap><T kind="figure" tab>{two ? (year ? PRICE.two : '$19') : year ? PRICE.year : PRICE.month}</T><T>{`${year ? 'a year' : 'a month'}${two ? ' for both' : ''}`}</T></Box>
        <Say id="term-swap" label={year ? `Pay monthly instead, ${two ? '$19' : PRICE.month}` : `Pay yearly instead, ${two ? PRICE.two : PRICE.year}`} onPress={() => f.put({ term: year ? 'month' : 'year' })} />
        <Box mt={10} g={12}>{(two ? [`One of you pays. The other gets an account of their own.`, 'If one of you stops, the other keeps going. Nothing has to be explained.', 'Without membership you both keep the first week, any single workout and your own logs.'] : ['The plan goes on after the first week, and changes with how your sets went.', 'You can add a second person later for the difference in price.', 'Without membership you keep the first week, any single workout and your log.']).map((t) => <T key={t}>{t}</T>)}
          {two && mode === 'two' ? <Say id="go-one" plain ink="soft" label={`${people[0].name} would rather go alone`} onPress={() => f.put({ x: { mode: 'one' } })} /> : null}</Box>
      </Scroll>
      <OfferDock f={f} price={two ? (year ? `${PRICE.two} a year for two` : '$19 a month for two') : undefined} onDone={() => f.go('home', { tab: 'today', a: people[0].a, health: people[0].health, x: { mine: null } })} />
    </Screen>
  );
}
function Today({ f }: { f: Flow<X> }) {
  const { mode, people, tell } = f.s.x, two = mode === 'two', other = people[1], plan = kept(f), later = two && other.health === 'stop', [changing, setChanging] = useState(false), [open, setOpen] = useState<string | null>(null);
  return (
    <Box fill={1}>
      <Scroll>
        <Box pt={12} g={4}><T ink="soft">{TODAY}</T><T kind="title" accessibilityRole="header">{f.s.done ? (two && !later ? 'Both of you, once.' : 'Your first one, done.') : two && !later ? 'Today, both of you.' : 'Today, just you.'}</T><T>{later ? `${other.name} joins later. The place is kept.` : two ? 'You take turns, set by set. One rests while the other works.' : mode === 'apart' ? 'Your invitation is waiting. Start whenever you like.' : 'Twenty minutes, whenever it suits.'}</T></Box>
        <Box mt={16}>{plan.map((m, i) => (two && !later ? <Box key={m.slot} row g={14} tall={50}><T kind="head" ink="accent" tab>{i + 1}</T><Box shrink fill={1}><T kind="name">{SLOT_WORDS[m.slot]}</T></Box><T ink="soft">Your own version</T></Box> : <PlanLine key={m.slot} f={f} m={m} open={open === m.slot} onOpen={() => setOpen(open === m.slot ? null : m.slot)} />))}</Box>
        {two ? <Box mt={8}><Say id="change-two" label="Change how you do this" after={changing ? 'chevron-up' : 'chevron-down'} onPress={() => setChanging(!changing)} />{changing ? <Rise><Box g={2}><Say id="split" plain ink="ink" label="Carry on alone from here" onPress={() => { setChanging(false); f.put({ x: { mode: 'one' }, note: null }); }} /><Say id="tell-toggle" plain ink="ink" label={tell ? 'Stop telling each other' : 'Tell each other when it’s done'} onPress={() => f.put({ x: { tell: !tell } })} /></Box></Rise> : null}</Box>
          : people[1].name ? <Say id="rejoin" label={`Add ${other.name === 'The other person' ? 'someone' : other.name}`} icon="plus" onPress={() => (other.a.level ? f.put({ x: { mode: 'two' } }) : f.go('names', { x: { mode: 'two' } }))} /> : null}
      </Scroll>
      <Box px={20} g={4} pb={6}><StartButton f={f} label={two && !later ? 'Start together' : 'Start this workout'} /><MemberLine f={f} price={mode === 'two' ? `${PRICE.two} a year for two` : undefined} /></Box>
    </Box>
  );
}
