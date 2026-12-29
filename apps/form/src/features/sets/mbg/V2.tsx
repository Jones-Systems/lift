// 2. Drag the finish line. The rest of the workout lies sideways, every set as wide as the time it takes. Pull the line in
// and the sets past it fade. Learned from trimming a video. It is always on screen, so it works at any moment.
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Appear, Bar, Btn, Changed, changeOf, Fill, Gap, Icon, Link, Needs, Page, Person, Pic, Round, Row, T, useKit, useRoom, useRoomy } from './kit';
import { current, first, fit, INFO, Many, linesOf, minutesNow, outIn, refit, SETUP, secondsOf, swapped, SWAPS, USUAL_CHOICES, WORK, type Choices, type Line, type Slot } from './model';
import { Dock, KeepsChanges, newMove, NextTime, NextUp, SavedPage, waits } from './parts';
import { px, sp } from './tokens';

const LEAST = 3;
const whole = (c: Choices, saved: Parameters<typeof linesOf>[1]) => linesOf({ ...c, limit: null }, saved).filter((l) => l.todo > 0);

export function V2() {
  const { flow, act, state, size } = useKit(), high = useRoom(548, 190, 400), line = current(flow), all = whole(flow.choices, flow.saved), full = Math.ceil(secondsOf(all, flow.choices.rest) / 60);
  const [pull, setPull] = useState<number | null>(state === 'changed' ? 12 : state === 'short' ? LEAST : null), [open, setOpen] = useState<Slot | null>(state === 'back' ? 'bench-press' : null);
  if (flow.phase === 'saved') return <SavedPage note="The line goes back to the far end. What waited is in the usual plan, not added on top." />;
  if (flow.phase === 'next') return <NextTime title="Full-body strength" note="Everything is back, in the usual order."><Lane c={USUAL_CHOICES} saved={[]} width={size.width} /><Gap n={4} /></NextTime>;
  const resting = flow.phase === 'rest' || flow.phase === 'ready', minutes = pull ?? minutesNow(flow.choices, flow.saved) ?? full, shown = pull === null ? flow.choices : fit(flow.choices, flow.saved, pull), lines = linesOf(shown, flow.saved), time = changeOf(flow, 'time');
  const agree = () => { if (pull !== null) act({ type: 'change', kind: 'time', text: `Finishing in ${pull} minutes`, to: fit(flow.choices, flow.saved, pull) }); setPull(null); };
  const picture = open ? <><Bar /><Swap slot={open} close={() => setOpen(null)} /></> : line ? (resting ? <><Bar /><View style={v.next}><Appear><NextUp line={line} title={newMove(line) ? 'Get ready for' : 'Next'} picture={px.art + sp(6)} /></Appear></View></> : <Person move={line.move} height={high} top={px.top + px.step} hill><Bar over /></Person>) : <Bar />;
  return (
    <Page testID="mbg-v2" pad={false} top={picture} foot={<Dock />}>
      <View style={v.in}>
        {!open && !resting && line ? <T v="title" heading>{INFO[line.move].name}</T> : null}
        <Gap n={2} />
      </View>
      {all.length ? <Lane c={flow.choices} saved={flow.saved} width={size.width} minutes={minutes} full={full} onPull={setPull} onTap={(slot) => setOpen(open === slot ? null : slot)} open={open} /> : null}
      <View style={v.in}>
        {pull !== null ? (
          <Appear key="pull"><T testID="mbg-waits" live>{lines.some((l) => l.todo > 0) ? waits(lines) : 'No full set fits. Give it a little more time, or save what you did.'}</T><Gap n={2} />
            <Row gap={4} wrap><Btn small label={`Finish in ${pull} minutes`} onPress={agree} disabled={!lines.some((l) => l.todo > 0)} testID="mbg-agree" /><Link label="Leave it as it was" onPress={() => setPull(null)} /></Row></Appear>
        ) : time ? <Changed change={time} text={outIn(lines) ? `${time.text}. ${waits(lines)}` : time.text} />
          : all.length ? <T v="small" soft>Pull the line in to finish sooner. Tap a movement to change it.</T> : null}
      </View>
    </Page>
  );
}

