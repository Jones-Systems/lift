// One number and its neighbours on a line. Tap a neighbour to take it, or drag the line. The number in the middle is the one
// that will be written, so there is nothing to confirm.
//
// The line itself takes every touch and the numbers take none. A browser sends the rest of a touch to the element it began
// on, and the numbers come and go as the line moves: a touch that began on one would never be heard to end.
import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, PanResponder, Platform, View } from 'react-native';
import { haptic } from '../../shared/motion';
import { carry, stepsAt } from './line';
import { dragCss, line, motion, s, tabular, type } from './tokens';
import { T } from './ui';

type Props = {
  /** What the line sets, for a screen reader. */ name: string; value: number; step: number; min: number; max: number; tall: boolean;
  text: (value: number) => string; spoken: (value: number) => string; /** The value written last time, marked under its number. */ last: number | null;
  /** Weights are longer than counts. */ weight?: boolean; /** The middle can hold a word instead of a number. */ word?: boolean; reduceMotion: boolean; onChange: (value: number) => void; testID: string;
};
const easing = Easing.bezier(...motion.out);
const KEYS: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };

export function NumberLine({ name, value, step, min, max, tall, text, spoken, last, weight = false, word = false, reduceMotion, onChange, testID }: Props) {
  const size = { ...line[tall ? 'tall' : 'close'], ...(word ? line.word : weight ? line[tall ? 'weightTall' : 'weightClose'] : null) }, { near, far } = size;
  const indexOf = (v: number) => Math.round((v - min) / step), top = indexOf(max), at = indexOf(value);
  const pos = useRef(new Animated.Value(at)).current, live = useRef({ goal: at, sent: at, base: at, here: at, width: 0, downAt: 0, dragging: false, movedAt: 0 }).current;
  const props = useRef({ onChange, reduceMotion, top, near, far, step, min }); props.current = { onChange, reduceMotion, top, near, far, step, min };
  useEffect(() => { const id = pos.addListener((e) => { live.here = e.value; }); return () => pos.removeListener(id); }, [pos, live]);

  const clamp = (i: number) => Math.min(props.current.top, Math.max(0, i));
  const glide = (to: number, ms: number) => {
    live.goal = to;
    if (props.current.reduceMotion) { pos.stopAnimation(); pos.setValue(to); return; }
    Animated.timing(pos, { toValue: to, duration: ms, easing, useNativeDriver: false }).start();
  };
  const send = (i: number) => { if (i === live.sent) return; live.sent = i; haptic('selection'); props.current.onChange(props.current.min + i * props.current.step); };
  const nudge = (by: number) => { const to = clamp(live.goal + by); send(to); glide(to, line.tapMs); };
  // A number that changed elsewhere (another set, an undo) moves the line to it.
  useEffect(() => { if (at !== live.sent && !live.dragging) { live.sent = at; glide(at, line.settleMs); } }, [at]); // eslint-disable-line react-hooks/exhaustive-deps

  const pan = useMemo(() => {
    const settle = (steps: number) => { const to = clamp(Math.round(live.here + steps)); live.dragging = false; send(to); glide(to, line.settleMs); };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => { live.downAt = e.nativeEvent.locationX; live.dragging = false; },
      onPanResponderMove: (_, g) => {
        if (!live.dragging) { if (Math.abs(g.dx) <= line.moved || Math.abs(g.dx) <= Math.abs(g.dy)) return; live.dragging = true; pos.stopAnimation(); live.base = live.here + g.dx / props.current.near; }
        live.movedAt = Date.now(); const p = Math.max(-line.give, Math.min(props.current.top + line.give, live.base - g.dx / props.current.near)), i = clamp(Math.round(p));
        pos.setValue(p); live.goal = i; send(i);
      },
      onPanResponderRelease: (_, g) => {
        if (live.dragging) { settle(carry(g.vx, Date.now() - live.movedAt, props.current.near)); return; }
        const by = stepsAt(live.downAt - live.width / 2, props.current.near, props.current.far); if (by) nudge(by);
      },
      onPanResponderTerminate: () => { if (live.dragging) settle(0); },
      // The page may take over a finger that goes up or down, never one that is moving the line.
      onPanResponderTerminationRequest: () => !live.dragging,
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const keys = Platform.OS === 'web' ? { tabIndex: 0 as const, onKeyDown: (e: { key: string; preventDefault: () => void }) => { const by = KEYS[e.key]; if (by) { e.preventDefault(); nudge(by); } } } : {};
  const from = Math.max(0, at - line.window), items = Array.from({ length: Math.min(top, at + line.window) - from + 1 }, (_, n) => from + n);
  return (
    <View testID={testID} {...pan.panHandlers} {...keys} onLayout={(e) => { live.width = e.nativeEvent.layout.width; }} style={[s.lineBox, { height: size.row + type.tag.line }, dragCss]}
      accessible accessibilityRole="adjustable" accessibilityLabel={name} accessibilityValue={{ min, max, now: value, text: spoken(value) }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)}>
      {items.map((i) => {
        const v = min + i * step, shown = text(v), fontSize = !word && shown.length >= line.long ? size.size * line.longShare : size.size, small = size.beside / fontSize, range = [i - 2, i - 1, i, i + 1, i + 2];
        const x = pos.interpolate({ inputRange: range, outputRange: [far, near, 0, -near, -far] }), scale = pos.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [small, 1, small], extrapolate: 'clamp' });
        const opacity = pos.interpolate({ inputRange: range, outputRange: [line.farFade, line.nearFade, 1, line.nearFade, line.farFade], extrapolate: 'clamp' });
        return (
          <Animated.View key={i} pointerEvents="none" style={[s.item, { height: size.row, transform: [{ translateX: x }] }]}>
            <Animated.View style={{ opacity, transform: [{ scale }] }}><T as="clock" style={[tabular, s.center, { fontSize, lineHeight: size.row }]}>{shown}</T></Animated.View>
            {last !== null && indexOf(last) === i ? <View style={s.tagSpot}><T as="tag" tone="green" numberOfLines={1}>last time</T></View> : null}
          </Animated.View>
        );
      })}
    </View>
  );
}
