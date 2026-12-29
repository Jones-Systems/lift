// 5. Say it in your own words. The person talks or types, their words stay on the page, and the phrases Form used are
// underlined. Tapping one shows what it changed and takes it back if it was misheard. The voice here is a sample.
import { useEffect, useState } from 'react';
import { useReduceMotion } from '../../shared/motionProvider';
import { Closed, HaveAccount, HealthAsk, Home, kept, MemberLine, OfferDock, Resumed, SeeSomeone, StartButton, TermPick, TODAY, TopicChips } from './common';
import { difference, dose, listed, NOTHING, settle, useFlow, WEEK, type Answers, type Area, type Flow, type Topic } from './flow';
import { Bar, Box, Button, Changed, Field, Foot, Glyph, Rise, Say, Screen, Scroll, T, Tap } from './kit';
import type { VersionProps } from './SetMob';
import { ms } from './tokens';

const SAMPLE = [
  'I’m seventy and I’ve never trained before. I’d like to get out of low chairs without thinking about it. My knees grumble on the stairs. Two mornings a week would suit me, at home.',
  'I’m forty and I train most weeks at the gym. My squat has been stuck since summer and my lower back gets tight. I can do four days, forty-five minutes.',
] as const;

/* What Form listens for. Only these phrases do anything; the rest is kept as a note and changes nothing. */
type Heard = { topic: Topic; patch: Partial<Answers>; area?: Area };
const NUM: Record<string, number> = { one: 1, once: 1, two: 2, twice: 2, three: 3, four: 4, ten: 10, twenty: 20, thirty: 30, forty: 45, 'forty-five': 45, half: 30 };
const near = (n: number, from: readonly number[]) => from.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
const LISTEN: readonly [RegExp, (m: RegExpExecArray) => Heard][] = [
  [/\b(one|two|three|four|\d) (?:mornings|evenings|days|times|afternoons)(?: a week)?|\b(once|twice) a week/i, (m) => ({ topic: 'days', patch: { days: near(NUM[(m[1] ?? m[2]).toLowerCase()] ?? Number(m[1]), [1, 2, 3, 4]) as Answers['days'] } })],
  [/\b(ten|twenty|thirty|forty-five|forty|\d+)[ -]minutes|\bhalf an hour/i, (m) => ({ topic: 'minutes', patch: { minutes: near(m[1] ? NUM[m[1].toLowerCase()] ?? Number(m[1]) : 30, [10, 20, 30, 45]) as Answers['minutes'] } })],
  [/\bdumbbells?\b|\bweights at home\b/i, () => ({ topic: 'place', patch: { place: 'weights' } })], [/\b(?:at the |at a |the )?gym\b/i, () => ({ topic: 'place', patch: { place: 'gym' } })], [/\bat home\b|\bliving room\b/i, () => ({ topic: 'place', patch: { place: 'home' } })],
  [/\b(?:never|not) (?:trained|done this|lifted)(?: before)?\b|\bnew to (?:this|it)\b/i, () => ({ topic: 'level', patch: { level: 'new' } })], [/\bused to (?:train|lift|go)\b|\byears ago\b/i, () => ({ topic: 'level', patch: { level: 'some' } })], [/\btrain most weeks\b|\bevery week\b|\bstill train\b/i, () => ({ topic: 'level', patch: { level: 'regular' } })],
  [/\b(?:my )?knees? (?:\w+ ){0,1}?(?:grumble|hurt|ache|complain)s?\b|\bbad knees?\b/i, () => ({ topic: 'care', patch: {}, area: 'knees' })], [/\b(?:my )?(?:lower )?back (?:\w+ ){0,2}?(?:tight|hurts?|aches?|stiff)\b|\bbad back\b/i, () => ({ topic: 'care', patch: {}, area: 'back' })],
  [/\b(?:my )?shoulders? (?:\w+ ){0,2}?(?:tight|hurts?|aches?|stiff|pinch(?:es)?)\b/i, () => ({ topic: 'care', patch: {}, area: 'shoulders' })], [/\bunsteady\b|\bbalance\b/i, () => ({ topic: 'care', patch: {}, area: 'balance' })],
];
const WARNING = /chest pain|chest hurts|dizzy|faint|blackout|out of breath/i;
type Piece = { text: string; heard?: Heard };
export function understand(text: string): Piece[] {
  const hits = LISTEN.flatMap(([find, make]) => { const m = find.exec(text); return m ? [{ from: m.index, to: m.index + m[0].length, heard: make(m) }] : []; }).sort((a, b) => a.from - b.from);
  const out: Piece[] = []; let at = 0;
  for (const h of hits) { if (h.from < at) continue; if (h.from > at) out.push({ text: text.slice(at, h.from) }); out.push({ text: text.slice(h.from, h.to), heard: h.heard }); at = h.to; }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}
