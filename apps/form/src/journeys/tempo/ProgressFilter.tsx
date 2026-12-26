import React, { useEffect, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { haptic } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { count, periods, type Period } from '../progress/records';
import { Icon } from './Icon';
import { Pop, Squeeze } from './motion';
import { p } from './progress.tokens';
import { Grip, Star, Switch } from './ProgressParts';
import { Sheet } from './Sheet';
import type { Exercise } from './stats';
import { useExtras } from './store';
import { chosenState } from './todayBand';
import { color, s, spring } from './tokens';
import { Action, T } from './ui';

type RowProps = {
  item: Exercise; y: number; held: boolean; drag: SharedValue<number>; favourite: boolean; on: boolean; arranging: boolean;
  first: boolean; last: boolean; measured(height: number): void;
  star(): void; show(): void; hold(): void; letGo(): void; arrange(): void; nudge(by: -1 | 1): void;
};
function Row({ item, y, held, drag, favourite, on, arranging, first, last, measured, star, show, hold, letGo, arrange, nudge }: RowProps) {
  const quiet = useReduceMotion();
  const at = useSharedValue(y), lift = useSharedValue(0);
  useEffect(() => { if (!held) at.value = quiet ? y : withSpring(y, spring.settle); }, [at, held, quiet, y]);
  useEffect(() => { lift.value = quiet ? 0 : withSpring(held ? 1 : 0, spring.snap); }, [held, lift, quiet]);
  // While it is held the row follows the finger; when it is let go it springs into its new place.
  const place = useAnimatedStyle(() => {
    if (held) at.value = drag.value;
    return { zIndex: held ? 2 : 0, transform: [{ translateY: at.value }, { scale: 1 + lift.value * 0.03 }, { skewX: `${lift.value * -3}deg` }] };
  }, [held]);
  return <Animated.View style={[p.rosterRow, place]}>
    <View onLayout={event => measured(event.nativeEvent.layout.height)} style={p.rosterSlot}>
      <View style={[p.rosterCard, favourite && p.rosterFavourite, held && p.rosterHeld]}>
        <Squeeze accessibilityRole="button" accessibilityLabel={`Favourite ${item.move.name}`} {...chosenState(favourite)} onPress={star} style={p.small}>
          <Pop mark={favourite}><Star on={favourite} /></Pop>
        </Squeeze>
        <Pressable accessibilityRole="button" accessibilityLabel={item.move.name} {...chosenState(on)}
          accessibilityHint={favourite ? 'Shows or hides it on Progress. Press and hold to reorder.' : 'Shows or hides it on Progress.'}
          accessibilityActions={favourite ? [{ name: 'up', label: 'Move up' }, { name: 'down', label: 'Move down' }] : undefined}
          onAccessibilityAction={event => nudge(event.nativeEvent.actionName === 'up' ? -1 : 1)}
          delayLongPress={260} onLongPress={favourite ? hold : undefined} onPressOut={letGo} onPress={show} style={p.rosterName}>
          <T kind="label">{item.move.name}</T>
          <T kind="small" style={s.muted}>{`Done ${item.times === 1 ? 'once' : count(item.times, 'time')}`}</T>
        </Pressable>
        {favourite && <Squeeze accessibilityRole="button" accessibilityLabel={`Move ${item.move.name}`} accessibilityState={{ expanded: arranging }} aria-expanded={arranging}
          onLongPress={hold} delayLongPress={160} onPressOut={letGo} onPress={arrange} style={p.small}>
          <Grip />
        </Squeeze>}
        <Squeeze accessibilityRole="checkbox" accessibilityLabel={`Show ${item.move.name} on Progress`} accessibilityState={{ checked: on }} aria-checked={on} onPress={show} style={p.small}>
          <Pop mark={on} style={[p.tick, on && p.tickOn]}>{on && <Icon name="check" size={16} tint={color.surface} />}</Pop>
        </Squeeze>
      </View>
      {arranging && <View style={p.nudge}>
        {!first && <Action kind="chip" icon="up" label="Move up" onPress={() => nudge(-1)} />}
        {!last && <Action kind="chip" icon="down" label="Move down" onPress={() => nudge(1)} />}
      </View>}
    </View>
  </Animated.View>;
}

function Roster({ all, shown, show }: { all: Exercise[]; shown: string[]; show(id: string, on: boolean): void }) {
  const { favourites, star, orderFavourites } = useExtras();
  const mine = favourites.filter(id => all.some(item => item.id === id));
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [headings, setHeadings] = useState<Record<string, number>>({});
  const [held, setHeld] = useState<string>();
  const [arranging, arrange] = useState<string>();
  const [order, setOrder] = useState(mine);
  const drag = useSharedValue(0);
  const list = held ? order : mine;
  const rest = all.filter(item => !list.includes(item.id));
  const byId = new Map(all.map(item => [item.id, item]));

  let y = 0;
  const spots = new Map<string, number>();
  const headY = { mine: 0, rest: 0 };
  if (list.length) y += headings.mine ?? 0;
  for (const id of list) { spots.set(id, y); y += heights[id] ?? 0; }
  headY.rest = y;
  if (rest.length) y += headings.rest ?? 0;
  for (const { id } of rest) { spots.set(id, y); y += heights[id] ?? 0; }

  const live = useRef({ held, list, spots, heights, begin: 0, moving: false });
  live.current = { ...live.current, held, list, spots, heights };
  const drop = () => {
    const now = live.current;
    if (!now.held) return;
    now.moving = false;
    orderFavourites([...now.list, ...favourites.filter(id => !now.list.includes(id))]);
    setHeld(undefined);
  };
  const dropping = useRef(drop);
  dropping.current = drop;
  const hold = (id: string) => {
    drag.value = spots.get(id) ?? 0;
    live.current.begin = spots.get(id) ?? 0;
    haptic('selection');
    arrange(undefined);
    setOrder(mine);
    setHeld(id);
  };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: () => !!live.current.held,
    onPanResponderGrant: () => { live.current.moving = true; },
    onPanResponderMove: (_, { dy }) => {
      const now = live.current;
      if (!now.held) return;
      const place = now.begin + dy;
      drag.value = place;
      const at = now.list.indexOf(now.held), middle = place + (now.heights[now.held] ?? 0) / 2;
      const over = now.list.findIndex(id => middle < (now.spots.get(id) ?? 0) + (now.heights[id] ?? 0));
      const to = over < 0 ? now.list.length - 1 : over;
      if (to === at) return;
      const next = now.list.filter(id => id !== now.held);
      next.splice(to, 0, now.held);
      now.list = next;
      haptic('selection');
      setOrder(next);
    },
    onPanResponderRelease: () => dropping.current(), onPanResponderTerminate: () => dropping.current(),
    onPanResponderTerminationRequest: () => false,
  })).current;
  // A browser would scroll the sheet under a held row.
  const box = useRef<View>(null);
  useEffect(() => {
    const node = box.current as unknown;
    if (Platform.OS !== 'web' || !(node instanceof HTMLElement)) return;
    const still = (event: TouchEvent) => { if (live.current.held && event.cancelable) event.preventDefault(); };
    node.addEventListener('touchmove', still, { passive: false });
    return () => node.removeEventListener('touchmove', still);
  }, []);

  const nudge = (id: string, by: -1 | 1) => {
    const at = mine.indexOf(id), to = at + by;
    if (at < 0 || to < 0 || to >= mine.length) return;
    const next = mine.filter(item => item !== id);
    next.splice(to, 0, id);
    orderFavourites(next);
  };
  const heading = (name: 'mine' | 'rest', title: string, hint: string) => <View style={[p.rosterHead, { top: headY[name] }]}
    onLayout={event => { const { height } = event.nativeEvent.layout; setHeadings(was => was[name] === height ? was : { ...was, [name]: height }); }}>
    <T kind="sub" accessibilityRole="header">{title}</T>
    <T kind="detail" style={s.muted}>{hint}</T>
  </View>;
  return <View ref={box} {...pan.panHandlers} style={[p.roster, { height: y }]}>
    {list.length > 0 && heading('mine', 'Your favourites', list.length > 1 ? 'Press and hold one to move it.' : 'First on Progress.')}
    {rest.length > 0 && heading('rest', list.length ? 'Everything else' : 'What you do most', list.length ? 'Most often first.' : 'Tap a star to keep one at the top.')}
    {[...all].map(item => {
      const { id } = item, at = list.indexOf(id);
      return <Row key={id} item={byId.get(id) ?? item} y={spots.get(id) ?? 0} held={held === id} drag={drag} favourite={at >= 0} on={shown.includes(id)}
        first={at === 0} last={at === list.length - 1} arranging={arranging === id && at >= 0 && list.length > 1}
        measured={height => setHeights(was => was[id] === height ? was : { ...was, [id]: height })}
        star={() => { arrange(undefined); star(id); }} show={() => show(id, !shown.includes(id))} hold={() => hold(id)}
        letGo={() => setTimeout(() => { if (!live.current.moving) dropping.current(); })}
        arrange={() => arrange(arranging === id ? undefined : id)} nudge={by => nudge(id, by)} />;
    })}
  </View>;
}

/** Which exercises Progress shows, how far back, and which ones come first. */
export function ProgressFilter({ open, onClose, all, shown, show, period, setPeriod }: {
  open: boolean; onClose(): void; all: Exercise[]; shown: string[]; show(id: string, on: boolean): void; period: Period; setPeriod(period: Period): void;
}) {
  return <Sheet open={open} onClose={onClose} title="Your exercises" name="filter"
    footer={<Action label={`Show ${count(shown.length, 'exercise')}`} onPress={onClose} />}>
    <View style={p.ranges}><Switch options={periods} value={period} onChange={setPeriod} /></View>
    <Roster all={all} shown={shown} show={show} />
  </Sheet>;
}
