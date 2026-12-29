// 2. Two halves. A full workout above, a short snack below; the one you touch grows and the other folds to a line. In a
// workout the split stays: the movement above, half figure and half words, and the log below.
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { clock, dayName, SNACK, TODAY } from './data';
import { Btn, Enter, Fill, IconBtn, k, Leave, LengthChips, LogBtn, LogSteps, Month, Note, Row, SetsAcross, T, useEased, useEnv, useSnack, useWork, WeekRow } from './kit';
import { SNACK_WORDS, useLead } from './lead';
import { c, gutter, r } from './look';
import { Felt, Figure, MoveLine, Screen, Scroll, useFinish } from './parts';
import { useToday } from './state';

export function V2() { const { s } = useToday(); return s.view === 'workout' ? <Work /> : s.view === 'snack' ? <Snack /> : s.view === 'finish' ? <Finish /> : <Halves />; }
type Half = 'workout' | 'snack' | null;

function Halves() {
  const { s, act, day, moves } = useToday(), { short, big } = useEnv(), listLead = useLead(true), [grown, setGrown] = useState<Half>(s.view === 'preview' ? 'workout' : null), [month, setMonth] = useState(false);
  useEffect(() => { if (s.view === 'preview') setGrown('workout'); }, [s.view]);
  useEffect(() => { if (s.view !== 'preview') setGrown(null); }, [s.selected]); // eslint-disable-line react-hooks/exhaustive-deps
  const upper = useEased(grown === 'workout' ? 100 : grown === 'snack' ? 0 : 58), lower = useEased(grown === 'snack' ? 100 : grown === 'workout' ? 0 : 42), lead = listLead, workout = lead.kind === 'workout' || lead.kind === 'later';
  const today = day.date === TODAY, close = () => { setGrown(null); if (s.view === 'preview') act({ type: 'back' }); };
  return (
    <Screen>
      <Row style={{ paddingHorizontal: gutter, justifyContent: 'space-between' }}><T strong v="lead">{`${dayName(day.date)}, ${day.date} October`}</T><IconBtn testID="lt3-month" tone="clear" icon={month ? 'x' : 'calendar-days'} label={month ? 'Close the month' : 'Open the month'} onPress={() => setMonth(!month)} /></Row>
      {month ? <Enter y={-10} style={{ paddingHorizontal: 12 }}><Month high={44} onPick={(d) => { act({ type: 'select', date: d }); setMonth(false); }} /></Enter> : grown && short ? null : <WeekRow style={{ paddingHorizontal: 12 }} />}
      <View style={{ flex: 1, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6, gap: 8 }}>
        <Animated.View style={{ flexGrow: upper, flexShrink: 1, flexBasis: grown === 'snack' ? 60 : 0, minHeight: 60, backgroundColor: c.quiet, borderRadius: r.big, overflow: 'hidden' }}>
          {grown === 'snack' ? <Folded title={lead.title} side={workout ? `${day.length} min` : ''} onPress={() => setGrown(workout ? 'workout' : null)} testID="lt3-unfold-workout" />
            : <><Scroll inside={{ padding: 20, paddingBottom: 10, gap: 6 }}>
              <Row style={{ alignItems: 'flex-start' }}><T v="title" display header style={k.fill}>{lead.title}</T>{grown ? <IconBtn testID="lt3-shrink" tone="white" icon="chevron-up" label="Show both halves" onPress={close} style={{ marginTop: -6, marginRight: -6 }} /> : null}</Row>
              <T soft>{lead.line}</T><Note at={['day', 'time', 'length', 'body']} />
              {grown === 'workout' ? <Enter style={{ gap: 14, paddingTop: 6 }}><View>{moves.map((m) => <MoveLine key={m.id} m={m} length={day.length} />)}</View><LengthChips panel /><Row wrap gap={22}>{lead.others.map((o) => <Btn key={o.id} testID={`lt3-${o.id}`} tone="text" onPress={o.run}>{o.label}</Btn>)}</Row></Enter> : null}
              {!grown && workout && !short && !big ? <View style={{ paddingTop: 10, gap: 5 }}>{moves.map((m) => <T key={m.id} v="lead" lines={1}>{m.name}</T>)}</View> : null}
              <Fill />
              {grown === 'workout' ? null
                : <Row gap={18} wrap>{workout ? <Btn testID="lt3-open" onPress={() => setGrown('workout')} style={k.fill}>See the workout</Btn> : lead.main && lead.main.id !== 'snack' ? <Btn testID={`lt3-${lead.main.id}`} onPress={lead.main.run}>{lead.main.label}</Btn> : null}{!workout ? lead.others.filter((o) => o.id !== 'snack').map((o) => <Btn key={o.id} testID={`lt3-${o.id}`} tone="text" onPress={o.run}>{o.label}</Btn>) : null}</Row>}
            </Scroll>{grown === 'workout' && lead.main ? <View style={{ padding: 14, paddingTop: 4 }}><Btn testID={`lt3-${lead.main.id}`} onPress={lead.main.run}>{lead.main.label}</Btn></View> : null}</>}
        </Animated.View>
        <Animated.View style={{ flexGrow: lower, flexShrink: 1, flexBasis: grown === 'workout' ? 60 : 0, minHeight: 60, backgroundColor: c.mint, borderRadius: r.big, overflow: 'hidden' }}>
          {grown === 'workout' ? <Folded title="A snack instead" side="4 min" onPress={() => setGrown('snack')} testID="lt3-unfold-snack" />
            : <Row gap={0} style={{ flex: 1, alignItems: 'stretch' }}>
              <View style={{ flex: 3, padding: 20, paddingRight: 0, gap: 6 }}>
                <T v="head" strong>{day.snack && today ? 'Snack done' : '4-minute snack'}</T>{big && !grown ? null : <T soft lines={grown ? undefined : 3}>{grown ? 'No equipment. Stop whenever you like.' : SNACK_WORDS}</T>}
                {grown ? <Enter style={{ gap: 12, paddingTop: 8 }}>{SNACK.map((p) => <View key={p.id}><T strong>{p.name}</T><T soft v="small">{p.cue}</T></View>)}</Enter> : null}
                <Fill /><Row gap={6}><Btn testID="lt3-snack" tone={workout && !grown ? 'white' : 'green'} onPress={() => act({ type: 'snack' })} style={{ paddingHorizontal: 26 }}>Start snack</Btn>{grown ? null : <IconBtn testID="lt3-grow-snack" tone="clear" icon="chevron-up" label="What is in the snack" onPress={() => setGrown('snack')} />}</Row>
              </View>
              {big ? null : <Figure move="calf-raise" ground={c.mint} mat="#cbded7" style={{ flex: 2 }} />}
            </Row>}
        </Animated.View>
      </View>
    </Screen>
  );
}
const Folded = ({ title, side, onPress, testID }: { title: string; side: string; onPress: () => void; testID: string }): ReactNode => <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${title}. Open`} onPress={onPress} style={{ flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 10 }}><T strong v="lead" style={k.fill} lines={1}>{title}</T><T soft>{side}</T></Pressable>;

function Work() {
  const w = useWork(), { big } = useEnv(); if (!w) return null; const { x, m, act } = w, step = (by: number) => act({ type: 'go', move: (x.move + by + x.moves.length) % x.moves.length });
  return (
    <Screen flush>
      <Split left={<Figure move={m.id} ground={c.quiet} mat="#cfdadd" style={k.fill} />} head={<Row gap={6}><Leave style={{ backgroundColor: c.white }} /><T soft style={k.fill} center>{`${x.move + 1} of ${x.moves.length}, ${clock(x.seconds)}`}</T><Btn testID="lt3-finish" tone="text" onPress={() => act({ type: 'finish' })}>Finish</Btn></Row>}>
        <T v="head" display header>{m.name}</T><T v="lead">{m.cue}</T>{big ? null : <T soft v="small">{m.more}</T>}<Row gap={8}><IconBtn testID="lt3-prev" tone="white" icon="chevron-left" label="Previous movement" onPress={() => step(-1)} /><IconBtn testID="lt3-nextmove" tone="white" icon="chevron-right" label="Next movement" onPress={() => step(1)} /></Row>
      </Split>
      <View style={{ paddingHorizontal: gutter, paddingTop: 10, gap: 10 }}><Row style={{ justifyContent: 'space-between' }}><T strong v="lead" live>{w.line}</T><T soft>{w.aim}</T></Row><SetsAcross /><Row gap={14}><LogSteps /></Row><LogBtn /><Note at="set" keep /></View>
    </Screen>
  );
}
function Split({ left, head, children }: { left: ReactNode; head: ReactNode; children: ReactNode }) {
  const { top } = useEnv();
  return <View style={{ flex: 1, backgroundColor: c.quiet, borderBottomLeftRadius: r.big, borderBottomRightRadius: r.big, overflow: 'hidden', paddingTop: top }}><View style={{ paddingHorizontal: 14 }}>{head}</View><View style={{ flex: 1, flexDirection: 'row' }}><View style={{ flex: 1 }}>{left}</View><View style={{ flex: 1 }}><Scroll inside={{ justifyContent: 'center', gap: 8, paddingLeft: 10, paddingRight: 16, flexGrow: 1 }}>{children}</Scroll></View></View></View>;
}
function Snack() {
  const n = useSnack(), { top } = useEnv(); if (!n) return null;
  return <Screen flush><View style={{ flex: 1, backgroundColor: c.mint, borderBottomLeftRadius: r.big, borderBottomRightRadius: r.big, overflow: 'hidden', paddingTop: top }}><Row style={{ paddingHorizontal: 14, justifyContent: 'space-between' }}><IconBtn testID="lt3-snack-stop" tone="white" icon="x" label="Stop the snack" onPress={() => n.act({ type: 'snack-stop' })} /><T soft>{`${n.part + 1} of ${n.total}`}</T></Row><Figure move={n.move.id} ground={c.mint} mat="#cbded7" style={k.fill} /></View>
    <View style={{ paddingHorizontal: gutter, paddingTop: 16, gap: 10 }}><Row style={{ alignItems: 'flex-start' }}><Fill><T v="title" display header>{n.move.name}</T><T v="lead">{n.move.cue}</T></Fill><T v="title" style={{ minWidth: 74, textAlign: 'right' }}>{clock(n.left)}</T></Row><T soft>{n.then ? `Then ${n.then.toLowerCase()}` : 'Last one'}</T><Row><Btn testID="lt3-snack-pause" tone="quiet" style={k.fill} onPress={() => n.act({ type: 'snack-pause' })}>{n.paused ? 'Carry on' : 'Pause'}</Btn><Btn testID="lt3-snack-next" style={k.fill} onPress={n.next}>{n.last ? 'Finish' : 'Next'}</Btn></Row></View></Screen>;
}
function Finish() {
  const f = useFinish(), { top } = useEnv();
  return <Screen flush><View style={{ flex: 1, backgroundColor: c.mint, borderBottomLeftRadius: r.big, borderBottomRightRadius: r.big, justifyContent: 'flex-end', padding: gutter, paddingTop: top, gap: 6 }}><T v="title" display header>{f.title}</T><T v="lead">{f.line}</T></View><View style={{ flex: 1, padding: gutter, paddingBottom: 0, gap: 14 }}>{f.sets ? <Felt /> : null}<T soft>{f.next}</T><Fill /><Btn testID="lt3-close" onPress={f.close}>Back to today</Btn></View></Screen>;
}
