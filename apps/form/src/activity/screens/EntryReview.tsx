// Structured review before saving an Activity draft. It shows the values exactly as entered, asks rather than
// guesses (weight question, exercise prompt), lists blocking issues, and takes the one explicit confirmation the
// controller requires. Save stays in place and is enabled exactly when draftValidationProblems() is empty;
// otherwise it reads as unavailable with its reason as hint and visible text. Nothing is saved until Save.
import { StyleSheet, View } from 'react-native';
import { Icon, semanticIcon } from '../../features/shared/icons';
import { LightSurface } from '../../features/shared/light';
import { Entrance } from '../../features/shared/motionPrimitives';
import { L, t } from '../../features/shared/tokens';
import { ChoiceRow, Txt } from '../../features/shared/ui';
import { ActivityAction } from './controls';
import { ACTIVITY_COPY } from './model';
import { ACTIVITY_UI_COPY, type DraftReviewPresentation } from './presentation';

export function DraftReviewCard({ review, saving, onConfirm, onSave, testID = 'activity-review' }: {
  review: DraftReviewPresentation; saving: boolean; onConfirm: () => void; onSave: () => void; testID?: string;
}) {
  const confirmed = review.dateConfirmed && review.performedConfirmed;
  return (
    <Entrance from="up" testID={testID}>
      <LightSurface level="e2" style={s.card}>
        <View style={s.head}>
          <Txt role="sectionTitle" accessibilityRole="header" style={s.shrink}>{review.kindWord}</Txt>
          <Txt role="caption" tone="secondary">{review.sourceWord}</Txt>
        </View>
        {review.dateLabel ? (
          <View style={s.line} accessible accessibilityLabel={review.dateLabel}>
            <Icon name="calendar" size="inline" color={t.color.secondary} />
            <Txt role="bodyStrong" testID={`${testID}-date`} style={s.shrink}>{review.dateLabel}</Txt>
          </View>
        ) : null}
        <View style={s.items}>
          {review.items.map(item => (
            <View key={item.id} style={s.item} testID={`${testID}-item-${item.id}`}>
              {item.name ? <Txt role="body">{item.name}</Txt> : (
                <View style={s.line}>
                  <Icon name={semanticIcon.warning} size="inline" color={t.color.warning} />
                  <Txt role="body" tone="warning" style={s.shrink}>{item.prompt}</Txt>
                </View>
              )}
              {item.details.length ? <Txt role="meta" tone="secondary">{item.details.join(' · ')}</Txt> : null}
              {item.loadQuestion ? <Txt role="meta" tone="warning" testID={`${testID}-load-${item.id}`}>{item.loadQuestion}</Txt> : null}
              {item.unassessed ? <Txt role="meta" tone="secondary">{ACTIVITY_COPY.customUnassessed}</Txt> : null}
            </View>
          ))}
        </View>
        {review.issues.length ? (
          <View style={s.issues} testID={`${testID}-issues`}>
            {review.issues.map(issue => (
              <View key={issue.id} style={s.line} accessible accessibilityRole="alert" accessibilityLabel={issue.message}>
                <Icon name={semanticIcon.error} size="inline" color={t.color.error} />
                <Txt role="meta" tone="error" style={s.shrink}>{issue.message}</Txt>
              </View>
            ))}
          </View>
        ) : null}
        <ChoiceRow multi title={ACTIVITY_UI_COPY.confirmPerformed} detail={review.dateLabel} selected={confirmed}
          disabled={confirmed || saving} onPress={onConfirm} testID={`${testID}-confirm`} />
        <Txt role="meta" tone="secondary">{ACTIVITY_COPY.voiceNothingSaved}</Txt>
        <ActivityAction label={ACTIVITY_UI_COPY.save} icon="save" kind="primary" haptic="light" busy={saving}
          reason={saving ? null : review.gate.reason} onPress={onSave} testID={`${testID}-save`} />
      </LightSurface>
    </Entrance>
  );
}

const s = StyleSheet.create({
  card: { gap: t.space.s16 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: t.space.s12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  items: { gap: t.space.s12 },
  item: {
    gap: t.space.s4, paddingVertical: L.movementRow.paddingY, borderTopWidth: t.stroke.divider, borderTopColor: t.color.line,
  },
  issues: { gap: t.space.s8 },
  shrink: { flexShrink: 1 },
});
