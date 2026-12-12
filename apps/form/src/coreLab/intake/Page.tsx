import { useEffect, useState, type ReactNode, type Ref } from 'react';
import {
  AccessibilityInfo, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, useWindowDimensions,
} from 'react-native';
import type { Direction, SceneProps, Theme } from '../contract';
import { Action, Back, Type } from '../kit';
import { useStudioFontScale } from '../typeScale';
import type { setupProgress, Step } from './model';

type Button = { label: string; onPress(): void; testID?: string; hint?: string };
export type PageContent = {
  title: string;
  lead?: string;
  art?: Omit<SceneProps, 'height' | 'reduced'>;
  hero?: boolean;
  quickPlan?: boolean;
  primary: Button | null;
  secondary?: Button;
  children: ReactNode;
};

type PageProps = PageContent & {
  scrollRef: Ref<ScrollView>;
  design: Direction;
  reduced: boolean;
  step: Step;
  editing: boolean;
  progress: ReturnType<typeof setupProgress>;
  back(): void;
  shortcut?: Button;
};

function Progress({ progress, theme }: { progress: PageProps['progress']; theme: Theme }) {
  if (!progress) return null;
  const { number, total, label } = progress;
  const text = `Step ${number} of ${total}`;
  const pace = theme.id === 'pace';
  const grove = theme.id === 'grove';
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} testID="intake-progress"
      accessibilityValue={{ min: 1, max: total, now: number, text }}
      aria-valuemin={1} aria-valuemax={total} aria-valuenow={number} aria-valuetext={text}
      style={[s.progress, grove && s.groveProgress]}>
      <Type theme={theme} role="caption" color={theme.muted}
        style={[s.progressLabel, pace && { fontFamily: theme.bold }]}>
        {label} · {text}
      </Type>
      <View style={[s.track, grove && s.groveTrack]}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} style={[
            s.segment, pace && s.paceSegment, grove && s.leaf,
            { backgroundColor: i < number ? theme.action : theme.line },
          ]} />
        ))}
      </View>
    </View>
  );
}

