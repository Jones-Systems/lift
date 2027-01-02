import type { Symptom } from '../../../../../services/api/src/planning/adaptive/contracts';

// One set of rules for what each sign means and what the person reads. The phone must work offline and
// cannot load server code, so the same file is in apps/form/src/features/adaptive/advice.ts and
// services/api/src/planning/adaptive/advice.ts. services/api/tests/planning/warning-advice.test.ts fails if the two differ or a sign gets slower.
// No clinician has approved this wording.
export type Sign = Exclude<Symptom, 'none' | 'familiar_stable_soreness' | 'uncertain'>;

/** Fastest first. */
const order = ['services', 'department', 'now', 'today', 'soon'] as const;
export type Care = (typeof order)[number];
export const routes = {
  services: 'emergency', department: 'emergency', now: 'urgent', today: 'same_day', soon: 'clinical_review',
} as const satisfies Record<Care, string>;

/** `call` finishes "Call local emergency services now if". A sign without it always means that call.
 * `hospital` is the next fastest step and is said before `care`. */
type Advice = Readonly<{ care: Care; call?: string; hospital?: string; steps?: readonly string[] }>;
const anyChange = 'you have chest pain, sudden or severe trouble breathing, fainting, confusion, sudden weakness, numbness or ' +
  'loss of movement, sudden trouble speaking, seeing or walking, or a sudden severe headache, neck, back or belly pain';
const signs: Record<Sign, Advice> = {
  chest_pain_or_pressure: { care: 'services' },
  severe_breathlessness: { care: 'services' },
  fainted_during_exercise: { care: 'services' },
  near_fainting_recurrent_or_persistent: { care: 'services' },
  sudden_neurological_change: { care: 'services' },
  back_pain_with_new_saddle_or_bladder_bowel_changes: { care: 'services' },
  head_injury_on_anticoagulant: { care: 'department',
    call: 'you fell, passed out, vomited more than once, or have a severe headache, a seizure, confusion, unusual sleepiness, ' +
      'weakness, numbness, or trouble seeing, speaking or walking',
    steps: ['Go even if you feel well. Tell the team about the head injury and your blood thinner.'] },
  dark_urine_with_severe_weakness: { care: 'department',
    call: 'the weakness was sudden, is getting worse in an arm, a hand or one side, or comes with muscle pain, numbness, ' +
      'less urine than usual, fainting or confusion' },
  dark_urine_after_exertion: { care: 'department',
    call: 'you have sudden weakness, muscle pain with weakness or less urine than usual, fainting or confusion' },
  unexpectedly_severe_muscle_pain: { care: 'department',
    call: 'you also have weakness, less urine than usual, fainting or confusion' },
  traumatic_loss_of_arm_lift: { care: 'department',
    call: 'the arm stopped lifting or moving suddenly, or over minutes or hours, and you had not just injured that shoulder, ' +
      'even if it has passed, or if you may have injured your head, neck, back or hip',
    steps: ['Do not force the injured arm up.'] },
  near_fainting_now: { care: 'now',
    call: 'you faint, symptoms worsen or return, you do not improve within 1–2 minutes of first feeling faint, or you have ' +
      'chest pain, trouble breathing or a racing or uneven heartbeat that does not settle' },
  weakness_preventing_usual_tasks: { care: 'now',
    call: 'the weakness came on suddenly, an arm, a hand or one side is getting weaker over minutes or hours, or you also have ' +
      'numbness, severe muscle pain, confusion, or trouble speaking, swallowing or breathing',
    hospital: 'Go to an emergency department now if you also have dark urine, cannot walk, both arms or both legs are getting weaker, ' +
      'or the weakness became severe over days.' },
  painful_one_sided_leg_swelling: { care: 'now',
    call: 'you have chest pain or any shortness of breath',
    hospital: 'Go to an emergency department now if the leg is cold or pale, the pain is sudden and severe, or no one can see you right away.',
    steps: ['Do not drive yourself.'] },
  hot_swollen_joint: { care: 'now',
    call: 'you have chills, shivering, confusion, slurred speech, very fast breathing, a very high or low temperature, ' +
      'a rash that does not fade when pressed, or blue, pale or blotchy skin',
    hospital: 'Go to an emergency department now if you cannot bear weight, a joint looks out of place, ' +
      'or you have severe pain, tingling or numbness after an injury.',
    steps: ['Keep weight off the hot, swollen joint.'] },
  fall_with_unsteadiness: { care: 'now',
    call: 'the unsteadiness started suddenly, you cannot get up, or you may have injured your head, neck, back or hip, even if you can walk',
    steps: ['Get help and avoid walking unsupported.', 'Ask for a falls and balance assessment.'] },
  loss_of_function: { care: 'now', call: anyChange },
  new_leg_radiation: { care: 'today',
    call: 'you have pain down both legs, new bladder, bowel or sexual changes, numbness around your groin or bottom, sudden weakness, ' +
      'numbness with weakness or trouble walking, or severe or worsening weakness or numbness in both legs',
    hospital: 'Go to an emergency department now if one leg is very weak or quickly getting weaker.' },
  new_or_unusual: { care: 'soon', call: anyChange },
  worsening: { care: 'soon', call: anyChange },
};

