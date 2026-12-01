// "May suit you" variation suggestions. They come only from this rule table, each carries the reason it
// fired, they use only medium or high confidence estimates, and they never change a plan by themselves.
import { POSE_COPY, type SuggestionCopyId } from './copy';
import { RULES } from './thresholds';
import type { MovementPattern, ProportionEstimates, RatioId, VariationSuggestion } from './types';

export type SuggestionRule = {
  id: SuggestionCopyId;
  basedOn: RatioId;
  appliesTo: MovementPattern[];
  when: (value: number) => boolean;
};

export const SUGGESTION_RULES: readonly SuggestionRule[] = Object.freeze([
  { id: 'longLegsSquat', basedOn: 'torsoToLeg', appliesTo: ['squat'], when: v => v < RULES.longLegsTorsoToLegBelow },
  { id: 'longTorsoSquat', basedOn: 'torsoToLeg', appliesTo: ['squat'], when: v => v > RULES.longTorsoTorsoToLegAbove },
  { id: 'longArmsHinge', basedOn: 'armSpanToHeight', appliesTo: ['hinge'], when: v => v > RULES.longArmsSpanAbove },
  { id: 'shortArmsHinge', basedOn: 'armSpanToHeight', appliesTo: ['hinge'], when: v => v < RULES.shortArmsSpanBelow },
  { id: 'longUpperArmPress', basedOn: 'upperArmToForearm', appliesTo: ['press'], when: v => v > RULES.longUpperArmAbove },
  { id: 'broadShouldersRow', basedOn: 'shoulderToHip', appliesTo: ['row'], when: v => v > RULES.broadShouldersAbove },
] satisfies SuggestionRule[]);

export function suggestVariations(proportions: ProportionEstimates): VariationSuggestion[] {
  return SUGGESTION_RULES.flatMap(rule => {
    const estimate = proportions.ratios[rule.basedOn];
    if (estimate.confidence === 'low' || !rule.when(estimate.value)) return [];
    const text = POSE_COPY.suggestions[rule.id];
    return [{ id: rule.id, title: text.title, why: text.why, tryThis: text.tryThis, appliesTo: [...rule.appliesTo],
      basedOn: rule.basedOn, confidence: estimate.confidence }];
  });
}
