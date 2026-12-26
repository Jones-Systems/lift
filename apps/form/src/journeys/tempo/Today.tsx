import React from 'react';
import { Image, View } from 'react-native';
import type { Journey } from '../model';
import { portraits } from '../portraits';
import { Bands } from './Bands';
import { CrewLanes } from './CrewLanes';
import { Icon } from './Icon';
import { Arrive, Squeeze } from './motion';
import { useStage } from './stage';
import { snackMenu, useExtras } from './store';
import { color, s } from './tokens';
import { todayKit as t } from './today.tokens';
import { Hero } from './todayHero';
import { Action, Page, pending, T } from './ui';
import { WeekStrip } from './WeekStrip';

/** Offers something new after each snack. */
function SnackPrompt() {
  const stage = useStage();
  const { snacks } = useExtras();
  const next = snackMenu[snacks.length % snackMenu.length];
  return <Arrive from="right" index={2}>
    <Squeeze accessibilityRole="button" accessibilityLabel={`Got ${next.minutes} minutes? ${next.name}`} accessibilityHint="Opens a short exercise snack."
      onPress={stage.snack} style={t.snack}>
      <Image accessible={false} source={portraits[next.movement]} resizeMode="contain" style={t.snackPicture} />
      <View style={t.snackText}>
        <T kind="action">Got {next.minutes} minutes?</T>
        <T kind="small" style={t.peachInk}>{next.name}</T>
      </View>
      <View style={t.snackGo}><Icon name="bolt" size={20} /></View>
    </Squeeze>
  </Arrive>;
}

function Empty({ j }: { j: Journey }) {
  const { data } = j;
  return <View style={t.empty}>
    <View style={t.emptyArt}><Bands days={3} quiet={j.quiet} /></View>
    <T kind="page">Your week starts here.</T>
    <T style={s.muted}>Choose a plan to see your first workout.</T>
    <Action label={data.plans.length ? 'Choose a plan' : 'Set up my week'} testID="primary" reason={pending(data)} style={s.top8}
      onPress={() => {
        if (data.sample) j.go('setup');
        else if (!data.plans.length && data.account?.createFirst) data.account.createFirst();
        else j.select('plan');
      }} />
  </View>;
}

export function Today({ j }: { j: Journey }) {
  const { data } = j;
  const plan = (data.paused ?? data.active)?.routine ?? data.plan;
  const name = data.name.trim();
  return <Page id="tempo-today" tab flush>
    <View style={t.header}>
      <T testID="heading" accessibilityRole="header" kind="page">Today</T>
      <Squeeze accessibilityRole="button" accessibilityLabel={name ? `Settings for ${name}` : 'Settings'} onPress={() => j.go('settings')} style={[s.circle, s.tint]}>
        {name ? <T kind="action" style={s.accent}>{Array.from(name)[0].toUpperCase()}</T> : <Icon name="person" tint={color.action} />}
      </Squeeze>
    </View>
    <WeekStrip j={j} />
    {plan ? <Hero j={j} plan={plan} /> : <Empty j={j} />}
    <CrewLanes j={j} />
    {!!data.sample && <SnackPrompt />}
  </Page>;
}
