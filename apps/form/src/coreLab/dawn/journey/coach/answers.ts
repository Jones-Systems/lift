import { displayLoad, kgFromDisplay, loadStep } from '../../../../features/training/model';
import type { Move, Plan, Profile, Session } from '../../../contract';
import { countOf, planFor, swapsFor, targetsOf, withMoves, withTargets } from '../model';

export type Choice = { label: string; detail: string; profile: Profile };
export type Way = 'edit' | 'schedule' | 'settings' | 'snack' | 'today';
export type Offer =
  | { kind: 'choices'; about: string; choices: Choice[] }
  | { kind: 'move'; move: Move }
  /** What to do after a symptom. Never a way back into exercise. */
  | { kind: 'rest' }
  | { kind: 'ways'; ways: { label: string; to: Way }[] }
  | { kind: 'lighter' }
  /** Gentler ways to go on, or a pause, for someone who is going to ask their doctor first. */
  | { kind: 'easier'; joint?: Joint }
  /** Exercises that can stand in for one in the workout under way. */
  | { kind: 'swap'; from: Move; options: Move[] }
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
type Joint = (typeof joints)[number];

const size = (plan: Plan) => `${countOf(plan.moves.length, 'exercise')}, ${countOf(plan.total, 'set')}`;
const option = (profile: Profile, change: Partial<Profile>, label: string): Choice => {
  const next = { ...profile, ...change };
  return { label, detail: size(planFor('a', next)), profile: next };
};

const heard = (text: string, words: RegExp) => words.test(text.toLowerCase());
const symptoms = new RegExp([
  /\b(fell|fallen|falling over|had a fall|took a fall|tripped)\b(?! (behind|asleep|in love|off (track|the wagon)))/,
  /\b(pain\w*|hurt\w*|unwell|dizz\w*|faint\w*|sick|nausea\w*|nauseous|vomit\w*|chest|breath\w*|numb\w*|injur\w*|swollen|swelling|bleed\w*|sharp|ill|heart\w*|collaps\w*|tingl\w*|palpitation\w*|emergency|fever\w*|headache\w*|cramp\w*|sprain\w*|strain\w*|popped|tore|torn|stroke)\b/,
  /\b(acting up|flar(e|es|ed|ing)[- ]?up)\b/, /\blight[- ]?headed\w*/, /\b(pass|passed|passing|black|blacked|blacking) out\b/, /\bthr(ow|ew|owing) up\b/,
  /\bnot (feeling |so |too |very )*(well|good|right|ok|okay)\b/, /\bfeel(s|ing)? (really |a bit |a little |so )?(bad|awful|terrible|weird|odd|off|funny|weak|worse|shaky)\b/,
].map(({ source }) => source).join('|'));

