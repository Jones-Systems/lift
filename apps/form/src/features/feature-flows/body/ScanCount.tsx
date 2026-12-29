// A set without the camera, counted by hand: one large button, tapped after each rep or all at the end. Nothing is filmed,
// and the screen says so. A tap too many is taken back beside it.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { haptic } from '../../shared/motion';
import { useFlowEnv } from '../kit';
import { readyPose } from './figure/poses';
import { setLayout } from './scanLayout';
import { REPS, repsText, SAY, SET_LINE } from './scanModel';
import { Count, Loud, Page, Steps, TopRow, useRoom, useStage, useStepName, useTall } from './ScanParts';
import { scan } from './scan.tokens';
import { tone } from './tone.tokens';
import { Button, W } from './ui';

const G = tone.space;

export function ScanCount({ start, filmed, lift, onDone, onClose }: {
  /** Reps already done when counting starts, and how many of them are on film. */
  start: number; filmed: number; lift: string; onDone: (reps: number) => void; onClose: () => void;
}) {
  const { width, gutter, compact, large } = useFlowEnv(), size = useTall(), stage = useStage(), [room, onRoom] = useRoom(), [done, setDone] = useState(start);
  const all = done >= REPS.length, layout = useMemo(() => (room ? setLayout(room, gutter, width) : null), [gutter, room, width]);
  useStepName('Counting by hand. Nothing is being filmed.');
  useEffect(() => { if (layout) stage.show({ pose: readyPose().row, bar: true, view: layout.view, breathe: true, glideMs: scan.motion.backMs, still: 'ready' }); }, [layout, stage]);
  const add = (by: 1 | -1) => { const next = Math.min(REPS.length, Math.max(filmed, done + by)); setDone(next); haptic(next >= REPS.length ? 'success' : 'medium'); };
  // Nothing counted is nothing to finish: then this is only a way out.
  const finish = done > 0 ? () => onDone(done) : onClose;
  return (
    <Page testID="scan-by-hand">
      <TopRow onClose={finish} closeLabel={done > 0 ? 'Finish set' : 'Close'}>
        <W kind="strong" cap={compact ? 1 : 1.25} numberOfLines={1}>Not filming</W>
        <W kind="small" ink="soft" cap={1.2} numberOfLines={1} testID="scan-lift">{compact || large ? lift : `${SET_LINE} · ${lift}`}</W>
      </TopRow>
      <Loud lines={all ? SAY.tapped : SAY.tap} testID="scan-words" />
      <View onLayout={onRoom} style={[s.room, { minHeight: scan.room.set[size] }]} accessible accessibilityRole="image" accessibilityLabel="Standing with the bar." />
      {layout ? (
        <View style={[s.side, { left: layout.side.x, top: layout.side.y, width: layout.side.width, height: layout.side.height }]}>
          <Count value={done} width={layout.side.width} height={layout.side.height} label={`${done} of ${repsText(REPS.length)}`} testID="scan-rep-count">
            <W kind="title" ink="soft" cap={size === 'short' ? 1 : scan.count.noteCap}>{`of ${REPS.length} reps`}</W>
          </Count>
        </View>
      ) : null}
      <View style={s.bottom}>
        <Steps done={done} of={REPS.length} label={`${done} of ${REPS.length} reps counted`} />
        <Button label={all ? 'Finish set' : 'Count a rep'} accessibilityHint={all ? undefined : 'Tap after each rep, or tap them all in at the end'} onPress={all ? finish : () => add(1)} testID={all ? 'scan-finish' : 'scan-tap'} style={s.tap} />
        <View style={s.row}>
          <Button kind="word" small={compact && large} label="Take one back" disabled={done <= filmed} onPress={() => add(-1)} testID="scan-tap-back" style={s.half} />
          {all ? null : <Button kind="word" small={compact && large} label={done > 0 ? 'Finish set' : 'Stop here'} onPress={finish} testID="scan-finish" style={s.half} />}
        </View>
      </View>
    </Page>
  );
}

const s = StyleSheet.create({
  room: { flex: 1, pointerEvents: 'none' }, side: { position: 'absolute', justifyContent: 'center', pointerEvents: 'none' },
  bottom: { gap: G.s8 }, tap: { minHeight: scan.tap, marginTop: G.s4 }, row: { flexDirection: 'row', justifyContent: 'space-between' }, half: { flexShrink: 1 },
});
