import { tokens as v3 } from '../../features/shared/editions.tokens';
import { PlannedGrip } from '../athlete/PlannedGrip';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from '../../features/shared/icons';
import { loadLabel, plural } from '../../features/training/model';
import type { TodayProps } from '../contract';
import { unbroken } from '../kit';
import { useStudioFontScale } from '../typeScale';
import { Link, Masthead, Page, Primary, figures, gutter, print, theme, useColumn } from './print';
import { Scene } from './Scene';

function Step({ forward, onPress }: { forward?: boolean; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={forward ? 'Next exercise' : 'Previous exercise'}
      onPress={onPress} style={({ pressed }) => [s.step, pressed && print.pressed]}>
      <Icon name={forward ? 'chevron-right' : 'chevron-left'} size={24} color={theme.ink} />
    </Pressable>
  );
}

function Destination({ icon, title, detail, onPress, testID }: {
  icon: IconName; title: string; detail: string; onPress(): void; testID: string;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} testID={testID} accessibilityLabel={detail ? `${title}. ${detail}` : title}
      style={({ pressed }) => [s.destination, print.row, print.rule, pressed && print.pressed]}>
      <Icon name={icon} color={theme.ink} />
      <View style={s.fill}>
        <Text style={print.strong}>{title}</Text>
        {!!detail && <Text style={print.detail}>{unbroken(detail)}</Text>}
      </View>
      <Icon name="chevron-right" size={20} color={theme.muted} />
    </Pressable>
  );
}

export function Today(props: TodayProps) {
  const { active, latest, profile, reduced, week } = props;
  const { width, height, onLayout } = useColumn();
  const large = useStudioFontScale() > 1.2;
  const session = active ?? latest;
  const canStart = profile.avoid !== 'pause' && props.plan.total > 0 && props.plan.moves.length > 0;
  const needsReview = !session && !canStart;
  return (
    <Page onLayout={onLayout}>
      <View style={print.masthead}>
        <Masthead title="Today" />
        <Link label="Profile" icon="user-round" onPress={props.onProfile} testID="pace-profile" />
      </View>
      {needsReview ? (
        <View style={[s.workout, print.inset]}>
          <Text accessibilityRole="header" style={print.title}>
            {profile.avoid === 'pause' ? 'Training is paused' : 'No workout yet'}
          </Text>
          <Scene kind="plan" height={180} reduced={reduced} />
          <Text style={print.body}>Review your choices when you’re ready to train.</Text>
          <Primary label="Review my plan" onPress={props.onChange} testID="pace-edit" />
        </View>
      ) : (
        <Workout key={`${session?.id ?? 'plan'}-${session?.entries.length ?? 0}`}
          {...props} large={large} width={width} compact={height < 550 || large} canStart={canStart} />
      )}
      <View style={print.inset}>
        <Destination icon="users-round" title={props.groupTitle || 'Groups'} detail={props.groupUpdate}
          onPress={props.onGroups} testID="pace-groups" />
        <Destination icon="chart-no-axes-combined" title="Progress"
          detail={`${plural(week, 'workout', 'workouts')} saved this week`} onPress={props.onProgress} testID="pace-progress" />
      </View>
    </Page>
  );
}

