// Doing a part: one set at a time. The movement and its cue sit above the log, and the set, reps, weight and log controls
// stay where they are through sets, rests and corrections. Stop is one tap; what was logged counts.
import { useEffect, useRef, useState, type Dispatch } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { PersonStage } from './Person';
import { clock, doneSets, inPart, minutes, moveOf, openParts, partName, remaining, sets, target, type Action, type State } from './plan';
import { c, s, z } from './tokens';
import { Button, DayBar, glide, Press, Settle, Tick, Txt, useEnv, useLarge } from './ui';

type Props = { st: State; send: Dispatch<Action>; now: () => number };

export function Work({ st, send, now }: Props) {
  const { calm } = useEnv(), large = useLarge(), row = target(st)!, m = moveOf(row.move), editing = !!st.editing;
  const [seconds, setSeconds] = useState(() => (st.rest ? Math.ceil((st.rest - now()) / 1000) : 0)), [plays, setPlays] = useState(calm ? 0 : 1), [tips, setTips] = useState(false), [live, setLive] = useState(false);
  const shownFor = useRef(row.move), over = useRef(send); over.current = send;
  // Each new movement is shown once by itself, during the rest before it. After that only on request.
  useEffect(() => { if (shownFor.current === row.move) return; shownFor.current = row.move; setTips(false); if (!calm) setPlays((n) => n + 1); }, [row.move, calm]);
  useEffect(() => {
    if (!st.rest) return undefined;
    const end = st.rest, tick = () => { const left = Math.ceil((end - now()) / 1000); if (left <= 0) over.current({ type: 'rest-over' }); else setSeconds(left); };
    tick(); const id = setInterval(tick, 250); return () => clearInterval(id);
  }, [st.rest, now]);
  const resting = !!st.rest && !editing, tone = resting ? c.rest : c.work, mine = st.sets.filter((r) => r.move === row.move && !r.out).sort((a, b) => a.n - b.n);
  const title = editing ? `${m.name}, set ${row.n}` : resting ? `Rest ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : m.name;
  const line = editing ? 'Change what you did, then save it.' : resting ? `Next: ${m.name.toLowerCase()}, set ${row.n} of ${mine.length}` : m.cue;
  const main = editing ? `Save set ${row.n}` : resting ? `Start set ${row.n}` : `Log set ${row.n}`;
  const here = remaining(st, st.part).length;
  return (
    <View testID="sn3-work" style={[w.fill, { backgroundColor: tone }, glide(calm, 'background-color')]}>
      <View style={[w.top, large && w.wrap]}>
        <Press testID="sn3-stop" onPress={() => send({ type: 'stop' })} label="Stop here. What you logged counts." pressed={c.deepPressed} style={w.stop}><Txt role="strong" color={c.onDeep}>Stop here</Txt></Press>
        <Txt role="strong" color={c.onDeepSoft} style={w.shrink}>{`${partName(st, st.part)}, ${here} to go`}</Txt>
      </View>
      <View style={w.bar}><DayBar st={st} deep high={z.barThin} active={st.part} /></View>
      <ScrollView style={w.fill} contentContainerStyle={w.grow} bounces={false}>
        <View style={[w.stage, large && w.stageSmall]}>
          <PersonStage move={row.move} tone={tone} plays={plays} calm={calm} top={s.x8} bottom={s.x20} label={`A person doing a ${m.name.toLowerCase()}`} onLive={setLive} />
          {live && !tips ? <Press testID="sn3-show" onPress={() => setPlays((n) => n + 1)} pressed={c.deepPressed} style={w.show}><Txt role="strong" color={c.onDeep}>Show me</Txt></Press> : null}
          {tips ? (
            <Settle style={[w.tips, { backgroundColor: tone }]}>
              {m.tips.map((x) => <Txt key={x} color={c.onDeep}>{x}</Txt>)}
            </Settle>
          ) : null}
        </View>
        <View style={w.panel}>
          <Txt role="title" color={c.onDeep} header testID="sn3-title">{title}</Txt>
          <View style={[w.lineRow, large && w.stackStart]}>
            <Txt color={c.onDeep} style={large ? null : w.lineText} testID="sn3-line">{line}</Txt>
            {resting ? <Press testID="sn3-more-rest" label="Rest 30 seconds longer" pressed={c.deepPressed} onPress={() => send({ type: 'more-rest', now: now() })} style={w.aside}><Txt role="strong" color={c.onDeep} style={w.link}>+30 sec</Txt></Press>
              : editing ? <Press testID="sn3-cancel-edit" pressed={c.deepPressed} onPress={() => send({ type: 'edit', key: row.key })} style={w.aside}><Txt role="strong" color={c.onDeep} style={w.link}>Cancel</Txt></Press>
                : <Press testID="sn3-tips" expanded={tips} pressed={c.deepPressed} onPress={() => setTips(!tips)} style={w.aside}><Txt role="strong" color={c.onDeep} style={w.link}>{tips ? 'Close' : 'More tips'}</Txt></Press>}
          </View>
          <View style={w.sets}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={w.chips}>
              {mine.map((r) => {
                const on = r.key === row.key;
                return (
                  <Press key={r.key} testID={`sn3-set-${r.n}`} selected={on} pressed={c.deepPressed} onPress={() => { if (r.log) send({ type: 'edit', key: r.key }); }} hint={r.log ? 'Change this set' : undefined}
                    label={r.log ? `Set ${r.n}, done, ${r.log.reps} reps` : `Set ${r.n}${on ? ', now' : ''}`} style={[w.chip, on && w.chipOn]}>
                    <View style={w.chipIn}>{r.log ? <Tick color={on ? c.ink : c.onDeep} size={s.x16} /> : null}<Txt role="strong" color={on ? c.ink : r.log ? c.onDeep : c.onDeepSoft}>{r.log ? `${r.log.reps} reps` : `Set ${r.n}`}</Txt></View>
                  </Press>
                );
              })}
            </ScrollView>
            {st.before && !editing ? <Press testID="sn3-undo" label={`${st.note?.text}. Undo`} pressed={c.deepPressed} onPress={() => send({ type: 'undo' })} style={w.aside}><Txt role="strong" color={c.onDeep} style={w.link}>Undo</Txt></Press> : null}
          </View>
          <View style={[w.steppers, large && w.stack]}>
            <Stepper id="reps" value={String(st.draft.reps)} unit={m.unit ?? 'reps'} onStep={(by) => send({ type: 'reps', by })} />
            <Stepper id="load" value={st.draft.load === null ? null : String(st.draft.load)} unit={st.draft.load === null ? 'Bodyweight' : m.where === 'in each hand' ? 'lb per hand' : m.where ? `lb ${m.where}` : 'lb added'} onStep={(by) => send({ type: 'load', by })} />
          </View>
        </View>
      </ScrollView>
      <View style={w.foot}>
        <Button kind="pale" testID="sn3-main" label={main} onPress={() => (resting ? send({ type: 'rest-over' }) : send({ type: 'log', at: clock(new Date(now())), now: now() }))} />
      </View>
    </View>
  );
}

function Stepper({ id, value, unit, onStep }: { id: 'reps' | 'load'; value: string | null; unit: string; onStep: (by: number) => void }) {
  const what = id === 'reps' ? 'reps' : 'weight';
  return (
    <View style={w.stepper} accessibilityLabel={`${value ?? ''} ${unit}`}>
      {value === null ? null : <Press testID={`sn3-${id}-less`} label={`Less ${what}`} onPress={() => onStep(-1)} pressed={c.deepPressed} style={w.step}><Txt role="title" color={c.onDeep} style={w.sign}>−</Txt></Press>}
      <View style={w.value}>
        {value === null ? null : <Txt role="number" color={c.onDeep} testID={`sn3-${id}`}>{value}</Txt>}
        <Txt role="small" color={c.onDeepSoft} style={w.center}>{unit}</Txt>
      </View>
      <Press testID={`sn3-${id}-more`} label={`More ${what}`} onPress={() => onStep(1)} pressed={c.deepPressed} style={w.step}><Txt role="title" color={c.onDeep} style={w.sign}>+</Txt></Press>
    </View>
  );
}

/** A part is finished: its share of the day is filled in, what is left is said once, and going on or not is equal. */
export function PartDone({ st, send }: Omit<Props, 'now'>) {
  const rest = remaining(st), all = !rest.length, name = partName(st, st.part), next = openParts(st)[0], rows = inPart(st, st.part).filter((r) => r.log), out = st.sets.filter((r) => r.out).length;
  const doneParts = st.parts.map((p) => ({ p, logs: inPart(st, p.id).filter((r) => r.log) })).filter((x) => x.logs.length);
  return (
    <View testID="sn3-done" style={[w.fill, { backgroundColor: c.done }]}>
      <ScrollView style={w.fill} contentContainerStyle={w.doneBody}>
        <Settle style={w.doneWords}>
          <Txt role="display" color={c.onDeep} header>{all ? (out ? `${sets(doneSets(st).length)} done` : `All ${st.sets.length} sets done`) : `${name} done`}</Txt>
          <DayBar st={st} deep high={z.barTall} active={null} />
          <Txt role="head" color={c.onDeep}>{all ? `That is today’s workout${doneParts.length > 1 ? `, in ${doneParts.length} parts` : ''}.` : `${sets(rest.length)} to go today, about ${minutes(rest)} minutes.`}</Txt>
          {all ? doneParts.map(({ p, logs }) => (
            <View key={p.id} style={w.doneRow}><Txt color={c.onDeep} style={w.shrink}>{`${p.name}, ${sets(logs.length)}`}</Txt><Txt color={c.onDeep}>{logs[logs.length - 1].log!.at}</Txt></View>
          )) : <Txt color={c.onDeep}>{`${sets(rows.length)} counted. The rest can wait until it suits you.`}</Txt>}
          <Press testID="sn3-undo" pressed={c.deepPressed} onPress={() => send({ type: 'undo' })} style={w.undoLast}><Txt role="strong" color={c.onDeep} style={w.link}>Undo the last set</Txt></Press>
        </Settle>
      </ScrollView>
      <View style={w.doneFoot}>
        <Button kind="pale" testID="sn3-later" label={all ? 'Finish' : 'Do the rest later'} onPress={() => send({ type: 'later' })} />
        {all || !next ? null : <Button kind="deep" testID="sn3-go-on" label={`Go on to ${next.name} · ${minutes(remaining(st, next.id))} min`} onPress={() => send({ type: 'start', part: next.id })} />}
      </View>
    </View>
  );
}

const w = StyleSheet.create({
  fill: { flex: 1 }, grow: { flexGrow: 1 }, shrink: { flexShrink: 1 }, center: { textAlign: 'center' }, link: { textDecorationLine: 'underline' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: s.x12, paddingHorizontal: z.gutter, paddingBottom: s.x8 },
  stop: { backgroundColor: c.deepControl, borderRadius: z.pill, paddingHorizontal: s.x16 },
  bar: { paddingHorizontal: z.gutter },
  stage: { flex: 1, minHeight: z.least },
  show: { position: 'absolute', right: z.gutter, bottom: s.x8, paddingHorizontal: s.x16, borderRadius: z.pill, backgroundColor: c.deepControl },
  tips: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: z.gutter, paddingVertical: s.x12, gap: s.x8 },
  stageSmall: { minHeight: z.leastLarge },
  panel: { paddingHorizontal: z.gutter, paddingBottom: s.x8, gap: s.x8 }, foot: { paddingHorizontal: z.gutter, paddingBottom: s.x16 },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: s.x8, minHeight: z.target }, lineText: { flex: 1 },
  aside: { paddingHorizontal: s.x8, borderRadius: z.radius },
  sets: { flexDirection: 'row', alignItems: 'center', gap: s.x8, minHeight: z.target }, chips: { gap: s.x8 },
  chip: { borderRadius: z.pill, paddingHorizontal: s.x16, backgroundColor: c.deepControl }, chipOn: { backgroundColor: c.onDeep }, chipIn: { flexDirection: 'row', alignItems: 'center', gap: s.x4 },
  steppers: { flexDirection: 'row', gap: s.x16, paddingVertical: s.x4 }, stack: { flexDirection: 'column' }, stackStart: { flexDirection: 'column', alignItems: 'flex-start' }, wrap: { flexWrap: 'wrap' },
  stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: { width: z.target, height: z.target, borderRadius: z.target, alignItems: 'center', backgroundColor: c.deepControl }, sign: { marginTop: -s.x4 },
  value: { flex: 1, minHeight: z.valueWide - s.x12, alignItems: 'center', justifyContent: 'center' },
  doneBody: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: z.gutter }, doneWords: { gap: s.x16 },
  doneRow: { flexDirection: 'row', justifyContent: 'space-between', gap: s.x12 }, undoLast: { alignSelf: 'flex-start', borderRadius: z.radius },
  doneFoot: { paddingHorizontal: z.gutter, paddingBottom: s.x16, gap: s.x8 },
});
