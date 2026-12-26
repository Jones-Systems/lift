// Filming a set, from the tips to the finish. A design with sample data: no camera is opened and nothing is asked for.
// Stepping into view, filming and the finish share one room and one figure, so each step carries on from the last.
import { useCallback, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LightBackdrop } from '../../shared/light';
import { useFlowEnv } from '../kit';
import type { KeptCue } from './reviewModel';
import { ScanDone } from './ScanDone';
import { ScanFrame } from './ScanFrame';
import { ScanGuide } from './ScanGuide';
import { ScanLive } from './ScanLive';
import { roomLayout } from './scanLayout';
import { REPS, type LiftFrame } from './scanModel';
import { scan } from './scan.tokens';

export type ScanStep = 'guide' | 'frame' | 'live' | 'done';

export function ScanFlow({ step, onStep, onClose, onReview, onFilmed }: {
  step: ScanStep; onStep: (step: ScanStep) => void; onClose: () => void; onReview: () => void;
  /** The set just filmed, by its number of reps; null when that film is deleted. */
  onFilmed: (reps: number | null) => void;
  /** The cue kept from the last set, if any. */
  kept: KeptCue | null;
}) {
  const { width, height, large } = useFlowEnv();
  const { top, bottom } = useSafeAreaInsets();
  const layout = useMemo(() => roomLayout(width, height, { top, bottom }, large), [bottom, height, large, top, width]);
  // Opened straight on the finish (a gallery link), the whole sample set has been filmed.
  const [reps, setReps] = useState(REPS.length);
  // The pose filming stopped in, so finishing in the middle of a rep stands up from there.
  const lastPose = useRef<LiftFrame | null>(null);

  const toFrame = useCallback(() => { lastPose.current = null; onStep('frame'); }, [onStep]);
  const toGuide = useCallback(() => { lastPose.current = null; onStep('guide'); }, [onStep]);
  const toLive = useCallback(() => onStep('live'), [onStep]);
  const toDone = useCallback((count: number) => { setReps(count); onFilmed(count); onStep('done'); }, [onFilmed, onStep]);

  return (
    <View testID="body-scan" style={s.screen}>
      {step === 'guide' ? <><LightBackdrop /><ScanGuide insetTop={top} insetBottom={bottom} onOpen={toFrame} onClose={onClose} /></> : null}
      {step === 'frame' ? <ScanFrame layout={layout} onStart={toLive} onClose={onClose} /> : null}
      {step === 'live' ? <ScanLive layout={layout} lastPose={lastPose} onDone={toDone} onClose={onClose} onGuide={toGuide} /> : null}
      {step === 'done' ? <ScanDone layout={layout} reps={reps} lastPose={lastPose} onReview={onReview} onAgain={toFrame} onClose={onClose} /> : null}
    </View>
  );
}

const s = StyleSheet.create({ screen: { flex: 1, overflow: 'hidden', backgroundColor: scan.color.floor } });
