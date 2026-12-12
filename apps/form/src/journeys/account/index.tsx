import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { FormRuntime } from '../../FormRuntime';
import type { HomeSlotContext, SettingsSlotContext, SourcePlanDetailSlotContext } from '../../features/contract';
import { JourneySettings } from './settings';
import { JourneyView } from '../JourneyView';
import { guides } from '../catalog';
import type { Direction } from '../port';
import { Action, Appearance, Copy, Row, Screen, Well } from '../shared/ui';
import { LiveHome } from './live';

function SourcePlanDetail({ ctx, variant }: { ctx: SourcePlanDetailSlotContext; variant: Direction }) {
  const { plan } = ctx;
  const [failed, fail] = useState(false);
  return <Appearance value={{ variant, large: false }}>
    <Screen title={plan.name} kicker="Saved plan" onBack={ctx.close}
      footer={ctx.start && <Action label="Select this plan" onPress={() => {
        if (!ctx.isCurrentSession() || !ctx.start?.()) fail(true);
      }} />}>
      <Well tint>
        <Copy variant="heading">Estimated {plan.duration.minMinutes}–{plan.duration.maxMinutes} min</Copy>
        <Copy>Select the plan to review it on Today. Start when you’re ready.</Copy>
      </Well>
      <View>
        {plan.items.map(({ id, registeredDomain, native }) => {
          const guide = Object.values(guides).find(g => g.id === registeredDomain.exerciseId);
          const reps = native.rep_range?.join('–');
          const target = reps ? reps + ' reps' : 'Controlled practice';
          return <Row key={id} label={guide?.name || native.movement_pattern.replace(/[-_]/g, ' ')}
            detail={native.sets + ' sets · ' + target + ' · ' + native.rest_seconds + ' s rest'} />;
        })}
      </View>
      {failed && <Copy live>Form couldn’t select this version. Check your saved plans and any unfinished workout.</Copy>}
    </Screen>
  </Appearance>;
}

export function AccountHome({ variant }: { variant: Direction }) {
  const settings = useCallback((ctx: SettingsSlotContext) =>
    <JourneySettings ctx={ctx} variant={variant} />, [variant]);
  const home = useCallback((ctx: HomeSlotContext) =>
    <LiveHome ctx={ctx} variant={variant} render={(data, feedback) => <JourneyView data={data} ctx={ctx} feedback={feedback} />} />, [variant]);
  const detail = useCallback((ctx: SourcePlanDetailSlotContext) => <SourcePlanDetail variant={variant} ctx={ctx} />, [variant]);
  return <FormRuntime journey={variant} renderHome={home} renderSettings={settings} renderSourcePlanDetail={detail} />;
}
