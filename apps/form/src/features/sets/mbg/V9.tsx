// 9. Tap what's taken. The person never describes a problem: they tap the thing that isn't there, and the app matches the
// workout to what is. Learned from recipe apps that start from what is in the kitchen. Floor, support and space are part of
// the same picture.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Appear, Bar, Btn, Changed, changeOf, Chip, Fill, Gap, Icon, Link, Page, Person, Pic, Row, T, Tick, useKit, useRoom, useRoomy } from './kit';
import { current, fit, INFO, joined, linesOf, minutesOf, outIn, plan, REST, secondsOf, setsIn, swapped, SWAPS, type Gear, type Move, type Slot } from './model';
import { Dock, newMove, NextTime, NextUp, SavedPage, waits } from './parts';
import { px, sp } from './tokens';

const THINGS: readonly { id: Gear; name: string; what: string }[] = [
  { id: 'bench', name: 'Bench', what: 'to lie on' }, { id: 'bar', name: 'Bar', what: 'and its plates' }, { id: 'dumbbells', name: 'Dumbbells', what: '4 kg and 8 kg' }, { id: 'floor', name: 'Clear floor', what: '2 m by 1 m' },
];
const has = (free: ReadonlySet<Gear>, move: Move) => INFO[move].uses.every((g) => g === 'rack' || free.has(g));

export function V9() {
  const { flow, act, state } = useKit(), high = useRoom(436 + flow.changes.length * 46, 170, 420), line = current(flow), [around, setAround] = useState(state === 'changed' || state === 'short'), [free, setFree] = useState<ReadonlySet<Gear>>(() => new Set<Gear>(state === 'start' ? ['bench', 'bar', 'dumbbells', 'floor'] : state === 'short' ? ['dumbbells'] : ['bar', 'dumbbells', 'floor']));
  if (flow.phase === 'saved') return <SavedPage note="What was taken today doesn’t follow you to Friday." />;
  if (flow.phase === 'next') return <NextTime title="Full-body strength" note="Everything counts as free again until you say otherwise. This is what you’ll use."><Row wrap>{THINGS.slice(0, 3).map((x) => <Chip key={x.id} label={x.name} icon="check" onPress={() => undefined} />)}</Row><Gap n={4} /></NextTime>;
  const flip = (g: Gear) => { const next = new Set(free); if (next.has(g)) next.delete(g); else next.add(g); setFree(next); };
  if (around) return <Around free={free} flip={flip} close={() => setAround(false)} />;
  const resting = flow.phase === 'rest' || flow.phase === 'ready', swap = changeOf(flow, 'swap'), time = changeOf(flow, 'time'), left = plan(flow), info = line ? INFO[line.move] : null;
  return (
    <Page testID="mbg-v9" foot={<Dock />} top={line && !resting ? <Person move={line.move} height={high} top={px.top + px.step}><Bar over><Link label={flow.choices.minutes === null ? `${minutesOf(secondsOf(left, flow.choices.rest))} min left` : `${flow.choices.minutes} min plan`} icon="clock-3" onPress={() => setAround(true)} testID="mbg-minutes" /></Bar></Person> : <Bar />}>
      <Gap n={3} />
      {!line || !info ? <><Gap n={8} /><T v="title" heading>All sets done</T></> : (
        <>
          {resting ? <Appear key={flow.saved.length}><NextUp line={line} title={newMove(line) ? 'Get ready for' : 'Next'} /></Appear> : <><T v="title" heading>{info.name}</T><T soft>{`${info.place}. ${info.space}.`}</T></>}
          <Gap n={4} /><T v="small" soft>{newMove(line) || !resting ? 'You need these. Tap one if it’s taken.' : 'Still free? Tap it if it isn’t.'}</T><Gap n={2} />
          <Row wrap>{info.uses.filter((g) => g !== 'rack').map((g) => <Chip key={g} label={THINGS.find((x) => x.id === g)?.name ?? g} icon="check" onPress={() => { if (free.has(g)) flip(g); setAround(true); }} testID={`mbg-gear-${g}`} />)}</Row>
          <Gap n={2} />{swap ? <Changed change={swap} /> : null}{time ? <Changed change={time} text={outIn(left) ? waits(left) : time.text} /> : null}
        </>
      )}
    </Page>
  );
}