function Workout(props: TodayProps & { width: number; large: boolean; compact: boolean; canStart: boolean }) {
  const { active, latest, profile, reduced, large, width, canStart } = props;
  const session = active ?? latest;
  const plan = session?.plan ?? props.plan;
  const { moves, total } = plan;
  const done = session?.entries.length ?? 0;
  const saved = !active && !!latest;
  const resumeSaved = saved && done < total ? props.onResumeSaved : undefined;
  const compact = props.compact && !!(active || resumeSaved);
  const firstOpen = active ? moves.findIndex(m => active.entries.filter(e => e.moveId === m.id).length < m.sets) : 0;
  const [selectedId, select] = useState<string>();
  const index = Math.max(0, selectedId ? moves.findIndex(m => m.id === selectedId) : firstOpen);
  const move = moves[index];
  const step = (offset: number) => select(moves[(index + offset + moves.length) % moves.length].id);
  const preview = !saved && !!move && done < total;
  const progress = session ? `of ${plural(total, 'set', 'sets')}` : 'minutes';
  const label = active ? (done < total ? 'Resume workout' : 'Finish workout')
    : resumeSaved ? 'Resume workout' : saved ? 'View recap' : 'Start workout';
  const status = active ? 'In progress' : saved ? (done < total ? 'Partial workout saved' : 'Workout saved') :
    `${plural(moves.length, 'exercise', 'exercises')}, ${plural(total, 'set', 'sets')}`;
  const onWorkout = saved ? resumeSaved ?? props.onRecap : props.onStart;
  const action = <Primary label={label} onPress={onWorkout} testID="pace-workout" />;
  const links = (
    <View style={[s.links, large && s.stacked]}>
      {resumeSaved && <Link label="View recap" onPress={props.onRecap} />}
      {saved && canStart ? <Link label="Start another" onPress={props.onStart} /> : !active && (
        <Link label="Edit workout" onPress={props.onChange} testID="pace-edit" />
      )}
      <Link label="View plan" onPress={props.onPlan} />
      {props.onReschedule && <Link label="Reschedule" onPress={props.onReschedule} testID="pace-reschedule" />}
    </View>
  );
  return (
    <View style={[s.workout, compact && s.compact]}>
      <View style={print.inset}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[print.title, compact && s.compactTitle]}>{plan.name}</Text>
        <Text style={[print.detail, s.meta]}>{status}</Text>
        {!!props.schedule && <Text style={[print.detail, s.meta]}>{`Moved to ${props.schedule}`}</Text>}
      </View>
      {compact && large && <View style={print.inset}>{action}{resumeSaved && links}</View>}
      <View style={[s.spread, large && s.stacked]}>
        <View accessible style={[s.stat, large && s.statWide]}>
          <Text maxFontSizeMultiplier={1.25} style={[s.number, {
            fontSize: Math.min(116, width * 0.28), lineHeight: Math.min(124, width * 0.3),
          }]}>{session ? done : plan.minutes}</Text>
          <Text style={print.strong}>{progress}</Text>
        </View>
        <View style={!large && s.fill}>
          <PlannedGrip move={move}>
            <Scene kind={preview ? 'today' : 'recap'} movement={move?.movement} reduced={reduced}
              count={done} total={total} height={compact || large ? 144 : Math.min(228, Math.round(width * 0.54))} />
          </PlannedGrip>
        </View>
      </View>
      <View style={print.inset}>
        {compact && !large && action}
        {preview && (
          <View style={[s.preview, compact && s.compactPreview, large && s.stacked]}>
            <View style={s.previewInfo} accessible accessibilityLiveRegion="polite">
              <Text style={print.detail}>Preview {index + 1} of {moves.length}</Text>
              <Text style={print.strong}>{move.name}</Text>
              <Text style={print.detail}>
                {plural(move.sets, 'set', 'sets')} of {plural(move.reps, 'rep', 'reps')}
                {move.weighted && move.kg > 0 ? ` at ${loadLabel(move.kg, profile.unit)}` : ''}
              </Text>
            </View>
            {moves.length > 1 && (
              <View style={print.row}>
                <Step onPress={() => step(-1)} />
                <Step forward onPress={() => step(1)} />
              </View>
            )}
          </View>
        )}
        {!compact && action}
        {!(large && resumeSaved) && links}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  workout: { paddingTop: v3.space.s16, paddingBottom: v3.space.s12, gap: v3.space.s12 },
  compact: { paddingTop: v3.space.s8, gap: v3.space.s8 },
  compactTitle: { fontSize: v3.typeSize.pt28, lineHeight: v3.leading.pt33 },
  meta: { marginTop: v3.space.s4 },
  spread: { flexDirection: 'row', alignItems: 'center' },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  stat: { width: `${v3.percent.p37}%` as const, paddingLeft: gutter },
  statWide: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: v3.space.s12, alignItems: 'baseline', paddingRight: gutter },
  number: { fontFamily: figures, color: theme.ink, letterSpacing: v3.tracking.tight300, fontVariant: ['tabular-nums'] },
  preview: { flexDirection: 'row', gap: v3.space.s12, justifyContent: 'space-between', alignItems: 'center', paddingBottom: v3.space.s16 },
  compactPreview: { paddingTop: v3.space.s12, paddingBottom: 0 },
  previewInfo: { flexShrink: 1, gap: v3.space.s2 },
  step: {
    width: v3.size.pt48, height: v3.size.pt48, alignItems: 'center', justifyContent: 'center',
    borderWidth: v3.stroke.outline, borderColor: theme.ink, borderRadius: v3.radius.r24,
  },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', columnGap: v3.space.s16, marginTop: v3.space.s4 },
  destination: { paddingVertical: v3.space.s14, minHeight: v3.size.pt68 },
});
