// Source card for one cited research observation. Collapsed: its number, title, date, site and access. Expanded:
// the retained summary, where in the source it is, identifiers, Form's appraisal and applicability notes, any
// unresolved difference, and the standing limits (research observation, original passage not checked). The
// chevron turns on the `snappy` spring and the details fade in; Reduce Motion swaps them without movement.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { springConfig } from '../../features/shared/motion';
import { Entrance, PressFeedback } from '../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { L, t } from '../../features/shared/tokens';
import { Txt } from '../../features/shared/ui';
import { PillAction } from './controls';
import { VOICE_COPY, type SourceCardPresentation } from './presentation';

export function GroundedSourceCard({ source, expanded, onToggle, onOpenSource, testID }: {
  source: SourceCardPresentation; expanded: boolean; onToggle: () => void; onOpenSource?: (url: string) => void; testID?: string;
}) {
  const id = testID ?? `voice-source-${source.index}`;
  const reduce = useReduceMotion();
  const turn = useSharedValue(expanded ? 1 : 0);
  useEffect(() => { turn.value = withSpring(expanded ? 1 : 0, springConfig('snappy', reduce)); }, [expanded, reduce, turn]);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));
  const meta = [source.published, source.host, source.access].filter(Boolean).join(' · ');
  return (
    <View testID={id} style={[s.card, expanded && s.cardOpen]}>
      <PressFeedback kind="card" haptic="selection" accessibilityLabel={source.accessibilityLabel}
        accessibilityState={{ expanded }} onPress={onToggle} testID={`${id}-toggle`} style={s.head}>
        <View style={s.badge}><Txt role="caption" style={s.badgeText}>{String(source.index)}</Txt></View>
        <View style={s.flex}>
          <Txt role="bodyStrong" numberOfLines={expanded ? undefined : 2}>{source.title}</Txt>
          <Txt role="meta" tone="secondary">{meta}</Txt>
        </View>
        <Reanimated.View style={chevron}><Icon name="chevron-down" size="inline" color={t.color.secondary} /></Reanimated.View>
      </PressFeedback>
      {expanded ? (
        <Entrance from="fade" testID={`${id}-details`} style={s.details}>
          <Txt role="body">{source.summary}</Txt>
          <Txt role="meta" tone="secondary">{source.locator}</Txt>
          {source.identifiers.length ? <Txt role="meta" tone="secondary">{source.identifiers.join(' · ')}</Txt> : null}
          <Line label="Form’s appraisal" text={source.appraisal} />
          <Line label="Applies to" text={source.applicability} />
          {source.conflicts ? (
            <View style={s.note} accessible accessibilityLabel={VOICE_COPY.conflict}>
              <Icon name="triangle-alert" size="inline" color={t.color.warning} />
              <Txt role="meta" tone="warning" style={s.flex}>{VOICE_COPY.conflict}</Txt>
            </View>
          ) : null}
          <View style={s.limits}>
            <View style={s.note}>
              <Icon name="shield-alert" size="inline" color={t.color.ink} />
              <Txt role="caption" style={s.flex}>{VOICE_COPY.researchOnly}</Txt>
            </View>
            <Txt role="caption" tone="secondary">{VOICE_COPY.passageUnverified}</Txt>
          </View>
          {onOpenSource ? (
            <PillAction label={VOICE_COPY.openSource} icon="external-link" kind="plain" haptic="light"
              onPress={() => onOpenSource(source.url)} testID={`${id}-open`} />
          ) : null}
        </Entrance>
      ) : null}
    </View>
  );
}

function Line({ label, text }: { label: string; text: string }) {
  return (
    <View style={s.line}>
      <Txt role="caption" tone="secondary">{label}</Txt>
      <Txt role="meta">{text}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    borderRadius: t.radius.small, borderCurve: 'continuous', borderWidth: t.stroke.divider, borderColor: t.color.line,
    backgroundColor: t.color.surface, overflow: 'hidden',
  },
  cardOpen: { borderColor: t.color.controlBorder },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.frame.minimumTarget, padding: t.space.s12 },
  badge: {
    minWidth: L.icon.standard, height: L.icon.standard, paddingHorizontal: t.space.s4, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection, alignItems: 'center', justifyContent: 'center',
  },
  badgeText: { color: t.color.ink },
  flex: { flex: 1 },
  details: { gap: t.space.s8, paddingHorizontal: t.space.s12, paddingBottom: t.space.s12 },
  line: { gap: t.space.s2 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s8 },
  limits: { gap: t.space.s4, padding: t.space.s8, borderRadius: t.radius.small, backgroundColor: t.color.selection },
});
