// Z0 seam stub. Lane I3 replaces this whole body (keep the props contract and the fixed testIDs below);
// lane I2 renders it for the `{ name: 'recap'; id }` Progress route when the session is ready and legacy.
// Fixed testIDs: screen-recap (root), a-recap-title, a-recap-view, a-recap-week; Nav back label 'Progress' (a-back).
import type { AppMode, Exercise, WorkoutSession } from '../../api/domain';
import { Gutter, Nav, PlainAction, PrimaryAction, Screen, Title } from '../shared/ui';

export function FinishRecap({ onViewWorkout, onThisWeek, onBack }: {
  session: WorkoutSession; appMode: AppMode; exercises: Record<string, Exercise>; loadUnit: 'kg' | 'lb';
  onViewWorkout: () => void; onThisWeek: () => void; onBack: () => void;
  /** I3 reports the dock container height (pt) on layout change; I2 raises the toast offset. */
  onDockHeight?: (height: number) => void;
}) {
  return (
    <Screen testID="screen-recap" footerInset="none" nav={<Nav back="Progress" onBack={onBack} />}
      footer={<>
        <PrimaryAction label="View workout" captureId="a-recap-view" onPress={onViewWorkout} />
        <PlainAction label="This week" captureId="a-recap-week" onPress={onThisWeek} chevron={null} placement="centered" />
      </>}>
      <Gutter><Title text="Workout saved." testID="a-recap-title" /></Gutter>
    </Screen>
  );
}
