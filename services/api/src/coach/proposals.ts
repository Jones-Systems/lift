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
    const next = previewEdit(plan, valid.data.operations, context.catalog);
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
      changed.push(`${context.exerciseName(item.exerciseId)} from ${item.setTarget} to ${setTarget} sets.`);
    }
  }
  return proposed(context, plan, operations, `Set ${plan.name} to ${minutes} minutes.`,
    ['Exercise order, rep ranges and target loads.'], changed, shorter
      ? 'Fit the shorter time budget by scaling sets down where possible. Keep at least one set per exercise and stop at the time limit.'
      : 'Leave more time for setup and recovery without automatically increasing the load or set count.');
}

const setVerb = /^set\s+(?!of\b)/;
const adjustmentVerb = /\b(increase|raise|decrease|lower|change|adjust|reduce|drop|make|cut|add|remove|bump)\b/;
const commandText = (text: string) => text.replace(/^(?:(?:can|could|would)\s+you\s+)?(?:please\s+)?/, '');
type Target = { kind: 'sets' | 'reps' | 'load'; amount: number; high: number; direction: -1 | 0 | 1; subject: string };

function parseTargets(clauses: string[], unit: 'kg' | 'lb'): Target[] | null {
  const targets: Target[] = [];
  for (const raw of clauses) {
    const clause = commandText(raw).replace(/\ba\s+set\b/, '1 set');
    const up = /\b(add|increase|raise|bump)\b/.test(clause);
    const down = /\b(decrease|reduce|drop|lower|remove|cut)\b/.test(clause);
    const by = /\bby\s+\d/.test(clause), absolute = /\b(?:to|at)\s+\d/.test(clause);
    if (/\bor\b|(?:^|\s)[+-]\s*\d/.test(clause) || (up && down) || (by && (absolute || !(up || down)))) return null;
    const shared = /^\d+\s*sets?[.!?]?$/.test(clause) ? targets.at(-1)?.direction : undefined;
    const direction = absolute ? 0 : up ? 1 : down ? -1 : shared ?? 0;
    if (targets.some(t => t.direction) && !direction && !absolute && !setVerb.test(clause) && !/\b(make|change)\b/.test(clause)) return null;
    const sets = clause.match(/\b(\d+)\s*sets?\b/) ?? clause.match(/\bsets\s+(?:(?:by|to)\s+)?(\d+)\b/);
    const reps = clause.match(/\b(\d+)(?:\s*(?:-|–|to)\s*(\d+))?\s*reps?\b/) ??
      clause.match(/\breps?\s+(?:(?:by|to)\s+)?(\d+)(?:\s*(?:-|–|to)\s*(\d+))?\b/);
    const load = clause.match(/\b(\d+(?:\.\d+)?)\s*(kgs?|kilograms?|lbs?|pounds?)\b/) ??
      clause.match(/\b(?:weight|load)\s+(?:by|to|at)\s+(\d+(?:\.\d+)?)[.!?]?$/);
    const match = sets ?? reps ?? load;
    if (!match || [sets, reps, load].filter(Boolean).length !== 1) return null;
    const rest = clause.replace(match[0], '');
    if (/\d|\b(?:sets|reps?)\b/.test(rest) || (!load && /\b(?:weight|load)\b/.test(rest))) return null;
    const kind = sets ? 'sets' : reps ? 'reps' : 'load';
    if (targets.some(target => target.kind === kind)) return null;
    const amount = Number(match[1]) * (load && /^(lb|pound)/.test(load[2] ?? unit) ? kilogramsPerPound : 1);
    const subject = words(rest.replace(setVerb.test(clause) ? setVerb : adjustmentVerb, '')
      .replace(/\b(?:every exercise|all exercises|the|my|it|for|to|at|by|on|of|weight|load|please)\b/g, ' '));
    targets.push({ kind, amount, high: Number(reps?.[2] ?? amount), direction, subject });
  }
  return targets.length ? targets : null;
}

