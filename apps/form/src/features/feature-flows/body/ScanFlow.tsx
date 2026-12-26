// Filming a set, from the tips to the finish. A design with sample data: no camera is opened and nothing is asked for.
// Stepping into view, filming and the finish share one room and one figure, so each step carries on from the last.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LightBackdrop } from '../../shared/light';
import { useFlowEnv } from '../kit';
import type { KeptCue } from './reviewModel';
import { ScanDone } from './ScanDone';
import { ScanFrame } from './ScanFrame';
import { ScanGuide } from './ScanGuide';
import { ScanLive, type LastPose } from './ScanLive';
import { roomLayout } from './scanLayout';
import { REPS, SAY } from './scanModel';
import { useScanVoice } from './scanVoice';
import { scan } from './scan.tokens';

export type ScanStep = 'guide' | 'frame' | 'live' | 'done';

export function ScanFlow({ step, onStep, onClose, onReview, onFilmed, kept }: {
  step: ScanStep; onStep: (step: ScanStep) => void; onClose: () => void; onReview: () => void;
  /** The set just filmed, by its number of reps; null when that film is deleted. */
  onFilmed: (reps: number | null) => void;
  /** The cue kept from the last set, if any. */
  kept: KeptCue | null;
}) {
  const { width, height, gutter, large } = useFlowEnv();
  const { top, bottom } = useSafeAreaInsets();
  const layout = useMemo(() => roomLayout(width, height, { top, bottom }, gutter, large), [bottom, gutter, height, large, top, width]);
  // Opened straight on the finish (a gallery link), the whole sample set has been filmed.
  const [reps, setReps] = useState(REPS.length);
  // Reps filmed before a pause. They wait here while the person gets back into view, and any way out keeps them.
  const [banked, setBanked] = useState(0);
  const [goesOn, setGoesOn] = useState(false);
  const [gone, setGone] = useState(false);
  const lastPose = useRef<LastPose | null>(null);
  const voice = useScanVoice();
  const { hush } = voice;
  useEffect(() => { if (step === 'guide' || step === 'done') hush(); }, [hush, step]);
  const cue = useMemo(() => (kept ? [`${kept.words}.`] : SAY.cue), [kept]);

  const toFrame = () => { lastPose.current = null; setGoesOn(false); onStep('frame'); };
  const another = () => { setBanked(0); setGone(false); toFrame(); };
  const toLive = useCallback(() => onStep('live'), [onStep]);
  const toDone = useCallback((count: number) => { setReps(count); setBanked(0); setGone(false); onFilmed(count); onStep('done'); }, [onFilmed, onStep]);
  const carryOn = (count: number) => { setBanked(count); setGoesOn(true); onStep('frame'); };
  /** Leaves with what has been filmed so far, if anything, already where the review will find it. */
  const leave = (count: number) => { if (count > 0) onFilmed(count); onClose(); };
  const leaveFinish = (go: () => void) => { if (!gone) onFilmed(reps); go(); };

  return (
    <View testID="body-scan" style={s.screen}>
      {step === 'guide' ? <><LightBackdrop /><ScanGuide insetTop={top} insetBottom={bottom} kept={kept} onOpen={toFrame} onClose={() => leave(banked)} /></> : null}
      {step === 'frame' ? <ScanFrame layout={layout} voice={voice} banked={banked} goesOn={goesOn} onStart={toLive} onClose={() => leave(banked)} /> : null}
      {step === 'live' ? (
        <ScanLive layout={layout} voice={voice} banked={banked} cue={cue} lastPose={lastPose} onDone={toDone} onCarryOn={carryOn} onLeave={leave}
          onGuide={(count) => { setBanked(count); onStep('guide'); }} />
      ) : null}
      {step === 'done' ? (
        <ScanDone layout={layout} reps={reps} lastPose={lastPose} onReview={() => leaveFinish(onReview)} onAnother={another} onClose={() => leaveFinish(onClose)}
          onDeleted={() => { setGone(true); onFilmed(null); }} />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({ screen: { flex: 1, overflow: 'hidden', backgroundColor: scan.color.floor } });
