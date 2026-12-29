// 4. The set board. Every movement and every set is on one screen, sets running sideways. Starting does not change the page:
// the same rows come alive and the log takes the place of the Start button.
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { liftOf } from './data';
import { useDay } from './day';
import { Arrive, Btn, DayLine, k, lastText, Link, LogPad, Notice, Num, Page, Plates, RestLine, Sets, T, Thumb, useApp, Week, work, WorkHead } from './kit';
import { useLook } from './look';
import { Lengths, SnackRow } from './parts';

function Board() {
  const { s, act, low, big } = useApp(), look = useLook(), live = s.phase === 'work';
  return (
    <View style={v.board}>{s.plan.map((e, i) => { const l = liftOf(e.id), on = live && i === s.move; return (
      <Arrive id={e.id} key={i} from="right"><Pressable testID={`go-${i}`} accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={`${l.name}, ${work(e)}`} onPress={() => act(live ? { type: 'goto', move: i } : { type: 'swap', index: i })} disabled={!live && s.startedAt !== null}
        style={({ pressed }) => [v.row, { paddingVertical: low ? 2 : 8 }, on && { backgroundColor: look.id === 'type' ? look.tile : look.panel, borderRadius: look.radius }, pressed && k.pressed]}>
        <Thumb id={e.id} size={on ? 76 : low ? 40 : look.id === 'type' ? 68 : 54} tone={look.id === 'type' ? 'transparent' : undefined} />
        <View style={k.grow}>
          <View style={big ? null : k.between}><T role={look.id === 'type' ? 'sectionTitle' : 'bodyStrong'} style={[k.shrink, look.id === 'type' && v.name]}>{l.name}</T><T role="meta" c="soft" style={look.number}>{l.kg ? `${l.kg} kg` : 'Bodyweight'}</T></View>
          <Sets move={i} style={k.gap4} />
          {on ? <View style={v.guide}><T role="bodyStrong" c="strong">{l.cues[0]}</T><T c="soft">{`${l.cues[1]}. ${l.cues[2]}.`}</T></View> : null}
        </View>
      </Pressable></Arrive>
    ); })}</View>
  );
}
export function BoardToday() {
  const { s, big, act } = useApp(), look = useLook(), day = useDay(), list = day.mode === 'ready' || day.mode === 'going';
  return (
    <Page testID="today" foot={<View style={v.foot}><Notice place={['plan', 'week', 'snack']} />{day.mode === 'ready' ? <Lengths /> : null}<View style={v.go}><Btn label={day.mode === 'ready' ? `Start, ${s.minutes} min` : day.main.label} onPress={day.mode === 'ready' ? () => act({ type: 'start', now: Date.now() }) : day.main.go} style={k.grow} testID="start" />{day.side ? <Btn kind="soft" label={day.side.label} onPress={day.side.go} testID="change" /> : null}</View></View>}>
      <Week /><DayLine />
      <View style={[k.gutter, v.head]}><T role={look.id === 'type' ? 'pageTitle' : 'sectionTitle'} accessibilityRole="header" style={k.shrink}>{day.title}</T>{list ? <Num size={look.id === 'type' ? 44 : 26} unit={day.mode === 'going' ? `of ${day.sets} sets` : 'sets'}>{day.mode === 'going' ? day.logged : day.sets}</Num> : null}</View>
      {day.line ? <T c="soft" style={k.gutter}>{day.line}</T> : null}
      {list ? <Board /> : <View style={[k.gutter, v.rest]}><T role="bodyStrong" c="soft">Bodyweight, starts at once</T><SnackRow />{s.first ? null : <View style={[v.last, { backgroundColor: look.tile }]}><T role="bodyStrong">Last time</T>{s.plan.map((e) => <View key={e.id} style={k.between}><T role="body" c="soft">{liftOf(e.id).name}</T><T role="bodyStrong" style={look.number}>{lastText(e.id).replace('Last ', '')}</T></View>)}</View>}</View>}
      {list && !big && day.mode === 'ready' ? <Link label="Only a few minutes?" c="ink" onPress={() => act({ type: 'sheet', sheet: 'snacks' })} testID="short" /> : null}
    </Page>
  );
}
export function BoardWork() {
  const { s } = useApp(), look = useLook(), l = liftOf(s.plan[s.move].id);
  return (
    <View style={[k.fill, { backgroundColor: look.page }]} testID="work">
      <WorkHead><Num size={20} unit="sets">{`${s.log.length}/${s.plan.reduce((n, e) => n + e.sets, 0)}`}</Num></WorkHead>
      <ScrollView style={k.grow} showsVerticalScrollIndicator={false}><Board /></ScrollView>
      <View style={[v.dock, { backgroundColor: look.panel }, look.card]}><View style={v.plates}>{l.bar ? <Plates kg={s.kg} bar /> : <T role="meta" c="soft">{s.kg ? 'One in each hand' : 'Bodyweight'}</T>}</View><RestLine /><LogPad style={v.flat} /></View>
    </View>
  );
}
const v = StyleSheet.create({
  name: { fontSize: 22, lineHeight: 26 },
  board: { paddingHorizontal: 8, paddingTop: 4 }, row: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingHorizontal: 12 }, guide: { paddingTop: 8, gap: 1 }, head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8 }, foot: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 6, gap: 10 }, go: { flexDirection: 'row', gap: 10 }, rest: { gap: 12, paddingTop: 16 }, last: { borderRadius: 24, padding: 18, gap: 8, marginTop: 8 },
  dock: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 10 }, plates: { minHeight: 42, justifyContent: 'center', paddingHorizontal: 20 }, flat: { backgroundColor: 'transparent', paddingTop: 0 },
});
