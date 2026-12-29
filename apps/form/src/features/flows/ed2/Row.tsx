// One exercise in the list. Closed: its name, its sets and its minutes. Open: every set side by side, with the controls
// under them. The controls keep their place whatever set is chosen and however many there are.
import { useEffect, useRef } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { describe, exercise, MAX_SETS, minutes, type Item } from './model';
import { Link, Stepper, Txt } from './parts';
import type { Note } from './start';
import { c, kindTone, s, size } from './tokens';
import type { Reorder } from './useReorder';

export type Handlers = {
  toggle: (id: string) => void; pick: (set: number | null) => void; amount: (id: string, by: 1 | -1) => void; load: (id: string, by: 1 | -1) => void;
  addSet: (id: string) => void; dropSet: (id: string) => void; shift: (id: string, by: 1 | -1) => void; remove: (id: string) => void; putBack: (id: string) => void; undo: () => void;
};
type Props = { item: Item; index: number; last: boolean; open: boolean; set: number | null; planned: Item | null; note: Note | null; on: Handlers; reorder: Reorder; large: boolean };
const range = (v: number[]) => { const lo = Math.min(...v), hi = Math.max(...v); return lo === hi ? `${lo}` : `${lo}–${hi}`; };
/** A finger on the handle moves the exercise, not the page. */
const GRIP = { touchAction: 'none', cursor: 'grab', userSelect: 'none' } as object;

