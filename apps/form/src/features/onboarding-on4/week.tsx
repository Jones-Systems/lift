// The week: which days, which are harder, and when to be reminded. Form suggests; the person's own choice always wins.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SystemAlert } from './alerts';
import { Dial } from './dial';
import { FACTS } from './facts';
import { clock, DAY_KEYS, DAY_NAMES, listWords, MINUTE_CHOICES, sortedDays, toggle, type Answers, type DayKey, type DayTweak } from './model';
import { restIdea, weekFor, weekWhy, type WeekDay } from './plan';
import { Portal, type Q } from './questions';
import { color, round, see, size, sp } from './tokens';
import { Ask, Button, Chip, Effect, FactLine, Segments, Sheet, Switch, Tap, Txt, useUi } from './ui';

export const DAY_RANGE = { min: 0, max: 1435, mark: 15, major: 4, snap: 5, loops: true } as const;
/** A time of day on the same slider as weight: one mark is a quarter of an hour, and it stops every five minutes. */
export function TimeDial({ id, name, value, onChange }: { id: string; name: string; value: number; onChange: (time: number) => void }) {
  return <View style={s.gap8}><Txt role="number" align="center" testID={`on4-${id}-value`}>{clock(value)}</Txt><Dial id={id} name={name} spoken={clock(value)} value={value} start={value} {...DAY_RANGE} less="5 minutes earlier" more="5 minutes later" onChange={onChange} /></View>;
}

/** Seven columns: a tall bar for a harder day, a short one for a lighter day, nothing for rest. Words say the same. */
export function WeekBars({ a, onDay, testID }: { a: Answers; onDay?: (day: DayKey) => void; testID: string }) {
  const ui = useUi(), week = weekFor(a), of = (d: DayKey) => week.find((x) => x.day === d), words = (x?: WeekDay) => (x ? (x.effort === 'harder' ? 'Harder' : 'Lighter') : 'Rest');
  if (ui.large) return <View style={s.gap6}>{DAY_KEYS.map((d) => { const x = of(d); const row = <><Txt role="strong" tone={x ? (onDay ? 'white' : 'ink') : 'ink'} style={s.fill}>{DAY_NAMES[d]}</Txt><Txt role="small" tone={x && onDay ? 'white' : 'soft'}>{words(x)}</Txt></>; return onDay ? <Tap key={d} role="checkbox" on={!!x} label={`${DAY_NAMES[d]}, ${words(x)}`} onPress={() => onDay(d)} testID={`${testID}-${d}`} style={[s.dayRow, x && s.dayOn]}>{row}</Tap> : <View key={d} style={s.dayRow}>{row}</View>; })}</View>;
  return (
    <View style={s.week}>{DAY_KEYS.map((d) => { const x = of(d); const col = (
      <>
        <View style={s.barBox}>{x ? <View style={[s.bar, x.effort === 'harder' ? s.barHard : s.barLight]} /> : <View style={s.barRest} />}</View>
        <View style={[s.dayDot, x && s.dayOn]}><Txt role="smallStrong" tone={x ? 'white' : 'ink'}>{DAY_NAMES[d].slice(0, 2)}</Txt></View>
        <Txt role="tiny" tone="soft">{words(x)}</Txt>
      </>); return onDay ? <Tap key={d} role="checkbox" on={!!x} label={`${DAY_NAMES[d]}, ${words(x)}`} onPress={() => onDay(d)} testID={`${testID}-${d}`} style={s.dayCol}>{col}</Tap> : <View key={d} style={s.dayCol} accessible accessibilityLabel={`${DAY_NAMES[d]}, ${words(x)}`}>{col}</View>; })}</View>
  );
}