export function answersFrom(pieces: readonly Piece[], dropped: readonly string[]): Answers {
  return pieces.reduce<Answers>((a, p) => { if (!p.heard || dropped.includes(p.text)) return a; return p.heard.area ? { ...a, care: [...(a.care ?? []), p.heard.area] } : { ...a, ...p.heard.patch }; }, NOTHING);
}

type X = { text: string; dropped: readonly string[]; look: string | null; typing: boolean; blocked: boolean };
const X0: X = { text: '', dropped: [], look: null, typing: false, blocked: false };
const from = (text: string) => ({ x: { text }, a: answersFrom(understand(text), []) });
const NAMED = {
  listening: { at: 'listen', x: { text: SAMPLE[0] }, trail: ['open'] }, heard: { at: 'heard', ...from(SAMPLE[0]), trail: ['open'] }, lifter: { at: 'heard', ...from(SAMPLE[1]), trail: ['open'] }, wrong: { at: 'heard', a: from(SAMPLE[0]).a, x: { text: SAMPLE[0], look: 'My knees grumble' }, trail: ['open'] },
  blocked: { at: 'open', x: { blocked: true } }, typing: { at: 'open', x: { typing: true } }, health: { at: 'health', ...from(SAMPLE[0]), trail: ['open', 'heard'] }, stop: { at: 'stop', health: 'stop' as const, signs: [1], ...from(SAMPLE[0]), trail: ['open', 'heard'] },
  member: { at: 'member', health: 'clear' as const, ...from(SAMPLE[0]), trail: ['heard'] }, back: { at: 'heard', resumed: true, ...from(SAMPLE[0]) }, today: { at: 'home', member: 'free' as const, health: 'clear' as const, ...from(SAMPLE[0]) },
};

