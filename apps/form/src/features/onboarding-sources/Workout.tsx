// The first workout, once someone has opened it on purpose. The clock waits until they start it.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../shared/icons';
import { countOf, loadText, planMoves, type Part } from './model';
import type { StepProps } from './questions';
import { R, S, SIZE } from './tokens';
import { Button, Label, Settle, SourceLink, Txt, UndoLine, useLook } from './ui';

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
export function Workout({ a, edits, onClose, top, bottom }: Pick<StepProps, 'a' | 'edits'> & { onClose: () => void; top: number; bottom: number }) {
  const { palette: c } = useLook(), moves = planMoves(a, edits), [index, setIndex] = useState(0), [done, setDone] = useState<Record<string, number>>({}), [running, setRunning] = useState(false), [seconds, setSeconds] = useState(0), [last, setLast] = useState<Part | null>(null);
  const move = moves[index], logged = done[move.part] ?? 0, total = moves.reduce((n, m) => n + m.sets.length, 0), sum = moves.reduce((n, m) => n + (done[m.part] ?? 0), 0), finished = sum === total, timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => { if (!running || finished) return undefined; timer.current = setInterval(() => setSeconds((x) => x + 1), 1000); return () => { if (timer.current) clearInterval(timer.current); }; }, [running, finished]);
  const log = () => { setDone((d) => ({ ...d, [move.part]: logged + 1 })); setLast(move.part); };
  const undo = () => { if (last) setDone((d) => ({ ...d, [last]: Math.max(0, (d[last] ?? 0) - 1) })); setLast(null); };
  return (
    <View style={[s.workout, { paddingTop: top, paddingBottom: bottom + S.s16 }]} testID="sources-workout">
      <View style={s.workoutBar}>
        <Pressable testID="sources-workout-close" accessibilityRole="button" accessibilityLabel="Close workout" onPress={onClose} style={s.icon}><Icon name="x" size="standard" color={c.ink} /></Pressable>
        <Txt role="heading" accessibilityLabel={`Time ${clock(seconds)}`}>{clock(seconds)}</Txt>
        {running && !finished ? <Pressable testID="sources-workout-pause" accessibilityRole="button" accessibilityLabel="Pause" onPress={() => setRunning(false)} style={s.icon}><Icon name="pause" size="standard" color={c.ink} /></Pressable> : <View style={s.icon} />}
      </View>
      <View style={s.track}>{moves.map((m, i) => (
        <Pressable key={m.part} testID={`sources-track-${m.part}`} accessibilityRole="button" accessibilityLabel={`${m.name}, ${done[m.part] ?? 0} of ${m.sets.length} sets`} onPress={() => setIndex(i)} style={s.trackPart}>
          <View style={[s.trackMark, { backgroundColor: i === index ? c.mark : (done[m.part] ?? 0) >= m.sets.length ? c.mark : c.ghost, height: i === index ? S.s12 : S.s6 }]} />
          <View style={s.trackSets}>{m.sets.map((_, n) => <View key={n} style={[s.trackSet, { backgroundColor: n < (done[m.part] ?? 0) ? c.mark : c.ghost }]} />)}</View>
        </Pressable>
      ))}</View>
      <ScrollView style={s.fill} contentContainerStyle={s.workoutBody} showsVerticalScrollIndicator={false}>
        {finished ? (
          <View style={s.gap8}><Txt role="hero" accessibilityRole="header">First workout done</Txt><Txt role="lead" tone="soft">{`${countOf(total, 'set')} across ${countOf(moves.length, 'movement')}, in ${clock(seconds)}. A day or two of mild soreness is common.`}</Txt><SourceLink id="niemeijer" /></View>
        ) : (
          <View key={move.part} style={s.gap8}>
            <Settle><Txt role="title" accessibilityRole="header">{move.name}</Txt></Settle>
            {move.cues.map((cue, i) => <Settle key={cue} order={i + 1} style={s.cue}><Txt role="strong" tone="mark" style={s.cueNumber}>{i + 1}</Txt><Txt style={s.fill}>{cue}</Txt></Settle>)}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sets}>{move.sets.map((x, i) => (
              <View key={i} style={[s.set, { backgroundColor: i < logged ? c.pick : c.raised, borderColor: i === logged ? c.mark : 'transparent', borderWidth: SIZE.stroke }]}>
                <Label role="metaStrong" color={i < logged ? c.onPick : c.soft}>{i < logged ? 'Done' : `Set ${i + 1}`}</Label><Label role="figureSmall" color={i < logged ? c.onPick : c.ink}>{`${x.reps}`}</Label><Label role="meta" color={i < logged ? c.onPickSoft : c.soft}>{`${move.unit} · ${loadText(move, x)}`}</Label>
              </View>
            ))}</ScrollView>
            {last ? <UndoLine text="Set logged." onUndo={undo} testID="sources-workout-undo" /> : <Txt role="meta" tone="soft">Finish each set feeling you could do one or two more.</Txt>}
            <SourceLink id="refalo" />
          </View>
        )}
      </ScrollView>
      {finished ? <Button label="Back to my plan" onPress={onClose} testID="sources-workout-done" />
        : !running ? <Button label={seconds ? 'Continue' : 'Start the clock'} icon="play" onPress={() => setRunning(true)} testID="sources-workout-start" />
          : logged < move.sets.length ? <Button label={`Log set ${logged + 1}`} icon="check" onPress={log} testID="sources-workout-log" />
            : <Button label={`Next: ${moves[moves.findIndex((m) => (done[m.part] ?? 0) < m.sets.length)]?.name ?? ''}`} icon="arrow-right" onPress={() => { setLast(null); setIndex(moves.findIndex((m) => (done[m.part] ?? 0) < m.sets.length)); }} testID="sources-workout-next" />}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, gap8: { gap: S.s8 }, cue: { flexDirection: 'row', gap: S.s12 }, cueNumber: { width: S.s16 }, sets: { gap: S.s8 }, set: { width: SIZE.setCard, borderRadius: R.field, padding: S.s12, gap: S.s8 },
  workout: { flex: 1, paddingHorizontal: S.s24 }, workoutBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -S.s12 }, icon: { width: SIZE.target, height: SIZE.target, alignItems: 'center', justifyContent: 'center' },
  track: { flexDirection: 'row', gap: S.s6, paddingBottom: S.s8 }, trackPart: { flex: 1, minHeight: SIZE.target, justifyContent: 'center', gap: S.s6 }, trackMark: { borderRadius: R.full }, trackSets: { flexDirection: 'row', gap: S.s4 }, trackSet: { flex: 1, height: S.s4, borderRadius: R.full }, workoutBody: { paddingVertical: S.s12 },
});
