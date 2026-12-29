// 1. Move first, questions after. The app opens on one movement. How it felt decides where the plan begins, and only then
// does the person see the plan, as a sentence they can change word by word.
import { useState } from 'react';
import { Closed, First, HaveAccount, HealthAsk, Home, kept, MemberLine, OfferDock, PlanLine, Resumed, SeeSomeone, StartButton, TermPick, TODAY, TopicChips, TOPIC_ASK } from './common';
import { lower, AREAS, areaWords, NOTHING, movesOf, PLACES, settle, useFlow, WEEK, type Area, type Flow, type Topic } from './flow';
import { Bar, Box, Button, Changed, Chip, Chips, Figure, Foot, Rise, Say, Screen, Scroll, T, Tap } from './kit';
import type { VersionProps } from './SetMob';

type X = { move: 'stand' | 'heels'; felt: Felt | null; where: Area | null };
type Felt = 'more' | 'fine' | 'hard' | 'hurt';
const X0: X = { move: 'stand', felt: null, where: null };
const FELT: Record<Exclude<Felt, 'hurt'>, { label: string; sets: string; a: Partial<typeof NOTHING> }> = {
  more: { label: 'Easy, I had plenty left', sets: 'So you skip the first steps, and start with three sets of harder versions.', a: { level: 'regular', minutes: 30 } },
  fine: { label: 'Fine, it took some effort', sets: 'So you start with a slower version, where the last two take some effort.', a: { level: 'some', minutes: 20 } },
  hard: { label: 'Hard work', sets: 'So you start short: ten minutes, two sets, and the same chair.', a: { level: 'new', minutes: 10 } },
};
const NAMED = {
  move: { at: 'move', health: 'clear' as const }, felt: { at: 'felt', health: 'clear' as const, trail: ['open', 'move'], x: { felt: 'fine' as const }, a: { ...NOTHING, ...FELT.fine.a } }, hurt: { at: 'hurt', health: 'clear' as const, trail: ['open', 'move', 'felt'] }, health: { at: 'health', trail: ['open'] },
  stop: { at: 'stop', health: 'stop' as const, signs: [1], trail: ['open', 'health'] }, plan: { at: 'plan', health: 'clear' as const, trail: ['open', 'move', 'felt'], x: { felt: 'fine' as const }, a: { ...NOTHING, ...FELT.fine.a } },
  member: { at: 'member', health: 'clear' as const, trail: ['plan'], x: { felt: 'fine' as const }, a: { ...NOTHING, ...FELT.fine.a } }, closed: { at: 'plan', closed: true, health: 'clear' as const, x: { felt: 'fine' as const }, a: { ...NOTHING, ...FELT.fine.a } },
  back: { at: 'plan', resumed: true, health: 'clear' as const, x: { felt: 'fine' as const }, a: { ...NOTHING, ...FELT.fine.a } }, today: { at: 'home', member: 'free' as const, health: 'clear' as const, x: { felt: 'fine' as const }, a: { ...NOTHING, ...FELT.fine.a } },
};

