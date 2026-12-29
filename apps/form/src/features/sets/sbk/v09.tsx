// 9. Clinical: go back to a week you know. The year is one line and the break is a part of it. Someone moves along their own
// weeks, sees what each one really held, and starts again from there, the way a video skips back to a part you remember.
import { useRef, useState } from 'react';
import { Animated, PanResponder, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Appear, Box, boxStyle, Button, Choices, Page, Stepper, Tabs, Tap, Txt, Undo, useGlide, useScreen, useUI, useUndo, Word, type Tab, type VersionProps } from './kit';
import { GAPS, isGap, kilos, lift, liftsOn, minutes, shortName, thisWeek, weightIn, WEEKS_DONE, yearOf, type Gap, type Move } from './model';
import { Care, CareLink, Elsewhere, Held, Session } from './parts';
import { layout } from './tokens';

type Screen = 'year' | 'started' | 'session' | 'done' | 'care' | 'held';
type YearWeek = { done: number; week: number | null };
const MONTH = ['', 'late August', 'early September', 'mid September', 'late September', 'late September', 'early October', 'mid October', 'late October', 'early November', 'mid November', 'mid November', 'late November', 'early December', 'early December'];
const EARLIER = ['', 'late May', 'early June', 'mid June', 'mid June', 'late June', 'early July', 'mid July', 'late July', 'early August', 'mid August', 'mid August', 'late August', 'early September', 'mid September'];
const REASONS = ['No name', 'Travel', 'Caring for someone', 'Work', 'Unwell or hurt', 'Just life'] as const;
type Reason = (typeof REASONS)[number];

