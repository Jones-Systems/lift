// 4. Two movements take turns. While one rests the other works, so more sets fit the minutes and no movement gets a shorter
// rest. The person sees both side by side for the rest of the workout. Learned from cooking two dishes at once: one on the
// stove while the other stands. The app offers it; nothing changes before the person has seen the order and what waits.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Appear, Bar, Btn, Changed, Chip, Fill, Gap, Link, Page, Person, Pic, Row, T, useKit, useRoom, useRoomy, useTight } from './kit';
import { count, Count, current, fit, INFO, inOrder, Many, linesOf, load, minutesOf, NEXT_DAY, outIn, place, plan, secondsFor, SETUP, setsIn, setWord, spec, swapInfo, swapped, TURN, WORK, type Choices, type Line, type Move, type Slot } from './model';
import { Dock, NextTime, SavedPage, waits } from './parts';
import { px, sp } from './tokens';

const PAIR: readonly [Slot, Slot] = ['bench-press', 'bent-over-row'];

export function V4() {
  const { flow, state } = useKit(), roomy = useRoomy(), high = useRoom(494 + flow.changes.length * 44, 130, 340), [planning, setPlanning] = useState<'busy' | 'time' | null>(state === 'changed' || state === 'short' ? 'busy' : null), line = current(flow), lines = plan(flow), { choices } = flow;
  if (flow.phase === 'saved') return <SavedPage note={`Taking turns ends with today. ${NEXT_DAY} goes one movement at a time, as usual.`} />;
  if (flow.phase === 'next') return <NextTime title="One at a time again" note="Your usual plan, in its usual order." />;
  if (planning) return <Plan from={planning} close={() => setPlanning(null)} />;
  if (!line) return <Page testID="mbg-v4" top={<Bar />} foot={<Dock />}><Gap n={10} /><T v="title" heading>That’s all of today’s sets</T></Page>;
  const turns = !!choices.pair && choices.pair.includes(line.slot), mates = turns ? lines.filter((l) => choices.pair?.includes(l.slot)) : [], after = lines.find((l) => l.slot !== line.slot && l.todo > 0), other = turns ? mates.find((l) => l.slot !== line.slot && l.todo > 0) : undefined, seats = turns ? mates : [line, ...(after ? [after] : [])];
  const resting = flow.phase === 'rest' || flow.phase === 'ready', { n, of } = place(line), info = INFO[line.move];
  return (
    <Page testID="mbg-v4" foot={<Dock />} top={<><Bar />{roomy ? null : <Row gap={2} style={[v.seats, { height: high }]}>{seats.map((l) => <Seat key={l.slot} line={l} on={l.slot === line.slot} turns={turns} high={high} onPress={turns || l.slot === line.slot || resting ? undefined : () => setPlanning('time')} />)}</Row>}</>}>
      <Gap n={3} />
      <Appear key={`${line.move}${flow.saved.length}${resting}`}>
        {resting ? <><T v="small" soft>{turns && line.done.length ? 'Now the other one' : 'Next'}</T><T v="title" heading>{info.name}</T><T>{`Set ${n} of ${of} · ${spec(line.move)}`}</T><T v="small" soft>{`You’ll need: ${info.gear.replace(/^./, (x) => x.toLowerCase())}`}</T></>
          : <><T v="title" heading>{info.name}</T><T soft>{other ? `Then ${INFO[other.move].many}, while this one rests.` : info.cue}</T></>}
      </Appear>
      <Gap n={2} />
      {flow.changes.length ? flow.changes.map((c) => <Changed key={c.id} change={c} refill={c.kind === 'pair'} />)
        : <Row wrap><Chip label="Bench is busy" onPress={() => setPlanning('busy')} testID="mbg-busy" /><Chip label="Short on time" onPress={() => setPlanning('time')} testID="mbg-less" /></Row>}
    </Page>
  );
}