export function DaysQ({ a, set }: Q) {
  const [edit, setEdit] = useState<DayKey | null>(null), week = weekFor(a), idea = restIdea(a), tweak = (day: DayKey, patch: DayTweak) => set({ tweaks: { ...a.tweaks, [day]: { ...a.tweaks[day], ...patch } } });
  const pick = (d: DayKey) => { const days = sortedDays(toggle(a.days, d)), { [d]: _, ...rest } = a.tweaks; set({ days, tweaks: days.includes(d) ? a.tweaks : rest }); };
  const open = week.find((x) => x.day === edit);
  return (
    <>
      <WeekBars a={a} onDay={pick} testID="on4-day" />
      <Effect testID="on4-week-why" title={week.length ? 'Why these are harder or lighter' : 'Rest counts too'}><View style={s.gap6}>{week.length ? <Txt>{weekWhy(a)}</Txt> : null}<Txt role={week.length ? 'small' : 'body'}>{week.length > 5 ? 'We’d keep at least two days a week for rest. That’s when your muscles repair and get stronger.' : 'Two or more rest days a week is what we suggest. That’s when your muscles repair and get stronger.'}</Txt>{idea ? <Button kind="soft" label={`Rest on ${listWords(idea.map((d) => DAY_NAMES[d]))}`} onPress={() => set({ days: a.days.filter((d) => !idea.includes(d)) })} testID="on4-rest-idea" style={s.onTint} /> : null}</View></Effect>
      <View style={s.gap8}><Txt role="heading" accessibilityRole="header">How long on a harder day?</Txt><Segments label="Minutes" items={MINUTE_CHOICES.map((m) => ({ id: m, title: `${m} min` }))} value={a.minutes} onChange={(minutes) => set({ minutes })} testID="on4-minutes" /></View>
      {week.length ? (
        <View style={s.gap4}>
          <Txt role="heading" accessibilityRole="header">Your days</Txt><Txt role="small" tone="soft">Fine as they are. Tap a day if you’d like to change it.</Txt>
          {week.map((x, i) => <Tap key={x.day} label={`${DAY_NAMES[x.day]}, ${x.effort}, ${x.minutes} minutes, ${clock(x.time)}. Change`} onPress={() => setEdit(x.day)} testID={`on4-edit-${x.day}`} style={[s.line, i > 0 && s.rule]}><View style={s.fill}><Txt role="strong">{DAY_NAMES[x.day]}</Txt><Txt role="small" tone="soft">{`${x.effort === 'harder' ? 'Harder' : 'Lighter'}, ${x.minutes} min, ${clock(x.time)}`}</Txt></View><Txt role="smallStrong" tone="accent">Change</Txt></Tap>)}
        </View>
      ) : null}
      <FactLine fact={FACTS.twoDays} />
      {open ? (
        <Portal><Sheet title={DAY_NAMES[open.day]} testID="on4-day-sheet" onClose={() => setEdit(null)} actions={<Button label="Done" onPress={() => setEdit(null)} testID="on4-day-done" />}>
          <Segments label="Effort" items={[{ id: 'harder', title: 'Harder' }, { id: 'lighter', title: 'Lighter' }]} value={open.effort} onChange={(effort) => tweak(open.day, { effort })} testID="on4-effort" />
          <Txt role="small" tone="soft">{open.own ? weekWhy(a) : 'This is our suggestion. Yours always wins.'}</Txt>
          <Txt role="strong">When do you usually start?</Txt>
          <TimeDial id="day-time" name="start time" value={open.time} onChange={(time) => tweak(open.day, { time })} />
          {week.length > 1 ? <Button kind="quiet" label={`Use ${clock(open.time)} for every day`} onPress={() => set({ time: open.time, tweaks: Object.fromEntries(Object.entries(a.tweaks).map(([d, t]) => [d, { effort: t?.effort }])) })} testID="on4-time-all" /> : null}
        </Sheet></Portal>
      ) : null}
    </>
  );
}

/* ---------------- reminders ---------------- */

