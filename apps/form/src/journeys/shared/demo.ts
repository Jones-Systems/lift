import { useState } from 'react';

/** The four key poses every clip exposes, as fractions of its cycle. */
export const keyPoses = ['Start', 'Middle', 'Hold', 'Return'] as const;
/** Reduced motion opens on the held position: the clearest still of the movement. */
const portrait = 2;

/**
 * Playback for a workout demonstration. Frequent controls act instantly; replay
 * restarts the clip from its first frame. Under reduced motion nothing plays and
 * the figure is a still portrait that steps through the key poses by hand.
 */
export function useDemo(quiet: boolean) {
  const [paused, setPaused] = useState(false);
  const [slow, setSlow] = useState(false);
  const [pose, setPose] = useState<number | null>(null);
  const [take, setTake] = useState(0);
  const still = quiet ? pose ?? portrait : pose;
  return {
    quiet, slow, take,
    /** True while the figure holds still, including a stepped key pose. */
    held: quiet || paused || still !== null,
    playing: !quiet && !paused && still === null,
    phase: still === null ? undefined : still / keyPoses.length,
    speed: slow ? 0.5 : 1,
    pose: still === null ? undefined : keyPoses[still],
    poseText: still === null ? undefined : `${keyPoses[still]}, ${still + 1} of ${keyPoses.length}`,
    toggle() {
      if (pose !== null) { setPose(null); setPaused(false); } else setPaused(value => !value);
    },
    replay() { setPose(null); setPaused(false); setTake(n => n + 1); },
    slower() { setSlow(value => !value); },
    step() { setPose(current => ((current ?? (quiet ? portrait : -1)) + 1) % keyPoses.length); },
  };
}
export type Demo = ReturnType<typeof useDemo>;
