import React, { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { play } from './alive';
import { ease } from './alive.tokens';
import { answers, type Topic } from './answers';
import { ask, rise, s, veil } from './ask.tokens';
import { Action, Copy, Link, useColors, useVariant } from './ui';

function Sheet({ about, close, more }: { about: Topic; close(): void; more?: () => void }) {
  const p = useColors();
  const quiet = useReduceMotion();
  const { bottom } = useSafeAreaInsets();
  const [title, ...lines] = answers[about];
  return <Modal transparent visible animationType="none" onRequestClose={close}
    {...(Platform.OS === 'web' ? { 'aria-label': title } : {})}>
    <View style={s.overlay}>
      <Animated.View style={[s.veil, play(veil, ask.veil, { quiet, ease: ease.drift })]}>
        <Pressable accessible={false} focusable={false} testID="ask-backdrop" onPress={close} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View accessibilityViewIsModal onAccessibilityEscape={close}
        style={[s.sheet, { backgroundColor: p.paper, paddingBottom: Math.max(24, bottom + 12) }, play(rise, ask.open, { quiet })]}>
        <ScrollView style={s.scroll} contentContainerStyle={s.words}>
          <Copy variant="title">{title}</Copy>
          {lines.map(line => <Copy key={line}>{line}</Copy>)}
        </ScrollView>
        {more && <Link label="Read more" icon="book" onPress={() => { close(); more(); }} />}
        <Action label="Got it" onPress={close} />
      </Animated.View>
    </View>
  </Modal>;
}

/** A small question mark beside something people may wonder about. It opens a short, plain answer. */
export function Ask({ about, more }: { about: Topic; more?: () => void }) {
  const p = useColors();
  const variant = useVariant();
  const [open, show] = useState(false);
  // Tempo is being revised separately and does not carry these yet.
  if (variant !== 'harbor') return null;
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={'About ' + answers[about][0].toLowerCase()}
      accessibilityHint="Opens a short explanation." testID={'ask-' + about} onPress={() => show(true)}
      style={({ pressed }) => [s.button, pressed && s.pressed]}>
      <Svg width={ask.mark} height={ask.mark} viewBox={ask.box}>
        <Circle cx={10} cy={10} r={10} fill={p.action} />
        <Path d={ask.hook} fill="none" stroke={p.white} strokeWidth={ask.stroke} strokeLinecap="round" />
        <Circle {...ask.dot} fill={p.white} />
      </Svg>
    </Pressable>
    {open && <Sheet about={about} close={() => show(false)} more={more} />}
  </>;
}
