// 10. Changes you switch on and off. Each change is a layer over the usual plan with its price written on it before you
// touch it. One tap puts it on, one tap takes it off, in any order, and the sets at the top show the result. Learned from
// adjustment layers in photo editing: the original underneath is never touched.
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Appear, Bar, Chip, Fill, Gap, Link, Page, Person, Round, Row, Switch, T, useKit, useRoomy, useTight } from './kit';
import { count, current, fit, INFO, linesOf, minutesNow, NEXT_DAY, minutesOf, outIn, plan, refit, REST, secondsOf, setsIn, swapInfo, swapped, USUAL_CHOICES, usualSets, type Choices, type Kind, type Line } from './model';
import { Dock, NextTime, NextUp, SavedPage, waits } from './parts';
import { px, sp } from './tokens';

export function V10() {
  const { flow, act, state, skin } = useKit(), tight = useTight(), roomy = useRoomy(), line = current(flow), c = flow.choices, lines = plan(flow), [minutes, setMinutes] = useState(c.minutes ?? (state === 'short' ? 5 : 12)), [again, setAgain] = useState(false);
  if (flow.phase === 'saved') return <SavedPage note="Every switch turns itself off now. The usual plan underneath was never touched." />;
  if (flow.phase === 'next') return <NextTime title="Full-body strength" note="All switches are off." list={false}>
    <Sets lines={linesOf(again ? swapped(USUAL_CHOICES, 'bench-press', 'push-up') : USUAL_CHOICES, [])} /><Gap n={5} /><T v="head">Used on Tuesday</T>
    <Layer name="Push-ups for bench press" text={again ? `On for ${NEXT_DAY} only.` : 'Off. Turn it on if you liked it.'} on={again} onPress={() => setAgain(!again)} id="again" /></NextTime>;
  const busy = c.swaps['bench-press'], stand = busy === 'overhead-press', timed = c.minutes !== null, short = c.rest !== REST, resting = flow.phase === 'rest' || flow.phase === 'ready', benchLeft = lines.some((l) => l.slot === 'bench-press' && l.done.length < usualSets('bench-press'));
  const put = (kind: Kind, text: string, to: Choices) => act({ type: 'change', kind, text, to: refit(to, flow.saved) }), off = (kind: Kind) => { const last = [...flow.changes].reverse().find((x) => x.kind === kind); if (last) act({ type: 'undo', id: last.id, refill: kind !== 'time' }); };
  const cut = linesOf(fit(c, flow.saved, timed ? minutesNow(c, flow.saved) : minutes), flow.saved), quick = { ...c, rest: 60 }, quickLines = linesOf(refit(quick, flow.saved), flow.saved), more = setsIn(quickLines) - setsIn(lines), saves = minutesOf(secondsOf(lines, c.rest) - secondsOf(quickLines, 60));
  const step = (by: number) => { const m = Math.min(20, Math.max(3, minutes + by)); setMinutes(m); if (timed) act({ type: 'change', kind: 'time', text: `${m} minutes`, to: fit({ ...c }, flow.saved, m), more: true }); };
  return (
    <Page testID="mbg-v10" foot={<Dock />} top={line && !resting && !roomy ? <Person move={line.move} height={(tight ? 96 : 164) + px.top} top={px.top + (tight ? 0 : sp(5))} controls={!tight}><Bar over /></Person> : <Bar />}>
      <Gap n={3} />
      {!line ? <><Gap n={6} /><T v="title" heading>All sets done</T></> : resting ? <Appear key={flow.saved.length}><NextUp line={line} picture={px.thumbWide} /></Appear> : <T v="title" heading>{INFO[line.move].name}</T>}
      <Gap n={3} /><Sets lines={lines} />
      <T v="small" soft live>{`${setsIn(lines)} sets left, about ${minutesOf(secondsOf(lines, c.rest))} min`}</T><Gap n={3} />
      {benchLeft ? <Layer id="busy" name="Bench is busy" on={!!busy} onPress={() => (busy ? off('swap') : put('swap', 'Push-ups for bench press', swapped(c, 'bench-press', 'push-up')))} text={busy ? `${stand ? 'Overhead press' : 'Push-ups'} instead. ${swapInfo(busy)?.changes}` : 'Puts push-ups in. Same push, on the floor.'}>
        {busy ? <Row wrap><Chip label="On the floor" on={!stand} onPress={() => act({ type: 'change', kind: 'swap', text: 'Push-ups for bench press', to: swapped(c, 'bench-press', 'push-up'), more: true })} testID="mbg-floor" /><Chip label="Standing" on={stand} onPress={() => act({ type: 'change', kind: 'swap', text: 'Overhead press for bench press', to: swapped(c, 'bench-press', 'overhead-press'), more: true })} testID="mbg-stand" /></Row> : null}{busy ? <T v="small" soft>{`You’ll need: ${INFO[busy].space.replace(/^./, (x) => x.toLowerCase())}.`}</T> : null}
      </Layer> : null}
      <Layer id="time" name={`Only ${minutes} minutes`} on={timed} onPress={() => (timed ? off('time') : act({ type: 'change', kind: 'time', text: `${minutes} minutes`, to: fit(c, flow.saved, minutes) }))} text={setsIn(cut) || !timed ? waits(timed ? lines : cut) : 'No full set fits.'}
        beside={<Row gap={1}><Round icon="minus" size={px.target} label="One minute less" onPress={() => step(-1)} testID="mbg-minutes-minus" /><Round icon="plus" size={px.target} label="One minute more" onPress={() => step(1)} testID="mbg-minutes-plus" /></Row>} />
      <Layer id="rest" name="Shorter rests" on={short} onPress={() => (short ? off('rest') : put('rest', 'Rest 60 seconds', quick))} text={short ? '60 seconds in place of 90.' : timed ? (more > 0 ? `60 seconds, not 90. Fits ${count(more)} more ${more === 1 ? 'set' : 'sets'}.` : '60 seconds, not 90. No extra set fits.') : `60 seconds, not 90. Saves ${saves} minutes.`} />
      <View style={[v.base, { backgroundColor: skin.quiet, borderRadius: skin.radius }]}><T v="small" strong>Underneath, always kept</T><T v="small" soft>{`Your usual plan, and ${count(flow.saved.length)} saved sets.`}</T></View>
      {outIn(lines) === 0 && !busy ? null : <Link label="All switches off" icon="undo-2" onPress={() => { for (const x of [...flow.changes].reverse()) act({ type: 'undo', id: x.id }); }} testID="mbg-all-off" />}
      <Link label="Something hurts" color={skin.soft} onPress={() => act({ type: 'hurt' })} />
    </Page>
  );
}

