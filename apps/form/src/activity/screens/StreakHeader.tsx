// Activity streak header. Counts only what Adherence reports (streakPresentation): a reset is stated as the next
// step, never as a large 0, and the monthly allowance is a quiet line with a shield, never a reward. A new count
// rolls to its value and washes once; Reduce Motion shows the value at once (AnimatedNumber, Highlight, Entrance).
import { StyleSheet, View } from 'react-native';
import type { AppMode } from '../../api/domain';
import type { Adherence } from '../contracts';
import { Icon } from '../../features/shared/icons';
import { LightSurface } from '../../features/shared/light';
import { Entrance } from '../../features/shared/motionPrimitives';
import { L, t } from '../../features/shared/tokens';
import { AnimatedNumber, Highlight, Txt } from '../../features/shared/ui';
import { modePresentation, streakPresentation } from './model';

export function StreakHeader({ adherence, today, appMode, testID = 'activity-streak' }: {
  adherence: Adherence | null; today: string; appMode: AppMode; testID?: string;
}) {
  const streak = streakPresentation(adherence, today);
  const mode = modePresentation(appMode);
  if (streak.kind === 'starting') {
    return (
      <Entrance from="fade" testID={testID}>
        <LightSurface level="e1" style={s.card}>
          <View style={s.quiet} accessible accessibilityLabel={streak.text}>
            <Icon name="calendar-plus" size="notice" color={t.color.secondary} />
            <Txt role="body" style={s.shrink}>{streak.text}</Txt>
          </View>
        </LightSurface>
      </Entrance>
    );
  }
  if (streak.kind === 'restarted') {
    return (
      <Entrance from="fade" testID={testID}>
        <LightSurface level="e1" style={s.card}>
          <Txt role="body" testID={`${testID}-restart`}>{streak.text}</Txt>
          <Allowance text={streak.allowance} testID={`${testID}-allowance`} />
        </LightSurface>
      </Entrance>
    );
  }
  const summary = `${streak.count} ${streak.unit}. ${streak.through}`;
  return (
    <Entrance from="up" testID={testID}>
      <LightSurface level="e2" glow="warm" style={s.card}>
        <View accessible accessibilityRole="header" accessibilityLabel={summary} style={s.countRow}>
          <Highlight trigger={streak.count} tone="success" style={s.countWash}>
            <AnimatedNumber value={streak.count} role="display" testID={`${testID}-count`} />
          </Highlight>
          <View style={s.countText}>
            <Txt role="bodyStrong">{streak.unit}</Txt>
            <Txt role="meta" tone="secondary" testID={`${testID}-through`}>{streak.through}</Txt>
          </View>
        </View>
        {mode.streakBreakdown ? <Txt role="meta" tone="secondary" testID={`${testID}-breakdown`}>{streak.breakdown}</Txt> : null}
        {mode.longestStreak ? <Txt role="meta" tone="secondary" testID={`${testID}-longest`}>{streak.longest}</Txt> : null}
        <Allowance text={streak.allowance} testID={`${testID}-allowance`} />
      </LightSurface>
    </Entrance>
  );
}

function Allowance({ text, testID }: { text: string; testID: string }) {
  return (
    <View testID={testID} accessible accessibilityLabel={`Monthly allowance. ${text}`} style={s.allowance}>
      <Icon name="shield-check" size="inline" color={t.color.ink} />
      <Txt role="meta" style={s.shrink}>{text}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  card: { gap: t.space.s12 },
  quiet: { flexDirection: 'row', alignItems: 'center', gap: L.notice.iconGap },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.s16 },
  countWash: { borderRadius: t.radius.small, paddingHorizontal: t.space.s8 },
  countText: { flex: 1, gap: t.space.s2 },
  allowance: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: t.space.s8,
    minHeight: L.frame.minimumTarget, paddingHorizontal: t.space.s12, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection,
  },
  shrink: { flexShrink: 1 },
});
