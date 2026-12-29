// 7. One hand. The color is only a rail along your thumb, and every control is on it. The rest of the page is paper for reading.
// New: switch the rail to the other hand.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Person } from './figure';
import { useFlow } from './flow';
import { Big, Daylight, Ground, PauseButton, Rise, SetMarks, Soft, Stepper, T, Tap, Undo } from './kit';
import { clock, moveOf, nextOf, phaseWord, totalSets, WORKOUT } from './model';
import { Icon } from '../../shared/icons';
import { Credit, DoneList, Paused, PlanList, doneLine, planLine } from './parts';
import { fade } from './motion';
import { base, paperTone } from './tokens';

export function V7() {
  const { s, act, tone: own, toneFor, room } = useFlow(), tone = s.phase === 'today' ? toneFor('ready') : own, [left, setLeft] = useState(false), rail = Math.round(Math.min(156, room.w * 0.38)), t = paperTone, next = nextOf(s), resting = s.phase === 'rest', subject = resting && next ? moveOf(s, next.m) : moveOf(s), live = s.phase !== 'today' && s.phase !== 'done';
  const act1 = s.phase === 'today' ? { say: 'Start', full: 'Start legs and arms', go: () => act({ type: 'begin' }) } : s.phase === 'ready' ? { say: 'Start this set', full: 'Start this set', go: () => act({ type: 'go' }) } : s.phase === 'work' ? { say: 'Save this set', full: 'Save this set', go: () => act({ type: 'log' }) }
    : resting ? { say: next?.m === s.m ? `Start set ${s.set + 2}` : 'Go to the next', full: next?.m === s.m ? `Start set ${s.set + 2}` : `Go to ${subject.name.toLowerCase()}`, go: () => act({ type: 'skip' }) } : { say: 'Back to today', full: 'Back to today', go: () => act({ type: 'again' }) };
  return (
    <View style={v.page}>
      <View style={[v.read, { left: left ? rail : 0, width: room.w - rail, paddingTop: room.top, paddingBottom: room.bottom + 8 }]}>
        <View style={v.bar}><T role="label" color={t.soft}>{phaseWord(s)}</T></View>
        <ScrollView contentContainerStyle={v.words} showsVerticalScrollIndicator={false}>
          {s.phase === 'today' ? <><T role="title" color={t.fg} accessibilityRole="header">{WORKOUT}</T><T color={t.soft} style={v.gap}>{planLine(s)}</T><PlanList tone={t} /></>
            : s.phase === 'done' ? <><T role="title" color={t.fg} accessibilityRole="header">{s.log.length === totalSets(s) ? 'That’s all of it' : 'Saved so far'}</T><T color={t.soft} style={v.gap}>{doneLine(s)}</T><DoneList tone={t} /><Undo tone={t} style={v.note} /><View style={v.gap} /><Credit tone={t} /></>
            : <>
                {resting ? <><Big size={room.short ? 78 : 92} tight={1} color={t.fg} accessibilityRole="timer">{clock(s.restLeft)}</Big><T color={t.soft}>until the next set</T>{s.note ? <Undo tone={t} style={v.note} /> : null}</> : null}
                <T role={resting ? 'head' : 'title'} color={t.fg} accessibilityRole="header" style={resting && v.next}>{resting ? `Next, ${next?.m === s.m ? `set ${s.set + 2}` : subject.name.toLowerCase()}` : subject.name}</T>
                {resting ? null : <View style={v.marks}><SetMarks tone={t} label /></View>}
                {room.text > 1.3 ? null : <View style={{ height: room.short ? 150 : resting ? 210 : 290, marginHorizontal: -12 }}><Person move={subject.id} bg={base.paper} calm={room.calm} run={s.phase === 'work' ? 'hold' : 'once'} at={subject.cues[0].at} zoom={0.86} label={`3D person showing a ${subject.name.toLowerCase()}`} /></View>}
                {(room.short ? subject.cues.slice(0, resting ? 1 : 2) : resting ? subject.cues.slice(0, 1) : subject.cues).map((c, i) => <View key={c.say} style={v.cue}><T role={i ? 'body' : 'lead'} color={i ? t.soft : t.fg}>{c.say}</T>{i || room.short ? null : <T role="small" color={t.soft}>{c.more}</T>}</View>)}
              </>}
        </ScrollView>
        <Soft plain tone={t} icon="chevrons-left-right" label={left ? 'Use my right hand' : 'Use my left hand'} onPress={() => setLeft(!left)} testID="lg3-hand" style={v.hand} />
      </View>
      <Ground color={tone.bg} what="background-color, transform" style={[v.rail, { width: rail, transform: [{ translateX: left ? 0 : room.w - rail }], paddingTop: room.top, paddingBottom: room.bottom + 14 }, left ? v.railLeft : v.railRight]}>
        <View style={v.tools}><Daylight tone={tone} /><PauseButton tone={tone} /></View>
        <View style={v.controls}>
          {live ? <><Stepper down what="reps" size={room.short ? 40 : 48} buttons={room.short ? 52 : 62} /><Stepper down what="kg" size={room.short ? 40 : 48} buttons={room.short ? 52 : 62} /></>
            : s.phase === 'today' ? <Rise style={v.choice}>{([false, true] as const).map((short) => <Tap key={String(short)} selected={s.short === short} label={short ? '9 minutes, one set of each' : '18 minutes, two sets of each'} onPress={() => { if (s.short !== short) act({ type: 'short' }); }} testID={`lg3-length-${short ? 'short' : 'full'}`} style={[v.length, { backgroundColor: s.short === short ? base.paper : undefined }, fade(room.calm, 'background-color', 240)]}><Big size={44} tight={1} family="AtkinsonNext700">{short ? 9 : 18}</Big><T role="small">minutes</T></Tap>)}</Rise> : null}
        </View>
        <Tap label={act1.full} onPress={act1.go} testID="lg3-main" style={[v.main, { backgroundColor: tone.act }, fade(room.calm, 'background-color')]}><Icon name={s.phase === 'work' ? 'check' : 'chevron-right'} color={tone.onAct} size={28} /><T role="button" center color={tone.onAct}>{act1.say}</T></Tap>
      </Ground>
      <Paused />
    </View>
  );
}
const v = StyleSheet.create({
  page: { flex: 1, backgroundColor: base.paper, overflow: 'hidden' }, read: { position: 'absolute', top: 0, bottom: 0, paddingLeft: 22, paddingRight: 14 }, bar: { minHeight: 48, justifyContent: 'center' }, words: { flexGrow: 1 }, gap: { marginBottom: 24, marginTop: 4 }, marks: { marginTop: 10 }, next: { marginTop: 18 }, note: { marginTop: 10, flexWrap: 'wrap' }, cue: { paddingVertical: 6 }, hand: { alignSelf: 'flex-start' },
  rail: { position: 'absolute', top: 0, bottom: 0, left: 0, paddingHorizontal: 12 }, railRight: { borderTopLeftRadius: 36, borderBottomLeftRadius: 36 }, railLeft: { borderTopRightRadius: 36, borderBottomRightRadius: 36 }, tools: { flexDirection: 'row', justifyContent: 'center', minHeight: 48 },
  controls: { flex: 1, justifyContent: 'space-evenly', alignItems: 'center' }, choice: { gap: 12, alignSelf: 'stretch' }, length: { borderRadius: 26, paddingVertical: 14 }, main: { minHeight: 116, borderRadius: 30, gap: 6, padding: 12 },
});
