import { displayLoad, kgFromDisplay, loadStep } from '../../../../features/training/model';
import type { Move, Plan, Profile, Session } from '../../../contract';
import { countOf, planFor, targetsOf, withMoves, withTargets } from '../model';

export type Choice = { label: string; detail: string; profile: Profile };
export type Way = 'edit' | 'schedule' | 'settings' | 'snack' | 'today';
export type Offer =
  | { kind: 'choices'; about: string; choices: Choice[] }
  | { kind: 'move'; move: Move }
  /** What to do after a symptom. Never a way back into exercise. */
  | { kind: 'rest' }
  | { kind: 'ways'; ways: { label: string; to: Way }[] }
  | { kind: 'lighter' }
  | { kind: 'resume' }
  | { kind: 'undo'; undo: () => void };
export type Answer = { text: string; more?: string; alert?: boolean; offer?: Offer; next?: readonly string[] };
export type Facts = { profile: Profile; plan: Plan; active: Session | null };

export const say = {
  time: 'My time changed', gear: 'Other equipment', hard: 'It felt too hard', unwell: 'I have pain or feel unwell',
  show: 'Show me how', low: 'Low energy today', change: 'Swap something',
  sharp: 'It hurts', pause: 'Pause training for now', resume: 'Resume training', prefer: 'It’s just a preference', lighter: 'Make it lighter', shorter: 'Make it shorter',
} as const;
export const openers = [say.time, say.hard, say.show, say.change, say.gear, say.low, say.unwell] as const;
export const openersDuring = [say.hard, say.unwell, say.show, say.change] as const;

const gear = { bodyweight: 'Bodyweight only', dumbbells: 'Dumbbells', gym: 'Full gym' };
const joints = ['knees', 'back', 'shoulders'] as const;

const size = (plan: Plan) => `${countOf(plan.moves.length, 'exercise')}, ${countOf(plan.total, 'set')}`;
const option = (profile: Profile, change: Partial<Profile>, label: string): Choice => {
  const next = { ...profile, ...change };
  return { label, detail: size(planFor('a', next)), profile: next };
};

const heard = (text: string, words: RegExp) => words.test(text.toLowerCase());
const symptoms = new RegExp([
  /\b(fell|fallen|falling over|had a fall|took a fall|tripped)\b(?! (behind|asleep|in love|off (track|the wagon)))/,
  /\b(pain\w*|hurt\w*|unwell|dizz\w*|faint\w*|sick|nausea\w*|nauseous|vomit\w*|chest|breath\w*|numb\w*|injur\w*|swollen|swelling|bleed\w*|sharp|ill|heart\w*|collaps\w*|tingl\w*|palpitation\w*|emergency|fever\w*|headache\w*|cramp\w*|sprain\w*|strain\w*|popped|tore|torn|stroke)\b/,
  /\blight[- ]?headed\w*/, /\b(pass|passed|passing|black|blacked|blacking) out\b/, /\bthr(ow|ew|owing) up\b/,
  /\bnot (feeling |so |too |very )*(well|good|right|ok|okay)\b/, /\bfeel(s|ing)? (really |a bit |a little |so )?(bad|awful|terrible|weird|odd|off|funny|weak|worse|shaky)\b/,
].map(({ source }) => source).join('|'));

