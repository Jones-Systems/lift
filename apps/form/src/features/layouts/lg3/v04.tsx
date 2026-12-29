// 4. Two halves. The person stands in the color above; cues and the log stay on paper below and never move.
// New: tap a cue and the person goes to that moment of the movement and holds it. Hide the person and the cue takes the space.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Person } from './figure';
import { useFlow } from './flow';
import { Big, Daylight, Ground, Main, PauseButton, Rise, Round, SetMarks, Stepper, T, Tap, Undo } from './kit';
import { clock, moveOf, nextOf, phaseWord, totalSets, WORKOUT } from './model';
import { Credit, DoneList, Paused, PlanList, ShortSwitch, doneLine, planLine } from './parts';
import { base, paperTone } from './tokens';

export function V4() {
  const { s, act, tone, room } = useFlow(), next = nextOf(s), resting = s.phase === 'rest', subject = resting && next ? moveOf(s, next.m) : moveOf(s), live = s.phase !== 'today' && s.phase !== 'done';
  const [cue, setCue] = useState<number | null>(null), [person, setPerson] = useState(true), [again, setAgain] = useState(0);
  useEffect(() => setCue(null), [subject.id, s.phase === 'ready']);
  const half = Math.round(room.h * (live ? (room.short ? 0.4 : 0.47) : room.big ? 0.27 : s.phase === 'today' ? (room.short ? 0.3 : 0.43) : room.short ? 0.33 : 0.4)), at = cue === null ? null : subject.cues[cue], t = paperTone;
  return (
    <View style={v.page}>
      <Ground color={tone.bg} style={{ height: half }}>
        {person ? <Person move={subject.id} bg={tone.bg} calm={room.calm} run={at ? 'hold' : 'once'} at={at?.at} again={again} top={room.top + 30} bottom={resting ? 6 : live ? 14 : 20} shift={resting ? 0.21 : 0} zoom={resting ? 0.8 : 1} label={`3D person showing a ${subject.name.toLowerCase()}${at ? `: ${at.say.toLowerCase()}` : ''}`} /> : null}
        <View style={[v.over, { paddingTop: room.top }]} pointerEvents="box-none">
          <View style={v.bar} pointerEvents="box-none"><T role="label" color={tone.soft} style={v.fill}>{phaseWord(s)}</T><Round bare size={48} icon={person ? 'eye-off' : 'eye'} label={person ? 'Hide the person and show the cue in large words' : 'Show the person'} onPress={() => setPerson(!person)} testID="lg3-person" /><Daylight /><PauseButton /></View>
          {resting ? <View pointerEvents="none"><Big size={room.short ? 72 : 92} tight={1} accessibilityRole="timer">{clock(s.restLeft)}</Big><T role="label" color={tone.soft}>until the next set</T></View>
            : person ? null : <Rise style={v.words} id={`${subject.id}${cue}`}><T role="title" size={room.short ? 34 : 44}>{s.phase === 'today' ? `${planLine(s)}` : s.phase === 'done' ? doneLine(s) : (at ?? subject.cues[0]).say}</T><T color={tone.soft}>{live ? (at ?? subject.cues[0]).more : ''}</T></Rise>}
          <View style={v.fill} pointerEvents="none" />
          {person && live ? <View style={v.corner} pointerEvents="box-none"><Round size={48} icon="rotate-cw" label="Show one rep again" onPress={() => { setCue(null); setAgain((n) => n + 1); }} testID="lg3-again" /></View> : null}
        </View>
      </Ground>
      <View style={[v.paper, { paddingBottom: room.bottom + 14 }]}>
        <ScrollView style={v.wide} contentContainerStyle={v.read} showsVerticalScrollIndicator={false}>
          {s.phase === 'today' ? <><T role="title" color={t.fg} accessibilityRole="header">{WORKOUT}</T><T color={t.soft} style={v.gap}>{planLine(s)}</T><PlanList tone={t} tight /></>
            : s.phase === 'done' ? <><T role="title" color={t.fg} accessibilityRole="header">{s.log.length === totalSets(s) ? 'That’s all of it' : 'Saved so far'}</T><T color={t.soft} style={v.gap}>{doneLine(s)}</T><DoneList tone={t} style={v.gap} /><Credit far tone={t} /></>
            : <>
                <View style={v.name}><T role="head" color={t.fg} accessibilityRole="header" style={v.fill}>{resting ? `Next, ${next?.m === s.m ? `set ${s.set + 2}` : subject.name.toLowerCase()}` : subject.name}</T>{resting ? null : <SetMarks tone={t} />}</View>
                {resting && s.note ? <Undo tone={t} style={v.note} /> : null}
                {subject.cues.map((c, i) => { const on = cue === i; if (resting && s.note && i > 0 && room.short) return null; return <Tap key={c.say} selected={on} label={`${c.say}. ${c.more} Show this moment`} onPress={() => { setCue(on ? null : i); setPerson(true); }} testID={`lg3-cue-${i}`} style={[v.cue, on && { backgroundColor: base.mist }]}><View style={v.fill}><T role={on || (cue === null && i === 0) ? 'strong' : 'body'} color={t.fg}>{c.say}</T>{on && !room.short ? <Rise><T role="small" color={t.soft}>{c.more}</T></Rise> : null}</View><Icon name={on ? 'check' : 'person-standing'} size={20} color={t.soft} /></Tap>; })}
              </>}
        </ScrollView>
        {live ? <View style={v.controls}><Stepper tone={t} what="reps" size={34} buttons={52} /><Stepper tone={t} what="kg" size={34} buttons={52} /></View> : s.phase === 'today' ? <ShortSwitch tone={t} plain /> : <Undo tone={t} />}
        {s.phase === 'today' ? <Main tone={t} label="Start legs and arms" onPress={() => act({ type: 'begin' })} /> : s.phase === 'done' ? <Main tone={t} label="Back to today" onPress={() => act({ type: 'again' })} /> : s.phase === 'ready' ? <Main tone={t} label="Start this set" onPress={() => act({ type: 'go' })} />
          : resting ? <Main tone={t} label={next?.m === s.m ? `Start set ${s.set + 2}` : `Go to ${subject.name.toLowerCase()}`} onPress={() => act({ type: 'skip' })} /> : <Main tone={t} icon="check" label="Save this set" onPress={() => act({ type: 'log' })} />}
      </View>
      <Paused />
    </View>
  );
}
const v = StyleSheet.create({
  page: { flex: 1, backgroundColor: base.paper, overflow: 'hidden' }, fill: { flex: 1 }, over: { ...StyleSheet.absoluteFill, paddingHorizontal: 22 }, bar: { flexDirection: 'row', alignItems: 'center', minHeight: 48, marginRight: -10 }, words: { flex: 4, justifyContent: 'center', gap: 6 }, corner: { alignItems: 'flex-end', marginBottom: 12, marginRight: -6 },
  paper: { flex: 1, paddingHorizontal: 22, gap: 10 }, wide: { marginHorizontal: -12 }, read: { flexGrow: 1, paddingTop: 16, paddingHorizontal: 12 }, gap: { marginBottom: 14 }, name: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 }, note: { marginBottom: 4 },
  cue: { flexDirection: 'row', gap: 12, borderRadius: 18, paddingHorizontal: 12, marginHorizontal: -12, paddingVertical: 8 }, controls: { flexDirection: 'row', gap: 18 },
});
