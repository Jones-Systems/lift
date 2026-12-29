// 9. A careful way back, for someone who has trained before. Old numbers and time away give a light starting weight and a line
// for six weeks. One test set then corrects the line. The rule is stated as Form's own caution, not as a prediction.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line as Stroke, Path } from 'react-native-svg';
import { Closed, HaveAccount, HealthAsk, Home, MemberLine, OfferDock, Resumed, SeeSomeone, StartButton, TermPick, TODAY } from './common';
import { NOTHING, renews, TRIAL, useFlow, type Answers, type Flow, type Move, type Slot } from './flow';
import { Bar, Box, Button, Changed, Chip, Chips, Figure, Foot, Glyph, Rise, Say, Screen, Scroll, T, Tap, useTheme } from './kit';
import type { MoveFile } from './person/props';
import type { VersionProps } from './SetMob';

type LiftId = 'squat' | 'bench' | 'deadlift' | 'row';
const LIFTS: readonly { id: LiftId; name: string; short: string; slot: Slot; then: number; bar: number; file: MoveFile; cue: string }[] = [
  { id: 'squat', name: 'Back squat', short: 'Squat', slot: 'sit', then: 185, bar: 45, file: 'back-squat', cue: 'Whole foot stays flat' }, { id: 'bench', name: 'Bench press', short: 'Bench', slot: 'push', then: 135, bar: 45, file: 'bench-press', cue: 'Lower with control' },
  { id: 'deadlift', name: 'Romanian deadlift', short: 'Deadlift', slot: 'hinge', then: 185, bar: 45, file: 'romanian-deadlift', cue: 'Slide the bar down your thighs' }, { id: 'row', name: 'Bent-over row', short: 'Row', slot: 'pull', then: 115, bar: 45, file: 'bent-over-row', cue: 'Pull toward your belly' },
];
type Away = 'months' | 'year' | 'years' | 'long';
/** Form's own cautious rule: the share of the old weight to start from. Not a measurement and not a forecast. */
const AWAY: readonly { id: Away; label: string; share: number }[] = [{ id: 'months', label: 'A few months', share: 0.7 }, { id: 'year', label: 'About a year', share: 0.6 }, { id: 'years', label: '2 to 5 years', share: 0.5 }, { id: 'long', label: 'Longer', share: 0.4 }];
type Left = 'none' | 'few' | 'some' | 'many';
const LEFT: readonly { id: Left; label: string; by: number; say: string }[] = [{ id: 'none', label: 'None', by: 0.85, say: 'Too heavy to begin with, so it comes down.' }, { id: 'few', label: '1 or 2', by: 0.95, say: 'A little less leaves room to learn it again.' }, { id: 'some', label: '3 or 4', by: 1, say: 'Right where a first week should be.' }, { id: 'many', label: '5 or more', by: 1.1, say: 'There was plenty left, so it goes up a step.' }];
type X = { lift: LiftId; then: Record<LiftId, number>; away: Away; left: Left | null; feel: boolean; week: number; when: 'now' | 'later' | null };
const X0: X = { lift: 'squat', then: { squat: 185, bench: 135, deadlift: 185, row: 115 }, away: 'years', left: null, feel: false, week: 0, when: null };
const five = (n: number) => Math.round(n / 5) * 5;
/** Six weeks for one lift: the start, then a small step each week that only happens if the week before felt easy enough. */
export function wayBack(x: Pick<X, 'then' | 'away' | 'left' | 'feel'>, id: LiftId): number[] {
  const lift = LIFTS.find((l) => l.id === id)!, then = x.then[id], share = AWAY.find((a) => a.id === x.away)!.share, fix = x.left ? LEFT.find((l) => l.id === x.left)!.by : 1;
  const start = x.feel ? lift.bar : Math.max(lift.bar, five(then * share * fix)), top = x.feel ? lift.bar + 25 : then * 0.9;
  return Array.from({ length: 6 }, (_, i) => Math.min(Math.max(start, five(top)), start + i * 5));
}
const LIFTER: Answers = { ...NOTHING, place: 'gym', level: 'some', minutes: 30, days: 2 };
const NAMED = {
  feel: { at: 'numbers', x: { feel: true } }, health: { at: 'health', trail: ['numbers'] }, stop: { at: 'stop', health: 'stop' as const, signs: [3], trail: ['numbers'] }, test: { at: 'test', health: 'clear' as const, trail: ['numbers'] }, result: { at: 'result', health: 'clear' as const, x: { left: 'many' as const }, trail: ['numbers', 'test'] },
  member: { at: 'member', health: 'clear' as const, x: { left: 'many' as const }, trail: ['result'] }, back: { at: 'numbers', resumed: true, x: { away: 'year' as const } }, today: { at: 'home', member: 'trial' as const, health: 'clear' as const, a: LIFTER, x: { left: 'many' as const } },
};

