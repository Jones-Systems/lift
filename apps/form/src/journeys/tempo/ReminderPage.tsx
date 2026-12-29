import React, { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { Journey } from '../model';
import { count } from '../progress/records';
import { Icon } from './Icon';
import { Arrive, Squeeze } from './motion';
import { useScreenName } from './report';
import { r, snackShape } from './snack.tokens';
import { moveName, whole, type Reminders } from './SnackModel';
import { chosen, Quiet, Switch, useLanding } from './SnackParts';
import { clockOf, dayName, daysText, restored, timesText, useNextReminder, whenText } from './ReminderWhen';
import { useExtras } from './store';
import { color, s } from './tokens';
import { Action, CircleButton, Page, T, useLayout } from './ui';

const lowest = 6 * 60, highest = 21 * 60, hour = 60, apart = 2 * hour;

/** What arrives, drawn small: the same words the phone would show. */
export function Message({ moves }: { moves: string }) {
  return <View style={[s.card, r.message]} accessible>
    <View style={r.mark}><Icon name="mark" size={18} tint={color.surface} /></View>
    <View style={r.messageText}>
      <T kind="label">Do you have 5 minutes?</T>
      <T kind="detail">We can do {moves}.</T>
    </View>
  </View>;
}

function Hour({ label, value, change, min, max }: { label: string; value: number; change(minute: number): void; min: number; max: number }) {
  const key = (by: -1 | 1) => {
    const off = by < 0 ? value - hour < min : value + hour > max;
    return <Squeeze accessibilityRole="button" accessibilityLabel={`${label} ${by < 0 ? 'earlier' : 'later'}`} accessibilityState={{ disabled: off }} aria-disabled={off}
      onPress={() => { if (!off) change(value + by * hour); }} style={[r.hourKey, off && s.pressed]}><Icon name={by < 0 ? 'minus' : 'plus'} size={20} tint={color.action} /></Squeeze>;
  };
  return <View style={r.hour}>
    {key(-1)}
    <View style={r.hourText} accessible accessibilityLiveRegion="polite"><T kind="small" style={s.muted}>{label}</T><T kind="action">{clockOf(value)}</T></View>
    {key(1)}
  </View>;
}
function Part({ title, children }: { title: string; children: ReactNode }) {
  return <View style={r.part}><T kind="sub" accessibilityRole="header">{title}</T>{children}</View>;
}

/** Off until someone turns it on, and as easy to turn off as it was to turn on. */
export function ReminderPage({ j, back, example }: { j: Journey; back(): void; example(): void }) {
  const { reminders: rules, remind } = useExtras();
  useScreenName('reminders', 1);
  const { today, next, plan } = useNextReminder(j);
  const { width } = useLayout(), narrow = width < snackShape.narrow;
  const [undo, keep] = useState<{ text: string; before: Reminders } | null>(null);
  const set = (patch: Partial<Reminders>) => { keep(null); remind(patch); };
  const moves = plan.moves.slice(0, 2).map(id => whole(moveName(id)).toLowerCase()).join(' and ');
  useLanding(rules.state === 'on');
  const on = rules.state === 'on', held = rules.paused === today;
  const turnOff = () => { keep({ text: 'Reminders are off. We won’t ask again.', before: rules }); remind({ state: 'off', later: undefined, paused: undefined }); };
  const notYet = <T kind="detail" style={[s.muted, r.note]}>This preview of Form shows how reminders work. It doesn’t send real ones yet.</T>;
  const head = <>
    <View style={s.header}><CircleButton icon="back" label="Back" onPress={back} /></View>
    <T kind="page" testID="heading" accessibilityRole="header">Five-minute reminders</T>
  </>;
  const change = undo && <Arrive from="below" style={r.undo}>
    <T kind="label" accessibilityLiveRegion="polite" style={s.shrink}>{undo.text}</T>
    <Quiet label="Undo" icon="replay" onPress={() => { remind(restored(undo.before)); keep(null); }} />
  </Arrive>;

  if (!on) return <Page key="off" id="tempo-reminders" footer={<View style={r.choice}>
    <Action testID="primary" label="Turn on reminders" onPress={() => set({ state: 'on', paused: undefined, later: undefined })} />
    <Action kind="secondary" label="No thanks" onPress={() => { remind({ state: 'declined' }); back(); }} />
  </View>}>
    {head}
    {change}
    <T style={s.muted}>A short nudge on busy days, only if you want one. They are off right now.</T>
    <Arrive from="below" style={s.top20}><Message moves={moves} /></Arrive>
    <View style={r.facts}>
      {([['What you get', 'One short message with a five-minute idea. Start it, put it off, or skip the day.'],
        ['How often', `${rules.perDay === 1 ? 'Once' : rules.perDay === 2 ? 'Twice' : 'Three times'} a day, ${daysText(rules.days)}, around ${timesText(rules)}.${rules.skipWorkouts ? ' Not on workout days.' : ''}`],
        ['Changing your mind', 'Pick other times whenever you like, or turn them off from any reminder.']] as const).map(([title, text], i) =>
        <Arrive key={title} index={i} style={r.fact}><T kind="label">{title}</T><T style={s.muted}>{text}</T></Arrive>)}
    </View>
    <Quiet label="See an example" style={r.flushLeft} onPress={example} />
    {notYet}
  </Page>;

  return <Page key="on" id="tempo-reminders">
    {head}
    {change}
    <View style={r.status} accessibilityLiveRegion="polite">
      <T kind="small" style={s.muted}>{held ? 'Paused for today' : 'On'}</T>
      <T kind="title">{next ? `Next, ${whenText(next, today)}` : 'No day fits these choices'}</T>
      <T kind="detail" style={s.muted}>{next ? `“Do you have 5 minutes? We can do ${moves}.”` : 'Add a day, or allow workout days.'}</T>
      <View style={r.statusKeys}>
        <Action kind="chip" label={held ? 'Resume today' : 'Pause for today'} icon={held ? 'play' : 'pause'} onPress={() => set(held ? { paused: undefined } : { paused: today, later: undefined })} />
        <Action kind="chip" label="See an example" onPress={example} />
      </View>
    </View>
    <Part title="How many a day">
      <View style={r.row}>{([1, 2, 3] as const).map(n => <Squeeze key={n} accessibilityRole="button" accessibilityLabel={n === 1 ? 'One a day' : `${n} a day`} {...chosen(rules.perDay === n)}
        onPress={() => set({ perDay: n })} style={[r.many, rules.perDay === n && r.on]}><T kind="value" style={rules.perDay === n && s.white}>{n}</T></Squeeze>)}</View>
      <T kind="detail" style={s.muted}>Around {timesText(rules)}</T>
    </Part>
    <Part title="Between">
      <View style={r.hours}>
        <Hour label="From" value={rules.from} min={lowest} max={rules.to - apart} change={from => set({ from })} />
        <Hour label="Until" value={rules.to} min={rules.from + apart} max={highest} change={to => set({ to })} />
      </View>
    </Part>
    <Part title="Days">
      <View style={r.days}>{[1, 2, 3, 4, 5, 6, 7].map(day => {
        const picked = rules.days.includes(day);
        return <Squeeze key={day} accessibilityRole="checkbox" accessibilityLabel={dayName(day)} accessibilityState={{ checked: picked }} aria-checked={picked}
          onPress={() => { if (!picked || rules.days.length > 1) set({ days: picked ? rules.days.filter(item => item !== day) : [...rules.days, day].sort() }); }}
          style={[r.day, narrow && r.dayWide]}><View style={[r.dayFace, picked && r.on]}>
            <T kind="label" maxFontSizeMultiplier={1.2} style={picked ? s.white : s.muted}>{dayName(day, narrow ? 'short' : 'narrow')}</T>
          </View></Squeeze>;
      })}</View>
      <Switch label="Skip days with a workout" value={rules.skipWorkouts} onChange={skipWorkouts => set({ skipWorkouts })} kind="body" />
      <Switch label="Only snacks without equipment" value={rules.bare} onChange={bare => set({ bare })} kind="body" />
    </Part>
    <Action kind="secondary" label="Turn off reminders" style={s.top24} onPress={turnOff} />
    {notYet}
  </Page>;
}
export const perDayText = (rules: Reminders) => rules.state === 'on' ? `On · ${count(rules.perDay, 'reminder')} a day, ${daysText(rules.days)}` : 'Off';