/** The sets still to do, as wide as they are long, and the line that ends the workout. */
function Lane({ c, saved, width, minutes, full = 0, onPull, onTap, open }: { c: Choices; saved: Parameters<typeof linesOf>[1]; width: number; minutes?: number; full?: number; onPull?: (m: number) => void; onTap?: (slot: Slot) => void; open?: Slot | null }) {
  const { skin } = useKit(), roomy = useRoomy(), all = whole(c, saved), still = minutes === undefined ? null : linesOf(fit(c, saved, minutes), saved), done = saved.length, room = width - px.gutter * 2 - (done ? done * (px.dot + sp(1)) + sp(2) : 0), total = Math.max(1, secondsOf(all, c.rest) + c.rest), per = room / total, from = useRef(minutes ?? 0), last = useRef(minutes ?? 0);
  const move = (m: number) => { const next = Math.min(full, Math.max(LEAST, Math.round(m))); if (next !== last.current) { last.current = next; onPull?.(next); } };
  const drag = Gesture.Pan().runOnJS(true).minDistance(2).onBegin(() => { from.current = minutes ?? full; last.current = minutes ?? full; }).onUpdate((e) => move(from.current + e.translationX / per / 60));
  const lengthOf = (l: Line) => ((l.done.length ? 0 : SETUP) + l.todo * (WORK + c.rest)) * per, at = minutes === undefined ? 0 : Math.min(room, minutes * 60 * per);
  return (
    <View style={v.laneBox}>
      {minutes !== undefined ? (
        <Row style={v.head}><Fill><T strong live>{`${minutes} minutes to go`}</T></Fill><Round icon="minus" label="Finish sooner" tone="bare" size={px.target} onPress={() => { last.current = minutes; move(minutes - 1); }} testID="mbg-sooner" /><Round icon="plus" label="Finish later" tone="bare" size={px.target} onPress={() => { last.current = minutes; move(minutes + 1); }} testID="mbg-later" /></Row>
      ) : null}
      <View style={v.lane}>
        {done ? <View style={v.done} accessible accessibilityLabel={`${done} sets saved`}>{saved.map((x) => <View key={x.id} style={[v.doneDot, { backgroundColor: skin.go }]} />)}</View> : null}
        <View style={{ width: room }}>
          <View style={v.groups}>
            {all.map((l) => {
              const stay = still ? still.find((x) => x.slot === l.slot)?.todo ?? 0 : l.todo, isOpen = open === l.slot;
              return (
                <Pressable key={l.slot} accessibilityRole="button" accessibilityLabel={`${INFO[l.move].name}, ${stay} of ${l.todo} sets fit. Change it`} disabled={!onTap} onPress={() => onTap?.(l.slot)} testID={`mbg-lane-${l.slot}`} style={{ width: lengthOf(l) }}>
                  {roomy ? null : <T v="small" strong={isOpen} soft={!isOpen && stay === 0} lines={1}>{INFO[l.move].short}</T>}
                  <View style={v.sets}>{Array.from({ length: l.todo }, (_, i) => <View key={i} style={[v.set, { backgroundColor: i < stay ? (isOpen ? skin.ink : skin.go) : skin.clear, borderColor: i < stay ? (isOpen ? skin.ink : skin.go) : skin.faint }]} />)}</View>
                </Pressable>
              );
            })}
          </View>
          {minutes !== undefined ? <GestureDetector gesture={drag}><View testID="mbg-line" style={[v.grab, { left: at - px.handle / 2 }]}><View style={[v.line, { backgroundColor: skin.ink }]} /><View style={[v.handle, { backgroundColor: skin.ink, borderColor: skin.paper }]}><Icon name="chevron-left" size={px.iconSmall} color={skin.paper} /></View></View></GestureDetector> : null}
        </View>
      </View>
    </View>
  );
}

