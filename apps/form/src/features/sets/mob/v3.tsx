// 3. A free week, one question a day. There is no setup: Form opens on Today with everything unlocked. Each day has one
// question, asked where its answer matters, and membership is asked on day six as an account of what was used.
import { useState } from 'react';
import { Closed, HealthAsk, Home, kept, OfferDock, SeeSomeone, StartButton, TermPick, TopicChips } from './common';
import { dose, listed, matters, NOTHING, settle, useFlow, WEEK, type Answers, type Flow, type Topic } from './flow';
import { Box, Button, Changed, Chip, Chips, Figure, Glyph, Rise, Say, Scroll, Side, T, Tap, useTheme } from './kit';
import type { VersionProps } from './SetMob';

type X = { day: number; seen: number; sore: 'fine' | 'bit' | null; moved: boolean };
const X0: X = { day: 1, seen: 1, sore: null, moved: false };
const FIRST: Answers = { ...NOTHING, minutes: 10 };
/** How many of the week's questions were answered. Ten minutes was Form's own start, not an answer. */
const answered = (a: Answers) => [a.place, a.level, a.days, a.care].filter((x) => x !== null).length + (a.minutes !== FIRST.minutes ? 1 : 0);
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five'] as const;
const MID: Answers = { ...FIRST, place: 'weights', level: 'some', minutes: 20, days: 3 };
const NAMED = {
  sore: { at: 'home', health: 'clear' as const, done: 1, a: FIRST, x: { day: 2, seen: 2 } }, missed: { at: 'home', health: 'clear' as const, done: 1, a: MID, x: { day: 5, seen: 5 } }, health: { at: 'health', a: FIRST, trail: ['home'] },
  stop: { at: 'stop', a: FIRST, health: 'stop' as const, signs: [2], trail: ['home'] }, member: { at: 'home', health: 'clear' as const, done: 3, a: MID, x: { day: 6, seen: 6 } }, after: { at: 'home', member: 'free' as const, health: 'clear' as const, done: 3, a: MID, x: { day: 8, seen: 8 } },
  back: { at: 'home', health: 'clear' as const, done: 2, a: MID, resumed: true, x: { day: 4, seen: 4 } }, today: { at: 'home', member: 'trial' as const, health: 'clear' as const, done: 3, a: MID, x: { day: 8, seen: 8 } },
};
const DAY = ['Tue 29', 'Wed 30', 'Thu 31', 'Fri 1', 'Sat 2', 'Sun 3', 'Mon 4', 'Tue 5'];

export function V3({ state }: VersionProps) {
  const f = useFlow<X>(3, 'home', X0, NAMED, state, FIRST), { s } = f;
  if (s.closed) return <Closed f={f} />;
  if (s.at === 'health') return <HealthAsk f={f} title="Before the first one" later={false} onClear={() => f.go('home', { working: true })} onStop={() => f.go('stop')} />;
  if (s.at === 'stop') return <SeeSomeone f={f} onSeen={() => f.go('home')} onLook={() => f.go('home')} />;
  if (s.at === 'member') return <Home f={{ ...f, s: { ...s, x: { ...s.x, day: 6 } } }}><Week f={{ ...f, s: { ...s, x: { ...s.x, day: 6 } } }} /></Home>;
  return <Home f={f} coach={['I missed a day', 'Why these movements?']}><Week f={f} /></Home>;
}

