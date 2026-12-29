// 2. You ask, Form shows. The interview runs the other way round: the person questions the app, and every answer is a small
// demonstration. A question only becomes part of their plan when they say it was about them.
import { useState, type ReactNode } from 'react';
import { Closed, FREE_KEEPS, HaveAccount, HealthAsk, Home, kept, MemberLine, OfferDock, PlanLine, SeeSomeone, StartButton, TermPick, Ticks, TODAY, TopicChips, TOPIC_ASK } from './common';
import { dose, matters, movesOf, NOTHING, planOf, PRICE, said, settle, TRIAL, useFlow, WEEK, type Answers, type Area, type Flow, type Topic, warns } from './flow';
import { Bar, Box, Button, Changed, Chip, Chips, Field, Figure, Foot, Glyph, Rise, Say, Screen, Scroll, Side, T, Tap } from './kit';
import type { VersionProps } from './SetMob';

type Id = 'look' | 'knees' | 'ten' | 'train' | 'miss' | 'cost' | 'who';
type Question = { id: Id; ask: string; say: string; /** What "that's me" keeps. */ keep?: { label: string; a: Partial<Answers> }; then: readonly [Id, Id] };
const QUESTIONS: readonly Question[] = [
  { id: 'look', ask: 'What would I actually do?', say: 'Movements like this one, two sets of eight, with a person to copy.', keep: { label: 'I’m new to this', a: { level: 'new' } }, then: ['knees', 'ten'] },
  { id: 'knees', ask: 'What if my knees complain?', say: 'Then the deep bends go. Form can work around an old ache. It can’t tell you what causes it.', keep: { label: 'My knees do that', a: { care: ['knees'] } }, then: ['ten', 'miss'] },
  { id: 'ten', ask: 'What if I only have ten minutes?', say: 'It keeps the most useful and drops the rest.', keep: { label: 'Ten is what I have', a: { minutes: 10 } }, then: ['miss', 'cost'] },
  { id: 'train', ask: 'I already train. What’s in it for me?', say: 'It works out the next weight from the last set. Try it.', keep: { label: 'I train most weeks', a: { level: 'regular', place: 'gym' } }, then: ['miss', 'cost'] },
  { id: 'miss', ask: 'What if I miss two weeks?', say: 'The plan waits. Your first day back has one set less, then it carries on.', then: ['cost', 'who'] },
  { id: 'cost', ask: 'What does it cost?', say: `${PRICE.year} a year or ${PRICE.month} a month, after ${TRIAL.days} free days. These stay free without it:`, then: ['who', 'look'] },
  { id: 'who', ask: 'Who sees what I tell it?', say: 'You do. Your answers stay on this phone until you make an account.', then: ['look', 'knees'] },
];
const find = (id: Id) => QUESTIONS.find((q) => q.id === id)!;
type X = { on: Id | null; asked: readonly Id[]; mine: readonly Id[]; typed: string; own: 'ache' | 'unknown' | null };
const X0: X = { on: null, asked: [], mine: [], typed: '', own: null };
const SOME: Answers = { ...NOTHING, care: ['knees'], minutes: 10 }, MINE = { asked: ['look', 'knees', 'ten'] as const, mine: ['knees', 'ten'] as const };
const NAMED = {
  look: { at: 'answer', x: { on: 'look' as const }, trail: ['ask'] }, knees: { at: 'answer', x: { on: 'knees' as const }, trail: ['ask'] }, train: { at: 'answer', x: { on: 'train' as const }, trail: ['ask'] }, cost: { at: 'answer', x: { on: 'cost' as const }, trail: ['ask'] }, unknown: { at: 'own', x: { typed: 'Why does my shoulder click?', own: 'ache' as const }, trail: ['ask'] },
  kept: { at: 'ask', a: SOME, x: MINE }, plan: { at: 'plan', a: SOME, x: MINE, trail: ['ask'] }, health: { at: 'health', a: SOME, x: MINE, trail: ['ask', 'plan'] }, stop: { at: 'stop', health: 'stop' as const, signs: [0], a: SOME, x: MINE, trail: ['ask', 'plan'] },
  member: { at: 'member', health: 'clear' as const, a: SOME, x: MINE, trail: ['plan'] }, back: { at: 'ask', resumed: true, a: SOME, x: MINE }, today: { at: 'home', member: 'free' as const, health: 'clear' as const, a: SOME, x: MINE },
};

