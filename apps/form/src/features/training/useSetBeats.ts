// Acknowledged set → one beat (chip check draw, row highlight, first-set figure reaction), one haptic and one
// announcement (D3 §4.7, I1, I4). Nothing here reacts to a tap: a beat exists only because the server acknowledged
// the user's own command, and only while the workout is presented and the app is active.
import { useCallback, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { PerformedSet, WorkoutSession } from '../../api/domain';
import { haptic } from '../shared/motion';
import { TC } from './copy';
import type { SetAck } from './useWorkout';

export type SetBeat = Readonly<{
  seq: number;
  /** `first`: the first acknowledged confirmed set of this session (success + figure reaction). `next`: every later one. */
  kind: 'first' | 'next';
  occurrenceId: string;
  setId: string;
  setNumber: number;
}>;

export function useSetBeats({ initial, presented }: { initial: WorkoutSession; presented: boolean }): {
  beat: SetBeat | null;
  onAcknowledged: (ack: SetAck<PerformedSet>) => void;
} {
  // A session resumed with confirmed sets never replays "first set" in this mount.
  const firstDone = useRef(initial.sets.some((s) => s.status === 'confirmed'));
  const presentedRef = useRef(presented);
  presentedRef.current = presented;
  const [beat, setBeat] = useState<SetBeat | null>(null);

  const onAcknowledged = useCallback((ack: SetAck<PerformedSet>) => {
    if (ack.kind === 'void') return;
    if (ack.set.status !== 'confirmed') return;
    // A value edit of a set that was already confirmed is not a new set.
    if (ack.before?.status === 'confirmed') return;
    const kind: SetBeat['kind'] = firstDone.current ? 'next' : 'first';
    firstDone.current = true; // even when hidden: the chip then shows `done` statically on return
    if (!presentedRef.current) return;
    haptic(kind === 'first' ? 'success' : 'light');
    AccessibilityInfo.announceForAccessibility(TC.setSaved(ack.set.setNumber));
    setBeat((previous) => ({
      seq: (previous?.seq ?? 0) + 1, kind, occurrenceId: ack.set.occurrenceId, setId: ack.set.id, setNumber: ack.set.setNumber,
    }));
  }, []);

  return { beat, onAcknowledged };
}
