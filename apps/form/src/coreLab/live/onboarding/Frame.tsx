import { useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { OnboardingScreenV2 } from '../../../features/onboarding/flow';
import type { FooterAction } from '../../../features/onboarding/v3/AnchoredFooter';
import { StepCounter } from '../../../features/onboarding/v3/StepCounter';
import { StepTransition, type StepDirection } from '../../../features/onboarding/v3/StepTransition';
import { Icon } from '../../../features/shared/icons';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { Gutter, backAccessibilityLabel } from '../../../features/shared/ui';
import { useEssentialOutline, useTextScale } from '../../../variants/a/theme';
import type { Theme } from '../../contract';
import { Mark } from '../../dawn/common';
import { Sprig } from '../../grove/elements';
import { Masthead } from '../../pace/print';
import type { PracticeSet } from './Practice';

type Actions = { primary?: FooterAction; secondary?: FooterAction };

function Brand({ theme }: { theme: Theme }) {
  if (theme.id === 'pace') return <Masthead title="Form" />;
  return (
    <View style={s.brand}>
      {theme.id === 'dawn' ? <Mark /> : <Sprig />}
      <Text maxFontSizeMultiplier={1.5} style={[s.wordmark, { color: theme.ink, fontFamily: theme.display }]}>Form</Text>
    </View>
  );
}

function Action({ theme, action, quiet, hint }: { theme: Theme; action: FooterAction; quiet?: boolean; hint?: string }) {
  const outline = useEssentialOutline();
  const reduced = useReduceMotion();
  const disabled = !!action.busy || !!action.disabled;
  const color = disabled ? theme.muted : quiet ? theme.action : theme.onAction;
  return (
    <PressFeedback kind="button" testID={action.testID} accessibilityLabel={action.label}
      accessibilityState={{ disabled, busy: !!action.busy }} accessibilityHint={hint}
      disabled={disabled} onPress={action.onPress}
      style={[s.action, quiet ? s.quiet : {
        backgroundColor: disabled ? theme.soft : theme.action,
        borderRadius: theme.id === 'pace' ? theme.radius : 36,
      }, !quiet && outline]}>
      {action.busy && !reduced && <ActivityIndicator accessible={false} color={color} />}
      <Text style={[s.actionLabel, { fontFamily: theme.bold, color }]}>{action.label}</Text>
      {!quiet && theme.id === 'pace' && !disabled && <Icon name="arrow-right" size={24} color={color} />}
    </PressFeedback>
  );
}

const requirements: Partial<Record<OnboardingScreenV2, string>> = {
  name: 'Enter your first name to continue.',
  goals: 'Pick at least one goal to continue.',
  experience: 'Choose your training experience to continue.',
  equipment: 'Choose what you can train with to continue.',
  days: 'Choose how many days you can train.',
  length: 'Choose a workout length to continue.',
  'work-around-check': 'Choose an answer to continue.',
  week: 'Place each workout on a day to continue.',
};

function Footer({ theme, screen, primary, secondary, practice }: Actions & {
  theme: Theme; screen: OnboardingScreenV2; practice?: PracticeSet;
}) {
  const insets = useSafeAreaInsets();
  const hint = primary?.busy ? screen === 'commit' ? 'Saving on this iPhone…' : primary.label
    : primary?.disabled ? requirements[screen] : undefined;
  const confirmHint = screen === 'try' && practice && !practice.confirmed
    ? `Confirm ${practice.count} for this practice squat.` : undefined;
  return (
    <Gutter>
      <View testID="a-footer" style={[s.footer, { paddingBottom: insets.bottom + 8 }]}>
        {hint && hint !== primary?.label && (
          <Text style={[s.hint, { fontFamily: theme.body, color: theme.muted }]}>{hint}</Text>
        )}
        {primary && <Action theme={theme} action={primary} hint={hint ?? confirmHint} />}
        {secondary && <Action theme={theme} action={secondary} quiet hint={secondary.disabled || secondary.busy ? hint : undefined} />}
      </View>
    </Gutter>
  );
}

export function Frame({ theme, screen, direction, back, onBack, render, art, actions, practice }: {
  theme: Theme; screen: OnboardingScreenV2; direction: StepDirection; back?: string; onBack(): void;
  render(key: string): ReactNode; art(key: OnboardingScreenV2): ReactNode; actions: Actions; practice?: PracticeSet;
}) {
  const { height } = useWindowDimensions();
  const { large } = useTextScale();
  const insets = useSafeAreaInsets();
  const inline = large || height < 600;
  // Each step scrolls independently. Only distribute spare space above the anchored actions.
  const [viewport, setViewport] = useState(0);
  const footer = actions.primary || actions.secondary ? <Footer theme={theme} screen={screen} practice={practice} {...actions} /> : null;
  const bottomInset = footer ? 16 : insets.bottom + 16;
  const welcome = screen === 'welcome';
  return (
    <View style={[s.frame, { paddingTop: insets.top + 8 }]}>
      {back || welcome ? (
        <Gutter>
          <View style={s.nav}>
            {back ? (
              <PressFeedback kind="button" testID="a-back" accessibilityLabel={backAccessibilityLabel(back)}
                onPress={onBack} style={s.back}>
                <Icon name="chevron-left" size={22} color={theme.action} />
                <Text style={[s.backLabel, { color: theme.action, fontFamily: theme.bold }]}>{back}</Text>
              </PressFeedback>
            ) : <Brand theme={theme} />}
          </View>
        </Gutter>
      ) : null}
      <View style={s.frame} onLayout={event => setViewport(event.nativeEvent.layout.height)}>
        <StepTransition stepKey={screen} direction={direction} bottomInset={bottomInset}
          render={key => {
            const step = key as OnboardingScreenV2;
            const poster = step === 'welcome' || step === 'week' || step === 'commit' || step === 'ready' || step === 'try';
            const titleFirst = step === 'welcome' && theme.id === 'grove';
            const content = render(step);
            const typing = step === 'try' && practice?.typing;
            return (
              <>
                {poster ? (
                  <View style={[s.poster, !inline && !typing && { minHeight: Math.max(0, viewport - bottomInset) }]}>
                    {titleFirst && content}
                    {!typing && <View style={step === 'welcome' && !titleFirst && s.picture}>{art(step)}</View>}
                    {!titleFirst && <View>{content}</View>}
                  </View>
                ) : (
                  <>
                    <StepCounter screen={step} />
                    {art(step)}
                    {content}
                  </>
                )}
                {inline && step === screen && footer}
              </>
            );
          }} />
      </View>
      {!inline && footer}
    </View>
  );
}

const s = StyleSheet.create({
  frame: { flex: 1 },
  poster: { justifyContent: 'space-evenly' },
  picture: { flexGrow: 1, justifyContent: 'center' },
  nav: { minHeight: 48, justifyContent: 'center', alignItems: 'flex-start' },
  brand: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  wordmark: { fontSize: 30, lineHeight: 36, letterSpacing: -1 },
  back: { minHeight: 46, minWidth: 46, flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 8 },
  backLabel: { fontSize: 17, lineHeight: 24, flexShrink: 1 },
  footer: { gap: 4, paddingTop: 8 },
  hint: { textAlign: 'center', fontSize: 15, lineHeight: 21, marginBottom: 4 },
  action: { minHeight: 56, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  quiet: { minHeight: 46 },
  actionLabel: { fontSize: 18, lineHeight: 24, flexShrink: 1, textAlign: 'center' },
});
