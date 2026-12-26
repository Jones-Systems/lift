import { Platform } from 'react-native';

/** The parts of an open workout that a reviewer would call different screens. */
export type WorkoutPart = 'Workout' | 'Rest' | 'Paused' | 'Review' | 'Finished';

let part: WorkoutPart = 'Workout';
let inWorkout = false;

// The page around the walkthrough can then say which screen a comment is about. Nothing is sent outside a frame.
function tell(screen: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

/** Call from inside the workout whenever another part of it shows. It keeps quiet while Coach covers the workout. */
export function reportWorkout(next: WorkoutPart) {
  part = next;
  if (inWorkout) tell(part);
}

/** Called by the walkthrough for each screen. An open workout answers with the part it last reported. */
export function reportScreen(screen: string) {
  inWorkout = screen === 'Workout';
  tell(inWorkout ? part : screen);
}
