// 2. The day as a line. The hours run down the screen with what is already in them; the workout is a block that fits a gap
// and says when it ends. During a workout the same line runs through the sets, with the time each should begin.
import { useRef } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { clockOf, EVENTS, liftOf, NOW, TODAY } from './data';
import { useDay } from './day';
import { Arrive, Btn, DayLine, k, Link, LogPad, loggedText, Notice, Num, Page, Plates, RestLine, Round, T, Thumb, useApp, Week, WorkHead } from './kit';
import { useLook } from './look';
import { fits, isLogged } from './model';

const FROM = 9 * 60 + 30, TO = 18 * 60, STEP = 15;
export function LineToday() {
  const { s, act, size, low, top, big } = useApp(), look = useLook(), day = useDay(), room = Math.max(380, size.height - top - (low ? 232 : 282)), px = room / (TO - FROM), y = (m: number) => (m - FROM) * px;
  const ok = fits(s.at, s.minutes), from = useRef(s.at), live = useRef(s); live.current = s;
  const put = (m: number) => act({ type: 'at', at: Math.max(NOW + 4, Math.min(TO - live.current.minutes, Math.round(m / STEP) * STEP)) });
  const drag = useRef(PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6, onPanResponderTerminationRequest: () => false, onPanResponderGrant: () => { from.current = live.current.at; }, onPanResponderMove: (_, g) => putRef.current(from.current + g.dy / pxRef.current) })).current, putRef = useRef(put), pxRef = useRef(px); putRef.current = put; pxRef.current = px;
  const block = Math.max(62, s.minutes * px), here = s.picked === TODAY, there = s.days[s.picked], moved = s.notice?.place === 'time', shown = here && (day.mode === 'ready' || day.mode === 'going');
  return (
    <Page testID="today" foot={<View style={v.foot}>
      <Notice place={['plan', 'week', 'snack']} />
      <View style={big ? null : k.between}>
        <View style={k.shrink}><T role="bodyStrong">{here ? day.title : `Today: ${day.title.toLowerCase()}`}</T><T role="meta" c={moved ? 'strong' : 'soft'} numberOfLines={3} testID={moved ? 'notice' : undefined} accessibilityLiveRegion="polite">{moved ? s.notice?.text : day.mode === 'ready' ? `${day.sets} sets · ${s.plan.length} movements${day.missed ? '. Monday was not recorded, nothing to make up.' : ''}` : day.line}</T></View>
        <View style={v.links}>{moved ? <Link label="Undo" onPress={() => act({ type: 'undo' })} testID="undo" /> : null}{day.side ? <Link label={day.side.label} onPress={day.side.go} testID="change" /> : null}</View>
      </View>
      <Btn label={day.mode === 'ready' ? (s.at <= NOW + 20 ? 'Start now' : 'Start early') : day.main.label} onPress={day.main.go} testID="start" />
    </View>}>
      <Week /><DayLine />
      <View style={{ height: room }}>
        {[600, 720, 840, 960].map((m) => <T key={m} role="caption" cap={1.1} c="soft" style={[v.hour, { top: y(m) - 9 }]}>{clockOf(m).replace(':00', '')}</T>)}
        <View style={[v.rail, { backgroundColor: look.tileOn }]} />
        {(here ? EVENTS : []).map((e) => <View key={e.name} style={[v.event, { top: y(e.from), height: (e.to - e.from) * px, backgroundColor: look.tile }]}><T role="meta" cap={1.2} c="soft" numberOfLines={1}>{e.name}</T></View>)}
        {shown ? [600, 795, 990].filter((m) => Math.abs(m - s.at) > 70 && day.mode === 'ready').map((m) => (
          <Pressable key={m} testID={`gap-${m}`} accessibilityRole="button" accessibilityLabel={`Move to ${clockOf(m)}`} onPress={() => act({ type: 'at', at: m })} style={({ pressed }) => [v.gap, { top: y(m) + 2 }, pressed && k.pressed]}><T role="bodyStrong" cap={1.2} c="strong">{`${clockOf(m)} is free`}</T></Pressable>
        )) : null}
        {shown ? (
          <View {...(day.mode === 'ready' ? drag.panHandlers : {})} testID="block" style={[v.block, day.mode === 'ready' && v.held, { top: y(s.at), minHeight: block, backgroundColor: look.panel, borderColor: ok ? look.accent : look.soft }]}>
            <View style={k.grow}><T role="bodyStrong" style={look.number}>{day.mode === 'going' ? 'In progress' : `${clockOf(s.at).replace(/ [ap]m/, '')} – ${clockOf(s.at + s.minutes)}`}</T><T role="meta" cap={1.3} c="soft">{day.mode === 'going' ? `${day.logged} of ${day.sets} sets` : ok ? `Done by ${clockOf(s.at + s.minutes)}` : 'Runs into something else'}</T></View>
            {day.mode === 'ready' ? <><Round icon="chevron-up" label="15 minutes earlier" size={44} onPress={() => put(s.at - STEP)} testID="earlier" /><Round icon="chevron-down" label="15 minutes later" size={44} onPress={() => put(s.at + STEP)} testID="later" /></> : null}
          </View>
        ) : !here ? (there === 'planned'
          ? <View testID="that-day" style={[v.block, { top: y(600), minHeight: block, backgroundColor: look.panel, borderColor: look.mid }]}><View style={k.grow}><T role="bodyStrong" style={look.number}>{`${clockOf(600).replace(/ [ap]m/, '')} – ${clockOf(635)}`}</T><T role="meta" cap={1.3} c="soft">Full-body strength</T></View></View>
          : <View style={[v.gap, { top: y(600) }]}><T role="body" c="soft">{there === 'done' ? 'Full-body strength, done' : 'Nothing planned'}</T></View>)
          : <View style={[v.gap, { top: y(600) }]}><T role="body" c="soft">{day.mode === 'rest' ? 'Nothing planned today' : 'Recorded this morning'}</T></View>}
        {here ? <><View style={[v.now, { top: y(NOW) - 1, backgroundColor: look.ink }]} pointerEvents="none" /><T role="caption" cap={1.1} style={[v.hour, { top: y(NOW) - 17 }]}>9:41</T></> : null}
      </View>
    </Page>
  );
}
export function LineWork() {
  const { s, act } = useApp(), look = useLook(), l = liftOf(s.plan[s.move].id), start = NOW; let n = 0;
  return (
    <View style={[k.fill, { backgroundColor: look.page }]} testID="work">
      <WorkHead><Num size={18} label="Finish time">{`to ${clockOf(start + s.minutes)}`}</Num></WorkHead>
      <ScrollView style={k.grow} contentContainerStyle={v.list} showsVerticalScrollIndicator={false}>
        <View style={[v.railWork, { backgroundColor: look.tileOn }]} />
        {s.plan.map((e, m) => { const x = liftOf(e.id), on = m === s.move, at = start + n * 2.5 + m; n += e.sets; return (
          <View key={m}>
            <Pressable testID={`go-${m}`} accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={`${x.name}, ${e.sets} sets`} onPress={() => act({ type: 'goto', move: m })} style={({ pressed }) => [v.move, pressed && k.pressed]}>
              <T role="caption" cap={1.15} c="soft" style={v.time}>{clockOf(at).replace(/ [ap]m/, '')}</T><View style={[v.dot, { backgroundColor: e.sets && Array.from({ length: e.sets }).every((_, i) => isLogged(s, m, i)) ? look.strong : on ? look.accent : look.mid }]} />
              <T role={on ? 'sectionTitle' : 'bodyStrong'} style={k.grow}>{x.name}</T><T role="meta" c="soft" style={look.number}>{`${s.log.filter((q) => q.move === e.id).length}/${e.sets}`}</T>
            </Pressable>
            {on ? <Arrive id={m} style={v.open}>
              <View style={v.guide}><Thumb id={x.id} size={92} /><View style={[k.grow, v.cues]}>{x.cues.map((c) => <T key={c}>{c}</T>)}</View></View>
              {Array.from({ length: e.sets }, (_, i) => { const got = isLogged(s, m, i), now = i === s.set && !got; return <View key={i} style={[v.setRow, now && { backgroundColor: look.panel }]}><T role="bodyStrong" c={got || now ? 'ink' : 'soft'} style={k.grow}>{`Set ${i + 1}`}</T><T role={got ? 'bodyStrong' : 'body'} c={got ? 'strong' : 'soft'}>{got ? loggedText(got) : `aim ${x.reps}`}</T></View>; })}
            </Arrive> : null}
          </View>
        ); })}
      </ScrollView>
      <View style={{ backgroundColor: look.panel }}><Plates kg={s.kg} bar={l.bar} style={v.plates} /><RestLine /></View><LogPad style={v.flat} />
    </View>
  );
}
const v = StyleSheet.create({
  links: { flexDirection: 'row', gap: 14 },
  held: { userSelect: 'none', touchAction: 'none' } as object,
  foot: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 6, gap: 8 }, hour: { position: 'absolute', left: 16, width: 48 }, rail: { position: 'absolute', left: 70, top: 0, bottom: 0, width: 3, borderRadius: 2 }, event: { position: 'absolute', left: 84, right: 20, borderRadius: 14, paddingHorizontal: 14, justifyContent: 'center' },
  gap: { position: 'absolute', left: 84, right: 20, minHeight: 44, justifyContent: 'center', paddingHorizontal: 14 }, block: { position: 'absolute', left: 80, right: 14, borderRadius: 22, borderWidth: 2, paddingLeft: 16, paddingRight: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }, now: { position: 'absolute', left: 64, width: 15, height: 3, borderRadius: 2 },
  list: { paddingTop: 8, paddingBottom: 16, paddingRight: 16 }, railWork: { position: 'absolute', left: 72, top: 20, bottom: 24, width: 3, borderRadius: 2 }, move: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 }, time: { width: 50, paddingLeft: 14 }, dot: { width: 13, height: 13, borderRadius: 7, marginLeft: 5 }, open: { paddingLeft: 92, gap: 4, paddingBottom: 10 }, guide: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingBottom: 6 }, cues: { gap: 3 }, setRow: { flexDirection: 'row', alignItems: 'center', minHeight: 40, borderRadius: 14, paddingHorizontal: 12 },
  plates: { paddingHorizontal: 20, paddingTop: 10, minHeight: 44 }, flat: { borderTopLeftRadius: 0, borderTopRightRadius: 0, paddingTop: 0 },
});
