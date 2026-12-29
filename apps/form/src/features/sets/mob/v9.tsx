// 9. Pick the time first. Before anything about the person, Form asks when. A time in their own week is held, the workout is made
// to fit it, and everything else can wait until just before. Membership is asked after the first time was kept: a standing time.
import { useEffect, useState } from 'react';
import { Closed, HaveAccount, HealthAsk, Home, kept, MemberLine, OfferDock, PlanLine, SeeSomeone, StartButton, TermPick, TopicChips, TOPIC_ASK, useSheet } from './common';
import { movesOf, NOTHING, said, settle, useFlow, type Answers, type Flow, type Minutes, type Place, type Topic } from './flow';
import { Bar, Box, Button, Changed, Figure, Foot, Glyph, Rise, Say, Screen, Scroll, Side, T, Tap, useTheme } from './kit';
import type { VersionProps } from './SetMob';

/** The sample week starts on Tuesday 29 December 2026, a little after eight in the morning. */
const DAYS = [['Tue', 'December 29'], ['Wed', 'December 30'], ['Thu', 'December 31'], ['Fri', 'January 1'], ['Sat', 'January 2'], ['Sun', 'January 3'], ['Mon', 'January 4']] as const;
const LONG: Record<string, string> = { Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday', Mon: 'Monday' };
const PARTS: readonly { name: string; times: readonly number[] }[] = [{ name: 'Morning', times: [390, 420, 450, 540] }, { name: 'Midday', times: [660, 720, 780, 900] }, { name: 'Evening', times: [1020, 1080, 1140, 1200] }];
const NOW = 490;
export const clock = (min: number) => `${((Math.floor(min / 60) + 11) % 12) + 1}:${String(min % 60).padStart(2, '0')}`;
const half = (min: number) => (min < 720 ? 'am' : 'pm');
/** "7:30 to 7:50 pm": the end follows the minutes, so the promise is how long it takes. */
export const span = (from: number, minutes: number) => `${clock(from)}${half(from) === half(from + minutes) ? '' : ` ${half(from)}`} to ${clock(from + minutes)} ${half(from + minutes)}`;
/** The same weekday, some weeks on, from the sample's own calendar. */
const onDate = (day: number, weeks: number) => { const d = new Date(Date.UTC(2026, 11, 29 + day + weeks * 7)); return `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d.getUTCMonth()]} ${d.getUTCDate()}`; };

type Stage = 'before' | 'time' | 'missed' | 'kept';
type X = { day: number; time: number | null; stage: Stage; week: number; /** Workouts done when this time began, so finishing it is noticed. */ did: number; remind: boolean; moved: string | null; was: { day: number; time: number | null; stage: Stage } | null };
const X0: X = { day: 2, time: null, stage: 'before', week: 0, did: 0, remind: true, moved: null, was: null };
const HELD = { day: 2, time: 450 }, A: Answers = { ...NOTHING, minutes: 20 }, READY: Answers = { ...A, place: 'home', level: 'some' };
const NAMED = {
  held: { at: 'held', a: A, x: HELD, trail: ['when'] }, before: { at: 'home', a: READY, health: 'clear' as const, x: HELD }, time: { at: 'home', a: READY, health: 'clear' as const, x: { ...HELD, stage: 'time' as const } }, missed: { at: 'home', a: READY, health: 'clear' as const, x: { ...HELD, stage: 'missed' as const } },
  health: { at: 'health', a: READY, x: HELD, trail: ['held'] }, stop: { at: 'stop', health: 'stop' as const, signs: [3], a: READY, x: HELD, trail: ['held'] }, after: { at: 'home', a: READY, health: 'clear' as const, done: 1, x: { ...HELD, stage: 'kept' as const } }, member: { at: 'member', a: READY, health: 'clear' as const, done: 1, x: { ...HELD, stage: 'kept' as const }, trail: ['home'] },
  back: { at: 'held', resumed: true, a: { ...A, place: 'home' as const }, x: HELD }, today: { at: 'home', member: 'trial' as const, a: READY, health: 'clear' as const, done: 1, x: { ...HELD, week: 1 } }, free: { at: 'home', member: 'free' as const, a: READY, health: 'clear' as const, done: 1, x: { ...HELD, week: 1, time: null } },
};
const dayOf = (x: X) => LONG[DAYS[x.day][0]];
const whenOf = (f: Flow<X>) => (f.s.x.time === null ? 'No time yet' : `${dayOf(f.s.x)}, ${span(f.s.x.time, settle(f.s.a).minutes)}`);

export function V9({ state }: VersionProps) {
  const f = useFlow<X>(9, 'when', X0, NAMED, state), { s, put } = f, { stage, did, week, time } = s.x, over = stage === 'time' && s.done > did;
  // A workout that ends is a kept time. The first one leads to the question of a standing time, later ones to the next date.
  useEffect(() => { if (over) put({ x: s.member === 'none' ? { stage: 'kept' } : { stage: 'before', week: week + 1, time: s.member === 'trial' ? time : null, moved: null, was: null } }); }, [over, put, s.member, week, time]);
  if (s.closed) return <Closed f={f} />;
  switch (s.at) {
    case 'held': return <Held f={f} />;
    case 'health': return <HealthAsk f={f} title="Before you move" onClear={() => (s.x.stage === 'time' ? f.go('home', { working: true }) : f.back())} onStop={() => f.go('stop')} />;
    case 'stop': return <SeeSomeone f={f} onSeen={() => f.go(s.x.stage === 'time' ? 'home' : 'held')} onLook={() => f.go('home')} />;
    case 'member': return <Standing f={f} />;
    case 'home': return <Home f={f} coach={['Can I move it?', 'I only have ten minutes']} when={whenOf(f)} planTop={<Box mt={4}><Say id="plan-move" icon="calendar-days" label="Change the time" onPress={() => f.go('when')} /></Box>}><Today f={f} /></Home>;
    default: return <When f={f} />;
  }
}

/** Twelve times on the chosen day. The length moves the end of each, never the choice. */
function When({ f }: { f: Flow<X> }) {
  const { x } = f.s, { round: r, scale } = useTheme(), a = settle(f.s.a), first = f.s.done === 0 && f.s.member === 'none', tile = Math.round(66 * Math.min(scale, 1.6)), left = x.day === 0 && !x.week ? NOW : 0;
  const now = () => f.go('home', { a: { ...f.s.a, minutes: a.minutes }, x: { day: 0, week: 0, time: NOW, stage: 'time', did: f.s.done, moved: null } });
  return (
    <Screen>
      {f.canBack ? <Bar onBack={f.back} /> : <Box tall={14} />}
      <Scroll>
        <T kind="title" accessibilityRole="header">{first ? 'When could you spare twenty minutes?'.replace('twenty', a.minutes === 10 ? 'ten' : a.minutes === 30 ? 'thirty' : a.minutes === 45 ? 'forty-five' : 'twenty') : 'When suits you?'}</T>
        <Box mt={4} mb={12}><T ink="soft">Pick a time and the workout is made to fit it.</T></Box>
        <Box row g={6} mb={14}>{([10, 20, 30, 45] as Minutes[]).map((n) => <Tap key={n} id={`len-${n}`} role="radio" on={a.minutes === n} label={`${n} minutes`} onPress={() => f.put({ a: { ...f.s.a, minutes: n } })} mid fill={1} r={r.chip} px={4} bg={a.minutes === n ? 'ink' : 'tint'}><T ink={a.minutes === n ? 'paper' : 'ink'} strong={a.minutes === n} maxFontSizeMultiplier={1.3} numberOfLines={1}>{`${n} min`}</T></Tap>)}</Box>
        <Side g={6} label="Days" to={(x.day - 3) * (tile + 6)}>{DAYS.map(([d, date], i) => <Tap key={d} id={`day-${i}`} role="tab" on={x.day === i} label={`${LONG[d]}, ${x.week ? onDate(i, x.week) : date}`} onPress={() => f.put({ x: { day: i, time: i === 0 && !x.week && x.time !== null && x.time < NOW ? null : x.time } })} mid wide={tile} tall={60} r={r.chip} bg={x.day === i ? 'calm' : undefined}><T kind="small" ink="soft">{i === 0 && !x.week ? 'Today' : d}</T><T kind="head" tab>{(x.week ? onDate(i, x.week) : date).split(' ')[1]}</T></Tap>)}</Side>
        {PARTS.map((p) => (
          <Box key={p.name} mt={14} g={6}><T kind="small" ink="soft">{p.name}</T>
            <Box row g={6}>{p.times.map((t) => { const gone = t < left, on = x.time === t && !gone; return <Tap key={t} id={`at-${t}`} role="radio" on={on} off={gone} dim={gone ? 0.35 : undefined} label={`${clock(t)} ${half(t)}${gone ? ', already past' : ''}`} onPress={() => f.put({ x: { time: t } })} mid fill={1} r={r.chip} px={2} ring={on ? 'accent' : 'line'} bg={on ? 'accent' : undefined}><T tab strong={on} ink={on ? 'onAccent' : 'ink'} maxFontSizeMultiplier={1.4} numberOfLines={1}>{clock(t)}</T></Tap>; })}</Box></Box>
        ))}
      </Scroll>
      <Foot>
        <Button id="keep-time" off={x.time === null} label={x.time === null ? 'Pick a time' : `Hold ${DAYS[x.day][0]}, ${span(x.time, a.minutes)}`} onPress={() => f.go(first ? 'held' : 'home', { a: { ...f.s.a, minutes: a.minutes }, x: { stage: 'before', moved: null, was: null } })} />
        <Box row mid wrap g={16}><Say id="now" label="Now is fine" onPress={now} />{first ? <HaveAccount f={f} /> : null}</Box>
      </Foot>
    </Screen>
  );
}

const THINGS: Record<Place, string> = { home: 'A chair and a clear bit of wall', weights: 'Your dumbbells and a chair', gym: 'Shoes and a water bottle' };
/** The time is held. What is left to say can be said now or just before, and each answer changes what to have ready. */
function Held({ f }: { f: Flow<X> }) {
  const { x } = f.s, { round: r } = useTheme(), sheet = useSheet(), a = settle(f.s.a), [topic, setTopic] = useState<Topic | null>(null), plan = kept(f), first = plan.find((m) => m.file) ?? plan[0];
  const cancel = () => f.go('when', { x: { time: null } });
  const row = (id: string, label: string, value: string, done: boolean, onPress: () => void, isOpen?: boolean) => <Tap id={id} open={isOpen} onPress={onPress} row ends g={12} tall={50}><Box row g={10} shrink><Glyph name={done ? 'check' : 'chevron-right'} ink={done ? 'accent' : 'soft'} small /><Box shrink><T kind="name">{label}</T></Box></Box><T ink="soft">{value}</T></Tap>;
  return (
    <Screen>
      <Bar onBack={f.canBack ? f.back : undefined} onLater={f.later} />
      <Scroll>
        {f.s.resumed ? <T kind="small" ink="soft">Your time is still held.</T> : null}
        <Box bg="calm" r={r.panel} p={18} g={2}><T ink="soft">{`${dayOf(x)}, ${DAYS[x.day][1]}`}</T><Box row base wrap g={8} label={span(x.time ?? 450, a.minutes)}><T kind="figure" tab>{clock(x.time ?? 450)}</T><T kind="head" tab>{`to ${clock((x.time ?? 450) + a.minutes)} ${half((x.time ?? 450) + a.minutes)}`}</T></Box><T>{`${plan.length} movements. Have ready: ${THINGS[a.place].charAt(0).toLowerCase()}${THINGS[a.place].slice(1)}.`}</T>
          <Box row wrap g={16} mt={4}><Say id="move" label="Move it" onPress={f.canBack ? f.back : () => f.go('when')} /><Say id="cancel" label="Let it go" ink="ink" onPress={cancel} /></Box></Box>
        <Box mt={16} mb={2}><T ink="soft">Now, or just before you start</T></Box>
        {(['place', 'level'] as const).map((t) => <Box key={t}>{row(`tell-${t}`, t === 'place' ? 'Where you’ll be' : 'How used to it you are', said(f.s.a, t) ?? '', f.s.a[t] !== null, () => setTopic(topic === t ? null : t), topic === t)}{topic === t ? <Rise><Box pb={10} g={8}><TopicChips f={f} topic={t} />{f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : <T kind="small" ink="soft">{TOPIC_ASK[t]}</T>}</Box></Rise> : null}</Box>)}
        {row('tell-health', 'One health question', f.s.health === 'clear' || f.s.health === 'seen' ? 'Answered' : '', f.s.health === 'clear' || f.s.health === 'seen', () => f.go('health'))}
        <Box mt={8} g={2}><T ink="soft">{`You’ll start with ${first.name.toLowerCase()}`}</T>{first.file ? <Figure key={first.file} move={first.file} name={first.name} tall={210} /> : null}</Box>
      </Scroll>
      <Foot>
        <Tap id="remind" role="checkbox" on={x.remind} label="Remind me ten minutes before" onPress={() => f.put({ x: { remind: !x.remind } })} row g={12}><Box mid wide={28} tall={28} r={9} bg={x.remind ? 'accent' : 'tint'}>{x.remind ? <Glyph name="check" ink="onAccent" small /> : null}</Box><Box shrink fill={1}><T>Remind me ten minutes before</T></Box></Tap>
        <Button id="held-done" label="That’s all for now" onPress={() => f.go('home')} />
        <Say id="calendar" mid label="Put it in my calendar" onPress={() => sheet({ title: 'Add to calendar', body: (close) => <Box g={12} pb={8}><T>{`${whenOf(f)}. Your phone’s own calendar opens here. This preview adds nothing.`}</T><Button id="calendar-ok" label="Done" onPress={close} /></Box> })} />
      </Foot>
    </Screen>
  );
}

/** What is next, and only that. The four moments are: before the time, at the time, after it passed, and after it was kept. */
function Today({ f }: { f: Flow<X> }) {
  const { x } = f.s, { round: r } = useTheme(), a = settle(f.s.a), plan = movesOf(f.s), [open, setOpen] = useState<string | null>(null), [moving, setMoving] = useState(false), member = f.s.member === 'trial', at = x.time ?? 450;
  const to = (stage: Stage) => f.put({ x: { stage, did: f.s.done, moved: null, was: null } });
  const shift = (said1: string, patch: Partial<X>) => { setMoving(false); f.put({ x: { ...patch, moved: said1, was: { day: x.day, time: x.time, stage: x.stage } } }); };
  const later: readonly [string, string, Partial<X>][] = [['In an hour', `Moved to ${clock(at + 60)} ${half(at + 60)}.`, { time: at + 60, stage: 'before' }], ['This evening', 'Moved to 7:00 pm.', { time: 1140, stage: 'before' }], ['Tomorrow, same time', `Moved to ${LONG[DAYS[(x.day + 1) % 7][0]]}.`, { day: (x.day + 1) % 7, week: x.week + (x.day === 6 ? 1 : 0), stage: 'before' }]];
  const undo = x.was ? () => f.put({ x: { ...x.was!, moved: null, was: null } }) : undefined;
  const list = <Box>{plan.map((m) => <PlanLine key={m.slot} f={f} m={m} open={open === m.slot} onOpen={() => setOpen(open === m.slot ? null : m.slot)} />)}</Box>;
  const choices = <Box g={2}>{later.map(([label, words, patch], i) => <Tap key={label} id={`later-${i}`} onPress={() => shift(words, patch)} row ends g={12} tall={50}><T kind="name">{label}</T><Glyph name="chevron-right" ink="soft" small /></Tap>)}<Tap id="later-pick" onPress={() => f.go('when')} row ends g={12} tall={50}><T kind="name" ink="accent">Pick another time</T><Glyph name="calendar-days" ink="accent" small /></Tap></Box>;
  if (x.stage === 'kept' && f.s.member === 'none') return (
    <Box fill={1}><Scroll><Box pt={8} g={8}><T ink="soft">{`${dayOf(x)}, ${DAYS[x.day][1]}`}</T><T kind="title" accessibilityRole="header">{`You kept ${dayOf(x)}.`}</T><T>{`${kept(f).length} movements, done. Would the same time next week work?`}</T></Box>
      <Box bg="calm" r={r.panel} p={18} mt={16} g={2}><T ink="soft">{onDate(x.day, 1)}</T><T kind="figure" tab>{clock(at)}</T><T>{`Every ${dayOf(x)}, until you say otherwise.`}</T></Box></Scroll>
      <Box px={20} g={4} pb={6}><Button id="standing" label={`Yes, every ${dayOf(x)}`} onPress={() => f.go('member')} /><Say id="one-off" mid label="I’d rather book one at a time" onPress={() => f.go('when', { member: 'free', x: { week: 1, time: null, stage: 'before' } })} /></Box></Box>
  );
  if (x.time === null) return (
    <Box fill={1}><Box fill={1} /><Box px={20} g={8}><T kind="title" accessibilityRole="header">No time held.</T><T>Nothing is late and nothing is waiting. Pick the next one when you know.</T></Box><Box fill={1} /><Box px={20} g={4} pb={6}><Button id="pick-next" label="Pick a time" onPress={() => f.go('when')} /><MemberLine f={f} /></Box></Box>
  );
  if (x.stage === 'missed') return (
    <Box fill={1}><Scroll><Box pt={8} mb={12} g={6}><T ink="soft">{`${dayOf(x)}, ${clock(at)} ${half(at)}`}</T><T kind="title" accessibilityRole="header">That time has passed.</T><T>It isn’t counted and nothing doubles up. The same workout moves to whenever you say.</T></Box>{choices}</Scroll>
      <Box px={20} g={4} pb={6}><Say id="let-go" mid ink="ink" label="Skip this one" onPress={() => shift('Skipped.', { time: null, stage: 'before' })} /></Box></Box>
  );
  const due = x.stage === 'time';
  return (
    <Box fill={1}>
      <Scroll>
        <Box pt={8} g={2}><T ink="soft">{due ? 'Now' : `${dayOf(x)}, ${x.week ? onDate(x.day, x.week) : DAYS[x.day][1]}`}</T><Box row base wrap g={8}><T kind="figure" tab accessibilityRole="header">{clock(at)}</T><T kind="head" tab>{`to ${clock(at + a.minutes)} ${half(at + a.minutes)}`}</T></Box>
          <T>{f.s.health === 'stop' ? 'This waits until you have been seen. No reminder before that.' : due ? 'It fits. Start when you’re ready.' : x.remind ? `You’ll hear from Form ten minutes before, and not until then.` : 'No reminder, as you asked.'}</T></Box>
        {x.moved ? <Box mt={6}><Changed text={x.moved} onUndo={undo} /></Box> : null}
        <Box mt={12}>{moving ? <Rise>{choices}</Rise> : list}</Box>
        {due ? null : <Box mt={8}><Say id="ahead" plain ink="soft" label={`Look ahead to ${dayOf(x)}`} after="chevron-right" onPress={() => to('time')} />{f.s.done ? null : <Say id="ahead-missed" plain ink="soft" label="See what happens if you miss it" after="chevron-right" onPress={() => to('missed')} />}</Box>}
      </Scroll>
      <Box px={20} g={2} pb={6}>
        {due ? (f.s.health === 'unasked' ? <Button id="start-workout" label={`Start, done by ${clock(at + a.minutes)}`} onPress={() => f.go('health')} /> : <StartButton f={f} label={`Start, done by ${clock(at + a.minutes)}`} />) : <Button quiet id="move-time" label={moving ? 'Keep it as it is' : 'Move it'} onPress={() => setMoving(!moving)} />}
        <Box row mid wrap g={16}>{due ? <Say id="not-this" label={moving ? 'Keep it as it is' : 'Not now'} onPress={() => setMoving(!moving)} /> : null}{f.s.done || member ? <MemberLine f={f} /> : null}</Box>
      </Box>
    </Box>
  );
}
/** Membership is a standing time: four dates that are really in the calendar, any of which can be let go. */
function Standing({ f }: { f: Flow<X> }) {
  const { x } = f.s, [off, setOff] = useState<readonly number[]>([]), at = x.time ?? 450, a = settle(f.s.a);
  const next = [`${kept(f).length} movements, the same as today`, 'A little more, if today felt easy', 'One movement changes, if you like', 'You look back and choose'];
  return (
    <Screen>
      <Bar onBack={f.canBack ? f.back : undefined} />
      <Scroll>
        <T kind="title" accessibilityRole="header">{`${dayOf(x)}s at ${clock(at)}, held for you.`}</T>
        <Box mt={4} mb={10}><T>{`${a.minutes} minutes each. Membership keeps the time and moves the workout on. Tap a date you can’t make.`}</T></Box>
        {next.map((what, i) => <Tap key={what} id={`date-${i}`} role="checkbox" on={!off.includes(i)} label={`${onDate(x.day, i + 1)}. ${off.includes(i) ? 'Let go' : what}`} onPress={() => setOff(off.includes(i) ? off.filter((n) => n !== i) : [...off, i])} row g={12} tall={50}><Box wide={104}><T kind="name" ink={off.includes(i) ? 'soft' : 'ink'} strike={off.includes(i)} tab>{onDate(x.day, i + 1)}</T></Box><Box shrink fill={1}><T kind="small" ink="soft">{off.includes(i) ? 'Let go. The rest stay.' : what}</T></Box><Glyph name={off.includes(i) ? 'plus' : 'check'} ink={off.includes(i) ? 'soft' : 'accent'} small /></Tap>)}
        <Box mt={14}><TermPick f={f} /></Box>
        <Box mt={12}><T ink="soft">Without it you book one time at a time, free, and keep your log.</T></Box>
      </Scroll>
      <OfferDock f={f} yes="Keep my time, 14 days free" no="Not now, one at a time" onDone={(m) => f.go('home', { tab: 'today', x: { stage: 'before', week: 1, time: m === 'trial' ? at : null, moved: null, was: null } })} />
    </Screen>
  );
}
