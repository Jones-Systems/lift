// 2. The week down the side. Seven days stand in a column on the left; the page on the right belongs to the chosen day.
import { View } from 'react-native';
import { isOn, longDate, planFor, say, weekday, weekOf } from './model';
import { Contents, Changed, Cue, DayBody, DayDetail, Ease, Fig, Lengths, Log, Mark, Page, Quiet, SnackLine, StartButton, T, Tabs, Tap, useCurrent, useLt2, WorkoutBar } from './ui';

export function Today() {
  const { s, act, look, top, short, big } = useLt2(), here = s.selected === s.today, { title, line } = say(s), rail = big ? 96 : 78;
  return (
    <View style={{ flex: 1, backgroundColor: look.page }}>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <View style={{ width: rail, backgroundColor: look.sunk, marginTop: top, borderTopRightRadius: 0, paddingTop: 8, paddingBottom: 8 }} accessibilityRole="tablist" accessibilityLabel="This week">
          {weekOf(s.today).map((d) => { const on = d === s.selected; return (
            <Tap key={d} role="tab" on={on} testID={`lt2-day-${d}`} label={`${longDate(d)}${d === s.today ? ', today' : ''}`} onPress={() => act({ type: 'select', day: d })} style={{ flex: on ? 1.35 : 1, alignItems: 'center', backgroundColor: on ? look.page : 'transparent', borderTopLeftRadius: 24, borderBottomLeftRadius: 24, marginLeft: 6 }}>
              <T r="label" soft={!on}>{d === s.today ? 'Today' : weekday(d).slice(0, 3)}</T><T r="head" size={on ? 30 : 22} style={{ fontVariant: ['lining-nums'] }}>{d}</T><Mark day={d} />
            </Tap>); })}
        </View>
        <View style={{ flex: 1 }}>
          <Page pad={20} foot={here ? <StartButton /> : <Quiet testID="lt2-back-today" label="Back to today" onPress={() => act({ type: 'home' })} />}>
            {here ? <Ease on="today" sideways style={{ paddingTop: short ? 4 : 20, flex: 1 }}>
              <T soft>{longDate(s.today)}</T><T r="hero" size={short ? 32 : 38}>{title}</T><T r="lede" style={{ marginTop: 8 }}>{line}</T><Changed place="day" />
              {isOn(s) ? <><View style={{ marginTop: short ? 8 : 22 }}>{planFor(s.minutes).map((m) => <T key={m.id} r="body" style={{ paddingVertical: short ? 1 : 4 }}>{m.name}<T soft>{`   ${m.sets} × ${m.reps}`}</T></T>)}</View>
                <T r="label" soft style={{ marginTop: short ? 10 : 24, marginBottom: 8 }}>Minutes</T><Lengths /><Changed place="length" /></> : null}
              <DayBody style={{ marginTop: 20 }} /><SnackLine style={{ marginTop: 10 }} />
            </Ease> : <Ease on={s.selected} sideways style={{ paddingTop: 20 }}><DayDetail day={s.selected} />{s.days[s.selected] ? <Contents style={{ marginTop: 18 }} /> : null}</Ease>}
          </Page>
        </View>
      </View>
      <Tabs />
    </View>
  );
}
export function Workout() {
  const { s, act, look, top, short, big } = useLt2(), { m, plan, set } = useCurrent();
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: look.page }}>
      <View style={{ width: big ? 124 : 104, backgroundColor: look.sunk, marginTop: top, paddingTop: 8, paddingBottom: 20 }} accessibilityRole="tablist" accessibilityLabel="Movements">
        {plan.map((p, i) => { const on = i === s.move, n = s.log[i].length; return (
          <Tap key={p.id} role="tab" on={on} testID={`lt2-move-${i}`} label={`${p.name}, ${n} of ${p.sets} sets recorded`} onPress={() => act({ type: 'move', index: i })} style={{ flex: 1, paddingLeft: 12, paddingRight: 4, backgroundColor: on ? look.page : 'transparent', borderTopLeftRadius: 24, borderBottomLeftRadius: 24, marginLeft: 6 }}>
            <T r="label" soft={!on}>{p.name}</T>
            <View style={{ flexDirection: 'row', gap: 3, marginTop: 6 }}>{Array.from({ length: p.sets }, (_, k) => <View key={k} style={{ width: 14, height: 4, borderRadius: 2, backgroundColor: k < n ? look.green : '#c4ccc5' }} />)}</View>
          </Tap>); })}
      </View>
      <View style={{ flex: 1 }}><Page pad={20} foot={<Log stack />}>
        <WorkoutBar><T r="small" soft>{`Set ${set} of ${m.sets}`}</T></WorkoutBar><T r="title" size={short ? 27 : 31}>{m.name}</T>
        <Cue style={{ marginTop: 4, minHeight: 88 }} />
        {big ? null : <Fig style={{ flex: 1, minHeight: short ? 90 : 130, marginHorizontal: -20 }} />}
      </Page></View>
    </View>
  );
}
