/**
 * Coach reads every message for danger before anything else. It never names a cause: it asks people to stop and
 * points them to real help. A false alarm costs a few seconds, so anything unclear is treated as serious.
 */
export type Care = 'harm' | 'urgent' | 'pulse' | 'fall' | 'unwell' | 'history' | 'hurt' | 'balance' | 'mood' | 'age' | 'calm';

const known = ['chest', 'heart', 'breath', 'breathe', 'breathing', 'faint', 'fainted', 'fainting', 'dizzy', 'dizziness', 'numbness', 'tingling', 'tingly',
  'headache', 'stroke', 'seizure', 'palpitations', 'unconscious', 'collapsed', 'vomit', 'vomited', 'vomiting', 'nausea', 'nauseous', 'shoulder', 'stomach',
  'elbow', 'ankle', 'wrist', 'throat', 'swollen', 'swelling', 'surgery', 'replacement', 'osteoporosis', 'arthritis', 'pregnant', 'pregnancy', 'pressure',
  'medication', 'medicine', 'diabetes', 'suicide', 'suicidal', 'emergency', 'ambulance', 'bleeding', 'lightheaded', 'migraine', 'injured', 'injury',
  'sprained', 'awful', 'terrible', 'hurts', 'hurting', 'blacked', 'doctor'];
/** Everyday words that sit one slip away from a worrying one. */
const ordinary = new Set(('heard heath hearth paint painted painting saint tainted chess cheat crest strike stoke angle waist threat fizzy singly jingly '
  + 'pleasure placement spelling selling smelling dwelling breeding blending trained stained sprinted conscious meditation dedication hunting hunts hurls '
  + 'breaking sweeping breadth sweating beating heating seating lawful backed blocked packed blanked').split(' '));
const slips: Record<string, string> = { chst: 'chest', chet: 'chest', ches: 'chest', hart: 'heart', dizy: 'dizzy', dissy: 'dizzy', dizzi: 'dizzy', pian: 'pain', payn: 'pain', paine: 'pain',
  hrut: 'hurt', hurst: 'hurts', hert: 'hurt', herts: 'hurts', fant: 'faint', sik: 'sick', nee: 'knee', kne: 'knee', knea: 'knee', sholder: 'shoulder', num: 'numb', nmb: 'numb',
  tingle: 'tingling', tingles: 'tingling', breth: 'breath', cnt: 'cant', carnt: 'cant', cann: 'cant' };

/** How many typing slips apart two words are, counting swapped neighbors as one. */
function apart(a: string, b: string) {
  const rows = [Array.from({ length: b.length + 1 }, (_, i) => i)];
  for (let i = 1; i <= a.length; i++) {
    rows.push([i]);
    for (let k = 1; k <= b.length; k++) {
      const swap = i > 1 && k > 1 && a[i - 1] === b[k - 2] && a[i - 2] === b[k - 1] ? rows[i - 2][k - 2] + 1 : Infinity;
      rows[i].push(Math.min(rows[i - 1][k] + 1, rows[i][k - 1] + 1, rows[i - 1][k - 1] + Number(a[i - 1] !== b[k - 1]), swap));
    }
  }
  return rows[a.length][b.length];
}
function mend(word: string) {
  if (Object.hasOwn(slips, word)) return slips[word];
  if (word.length < 5 || known.includes(word) || ordinary.has(word)) return word;
  return known.find(real => Math.abs(real.length - word.length) < 3 && apart(word, real) <= (word[0] === real[0] && Math.min(real.length, word.length) >= 8 ? 2 : 1)) ?? word;
}