export function KnownWeek({ start }: VersionProps) {
  const { skin, short } = useUI(), gap: Gap = isGap(start) ? start : 'five-weeks', g = GAPS[gap], year = yearOf(gap), begun = start === 'started' || start === 'again', again = start === 'again';
  const [tab, setTab] = useState<Tab>(begun ? 'today' : 'progress'), [screen, setScreen] = useState<Screen>(start === 'care' ? 'care' : begun ? 'started' : 'year'), from = useUndo(gap === 'four-months' ? 5 : 10), week = from.now, [why, setWhy] = useState<Reason>('No name'), [naming, setNaming] = useState(false), [since, setSince] = useState<'since' | 'all'>('since');
  useScreen(`${tab}-${screen}`);
  const months = gap === 'four-months' ? EARLIER : MONTH, moves: Move[] = liftsOn('tue').map((l) => ({ id: l.id, name: l.name, kg: weightIn(l, week), step: l.step, sets: l.sets, reps: l.reps, cue: l.cue })), held = year.find((y) => y.week === week)!.done, arrive = thisWeek() + (WEEKS_DONE - week);
  const to = (w: number, what?: string) => { const n = Math.min(WEEKS_DONE, Math.max(1, w)); if (n !== week) from.set(n, what); };
  const go = (t: Tab) => { setTab(t); if (screen === 'done') setScreen('started'); }, tabs = <Tabs tab={tab} onTab={go} />, choose = () => { setTab('progress'); setScreen('year'); };

  if (screen === 'care') return <Care onBack={choose} onHold={() => { setTab('today'); setScreen('held'); }} onCleared={choose} />;
  if (screen === 'session') return <Session moves={moves} note={`Like week ${week}. You’ve done this one before.`} onHurt={() => setScreen('care')} onDone={() => { setTab('progress'); setScreen('done'); }} onStop={(l) => { setTab(l.length ? 'progress' : 'today'); setScreen(l.length ? 'done' : 'started'); }} />;
  if (screen === 'held' && tab === 'today') return <Held tabs={tabs} onCleared={choose} />;
  if (screen === 'year' && (tab === 'progress' || tab === 'today')) return (
    <Page tabs={tabs} gap={short ? 10 : 16} foot={<Button testID="sbk-from" label={`Start from week ${week}`} onPress={() => { setTab('today'); setScreen('started'); }} />}>
      <Box gap={2}><Txt role="title" header>Start from a week you know</Txt><Txt soft>{`${WEEKS_DONE} weeks to choose from. Move along the line.`}</Txt></Box>
      <Year year={year} week={week} onWeek={(w) => to(w)} height={short ? 84 : 124} words={g.words} onGap={() => setNaming(!naming)} named={why === 'No name' ? null : why} />
      {naming ? (
        <Appear from={6}><Box p={16} gap={10} round={skin.corner} bg={skin.quiet}>
          <Txt role="small" soft>Name it if you like. Only you see this, and nothing changes.</Txt>
          <Choices on testID="sbk-why" label="Name for this time" value={why} onChange={(r) => { setWhy(r); setNaming(r === 'Unwell or hurt'); }} options={REASONS.map((id) => ({ id, label: id }))} />
          {why === 'Unwell or hurt' ? <CareLink onPress={() => setScreen('care')} /> : null}
        </Box></Appear>
      ) : null}
      <Box p={short ? 14 : 20} gap={short ? 8 : 14} round={skin.corner} bg={skin.field}>
        <Box row between gap={8}>
          <Box flex><Txt role="heading" live>{`Week ${week}`}</Txt><Txt role="small" soft>{`${months[week]}, ${held} workouts`}</Txt></Box>
          <Box w={150}><Stepper wide on testID="sbk-week" label="Week" value={String(week)} less={week <= 1} more={week >= WEEKS_DONE} onLess={() => to(week - 1)} onMore={() => to(week + 1)} /></Box>
        </Box>
        <Box row wrap gap={20}>{moves.map((m) => <Box key={m.id}><Txt role="number">{kilos(m.kg)}</Txt><Txt role="small" soft>{`${shortName(m.id)} × ${m.reps}`}</Txt></Box>)}</Box>
      </Box>
      <Undo what={from.what} onUndo={from.undo} />
      <Box row wrap gap={18} gy={0}><Word testID="sbk-stop" label="Where I stopped" onPress={() => to(WEEKS_DONE, `Week ${WEEKS_DONE}, your last one.`)} /><Word testID="sbk-four" label="Four weeks earlier" onPress={() => to(week - 4, `Moved to week ${Math.max(1, week - 4)}.`)} /><Word testID="sbk-one" label="The beginning" onPress={() => to(1, 'Week 1, where you began.')} /></Box>
      <CareLink onPress={() => setScreen('care')} />
    </Page>
  );
  if (tab === 'progress') return (
    <Page tabs={tabs} gap={short ? 12 : 18}>
      {screen === 'done' ? <Txt strong live accent>{`Logged. Week ${thisWeek()} counts.`}</Txt> : null}
      <Txt role="title" header>{since === 'since' ? 'Since you came back' : 'Your whole history'}</Txt>
      <Choices testID="sbk-since" label="Compare with" value={since} onChange={setSince} options={[{ id: 'since', label: 'Since 12 January' }, { id: 'all', label: 'Everything' }]} />
      <Since week={week} all={since === 'all'} year={year} height={short ? 130 : 190} />
      <Txt>{since === 'since' ? 'These are your starting points now. Next Tuesday adds the next one, and only these are compared.' : `Goblet squat over ${WEEKS_DONE} weeks, with ${g.words} away. A record, not a target for today.`}</Txt>
      <Txt role="small" soft>Nothing was deleted. This only changes what today is compared with.</Txt>
      <Box row><Word testID="sbk-year" label="Start from another week" onPress={choose} /></Box>
    </Page>
  );
  if (tab === 'today') return (
    <Page tabs={tabs} gap={short ? 12 : 16} foot={<Button testID="sbk-start" label={`Start, about ${minutes(9)} min`} onPress={() => setScreen('session')} />}>
      <Txt role="small" soft>{again ? 'Friday 22 January' : 'Tuesday 12 January'}</Txt>
      <Txt role="title" header>{`Week ${thisWeek()}, like week ${week}`}</Txt>
      <Txt>{again ? `You’ve been away again. You’re still at week ${week}’s weights, and it’s still the first workout.` : `The same three workouts you did in ${months[week]}.`}</Txt>
      <Box gap={10}>{moves.map((m) => <Box key={m.id} row between gap={12}><Box flex><Txt strong>{m.name}</Txt><Txt role="small" soft>{`${m.sets} sets of ${m.reps}`}</Txt></Box><Txt role="number">{kilos(m.kg)}</Txt></Box>)}</Box>
      <Box p={18} gap={4} round={skin.corner} bg={skin.field}><Txt strong>{week === WEEKS_DONE ? 'Then the plan goes on as it was' : `Then week ${week + 1}’s weights, and so on`}</Txt><Txt role="small" soft>{week === WEEKS_DONE ? 'Move to an earlier week whenever you like.' : `Week by week, the plan gets to week ${WEEKS_DONE}’s weights in week ${arrive}. Repeat a week or jump ahead any time.`}</Txt></Box>
      <Undo what={from.what} onUndo={from.undo} />
      <Box row wrap gap={18} gy={0}>{week > 1 ? <Word testID="sbk-easier" label="A week earlier" onPress={() => to(week - 1, `Now like week ${week - 1}.`)} /> : null}{week < WEEKS_DONE ? <Word testID="sbk-harder" label="A week later" onPress={() => to(week + 1, `Now like week ${week + 1}.`)} /> : null}</Box>
      <CareLink onPress={() => setScreen('care')} />
    </Page>
  );
  return <Elsewhere tab={tab} onTab={go} gap={gap} share={0.8} moves={moves} onStart={() => setScreen('session')} onHurt={() => setScreen('care')} change={{ label: 'Choose the week to start from', go: choose }} />;
}

