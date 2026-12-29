// Filming a set, from the tips to the finish. A design with sample data: no camera is opened and nothing is asked for.
// One ground and one 3D body stay behind all four steps, so each step carries on from the last.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { KeptCue } from './reviewModel';
import { ScanDone } from './ScanDone';
import { ScanFrame } from './ScanFrame';
import { ScanGuide } from './ScanGuide';
import { ScanLive } from './ScanLive';
import { inLines, quietFor, REPS, SAY, solveSome } from './scanModel';
import { StageBody, StageProvider, useMemoStage } from './ScanParts';
import { useScanVoice } from './scanVoice';
import { scan } from './scan.tokens';
import { tone } from './tone.tokens';
import { Ground } from './ui';

export type ScanStep = 'guide' | 'frame' | 'live' | 'done';

export function ScanFlow({ step, onStep, onClose, onReview, onFilmed, kept }: {
  step: ScanStep; onStep: (step: ScanStep) => void; onClose: () => void; onReview: () => void;
  /** The set just filmed, by its number of reps; null when that film is deleted. */
  onFilmed: (reps: number | null) => void;
  /** The cue kept from the last set, if any. */
  kept: KeptCue | null;
}) {
  const stage = useMemoStage();
  // Opened straight on the finish (a gallery link), the whole sample set has been filmed.
  const [reps, setReps] = useState(REPS.length);
  // Reps filmed before a pause. They wait here while the person gets back into view, and any way out keeps them.
  const [banked, setBanked] = useState(0);
  const [goesOn, setGoesOn] = useState(false);
  const [gone, setGone] = useState(false);
  const voice = useScanVoice();
  const { hush } = voice;
  useEffect(() => { if (step === 'guide' || step === 'done') hush(); }, [hush, step]);
  const cue = useMemo(() => (kept ? inLines(`${kept.words}.`) : SAY.cue), [kept]);

  // The reps are worked out while someone reads the tips, a little at a time, so that filming never waits for them.
  const early = step === 'guide' || step === 'frame';
  useEffect(() => {
    if (!early) return undefined;
    let timer = setTimeout(function more() { const rest = quietFor() || solveSome(); if (rest !== null) timer = setTimeout(more, rest); }, scan.motion.solveWaitMs);
    return () => clearTimeout(timer);
  }, [early]);

  const toFrame = () => { setGoesOn(false); onStep('frame'); };
  const another = () => { setBanked(0); setGone(false); toFrame(); };
  const toLive = useCallback(() => onStep('live'), [onStep]);
  const toDone = useCallback((count: number) => { setReps(count); setBanked(0); setGone(false); onFilmed(count); onStep('done'); }, [onFilmed, onStep]);
  const carryOn = (count: number) => { setBanked(count); setGoesOn(true); onStep('frame'); };
  /** Leaves with what has been filmed so far, if anything, already where the review will find it. */
  const leave = (count: number) => { if (count > 0) onFilmed(count); onClose(); };
  const leaveFinish = (go: () => void) => { if (!gone) onFilmed(reps); go(); };
  /** Deleting takes effect at once, and Undo beside it brings the film back. */
  const setDeleted = (deleted: boolean) => { setGone(deleted); onFilmed(deleted ? null : reps); };

  return (
    <View testID="body-scan" style={s.screen}>
      <Ground {...scan.light} />
      <StageBody stage={stage} />
      <StageProvider value={stage}>
        <View style={s.column}>
          {step === 'guide' ? <ScanGuide kept={kept} onOpen={toFrame} onClose={() => leave(banked)} /> : null}
          {step === 'frame' ? <ScanFrame voice={voice} banked={banked} goesOn={goesOn} onStart={toLive} onClose={() => leave(banked)} /> : null}
          {step === 'live' ? (
            <ScanLive voice={voice} banked={banked} cue={cue} onDone={toDone} onCarryOn={carryOn} onLeave={leave} onGuide={(count) => { setBanked(count); onStep('guide'); }} />
          ) : null}
          {step === 'done' ? <ScanDone reps={reps} gone={gone} onDelete={setDeleted} onReview={() => leaveFinish(onReview)} onAnother={another} onClose={() => leaveFinish(onClose)} /> : null}
        </View>
      </StageProvider>
    </View>
  );
}

const s = StyleSheet.create({ screen: { flex: 1, overflow: 'hidden', backgroundColor: tone.color.mid }, column: { flex: 1 } });
