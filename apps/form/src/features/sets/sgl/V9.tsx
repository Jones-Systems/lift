// 9. Clinical: three readings. What you say, what you did and what you lift stand on one timeline, each on its own scale, and
// are never added up. Dragging across reads any week. When they disagree, the app says so. The pattern is a multitrack editor.
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { CoachTab, DateLine, PlanTab, ProgressTab, TodaysWorkout, WorkoutTab } from './app';
import { amount, GOAL_LIST, GOALS, MOVES, movesIn, useKept, worrying, type MoveId, type VersionProps } from './data';
import { k } from './tokens';
import { Appear, Btn, Changed, Chip, Chips, Col, Field, Page, Pair, Pic, Row, SeeSomeone, Step, T, Tap, useFrame, useLook, type TabId } from './ui';

type Week = { date: string; say: number | null; did: string | null; note?: string };
type Kept = { goal: string | null; move: MoveId; moves: MoveId[]; weeks: Week[]; status: 'on' | 'away' | 'done' };
const DATES = ['4 Jan', '11 Jan', '18 Jan', '25 Jan', '1 Feb', '8 Feb', '15 Feb', '22 Feb', '1 Mar'], SAY = [3, 3, 4, 4, 5, 4, 5, 5, null], DID = [null, 'Two stops', null, 'One stop', null, null, 'One stop', 'No stops, light bags', null];
const NOTES: Record<number, string> = { 5: 'Slept badly most of the week' }, WHYS = ['Slept badly', 'Heavier bags', 'Out of breath first', 'A busy week', 'It hurt'];
const seed = (start: VersionProps['start']): Kept => {
  const weeks = DATES.map((date, i) => ({ date, say: SAY[i], did: DID[i], note: NOTES[i] })), on: Kept = { goal: GOALS.stairs.short, move: 'carry', moves: ['carry', 'lunge'], weeks, status: 'on' };
  if (start === 'none') return { ...on, goal: null, weeks: DATES.map((date) => ({ date, say: null, did: null })) };
  if (start === 'new') return { ...on, weeks: DATES.map((date, i) => ({ date, say: i === 8 ? 4 : null, did: null })) };
  if (start === 'hard') return { ...on, weeks: weeks.map((w, i) => (i === 7 ? { ...w, say: 4, did: 'Two stops' } : i === 8 ? { ...w, say: 3, did: null } : w)) };
  return { ...on, status: start === 'paused' ? 'away' : start === 'done' ? 'done' : 'on' };
};
const LANE = 66, PAD = 12;
/** What the three readings do between the first answer and the chosen week, in one plain sentence. */
export function together(weeks: readonly Week[], at: number, move: MoveId): string {
  const said = weeks.slice(0, at + 1).filter((w) => w.say !== null), a = said[0]?.say, b = said.at(-1)?.say, up = (MOVES[move].history[at] ?? 0) - (MOVES[move].history[0] ?? 0);
  if (said.length < 2 || a == null || b == null) return 'One answer from you so far, so there is nothing to put beside the weights yet.';
  if (b > a && up > 0) return 'You lift more, and you say it goes easier. They moved the same way. That doesn’t prove one caused the other.';
  if (b <= a && up > 0) return 'You lift more, and you don’t say it goes easier. That is common enough: the stairs ask for things this weight doesn’t show.';
  if (b > a) return 'You say it goes easier, with the same weight as before. Your view counts here, not the bar.';
  return 'Neither has moved much yet.';
}

