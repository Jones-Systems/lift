// Where the coach could sit. Two small pictures of the same app, drawn by the app itself so they are always
// true, with what each place gives and costs. Tapping one opens the app with the coach there.
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { FlowColumn, FlowScreen, T, useFlowEnv } from '../kit';
import { flow, places, t, voice } from './tokens';
import { Deal } from './turn';
import { CoachedApp, type Placement } from './VoiceCoach';

const OPTIONS: readonly { id: Placement; title: string; pick?: boolean; good: string; cost: string }[] = [
  { id: 'corner', title: 'In the corner', pick: true, good: 'Your thumb is already there. The tabs keep their full width.', cost: 'The main button beside it is a little shorter.' },
  { id: 'bar', title: 'In the tab bar', good: 'Tidy and centred. The main button keeps its full width.', cost: 'Every page loses some height, and the tabs sit closer together.' },
];

export function Places({ onTry }: { onTry: (placement: Placement) => void }) {
  const { compact, large } = useFlowEnv();
  return (
    <View style={s.frame}>
      <FlowScreen testID="voice-places">
        <View style={s.head}>
          <T role={compact ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">Where should your coach sit?</T>
          <T role="meta" tone="secondary">Same coach, same spot on every page. Tap one to try it.</T>
        </View>
        <View style={[s.row, large ? s.column : null]}>
          {OPTIONS.map((option, index) => (
            <Deal key={option.id} index={index * 2} style={large ? null : s.half}>
              <Pressable testID={`voice-place-${option.id}`} accessibilityRole="button" accessibilityLabel={`${option.title}. ${option.good} ${option.cost}`} accessibilityHint="Opens the app with the coach there"
                onPress={() => onTry(option.id)} style={({ pressed }) => [s.option, pressed && s.optionPressed]}>
                <Phone placement={option.id} />
                <View style={s.titleRow}>
                  <T role="bodyStrong" style={s.title}>{option.title}</T>
                  {option.pick ? <View style={s.pick}><T role="caption" style={s.pickText}>Our pick</T></View> : null}
                </View>
                <Point icon="check" text={option.good} />
                <Point icon="info" text={option.cost} quiet />
              </Pressable>
            </Deal>
          ))}
        </View>
      </FlowScreen>
    </View>
  );
}

function Point({ icon, text, quiet }: { icon: 'check' | 'info'; text: string; quiet?: boolean }) {
  return (
    <View style={s.point}>
      <View style={s.pointIcon}><Icon name={icon} size="inline" color={quiet ? t.color.secondary : t.color.action} /></View>
      <T role="meta" tone={quiet ? 'secondary' : 'ink'} style={s.title}>{text}</T>
    </View>
  );
}

function Phone({ placement }: { placement: Placement }) {
  const { compact } = useFlowEnv();
  const scale = compact ? places.phone.scaleCompact : places.phone.scale;
  const { width, height } = places.phone;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" {...{ inert: true }} style={[s.phone, { width: width * scale, height: height * scale }]}>
      <View style={{ width, height, transformOrigin: 'top left', transform: [{ scale }] }}>
        <FlowColumn textScale={1}><CoachedApp scene={{ page: 'workout', active: true, opening: { phase: 'rest' }, placement }} /></FlowColumn>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  frame: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: voice.columnMax },
  head: { gap: voice.frame.hair },
  row: { flexDirection: 'row', gap: places.gap },
  column: { flexDirection: 'column' },
  half: { flex: 1, minWidth: 0 },
  option: { gap: places.card.gap, alignItems: 'stretch' },
  optionPressed: { opacity: flow.opacity.pressed },
  phone: { alignSelf: 'center', overflow: 'hidden', borderRadius: places.card.radius, borderCurve: 'continuous', boxShadow: voice.shadow.raised, backgroundColor: voice.color.surface },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: voice.frame.tight, rowGap: voice.frame.hair, marginTop: voice.frame.tight },
  title: { flexShrink: 1 },
  pick: { paddingHorizontal: voice.frame.tight, paddingVertical: voice.frame.hair, borderRadius: t.radius.capsule, backgroundColor: voice.color.coach },
  pickText: { color: t.color.ink },
  point: { flexDirection: 'row', gap: voice.frame.tight },
  pointIcon: { paddingTop: voice.frame.hair },
});