export function V1({ state }: VersionProps) {
  const f = useFlow<X>(1, 'open', X0, NAMED, state), { s } = f, stand = s.x.move === 'stand';
  if (s.closed) return <Closed f={f} />;
  switch (s.at) {
    case 'health': return <HealthAsk f={f} bg="calm" title="Before you move" onClear={() => f.go('move')} onStop={() => f.go('stop')} />;
    case 'check': return <HealthAsk f={f} onClear={() => f.go('member')} onStop={() => f.go('stop')} />;
    case 'stop': return <SeeSomeone f={f} onSeen={() => f.go(s.trail.includes('plan') ? 'plan' : 'move')} onLook={() => f.go('home')} />;
    case 'move': return (
      <Screen bg="calm">
        <Bar onBack={f.canBack ? f.back : undefined} onLater={f.later} />
        <Scroll px={0}>
          <Box px={20} g={4}><T kind="hero" accessibilityRole="header">{stand ? 'Five times.' : 'Ten times.'}</T><T kind="head">{stand ? 'Lean forward a little, then stand. Sit back down slowly.' : 'Fingers on a counter. Rise, wait a moment, lower.'}</T></Box>
          <Figure move={stand ? 'chair-stand' : 'heel-raise'} name={stand ? 'Chair stand' : 'Heel raise'} on="calm" demo />
          <Foot><T kind="small" ink="soft" mid>Put the phone down where you can see it.</T><Button id="did" label={stand ? 'I did all five' : 'I did all ten'} onPress={() => f.go('felt', { x: { felt: null } })} /><Say id="stopped" label="I stopped before the end" mid ink="ink" onPress={() => f.go('felt', { x: { felt: 'hard' }, a: { ...s.a, ...FELT.hard.a } })} /></Foot>
        </Scroll>
      </Screen>
    );
    case 'felt': return <FeltScreen f={f} />;
    case 'hurt': return <Hurt f={f} />;
    case 'plan': return <Plan f={f} />;
    case 'member': return (
      <Screen>
        <Bar onBack={f.canBack ? f.back : undefined} />
        <Scroll>
          <T kind="title" accessibilityRole="header">The first workout is yours, free.</T>
          <Box mt={8} g={12}><T>Do it today, or any day.</T>
            <T>After it, membership makes the next weeks. When a set felt easy, the next one asks a little more. When it was hard, it asks less.</T><T ink="soft">Without membership you can still do any single workout and keep your log.</T></Box>
          <Box mt={14}><TermPick f={f} /></Box>
        </Scroll>
        <OfferDock f={f} yes="Start 14 days free" no="Not now, just the first workout" onDone={() => f.go('home', { tab: 'today' })} />
      </Screen>
    );
    case 'home': return <Home f={f}><Today f={f} /></Home>;
    default: return (
      <Screen bg="calm">
        <Scroll px={0}>
          <Box px={20} pt={16} g={8}><T kind="hero" accessibilityRole="header">{stand ? 'Start by standing up.' : 'Start on your toes.'}</T><T>{stand ? 'Sit on a chair and stand up five times. How it feels tells Form where your plan should begin.' : 'Hold a counter and rise onto your toes ten times. How it feels tells Form where to begin.'}</T></Box>
          <Figure key={s.x.move} move={stand ? 'chair-stand' : 'heel-raise'} name={stand ? 'Chair stand' : 'Heel raise'} on="calm" demo once />
          <Foot><Button id="ready" label={stand ? 'I have a chair' : 'I have something to hold'} onPress={() => f.go(s.health === 'clear' || s.health === 'seen' ? 'move' : 'health')} />
            <Say id="other" label={stand ? 'I’d rather not use a chair' : 'Use a chair instead'} mid ink="ink" onPress={() => f.put({ x: { move: stand ? 'heels' : 'stand' } })} />
            <Box row mid g={16} wrap><Say id="skip-move" label="Skip this" plain ink="soft" onPress={() => f.go('plan')} /><HaveAccount f={f} ink="ink" /></Box></Foot>
        </Scroll>
      </Screen>
    );
  }
}

function FeltScreen({ f }: { f: Flow<X> }) {
  const { felt } = f.s.x, chosen = felt && felt !== 'hurt' ? FELT[felt] : null;
  return (
    <Screen>
      <Bar onBack={f.back} onLater={f.later} />
      <Scroll>
        <T kind="title" accessibilityRole="header">How was the last one?</T>
        <Box mt={12} g={2}>
          {(Object.keys(FELT) as (keyof typeof FELT)[]).map((id) => (
            <Tap key={id} id={`felt-${id}`} role="radio" on={felt === id} label={FELT[id].label} onPress={() => f.put({ x: { felt: id }, a: { ...f.s.a, ...FELT[id].a } })} tall={64} px={16} py={14} r={20} bg={felt === id ? 'calm' : undefined} g={4}>
              <T kind="head">{FELT[id].label}</T>{felt === id ? <Rise><T>{FELT[id].sets}</T></Rise> : null}
            </Tap>
          ))}
          <Tap id="felt-hurt" onPress={() => f.go('hurt')} tall={64} px={16} py={14} r={20}><T kind="head">Something hurt</T></Tap>
        </Box>
      </Scroll>
      <Foot><Button id="felt-next" label="See my first workout" off={!chosen} onPress={() => f.go('plan')} />{chosen ? null : <T kind="small" ink="soft" mid>Pick the closest one.</T>}</Foot>
    </Screen>
  );
}
function Hurt({ f }: { f: Flow<X> }) {
  const { where } = f.s.x, on = (id: Area) => f.put({ x: { where: id }, a: { ...f.s.a, level: 'new', minutes: 10, care: [id] } });
  return (
    <Screen>
      <Bar onBack={f.back} onLater={f.later} />
      <Scroll>
        <T kind="title" accessibilityRole="header">Where did it hurt?</T><Box mt={12}><Chips label="Where">{AREAS.filter((x) => x.id !== 'balance').map((x) => <Chip key={x.id} id={`where-${x.id}`} label={x.label} on={where === x.id} onPress={() => on(x.id)} />)}</Chips></Box>
        {where ? <Rise><Box mt={28} g={8}><T kind="head">Is it new, severe or getting worse?</T><T ink="soft">Then it should be looked at before you train it.</T></Box></Rise> : null}
      </Scroll>
      {where ? <Foot><Box g={8}><Button id="hurt-new" quiet label="Yes, or I’m not sure" onPress={() => f.go('stop', { signs: [4], health: 'stop' })} /><Button id="hurt-old" label={`No, I know this ${where === 'back' ? 'back' : where.slice(0, -1)}`} onPress={() => f.go('plan')} /></Box></Foot> : <Foot><Say id="hurt-else" label="Somewhere else" mid onPress={() => f.go('stop', { signs: [4], health: 'stop' })} /></Foot>}
    </Screen>
  );
}

