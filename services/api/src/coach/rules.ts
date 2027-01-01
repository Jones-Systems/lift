import { localDate } from '../activity/calendar.js';
import { kilogramsPerPound } from '../activity/metrics.js';
import type { PlanItem, SavedPlan } from '../schemas.js';
import type { BucketMetrics } from '../training-stats/schemas.js';
import type { CoachContext } from './context.js';
import { mentionedExercise } from './proposals.js';

const soreWords = /\b(?:sore+|soreness|doms)\b/i;
// "Back to training" and "hip thrust" name no painful area. Leave those out of the reply, never out of the safety check.
const notBodyPart = /\b(?:(?:get|getting|go|going|come|coming|ease|easing) back|back (?:to|at|in|into|on|squats?|rows?|extensions?)|shoulder (?:press(?:es)?|raises?)|hip (?:thrusts?|hinges?)|(?:wrist|neck) curls?)\b/g;
const movement = /\b(squat|deadlift|lunge|press|row|hinge|step up|push up|pull up|run)(?:s|es|ning|ting)?\b/;

function joined(items: string[]) {
  return items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items.at(-1);
}

/** Names only what the person wrote, so the answer is about their question. It never guesses a cause. */
function concern(text: string) {
  const parts = text.replace(notBodyPart, ' ')
    .match(/\b(?:kne+s?|elbows?|wrists?|ankles?|hips?|shoulders?|lower back|back|neck|spine)\b/g) ?? [];
  const areas = [...new Set(parts.map(part => part.replace(/^kne+/, 'knee')))];
  const named = text.match(movement)?.[1];
  return { area: areas.length ? 'your ' + joined(areas) : '',
    exercise: !named ? 'exercises that use that area' : named === 'run' ? 'running' : named === 'press' ? 'presses' : named + 's' };
}

