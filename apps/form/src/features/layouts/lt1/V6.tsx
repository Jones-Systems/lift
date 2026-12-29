// 6. A conversation. The coach opens with the plan as something you can act on, and every change is a reply. During a workout
// each set you log joins the same thread, with the next cue under it.
import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { liftOf, setsIn, warmUpFor } from './data';
import { useDay } from './day';
import { Arrive, Btn, DayLine, k, LogPad, loggedText, Notice, Num, Page, Plates, RestLine, T, Thumb, useApp, Week, WorkHead } from './kit';
import { useLook } from './look';
import { AskBar, SnackRow, Thread } from './parts';

export function TalkToday() {
  const { s, low, calm } = useApp(), look = useLook(), day = useDay(), ref = useRef<ScrollView | null>(null);
  useEffect(() => { if (s.chat.length) { const id = setTimeout(() => ref.current?.scrollToEnd({ animated: !calm }), 60); return () => clearTimeout(id); } return undefined; }, [s.chat.length, calm]);
  const hello = day.mode === 'going' ? `You are ${day.logged} sets in. Next is ${day.line.toLowerCase()}.` : day.mode === 'rest' ? `Today is for rest. The next workout is ${day.next}.` : day.mode === 'saved' ? `Recorded. The next workout is ${day.next}.` : s.first ? 'Here is a short first workout. The weights are a starting guess, so change any that feel wrong.' : day.missed ? 'Monday was not recorded. There is nothing to make up. Here is today.' : 'Here is today. It fits before your 11:15 call.';
  return (
    <Page testID="today" scroll={false} foot={<View style={v.foot}><AskBar /></View>}>
      <Week /><DayLine />
      <ScrollView ref={ref} style={k.grow} contentContainerStyle={v.thread} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={v.said}><T role={low ? 'bodyStrong' : 'sectionTitle'}>{hello}</T></View>
        {day.mode === 'ready' || day.mode === 'going' ? (
          <View style={[v.card, { backgroundColor: look.panel, borderRadius: look.radius }, look.card]}>
            <View style={k.between}><Num size={52} unit="min">{s.minutes}</Num><Num size={28} unit={day.mode === 'going' ? `of ${day.sets} sets` : 'sets'}>{day.mode === 'going' ? day.logged : day.sets}</Num></View>
            {low ? <View style={v.tiles}>{s.plan.map((e) => <View key={e.id} style={v.tile}><Thumb id={e.id} size={46} /><T role="meta" cap={1.2} c="soft" style={look.number}>{`${e.sets} × ${liftOf(e.id).reps}`}</T></View>)}</View> : s.plan.map((e) => <Arrive key={e.id} id={e.sets}><View style={v.line}><Thumb id={e.id} size={44} /><T role="bodyStrong" style={k.grow}>{liftOf(e.id).name}</T><T role="body" c="soft" style={look.number}>{`${e.sets} × ${liftOf(e.id).reps}`}</T></View></Arrive>)}
            <View style={v.go}><Btn label={day.main.label} onPress={day.main.go} style={k.grow} testID="start" />{day.side ? <Btn kind="soft" label={day.side.label} onPress={day.side.go} testID="change" /> : null}</View>
          </View>
        ) : <><SnackRow />{day.side ? <Btn kind="soft" label={day.side.label} onPress={day.side.go} testID="change" /> : null}</>}
        <Thread /><Notice place={['plan', 'week', 'snack', 'chat']} />
      </ScrollView>
    </Page>
  );
}
export function TalkWork() {
  const { s, act, calm } = useApp(), look = useLook(), l = liftOf(s.plan[s.move].id), ref = useRef<ScrollView | null>(null), n = s.log.length + s.chat.length;
  useEffect(() => { const id = setTimeout(() => ref.current?.scrollToEnd({ animated: !calm }), 60); return () => clearTimeout(id); }, [n, s.move, calm]);
  return (
    <View style={[k.fill, { backgroundColor: look.page }]} testID="work">
      <WorkHead><T role="bodyStrong" c="soft" style={look.number}>{`${s.log.length}/${s.plan.reduce((x, e) => x + e.sets, 0)}`}</T></WorkHead>
      <ScrollView ref={ref} style={k.grow} contentContainerStyle={[v.thread, v.toEnd]} showsVerticalScrollIndicator={false}>
        <T c="soft" style={v.about}>{`${setsIn(s.plan)} sets, about ${s.minutes} min. ${warmUpFor(liftOf(s.plan[0].id)).map((w) => `${w.reps} at ${w.kg || 'bodyweight'}${w.kg ? ' kg' : ''}`).join(', then ')} makes a good start.`}</T>
        {s.log.map((x, i) => <View key={i}>{i === 0 || s.log[i - 1].move !== x.move ? <T role="bodyStrong" c="soft" style={v.about}>{liftOf(x.move).name}</T> : null}<Arrive id={i}><View style={[v.mine, { backgroundColor: look.strong }]}><T role="bodyStrong" c="on" style={look.number}>{loggedText(x)}</T></View></Arrive></View>)}
        <Thread />
        <Arrive id={`${s.move}-${s.set}`}><View style={[v.next, { backgroundColor: look.panel, borderRadius: look.radius }, look.card]}>
          <Thumb id={l.id} size={104} /><View style={[k.grow, v.nextIn]}><T role="meta" c="soft">{`Set ${s.set + 1} of ${s.plan[s.move].sets}`}</T><T role="sectionTitle" accessibilityRole="header">{l.name}</T><T>{`${l.cues[s.set % 3]}.`}</T><Plates kg={s.kg} bar={l.bar} /></View>
        </View></Arrive>
        <View style={v.offers}><Btn small kind="soft" label="Too heavy" onPress={() => act({ type: 'ask', text: 'This feels heavy' })} testID="too-heavy" /><Btn small kind="soft" label="Swap" onPress={() => act({ type: 'ask', text: 'Swap this one' })} testID="swap-now" /><Btn small kind="soft" label="Ask" onPress={() => act({ type: 'sheet', sheet: 'coach' })} testID="ask-coach" /></View>
        <Notice place={['chat', 'plan']} />
      </ScrollView>
      <View style={{ backgroundColor: look.panel }}><RestLine /></View><LogPad style={v.flat} />
    </View>
  );
}
const v = StyleSheet.create({
  thread: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 12, gap: 12 }, toEnd: { flexGrow: 1, justifyContent: 'flex-end' }, said: { paddingHorizontal: 6 }, card: { padding: 16, gap: 4 }, line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }, tiles: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }, tile: { alignItems: 'center', gap: 2 }, go: { flexDirection: 'row', gap: 10, marginTop: 8 }, foot: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 6 },
  about: { paddingBottom: 6, paddingLeft: 4 }, mine: { alignSelf: 'flex-end', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 9 }, next: { flexDirection: 'row', gap: 14, padding: 14, alignItems: 'center' }, nextIn: { gap: 3 }, offers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, flat: { borderTopLeftRadius: 0, borderTopRightRadius: 0, paddingTop: 0 },
});
