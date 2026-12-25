// What Form shows and says while nobody is holding the phone. `show` must read at a glance; `say` stands alone.
import type { ScanReason } from '../scan/bodyScan';
import type { PhoneLevel } from './framing';

export type Prompt = Readonly<{ show: string; say: string }>;

/** The live form of RETAKE_GUIDANCE: the same checks and the same meaning, short enough to act on while standing. */
export const FIX: Readonly<Record<ScanReason, Prompt>> = Object.freeze({
  capture_geometry: { show: 'Use the back camera', say: 'Use the back camera at normal zoom.' },
  no_person: { show: 'Step into view', say: 'Step into view, so the phone can see your whole body.' },
  multiple_people: { show: 'Only you in view', say: 'Make sure only you are in view.' },
  uncertain_person: { show: 'Move to the middle', say: 'Stand in the middle, with a plain background behind you.' },
  missing_landmarks: { show: 'Show head to feet', say: 'Keep your head, hands and feet in view, and uncovered.' },
  low_confidence: { show: 'More light', say: 'Try more light, and clothes that fit close.' },
  out_of_frame: { show: 'Step back', say: 'Step back, so your head, hands and feet all fit.' },
  too_far: { show: 'Step closer', say: 'Come a little closer.' },
  too_close: { show: 'Step back', say: 'Step back.' },
  off_center: { show: 'Phone at hip height', say: 'Move the phone to hip height, and stand in the middle.' },
  not_level: { show: 'Phone isn’t level', say: 'The phone isn’t level. Stand it up straight.' },
  knees_bent: { show: 'Straighten your knees', say: 'Straighten your knees.' },
  leaning: { show: 'Stand up straight', say: 'Stand up straight.' },
  not_facing: { show: 'Face the phone', say: 'Face the phone, with your shoulders square.' },
  not_side_on: { show: 'Turn sideways', say: 'Turn a little more, so your side faces the phone.' },
  arms_position: { show: 'Arms straight out', say: 'Raise both arms straight out to your sides, at shoulder height.' },
  views_disagree: { show: 'Turn sideways', say: 'Stay on the same spot, and turn exactly sideways.' },
});

export const STEP = Object.freeze({
  front_start: { show: 'Walk back', say: 'Walk back at least ten feet, or three meters, and face the phone. Feet hip-width apart. Arms straight out to your sides, palms forward.' },
  side_start: { show: 'Walk back', say: 'Walk back at least ten feet, or three meters, and turn sideways. Let your arms hang.' },
  turn: { show: 'Turn sideways', say: 'Got it. Now turn sideways, so your side faces the phone. Let your arms hang.' },
  step_away: { show: 'Step away, then back', say: 'Got it. Now step away, then come back to the same spot.' },
  front_back: { show: 'Come back', say: 'Come back to the same spot, face the phone, and raise both arms.' },
  side_back: { show: 'Come back', say: 'Come back to the same spot, and turn sideways. Let your arms hang.' },
  side_again: { show: 'Turn sideways', say: 'Turn sideways again. Let your arms hang.' },
  more_room: { show: 'One more step back', say: 'If you have room, take one more step back.' },
  hold_still: { show: 'Hold still', say: 'Hold still.' },
  taking: { show: 'Hold still', say: '' },
  moved: { show: 'Once more', say: 'You moved. Let’s take that one again.' },
  camera_wait: { show: 'Hold on', say: 'Hold on. The camera is catching up.' },
  trouble: { show: 'Come back to the phone', say: 'This is taking a while. Come back to the phone, and try the timer.' },
  timer_front: { show: 'Face the phone', say: 'Walk back and face the phone. Feet hip-width apart. Arms straight out to your sides, palms forward.' },
  timer_again: { show: 'Step away, then back', say: 'Got it. Now step away, come back to the same spot, and raise both arms.' },
  timer_side: { show: 'Turn sideways', say: 'Turn sideways, and let your arms hang.' },
  done: { show: 'All done', say: 'All done. Come back and check your photos.' },
} satisfies Record<string, Prompt>);

export const LEVEL: Readonly<Record<PhoneLevel, string>> = Object.freeze({
  level: 'The phone is level.',
  unknown: 'Stand the phone up straight.',
  top_toward_you: 'Tip the top of the phone toward you.',
  top_away: 'Tip the top of the phone away from you.',
  turn_left: 'Turn the phone a little to the left.',
  turn_right: 'Turn the phone a little to the right.',
});
