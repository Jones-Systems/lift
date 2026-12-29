// 7. The month is the home page. Days open inside the calendar, and a workout moves by pointing at another day.
import { useState } from 'react';
import { View } from 'react-native';
import { cuesOf } from '../../../variants/d/moves';
import { longDate, MONTH, say, weekday } from './model';
import { Changed, Ease, Fig, Log, Month, Page, Quiet, StartButton, T, Tabs, useCurrent, useLt2, WorkoutBar } from './ui';

export function Today() {
  const { s, act, look, short, H } = useLt2(), [moving, setMoving] = useState<number | null>(null), day = s.selected, here = day === s.today, e = s.days[day], { title, line } = say(s, day), done = Object.values(s.days).filter((x) => x === 'done').length;
  const pick = (d: number) => { if (moving !== null) { if (d === moving) setMoving(null); else if (!s.days[d] && d >= s.today) { act({ type: 'reschedule', from: moving, to: d }); setMoving(null); } } else act({ type: 'select', day: d }); };
  const under = (
    <Ease on={day} style={{ backgroundColor: look.tint, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12, marginVertical: 6 }}>
      {moving !== null ? <><T r="head">Which day suits you better?</T><T soft>{`Tap any open day from ${weekday(s.today)} on.`}</T><Quiet label="Keep it where it is" onPress={() => setMoving(null)} /></> : <>
        <T r="label" soft>{here ? `Today, ${longDate(day)}` : longDate(day)}</T><T r="title" size={26}>{title}</T><T soft>{line}</T><Changed place="day" />
        {here ? <StartButton style={{ marginTop: 10 }} /> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 22 }}>{e === 'planned' && day >= s.today ? <Quiet testID="lt2-point" label="Move it" onPress={() => setMoving(day)} /> : null}{here ? <Quiet testID="lt2-snack" label="Three-minute snack" onPress={() => act({ type: 'snack' })} /> : <Quiet testID="lt2-back-today" label="Back to today" onPress={() => act({ type: 'home' })} />}</View></>}
    </Ease>);
  return (
    <View style={{ flex: 1, backgroundColor: look.page }}>
      <View style={{ flex: 1 }}><Page pad={18}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 6, paddingTop: short ? 0 : 10, paddingBottom: short ? 4 : 14 }}><T r="hero" size={short ? 30 : 40}>{MONTH.name}</T><T soft>{done ? `${done} workouts recorded` : 'Nothing recorded yet'}</T></View>
        <Month onPick={pick} under={under} cell={short ? 44 : Math.min(58, (H - 540) / 6)} />
      </Page></View>
      <Tabs />
    </View>
  );
}
/** Figure and all the cues side by side, with the log below in its own half. */
export function Workout() {
  const { s, look, short, H, big, W, top } = useLt2(), { m, plan, set } = useCurrent(), cues = cuesOf(m.id), next = plan[s.move + 1];
  return (
    <View style={{ flex: 1, backgroundColor: look.tint }}><Page tone={look.tint} pad={20} foot={undefined}>
      <WorkoutBar /><T r="title" size={short ? 26 : 31}>{m.name}</T><T soft>{`Set ${set} of ${m.sets}${next ? `. Then ${next.name.toLowerCase()}` : ''}`}</T>
      <View style={{ flexDirection: big ? 'column' : 'row', flex: 1, alignItems: 'center', marginTop: 4 }}>
        <Fig ground={look.tint} style={{ width: big ? '100%' : W * 0.46, height: short ? 180 : H * 0.34, marginLeft: -20 }} />
        <View style={{ flex: 1, gap: short ? 8 : 16 }}>{cues.map((c) => <T key={c} r="lede" size={short ? 18 : 20}>{`${c}.`}</T>)}</View>
      </View>
    </Page>
      <View style={{ backgroundColor: look.page, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 6, paddingBottom: top > 40 ? 28 : 8 }}><Log /></View>
    </View>
  );
}
