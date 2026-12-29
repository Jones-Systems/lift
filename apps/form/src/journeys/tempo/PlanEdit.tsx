import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PanResponder, Platform, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { haptic } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Guide, Move, Setup } from '../port';
import { count } from '../progress/records';
import { Icon } from './Icon';
import { Pop, Squeeze } from './motion';
import { planMotion, planStyle as p, step, tiles } from './plan.tokens';
import { Choice, Exchange, Glide, Unroll } from './PlanMotion';
import { Picker, Tile } from './PlanPicture';
import { color, s, spring } from './tokens';
import { Action, T, useLayout } from './ui';

const minutes = [5, 10, 20, 30] as const;
/** Four lengths, side by side. */
export function Lengths({ now, choose }: { now: Setup['minutes'] | number; choose(value: Setup['minutes']): void }) {
  const { large } = useLayout();
  return <View style={[p.lengths, large && p.lengthsLarge]} accessibilityRole="radiogroup" accessibilityLabel="How long today">
    {minutes.map(value => {
      const on = value === now;
      return <Choice key={value} accessibilityRole="radio" accessibilityState={{ checked: on, selected: on }} aria-checked={on} accessibilityLabel={value + ' minutes'}
        onPress={() => { if (!on) choose(value); }} style={p.length}>
        <View style={[p.chipBack, on && p.chipOn]} />
        <Pop mark={on}><T kind="action" style={[s.centered, on && s.white]}>{value}</T></Pop>
        <T kind="caption" style={on ? s.white : s.muted}>min</T>
      </Choice>;
    })}
  </View>;
}

