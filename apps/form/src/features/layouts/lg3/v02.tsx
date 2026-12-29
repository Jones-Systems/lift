// 2. The color is an amount. It rises with every rep and sinks as a rest runs out, and the words stay readable on both sides of it.
// New: tap anywhere on the page to count a rep, without looking for a button.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { haptic } from '../../shared/motion';
import { useFlow } from './flow';
import { Big, Daylight, Main, PauseButton, SetMarks, Stepper, T, Undo, restShare } from './kit';
import { clock, moveOf, nextOf, phaseWord, totalSets, WORKOUT } from './model';
import { fade } from './motion';
import { DoneList, Paused, PlanList, ShortSwitch, doneLine, planLine } from './parts';
import { mix, type Tone } from './tokens';

export function V2() {
  const { s, act, toneFor, room } = useFlow(), low = toneFor(s.phase === 'today' ? 'ready' : s.phase), high = { ...low, bg: mix(low.bg, '#fefefc', 0.72), lift: '#fcfbf7' };
  const target = moveOf(s).reps, foot = room.bottom + 14 + 64 + 14 + (room.short ? 60 : 72) + 16, roof = room.h, [list, setList] = useState(room.h * 0.45);
  const share = s.phase === 'done' ? 1 : s.phase === 'rest' ? restShare(s.restLeft, s.restFull) * (1 - (room.top + 48 + 74 * Math.min(room.text, 1.6)) / (roof - foot)) : s.phase === 'work' ? Math.min(1, s.count / target) * 0.94 : s.phase === 'today' ? (s.short ? 0 : (roof - list - foot) / (roof - foot)) : 0, level = foot + (roof - foot) * share;
  const next = nextOf(s), main = s.phase === 'today' ? <Main tone={low} label="Start legs and arms" onPress={() => act({ type: 'begin' })} /> : s.phase === 'ready' ? <Main tone={low} label="Start this set" onPress={() => act({ type: 'go' })} /> : s.phase === 'work' ? <Main tone={low} icon="check" label={s.count ? `Save ${s.reps} reps` : 'Save this set'} onPress={() => act({ type: 'log' })} />
    : s.phase === 'rest' ? <Main tone={low} label={next?.m === s.m ? `Start set ${s.set + 2}` : `Go to ${moveOf(s, next?.m).name.toLowerCase()}`} onPress={() => act({ type: 'skip' })} /> : <Main tone={low} label="Back to today" onPress={() => act({ type: 'again' })} />;
  const live = s.phase !== 'today' && s.phase !== 'done';
  return (
    <View style={[v.fill, { backgroundColor: high.bg }, fade(room.calm, 'background-color')]}>
      <Words tone={high} foot={foot} onList={setList} />
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[v.level, { height: level, backgroundColor: low.bg }, fade(room.calm, 'height, background-color', s.phase === 'rest' ? 1000 : 520)]}>
        <View style={[v.under, { height: room.h }]}><Words tone={low} foot={foot} copy /></View>
      </View>
      {s.phase === 'work' ? <Pressable accessibilityRole="button" accessibilityLabel={`Count a rep. ${s.count} so far`} testID="lg3-count" onPress={() => { haptic('selection'); act({ type: 'count', by: 1 }); }} style={[v.touch, { top: room.top + 52, bottom: foot }]} /> : null}
      <View style={[v.top, { top: room.top }]} pointerEvents="box-none"><Daylight tone={share > 0.93 ? low : high} /><PauseButton tone={share > 0.93 ? low : high} /></View>
      <View style={[v.foot, { height: foot, paddingBottom: room.bottom + 14 }]} pointerEvents="box-none">
        {live ? <View style={v.controls}><Stepper tone={low} what="reps" size={30} buttons={52} /><Stepper tone={low} what="kg" size={30} buttons={52} /></View> : s.phase === 'today' ? <ShortSwitch tone={low} style={v.center} /> : <Undo tone={low} style={v.center} />}
        {main}
      </View>
      {s.phase === 'rest' && s.note ? <View style={[v.note, { bottom: foot + 8 }]}><Undo tone={level > foot + 70 ? low : high} /></View> : null}
      <Paused />
    </View>
  );
}

