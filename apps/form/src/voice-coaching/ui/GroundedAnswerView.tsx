// Grounded answer: the introduction, each statement with the number of its source, unresolved differences, any
// literature to consider, the reminder that the choice stays with the person, and the source cards. Tapping a
// statement's number opens its card. A pending answer shows the streaming indicator; a failed or outdated answer
// says so with Try again and never shows the previous text.
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { InlineStatus } from '../../features/shared/inline';
import { LightSurface } from '../../features/shared/light';
import { Entrance, PressFeedback, Stagger } from '../../features/shared/motionPrimitives';
import { L, t } from '../../features/shared/tokens';
import { Txt } from '../../features/shared/ui';
import { GroundedSourceCard } from './GroundedSourceCard';
import { VOICE_COPY, type AnswerPresentation } from './presentation';
import { StreamingTurnIndicator } from './StreamingTurnIndicator';

export function GroundedAnswerView({ answer, openSource, onSelectSource, onOpenSource, onRetry, testID = 'voice-answer' }: {
  answer: AnswerPresentation; openSource: string | null; onSelectSource: (statementId: string | null) => void;
  onOpenSource?: (url: string) => void; onRetry?: () => void | Promise<unknown>; testID?: string;
}) {
  switch (answer.kind) {
    case 'idle': return null;
    case 'pending': return <StreamingTurnIndicator turn="thinking" label={VOICE_COPY.asking} testID={`${testID}-pending`} />;
    case 'unavailable':
    case 'stale':
      return <InlineStatus tone={answer.kind === 'stale' ? 'info' : 'error'} message={answer.text} onRetry={onRetry} testID={`${testID}-${answer.kind}`} />;
    case 'gap':
      return (
        <Entrance from="up" testID={`${testID}-gap`}>
          <LightSurface level="e1" style={s.card}>
            <View style={s.row}>
              <Icon name="search" size="inline" color={t.color.secondary} />
              <Txt role="body" style={s.flex}>{answer.introduction}</Txt>
            </View>
            <Txt role="meta" tone="secondary">{answer.choice}</Txt>
          </LightSurface>
        </Entrance>
      );
    case 'ready':
      return (
        <Entrance from="up" testID={testID}>
          <LightSurface level="e1" style={s.card}>
            <Txt role="body">{answer.introduction}</Txt>
            <View style={s.statements}>
              {answer.statements.map(statement => (
                <View key={statement.id} style={s.statement} testID={`${testID}-statement-${statement.index}`}>
                  <Txt role="body" style={s.flex}>{statement.text}</Txt>
                  <PressFeedback kind="button" haptic="selection" accessibilityLabel={`Source ${statement.index}`}
                    accessibilityState={{ expanded: openSource === statement.id }} testID={`${testID}-cite-${statement.index}`}
                    onPress={() => onSelectSource(openSource === statement.id ? null : statement.id)} style={s.cite}>
                    <Txt role="caption" style={openSource === statement.id ? s.citeOn : s.citeText}>{String(statement.index)}</Txt>
                  </PressFeedback>
                </View>
              ))}
            </View>
            {answer.conflicts.length ? (
              <View style={s.conflicts} testID={`${testID}-conflicts`}>
                {answer.conflicts.map(conflict => (
                  <View key={conflict.id} style={s.row} accessible accessibilityLabel={conflict.text}>
                    <Icon name="triangle-alert" size="inline" color={t.color.warning} />
                    <Txt role="meta" tone="warning" style={s.flex}>{conflict.text}</Txt>
                  </View>
                ))}
              </View>
            ) : null}
            {answer.options.length ? (
              <View style={s.options}>
                {answer.options.map(option => (
                  <View key={option} style={s.row}>
                    <Icon name="bookmark" size="inline" color={t.color.secondary} />
                    <Txt role="meta" style={s.flex}>{option}</Txt>
                  </View>
                ))}
              </View>
            ) : null}
            <Txt role="meta" tone="secondary" testID={`${testID}-choice`}>{answer.choice}</Txt>
            <Txt role="bodyStrong" accessibilityRole="header">{VOICE_COPY.sourcesTitle}</Txt>
            <Stagger style={s.sources}>
              {answer.sources.map(source => (
                <GroundedSourceCard key={source.statementId} source={source} expanded={openSource === source.statementId}
                  onToggle={() => onSelectSource(openSource === source.statementId ? null : source.statementId)}
                  onOpenSource={onOpenSource} testID={`${testID}-source-${source.index}`} />
              ))}
            </Stagger>
          </LightSurface>
        </Entrance>
      );
  }
}

const s = StyleSheet.create({
  card: { gap: t.space.s16 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s8 },
  statements: { gap: t.space.s12 },
  statement: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s8 },
  cite: {
    minWidth: L.frame.minimumTarget, minHeight: L.frame.minimumTarget, alignItems: 'center', justifyContent: 'center',
  },
  citeText: {
    minWidth: L.icon.standard, textAlign: 'center', borderRadius: t.radius.capsule, overflow: 'hidden',
    backgroundColor: t.color.selection, color: t.color.ink,
  },
  citeOn: {
    minWidth: L.icon.standard, textAlign: 'center', borderRadius: t.radius.capsule, overflow: 'hidden',
    backgroundColor: t.color.ink, color: t.color.surface,
  },
  conflicts: { gap: t.space.s8, padding: t.space.s12, borderRadius: t.radius.small, backgroundColor: t.color.warningSurface },
  options: { gap: t.space.s8 },
  sources: { gap: t.space.s8 },
});
