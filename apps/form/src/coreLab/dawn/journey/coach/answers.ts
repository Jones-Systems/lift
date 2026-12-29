import { displayLoad, kgFromDisplay } from '../../../../features/training/model';
import type { Move, Plan, Profile, Session } from '../../../contract';
import { closeSwaps, countOf, dumbbellStep, loadText, nextLoad, planFor, targetsOf, withMoves, withTargets } from '../model';

export type Choice = { label: string; detail: string; profile: Profile };
export type Way = 'edit' | 'schedule' | 'settings' | 'snack' | 'today';
export type Offer =
  | { kind: 'choices'; about: string; choices: Choice[] }
  | { kind: 'move'; move: Move }
  /** What to do after a symptom. Never a way back into exercise. */
  | { kind: 'rest' }
  /** The way out for someone who only wants to stop. */
  | { kind: 'stop' }
  | { kind: 'ways'; ways: { label: string; to: Way }[] }
  | { kind: 'lighter' }
  /** Gentler ways to go on, or a pause, for someone who is going to ask their doctor first. */
  | { kind: 'easier'; joint?: Joint }
  /** Exercises that can stand in for one in the workout under way. */
  | { kind: 'swap'; from: Move; options: Move[] }
  | { kind: 'resume' }
  | { kind: 'undo'; undo: () => void };
export type Answer = {
  text: string; more?: string; alert?: boolean; offer?: Offer; next?: readonly string[];
  /** Under the emergency line: what to do about anything else, and what happens to the workout. */ advice?: string; kept?: string;
  /** From `hurt` on, nothing here leads back into exercise until something says `well`. */ body?: 'hurt' | 'well';
  /** A sign that needs a doctor. Feeling fine again does not end it, only having been checked. */ grave?: boolean;
};
/** `hurt` once a symptom has come up and nothing since has said it is over. */
export type Facts = { profile: Profile; plan: Plan; active: Session | null; hurt?: boolean; /** What came up needs a doctor before any more exercise. */ grave?: boolean };

export const say = {
  time: 'My time changed', gear: 'Other equipment', hard: 'It felt too hard', unwell: 'I have pain or feel unwell',
  show: 'Show me how', low: 'Low energy today', change: 'Swap something',
  sharp: 'It hurts', pause: 'Pause training for now', resume: 'Resume training', prefer: 'It’s just a preference', lighter: 'Make it lighter', shorter: 'Make it shorter',
  fine: 'I feel fine now', rep: 'What is a rep?', set: 'What is a set?', easy: 'It’s too easy',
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
  : text.toLowerCase().replace(/\b(no|zero|without( any)?|free of) (more )?pains?\b|\bpain[- ]free\b|\b(doesn|didn|isn)[’']t (hurt|painful)\b|\bnot (hurt|hurting|painful|in pain)\b|\bpain (is|has|[’']s) (all )?(gone|stopped|passed|over)\b/g, ' ');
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
  more: during ? 'I can’t judge what is safe for you. You can end this workout here, or make the rest of it lighter.'
    : 'I can’t judge what is safe for you. Until you have asked, you can pause training or make it easier.',
  offer: { kind: 'easier', joint },
  next: joint || !joined || during ? [] : joints.map(area => `Go easy on my ${area}`),
});

