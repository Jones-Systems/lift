import type { PlanTemplate } from '../../src/plan-templates/index.js';

/** The same check the route test makes against the served catalog: every movement exists and is not retired. */
export function movementProblems(templates: readonly PlanTemplate[], catalog: readonly { id: string; retired: boolean }[]): string[] {
  const known = new Map(catalog.map(exercise => [exercise.id, exercise]));
  const problems: string[] = [];
  for (const template of templates) for (const session of template.sessions) for (const item of session.items) {
    const exercise = known.get(item.exerciseId);
    if (!exercise) problems.push(`${template.id}/${session.name}: ${item.exerciseId} is missing`);
    else if (exercise.retired) problems.push(`${template.id}/${session.name}: ${item.exerciseId} is retired`);
  }
  return problems;
}
