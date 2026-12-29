// 3. The hours of the day. The workout sits among what is already in the calendar, and moves into any open time.
// New here: open times, read from the day's own appointments.
import { View } from 'react-native';
import { canStart, clock, isOn, isRest, longDate, planFor, say, weight } from './model';
import { Changed, Cue, DayDetail, Ease, Fig, Log, Page, Quiet, SnackLine, StartButton, T, Tabs, Tap, useCurrent, useLt2, Week, WorkoutBar } from './ui';

const EVENTS = [{ at: 9, name: 'Phone call' }, { at: 12.5, name: 'Lunch out' }, { at: 16, name: 'Dentist' }] as const;
const OPEN = [{ at: 10, until: 'free until 12:30' }, { at: 14, until: 'free until 4:00' }, { at: 17.5, until: 'free this evening' }] as const;
/** The movements as one sentence. */
const sentence = (names: string[]) => `${names[0]}${names.length > 2 ? `, ${names.slice(1, -1).map(low).join(', ')}` : ''} and ${low(names[names.length - 1])}.`;
const low = (x: string) => (x.startsWith('Romanian') ? x : x.toLowerCase());
export function Today() {
  const { s, act, look, short, big } = useLt2(), on = isOn(s), { title, line } = say(s), here = OPEN.some((o) => o.at === s.hour) ? s.hour : 10;
  const Time = ({ at }: { at: number }) => <T r="label" soft style={{ width: big ? 104 : 84, paddingTop: 3 }}>{clock(at)}</T>;
  return (
    <View style={{ flex: 1, backgroundColor: look.page }}>
      <View style={{ flex: 1 }}><Page>
        <Week style={{ marginHorizontal: -10 }} />
        {s.selected !== s.today ? <Ease on={s.selected} style={{ paddingTop: 28 }}><DayDetail day={s.selected} /><Quiet label="Back to today" onPress={() => act({ type: 'home' })} /></Ease> : <Ease style={{ flex: 1, paddingTop: short ? 4 : 16 }}>
          <View style={{ flex: 1, justifyContent: 'space-between' }}>
            {OPEN.map((o, i) => { const e = EVENTS[i]; return <View key={o.at}>
              <View style={{ flexDirection: 'row', paddingVertical: short ? 2 : 6 }}><Time at={e.at} /><T soft>{e.name}</T></View>
              {here === o.at ? <View style={{ flexDirection: 'row', paddingVertical: short ? 6 : 16 }}>
                <View style={{ width: big ? 104 : 84 }}><T r="label" size={16} style={{ paddingTop: 7 }}>{on ? clock(o.at) : 'Today'}</T></View>
                <View style={{ flex: 1 }}><T r="title" size={short ? 26 : 31}>{title}</T><T soft style={{ marginTop: 2 }}>{line}</T>{short ? null : <T style={{ marginTop: 8 }}>{isRest(s) ? 'If you feel like moving, there are calf raises, reverse lunges and push-ups. No equipment.' : sentence(planFor(s.minutes).map((m) => m.name))}</T>}<StartButton style={{ marginTop: 14 }} /><Changed place="time" /><Changed place="day" /></View>
              </View> : on && canStart(s) ? <Tap testID={`lt2-open-${o.at}`} label={`Move the workout to ${clock(o.at)}, ${o.until}`} onPress={() => act({ type: 'hour', hour: o.at })} style={{ minHeight: 48 }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline' }}><Time at={o.at} /><T green r="strong" style={{ flex: 1 }}>{`Move it here`}<T soft>{`, ${o.until}`}</T></T></View></Tap> : <View style={{ height: 14 }} />}
            </View>; })}
          </View>
          <SnackLine style={{ marginTop: 6 }} />
        </Ease>}
      </Page></View>
      <Tabs />
    </View>
  );
}
export function Workout() {
  const { s, look, short, big, H } = useLt2(), { plan, m, set } = useCurrent(), last = s.log[s.move].at(-1), following = set < m.sets ? `Set ${set + 1}` : plan[s.move + 1]?.name ?? 'The end';
  const Row = ({ when, children }: { when: string; children: string }) => <View style={{ flexDirection: 'row', minHeight: 40, alignItems: 'center' }}><T r="label" soft style={{ width: big ? 104 : 84 }}>{when}</T><T soft style={{ flex: 1 }}>{children}</T></View>;
  return (
    <Page foot={<Log />}>
      <WorkoutBar><T r="small" soft>{longDate(s.today)}</T></WorkoutBar>
      <Row when="Before">{last ? `Set ${set - 1}, ${last.reps} at ${weight(last.kg, m.each)}` : s.move ? plan[s.move - 1].name : 'A few easy minutes to warm up'}</Row>
      <View style={{ flexDirection: 'row', paddingVertical: short ? 4 : 14, flex: 1 }}>
        <T r="strong" style={{ width: big ? 104 : 84, paddingTop: 7 }}>Now</T>
        <View style={{ flex: 1 }}><T r="title" size={short ? 27 : 31}>{m.name}</T><T r="lede" soft>{`Set ${set} of ${m.sets}`}</T><Cue style={{ marginTop: 6, minHeight: 92 }} />
          {short || big ? null : <Fig style={{ height: Math.max(120, H * 0.19), marginLeft: -84, marginRight: -24 }} ground={look.page} />}</View>
      </View>
      <Row when="After">{following}</Row>
    </Page>
  );
}