function Week({ f }: { f: Flow<X> }) {
  const { day, seen } = f.s.x, tile = Math.round(72 * Math.min(useTheme().scale, 1.7)), to = (n: number) => f.go('home', { x: { day: n, seen: Math.max(seen, n) }, done: Math.max(f.s.done, n > 1 ? 1 : 0) });
  return (
    <Box fill={1}>
      <Box px={20} pt={6} pb={8} g={6}>
        <Box row ends g={8}><T kind="small" ink="soft">{day > 7 ? (f.s.member === 'trial' ? 'Member, first charge January 12' : 'The free part') : 'Everything is open this week. No card needed.'}</T></Box>
        <Side g={6} label="The days of your free week" to={(day - 2) * (tile + 6)}>{DAY.map((d, i) => { const n = i + 1, on = n === day; return <Tap key={d} id={`day-${n}`} role="tab" on={on} label={`Day ${n}, ${d}`} onPress={() => to(n)} mid wide={tile} tall={52} r={16} bg={on ? 'ink' : n <= seen ? 'tint' : undefined}><T kind="small" ink={on ? 'paper' : 'soft'}>{n > 7 ? 'After' : `Day ${n}`}</T><T kind="small" strong ink={on ? 'paper' : 'ink'}>{d}</T></Tap>; })}</Side>
      </Box>
      <Rise key={day} fill={1}><Day f={f} to={to} /></Rise>
    </Box>
  );
}
/** The one question of the day. Once answered it says what it did, with Undo. */
function Ask({ f, topic, ask }: { f: Flow<X>; topic: Topic; ask: string }) {
  return <Box bg="tint" r={22} p={16} g={10}><T strong>{ask}</T><TopicChips f={f} topic={topic} bare />{f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : <T kind="small" ink="soft">Today’s one question. Leave it if you like.</T>}</Box>;
}
function Start({ f, label }: { f: Flow<X>; label: string }) {
  if (f.s.health === 'unasked') return <Button id="start-workout" label={label} onPress={() => f.go('health')} />;
  return <StartButton f={f} label={label} />;
}
function Moves({ f, n = 8 }: { f: Flow<X>; n?: number }) {
  return <Box>{kept(f).slice(0, n).map((m) => <Tap key={m.slot} id={`go-${m.slot}`} onPress={() => f.put({ tab: 'plan' })} row ends g={12}><Box shrink fill={1}><T kind="name">{m.name}</T></Box><T ink="soft" tab>{dose(m)}</T></Tap>)}</Box>;
}
function Day({ f, to }: { f: Flow<X>; to: (n: number) => void }) {
  const { day, sore, moved } = f.s.x, a = settle(f.s.a), done = f.s.done, told = answered(f.s.a), [used, setUsed] = useState(false), place = matters(f.s.a, 'place');
  const title = (t: string, body: string) => <Box g={4} mb={12}><T kind="title" accessibilityRole="header">{t}</T><T>{body}</T></Box>;
  if (day === 1) return (
    <Box fill={1}>
      <Box px={20}>{title(done ? 'That was your first.' : 'Ten minutes to begin.', done ? 'Come back tomorrow, or don’t. The week stays open.' : 'Three movements you half know already. Look around first if you like.')}</Box>
      <Figure move="chair-stand" name="Chair stand" fill={1} once />
      <Box px={20} g={10} pb={6}><Start f={f} label={done ? 'Do it again' : 'Start the ten minutes'} /><Ask f={f} topic="level" ask="Have you done this kind of thing before?" /></Box>
    </Box>
  );
  if (day === 2) return (
    <Scroll>
      {title('A day off.', 'Rest days are part of it. There is nothing to do.')}
      <Box bg="tint" r={22} p={16} g={10}><T strong>How do you feel after yesterday?</T>
        <Chips label="After yesterday"><Chip id="sore-fine" bare label="Fine" on={sore === 'fine'} onPress={() => { f.answer({ level: a.level === 'new' ? 'some' : 'regular' }); f.put({ x: { sore: 'fine' } }); }} /><Chip id="sore-bit" bare label="A bit sore" on={sore === 'bit'} onPress={() => { if (sore === 'fine') f.undo(); f.put({ x: { sore: 'bit' }, note: null, before: null }); }} /><Chip id="sore-hurt" bare label="Something hurts" on={false} onPress={() => f.go('stop', { signs: [4], health: 'stop' })} /></Chips>
        {sore ? <Rise><T>{sore === 'fine' ? 'Then tomorrow asks a little more.' : 'That is common after something new. Tomorrow stays as light as today was.'}</T></Rise> : null}{f.s.note && sore === 'fine' ? <Changed text={f.s.note} onUndo={f.undo} /> : null}</Box>
      <Box mt={16}><T kind="head">Tomorrow</T><Moves f={f} /></Box>
    </Scroll>
  );
  if (day === 3) return <Scroll>{title('Second time.', 'You know these now. Same order, no rush.')}<Moves f={f} /><Box mt={12} mb={16}><Start f={f} label="Start this workout" /></Box>{place ? <Ask f={f} topic="place" ask="Where are you today?" /> : <Ask f={f} topic="minutes" ask="Were ten minutes about right?" />}</Scroll>;
  if (day === 4) return (
    <Scroll>{f.s.resumed ? <Box mb={8}><T kind="small" ink="soft">Welcome back. You are on day 4 and nothing was lost.</T></Box> : null}{title('Your own rhythm.', `${done > 1 ? 'You have moved twice.' : 'You have made a start.'} Which days could it be from next week?`)}<Ask f={f} topic="days" ask="How many days would you keep up?" />
      <Box mt={16} g={4}><T kind="head">{listed(WEEK[a.days])}</T><T ink="soft">Days can be moved at any time in Plan.</T></Box></Scroll>
  );
  if (day === 5 && done > 1) return (
    <Scroll>{title('The third time.', 'Saturday, or whichever day suits. Same order as before.')}<Moves f={f} /><Box mt={12} mb={16}><Start f={f} label="Start this workout" /></Box><Ask f={f} topic="care" ask="Did anything need care this week?" /></Scroll>
  );
  if (day === 5) return (
    <Scroll>{title('Thursday didn’t happen.', 'That is normal. It simply waits, nothing is lost and nothing doubles up.')}
      <Box bg="calm" r={22} p={16} g={8}><T strong>{moved ? 'Moved to Sunday.' : 'Do it today, or tomorrow?'}</T><Box row wrap g={16}>{moved ? <Say id="unmove" icon="undo-2" label="Undo" onPress={() => f.put({ x: { moved: false } })} /> : <><Say id="move-it" label="Tomorrow" onPress={() => f.put({ x: { moved: true } })} /><Say id="skip-it" label="Skip it this week" ink="ink" onPress={() => to(6)} /></>}</Box></Box>
      <Box mt={16}><Moves f={f} /></Box>{moved ? null : <Box mt={12}><Start f={f} label="Do it today" /></Box>}
      <Box mt={16}><Ask f={f} topic="care" ask="Did anything need care this week?" /></Box></Scroll>
  );
  if (day === 6 || (day === 8 && f.s.member === 'none')) return (
    <Box fill={1}>
      <Scroll>{title('Your week, honestly.', 'What you used, and what happens to each part when the free week ends tomorrow.')}
        {[[done === 1 ? '1 workout' : `${done} workouts`, 'Yours to keep and repeat', true], [told ? `A plan from your ${told === 1 ? 'one answer' : `${COUNT[told]} answers`}` : 'A plan, still our first guess', 'New weeks need membership', false], ['The person who shows each movement', 'Needs membership', false], ['Your notes and log', 'Free, always', true]].map(([what, then, free]) => <Box key={String(what)} row g={12} tall={54} items="flex-start" py={6}><Box pt={2}><Glyph name={free ? 'check' : 'lock'} ink={free ? 'accent' : 'soft'} small /></Box><Box shrink fill={1}><T kind="name">{String(what)}</T><T kind="small" ink="soft">{String(then)}</T></Box></Box>)}
        <Box mt={10}><TermPick f={f} /></Box>
      </Scroll>
      <OfferDock f={f} yes="Go on, 14 more days free" no="Stay with the free part" onDone={() => f.go('home', { x: { day: 8, seen: 8 }, tab: 'today' })} />
    </Box>
  );
  if (day === 7) return <Scroll>{title('Last open day.', f.s.member === 'none' ? 'Nothing is charged by itself. If you do nothing, the free part stays.' : 'Your choice is made. Nothing else to do today.')}<T kind="head">Next week, from what we learned</T><Box mb={12}><Moves f={f} /></Box>{f.s.a.place === null && place ? <Box mb={12}><Ask f={f} topic="place" ask="Where will next week be?" /></Box> : f.s.a.place !== null ? <Box mb={12}><Ask f={f} topic="minutes" ask="How long could it be?" /></Box> : null}{f.s.member === 'none' ? <Button quiet id="to-member" label="Decide now" onPress={() => to(6)} /> : null}</Scroll>;
  const trial = f.s.member === 'trial';
  return (
    <Scroll>{title(trial ? 'Week two.' : 'Still here for you.', trial ? `${listed(WEEK[a.days])}, ${told ? `built from your ${told === 1 ? 'one answer' : `${COUNT[told]} answers`}` : 'still our first guess'}.` : 'The workouts you did, your log and any single workout stay free.')}
      <Moves f={f} /><Box mt={12} g={4}><Start f={f} label="Start this workout" />{trial ? null : <Say id="used-toggle" plain ink="soft" label="What membership would add" after={used ? 'chevron-up' : 'chevron-down'} onPress={() => setUsed(!used)} />}{used ? <Rise><Box g={8}><T>New weeks that follow how your sets went, Coach, and the person who shows each movement.</T><Say id="again-member" label="See the prices" onPress={() => f.go('home', { member: 'none', x: { day: 6 } })} /></Box></Rise> : null}</Box>
    </Scroll>
  );
}
