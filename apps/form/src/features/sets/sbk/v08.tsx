// 8. Clinical: shape the weeks. The next six weeks are levels to drag, like bands on an equaliser: zero is time away, full is
// the plan. Planning a break, easing in, ending early and stretching it out are all the same gesture. Goals pause with a week
// at zero, and nothing moves over into the weeks after it.
import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, View } from 'react-native';
import { Appear, Box, boxStyle, Button, Page, Stepper, Tabs, Txt, Undo, useGlide, useScreen, useUI, useUndo, Word, type Tab, type VersionProps } from './kit';
import { bigStep, isGap, kilos, lift, lighter, minutes, movesOn, pushBack, setsIn, shortName, suggestShape, thisWeek, weekNames, WEEKS_DONE, type Gap } from './model';
import { Care, CareLink, Elsewhere, Held, Session } from './parts';
import { layout } from './tokens';

type Screen = 'shape' | 'today' | 'session' | 'done' | 'care' | 'held';
const DATES = ['11 Jan', '18 Jan', '25 Jan', '1 Feb', '8 Feb', '15 Feb'], BEFORE = ['7 Dec', '14 Dec', '21 Dec', '28 Dec', '4 Jan', '11 Jan'], FULL = [100, 100, 100, 100, 100, 100];
/** Under 30 is time away; a week with training in it starts at 40. */
const snap = (x: number) => { const v = Math.round(x / 10) * 10; return v < 30 ? 0 : Math.min(100, Math.max(40, v)); };
const goal = (level: number) => (level === 0 ? 'Paused' : level < 70 ? '2 workouts' : '3 workouts');

