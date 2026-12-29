// 1. One number fills the screen. The color owns everything and can be read from the far side of a room.
// New: turn the picture sideways, for a phone propped against a wall. While you rest, the blue slowly clears until it is the getting-ready color.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useFlow } from './flow';
import { Big, Daylight, Ground, Main, PauseButton, Rise, Round, Soft, Stepper, T, Undo, restShare } from './kit';
import { moveOf, nextOf, phaseWord, setsOf, shown, totalSets } from './model';
import { DoneList, Paused, PlanList, ShortSwitch, doneLine, planLine } from './parts';
import { mix } from './tokens';

export function V1() {
  const { s, act, tone, toneFor, room } = useFlow(), [side, setSide] = useState(false), move = moveOf(s), resting = s.phase === 'rest', next = nextOf(s);
  const bg = resting ? mix(tone.bg, toneFor('ready').bg, 1 - restShare(s.restLeft, s.restFull)) : tone.bg, live = s.phase !== 'today' && s.phase !== 'done';
  const number = String(resting ? s.restLeft : shown(s).reps), size = Math.min(room.w * (number.length > 1 ? 0.78 : 0.98), room.h * (room.short ? 0.36 : 0.4)), upNext = next ? moveOf(s, next.m) : move;
  const main = s.phase === 'ready' ? <Main label="Start this set" onPress={() => act({ type: 'go' })} /> : resting ? <Main label={next?.m === s.m ? `Start set ${s.set + 2}` : `Go to ${upNext.name.toLowerCase()}`} onPress={() => act({ type: 'skip' })} /> : <Main label="Save this set" icon="check" onPress={() => act({ type: 'log' })} />;
  const title = resting ? `Next: ${next?.m === s.m ? `set ${s.set + 2}` : upNext.name.toLowerCase()}` : move.name, line = resting ? 'seconds of rest left' : `${move.side ? 'each side, ' : 'reps, '}set ${s.set + 1} of ${setsOf(s)}`;

  if (live && side) {
    const big = Math.min(room.w * 1.02, room.h * (number.length > 1 ? 0.44 : 0.56));
    return (
      <Ground color={bg} style={v.fill} ms={1000}>
        <View style={[v.turned, { width: room.h, height: room.w, left: (room.w - room.h) / 2, top: (room.h - room.w) / 2 }]} testID="lg3-sideways">
          <View style={v.turnedNumber}><Big size={big} tight={0.9} accessibilityLabel={`${number} ${line}`}>{number}</Big></View>
          <View style={v.turnedSide}>
            <T role="label" color={tone.soft}>{phaseWord(s)}</T><T role="head">{title}</T><T color={tone.soft}>{line}</T>
            <View style={v.air} />{main}<Soft plain label="Turn it upright" icon="rotate-ccw" onPress={() => setSide(false)} testID="lg3-upright" />
          </View>
        </View>
        <Paused />
      </Ground>
    );
  }
  return (
    <Ground color={bg} style={[v.fill, v.page, { paddingTop: room.top, paddingBottom: room.bottom + 14 }]} ms={resting ? 1000 : undefined}>
      <View style={v.bar}><T role="label" color={tone.soft} style={v.air}>{phaseWord(s)}</T>{live ? <Round bare size={48} icon="rotate-cw" label="Turn sideways, to read from far away" onPress={() => setSide(true)} testID="lg3-turn" /> : null}<Daylight /><PauseButton /></View>
      {s.phase === 'today' ? (
        <>
          <ScrollView contentContainerStyle={v.middle} showsVerticalScrollIndicator={false}>
            <View><Big size={room.short ? 118 : 156} tight={0.94} accessibilityLabel={planLine(s)}>{s.short ? 9 : 18}</Big><T role="lead">{`minutes of ${'legs and arms'}`}</T></View>
            <PlanList />
          </ScrollView>
          <ShortSwitch plain /><Main label="Start legs and arms" onPress={() => act({ type: 'begin' })} />
        </>
      ) : s.phase === 'done' ? (
        <>
          <ScrollView contentContainerStyle={v.middle} showsVerticalScrollIndicator={false}>
            <View><Big size={room.short ? 118 : 156} tight={0.94} accessibilityLabel={doneLine(s)}>{s.log.length}</Big><T role="lead">{`of ${totalSets(s)} sets, all saved`}</T></View>
            <DoneList />
          </ScrollView>
          <Undo style={v.back} /><Main label="Back to today" onPress={() => act({ type: 'again' })} />
        </>
      ) : (
        <>
          <View style={v.number}><Rise id={s.phase}><Big size={size} accessibilityRole={resting ? 'timer' : undefined} accessibilityLabel={`${number} ${line}`} testID="lg3-number">{number}</Big></Rise></View>
          <View style={v.words}><T role="lead" center>{line}</T><T role="title" size={room.short ? 27 : 32} center accessibilityRole="header">{title}</T>{resting && s.note ? <Undo style={v.middleRow} /> : <T center color={tone.soft} style={v.cue}>{resting ? upNext.setUp : s.phase === 'ready' ? move.setUp : `${move.cues[0].say}.`}</T>}</View>
          <View style={v.controls}><Stepper what="reps" size={30} buttons={52} /><Stepper what="kg" size={30} buttons={52} /></View>
          {main}
        </>
      )}
      <Paused />
    </Ground>
  );
}
const v = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' }, page: { paddingHorizontal: 22 }, bar: { flexDirection: 'row', alignItems: 'center', minHeight: 48 }, air: { flex: 1 },
  middle: { flexGrow: 1, justifyContent: 'space-evenly', gap: 20 }, number: { flex: 1, alignItems: 'center', justifyContent: 'center' }, words: { alignItems: 'center', gap: 2 }, cue: { minHeight: 50, marginTop: 4 }, middleRow: { minHeight: 54 }, back: { marginBottom: 12 },
  controls: { flexDirection: 'row', gap: 18, marginVertical: 14 },
  turned: { position: 'absolute', transform: [{ rotate: '90deg' }], flexDirection: 'row', paddingHorizontal: 44, paddingVertical: 22, gap: 20 }, turnedNumber: { flex: 1.45, alignItems: 'center', justifyContent: 'center' }, turnedSide: { flex: 1, paddingVertical: 6 },
});
