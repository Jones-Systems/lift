// 4. One thing that has become hard. The person names it, Form takes it apart into three movements, they say which part gives
// out, and the plan works on that part until a dated day on which they try the thing again.
import { useState } from 'react';
import { Closed, First, HaveAccount, HealthAsk, Home, kept, MemberLine, OfferDock, PlanLine, Resumed, SeeSomeone, StartButton, TODAY, TopicChips, TOPIC_ASK } from './common';
import { dose, NOTHING, planOf, PRICE, settle, useFlow, type Answers, type Flow, type Move, type Slot, type Topic, warns } from './flow';
import { Bar, Box, Button, Changed, Chip, Chips, Field, Figure, Foot, Glyph, Rise, Say, Screen, Scroll, T, Tap } from './kit';
import type { MoveFile } from './person/props';
import type { VersionProps } from './SetMob';

type Part = { slot: Slot; name: string; feels: string; file: MoveFile };
type Thing = { id: string; label: string; again: string; a: Partial<Answers>; parts: readonly [Part, Part, Part] };
const THINGS: readonly Thing[] = [
  { id: 'floor', label: 'Getting up off the floor', again: 'Get down on the floor and up again, next to a chair.', a: { level: 'new' }, parts: [{ slot: 'step', name: 'Pushing up through one leg', feels: 'You need a hand on something to get past halfway.', file: 'step-back' }, { slot: 'sit', name: 'Standing up straight', feels: 'You stay bent and have to walk it out.', file: 'chair-stand' }, { slot: 'push', name: 'Pushing with your arms', feels: 'Getting from your side onto your hands is the hard bit.', file: 'push-up' }] },
  { id: 'stairs', label: 'Stairs with full bags', again: 'Carry two bags up the same stairs.', a: { level: 'some' }, parts: [{ slot: 'step', name: 'One leg at a time', feels: 'You lead with the same leg, or pull on the rail.', file: 'step-back' }, { slot: 'heel', name: 'Pushing off your ankles', feels: 'Your calves tire before you are out of breath.', file: 'heel-raise' }, { slot: 'sit', name: 'Legs that keep going', feels: 'The second flight is much worse than the first.', file: 'chair-stand' }] },
  { id: 'stand', label: 'Being on my feet all afternoon', again: 'Spend an afternoon on your feet.', a: { level: 'new' }, parts: [{ slot: 'heel', name: 'Feet and ankles', feels: 'They ache first.', file: 'heel-raise' }, { slot: 'hinge', name: 'Hips and lower back', feels: 'You look for something to lean on.', file: 'hip-hinge' }, { slot: 'sit', name: 'Thighs', feels: 'You want to sit down more than you want to stop.', file: 'chair-stand' }] },
  { id: 'lifts', label: 'My lifts have stopped going up', again: 'Repeat your last best set.', a: { level: 'regular', place: 'gym' }, parts: [{ slot: 'sit', name: 'Out of the bottom of the squat', feels: 'You slow down just above parallel.', file: 'back-squat' }, { slot: 'hinge', name: 'Off the floor and past the knee', feels: 'The bar stalls below the knee.', file: 'romanian-deadlift' }, { slot: 'step', name: 'One side weaker', feels: 'You shift toward the same leg every time.', file: 'reverse-lunge' }] },
];
type X = { thing: string | null; part: number; picked: number | null; typed: string; again: 'easier' | 'same' | 'harder' | null };
const X0: X = { thing: null, part: 0, picked: null, typed: '', again: null };
const FLOOR = { thing: 'floor', part: 0, picked: 0 }, A: Answers = { ...NOTHING, level: 'new' };
const NAMED = {
  parts: { at: 'parts', a: A, x: { thing: 'floor' }, trail: ['ask'] }, unclear: { at: 'other', x: { typed: 'Opening jars' }, trail: ['ask'] }, health: { at: 'health', a: A, x: FLOOR, trail: ['ask', 'parts'] }, stop: { at: 'stop', health: 'stop' as const, signs: [1], a: A, x: FLOOR, trail: ['ask', 'parts', 'health'] },
  plan: { at: 'plan', health: 'clear' as const, a: A, x: FLOOR, trail: ['ask', 'parts'] }, member: { at: 'member', health: 'clear' as const, a: A, x: FLOOR, trail: ['plan'] }, back: { at: 'plan', resumed: true, health: 'clear' as const, a: A, x: FLOOR },
  today: { at: 'home', member: 'trial' as const, health: 'clear' as const, a: A, x: FLOOR }, again: { at: 'again', member: 'trial' as const, health: 'clear' as const, a: A, x: FLOOR, trail: ['home'] },
};
const thingOf = (f: Flow<X>) => THINGS.find((t) => t.id === f.s.x.thing) ?? THINGS[0];
const partOf = (f: Flow<X>) => (f.s.x.picked === null ? null : thingOf(f).parts[f.s.x.picked]);
/** The part that gives out comes first and gets one more set. The plan always includes it. */
function focus(a: Answers, slot: Slot | null): Move[] {
  const plan = planOf(a); if (!slot) return plan;
  const own = plan.find((m) => m.slot === slot) ?? planOf({ ...a, minutes: 45 }).find((m) => m.slot === slot)!;
  return [{ ...own, sets: own.sets + 1 }, ...plan.filter((m) => m.slot !== slot).slice(0, plan.some((m) => m.slot === slot) ? undefined : plan.length - 1)];
}

