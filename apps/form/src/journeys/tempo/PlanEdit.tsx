import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PanResponder, Platform, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { haptic } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Guide, Move, Setup } from '../port';
import { Icon } from './Icon';
import { Pop, Squeeze } from './motion';
import { planMotion, planStyle as p, step, tiles } from './plan.tokens';
import { Exchange, Glide, Unroll } from './PlanMotion';
import { Picker, Tile } from './PlanPicture';
import { color, s, spring } from './tokens';
import { Action, CircleButton, Slashes, T, useLayout } from './ui';

const minutes = [5, 10, 20, 30] as const;
/** Four lengths, side by side. */
export function Lengths({ now, choose }: { now: Setup['minutes'] | number; choose(value: Setup['minutes']): void }) {
  const { large } = useLayout();
  return <View style={[p.lengths, large && p.lengthsLarge]} accessibilityRole="radiogroup" accessibilityLabel="How long today">
    {minutes.map(value => {
      const on = value === now;
      return <Squeeze key={value} accessibilityRole="radio" accessibilityState={{ checked: on, selected: on }} accessibilityLabel={value + ' minutes'}
        onPress={() => { if (!on) choose(value); }} style={p.length}>
        <View style={[p.chipBack, on && p.chipOn]} />
        <Pop mark={on}><T kind="action" style={[s.centered, on && s.white]}>{value}</T></Pop>
        <T kind="caption" style={on ? s.white : s.muted}>min</T>
      </Squeeze>;
    })}
  </View>;
}

type RowProps = {
  move: Move; index: number; total: number; held: boolean; tint: string;
  /** Where the held row should sit, relative to its slot. */
  offset: number;
  grab(): void; drag(dy: number): void; drop(): void; shift(by: 1 | -1): void; remove(): void; count(sets: number): void; size(height: number): void;
};
function EditRow({ move, index, total, held, offset, tint, ...on }: RowProps) {
  const quiet = useReduceMotion();
  const at = useSharedValue(0), lift = useSharedValue(0);
  const act = useRef(on);
  act.current = on;
  const armed = useRef(false);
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
    if (Platform.OS !== 'web' || !(node instanceof HTMLElement)) return () => clearTimeout(hold.current);
    const stay = (event: Event) => { if (armed.current) event.preventDefault(); };
    node.addEventListener('touchmove', stay, { passive: false });
    return () => { clearTimeout(hold.current); node.removeEventListener('touchmove', stay); };
  }, []);
  const end = () => {
    clearTimeout(hold.current);
    if (armed.current) act.current.drop();
    armed.current = false;
  };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => {
      hold.current = setTimeout(() => { armed.current = true; haptic('selection'); act.current.grab(); }, planMotion.hold);
    },
    onPanResponderMove: (_, drag) => {
      if (armed.current) act.current.drag(drag.dy);
      else if (Math.abs(drag.dy) + Math.abs(drag.dx) > planMotion.slip) clearTimeout(hold.current);
    },
    onPanResponderTerminationRequest: () => !armed.current,
    onPanResponderRelease: end, onPanResponderTerminate: end,
  })).current;
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: at.value }, { scale: 1 + lift.value * (planMotion.lift - 1) }] }));
  return <Glide still={held} style={[p.slot, held && p.held]}>
    <Animated.View style={[p.editRow, held && p.lifted, moving]} onLayout={event => on.size(event.nativeEvent.layout.height)}>
      <View style={p.dragRow}>
        <View ref={area} style={[p.drag, Platform.OS === 'web' && { userSelect: 'none', cursor: held ? 'grabbing' : 'grab', WebkitTouchCallout: 'none' } as never]}
          {...pan.panHandlers} testID={'drag-' + index} accessible accessibilityLabel={`${move.name}, ${index + 1} of ${total}`}
          accessibilityHint="Press and hold, then drag to move it."
          accessibilityActions={[{ name: 'earlier', label: 'Move earlier' }, { name: 'later', label: 'Move later' }]}
          onAccessibilityAction={({ nativeEvent }) => on.shift(nativeEvent.actionName === 'earlier' ? -1 : 1)}>
          <Slashes tints={held ? [color.blue, color.blue] : [color.plan, color.plan]} size={18} />
          <Exchange mark={move.id} style={p.trade}>
            <Tile guide={move} tint={tint} small />
            <View style={p.words}><T kind="label">{move.name}</T></View>
          </Exchange>
        </View>
        <CircleButton icon="trash" label={'Remove ' + move.name} onPress={on.remove} reason={total < 2 ? 'Keep at least one exercise.' : undefined} />
      </View>
      <View style={p.editTools}>
        <View style={p.count}>
          {([-1, 1] as const).map(by => {
            const off = by < 0 ? move.sets <= 1 : move.sets >= step.setMax;
            return <React.Fragment key={by}>
              {by > 0 && <Pop mark={move.sets}><T kind="small" accessibilityLiveRegion="polite" style={p.countText}>{move.sets} {move.sets === 1 ? 'set' : 'sets'}</T></Pop>}
              <Squeeze accessibilityRole="button" accessibilityLabel={(by < 0 ? 'Fewer sets of ' : 'More sets of ') + move.name} disabled={off}
                accessibilityState={{ disabled: off }} onPress={() => on.count(move.sets + by)} style={[p.stepKey, p.stepKeySmall]}>
                <Icon name={by < 0 ? 'minus' : 'plus'} size={20} tint={off ? color.plan : color.action} />
              </Squeeze>
            </React.Fragment>;
          })}
        </View>
        <View style={p.order}>
          {([-1, 1] as const).map(by => {
            const off = by < 0 ? index === 0 : index === total - 1;
            return <Squeeze key={by} accessibilityRole="button" accessibilityLabel={`Move ${move.name} ${by < 0 ? 'earlier' : 'later'}`} disabled={off}
              accessibilityState={{ disabled: off }} onPress={() => on.shift(by)} style={[p.orderKey, off && p.orderOff]}>
              <Icon name={by < 0 ? 'up' : 'down'} tint={off ? color.rule : color.ink} />
            </Squeeze>;
          })}
        </View>
      </View>
    </Animated.View>
  </Glide>;
}

