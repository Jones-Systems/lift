import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useState, type Ref } from 'react';
import { AccessibilityInfo, Keyboard, Platform, StyleSheet, View, useWindowDimensions, type Text } from 'react-native';
import { ScreenBody } from '../../../features/onboarding/v3/controls';
import { COPY } from '../../../features/onboarding/v3/copy';
import { Icon } from '../../../features/shared/icons';
import { haptic } from '../../../features/shared/motion';
import { Entrance, PressFeedback } from '../../../features/shared/motionPrimitives';
import { TC } from '../../../features/training/copy';
import type { Theme } from '../../contract';
import { Type } from '../../kit';
import { SetEditor } from '../../training/SetEditor';
import { ScreenHead } from './Head';

const TARGET = 8;

// Practice follows the onboarding run through Back, but never enters the draft or a workout session.
export function usePracticeSet() {
  const [reps, change] = useState(TARGET);
  const [phase, setPhase] = useState<'draft' | 'typing' | 'confirmed'>('draft');
  const count = `${reps} ${reps === 1 ? 'rep' : 'reps'}`;

  function confirm() {
    if (phase !== 'draft') return;
    setPhase('confirmed');
    haptic('success');
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(`Practice set confirmed. ${count}.`);
  }

  function undo() {
    if (phase !== 'confirmed') return;
    setPhase('draft');
    haptic('selection');
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility('Practice set undone. You can change the reps.');
  }

  function reset() {
    Keyboard.dismiss();
    setPhase('draft');
    change(TARGET);
  }

  return {
    reps, count, change, confirm, undo, reset, confirmed: phase === 'confirmed', typing: phase === 'typing',
    onEditing: (editing: boolean) => setPhase(editing ? 'typing' : 'draft'),
  };
}

export type PracticeSet = ReturnType<typeof usePracticeSet>;

export function Practice({ theme, practice, titleRef }: { theme: Theme; practice: PracticeSet; titleRef?: Ref<Text> }) {
  const { width, height } = useWindowDimensions();
  const { confirmed, typing, reps, count, change, onEditing, undo } = practice;
  return (
    <>
      {!typing && <ScreenHead title={confirmed ? 'That’s one set!' : COPY.try.title} titleRef={titleRef}
        sub={confirmed ? `In a workout, tap ${TC.confirm} after your last rep. This practice set won’t be saved.`
          : 'Adjust the reps if you like, then confirm the whole set in one tap.'} />}
      <ScreenBody>
        <View testID="a-try-card">
          {confirmed ? (
            <Entrance from="up" style={[s.receipt, { backgroundColor: theme.soft, borderRadius: theme.radius }]}>
              <View testID="a-practice-set" style={s.result} accessibilityLiveRegion="polite" aria-live="polite">
                <Icon name="circle-check" color={theme.action} size={24} />
                <Type theme={theme} role="strong" style={s.shrink}>{`Squat · ${count}`}</Type>
              </View>
              <PressFeedback kind="row" testID="a-undo-set" accessibilityLabel="Undo set" onPress={undo} style={s.undo}>
                <Icon name="undo-2" size={20} color={theme.action} />
                <Type theme={theme} role="strong" color={theme.action}>Undo set</Type>
              </PressFeedback>
            </Entrance>
          ) : (
            <View style={[s.editor, { borderColor: theme.id === 'pace' ? theme.ink : theme.line }]}>
              {!typing && <View style={s.summary}>
                <Type theme={theme} role="title">Squat</Type>
                <Type theme={theme} color={theme.muted}>{`Target ${TARGET} reps`}</Type>
              </View>}
              <SetEditor theme={theme} draft={{ moveId: 'squat', kg: 0, reps }} weighted={false} unit="lb"
                compact={height < 640 || width < 360} setUnit={() => {}} update={entry => change(entry.reps)} onEditing={onEditing} />
              {!typing && <Type theme={theme} role="caption" color={theme.muted}>No exercise needed. This set won’t be saved.</Type>}
            </View>
          )}
        </View>
      </ScreenBody>
    </>
  );
}

const s = StyleSheet.create({
  editor: { gap: v3.space.s8, borderTopWidth: v3.stroke.line, paddingTop: v3.space.s12 },
  summary: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: v3.space.s8 },
  receipt: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: v3.space.s16, paddingVertical: v3.space.s8, columnGap: v3.space.s8 },
  result: { flexDirection: 'row', gap: v3.space.s8, alignItems: 'center', maxWidth: '100%' },
  shrink: { flexShrink: 1 },
  undo: { minHeight: v3.size.pt48, flexDirection: 'row', alignItems: 'center', gap: v3.space.s6 },
});