export function V4({ state }: VersionProps) {
  const raw = useFlow<X>(4, 'ask', X0, NAMED, state), slot = raw.s.x.picked === null || !raw.s.x.thing ? null : thingOf(raw).parts[raw.s.x.picked].slot;
  const f: Flow<X> = { ...raw, s: { ...raw.s, own: focus(raw.s.a, slot) } }, { s } = f;
  if (s.closed) return <Closed f={f} />;
  switch (s.at) {
    case 'other': return <Other f={f} />;
    case 'parts': return <Parts f={f} />;
    case 'health': return <HealthAsk f={f} title="Before we work on it" onClear={() => f.go('plan')} onStop={() => f.go('stop')} />;
    case 'stop': return <SeeSomeone f={f} onSeen={() => f.go(s.x.thing ? 'plan' : 'ask')} onLook={() => f.go('home')} />;
    case 'plan': return <Plan f={f} />;
    case 'member': return <Member f={f} />;
    case 'again': return <Again f={f} />;
    case 'home': return <Home f={f} coach={['Why does this help?', 'I only have ten minutes']}><Today f={f} /></Home>;
    default: return (
      <Screen>
        <Scroll>
          <Box pt={20} mb={12} g={6}><T kind="hero" accessibilityRole="header">What has become harder than it was?</T><T ink="soft">Pick one. Form will work on that, and leave the rest alone.</T></Box>
          {THINGS.map((t) => <Tap key={t.id} id={`thing-${t.id}`} onPress={() => f.go('parts', { a: { ...NOTHING, ...t.a }, x: { thing: t.id, part: 0, picked: null } })} row ends g={12} tall={62}><Box shrink><T kind="head">{t.label}</T></Box><Glyph name="chevron-right" ink="soft" small /></Tap>)}
          <Tap id="thing-other" onPress={() => f.go('other')} row ends g={12} tall={62}><T kind="head" ink="accent">Something else</T><Glyph name="pencil" ink="accent" small /></Tap>
        </Scroll>
        <Foot><Say id="nothing-hard" label="Nothing, I just want to stay strong" mid onPress={() => f.go('health', { x: { thing: null, picked: null } })} /><HaveAccount f={f} ink="ink" /></Foot>
      </Screen>
    );
  }
}

