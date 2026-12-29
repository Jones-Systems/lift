import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo, BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, View,
} from 'react-native';
import { Icon, type IconName } from '../../features/shared/icons';
import type { Theme } from '../contract';
import { Tick } from '../kit';
import { Action, Back, Type, useTypeScale } from '../pace/shared';

export type Navigation = { theme: Theme; back(): void; done(): void };

type PageProps = Navigation & {
  id: string;
  title: string;
  detail: string;
  context?: string;
  art?: ReactNode;
  children?: ReactNode;
  actions: ReactNode;
  exitLabel?: string;
};

export function Page({
  theme, id, back, done, title, detail, context, art, children, actions, exitLabel = 'Skip',
}: PageProps) {
  const fontScale = useTypeScale(theme);
  const [compact, setCompact] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const goBack = useRef(back);
  goBack.current = back;
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack.current();
      return true;
    });
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(title);
  }, [title]);

  const grove = theme.id === 'grove';
  const pace = theme.id === 'pace';
  const large = fontScale > 1.25;
  const center = grove && !large;
  const inset = narrow || large ? 16 : pace ? 20 : 24;

  return (
    <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView key={id} testID={`body-${id}`} style={s.fill}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        onLayout={({ nativeEvent: { layout } }) => {
          setNarrow(layout.width < 365);
          setCompact(layout.height < 620);
        }}
        contentContainerStyle={[s.content, { paddingHorizontal: inset }, compact && s.compact]}>
        <View style={s.nav}>
          <Back theme={theme} onPress={back} />
          {context && !large && (
            <View style={s.context}>
              <Icon name="lock" color={theme.muted} size={16} />
              <Type theme={theme} role="caption" color={theme.muted} style={s.shrink}>{context}</Type>
            </View>
          )}
          <Pressable testID={exitLabel === 'Skip' ? 'body-skip' : 'body-exit'} onPress={done}
            accessibilityRole="button" accessibilityLabel={exitLabel}
            style={({ pressed }) => [s.exit, pressed && s.pressed]}>
            <Type theme={theme} role="strong" color={theme.action} style={s.shrink}>{exitLabel}</Type>
          </Pressable>
        </View>
        {context && large && <Type theme={theme} color={theme.muted}>{context}</Type>}
        {theme.id === 'dawn' && art}
        <View style={s.copy}>
          <Type role="display" theme={theme}
            style={[ center && s.center, !pace && (large || narrow) && s.narrow,
              !pace && fontScale > 1.6 && s.accessibleTitle]}>{title}</Type>
          {grove && art}
          <Type theme={theme} color={theme.muted} style={center && s.center}>{detail}</Type>
        </View>
        {pace && art}
        {children}
        <View style={[s.actions, theme.id === 'pace' && s.apart]}>{actions}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Check({ theme, checked, toggle, label, hint, id }: {
  theme: Theme; checked: boolean; toggle(): void; label: string; hint?: string; id: string;
}) {
  return (
    <Pressable testID={`body-${id}`} onPress={toggle} accessibilityRole="checkbox"
      accessibilityState={{ checked }} accessibilityLabel={label} accessibilityHint={hint}
      style={({ pressed }) => [s.check, {
        borderColor: checked ? theme.action : theme.line,
        borderRadius: theme.radius,
        backgroundColor: checked || pressed ? theme.soft : theme.card,
      }, theme.id === 'pace' && { borderWidth: 0, backgroundColor: checked ? theme.card : theme.soft }]}>
      <Tick theme={theme} checked={checked} />
      <View style={[s.copy, s.fill]}>
        <Type theme={theme} role="strong">{label}</Type>
        {hint && <Type theme={theme} color={theme.muted}>{hint}</Type>}
      </View>
    </Pressable>
  );
}

export function LinkRow({ theme, id, icon, label, detail, onPress }: {
  theme: Theme; id: string; icon: IconName; label: string; detail?: string; onPress(): void;
}) {
  const large = useTypeScale(theme) > 1.25;
  return (
    <Pressable testID={`body-${id}`} accessibilityRole="button" accessibilityLabel={label}
      accessibilityHint={detail} onPress={onPress}
      style={({ pressed }) => [s.link, { borderColor: theme.line },
        theme.id === 'pace' && { borderTopWidth: 0, paddingHorizontal: v3.space.s16, borderRadius: theme.radius }, pressed && { backgroundColor: theme.soft }]}>
      {!large && <Icon name={icon} color={theme.action} size={24} />}
      <View style={s.fill}>
        <Type role="strong" theme={theme}>{label}</Type>
        {detail && <Type theme={theme} color={theme.muted} style={s.linkDetail}>{detail}</Type>}
      </View>
      <Icon name="chevron-right" color={theme.action} size={22} />
    </Pressable>
  );
}

export function Finish({ theme, done, showExercise }: Pick<Navigation, 'theme' | 'done'> & { showExercise(): void }) {
  return (
    <>
      <Action theme={theme} label="Clear and finish" onPress={done} testID="body-done" />
      <Action theme={theme} label="Preview a sample exercise" kind="quiet" onPress={showExercise} testID="body-exercise" />
    </>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  content: { flexGrow: 1, gap: v3.space.s20, paddingTop: v3.space.s4, paddingBottom: v3.space.s16 },
  compact: { gap: v3.space.s12, paddingBottom: v3.space.s8 },
  nav: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: v3.space.s8 },
  context: { flexDirection: 'row', gap: v3.space.s6, alignItems: 'center', flexShrink: 1 },
  exit: { minHeight: v3.size.pt48, minWidth: v3.size.pt48, alignItems: 'flex-end', justifyContent: 'center', flexShrink: 1 },
  pressed: { opacity: v3.alpha.a65 },
  copy: { gap: v3.space.s8 },
  center: { textAlign: 'center' },
  narrow: { fontSize: v3.typeSize.pt30, lineHeight: v3.leading.pt35, letterSpacing: v3.tracking.tight80 },
  accessibleTitle: { fontSize: v3.typeSize.pt23, lineHeight: v3.leading.pt28, letterSpacing: v3.tracking.tight40 },
  actions: { marginTop: 'auto', gap: v3.space.s6, paddingTop: v3.space.s4 },
  apart: { gap: v3.space.s12 },
  check: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, borderWidth: v3.stroke.outline, padding: v3.space.s16, minHeight: v3.size.pt60 },
  link: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s16, paddingVertical: v3.space.s16, minHeight: v3.size.pt56, borderTopWidth: v3.stroke.line },
  linkDetail: { marginTop: v3.space.s4 },
});