export function Row({ item, index, last, open, set, planned, note, on, reorder, large }: Props) {
  const e = exercise(item.id), lifted = reorder.lifted === item.id, changed = !planned || describe(planned) !== describe(item);
  return (
    <Animated.View ref={reorder.bind(item.id)} testID={`ed2-row-${item.id}`} style={[s.item, open && s.itemOpen, lifted && s.itemLifted, { transform: [{ translateY: reorder.offset(item.id) }] }]}>
      <View style={s.itemRow}>
        <Pressable testID={`ed2-open-${item.id}`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${e.name}, ${describe(item)}, ${minutes(item)} minutes`} accessibilityHint={open ? 'Closes it' : 'Changes its sets, reps and weight'} onPress={() => on.toggle(item.id)} style={s.itemMain}>
          <View style={[s.tick, { backgroundColor: kindTone[e.kind] }]} />
          <View style={s.grow}>
            <Txt as="name">{e.name}</Txt>
            <Txt as={changed ? 'smallStrong' : 'small'} tone={changed ? c.green : c.soft}>{describe(item)}</Txt>
            {large ? <Txt as="small">{minutes(item)} min</Txt> : null}
          </View>
          {large ? null : <Txt as="small" style={s.tabular}>{minutes(item)} min</Txt>}
        </Pressable>
        <View {...reorder.grip(item.id, () => on.toggle(item.id), (by) => on.shift(item.id, by))} testID={`ed2-grip-${item.id}`} style={[s.grip, GRIP]}><Icon name="grip-vertical" size={size.icon} color={c.soft} /></View>
      </View>
      {open ? <Panel item={item} set={set} planned={planned} changed={changed} on={on} first={index === 0} last={last} large={large} /> : null}
      {note ? <View style={s.note}><Txt as="small" style={s.grow} accessibilityLiveRegion="polite">{note.text}</Txt><Link testID="ed2-undo" label="Undo" onPress={on.undo} /></View> : null}
    </Animated.View>
  );
}

function Panel({ item, set, planned, changed, on, first, last, large }: { item: Item; set: number | null; planned: Item | null; changed: boolean; on: Handlers; first: boolean; last: boolean; large: boolean }) {
  const e = exercise(item.id), n = item.sets.length, chosen = set === null ? item.sets : [item.sets[Math.min(set, n - 1)]], line = useRef<ScrollView | null>(null), many = useRef(n);
  const amounts = chosen.map((x) => x.amount), loads = chosen.map((x) => x.load), unit = e.unit === 'sec' ? 'seconds' : e.sides ? 'reps a side' : 'reps', body = e.loadFrom === 0 && !Math.max(...loads);
  useEffect(() => { if (set !== null) line.current?.scrollTo({ x: Math.max(0, set * size.tile - size.tile), animated: true }); }, [set]);
  return (
    <View style={s.panel}>
      <ScrollView ref={line} horizontal showsHorizontalScrollIndicator={false} style={s.tileLine} contentContainerStyle={s.tiles} onContentSizeChange={() => { if (n > many.current) line.current?.scrollToEnd({ animated: true }); many.current = n; }}>
        <Tile label="All" spoken="All sets" on={set === null} onPress={() => on.pick(null)} testID="ed2-set-all" />
        {item.sets.map((x, i) => <Tile key={i} label={`Set ${i + 1}`} value={`${x.amount}${x.load ? ` × ${x.load}` : ''}`} spoken={`Set ${i + 1}, ${x.amount} ${unit}${x.load ? `, ${x.load} pounds` : ''}`} on={set === i} onPress={() => on.pick(set === i ? null : i)} testID={`ed2-set-${i + 1}`} />)}
      </ScrollView>
      <View style={[s.steps, large && s.stepsStacked]}>
        <Stepper testID="ed2-sets" value={`${n}`} name={n === 1 ? 'set' : 'sets'} lessLabel={set === null ? 'Remove the last set' : `Remove set ${set + 1}`} moreLabel={set === null ? 'Add a set' : `Repeat set ${set + 1}`} down={() => on.dropSet(item.id)} up={() => on.addSet(item.id)} canDown={n > 1} canUp={n < MAX_SETS} />
        <Stepper testID="ed2-reps" value={range(amounts)} name={unit} lessLabel={e.unit === 'sec' ? 'Less time' : 'Fewer reps'} moreLabel={e.unit === 'sec' ? 'More time' : 'More reps'} down={() => on.amount(item.id, -1)} up={() => on.amount(item.id, 1)} canDown={Math.max(...amounts) > (e.unit === 'sec' ? 5 : 1)} />
        <Stepper testID="ed2-load" value={body ? '' : `${e.loadFrom === 0 ? '+' : ''}${range(loads)}`} name={body ? 'Bodyweight' : 'lb'} lessLabel="Less weight" moreLabel="More weight" down={() => on.load(item.id, -1)} up={() => on.load(item.id, 1)} canDown={Math.max(...loads) > e.loadFrom} />
      </View>
      <View style={s.planned}>
        <Txt as="small" tone={c.soft} style={s.grow}>{planned ? `${changed ? 'Plan' : 'As planned'}: ${describe(planned)}` : 'Not in your plan'}</Txt>
        {planned && changed ? <Link testID="ed2-put-back" label="Put back" onPress={() => on.putBack(item.id)} style={s.linkFlush} /> : null}
      </View>
      <View style={s.actions}>
        <Link testID="ed2-earlier" icon="chevron-up" label="Earlier" onPress={() => on.shift(item.id, -1)} disabled={first} tone={c.ink} />
        <Link testID="ed2-later" icon="chevron-down" label="Later" onPress={() => on.shift(item.id, 1)} disabled={last} tone={c.ink} />
        <Link testID="ed2-remove" icon="trash-2" label="Remove" spoken={`Remove ${e.name}`} onPress={() => on.remove(item.id)} tone={c.ink} />
      </View>
    </View>
  );
}
function Tile({ label, value, on, onPress, testID, spoken }: { label: string; value?: string; on: boolean; onPress: () => void; testID: string; spoken?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={spoken ?? label} accessibilityState={{ selected: on }} onPress={onPress} style={[s.tile, on && s.tileOn]}>
      <Txt as={value ? 'small' : 'smallStrong'} tone={on ? c.onDeep : value ? c.soft : c.ink}>{label}</Txt>{value ? <Txt as="smallStrong" tone={on ? c.onDeep : c.ink} style={s.tabular}>{value}</Txt> : null}
    </Pressable>
  );
}
