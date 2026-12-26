import { randomUUID } from 'node:crypto';
import { kilogramsPerPound } from '../activity/metrics.js';
import { DomainError } from '../errors.js';
import type { PlanItem } from '../schemas.js';
import { previewEdit } from './changes.js';
import { words, type CoachContext, type CoachExercise } from './context.js';
import { coachEditRequest, type CoachOperation, type CoachProposal, type CoachTurnRequest, type EditablePlan } from './contracts.js';

const identify = 'Which exercise do you mean? Use its full name from the plan or choose an item.';
const replacement = 'Which exercise should I use? Give me its full name from your exercise list.';
const bounds = 'Check the targets. A plan needs 5–180 minutes, 1–50 exercises, 1–20 sets, 1–100 reps and 0–500 kg per exercise.';

// Prefer an exact catalog name or ID. A shorter phrase such as "rows" must identify a single movement.
export function mentionedExercise(text: string, exercises: readonly CoachExercise[]) {
  const phrase = ' ' + words(text) + ' ';
  const exact = exercises.filter(ex => [ex.name, ex.id].some(value => phrase.includes(' ' + words(value) + ' ')));
  if (exact.length) return exact.length === 1 ? exact[0] : undefined;
  let score = 0, best: CoachExercise | undefined;
  for (const exercise of exercises) {
    const tokens = new Set(words(exercise.name + ' ' + exercise.id).split(' '));
    const matches = [...tokens].filter(word => word.length >= 3 && !['the', 'one', 'arm', 'and', 'bar', 'with'].includes(word)
      && phrase.includes(' ' + word + ' ')).length;
    if (matches > score) { score = matches; best = exercise; }
    else if (matches === score) best = undefined;
  }
  return best;
}

function proposed(context: CoachContext, plan: EditablePlan, operations: CoachOperation[], summary: string,
  kept: string[], changed: string[], why: string): CoachProposal | string {
  const valid = coachEditRequest.safeParse({ expectedRevision: plan.revision, operations });
  if (!valid.success) return bounds;
  try {
    const next = previewEdit(plan, valid.data.operations, context.exercises);
    return { proposalId: randomUUID(), kind: operations[0]!.kind, planId: plan.id, planName: plan.name,
      expectedPlanRevision: plan.revision, summary, kept, changed, why, operations: valid.data.operations, previewItems: next.items };
  } catch (error) {
    if (!(error instanceof DomainError)) throw error;
    if (error.code === 'coach_edit_noop') return 'That is already in your plan. Nothing needs to change.';
    if (error.status === 404) return 'An exercise on this plan is unavailable. Check the exercise list before editing.';
    if (error.status === 422) return bounds;
    throw error;
  }
}

function duration(context: CoachContext, plan: EditablePlan, minutes: number) {
  const shorter = minutes < plan.minutes;
  const operations: CoachOperation[] = [{ kind: 'update_minutes', minutes }];
  const changed = [`Time target from ${plan.minutes} to ${minutes} minutes.`];
  if (shorter) {
    for (const item of plan.items) {
      const setTarget = Math.max(1, Math.round(item.setTarget * minutes / plan.minutes));
      if (setTarget === item.setTarget) continue;
      operations.push({ kind: 'update_item', itemId: item.id, setTarget });
      changed.push(`${context.byId.get(item.exerciseId)?.name ?? item.exerciseId} from ${item.setTarget} to ${setTarget} sets.`);
    }
  }
  return proposed(context, plan, operations, `Set ${plan.name} to ${minutes} minutes.`,
    ['Exercise order, rep ranges and target loads.'], changed, shorter
      ? 'Fit the shorter time budget by scaling sets down where possible. Keep at least one set per exercise and stop at the time limit.'
      : 'Leave more time for setup and recovery without automatically increasing the load or set count.');
}