type RowProps = {
  move: Move; index: number; total: number; held: boolean; open: boolean; tint: string;
  /** Where the held row should sit, relative to its slot. */
  offset: number;
  grab(): void; drag(dy: number): void; drop(): void; shift(by: 1 | -1): void; remove(): void; count(sets: number): void; size(height: number): void; toggle(): void; bring(node: View | null): void;
  swap(guide: Guide): void; choices(): Guide[]; tune(): void;
};
const web = Platform.OS === 'web';
function EditRow({ move, index, total, held, open, offset, tint, ...on }: RowProps) {
  const quiet = useReduceMotion();
  const at = useSharedValue(0), lift = useSharedValue(0);
  const act = useRef(on);
  act.current = on;
  const armed = useRef(false), carried = useRef(false);
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const area = useRef<View>(null);
  useLayoutEffect(() => {
    if (held) at.value = offset;
    else at.value = quiet ? 0 : withSpring(0, spring.settle);
    lift.value = quiet ? Number(held) : withSpring(Number(held), spring.snap);
  }, [at, held, lift, offset, quiet]);
  useEffect(() => {
    // A finger that is carrying a row must not also scroll the page.
    const node = area.current as unknown;
    if (!web || !(node instanceof HTMLElement)) return () => clearTimeout(hold.current);
    const stay = (event: Event) => { if (armed.current) event.preventDefault(); };
    node.addEventListener('touchmove', stay, { passive: false });
    return () => { clearTimeout(hold.current); node.removeEventListener('touchmove', stay); };
  }, []);
  const end = () => {
    clearTimeout(hold.current);
    if (armed.current) act.current.drop();
    armed.current = false;
  };
  const drawer = useRef<View>(null);
  const [swapping, setSwapping] = useState(false);
  useEffect(() => { if (!open) setSwapping(false); }, [open]);
  useEffect(() => {
    if (!open) return;
    const settle = setTimeout(() => act.current.bring(drawer.current), planMotion.beat);
    return () => clearTimeout(settle);
  }, [open, swapping]);
  const tap = () => { if (!carried.current) act.current.toggle(); };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => {
      carried.current = false;
      hold.current = setTimeout(() => { armed.current = true; carried.current = true; haptic('selection'); act.current.grab(); }, planMotion.hold);
    },
    onPanResponderMove: (_, drag) => {
      if (armed.current) act.current.drag(drag.dy);
      else if (Math.abs(drag.dy) + Math.abs(drag.dx) > planMotion.slip) { carried.current = true; clearTimeout(hold.current); }
    },
    onPanResponderTerminationRequest: () => !armed.current,
    onPanResponderRelease: () => { end(); if (!web) tap(); }, onPanResponderTerminate: end,
  })).current;
  // The row is one button. Browsers report taps, keys and screen readers here; phones use the responder above.
  const press = web ? { tabIndex: 0 as const, onClick: () => { tap(); carried.current = false; },
    onKeyDown: (event: { key: string; preventDefault(): void }) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); act.current.toggle(); } } } : {};
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: at.value }, { scale: 1 + lift.value * (planMotion.lift - 1) }] }));
  const sets = count(move.sets, 'set');
  const tools = [
    { icon: 'up', label: 'Earlier', spoken: `Move ${move.name} earlier`, off: index === 0, run: () => on.shift(-1) },
    { icon: 'down', label: 'Later', spoken: `Move ${move.name} later`, off: index === total - 1, run: () => on.shift(1) },
    { icon: 'trash', label: 'Remove', spoken: 'Remove ' + move.name, off: total < 2, run: on.remove },
  ] as const;
  return <Glide still={held} style={[p.slot, held && p.held]}>
    <Animated.View style={[p.editRow, held && p.lifted, moving]} onLayout={event => on.size(event.nativeEvent.layout.height)}>
      {open && !held && <View style={p.editBack} />}
      <View ref={area} style={[p.drag, web && { userSelect: 'none', cursor: held ? 'grabbing' : 'pointer', WebkitTouchCallout: 'none' } as never]}
        {...pan.panHandlers} {...press} testID={'drag-' + index} accessible accessibilityRole="button" accessibilityLabel={`${move.name}, ${sets}. ${index + 1} of ${total}`}
        accessibilityState={{ expanded: open }} aria-expanded={open} accessibilityHint="Opens its sets and order. Press and hold to drag it."
        accessibilityActions={[{ name: 'activate' }, { name: 'earlier', label: 'Move earlier' }, { name: 'later', label: 'Move later' }]}
        onAccessibilityAction={({ nativeEvent }) => nativeEvent.actionName === 'activate' ? on.toggle() : on.shift(nativeEvent.actionName === 'earlier' ? -1 : 1)}>
        <View style={p.grip}>{[0, 1, 2].map(i => <View key={i} style={[p.gripBar, held && p.gripHeld]} />)}</View>
        <Exchange mark={move.id} style={p.trade}>
          <Tile guide={move} tint={tint} small />
          <View style={p.words}><T kind="label">{move.name}</T><T kind="detail" style={s.muted}>{sets}</T></View>
        </Exchange>
        <Icon name={open ? 'up' : 'down'} size={20} tint={open ? color.action : color.muted} />
      </View>
      {open && <Unroll><View ref={drawer} collapsable={false} style={p.editTools}>
        <View style={p.count}>
          {([-1, 1] as const).map(by => {
            const off = by < 0 ? move.sets <= 1 : move.sets >= step.setMax;
            return <React.Fragment key={by}>
              {by > 0 && <Pop mark={move.sets}><T kind="action" accessibilityLiveRegion="polite" style={p.countText}>{sets}</T></Pop>}
              <Squeeze accessibilityRole="button" accessibilityLabel={(by < 0 ? 'Fewer sets of ' : 'More sets of ') + move.name} disabled={off}
                accessibilityState={{ disabled: off }} aria-disabled={off} onPress={() => on.count(move.sets + by)} style={p.stepKey}>
                <Icon name={by < 0 ? 'minus' : 'plus'} tint={off ? color.plan : color.action} />
              </Squeeze>
            </React.Fragment>;
          })}
        </View>
        <View style={p.tools}>
          {tools.map(tool => <Squeeze key={tool.label} accessibilityRole="button" accessibilityLabel={tool.spoken} disabled={tool.off}
            accessibilityState={{ disabled: tool.off }} aria-disabled={tool.off} onPress={tool.run} style={[p.tool, tool.off && p.toolOff]}>
            <Icon name={tool.icon} size={18} tint={tool.off ? color.plan : color.action} />
            <T kind="small" style={tool.off ? s.muted : s.accent}>{tool.label}</T>
          </Squeeze>)}
        </View>
        <View style={p.links}>
          <Action kind="chip" icon={swapping ? 'up' : 'swap'} label="Swap" hint={'Shows other exercises to do instead of ' + move.name + '.'} onPress={() => setSwapping(value => !value)} />
          <Action kind="chip" icon="edit" label="Weights and reps" hint={'Opens every set of ' + move.name + '.'} onPress={on.tune} />
        </View>
        {swapping && <Unroll style={p.editPicker}><Picker guides={on.choices()} verb="Swap in" pick={guide => { setSwapping(false); on.swap(guide); }} /></Unroll>}
      </View></Unroll>}
    </Animated.View>
  </Glide>;
}

