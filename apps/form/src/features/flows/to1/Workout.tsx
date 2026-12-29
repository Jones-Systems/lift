// The workout the plan turns into. The set, rep, weight and log controls keep one place on the screen: the figure, the
// words, a rest and "less time now" all happen above them.
import { useEffect, useRef, useState, type Dispatch } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { moveInfo } from '../../../variants/d/moves';
import { Figure } from './figure/Figure';
import {
  clock, count, current, doneCount, kept, listOf, minutesLeft, nextAfter, optionOf, OPTIONS, planOf, repWords, shorter, upper, usesBar, type Action, type Session, type State,
} from './model';
import { c, d, tones } from './tokens';
import { Button, Credit, Enter, Stepper, Txt, useBig, useCalm, useRoom } from './ui';

type Props = { state: State; act: Dispatch<Action>; now: number };

/** Counts a rest down to nothing, once a second, only while there is one. */
function useRest(ends: number | null): number {
  const read = () => (ends === null ? 0 : Math.max(0, Math.ceil((ends - Date.now()) / 1000))), [left, setLeft] = useState(read);
  useEffect(() => { setLeft(read()); if (ends === null) return undefined; const id = setInterval(() => { const n = read(); setLeft(n); if (!n) clearInterval(id); }, 500); return () => clearInterval(id); }, [ends]); // eslint-disable-line react-hooks/exhaustive-deps
  return left;
}

export function Workout({ state, act, now }: Props) {
  const room = useRoom(), large = useBig(), calm = useCalm(), w = state.session!, line = current(w)!, o = optionOf(line), done = doneCount(w), set = (done[line.row] ?? 0) + 1, next = nextAfter(w), left = minutesLeft(w), rest = useRest(w.restEnds);
  const [take, setTake] = useState(0), [still, setStill] = useState(calm), sets = useRef<ScrollView | null>(null);
  useEffect(() => { setStill(calm); }, [o.move, calm]);
  useEffect(() => { sets.current?.scrollTo({ x: Math.max(0, set - 3) * (d.chip + d.x8), animated: !calm }); }, [set, calm]);
  // The tone runs to the top of the screen, behind the two buttons.
  const under = room.top - d.x12 + d.target;
  const resting = rest > 0, name = w.warmed ? o.name : 'Warm-up', mine = w.logged.filter((l) => l.row === line.row), lead = !!w.before || (w.warmed && w.logged.length > 0);
  const rested = `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`;
  const say = w.before ? `Shortened to ${left} minutes.${resting ? ` Rest, ${rested}.` : ''}` : !w.warmed ? `${w.warm} minutes. Move until you feel warm.` : resting ? `Rest, ${rested} to go. Start sooner if you’re ready.` : moveInfo(o.move).cue;
  const controls = w.warmed ? (
    <>
      <ScrollView ref={sets} horizontal showsHorizontalScrollIndicator={false} style={s.flat} contentContainerStyle={s.sets}>
        {Array.from({ length: line.sets }, (_, i) => { const l = mine[i], on = i === set - 1; return (
          <View key={i} testID={`to1-set-${i + 1}`} accessible accessibilityLabel={`Set ${i + 1}, ${l ? `done, ${l.reps} reps` : on ? 'now' : 'to come'}`} style={[s.chip, l && s.chipDone, on && s.chipOn]}>
            <Txt role="small" color={on ? c.ink : c.onDeepSoft}>{`Set ${i + 1}`}</Txt><Txt strong={on || !!l} color={on ? c.ink : l ? c.onDeep : c.onDeepSoft}>{l ? `${l.reps}${l.kg === null ? ' reps' : ` × ${l.kg}`}` : on ? 'Now' : `${o.reps} reps`}</Txt>
          </View>
        ); })}
      </ScrollView>
      <View style={[s.pair, large && s.stack]}>
        <Stepper deep testID="to1-reps" style={s.half} value={`${w.draft.reps}`} label={o.each ? 'reps a side' : 'reps'} less="One rep less" more="One rep more" onChange={(by) => act({ type: 'draft', field: 'reps', by })} />
        {w.draft.kg === null ? <View style={[s.half, s.body]}><Txt strong color={c.onDeep} center>Bodyweight</Txt></View>
          : <Stepper deep testID="to1-kg" style={s.half} value={`${w.draft.kg}`} label={o.pair ? 'kg each' : 'kg'} less="Less weight" more="More weight" onChange={(by) => act({ type: 'draft', field: 'kg', by })} />}
      </View>
      <Button kind="onDeep" label={`Log set ${set}`} testID="to1-log" onPress={() => { act({ type: 'log', now: Date.now() }); }} />
      <Txt color={c.onDeepSoft} center style={s.next}>{next ? `Then ${optionOf(next).name.toLowerCase()}, ${count(next.sets - (done[next.row] ?? 0), 'set')}` : 'Last movement today'}</Txt>
    </>
  ) : (
    <View style={s.warm}>
      <View style={large ? s.stepsBig : s.steps}>{['March on the spot', 'Circle your arms, both ways', usesBar(w.plan) ? 'A few easy squats with just the bar' : 'A few slow, shallow squats'].map((x) => <Txt key={x} role="lead" color={c.onDeep}>{x}</Txt>)}</View>
      <Button kind="onDeep" label={`Start ${o.name.toLowerCase()}`} testID="to1-warmed" onPress={() => act({ type: 'warmed' })} />
      <Txt color={c.onDeepSoft} center style={s.next}>{`Then ${count(line.sets, 'set')}, ${repWords(o)}`}</Txt>
    </View>
  );
  const above = (
    <>
      <View style={s.bar}>
        <Button kind="plainDeep" label="Pause" testID="to1-pause" onPress={() => act({ type: 'pause' })} />
        {large ? null : <Txt testID="to1-left" color={c.onDeepSoft} style={s.leftText} center>{`${left} min to go`}</Txt>}
        <Button kind="plainDeep" label="Less time?" testID="to1-ask" hint="Shortens what is left of today" onPress={() => act({ type: 'ask' })} />
      </View>
      <View style={large ? s.stageBig : s.fill}>
        <Figure move={w.warmed ? o.move : 'reverse-lunge'} free={!w.warmed || o.kg === null} turn={w.warmed ? undefined : 0.45} tone={large ? tones.plain : tones.deep} reps={calm && !take || !w.warmed ? 0 : 2} take={take} onRest={() => setStill(true)} label={w.warmed ? `${o.name}, shown by a 3D figure` : 'A 3D figure standing ready'} style={[StyleSheet.absoluteFill, !large && { top: -under }]} top={large ? 0 : under} bottom={d.x8} />
        {still && w.warmed ? <View style={s.again}><Button kind="plainDeep" label={take || !calm ? 'Show me again' : 'Show me'} testID="to1-again" onPress={() => { setStill(false); setTake((n) => n + 1); }} /></View> : null}
      </View>
      <View style={large ? s.sayBig : s.say}>
        <View style={s.sayLine}><Txt role="title" color={c.onDeep} accessibilityRole="header" style={s.fill}>{name}</Txt>{lead ? <Button end kind="plainDeep" label={w.before ? 'Undo' : 'Undo set'} testID="to1-undo-set" onPress={() => act({ type: w.before ? 'undo-shorter' : 'undo-set' })} /> : null}</View>
        <Txt testID="to1-say" role="body" color={c.onDeep} accessibilityLiveRegion={resting ? undefined : 'polite'}>{say}</Txt>
      </View>
    </>
  );
  const body = (<>{above}<View style={[s.controls, { paddingBottom: large ? d.x16 : 0 }]}>{controls}</View><View style={s.credit}><Credit deep /></View></>);
  return (
    <Enter style={[s.fill, s.deep, { paddingTop: room.top - d.x12, paddingBottom: d.x8 }]}>
      {large ? <ScrollView style={s.fill}>{body}</ScrollView> : body}
      {w.asking ? <LessTime w={w} act={act} now={now} /> : null}
    </Enter>
  );
}

