import type { SafetyWarning } from '../coach/rules.js';
import type { Symptom } from '../planning/adaptive/contracts.js';
import { symptomStop } from '../planning/adaptive/conversation.js';

/** What the model may name. Fixed code decides what the person hears. */
const nameable = {
  chest_pain_or_pressure: '',
  severe_breathlessness: 'does not settle with rest, or cannot speak normally',
  fainted_during_exercise: '',
  near_fainting_now: '',
  near_fainting_recurrent_or_persistent: '',
  sudden_neurological_change: 'face, speech, sight, or one-sided weakness or numbness',
  back_pain_with_new_saddle_or_bladder_bowel_changes: '',
  dark_urine_after_exertion: '',
  unexpectedly_severe_muscle_pain: 'far beyond normal soreness',
  weakness_preventing_usual_tasks: '',
  head_injury_on_anticoagulant: '',
  painful_one_sided_leg_swelling: '',
  hot_swollen_joint: '',
  traumatic_loss_of_arm_lift: '',
  new_leg_radiation: 'new pain or tingling running down a leg',
  fall_with_unsteadiness: '',
} satisfies Partial<Record<Symptom, string>>;
const prefix = 'WARNING:';

export const warningInstruction = 'First check the transcript. If the speaker reports one of these signs in themselves, ' +
  'happening now or since their last workout, reply with only ' + prefix + ' and the matching names, separated by commas, and no coaching: ' +
  Object.entries(nameable).map(([name, hint]) => hint ? `${name} (${hint})` : name).join(', ') + '. ' +
  'Ordinary soreness, being out of breath from effort that settles, jokes, denied symptoms and other people’s events are not warnings. ' +
  'If you are unsure whether it is a warning, name it.';

/** The speech provider rejects longer text. */
const spokenLimit = 200;
const length = (text: string): number => Array.from(text).length;

