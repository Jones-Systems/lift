// Where the coach could sit. Two small pictures of the same app, drawn by the app itself so they are always
// true, with what each place gives and costs. Tapping one opens the app with the coach there.
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FlowColumn, useFlowEnv } from '../kit';
import { flow, places, voice } from './tokens';
import { Arrive } from './turn';
import { Backdrop, Glyph, Raised, Say } from './ui';
import { CoachedApp, type Placement } from './VoiceCoach';

const OPTIONS: readonly { id: Placement; title: string; good: string; cost: string }[] = [
  { id: 'corner', title: 'Beside the main button', good: 'Our choice. Your thumb is already there, and the tabs keep their full width.', cost: 'The main button is a little shorter.' },
  { id: 'bar', title: 'In the tab bar', good: 'The main button keeps its full width.', cost: 'The tabs sit closer together, so they are easier to miss.' },
];

export function Places({ onTry }: { onTry: (placement: Placement) => void }) {
  const { large, gutter } = useFlowEnv();
  const insets = useSafeAreaInsets();
  return (
    <View style={s.frame}>
      <Backdrop phase="rest" beat={0} />
      <ScrollView testID="voice-places" contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: insets.top + voice.frame.gap, paddingBottom: insets.bottom + voice.frame.gap, gap: voice.frame.gap }}>
        <View style={s.head}>
          <Say role="sectionTitle" accessibilityRole="header">Where should your coach sit?</Say>
          <Say tone="soft">The same spot on every page. Tap one to try it.</Say>
        </View>
        <View style={[s.row, large ? s.column : null]}>
          {OPTIONS.map((option, index) => (
            <Arrive key={option.id} index={index * 2} style={large ? null : s.half}>
              <Pressable testID={`voice-place-${option.id}`} accessibilityRole="button" accessibilityLabel={`${option.title}. ${option.good} ${option.cost}`} accessibilityHint="Opens the app with the coach there"
                onPress={() => onTry(option.id)} style={({ pressed }) => [s.option, pressed && s.pressed]}>
                <Phone placement={option.id} />
                <Say role="bodyStrong" style={s.title}>{option.title}</Say>
                <Point icon="check" text={option.good} />
                <Point icon="minus" text={option.cost} quiet />
                <Raised strong style={s.open}><Say role="bodyStrong">Try it here</Say></Raised>
              </Pressable>
            </Arrive>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function Point({ icon, text, quiet }: { icon: 'check' | 'minus'; text: string; quiet?: boolean }) {
  return (
    <View style={s.point}>
      <View style={s.pointIcon}><Glyph name={icon} size="inline" tone={quiet ? 'soft' : 'accent'} /></View>
      <Say role="meta" tone={quiet ? 'soft' : 'ink'} style={s.words}>{text}</Say>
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
  frame: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: voice.columnMax, overflow: 'hidden' },
  head: { gap: voice.frame.hair },
  row: { flexDirection: 'row', gap: places.gap },
  column: { flexDirection: 'column' },
  half: { flex: 1, minWidth: 0 },
  option: { gap: voice.frame.tight },
  pressed: { opacity: flow.opacity.pressed },
  phone: { alignSelf: 'center', overflow: 'hidden', borderRadius: places.phone.radius * places.phone.scale + voice.frame.hair, borderCurve: 'continuous', borderWidth: places.phone.border, borderColor: places.phone.edge },
  open: { minHeight: voice.round.size, padding: voice.none, marginTop: voice.frame.tight, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: voice.frame.hair },
  words: { flexShrink: 1 },
  point: { flexDirection: 'row', gap: voice.frame.tight },
  pointIcon: { paddingTop: places.iconTop },
});