function targets(parsed: Target[], item: PlanItem, unit: 'kg' | 'lb') {
  const change: Extract<CoachOperation, { kind: 'update_item' }> = { kind: 'update_item', itemId: item.id };
  const changed: string[] = [];
  for (const { kind, amount, high, direction } of parsed) {
    const next = (current: number, value = amount) => direction ? current + direction * value : value;
    if (kind === 'sets') {
      change.setTarget = next(item.setTarget);
      changed.push(`${item.setTarget} → ${change.setTarget} sets`);
    } else if (kind === 'reps') {
      change.repMin = next(item.repMin);
      change.repMax = next(item.repMax, high);
      changed.push(`${item.repMin}–${item.repMax} → ${change.repMin}–${change.repMax} reps`);
    } else {
      change.targetKg = Math.round(next(item.targetKg) * 1000) / 1000;
      const display = (kg: number) => unit === 'lb' ? Number((kg / kilogramsPerPound).toFixed(2)) : kg;
      changed.push(`${display(item.targetKg)} → ${display(change.targetKg)} ${unit}`);
    }
  }
  return { change, changed };
}

export function propose(input: CoachTurnRequest, context: CoachContext): CoachProposal | string | null {
  const text = input.message.toLowerCase(), plan = context.plan;
  if (/\b(don't|don’t|do not|never)\b/.test(text)) return null;
  const time = text.match(/(?<!\w)((?:(?:\d*[.,]|\d+\s*[/⁄∕]\s*)\d+|(?:\d+\s*)?[\u00BC-\u00BE\u2150-\u215E])(?:\s+a)?|\d+)\s*(?:-\s*)?(?:minutes?|mins?)\b/);
  const setCommand = setVerb.test(commandText(text));
  const editTime = (time && (setCommand || /\b(shorten|lengthen|extend|cut|trim|only have|have only|only got|have just|make|reduce|add|increase|change)\b/.test(text))) ||
    /\b(shorten|lengthen|extend)\b.{0,40}\b(workout|session|today|plan)\b/.test(text);
  const swap = text.match(/\b(?:swap|replace|substitute)\s+(.+?)\s+(?:for|with|to)\s+(.+)/);
  const move = text.match(/\b(?:put|move|place|reorder)\s+(.+?)\s+(?:(before|after)\s+(.+)|(first|last)\b)/);
  const adjust = /\b(?:sets?|reps?|weight|load|kg|kgs|lb|lbs|pounds?|kilograms?)\b/.test(text) &&
    (setCommand || adjustmentVerb.test(text));
  const add = text.match(/\badd\s+(.+)/), remove = text.match(/\b(?:remove|delete|drop)\s+(.+)/);
  if (!editTime && !swap && !move && !adjust && !add && !remove) return null;
  if (!plan) return context.plans.length ? 'Which saved plan should I change? Choose a plan or name it in your request.' :
    'Create a plan first so I can show you a preview of the changes.';
  if ('schema' in plan) return 'This plan uses a source prescription. Choose an editable plan to make changes.';
  const name = (item: PlanItem) => context.exerciseName(item.exerciseId);
  const inPlan = context.catalog.filter(exercise => plan.items.some(item => item.exerciseId === exercise.id));
  const uniqueItem = (exercise?: CoachExercise) => {
    const matches = plan.items.filter(item => item.exerciseId === exercise?.id);
    return matches.length === 1 ? matches[0] : undefined;
  };
  const exactMatches = (subject: string) => context.catalog.filter(ex => words(ex.id) === subject || words(ex.name) === subject);
  const namedExercise = (subject: string) => {
    const exact = exactMatches(subject);
    if (exact.length) return exact.length === 1 && inPlan.includes(exact[0]!) ? exact[0] : undefined;
    const named = mentionedExercise(subject, inPlan);
    if (!named) return undefined;
    const tokens = new Set(words(named.name + ' ' + named.id).split(' '));
    return subject.split(' ').every(token => tokens.has(token)) ? named : undefined;
  };
  const find = (phrase: string, selected?: string) => {
    const asked = words(phrase).replace(/ please$/, '');
    const plain = asked.replace(/^(?:the|my|a) /, '');
    // Where the exercise is does not change which one was named. Exact names keep every word.
    const subject = [asked, plain].find(name => exactMatches(name).length) ?? plain
      .replace(/ (?:today|(?:from|in) (?:today|(?:(?:my|the|this|today ?s) )?(?:plan|workout|session|routine)))$/, '')
      .replace(/ exercise$/, '');
    if (!selected) return uniqueItem(namedExercise(subject));
    const item = plan.items.find(target => target.id === selected);
    if (/^(?:it|(?:this|that|selected|current)(?: one| exercise| item)?)$/.test(subject)) return item;
    return namedExercise(subject)?.id === item?.exerciseId ? item : undefined;
  };
  const retired = (phrase: string) => {
    const requested = words(phrase);
    return context.catalog.some(ex => ex.retired && (words(ex.name) === requested || words(ex.id) === requested));
  };
  const unavailable = 'That exercise is retired. Choose an active exercise from your list.';
  if (editTime) {
    if (!time) {
      if (/\d/.test(text)) return 'How many minutes do you want for this workout?';
      return duration(context, plan, /\bshorten\b/.test(text) ? Math.max(5, plan.minutes - 10) : Math.min(180, plan.minutes + 10));
    }
    if (!/^\d+$/.test(time[1]!)) return 'How many whole minutes do you want for this workout?';
    const amount = Number(time[1]), relative = /\bby\s+\d|\badd\s+\d/.test(text);
    return duration(context, plan, relative ? plan.minutes + (/\b(shorten|reduce|cut|trim)\b/.test(text) ? -amount : amount) : amount);
  }
  if (swap) {
    if (retired(swap[2]!)) return unavailable;
    const item = find(swap[1]!, input.itemId), exercise = mentionedExercise(swap[2]!, context.exercises);
    if (!item) return identify;
    if (!exercise) return replacement;
    const summary = `Replace ${name(item)} with ${exercise.name}.`;
    return proposed(context, plan, [{ kind: 'swap_exercise', itemId: item.id, exerciseId: exercise.id, newItemId: randomUUID() }],
      summary, ['Position, set count and rep range.'], [summary, `Reset the target load to 0 ${context.preferences.loadUnit}.`],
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
    const clauses = text.split(/[,;]|\b(?:and|then)\b|\.(?=\s)|(?<=\bsets?)\s+of\s+|(?<=\breps?)\s+(?=at\s+\d)/)
      .map(clause => clause.trim()).filter(Boolean);
    const parsed = parseTargets(clauses, context.preferences.loadUnit);
    if (!parsed) return 'What set count, rep range or weight do you want? Give each target or say how much to increase or decrease it.';
    let item = plan.items.find(target => target.id === input.itemId);
    for (const { subject } of parsed) {
      if (!subject) continue;
      const named = namedExercise(subject);
      if (!named)
        return 'I couldn’t match “' + subject + '” to an exercise in this plan. ' + identify;
      if (item && item.exerciseId !== named.id) return identify;
      item ??= uniqueItem(named);
      if (!item) return identify;
    }
    const all = /^(?:please )?(?:drop|change|set|reduce|increase|adjust|do|make) (?:to )?(?:\d+ sets?|reps? (?:to )?\d+(?:[-–]\d+)?)\s*[.!?]?$/.test(text) ||
      /\b(every exercise|all exercises)\b/.test(text);
    const selected = item ? [item] : all || plan.items.length === 1 ? plan.items : [];
    if (!selected.length) return identify;
    const updates = selected.map(target => targets(parsed, target, context.preferences.loadUnit));
    const changed = updates.map((update, i) => `${name(selected[i]!)} — ${update.changed.join(', ')}.`);
    return proposed(context, plan, updates.map(update => update.change), changed.length === 1 ? changed[0]! : `Update targets for ${changed.length} exercises.`,
      ['Exercise order, time and any targets you did not change.'], changed, 'Use your requested targets for future workouts. Logged sets stay as recorded.');
  }
  if (add) {
    if (retired(add[1]!)) return unavailable;
    const exercise = mentionedExercise(add[1]!, context.exercises);
    if (!exercise) return replacement;
    const item = { id: randomUUID(), exerciseId: exercise.id, setTarget: 2, repMin: 8, repMax: 10, targetKg: 0 };
    return proposed(context, plan, [{ kind: 'add_item', item }], `Add ${exercise.name}.`, ['All existing exercises and targets.'],
      [`Append ${exercise.name} for 2 sets of 8–10 reps at 0 ${context.preferences.loadUnit}.`], 'Start with a separate target so you can choose the load before training.');
  }
  const item = find(remove![1]!, input.itemId);
  if (!item) return identify;
  if (plan.items.length === 1) return 'A plan needs at least one exercise. Try swapping it instead.';
  return proposed(context, plan, [{ kind: 'remove_item', itemId: item.id }], `Remove ${name(item)}.`,
    ['Order and targets of the remaining exercises.'], [`Remove ${name(item)} and its ${item.setTarget} planned sets.`],
    'This removes the exercise from future workouts while keeping its recorded history.');
}