/** Asks the first question again, for what is left. It covers the figure and never the log. */
function LessTime({ w, act, now }: { w: Session; act: Dispatch<Action>; now: number }) {
  const room = useRoom(), large = useBig(), left = minutesLeft(w), choices = [5, 10, 15, 20, 30].filter((m) => m < left), done = doneCount(w), to = w.trying === null ? null : shorter(w, w.trying), after = to ? minutesLeft({ ...w, plan: to }) : left;
  const words = to ? w.plan.map((l, i) => { const was = l.sets - (done[l.row] ?? 0), is = to[i].sets - (done[l.row] ?? 0), name = optionOf(l).name; return was <= 0 ? null : { row: l.row, name, gone: is <= 0, same: is === was, text: is <= 0 ? 'not today' : is === was ? `${count(is, 'more set', 'more sets')}, as planned` : `${count(is, 'more set', 'more sets')} instead of ${was}` }; }).filter((x) => x !== null) : [];
  return (
    <Enter style={[s.panel, { paddingTop: room.top - d.x12 }]}>
      <ScrollView style={s.shrink} contentContainerStyle={s.panelIn}>
        <Txt role="title" accessibilityRole="header">How much time now?</Txt>
        <View style={s.choices} accessibilityRole="radiogroup">
          {choices.map((m) => <Button key={m} testID={`to1-try-${m}`} kind="soft" label={`${m} min`} style={[s.choice, w.trying === m && s.chosen]} onPress={() => act({ type: 'try', minutes: m })} />)}
        </View>
        {!choices.length ? <Txt>This is already the last few minutes.</Txt> : !to ? <Txt color={c.soft}>{`As planned there are ${left} minutes to go.`}</Txt> : (
          <View style={s.result}>
            {words.map((x) => <Txt key={x.row} color={x.gone ? c.faint : c.soft}><Txt strong={!x.gone} color={x.gone ? c.faint : c.ink}>{x.name}</Txt>{`, ${x.text}`}</Txt>)}
            <Txt color={c.soft}>{`${after} minutes, done by about ${clock(now + after * 60_000)}.`}</Txt>
          </View>
        )}
      </ScrollView>
      <View style={[s.panelFoot, large && s.panelFootBig]}>{to ? <Button label={`Make it ${after} min`} testID="to1-use" onPress={() => act({ type: 'use' })} style={large ? null : s.fill} /> : null}<Button kind="plain" label="Keep the plan" testID="to1-keep" onPress={() => act({ type: 'keep' })} /></View>
    </Enter>
  );
}