const brings = (id: Id) => Object.keys(find(id).keep?.a ?? {}) as Topic[];
/** "That's me": the question's answer joins the plan, in place of an earlier one about the same thing. */
export function keepOne(a: Answers, mine: readonly Id[], id: Id): { a: Answers; x: { mine: readonly Id[] } } {
  return { a: { ...a, ...find(id).keep?.a }, x: { mine: [...mine.filter((other) => !brings(other).some((t) => brings(id).includes(t))), id] } };
}
/** Taking one back takes back only what it brought. */
export function dropOne(a: Answers, mine: readonly Id[], id: Id): { a: Answers; x: { mine: readonly Id[] } } {
  return { a: { ...a, ...Object.fromEntries(brings(id).map((t) => [t, null])) }, x: { mine: mine.filter((other) => other !== id) } };
}

export function V2({ state }: VersionProps) {
  const f = useFlow<X>(2, 'ask', X0, NAMED, state), { s } = f;
  if (s.closed) return <Closed f={f} />;
  switch (s.at) {
    case 'answer': return <Answer key={s.x.on} f={f} q={find(s.x.on ?? 'look')} />;
    case 'own': return <Own f={f} />;
    case 'plan': return <Plan f={f} />;
    case 'health': return <HealthAsk f={f} title="Now Form has to ask you something" onClear={() => f.go('member')} onStop={() => f.go('stop')} />;
    case 'stop': return <SeeSomeone f={f} onSeen={() => f.go('member')} onLook={() => f.go('home')} />;
    case 'member': return (
      <Screen>
        <Bar onBack={f.canBack ? f.back : undefined} />
        <Scroll>
          <T kind="title" accessibilityRole="header">{s.x.asked.includes('cost') ? 'You know the price. Is it worth it?' : 'You didn’t ask what it costs.'}</T>
          <Box mt={10} mb={16} g={10}><T>Nobody can tell before trying, so the first 14 days are free. Form reminds you on January 10 and charges on January 12.</T></Box>
          <TermPick f={f} />
          <Box mt={20} g={8}><T strong>Without it you keep</T><Ticks lines={FREE_KEEPS} /></Box>
        </Scroll>
        <OfferDock f={f} no="Not now, start with the free part" onDone={() => f.go('home', { tab: 'today' })} />
      </Screen>
    );
    case 'home': return <Home f={f} coach={['What if it’s too easy?', 'I only have ten minutes']}><Today f={f} /></Home>;
    default: return <Ask f={f} />;
  }
}

