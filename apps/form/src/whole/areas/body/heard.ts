// The warning signs in what someone types or says, so Coach opens the page for that sign and the words stay in one place, `signs.ts`.
// It leans towards help. Only words that plainly say the sign is not there, or that it was long ago, are left out.
import { signById, type Sign } from './signs';

const SIGN = '(?:swell\\w*|swollen|puffy|numb(?!er)\\w*|tingl\\w*|weak\\w*|severe\\w*|sudden\\w*|unbearable|excruciating|intense|terrible|awful|bad(?:ly)?|fell|fall(?:en)?|trip(?:ped)?|slip(?:ped)?|twist(?:ed)?|hit my head|throb\\w*|warm(?:th)?|hot|red(?:ness)?|discolou?r\\w*|different (?:in )?colou?r)\\b';
const NOT = new RegExp(`\\b(?:no|not|never|without|less|no longer|(?:is|are|was|were|did|do|does|have|has)n.?t|nothing)(?: (?:any|a|have|had|been|really|very|that|so|too|even|actually))* ${SIGN}(?:(?:,? (?:or|and|nor)|,) (?:any )?${SIGN})*`, 'gi');
/** Movements that carry the name of a part. */
const MOVES = /\b(calf|calves|thighs?|hamstrings?|quads?|legs?) (raises?|stretch(es)?|press(es)?|curls?|extensions?|lifts?|days?|workouts?|machine)\b/gi;
const LONG_AGO = /\b(years?|months?) ago\b|\blast (year|winter|spring|summer|autumn|fall|month)\b|\bas a (kid|child)\b|\bwhen i was\b/i;
const ACHES = /hurt|pain|\b(head)?aches?\b|\baching|\bsore\b|tender|throb|cramp/i;

/** An emergency by itself: 911 before anything else. */
export const NOW = /chest (pain|pressure|hurt|feel|is tight|tight)|(pain|pressure|tight\w*) in my chest|\bfaint|pass(ed|ing)? out|black(ed|ing)? out|dizz|light.?headed|can.?t (breathe|catch my breath)|short(ness)? of breath|trouble (breathing|speaking)|hard to breathe|sudden(ly)?( \w+)? weak|slurr|heart (is )?(racing and|pounding and)|stroke|heart attack/i;
/** Left alone, and looked at if it stays. Anything that needs help now is looked for first. */
export const SEE = /\bsharp\b|stabb|getting worse|popped|snapped|wakes me/i;
export const SICK = /\bsick\b|fever|flu\b|unwell|not feeling well|don.?t feel (well|good)|nause/i;
const NUMB = /\bnumb(?!er)|\btingl|\bpins and needles\b|(can.?t|cannot|can not|couldn.?t) feel (my|the|one|either) (\w+ )?(foot|feet|toes?|legs?|hands?|fingers?|arms?|face|side)\b|\b(arm|hand|leg|foot|side|grip)\b( \w+){0,2} (feels|felt|went|gone|goes|going|got|gotten) (\w+ )?weak\b|\b(arm|hand|leg|foot|side|grip)\b( \w+){0,2} (getting|gets|got|gotten|growing) (\w+ )?weaker\b/i;
const WEIGHT = /(can.?t|cannot|can not|couldn.?t|unable to|not able to|hard to|hurts to) (\w+ )?(put|bear|take) (\w+ )?weight\b(?! on (the|a|my) (bar|barbell|dumbbells?|rack))|(can.?t|cannot|can not|couldn.?t) (walk|stand|step) on (it|my|that|this)\b/i;
const FELL = /\bfell\b(?! (asleep|behind|short|in love|apart|through|for\b|back (on|into)|off (track|schedule|the wagon|my (plan|routine|schedule))|out of (the )?(habit|practice|routine)))|\b(i|i.?ve|have|has|had|just) (\w+ )?fallen\b(?! (asleep|behind|short|in love|off|out))|\b(had|took|taken|after|since|from) (a|an|my|the|that|this) (\w+ )?(fall|tumble|spill)\b|\b(i|just) (tripped|slipped)\b|\b(twisted|rolled|turned) (my|an|the) (\w+ )?(ankle|knee|foot)\b|\b(hit|banged|bumped|knocked|smacked) my (\w+ )?head\b/i;
const SEVERE = /\bsevere(ly)?\b|\b(unbearable|excruciating|agoni[sz]ing|terrible|horrible|awful|intense|worst)\b|\b(so|really|very) bad(ly)?\b|\bsudden(ly)?\b|\b(9|10|nine|ten) ?(\/|out of|of) ?(10|ten)\b/i, AGONY = /\bin agony\b|\bexcruciating\b|\bunbearable\b/i;
const SWOLLEN = /\bswell|\bswoll|\bpuffy\b|\bpuffed up\b|\b(hot and red|red and hot)\b|\bhot to (the )?touch\b/i, CALF = /\bcalf\b/i, CALF_HURTS = /hurt|pain|\bach(e|es|ing|y)\b|tender|throb/i;

