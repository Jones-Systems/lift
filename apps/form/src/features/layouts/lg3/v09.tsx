// 9. Tone on tone: the "one number" layout for daylight. The number is the ground's own color, only deeper, and takes the upper
// half of the page. New: ask for a breathing pace in a rest, and the whole screen slowly brightens and dims with it.
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { FlowContext, useFlow } from './flow';
import { Big, Daylight, Ground, Main, PauseButton, Rise, SetMarks, Soft, Stepper, T, Undo } from './kit';
import { moveOf, nextOf, phaseWord, shown, totalSets, WORKOUT } from './model';
import { DoneList, Paused, PlanList, ShortSwitch, doneLine, planLine } from './parts';
import { bright, calm, mix, numeral, type Phase } from './tokens';

const BREATH_MS = 4000;
export function V9() {
  // This version starts in the palest set; the same button takes it to the usual one.
  const flow = useFlow(), own = useMemo(() => { const toneFor = (phase: Phase) => (flow.light ? calm : bright)[phase]; return { ...flow, toneFor, tone: toneFor(flow.s.phase) }; }, [flow]);
  return <FlowContext.Provider value={own}><Tonal /></FlowContext.Provider>;
}

function Tonal() {
  const { s, act, tone, room } = useFlow(), move = moveOf(s), resting = s.phase === 'rest', next = nextOf(s), up = next ? moveOf(s, next.m) : move, ink = numeral(tone), live = s.phase !== 'today' && s.phase !== 'done';
  const [breathe, setBreathe] = useState(false), [inward, setInward] = useState(true); useEffect(() => { if (!resting) setBreathe(false); }, [resting]);
  useEffect(() => { if (!breathe || s.paused) return undefined; setInward(true); const id = setInterval(() => setInward((x) => !x), BREATH_MS); return () => clearInterval(id); }, [breathe, s.paused]);
  const number = String(s.phase === 'today' ? (s.short ? 9 : 18) : s.phase === 'done' ? s.log.length : resting ? s.restLeft : shown(s).reps), two = number.length > 1, tall = room.h * (live ? (room.short ? 0.38 : 0.45) : room.short ? 0.28 : 0.34), size = Math.min(two ? room.w * 0.8 : room.w * 1.3, (tall - 26) * 1.3);
  const bg = breathe && inward && !room.calm ? mix(tone.bg, '#ffffff', 0.7) : tone.bg;
  return (
    <Ground color={bg} style={v.page} ms={breathe ? BREATH_MS : undefined}>
      <View style={[v.number, { height: tall + room.top }]} pointerEvents="none"><Rise id={`${s.phase}${two}`} style={{ marginLeft: 22 - size * 0.045 }}><Big size={size} tight={0.8} color={ink} testID="lg3-number" accessibilityRole={resting ? 'timer' : undefined}>{number}</Big></Rise></View>
      <View style={[v.over, { paddingTop: room.top, paddingBottom: room.bottom + 14 }]} pointerEvents="box-none">
        <View style={v.bar} pointerEvents="box-none"><T role="label" color={tone.soft} style={v.fill}>{phaseWord(s)}</T><Daylight /><PauseButton /></View>
        <View style={{ height: tall - 48 }} pointerEvents="none" />
        <ScrollView style={v.fill} contentContainerStyle={v.words} showsVerticalScrollIndicator={false}>
          {s.phase === 'today' ? <><T role="title" accessibilityRole="header">{WORKOUT}</T><T color={tone.soft} style={v.gap}>{planLine(s)}</T><PlanList tight /></>
            : s.phase === 'done' ? <><T role="title" accessibilityRole="header">{s.log.length === totalSets(s) ? 'sets, all done' : 'sets saved so far'}</T><T color={tone.soft} style={v.gap}>{doneLine(s)}</T><DoneList /></>
            : <>
                <T role="title" size={room.short ? 27 : 34} accessibilityRole="header">{resting ? (breathe ? (inward ? 'Breathe in' : 'Breathe out') : 'seconds to rest') : move.name}</T>
                {resting ? <T color={tone.soft}>{`Next, ${next?.m === s.m ? `set ${s.set + 2}` : up.name.toLowerCase()}. ${up.cues[0].say}.`}</T> : <><T color={tone.soft}>{s.phase === 'ready' ? move.setUp : `${move.cues[0].say}. ${room.short ? '' : move.cues[0].more}`}</T><View style={v.marks}><SetMarks label /></View></>}
                {resting ? <View style={v.pair}><Soft label={breathe ? 'Stop the pace' : 'Breathe with me'} icon="activity" onPress={() => setBreathe(!breathe)} testID="lg3-breathe" />{s.note ? <Undo /> : null}</View> : null}
              </>}
        </ScrollView>
        {live ? <View style={v.controls}><Stepper what="reps" size={34} buttons={52} /><Stepper what="kg" size={34} buttons={52} /></View> : s.phase === 'today' ? <ShortSwitch plain style={v.left} /> : <Undo />}
        {s.phase === 'today' ? <Main label="Start legs and arms" onPress={() => act({ type: 'begin' })} /> : s.phase === 'done' ? <Main label="Back to today" onPress={() => act({ type: 'again' })} /> : s.phase === 'ready' ? <Main label="Start this set" onPress={() => act({ type: 'go' })} />
          : resting ? <Main label={next?.m === s.m ? `Start set ${s.set + 2}` : `Go to ${up.name.toLowerCase()}`} onPress={() => act({ type: 'skip' })} /> : <Main icon="check" label="Save this set" onPress={() => act({ type: 'log' })} />}
      </View>
      <Paused />
    </Ground>
  );
}
const v = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' }, fill: { flex: 1 }, number: { position: 'absolute', left: 0, right: -120, top: 0, justifyContent: 'flex-end', overflow: 'hidden' }, over: { ...StyleSheet.absoluteFill, paddingHorizontal: 22 }, bar: { flexDirection: 'row', alignItems: 'center', minHeight: 48, marginRight: -10 },
  words: { flexGrow: 1, paddingTop: 14 }, gap: { marginBottom: 14 }, marks: { marginTop: 10 }, pair: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 14 }, controls: { flexDirection: 'row', gap: 18, marginBottom: 14, marginTop: 6 }, left: { alignSelf: 'flex-start', marginBottom: 6 },
});
