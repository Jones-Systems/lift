// 3. Everything by your thumb. The top of the screen is only for reading; every control sits in one column at the lower
// corner, on the side you choose. New here: a left or right hand switch that moves the whole column.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { clock, dayName, SNACK, TODAY, type Length, weight } from './data';
import { Btn, Chip, Enter, Fill, IconBtn, k, Leave, LogBtn, LogSteps, Note, Row, T, useEnv, useSnack, useWork, WeekRow } from './kit';
import { list as listWords, useLead } from './lead';
import { c, gutter, r } from './look';
import { Felt, Figure, Screen, Scroll, setsLine, useFinish } from './parts';
import { useToday } from './state';

const COLUMN = 172;
let kept: 'left' | 'right' = 'right';
export function V3() {
  const { s } = useToday(), [hand, set] = useState(kept), swap = () => { kept = hand === 'left' ? 'right' : 'left'; set(kept); };
  const p = { hand, swap }; return s.view === 'workout' ? <Work {...p} /> : s.view === 'snack' ? <Snack {...p} /> : s.view === 'finish' ? <Finish {...p} /> : <Home {...p} />;
}
type Hand = { hand: 'left' | 'right'; swap: () => void };
/** Words on one side, the thumb's column on the other. */
function Lower({ hand, words, children }: { hand: Hand['hand']; words: ReactNode; children: ReactNode }) {
  return <View style={{ flexDirection: hand === 'right' ? 'row' : 'row-reverse', gap: 16, paddingHorizontal: 16, paddingBottom: 8, alignItems: 'stretch' }}><View style={k.fill}>{words}</View><Enter key={hand} x={hand === 'right' ? -60 : 60} y={0} style={{ width: COLUMN, gap: 8, justifyContent: 'flex-end' }}>{children}</Enter></View>;
}
const HandBtn = ({ hand, swap }: Hand) => <Btn testID="lt3-hand" tone="text" icon="chevrons-left-right" label={`Controls are on the ${hand}. Move them to the ${hand === 'left' ? 'right' : 'left'}`} onPress={swap} style={{ alignSelf: hand === 'right' ? 'flex-start' : 'flex-end', paddingHorizontal: 0 }}>{hand === 'right' ? 'Left hand' : 'Right hand'}</Btn>;
const Big = ({ children, onPress, testID }: { children: string; onPress: () => void; testID: string }) => <Btn testID={testID} onPress={onPress} style={{ minHeight: 84, borderRadius: r.big, paddingHorizontal: 12 }}>{children}</Btn>;