export function ShapeWeeks({ start }: VersionProps) {
  const { skin, short } = useUI(), before = start === 'before', again = start === 'again', gap: Gap = isGap(start) ? start : 'five-weeks', dates = before ? BEFORE : DATES, firstWeek = before ? WEEKS_DONE : thisWeek(again ? 1 : 0);
  const [tab, setTab] = useState<Tab>(again ? 'today' : 'plan'), [screen, setScreen] = useState<Screen>(start === 'care' ? 'care' : again ? 'today' : 'shape'), [sel, setSel] = useState(before ? 1 : 0), shape = useUndo<number[]>(before ? FULL : again ? [80, 90, 100, 100, 100, 100] : suggestShape(gap)), levels = shape.now;
  useScreen(`${tab}-${screen}`);
  const names = weekNames(levels, firstWeek), nameOf = (i: number) => (names[i] === null ? 'Time away' : `Week ${names[i]}`), level = levels[sel], big = bigStep(levels), now = levels[0], after = levels.findIndex((x) => x > 0), moves = movesOn('tue', Math.max(0.4, now / 100), now < 80 ? 2 : 3);
  const word = (v: number) => (v === 0 ? 'away' : `${v}%`);
  const put = (i: number, v: number) => { if (v !== levels[i]) shape.set(levels.map((x, k) => (k === i ? v : x)), `${dates[i]} went from ${word(levels[i])} to ${word(v)}.`); };
  const away = (i: number) => { setSel(i); shape.set(pushBack(levels, i), `Away from ${dates[i]}. The other weeks moved along, unchanged.`, 'away'); };
  const halve = () => { const last = levels.slice(0, big).reverse().find((x) => x > 0) ?? 50, from = levels[big - 1] === 0 ? Math.min(last, 60) : last; put(big, snap((from + levels[big]) / 2)); };
  const go = (t: Tab) => { setTab(t); if (screen !== 'held') setScreen(t === 'plan' ? 'shape' : 'today'); }, tabs = <Tabs tab={tab} onTab={go} />;

  if (screen === 'care') return <Care onBack={() => { setTab('plan'); setScreen('shape'); }} onHold={() => { setTab('today'); setScreen('held'); }} onCleared={() => { setTab('plan'); setScreen('shape'); }} />;
  if (screen === 'session') return <Session moves={moves} onHurt={() => setScreen('care')} onDone={() => { setTab('today'); setScreen('done'); }} onStop={(l) => { setTab('today'); setScreen(l.length ? 'done' : 'today'); }} />;
  if (screen === 'held') return <Held tabs={tabs} onCleared={() => { setTab('plan'); setScreen('shape'); }} />;
  if (tab === 'today') return (
    <Page tabs={tabs} gap={short ? 12 : 16} foot={now === 0 || screen === 'done' ? <Button testID="sbk-shape" kind="quiet" label="See the weeks" onPress={() => go('plan')} /> : <Button testID="sbk-start" label={`Start, about ${minutes(setsIn(moves))} min`} onPress={() => setScreen('session')} />}>
      <Txt role="small" soft>{again ? 'Thursday 21 January' : before ? 'Tuesday 8 December' : 'Tuesday 12 January'}</Txt>
      <Txt role="title" header>{now === 0 ? 'Away this week' : `Week ${names[0]}, ${now}%`}</Txt>
      {now === 0 ? <Txt>{`Your goal is paused. ${after > 0 ? `${nameOf(after)}, from ${dates[after]}, starts at ${word(levels[after])}, just as you had it. Nothing is added.` : 'All six weeks are free, and nothing is added after them.'}`}</Txt> : screen === 'done' ? <Txt>{`One workout logged, so week ${names[0]} counts. The goal is ${goal(now)}. Fewer is fine, and none of it moves to next week.`}</Txt> : (
        <>
          <Box row gap={8}>{moves.map((m) => <Box key={m.id} flex x={14} y={14} gap={2} round={skin.corner} bg={skin.field}><Txt role="number">{kilos(m.kg)}</Txt><Txt role="small" soft>{shortName(m.id)}</Txt></Box>)}</Box>
          <Box><Pair name="Goal this week" value={goal(now)} /><Pair name="Carried over from before" value="Nothing" /></Box>
        </>
      )}
      {shape.where === 'away' ? <Undo what={shape.what} onUndo={shape.undo} /> : null}
      {now === 0 ? null : <Box row wrap gap={20} gy={0}><Word testID="sbk-away-now" label="Away again this week" onPress={() => { setScreen('today'); away(0); }} /><Word testID="sbk-to-weeks" label="Shape the weeks" onPress={() => go('plan')} /></Box>}
      <CareLink onPress={() => setScreen('care')} />
    </Page>
  );
  if (tab !== 'plan') return <Elsewhere tab={tab} onTab={go} gap={gap} share={now / 100 || 1} sets={2} moves={moves} onStart={() => setScreen('session')} onHurt={() => setScreen('care')} change={{ label: 'Shape the next six weeks', go: () => go('plan') }} />;
  return (
    <Page tabs={tabs} gap={short ? 10 : 14} foot={<Button testID="sbk-use" label="Use these weeks" onPress={() => { setTab('today'); setScreen('today'); }} />}>
      <Box gap={2}><Txt role="title" header>{before ? 'Six weeks ahead' : 'Your next six weeks'}</Txt><Txt soft>{before ? 'Drag a week down to zero to be away.' : 'A suggestion. Drag any week up or down.'}</Txt></Box>
      <Levels levels={levels} names={names} dates={dates} sel={sel} onSel={setSel} onPut={put} height={short ? 150 : 226} />
      <Undo what={shape.what} onUndo={shape.undo} />
      <Box p={short ? 14 : 18} gap={short ? 8 : 12} round={skin.corner} bg={skin.field}>
        <Box row between gap={8}>
          <Box flex><Txt role="heading">{nameOf(sel)}</Txt><Txt role="small" soft>{`From ${dates[sel]}`}</Txt></Box>
          <Box w={176}><Stepper wide on testID="sbk-level" label={`${nameOf(sel)} level`} value={level ? `${level}%` : 'Away'} less={level === 0} more={level === 100} onLess={() => put(sel, level <= 40 ? 0 : level - 10)} onMore={() => put(sel, level === 0 ? 40 : level + 10)} /></Box>
        </Box>
        {level ? <Box row wrap gap={18}>{(['squat', 'row', 'press', 'hinge'] as const).map((id) => <Box key={id}><Txt role="number" size={21}>{kilos(lighter(lift(id), level / 100))}</Txt><Txt role="small" soft>{shortName(id)}</Txt></Box>)}</Box> : <Txt>No workouts and no reminders.</Txt>}
        <Txt role="small">{level ? `Goal: ${goal(level)}. Nothing carried over.` : 'Goal paused. Nothing moves to the weeks after.'}</Txt>
      </Box>
      {big > 0 ? <Appear key={big} from={6}><Box row between gap={10}><Txt role="small" soft flex>{`${nameOf(big)} goes up by a lot. That’s your call.`}</Txt><Word testID="sbk-smooth" label="Halve the step" onPress={halve} /></Box></Appear> : null}
      <Box row wrap gap={20} gy={0}>
        {before ? <Word testID="sbk-two" label="Away for two weeks" onPress={() => { setSel(1); shape.set([100, 0, 0, 70, 90, 100], 'Two weeks away, then two lighter ones.'); }} /> : <Word testID="sbk-suggest" label="Form’s suggestion" onPress={() => shape.set(suggestShape(gap), 'As Form suggested.')} />}
        <Word testID="sbk-full" label="All full" onPress={() => shape.set(FULL, 'Every week is at your plan.')} /><Word testID="sbk-push" label="Move all a week later" onPress={() => away(sel)} />
      </Box>
      <CareLink onPress={() => setScreen('care')} />
    </Page>
  );
}
const Pair = ({ name, value }: { name: string; value: string }) => <Box row between gap={12} minH={34}><Txt soft flex>{name}</Txt><Txt strong>{value}</Txt></Box>;

