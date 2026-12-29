import React, { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, View } from 'react-native';
import type { MovementItem } from '../contract';
import { Round } from '../paper/controls';
import { glide, native, Tap } from '../paper/motion';
import { type as faces } from '../theme.tokens';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { capital, listed, muscleName } from './libraryLayout';
import { Light, useSpots } from './libraryLight';
import { m, size } from './movement.tokens';

const swiped = (_: unknown, g: { dx: number; dy: number }) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4;

/**
 * One reminder at a time, large enough to read from across a room. The next one glides in from the side it was asked
 * from, and the light moves along the marks. While the muscles are showing, it names them instead.
 */
export function Cue({ item, muscles, short }: { item: MovementItem; muscles: boolean; short: boolean }) {
  const skin = useSkin();
  const calm = useCalm();
  const scale = useTextScale();
  const { spots, measure } = useSpots();
  const [at, setAt] = useState(0);
  const slide = useRef(new Animated.Value(0)).current;
  const total = item.cues.length;
  const home = () => Animated.timing(slide, { toValue: 0, duration: 360, easing: glide, useNativeDriver: native, isInteraction: false }).start();
  const go = (way: number) => {
    setAt(n => (n + way + total) % total);
    if (calm) { slide.setValue(0); return; }
    slide.setValue(way * 56);
    home();
  };
  const latest = useRef(go);
  latest.current = go;
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: swiped, onMoveShouldSetPanResponderCapture: swiped,
    onPanResponderMove: (_, g) => slide.setValue(g.dx * 0.5),
    onPanResponderRelease: (_, g) => { if (Math.abs(g.dx) > 48 || Math.abs(g.vx) > 0.4) latest.current(g.dx < 0 ? 1 : -1); else home(); },
    onPanResponderTerminate: () => home(),
  }), [slide]);
  if (muscles) return <View style={[m.cue, short && m.cueShort]}><Working item={item} brief={short} /></View>;
  const reading = { fontFamily: skin.read, fontSize: faces.heading.size * scale, lineHeight: faces.heading.line * scale };
  return <View style={[m.cue, short && m.cueShort]}>
    <View style={m.marks}>
      {item.cues.map((_, i) => <View key={i} onLayout={measure(String(i))} style={[m.mark, { backgroundColor: skin.line }]} />)}
      <Light spot={spots[at]} style={m.markLight} />
    </View>
    <View style={m.cueRow}>
      <View {...pan.panHandlers} style={[m.fill, m.clip]}>
        <Tap lift={0} label={`Keep in mind: ${item.cues[at]} ${at + 1} of ${total}`} hint="Shows the next reminder" onPress={() => go(1)} testID="cue">
          <Animated.View style={[m.cueWords, { minHeight: faces.heading.line * scale * 2, transform: [{ translateX: slide }] }]}><Words live style={reading}>{item.cues[at]}</Words></Animated.View>
        </Tap>
      </View>
      <Round label="Next reminder" icon="next" size={size.icon} onPress={() => go(1)} />
    </View>
  </View>;
}

/** What works most and what helps, in everyday words. */
export function Working({ item, brief }: { item: MovementItem; brief?: boolean }) {
  const skin = useSkin();
  const main = listed(item.main.map(x => muscleName[x])), also = listed(item.also.map(x => muscleName[x]));
  return <View style={m.tight}>
    {!brief && <Words as="small" soft>Working most</Words>}
    <View style={m.works}><View style={[m.hot, { backgroundColor: skin.heat }]} /><Words as="label" live style={m.shrink}>{capital(main)}</Words></View>
    {!!also && <Words as="small" soft>Helped by {also}</Words>}
  </View>;
}