function open(f: Flow<X>, id: Id) { f.go('answer', { x: { on: id, asked: f.s.x.asked.includes(id) ? f.s.x.asked : [...f.s.x.asked, id] } }); }
/** The questions stand as plain lines. One that was about the person carries what it kept, with Undo on the same line. */
function Ask({ f }: { f: Flow<X> }) {
  const { asked, mine, typed } = f.s.x, [text, setText] = useState(typed);
  const send = () => { const t = text.trim(), sign = warns(t); if (!t) return; if (sign !== null) { f.go('stop', { signs: [sign], health: 'stop' }); return; } const hit = match(t); if (hit) open(f, hit); else f.go('own', { x: { typed: t, own: ACHE.test(t) ? 'ache' : 'unknown' } }); };
  return (
    <Screen>
      <Scroll>
        {f.s.resumed ? <Box row ends g={12}><T kind="small" ink="soft">You were in the middle of asking.</T><Say id="restart" label="Start over" onPress={f.restart} /></Box> : null}
        <Box pt={f.s.resumed ? 0 : 20} mb={10} g={4}><T kind="hero" accessibilityRole="header">Ask Form first.</T><T>See what it does before it asks about you.</T></Box>
        {f.s.a.care?.length && !mine.includes('knees') ? <Box row ends g={12} bg="tint" r={16} px={14} mb={6}><Box shrink fill={1}><T kind="small">{`Kept: ${said(f.s.a, 'care')!.toLowerCase()}`}</T></Box><Say id="drop-own" label="Undo" icon="undo-2" onPress={() => f.put({ a: { ...f.s.a, care: null } })} /></Box> : null}
        {QUESTIONS.map((q) => {
          const own = mine.includes(q.id), done = asked.includes(q.id);
          return (
            <Box key={q.id}>
              <Tap id={`ask-${q.id}`} onPress={() => open(f, q.id)} row ends g={12} py={6} tall={56}><Box shrink fill={1}><T kind="head" ink={done && !own ? 'soft' : 'ink'}>{q.ask}</T></Box><Glyph name={done ? 'check' : 'chevron-right'} ink={done ? 'accent' : 'soft'} small /></Tap>
              {own ? <Box row ends g={12} bg="tint" r={16} px={14} mb={6}><Box shrink fill={1}><T kind="small">{`Kept: ${keptWords(q.id)}`}</T></Box><Say id={`drop-${q.id}`} label="Undo" icon="undo-2" spoken={`Undo. ${keptWords(q.id)}`} onPress={() => f.put(dropOne(f.s.a, mine, q.id))} /></Box> : null}
            </Box>
          );
        })}
      </Scroll>
      <Foot>
        <Box row g={8} mb={6}><Field grow id="own-question" label="Ask your own question" hint="Ask your own" value={text} onChange={setText} onDone={send} /><Tap id="own-send" label="Ask" onPress={send} mid wide={52} tall={52} r={26} bg="tint" down="tintDown"><Glyph name="send" /></Tap></Box>
        {asked.length || f.s.a.care ? <Button id="to-plan" label={mine.length || f.s.a.care ? 'See my plan' : 'See a plan'} onPress={() => f.go('plan')} /> : <Box row mid wrap g={16}><Say id="skip-ask" label="Skip to a plan" onPress={() => f.go('plan')} /><HaveAccount f={f} /></Box>}
      </Foot>
    </Screen>
  );
}
const keptWords = (id: Id) => { const a = find(id).keep!.a; return (Object.keys(a) as Topic[]).map((t) => said({ ...NOTHING, ...a }, t)!.toLowerCase()).join(', '); };
const ACHE = /hurt|pain|\bache|aching|click|numb|sore|swell|swollen|injur/i;
/** A typed question goes to the closest answer Form has. With none, or when something hurts, it says so. */
export function match(text: string): Id | null {
  const t = text.toLowerCase(), on: readonly [RegExp, Id][] = [[/how much|price|cost|pay|free|cancel|subscri|money/, 'cost'], [/priva|data|see(s)? what|share|sell/, 'who'], [/miss|holiday|vacation|skip|away|sick/, 'miss'], [/minute|busy|(?:no|little|less|more|enough) time|how long (?:is|are|does|do|would) (?!it take to|i )/, 'ten'], [/\bknees?\b/, 'knees'], [/squat|bench|gym|weight|barbell|plateau|train/, 'train'], [/what would|what do i|look like|show me|beginner|new to/, 'look']];
  return ACHE.test(t) ? null : on.find(([find1]) => find1.test(t))?.[1] ?? null;
}