export function V9({ state }: VersionProps) {
  const raw = useFlow<X>(9, 'numbers', X0, NAMED, state), { x } = raw.s;
  const own: Move[] = useMemo(() => LIFTS.map((l) => ({ slot: l.slot, name: l.name, sets: 3, reps: 5, cue: l.cue, from: 'level' as const, why: `Start at ${wayBack(x, l.id)[0]} lb.`, guess: false, file: l.file })), [x]);
  const f: Flow<X> = { ...raw, s: { ...raw.s, a: raw.s.a.place ? raw.s.a : LIFTER, own } }, { s } = f;
  if (s.closed) return <Closed f={f} />;
  switch (s.at) {
    case 'health': return <HealthAsk f={f} title="Since you last trained" lead="Has any of this become true?" why="A lot can change in the time away, and a doctor should hear about these first." onClear={() => f.go('test')} onStop={() => f.go('stop')} />;
    case 'stop': return <SeeSomeone f={f} onSeen={() => f.go('test')} onLook={() => f.go('home')} />;
    case 'test': return <Test f={f} />;
    case 'result': return <Result f={f} />;
    case 'member': return <Member f={f} />;
    case 'home': return <Home f={f} coach={['Why so light?', 'I only have ten minutes']} planTop={<Box mt={8}><Say id="edit-numbers" icon="pencil" label="Change my old numbers" onPress={() => f.go('numbers')} /></Box>}><Today f={f} /></Home>;
    default: return <Numbers f={f} />;
  }
}

