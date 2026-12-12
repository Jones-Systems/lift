import type { AdaptiveHold, AdaptiveRequest, Symptom } from '../../../../../services/api/src/planning/adaptive/contracts';

type SafeAnswer = 'none' | 'familiar_stable_soreness';
export type Warning = Exclude<Symptom, SafeAnswer | 'uncertain'>;
export const safeAnswer = (value: Symptom): value is SafeAnswer =>
  value === 'none' || value === 'familiar_stable_soreness';
export const isWarning = (value: Symptom): value is Warning => !safeAnswer(value) && value !== 'uncertain';

// A correction can replace an answer for planning, but cannot retract a warning.
export function safeCheckIn(request: AdaptiveRequest): boolean {
  let confirmed = false;
  for (const turn of request.turns) {
    for (const fact of turn.facts) {
      if (fact.kind !== 'symptoms') continue;
      if (isWarning(fact.value)) return false;
      confirmed = turn.source === 'user' && safeAnswer(fact.value);
    }
  }
  return confirmed;
}

type Interrupt = Extract<AdaptiveHold, { status: 'interrupt' }>;
export type SafetyHold = Interrupt | (Extract<AdaptiveHold, { status: 'clarify' }> & { readonly field: 'symptoms' });
type Route = Interrupt['route'];
const priority: Record<Route, number> = { emergency: 4, urgent: 3, same_day: 2, clinical_review: 1 };
export const isInterruptRoute = (value: unknown): value is Route => typeof value === 'string' && Object.hasOwn(priority, value);

// Keep the evidence, but never append a lesser instruction or question to the winning message.
export function mergeHolds(previous: SafetyHold | null, next: SafetyHold): SafetyHold {
  if (!previous) return next;
  const evidenceIds = [...new Set([...previous.evidenceIds, ...next.evidenceIds])];
  if (next.status === 'clarify') return { ...previous, evidenceIds };
  if (previous.status === 'clarify') return { ...next, evidenceIds };
  const strongest = priority[next.route] > priority[previous.route] ? next : previous;
  return { ...strongest, evidenceIds, references: [...new Set([...previous.references, ...next.references])] };
}

export function stopGuidance(reports: ReadonlySet<Warning>, hold: SafetyHold | null) {
  if (!reports.size) return hold;
  const local = localStop(reports);
  if (hold?.status === 'interrupt' && priority[hold.route] > priority[local.route]) return hold;
  return { status: 'local' as const, ...local };
}

type Destination = 'emergency_services' | 'emergency_department' | 'immediate' | 'same_day' | 'clinical_review';
const destinations: Record<Warning, Destination> = {
  chest_pain_or_pressure: 'emergency_services',
  severe_breathlessness: 'emergency_services',
  fainted_during_exercise: 'emergency_services',
  near_fainting_recurrent_or_persistent: 'emergency_services',
  sudden_neurological_change: 'emergency_services',
  back_pain_with_new_saddle_or_bladder_bowel_changes: 'emergency_services',
  head_injury_on_anticoagulant: 'emergency_department',
  dark_urine_with_severe_weakness: 'emergency_department',
  near_fainting_now: 'immediate',
  dark_urine_after_exertion: 'immediate',
  unexpectedly_severe_muscle_pain: 'immediate',
  weakness_preventing_usual_tasks: 'immediate',
  painful_one_sided_leg_swelling: 'same_day',
  hot_swollen_joint: 'same_day',
  traumatic_loss_of_arm_lift: 'same_day',
  new_leg_radiation: 'clinical_review',
  fall_with_unsteadiness: 'clinical_review',
  new_or_unusual: 'clinical_review',
  worsening: 'clinical_review',
  loss_of_function: 'clinical_review',
};

export function localStop(reports: ReadonlySet<Warning>): { route: Route; message: string } {
  const routes = new Set(Array.from(reports, signal => destinations[signal]));
  const faint = reports.has('near_fainting_now') || reports.has('near_fainting_recurrent_or_persistent');
  const position = 'Sit or lie down now if safe, with help if possible.';
  const swelling = reports.has('painful_one_sided_leg_swelling');
  const dark = reports.has('dark_urine_after_exertion');
  const weak = reports.has('weakness_preventing_usual_tasks');
  const department = routes.has('emergency_department') || (dark && weak);
  if (routes.has('emergency_services') || (faint && (reports.has('worsening') || department)) ||
      (reports.has('fall_with_unsteadiness') && reports.has('head_injury_on_anticoagulant'))) {
    return { route: 'emergency', message: 'Stop exercising. Call local emergency services now. Do not drive yourself.' +
      (faint ? ' ' + position : '') };
  }
  if (department) {
    const head = reports.has('head_injury_on_anticoagulant');
    return { route: 'emergency', message: 'Stop exercising. Have someone take you to the emergency department now' +
      (head ? ', even if you feel well.' : '.') + ' Do not drive yourself.' +
      ' Call local emergency services now if you have chest pain, any shortness of breath or no safe way to get there.' };
  }

  const steps = ['Stop exercising.'];
  if (faint) steps.push(position);
  const route = routes.has('immediate') ? 'urgent' : routes.has('same_day') ? 'same_day' : 'clinical_review';
  if (route === 'urgent') steps.push('Seek medical care immediately.');
  else if (route === 'same_day') steps.push('Get urgent medical help now for assessment today.');
  else steps.push('Get a prompt assessment from a healthcare professional before resuming training.');
  if (swelling) steps.push('With chest pain or any shortness of breath, call local emergency services now. Do not drive yourself.');
  if (faint) steps.push('Do not drive. Call local emergency services immediately if you faint, symptoms worsen or return, ' +
    'or you do not improve within 1–2 minutes of first feeling faint.');
  if (dark || weak) steps.push('If you have both dark urine and severe weakness, go to an emergency department now.');
  if (reports.has('hot_swollen_joint')) steps.push('Keep weight off the hot, swollen joint.');
  if (reports.has('traumatic_loss_of_arm_lift')) steps.push('Do not force the injured arm up.');
  if (reports.has('hot_swollen_joint') || reports.has('traumatic_loss_of_arm_lift')) {
    steps.push('Get emergency help now if you cannot bear weight, a joint looks out of place, ' +
      'or you have severe pain, tingling or numbness after an injury.');
  }
  if (reports.has('fall_with_unsteadiness')) {
    steps.push('Get help and avoid walking unsupported. Call local emergency services now if the unsteadiness ' +
      'started suddenly, you cannot get up or you may have injured your head, neck, back or hip.');
    if (!routes.has('immediate') && !routes.has('same_day')) steps.push('Get urgent help today if hurt or unwell.');
    steps.push('Ask for a falls and balance assessment.');
  }
  if (reports.has('new_leg_radiation')) {
    steps.push('Call local emergency services now for new bladder, bowel or sexual changes, numbness around your ' +
      'groin or bottom, sudden weakness, pain down both legs or severe or worsening weakness or numbness in both legs.');
  }
  if (reports.has('loss_of_function') || reports.has('new_or_unusual') || reports.has('worsening')) {
    steps.push('Call local emergency services now for chest pain, severe trouble breathing, sudden weakness or trouble speaking.');
  }
  return { route, message: steps.join(' ') };
}
