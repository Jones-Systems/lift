// 8. One tone, edge to edge: the "person above, log below" layout without any paper or panel. The camera comes closer when you work
// and steps back when you rest. One rep plays, its cue changes with it, and then the person stands still.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Person } from './figure';
import { useFlow } from './flow';
import { Big, Daylight, Ground, Main, PauseButton, Rise, Round, SetMarks, Stepper, T, Tap, Undo } from './kit';
import { clock, moveOf, nextOf, phaseWord, totalSets, WORKOUT } from './model';
import { Credit, DoneList, Paused, PlanList, ShortSwitch, doneLine, planLine } from './parts';

export function V8() {
  const { s, act, tone, room } = useFlow(), next = nextOf(s), resting = s.phase === 'rest', subject = resting && next ? moveOf(s, next.m) : moveOf(s), live = s.phase !== 'today' && s.phase !== 'done';
  const [cue, setCue] = useState(0), [held, setHeld] = useState(false), [again, setAgain] = useState(0), marks = useMemo(() => subject.cues.map((c) => c.at), [subject]);
  useEffect(() => { setCue(0); setHeld(false); }, [subject.id, s.phase]);
  const pass = useCallback((i: number) => setCue(i), []), said = subject.cues[cue] ?? subject.cues[0];
  const foot = room.bottom + 14 + 64 + (live ? 14 + 62 : 0), words = live ? (room.short ? 92 : 116) * (room.big ? 1.6 : 1) : room.h * (room.big ? 1.32 : 1) * (s.phase === 'today' ? (room.short ? 0.49 : 0.42) : room.short ? 0.52 : 0.5);
  return (
    <Ground color={tone.bg} style={v.page}>
      <Person move={subject.id} bg={tone.bg} calm={room.calm} run={held ? 'hold' : 'once'} at={said.at} again={again} marks={marks} onMark={pass} top={room.top + (resting ? 110 : 34)} bottom={foot + words + 8} zoom={s.phase === 'work' ? (room.short ? 1.04 : 1.12) : resting ? 0.92 : 1} turn={s.phase === 'work' ? -0.12 : 0}
        label={`3D person showing a ${subject.name.toLowerCase()}`} />
      <View style={[v.over, { paddingTop: room.top, paddingBottom: room.bottom + 14 }]} pointerEvents="box-none">
        <View style={v.bar} pointerEvents="box-none"><T role="label" color={tone.soft} style={v.fill}>{phaseWord(s)}</T>{live && !resting ? <Round bare size={48} icon="rotate-cw" label="Show one rep again" onPress={() => { setHeld(false); setAgain((n) => n + 1); }} testID="lg3-again" /> : null}<Daylight /><PauseButton /></View>
        {resting ? <View pointerEvents="none" style={v.rest}><Big size={room.short ? 84 : 116} tight={1} accessibilityRole="timer">{clock(s.restLeft)}</Big></View> : null}
        <View style={v.fill} pointerEvents="none" />
        {live ? (
          <View style={{ minHeight: words, gap: 4 }}>
            <View style={v.name}><T role="title" size={room.short || room.big ? 27 : 32} accessibilityRole="header" style={v.fill}>{resting ? (next?.m === s.m ? `Next, set ${s.set + 2}` : `Next, ${subject.name.toLowerCase()}`) : subject.name}</T>{resting ? null : <SetMarks />}</View>
            {resting && s.note ? <Undo /> : <Tap label={`${said.say}. ${said.more} Next cue`} onPress={() => { setHeld(true); setCue((i) => (i + 1) % subject.cues.length); }} testID="lg3-cue" style={v.cue}><Rise id={said.say}><T role="lead">{said.say}</T>{room.short ? null : <T role="small" color={tone.soft}>{said.more}</T>}</Rise></Tap>}
          </View>
        ) : (
          <ScrollView style={{ maxHeight: words }} contentContainerStyle={v.list} showsVerticalScrollIndicator={false}>
            <View><T role="title" size={room.short || room.big ? 32 : 40} accessibilityRole="header">{s.phase === 'today' ? WORKOUT : s.log.length === totalSets(s) ? 'That’s all of it' : 'Saved so far'}</T><T color={tone.soft}>{s.phase === 'today' ? planLine(s) : doneLine(s)}</T></View>
            {s.phase === 'today' ? <PlanList tight /> : <DoneList />}
            {s.phase === 'today' ? <ShortSwitch style={v.left} /> : <><Undo /><Credit far /></>}
          </ScrollView>
        )}
        {live ? <View style={v.controls}><Stepper what="reps" size={34} buttons={52} /><Stepper what="kg" size={34} buttons={52} /></View> : null}
        {s.phase === 'today' ? <Main label="Start legs and arms" onPress={() => act({ type: 'begin' })} /> : s.phase === 'done' ? <Main label="Back to today" onPress={() => act({ type: 'again' })} /> : s.phase === 'ready' ? <Main label="Start this set" onPress={() => act({ type: 'go' })} />
          : resting ? <Main label={next?.m === s.m ? `Start set ${s.set + 2}` : `Go to ${subject.name.toLowerCase()}`} onPress={() => act({ type: 'skip' })} /> : <Main icon="check" label="Save this set" onPress={() => act({ type: 'log' })} />}
      </View>
      <Paused />
    </Ground>
  );
}
const v = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' }, fill: { flex: 1 }, over: { ...StyleSheet.absoluteFill, paddingHorizontal: 22 }, bar: { flexDirection: 'row', alignItems: 'center', minHeight: 48, marginRight: -10 }, rest: { marginTop: -4 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 12 }, cue: { alignItems: 'flex-start', alignSelf: 'stretch', justifyContent: 'flex-start' }, list: { gap: 14, paddingBottom: 14, flexGrow: 1, justifyContent: 'flex-end' }, left: { alignSelf: 'flex-start' }, controls: { flexDirection: 'row', gap: 18, marginBottom: 14, height: 62 },
});