/** The same list, loosened: hold a row to carry it, or use its buttons. */
export function EditList({ moves, order, remove, count, add, options, full }: {
  moves: Move[]; order(keys: string[]): void; remove(move: Move): void; count(move: Move, sets: number): void;
  add(guide: Guide): void; options: Guide[]; full: boolean;
}) {
  const saved = moves.map(move => move.key).join();
  const [keys, setKeys] = useState<string[] | null>(null);
  const [held, hold] = useState<{ key: string; dy: number; top: number } | null>(null);
  const [adding, setAdding] = useState(false);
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
    {list.map((move, index) => <EditRow key={move.key} move={move} index={index} total={list.length} held={held?.key === move.key}
      tint={tiles[moves.indexOf(move) % tiles.length]} offset={held ? held.top + held.dy - top(list, move.key) : 0}
      size={height => { heights.current[move.key] = height; }}
      grab={() => hold({ key: move.key, dy: 0, top: top(now.current, move.key) })} drag={dy => drag(move.key, dy)}
      drop={() => { hold(null); order(now.current.map(row => row.key)); }}
      shift={by => shift(index, by)} remove={() => remove(move)} count={sets => count(move, sets)} />)}
    <Glide style={[p.slot, p.add]}>
      <Action kind={adding ? 'chip' : 'secondary'} icon={adding ? 'close' : 'plus'} label={adding ? 'Not now' : 'Add an exercise'}
        reason={full ? 'That’s plenty for one workout.' : undefined} onPress={() => setAdding(value => !value)} />
      {adding && !full && <Unroll style={p.how}><Picker guides={options} verb="Add" pick={guide => { add(guide); setAdding(false); }} /></Unroll>}
    </Glide>
  </View>;
}
