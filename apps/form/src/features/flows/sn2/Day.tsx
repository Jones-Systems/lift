// The day, morning at the top. Each moment is as tall as its minutes. The one in hand opens on the deep tone, edge to edge;
// everything about it, including moving it or making it shorter, happens there.
import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { c, size } from './look';
import {
  choices, clock, DAY_NAMES, doneInWeek, doneOn, keepNow, laterToday, lower, minutes, minutesOf, MOST_MINUTES, MOVES, plannedOn, slotAt, TODAY,
  type Action, type Slot, type State,
} from './model';
import { Arrive, Button, Choice, KitRow, Length, Minutes, T, useRoomy } from './ui';

type Props = { s: State; act: (a: Action) => void; still: boolean; top: number; bottom: number };

export function Day({ s, act, still, top, bottom }: Props) {
  const slots = s.week[TODAY], done = doneOn(slots), planned = plannedOn(slots), now = s.open?.startsWith('now');
  const list = useRef<ScrollView | null>(null), places = useRef(new Map<string, number>()), high = useRef(0);
  // The open moment is always brought into view, wherever it sits in the day.
  useEffect(() => { const y = s.open ? places.current.get(s.open) : undefined; if (y !== undefined && high.current && y > high.current * 0.45) list.current?.scrollTo({ y: y - 96, animated: !still }); }, [s.open, still]);
  return (
    <ScrollView ref={list} testID="sn2-day" style={st.page} onLayout={(e) => { high.current = e.nativeEvent.layout.height; }} contentContainerStyle={{ paddingTop: top + 8, paddingBottom: bottom + 12 }}>
      <View style={[st.gutter, st.top]}>
        <View style={st.fill}>
          <T kind="title" accessibilityRole="header">{DAY_NAMES[TODAY]}</T>
          <T testID="sn2-today" color={c.soft} accessibilityLiveRegion="polite">{done >= planned ? `${minutes(done)} done` : `${done} of ${minutes(planned)} done`}</T>
        </View>
        <Button look="text" label="Change" hint="Change your moments" testID="sn2-edit" onPress={() => act({ type: 'edit' })} />
      </View>
      <View style={st.day}>
        {slots.map((slot) => (
          <View key={slot.key} onLayout={(e) => { places.current.set(slot.key, e.nativeEvent.layout.y); }}>
            {slot.key === s.open ? <Field s={s} slot={slot} act={act} still={still} /> : <Row s={s} slot={slot} act={act} still={still} />}
          </View>
        ))}
      </View>
      {now || s.session || s.panel?.kind === 'feel' || s.panel?.kind === 'felt' ? null : <View style={[st.gutter, st.spare]}><Button look="outline" label="I have a few minutes now" testID="sn2-now" onPress={() => act({ type: 'now' })} /></View>}
      <WeekStrip s={s} act={act} still={still} />
    </ScrollView>
  );
}

function Row({ s, slot, act, still }: { s: State; slot: Slot; act: Props['act']; still: boolean }) {
  const here = s.change?.where === slot.key ? s.change : null, skipped = slot.state === 'skipped', total = minutesOf(slot), waiting = s.session?.key === slot.key ? s.session : null;
  const line = waiting ? `Paused in minute ${waiting.index + 1} of ${total}` : skipped ? here?.text ?? 'Not today' : slot.state === 'done' ? `${minutes(slot.done)} done` : slot.done ? `${slot.done} of ${minutes(total)} done` : here ? here.text : `${minutes(total)}, around ${clock(slot.at)}`;
  return (
    <View style={[st.gutter, st.rowLine]}>
      <Pressable testID={`sn2-row-${slot.key}`} accessibilityRole="button" accessibilityLabel={`${slot.name}. ${line}`} accessibilityHint={skipped ? 'Brings it back' : 'Opens it'} onPress={() => act(skipped ? { type: 'bring-back', key: slot.key } : { type: 'open', key: slot.key })}
        style={({ pressed }) => [st.row, pressed && st.pressed]}>
        <View style={st.units}><Minutes total={skipped ? 1 : total} done={waiting?.finished ?? slot.done} still rest={skipped ? c.mist : c.mistDeep} /></View>
        <View style={st.fill}><T kind="strong" color={slot.state === 'open' ? c.ink : c.soft}>{slot.name}</T><T kind="small" color={c.soft}>{line}</T></View>
      </Pressable>
      {here ? <Arrive still={still}><Button look="text" label="Undo" testID="sn2-undo" onPress={() => act({ type: 'undo' })} /></Arrive> : slot.state === 'open' ? <View style={st.more} pointerEvents="none" /> : null}
    </View>
  );
}

