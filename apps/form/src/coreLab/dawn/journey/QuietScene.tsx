import type { SceneProps } from '../../contract';
import { Turnable } from './Turnable';
import { Deep } from './ui';

/** Screens shared with other designs ask for a scene. This design answers with the person doing the exercise, or with nothing. */
export function QuietScene({ kind, height, reduced, movement = 'squat' }: SceneProps) {
  if (kind !== 'practice') return null;
  return (
    <Deep style={{ height }}>
      <Turnable move={{ movement, id: movement, name: 'Practice' }} playing={!reduced} rounds={3} hint={false} label="A person showing the exercise" />
    </Deep>
  );
}