/** Six weeks as one line. Tap a week to read its weight. The dashed line is the old weight, as a memory and not a target. */
function Way({ x, id, week, onWeek }: { x: X; id: LiftId; week: number; onWeek: (n: number) => void }) {
  const { c } = useTheme(), [w, setW] = useState(340), h = 132, line = wayBack(x, id), then = x.then[id], top = x.feel ? line[5] * 1.35 : Math.max(then, line[5]) * 1.08, low = Math.min(...line) * 0.75, px = (i: number) => 14 + (i * (w - 28)) / 5, py = (v: number) => 10 + (1 - (v - low) / (top - low)) * (h - 24);
  return (
    <Box label={`Six weeks from ${line[0]} to ${line[5]} pounds, if each week feels easy enough.`}>
      <View onLayout={(e) => setW(Math.max(200, e.nativeEvent.layout.width))}>
        <Svg width={w} height={h}>
          {x.feel ? null : <Stroke x1={4} x2={w - 4} y1={py(then)} y2={py(then)} stroke={c.soft} strokeWidth={1.5} strokeDasharray="3 6" />}
          <Path d={line.map((v, i) => `${i ? 'L' : 'M'}${px(i)} ${py(v)}`).join(' ')} stroke={c.accent} strokeWidth={2} fill="none" strokeLinejoin="round" />
          {line.map((v, i) => <Circle key={i} cx={px(i)} cy={py(v)} r={i === week ? 8 : 5} fill={i === week ? c.accent : c.paper} stroke={c.accent} strokeWidth={2} />)}
        </Svg>
        <Box cover row>{line.map((v, i) => <Tap key={i} id={`week-${i + 1}`} role="tab" on={i === week} label={`Week ${i + 1}, ${v} pounds`} onPress={() => onWeek(i)} fill={1} tall={132} />)}</Box>
      </View>
      <Box row>{line.map((_, i) => <Box key={i} fill={1} items="center"><T kind="small" ink={i === week ? 'ink' : 'soft'} strong={i === week} tab>{i + 1}</T></Box>)}</Box>
    </Box>
  );
}
function Numbers({ f }: { f: Flow<X> }) {
  const { x } = f.s, line = wayBack(x, x.lift), then = x.then[x.lift], lift = LIFTS.find((l) => l.id === x.lift)!, step = (by: number) => f.put({ x: { then: { ...x.then, [x.lift]: Math.max(lift.bar, Math.min(600, then + by)) }, left: null } });
  return (
    <Screen>
      <Bar onLater={f.later} />
      <Scroll>
        <Resumed f={f} text="Your old numbers are still here." />
        <T kind="title" accessibilityRole="header">You’ve done this before.</T>
        <Box row g={6} mt={10}>{LIFTS.map((l) => <Tap key={l.id} id={`lift-${l.id}`} role="tab" on={l.id === x.lift} onPress={() => f.put({ x: { lift: l.id } })} mid fill={1} px={4} r={14} tall={44} bg={l.id === x.lift ? 'tint' : undefined}><T strong={l.id === x.lift} ink={l.id === x.lift ? 'ink' : 'soft'} numberOfLines={1} maxFontSizeMultiplier={1.3}>{l.short}</T></Tap>)}</Box>
        {x.feel ? <Rise><Box mt={14} g={2}><T kind="head">Start with the empty bar.</T><T>That works too. Every set tells Form where to go next.</T><Say id="remember" label="I do remember some" onPress={() => f.put({ x: { feel: false } })} /></Box></Rise> : (
          <Box row ends mt={14} g={12} wrap><Box shrink><T ink="soft">A usual working weight then</T><Say id="forgot" plain label="I don’t remember" onPress={() => f.put({ x: { feel: true, left: null } })} /></Box>
            <Box row g={4}><Tap id="then-less" label="Less" onPress={() => step(-5)} mid wide={48} r={24} bg="tint" down="tintDown"><Glyph name="minus" /></Tap><Box wide={96} items="center" label={`${then} pounds`}><T kind="head" tab>{then}</T><T kind="small" ink="soft">lb</T></Box><Tap id="then-more" label="More" onPress={() => step(5)} mid wide={48} r={24} bg="tint" down="tintDown"><Glyph name="plus" /></Tap></Box></Box>
        )}
        {x.feel ? null : <Box mt={10} g={8}><T ink="soft">Time since then</T><Chips label="Time since then" g={6}>{AWAY.map((a) => <Chip key={a.id} id={`away-${a.id}`} label={a.label} on={x.away === a.id} onPress={() => f.put({ x: { away: a.id, left: null } })} />)}</Chips></Box>}
        <Box row ends base mt={20}><Box row base g={6} live><T kind="figure" tab>{line[x.week]}</T><T kind="head">lb</T></Box><T ink="soft">{x.week ? `Week ${x.week + 1}, if it feels easy` : 'Where you start'}</T></Box>
        <Way x={x} id={x.lift} week={x.week} onWeek={(week) => f.put({ x: { week } })} />
        <Box mt={6}><T kind="small" ink="soft">{x.feel ? 'Weeks 1 to 6. A step up only happens after a week that felt easy enough.' : `Weeks 1 to 6. The dashed line is your old ${then} lb. This is a careful rule, not a prediction.`}</T></Box>
      </Scroll>
      <Foot><Button id="numbers-next" label="Check it with one set" onPress={() => f.go(f.s.health === 'clear' || f.s.health === 'seen' ? 'test' : 'health')} /><HaveAccount f={f} /></Foot>
    </Screen>
  );
}
function Test({ f }: { f: Flow<X> }) {
  const { x } = f.s, lift = LIFTS.find((l) => l.id === x.lift)!, base = wayBack({ ...x, left: null }, x.lift)[0], [did, setDid] = useState(false);
  const pick = (left: Left) => { if (left === 'none' && x.feel) f.go('stop', { signs: [], health: 'stop' }); else f.go('result', { x: { left } }); };
  return (
    <Screen bg={did ? 'paper' : 'calm'}>
      <Bar onBack={did ? () => setDid(false) : f.back} onLater={f.later} />
      {did ? <Scroll><T kind="title" accessibilityRole="header">How many more could you have done?</T><Box mt={6} mb={14}><T ink="soft">With good form, at the same speed.</T></Box>{LEFT.map((l) => <Tap key={l.id} id={`left-${l.id}`} onPress={() => pick(l.id)} row ends tall={64} g={12}><T kind="title" tab>{l.label}</T><Glyph name="chevron-right" ink="soft" /></Tap>)}</Scroll> : (
        <>
          <Box px={20} row ends g={12} items="flex-start"><Box shrink g={2}><T kind="title" accessibilityRole="header">{lift.name}</T><T>{`${lift.cue}.`}</T></Box><Box items="flex-end"><T kind="title" tab>{`${base} lb`}</T><T>1 × 5</T></Box></Box>
          <Figure key={lift.file} move={lift.file} name={lift.name} on="calm" fill={1} mark />
          <Foot><T kind="small" mid ink="soft">Warm up with the empty bar first. Stop if anything hurts.</T><Button id="test-done" label="I did five" onPress={() => setDid(true)} /><Box row mid wrap g={16}><Say id="test-later" ink="ink" label="I’m not at the gym now" onPress={() => f.go('member', { x: { when: 'later', left: null } })} /><Say id="test-heavy" ink="ink" label="I couldn’t do five" onPress={() => pick('none')} /></Box></Foot>
        </>
      )}
    </Screen>
  );
}
function Result({ f }: { f: Flow<X> }) {
  const { x } = f.s, before = wayBack({ ...x, left: null }, x.lift)[0], now = wayBack(x, x.lift)[0], said = LEFT.find((l) => l.id === (x.left ?? 'some'))!, lift = LIFTS.find((l) => l.id === x.lift)!;
  return (
    <Screen>
      <Bar onBack={f.back} onLater={f.later} />
      <Scroll>
        <T kind="title" accessibilityRole="header">{now === before ? 'The start was right.' : now > before ? 'You can start a little higher.' : 'Start a little lower.'}</T>
        <Box row base g={10} mt={8}><T kind="figure" tab>{now}</T><T kind="head">lb</T>{now === before ? null : <T kind="head" ink="soft" strike tab>{`${before} lb`}</T>}</Box>
        <Changed text={said.say} onUndo={x.left && x.left !== 'some' ? () => f.put({ x: { left: 'some' } }) : undefined} />
        <Way x={x} id={x.lift} week={x.week} onWeek={(week) => f.put({ x: { week } })} />
        <Box mt={16} g={2}><T kind="head">The other three moved with it</T>{LIFTS.filter((l) => l.id !== x.lift).map((l) => <Box key={l.id} row ends tall={42}><T kind="name">{l.name}</T><T tab>{`${wayBack(x, l.id)[0]} lb`}</T></Box>)}</Box>
      </Scroll>
      <Foot><Button id="result-next" label="Use these" onPress={() => f.go('member')} /><Say id="again" mid label={`Do the ${lift.short.toLowerCase()} set again`} onPress={() => f.go('test')} /></Foot>
    </Screen>
  );
}
/** Money and training on the same six weeks: what is free, when the reminder comes, when the first charge comes. */
function Member({ f }: { f: Flow<X> }) {
  const { x } = f.s, line = wayBack(x, x.lift), short = LIFTS.find((l) => l.id === x.lift)!.short;
  const cell = (big: string, small: string, on?: boolean) => <Box key={big} fill={1} g={2} pt={8}><Box row mb={6}><Box wide={12} tall={12} r={6} bg={on ? 'accent' : 'line'} /><Box fill={1} tall={2} bg="line" /></Box><T strong>{big}</T><T kind="small" ink="soft">{small}</T></Box>;
  return (
    <Screen>
      <Bar onBack={f.canBack ? f.back : undefined} />
      <Scroll>
        <T kind="title" accessibilityRole="header">{x.when === 'later' ? 'The test set can wait until you’re there.' : 'Six weeks back, two of them free.'}</T>
        <Box mt={6} mb={14}><T>{`${short} goes from ${line[0]} toward ${line[5]} lb, a step at a time. If a week is hard, the line waits for you.`}</T></Box>
        <Box row g={6} mb={20} items="flex-start">{cell('Today', 'Everything open', true)}{cell(TRIAL.remind.replace('January', 'Jan'), 'We remind you')}{cell(TRIAL.ends.replace('January', 'Jan'), 'First charge')}</Box>
        <TermPick f={f} />
        <Box mt={12}><T ink="soft">Without it you keep these starting weights, the first week and your log. You then move the weights yourself.</T></Box>
      </Scroll>
      <OfferDock f={f} fine={renews(f.s.term)} no="Not now, keep my starting weights" onDone={() => f.go('home', { tab: 'today' })} />
    </Screen>
  );
}
function Today({ f }: { f: Flow<X> }) {
  const { x } = f.s;
  return (
    <Box fill={1}>
      <Scroll>
        <Box pt={8} mb={12}><T ink="soft">{TODAY}</T><T kind="title" accessibilityRole="header">{f.s.done ? 'Week 1, one of two done' : 'Week 1, first day'}</T></Box>
        {LIFTS.map((l) => { const w = wayBack(x, l.id); return <Tap key={l.id} id={`today-${l.id}`} onPress={() => f.put({ tab: 'plan' })} row ends g={12} tall={74}><Box shrink fill={1} g={2}><T kind="name">{l.name}</T><T kind="small" ink="soft" tab>{`3 × 5. Next week ${w[1]} lb if it felt easy`}</T></Box><Box row base g={4}><T kind="title" tab>{w[0]}</T><T kind="small">lb</T></Box></Tap>; })}
        {x.when === 'later' ? <Box bg="calm" r={18} p={14} mt={8} g={2}><T strong>The first set is also your test.</T><T kind="small">After it, Form asks how many more you could have done.</T></Box> : null}
      </Scroll>
      <Box px={20} g={2} pb={6}><StartButton f={f} /><MemberLine f={f} /></Box>
    </Box>
  );
}