/** Everything the workout uses, and what fits it. */
function Around({ free, flip, close }: { free: ReadonlySet<Gear>; flip: (g: Gear) => void; close: () => void }) {
  const { flow, act, skin, state } = useKit(), roomy = useRoomy(), [minutes, setMinutes] = useState<number | null>(flow.choices.minutes ?? (state === 'changed' ? 12 : null)), lines = linesOf({ ...flow.choices, limit: null }, flow.saved).filter((l) => l.todo > 0), bench = lines.find((l) => l.slot === 'bench-press');
  const benchOk = has(free, 'bench-press'), matches = SWAPS.filter((x) => has(free, x.move)), [pick, setPick] = useState<Move | null>(flow.choices.swaps['bench-press'] ?? null), chosen: Move | null = benchOk ? 'bench-press' : matches.some((m) => m.move === pick) ? pick : matches[0]?.move ?? null;
  // What can be done now comes first. What needs something that is taken goes to the end, and is still there.
  const can = (slot: Slot) => (slot === 'bench-press' ? chosen !== null : has(free, slot)), order = [...flow.choices.order.filter((x) => x === 'back-squat' || can(x)), ...flow.choices.order.filter((x) => x !== 'back-squat' && !can(x))], held = lines.filter((l) => !can(l.slot)), missing = THINGS.filter((x) => !free.has(x.id));
  const swappedTo = chosen ? swapped(flow.choices, 'bench-press', chosen) : flow.choices, next = fit({ ...swappedTo, order }, flow.saved, minutes), result = linesOf(next, flow.saved), doable = result.filter((l) => l.todo > 0 && can(l.slot));
  const use = () => {
    let at = flow.choices; const step = (kind: 'swap' | 'order' | 'time', text: string, to: typeof at) => { act({ type: 'change', kind, text, to }); at = to; };
    if (chosen && (next.swaps['bench-press'] ?? null) !== (at.swaps['bench-press'] ?? null)) step('swap', chosen === 'bench-press' ? 'Bench press is back' : `${INFO[chosen].name} in for bench press`, { ...at, swaps: next.swaps });
    if (order.join() !== at.order.join()) step('order', 'What’s free comes first', { ...at, order });
    if (minutes !== at.minutes) step('time', minutes === null ? 'No time limit' : `${minutes} minutes`, { ...at, minutes, limit: next.limit, way: next.way });
    close();
  };
  return (
    <Page testID="mbg-v9-around" top={<Bar back="Back to my set" onBack={close} />} foot={doable.length ? <Btn label={`Use this, ${setsIn(doable)} sets, about ${minutesOf(secondsOf(doable, REST))} min`} onPress={use} testID="mbg-agree" /> : <Btn label="Save what I did and stop" onPress={() => act({ type: 'finish' })} />}>
      <Gap n={1} /><T v="title" heading>What’s free?</T><Gap n={3} />
      <View style={[v.things, roomy && v.thingsTall]}>
        {THINGS.map((x) => { const on = free.has(x.id); return (
          <Pressable key={x.id} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={`${x.name}, ${on ? 'free' : 'taken'}`} onPress={() => flip(x.id)} testID={`mbg-thing-${x.id}`} style={({ pressed }) => [v.thing, roomy && v.thingTall, { backgroundColor: on ? skin.tint : skin.clear, borderColor: on ? skin.tint : skin.line, borderRadius: skin.radius }, pressed && v.pressed]}>
            <Fill><T strong soft={!on}>{x.name}</T><T v="small" soft>{on ? x.what : 'Taken'}</T></Fill>{on ? <Tick /> : <Icon name="minus" size={px.icon} color={skin.soft} />}
          </Pressable>
        ); })}
      </View>
      <Gap n={5} />
      {bench && !benchOk ? <><T v="head">{matches.length ? 'In for bench press' : 'Nothing close to bench press'}</T><Gap n={1} />
        {matches.length === 0 ? <T>{`With ${joined(missing.map((x) => x.name.toLowerCase()))} taken, bench press waits until something is free.`}</T> : matches.map((m) => { const on = m.move === chosen; return (
          <Pressable key={m.move} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${INFO[m.move].name}. ${m.keeps} ${m.changes}`} onPress={() => setPick(m.move)} testID={`mbg-swap-${m.move}`} style={({ pressed }) => [v.match, pressed && v.pressed]}>
            <View style={[v.radio, { borderColor: on ? skin.go : skin.faint, backgroundColor: on ? skin.go : skin.clear }]} />{roomy ? null : <Pic move={m.move} width={px.thumbWide} height={px.thumb} />}
            <Fill><T strong>{INFO[m.move].name}</T><T v="small" soft>{on ? `${m.keeps} ${m.changes}` : INFO[m.move].place}</T></Fill>
          </Pressable>
        ); })}<Gap n={4} /></> : null}
      <T v="head">Minutes left</T><Gap n={2} />
      <Row wrap>{[8, 12, 15, null].map((m) => <Chip key={String(m)} label={m === null ? 'No limit' : String(m)} on={minutes === m} onPress={() => setMinutes(m)} testID={`mbg-time-${m}`} />)}</Row><Gap n={3} />
      <T testID="mbg-waits" live>{outIn(result) ? waits(result) : 'Everything fits.'}</T>
      {held.length ? <T v="small" soft>{`${joined(held.map((l) => INFO[l.move].name))} ${held.length === 1 ? 'needs' : 'need'} something that’s taken, so ${held.length === 1 ? 'it goes' : 'they go'} last.`}</T> : null}
      <Link label="Something hurts" color={skin.soft} onPress={() => act({ type: 'hurt' })} />
    </Page>
  );
}

const v = StyleSheet.create({
  things: { flexDirection: 'row', flexWrap: 'wrap', gap: sp(2) }, thingsTall: { flexDirection: 'column' }, thing: { flexDirection: 'row', alignItems: 'center', flexGrow: 1, flexBasis: '45%', borderWidth: px.rule, paddingHorizontal: sp(4), paddingVertical: sp(3) }, thingTall: { flexBasis: 'auto' }, pressed: { opacity: px.pressed },
  match: { flexDirection: 'row', alignItems: 'center', gap: sp(3), minHeight: px.button, paddingVertical: sp(1) }, radio: { width: px.stop, height: px.stop, borderRadius: px.round, borderWidth: px.rule },
});
