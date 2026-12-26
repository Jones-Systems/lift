// Small movement silhouettes for the starter catalog. Leave unfamiliar
// exercises numbered instead of guessing a pose from a user-supplied name.
const poses = [
  [/^(?:goblet-squat|starter-(?:band-)?squat)$/, [26, 9, 'M24 17L17 29', 'M24 17L32 23L37 17', 'M17 29L30 31L29 42M17 29L11 34L15 42']],
  [/^(?:starter-(?:db-)?split-squat|starter-march)$/, [23, 8, 'M23 16L22 29', 'M23 16L31 24L36 18', 'M22 29L34 28L34 40M22 29L14 38L8 39']],
  [/^(?:dumbbell-hinge|starter-(?:band-hinge|barbell-hinge|barbell-deadlift))$/, [35, 15, 'M28 19L14 26', 'M28 19L30 36', 'M14 26L21 32L20 42M14 26L11 32L10 42']],
  [/^(?:supported-row|starter-(?:db-wide|barbell|band|machine)-row)$/, [36, 15, 'M29 18L14 24', 'M29 18L17 15L20 26M29 18L34 32', 'M14 24L21 31L21 42M14 24L9 34L7 42']],
  [/^starter-(?:(?:db-)?shoulder-press|band-overhead|(?:band-)?pulldown)$/, [24, 12, 'M24 20L24 30', 'M24 20L12 17L12 6M24 20L36 17L36 6', 'M24 30L16 42M24 30L32 42']],
  [/^starter-(?:glute-bridge|single-leg-bridge)$/, [39, 34, 'M32 34L19 26', 'M32 34L20 38', 'M19 26L9 24L6 36']],
  [/^starter-dead-bug$/, [37, 34, 'M30 34L19 34', 'M30 34L30 19M30 34L43 26', 'M19 34L19 21L9 21M19 34L5 30']],
  [/^floor-press$/, [39, 32, 'M31 33L18 32', 'M30 33L30 16', 'M18 32L11 21L5 33']],
  [/^starter-bird-dog$/, [34, 19, 'M27 22L15 23', 'M27 22L28 35M27 22L43 22', 'M15 23L4 22M15 23L14 34L6 34']],
  [/^starter-push-up$/, [40, 21, 'M32 23L18 27', 'M32 23L34 36', 'M18 27L5 36']],
];

export function figure(id, number) {
  const pose = poses.find(([pattern]) => pattern.test(id))?.[1];
  if (!pose) return number;
  const [x, y, torso, arms, legs] = pose;
  return `<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <path d="${legs}" stroke="var(--form-art-trousers)" stroke-width="5"/>
    <path d="${torso}" stroke="var(--form-art-shirt)" stroke-width="9"/>
    <path d="${arms}" stroke="var(--form-art-skin)" stroke-width="4"/>
    <circle cx="${x}" cy="${y}" r="5" fill="var(--form-art-shoe)"/></svg>`;
}