const limb = 'neck|shoulders?|arms?|elbows?|forearms?|wrists?|hands?|fingers?|thumbs?|ribs?|spine|hips?|groin|butt|buttocks?|glutes?|thighs?|hamstrings?|quads?|knees?|kneecaps?|shins?|calf|calves|ankles?|foot|feet|heels?|toes?|legs?|joints?|(lower|upper|mid|middle|bad|my) back';
const other = 'head|skull|temples?|stomach|belly|tummy|abdomen|gut|jaw|face|cheeks?|eyes?|ears?|throat|mouth|tongue|lips?|teeth|tooth|nose|skin|lungs?|kidneys?|bones?|nerves?|chest|heart|breasts?|(left|right|my) side';
const part = new RegExp(`\\b(${limb}|${other})\\b`);
/** Exercise names and figures of speech that only borrow a body part. */
const borrowed = new RegExp([
  `\\b(chest|leg|arm|shoulder|calf|back|hip|heel|knee|hand|foot) (press(es)?|rows?|curls?|rais(e|es|ing)|days?|exercises?|workouts?|fly|flies|extensions?|hinges?|thrusts?|bridges?|squats?|training|weights?|held|width|placement)\\b`,
  '\\b(one|single|two|1|2) (arm|leg|hand)(ed)?\\b', '\\bdead ?bugs?\\b', '\\bface (down|up)\\b', '\\bhead (out|home|to|over|start)\\b', '\\bheads up\\b', '\\b(keep|have) an eye\\b',
  '\\bon (the other|my) hands?\\b', '\\bheart (is not|isnt|not|was not|wasnt)( really)? in (it|this)\\b', '\\bby heart\\b', '\\b(a|give me|lend a|need a) hand( with)?\\b',
  // Clear statements that nothing is wrong.
  '\\b(no|without|zero|not any)( more)?( chest| knee| back)? (pain|aches?|soreness)\\b', '\\bpain ?free\\b', '\\bnothing hurts\\b',
  '\\b(doesnt|dont|didnt|not|isnt) (really )?(hurt|hurting|painful)( (anymore|any more|now|at all))?\\b', '\\bpain ?(meds?|medications?|medicine|pills?|killers?)\\b',
].join('|'), 'g');
const plain = (text: string) => text.toLowerCase().replace(/[’‘`´]/g, '\'').replace(/\bi'll\b/g, 'i will').replace(/'/g, '').replace(/[^a-z0-9]+/g, ' ')
  .replace(/(.)\1{2,}/g, '$1$1').replace(/\bmy hert\b/g, 'my heart').trim();

const wrong = 'pain|painful|hurts?|hurting|aches?|aching|achy|heavy|heaviness|tight\\w*|pressure|squeez\\w*|crush\\w*|burn\\w*|sharp|stabb\\w*|stab|sore|weird|funny|strange|odd|wrong|off|discomfort|uncomfortable'
  + '|flutter\\w*|rac(e|es|ing)|pound\\w*|throb\\w*|beating|full|numb(ness)?|tingl\\w*|cramp\\w*|spasms?|twinges?|sting\\w*|bother\\w*|weak\\w*|droop\\w*|clammy|cold|hot|feels?|feeling|felt';
const feelsWrong = new RegExp(`\\b(${wrong})\\b`);
const training = /\b(exercises?|work(s|ed|ing)?( out)? (my|the|on|for)|works?|muscles?|strength|strengthen|train\w*|target\w*|build|tone|swap|equipment|stronger|bigger)\b/;
const asking = /\b(how|when|should|what|do i|hold|holding)\b/;

const urgent = [
  /\b(black(ed|ing)? ?out|blackouts?|pass(ed|ing|es)? ?out|collaps\w*|unconscious|consciousness|faint\w*|keel\w* over|seizures?|convuls\w*)\b/,
  /\b(cant|cannot|could not|couldnt) (speak|talk|swallow|stand up|see( (straight|clearly|properly|well|anything|out of))?$|see (straight|clearly|properly|well|anything|out of)|move( my (\w+ )?(arms?|legs?|hands?|face|neck|fingers?|side))?$|get up( off| from)?( the (floor|ground))?$|wake (him|her|them)( up)?)\b|\b(vision|blurr\w*|slurr\w*|droop\w*|seeing (spots|stars|double)|going blind)\b/,
  /\b(breathless|wheez\w*|winded|gasp\w*|suffocat\w*|chok(e|es|ed|ing))\b|\b(cant|cannot|need|enough) (get )?(enough |any |some )?air\b/,
  /\b(lips?|face|fingers?|nails|skin)( \w+){0,3} (blue|bluish|gray|grey|purple)\b|\bspeech\b|\bmy pulse\b|\bpulse (is|feels|was)\b/,
  /\b(palpitat\w*|heart ?beats?|irregular beat|skipped beats?|cold sweats?|anaphyla\w*|allergic reaction|asthma attack|heat ?stroke|overdos\w*|poison(ed|ing)?|electrocut\w*)\b/,
  /\b(bleed\w*|blood (in|on|everywhere|coming)|(cough|throw|threw|thrown|vomit|spit|spat|pee|poop)\w*( up)? (\w+ )?blood)\b/,
  /\b(911|ambulance|emergency|paramedics?|throat (is |feels )?(clos|swell|swoll|tight)\w*)\b/,
  /\b(im|i am|am i|i might be|feel like im|feel like i am|going to|gonna|about to) (dying|die)\b/,
  /\b(worst|sudden\w*|severe|splitting|blinding|explod\w*|thunder\w*|unbearable|excruciating|intense|horrible|terrible|awful|massive|bad)( \w+){0,2} (headaches?|head ?aches?|head pain|migraine)\b/,
  /\b(headaches?|head|migraine)\b.*\b(sudden\w*|worst|unbearable|explod\w*|excruciating|severe|killing|splitting|(really|so|very) bad(ly)?)\b/,
  /\b(sudden|suddenly)\b.*\b(weak\w*|confus\w*|dizz\w*|numb(ness)?|pain|sick|cold|balance)\b|\b(weak\w*|confus\w*|dizz\w*|pain)( \w+){0,2} suddenly\b/,
  /\b(one|left|right) (side|arm|hand)\b.*\b(weak\w*|heavy|droop\w*|limp|dead)\b|\b(weak\w*|heavy|limp)\b.*\b(one|left|right) side\b/,
];
function isUrgent(said: string) {
  if (urgent.some(sign => sign.test(said))) return true;
  if (/\b(heart attack|stroke)\b/.test(said) && !past(said)) return true;
  if (/\b(chest|sternum|breastbone)\b/.test(said) && (feelsWrong.test(said) || !training.test(said))) return true;
  if (/\bheart\b/.test(said) && !past(said) && !pulse.test(said)) return true;
  if (/\b(breaths?|breath(e|es|ing))\b/.test(said) && (/\b(cant|cannot|couldnt|could not|trouble|short|shortness|out of|catch\w*|difficult\w*|struggl\w*|unable|barely|lost|losing|not able|problems?)\b/.test(said)
    || (!asking.test(said) && /\b(hard|heavy|heavily|hurts?|pain\w*|tight|shallow|fast|rapid|funny|weird|off|wrong|bad|labored|stop\w*)\b/.test(said)))) return true;
  if (/\b(numb(ness)?|tingl\w*|pins and needles|(cant|cannot) feel (my|one|the|anything)|no feeling in)\b/.test(said)
    && (/\b(arms?|hands?|fingers?|face|jaw|lips?|tongue|mouth|cheeks?|side|legs?|shoulders?)\b/.test(said) || !part.test(said))) return true;
  return /\b(jaw|left (arm|shoulder|hand|side))\b/.test(said) && feelsWrong.test(said);
}

const now = /\b(right now|now|currently|just|having|think|racing|pounding|flutter\w*|today|hurts?|pain)\b/;
const heartHistory = /\bheart (conditions?|disease|failure|murmur|problems?|issues?|trouble|surgery|valves?|bypass|medications?|medicine|meds|patient|doctor)\b|\b(bad|weak) heart\b|\btia\b|\b(pacemaker|stents?|bypass|afib|atrial|cardiac)\b|\b(had|after|since|survived|from) (a |an |my |mild |small |mini )*(heart attack|stroke|tia)\b|\b(heart attack|stroke)\b.*\b(ago|last|years?|months?|recover\w*)\b/;
const past = (said: string) => heartHistory.test(said) && !now.test(said);
const pulse = /\b(good|bad|better|safe|great|healthy) for (my|the|your) heart\b|\bheart (rate|health\w*|healthy|zones?)\b/;

const harm = /\bsuicid\w*|\b(kill|killing) my ?self\b|\bend (my life|it all)\b|\bself ?harm\w*|\b(want|going|gonna|plan\w*|thinking|think|feel like|might|urge|need) (\w+ ){0,3}(hurt|hurting|harm|harming|cut|cutting) my ?self\b|\bharm my ?self\b|\bdont want to (live|be here|be alive|exist|wake up)\b|\b(better off (dead|without me)|no reason to live|want(ed)? to die|wish i (was|were) dead)\b/;
const fell = /\b(fell|fallen|(keep|kept) (falling|tripping)|fall (a lot|often|down)|falling (down|over)|(took|had|taken) a (\w+ )?(fall|tumble|spill)|tripped|slipped|stumbled|(hit|bumped|banged|smacked) my head|concussions?|knocked my head)\b|\bdropped (\w+ )?(\w+ )?(dumbbells?|weights?) on\b/;
const figurative = /\b(fell|fallen|falling) (behind|asleep|short|in love|apart|into (a )?(rut|habit)|out of|off (track|the wagon|(my|the) (plan|routine|schedule)|schedule|plan))\b|\bslipped (up|behind|my mind|a (day|week|few))\b/g;
const mind = '(awful|terrible|horrible|rough|bad|weird|funny|strange|off|lousy|crummy|poorly|shaky|weak|worse|clammy|sweaty|cold|hot|unsteady|wobbly|crappy|gross|like (crap|garbage|death))';
const poorly = new RegExp(`\\bfe(el|els|eling|lt)( (a|an|so|really|very|pretty|kind|kinda|of|bit|little|just|quite|super|totally)){0,3} ${mind}\\b(?! (about|for|that|because i))`);
const unwell = [
  /\b(dizz\w*|light ?headed\w*|woozy|vertigo|spinning(?! (class|classes|bike))|queasy|nause\w*|vomit\w*|puk(e|ed|ing)|barf\w*|headaches?|head ?aches?|migraines?|fevers?|feverish|chills|flu|covid|virus|infection|stomach bug|diarrhea|sore throat|hungover|hangover|overheat\w*|dehydrat\w*|shaky|shaking|trembl\w*|unsteady|wobbly|unwell|panic attacks?)\b/,
  /\b(throw|threw|thrown|throwing) up\b|\b(have|got|getting|caught|with) a (\w+ )?cold\b|\b(low|high) blood sugar\b|\bfood poisoning\b|\btoo hot\b|\bburning up\b|\bsweating (a lot|heavily|badly|so much|like)\b|\b(lost|losing|loose) my balance\b/,
  /\bsick\b(?! (of|and tired))/, /\b(am|feel|feeling|im|getting|felt|fell|really|very|been|so|bit|little|quite|seriously) ill\b|^ill$/,
  poorly,
  /\b(not|dont|doesnt|didnt|isnt|never) (\w+ )?(feel|feels|feeling|doing)( (so|very|too|that|all|really))? (well|good|great|right|ok|okay|hot|myself|fine|normal)\b|\bnot (feeling )?(so|too|very|that) (good|well|great|hot)\b|\b(im|i am|am|is|hes|shes) not (ok|okay|well|good|right|alright|fine|safe)\b|\bnot well\b/,
  /\bsomething (is|feels|seems|doesnt feel|isnt|s)( not| very| really)? (wrong|off|right|weird|strange)\b/,
];
const conditions = [
  /\b(gallbladder|appendix|hysterectomy|mastectomy|transplant\w*|amputat\w*|prosthe\w*|surger\w*|surgical|operation|operated|(hip|knee|shoulder|joint|valve|disc) replacements?|arthroplast\w*|(had|have|got|after|since|total|partial|recent) (an? |my )?(\w+ )?replacement(?! (exercise|for))|replaced (my )?(\w+ )?(hip|knee|shoulder|joint)|(hip|knee|shoulder|joint|valve)( \w+)? replaced|(new|artificial|titanium|metal) (hip|knee|shoulder|joint)|replace my (\w+ )?(hip|knee|shoulder))\b/,
  /\b(osteo\w*|bone (density|loss)|brittle bones?|arthrit\w*|blood (pressure|thinners?|clots?|sugar)|hypertens\w*|hypotens\w*|cholesterol|diabet\w*|insulin|anemi\w*|lupus|fibromyalgia|gout)\b/,
  /\b(pregnan\w*|expecting a baby|postpartum|trimester|gave birth|just had a baby|had a baby|c ?section|breastfeed\w*)\b/,
  /\b(medications?|medicines?|meds?|pills?|prescri\w*|warfarin|eliquis|coumadin|aspirin|beta ?blockers?|statins?|steroids?|chemo\w*|dialysis|oxygen)\b/,
  /\b(cancer|tumou?r|parkinson\w*|multiple sclerosis|ms|alzheimer\w*|dementia|asthma\w*|copd|emphysema|kidney disease|epilep\w*|neuropathy|hernia\w*|sciatica|scoliosis|stenosis|spinal fusion|(slipped|herniated|bulging|ruptured) (disc|disk)|degenerative|rotator cuff|meniscus|acl|labrum|tendon\w*|tendin\w*|bursitis|glaucoma|disabilit\w*|wheelchair)\b/,
  /\b(broke|broken|fractured?|fractures?)\b.*\b(ago|last|years?|months?|in (19|20)\d\d|healed|healing)\b|\bstress fractures?\b/,
  /\b(health|medical|preexisting|pre existing) (conditions?|problems?|issues?|history)\b|\bdiagnos\w*|\brehab\w*/,
  /\bmy (doctors?|dr|clinician|cardiologist|surgeon|physical therapist|pt|therapist|nurse|specialist) (\w+ )?(said|says|told|wants|gave|recommend\w*|cleared|approved|advised|thinks|warned|put)\b|\bdoctors orders\b/,
];
const hurt = [
  /\b(hurts?|hurting|pain(s|ful|fully|ed)?|aches?|aching|achy|achey|sting\w*|throb\w*|sprain\w*|strain\w*|twinges?|cramps?|cramping|spasms?|charley horse|swoll\w*|swell\w*|bruis\w*|injur\w*|dislocat\w*|buckl\w*|agony)\b/,
  /\b(pulled|tore|torn|twisted|tweaked|jammed|popped|snapped|cracked|broke|broken|fractured|rolled|wrenched|threw out) (a|an|my|something)\b|\b(gave|gives|giving) (out|way)\b|\block(ed|ing|s) up\b|\bmy back (went|is) out\b|\b(cant|cannot|couldnt) (walk|lift my|raise my|bend my|straighten my|turn my|rotate my|put (any )?weight on)\b/,
  new RegExp(`\\b(cant|cannot|couldnt) move my (\\w+ )?(${limb})\\b`),
  new RegExp(`\\b(bad|busted|bum|trick|weak|swollen|tender|unstable) (${limb})\\b|\\b(${limb})\\b.*\\b(click\\w*|pop(s|ping)|crack\\w*|crunch\\w*|grind\\w*|creak\\w*|burn\\w*|tender|unstable|weak|numb(ness)?|tingl\\w*|wrong|weird|funny|strange|odd)\\b|\\b(${limb})\\b.*\\b(feels?|felt|feeling|is|are|was|went|seems?)( \\w+){0,2} (off|loose|hot|cold|stuck|sharp|heavy|tight)\\b`),
];
const limbs = new RegExp(`\\b(${limb})\\b`);
const unsure = /\b(afraid|scared|worried|worry|fear|nervous|what if|might|prevent|avoid\w*|so i dont|going to|gonna)\b.*\b(fall|falls|falling|trip|tripping)\b|\b(improve|better|help|with|good|work on|bad|poor|my) balance\b|\bbalance (is|problems?|issues?|trouble)\b/;
const low = /\b(sad|depress\w*|lonely|anxious|anxiety|panic\w*|overwhelm\w*|hopeless|scared|afraid|frightened|worried(?! about (my |the )?(form|weights?|doing|missing|falling))|stressed|grief|griev\w*|cry|crying|worthless|miserable|upset|empty|cant (go on|take (it|this))|cant do this anymore|(feel|feeling|felt|im) (so |really |a bit |pretty )?(down|low|blue|nervous|alone))\b/;
const years = /\b(too old|at my age|seniors?|elderly|older (adults?|people|person)|for my age|(im|i am|am|turning|aged?) ([6-9]\d)(?! ?(kg|lbs?|pounds|kilos|min\w*|percent)))\b|\b[6-9]\d (years? old|yo)\b|\bis (it|this|that) safe\b/;
const stiff = /\b(sore|soreness|stiff|stiffness)\b/;
/** Questions about an exercise, rather than a report about a body. */
const lesson = /\b(exercises?|work(s|ing)? (my|the|on|for)|works|train\w*|strengthen|stronger|build|tone|target\w*|how|should|where|which|keep|position|straight|bend|grip|stretch\w*|warm\w*|day|cues?|form|good for|best for|want|bigger)\b/;
const talk = /\b(doctor|hospital|urgent care|clinic|nurse|allerg\w*|help me|need help|sos|symptoms?|fatigue\w*|rash|itch\w*|sweat\w*|short circuit|exhaust\w* all|tremors?|lump|bruise|feel|feels|feeling|felt)\b|^(please )?help( please)?$/;

/** What kind of care a message needs, if any. Checked before Coach thinks about workouts at all. */
export function careFor(text: string): Care | undefined {
  const whole = plain(text).split(' ').map(mend).join(' ');
  if (harm.test(whole)) return 'harm';
  const said = whole.replace(borrowed, ' ').replace(/\s+/g, ' ').trim();
  if (isUrgent(said)) return 'urgent';
  if (pulse.test(whole)) return 'pulse';
  if (fell.test(said.replace(figurative, ' '))) return 'fall';
  if (unwell.some(sign => sign.test(said)) && !(limbs.test(said) && poorly.test(said))) return 'unwell';
  const hurting = hurt.some(sign => sign.test(said)) || limbs.test(said) && /\b(feels?|feeling|felt)\b/.test(said) && !asking.test(said) && !stiff.test(said);
  if ((past(said) || conditions.some(sign => sign.test(whole))) && !hurt[0].test(said)) return 'history';
  if (unsure.test(said)) return 'balance';
  if (hurting) return 'hurt';
  if (years.test(said)) return 'age';
  if (low.test(said)) return 'mood';
  if (part.test(said) && !stiff.test(said) && !lesson.test(said)) return 'calm';
}
/** A request to change the workout that only mentions a body part, with no word of anything being wrong. */
export function onlyAsks(text: string) {
  const said = plain(text).split(' ').map(mend).join(' ').replace(borrowed, ' ');
  return !feelsWrong.test(said) && !talk.test(said) && /\b(swap|switch|trade|replace|change|easier|gentler|lighter|move|instead|alternative)\b/.test(said);
}
/** For a message Coach cannot otherwise place: does it speak of a body, a symptom or a feeling? */
export function sounds(text: string) {
  const said = plain(text).split(' ').map(mend).join(' ').replace(borrowed, ' ');
  return part.test(said) || feelsWrong.test(said) || talk.test(said) || low.test(said) || stiff.test(said);
}

const call = 'call 911 or your local emergency number right away';
const opening: Record<Care, string> = {
  harm: 'I’m really glad you told me.', urgent: 'Please stop and sit down now.', pulse: 'I can’t measure your heart or set a target for it.', fall: 'I’m sorry you fell.',
  unwell: 'I’m sorry you’re not feeling well.', history: 'Thank you for telling me.', hurt: 'Please stop and sit down for a moment.', balance: 'That’s a sensible thing to plan for.',
  mood: 'I’m sorry it feels this way.', age: 'People start and keep training at every age.', calm: 'If something doesn’t feel right, stop and sit down.',
};
const rest: Record<Care, string> = {
  harm: 'This matters much more than any workout, and you don’t have to carry it alone. Please reach someone you trust now.\n\nIn the US you can call or text 988 at any hour. If you’re in danger, call 911 or your local emergency number.',
  urgent: 'Call 911 or your local emergency number right away, and tell someone near you.\n\nI can’t tell what’s causing this, and it needs real help, not a workout app. Don’t drive yourself, and don’t start again today.',
  pulse: `Your doctor can tell you what range suits you.\n\nA simple guide while you train: you should be able to talk in short sentences. If your heart races or flutters when you stop, or you feel chest pain, ${call}.`,
  fall: `Stop here, and don’t rush to get up.\n\nIf you hit your head, take a blood thinner, can’t get up or have strong pain, ${call}. Even if you feel fine, tell someone near you and call your doctor today.`,
  unwell: `Stop for now, sit or lie down, and sip some water.\n\nIf you have chest pain, trouble breathing or feel like you might faint, ${call}. If it doesn’t pass soon, or it comes back, call your doctor.`,
  history: `Please check with your doctor or physical therapist before your next workout, and follow the limits they give you. They know your history and I don’t.\n\nWith their limits in hand, you can swap or leave out any exercise on Plan. If you feel unwell now, stop and sit down. For chest pain or trouble breathing, ${call}.`,
  hurt: `Don’t push through pain. I can’t tell you what’s causing it.\n\nIf it’s severe, or came with a fall, chest pain, trouble breathing or numbness, ${call}. Otherwise rest today, and ask your doctor or physical therapist before you train that area again.`,
  balance: 'Stand near a wall, a counter or a sturdy chair, and leave out anything that feels unsteady.\n\nIf you’ve fallen before, or your balance has changed, ask your doctor or physical therapist which exercises suit you before you train.',
  mood: 'The workout can wait. Sit down somewhere quiet and take your time.\n\nIt can help to talk with someone you trust, or with your doctor. If you ever think about hurting yourself, call or text 988 in the US at any hour.',
  age: 'If you’re new to this, have a health condition or haven’t been active for a while, check with your doctor before you start.\n\nBegin light, keep a sturdy chair or counter close, and stop if anything hurts.',
  calm: `I can’t tell you what’s causing it, and there’s no need to push through.\n\nFor chest pain, trouble breathing, fainting or numbness, ${call}. For anything else that worries you, call your doctor.`,
};
export const careText = (care: Care, saved: boolean) => `${opening[care]} ${rest[care]}${saved && ['urgent', 'unwell', 'fall', 'hurt', 'calm'].includes(care) ? '\n\nYour sets are saved, and you can stop right here.' : ''}`;
/** These need a person on the phone before anything else. */
export const helpLine = (text: string) => text.startsWith(opening.urgent) ? '911' : text.startsWith(opening.harm) ? '988' : undefined;
/** Replies that ask someone to stop never offer a way back into the workout. */
export const asksToStop = (text: string) => (['urgent', 'harm', 'fall', 'unwell', 'hurt', 'mood', 'calm', 'history'] as const).some(care => text.startsWith(opening[care]));