export function Done({ state, act }: Props) {
  const room = useRoom(), w = state.session!, done = doneCount(w), minutes = Math.max(1, Math.round(((state.finishedAt ?? w.startedAt) - w.startedAt) / 60_000)), skipped = listOf(planOf(state).filter((l) => !done[l.row]).map((l) => OPTIONS[l.row].name.toLowerCase()));
  return (
    <Enter style={[s.fill, { paddingTop: room.top }]}>
      <ScrollView style={s.fill} contentContainerStyle={s.doneIn}>
        <Txt role="title" accessibilityRole="header">That’s today done</Txt>
        <Txt role="lead" style={s.doneLead}>{`${upper(count(minutes, 'minute'))}, ${count(w.logged.length, 'set')}. Saved.`}</Txt>
        {kept(w.plan).filter((l) => done[l.row]).map((l) => { const mine = w.logged.filter((x) => x.row === l.row), o = optionOf(l); return (
          <View key={l.row} style={s.result1}><Txt role="name">{o.name}</Txt><Txt color={c.soft}>{mine.every((x) => x.kg === mine[0].kg) ? `${mine.map((x) => x.reps).join(', ')} reps${o.each ? ' a side' : ''}${mine[0].kg === null ? ', bodyweight' : ` at ${mine[0].kg} kg`}` : mine.map((x) => `${x.reps} at ${x.kg} kg`).join(', ')}</Txt></View>
        ); })}
        {skipped ? <Txt color={c.soft} style={s.doneLead}>{`You didn’t do ${skipped} today. Nothing to catch up on.`}</Txt> : null}
      </ScrollView>
      <View style={[s.foot, { paddingBottom: room.bottom }]}><Button label="Back to Today" testID="to1-again-today" onPress={() => act({ type: 'restart' })} /><Button kind="plain" label="Undo last set" testID="to1-done-undo" onPress={() => act({ type: 'undo-set' })} /></View>
    </Enter>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexGrow: 0, flexShrink: 1 }, deep: { backgroundColor: c.deep }, flat: { flexGrow: 0 },
  bar: { zIndex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: d.gutter }, leftText: { flex: 1 }, stageBig: { height: d.stageBig },
  again: { position: 'absolute', right: d.gutter, bottom: 0 }, say: { height: d.say, paddingHorizontal: d.gutter }, sayBig: { paddingHorizontal: d.gutter, paddingBottom: d.x16 }, sayLine: { flexDirection: 'row', alignItems: 'center', minHeight: d.target },
  controls: { paddingHorizontal: d.gutter, gap: d.x12 }, sets: { gap: d.x8 }, chip: { minWidth: d.chip, minHeight: d.chipHigh, borderRadius: d.x16, paddingHorizontal: d.x12, justifyContent: 'center', borderWidth: d.hair, borderColor: c.deepEdge }, chipDone: { backgroundColor: c.deepControl, borderColor: c.deepControl }, chipOn: { backgroundColor: c.paper, borderColor: c.paper },
  pair: { flexDirection: 'row', gap: d.x12 }, stack: { flexDirection: 'column' }, half: { flex: 1 }, body: { justifyContent: 'center', minHeight: d.stepper }, next: { minHeight: d.x24 },
  warm: { gap: d.x12 }, steps: { height: d.chipHigh + d.stepper + d.x12, justifyContent: 'space-between' }, stepsBig: { gap: d.x8, paddingBottom: d.x8 }, credit: { paddingHorizontal: d.gutter },
  panel: { zIndex: 2, maxHeight: '100%', position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: c.paper, borderBottomLeftRadius: d.panelRadius, borderBottomRightRadius: d.panelRadius }, panelIn: { paddingHorizontal: d.gutter, paddingTop: d.x12 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: d.x8, paddingVertical: d.x16 }, choice: { flexGrow: 1, paddingHorizontal: d.x8 }, chosen: { backgroundColor: c.quietDeep, borderWidth: d.bandGap, borderColor: c.green }, result: { gap: d.x6 }, panelFoot: { flexDirection: 'row', alignItems: 'center', gap: d.x16, paddingHorizontal: d.gutter, paddingVertical: d.x16 }, panelFootBig: { flexDirection: 'column', alignItems: 'stretch' },
  doneIn: { paddingHorizontal: d.gutter, paddingBottom: d.x16 }, doneLead: { paddingTop: d.x8, paddingBottom: d.x16 }, result1: { paddingVertical: d.x8 }, foot: { paddingHorizontal: d.gutter, paddingTop: d.x8, gap: d.x4 },
});