const unsure = /\b(but|unless|until|except|only|when|though|although|however|if|after|sometimes)\b/;
/** "No pain today" is good news. Anything that adds a "but" is still read as a symptom. */
const withoutDenials = (text: string) => heard(text, unsure) ? text
  : text.toLowerCase().replace(/\b(no|zero|without( any)?|free of) (more )?pains?\b|\bpain[- ]free\b|\b(doesn|didn|isn)[’']t (hurt|painful)\b|\bnot (hurt|hurting|painful|in pain)\b/g, ' ');
/** A question about how to breathe, not trouble breathing. */
const breathing = (text: string) => heard(text, /\b(how|when) (do|should|can|to)\b.*\bbreath(e|ing)\b|\bshould i (breathe|hold my breath)\b/)
  && !heard(text, /\b(hard|trouble|difficult\w*|can[’']t|cannot|short\w*|out of|tight\w*|struggl\w*|pain\w*|hurt\w*|stop|dizz\w*|faint\w*)\b/);

// Health facts that belong with a doctor: operations, lasting conditions, a recent illness, medicines, and asking whether
// training is safe at all. They are not symptoms, so they never sound the alarm by themselves.
const body = 'hips?|knees?|shoulders?|joints?|valves?|ankles?|elbows?|discs?|wrists?';
const lasting = /\bheart[- ](valve|bypass|condition|disease|failure|surgery|operation|murmur|rhythm|transplant|medic\w*|pills?|tablets?)\b|\b(a|an old|any) heart (problem|issue)\b/;
const medical = new RegExp([
  lasting.source,
  new RegExp(`\\b(${body}) replace\\w*|\\b(new|artificial|replacement) (${body})\\b(?! \\w*(exercise|move|press|raise|workout|stretch))|\\b(${body}) (\\w+ )?(been |was |were |got )?(replaced|fused|repaired)\\b|\\breplaced (my|a|one|both)( \\w+)? (${body})\\b`).source,
  /\b(had|having|after|since) (an?|my|the|two|both)( \w+)? replacements?\b/.source,
  /\b(surger\w*|surgical|operation\w*|operated|pacemaker|stents?|bypass|transplant|arthrit\w*|osteo\w*|blood pressure|hypertension|hypertensive|cholesterol|heart attacks?|strokes?|angina|diabet\w*|insulin|asthma\w*|copd|hernia\w*|sciatica|slipped disc|epilep\w*|parkinson\w*|multiple sclerosis|cancer|chemo\w*|pregnan\w*|expecting a baby|postpartum|gave birth|illness\w*|covid|flu|pneumonia|infection\w*|virus|fractur\w*|medication\w*|medicines?|tablets?|pills?|blood thinners?|prescri\w*)\b/.source,
  /\b(safe|unsafe|dangerous|risky)\b/.source,
  /(^|[.,;?!] *|\b(and|so|but|if|whether|wonder|or) )(should i|i should|i shouldn[’']t) (even |really |still )?be (doing|exercis\w*|train\w*|lift\w*|working out)\b/.source,
  /\b(too old|(at|for) my age)\b/.source,
].join('|'));
const longAgo = /\b(last (month|year|winter|spring|summer|autumn|fall)|(months?|years?) ago|in (19|20)\d\d)\b/;
const lately = /\b(last (week|month|year|winter|spring|summer|autumn|fall)|recent\w*|(weeks?|months?|years?) ago|(getting|got) over|recover\w* from)\b/;
const rightNow = /\b(now|just|today|tonight|still|again|keeps?|this (morning|afternoon|evening|week)|last night|yesterday|having|think|might)\b/;
/** Takes out what is over or long known, so only what is felt now is left to sound the alarm. */
function withoutHistory(text: string) {
  const words = text.toLowerCase();
  if (heard(words, rightNow)) return words.replace(lasting, ' ');
  return words.replace(new RegExp(lasting.source, 'g'), ' ')
    .replace(/\b(had|survived|after|since|history of|recover\w* from)( (a|an|my|the|two))?( \w+)?[- ](strokes?|heart attacks?)\b/g, ' ')
    .replace(heard(words, lately) ? /\b(ill|sick|unwell|fever)\b/g : /$^/, ' ')
    .replace(heard(words, longAgo) ? /\b(injur\w*|sprain\w*|strain\w*|torn|tore|fell|had a fall)\b/g : /$^/, ' ');
}
/** Told by a doctor that it is fine to go on. */
const cleared = (text: string) => heard(text, /\b(doctor|physio\w*|surgeon|nurse|cardiologist|gp)\b.*\b(cleared|fine|ok|okay|go ahead|happy|allowed|approved|safe)\b|\b(been|am|i[’']m) cleared\b/)
  && !heard(text, /\b(not|no|never|until|before|yet|unless|but|if|should|would|ask|\w+n[’']t)\b/);

const doctor = 'Thank you for telling me. Please check with your doctor before you go on.';
const easier = (during: boolean, joint: Joint | undefined, joined: boolean): Answer => ({
  text: doctor,
  more: during ? 'I can’t judge what is safe for you. You can save what you’ve done and finish here, or make the rest of this workout lighter.'
    : 'I can’t judge what is safe for you. Until you have asked, you can pause training or make it easier.',
  offer: { kind: 'easier', joint },
  next: joint || !joined || during ? [] : joints.map(area => `Go easy on my ${area}`),
});

export function stopNow(active: boolean): Answer {
  return {
    alert: true, text: active ? 'Stop exercising now.' : 'Please don’t exercise right now.',
    more: 'Call your local emergency number if you have chest pain or pressure, severe trouble breathing, fainting, severe pain or a serious injury. Don’t drive yourself. '
      + 'For other pain, dizziness or anything new or getting worse, please get medical advice before you exercise again. '
      + (active ? 'I can’t assess symptoms. Your workout is still open, and nothing you logged is lost.' : 'I can’t assess symptoms. Your plan hasn’t changed.'),
    offer: { kind: 'rest' }, next: [],
  };
}

const spoken: Record<string, number> = { five: 5, ten: 10, fifteen: 15, twenty: 20, 'twenty-five': 25, thirty: 30, 'thirty-five': 35, forty: 40, 'half an hour': 30, 'an hour': 60, 'one hour': 60 };
/** The minutes a message names, if any. */
function minutesIn(text: string) {
  const words = text.toLowerCase(), digits = words.match(/\b(\d{1,3})[ -]?min/);
  const name = words.match(/\b(five|ten|fifteen|twenty(?:-five)?|thirty(?:-five)?|forty)[ -]min|\b(half an hour|an hour|one hour)\b/);
  return digits ? Number(digits[1]) : name ? spoken[name[1] ?? name[2]] : undefined;
}

/** Finds the movement a question names, such as "how do I row?" */
function named(text: string, plan: Plan) {
  const words = text.toLowerCase();
  return plan.moves.find(move => words.includes(move.name.toLowerCase()))
    ?? plan.moves.find(move => move.name.toLowerCase().split(/[\s-]+/).some(part => part.length > 2 && new RegExp(`\\b${part}(s|es)?\\b`).test(words)));
}

const snack = { label: 'One-minute snack', to: 'snack' } as const;
const week: Answer = { text: 'You can change your training days in Schedule.', offer: { kind: 'ways', ways: [{ label: 'Open Schedule', to: 'schedule' }] } };
/** The exercise in hand, or a named one that still has sets to do. */
function pending(active: Session, move?: Move) {
  const left = active.plan.moves.filter(item => active.entries.filter(entry => entry.moveId === item.id).length < item.sets);
  return left.find(item => item.id === move?.id) ?? left[0];
}
const variety = ({ profile, active }: Facts, move?: Move): Answer => {
  if (!active) return { text: move ? `No problem. You can swap ${move.name.toLowerCase()} for something else in Edit workout.` : 'Variety is good. You can swap any exercise in today’s workout.', offer: { kind: 'ways', ways: [{ label: 'Edit workout', to: 'edit' }] } };
  const from = pending(active, move);
  if (!from) return { text: 'Every set in this workout is done, so there’s nothing left to swap.', next: [] };
  const options = swapsFor(from, active.plan, profile).slice(0, 3);
  if (!options.length) return { text: `I have nothing that fits in place of ${from.name.toLowerCase()} right now. It can be lighter instead.`, offer: { kind: 'lighter' } };
  return { text: `What would you like instead of ${from.name.toLowerCase()}?`, more: 'Sets you’ve logged stay as they are.', offer: { kind: 'swap', from, options } };
};

/**
 * The sample coach. It answers from the words it recognises and says so when it does not.
 * Anything that sounds like a symptom always comes first.
 */
export function answer(text: string, facts: Facts): Answer {
  const { profile, plan, active } = facts;
  const during = !!active;
  const joint = joints.find(area => heard(text, new RegExp(`\\b${area.replace(/s$/, '')}s?\\b`)) && !heard(text, /\b(come|came|go|going|get|getting|be|i’m|i'm|am|right) back\b/));
  const swap = text === say.change || heard(text, /\b(swap\w*|replace\w*|instead|something else|(don[’']t|do not) (like|enjoy|want)|hate|(can[’']t|cannot|can not) do)\b/);
  if (breathing(text)) return { text: 'Breathe out as you push, lift or stand up, and in on the way back.', more: 'Try not to hold your breath. If breathing ever feels hard, stop and tell me.' };
  if (heard(withoutDenials(withoutHistory(text)), symptoms) && text !== say.prefer) return stopNow(during);
  if (withoutDenials(text) !== text && withoutDenials(text) !== text.toLowerCase()) return { text: 'I’m glad to hear that.', more: 'If anything changes, stop and tell me.', next: during ? openersDuring : [say.time, say.show, say.change] };
  if (cleared(text)) return { text: 'Good. Go by what they told you, above anything I suggest.', ...(profile.avoid === 'pause' ? { offer: { kind: 'resume' }, next: [] } : { next: during ? openersDuring : [say.lighter, say.shorter, say.show] }) };
  if (heard(text, medical) || withoutHistory(text) !== text.toLowerCase()) {
    return profile.avoid === 'pause' ? { text: 'Thank you for telling me. Please check with your doctor before you start again.', more: 'Training stays paused until you choose to resume it.', next: [] }
      : easier(during, joint, heard(text, new RegExp(`\\b(${body}|surger\\w*|operat\\w*|replace\\w*|arthrit\\w*|osteo\\w*)\\b`)));
  }
  if (profile.avoid === 'pause') {
    return { text: 'Training is paused, so there’s nothing planned.', more: 'If you’ve been checked and feel ready, you can pick it up again.', offer: { kind: 'resume' }, next: [say.unwell] };
  }
  if (heard(text, /\b(eat\w*|food|meals?|diet\w*|protein|calorie\w*|snacking|drink\w*|(lose|losing|gain|gaining) weight|weight loss|supplements?|vitamins?)\b/)) {
    return { text: 'That’s one for your doctor or a dietitian. I don’t want to guess.', more: 'What I can do is keep your workouts at a pace you’ll want to come back to.', next: during ? openersDuring : [say.time, say.low, say.show] };
  }
  if (heard(text, /\b(heavier|too (easy|light)|harder|more weight|challeng\w*|add weight|go up)\b/)) {
    return during ? { text: 'Good to hear. Tap the weight or reps for this set and raise it one step.', more: 'If the last two reps still feel steady, it’s a good step.' }
      : { text: 'Good to hear. You can raise the weight or reps for each set.', more: 'One step at a time works well.', offer: { kind: 'ways', ways: [{ label: 'Edit workout', to: 'edit' }] } };
  }
  if (heard(text, /\b(change|move|different|switch|shift)\b.*\b(days?|week\w*|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow)\b/)) return week;
  if (text === say.time || text === say.shorter || heard(text, /\b(time|minutes?|half an hour|hour|busy|hurry|quick\w*|short\w*|longer|late)\b/)) {
    const later = during ? 'This changes your next workout. The one that’s open stays as it is.' : undefined;
    const lengths = [10, 20, 35] as const, now = profile.minutes, asked = minutesIn(text);
    const more = heard(text, /\b(longer|more (time|minutes?))\b/), less = text !== say.time && !more;
    // A time that was named gets the longest workout that fits in it. Otherwise shorter means shorter, and longer means longer.
    const fits = asked ? lengths.filter(minutes => minutes <= asked).slice(-1) : lengths.filter(minutes => less ? minutes < now : more ? minutes > now : minutes !== now);
    if (asked && fits[0] === now) return { text: `Your workout is already set to ${now} minutes.`, more: 'It can be lighter too, if that helps.', next: [say.lighter, say.show] };
    if (!fits.length) return less
      ? { text: 'The shortest workout is 10 minutes.', more: during ? 'You can also stop here and save what you’ve done.' : 'An exercise snack takes one or two.', ...(during ? { next: [say.lighter, say.change] } : { offer: { kind: 'ways', ways: [snack] } }) }
      : { text: `${now} minutes is the longest workout I have.`, more: 'You can add a set or an exercise to it.', offer: { kind: 'ways', ways: [{ label: 'Edit workout', to: 'edit' }] } };
    return {
      text: fits.length === 1 ? `I can make it ${fits[0]} minutes.` : less ? 'How short should it be?' : 'How long do you have?', more: later,
      offer: { kind: 'choices', about: 'Time', choices: fits.map(minutes => option(profile, { minutes }, `${minutes} minutes`)) },
    };
  }
  if (text === say.gear || heard(text, /\b(equipment|dumbbells?|gym|hotel|travel\w*|weights? at home|no weights?|bands?)\b/)) {
    return {
      text: 'What do you have to train with?',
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
  if (swap && !/\bhow\b/i.test(text)) return variety(facts, move);
  if (text === say.show || move || heard(text, /\b(how do|show|form|technique|demo\w*)\b/)) {
    return move ? { text: `${move.name}, step by step. Go at a pace that feels steady.`, offer: { kind: 'move', move } }
      : plan.moves.length ? { text: 'Of course. Which one?', next: plan.moves.map(item => item.name) } : { text: 'There’s no workout on your plan right now. You can review your choices in Settings.', offer: { kind: 'ways', ways: [{ label: 'Open Settings', to: 'settings' }] } };
  }
  if (heard(text, /\b(different|change|bor(ed|ing)|another|variety)\b/)) return variety(facts);
  if (text === say.low || heard(text, /\b(tired|mood|motivat\w*|lazy|sleep\w*|stress\w*|can’t|can't|skip|feel like)\b/)) {
    return {
      text: during ? 'That’s fine. You can stop here and save what you’ve done.' : 'That’s fine. A little still counts.',
      more: during ? 'Or make the rest of it lighter.' : 'You could do a one-minute exercise snack, or an easier workout.',
      ...(during ? { next: [say.lighter, say.unwell] } : { offer: { kind: 'ways', ways: [snack] }, next: profile.minutes > 10 ? [say.shorter, say.lighter] : [say.lighter] } as const),
    };
  }
  if (heard(text, /\b(sore\w*|stiff\w*|ache\w*|aching|recover\w*|rest day)\b/)) {
    return { text: 'A dull ache for a day or two after something new is common. Easy movement usually helps.', more: 'If it’s sharp, swollen or getting worse, stop and get medical advice.', next: [say.sharp, say.lighter, say.shorter] };
  }
  if (heard(text, /\b(schedule|days?|tomorrow|week\w*|monday|tuesday|wednesday|thursday|friday|saturday|sunday|move)\b/)) {
    return week;
  }
  if (heard(text, /\b(thanks|thank you|great|lovely|good|better|cheers)\b/)) return { text: 'You’re welcome. I’m here whenever you need me.' };
  if (heard(text, /^(hi|hello|hey|good morning|morning)\b/)) return { text: 'Hello. It’s good to see you. What would help today?' };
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