// The shell owns safe areas. The quick plan and its action share a scroll so a
// longer selection can push the action down without being cut off by it.
export function Page({
  step, editing, progress, design, reduced, scrollRef, back, shortcut, title, lead, art, hero, quickPlan, primary, secondary, children,
}: PageProps) {
  const { Scene, theme } = design;
  const { width, height } = useWindowDimensions();
  const fontScale = useStudioFontScale();
  const [viewport, setViewport] = useState({ width, height });
  const practice = step === 'practice';
  const equipment = step === 'equipment';
  const enteringReps = practice && !primary;
  const expandIntro = practice && !enteringReps;
  const large = fontScale > 1.25;
  const short = viewport.height < 800;
  const compact = viewport.height < 620 || large || equipment || step === 'ready' || step === 'week';
  const narrow = viewport.width < 365 || large;
  const inline = viewport.height < 465 || large || quickPlan || equipment;
  const pace = theme.id === 'pace';
  const grove = theme.id === 'grove';
  const gutter = narrow ? 16 : pace ? 22 : 24;
  const planTitleSize = Math.max(22, Math.min(30, Math.floor((viewport.width - 2 * gutter) / (6.2 * fontScale))));
  const heroHeight = Math.round(Math.min(viewport.width * 0.72, viewport.height * 0.34));
  let artHeight = compact ? 92 : grove ? 148 : 128;
  if (quickPlan) {
    artHeight = viewport.height < 760 ? 56 : short ? 76 : 96;
  } else if (practice && !large) {
    artHeight = Math.round(Math.min(viewport.width * (grove ? 0.84 : 0.74), Math.max(132, viewport.height - 506)));
  } else if (equipment && !large && !short) {
    artHeight = editing ? 156 : 120;
  } else if (hero) {
    artHeight = compact ? 164 : heroHeight;
  }
  const scene = art && !enteringReps && !(step === 'name' && compact) ? (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ marginHorizontal: grove || practice || pace && hero ? -gutter : 0 }}>
      <Scene {...art} height={artHeight} reduced={reduced} />
    </View>
  ) : null;

  useEffect(() => {
    if (Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(title);
    // The title can also respond to an answer without a page change.
  }, [step]);

  const footer = primary && (
    <View style={[s.footer, { paddingHorizontal: gutter }]}>
      <Action theme={theme} {...primary} testID={primary.testID ?? 'intake-next'} />
      {secondary && <Action theme={theme} {...secondary} kind="quiet" testID={secondary.testID ?? 'intake-secondary'} />}
    </View>
  );
  const heading = (
    <Type theme={theme} role="display" style={[
      pace && (viewport.width >= 400 || !(practice || quickPlan)) && s.paceTitle,
      practice && !pace && !short && s.practiceTitle,
      grove && s.center,
      narrow && s.smallTitle,
      large && step === 'ready' && { fontSize: planTitleSize, lineHeight: planTitleSize + 5 },
    ]}>{title}</Type>
  );
  const introduction = (
    <>
      {theme.id === 'dawn' && scene}
      <View style={[s.copy, quickPlan && short && s.tightCopy, expandIntro && grove && s.stage]}>
        {heading}
        {grove && scene}
        {lead && <Type theme={theme} color={theme.muted}
          style={[grove && s.center, practice && s.instruction]}>{lead}</Type>}
      </View>
      {pace && scene}
    </>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.fill}>
      <View style={s.fill} testID={`intake-${step}`} onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width > 0 && layout.height > 0) setViewport({ width: layout.width, height: layout.height });
      }}>
        <View style={[s.nav, { paddingHorizontal: gutter }]}>
          <Back theme={theme} onPress={back} />
          {shortcut && <Action theme={theme} kind="quiet" {...shortcut} />}
        </View>
        <ScrollView ref={scrollRef} key={step} style={s.fill} contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <View style={[
            s.content, { paddingHorizontal: gutter }, (compact || step === 'review') && s.compact,
            quickPlan && short && s.shortReview, practice && s.practice,
          ]}>
            <Progress progress={progress} theme={theme} />
            {!enteringReps && (expandIntro && !grove ? <View style={s.stage}>{introduction}</View> : introduction)}
            {children}
          </View>
          {inline && footer}
        </ScrollView>
        {!inline && footer}
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1 },
  nav: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  content: { flexGrow: 1, gap: 20, paddingTop: 12, paddingBottom: 20 },
  compact: { gap: 12, paddingTop: 4, paddingBottom: 12 },
  shortReview: { gap: 8, paddingTop: 0, paddingBottom: 4 },
  copy: { gap: 8 },
  tightCopy: { gap: 4 },
  practice: { gap: 16, paddingTop: 8, paddingBottom: 8 },
  stage: { flexGrow: 1, justifyContent: 'space-evenly', gap: 16 },
  practiceTitle: { fontSize: 40, lineHeight: 44 },
  instruction: { fontSize: 19, lineHeight: 26 },
  center: { textAlign: 'center' },
  paceTitle: { fontSize: 40, lineHeight: 43 },
  smallTitle: { fontSize: 30, lineHeight: 35, letterSpacing: -0.8 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap' },
  progressLabel: { flexShrink: 1, fontVariant: ['tabular-nums'] },
  groveProgress: { alignSelf: 'center', justifyContent: 'center', gap: 8 },
  track: { flexDirection: 'row', gap: 4, flex: 1, minWidth: 96, alignItems: 'center' },
  segment: { height: 6, borderRadius: 4, flex: 1 },
  paceSegment: { height: 8, borderRadius: 0, transform: [{ skewX: '-15deg' }] },
  groveTrack: { flex: 0, width: 108, gap: 3 },
  leaf: { height: 9, borderRadius: 0, borderTopLeftRadius: 8, borderBottomRightRadius: 8 },
  footer: { gap: 4, paddingTop: 8, paddingBottom: 8 },
});