/** One question, answered by showing it. */
function Answer({ f, q }: { f: Flow<X>; q: Question }) {
  const { mine } = f.s.x, own = mine.includes(q.id);
  const show: Record<Id, ReactNode> = {
    look: <Figure move="chair-stand" name="Chair stand" fill={1} once />,
    knees: <Before from={{ ...NOTHING, level: 'some', minutes: 30 }} to={{ ...NOTHING, level: 'some', minutes: 30, care: ['knees'] }} />,
    ten: <Before from={{ ...NOTHING, minutes: 30 }} to={{ ...NOTHING, minutes: 10 }} />,
    train: <Next />,
    miss: <Missed />,
    cost: <Scroll><Box pt={12}><Ticks lines={FREE_KEEPS} /><Box mt={16} g={6}><T ink="soft">Nothing is charged by itself: you choose, you get a reminder two days before, and you can cancel in your Apple account.</T><T kind="small" ink="soft">Sample prices.</T></Box></Box></Scroll>,
    who: <Scroll><Box pt={12}><Ticks lines={['It is never sold', 'Nobody else sees your body, your pain or your weights', 'Delete one answer, or all of it, at any time']} /></Box></Scroll>,
  };
  return (
    <Screen>
      <Bar onBack={f.back} onLater={f.later} />
      <Box px={20} g={6}><T kind="title" accessibilityRole="header">{q.ask}</T><T>{q.say}</T></Box>
      <Box fill={1}>{show[q.id]}</Box>
      <Foot>
        {q.keep ? (own ? <Box tall={56}><Changed text={`Kept: ${keptWords(q.id)}.`} onUndo={() => f.put(dropOne(f.s.a, mine, q.id))} /></Box> : <Button id="thats-me" label={q.keep.label} onPress={() => f.put(keepOne(f.s.a, mine, q.id))} />) : null}
        <Box pt={6} g={6}><T kind="small" ink="soft">{q.keep && !own ? 'Just asking? Then ask on.' : 'Ask on'}</T><Side g={8} label="Ask next">{[...q.then, ...QUESTIONS.map((x) => x.id).filter((id) => id !== q.id && !q.then.includes(id) && !f.s.x.asked.includes(id))].slice(0, 4).map((id) => <Chip key={id} id={`next-${id}`} label={find(id).ask} on={false} onPress={() => open(f, id)} />)}</Side></Box>
        <Say id="enough" label={mine.length ? 'See my plan' : 'That’s enough, show me a plan'} mid onPress={() => f.go('plan')} />
      </Foot>
    </Screen>
  );
}
/** The same workout before and after: what goes is struck through, what comes stands beside it. */
function Before({ from, to }: { from: Answers; to: Answers }) {
  const a = planOf(from), b = planOf(to);
  return (
    <Scroll>
      <Box pt={12}>{a.map((m) => { const now = b.find((x) => x.slot === m.slot), same = now?.name === m.name; return (
        <Box key={m.slot} row ends g={12} tall={same ? 44 : 56} items="center"><Box shrink fill={1}>{same ? <T kind="name">{m.name}</T> : <><T kind="small" ink="soft" strike>{m.name}</T>{now ? <Rise><T kind="name" ink="accent">{now.name}</T></Rise> : null}</>}</Box><T ink="soft" tab>{now ? dose(now) : 'Next time'}</T></Box>
      ); })}</Box>
    </Scroll>
  );
}
const FELT = [['easy', 'Easy', 5, 'Up five pounds.'], ['right', 'About right', 0, 'The same again, to make it yours.'], ['hard', 'Too hard', -10, 'Down ten, and no harm done.']] as const;
/** The rule a lifter wants to see, in their own hands. */
function Next() {
  const [felt, setFelt] = useState<(typeof FELT)[number] | null>(null);
  return (
    <Scroll>
      <Box pt={16} g={4}><T ink="soft">Say this was your last set</T><Box row ends base g={12}><T kind="head">Back squat</T><T kind="head" tab>6 at 135 lb</T></Box></Box>
      <Box mt={12}><Chips label="How it felt">{FELT.map((x) => <Chip key={x[0]} id={`set-${x[0]}`} label={x[1]} on={felt?.[0] === x[0]} onPress={() => setFelt(x)} />)}</Chips></Box>
      <Box mt={20} live>{felt ? <Rise key={felt[0]}><T ink="soft">Next time</T><Box row base g={6}><T kind="figure" tab>{135 + felt[2]}</T><T kind="head">lb</T></Box><T>{felt[3]}</T></Rise> : <><T ink="soft">Next time</T><T kind="figure" ink="line">135</T><T ink="soft">Tap how it felt.</T></>}</Box>
    </Scroll>
  );
}
/** Three dates: the last workout, the gap, the day back. */
function Missed() {
  return (
    <Scroll><Box pt={16} g={16}>{[['Tuesday, January 5', 'Four movements, 2 sets', false], ['Two weeks', 'Nothing. No messages, no count of days missed.', false], ['Tuesday, January 19', 'The same four, 1 set', true], ['Friday, January 22', 'Back to 2 sets', false]].map(([when, what, on]) => <Box key={String(when)} row g={14} items="flex-start"><Box pt={6}><Box wide={12} tall={12} r={6} bg={on ? 'accent' : 'line'} /></Box><Box shrink fill={1}><T kind="name">{String(when)}</T><T ink="soft">{String(what)}</T></Box></Box>)}</Box></Scroll>
  );
}
/** A question Form has no answer to. It says so, says who might, and shows the part it can do. */
function Own({ f }: { f: Flow<X> }) {
  const { typed, own } = f.s.x, ache = own === 'ache', area: Area | null = /knee/i.test(typed) ? 'knees' : /back/i.test(typed) ? 'back' : /shoulder/i.test(typed) ? 'shoulders' : null, has = !!area && !!f.s.a.care?.includes(area);
  return (
    <Screen>
      <Bar onBack={f.back} onLater={f.later} />
      <Scroll>
        <T kind="title" accessibilityRole="header">{typed}</T>
        <Box mt={14} g={12}><T kind="head">{ache ? 'Form can’t tell you that, and won’t guess.' : 'Form has no good answer to that.'}</T>
          <T>{ache ? 'Someone who can look at you can. If it is new, severe or getting worse, ask before you train.' : 'It would only be guessing. These are the things it can show you.'}</T>
          {ache && area ? <><T>{`What it can do is leave your ${area === 'back' ? 'lower back' : area} alone while you find out.`}</T>{has ? <Changed text="Kept for your plan." onUndo={() => f.put({ a: { ...f.s.a, care: null } })} /> : <Say id="own-area" label="Do that" onPress={() => f.put({ a: { ...f.s.a, care: [area] } })} />}</> : null}</Box>
      </Scroll>
      <Foot><Box g={8}>{ache ? <Button quiet id="own-stop" label="It is new or getting worse" onPress={() => f.go('stop', { signs: [4], health: 'stop' })} /> : null}<Button id="own-back" label="Ask something else" onPress={() => f.go('ask', { x: { typed: '', own: null } })} /></Box></Foot>
    </Screen>
  );
}
/** Only now does Form ask, one thing at a time, and each can be left. */
function Plan({ f }: { f: Flow<X> }) {
  const missing = (['days', 'place', 'level', 'minutes'] as const).filter((t) => f.s.a[t] === null && matters(f.s.a, t)), [turn, setTurn] = useState<Topic | null>(missing[0] ?? null), [open1, setOpen] = useState<string | null>(null), a = settle(f.s.a), more = missing.filter((t) => t !== turn), n = f.s.x.mine.length;
  return (
    <Screen>
      <Bar onBack={f.canBack ? f.back : undefined} onLater={f.later} />
      <Scroll>
        <T kind="title" accessibilityRole="header">{n ? 'Your questions made this.' : 'A careful first plan.'}</T>
        <Box mb={8}><T ink="soft">{`About ${a.minutes} minutes, ${a.days === 1 ? 'once' : a.days === 2 ? 'twice' : `${a.days} times`} a week. Tap a line to watch or swap it.`}</T></Box>
        {movesOf(f.s).map((m) => <PlanLine key={m.slot} f={f} m={m} open={open1 === m.slot} onOpen={() => setOpen(open1 === m.slot ? null : m.slot)} />)}
        {turn ? <Box bg="calm" r={22} p={16} mt={16} g={10}><T kind="small" ink="soft">Form’s turn. Leave it if you like.</T><T strong>{TOPIC_ASK[turn]}</T><TopicChips f={f} topic={turn} bare />{f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : null}{f.s.a[turn] !== null && more.length ? <Say id="one-more" label="Ask me one more" onPress={() => { f.put({ note: null, before: null }); setTurn(more[0]); }} /> : null}</Box> : null}
      </Scroll>
      <Foot><Button id="plan-next" label="This suits me" onPress={() => f.go(f.s.health === 'clear' || f.s.health === 'seen' ? 'member' : 'health')} /></Foot>
    </Screen>
  );
}
const LATER: readonly { id: string; ask: string; a: (a: Answers) => Partial<Answers> }[] = [{ id: 'less', ask: 'Can I do less today?', a: () => ({ minutes: 10 }) }, { id: 'harder', ask: 'What if it’s too easy?', a: (a) => ({ level: a.level === 'some' || a.level === 'regular' ? 'regular' : 'some' }) }, { id: 'home', ask: 'What if I can’t get to a gym?', a: () => ({ place: 'home' }) }];
function Today({ f }: { f: Flow<X> }) {
  const plan = kept(f), a = settle(f.s.a), [open1, setOpen] = useState<string | null>(null);
  return (
    <Box fill={1}>
      <Scroll>
        <Box pt={8} mb={8} g={2}><T ink="soft">{TODAY}</T><T kind="title" accessibilityRole="header">{f.s.health === 'stop' ? 'What do I do now? Wait.' : f.s.done ? 'What now? Rest.' : 'What do I do today?'}</T><T>{f.s.done ? `The next one is on ${WEEK[a.days][1] ?? 'Tuesday'}, or whenever suits you.` : `${plan.length} movements, about ${a.minutes} minutes.`}</T></Box>
        {movesOf(f.s).map((m) => <PlanLine key={m.slot} f={f} m={m} open={open1 === m.slot} onOpen={() => setOpen(open1 === m.slot ? null : m.slot)} />)}
        <Box mt={16} g={8}><T strong>Ask, and it changes</T><Chips label="Ask, and it changes">{LATER.filter((q) => (q.id === 'home' ? a.place === 'gym' : q.id === 'less' ? a.minutes > 10 : a.level !== 'regular')).map((q) => <Chip key={q.id} id={`later-${q.id}`} label={q.ask} on={false} onPress={() => f.answer(q.a(f.s.a))} />)}<Chip id="later-more" label="Ask something else" on={false} onPress={() => f.go('ask')} /></Chips>{f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : null}</Box>
      </Scroll>
      <Box px={20} g={2} pb={6}><StartButton f={f} label={f.s.done ? 'Do it again' : 'Start this workout'} /><MemberLine f={f} /></Box>
    </Box>
  );
}