/** Every week of the year so far, the blank ones too. The marker lands only on weeks with a workout in them. */
function Year({ year, week, onWeek, height, words, onGap, named }: { year: readonly YearWeek[]; week: number; onWeek: (w: number) => void; height: number; words: string; onGap: () => void; named: string | null }) {
  const { skin } = useUI(), [w, setW] = useState(0), n = year.length, at = year.findIndex((y) => y.week === week), place = useGlide(((at + 0.5) / n) * w, 180), box = useRef<View | null>(null), left = useRef(0), live = useRef({ w, onWeek });
  live.current = { w, onWeek };
  const near = (x: number): number => { const i = Math.min(n - 1, Math.max(0, Math.floor((x / Math.max(1, live.current.w)) * n))); for (let d = 0; d < n; d += 1) for (const k of [i - d, i + d]) { const hit = year[k]?.week; if (hit) return hit; } return 1; };
  const drag = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (_e, s) => { box.current?.measureInWindow((x) => { left.current = x; live.current.onWeek(near(s.x0 - x)); }); },
    onPanResponderMove: (_e, s) => live.current.onWeek(near(s.moveX - left.current)),
  })).current;
  const l = lift('squat'), knobY = useGlide(rise(weightIn(l, week)!, height), 180);
  return (
    <Box>
      <View ref={box} testID="sbk-year-line" {...drag.panHandlers} onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityRole="adjustable" accessibilityLabel="Week to start from" accessibilityValue={{ min: 1, max: WEEKS_DONE, now: week, text: `Week ${week}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onWeek(Math.min(WEEKS_DONE, Math.max(1, week + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))} style={[boxStyle({ h: height }), LINE]}>
        {w ? <Climb year={year} w={w} h={height} upTo={at} /> : null}
        {w ? <Animated.View pointerEvents="none" style={[boxStyle({ w: layout.week, round: 1, bg: skin.accent, ml: -layout.week / 2 }), HEAD, { left: place }]} /> : null}
        {w ? <Animated.View pointerEvents="none" style={[boxStyle({ w: layout.knob, h: layout.knob, round: layout.knob / 2, bg: skin.accent, ml: -layout.knob / 2, mt: -layout.knob / 2 }), KNOB, { left: place, top: knobY }]} /> : null}
      </View>
      <Box row between t={8} gap={10}><Txt role="small" soft flex>Your squat, week by week</Txt><Tap testID="sbk-gap" label={`${words} away. ${named ?? 'Give it a name'}`} onPress={onGap} middle x={4}><Txt role="small" accent under>{named ?? `${words} away`}</Txt></Tap></Box>
    </Box>
  );
}
const LINE = { touchAction: 'pan-y', cursor: 'ew-resize', userSelect: 'none' } as object, HEAD = { position: 'absolute', top: 0, bottom: 0 } as const, KNOB = { position: 'absolute' } as const;
/** How far down the page a squat of this weight sits, between the first week's and the last week's. */
const rise = (kg: number, h: number): number => { const l = lift('squat'), low = weightIn(l, 1)!, room = layout.knob; return h - room - ((kg - low) / (l.kg! - low)) * (h - 2 * room); };
/** The year as one line. Weeks without a workout stay in it, dotted, at the height where they began. */
function Climb({ year, w, h, upTo, today }: { year: readonly YearWeek[]; w: number; h: number; upTo: number; /** The weight since coming back, drawn after the last blank week. */ today?: number }) {
  const { skin } = useUI(), l = lift('squat'), n = year.length + (today ? 1 : 0), x = (i: number) => ((i + 0.5) / n) * w;
  const dots = year.map((y, i) => (y.week ? { x: x(i), y: rise(weightIn(l, y.week)!, h) } : null)), runs: { x: number; y: number }[][] = [], gaps: string[] = [];
  dots.forEach((d, i) => { if (d && dots[i - 1]) runs[runs.length - 1].push(d); else if (d) runs.push([d]); });
  runs.forEach((run, i) => { const end = run[run.length - 1], next = runs[i + 1]?.[0]; gaps.push(`M${end.x} ${end.y}H${next ? next.x : today ? x(n - 1) : w}`); });
  const path = (run: { x: number; y: number }[]) => run.map((d, i) => `${i ? 'L' : 'M'}${d.x} ${d.y}`).join(''), last = x(upTo);
  const walked = runs.map((run) => run.filter((d) => d.x <= last + 1)).filter((run) => run.length), all = walked.flat();
  return (
    <Svg width={w} height={h}>
      {all.length > 1 ? <Path d={`${path(all)}L${all[all.length - 1].x} ${h}L${all[0].x} ${h}Z`} fill={skin.tint} /> : null}
      {gaps.map((d) => <Path key={d} d={d} stroke={skin.mat} strokeWidth={3} strokeDasharray="1 8" strokeLinecap="round" fill="none" />)}
      {runs.map((run, i) => <Path key={i} d={path(run)} stroke={skin.mat} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
      {walked.map((run, i) => <Path key={`b${i}`} d={path(run)} stroke={skin.accent} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
      {today ? <Circle cx={w - layout.dot} cy={rise(today, h)} r={layout.dot} fill={skin.accent} /> : null}
    </Svg>
  );
}
/** Compared with the first sets since coming back, or with the whole line. */
function Since({ week, all, year, height }: { week: number; all: boolean; year: readonly YearWeek[]; height: number }) {
  const { skin } = useUI(), [w, setW] = useState(0), lifts = liftsOn('tue');
  if (all) return <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Goblet squat over ${WEEKS_DONE} weeks, up to ${kilos(lift('squat').kg)}, then the time away, then ${kilos(weightIn(lift('squat'), week))}`} style={boxStyle({ h: height })}>{w ? <Climb year={year} w={w} h={height} upTo={-1} today={weightIn(lift('squat'), week)!} /> : null}</View>;
  return (
    <Box gap={18} y={6}>
      {lifts.map((l) => (
        <Box key={l.id} gap={6}>
          <Box row between gap={12}><Txt strong flex>{l.name}</Txt><Txt role="number">{kilos(weightIn(l, week))}</Txt></Box>
          <Box row><Box w={layout.dot * 2} h={layout.dot * 2} round={layout.dot} bg={skin.accent} /><Box flex h={layout.week} round={1} bg={skin.line} /></Box>
        </Box>
      ))}
    </Box>
  );
}