/** The movement you tapped, where the picture was: free, later, or something else. The sets already saved stay above it. */
function Swap({ slot, close }: { slot: Slot; close: () => void }) {
  const { flow, act, size } = useKit(), usual = INFO[slot], now = flow.choices.swaps[slot], change = changeOf(flow, 'swap'), order = changeOf(flow, 'order'), roomy = useRoomy();
  const later = () => { const c = first(flow.choices, 'bent-over-row'); act({ type: 'change', kind: 'order', text: 'Rows first, bench press after', to: refit(c, flow.saved) }); close(); };
  if (slot !== 'bench-press') return (
    <Appear style={v.panel}><Row gap={4}><Pic move={slot} width={px.art} height={px.art} /><Fill><T v="head">{usual.name}</T><T v="small">{usual.gear}</T></Fill></Row><Needs move={slot} /><Gap /><Btn small kind="quiet" label="Fine as it is" onPress={close} /></Appear>
  );
  return (
    <Appear style={v.panel}>
      <Row><Fill><T v="head">{now ? `${Many(now)} instead of bench press` : 'Is the bench busy?'}</T></Fill><Round icon="chevron-down" label="Close" tone="bare" onPress={close} testID="mbg-close" /></Row>
      {now ? <><KeepsChanges move={now} keeps={SWAPS.find((x) => x.move === now)?.keeps ?? ''} changes={SWAPS.find((x) => x.move === now)?.changes ?? ''} />{change ? <Changed change={change} text="Bench press comes back for the sets still to do." /> : null}</> : (
        <View style={[v.options, (roomy || size.width < 340) && v.optionsTall]}>
          {SWAPS.slice(0, 2).map((x) => (
            <Pressable key={x.move} accessibilityRole="button" accessibilityLabel={`${INFO[x.move].name} instead. ${x.keeps} ${x.changes}`} onPress={() => act({ type: 'change', kind: 'swap', text: `${Many(x.move)} instead of bench press`, to: swapped(flow.choices, slot, x.move) })} testID={`mbg-swap-${x.move}`} style={({ pressed }) => [v.option, pressed && v.pressed]}>
              <Pic move={x.move} width="100%" height={px.thumbWide} /><T strong>{INFO[x.move].name}</T><T v="small" soft>{x.move === 'push-up' ? 'On the floor, 2 m of it' : 'Standing, with the bar'}</T>
            </Pressable>
          ))}
        </View>
      )}
      {!now ? <Row wrap gap={4}>{order ? <Changed change={order} /> : <Link label="Do rows first" onPress={later} testID="mbg-later-bench" />}<Link label="Something hurts" onPress={() => act({ type: 'hurt' })} /></Row> : null}
    </Appear>
  );
}
const v = StyleSheet.create({
  in: { paddingHorizontal: px.gutter }, next: { paddingHorizontal: px.gutter, paddingTop: sp(4) }, laneBox: { paddingHorizontal: px.gutter, paddingBottom: px.handle + sp(1) }, head: { minHeight: px.target }, lane: { flexDirection: 'row', gap: sp(2), paddingTop: sp(1) },
  done: { flexDirection: 'row', gap: sp(1), height: px.lane, alignSelf: 'flex-end' }, doneDot: { width: px.dot, height: px.lane, borderRadius: px.round, opacity: px.faded }, groups: { flexDirection: 'row' }, sets: { flexDirection: 'row', height: px.lane, gap: sp(1), paddingRight: sp(2), marginTop: sp(1) }, set: { flex: 1, borderRadius: sp(2.5), borderWidth: px.rule },
  grab: { position: 'absolute', bottom: -px.handle + sp(1), width: px.handle, height: px.lane + px.handle + sp(1), alignItems: 'center' }, line: { width: px.track, height: px.lane + sp(3), borderRadius: px.round }, handle: { width: px.handle, height: px.handle, borderRadius: px.round, borderWidth: px.rule, alignItems: 'center', justifyContent: 'center', marginTop: -sp(2) },
  panel: { paddingHorizontal: px.gutter, paddingTop: sp(2), gap: sp(2) }, options: { flexDirection: 'row', gap: sp(4) }, optionsTall: { flexDirection: 'column' }, option: { flex: 1, gap: sp(0.5), minHeight: px.target }, pressed: { opacity: px.pressed },
});
