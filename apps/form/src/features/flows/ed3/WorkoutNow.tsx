// The exercise that is on now. The same strip works here, and a change shows on the exercise itself. The button that logs a
// set stands at the bottom of the screen and never moves.
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Figure, hasFigure } from './Figure';
import { currentOf, shownLines, type Action, type State } from './flow';
import { isChanged, moveOf, nowOf, repsNow, repWords, setsWords, weightWords } from './model';
import { Button, Chip, RowAction, T } from './parts';
import { c, look, s } from './tokens';
import { changeWords } from './WorkoutRow';

export function WorkoutNow({ state, act, strip, top, bottom, hideAction, reduceMotion, picture }: { state: State; act: (a: Action) => void; strip: ReactNode; top: number; bottom: number; /** While the keyboard is up. */ hideAction: boolean; reduceMotion: boolean; /** False where large text on a short phone leaves no room for one. */ picture: boolean }) {
  const now = currentOf(state);
  if (!now) {
    return (
      <View testID="ed3-finished" style={[st.column, { paddingTop: top + s.s24, paddingBottom: bottom }]}>
        <View style={st.finish}>
          <T as="number">Workout done</T>
          {state.done.map((r) => <T key={r.key}>{`${moveOf(r.move).name}, ${setsWords(r.sets)} of ${repWords(r)}`}</T>)}
        </View>
        <Button testID="ed3-over" label="Close" onPress={() => act({ type: 'over' })} style={st.close} />
      </View>
    );
  }
  const { line, row, set } = now, move = moveOf(row.move), pictured = picture && hasFigure(move.id), marked = isChanged(line) || line.back, after = shownLines(state).filter((l) => l.key !== line.key && nowOf(l)).map((l) => moveOf(nowOf(l)!.move).name);
  return (
    <View testID="ed3-workout" style={st.column}>
      <View style={pictured ? st.stage : [st.bare, { paddingTop: top }]}>
        {pictured ? <View style={[StyleSheet.absoluteFill, { top }]}><Figure move={move.id} reduceMotion={reduceMotion} label={`${move.name}, shown by a person`} testID="ed3-now-figure" /></View> : null}
        <View style={pictured ? [st.corner, { top: top + s.s4 }] : st.end}><Chip testID="ed3-see-all" label="Whole workout" onPress={() => act({ type: 'leave' })} /></View>
      </View>
      <ScrollView style={pictured ? st.words : st.fill} contentContainerStyle={st.wordsIn}>
        <T as="title" testID="ed3-now-name">{move.name}</T>
        <T as="say">{`Set ${set} of ${row.sets}: ${repsNow(row)}, ${weightWords(row)}`}</T>
        {pictured ? <T>{move.cues[0]}</T> : <View style={st.cues}><T as="hear">{move.cues[0]}</T><T as="hear">{move.cues[1]}</T></View>}
        {marked && state.phase === 'rest' ? (
          <View style={st.mark}><T as="chip" color={c.green} style={st.markWords}>{changeWords(line)}</T>
            <RowAction kind={line.back ? 'redo' : 'undo'} name={move.name} testID={`ed3-${line.back ? 'redo' : 'undo'}-${line.key}`} onPress={() => act({ type: line.back ? 'again' : 'back', key: line.key })} /></View>
        ) : <T as="chip" color={c.soft} numberOfLines={1}>{after.length ? `Then ${after.join(', ').toLowerCase().replace(/romanian/g, 'Romanian')}` : 'Last exercise'}</T>}
      </ScrollView>
      {strip}
      {hideAction ? <View style={st.tight} /> : (
        <View style={[st.actions, { paddingBottom: bottom }]}>
          {set > 1 ? <Button testID="ed3-unlog" tone="quiet" label="Undo set" onPress={() => act({ type: 'unlog' })} /> : null}
          <Button testID="ed3-log" label={`Log set ${set}`} onPress={() => act({ type: 'log' })} disabled={state.note.kind === 'care'} style={st.grow} />
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  column: { flex: 1, width: '100%', maxWidth: s.maxWidth, backgroundColor: look.sky[0] },
  stage: { flex: 1, minHeight: 0 },
  corner: { position: 'absolute', right: s.s12 },
  end: { alignItems: 'flex-end', paddingHorizontal: s.s12, paddingVertical: s.s4 },
  bare: { flexGrow: 0 },
  fill: { flex: 1 },
  cues: { gap: s.s12, paddingVertical: s.s16 },
  words: { flexGrow: 0, flexShrink: 1 },
  wordsIn: { paddingHorizontal: s.s24, paddingBottom: s.s12, gap: s.s4 },
  mark: { flexDirection: 'row', alignItems: 'center', minHeight: s.target },
  markWords: { flex: 1 },
  actions: { flexDirection: 'row', gap: s.s8, paddingHorizontal: s.s12, paddingTop: s.s10 },
  grow: { flex: 1 },
  tight: { height: s.s8 },
  finish: { flex: 1, paddingHorizontal: s.s24, gap: s.s8 },
  close: { marginHorizontal: s.s12 },
});