export function V5({ state }: VersionProps) {
  const f = useFlow<X>(5, 'open', X0, NAMED, state), { s } = f;
  const listenTo = (text: string) => f.go('listen', { x: { text, dropped: [], look: null, blocked: false } });
  if (s.closed) return <Closed f={f} />;
  switch (s.at) {
    case 'listen': return <Listen f={f} />;
    case 'heard': return <Understood f={f} />;
    case 'health': return <HealthAsk f={f} title="One thing to ask outright" lead="People often leave these out. Do any apply to you?" onClear={() => f.go('member')} onStop={() => f.go('stop')} />;
    case 'stop': return <SeeSomeone f={f} onSeen={() => f.go('member')} onLook={() => f.go('home')} />;
    case 'member': return <Member f={f} />;
    case 'home': return <Home f={f} coach={['Say today differently', 'I only have ten minutes']}><Today f={f} /></Home>;
    default: return (
      <Screen>
        <Scroll>
          <Box pt={24} g={12}><T kind="hero" accessibilityRole="header">Tell Form about you, the way you’d tell a person.</T>
            <T>What you do now. What you’d like to be able to do. When you have time. Anything that aches.</T></Box>
          {s.x.typing ? <Rise><Box mt={20} g={10}><Field tall id="own-words" label="In your own words" hint="I used to walk a lot, but…" value={s.x.text} onChange={(text) => f.put({ x: { text } })} /><Button id="read-it" label="That’s it" off={s.x.text.trim().length < 3} onPress={() => read(f, s.x.text)} /></Box></Rise> : null}
          {s.x.blocked ? <Rise><Box bg="care" r={18} p={16} mt={20} g={4}><T strong ink="careInk">Form can’t hear you.</T><T>The microphone is turned off for Form in Settings. Typing works just as well.</T><Box row wrap g={16}><Say id="blocked-type" label="Type instead" onPress={() => f.put({ x: { blocked: false, typing: true } })} /><Say id="blocked-again" label="I turned it on" ink="ink" onPress={() => listenTo(SAMPLE[0])} /></Box></Box></Rise> : null}
        </Scroll>
        {s.x.typing ? <Foot><Say id="speak-instead" icon="mic" mid label="Speak instead" onPress={() => f.put({ x: { typing: false } })} /></Foot> : (
          <Foot>
            <Box items="center" g={10} mb={8}><Tap id="mic" label="Start speaking" onPress={() => listenTo(SAMPLE[0])} mid wide={92} tall={92} r={46} bg="accent" down="accentDown"><Glyph name="mic" ink="onAccent" /></Tap><T strong>Tap and talk</T></Box>
            <Box row mid wrap g={16}><Say id="type-instead" label="Type instead" onPress={() => f.put({ x: { typing: true } })} /><HaveAccount f={f} /></Box>
            <T kind="small" ink="soft" mid>This preview plays a sample voice. Nothing is recorded.</T>
          </Foot>
        )}
      </Screen>
    );
  }
}
/** A warning sign in the words is taken seriously at once, before anything else is read. */
function read(f: Flow<X>, text: string) {
  if (WARNING.test(text)) f.go('stop', { signs: [/chest/i.test(text) ? 0 : /breath/i.test(text) ? 2 : 1], health: 'stop', x: { text, dropped: [], look: null } });
  else f.go('heard', { a: answersFrom(understand(text), []), x: { text, dropped: [], look: null } });
}
function Listen({ f }: { f: Flow<X> }) {
  const words = f.s.x.text.split(' '), still = useReduceMotion(), [n, setN] = useState(still ? words.length : 0), all = n >= words.length;
  useEffect(() => { if (still) { setN(words.length); return; } if (all) return; const id = setTimeout(() => setN(n + 1), ms.word * 2); return () => clearTimeout(id); }, [n, all, still, words.length]);
  const other = f.s.x.text === SAMPLE[0] ? SAMPLE[1] : SAMPLE[0];
  return (
    <Screen bg="calm">
      <Bar onBack={f.back} middle={all ? 'Heard' : 'Listening'} />
      <Scroll px={24}><Box pt={12}><T kind="title" accessibilityLiveRegion="polite">{words.slice(0, n).join(' ') || ' '}</T></Box></Scroll>
      <Foot><Button id="stop-talking" label={all ? 'That’s all' : 'Stop here'} onPress={() => read(f, words.slice(0, Math.max(n, 1)).join(' '))} />
        <Box row mid wrap g={16}><Say id="other-voice" ink="ink" label={other === SAMPLE[1] ? 'Hear someone who trains' : 'Hear someone who is new'} onPress={() => { setN(still ? 999 : 0); f.put({ x: { text: other } }); }} /><Say id="no-mic" ink="ink" label="It can’t hear me" onPress={() => f.go('open', { x: { blocked: true, text: '' } })} /></Box></Foot>
    </Screen>
  );
}
/** The person's own paragraph. Underlined words did something; tapping one says what. */
function Understood({ f }: { f: Flow<X> }) {
  const { text, dropped, look } = f.s.x, pieces = understand(text), seen = pieces.find((p) => p.text === look), used = pieces.filter((p) => p.heard), [editing, setEditing] = useState(false);
  const missing = (['minutes', 'place', 'days', 'level'] as Topic[]).filter((t) => f.s.a[t] === null), ask = missing[0], a = settle(f.s.a);
  const drop = (t: string) => { const next = dropped.includes(t) ? dropped.filter((x) => x !== t) : [...dropped, t]; f.put({ a: answersFrom(pieces, next), x: { dropped: next } }); };
  const without = (p: Piece) => difference(answersFrom(pieces, [...dropped, p.text]), answersFrom(pieces, dropped.filter((x) => x !== p.text)));
  const GUESSED: Partial<Record<Topic, string>> = { minutes: `You didn’t say how long. We took ${a.minutes} minutes.`, place: 'You didn’t say where. We took your living room.', days: `You didn’t say how often. We took ${a.days} days.`, level: 'You didn’t say how used to it you are. We start gently.' };
  if (editing) return <Screen><Bar onBack={() => setEditing(false)} /><Scroll><T kind="title" accessibilityRole="header">Change your words</T><Box mt={14} g={12}><Field tall id="edit-words" label="Your words" hint="In your own words" value={text} onChange={(t) => f.put({ x: { text: t } })} /><Button id="edit-done" label="Read it again" onPress={() => { setEditing(false); if (WARNING.test(text)) read(f, text); else f.put({ a: answersFrom(understand(text), []), x: { dropped: [], look: null } }); }} /></Box></Scroll></Screen>;
  return (
    <Screen>
      <Bar onBack={f.canBack ? f.back : undefined} onLater={f.later} />
      <Scroll px={24}>
        <Resumed f={f} text="These were your words." />
        <T ink="soft">{used.length ? 'Your words. The underlined ones made your plan.' : 'Your words. Nothing in them changed the plan yet.'}</T>
        <Box mt={10}><T kind="head">{pieces.map((p, i) => p.heard ? <T key={i} kind="head" under ink={dropped.includes(p.text) ? 'soft' : 'accent'} strike={dropped.includes(p.text)} onPress={() => f.put({ x: { look: look === p.text ? null : p.text } })} accessibilityRole="button" testID={`heard-${p.heard.area ?? p.heard.topic}`}>{p.text}</T> : <T key={i} kind="head">{p.text}</T>)}</T></Box>
        {seen ? <Rise key={seen.text}><Box bg="calm" r={18} p={16} mt={14} g={4}><T strong>{dropped.includes(seen.text) ? 'Not used.' : without(seen)}</T><T kind="small" ink="soft">{dropped.includes(seen.text) ? 'The words stay in your notes.' : `Because you said “${seen.text}”.`}</T><Box row wrap g={16}><Say id="not-meant" label={dropped.includes(seen.text) ? 'Use it after all' : 'That’s not what I meant'} onPress={() => drop(seen.text)} /></Box></Box></Rise> : (
          <Box row wrap g={16}><Say id="edit" label="Change the words" icon="pencil" onPress={() => setEditing(true)} /></Box>
        )}
        {ask ? <Rise key={ask}><Box mt={14} g={10}><T>{GUESSED[ask]}</T><TopicChips f={f} topic={ask} /></Box></Rise> : f.s.note ? <Box mt={8}><Changed text={f.s.note} onUndo={f.undo} /></Box> : null}
        <Box mt={20} g={4}><T kind="head">So this is your plan</T><T>{`${listed(WEEK[a.days])}, ${a.minutes} minutes each. ${listed(kept(f).map((m, i) => (i ? m.name.toLowerCase() : m.name)))}, ${kept(f)[0].sets} sets of each.`}</T></Box>
      </Scroll>
      <Foot><Button id="heard-next" label="That’s right" onPress={() => f.go(f.s.health === 'clear' || f.s.health === 'seen' ? 'member' : 'health')} /></Foot>
    </Screen>
  );
}
const QUESTIONS = [['What do I keep if I say no?', 'The first week of this plan, any single workout, and everything you write down. They stay free.'], ['What if I stop later?', 'You keep membership until the time you paid for ends. Your plan and your notes stay yours after that.'], ['Will I be reminded before I pay?', 'Yes, on January 10, two days before the first charge. One message, no others.'], ['Does it work for my age?', 'It starts from what you told us, not from an age. What it can’t do is promise a result.']] as const;
function Member({ f }: { f: Flow<X> }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <Screen>
      <Bar onBack={f.canBack ? f.back : undefined} />
      <Scroll px={24}>
        <T kind="title" accessibilityRole="header">What it costs, said plainly.</T>
        <Box mt={10} mb={14}><T>The first week is free and yours. To let the plan go on and change with you, membership is a yearly or a monthly price, after fourteen free days.</T></Box>
        <TermPick f={f} />
        <Box mt={12}>{QUESTIONS.map(([q, a], i) => <Box key={q}><Say id={`ask-${i}`} label={q} after={open === i ? 'chevron-up' : 'chevron-down'} onPress={() => setOpen(open === i ? null : i)} />{open === i ? <Rise><Box pb={10}><T>{a}</T></Box></Rise> : null}</Box>)}</Box>
      </Scroll>
      <OfferDock f={f} onDone={() => f.go('home', { tab: 'today' })} />
    </Screen>
  );
}
function Today({ f }: { f: Flow<X> }) {
  const plan = kept(f), a = settle(f.s.a), next = WEEK[a.days][1];
  return (
    <Box fill={1}>
      <Scroll px={24}>
        <Box pt={12} g={14}><T ink="soft">{TODAY}</T>
          <T kind="title" accessibilityRole="header">{f.s.done ? `You did the first one. ${next ? `The next is on ${next}.` : ''}` : `Today is ${plan[0].name.toLowerCase()}, then ${listed(plan.slice(1).map((m) => m.name.toLowerCase()))}.`}</T>
          <T>{`About ${a.minutes} minutes. ${plan[0].cue}, and stop two or three before it gets hard.`}</T>
          {f.s.a.care?.length ? <T ink="soft">It still remembers what aches, and works around it.</T> : null}</Box>
        <Box mt={16}>{plan.map((m) => <Tap key={m.slot} id={`today-${m.slot}`} onPress={() => f.put({ tab: 'plan' })} row ends g={12}><T kind="name">{m.name}</T><T tab ink="soft">{dose(m)}</T></Tap>)}</Box>
      </Scroll>
      <Box px={20} g={4} pb={6}><StartButton f={f} /><Box row ends wrap><MemberLine f={f} /><Say id="say-again" icon="mic" label="Tell it more" onPress={() => f.go('open', { x: { typing: false } })} /></Box></Box>
    </Box>
  );
}
