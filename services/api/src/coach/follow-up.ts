import type { CoachContext } from './context.js';
import type { CoachTurn, CoachTurnRequest } from './contracts.js';
import { words } from './context.js';
import { mentionedExercise } from './proposals.js';

type Choice = NonNullable<CoachTurn['choices']>[number];

function prompt(reply: string, choices: Choice[]) {
  return { reply: [reply, ...choices.map(choice => '• ' + choice.label)].join('\n'), choices };
}

export function coachOptions(context: CoachContext) {
  const choices: Choice[] = [
    { label: 'Check weekly volume', message: 'What is my weekly volume?' },
    { label: 'Review recent workouts', message: 'Show my recent workouts' },
  ];
  if (context.plans.length) choices.push({ label: 'Swap an exercise', message: 'Swap an exercise' });
  return prompt('I can’t answer that here. I can help with your training history, schedule, exercise cues and saved plans.', choices);
}

export function followUp(input: CoachTurnRequest, context: CoachContext) {
  const text = input.message.toLowerCase().replace(/[.!?]+$/, '').trim();
  const { plan, activeSession, upcoming, schedule } = context;
  if (/^(?:please )?help me log(?: (?:a set|my workout))?$/.test(text)) {
    if (activeSession) {
      const names = activeSession.occurrences.slice(0, 5).map(item => context.exerciseName(item.exerciseId, activeSession.id));
      return prompt(`Open your active workout, ${activeSession.planSnapshot.name}. Select an exercise (${names.join(', ')}), enter reps and load in ${context.preferences.loadUnit}, then confirm the set. I haven’t logged anything.`,
        [{ label: 'Review this workout', message: 'Show my active workout' }]);
    }
    const next = upcoming[0];
    const start = next ? `Open ${next.planName} (${next.date}) and start the workout` :
      plan ? `Open ${plan.name} and start the workout` : 'Choose or create a plan and start a workout';
    return prompt(`${start}. Select an exercise, enter reps and load, then confirm your set. I haven’t logged anything.`,
      [{ label: 'Review my plans', message: 'Show my plans' }, { label: 'Check my schedule', message: 'Show my schedule' }]);
  }
  if (text === 'shorten today' && !activeSession && !upcoming.some(day => day.date === schedule.today)) {
    const next = upcoming[0];
    if (!next && !context.plans.length) return prompt('Today is a rest day. Create a plan before asking me to shorten it.',
      [{ label: 'Check my schedule', message: 'Show my schedule' }]);
    if (!next) return prompt('No workout remains today and none is planned in the next two weeks. Choose a saved plan to shorten.',
      context.plans.slice(0, 5).map(p => ({ label: p.name, message: 'Shorten this plan', planId: p.id })));
    return prompt(`${schedule.days.some(day => day.date === schedule.today && day.status === 'done') ? 'You’ve finished today’s workouts.' : 'Today is a rest day.'} Shorten the next planned workout, ${next.planName} on ${next.date}? This changes the saved plan.`,
      [{ label: 'Preview a shorter workout', message: 'Shorten this plan', planId: next.planId }]);
  }
  if (/^(?:please |can (?:you|i|we) |could (?:you|i|we) |i (?:want|need) )?(?:to )?(?:(?:make|set|turn) (?:today|tomorrow) (?:into |as )?(?:a |my )?rest(?: day)?|(?:have|take|give me) a rest day(?: today| tomorrow)?|(?:skip|cancel) (?:today|tomorrow|(?:today|tomorrow)['’]s (?:workout|session)|my (?:workout|session) (?:today|tomorrow)))$/.test(text)) {
    return prompt('I can’t change your calendar. Open Calendar, choose the workout and skip it there. You can put it back later. I haven’t changed anything.',
      [{ label: 'Check my schedule', message: 'Show my schedule' }]);
  }
  const swap = text.match(/^(?:please )?(?:swap|replace|substitute)(?: (.*))?$/);
  if (!swap || /\b(for|with|to)\b/.test(text)) return null;
  if (!plan) return prompt(context.plans.length ? 'Which plan should we use?' : 'Create a plan before swapping an exercise.',
    context.plans.slice(0, 5).map(p => ({ label: p.name, message: 'Swap an exercise', planId: p.id })));
  if ('schema' in plan) return prompt('Choose an editable plan to swap an exercise.', [{ label: 'My plans', message: 'Show my plans' }]);
  const named = mentionedExercise(swap[1] ?? '', context.catalog.filter(ex => plan.items.some(item => item.exerciseId === ex.id)));
  const matches = plan.items.filter(item => input.itemId ? item.id === input.itemId : item.exerciseId === named?.id);
  const selected = matches.length === 1 ? matches[0] : undefined;
  if (!selected) return prompt(`Which exercise in ${plan.name} should I replace? Say “swap” followed by its name.`, plan.items.slice(0, 10).map(item => ({
    label: context.exerciseName(item.exerciseId), message: 'Swap this exercise', planId: plan.id, itemId: item.id,
  })));
  const name = context.exerciseName(selected.exerciseId);
  // Offer similar movements first, and nothing the plan already has.
  const wanted = new Set(words(name).split(' '));
  const shared = (other: string) => words(other).split(' ').filter(word => wanted.has(word)).length;
  return prompt(`What should replace ${name}? Ask me to swap ${name} for an exercise from your list.`,
    context.exercises.filter(ex => !plan.items.some(item => item.exerciseId === ex.id))
      .sort((a, b) => shared(b.name) - shared(a.name)).slice(0, 5).map(ex => ({
      label: ex.name, message: `Swap it for ${ex.id}`, planId: plan.id, itemId: selected.id,
    })));
}