/** One of the two movements. The one whose turn it is has the room; the other waits beside it, always on the same side. */
function Seat({ line, on, turns, high, onPress }: { line: Line; on: boolean; turns: boolean; high: number; onPress?: () => void }) {
  const { skin } = useKit(), small = useTight(), { short } = INFO[line.move], label = on ? null : turns ? (line.todo ? 'Rests now' : 'Done') : 'After this';
  return (
    <Pressable disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={onPress ? `Take turns with ${INFO[line.move].many}` : undefined} onPress={onPress} testID={onPress ? 'mbg-turns' : undefined} style={({ pressed }) => [v.seat, on ? v.seatOn : null, { backgroundColor: on ? skin.quiet : skin.clear, borderColor: on ? skin.quiet : skin.line, borderRadius: skin.radius }, pressed && v.pressed]}>
      {on ? <Person move={line.move} height={high - px.rule * 2} top={turns ? sp(5) : 0} one /> : <Pic move={line.move} width="100%" height={Math.min(high - (small ? px.button : px.art), px.art + sp(14))} label={INFO[line.move].name} />}
      {on ? (turns ? <View style={v.tag} pointerEvents="none"><Dots line={line} /></View> : null) : <View style={v.caption}><T strong v="small" center>{short}</T>{small ? null : <T v="small" soft center>{label}</T>}{onPress ? <T v="small" strong center color={skin.go}>Take turns</T> : turns ? <Dots line={line} center /> : null}</View>}
    </Pressable>
  );
}
/** Sets saved and sets to come. */
function Dots({ line, center }: { line: Line; center?: boolean }) {
  const { skin } = useKit(), done = line.done.length;
  return <View style={[v.dots, center && v.dotsCenter]} accessible accessibilityLabel={`${done} of ${done + line.todo} sets saved`}>{Array.from({ length: done + line.todo }, (_, i) => <View key={i} style={[v.dot, { backgroundColor: i < done ? skin.go : skin.clear, borderColor: skin.go }]} />)}</View>;
}

/** The turns before anyone agrees to them: who goes when, how long it takes, the room it needs and what waits. */
function Plan({ from, close }: { from: 'busy' | 'time'; close: () => void }) {
  const { flow, act, skin, state } = useKit(), roomy = useRoomy(), tight = useTight(), was = flow.choices, [busy, setBusy] = useState(from === 'busy' || !!was.swaps['bench-press']), [stand, setStand] = useState(false), [minutes, setMinutes] = useState(state === 'short' ? 5 : 12), [apart, setApart] = useState(false);
  // Bench press and rows both need the bar, so they can only take turns once something else stands in for bench press.
  const move: Move = !busy ? 'bench-press' : stand ? 'lateral-raise' : 'push-up', base: Choices = { ...swapped(was, 'bench-press', move), pair: null, limit: null, rest: 90 }, single = fit(base, flow.saved, minutes, 'main'), paired = fit({ ...base, pair: PAIR }, flow.saved, minutes, 'main'), together = busy && !apart, next = together ? paired : single;
  const lines = linesOf(next, flow.saved), n = setsIn(lines), about = minutesOf(secondsFor(next, flow.saved)), otherN = setsIn(linesOf(together ? single : paired, flow.saved)), note = swapInfo(move);
  const agree = () => {
    let at = flow.choices; const step = (kind: 'swap' | 'pair' | 'time', text: string, to: Choices) => { act({ type: 'change', kind, text, to }); at = to; };
    if ((next.swaps['bench-press'] ?? null) !== (at.swaps['bench-press'] ?? null)) step('swap', `${Many(move)} instead of bench press`, { ...at, swaps: next.swaps });
    if (together) step('pair', `Taking turns with ${INFO['bent-over-row'].many}`, { ...at, pair: PAIR });
    step('time', `${minutes} minutes`, { ...at, minutes, limit: next.limit, way: 'main', since: next.since }); close();
  };
  return (
    <Page testID="mbg-v4-plan" top={<Bar back="Back to my set" onBack={close} />} foot={n ? <Btn label={together ? `Take turns, about ${about} minutes` : `One at a time, about ${about} minutes`} onPress={agree} testID="mbg-agree" /> : <Btn label="Save what I did and stop" onPress={() => act({ type: 'finish' })} />}>
      <Gap n={1} /><T v="title" heading>{together ? 'Take turns' : 'One at a time'}</T><Gap n={1} />
      <T soft>{together ? 'Rest from one while you do the other.' : busy ? 'Finish one movement, then start the next.' : 'Bench press and rows both need the bar, so they can’t take turns.'}</T><Gap n={3} />
      <Row wrap><Chip label="Bench is busy" icon={busy ? 'check' : undefined} on={busy} onPress={() => setBusy(!busy)} testID="mbg-busy" />{(state === 'short' ? [5, 8, 12] : [8, 12, 15]).map((m, i) => <Chip key={m} label={i === 2 ? `${m} min` : String(m)} on={minutes === m} onPress={() => setMinutes(m)} testID={`mbg-time-${m}`} />)}</Row><Gap n={3} />
      <Row gap={4} top>
        {([['bench-press', move], ['bent-over-row', 'bent-over-row']] as const).map(([slot, m]) => { const l = lines.find((x) => x.slot === slot)!; return (
          <Fill key={slot}>{roomy || tight ? null : <Appear key={m}><Pic move={m} width="100%" height={px.art - sp(2)} label={INFO[m].name} /></Appear>}<T strong>{INFO[m].name}</T><T v="small" soft>{l.todo ? `${setWord(l.todo)} of ${INFO[m].reps}, ${load(INFO[m].kg, INFO[m].each)}` : `waits for ${NEXT_DAY}`}</T></Fill>
        ); })}
      </Row>
      <Gap n={3} /><Turns c={next} minutes={minutes} /><Gap n={2} />
      <T strong live>{n ? `${Count(n)} ${n === 1 ? 'set fits' : 'sets fit'}${busy && otherN !== n ? `. ${together ? 'One at a time' : 'Taking turns'}, ${count(otherN)}.` : '.'}` : 'No full set fits in that time.'}</T>
      <T testID="mbg-waits">{outIn(lines) ? waits(lines) : 'Nothing is left out.'}</T>
      {busy && note ? <><Gap n={3} /><T v="small" soft>{`${note.keeps} ${note.changes}`}</T><Link label={stand ? 'Push-ups on the floor instead' : 'Stay standing instead'} onPress={() => setStand(!stand)} testID="mbg-stand" /></> : null}
      {busy ? <><T v="small" soft>{together ? `You need both spots the whole time: ${stand ? 'the bar, and dumbbells beside it' : 'the bar, and clear floor beside it'}, about 3\u00a0m by 2\u00a0m.` : 'One spot at a time is enough.'}</T><Link label={apart ? 'I have both spots after all' : 'I can’t keep both spots'} onPress={() => setApart(!apart)} testID="mbg-apart" /></> : null}
      <Link label="Something hurts" color={skin.soft} onPress={() => act({ type: 'hurt' })} />
    </Page>
  );
}

