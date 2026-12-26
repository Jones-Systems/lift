import React, { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { MovementItem } from '../contract';
import { Mover } from '../figure/Mover';
import { Cutout } from '../paper/Cutout';
import { Icon, type Glyph } from '../paper/Icon';
import { native, Tap } from '../paper/motion';
import { familyShape } from '../paper/shapes';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { isLow } from './libraryLayout';
import { cutSheet, Strip } from './libraryPaper';
import { m, size } from './movement.tokens';
import type { Rect } from './movementArrive';
import type { useTurn } from './movementTurn';

function ToolStrip({ label, icon, bare, onPress, on, flip, testID, hint }: { label: string; icon?: Glyph; /** Only the picture. */ bare?: boolean; onPress(): void; on?: boolean; flip?: boolean; testID?: string; hint?: string }) {
  const skin = useSkin();
  const ink = on ? skin.onAction : skin.ink;
  return <Tap label={label} hint={hint} state={on === undefined ? undefined : { selected: on }} onPress={onPress} testID={testID}>
    <View style={[m.tool, bare && m.toolBare]}><Strip shadow flip={flip} color={on ? skin.action : skin.page} />{icon && <Icon name={icon} color={ink} size={bare ? size.icon : size.small} />}{!bare && <Words as="label" color={ink}>{label}</Words>}</View>
  </Tap>;
}

/** Said once, for a few seconds, somewhere clear of the person. */
export function TurnHint({ narrow }: { narrow: boolean }) {
  const skin = useSkin();
  return <View pointerEvents="none" style={[m.hint, narrow && m.hintNarrow]}><Strip color={skin.ink} />{!narrow && <Icon name="turn" color={skin.onAction} size={size.small} />}<Words as="small" color={skin.onAction} style={narrow && m.fill}>Drag to turn</Words></View>;
}

/**
 * The big moving person. They grow out of the piece that was tapped, wherever on the phone that was, and can be
 * turned by dragging. A finger moving up or down still scrolls the page. The tools stand below, clear of the person.
 */
export function Hero({ item, w: wide, h, down, rail, corner, turning, learnt, arrive, playing, setPlaying, warm, setWarm, phase, setPhase }: {
  item: MovementItem; w: number; /** The person's own height, and how far below the top they start. */ h: number; down: number;
  /** On a short phone the tools stand beside the person, as pictures, to leave the height for what comes next. */ rail: boolean;
  /** Something small for the lower corner, where nobody stands. */ corner: ReactNode;
  turning: ReturnType<typeof useTurn>; learnt(): void; arrive: { from: Rect; n: number } | null;
  playing: boolean; setPlaying(on: boolean): void; warm: boolean; setWarm(on: boolean): void; phase: number; setPhase(phase: number): void;
}) {
  const skin = useSkin();
  const calm = useCalm();
  const scale = useTextScale();
  const paper = skin.papers[item.family];
  const beat = useRef(new Animated.Value(0)).current;
  const { turn, handlers, nudge, onPressIn, wasDrag } = turning;
  const grow = useRef(new Animated.Value(arrive && !calm ? 1 : 0)).current;
  // While arriving, the person passes in front of everything on the page.
  const [rising, setRising] = useState(false);
  const low = isLow(item);
  const w = rail ? wide - size.rail : wide;
  // Larger letters make the row of tools taller, and the paper behind grows with it.
  const [tall, setTall] = useState(down + h + (rail ? size.under : size.tools));
  const sheet = useMemo(() => cutSheet(wide, tall), [wide, tall]);
  // 1 is the place it was tapped, 0 is home.
  useLayoutEffect(() => {
    if (!arrive || calm) { grow.setValue(0); return; }
    grow.setValue(1);
    const settle = Animated.spring(grow, { toValue: 0, stiffness: 170, damping: 22, mass: 0.9, useNativeDriver: native, isInteraction: false });
    setRising(true);
    settle.start(({ finished }) => { if (finished) setRising(false); });
    return () => settle.stop();
  }, [arrive, calm, grow]);

  const from = arrive?.from ?? { x: 0, y: down, w, h };
  const small = from.w / w;
  const to = (value: number) => grow.interpolate({ inputRange: [0, 1], outputRange: [0, value] });
  // Words where they fit. Beside larger letters, or the two calm buttons, some tools keep just their picture.
  const room = wide / scale;
  return <View style={[m.hero, rising && m.over, { paddingTop: down }, rail && m.heroRail]} onLayout={({ nativeEvent: { layout } }) => setTall(layout.height)}>
    <Svg pointerEvents="none" style={m.cover} width={wide} height={tall}><Path d={sheet} fill={paper.pale} /></Svg>
    <Animated.View style={[m.stage, { width: w, height: h, transform: [{ translateX: to(from.x) }, { translateY: to(from.y + from.h - down - h * small) },
      { scale: grow.interpolate({ inputRange: [0, 1], outputRange: [1, small] }) }] }]}>
      <Cutout shape={familyShape[item.family]} color={paper.sheet} beat={beat} flex={0.8} style={low ? m.shapeLow : m.shape} />
      <View {...handlers} style={m.pan}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${item.name}. ${playing ? 'Pause' : 'Play'}`} accessibilityHint="Drag sideways to turn" style={m.fill}
          accessibilityActions={[{ name: 'increment', label: 'Turn right' }, { name: 'decrement', label: 'Turn left' }]}
          onAccessibilityAction={({ nativeEvent }) => nudge(nativeEvent.actionName === 'decrement' ? -1 : 1)}
          onPressIn={onPressIn} onPress={event => { if (!calm && !wasDrag(event)) setPlaying(!playing); }} testID="hero">
          <Mover hero item={item} playing={playing} phase={calm ? phase : undefined} turn={turn} warm={warm ? 1 : 0} beat={beat} label={item.everyday} />
        </Pressable>
      </View>
    </Animated.View>
    {!!corner && <View pointerEvents="none" style={m.corner}>{corner}</View>}
    <View style={[m.tools, rail && [m.toolsRail, { top: down + size.round }]]}>
      {calm ? <>
        <ToolStrip label="Start" on={phase === 0} onPress={() => setPhase(0)} testID="phase-start" />
        <ToolStrip label="Halfway" on={phase !== 0} flip onPress={() => setPhase(0.5)} testID="phase-half" />
      </> : <ToolStrip label={playing ? 'Pause' : 'Play'} icon={playing ? 'pause' : 'play'} bare={rail} onPress={() => setPlaying(!playing)} testID="play" />}
      <ToolStrip label="Muscles" icon="body" bare={rail || (calm && room < size.wide)} on={warm} flip onPress={() => setWarm(!warm)} hint="Shows what is working" testID="muscles" />
      <ToolStrip label="Turn" icon="turn" bare={rail || calm || room < size.wide} onPress={() => { learnt(); nudge(); }} hint="Shows the movement from another side" testID="turn" />
    </View>
  </View>;
}
