// Set filmed. The body turns to you and stands at ease, and the set is drawn as one line across the screen: every rep in its
// own depth and its own time, its number arriving as the line passes. Then everything is still. The film is already where the
// review will find it, whichever way the person leaves; deleting it can be undone right here.
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import { standPose } from './figure/poses';
import { easeView } from './scanLayout';
import { liftingSeconds, repsText, setLine } from './scanModel';
import { Arrives, Drawn, Page, TopRow, useDrawn, useRoom, useStage, useStepName, useTall } from './ScanParts';
import { scan } from './scan.tokens';
import { tone } from './tone.tokens';
import { Button, Changed, W } from './ui';

const M = scan.motion, G = tone.space, L = scan.curve;

export function ScanDone({ reps, gone, onDelete, onReview, onAnother, onClose }: { reps: number; gone: boolean; onDelete: (deleted: boolean) => void; onReview: () => void; onAnother: () => void; onClose: () => void }) {
  const { compact, large } = useFlowEnv(), size = useTall(), stage = useStage(), reduce = useReduceMotion(), [room, onRoom] = useRoom();
  const title = gone ? 'You still did the set.' : 'Well done.\nYour set is filmed.';
  useStepName(gone ? 'Film deleted' : 'Well done. Your set is filmed. Your replay is ready.');
  useEffect(() => { if (room && room.height > 0) stage.show({ pose: standPose().row, view: easeView({ ...room, height: room.height - G.s8 }), breathe: true, glideMs: M.glideMs, still: 'front' }); }, [room, stage]);
  // One light touch when the line has been drawn to its end.
  useEffect(() => { if (reduce) return undefined; const timer = setTimeout(() => haptic('light'), M.penWaitMs + M.penMs); return () => clearTimeout(timer); }, [reduce]);
  return (
    <Page testID="scan-done">
      <TopRow onClose={onClose} closeLabel="Close" />
      <View style={s.words} accessibilityLiveRegion="polite">
        <W kind={size === 'tall' ? 'display' : 'title'} cap={size === 'short' ? 1.1 : undefined} accessibilityRole="header" testID="scan-done-title">{title}</W>
        <W ink="soft" cap={size === 'short' ? 1.35 : 1.6} testID="scan-done-sub">{gone ? 'It counts just the same without a film.' : `${repsText(reps)} in ${liftingSeconds(reps)} seconds, ready to watch.`}</W>
      </View>
      <View onLayout={onRoom} style={[s.room, { minHeight: scan.room.done[size] }]} />
      <SetLine reps={reps} gone={gone} onUndo={() => onDelete(false)} />
      <View style={s.bottom}>
        {gone ? (
          <>
            <Button label="Film another set" onPress={onAnother} testID="scan-again" />
            <Button kind="word" label="Back to form review" onPress={onClose} testID="scan-back" />
          </>
        ) : (
          <>
            <Button label="See your replay" onPress={onReview} testID="scan-review" />
            <View style={[s.row, large && s.wrap]}>
              <Button kind="word" label="Film another set" onPress={onAnother} testID="scan-again" style={compact ? s.tight : null} />
              <Button kind="word" label="Delete film" accessibilityHint="You can undo this" onPress={() => onDelete(true)} testID="scan-delete" style={compact ? s.tight : null} />
            </View>
          </>
        )}
      </View>
    </Page>
  );
}

function SetLine({ reps, gone, onUndo }: { reps: number; gone: boolean; onUndo: () => void }) {
  const { width, gutter } = useFlowEnv(), size = width < scan.narrow ? 'short' : 'tall', height = L.height[size];
  const line = useMemo(() => setLine(width, reps), [reps, width]), drawn = useDrawn({ ms: M.penMs, wait: M.penWaitMs, on: !gone });
  return (
    <View style={{ marginHorizontal: -gutter }}>
      <View testID="scan-print" accessible={!gone} accessibilityRole="image" accessibilityElementsHidden={gone} accessibilityLabel={`Your set as one line. ${reps === 1 ? 'One curve shows' : `${reps} curves show`} how low you went and how long each rep took.`}>
        <Svg width={width} height={height}><Drawn drawn={drawn} d={line.d} length={line.length} strokeWidth={L.line} /></Svg>
      <View style={{ height: L.number }}>
        {line.middles.map((x, index) => (
          <Arrives key={x} drawn={drawn} at={line.at[index]} from={gone ? 0 : L.waiting} style={[s.number, { left: x - G.s20, width: G.s40 }]}><W kind="label" cap={1.2} center>{index + 1}</W></Arrives>
        ))}
      </View>
        <W kind="small" ink="soft" cap={1.3} center style={gone ? s.away : null}>How low you went, rep by rep</W>
      </View>
      {/* Undo stands where the line was. */}
      {gone ? <View style={[s.changed, { paddingHorizontal: gutter }]}><Changed text="Film deleted." onUndo={onUndo} testID="scan-delete-undo" /></View> : null}
    </View>
  );
}

const s = StyleSheet.create({
  changed: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' }, away: { opacity: 0 },
  words: { gap: G.s6 }, room: { flex: 1, pointerEvents: 'none' }, number: { position: 'absolute', top: 0 }, bottom: { gap: G.s4, paddingTop: G.s12 },
  row: { flexDirection: 'row', justifyContent: 'space-between' }, wrap: { flexWrap: 'wrap' }, tight: { paddingHorizontal: G.s4 },
});
