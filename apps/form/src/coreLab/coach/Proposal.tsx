import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import type { Move, Plan, Profile, Theme } from '../contract';
import { Action, Type } from '../kit';
import { Lock, Note, Replies, Reply } from './Conversation';
import {
  comparePlans, optionsFor, proposalTitle, question, sameFacts, setCount, summary, target, value,
  type Facts, type Reason,
} from './options';

type ProposalProps = {
  profile: Profile;
  plan: Plan;
  theme: Theme;
  reason: Reason;
  locked?: string;
};

export function Proposal({ theme, reason, profile, plan, planFor, locked, initial, review, cancel }: ProposalProps & {
  planFor?(profile: Profile): Plan;
  initial?: Facts;
  review(next: Facts): void;
  cancel(): void;
}) {
  const options = optionsFor(reason, profile, plan, planFor);
  const [choice, choose] = useState(initial);
  const selected = options.find(option => sameFacts(option.next, choice ?? profile)) ?? options[0];
  if (!selected) {
    return (
      <>
        <Type theme={theme}>{reason === 'sets'
          ? 'There isn’t a shorter option with fewer sets. You can finish a workout early and keep the sets you’ve logged.'
          : 'There isn’t a lighter equipment option for this plan.'}</Type>
        <Action theme={theme} label="Keep current plan" onPress={cancel} />
      </>
    );
  }
  const editable = !locked && !selected.current && selected.plan.total > 0;
  const hint = reason === 'sets' ? 'Let’s take a look at a shorter workout.'
    : reason === 'weights' ? 'Here’s a version with no added weight.'
    : reason === 'area' ? 'Choose one area. This replaces your current preference.'
    : 'Nothing changes until you apply it.';

  return (
    <>
      <Type theme={theme} color={theme.muted}>{hint}</Type>
      {(options.length > 1 || selected.current) && (
        <Replies theme={theme} question={question[reason]}>
          {options.map(option => (
            <Reply key={option.label} theme={theme} label={option.label}
              detail={option.current ? 'Current plan' : reason === 'area' ? undefined : setCount(option.plan.total)}
              locked={locked} selected={sameFacts(selected.next, option.next)} onPress={() => choose(option.next)} />
          ))}
        </Replies>
      )}
      <View accessibilityLiveRegion="polite" style={s.group}>
        {locked ? <Lock theme={theme} reason={locked} />
          : selected.current ? <Type theme={theme} color={theme.muted}>Pick a different option to compare it with your plan.</Type>
          : !editable ? <Type theme={theme}>There are no movements available for this option. Your plan hasn’t changed.</Type>
          : (
            <Note theme={theme} icon="clipboard-list">
              <Type theme={theme} role="strong">{proposalTitle(reason, selected.next)}</Type>
              <Type theme={theme}>{comparePlans(plan, selected.plan)}</Type>
              <Type theme={theme} role="caption" color={theme.muted}>
                {setCount(plan.total)} now · {setCount(selected.plan.total)} proposed
              </Type>
            </Note>
          )}
      </View>
      <View style={s.actions}>
        <Action theme={theme} label="Review changes" testID="coach-review" disabled={!editable}
          onPress={() => { if (editable) review(selected.next); }} />
        <Action theme={theme} label="Keep current plan" kind="quiet" onPress={cancel} />
      </View>
    </>
  );
}

export function Review({ theme, reason, profile, plan, next, proposed, locked, showMove, apply, cancel }: ProposalProps & {
  next: Facts;
  proposed: Plan;
  showMove(move: Move): void;
  apply(): void;
  cancel(): void;
}) {
  return (
    <>
      <View style={s.group}>
        <Type theme={theme} role="strong">Current plan</Type>
        <Type theme={theme}>{summary(profile)} · {setCount(plan.total)}</Type>
        {reason === 'area' && profile.avoid === 'none' && (
          <Type theme={theme} color={theme.muted}>{value(reason, profile)}</Type>
        )}
      </View>
      <View style={[s.proposed, { backgroundColor: theme.soft, borderRadius: theme.radius }]}>
        <View style={s.group}>
          <Type theme={theme} role="title">Proposed plan</Type>
          <Type theme={theme}>{proposed.name}</Type>
          <Type theme={theme} role="strong">{summary(next)} · {setCount(proposed.total)}</Type>
          <Type theme={theme}>{comparePlans(plan, proposed)}</Type>
        </View>
        <View>
          {proposed.moves.map((move, index) => {
            const before = plan.moves.find(item => item.id === move.id);
            const prior = before && target(before, profile.unit);
            const after = target(move, profile.unit);
            return (
              <Pressable key={move.id} accessibilityRole="button" accessibilityHint="See the movement and its cue"
                onPress={() => showMove(move)}
                style={({ pressed }) => [s.movement, { borderColor: theme.line, opacity: pressed ? 0.7 : 1 }]}>
                <Type theme={theme} role="strong" color={theme.muted}>{index + 1}</Type>
                <View style={s.moveText}>
                  <Type theme={theme} role="strong">{move.name}</Type>
                  <Type theme={theme}>{after}</Type>
                  {prior && prior !== after && <Type theme={theme} role="caption" color={theme.muted}>Was {prior}</Type>}
                </View>
                <Icon name="chevron-right" size={20} color={theme.ink} />
              </Pressable>
            );
          })}
        </View>
      </View>
      <Type theme={theme}>{locked ?? 'This applies to future workouts until you change it. Your training days and saved workouts stay as they are.'}</Type>
      <View style={s.actions}>
        <Action theme={theme} testID="coach-apply" label="Apply changes" disabled={!!locked} onPress={apply} />
        <Action theme={theme} label="Keep current plan" kind="quiet" onPress={cancel} />
      </View>
    </>
  );
}

const s = StyleSheet.create({
  group: { gap: v3.space.s6 },
  proposed: { gap: v3.space.s16, padding: v3.space.s18 },
  movement: { flexDirection: 'row', alignItems: 'flex-start', gap: v3.space.s12, paddingVertical: v3.space.s10, borderTopWidth: v3.stroke.line },
  moveText: { flex: 1, gap: v3.space.s2 },
  actions: { gap: v3.space.s4 },
});