function Layer({ name, text, on, onPress, id, beside, children }: { /** Stands by the switch, and the words go under both. */ beside?: ReactNode; name: string; text: string; on: boolean; onPress: () => void; id: string; children?: ReactNode }) {
  const { skin } = useKit(), roomy = useRoomy();
  return <View style={[v.layer, { borderBottomColor: skin.line }]}><Row top={!beside} wrap={!!beside && roomy} gap={3}><Fill><T strong>{name}</T>{beside ? null : <T v="small" soft>{text}</T>}</Fill>{beside}<Switch on={on} label={name} onPress={onPress} testID={`mbg-layer-${id}`} /></Row>{beside ? <T v="small" soft testID="mbg-waits" style={v.close}>{text}</T> : null}{children}</View>;
}
/** The result, sideways: saved sets filled, sets to do open, sets that wait faded. */
function Sets({ lines }: { lines: readonly Line[] }) {
  const { skin } = useKit(), roomy = useRoomy();
  return (
    <ScrollView style={v.strip} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={v.sets}>
      {lines.map((l) => (
        <View key={l.slot} accessible accessibilityLabel={`${INFO[l.move].name}: ${l.done.length} saved, ${l.todo} to do${l.out ? `, ${l.out} left out` : ''}`} style={l.todo + l.done.length === 0 ? v.out : undefined}>
          <Row gap={1}>{[...l.done.map((d) => ({ id: `d${d.id}`, text: String(d.reps), done: true })), ...Array.from({ length: l.todo }, (_, i) => ({ id: `t${i}`, text: String(INFO[l.move].reps), done: false }))].map((x) => <View key={x.id} style={[v.set, { backgroundColor: x.done ? skin.go : skin.clear, borderColor: skin.go }]}><T v="small" strong most={1} color={x.done ? skin.onGo : skin.ink}>{x.text}</T></View>)}
            {Array.from({ length: l.out }, (_, i) => <View key={`o${i}`} style={[v.set, v.out, { borderColor: skin.faint }]} />)}</Row>
          {roomy ? null : <T v="small" soft={l.todo === 0} strong={l.move !== l.usual}>{INFO[l.move].short}</T>}
        </View>
      ))}
    </ScrollView>
  );
}

const v = StyleSheet.create({ strip: { flexGrow: 0 },
  close: { marginTop: -sp(1.5) }, layer: { paddingVertical: sp(2.5), gap: sp(2), borderBottomWidth: px.hair }, base: { padding: sp(4), marginTop: sp(4) }, sets: { gap: sp(4), paddingBottom: sp(2) }, set: { width: px.knob, height: px.lane, borderRadius: sp(2.5), borderWidth: px.rule, alignItems: 'center', justifyContent: 'center' }, out: { opacity: px.pressed },
});
