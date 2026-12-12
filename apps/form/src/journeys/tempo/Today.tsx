import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { dayText } from '../dates';
import type { Day, Journey } from '../model';
import { count } from '../progress/records';
import { Thumbnail } from '../shared/Library';
import { entryText, targetText } from '../shared/Workout';
import { nextDraft } from '../training/progress';
import { Bands } from './Bands';
import { Icon } from './Icon';
import { color, s, todayStyle as t } from './tokens';
import { Action, Brand, Page, pending, T, useLayout } from './ui';

function DayCell({ day, wide, select }: { day: Day; wide: boolean; select: () => void }) {
  const state = day.done ? 'Completed' : day.skipped ? 'Skipped' : day.planned ? 'Planned' : 'No workout scheduled';
  const selected = day.today;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${dayText(day.iso)}. ${state}`}
    accessibilityHint="Open this day in your week." accessibilityState={{ selected }} onPress={select}
    style={({ pressed }) => [t.day, wide && t.dayWide, selected && s.active, pressed && s.pressed]}>
    <T kind="caption" style={selected ? s.white : s.muted}>{day.name}</T>
    <T kind="digit" style={[s.tabular, selected && s.white]}>{day.day}</T>
    <View style={t.marks}>
      {day.done ? <View style={t.check}><Icon name="check" size={12} /></View>
        : day.skipped ? <View style={[t.skipped, selected && t.pale]} />
          : day.planned ? <View style={[t.dot, selected && t.pale]} /> : null}
    </View>
  </Pressable>;
}

function Week({ j }: { j: Journey }) {
  const { width, large } = useLayout();
  const wide = large || width < 364;
  const { days, label, target, completed } = j.week;
  const today = days.find(d => d.today);
  const open = () => j.go('week', { date: today?.iso });
  const name = j.data.name.trim();
  const strip = <View style={t.week} testID="week">
    {days.map(day => <DayCell key={day.iso} day={day} wide={wide} select={() => j.go('week', { date: day.iso })} />)}
  </View>;
  return <>
    <View style={[s.header, s.wrap]}>
      <T testID="heading" accessibilityRole="header" kind="page">Today</T>
      <View style={[s.inline, s.shrink]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`View week, ${label}`} onPress={open}
          style={({ pressed }) => [s.button, s.shrink, pressed && s.pressed]}>
          <T kind="label" style={s.shrink}>{label}</T><Icon name="down" size={18} tint={color.muted} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={name ? `Settings for ${name}` : 'Settings'}
          onPress={() => j.go('settings')} style={({ pressed }) => [s.circle, s.tint, pressed && s.pressed]}>
          {name ? <T kind="action" style={s.accent}>{Array.from(name)[0].toUpperCase()}</T> : <Icon name="person" tint={color.action} />}
        </Pressable>
      </View>
    </View>
    {wide ? <>
      <ScrollView horizontal style={s.fit} showsHorizontalScrollIndicator>{strip}</ScrollView>
      {!!today && <T kind="small" style={s.top8}>{dayText(today.iso)}</T>}
    </> : strip}
    <View style={[s.spread, s.top12]}>
      <View style={[s.inline, s.wrap]}>
        {target > 0 && !wide && <View style={s.track}>
          {Array.from({ length: target }, (_, index) => <View key={index} style={[s.tick, index < completed && s.done]} />)}
        </View>}
        <T kind="small" style={s.muted}>{j.data.historyLoading && !completed && !j.data.schedule?.value
          ? 'Checking history…' : target && completed <= target ? `${completed} of ${target} done` : count(completed, 'day') + ' done'}</T>
      </View>
      <Pressable accessibilityRole="button" onPress={open} style={({ pressed }) => [s.button, s.gap4, pressed && s.pressed]}>
        <T kind="small" style={s.accent}>Edit week</T><Icon name="next" tint={color.action} size={16} />
      </Pressable>
    </View>
  </>;
}

export function Today({ j }: { j: Journey }) {
  const { width, large } = useLayout();
  const { data, week } = j;
  const day = week.days.find(d => d.today);
  const session = data.paused ?? data.active;
  const plan = session?.routine ?? data.plan;
  const earlier = day?.sessions[0];
  const next = plan?.moves.find(move =>
    !session || session.sets.filter(set => set.key === move.key).length < move.sets);
  const resume = next && session?.sets.some(set => set.key === next.key) ? nextDraft(session, next) : null;
  const nextDetail = next && (resume
    ? `Set ${resume.number} of ${next.sets} · ${entryText(resume.draft, data.prefs.unit)}`
    : targetText(next, data.prefs.unit));
  const reason = pending(data);
  const short = (data.sample || j.beginBlock) && plan && !session && plan.minutes > 5;
  const undo = data.sample?.undoToday;
  const off = data.schedule?.value && day && !day.planned && !day.done;
  const title = session ? count(session.sets.length, 'set') + ' logged'
    : day?.done ? 'You trained today.'
      : off ? 'Rest day · train if you’d like' : day ? dayText(day.iso) : undefined;
  const days = week.target;
  return <Page id="tempo-today" tab>
    <Week j={j} />
    {days > 0 ? <View style={t.hero} testID="bands"><Bands days={days} quiet={j.quiet} /></View> : <Brand />}
    {plan ? <>
      <View style={[t.intro, s.spread]}>
        {!!title && <T kind="small" style={s.muted}>{title}</T>}
        {earlier && <Action kind="link" label="View workout" onPress={() => j.go('detail', { session: earlier })} />}
      </View>
      <View style={[t.title, width >= 430 && t.wideTitle]}>
        <View style={large || width < 370 ? s.stack : s.spread}>
          <T kind="display" testID="session" style={s.shrink}>{plan.name}</T>
          <Action label="Preview" icon="sliders" kind="chip" style={s.start} onPress={() => j.go('preview')} />
        </View>
        <View style={t.details}>
          <View style={s.inline}><Icon name="clock" size={18} tint={color.muted} />
            <T style={s.muted}>{plan.minutes} min</T></View>
          <View style={s.inline}><Icon name="bell" size={18} tint={color.muted} />
            <T style={[s.muted, s.shrink]}>{count(plan.moves.length, 'movement')}</T></View>
        </View>
      </View>
      <Action icon="play" label={session ? 'Resume workout' : 'Start workout'} testID="primary" onPress={j.begin}
        reason={reason ?? (data.historyLoading ? 'Checking your workout history.'
          : !plan.moves.length ? 'Choose a plan with movements first.' : undefined)} />
      {short && <Action kind="link" icon="short" label={data.sample ? 'Shorten to 5 min' : 'Try a 5 min block'} style={t.shorter}
        reason={reason} onPress={() => j.go('shorten')} />}
      {undo && !session && <>
        <T kind="detail" style={[s.muted, s.centered, s.top8]} accessibilityLiveRegion="polite">Plan updated for today.</T>
        <Action kind="link" icon="short" label="Restore today’s plan" style={t.shorter}
          reason={reason} onPress={undo} />
      </>}
      {next && <Pressable accessibilityRole="button" accessibilityLabel={'Review ' + next.name}
        accessibilityHint={nextDetail + '. Open movement guide'} onPress={() => j.go('guide', { guide: next })}
        style={({ pressed }) => [t.first, pressed && s.pressed]}>
        <Thumbnail guide={next} />
        <View style={[s.fill, s.gap4]}>
          <T kind="small" style={s.accent}>{session ? 'Coming up' : 'First movement'}</T>
          <T kind="label">{next.name}</T>
          <T kind="small" style={s.muted}>{nextDetail}</T>
        </View>
        <Icon name="next" size={18} tint={color.muted} />
      </Pressable>}
    </> : <View style={[s.stack, s.top24]}>
      <T kind="page">Your week starts here.</T>
      <T style={s.muted}>Choose a plan to see your first workout.</T>
      <Action label={data.plans.length ? 'Choose a plan' : 'Set up my week'} testID="primary" reason={reason}
        onPress={() => {
          if (data.sample) j.go('setup');
          else if (!data.plans.length && data.account?.createFirst) data.account.createFirst();
          else j.select('plan');
        }} />
    </View>}
  </Page>;
}