function Home({ hand, swap }: Hand) {
  const { s, act, day, moves } = useToday(), lead = useLead(true), list = lead.kind === 'workout' || lead.kind === 'later', { short, big } = useEnv(), step = (by: number) => act({ type: 'select', date: Math.min(31, Math.max(1, s.selected + by)) });
  return (
    <Screen>
      <WeekRow style={{ paddingHorizontal: 10 }} />
      <View style={{ paddingHorizontal: gutter, paddingTop: 8 }}><T v="title" display header>{lead.title}</T><T soft>{lead.line}</T><Note at={['day', 'time', 'length', 'body']} /></View>
      {big ? <Scroll inside={{ paddingHorizontal: gutter }}>{list ? <T>{listWords(moves)}</T> : null}{lead.others.map((o) => <Btn key={o.id} testID={`lt3-${o.id}`} tone="text" onPress={o.run} style={{ alignSelf: 'flex-start' }}>{o.label}</Btn>)}</Scroll> : short && list ? <Fill /> : <Figure move={list ? moves[0].id : SNACK[0].id} style={{ flex: 1, minHeight: 80 }} />}
      <Lower hand={hand} words={<><Fill />{big ? null : list ? <View style={{ gap: short ? 4 : 8 }}>{moves.map((m) => <View key={m.id}><T strong lines={1}>{m.name}</T>{short ? null : <T soft v="small" lines={1}>{setsLine(m, day.length)}</T>}</View>)}</View> : <T soft>{lead.kind === 'rest' ? 'A few easy minutes still count as a rest day.' : ''}</T>}<HandBtn hand={hand} swap={swap} /></>}>
        <Row gap={8} style={{ justifyContent: 'space-between' }}><IconBtn testID="lt3-day-back" icon="chevron-left" label="The day before" onPress={() => step(-1)} />{big ? null : <T strong center style={k.shrink} lines={1}>{dayName(day.date).slice(0, 9)}</T>}<IconBtn testID="lt3-day-on" icon="chevron-right" label="The day after" onPress={() => step(1)} /></Row>
        {list ? <Row gap={6}>{([10, 20, 35] as Length[]).map((n) => <Chip key={n} testID={`lt3-length-${n}`} on={day.length === n} label={`${n} minutes`} onPress={() => act({ type: 'length', length: n })} style={{ flex: 1, paddingHorizontal: 0 }}>{String(n)}</Chip>)}</Row> : null}
        {(big ? [] : lead.others.slice(0, 2)).filter((o) => o.id !== 'snack').map((o) => <Btn key={o.id} testID={`lt3-${o.id}`} tone="quiet" small onPress={o.run} style={{ paddingHorizontal: 10 }}>{o.label}</Btn>)}
        {!big && day.date === TODAY && lead.main?.id !== 'snack' ? <Btn testID="lt3-snack" tone="quiet" small onPress={() => act({ type: 'snack' })} style={{ paddingHorizontal: 10 }}>4-minute snack</Btn> : null}
        {lead.main ? <Big testID={`lt3-${lead.main.id}`} onPress={lead.main.run}>{lead.main.label}</Big> : null}
      </Lower>
    </Screen>
  );
}
function Work({ hand, swap }: Hand) {
  const w = useWork(), { short, big } = useEnv(); if (!w) return null; const { x, m, act } = w, step = (by: number) => act({ type: 'go', move: (x.move + by + x.moves.length) % x.moves.length });
  return (
    <Screen>
      <View style={{ paddingHorizontal: gutter }}><Row style={{ justifyContent: 'space-between' }}><T soft>{`Movement ${x.move + 1} of ${x.moves.length}`}</T><T soft>{clock(x.seconds)}</T></Row><T v="title" display header>{m.name}</T><T v="lead">{m.cue}</T>{short || big ? null : <T soft>{m.more}</T>}</View>
      <Figure move={m.id} style={{ flex: 1, minHeight: 80 }} />
      <Lower hand={hand} words={<View style={{ flex: 1, justifyContent: 'flex-end', gap: 6 }}><T strong v="lead" live>{w.line}</T><T soft>{w.aim}</T>{big ? null : w.marks.map((l, i) => l ? <T key={i} v="small">{`Set ${i + 1}: ${l.reps}, ${weight(l.kg)}`}</T> : null)}<View style={{ minHeight: 66 }}><ShortNote /></View><HandBtn hand={hand} swap={swap} /></View>}>
        <Row gap={6} style={{ justifyContent: 'space-between' }}><Leave /><IconBtn testID="lt3-prev" icon="chevron-left" label="Previous movement" onPress={() => step(-1)} /><IconBtn testID="lt3-nextmove" icon="chevron-right" label="Next movement" onPress={() => step(1)} /></Row>
        <Row gap={8} style={{ justifyContent: 'space-around', alignItems: 'flex-start' }}><LogSteps tall /></Row>
        <LogBtn style={{ minHeight: 84, borderRadius: r.big, paddingHorizontal: 12 }} />
        <Btn testID="lt3-finish" tone="text" onPress={() => act({ type: 'finish' })}>Finish early</Btn>
      </Lower>
    </Screen>
  );
}
/** The narrow side has room for the change in two words, with Undo under it. */
function ShortNote() { const { s, act } = useToday(); if (s.note?.place !== 'set') return null; return <View><T v="small" live>Set logged</T><Btn testID="lt3-undo" tone="text" label={`Undo: ${s.note.text}`} onPress={() => act({ type: 'undo' })} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }}>Undo</Btn></View>; }
function Snack({ hand, swap }: Hand) {
  const n = useSnack(); if (!n) return null;
  return <Screen><View style={{ paddingHorizontal: gutter }}><T soft>{`${n.part + 1} of ${n.total}`}</T><T v="title" display header>{n.move.name}</T><T v="lead">{n.move.cue}</T></View><Figure move={n.move.id} style={{ flex: 1 }} />
    <Lower hand={hand} words={<View style={{ flex: 1, justifyContent: 'flex-end' }}><T v="hero">{clock(n.left)}</T><T soft>{n.then ? `Then ${n.then.toLowerCase()}` : 'Last one'}</T><HandBtn hand={hand} swap={swap} /></View>}><Btn testID="lt3-snack-stop" tone="quiet" small onPress={() => n.act({ type: 'snack-stop' })}>Stop</Btn><Btn testID="lt3-snack-pause" tone="quiet" small onPress={() => n.act({ type: 'snack-pause' })}>{n.paused ? 'Carry on' : 'Pause'}</Btn><Big testID="lt3-snack-next" onPress={n.next}>{n.last ? 'Finish' : 'Next'}</Big></Lower></Screen>;
}
function Finish({ hand, swap }: Hand) {
  const f = useFinish();
  return <Screen><View style={{ flex: 1, paddingHorizontal: gutter, gap: 10 }}><Fill /><T v="title" display header>{f.title}</T><T v="lead">{f.line}</T><T soft>{f.next}</T><Fill />{f.sets ? <Felt /> : null}</View><Lower hand={hand} words={<View style={{ flex: 1, justifyContent: 'flex-end' }}><HandBtn hand={hand} swap={swap} /></View>}><Big testID="lt3-close" onPress={f.close}>Back to today</Big></Lower></Screen>;
}
