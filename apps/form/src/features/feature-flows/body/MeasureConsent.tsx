// Saving is the person's own choice, made here before the first save. The switch is off until they turn it on, and the
// four plain sentences that say what saving means are one tap away, in the same place.
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import Svg from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { T, useFlowEnv, useGlyph } from '../kit';
import { t } from '../tokens';
import { measure } from './measure.tokens';
import { Land, Thread, usePen } from './motion';
import { body } from './tokens';

const CONSENT_POINTS: readonly { icon: 'ruler' | 'lock-keyhole' | 'trash-2' | 'users-round'; text: string }[] = [
  { icon: 'ruler', text: 'Only the number, the unit and the date are saved. Nothing else.' },
  { icon: 'lock-keyhole', text: 'Only you can see it. It stays in your account.' },
  { icon: 'users-round', text: 'It is never shown to your group, and it doesn’t change your plan.' },
  { icon: 'trash-2', text: 'You can delete one entry or all of them whenever you like.' },
];

export function MeasureConsent({ on, onChange, open, onOpen }: {
  on: boolean; onChange: (on: boolean) => void;
  /** The four sentences are showing. They open by themselves with the choice if they have not been read yet. */
  open: boolean; onOpen: (open: boolean) => void;
}) {
  const { height, large } = useFlowEnv();
  // One line at large text, so that the choice, Save and the tape share a small screen.
  const title = large ? 'Allow saving' : 'Save my measurements';
  const seen = useRef(open);
  if (open) seen.current = true;
  const glyph = useGlyph('inline');
  return (
    <View testID="measure-consent" style={s.block}>
      {open ? (
        <ScrollView style={[s.scroll, { maxHeight: height * (large ? measure.consent.maxHeightLarge : measure.consent.maxHeight) }]} contentContainerStyle={s.points} testID="measure-consent-points">
          <Points />
        </ScrollView>
      ) : null}
      <View testID="measure-consent-toggle" style={s.row}>
        <Pressable testID="measure-consent-more" accessibilityRole="button" accessibilityState={{ expanded: open }}
          accessibilityLabel={open ? 'Hide what saving means' : 'What saving means'} onPress={() => { haptic('selection'); onOpen(!open); }}
          style={({ pressed }) => [s.words, pressed && s.pressed]}>
          <T role="bodyStrong">{title}</T>
          <View style={s.more}>
            <T role="meta" tone="action" style={s.shrink}>{large ? (open ? 'Hide details' : 'What it means') : open ? 'Hide what this means' : 'See what this means'}</T>
            <Icon name={open ? 'chevron-down' : 'chevron-up'} size={glyph} color={t.color.action} />
          </View>
        </Pressable>
        <View style={s.control}>
          <T role="meta" tone={on ? 'ink' : 'secondary'} testID="measure-consent-toggle-state">{on ? 'On' : 'Off'}</T>
          <Switch testID="measure-consent-toggle-switch" accessibilityLabel={title} accessibilityHint="Off until you turn it on. You can turn it off again in Settings."
            value={on} onValueChange={(next) => { haptic('selection'); if (next && !seen.current) onOpen(true); onChange(next); }}
            trackColor={{ true: t.color.action, false: t.color.controlBorder }} thumbColor={t.color.surface} />
        </View>
      </View>
    </View>
  );
}

/** The four sentences, strung on one thread. */
function Points() {
  const [height, setHeight] = useState(0);
  const drawn = usePen({ playKey: 'consent', durationMs: body.motion.penMs });
  const glyph = useGlyph('notice');
  const disc = measure.consent.icon;
  return (
    <View onLayout={(event) => setHeight(event.nativeEvent.layout.height)} style={s.list}>
      {height > disc ? (
        <View style={s.thread} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Svg width={disc} height={height}>
            <Thread drawn={drawn} length={height - disc} d={`M ${disc / 2} ${disc / 2} V ${height - disc / 2}`} stroke={measure.color.tape} strokeWidth={measure.consent.thread} />
          </Svg>
        </View>
      ) : null}
      {CONSENT_POINTS.map((point, index) => (
        <View key={point.text} style={s.point}>
          <Land delayMs={index * body.motion.penGapMs} style={s.icon}><Icon name={point.icon} size={glyph} color={t.color.ink} /></Land>
          <T role="meta" style={s.flex}>{point.text}</T>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  block: { gap: measure.space.normal },
  scroll: { flexGrow: 0 },
  points: { flexGrow: 1 },
  list: { gap: measure.consent.gap },
  thread: { position: 'absolute', left: 0, top: 0 },
  point: { flexDirection: 'row', alignItems: 'center', gap: measure.consent.rowGap },
  icon: {
    width: measure.consent.icon, height: measure.consent.icon, borderRadius: measure.radius.pill, alignItems: 'center', justifyContent: 'center',
    backgroundColor: body.color.sunSoft,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: measure.space.normal },
  words: { flex: 1, minWidth: 0, minHeight: measure.strip.minHeight, justifyContent: 'center' },
  pressed: { opacity: measure.pressed },
  more: { flexDirection: 'row', alignItems: 'center', gap: measure.space.tight },
  control: { flexDirection: 'row', alignItems: 'center', gap: measure.space.small, minHeight: measure.strip.minHeight },
});