function Other({ f }: { f: Flow<X> }) {
  const { typed } = f.s.x, [tried, setTried] = useState(!!typed), [old, setOld] = useState(false), hurts = !old && /pain|hurt|ache|sore|dizz|faint|numb/i.test(typed);
  const hit = THINGS.find((t) => new RegExp({ floor: 'floor|knee|kneel|garden|grandch', stairs: 'stair|bag|shop|carry|hill', stand: 'stand|feet|walk|museum|cook', lifts: 'squat|lift|bench|deadlift|plateau' }[t.id]!, 'i').test(typed));
  const read = () => { const sign = warns(typed); if (sign === null) setTried(true); else f.go('stop', { signs: [sign], health: 'stop' }); };
  const pick = (t: Thing) => f.go('parts', { a: { ...NOTHING, ...t.a }, x: { thing: t.id, part: 0, picked: null } });
  return (
    <Screen>
      <Bar onBack={f.back} onLater={f.later} />
      <Scroll>
        <Box mb={12}><T kind="title" accessibilityRole="header">Say what it is.</T></Box>
        <Field id="other-text" label="What has become harder" hint="For example, carrying a suitcase" value={typed} onChange={(text) => { setTried(false); setOld(false); f.put({ x: { typed: text } }); }} onDone={read} />
        {tried && typed.trim() ? <Rise><Box mt={20} g={10}>
          {hurts ? <><T kind="head">That sounds like something that hurts.</T><T>If it is new, severe or getting worse, have someone look at it first. Form can work around an old ache, but it can’t tell which one this is.</T><Button quiet id="other-stop" label="It is new or getting worse" onPress={() => f.go('stop', { signs: [4], health: 'stop' })} /><Say id="other-old" mid label="It is an old one" onPress={() => setOld(true)} /></>
            : hit ? <><T kind="head">{`That is close to: ${hit.label.toLowerCase()}.`}</T><T>It comes apart into the same three pieces.</T><Button id="other-hit" label="Use that" onPress={() => pick(hit)} /></>
              : <><T kind="head">Form doesn’t have a way to work on that yet.</T><T>{old ? 'Which of these is it closest to? The plan can go easy on the sore part.' : 'It would be a guess, so here is what is closest. Your words are kept in your notes.'}</T>{THINGS.slice(0, 3).map((t) => <Say key={t.id} id={`close-${t.id}`} label={t.label} after="chevron-right" onPress={() => pick(t)} />)}</>}
        </Box></Rise> : null}
      </Scroll>
      {!tried ? <Foot><Button id="other-go" label="Continue" off={!typed.trim()} onPress={read} /></Foot> : null}
    </Screen>
  );
}
/** The thing, taken apart. Tapping a part shows the body doing it. */
function Parts({ f }: { f: Flow<X> }) {
  const thing = thingOf(f), { part, picked } = f.s.x, p = thing.parts[part];
  return (
    <Screen>
      <Bar onBack={f.back} onLater={f.later} />
      <Box px={20} g={2}><T kind="small" ink="soft">{thing.label}</T><T kind="title" accessibilityRole="header">Which part gives out first?</T></Box>
      <Figure key={p.file} move={p.file} name={p.name} fill={1} once />
      <Box px={14}>{thing.parts.map((x, i) => <Tap key={x.name} id={`part-${i}`} role="radio" on={picked === i} label={`${x.name}. ${x.feels}`} onPress={() => f.put({ x: { part: i, picked: i } })} px={14} py={10} r={18} bg={picked === i ? 'tint' : undefined} tall={50}><Box row ends g={10}><Box shrink fill={1}><T kind="name">{x.name}</T></Box>{picked === i ? <Glyph name="check" ink="accent" small /> : null}</Box>{picked === i ? <Rise><T>{x.feels}</T></Rise> : null}</Tap>)}</Box>
      <Foot><Button id="part-next" label={picked === null ? 'I’m not sure' : 'That’s the one'} quiet={picked === null} onPress={() => f.go(f.s.health === 'clear' || f.s.health === 'seen' ? 'plan' : 'health')} /></Foot>
    </Screen>
  );
}
function Plan({ f }: { f: Flow<X> }) {
  const p = partOf(f), plan = kept(f), [topic, setTopic] = useState<Topic | null>(null), [open, setOpen] = useState<string | null>(null), a = settle(f.s.a);
  return (
    <Screen>
      <Bar onBack={f.canBack ? f.back : undefined} onLater={f.later} />
      <Scroll>
        <Resumed f={f} text="This is where you stopped." />
        <T kind="title" accessibilityRole="header">{p ? 'Work on this part first.' : 'A bit of everything.'}</T>
        <Box bg="calm" r={24} p={16} mt={12} g={4}><Box row ends g={12} base><Box shrink fill={1}><T kind="head">{plan[0].name}</T></Box><T kind="head" tab>{dose(plan[0])}</T></Box><T>{p ? `${p.name} is what this trains. It comes first, while you are fresh, with one more set.` : plan[0].why}</T></Box>
        <Box mt={14} mb={2}><T ink="soft">Then a little for the rest of you</T></Box>
        {plan.slice(1).map((m) => <PlanLine key={m.slot} f={f} m={m} open={open === m.slot} onOpen={() => setOpen(open === m.slot ? null : m.slot)} />)}
        {f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : null}
        <Box row wrap g={8} mt={12}>{([['minutes', `${a.minutes} minutes`], ['days', a.days === 1 ? 'Once a week' : `${a.days} times a week`], ['place', a.place === 'home' ? 'At home' : a.place === 'gym' ? 'At a gym' : 'With dumbbells']] as const).map(([t, w]) => <Chip key={t} id={`set-${t}`} label={w} on={topic === t} onPress={() => setTopic(topic === t ? null : t)} />)}</Box>
        {topic ? <Rise key={topic}><Box mt={12} g={8}><T kind="small" ink="soft">{TOPIC_ASK[topic]}</T><TopicChips f={f} topic={topic} /></Box></Rise> : null}
      </Scroll>
      <Foot><Button id="plan-next" label={f.s.x.thing ? 'Set the day I try it again' : 'Set the day I look back'} onPress={() => f.go('member')} /></Foot>
    </Screen>
  );
}
/** The four weeks as one line. Money sits on the same line as the work, so there is nothing to look for. */
function Member({ f }: { f: Flow<X> }) {
  const thing = thingOf(f), stops: readonly [string, string, string][] = [['Dec 29', 'You start', 'Free, with everything open'], ['Jan 10', 'We remind you', 'Two days before any charge'], ['Jan 12', f.s.term === 'year' ? `${PRICE.year} for the year` : `${PRICE.month} for the month`, 'Unless you cancel before'], f.s.x.thing ? ['Jan 26', 'You try it again', thing.again] : ['Jan 26', 'You look back', 'How the four weeks went']];
  return (
    <Screen>
      <Bar onBack={f.canBack ? f.back : undefined} />
      <Scroll>
        <T kind="title" accessibilityRole="header">{f.s.x.thing ? 'Try it again on January 26.' : 'Look back on January 26.'}</T>
        <Box mt={6} mb={16}><T>It may be easier, or the same. Either way the plan follows.</T></Box>
        {stops.map(([day, what, more], i) => <Box key={day} row g={14} items="stretch"><Box wide={64} pt={2}><T kind="small" strong tab ink={i === 3 ? 'accent' : 'soft'}>{day}</T></Box><Box items="center" wide={12}><Box mt={6} wide={12} tall={12} r={6} bg={i === 3 ? 'accent' : 'line'} />{i < 3 ? <Box fill={1} wide={2} bg="line" /> : null}</Box><Box shrink fill={1} pb={14}><T kind="name">{what}</T><T kind="small" ink="soft">{more}</T>{i === 2 ? <Say id="term-swap" label={f.s.term === 'year' ? `Pay ${PRICE.month} a month instead` : `Pay ${PRICE.year} a year instead`} onPress={() => f.put({ term: f.s.term === 'year' ? 'month' : 'year' })} /> : null}</Box></Box>)}
      </Scroll>
      <OfferDock f={f} no={f.s.x.thing ? 'Not now, I’ll try it with the first week' : 'Not now, just the first week'} onDone={() => f.go('home', { tab: 'today' })} />
    </Screen>
  );
}
function Today({ f }: { f: Flow<X> }) {
  const thing = thingOf(f), plan = kept(f), first = plan[0], free = f.s.member !== 'trial';
  return (
    <Box fill={1}>
      <Box px={20} pt={8} g={2}><T ink="soft">{TODAY}</T><T kind="title" accessibilityRole="header">{f.s.done ? 'First step done.' : first.name}</T><T>{thing.id === 'lifts' && f.s.x.thing ? 'For the lifts that stopped going up.' : f.s.x.thing ? `For ${thing.label.charAt(0).toLowerCase()}${thing.label.slice(1)}.` : 'To stay strong.'}</T></Box>
      <First f={f} m={first} />
      <Box px={20} g={4} pb={6}><Tap id="to-again" onPress={() => f.go('again')} row ends g={12} px={16} r={18} bg="tint" down="tintDown"><T strong>{`You ${f.s.x.thing ? 'try it again' : 'look back'} ${free ? 'when you like' : 'on January 26'}`}</T><Glyph name="chevron-right" small /></Tap><Box mt={6}><StartButton f={f} label={`Start, ${settle(f.s.a).minutes} minutes`} /></Box><MemberLine f={f} /></Box>
    </Box>
  );
}
/** The day itself. The answer changes the plan, and none of the answers is a failure. */
function Again({ f }: { f: Flow<X> }) {
  const thing = thingOf(f), { again } = f.s.x, p = partOf(f), other = thing.parts.findIndex((x) => x !== p);
  const one = !!f.s.x.thing, answers = [['easier', 'Easier', one ? 'Good. The next four weeks keep this part up and move to the next one.' : 'Good. The next four weeks ask a little more.'], ['same', 'About the same', !one ? 'Then nothing needs to change. The plan goes on.' : `Then we look at another part: ${thing.parts[other].name.toLowerCase()}. It moves to the front of the plan.`], ['harder', 'Harder', 'Then we stop adding. If it came on suddenly or hurts, have someone look at it.']] as const;
  const chosen = answers.find(([id]) => id === again);
  return (
    <Screen>
      <Bar onBack={f.back} middle="January 26" />
      <Scroll><T kind="title" accessibilityRole="header">{one ? thing.again : 'How do the workouts feel now?'}</T><Box mt={8} mb={16}><T>Then tell Form how it was, compared with December.</T></Box><Chips label="Compared with December">{answers.map(([id, label]) => <Chip key={id} id={`again-${id}`} label={label} on={again === id} onPress={() => f.put({ x: { again: id } })} />)}</Chips>{chosen ? <Rise key={again}><Box mt={16}><T kind="head">{chosen[2]}</T></Box></Rise> : null}</Scroll>
      <Foot><Box g={8}>{again === 'harder' ? <Button quiet id="again-stop" label="It hurts, or came on suddenly" onPress={() => f.go('stop', { signs: [4], health: 'stop' })} /> : null}<Button id="again-done" label={again === 'same' && one ? 'Change the plan' : 'Back to today'} onPress={() => f.go('home', { x: again === 'same' && one ? { picked: other, part: other, again: null } : { again: null } })} /></Box></Foot>
    </Screen>
  );
}
