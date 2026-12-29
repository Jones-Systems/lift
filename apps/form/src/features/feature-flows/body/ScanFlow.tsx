// Filming a set, from the tips to the finish. A design with sample data: no camera is opened and nothing is asked for.
// One ground and one 3D body stay behind all four steps, so each step carries on from the last.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFlowEnv } from '../kit';
import type { KeptCue } from './reviewModel';
import { ScanCount } from './ScanCount';
import { ScanDone } from './ScanDone';
import { ScanFrame } from './ScanFrame';
import { ScanGuide } from './ScanGuide';
import { ScanLive } from './ScanLive';
import { AS_PLANNED, changeWay, inLines, kgText, liftText, nowText, quietFor, REPS, SAY, solveSome, type Way } from './scanModel';
import { StageBody, StageProvider, useMemoStage } from './ScanParts';
import { useScanVoice } from './scanVoice';
import { scan } from './scan.tokens';
import { tone } from './tone.tokens';
import { Ground } from './ui';

export type ScanStep = 'guide' | 'frame' | 'live' | 'done';

export function ScanFlow({ step, onStep, onClose, onReview, onFilmed, kept }: {
  step: ScanStep; onStep: (step: ScanStep) => void; /** `stopped`: a set was ended early, for whatever reason. */ onClose: (stopped?: boolean) => void; onReview: () => void;
  /** The set just filmed, by its number of reps and what was lifted ("55 kg"); null when that film is deleted. */
  onFilmed: (reps: number | null, load?: string) => void;
  /** The cue kept from the last set, if any. */
  kept: KeptCue | null;
}) {
  const stage = useMemoStage(), { large } = useFlowEnv();
  // Opened straight on the finish (a gallery link), the whole sample set has been filmed.
  const [reps, setReps] = useState(REPS.length);
  // Reps filmed before a pause. They wait here while the person gets back into view, and any way out keeps them.
  const [banked, setBanked] = useState(0);
  const [goesOn, setGoesOn] = useState(false);
  const [gone, setGone] = useState(false);
  // How the set is done, change by change, and the last change with its way back until filming goes on.
  const [ways, setWays] = useState<readonly Way[]>(AS_PLANNED);
  const [changed, setChanged] = useState<{ text: string; before: readonly Way[] } | null>(null);
  // Reps counted by hand, all of them, once the person goes on without filming; null while the camera counts.
  const [byHand, setByHand] = useState<number | null>(null);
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
  // The next set starts with what was lifted last.
  const another = () => { setBanked(0); setGone(false); setByHand(null); setWays((now) => changeWay(now, 0, {})); setChanged(null); toFrame(); };
  const toLive = useCallback(() => { setChanged(null); onStep('live'); }, [onStep]);
  const toDone = useCallback((count: number) => { setReps(count); setBanked(0); setGone(false); onFilmed(count, liftText(ways, count)); onStep('done'); }, [onFilmed, onStep, ways]);
  const carryOn = (count: number) => { setBanked(count); setGoesOn(true); onStep('frame'); };
  /** A change at the bar takes a while, so filming waits for "Start" again. What changed is said there, with Undo. */
  const change = (next: Partial<Pick<Way, 'kg' | 'box'>>, count: number) => {
    const after = changeWay(ways, count, next);
    setBanked(count); setWays(after); setChanged({ before: ways, text: `Now ${next.kg === undefined ? 'to a box' : kgText(next.kg)}${count > 0 && !large ? `, from rep ${count + 1}` : ''}.` }); toFrame();
  };
  const undoChange = () => { if (changed) setWays(changed.before); setChanged(null); };
  const unfilmed = (count: number) => { setReps(count); setBanked(0); setByHand(count); if (count > 0) onFilmed(count, liftText(ways, count)); };
  const counted = (count: number) => { setByHand(count); setGone(false); onStep('done'); };
  /** Leaves with what has been filmed so far, if anything, already where the review will find it. */
  const leave = (count: number, stopped = false) => { if (count > 0) onFilmed(count, liftText(ways, count)); onClose(stopped); };
  const leaveFinish = (go: () => void) => { if (!gone && reps > 0) onFilmed(reps, liftText(ways, reps)); go(); };
  /** Deleting takes effect at once, and Undo beside it brings the film back. */
  const setDeleted = (deleted: boolean) => { setGone(deleted); onFilmed(deleted ? null : reps, liftText(ways, reps)); };
  const now = nowText(ways);

  return (
    <View testID="body-scan" style={s.screen}>
      <Ground {...scan.light} />
      <StageBody stage={stage} />
      <StageProvider value={stage}>
        <View style={s.column}>
          {step === 'guide' ? <ScanGuide kept={kept} lift={now} onOpen={toFrame} onClose={() => leave(banked)} /> : null}
          {step === 'frame' ? <ScanFrame voice={voice} lift={now} changed={changed ? { text: changed.text, onUndo: undoChange } : null} banked={banked} goesOn={goesOn} onStart={toLive} onClose={() => leave(banked)} /> : null}
          {step === 'live' && byHand !== null ? <ScanCount start={byHand} filmed={reps} lift={now} onDone={counted} onClose={() => onClose(true)} /> : null}
          {step === 'live' && byHand === null ? (
            <ScanLive voice={voice} banked={banked} cue={cue} lift={now} way={ways[ways.length - 1]} onDone={toDone} onCarryOn={carryOn} onChange={change} onUnfilmed={unfilmed} onLeave={(count) => leave(count, true)} onGuide={(count) => { setBanked(count); onStep('guide'); }} />
          ) : null}
          {step === 'done' ? <ScanDone reps={reps} total={byHand ?? reps} lift={liftText(ways, byHand ?? reps)} gone={gone} onRecount={() => onStep('live')} onDelete={setDeleted} onReview={() => leaveFinish(onReview)} onAnother={another} onClose={() => leaveFinish(onClose)} /> : null}
        </View>
      </StageProvider>
    </View>
  );
}

const s = StyleSheet.create({ screen: { flex: 1, overflow: 'hidden', backgroundColor: tone.color.mid }, column: { flex: 1 } });