/** The moment in hand. */
function Field({ s, slot, act, still }: { s: State; slot: Slot; act: Props['act']; still: boolean }) {
  const roomy = useRoomy(), now = slot.key.startsWith('now'), here = s.change?.where === slot.key ? s.change : null, waiting = s.session?.key === slot.key ? s.session : null;
  const total = minutesOf(slot), left = total - slot.done, done = slot.state === 'done';
  const about = done ? `${minutes(slot.done)} done` : waiting ? `Paused in minute ${waiting.index + 1} of ${total}` : slot.done ? `${slot.done} of ${minutes(total)} done` : now ? 'Whatever you can spare' : `Around ${clock(slot.at)}`;
  return (
    <View testID="sn2-field" style={st.field}>
      <Arrive still={still} style={st.fieldIn}>
        <View style={[st.head, !roomy && st.under]}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${slot.name}. ${about}`} accessibilityHint="Closes it" testID="sn2-close" onPress={() => act(now ? { type: 'drop-now' } : { type: 'open', key: null })} style={roomy ? st.fill : undefined}>
            <T kind="name" color={c.onDeep}>{slot.name}</T><T kind="small" color={c.onDeepSoft}>{about}</T>
          </Pressable>
          {s.panel?.kind === 'later' ? <Button look="textDeep" label="Keep it here" testID="sn2-keep" onPress={() => act({ type: 'panel', panel: null })} />
            : here && s.panel?.kind !== 'felt' ? <Button look="textDeep" label="Undo" testID="sn2-undo" onPress={() => act({ type: 'undo' })} />
              : done && !s.panel ? <Button look="textDeep" label="Take it back" testID="sn2-take-back" onPress={() => act({ type: 'take-back', key: slot.key })} />
                : done || waiting ? null : <Length deep testID="sn2-length" value={total} least={Math.max(1, slot.done + (slot.done ? 1 : 0))} most={MOST_MINUTES} onLess={() => act({ type: 'length', key: slot.key, by: -1 })} onMore={() => act({ type: 'length', key: slot.key, by: 1 })} />}
        </View>
        {s.panel?.kind === 'later' ? <Later s={s} slot={slot} act={act} still={still} /> : (
          <>
            <Moves s={s} slot={slot} act={act} still={still} fixed={done || !!waiting} did={waiting?.finished ?? slot.done} />
            {done ? <Feel s={s} slot={slot} act={act} still={still} />
              : waiting ? (
                <View style={[st.actions, !roomy && st.stack]}>
                  <Button look="light" grow={roomy} label="Carry on" testID="sn2-start" onPress={() => act({ type: 'start', key: slot.key })} />
                  <Button look="outlineDeep" grow={roomy} label={keepNow(waiting) ? `Stop, keep ${keepNow(waiting)}` : 'Stop here'} testID="sn2-stop" onPress={() => act({ type: 'stop' })} />
                </View>
              ) : (
                <>
                  {s.panel?.kind === 'swap' ? <Swap slot={slot} index={s.panel.index} act={act} still={still} /> : (
                    <View style={st.kit}>
                      <T kind="small" color={c.onDeepSoft}>To hand</T>
                      <KitRow deep kit={slot.kit} testID="sn2-kit" onToggle={(kit) => act({ type: 'kit', key: slot.key, kit })} />
                    </View>
                  )}
                  <View style={[st.actions, !roomy && st.stack]}>
                    <Button look="light" grow={roomy} label={slot.done ? `Do the other ${left}` : `Start ${minutes(total)}`} testID="sn2-start" onPress={() => act({ type: 'start', key: slot.key })} />
                    {slot.done ? <Button look="textDeep" label="That’s enough" testID="sn2-enough" onPress={() => act({ type: 'enough', key: slot.key })} />
                      : now ? <Button look="textDeep" label="Close" testID="sn2-drop" onPress={() => act({ type: 'drop-now' })} />
                        : <Button look="textDeep" label="Not now" testID="sn2-later" onPress={() => act({ type: 'panel', panel: { kind: 'later' } })} />}
                  </View>
                </>
              )}
          </>
        )}
      </Arrive>
    </View>
  );
}

/** One block a minute, side by side, each with the move that fills it. Tapping one changes that move. */
function Moves({ s, slot, act, still, fixed, did: count }: { s: State; slot: Slot; act: Props['act']; still: boolean; fixed: boolean; did: number }) {
  const roomy = useRoomy(), picked = s.panel?.kind === 'swap' ? s.panel.index : -1, fresh = s.panel?.kind === 'feel', many = slot.moves.length > 4;
  return (
    <View style={[st.moves, !roomy && st.movesDown]}>
      {slot.moves.map((id, i) => {
        const did = i < count;
        return (
          <Pressable key={i} testID={`sn2-move-${i}`} accessibilityRole="button" disabled={fixed || did} accessibilityLabel={`Minute ${i + 1}: ${MOVES[id].name}${did ? ', done' : ''}`} accessibilityHint={fixed || did ? undefined : 'Changes this move'}
            onPress={() => act({ type: 'panel', panel: picked === i ? null : { kind: 'swap', index: i } })} style={({ pressed }) => [st.move, !roomy && st.moveDown, pressed && st.pressed]}>
            <View style={[st.block, !roomy && st.blockDown, picked === i && st.blockPicked]}>{did ? <Fill still={still || !fresh} delay={120 + i * 260} /> : null}</View>
            <T kind="small" color={picked === i || did ? c.onDeep : c.onDeepSoft} numberOfLines={roomy ? 2 : 1} style={[roomy && st.names, many && roomy && st.tight]}>{MOVES[id].name}</T>
          </Pressable>
        );
      })}
    </View>
  );
}
function Fill({ still, delay }: { still: boolean; delay: number }) {
  return <View style={StyleSheet.absoluteFill}><Minutes total={1} done={1} fresh={still ? 0 : 1} still={still} high={10} wide={400} fill={c.onDeep} rest={c.none} key={delay} /></View>;
}

function Swap({ slot, index, act, still }: { slot: Slot; index: number; act: Props['act']; still: boolean }) {
  const move = slot.moves[index];
  return (
    <Arrive still={still} style={st.kit}>
      <View style={st.swapHead}><T kind="small" color={c.onDeepSoft} style={st.shrink}>Instead of {lower(MOVES[move].name)}</T><Button look="textDeep" label="Keep it" testID="sn2-swap-keep" onPress={() => act({ type: 'panel', panel: null })} /></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.sideways} contentContainerStyle={st.sidewaysIn}>
        {choices(slot.kit).filter((id) => id !== move).map((id) => <Choice key={id} deep role="button" on={false} label={MOVES[id].name} testID={`sn2-swap-${id}`} onPress={() => act({ type: 'swap', key: slot.key, index, move: id })} />)}
      </ScrollView>
    </Arrive>
  );
}

/** Not now: another time today, tomorrow, or not at all. */
function Later({ s, slot, act, still }: { s: State; slot: Slot; act: Props['act']; still: boolean }) {
  const option = (label: string, detail: string, testID: string, press: () => void) => (
    <Pressable key={testID} testID={testID} accessibilityRole="button" accessibilityLabel={`${label}${detail ? `, ${detail}` : ''}`} onPress={press} style={({ pressed }) => [st.option, pressed && st.pressed]}>
      <T kind="strong" color={c.onDeep}>{label}</T><T kind="small" color={c.onDeepSoft}>{detail}</T>
    </Pressable>
  );
  return (
    <Arrive still={still} style={st.later}>
      {option('I’ve already done it', '', 'sn2-did-it', () => act({ type: 'did-it', key: slot.key }))}
      {laterToday(s, slot.key).map((t, i) => option(t.name, clock(t.at), `sn2-later-${i}`, () => act({ type: 'later', key: slot.key, name: t.name, at: t.at })))}
      {option('Tomorrow', DAY_NAMES[TODAY + 1], 'sn2-tomorrow', () => act({ type: 'tomorrow', key: slot.key }))}
      {option('Skip it today', '', 'sn2-skip', () => act({ type: 'skip', key: slot.key }))}
    </Arrive>
  );
}

function Feel({ s, slot, act, still }: { s: State; slot: Slot; act: Props['act']; still: boolean }) {
  const own = s.moments.find((m) => m.id === slot.moment), felt = s.panel?.kind === 'felt' ? s.panel.feel : null;
  if (s.panel?.kind === 'feel' && !own) {
    return (
      <View style={st.kit}>
        <T color={c.onDeep}>Is this usually a good time?</T>
        <View style={st.wrap}>
          <Choice deep role="button" on={false} label="Yes, every day" testID="sn2-keep-time" onPress={() => act({ type: 'keep-time', key: slot.key })} />
          <Choice deep role="button" on={false} label="Just today" testID="sn2-just-today" onPress={() => act({ type: 'feel', feel: 'right' })} />
        </View>
      </View>
    );
  }
  if (s.panel?.kind === 'feel') {
    return (
      <View style={st.kit}>
        <T color={c.onDeep}>How was that?</T>
        <View style={st.wrap}>
          <Choice deep role="button" on={false} label="Too much" testID="sn2-feel-less" onPress={() => act({ type: 'feel', feel: 'less' })} />
          <Choice deep role="button" on={false} label="About right" testID="sn2-feel-right" onPress={() => act({ type: 'feel', feel: 'right' })} />
          <Choice deep role="button" on={false} label="Too easy" testID="sn2-feel-more" onPress={() => act({ type: 'feel', feel: 'more' })} />
        </View>
      </View>
    );
  }
  const said = felt && s.change ? s.change.text : !felt || !own ? 'That’s in your day.' : felt === 'right' ? 'Same again next time.' : felt === 'more' ? 'Five minutes is the longest here. Add another moment if you like.' : 'One minute is still worth having.';
  return (
    <Arrive still={still} style={st.kit}>
      <T color={c.onDeep} accessibilityLiveRegion="polite">{said}</T>
      <View style={st.wrap}>
        <Button look="outlineDeep" label="Close" testID="sn2-done" onPress={() => act({ type: 'open', key: null })} />
        {felt && s.change ? <Button look="textDeep" label="Undo" testID="sn2-undo" onPress={() => act({ type: 'undo' })} /> : null}
      </View>
    </Arrive>
  );
}

/** Seven days of the same blocks. */
function WeekStrip({ s, act, still }: { s: State; act: Props['act']; still: boolean }) {
  const sum = doneInWeek(s.week), fresh = s.panel?.kind === 'feel' ? slotAt(s, s.open)?.done ?? 0 : 0;
  return (
    <Pressable testID="sn2-week-strip" accessibilityRole="button" accessibilityLabel={`This week, ${minutes(sum)}`} accessibilityHint="Opens the week" onPress={() => act({ type: 'go', screen: 'week' })} style={({ pressed }) => [st.strip, pressed && st.pressed]}>
      <View style={st.shrink}><T kind="small" color={c.soft}>This week</T><T kind="name" testID="sn2-week-sum">{minutes(sum)}</T></View>
      <View style={st.columns}>
        {s.week.map((d, i) => (
          <View key={DAY_NAMES[i]} style={st.column}>
            <Minutes total={Math.max(doneOn(d), 1)} done={doneOn(d)} fresh={i === TODAY ? fresh : 0} still={still} high={size.columnUnit} wide={size.column} gap={1.5} fill={i === TODAY ? c.ink : c.green} />
            <T kind="small" color={i === TODAY ? c.ink : c.soft}>{DAY_NAMES[i][0]}</T>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.paper }, fill: { flex: 1 }, shrink: { flexShrink: 1 }, gutter: { paddingHorizontal: size.gutter }, pressed: { opacity: 0.7 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingRight: size.gutter - 8 }, day: { marginTop: 10 }, spare: { marginTop: 14, alignItems: 'flex-start' },
  rowLine: { flexDirection: 'row', alignItems: 'center' }, row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 60, paddingVertical: 8 }, units: { width: size.unitWide, justifyContent: 'center' },
  field: { backgroundColor: c.ink, marginVertical: 6 }, fieldIn: { paddingHorizontal: size.gutter, paddingVertical: 18, gap: 14 }, head: { flexDirection: 'row', alignItems: 'center', gap: 12 }, under: { flexDirection: 'column', alignItems: 'flex-start' },
  more: { width: 9, height: 9, marginRight: 4, marginTop: -5, borderRightWidth: 2, borderBottomWidth: 2, borderColor: c.soft, transform: [{ rotate: '45deg' }] },
  moves: { flexDirection: 'row', gap: 6 }, movesDown: { flexDirection: 'column' }, move: { flex: 1, minHeight: size.target, gap: 7 }, moveDown: { flexDirection: 'row', alignItems: 'center', flex: undefined, gap: 14 },
  block: { height: 10, borderRadius: 3, backgroundColor: c.deepLine, overflow: 'hidden' }, blockDown: { width: 28 }, blockPicked: { backgroundColor: c.onDeepSoft }, tight: { letterSpacing: -0.2 }, names: { minHeight: 44 }, sideways: { marginHorizontal: -size.gutter }, sidewaysIn: { paddingHorizontal: size.gutter, gap: 8 },
  kit: { gap: 8 }, swapHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginVertical: -13 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, actions: { flexDirection: 'row', alignItems: 'center', gap: 12 }, stack: { flexDirection: 'column', alignItems: 'stretch' },
  later: { gap: 2 }, option: { minHeight: size.target, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  strip: { marginTop: 18, paddingHorizontal: size.gutter, paddingVertical: 14, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, backgroundColor: c.mist },
  columns: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' }, column: { alignItems: 'center', gap: 5, minWidth: size.column },
});
