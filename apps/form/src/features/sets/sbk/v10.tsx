// 10. Clinical: resume. The set weights stay stored while someone is away, as a car keeps its speed when you brake. One button
// starts at a lower level, and each finished workout takes one step up. Hold, step or go straight there. Seven quiet days
// switch it off by themselves, goals pause with it, and nothing is owed.
import { useState } from 'react';
import { Animated } from 'react-native';
import { Box, boxStyle, Button, Page, Tabs, Tap, Txt, Undo, useGlide, useScreen, useUI, useUndo, Word, type Tab, type VersionProps } from './kit';
import { kilos, lift, minutes, movesOn, reached, setsIn, shortName, STEPS, thisWeek, type DayId, type Logged } from './model';
import { Care, CareLink, Elsewhere, Fold, Held, Session } from './parts';

type Screen = 'home' | 'session' | 'care' | 'held';
type Drive = { on: boolean; /** Place in STEPS. */ at: number; hold: boolean; done: number; /** What the last workout did to the level. */ last: 'none' | 'up' | 'held' | 'stored' };
const WHEN: readonly { day: DayId; words: string; short: string }[] = [{ day: 'tue', words: 'Tuesday', short: 'Tue' }, { day: 'thu', words: 'Thursday', short: 'Thu' }, { day: 'sat', words: 'Saturday', short: 'Sat' }];
/** The date of the workout that many places after Tuesday 12 January. */
const workout = (n: number) => { const w = WHEN[n % 3], d = 12 + Math.floor(n / 3) * 7 + (n % 3) * 2; return { ...w, date: d > 31 ? `${d - 31} February` : `${d} January` }; };
const OFF: Drive = { on: false, at: 1, hold: false, done: 0, last: 'none' };
const START: Record<string, Drive> = { step: { on: true, at: 2, hold: false, done: 1, last: 'up' }, held: { on: true, at: 2, hold: false, done: 2, last: 'held' }, again: OFF };