/** Six levels. A finger moves the one it landed on; the buttons below do the same for anyone who would rather tap. */
function Levels({ levels, names, dates, sel, onSel, onPut, height }: { levels: readonly number[]; names: readonly (number | null)[]; dates: readonly string[]; sel: number; onSel: (i: number) => void; onPut: (i: number, v: number) => void; height: number }) {
  const { skin, roomy } = useUI(), live = useRef({ levels, onPut, onSel, height }), [held, setHeld] = useState<{ i: number; v: number } | null>(null), hold = useRef<{ i: number; v: number } | null>(null);
  live.current = { levels, onPut, onSel, height };
  const grab = (h: { i: number; v: number } | null) => { hold.current = h; setHeld(h); };
  const drags = useMemo(() => levels.map((_, i) => PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { live.current.onSel(i); grab({ i, v: live.current.levels[i] }); },
    onPanResponderMove: (_e, g) => grab({ i, v: Math.min(100, Math.max(0, live.current.levels[i] - (g.dy / live.current.height) * 100)) }),
    onPanResponderRelease: () => { const h = hold.current; grab(null); if (h) live.current.onPut(i, snap(h.v)); }, onPanResponderTerminate: () => grab(null),
    // Six columns for as long as the page lives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  })), []);
  return (
    <Box row gap={6}>
      {levels.map((v, i) => { const name = names[i] === null ? (roomy ? '–' : 'Away') : `${roomy ? '' : 'Wk '}${names[i]}`; return (
        <View key={dates[i]} testID={`sbk-week-${i}`} {...drags[i].panHandlers} accessible accessibilityRole="adjustable" accessibilityLabel={`${dates[i]}, ${names[i] === null ? 'away' : `week ${names[i]}`}`} accessibilityValue={{ min: 0, max: 100, now: v, text: v ? `${v} percent` : 'Away' }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => { onSel(i); onPut(i, e.nativeEvent.actionName === 'increment' ? (v === 0 ? 40 : Math.min(100, v + 10)) : v <= 40 ? 0 : v - 10); }} style={[boxStyle({ flex: true, gap: layout.band }), HOLD]}>
          <Level level={held?.i === i ? held.v : v} height={height} on={sel === i} held={held?.i === i} />
          <Txt role="small" center strong={sel === i} color={sel === i ? skin.accent : skin.soft} lines={1}>{name}</Txt>
        </View>); })}
    </Box>
  );
}
const HOLD = { touchAction: 'none', cursor: 'ns-resize', userSelect: 'none' } as object;
function Level({ level, height, on, held }: { level: number; height: number; on: boolean; held: boolean }) {
  const { skin } = useUI(), v = useGlide(level, held ? 0 : 260);
  return (
    <Box h={height} round={16} bg={skin.quiet} clip end>
      <Animated.View style={[boxStyle({ bg: on ? skin.accent : skin.mat, round: 16 }), { height: v.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }]} />
      <Box fill center end b={8}><Txt role="small" strong color={on && level >= 20 ? skin.onAccent : skin.ink}>{level < 30 ? '0' : String(Math.round(level / 10) * 10)}</Txt></Box>
    </Box>
  );
}