// In the table's order, so the same signs always read the same way.
const known = (reports: ReadonlySet<Symptom>) => (Object.keys(signs) as Sign[]).filter(sign => reports.has(sign));
const feelsFaint = (reports: ReadonlySet<Symptom>) =>
  reports.has('near_fainting_now') || reports.has('near_fainting_recurrent_or_persistent');

/** The fastest care any sign needs. Some pairs need more than either sign alone. */
export function careFor(reports: ReadonlySet<Symptom>): Care | null {
  const found = new Set(known(reports).map(sign => signs[sign].care));
  const weak = reports.has('weakness_preventing_usual_tasks') || reports.has('dark_urine_with_severe_weakness');
  const department = found.has('department');
  if ((feelsFaint(reports) && (reports.has('worsening') || department)) ||
      (reports.has('fall_with_unsteadiness') && reports.has('head_injury_on_anticoagulant')) ||
      (reports.has('unexpectedly_severe_muscle_pain') && weak)) return 'services';
  return order.find(care => found.has(care)) ?? null;
}
export const faster = (a: Care | null, b: Care | null): Care | null => order.find(care => care === a || care === b) ?? null;

const destination: Record<Exclude<Care, 'services'>, string> = {
  department: 'Otherwise have someone take you to the emergency department now. Do not drive yourself.',
  now: 'Otherwise seek medical care immediately.',
  today: 'Otherwise call a healthcare professional now for help today.',
  soon: 'Otherwise get a prompt assessment from a healthcare professional before resuming training.',
};

/** Expects at least one sign. The emergency call always comes first. */
export function stopMessage(reports: ReadonlySet<Symptom>, care: Care): string {
  const faint = feelsFaint(reports);
  const position = 'Sit or lie down now if safe, with help if possible.';
  // A known emergency never carries a condition, a waiting interval or a slower destination.
  if (care === 'services') {
    return 'Stop exercising. Call local emergency services now. Do not drive yourself.' + (faint ? ' ' + position : '');
  }
  const both = reports.has('dark_urine_after_exertion') && reports.has('weakness_preventing_usual_tasks');
  const named = known(both ? new Set([...reports, 'dark_urine_with_severe_weakness']) : reports).filter(sign => !both ||
    (sign !== 'dark_urine_after_exertion' && sign !== 'weakness_preventing_usual_tasks'));
  const ranked = order.flatMap(level => named.filter(sign => signs[sign].care === level)).map(sign => signs[sign]);
  const calls = new Set(ranked.flatMap(({ call }) => call ?? []));
  if (care === 'department') calls.add('you have chest pain, any shortness of breath or no safe way to get there');
  // Everyone in the emergency department group is already told to go there.
  const hospital = care === 'department' ? [] : ranked.flatMap(item => item.hospital ?? []);
  const steps = new Set(ranked.flatMap(item => item.steps ?? []));
  return ['Stop exercising.', `Call local emergency services now if ${[...calls].join('; or if ')}.`, ...hospital, destination[care],
    ...(faint ? [position, 'Do not drive.'] : []), ...steps].join(' ');
}
