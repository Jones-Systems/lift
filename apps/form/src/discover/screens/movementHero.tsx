import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { MovementItem } from '../contract';
import { Mover } from '../figure/Mover';
import { Cutout } from '../paper/Cutout';
import { Icon, type Glyph } from '../paper/Icon';
import { native, Tap } from '../paper/motion';
import { familyShape } from '../paper/shapes';
import { useCalm, useSkin, Words } from '../theme';
import { isLow } from './libraryLayout';
import { cutSheet, Strip } from './libraryPaper';
import { m, size } from './movement.tokens';
import type { Rect } from './movementArrive';
import type { useTurn } from './movementTurn';

function ToolStrip({ label, icon, onPress, on, flip, testID, hint }: { label: string; icon?: Glyph; onPress(): void; on?: boolean; flip?: boolean; testID?: string; hint?: string }) {
  const skin = useSkin();
  const ink = on ? skin.onAction : skin.ink;
  return <Tap label={label} hint={hint} state={on === undefined ? undefined : { selected: on }} onPress={onPress} testID={testID}>
    <View style={m.tool}><Strip shadow flip={flip} color={on ? skin.action : skin.page} />{icon && <Icon name={icon} color={ink} size={size.small} />}<Words as="label" color={ink}>{label}</Words></View>
  </Tap>;
}

/**
 * The big moving person. They grow out of the piece that was tapped, wherever on the phone that was, and can be
 * turned by dragging. A finger moving up or down still scrolls the page.
 */
export function Hero({ item, w, h, top, turning, hint, arrive, playing, setPlaying, warm, setWarm, phase, setPhase }: {
  item: MovementItem; w: number; h: number; top: number; turning: ReturnType<typeof useTurn>; /** Show that it can be turned. */ hint: boolean; arrive: { from: Rect; n: number } | null;
  playing: boolean; setPlaying(on: boolean): void; warm: boolean; setWarm(on: boolean): void; phase: number; setPhase(phase: number): void;
}) {
  const skin = useSkin();
  const calm = useCalm();
  const paper = skin.papers[item.family];
  const beat = useRef(new Animated.Value(0)).current;
  const { turn, handlers, nudge } = turning;
  const grow = useRef(new Animated.Value(arrive && !calm ? 1 : 0)).current;
  // While arriving, the person passes in front of everything on the page.
  const [rising, setRising] = useState(false);
  const low = isLow(item);
  const sheet = useMemo(() => cutSheet(w, h), [w, h]);
  // 1 is the place it was tapped, 0 is home.
  useLayoutEffect(() => {
    if (!arrive || calm) { grow.setValue(0); return; }
    grow.setValue(1);
    const settle = Animated.spring(grow, { toValue: 0, stiffness: 170, damping: 19, mass: 0.9, useNativeDriver: native, isInteraction: false });
    setRising(true);
    settle.start(({ finished }) => { if (finished) setRising(false); });
    return () => settle.stop();
  }, [arrive, calm, grow]);

  const from = arrive?.from ?? { x: 0, y: 0, w, h };
  // The feet stay clear of the note that overlaps the bottom edge.
  const small = from.w / w, tall = h - size.tuck / 2;
  const to = (value: number) => grow.interpolate({ inputRange: [0, 1], outputRange: [0, value] });
  return <>
    <Svg pointerEvents="none" style={m.cover} width={w} height={h}><Path d={sheet} fill={paper.pale} /></Svg>
    <View style={[m.hero, rising && m.over, { height: h }]}>
    <Animated.View style={[m.stage, { height: tall, transform: [{ translateX: to(from.x) }, { translateY: to(from.y + from.h - tall * small) },
      { scale: grow.interpolate({ inputRange: [0, 1], outputRange: [1, small] }) }] }]}>
      <Cutout shape={familyShape[item.family]} color={paper.sheet} beat={beat} flex={0.8} style={low ? m.shapeLow : m.shape} />
      <View {...handlers} style={m.pan}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${item.name}. ${playing ? 'Pause' : 'Play'}`} accessibilityHint="Drag sideways to turn" style={m.fill}
          accessibilityActions={[{ name: 'increment', label: 'Turn right' }, { name: 'decrement', label: 'Turn left' }]}
          onAccessibilityAction={({ nativeEvent }) => nudge(nativeEvent.actionName === 'decrement' ? -1 : 1)}
          onPress={() => { if (!calm) setPlaying(!playing); }} testID="hero">
          <Mover hero item={item} playing={playing} phase={calm ? phase : undefined} turn={turn} warm={warm ? 1 : 0} beat={beat} label={item.everyday} />
        </Pressable>
      </View>
    </Animated.View>
    {hint && <View pointerEvents="none" style={[m.hint, { top: top + 56 }]}><View style={m.hintPaper}><Strip color={skin.ink} /><Icon name="turn" color={skin.onAction} size={size.small} /><Words as="small" color={skin.onAction}>Drag to turn</Words></View></View>}
    <View pointerEvents="box-none" style={[m.tools, { bottom: size.tuck + 10 }]}>
      {calm ? <View style={m.toolSide}>
        <ToolStrip label="Start" on={phase === 0} onPress={() => setPhase(0)} testID="phase-start" />
        <ToolStrip label="Halfway" on={phase !== 0} flip onPress={() => setPhase(0.5)} testID="phase-half" />
      </View> : <ToolStrip label={playing ? 'Pause' : 'Play'} icon={playing ? 'pause' : 'play'} onPress={() => setPlaying(!playing)} testID="play" />}
      <ToolStrip label="Muscles" icon="body" on={warm} flip onPress={() => setWarm(!warm)} hint="Shows what is working" testID="muscles" />
    </View>
  </View></>;
}