function targets(text: string, item: PlanItem, unit: 'kg' | 'lb') {
  const sets = text.match(/\b(\d+)\s*sets?\b/) ?? text.match(/\bsets?\s+(?:to\s+)?(\d+)\b/);
  const reps = text.match(/\b(\d+)(?:\s*(?:-|–|to)\s*(\d+))?\s*reps?\b/) ??
    text.match(/\breps?\s+(?:(?:by|to)\s+)?(\d+)(?:\s*(?:-|–|to)\s*(\d+))?\b/);
  const load = text.match(/\b(\d+(?:\.\d+)?)\s*(kgs?|kilograms?|lbs?|pounds?)\b/) ??
    text.match(/\b(?:weight|load)\s+(?:by|to|at)\s+(\d+(?:\.\d+)?)\b/);
  const relative = /\bby\s+\d/.test(text) || (!/\bto\s+\d/.test(text) && /\b(add|increase|raise|decrease|reduce|drop|lower|remove)\b/.test(text));
  const sign = /\b(decrease|reduce|drop|lower|remove|cut)\b/.test(text) ? -1 : 1;
  const change: Extract<CoachOperation, { kind: 'update_item' }> = { kind: 'update_item', itemId: item.id };
  const changed: string[] = [];
  if (sets) {
    change.setTarget = relative ? item.setTarget + sign * Number(sets[1]) : Number(sets[1]);
    changed.push(`${item.setTarget} → ${change.setTarget} sets`);
  }
  if (reps) {
    change.repMin = relative ? item.repMin + sign * Number(reps[1]) : Number(reps[1]);
    change.repMax = relative ? item.repMax + sign * Number(reps[2] ?? reps[1]) : Number(reps[2] ?? reps[1]);
    changed.push(`${item.repMin}–${item.repMax} → ${change.repMin}–${change.repMax} reps`);
  }
  if (load) {
    const kg = Number(load[1]) * (/^(lb|pound)/.test(load[2] ?? unit) ? kilogramsPerPound : 1);
    change.targetKg = Math.round((relative ? item.targetKg + sign * kg : kg) * 1000) / 1000;
    changed.push(`${item.targetKg} → ${change.targetKg} kg`);
  }
  return { change, changed };
}

