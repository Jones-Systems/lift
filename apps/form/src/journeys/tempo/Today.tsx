import React from 'react';
import { View } from 'react-native';
import type { Journey } from '../model';
import { Credit } from './Credit';
import { CrewLanes } from './CrewLanes';
import { Icon } from './Icon';
import { Squeeze } from './motion';
import { SnackOffer } from './SnackOffer';
import { deep, kit, s } from './tokens';
import { todayKit as t } from './today.tokens';
import { Hero, isRest } from './todayHero';
import { Action, Page, pending, T } from './ui';
import { WeekStrip } from './WeekStrip';

/** No plan yet: one clear next step under an open week. */
function Empty({ j }: { j: Journey }) {
  const { data } = j;
  return <View style={t.empty}>
    <T kind="display">Your week starts here</T>
    <T style={s.soft}>Choose which days suit you and how long you have. Your first workout will be waiting on this page.</T>
    <Action label={data.plans.length ? 'Choose a plan' : 'Set up my week'} testID="primary" reason={pending(data)} style={t.emptyAction}
      onPress={() => {
        if (data.sample) j.go('setup');
        else if (!data.plans.length && data.account?.createFirst) data.account.createFirst();
        else j.select('plan');
      }} />
  </View>;
}

/** The week first, then today's workout, a short snack for a busy day, and the group. */
export function Today({ j }: { j: Journey }) {
  const { data } = j;
  const plan = (data.paused ?? data.active)?.routine ?? data.plan;
  const name = data.name.trim();
  return <Page id="tempo-today" tab flush>
    <View style={t.header}>
      <T testID="heading" accessibilityRole="header" kind="page">Today</T>
      <Squeeze accessibilityRole="button" accessibilityLabel={name ? `Settings for ${name}` : 'Settings'} onPress={() => j.go('settings')} style={[s.circle, kit.darkSecond]}>
        {name ? <T kind="action">{Array.from(name)[0].toUpperCase()}</T> : <Icon name="person" tint={deep.ink} />}
      </Squeeze>
    </View>
    <WeekStrip j={j} />
    {plan ? <Hero j={j} plan={plan} /> : <Empty j={j} />}
    {!!data.sample && !(plan && isRest(j)) && <SnackOffer j={j} />}
    <CrewLanes j={j} />
    {!!plan && <Credit style={t.credit} />}
  </Page>;
}
