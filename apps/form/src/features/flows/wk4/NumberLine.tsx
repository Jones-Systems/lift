// One number and its neighbours on a line. Tap a neighbour to take it, or drag the line. The number in the middle is the one
// that will be written, so there is nothing to confirm.
import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, View } from 'react-native';
import { haptic } from '../../shared/motion';
import { dragCss, line, motion, s, tabular, type } from './tokens';
import { T } from './ui';

type Props = {
  /** What the line sets, for a screen reader. */ name: string; value: number; step: number; min: number; max: number; tall: boolean;
  text: (value: number) => string; spoken: (value: number) => string; /** The value written last time, marked under its number. */ last: number | null;
  /** The middle can hold a word instead of a number. */ word?: boolean; reduceMotion: boolean; onChange: (value: number) => void; testID: string;
};
const easing = Easing.bezier(...motion.out);

export function NumberLine({ name, value, step, min, max, tall, text, spoken, last, word = false, reduceMotion, onChange, testID }: Props) {
  const size = word ? { ...line[tall ? 'tall' : 'close'], ...line.word } : line[tall ? 'tall' : 'close'], { near, far } = size;
  const indexOf = (v: number) => Math.round((v - min) / step), top = indexOf(max), at = indexOf(value);
  const pos = useRef(new Animated.Value(at)).current, live = useRef({ goal: at, sent: at, base: at, here: at, dragEnd: 0, dragging: false, movedAt: 0 }).current;
  const props = useRef({ onChange, reduceMotion, top, near, step, min }); props.current = { onChange, reduceMotion, top, near, step, min };
  useEffect(() => { const id = pos.addListener((e) => { live.here = e.value; }); return () => pos.removeListener(id); }, [pos, live]);

  const glide = (to: number, ms: number) => {
    live.goal = to;
    if (props.current.reduceMotion) { pos.stopAnimation(); pos.setValue(to); return; }
    Animated.timing(pos, { toValue: to, duration: ms, easing, useNativeDriver: false }).start();
  };
  const send = (i: number) => { if (i === live.sent) return; live.sent = i; haptic('selection'); props.current.onChange(props.current.min + i * props.current.step); };
  // A number that changed elsewhere (another set, an undo) moves the line to it.
  useEffect(() => { if (at !== live.sent && !live.dragging) { live.sent = at; glide(at, line.settleMs); } }, [at]); // eslint-disable-line react-hooks/exhaustive-deps

  const pan = useMemo(() => {
    const clamp = (i: number) => Math.min(props.current.top, Math.max(0, i));
    const end = (vx: number) => {
      const throwBy = Math.max(-line.flingMost, Math.min(line.flingMost, -vx * line.flingMs / props.current.near)), to = clamp(Math.round(live.here + throwBy));
      live.dragEnd = Date.now(); live.dragging = false; send(to); glide(to, line.settleMs);
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > line.moved && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => { live.dragging = true; pos.stopAnimation(); live.base = live.here; },
      onPanResponderMove: (_, g) => { live.movedAt = Date.now(); const p = Math.max(-0.35, Math.min(props.current.top + 0.35, live.base - g.dx / props.current.near)); pos.setValue(p); const i = clamp(Math.round(p)); live.goal = i; send(i); },
      // A finger that stopped before it let go meant the number it stopped on.
      onPanResponderRelease: (_, g) => end(Date.now() - live.movedAt > line.stillMs ? 0 : g.vx), onPanResponderTerminate: () => end(0), onPanResponderTerminationRequest: () => false,
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const nudge = (by: number) => { const to = Math.min(top, Math.max(0, live.goal + by)); send(to); glide(to, line.tapMs); };
  const keys = Platform.OS === 'web' ? { tabIndex: 0 as const, onKeyDown: (e: { key: string; preventDefault: () => void }) => { const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (by) { e.preventDefault(); nudge(by); } } } : {};
  const from = Math.max(0, at - line.window), items = Array.from({ length: Math.min(top, at + line.window) - from + 1 }, (_, n) => from + n);
  return (
    <View testID={testID} {...pan.panHandlers} style={[{ height: size.row + type.tag.line }, dragCss]}>
      {items.map((i) => {
        const v = min + i * step, here = i === at, range = [i - 2, i - 1, i, i + 1, i + 2], width = here ? near + line.target / 2 : Math.min(line.target + 16, far - near + 16);
        const x = pos.interpolate({ inputRange: range, outputRange: [far, near, 0, -near, -far] }), small = size.beside / size.size, scale = pos.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [small, 1, small], extrapolate: 'clamp' });
        const opacity = pos.interpolate({ inputRange: range, outputRange: [line.farFade, line.nearFade, 1, line.nearFade, line.farFade], extrapolate: 'clamp' });
        const say = spoken(v), label = <Animated.View pointerEvents="none" style={[s.number, { opacity, transform: [{ scale }] }]}><T as="clock" style={[tabular, s.center, { fontSize: size.size, lineHeight: size.row }]}>{text(v)}</T></Animated.View>;
        return (
          <Animated.View key={i} style={[s.item, { width, marginLeft: -width / 2, height: size.row, transform: [{ translateX: x }] }, here && { zIndex: 1 }]} pointerEvents="box-none">
            {here ? (
              <View accessible accessibilityRole="adjustable" accessibilityLabel={name} accessibilityValue={{ min, max, now: v, text: say }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)} {...keys} testID={`${testID}-now`} style={s.beside}>{label}</View>
            ) : (
              <Pressable accessibilityRole="button" accessibilityLabel={`${name}: ${say}`} testID={`${testID}-${v}`} style={s.beside}
                onPress={() => { if (Date.now() - live.dragEnd < line.afterDrag) return; send(i); glide(i, line.tapMs); }}>{label}</Pressable>
            )}
            {last !== null && indexOf(last) === i ? <View style={s.tagSpot} pointerEvents="none"><T as="tag" tone="green" numberOfLines={1}>last time</T></View> : null}
          </Animated.View>
        );
      })}
    </View>
  );
}
