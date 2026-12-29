import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { MovementItem } from '../contract';
import { Mover } from '../figure/Mover';
import { Choice } from '../paper/Choice';
import { Icon, type Glyph } from '../paper/Icon';
import { glide, native, Tap } from '../paper/motion';
import { useCalm, useSkin, Words } from '../theme';
import { onSun } from './libraryLayout';
import { m, size } from './movement.tokens';
import type { Rect as Place } from './movementArrive';
import type { useTurn } from './movementTurn';

function Tool({ label, icon, bare, onPress, on, testID, hint }: { label: string; icon: Glyph; /** Only the picture. */ bare?: boolean; onPress(): void; on?: boolean; testID?: string; hint?: string }) {
  const skin = useSkin();
  const ink = on ? onSun(skin) : skin.ink;
  return <Tap label={label} hint={hint} state={on === undefined ? undefined : { selected: on }} onPress={onPress} testID={testID}>
    <View style={[m.tool, bare && m.toolBare, { backgroundColor: on ? skin.sun : skin.quiet }]}><Icon name={icon} color={ink} size={bare ? size.icon : size.small + 1} />{!bare && <Words as="label" color={ink}>{label}</Words>}</View>
  </Tap>;
}

/** Remembered while the app is open: the first person shown turns a little by themselves, so people see that they can. */
let shownTurning = false;

/**
 * The big moving person, on the bare ground with one soft light behind them. They come out of the picture that was
 * tapped, wherever on the phone that was, and can be turned by dragging. A finger moving up or down still scrolls.
 */
export function Hero({ item, w: wide, h, down, rail, crowded, turning, arrive, glow, playing, setPlaying, warm, setWarm, phase, setPhase }: {
  item: MovementItem; w: number; /** The person's own height, and how far below the top they start. */ h: number; down: number;
  /** On a short phone the tools stand beside the person, as pictures, to leave the height for the words. */ rail: boolean;
  /** Larger letters: some tools keep only their picture. */ crowded: boolean;
  /** How much light stands behind them. */ glow: Animated.AnimatedInterpolation<number>;
  turning: ReturnType<typeof useTurn>; arrive: { from: Place; n: number } | null;
  playing: boolean; setPlaying(on: boolean): void; warm: boolean; setWarm(on: boolean): void; phase: number; setPhase(phase: number): void;
}) {
  const skin = useSkin();
  const calm = useCalm();
  const { turn, handlers, nudge, face, onPressIn, wasDrag } = turning;
  const way = useRef(new Animated.Value(arrive && !calm ? 1 : 0)).current;
  // While arriving, the person passes in front of everything on the page.
  const [arriving, setArriving] = useState(false);
  const w = rail ? wide - size.rail : wide;
  // 1 is the place that was tapped, 0 is home.
  useLayoutEffect(() => {
    if (!arrive || calm) { way.setValue(0); return; }
    way.setValue(1);
    const home = Animated.timing(way, { toValue: 0, duration: 520, easing: glide, useNativeDriver: native, isInteraction: false });
    setArriving(true);
    home.start(({ finished }) => { if (finished) setArriving(false); });
    return () => home.stop();
  }, [arrive, calm, way]);
  useEffect(() => {
    if (shownTurning || calm) return;
    const waits = [setTimeout(() => { if (!turn.value) face(26); }, 1100), setTimeout(() => { shownTurning = true; if (Math.abs(turn.value - 26) < 2) face(0); }, 1800)];
    return () => waits.forEach(clearTimeout);
  }, [calm, turn, face]);

  const from = arrive?.from ?? { x: 0, y: down, w, h };
  const small = Math.min(1, from.w / w);
  const to = (value: number) => way.interpolate({ inputRange: [0, 1], outputRange: [0, value] });
  return <View style={[m.hero, arriving && m.over, { paddingTop: down }]}>
    <Animated.View pointerEvents="none" style={[m.glow, { top: down - h * 0.1, height: h * 1.3, opacity: glow }]}><Glow /></Animated.View>
    <Animated.View style={[m.stage, { width: w, height: h, transform: [{ translateX: to(from.x) }, { translateY: to(from.y + from.h - down - h * small) },
      { scale: way.interpolate({ inputRange: [0, 1], outputRange: [1, small] }) }] }]}>
      <View {...handlers} style={m.pan}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${item.name}. ${playing ? 'Pause' : 'Play'}`} accessibilityHint="Drag sideways to turn" style={m.fill}
          accessibilityActions={[{ name: 'increment', label: 'Turn right' }, { name: 'decrement', label: 'Turn left' }]}
          onAccessibilityAction={({ nativeEvent }) => nudge(nativeEvent.actionName === 'decrement' ? -1 : 1)}
          onPressIn={onPressIn} onPress={event => { if (!calm && !wasDrag(event)) setPlaying(!playing); }} testID="hero">
          <Mover hero item={item} playing={playing} phase={calm ? phase : undefined} turn={turn} warm={warm ? 1 : 0} label={item.everyday} />
        </Pressable>
      </View>
    </Animated.View>
    <View style={[m.tools, rail && [m.toolsRail, { bottom: 0 }]]}>
      {!calm ? <Tool label={playing ? 'Pause' : 'Play'} icon={playing ? 'pause' : 'play'} bare={rail} onPress={() => setPlaying(!playing)} testID="play" />
        : rail ? <Tool label={phase === 0 ? 'Show halfway' : 'Show the start'} icon={phase === 0 ? 'down' : 'up'} bare onPress={() => setPhase(phase === 0 ? 0.5 : 0)} testID="phase" />
          : <Choice label="Which moment" value={phase === 0 ? 'start' : 'half'} onChange={next => setPhase(next === 'start' ? 0 : 0.5)} options={[{ id: 'start', label: 'Start' }, { id: 'half', label: 'Halfway' }]} />}
      <Tool label="Muscles" icon="body" bare={rail || calm} on={warm} onPress={() => setWarm(!warm)} hint="Shows what is working" testID="muscles" />
      <Tool label="Turn" icon="turn" bare={rail || calm || crowded} onPress={() => nudge()} hint="Shows the movement from another side" testID="turn" />
    </View>
  </View>;
}

/** One soft light behind the person. */
function Glow() {
  const skin = useSkin();
  return <Svg width="100%" height="100%" preserveAspectRatio="none">
    <Defs><RadialGradient id={'glow-' + skin.name} cx="50%" cy="50%" rx="50%" ry="50%">
      <Stop offset="0" stopColor={skin.soft} stopOpacity={0.26} /><Stop offset="0.5" stopColor={skin.soft} stopOpacity={0.12} /><Stop offset="1" stopColor={skin.soft} stopOpacity={0} />
    </RadialGradient></Defs>
    <Rect width="100%" height="100%" fill={`url(#glow-${skin.name})`} />
  </Svg>;
}