/** The page's words. They are drawn twice, once in the colors of each side, and the level cuts between the two. */
function Words({ tone, foot, copy, onList }: { tone: Tone; foot: number; copy?: boolean; onList?: (y: number) => void }) {
  const { s, room } = useFlow(), move = moveOf(s), next = nextOf(s), up = next ? moveOf(s, next.m) : move, side = move.side ? ' each side' : '';
  const size = room.short ? 176 : 248;
  return (
    <View style={[v.words, { paddingTop: room.top, paddingBottom: foot + 10 }]}>
      <View style={v.state}><T role="label" color={tone.soft}>{phaseWord(s)}</T></View>
      {s.phase === 'today' ? <View style={v.spread}><View><T role="title" size={room.short ? 34 : 42} color={tone.fg} accessibilityRole="header">{WORKOUT}</T><T color={tone.soft}>{planLine(s)}</T></View><View onLayout={(e) => onList?.(e.nativeEvent.layout.y + room.top + 48 - (room.short || room.big ? 12 : 24))}><PlanList tone={tone} /></View></View>
        : s.phase === 'done' ? <View style={v.spread}><View><T role="title" size={room.short ? 34 : 42} color={tone.fg} accessibilityRole="header">{s.log.length === totalSets(s) ? 'That’s all of it' : 'Saved so far'}</T><T color={tone.soft}>{doneLine(s)}</T></View><DoneList tone={tone} /></View>
        : <>
            <T role="head" color={tone.fg} accessibilityRole="header">{s.phase === 'rest' ? `Next, ${next?.m === s.m ? `set ${s.set + 2}` : up.name.toLowerCase()}` : move.name}</T>
            <T color={tone.soft} style={v.cue}>{s.phase === 'rest' ? up.cues[0].say : s.phase === 'ready' ? move.setUp : s.count >= move.reps ? 'That’s the set. Save it, or keep counting.' : `${move.cues[0].say}.`}</T>
            <View style={v.fill} />
            <View><Big size={s.phase === 'rest' ? size * 0.72 : size} tight={0.84} color={tone.fg} testID={copy ? undefined : 'lg3-number'} accessibilityRole={s.phase === 'rest' ? 'timer' : undefined}>{s.phase === 'rest' ? clock(s.restLeft) : s.phase === 'work' && s.count ? s.count : s.phase === 'work' ? 0 : move.reps}</Big>
              <T role="lead" color={tone.fg}>{s.phase === 'rest' ? 'left to rest' : s.phase === 'work' ? (s.count ? `of ${move.reps}${side}` : `of ${move.reps}${side}. Tap to count.`) : `reps${side}`}</T></View>
            <View style={s.phase === 'rest' && s.note ? v.hold : v.marks}>{s.phase === 'rest' ? null : <SetMarks tone={tone} label />}</View>
          </>}
    </View>
  );
}
const v = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' }, level: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' }, under: { position: 'absolute', left: 0, right: 0, bottom: 0 }, touch: { position: 'absolute', left: 0, right: 0 },
  top: { position: 'absolute', right: 14, flexDirection: 'row' }, foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 22, justifyContent: 'flex-end', gap: 14 }, controls: { flexDirection: 'row', gap: 18 }, center: { alignSelf: 'center' },
  words: { ...StyleSheet.absoluteFill, paddingHorizontal: 24 }, state: { minHeight: 48, justifyContent: 'center' }, spread: { flex: 1, justifyContent: 'space-evenly' }, cue: { marginTop: 2, minHeight: 50, paddingRight: 30 }, marks: { marginTop: 14, minHeight: 24 }, hold: { height: 66 }, note: { position: 'absolute', left: 24, right: 24 },
});