export function Resume({ start }: VersionProps) {
  const { skin, short } = useUI(), again = start === 'again', [tab, setTab] = useState<Tab>('today'), [screen, setScreen] = useState<Screen>(start === 'care' ? 'care' : 'home'), [how, setHow] = useState(false);
  const drive = useUndo<Drive>(START[start ?? ''] ?? OFF), d = drive.now, level = STEPS[d.at], from = d.done + (again ? 6 : 0), day = workout(from), next = workout(from + 1), moves = movesOn(day.day, level / 100, level < 80 ? 2 : 3), top = STEPS.length - 1;
  useScreen(`${tab}-${screen}-${d.on ? level : 'off'}`);
  const put = (to: Partial<Drive>, what: string) => drive.set({ ...d, last: 'none', ...to }, what);
  const finish = (log: Logged[]) => {
    setScreen('home'); setTab('today'); if (!log.length) return;
    const up = reached(moves, log) && !d.hold && d.at < top;
    drive.set({ ...d, done: d.done + 1, at: up ? d.at + 1 : d.at, last: d.at === top ? 'none' : up ? 'up' : 'held' });
  };
  const go = (t: Tab) => { setTab(t); if (screen !== 'held') setScreen('home'); }, tabs = <Tabs tab={tab} onTab={go} />;

  if (screen === 'care') return <Care onBack={() => setScreen('home')} onHold={() => { setTab('today'); setScreen('held'); }} onCleared={() => setScreen('home')} />;
  if (screen === 'session') return <Session moves={moves} note={`At ${level}% of your set weights.`} onHurt={() => setScreen('care')} onDone={finish} onStop={finish} />;
  if (tab !== 'today') return <Elsewhere tab={tab} onTab={go} gap="five-weeks" share={level / 100} sets={level < 80 ? 2 : 3} moves={moves} onStart={() => { drive.set({ ...d, on: true }); setScreen('session'); }} onHurt={() => setScreen('care')} change={{ label: d.on ? 'Change the level' : 'Resume', go: () => go('today') }} />;
  if (screen === 'held') return <Held tabs={tabs} onCleared={() => setScreen('home')} />;
  const status = !d.on ? 'Off' : d.at === top ? 'At your set weights' : d.hold ? 'Holding' : 'Stepping up';
  const why = !d.on ? (d.last === 'stored' ? 'Off from today, and your goal pauses with it. This level and your set weights are stored.' : again ? 'Seven quiet days switched this off, and your goal paused with it. It starts a step lower than before. Nothing needs making up.' : 'Off since 8 December, and your set weights are stored. Each workout you finish takes one step up.')
    : d.last === 'up' ? `You finished every set, so ${day.words} went up a step.` : d.last === 'held' ? (d.hold ? `Holding, so ${day.words} stays here.` : `The last workout stopped a little short, so ${day.words} stays here. Step up anyway if you want.`) : d.at === top ? 'This is the plan as it was. Nothing steps up from here.' : d.hold ? 'Every workout stays at this level until you let go.' : `Finish each workout and the set weights are back on ${workout(from + top - d.at).words} ${workout(from + top - d.at).date}.`;
  return (
    <Page tabs={tabs} gap={short ? 10 : 18} foot={d.on ? <Button testID="sbk-start" label={`Start ${day.words}, about ${minutes(setsIn(moves))} min`} onPress={() => setScreen('session')} /> : <Button testID="sbk-resume" label={`Resume at ${level}%`} onPress={() => put({ on: true }, `Resumed at ${level}%.`)} />}>
      <Box row between gap={10}><Txt role="small" soft flex>{`${day.words} ${day.date}, week ${thisWeek((again ? 1 : 0) + Math.floor(d.done / 3))}`}</Txt><Box x={14} y={5} round={16} bg={d.on ? skin.tint : skin.quiet}><Txt role="small" strong color={d.on ? skin.accent : skin.soft} live>{status}</Txt></Box></Box>
      <Box row gap={14}><Txt role="huge" header label={`${level} percent of your set weights`}>{`${level}%`}</Txt><Txt soft flex>of the weights you had set</Txt></Box>
      <Climb from={from} at={d.at} on={d.on} hold={d.hold} height={short ? 84 : 138} />
      <Txt>{why}</Txt>
      <Box row gap={8}>
        <Key testID="sbk-down" label="Down" disabled={d.at === 0} onPress={() => put({ at: d.at - 1 }, `Down to ${STEPS[d.at - 1]}%.`)} />
        <Key testID="sbk-hold" label={d.hold ? 'Holding' : 'Hold'} on={d.hold} disabled={!d.on || d.at === top} onPress={() => put({ hold: !d.hold }, d.hold ? 'Stepping up again.' : `Holding at ${level}% until you say so.`)} />
        <Key testID="sbk-up" label="Up" disabled={d.at === top} onPress={() => put({ at: d.at + 1 }, `Up to ${STEPS[d.at + 1]}%.`)} />
      </Box>
      <Undo what={drive.what} onUndo={drive.undo} />
      <Box row gap={18} style={HIGH}>{moves.map((m) => <Box key={m.id} flex><Txt role="number" size={22}>{m.kg === null ? `${m.reps} reps` : kilos(m.kg)}</Txt><Txt role="small" soft>{`${shortName(m.id)}${lift(m.id).kg !== m.kg ? `, set ${lift(m.id).kg}` : ''}`}</Txt></Box>)}</Box>
      <Box row wrap gap={18}>{d.at < top ? <Word testID="sbk-straight" label="Straight to set weights" onPress={() => put({ on: true, at: top, hold: false }, 'At your set weights.')} /> : null}{d.on ? <Word testID="sbk-off" label="Switch off for now" onPress={() => put({ on: false, hold: false, last: 'stored' }, 'Switched off.')} /> : null}</Box>
      <CareLink onPress={() => setScreen('care')} />
      <Fold testID="sbk-how" title="How this works" open={how} onPress={() => setHow(!how)}><Txt soft>{`Finish every set and ${next.words} goes up 10 points. Stop early and it stays. After seven quiet days it switches off and your weekly goal pauses. The levels are a cautious suggestion, not a measure of your strength.`}</Txt></Fold>
    </Page>
  );
}
/** Three keys that never move. */
function Key({ label, onPress, on, disabled, testID }: { label: string; onPress: () => void; on?: boolean; disabled?: boolean; testID: string }) {
  const { skin } = useUI();
  return <Tap testID={testID} label={label} selected={on} disabled={disabled} onPress={onPress} flex center middle minH={52} round={skin.radius} bg={on ? skin.tint : skin.quiet}><Txt strong color={on ? skin.accent : skin.ink}>{label}</Txt></Tap>;
}
/** The workouts ahead as one climb. Holding makes the ground level; it reaches the top where the set weights are. */
function Climb({ from, at, on, hold, height }: { from: number; at: number; on: boolean; hold: boolean; height: number }) {
  const { skin } = useUI();
  return (
    <Box row style={LOW}>
      {Array.from({ length: AHEAD }, (_, i) => { const level = STEPS[hold ? at : Math.min(STEPS.length - 1, at + i)], w = workout(from + i); return <Stair key={i} level={level} height={height} day={w.short} first={i === 0} last={i === AHEAD - 1} line={!on ? skin.line : i === 0 ? skin.accent : skin.mat} fill={i === 0 && on ? skin.tint : skin.quiet} />; })}
    </Box>
  );
}
function Stair({ level, height, day, first, last, line, fill }: { level: number; height: number; day: string; first: boolean; last: boolean; line: string; fill: string }) {
  const { skin } = useUI(), v = useGlide(34 + ((level - 50) / 50) * (height - 34));
  return (
    <Box flex gap={4} h={height + 28} end>
      <Txt role="small" strong={first} color={first ? skin.ink : skin.soft} center>{level === 100 ? 'Set' : `${level}%`}</Txt>
      <Animated.View style={[boxStyle({ bg: fill, middle: true, end: true, b: 7, clip: true }), { height: v, borderTopWidth: EDGE, borderTopColor: line, borderTopLeftRadius: first ? CORNER : 0, borderTopRightRadius: last ? CORNER : 0, borderBottomLeftRadius: first ? CORNER : 0, borderBottomRightRadius: last ? CORNER : 0 }]}>
        <Txt role="small" strong={first} color={first ? skin.accent : skin.soft} center lines={1}>{day}</Txt>
      </Animated.View>
    </Box>
  );
}
const LOW = { alignItems: 'flex-end' } as const, HIGH = { alignItems: 'flex-start' } as const, AHEAD = 5, EDGE = 4, CORNER = 10;