/** Half an hour before the usual start, until another time is chosen. */
export const remindTime = (a: Answers, day?: DayKey): number => (day !== undefined ? a.remindEach[day] : undefined) ?? a.remindAt ?? ((day !== undefined ? a.tweaks[day]?.time ?? a.time : a.time) - 30 + 1440) % 1440;
/** Days whose reminder would come after the workout was due to start. */
export const lateDays = (a: Answers): DayKey[] => weekFor(a).filter((x) => remindDays(a).includes(x.day) && remindTime(a, x.day) > x.time).map((x) => x.day);
export const remindDays = (a: Answers): readonly DayKey[] => a.remindDays ?? a.days;
export function RemindQ({ a, set, asking, setAsking }: Q & { asking: boolean; setAsking: (on: boolean) => void }) {
  const ui = useUi(), [edit, setEdit] = useState<DayKey | null>(null), on = a.remind === 'on', days = remindDays(a), at = remindTime(a), first = weekFor(a).find((x) => days.includes(x.day)) ?? weekFor(a)[0], own = days.filter((d) => remindTime(a, d) !== at), late = lateDays(a);
  return (
    <>
      <View style={s.switchRow}><View style={s.fill}><Txt role="strong">Remind me to work out</Txt><Txt role="small" tone="soft">{on ? 'On. Turn it off here or in Settings, any time.' : 'Off'}</Txt></View><Switch on={on} label="Remind me to work out" onPress={() => (on ? set({ remind: 'off' }) : setAsking(true))} testID="on4-remind-switch" /></View>
      {a.remind === 'refused' ? <View style={s.refused} testID="on4-remind-refused"><Txt role="strong">Your phone isn’t letting Form send reminders.</Txt><Txt role="small">That’s fine: your plan works without them. To allow them later, open your phone’s Settings, then Form, then Notifications.</Txt></View> : null}
      {on ? (
        <>
          <View style={s.gap8}><Txt role="heading" accessibilityRole="header">What time?</Txt><TimeDial id="remind" name="reminder time" value={at} onChange={(remindAt) => set({ remindAt })} /><Txt role="small" tone="soft" align="center">{a.remindAt === null ? `30 minutes before you usually start. Slide to any time.` : 'Slide to any time, day or night.'}</Txt></View>
          <View style={s.gap8}><Txt role="heading" accessibilityRole="header">Which days?</Txt><View style={ui.large ? s.chips : s.seven}>{DAY_KEYS.map((d) => <Chip key={d} style={ui.large ? null : s.seventh} label={DAY_NAMES[d].slice(0, ui.large ? 3 : 2)} spoken={DAY_NAMES[d]} on={days.includes(d)} onPress={() => set({ remindDays: sortedDays(toggle(days, d)) })} testID={`on4-remind-${d}`} />)}</View></View>
          <View style={s.gap4}>
            <Ask label={own.length ? 'Your different times' : 'Want a different time on some days?'} onPress={() => setEdit(edit ? null : own[0] ?? days[0] ?? null)} testID="on4-remind-each" />
            {edit || own.length ? <View style={s.chips}>{days.map((d) => <Chip key={d} one label={`${DAY_NAMES[d].slice(0, 3)} ${clock(remindTime(a, d))}`} on={edit === d} onPress={() => setEdit(edit === d ? null : d)} testID={`on4-remind-each-${d}`} />)}</View> : null}
            {edit && days.includes(edit) ? <View style={s.gap8}><Txt role="strong" align="center">{DAY_NAMES[edit]}</Txt><TimeDial id="remind-day" name={`${DAY_NAMES[edit]} reminder time`} value={remindTime(a, edit)} onChange={(x) => set({ remindEach: { ...a.remindEach, [edit]: x } })} /></View> : null}
          </View>
          {late.length ? <View style={s.refused} testID="on4-remind-late"><Txt role="small">{`On ${listWords(late.map((d) => DAY_NAMES[d]))} this comes after your usual start. That’s fine if you meant it.`}</Txt></View> : null}
          {days.length ? <View style={s.gap6}><Txt role="smallStrong" tone="soft">What you’ll see</Txt><View style={s.nudge} accessible testID="on4-nudge"><View style={s.app}><Txt role="smallStrong" tone="white">F</Txt></View><View style={s.fill}><View style={s.nudgeHead}><Txt role="smallStrong">Form</Txt><Txt role="tiny" tone="soft">{`${DAY_NAMES[first?.day ?? days[0]].slice(0, 3)} ${clock(remindTime(a, first?.day ?? days[0]))}`}</Txt></View><Txt role="small">{`${a.name ? `${a.name}, your` : 'Your'} ${first?.effort ?? 'lighter'} workout is at ${clock(first?.time ?? a.time)}. About ${first?.minutes ?? a.minutes} minutes. Not today? Move it with one tap.`}</Txt></View></View></View> : <Txt role="small" tone="warn">Choose at least one day, or turn reminders off.</Txt>}
        </>
      ) : a.remind === 'off' ? <Effect title="If you turn it on">You choose the time and the days. Your phone will ask whether Form may send notifications. One reminder a day at most, and none on rest days.</Effect> : null}
      {asking ? <Portal><SystemAlert testID="on4-notify" title="“Form” Would Like to Send You Notifications" body="Notifications may include alerts, sounds, and icon badges. These can be configured in Settings." no="Don’t Allow" yes="Allow" onNo={() => { setAsking(false); set({ remind: 'refused' }); }} onYes={() => { setAsking(false); set({ remind: 'on' }); }} /></Portal> : null}
    </>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, gap4: { gap: sp.s4 }, gap6: { gap: sp.s6 }, gap8: { gap: sp.s8 }, onTint: { backgroundColor: color.card },
  week: { flexDirection: 'row', justifyContent: 'space-between' }, dayCol: { flex: 1, alignItems: 'center', gap: sp.s6 }, barBox: { height: size.week, justifyContent: 'flex-end' }, bar: { width: sp.s24, borderRadius: round.s / 2, backgroundColor: color.accent }, barHard: { height: size.week - sp.s8 }, barLight: { height: size.week / 2.4, opacity: see.half }, barRest: { width: sp.s24, height: size.edge, backgroundColor: color.line },
  dayDot: { width: size.day, height: size.day, borderRadius: round.full, borderWidth: size.edge, borderColor: color.line, backgroundColor: color.card, alignItems: 'center', justifyContent: 'center' }, dayOn: { backgroundColor: color.accent, borderColor: color.accent }, dayRow: { minHeight: size.target, borderRadius: round.s, borderWidth: size.edge, borderColor: color.line, backgroundColor: color.card, paddingHorizontal: sp.s16, paddingVertical: sp.s8, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp.s8 },
  line: { minHeight: size.option, flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingVertical: sp.s8 }, rule: { borderTopWidth: size.line, borderTopColor: color.line }, switchRow: { flexDirection: 'row', alignItems: 'center', gap: sp.s16, borderRadius: round.m, borderWidth: size.edge, borderColor: color.line, backgroundColor: color.card, padding: sp.s16 }, seven: { flexDirection: 'row', gap: sp.s4 }, seventh: { flex: 1, paddingHorizontal: 0 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 },
  refused: { borderRadius: round.m, backgroundColor: color.warnTint, padding: sp.s16, gap: sp.s6 }, nudge: { flexDirection: 'row', gap: sp.s12, borderRadius: round.l, backgroundColor: color.sunk, padding: sp.s12 }, app: { width: size.ruler, height: size.ruler, borderRadius: round.s, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' }, nudgeHead: { flexDirection: 'row', justifyContent: 'space-between' },
});