export default function V9({ start }: VersionProps) {
  const look = useLook(), { width } = useFrame(), { s, change: set, undo, said, quiet } = useKept<Kept>(seed(start)), last = s.weeks.length - 1;
  const [tab, setTab] = useState<TabId>('progress'), [at, setAt] = useState(last), [adding, setAdding] = useState(false), [say, setSay] = useState(5), [did, setDid] = useState<string | null>(null), [why, setWhy] = useState<string | null>(null), [worry, setWorry] = useState(false), [list, setList] = useState(false), [menu, setMenu] = useState(false), [words, setWords] = useState<string | null>(null);
  const w = width - look.gutter * 2 - 32, x = (i: number) => PAD + i / last * (w - PAD * 2), pick = (px: number) => { quiet(); setAt(Math.max(0, Math.min(last, Math.round((px - PAD) / (w - PAD * 2) * last)))); }, week = s.weeks[at], hist = MOVES[s.move].history, top = Math.max(...hist) * 1.1;
  const latest = week.say ?? s.weeks.slice(0, at).filter((q) => q.say !== null).at(-1)?.say ?? null, saidAt = week.say !== null, asks = s.goal !== null && s.status === 'on' && s.weeks[last].say === null;
  const save = () => { set({ weeks: s.weeks.map((q, i) => (i === last ? { ...q, say, did, note: why ?? undefined } : q)) }, 'This week is on the timeline.'); setAdding(false); setAt(last); };
  const pickGoal = (name: string, moves: MoveId[]) => { set({ goal: name, moves: moves.length ? moves : ['squat'], move: moves[0] ?? 'squat', weeks: DATES.map((date) => ({ date, say: null, did: null })), status: 'on' }, 'Set. The first answer is this week’s.'); setWords(null); setAt(last); };

  const lane = (name: string, value: string, sub: string, draw: (y: (n: number, max: number) => number) => React.ReactNode, id: string) => (
    <Col g={2} testID={`sgl-lane-${id}`}>
      <Pair between base g={10}><T v="small" c="mute">{name}</T><Row base wrap g={6} style={{ flexShrink: 1 }}><T v="head" serif>{value}</T>{sub ? <T v="small" c="mute">{sub}</T> : null}</Row></Pair>
      <View pointerEvents="none"><Svg width={w} height={LANE}><Line x1={x(at)} x2={x(at)} y1={0} y2={LANE} stroke={look.mid} strokeWidth={k.hair} />{draw((n, max) => PAD + (1 - n / max) * (LANE - PAD * 2))}</Svg></View>
    </Col>
  );
  const line = (points: { i: number; n: number }[], max: number, y: (n: number, max: number) => number) => <><Line x1={0} x2={w} y1={y(0, 1)} y2={y(0, 1)} stroke={look.line} strokeWidth={k.hair} /><Polyline points={points.map((p) => `${x(p.i)},${y(p.n, max)}`).join(' ')} fill="none" stroke={look.accent} strokeWidth={k.stroke} strokeLinejoin="round" />{points.map((p) => <Circle key={p.i} cx={x(p.i)} cy={y(p.n, max)} r={p.i === at ? 6.5 : 3.5} fill={look.accent} stroke={look.panel} strokeWidth={k.stroke} />)}</>;

  if (tab === 'today') return <Page tab="today" onTab={setTab} title="Legs and pulling"><DateLine /><TodaysWorkout onOpen={() => setTab('workout')} />{asks ? <Tap onPress={() => { setTab('progress'); setAdding(true); }} p={16} r={look.radius} bg={look.tint} testID="sgl-ask-today"><Row g={12}><Col flex><T v="strong">{s.goal}</T><T v="small" c="mute">One answer for this week</T></Col><Pic name="arrow-right" c={look.accent} size={k.iconSmall} /></Row></Tap> : null}</Page>;
  if (tab === 'plan') return <PlanTab onTab={setTab} />;
  if (tab === 'workout') return <WorkoutTab onTab={setTab} />;
  if (tab === 'coach') return <CoachTab onTab={setTab} />;
  if (words !== null) return (
    <Page back={() => { setWords(null); setWorry(false); }} foot={worry ? null : <Btn label="Follow this one" disabled={words.trim().length < 5} onPress={() => (worrying(words) ? setWorry(true) : pickGoal(words.trim(), GOAL_LIST.find((g) => g.short === words)?.parts.flatMap((p) => p.moves).filter((m, i, a) => a.indexOf(m) === i).slice(0, 2) ?? movesIn(words)))} testID="sgl-add" />}>
      {worry ? <SeeSomeone onBack={() => { setWorry(false); setWords(''); }} /> : <><T v="title" header>What would you like to follow?</T><Field one value={words} onChange={setWords} label="Something from your own life" placeholder="Getting the boat up the slipway" testID="sgl-goal-words" /><Chips>{GOAL_LIST.map((g) => <Chip key={g.id} label={g.short} on={words === g.short} onPress={() => setWords(g.short)} testID={`sgl-example-${g.id}`} />)}</Chips><T v="small" c="mute">One at a time. Form keeps three readings of it apart: what you say, what you did and what you lift.</T></>}
    </Page>
  );
  if (!s.goal) return <ProgressTab onTab={setTab} extra={<><Changed text={said} onUndo={undo} /><Col g={10} p={16} r={look.radius} bg={look.tint}><T v="strong">What do you want this for?</T><T v="small" c="mute">Follow one thing from your own life next to your weights.</T><Btn label="Choose one" onPress={() => { quiet(); setWords(''); }} testID="sgl-start" /></Col></>} />;
  return (
    <Page tab="progress" onTab={(t) => { quiet(); setTab(t); }} testID="sgl-v9" g={12} foot={asks && !adding ? <Btn label="Add this week" onPress={() => { quiet(); setAdding(true); setSay(latest ?? 5); setDid(null); setWhy(null); }} testID="sgl-add-week" /> : null}>
      <Row between><T v="title" header flex>{s.goal}</T><Tap onPress={() => setMenu(!menu)} open={menu} label="Change what you follow" center w={k.tap} testID="sgl-menu"><Pic name="ellipsis" c={look.accent} /></Tap></Row>
      {menu ? <Appear><Col px={16} py={6} r={look.radius} bg={look.soft}>
        <Btn kind="text" label="Follow something else" onPress={() => { setMenu(false); quiet(); setWords(''); }} testID="sgl-change" />
        {s.status === 'on' ? <><Btn kind="text" label="Rest it for a while" onPress={() => { setMenu(false); set({ status: 'away' }, 'Resting. No weekly question, and the empty weeks don’t count.'); }} testID="sgl-away" /><Btn kind="text" label="I can do this now" onPress={() => { setMenu(false); set({ status: 'done' }, 'Finished, by your own account.'); }} testID="sgl-finish" /></> : null}
      </Col></Appear> : null}
      <Changed text={said} onUndo={undo} />
      {s.status === 'away' && !said ? <Row between g={10}><T c="mute" flex>Resting.</T><Btn wide={false} kind="text" label="Start again from today" onPress={() => set({ status: 'on' }, 'Started again from this week.')} testID="sgl-pick-up" /></Row> : null}
      {s.status === 'done' ? <Col g={8}><T c="mute">You said you can do this now. The timeline stays as it was.</T><Btn label="Follow something new" onPress={() => { quiet(); setWords(''); }} testID="sgl-next-one" /></Col> : null}
      {adding ? <Appear><Col g={12} p={16} r={look.radius} bg={look.tint}>{worry ? <SeeSomeone onHold={() => { setWorry(false); setAdding(false); set({ status: 'away' }, 'On hold.'); }} onBack={() => { setWorry(false); setWhy(null); }} /> : <>
        <Row between g={8}><Col flex><T v="strong">How does it go?</T><T v="small" c="mute">0 can’t, 10 no trouble</T></Col><Step what="how it goes" value={String(say)} onLess={() => setSay(say - 1)} onMore={() => setSay(say + 1)} lessOff={say <= 0} moreOff={say >= 10} /></Row>
        <T v="strong">Did it this week?</T><Chips>{['No stops', 'One stop', 'Two stops', 'Not this week'].map((d) => <Chip key={d} bg={look.panel} label={d} on={d === 'Not this week' ? did === null : did === d} onPress={() => setDid(d === 'Not this week' ? null : d)} testID={`sgl-did-${d.replace(/\W/g, '')}`} />)}</Chips>
        {latest !== null && say < latest ? <Appear><Col g={8}><T v="strong">Lower than before. Anything behind it?</T><Chips>{WHYS.map((q, i) => <Chip key={q} bg={look.panel} label={q} on={why === q} onPress={() => { setWhy(q); if (i === 4) setWorry(true); }} testID={`sgl-why-${i}`} />)}</Chips></Col></Appear> : null}
        <Pair g={8}><Col flex><Btn kind="quiet" label="Not now" onPress={() => setAdding(false)} /></Col><Col flex><Btn label="Save" onPress={save} testID="sgl-save" /></Col></Pair>
      </>}</Col></Appear> : null}
      <Col p={16} r={look.radius} bg={look.panel} g={8} style={{ boxShadow: k.shadow } as object}>
        <Row between><T v="strong" c="accent">{at === last ? 'This week' : `Week of ${week.date}`}</T><Tap onPress={() => setList(!list)} testID="sgl-list"><T v="small" c="accent">{list ? 'As lines' : 'As a list'}</T></Tap></Row>
        {list ? <Col g={8}>{s.weeks.map((q, i) => <Col key={q.date} g={0}><T v="strong">{q.date}</T><T v="small">{`${q.say === null ? 'No answer' : `You said ${q.say}`}. ${q.did ?? 'Not noted'}. ${MOVES[s.move].name} ${hist[i]} ${MOVES[s.move].unit}.${q.note ? ` ${q.note}.` : ''}`}</T></Col>)}</Col> : (
          <View testID="sgl-timeline" accessible accessibilityRole="adjustable" accessibilityLabel="Timeline of nine weeks. Drag to read a week, or use the list." onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={(e) => pick(e.nativeEvent.locationX)} onResponderMove={(e) => pick(e.nativeEvent.locationX)}>
            <View pointerEvents="none"><Col g={6}>
              {lane('You say', latest === null ? '–' : `${latest}`, latest === null ? 'no answer yet' : saidAt ? 'of 10' : 'of 10, last answer', (y) => line(s.weeks.flatMap((q, i) => (q.say === null ? [] : [{ i, n: q.say }])), 10, y), 'say')}
              {lane('You did', week.did ?? 'Not noted', '', (y) => <><Line x1={0} x2={w} y1={y(0.5, 1)} y2={y(0.5, 1)} stroke={look.line} strokeWidth={k.hair} />{s.weeks.map((q, i) => (q.did ? <Circle key={i} cx={x(i)} cy={y(0.5, 1)} r={i === at ? 9 : 6.5} fill={look.accent} stroke={look.panel} strokeWidth={k.stroke} /> : null))}</>, 'did')}
              {lane('You lift', amount(s.move, at), MOVES[s.move].plain, (y) => line(hist.map((n, i) => ({ i, n })), top, y), 'lift')}
            </Col></View>
          </View>)}
        {list ? null : <Row between><T v="tag" c="mute">{DATES[0]}</T><T v="tag" c="mute">{DATES[last]}</T></Row>}
        {week.note && !list ? <T v="small" c="mute">{`Your note: ${week.note.toLowerCase()}.`}</T> : null}
      </Col>
      {s.moves.length > 1 ? <Row g={8} wrap>{s.moves.map((m) => <Chip key={m} label={MOVES[m].name} on={s.move === m} onPress={() => { quiet(); set({ move: m }); }} testID={`sgl-move-${m}`} />)}</Row> : null}
      <Col g={3}><T v="strong">Read together</T><T testID="sgl-together">{together(s.weeks, at, s.move)}</T></Col>
    </Page>
  );
}
