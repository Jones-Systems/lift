import React, { useEffect, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { useScreenName } from './report';
import { kit, spring } from './tokens';
import { CircleButton, T } from './ui';

function Panel({ onClose, title, children, footer, name }: Omit<Props, 'open'>) {
  const insets = useSafeAreaInsets();
  const quiet = useReduceMotion();
  useScreenName(name, 2);
  const at = useSharedValue(quiet ? 1 : 0);
  useEffect(() => { at.value = quiet ? 1 : withSpring(1, spring.settle); }, [at, quiet]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - at.value) * 260 }] }));
  const veil = useAnimatedStyle(() => ({ opacity: Math.min(1, at.value) }));
  return <View style={kit.sheetRoot}>
    <Animated.View style={[kit.veil, !quiet && veil]}>
      {/* A plain element, so opening a sheet focuses its first control rather than the backdrop. */}
      {Platform.OS === 'web' ? <div aria-hidden="true" style={{ position: 'absolute', inset: 0 }} onClick={event => { event.stopPropagation(); onClose(); }} />
        : <Pressable accessible={false} style={kit.figure} onPress={onClose} testID="sheet-veil" />}
    </Animated.View>
    <Animated.View accessibilityViewIsModal onAccessibilityEscape={onClose}
      style={[kit.sheet, { paddingBottom: Math.max(16, insets.bottom) }, !quiet && rise]}>
      <View style={kit.sheetTail} />
      <View style={kit.grip} />
      <View style={kit.sheetHead}>
        {/* Focus lands on the title, so a reader hears what opened and no button looks chosen. */}
        <T kind="title" accessibilityRole="header" {...(Platform.OS === 'web' ? { tabIndex: -1 } : {})} style={{ flexShrink: 1 }}>{title}</T>
        <CircleButton icon="close" label="Close" onPress={onClose} />
      </View>
      <ScrollView style={kit.sheetScroll} contentContainerStyle={kit.sheetBody} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      {footer && <View style={kit.sheetFoot}>{footer}</View>}
    </Animated.View>
  </View>;
}

type Props = {
  open: boolean; onClose(): void; title: string; children?: ReactNode;
  /** Stays in view below the scrolling part. */
  footer?: ReactNode;
  /** Name reported to a preview frame. */
  name: string;
};
/** Detail that opens on demand from the bottom edge, over the page it belongs to. */
export function Sheet({ open, ...props }: Props) {
  if (!open) return null;
  return <Modal transparent visible animationType="none" onRequestClose={props.onClose}
    {...(Platform.OS === 'web' ? { 'aria-label': props.title } : {})}>
    <Panel {...props} />
  </Modal>;
}
