// 3. Calendar first. The month is the screen; the day you tap opens under it. Moving a workout is tapping the day it goes to.
import { Pressable, StyleSheet, View } from 'react-native';
import { dayName, liftOf, TODAY } from './data';
import { useDay } from './day';
import { Arrive, Btn, Credit, Fig, H, k, lastText, LogPad, Notice, Num, Page, Plates, RestLine, Sets, T, Thumb, useApp, WorkHead } from './kit';
import { useLook } from './look';
import { Month, MonthKey, SnackRow } from './parts';

export function MonthToday() {
  const { s, act, low, big } = useApp(), look = useLook(), day = useDay(), d = s.picked, kind = s.days[d], here = d === TODAY, can = d > TODAY && kind !== 'planned' && s.days[TODAY] === 'planned' && s.startedAt === null, done = Object.values(s.days).filter((x) => x === 'done').length, plan = Object.values(s.days).filter((x) => x === 'planned').length;
  return (
    <Page testID="today" scroll={low || big}>
      <View style={v.head}><H>October</H><View style={k.row}><Num size={22} unit="done">{done}</Num><Num size={22} unit="to come">{plan}</Num></View></View>
      <View style={v.month}><Month picked={d} onPick={(date) => act({ type: 'pick', date })} cell={low ? 44 : 48} /></View>
      {low ? null : <View style={v.key}><MonthKey /></View>}
      <View style={[v.pane, { backgroundColor: look.panel }, look.card, k.grow]}>
        <Notice place={['week', 'plan', 'snack']} />
        <Arrive id={d} from="right" style={v.in}>
          <View style={k.between}><View style={k.shrink}><T role="bodyStrong" c="soft">{here ? `Today, ${dayName(d)}` : dayName(d)}</T><H>{here ? day.title : kind === 'done' || kind === 'planned' ? 'Full-body strength' : kind === 'missed' ? 'Not recorded' : kind === 'open' ? 'Open' : 'Rest day'}</H></View>
            {(here && day.mode === 'ready') || (!here && kind === 'planned') ? <Num size={40} unit="min">{here ? s.minutes : 35}</Num> : here && day.mode === 'going' ? <Num size={40} unit={`of ${day.sets} sets`}>{day.logged}</Num> : kind === 'done' ? <Num size={40} unit="sets">{here ? s.log.length || day.sets : 12}</Num> : null}</View>
          {here && day.line ? <T c="soft">{day.line}</T> : null}
          {(here ? day.mode === 'ready' || day.mode === 'going' : kind === 'planned' || kind === 'done') ? <View style={v.thumbs}>{s.plan.map((e) => <View key={e.id} style={v.thumb}><Thumb id={e.id} size={low ? 44 : 54} /><T role="meta" cap={1.2} c="soft" style={look.number}>{here && day.mode === 'going' ? `${s.log.filter((q) => q.move === e.id).length} of ${e.sets}` : `${e.sets} × ${liftOf(e.id).reps}`}</T></View>)}</View> : null}
          {here ? <View style={v.go}><Btn label={day.main.label} onPress={day.main.go} style={k.grow} testID="start" />{day.side ? <Btn kind="soft" label={day.side.label} onPress={day.side.go} testID="change" /> : null}</View>
            : <View style={v.go}>{can ? <Btn label={`Move today to ${dayName(d)}`} onPress={() => act({ type: 'move-to', date: d })} style={k.grow} testID="move-here" /> : kind === 'missed' ? <Btn kind="soft" label="Mark as rest" onPress={() => act({ type: 'let-go', date: d })} style={k.grow} testID="let-go" /> : kind === 'done' ? <Btn kind="soft" label="See sets" onPress={() => act({ type: 'sheet', sheet: 'record' })} style={k.grow} testID="see-sets" /> : <T c="soft" style={k.grow}>{kind === 'planned' ? 'Planned' : kind === 'open' ? (d < TODAY ? 'Nothing recorded' : 'Open') : 'Nothing planned'}</T>}<Btn kind="soft" label="Today" onPress={() => act({ type: 'pick', date: TODAY })} testID="back-today" /></View>}
        </Arrive>
        {here && !low && day.mode !== 'going' ? <View style={v.short}><T role="bodyStrong" c="soft">Or something short</T><SnackRow /></View> : null}
      </View>
    </Page>
  );
}
/** Two halves side by side: the person on the left, what to think about on the right. The movements run along the bottom of them. */
export function SplitWork() {
  const { s, act, low, big } = useApp(), look = useLook(), l = liftOf(s.plan[s.move].id);
  return (
    <View style={[k.fill, { backgroundColor: look.page }]} testID="work">
      <WorkHead />
      <View style={[k.grow, v.split]}>
        {big ? null : <View style={[v.half, { backgroundColor: look.stage, borderRadius: look.radius }]}><Fig move={l.id} play={s.pausedAt === null} bare={!l.kg} zoom={0.78} testID="figure" /></View>}
        <View style={[k.grow, v.words]}>
          <H>{l.name}</H>{l.cues.map((c, i) => <T key={c} role={i ? 'body' : 'bodyStrong'}>{c}</T>)}
          <Plates kg={s.kg} bar={l.bar} style={v.plates} />{low || big ? null : <T role="meta" c="soft">{s.first ? '' : lastText(l.id)}</T>}
        </View>
      </View>
      <View style={v.strip}>{s.plan.map((e, i) => <Pressable key={i} testID={`go-${i}`} accessibilityRole="button" accessibilityState={{ selected: i === s.move }} accessibilityLabel={liftOf(e.id).name} onPress={() => act({ type: 'goto', move: i })} style={({ pressed }) => [v.pick, i === s.move && { backgroundColor: look.panel }, pressed && k.pressed]}><Thumb id={e.id} size={low ? 38 : 48} tone="transparent" /><T role="caption" cap={1.2} c="soft" style={look.number}>{`${s.log.filter((q) => q.move === e.id).length}/${e.sets}`}</T></Pressable>)}</View>
      <Sets move={s.move} style={k.gutter} /><RestLine /><LogPad />{low ? null : <Credit style={{ backgroundColor: look.panel, paddingTop: 0 }} />}
    </View>
  );
}
const v = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, minHeight: 44 }, month: { paddingHorizontal: 12 }, key: { paddingHorizontal: 24, paddingTop: 6 }, pane: { marginTop: 12, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, gap: 10 }, in: { gap: 12 },
  thumbs: { flexDirection: 'row', justifyContent: 'space-between' }, thumb: { alignItems: 'center', gap: 3 }, go: { flexDirection: 'row', gap: 10, alignItems: 'center' }, split: { flexDirection: 'row', paddingHorizontal: 14, paddingTop: 8, gap: 14 }, half: { width: '48%', overflow: 'hidden' }, words: { justifyContent: 'center', gap: 9 }, plates: { flexWrap: 'wrap' },
  short: { gap: 8, marginTop: 'auto' }, strip: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 8 }, pick: { flex: 1, minHeight: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingVertical: 3 },
});