/** Signs that need help now, the one to open first. Empty when nothing said is one of them. */
export function signsIn(said: string): Sign[] {
  const words = said.replace(NOT, ' ').replace(MOVES, ' '), hurts = ACHES.test(words), old = LONG_AGO.test(words) && !hurts;
  const ids = [NUMB.test(words) && 'numb', (WEIGHT.test(words) || (FELL.test(words) && !old)) && 'fall', (AGONY.test(words) || (SEVERE.test(words) && hurts)) && 'severe', (SWOLLEN.test(words) || (CALF.test(words) && CALF_HURTS.test(words)) || soreLeg(said)?.is === 'help') && 'swollen'];
  return ids.flatMap((id) => (id ? [signById(id)!] : []));
}
/** When to call 911 for these signs, in the signs' own words. */
export const callFor = (list: readonly Sign[]) => list.flatMap((x) => x.steps.filter((y) => y.startsWith('Call 911'))).join(' ');

/* ---------------- one sore calf or thigh ---------------- */

/** Soreness in one leg that someone can't explain may need help now, so Coach asks before it stays calm. Both legs sore after a workout is ordinary. */
export type Leg = 'calf' | 'thigh' | 'leg';
const SORE = '(?:sore|ach(?:es|ing|y)|hurts?|hurting|tender|painful|throbs?|throbbing|cramps?|cramping)\\b';
const ONE: readonly (readonly [Leg, RegExp])[] = [['calf', /\bcalf\b/i], ['thigh', /\b(thigh|hamstring|quad)\b/i], ['leg', new RegExp(`\\b(?:lower|upper|back of (?:my|the|one)(?: left| right)?) leg\\b|\\b(?:my|one|the|left|right) leg(?: (?:is|feels|felt|has|been|gets|got|still|really|so|very|a|bit|little|kind|of|just))* ${SORE}|\\b${SORE} (?:left |right )?leg\\b|\\b(?:soreness|pain|ache|cramps?) in (?:my|one|the) (?:left |right )?leg\\b`, 'i')]];
const PAIR: readonly (readonly [Leg, RegExp])[] = [['calf', /\bcalves\b/i], ['thigh', /\b(thighs|hamstrings|quads)\b/i], ['leg', /\blegs\b/i]];
const BOTH = /\bboth\b( of)?( my| the)? (\w+ )?(calves|thighs|hamstrings|quads|legs|sides)\b|\bleft and( my)? right\b|\bright and( my)? left\b/i, ONE_SIDE = /\bone of (my|the|them)\b|\b(left|right|one|other) (one|side|is|hurts|feels)\b|\b(on|in) (the|my) (left|right)\b/i;
/** What makes a sore leg more than ordinary. Warming up, and a hot bath, are not it. */
const LOOKS = /\bthrob|\bwarm(th|er)?\b(?![- ]?(up|ups|down)\b)|\bhot(ter)?\b(?! (bath|shower|tub|pack|water|weather|day|yoga))|\bred(ness|dish|der)?\b(?! band)|\bpurpl|\bblu(e|ish)\b(?! band)|\bdiscolou?r|\b(different|changed|changing|odd|strange|weird|funny) (in )?colou?r|\bcolou?r (is|has|looks|changed)/i;
const NO_REASON = /\b(no|any|without( a)?) (\w+ )?(reason|idea why|clue why)\b|\b(don.?t|do not|can.?t|cannot|couldn.?t|not sure|unsure|no idea|wonder|wondering) (\w+ )?(\w+ )?(why|what (it|this|that) is|what (caused|did) (it|this|that))\b|\bout of nowhere\b|\bunexplained\b|\bfor nothing\b/i;
const NOT_SORE = /\b(no|not|never|without|no longer|(is|are|was|were|did|do|does|have|has)n.?t)( (any|a|been|really|very|that|so|too|even|actually))* (sore|hurt|pain|ach|tender|cramp)\w*/gi;
const BREATH = /\bbreathless|\b(out|short|shortness) of breath|\bwinded\b|\b(can.?t|cannot|couldn.?t|hard to|harder to|trouble|difficulty|problems?|struggling to|hurts to) (\w+ )?(\w+ )?breath(e|ing)?\b|\bbreathing (is|feels|has been|gets|got) (\w+ )?(hard|harder|difficult|heavy|tight|bad|fast|short)/i, CHEST = /\bchest\b(?! (press|fly|flies|day|workout))/i;

