// Deterministic mapping from a Workout exercise to one of the six lifts the movement engine reviews. A name
// that does not clearly describe one of them maps to null, and the person picks the lift by hand instead.
import { EXERCISE_KINDS, POSE_COPY, type ExerciseKind } from '../../pose';

export const EXERCISE_KIND_LABELS: Readonly<Record<ExerciseKind, string>> = POSE_COPY.review.lifts;
export const EXERCISE_KIND_OPTIONS: readonly { value: ExerciseKind; label: string }[] = Object.freeze(
  EXERCISE_KINDS.map(value => Object.freeze({ value, label: EXERCISE_KIND_LABELS[value] })),
);

/** Movements that share words with a reviewed lift but move differently; never mapped. */
const EXCLUDED = [
  /\bsplit\b/, /\bbulgarian\b/, /\bpistol\b/, /\bjump\b/, /\bleg press\b/, /\bsissy\b/, /\bcossack\b/, /\bsingle[- ]leg\b/,
  /\bone[- ]leg\b/, /\bdumbbell\b/, /\bdb\b/, /\bkettlebell\b/, /\bkb\b/, /\bpush[- ]?up\b/, /\bfloor press\b/, /\bcable\b/,
  /\bsmith\b/, /\bgood morning\b/, /\bpress machine\b/, /\bband\b/,
];

/** Checked in order: the first rule whose pattern matches wins. More specific lifts come first. */
const RULES: readonly { kind: ExerciseKind; pattern: RegExp }[] = Object.freeze([
  { kind: 'hack_squat', pattern: /\bhack\b/ },
  { kind: 'rdl', pattern: /\b(?:rdl|romanian|stiff[- ]?leg(?:ged)?)\b/ },
  { kind: 'deadlift', pattern: /\b(?:dead[- ]?lift|deads|trap[- ]bar|hex[- ]bar)\b/ },
  { kind: 'bench_press', pattern: /\bbench\b/ },
  { kind: 'overhead_press', pattern: /\b(?:ohp|overhead press|military press|shoulder press|strict press|push press|standing press)\b/ },
  { kind: 'squat', pattern: /\bsquats?\b/ },
]);

/** Stable exercise ids the movement engine recognises directly, such as `back-squat` or `ex_bench_press`. */
const ID_ALIASES: Readonly<Record<string, ExerciseKind>> = Object.freeze({
  squat: 'squat', back_squat: 'squat', front_squat: 'squat', high_bar_squat: 'squat', low_bar_squat: 'squat',
  hack_squat: 'hack_squat', rdl: 'rdl', romanian_deadlift: 'rdl', deadlift: 'deadlift', conventional_deadlift: 'deadlift',
  sumo_deadlift: 'deadlift', bench: 'bench_press', bench_press: 'bench_press', overhead_press: 'overhead_press',
  ohp: 'overhead_press', military_press: 'overhead_press',
});

function normalize(text: string): string {
  return text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

function fromId(id: string | null | undefined): ExerciseKind | null {
  if (!id) return null;
  const key = id.toLowerCase().replace(/^(?:ex|exercise)[_-]/, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  return ID_ALIASES[key] ?? null;
}

/**
 * The reviewed lift for a Workout exercise, or null when the name doesn't clearly describe one.
 * Pure and deterministic: the same name and id always give the same answer.
 */
export function mapExerciseKind(name: string | null | undefined, id?: string | null): ExerciseKind | null {
  const byId = fromId(id);
  if (byId) return byId;
  if (typeof name !== 'string') return null;
  const text = normalize(name);
  if (!text || EXCLUDED.some(pattern => pattern.test(text))) return null;
  return RULES.find(rule => rule.pattern.test(text))?.kind ?? null;
}

export function exerciseKindLabel(kind: ExerciseKind): string {
  return EXERCISE_KIND_LABELS[kind];
}