export function safetyReply(message: string): string | null {
  const text = message.toLowerCase()
    .replace(/\bcan\s*['\u2018\u2019\u02bc\u02b9\u2032\uff07\u0060]\s*t\b/g, 'cant')
    .replace(/\bi[’']ll\b/g, 'i will')
    .replace(/[’']/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    // Remove only the specific denial. A later symptom in the same sentence still wins.
    .replace(/\b(?:no|without|dont have|do not have) (?:any )?(?:(?:sharp|shooting|joint|chest) )?pain\b/g, ' ')
    .replace(/\bpain free\b/g, ' ');
  const emergency = /\b(?:medical emergency|emergency|heart attack|stroke|passed out|blacked out|fainted|cant breathe|can ?not breathe|difficulty breathing|shortness of breath|trouble breathing)\b/;
  const chest = /\bchest\b.{0,35}\b(pains?|pressure|ache|aches|hurt|hurts|tight|tightness|burning|discomfort|heavy|heaviness|squeezing)\b|\b(pains?|pressure|burning|tightness|discomfort|ache)\b.{0,35}\bchest\b/;
  if (emergency.test(text) || chest.test(text))
    return 'Stop exercising now and call your local emergency services immediately. Do not drive yourself. I can’t assess this safely here. Your plan is unchanged.';
  const medical = /\b(?:pregnan\w*|pregnent|postpartum|sur[gj]ery|surgical|post op|ill(?:ness)?|sick|fever\w*|prescri(?:bed|ption)\w*|medicines?|medications?|meds|medical clearance|doctors? clearance|cleared by (?:a |my )?doctor)\b/;
  if (medical.test(text))
    return 'Pause training and check with your healthcare professional before changing your routine. I can’t give medical clearance or advise on medication. Your plan is unchanged.';
  const joint = /\b(?:kne+s?|joints?|elbows?|wrists?|ankles?|hips?|shoulders?|back|neck|spine|tendons?)\b/;
  const soreness = soreWords.test(text);
  const routine = /\b(?:doms|normal|ordinary|mild|muscles?|quads?|hamstrings?|glutes?|biceps?|triceps?|calves|after (?:my |a )?(?:workout|lifting|training|leg day)|post workout)\b/.test(text);
  const symptom = /\b(pain\w*|aches?|aching|sharp|radiat\w+|shooting|diz\w*|light ?headed\w*|faint\w*|numb\w*|tingl\w*|hurts?|hurting|injur\w*|diagnos\w*|torn|tear|tore|sprain\w*|fractur\w*|strain(?:ed)?|swelling|swollen|dislocat\w*|did i break|broken)\b/.test(text);
  const severe = /\b(severe|extreme|unbearable|worse|worsening)\b/.test(text);
  const { area, exercise } = concern(text);
  if (soreness && area && !symptom && !severe)
    return `Not today. Leave out ${exercise} while you have soreness in ${area}. I can’t tell what is causing it or whether training is safe for you. ` +
      `Rest ${area} and skip anything that makes the soreness worse. Check with a healthcare professional before you train that area again. ` +
      'Get medical help promptly for swelling, numbness, a joint that gives way or trouble putting weight on it. Your plan is unchanged.';
  if (symptom || (soreness && (joint.test(text) || !routine || severe)))
    return `Stop exercising and get to a safe resting position.${area ? ` Don’t train through a problem with ${area}.` : ''} Seek medical evaluation before resuming. If symptoms are severe or worsening, call emergency services now. I can’t diagnose an injury or recommend training through it. Your plan is unchanged.`;
  return null;
}

export function sorenessGuidance(message: string): string | null {
  if (!soreWords.test(message)) return null;
  return 'For ordinary muscle soreness after training, give those muscles a rest. Try an easy walk if comfortable and skip hard sets for now. Stop if it hurts. If soreness persists or gets worse, check with a healthcare professional.';
}

const number = (value: number) => Number(value.toFixed(2));
const countOf = (value: number, noun: string) => `${value} ${noun}${value === 1 ? '' : 's'}`;
function totals(metrics: BucketMetrics & { completedSessions: number }, useLb: boolean) {
  const reps = metrics.repetitions === null ? 'rep total unavailable' : `${metrics.repetitions} reps`;
  const volume = metrics.volumeKg === null ? 'volume unavailable because some sets have no measured load' :
    `${number(useLb ? metrics.volumeKg / kilogramsPerPound : metrics.volumeKg)} ${useLb ? 'lb' : 'kg'}-reps of volume`;
  return `${countOf(metrics.completedSessions, 'completed workout')}, ${countOf(metrics.confirmedSets, 'confirmed set')}, ${reps}, ${volume}.`;
}

function describe(plan: SavedPlan, context: CoachContext, sessionId?: string) {
  if ('schema' in plan) return `${plan.name} has ${plan.items.length} exercises and an estimated ${plan.duration.minMinutes}–${plan.duration.maxMinutes} minutes.`;
  const lb = context.preferences.loadUnit === 'lb';
  const target = (item: PlanItem) => {
    const name = context.exerciseName(item.exerciseId, sessionId);
    if (item.targetKg === 0 && item.id.startsWith('starter-')) {
      const label = context.catalog.find(exercise => exercise.id === item.exerciseId)?.loadLabel ?? '';
      const guide = /^Bodyweight/i.test(label) ? 'body weight' : /^Band/i.test(label) ? 'choose your band' : 'choose your weight';
      return `${name} (${item.setTarget} × ${item.repMin}–${item.repMax}, ${guide})`;
    }
    const load = lb ? number(item.targetKg / kilogramsPerPound) : item.targetKg;
    return `${name} (${item.setTarget} × ${item.repMin}–${item.repMax} at ${load} ${lb ? 'lb' : 'kg'})`;
  };
  return `${plan.name} is planned for ${plan.minutes} minutes. ${plan.items.map(target).join(', ')}.`;
}

export function answerQuestion(message: string, context: CoachContext): string | null {
  const text = message.toLowerCase();
  const { stats, profile, preferences, schedule, upcoming, plan, activeSession } = context;
  const exercise = mentionedExercise(text, context.exercises);
  if (/\b(cues?|form|technique|how to|how (?:do|should|can) i|tips?)\b/.test(text) && exercise) {
    const cues = [...exercise.requiredConstraints ?? [], ...exercise.cues ?? []].map(cue => cue.text);
    return cues.length ? `${exercise.name} — ${cues.join(' ')}` : `I don’t have saved cues for ${exercise.name}.`;
  }
  if (/\b(last (?:\d+ )?(?:workouts?|sessions?)|last time|recent (?:training|workouts?|sessions?)|(?:workout |training |my )history|previous (?:workout|session)|last train)\b/.test(text) && !/\bweek\b/.test(text)) {
    const finished = context.recent;
    if (!finished.length) return stats.completedSessions ? 'No completed workouts in your ten most recent sessions.' : 'You have no completed workouts yet.';
    return finished.slice(0, /\b(last|previous) (workout|session|time)\b/.test(text) ? 1 : 3).map(session => {
      const count = session.sets.filter(set => set.status === 'confirmed').length;
      const names = session.occurrences.slice(0, 3).map(o => context.exerciseName(o.exerciseId, session.id));
      const extra = session.occurrences.length > names.length ? ' and more' : '';
      return `${localDate(session.completedAt!, schedule.zone)} — ${session.planSnapshot.name}, ${countOf(count, 'confirmed set')}. ${names.join(', ')}${extra}.`;
    }).join('\n');
  }
  if (/\b(schedule|scheduled|next workout|next session|when (?:do i train|is my next workout)|training days|calendar|planned for|rest day|training tomorrow)\b/.test(text) ||
      (/\b(?:train(?:ing)? today|workout today|today['’]s workout|what['’]s on today)\b/.test(text) && !activeSession && !/\b(sets?|reps?|stats?|volume)\b/.test(text))) {
    const days = upcoming.slice(0, 5).map(day => {
      const time = day.time?.kind === 'exact' ? day.time.at : day.time?.kind;
      return `${day.date} — ${day.planName}${time && time !== 'any' ? ' (' + time + ')' : ''}`;
    });
    const today = upcoming.some(day => day.date === schedule.today) ? '' : 'No remaining session scheduled today. ';
    return today + (days.length ? `${schedule.derived ? 'Suggested' : 'Scheduled'} workouts in ${schedule.zone}.\n${days.join('\n')}` :
      'No workouts planned in the next two weeks.');
  }
  if (/\b(stats?|statistics|volume|progress|streak|weekly (?:training|workouts?)|workouts? (?:this|last) week|sets?|reps?|how many workouts|how much (?:did i lift|weight)|heaviest|lifted|total)\b/.test(text)) {
    const lb = preferences.loadUnit === 'lb';
    if (/\b(week|weekly)\b/.test(text)) {
      const week = context.weeks[text.includes('last week') ? 0 : 1]!;
      return `Week of ${week.start} (${schedule.zone}), across all exercises. ${totals(week, lb)} Confirmed sets include workouts in progress.`;
    }
    if (exercise) {
      const row = stats.byExercise.find(entry => entry.exerciseId === exercise.id);
      if (!row) return `No confirmed sets of ${exercise.name} yet.`;
      const best = row.maxWeightKg == null ? 'Highest load unavailable.' :
        `Highest recorded load was ${number(lb ? row.maxWeightKg / kilogramsPerPound : row.maxWeightKg)} ${lb ? 'lb' : 'kg'}.`;
      return `${exercise.name} — ${countOf(row.confirmedSets, 'confirmed set')}${row.repetitions === null ? '' : ', ' + row.repetitions + ' reps'}. ${best}`;
    }
    return `All time, ${totals(stats, lb)} Your streak is ${countOf(context.streak.weeks, 'week')}. Confirmed sets include workouts in progress.`;
  }
  if (/\b(active|in progress|current workout|workout right now|today['’]s workout)\b/.test(text) && activeSession) {
    return `In progress, ${countOf(activeSession.sets.filter(set => set.status === 'confirmed').length, 'confirmed set')}. ${describe(activeSession.planSnapshot, context, activeSession.id)}`;
  }
  if (/\b(goals?|profile|preferences|equipment|training background)\b/.test(text)) {
    const goals = profile.goals.length ? `Your goals include ${profile.goals.join(', ')}.` : 'You haven’t recorded a goal yet.';
    return `${goals} Your preferences are ${preferences.trainingDaysPerWeek} days a week, ${preferences.sessionMinutes} minutes per session. Equipment listed — ${preferences.equipment.join(', ') || 'none'}.`;
  }
  if (/\b(my plans?|my workouts?|my routine|my exercises?|my session|show plans?|show workouts?|workout plan)\b/.test(text)) {
    if (plan && !/\bplans\b/.test(text)) return describe(plan, context);
    return context.plans.length ? `Your saved plans include ${context.plans.slice(0, 10).map(p => p.name).join(', ')}.` :
      'You don’t have a saved plan yet. Create one to get a workout preview.';
  }
  return null;
}