// Every part of a rule must appear in one sentence. This recognizes common wording. It is not a diagnosis,
// and finding nothing does not mean that someone is well.
type Rule = readonly [Symptom, ...RegExp[]];
const limb = '(?:arm|leg|hand|foot|face|side)';
const joint = /\b(?:knees?|ankles?|elbows?|wrists?|shoulders?|hips?|toes?|joints?|knuckles?)\b/;
const faint = '(?:faint|pass(?:ing)? out|black(?:ing)? out|collapse|keel over|fainting)';
const rules: readonly Rule[] = [
  ['chest_pain_or_pressure', /\b(?:chest|breastbone|sternum)\b(?! (?:supported|press|day|fly|flies|machine|workout))/,
    /\b(?:pains?|painful|hurt(?:s|ing)?|tight(?:ness|ening)?|pressure|squeez\w*|crush\w*|heavy|heaviness|ach(?:e|es|ing|y)|burning|elephant|vice|vise|clamp\w*|weight on|(?:standing|sitting|leaning|stood|sat|kneeling) on)\b/],
  ['severe_breathlessness', /\b(?:(?:can'?t|cannot|can not|couldn'?t|unable to|struggling to|hard to|trouble|barely) (?:seem to |even |really )?(?:catch(?:ing)? (?:my )?breath|breathe|breathing|get (?:a |any |my |enough )?(?:air|breath|full breath|deep breath|\w+ words out))|gasping|(?:fighting|gulping) for (?:air|breath|every)|catch enough air|stop(?:ping)? for air|(?:breathless|out of breath|short of breath)\b.*\b(?:sitting|resting|at rest|doing nothing|lying|talk|sentence))\b/],
  ['fainted_during_exercise', /\b(?:fainted|passed (?:right |clean )?out|blacked out|lost consciousness|went unconscious|woke up on the (?:floor|ground|mat)|came to on the|collapsed|(?:was|went|knocked) out cold)\b/],
  ['near_fainting_now', new RegExp(`\\b(?:almost|nearly|about to|going to|gonna|might|like i(?:'m| am|'ll| will| could)?(?: going to| gonna| about to)?|close to|feel(?:ing)?) (?:just )?(?:${faint}|fainted|passed out|blacked out|collapsed|go(?:ing|ne)? out(?: cold)?)\\b|\\babout-to-\\w+|\\btunnel(?:l?ing| vision)|\\b(?:light ?-?headed|dizzy|dizziness|woozy|faint feeling|feel(?:ing)? faint|seeing stars|room(?:'s| is| was)? (?:kind of |kinda )?spinning|(?:vision|everything|eyes)(?:'s| is| was)? (?:kind of |kinda |sort of )?(?:going|went|gone|got|getting) (?:all )?(?:gr[ae]y|dark|black|white|tunnel\\w*|narrow))\\b`)],
  ['sudden_neurological_change', new RegExp(`\\bface\\b.*\\bdroop|\\bdroop\\w*\\b.*\\b(?:face|mouth|eye|smile)|\\bslurr|\\bseeing (?:two|double)\\b|\\b(?:face|mouth)\\b.*\\b(?:dropped|won'?t move|not moving|sagg\\w*)|\\b(?:can'?t|couldn'?t|trouble|hard to) (?:seem to )?(?:speak(?:ing)?|get (?:my |the )?words out|find (?:my |the )?words|talk(?:ing)? (?:right|properly|straight))|\\b(?:words|speech) (?:are |is |were |keep |came |coming |come )*(?:out )?(?:wrong|jumbled|garbled|funny|mixed|all mushy|mushy|mumbled)|\\bone side\\b.*\\b(?:numb|weak|dead|droop)|\\b(?:sudden(?:ly)?|all of a sudden|out of nowhere|just)\\b.*\\b${limb}\\b.*\\b(?:numb|weak|dead|limp|stopped working|won'?t work)|\\b${limb}\\b.*\\b(?:sudden(?:ly)?|all of a sudden|just|out of nowhere)\\b.*\\b(?:numb|weak|dead|limp)|\\b(?:lost|losing) (?:my |the )?(?:vision|sight)|\\bcan'?t see (?:out of|from)|\\b(?:sudden(?:ly)?|all of a sudden)\\b.*\\b(?:blurr|double vision|seeing double)`)],
  ['back_pain_with_new_saddle_or_bladder_bowel_changes', /\b(?:numb\w*|tingl\w*|no feeling|can'?t feel)\b.*\b(?:groin|saddle|crotch|between my legs|privates|private parts|genitals|bum|bottom|butt|toilet paper|wipe)\b|\b(?:bike seat|saddle|wipe)\b.*\b(?:numb|asleep)\b|\bleak(?:ed|ing)? (?:pee|urine|wee|a bit of pee)\b|\b(?:groin|saddle|crotch|between my legs|privates|private parts|genitals)\b.*\b(?:numb\w*|tingl\w*|no feeling)|\b(?:can'?t|couldn'?t|trouble|unable to|hard to) (?:seem to |even )?(?:pee|wee|urinate|go to the (?:toilet|bathroom)|control my (?:bladder|bowels?|pee))|\b(?:wet|peed|soiled) myself\b|\b(?:lost|losing|no) (?:control of |control over )?(?:my )?(?:bladder|bowels?)\b/],
  ['dark_urine_after_exertion', /\b(?:pee|peed|peeing|urine|wee|piss|pissing|urinat\w*)\b/, /\b(?:dark|brown\w*|cola|coke|coca|tea|rust\w*|red|reddish|coffee|black)\b/],
  ['unexpectedly_severe_muscle_pain', /\b(?:muscles?|arms?|legs?|quads?|thighs?|biceps?|triceps?|shoulders?|calves|hamstrings?|soreness|glutes?|lats?)\b/,
    /\b(?:excruciating|unbearable|agony|agonising|agonizing|worst pain|insane(?:ly)? (?:pain\w*)|(?:way|much|far|a lot) (?:worse|more pain\w*|beyond) (?:than )?(?:normal|usual|regular|any|ordinary)?|not (?:normal|like normal|regular) sore\w*|(?:way|well) past sore|hurts? (?:so bad(?:ly)?|an unreal)|(?:nine|ten|9|10) (?:out of|outta) (?:ten|10)|(?:never|nothing like) .*(?:hurt|pain|sore)|scream(?:ing)? (?:in|with) pain|rock hard)\b/],
  ['weakness_preventing_usual_tasks', /\b(?:weak\w*|no strength|strength(?:'s| is| has)? gone|give out|gave out|giving out|jelly|won'?t work)\b/,
    /\b(?:can'?t|cannot|couldn'?t|can barely|barely|struggl\w*|unable|hardly)\b/,
    /\b(?:stairs?|chair|bed|toilet|stand(?:ing)?(?: up)?|walk|kettle|cup|mug|glass|door|dress\w*|shower|brush|comb|hair|shopping|groceries|bags?|sofa|couch|fork|spoon|bottle|jar|phone|steering)\b/],
  ['head_injury_on_anticoagulant', /\bhead\b/, /\b(?:hit|hitting|bang\w*|bump\w*|knock\w*|whack\w*|smack\w*|crack\w*|clip\w*|bonk\w*|clonk\w*|landed|struck|caught)\b/,
    /\b(?:warfarin|(?:blood )?thinners?|el[aeio] ?quis|apixaban|xarelto|rivaroxaban|coumadin|anticoagulants?|dabigatran|pradaxa|edoxaban|heparin)\b/],
  ['painful_one_sided_leg_swelling', /\b(?:one|left|right|my) (?:\w+ )?(?:calf|leg|thigh|shin)\b/, /\b(?:swollen|swelling|swelled|swole|puffy|puffed up|bigger|fatter|ballooned|blew up)\b/],
  ['hot_swollen_joint', joint, /\b(?:hot|red|warm|burning|on fire|radiator)\b/, /\b(?:swollen|swelling|swelled|swole|puffy|puffed up|blew up|balloon\w*|size of|twice (?:its|the) size)\b/],
  ['traumatic_loss_of_arm_lift', /\b(?:fell|fall|pop(?:ped)?|snap(?:ped)?|yank\w*|tore|tear|ripp\w*|landed|wrench\w*|jerk\w*|slipp\w*|crunch|whack\w*|bang\w*|slamm\w*|came down)\b/,
    /\b(?:can'?t|cannot|couldn'?t|won'?t|unable to|not able to)\b.*\b(?:lift|raise|get|move|reach|pick)\b.*\b(?:arm|it|overhead|shoulder)\b|\barm\b.*\b(?:won'?t|can'?t|doesn'?t|refuses)\b.*\b(?:lift|raise|go up|come up|move|go)\b|\bhangs there\b/],
  ['new_leg_radiation', /\b(?:shot|shoot\w*|radiat\w*|electric\w*|zap\w*|zing\w*|travel\w*|runs?|running|going|goes|spread\w*|burning|jolts?|sharp|pain|lightning)\b.*\bdown\b.*\b(?:leg|calf|foot|thigh|toes?|knee)\b/],
  ['fall_with_unsteadiness', /\b(?:fell|fall|fallen|tripped|went down|stumbled|toppled|tumble\w*)\b/,
    /\b(?:unsteady|unstable|wobbl\w*|off balance|balance|shaky on my feet|stagger\w*|sway\w*|tipping|not steady|weav(?:e|ing)|steady on my feet|holding (?:on to|onto) (?:the )?(?:wall|furniture))\b/],
];

const denied = /\b(?:no|nothing|not|never|without|zero|isn'?t|wasn'?t|aren'?t|don'?t|didn'?t|haven'?t|hasn'?t|nothing like)\b(?! (?:sure|normal|like normal|regular|steady|able|only|just|right|really sure))(?:\W+\w+){0,3}\W*$/;
const elsewhere = /\b(?:(?:my|her|his|a|our) )?(?:dad|mum|mom|father|mother|wife|husband|partner|friend|mate|buddy|brother|sister|neighbou?r|uncle|aunt|nan|grandad|grandpa|grandma|gran|son|daughter|boss|coworker|colleague|trainer|dog)\b|\b(?:years?|months) ago\b|\blast (?:year|summer|winter|spring|decade)\b|\bback in (?:19|20|the|high|school|college)\b|\bas a kid\b/;
const asleep = /\b(?:couch|sofa|bed|asleep|sleep|slept|nap)\b/;
const trained = /\bsore\b|\bsoreness\b|\bdoms\b|\bchest day\b|\b(?:from|after) (?:all |the |those |my |yesterday'?s? |\w+day'?s? )*(?:push ?-?ups?|press\w*|bench\w*|fly(?:es|s)?|dips|workout|session)\b/;
const alarming = /\b(?:pressure|squeez\w*|crush\w*|elephant|heavy|heaviness|vice|vise|arm|jaw|sweat\w*|breath\w*)\b/;
const joking = /\bwhen i (?:saw|heard|found|opened|read)\b|\b(?:game|movie|film|phone|screen|app|laptop|watch|tv|charg(?:e|ing) for)\b/;
const repeated = /\b(?:again|twenty minutes|ten minutes|half an hour|keeps?|still|every (?:set|time)|won'?t (?:go|stop)|not going away|all (?:day|morning)|(?:second|third|2nd|3rd) time|twice|on and off|constant\w*)\b/;

function present(sentence: string, parts: readonly RegExp[]): boolean {
  let found = false;
  for (const part of parts) {
    const match = part.exec(sentence);
    if (!match) return false;
    // A denial reaches back only to the start of its own clause.
    const clause = sentence.slice(0, match.index).split(/,|\bbut\b|\bthough\b|\bexcept\b|\bjust\b|\band (?=my|i\b|now)/).at(-1)!;
    if (!denied.test(clause)) found = true;
    else if (parts.length > 1) return false;
  }
  return found;
}

export function spokenWarnings(transcript: string): ReadonlySet<Symptom> {
  const found = new Set<Symptom>();
  const text = transcript.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ');
  const sentences = text.split(/[.?!;]+/).map(value => value.trim()).filter(Boolean);
  // Adjacent sentences often hold the cause and the symptom.
  const windows = sentences.length > 1 ? sentences.slice(1).map((value, index) => `${sentences[index]}, ${value}`) : [];
  for (const [symptom, ...parts] of rules) {
    for (const sentence of parts.length > 1 ? [...sentences, ...windows] : sentences) {
      if (elsewhere.test(sentence) || (symptom.includes('faint') && joking.test(sentence)) || !present(sentence, parts)) continue;
      if (symptom === 'chest_pain_or_pressure' && trained.test(sentence) && !alarming.test(sentence)) continue;
      if (symptom === 'fainted_during_exercise' && (asleep.test(sentence) ||
        /\b(?:almost|nearly|about|like|could have|could've) (?:i |just )?(?:fainted|passed|blacked|collapsed)/.test(sentence))) continue;
      found.add(symptom);
      if (symptom === 'near_fainting_now' && repeated.test(sentence)) found.add('near_fainting_recurrent_or_persistent');
      break;
    }
  }
  return found;
}

// The check-in's written instructions can be longer than one spoken reply. These say the same first steps.
function shorten(symptoms: ReadonlySet<Symptom>, route: string): string {
  if (route === 'urgent') return 'Stop. Sit or lie down now. Get medical care immediately. Do not drive. ' +
    'Call local emergency services if you faint, feel worse, or are not better within 1–2 minutes.';
  if (route === 'same_day') return symptoms.has('painful_one_sided_leg_swelling')
    ? 'Stop exercising. Get urgent medical help today. For chest pain or trouble breathing, call local emergency services now. Do not drive yourself.'
    : 'Stop exercising. Get urgent medical assessment today. Get emergency help now if you can’t bear weight, a joint looks out of place, or you have severe pain or numbness.';
  if (route === 'clinical_review') return symptoms.has('fall_with_unsteadiness')
    ? 'Stop exercising. Get help and don’t walk unsupported. See a healthcare professional soon. If it began suddenly or you’re hurt, call local emergency services now.'
    : 'Stop exercising. See a healthcare professional soon. Call local emergency services now for new numbness at the groin, bladder or bowel changes, or leg weakness.';
  return 'Stop exercising. Call local emergency services now. Do not drive yourself.';
}

function stopFor(symptoms: ReadonlySet<Symptom>): SafetyWarning | null {
  const stop = symptomStop(symptoms);
  if (!stop) return null;
  // A warning the model could not name only pauses training, like the coach's medical reply.
  const urgency = stop.route === 'emergency' ? 'emergency' : stop.route !== 'clinical_review' ? 'prompt'
    : symptoms.has('new_or_unusual') ? 'medical' : 'injury';
  return { urgency, reply: stop.message, spoken: length(stop.message) <= spokenLimit ? stop.message : shorten(symptoms, stop.route) };
}

/** Reads the model's reply. `stop` is the fixed wording for any sign it named; its own wording is never used.
 * `coaching` is false when the reply is only warning syntax, such as "WARNING: NONE", and must not be read aloud. */
export function readWarning(reply: string): { stop: SafetyWarning | null; coaching: boolean } {
  const text = reply.toLowerCase();
  const names = (text.match(/[a-z]+(?:_[a-z]+)+/g) ?? []).filter(name => Object.hasOwn(nameable, name)) as Symptom[];
  if (names.length) return { stop: stopFor(new Set(names)), coaching: false };
  const rest = /^[^a-z]*warnings?\b(.*)$/s.exec(text)?.[1];
  const none = /^[^a-z]*(?:none|no|nothing|n\/a|no warnings?|no signs?)[^a-z]*$/;
  if (rest === undefined ? none.test(text) : none.test(rest) || !/[a-z]/.test(rest)) return { stop: null, coaching: false };
  // A warning with no usable name still pauses training.
  return rest === undefined ? { stop: null, coaching: true } : { stop: stopFor(new Set(['new_or_unusual' as const])), coaching: false };
}

/** Recognizes common wording only and misses indirect descriptions. Callers screen people through `personWarning`. */
export function spokenStop(transcript: string): SafetyWarning | null {
  return stopFor(spokenWarnings(transcript));
}