/** The minutes from left to right, with a lane for each of the two and one for whatever comes after. */
function Turns({ c, minutes }: { c: Choices; minutes: number }) {
  const { flow, skin } = useKit(), sets = inOrder(c, flow.saved), used = secondsFor(c, flow.saved), lanes = [...new Set(sets.map((x) => x.slot))];
  if (!sets.length) return null;
  return (
    <View style={v.lanes} accessible accessibilityLabel={sets.map((x) => INFO[x.move].name).join(', then ')}>
      {lanes.map((slot) => (
        <View key={slot} style={[v.lane, { backgroundColor: skin.quiet }]}>
          {sets.map((x, i) => [<View key={`w${i}`} style={{ flex: x.rest + (x.fresh ? SETUP : 0) || 1 }} />, <View key={`s${i}`} style={[v.block, { flex: WORK + TURN / 2 }, x.slot === slot && { backgroundColor: i === 0 ? skin.ink : skin.go }]}>{x.slot === slot ? <T v="small" strong center most={1} color={skin.onGo}>{String(i + 1)}</T> : null}</View>])}
          <View style={{ flex: Math.max(1, minutes * 60 - used) }} />
        </View>
      ))}
      <Row><Fill><T v="small" soft>Now</T></Fill><T v="small" soft>{`${minutes} min`}</T></Row>
    </View>
  );
}

const v = StyleSheet.create({
  seats: { paddingHorizontal: px.gutter, marginTop: sp(2) }, seat: { flex: 1, height: '100%', overflow: 'hidden', borderWidth: px.rule, justifyContent: 'center' }, seatOn: { flex: 2.4 }, caption: { alignItems: 'center', gap: sp(0.5), paddingHorizontal: sp(1) }, tag: { position: 'absolute', left: sp(4), top: sp(4) }, pressed: { opacity: px.pressed },
  dots: { flexDirection: 'row', gap: sp(1.5) }, dotsCenter: { marginTop: sp(1.5) }, dot: { width: px.stopSmall, height: px.stopSmall, borderRadius: px.round, borderWidth: px.rule },
  lanes: { gap: sp(1) }, lane: { flexDirection: 'row', height: px.switchHigh, borderRadius: sp(2.5), overflow: 'hidden' }, block: { borderRadius: sp(2), justifyContent: 'center', minWidth: px.stop },
});