export function propose(input: CoachTurnRequest, context: CoachContext): CoachProposal | string | null {
  const text = input.message.toLowerCase(), plan = context.plan;
  if (/\b(don't|don’t|do not|never)\b/.test(text)) return null;
  const time = text.match(/\b(\d+)\s*(?:-\s*)?(?:minutes?|mins?)\b/);
  const editTime = (time && /\b(shorten|lengthen|extend|cut|trim|only have|have only|only got|have just|make|reduce|add|increase|change|set)\b/.test(text)) ||
    /\b(shorten|lengthen|extend)\b.{0,40}\b(workout|session|today|plan)\b/.test(text);
  const swap = text.match(/\b(?:swap|replace|substitute)\s+(.+?)\s+(?:for|with|to)\s+(.+)/);
  const move = text.match(/\b(?:put|move|place|reorder)\s+(.+?)\s+(?:(before|after)\s+(.+)|(first|last)\b)/);
  const adjust = /\b(?:sets?|reps?|weight|load|kg|kgs|lb|lbs|pounds?|kilograms?)\b/.test(text) &&
    /\b(increase|raise|decrease|lower|change|adjust|reduce|set|drop|make|cut|add|remove|bump)\b/.test(text);
  const add = text.match(/\badd\s+(.+)/), remove = text.match(/\b(?:remove|delete|drop)\s+(.+)/);
  if (!editTime && !swap && !move && !adjust && !add && !remove) return null;
  if (!plan) return context.plans.length ? 'Which saved plan should I change? Choose a plan or name it in your request.' :
    'Create a plan first so I can show you a preview of the changes.';
  if ('schema' in plan) return 'This plan uses a source prescription. Choose an editable plan to make changes.';
  const name = (item: PlanItem) => context.byId.get(item.exerciseId)?.name ?? item.exerciseId;
  const inPlan = context.exercises.filter(exercise => plan.items.some(item => item.exerciseId === exercise.id));
  const find = (phrase: string, selected?: string) => {
    const exercise = mentionedExercise(phrase, inPlan);
    const matches = plan.items.filter(item => selected ? item.id === selected : exercise && item.exerciseId === exercise.id);
    return matches.length === 1 ? matches[0] : undefined;
  };
  if (editTime) {
    if (!time) {
      if (/\d/.test(text)) return 'How many minutes do you want for this workout?';
      return duration(context, plan, /\bshorten\b/.test(text) ? Math.max(5, plan.minutes - 10) : Math.min(180, plan.minutes + 10));
    }
    const amount = Number(time[1]), relative = /\bby\s+\d|\badd\s+\d/.test(text);
    return duration(context, plan, relative ? plan.minutes + (/\b(shorten|reduce|cut|trim)\b/.test(text) ? -amount : amount) : amount);
  }
  if (swap) {
    const item = find(swap[1]!, input.itemId), exercise = mentionedExercise(swap[2]!, context.exercises);
    if (!item) return identify;
    if (!exercise) return replacement;
    const summary = `Replace ${name(item)} with ${exercise.name}.`;
    return proposed(context, plan, [{ kind: 'swap_exercise', itemId: item.id, exerciseId: exercise.id, newItemId: randomUUID() }],
      summary, ['Position, set count and rep range.'], [summary, 'Reset the target load to 0 kg.'],
      'The new exercise takes the same slot. Choose its load separately because the original weight may not transfer.');
  }
  if (move) {
    const item = find(move[1]!, input.itemId);
    if (!item) return identify;
    const remaining = plan.items.filter(other => other.id !== item.id);
    const anchor = move[3] ? find(move[3]) : undefined;
    if (move[3] && (!anchor || anchor === item)) return identify;
    const position = anchor ? remaining.indexOf(anchor) + Number(move[2] === 'after') : move[4] === 'first' ? 0 : remaining.length;
    remaining.splice(position, 0, item);
    const summary = `Move ${name(item)} to position ${position + 1}.`;
    return proposed(context, plan, [{ kind: 'reorder_items', itemIds: remaining.map(each => each.id) }],
      summary, ['All exercises, targets and time.'], [summary], 'Change the order to match your preferred sequence without changing training volume.');
  }
  if (adjust) {
    const item = find(text, input.itemId);
    const all = /^(?:please )?(?:drop|change|set|reduce|increase|adjust|do|make) (?:to )?(?:\d+ sets?|reps? (?:to )?\d+(?:[-–]\d+)?)\s*[.!?]?$/.test(text) ||
      /\b(every exercise|all exercises)\b/.test(text);
    const selected = item ? [item] : all || plan.items.length === 1 ? plan.items : [];
    if (!selected.length) return identify;
    const updates = selected.map(target => targets(text, target, context.preferences.loadUnit));
    if (!updates[0]!.changed.length) return 'Tell me the new set count, rep range or weight, including the exercise name.';
    const changed = updates.map((update, i) => `${name(selected[i]!)} — ${update.changed.join(', ')}.`);
    return proposed(context, plan, updates.map(update => update.change), changed.length === 1 ? changed[0]! : `Update targets for ${changed.length} exercises.`,
      ['Exercise order, time and any targets you did not change.'], changed, 'Use your requested targets for future workouts. Logged sets stay as recorded.');
  }
  if (add) {
    const exercise = mentionedExercise(add[1]!, context.exercises);
    if (!exercise) return replacement;
    const item = { id: randomUUID(), exerciseId: exercise.id, setTarget: 2, repMin: 8, repMax: 10, targetKg: 0 };
    return proposed(context, plan, [{ kind: 'add_item', item }], `Add ${exercise.name}.`, ['All existing exercises and targets.'],
      [`Append ${exercise.name} for 2 sets of 8–10 reps at 0 kg.`], 'Start with a separate target so you can choose the load before training.');
  }
  const item = find(remove![1]!, input.itemId);
  if (!item) return identify;
  if (plan.items.length === 1) return 'A plan needs at least one exercise. Try swapping it instead.';
  return proposed(context, plan, [{ kind: 'remove_item', itemId: item.id }], `Remove ${name(item)}.`,
    ['Order and targets of the remaining exercises.'], [`Remove ${name(item)} and its ${item.setTarget} planned sets.`],
    'This removes the exercise from future workouts while keeping its recorded history.');
}