/** The same list, loosened. Each exercise stays one line until it is chosen; hold any of them to carry it. */
export function EditList({ moves, order, remove, sets, add, options, full, bring, swap, choices, tune }: {
  moves: Move[]; order(keys: string[]): void; remove(move: Move): void; sets(move: Move, sets: number): void;
  add(guide: Guide): void; options: Guide[]; full: boolean; bring(node: View | null): void;
  swap(move: Move, guide: Guide): void; choices(key: string): Guide[]; tune(move: Move): void;
}) {
  const saved = moves.map(move => move.key).join();
  const [keys, setKeys] = useState<string[] | null>(null);
  const [held, hold] = useState<{ key: string; dy: number; top: number } | null>(null);
  const [adding, setAdding] = useState(false);
  const [chosen, choose] = useState<string | null>(null);
  const heights = useRef<Record<string, number>>({});
  useEffect(() => { setKeys(null); }, [saved]);
  const list = keys?.length === moves.length ? keys.flatMap(key => moves.find(move => move.key === key) ?? []) : moves;
  const now = useRef(list);
  now.current = list;
  const top = (rows: Move[], key: string) => {
    let y = 0;
    for (const row of rows) { if (row.key === key) return y; y += heights.current[row.key] ?? 0; }
    return y;
  };
  function drag(key: string, dy: number) {
    if (!held) return;
    const middle = held.top + dy + (heights.current[key] ?? 0) / 2;
    const others = now.current.filter(row => row.key !== key);
    let y = 0, place = 0;
    for (const row of others) {
      const tall = heights.current[row.key] ?? 0;
      if (middle > y + tall / 2) place++;
      y += tall;
    }
    const next = others.map(row => row.key);
    next.splice(place, 0, key);
    if (next.join() !== now.current.map(row => row.key).join()) { haptic('selection'); setKeys(next); }
    hold({ ...held, dy });
  }
  const shift = (index: number, by: 1 | -1) => {
    const next = list.map(move => move.key), [key] = next.splice(index, 1);
    next.splice(index + by, 0, key);
    order(next);
  };
  return <View style={p.list}>
    {list.map((move, index) => <EditRow key={move.key} move={move} index={index} total={list.length} held={held?.key === move.key} bring={bring} open={chosen === move.key}
      toggle={() => choose(chosen === move.key ? null : move.key)}
      tint={tiles[moves.indexOf(move) % tiles.length]} offset={held ? held.top + held.dy - top(list, move.key) : 0}
      size={height => { heights.current[move.key] = height; }}
      grab={() => hold({ key: move.key, dy: 0, top: top(now.current, move.key) })} drag={dy => drag(move.key, dy)}
      drop={() => { hold(null); order(now.current.map(row => row.key)); }}
      shift={by => shift(index, by)} remove={() => { choose(null); remove(move); }} count={n => sets(move, n)}
      swap={guide => swap(move, guide)} choices={() => choices(move.key)} tune={() => tune(move)} />)}
    <Glide style={[p.slot, p.add]}>
      <Action kind={adding ? 'chip' : 'secondary'} icon={adding ? 'close' : 'plus'} label={adding ? 'Not now' : 'Add an exercise'}
        reason={full ? 'This workout is full.' : undefined} onPress={() => setAdding(value => !value)} />
      {adding && !full && <Unroll style={p.how}><Picker guides={options} verb="Add" pick={guide => { add(guide); setAdding(false); }} /></Unroll>}
    </Glide>
  </View>;
}