/** The answers are words in a sentence. Tapping one opens its choices right below, and the list under it changes. */
function Plan({ f }: { f: Flow<X> }) {
  const [topic, setTopic] = useState<Topic | null>(null), [open, setOpen] = useState<string | null>(null), a = settle(f.s.a), { x } = f.s, did = x.move === 'stand' ? 'Chair stands' : 'Heel raises';
  const word = (t: Topic, text: string) => <Tap key={t} id={`word-${t}`} open={topic === t} onPress={() => setTopic(topic === t ? null : t)} px={12} mid tall={46} r={16} bg={topic === t ? 'ink' : 'tint'}><T kind="head" ink={topic === t ? 'paper' : f.s.a[t] === null ? 'soft' : 'accent'}>{text}</T></Tap>;
  return (
    <Screen>
      <Bar onBack={f.canBack ? f.back : undefined} onLater={f.later} />
      <Scroll>
        <Resumed f={f} text={x.felt ? `This came of your ${did.toLowerCase()}.` : 'Your plan, as you left it.'} />
        <T kind="title" accessibilityRole="header">Your first workout.</T>
        <Box mt={4} mb={12}><T ink="soft">{x.felt === 'more' ? `${did} were easy, so it starts further along.` : x.felt === 'fine' ? `${did} took some effort, so it starts close to that.` : x.felt === 'hard' ? `${did} were hard work, so it starts short.` : x.where ? 'It leaves out what hurt.' : 'A cautious first guess. Change any word.'}</T></Box>
        <Box row wrap g={6}>{word('minutes', `${a.minutes} minutes`)}{word('place', PLACES.find((p) => p.id === a.place)!.short.toLowerCase())}{word('days', a.days === 1 ? 'once a week' : a.days === 2 ? 'twice a week' : `${a.days} times a week`)}{word('care', a.care.length ? `easy on ${areaWords(a.care)}` : 'nothing sore')}</Box>
        {topic ? <Rise key={topic}><Box mt={12} g={10}><T kind="small" ink="soft">{TOPIC_ASK[topic]}</T><TopicChips f={f} topic={topic} /></Box></Rise> : null}
        {f.s.note ? <Box mt={8}><Changed text={f.s.note} onUndo={f.undo} /></Box> : null}
        <Box mt={16}>{movesOf(f.s).map((m) => <PlanLine key={m.slot} f={f} m={m} open={open === m.slot} onOpen={() => setOpen(open === m.slot ? null : m.slot)} />)}</Box>
      </Scroll>
      <Foot><Button id="plan-next" label="This works for me" onPress={() => f.go(f.s.health === 'unasked' ? 'check' : 'member')} /></Foot>
    </Screen>
  );
}
function Today({ f }: { f: Flow<X> }) {
  const plan = kept(f), first = plan[0], done = f.s.done > 0, next = WEEK[settle(f.s.a).days][1];
  return (
    <Box fill={1}>
      <Box px={20} pt={8} g={2}><T ink="soft">{TODAY}</T><T kind="title" accessibilityRole="header">{f.s.health === 'stop' ? 'Nothing starts yet.' : done ? 'That was the first one.' : 'Ready when you are.'}</T><T>{done ? `${next ? `The next is on ${next}. ` : ''}Rest is part of it.` : `It starts with ${lower(first.name)}.`}</T></Box>
      <First f={f} m={first} />
      <Box px={20} g={8} pb={6}><Box row ends g={12}><T kind="small" ink="soft">{`${plan.length} movements, about ${settle(f.s.a).minutes} minutes`}</T><Say id="see-plan" label="See all" onPress={() => f.put({ tab: 'plan' })} /></Box><StartButton f={f} label={done ? 'Do it again' : 'Start this workout'} /><MemberLine f={f} /></Box>
    </Box>
  );
}