const unsure = /\b(but|unless|until|except|only|when|though|although|however|if|after|sometimes)\b/;
/** "No pain today" is good news. Anything that adds a "but" is still read as a symptom. */
const withoutDenials = (text: string) => heard(text, unsure) ? text
  : text.toLowerCase().replace(/\b(no|zero|without( any)?|free of) (more )?pains?\b|\bpain[- ]free\b|\b(doesn|didn|isn)[’']t (hurt|painful)\b|\bnot (hurt|hurting|painful|in pain)\b/g, ' ');
/** A question about how to breathe, not trouble breathing. */
const breathing = (text: string) => heard(text, /\b(how|when) (do|should|can|to)\b.*\bbreath(e|ing)\b|\bshould i (breathe|hold my breath)\b/)
  && !heard(text, /\b(hard|trouble|difficult\w*|can[’']t|cannot|short\w*|out of|tight\w*|struggl\w*|pain\w*|hurt\w*|stop|dizz\w*|faint\w*)\b/);

export function stopNow(active: boolean): Answer {
  return {
    alert: true, text: active ? 'Stop exercising now.' : 'Please don’t exercise right now.',
    more: 'Call your local emergency number if you have chest pain or pressure, severe trouble breathing, fainting, severe pain or a serious injury. Don’t drive yourself. '
      + 'For other pain, dizziness or anything new or getting worse, please get medical advice before you exercise again. '
      + (active ? 'I can’t assess symptoms. Your workout is still open, and nothing you logged is lost.' : 'I can’t assess symptoms. Your plan hasn’t changed.'),
    offer: { kind: 'rest' }, next: [],
  };
}

/** Finds the movement a question names, such as "how do I row?" */
function named(text: string, plan: Plan) {
  const words = text.toLowerCase();
  return plan.moves.find(move => words.includes(move.name.toLowerCase()))
    ?? plan.moves.find(move => move.name.toLowerCase().split(/[\s-]+/).some(part => part.length > 2 && new RegExp(`\\b${part}(s|es)?\\b`).test(words)));
}

const week: Answer = { text: 'Your week is yours to shape. Pick the days that suit you.', offer: { kind: 'ways', ways: [{ label: 'Open Schedule', to: 'schedule' }] } };
const variety = (during: boolean, move?: Move): Answer => during
  ? { text: 'Good idea. Go back to your workout, tap the timer to pause, then choose “This isn’t working for me.” You can swap the exercise there and keep what you’ve logged.' }
  : { text: move ? `No problem. You can swap ${move.name.toLowerCase()} for something else in Edit workout.` : 'Variety is good. You can swap any exercise in today’s workout.', offer: { kind: 'ways', ways: [{ label: 'Edit workout', to: 'edit' }] } };

/**
 * The sample coach. It answers from the words it recognises and says so when it does not.
 * Anything that sounds like a symptom always comes first.
 */
export function answer(text: string, { profile, plan, active }: Facts): Answer {
  const during = !!active;
  const joint = joints.find(area => heard(text, new RegExp(`\\b${area.replace(/s$/, '')}s?\\b`)) && !heard(text, /\b(come|came|go|going|get|getting|be|i’m|i'm|am|right) back\b/));
  const swap = text === say.change || heard(text, /\b(swap\w*|replace\w*|instead|something else|(don[’']t|do not) (like|enjoy|want)|hate|(can[’']t|cannot|can not) do)\b/);
  if (breathing(text)) return { text: 'Breathe out as you push, lift or stand up, and in on the way back.', more: 'Try not to hold your breath. If breathing ever feels hard, stop and tell me.' };
  if (heard(withoutDenials(text), symptoms) && text !== say.prefer) return stopNow(during);
  if (withoutDenials(text) !== text && withoutDenials(text) !== text.toLowerCase()) return { text: 'I’m glad to hear that.', more: 'If anything changes, stop and tell me.', next: during ? openersDuring : [say.time, say.show, say.change] };
  if (profile.avoid === 'pause') {
    return { text: 'Training is paused, so there’s nothing planned.', more: 'If you’ve been checked and feel ready, you can pick it up again.', offer: { kind: 'resume' }, next: [say.unwell] };
  }
  if (heard(text, /\b(eat\w*|food|meals?|diet\w*|protein|calorie\w*|snacking|drink\w*|(lose|losing|gain|gaining) weight|weight loss|supplements?|medicine|medication\w*|pills?)\b/)) {
    return { text: 'That’s one for your doctor or a dietitian. I don’t want to guess.', more: 'What I can do is keep your workouts at a pace you’ll want to come back to.', next: during ? openersDuring : [say.time, say.low, say.show] };
  }
  if (heard(text, /\b(heavier|too (easy|light)|harder|more weight|challeng\w*|add weight|go up)\b/)) {
    return during ? { text: 'Good to hear. Tap the weight or reps for this set and raise it one step.', more: 'If the last two reps still feel steady, it’s a good step.' }
      : { text: 'Good to hear. You can raise the weight or reps for each set.', more: 'One step at a time works well.', offer: { kind: 'ways', ways: [{ label: 'Edit workout', to: 'edit' }] } };
  }
  if (heard(text, /\b(change|move|different|switch|shift)\b.*\b(days?|week\w*|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow)\b/)) return week;
  if (text === say.time || text === say.shorter || heard(text, /\b(time|minutes?|busy|hurry|quick\w*|short\w*|longer|late)\b/)) {
    return {
      text: 'Happy to fit your day. How long do you have?',
      more: during ? 'This changes your next workout. The one that’s open stays as it is.' : undefined,
      offer: { kind: 'choices', about: 'Time', choices: ([10, 20, 35] as const).filter(minutes => minutes !== profile.minutes).map(minutes => option(profile, { minutes }, `${minutes} minutes`)) },
    };
  }
  if (text === say.gear || heard(text, /\b(equipment|dumbbells?|gym|hotel|travel\w*|weights? at home|no weights?|bands?)\b/)) {
    return {
      text: 'We can work with whatever is around. What do you have?',
      more: during ? 'This changes your next workout. The one that’s open stays as it is.' : undefined,
      offer: { kind: 'choices', about: 'Equipment', choices: (['bodyweight', 'dumbbells', 'gym'] as const).filter(item => item !== profile.equipment).map(equipment => option(profile, { equipment }, gear[equipment])) },
    };
  }
  if (joint && text !== say.prefer) {
    return {
      text: `Thanks for telling me about your ${joint}. Does it hurt, or would you just rather go easy on it?`,
      next: [say.sharp, `Go easy on my ${joint}`],
      ...(heard(text, /\beasy\b/) ? {
        text: `We’ll go easy on your ${joint}. Here’s what that looks like.`, next: undefined,
        offer: { kind: 'choices' as const, about: 'Go easy', choices: [option(profile, { avoid: joint }, `Go easy on my ${joint}`)] },
      } : {}),
    };
  }
  if (text === say.hard) {
    return { text: 'Thanks for telling me. Hard is fine, too hard isn’t. What would feel better?', more: 'If anything hurts, stop and tell me.', next: [say.lighter, say.shorter, say.change, say.unwell] };
  }
  if (text === say.lighter || heard(text, /\b(heavy|light\w*|too much|hard\w*|difficult|tough|struggl\w*|weights?)\b/)) {
    return plan.moves.some(move => move.weighted && move.kg > 0)
      ? { text: 'Let’s take a little off each weight. The exercises stay the same.', offer: { kind: 'lighter' } }
      : { text: 'You’re already at bodyweight, so let’s take two reps off each set.', offer: { kind: 'lighter' } };
  }
  const move = named(text, plan);
  if (swap && !/\bhow\b/i.test(text)) return variety(during, move);
  if (text === say.show || move || heard(text, /\b(how do|show|form|technique|demo\w*)\b/)) {
    return move ? { text: `${move.name}, step by step. Go at a pace that feels steady.`, offer: { kind: 'move', move } }
      : plan.moves.length ? { text: 'Of course. Which one?', next: plan.moves.map(item => item.name) } : { text: 'There’s no workout on your plan right now. You can review your choices in Settings.', offer: { kind: 'ways', ways: [{ label: 'Open Settings', to: 'settings' }] } };
  }
  if (heard(text, /\b(different|change|bor(ed|ing)|another|variety)\b/)) return variety(during);
  if (text === say.low || heard(text, /\b(tired|mood|motivat\w*|lazy|sleep\w*|stress\w*|can’t|can't|skip|feel like)\b/)) {
    return {
      text: 'That’s alright. Some days are for a little, and a little counts.',
      more: during ? 'You can save what you’ve done so far. It all goes in your history.' : 'One easy minute, or ten gentle ones?',
      ...(during ? {} : { offer: { kind: 'ways', ways: [{ label: 'One-minute snack', to: 'snack' }] }, next: [say.shorter] } as const),
    };
  }
  if (heard(text, /\b(sore\w*|stiff\w*|ache\w*|aching|recover\w*|rest day)\b/)) {
    return { text: 'A dull ache for a day or two after something new is common. Easy movement usually helps.', more: 'If it’s sharp, swollen or getting worse, stop and get medical advice.', next: [say.sharp, say.lighter, say.shorter] };
  }
  if (heard(text, /\b(schedule|days?|tomorrow|week\w*|monday|tuesday|wednesday|thursday|friday|saturday|sunday|move)\b/)) {
    return week;
  }
  if (heard(text, /\b(thanks|thank you|great|lovely|good|better|cheers)\b/)) return { text: 'You’re welcome. I’m here whenever you need me.' };
  if (heard(text, /^(hi|hello|hey|good morning|morning)\b/)) return { text: 'Hello! It’s good to see you. What would help today?' };
  return { text: 'I’m not sure I followed that. I’m a sample coach, so I know a few things well.', more: 'Try one of these, or tell me in other words.', next: during ? openersDuring : openers };
}

/** A step down for every set still to come: a lighter weight, or two fewer reps when there is none. */
export function lighter(plan: Plan, unit: Profile['unit'], logged?: Session['entries']): Plan {
  return withMoves(plan, plan.moves.map(move => {
    const done = logged?.filter(entry => entry.moveId === move.id).length ?? 0;
    return withTargets(move, targetsOf(move).map((target, i) => {
      if (i < done) return target;
      if (!move.weighted || !target.kg) return { ...target, reps: Math.max(3, target.reps - 2) };
      const shown = displayLoad(target.kg, unit);
      const drop = Math.max(loadStep(unit), Math.round(shown * 0.2));
      return { ...target, kg: kgFromDisplay(Math.max(loadStep(unit), shown - drop), unit) };
    }));
  }));
}
