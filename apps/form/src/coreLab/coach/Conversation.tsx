import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, findNodeHandle, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon, type IconName } from '../../features/shared/icons';
import type { Theme } from '../contract';
import { Back, Tick, Type } from '../kit';
import { OnTheBench } from './OnTheBench';

type PageProps = {
  theme: Theme;
  reduced: boolean;
  title: string;
  lead?: string;
  response?: string;
  art?: 'welcome' | 'applied';
  back(): void;
  children: ReactNode;
};

export function Page({ theme, reduced, title, lead, response, art, back, children }: PageProps) {
  const { width, height, fontScale } = useWindowDimensions();
  const heading = useRef<View>(null);
  const [viewport, setViewport] = useState({ width, height });
  const pace = theme.id === 'pace';
  const grove = theme.id === 'grove';
  const compact = viewport.width < 365 || fontScale > 1.25;
  const short = viewport.height < 640 || compact;
  const gutter = compact ? 16 : pace ? 22 : 24;
  const illustration = art && (
    <OnTheBench theme={theme} reduced={reduced} applied={art === 'applied'}
      height={short ? 106 : grove ? 178 : 162} />
  );

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const frame = requestAnimationFrame(() => {
      const node = heading.current && findNodeHandle(heading.current);
      if (node) AccessibilityInfo.setAccessibilityFocus(node);
    });
    return () => cancelAnimationFrame(frame);
  }, [title]);

  return (
    <View style={s.fill} onLayout={({ nativeEvent: { layout } }) => {
      if (layout.width && layout.height) setViewport({ width: layout.width, height: layout.height });
    }}>
      <View style={[s.nav, { paddingHorizontal: gutter }]}>
        <Back theme={theme} onPress={back} />
        <Type theme={theme} role="strong">Coach</Type>
      </View>
      <ScrollView style={s.fill} contentContainerStyle={[s.body, { paddingHorizontal: gutter }, short && s.short]}
        keyboardShouldPersistTaps="handled">
        {response && (
          <View style={[s.bubble, { backgroundColor: theme.soft, borderRadius: theme.radius }, !pace && s.tail]}>
            <Type theme={theme}>{response}</Type>
          </View>
        )}
        {theme.id === 'dawn' && illustration}
        <View style={s.heading}>
          <View ref={heading} accessible accessibilityLabel={title} accessibilityLiveRegion="polite">
            <Type theme={theme} role="display" style={[pace && s.paceTitle, compact && s.compactTitle, grove && s.center]}>
              {title}
            </Type>
          </View>
          {lead && <Type theme={theme} color={theme.muted} style={grove && s.center}>{lead}</Type>}
        </View>
        {(pace || grove) && illustration}
        {children}
      </ScrollView>
    </View>
  );
}

export function Replies({ theme, children, question }: { theme: Theme; children: ReactNode; question?: string }) {
  return (
    <View accessibilityRole={question ? 'radiogroup' : undefined} accessibilityLabel={question}
      style={theme.id === 'pace' ? [s.rule, { borderColor: theme.line }] : s.replies}>
      {children}
    </View>
  );
}

export function Lock({ theme, reason }: { theme: Theme; reason: string }) {
  return (
    <View nativeID={`coach-${theme.id}-lock`}>
      <Note theme={theme} icon="lock"><Type theme={theme}>{reason}</Type></Note>
    </View>
  );
}

type ReplyProps = {
  theme: Theme;
  label: string;
  detail?: string;
  icon?: IconName;
  selected?: boolean;
  locked?: string;
  testID?: string;
  onPress(): void;
};

export function Reply({ theme, label, detail, icon, selected, locked, testID, onPress }: ReplyProps) {
  const [focused, setFocused] = useState(false);
  const large = useWindowDimensions().fontScale > 1.25;
  const pace = theme.id === 'pace';
  const grove = theme.id === 'grove';
  const color = locked ? theme.muted : theme.ink;
  return (
    <Pressable accessibilityRole={selected === undefined ? 'button' : 'radio'}
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      accessibilityHint={locked} accessibilityState={{ disabled: !!locked, checked: selected }} aria-checked={selected}
      disabled={!!locked}
      {...(Platform.OS === 'web' && locked ? { 'aria-describedby': `coach-${theme.id}-lock`, tabIndex: 0 as const } : {})}
      testID={testID} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      onPress={() => { if (!locked) onPress(); }}
      style={({ pressed }) => [
        s.reply,
        pace ? s.paceReply : { borderRadius: theme.radius },
        {
          backgroundColor: (!locked && pressed) || selected || focused ? theme.soft : pace ? 'transparent' : theme.card,
          borderColor: focused || selected ? theme.action : theme.line,
        },
      ]}>
      {icon && !large && <Icon name={icon} size={23} color={locked ? theme.muted : grove ? theme.accent : theme.action} />}
      <View style={s.textColumn}>
        <Type theme={theme} role="strong" color={color}>{label}</Type>
        {detail && <Type theme={theme} role="caption" color={theme.muted}>{detail}</Type>}
      </View>
      {locked ? <Icon name="lock" color={theme.muted} size={19} />
        : selected === undefined ? <Icon name={pace ? 'arrow-right' : 'chevron-right'} size={21} color={theme.action} />
        : <Tick theme={theme} checked={selected} />}
    </Pressable>
  );
}

export function Note({ theme, icon, children }: { theme: Theme; icon: IconName; children: ReactNode }) {
  const large = useWindowDimensions().fontScale > 1.25;
  return (
    <View style={[s.note, large && s.stack, { backgroundColor: theme.soft, borderRadius: theme.radius }]}>
      <Icon name={icon} size={23} color={theme.ink} />
      <View style={large ? s.heading : s.textColumn}>{children}</View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  body: { paddingTop: v3.space.s12, paddingBottom: v3.space.s36, gap: v3.space.s20 },
  short: { paddingTop: v3.space.s8, gap: v3.space.s16 },
  heading: { gap: v3.space.s8 },
  nav: { minHeight: v3.size.pt50, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' },
  center: { textAlign: 'center' },
  paceTitle: { fontSize: v3.typeSize.pt40, lineHeight: v3.leading.pt43 },
  compactTitle: { fontSize: v3.typeSize.pt30, lineHeight: v3.leading.pt35, letterSpacing: v3.tracking.tight80 },
  bubble: { alignSelf: 'flex-end', maxWidth: `${v3.percent.p92}%` as const, paddingHorizontal: v3.space.s18, paddingVertical: v3.space.s12 },
  tail: { borderBottomRightRadius: v3.radius.r4 },
  rule: { borderTopWidth: v3.stroke.outline },
  replies: { gap: v3.space.s10 },
  reply: {
    flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, minHeight: v3.size.pt58,
    paddingHorizontal: v3.space.s16, paddingVertical: v3.space.s12, borderWidth: v3.stroke.outline,
  },
  paceReply: { borderWidth: 0, borderBottomWidth: v3.stroke.outline, paddingHorizontal: v3.space.s4, minHeight: v3.size.pt64 },
  textColumn: { flex: 1, gap: v3.space.s4 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: v3.space.s12, padding: v3.space.s16 },
  stack: { flexDirection: 'column', alignItems: 'stretch' },
});