const alarming = /\b(chest|breath\w*|faint\w*|heart\w*|palpitation\w*|collaps\w*|stroke|numb\w*|emergency|severe)\b|\b(pass|passed|passing|black|blacked|blacking) out\b/;
export function stopNow(active: boolean, grave = false): Answer {
  return {
    alert: true, body: 'hurt', grave, text: active ? 'Stop exercising now.' : 'Please don’t exercise right now.',
    more: 'Chest pain, trouble breathing, fainting or severe pain: call your local emergency number\u00a0now.',
    advice: 'For anything else, get medical advice before you exercise again.',
    kept: active ? 'Your workout is still open, and nothing you logged is lost.' : undefined,
    offer: { kind: 'rest' }, next: [],
  };
}
/** Everything that is asked after a symptom gets this, until the person says it is over. */
const leaveIt: Answer = {
  text: 'Let’s leave it there today.', more: 'Please get medical advice before you exercise again. If you’ve been cleared, or it has passed, tell me.',
  body: 'hurt', offer: { kind: 'rest' }, next: [say.fine],
};
/** After chest pain, fainting and the like, only a doctor’s word ends it. */
const seeDoctor: Answer = {
  text: 'Let’s leave it there today.', more: 'What you described needs a doctor’s advice before you exercise again, even if it has passed. Once you’ve been cleared, tell me.',
  body: 'hurt', grave: true, offer: { kind: 'rest' }, next: [],
};
export const leave = (grave?: boolean) => grave ? seeDoctor : leaveIt;
/** Says in so many words that they are fine again. */
const recovered = (text: string) => text === say.fine
  || heard(text, /\b(i feel|i[’']m feeling|feeling|i[’']m|i am|all) (much |a lot |completely |totally |quite |absolutely |all )?(fine|better|good|great|ok|okay|well|normal|alright|ready)\b|\b(it|that)([’']s| is| has) (all )?(gone|passed|stopped|over|better)\b|^(much |a lot |all )?better now\b/)
    && !heard(text, /\b(not|no|never|until|unless|but|if|when|still|though|except|aches?|aching|sore|stiff|almost|nearly|\w+n[’']t)\b/);
/** Wants to end the workout. Someone who asks for that is never kept. */
const stopping = (text: string) => heard(text, new RegExp([
  /\b(want to|wanna|need to|like to|have to|going to|can (i|we)|could (i|we)|should i|(i|we) should|let me|let[’']s|i[’']ll|gonna) (just |please )?(stop|quit|finish|end|leave)\b(?! (doing|using|having|smoking|my|for lunch)\b)/,
  /\b(stop|end|quit|finish|leave|cancel) (now|here|early|today|for today|for now|(the|my|this) (workout|session|training))\b/, /^(please )?(stop|quit|finish|end|enough|no more|i give up|that[’']s enough|i[’']m done|i am done|done)[.! ]*$/,
  /\b(had enough|done for (today|now)|can[’']t (go on|continue|carry on|finish|do (any )?more))\b/,
].map(({ source }) => source).join('|')))
  && !heard(text, /\b(don[’']t|do not|didn[’']t|never|when|how) (\w+ )?(want|wanna|need|like|have|going|do|should|can|to|stop|i)\b/) && !minutesIn(text);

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
  if (!active) return { text: move ? `No problem. You can swap the ${move.name.toLowerCase()} for something else in Edit workout.` : 'Variety is good. You can swap any exercise in today’s workout.', offer: { kind: 'ways', ways: [{ label: 'Edit workout', to: 'edit' }] } };
  const from = pending(active, move);
  if (!from) return { text: 'Every set in this workout is done, so there’s nothing left to swap.', next: [] };
  const options = closeSwaps(from, active.plan, profile).slice(0, 3);
  if (!options.length) return { text: `I have nothing that fits in place of the ${from.name.toLowerCase()} right now. It can be lighter instead.`, offer: { kind: 'lighter' } };
  return { text: `What would you like instead of the ${from.name.toLowerCase()}?`, more: 'Sets you’ve logged stay as they are.', offer: { kind: 'swap', from, options } };
};

/**
 * The sample coach. It answers from the words it recognises and says so when it does not.
 * Anything that sounds like a symptom always comes first.
 */
/** People often type without the apostrophe. */
const spelled = (text: string) => text.replace(/\b(don|doesn|didn|isn|haven|hasn|couldn|shouldn|aren|wasn)t\b/gi, '$1’t').replace(/\bim\b/gi, 'I’m').replace(/\bits (?=(gone|passed|over|better|ok|okay|fine)\b)/gi, 'it’s ');

export function answer(typed: string, facts: Facts): Answer {
  const text = spelled(typed);
  const { profile, plan, active, hurt, grave } = facts;
  const during = !!active;
  const joint = joints.find(area => heard(text, new RegExp(`\\b${area.replace(/s$/, '')}s?\\b`)) && !heard(text, /\b(come|came|go|going|get|getting|be|i’m|i'm|am|right) back\b/));
  const swap = text === say.change || heard(text, /\b(swap\w*|replace\w*|stop doing|instead|something else|(don[’']t|do not) (like|enjoy|want)|hate|(can[’']t|cannot|can not) do)\b/);
  if (breathing(text)) return hurt ? leave(grave) : { text: 'Breathe out as you push, lift or stand up, and in on the way back.', more: 'Try not to hold your breath. If breathing ever feels hard, stop and tell me.' };
  if (heard(withoutDenials(withoutHistory(text)), symptoms) && text !== say.prefer) return stopNow(during, heard(text, alarming));
  if (!(hurt && grave) && withoutDenials(text) !== text && withoutDenials(text) !== text.toLowerCase()) return { text: 'I’m glad to hear that.', more: 'If anything changes, stop and tell me.', body: 'well', next: during ? openersDuring : [say.time, say.show, say.change] };
  if (cleared(text)) return { text: 'Good. Go by what they told you, above anything I suggest.', body: 'well', ...(profile.avoid === 'pause' ? { offer: { kind: 'resume' }, next: [] } : { next: during ? openersDuring : [say.lighter, say.shorter, say.show] }) };
  if (hurt && profile.avoid !== 'pause') return !grave && recovered(text)
    ? { text: 'I’m glad to hear that.', more: 'Go gently, and stop if it comes back.', body: 'well', next: during ? [say.lighter, say.show] : [say.lighter, say.shorter, say.show] } : leave(grave);
  if (heard(text, medical) || withoutHistory(text) !== text.toLowerCase()) {
    return profile.avoid === 'pause' ? { text: 'Thank you for telling me. Please check with your doctor before you start again.', more: 'Training stays paused until you choose to resume it.', next: [] }
      : easier(during, joint, heard(text, new RegExp(`\\b(${body}|surger\\w*|operat\\w*|replace\\w*|arthrit\\w*|osteo\\w*)\\b`)));
  }
  const rep = heard(text, /\b(reps?|repetitions?)\b/), set = heard(text, /\bsets?\b/);
  if ((rep || set) && heard(text, /\b(what[’']?s|what (is|are|does|do)|mean\w*|explain|difference)\b/) && !heard(text, /\bshould\b/)) {
    const one = 'A rep is one full movement, such as one squat, down and back up.', many = 'A set is a few reps done one after another, before you rest.';
    return { text: rep && set ? `${one} ${many}` : rep ? one : many, more: 'So 3 sets of 8 reps is eight squats, a rest, eight more, a rest, and a last eight.', next: rep && set ? [say.show] : [rep ? say.set : say.rep, say.show] };
  }
  if (profile.avoid === 'pause') {
    return { text: 'Training is paused, so there’s nothing planned.', more: 'If you’ve been checked and feel ready, you can pick it up again.', offer: { kind: 'resume' }, next: [say.unwell] };
  }
  if (stopping(text)) {
    const logged = active?.entries.length ?? 0;
    return during ? { text: 'Of course. You can stop here.', more: logged ? `${logged === 1 ? 'The set' : `The ${logged} sets`} you’ve done will be saved.` : 'No sets are logged yet, so nothing is lost.', offer: { kind: 'stop' } }
      : { text: 'Of course. There’s no workout open.', more: 'You can also pause training, for as long as you like.', offer: { kind: 'stop' } };
  }
  if (heard(text, /\b(how (long|much)|when)\b.*\b(rest|break|pause)\b|\brest (time|long|longer|more|between)\b|\btake a (break|breather)\b|\bbetween sets\b/)) {
    return { text: 'About a minute between sets suits most people.', more: 'Take longer if you’re still breathing hard. The rest timer lets you add time or go on early.', next: during ? [say.show, say.lighter] : [say.set, say.show] };
  }
  if (heard(text, /\bhow many (reps?|sets?|repetitions?)\b/)) {
    const [first] = plan.moves;
    return { text: 'Your workout sets that for each exercise.', more: `The ${first.name.toLowerCase()} is ${countOf(first.sets, 'set')} of ${countOf(first.reps, 'rep')}, for example. You can change it as you go.`, next: [say.rep, say.set, say.lighter] };
  }
  const missing = heard(text, /\b(no|without|need a|instead of a|(don[’']t|do not|haven[’']t|have not) (have|got|own)( any| an?| the)?)\b/);
  if (missing && heard(text, /\b(chair|table|bench|counter|stool)\b/)) {
    return { text: 'A kitchen counter, a heavy table or a wall is fine to hold on to.', more: 'To sit down on, use a firm sofa or the edge of a bed. Check that nothing slides or tips.', next: [say.change, say.show] };
  }
  if (missing && heard(text, /\b(mat|carpet)\b/)) return { text: 'A rug or a folded blanket on the floor is fine.', more: 'Check that it doesn’t slide.', next: [say.change, say.show] };
  if (heard(text, /\bhow (heavy|much weight|much should i lift)\b|\b(what|which|right|best) weights?\b/)) {
    const [load] = plan.moves.filter(move => move.weighted && move.kg > 0);
    return { text: 'Heavy enough that the last two reps feel slow, but still steady.', more: `${load ? `Your ${load.name.toLowerCase()} is set to ${loadText(load.kg, profile.unit)}. ` : ''}If you hold your breath or lose the movement, go lighter.`, next: [say.lighter, say.easy] };
  }
  const daily = /\b(every ?day|daily|(two|2|three|3) days (running|in a row)|days in a row|(seven|7) days)\b/;
  if (heard(text, daily) && heard(text, /\b(train\w*|work\w*|exercis\w*|lift\w*|(do|did|doing) (this|it|these)|strength)\b/) || heard(text, /\bhow (often|many (days|times))\b|\brest days?\b|\bshould i rest (today|tomorrow)\b/)) {
    return { text: 'Two or three strength workouts a week is plenty, with a day between them.', more: 'Your muscles need that day to recover. A walk or an exercise snack is fine on the others.', offer: week.offer };
  }
  if (heard(text, /\b(new to|never (done|tried|lifted|exercised|trained|worked out)|beginner|just starting|first time|new here)\b|\b(i[’']m|i am) (over )?[4-9]\d\b(?! ?(kg|lbs?|min\w*|pounds|kilos))/)) {
    if (during) return { text: 'Welcome. We can make this one gentler.', more: 'Stop at any time. If you have a health condition, check with your doctor before the next one.', offer: { kind: 'lighter' }, next: [say.show, say.rep] };
    const gentle = option(profile, { experience: 'new' }, 'Beginner workouts');
    return {
      text: profile.experience === 'new' ? 'Welcome. Your workouts already start gently.' : 'Welcome. We can start gently.', more: 'If you have a health condition, or it’s been a long while, check with your doctor first.',
      ...(profile.experience === 'new' ? { next: [say.show, say.rep, say.shorter] }
        : { offer: { kind: 'choices', about: 'Start gently', choices: [{ ...gentle, detail: `${gentle.detail}, 6 reps at a time` }] }, next: [say.show, say.rep] } as const),
    };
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
      ? { text: 'The shortest workout is 10 minutes.', more: during ? 'You can also stop here. What you’ve logged is kept.' : 'An exercise snack takes one or two.', ...(during ? { next: [say.lighter, say.change] } : { offer: { kind: 'ways', ways: [snack] } }) }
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
    return { text: 'Thanks for telling me. What would feel better?', more: 'If anything hurts, stop and tell me.', next: [say.lighter, say.shorter, say.change, say.unwell] };
  }
  if (text === say.lighter || heard(text, /\b(heavy|easier|easy|light\w*|too much|hard\w*|difficult|tough|struggl\w*|weights?)\b/)) {
    const loaded = plan.moves.filter(move => move.weighted && move.kg > 0).length;
    return {
      text: loaded === plan.moves.length ? 'I can take a little off each weight.' : loaded ? 'I can take a little off the weights, and two reps off the sets without weight.' : 'I can take two reps off each set.',
      more: 'The exercises stay the same.', offer: { kind: 'lighter' },
    };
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
      text: during ? 'That’s fine. You can stop here, and what you’ve logged is kept.' : 'That’s fine. A little still counts.',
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
      const size = dumbbellStep(unit), shown = displayLoad(target.kg, unit);
      if (!move.weighted || shown <= size) return { ...target, reps: Math.min(target.reps, Math.max(3, target.reps - 2)) };
      // The next dumbbell down, or about a fifth less when that is more.
      return { ...target, kg: kgFromDisplay(Math.max(size, Math.min(nextLoad(shown, unit, -1), Math.ceil(shown * 0.8 / size) * size)), unit) };
    }));
  }));
}

/** What a lighter plan comes to: `Squat is now 6 reps. Supported row is now 10 lb.` Empty when nothing could go down. */
export const eased = (before: Plan, after: Plan, unit: Profile['unit']) => before.moves.flatMap((move, at) => {
  const was = targetsOf(move), next = targetsOf(after.moves[at]), lower = next.filter((target, i) => target.kg !== was[i].kg);
  const load = lower.length > 0, now = load ? lower : next.filter((target, i) => target.reps !== was[i].reps);
  if (!now.length) return [];
  const values = [...new Set(now.map(target => load ? target.kg : target.reps))].sort((a, b) => a - b), least = values[0], most = values[values.length - 1];
  const amount = load ? `${least === most ? '' : `${loadText(least, unit)} to `}${loadText(most, unit)}` : `${least === most ? '' : `${least} to `}${countOf(most, 'rep')}`;
  return [`${move.name} is now ${amount}.`];
}).join(' ');
