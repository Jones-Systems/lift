// 1. Body map. The person stands in the middle; each muscle group's sets this week stand beside it. Today is what fills the gaps.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { liftOf, type Group } from './data';
import { useDay } from './day';
import { Arrive, Bar, Btn, Credit, DayLine, Fig, k, Link, LogPad, Notice, Num, Page, RestLine, T, useApp, Week, WorkHead } from './kit';
import { useLook } from './look';
import { isLogged, weekLoad } from './model';

const LEFT: readonly Group[] = ['Chest', 'Shoulders', 'Quads'], RIGHT: readonly Group[] = ['Back', 'Glutes', 'Hamstrings', 'Calves'], BEHIND: readonly Group[] = ['Back', 'Glutes', 'Hamstrings', 'Calves'];
export function MapToday() {
  const { s, act, size, low, top, big } = useApp(), look = useLook(), day = useDay(), load = weekLoad(s), [at, setAt] = useState<Group | null>(null), high = Math.max(big ? 372 : 230, size.height - top - (low ? 292 : look.bare ? 424 : 400) - (big ? 110 : 0) - (day.missed && !low ? 26 : 0));
  const share = Object.fromEntries((at ? [at] : [...LEFT, ...RIGHT]).map((g) => [g, load[g].planned ? load[g].done / load[g].planned : 0]));
  const moves = at ? s.plan.filter((e) => liftOf(e.id).groups.includes(at)) : [];
  const side = (list: readonly Group[], right?: boolean) => (
    <View style={[v.side, right ? v.right : v.left]} pointerEvents="box-none">{list.filter((g) => load[g].planned).map((g) => (
      <Pressable key={g} testID={`map-${g}`} accessibilityRole="radio" accessibilityState={{ checked: at === g }} accessibilityLabel={`${g}: ${load[g].done} of ${load[g].planned} sets this week`} onPress={() => setAt(at === g ? null : g)} style={({ pressed }) => [v.group, { backgroundColor: at === g ? (look.bare ? look.tile : look.panel) : 'transparent' }, pressed && k.pressed]}>
        <T role="meta" cap={1.25} c="soft">{g}</T><Num size={look.bare ? 34 : 26} unit={load[g].planned ? `/${load[g].planned}` : undefined}>{load[g].planned ? load[g].done : '–'}</Num><Bar share={load[g].planned ? load[g].done / load[g].planned : 0} height={look.bare ? 6 : 4} track={look.tileOn} style={v.bar} />
      </Pressable>
    ))}</View>
  );
  return (
    <Page testID="today" tone={look.stage} scroll={big}>
      <Week /><DayLine />
      <View style={{ height: high }}>
        <View style={v.body}><Fig move="calf-raise" load={share} yaw={at ? (BEHIND.includes(at) ? 2.75 : 0.35) : 0.35} zoom={1.12} testID="figure" label="3D figure standing. Muscles darken as their sets for the week are done." /></View>
        {side(LEFT)}{side(RIGHT, true)}
      </View>
      <View style={[v.panel, { backgroundColor: look.bare ? 'transparent' : look.panel }, look.card, big ? null : k.grow]}>
        <Notice place={['plan', 'week', 'snack']} style={v.notice} />
        <Arrive id={at ?? day.title}>
          {at ? <><T role="sectionTitle" accessibilityRole="header">{`${at}, today`}</T><T role="body" c="soft">{moves.length && day.mode !== 'rest' ? moves.map((e) => `${liftOf(e.id).name}, ${e.sets} sets`).join('. ') : 'Nothing planned today'}</T></>
            : <><View style={k.between}><T role={look.bare && !low ? 'exerciseTitle' : 'sectionTitle'} accessibilityRole="header" style={k.shrink}>{day.title}</T>{day.mode === 'ready' ? <Num size={low ? 24 : look.bare ? 40 : 30} unit="min">{s.minutes}</Num> : null}</View><T role={day.line ? 'body' : 'meta'} c="soft" numberOfLines={big ? undefined : 2}>{day.line || `${day.sets} sets fill in the week above. Tap a muscle.`}</T></>}
        </Arrive>
        <View style={v.go}><Btn label={day.main.label} onPress={day.main.go} style={k.grow} testID="start" />{day.side ? <Btn kind="soft" label={day.side.label} onPress={day.side.go} testID="change" /> : null}</View>
        {day.mode === 'ready' && !low ? <Link label="2 minutes instead" c="ink" onPress={() => act({ type: 'sheet', sheet: 'snacks' })} testID="short" /> : null}
        {low ? null : <Credit style={v.credit} />}
      </View>
    </Page>
  );
}
/** The person stays in the middle: cues on one side, sets on the other, the log under them. */
export function MapWork() {
  const { s, act, big } = useApp(), look = useLook(), e = s.plan[s.move], l = liftOf(e.id), load = weekLoad(s);
  return (
    <View style={[k.fill, { backgroundColor: look.stage }]} testID="work">
      <WorkHead tone={look.panel}><T role="bodyStrong" c="soft" style={look.number}>{`${s.move + 1}/${s.plan.length}`}</T></WorkHead>
      <View style={k.grow}>
        <View style={[v.stand, big && v.standBig]}><Fig move={l.id} play={s.pausedAt === null} bare={!l.kg} zoom={0.92} testID="figure" /></View>
        <View style={v.workTop} pointerEvents="box-none"><T role="exerciseTitle" accessibilityRole="header">{l.name}</T><T role="bodyStrong" cap={1.3} c="soft">{l.groups.map((g) => `${g} ${load[g].done}/${load[g].planned}`).join(' · ')}</T></View>
        <View style={v.cues} pointerEvents="none">{l.cues.map((c) => <View key={c} style={[v.cue, { backgroundColor: look.panel }]}><T role="bodyStrong" cap={1.3}>{c}</T></View>)}</View>
        <View style={v.sets}>{Array.from({ length: e.sets }, (_, i) => { const got = isLogged(s, s.move, i); return <View key={i} accessible accessibilityLabel={`Set ${i + 1}${got ? `, ${got.reps} reps` : ''}`} style={[v.set, { backgroundColor: got ? look.strong : look.panel, borderColor: i === s.set && !got ? look.accent : 'transparent' }]}><T role="bodyStrong" cap={1.2} c={got ? 'on' : i === s.set ? 'ink' : 'soft'} style={look.number}>{String(got?.reps ?? l.reps)}</T></View>; })}</View>
        <View style={v.jump}><Btn small kind="white" label="Back" disabled={!s.move} onPress={() => act({ type: 'goto', move: s.move - 1 })} testID="prev-move" /><Btn small kind="white" label={s.plan[s.move + 1] ? (big ? 'Next' : `Next: ${liftOf(s.plan[s.move + 1].id).name}`) : 'Last movement'} disabled={!s.plan[s.move + 1]} onPress={() => act({ type: 'goto', move: s.move + 1 })} testID="next-move" /></View>
      </View>
      <View style={{ backgroundColor: look.panel }}><RestLine /></View><LogPad style={v.flat} />
    </View>
  );
}
const v = StyleSheet.create({
  body: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }, side: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'space-evenly' }, left: { left: 8 }, right: { right: 8 }, group: { minWidth: 104, minHeight: 60, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 5 }, bar: { width: 72, marginTop: 2 },
  panel: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 18, gap: 10 }, go: { flexDirection: 'row', gap: 10, marginTop: 2 }, notice: { marginBottom: 2 }, credit: { paddingHorizontal: 0, paddingVertical: 0, marginTop: 'auto', paddingBottom: 6 },
  stand: { position: 'absolute', left: 0, right: 0, top: 48, bottom: 186 }, standBig: { top: 92 }, workTop: { paddingHorizontal: 20, paddingTop: 8 }, cues: { position: 'absolute', left: 14, bottom: 66, gap: 4, maxWidth: '76%', alignItems: 'flex-start' }, cue: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, minHeight: 36 }, sets: { position: 'absolute', right: 14, bottom: 66, gap: 4 }, set: { width: 60, height: 36, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' }, jump: { position: 'absolute', left: 14, right: 14, bottom: 6, flexDirection: 'row', justifyContent: 'space-between' }, flat: { borderTopLeftRadius: 0, borderTopRightRadius: 0, paddingTop: 0 },
});