/** What someone says to the question, as whole sentences that stand on their own. */
export const legSays = (leg: Leg) => ({ yes: `Yes, one of those in my ${leg}`, unsure: `I’m not sure about my ${leg}`, no: `No, none of those in my ${leg}` });
const bare = (x: string) => x.trim().toLowerCase().replace(/['’.!,]/g, '');
/** One sore leg: `911` with any trouble breathing or the chest, `help` with a sign or no known reason, `ask` when nobody has said yet, and `calm` only after a clear no. */
export function soreLeg(said: string): { leg: Leg; is: '911' | 'help' | 'ask' | 'calm' } | null {
  for (const leg of ['calf', 'thigh', 'leg'] as const) { const x = legSays(leg), now = bare(said); if (now === bare(x.no)) return { leg, is: 'calm' }; if (now === bare(x.yes) || now === bare(x.unsure)) return { leg, is: 'help' }; }
  const words = said.replace(NOT, ' ').replace(NOT_SORE, ' ').replace(MOVES, ' '), both = BOTH.test(words), single = ONE.find(([, x]) => x.test(words)), leg = (single ?? PAIR.find(([, x]) => x.test(words)))?.[0]; if (!leg) return null;
  const one = !both && (!!single || ONE_SIDE.test(words)), sore = ACHES.test(words), signs = LOOKS.test(words) || SWOLLEN.test(words);
  if ((sore || signs) && (BREATH.test(words) || (one && CHEST.test(words)))) return { leg, is: '911' };
  return signs || (sore && (NO_REASON.test(words) || (one && UNWELL(words)))) ? { leg, is: 'help' } : one && sore ? { leg, is: 'ask' } : null;
}
/** A fever, chills or feeling sick along with a sore leg is not ordinary soreness. */
const UNWELL = (words: string) => SICK.test(words) || /\bchills?\b|\bshiver/i.test(words);
/** Another part of the body, so the words are not about the sore leg. */
const ELSEWHERE = /\b(knees?|ankles?|foot|feet|toes?|heels?|hips?|back(?! of)|shoulders?|neck|arms?|elbows?|wrists?|hands?|fingers?|head|stomach|belly|groin|shins?|ribs?|other leg)\b/i;
/** A clear no is one of these whole answers: a no by itself, none of those, or a no with what made it sore. "No, it did last night" is not one, so it is asked about again. */
const DAY = '(?: (?:yesterday|today|earlier|this morning|last night|on \\w+day))?', LEG = '(?:calf|thigh|leg)';
const ACT = '(?:(?:my|the|a|all the|those|some) )?(?:long |hard |big )?(?:run|running|jog|jogging|walk|walking|hike|hiking|bike ride|biking|cycling|squats?|lunges|deadlifts?|calf raises|leg day|gym|stairs|hills|workout|working out|exercise|exercising|training|class|tennis|soccer|basketball|football|dancing)';
const DID = `(?:i|ive|i just) (?:ran|jogged|walked|hiked|biked|cycled|squatted|climbed|danced|trained|exercised|worked out|stretched|played|did|went)(?: (?:to )?${ACT})?${DAY}`, FROM = `(?:its |it is |it was |thats )?(?:just |probably )?(?:from |because of )?${ACT}${DAY}`;
const ONLY_SORE = `(?:its |it is |im |my ${LEG} is |it feels )?(?:just |only |a little |a bit |a little bit )*(?:sore|tired|soreness)(?: (?:from|after) ${ACT})?${DAY}`, WHY = `(?:i know why|(?:i think )?(?:${DID}|${FROM}|${ONLY_SORE}))`, THANKS = '(?: (?:thanks|thank you|im fine|im good|im ok|im okay|all good|its fine))?';
const CLEAR_NO = new RegExp(`^(?:(?:no|nope|nah)(?: no)*${THANKS}|(?:(?:no|nope|nah) )?(?:none|neither|nothing|not at all)(?: at all)?(?: (?:of|like) (?:those|them|these|that))?(?: in my ${LEG})?${THANKS}|(?:no|nope|nah) it(?: it)* or any(?:thing|(?: of)? (?:those|them|that))|(?:no|nope|nah|none of (?:those|them|these)) (?:but |because )?${WHY}(?: (?:and |so |because )?${WHY})?${THANKS})$`);
const clearNo = (words: string) => CLEAR_NO.test(words.toLowerCase().replace(/['’]/g, '').replace(/[^a-z]+/g, ' ').trim());
/** Half an answer: it was there before, or now and then, or a little. */
const PARTLY = /^((only|just|maybe) )?(a (little|bit)|sometimes|last night|yesterday|this morning|in the morning|at night|earlier|before|on and off|now and then|it (did|was|has|had|comes)|i (don.?t|do not) (think|believe))\b/i;
/** A reply to that question, typed or said out loud, turned into one of its answers. Another warning sign in it always counts, whatever it starts with. Only a clear no is a no. Half an answer is asked again, and words about something else are left as they are. */
export function replyAbout(said: string, leg?: Leg): string {
  if (!leg) return said; const says = legSays(leg), all = said.trim(), words = all.replace(NOT, ' '), aches = words.replace(NOT_SORE, ' '), again = `My ${leg} is sore`, no = /^(no|nope|nah|none|neither|nothing|not)\b/i.test(all);
  if (NOW.test(all)) return said; if (BREATH.test(words) || CHEST.test(words)) return `${all}. ${again}`;
  const yes = LOOKS.test(words) || SWOLLEN.test(words) || NO_REASON.test(words) || UNWELL(words) || /\bnot (really|so sure|too sure|sure|certain|exactly|quite|that i)\b|\b(unsure|maybe|perhaps|possibly|might|dunno|probably)\b|\b(don.?t|do not) know\b|\bno (idea|clue)\b|\bcan.?t tell\b|\bhard to (say|tell)\b|\bi guess\b|\bi think so\b/i.test(words) || (leg === 'calf' && CALF_HURTS.test(aches) && !ELSEWHERE.test(words)) || /^(yes|yeah|yep|yup|ya|uh.?huh|sure|correct|all of|some of|one of|a (little|bit)|kind of|sort of|slightly|it (is|does)\b(?! (just|only)))\b/i.test(all);
  // What another sign asks for comes with what this one asks for.
  if (signsIn(all).some((x) => x.id !== 'swollen')) return yes ? `${all}. ${again} for no clear reason` : said;
  if (yes) return says.yes;
  if (no && clearNo(words) && (words === all || /\b(none|nothing|anything|any of)\b/i.test(all))) return says.no;
  if (SEE.test(words) || (ELSEWHERE.test(words) && ACHES.test(aches))) return said;
  return no || words !== all || PARTLY.test(all) || /\b(just|only) sore\b/i.test(all) ? again : said;
}
