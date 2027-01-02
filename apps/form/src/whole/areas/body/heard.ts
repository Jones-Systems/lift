// The warning signs in what someone types or says, so Coach opens the page for that sign and the words stay in one place, `signs.ts`.
// It leans towards help. Only words that plainly say the sign is not there, or that it was long ago, are left out.
import { signById, type Sign } from './signs';

const SIGN = '(?:swell\\w*|swollen|puffy|numb(?!er)\\w*|tingl\\w*|weak\\w*|severe\\w*|sudden\\w*|unbearable|excruciating|intense|terrible|awful|bad(?:ly)?|fell|fall(?:en)?|trip(?:ped)?|slip(?:ped)?|twist(?:ed)?|hit my head)\\b';
const NOT = new RegExp(`\\b(?:no|not|never|without|less|no longer|(?:is|are|was|were|did|do|does|have|has)n.?t|nothing)(?: (?:any|a|have|had|been|really|very|that|so|too|even|actually))* ${SIGN}(?:(?:,? (?:or|and|nor)|,) (?:any )?${SIGN})*`, 'gi');
/** Movements that carry the name of a part. */
const MOVES = /\b(calf|calves) (raises?|stretch(es)?|press(es)?)\b/gi;
const LONG_AGO = /\b(years?|months?) ago\b|\blast (year|winter|spring|summer|autumn|fall|month)\b|\bas a (kid|child)\b|\bwhen i was\b/i;
const ACHES = /hurt|pain|\b(head)?aches?\b|\baching|\bsore\b|tender|throb|cramp/i;

const NUMB = /\bnumb(?!er)|\btingl|\bpins and needles\b|(can.?t|cannot|can not|couldn.?t) feel (my|the|one|either) (\w+ )?(foot|feet|toes?|legs?|hands?|fingers?|arms?|face|side)\b|\b(arm|hand|leg|foot|side|grip)\b( \w+){0,2} (feels|felt|went|gone|goes|going|got|gotten) (\w+ )?weak\b|\b(arm|hand|leg|foot|side|grip)\b( \w+){0,2} (getting|gets|got|gotten|growing) (\w+ )?weaker\b/i;
const WEIGHT = /(can.?t|cannot|can not|couldn.?t|unable to|not able to|hard to|hurts to) (\w+ )?(put|bear|take) (\w+ )?weight\b(?! on (the|a|my) (bar|barbell|dumbbells?|rack))|(can.?t|cannot|can not|couldn.?t) (walk|stand|step) on (it|my|that|this)\b/i;
const FELL = /\bfell\b(?! (asleep|behind|short|in love|apart|through|for\b|back (on|into)|off (track|schedule|the wagon|my (plan|routine|schedule))|out of (the )?(habit|practice|routine)))|\b(i|i.?ve|have|has|had|just) (\w+ )?fallen\b(?! (asleep|behind|short|in love|off|out))|\b(had|took|taken|after|since|from) (a|an|my|the|that|this) (\w+ )?(fall|tumble|spill)\b|\b(i|just) (tripped|slipped)\b|\b(twisted|rolled|turned) (my|an|the) (\w+ )?(ankle|knee|foot)\b|\b(hit|banged|bumped|knocked|smacked) my (\w+ )?head\b/i;
const SEVERE = /\bsevere(ly)?\b|\b(unbearable|excruciating|agoni[sz]ing|terrible|horrible|awful|intense|worst)\b|\b(so|really|very) bad(ly)?\b|\bsudden(ly)?\b|\b(9|10|nine|ten) ?(\/|out of|of) ?(10|ten)\b/i, AGONY = /\bin agony\b|\bexcruciating\b|\bunbearable\b/i;
const SWOLLEN = /\bswell|\bswoll|\bpuffy\b|\bpuffed up\b|\b(hot and red|red and hot)\b|\bhot to (the )?touch\b/i, CALF = /\bcalf\b/i, CALF_HURTS = /hurt|pain|\bach(e|es|ing|y)\b|tender|throb/i;

/** Signs that need help now, the one to open first. Empty when nothing said is one of them. */
export function signsIn(said: string): Sign[] {
  const words = said.replace(NOT, ' ').replace(MOVES, ' '), hurts = ACHES.test(words), old = LONG_AGO.test(words) && !hurts;
  const ids = [NUMB.test(words) && 'numb', (WEIGHT.test(words) || (FELL.test(words) && !old)) && 'fall', (AGONY.test(words) || (SEVERE.test(words) && hurts)) && 'severe', (SWOLLEN.test(words) || (CALF.test(words) && CALF_HURTS.test(words))) && 'swollen'];
  return ids.flatMap((id) => (id ? [signById(id)!] : []));
}
/** When to call 911 for these signs, in the signs' own words. */
export const callFor = (list: readonly Sign[]) => list.flatMap((x) => x.steps.filter((y) => y.startsWith('Call 911'))).join(' ');
