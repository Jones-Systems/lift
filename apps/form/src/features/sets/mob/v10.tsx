// 10. Today only. No plan and no setup: say how long you have, and the workout stands there as a timetable that ends on time.
// A plan is offered later, once the person's own days show a pattern, and refusing it is a complete way to use Form.
import { useMemo, useState } from 'react';
import { Closed, HaveAccount, HealthAsk, Home, OfferDock, SeeSomeone, StartButton, TermPick, useSheet } from './common';
import { dose, listed, NOTHING, planOf, SLOT_WORDS, useFlow, type Answers, type Area, type Flow, type Move, type Place } from './flow';
import { Bar, Box, Button, Changed, Chip, Chips, Figure, Glyph, Marked, Rise, Say, Screen, Scroll, T, Tap, useRoomy, useTheme } from './kit';
import { layout } from './tokens';
import type { VersionProps } from './SetMob';

type Body = 'fresh' | 'usual' | 'tired';
type X = { day: 0 | 1 | 2 | 3; minutes: number; place: Place; body: Body; area: Area | null; off: boolean; plan: boolean; asked: boolean };
const X0: X = { day: 0, minutes: 20, place: 'home', body: 'usual', area: null, off: false, plan: false, asked: false };
const DAYS = [['Tuesday', 'December 29'], ['Thursday', 'December 31'], ['Saturday', 'January 2'], ['Tuesday', 'January 5']] as const;
const LEN = [5, 10, 20, 35, 50] as const, START = 8 * 60 + 10;
const NAMED = {
  five: { at: 'home', x: { minutes: 5 } }, tired: { at: 'home', x: { body: 'tired' as const, minutes: 20 } }, health: { at: 'health', trail: ['home'] }, stop: { at: 'stop', health: 'stop' as const, signs: [1], trail: ['home'] }, off: { at: 'home', x: { off: true } },
  pattern: { at: 'home', health: 'clear' as const, done: 3, x: { day: 3 as const } }, member: { at: 'member', health: 'clear' as const, done: 3, x: { day: 3 as const, plan: true }, trail: ['home'] }, back: { at: 'home', health: 'clear' as const, done: 1, resumed: true, x: { day: 1 as const } },
  today: { at: 'home', health: 'clear' as const, member: 'free' as const, done: 3, x: { day: 3 as const, asked: true } }, planned: { at: 'home', health: 'clear' as const, member: 'trial' as const, done: 3, x: { day: 3 as const, plan: true, asked: true } },
};
const clock = (min: number) => { const m = START + min; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
/** Fits movements into the minutes there are: about two minutes a set, a short warm up, and nothing that runs over. */
export function fit(minutes: number, place: Place, body: Body, area: Area | null): { moves: Move[]; warm: number; each: number[] } {
  const a: Answers = { ...NOTHING, place, level: body === 'tired' ? 'new' : body === 'fresh' && place !== 'home' ? 'regular' : 'some', minutes: 45, care: area ? [area] : [] }, warm = minutes <= 5 ? 1 : minutes <= 20 ? 2 : 4;
  const all = planOf(a), n = minutes <= 5 ? 1 : minutes <= 10 ? 2 : minutes <= 20 ? 4 : minutes <= 35 ? 6 : 8, moves = all.slice(0, n).map((m) => ({ ...m, sets: body === 'tired' || minutes < 35 ? 2 : 3 })), room = minutes - warm, base = Math.floor(room / n), over = room - base * n;
  return { moves, warm, each: moves.map((_, i) => base + (i < over ? 1 : 0)) };
}

function dayFocus(moves: readonly Move[], day: number) {
  const start = day % moves.length;
  const focus = moves.slice(start, start + 2).map((m) => SLOT_WORDS[m.slot].toLowerCase());
  return listed(focus).replace(/^./, (c) => c.toUpperCase());
}

export function V10({ state }: VersionProps) {
  const roomy = useRoomy(), raw = useFlow<X>(10, 'home', X0, NAMED, state), { x } = raw.s, made = useMemo(() => fit(x.minutes, x.place, x.body, x.area), [x.minutes, x.place, x.body, x.area]);
  const f: Flow<X> = { ...raw, s: { ...raw.s, own: made.moves, a: { ...raw.s.a, place: x.place, minutes: x.minutes <= 10 ? 10 : x.minutes <= 20 ? 20 : x.minutes <= 35 ? 30 : 45, days: 3, level: 'some', care: x.area ? [x.area] : [] } } }, { s } = f;
  if (s.closed) return <Closed f={f} />;
  switch (s.at) {
    case 'health': return <HealthAsk f={f} title="Once, before the first one" later={false} onClear={() => f.go('home', { working: true })} onStop={() => f.go('stop')} />;
    case 'stop': return <SeeSomeone f={f} onSeen={() => f.go('home')} onLook={() => f.go('home')} />;
    case 'member': return (
      <Screen>
        <Bar onBack={f.canBack ? f.back : undefined} />
        <Scroll>
          <T kind="title" accessibilityRole="header">{x.plan ? 'Your own three days, as a plan.' : 'What membership adds.'}</T>
          <Box mt={12} g={6}>{DAYS.slice(0, 3).map(([d], i) => <Box key={d} row={!roomy} g={roomy ? 2 : 12} tall={40}><Box row g={12}><Box wide={roomy ? undefined : 96}><T strong>{d}</T></Box><Box wide={roomy ? undefined : 56}><T tab ink="soft">{clock(0)}</T></Box></Box><Box shrink fill={roomy ? undefined : 1}><T>{dayFocus(made.moves, i)}{i === 2 ? ', a little more' : ''}</T></Box></Box>)}</Box>
          <Box mt={10} mb={16}><T>Each day picks up where the last one stopped, so you don’t repeat yourself and nothing is left out. Today only stays free, for as long as you like.</T></Box>
          <TermPick f={f} />
        </Scroll>
        <OfferDock f={f} yes="Make it a plan, 14 days free" no="Stay with today only" onDone={(m) => f.go('home', { tab: 'today', x: { plan: m === 'trial', asked: true } })} />
      </Screen>
    );
    default: return <Home f={f} coach={['I’m short on time', 'Something hurts']}><Board f={f} made={made} /></Home>;
  }
}

function Board({ f, made }: { f: Flow<X>; made: ReturnType<typeof fit> }) {
  const { x } = f.s, { round: r } = useTheme(), open = useSheet(), [look, setLook] = useState<string | null>(null), [day, date] = DAYS[x.day], doneToday = f.s.done > x.day, i = LEN.indexOf(x.minutes as (typeof LEN)[number]);
  const set = (patch: Partial<X>) => f.put({ x: { off: false, ...patch } });
  let t = made.warm;
  const rows = made.moves.map((m, n) => { const at = t; t += made.each[n]; return { m, at, long: made.each[n] }; });
  const hurts = () => open({ title: 'What hurts?', body: (close) => <Box g={10} pb={8}><T>If it is new, severe or getting worse, don’t train it today.</T><Chips label="What hurts">{([['knees', 'Knees'], ['back', 'Lower back'], ['shoulders', 'Shoulders']] as const).map(([id, w]) => <Chip key={id} id={`hurt-${id}`} label={`${w}, an old one`} on={x.area === id} onPress={() => { close(); set({ area: id }); }} />)}</Chips><Button quiet id="hurt-new" label="It’s new, severe or getting worse" onPress={() => { close(); f.go('stop', { signs: [4], health: 'stop' }); }} /></Box> });
  if (x.off) return <Box fill={1}><Box fill={1} /><Box px={20} g={8}><T kind="title" accessibilityRole="header">Nothing today.</T><T>That’s an answer too. Form won’t count it, and tomorrow starts fresh.</T></Box><Box fill={1} /><Box px={20} g={4} pb={6}><Button quiet id="on-again" label="I have five minutes after all" onPress={() => set({ minutes: 5 })} />{x.day < 3 ? <Say id="next-day" mid label={`Look ahead to ${DAYS[x.day + 1][0]}`} onPress={() => f.put({ x: { off: false, day: (x.day + 1) as X['day'], area: null, body: 'usual' } })} /> : null}</Box></Box>;
  const pattern = x.day === 3 && f.s.done >= 3 && !x.asked;
  return (
    <Box fill={1}>
      <Scroll>
        <Box row ends pt={6}><T ink="soft">{`${day}, ${date}`}</T>{f.s.done ? <T kind="small" strong tab>{`${f.s.done} done`}</T> : null}</Box>
        {f.s.resumed ? <T kind="small" ink="soft">Set the way you had it last time.</T> : null}
        {doneToday ? (
          <Rise><Box g={6} mt={6}><T kind="title" accessibilityRole="header">Done for today.</T><T>{x.day < 2 ? 'Nothing is planned. Come back when you have a few minutes.' : 'That is three. Form has noticed something, and will tell you next time.'}</T>{x.day < 3 ? <Say id="next-day" label={`Look ahead to ${DAYS[x.day + 1][0]}`} after="chevron-right" onPress={() => f.put({ x: { day: (x.day + 1) as X['day'], area: null, body: 'usual' } })} /> : null}</Box></Rise>
        ) : (
          <>
            {pattern ? <Rise><Box bg="calm" r={r.panel} p={16} mt={8} g={8}><T kind="head">{`Three times now: ${x.place === 'gym' ? 'at the gym' : 'at home'}, around ${clock(0)}, ${x.minutes} minutes.`}</T><T>Do you want that to become a plan?</T><Box row g={10}><Box fill={1}><Button id="pattern-yes" label="See the plan" onPress={() => f.go('member', { x: { plan: true } })} /></Box><Box fill={1}><Button id="pattern-no" bare label="No, today only" onPress={() => f.put({ member: 'free', x: { asked: true } })} /></Box></Box></Box></Rise> : null}
            <Box row ends mt={pattern ? 12 : 4} items="flex-end"><Box row base g={8} live><T kind="figure" tab accessibilityRole="header">{x.minutes}</T><T kind="head">minutes</T></Box>
              <Box row g={6}><Tap id="shorter" label="Shorter" off={i <= 0} dim={i <= 0 ? 0.4 : undefined} onPress={() => set({ minutes: LEN[i - 1] })} mid wide={52} tall={52} r={26} bg="tint" down="tintDown"><Glyph name="minus" /></Tap><Tap id="longer" label="Longer" off={i >= LEN.length - 1} dim={i >= LEN.length - 1 ? 0.4 : undefined} onPress={() => set({ minutes: LEN[i + 1] })} mid wide={52} tall={52} r={26} bg="tint" down="tintDown"><Glyph name="plus" /></Tap></Box></Box>
            <Box mt={6} g={6}><Chips label="Where" g={6}>{([['home', 'Home'], ['weights', 'Dumbbells'], ['gym', 'Gym']] as const).map(([id, w]) => <Chip key={id} id={`where-${id}`} label={w} on={x.place === id} onPress={() => set({ place: id })} />)}</Chips>
              <Chips label="How you feel" g={6}>{([['fresh', 'Fresh'], ['usual', 'As usual'], ['tired', 'Tired']] as const).map(([id, w]) => <Chip key={id} id={`feel-${id}`} label={w} on={x.body === id} onPress={() => set({ body: id })} />)}<Chip id="feel-hurts" label="Something hurts" on={!!x.area} onPress={hurts} /></Chips></Box>
            {x.area ? <Changed text={`Easy on your ${x.area === 'back' ? 'lower back' : x.area} today.`} onUndo={() => set({ area: null })} /> : null}
            <Box mt={14}>
              <Row at={clock(0)} name="Warm up" more="March, circle your arms" long={made.warm} />
              {rows.map(({ m, at, long }) => <Marked key={m.slot} mark={m.name + long}><Tap id={`row-${m.slot}`} open={look === m.slot} label={`${clock(at)}, ${m.name}, ${dose(m)}`} onPress={() => setLook(look === m.slot ? null : m.slot)}><Row at={clock(at)} name={m.name} more={dose(m)} long={long} strong /></Tap>{look === m.slot ? <Rise><Box bg="tint" r={16} p={14} mb={8} ml={72} g={4}>{m.file ? <Figure move={m.file} name={m.name} on="tint" tall={180} once /> : null}<T strong>{m.cue}.</T><T kind="small" ink="soft">{m.why}</T></Box></Rise> : null}</Marked>)}
              <Row at={clock(x.minutes)} name="Finished" more="" long={0} />
            </Box>
          </>
        )}
      </Scroll>
      <Box px={20} g={2} pb={6}>{doneToday ? null : f.s.health === 'unasked' ? <Button id="start-workout" label={`Start, done by ${clock(x.minutes)}`} onPress={() => f.go('health')} /> : <StartButton f={f} label={`Start, done by ${clock(x.minutes)}`} />}
        <Box row mid wrap g={16}>{doneToday ? null : <Say id="off" plain ink="soft" label="Nothing today" onPress={() => f.put({ x: { off: true } })} />}{f.s.done === 0 && f.s.member === 'none' ? <HaveAccount f={f} /> : <Say id="member-line" plain ink="soft" label={f.s.member === 'trial' ? 'Plan on, free until January 12' : 'Free, today only'} after="chevron-right" onPress={() => f.go('member')} />}</Box></Box>
    </Box>
  );
}
/** One stop on the timetable. Its height follows its minutes, so a short day looks short. */
function Row({ at, name, more, long, strong }: { at: string; name: string; more: string; long: number; strong?: boolean }) {
  const roomy = useRoomy();
  return <Box row g={12} items="stretch" tall={long ? Math.max(38, 26 + long * 4) : 30}><Box wide={roomy ? layout.timeColumn : 52}><T tab strong ink="soft">{at}</T></Box><Box wide={6} r={3} bg={strong ? 'accent' : 'line'} mb={4} /><Box fill={1} shrink row={!roomy} ends g={roomy ? 0 : 8} items="flex-start"><Box shrink><T kind={strong ? 'name' : 'body'}>{name}</T></Box>{more ? <T tab ink="soft">{more}</T> : null}</Box></Box>;
}
