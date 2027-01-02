// What the coach picks up from ordinary speech or typing. One reply can hold many answers, corrections and refusals, so
// everything is looked for every time, whatever was asked. This is sample understanding that runs on the device: rules, not
// an AI. It only reports what was said. Days, lengths, experience, sore spots and the "get help now" list come from the
// understanding already written and tested for the talk with the coach (talk/understand).
import { EMPTY, type Answers, type Care, type Goal } from './talk/model';
import { understand } from './talk/understand';
import { DAY_KEYS, MOVES, fromKilos, type Can, type CareArea, type Condition, type Known, type Limit, type MoveId, type Pass, type Place, type Side, type Sore, type Want } from './model';
import { plain, quoted, type Clause, type Plain } from './words';

/** What the coach just asked, so a bare "yes", "no" or "68" can be read. */
export type AskId = 'open' | 'wants' | 'floor' | 'floorhow' | 'rest' | 'restwhich' | 'health' | 'worse' | 'cleared' | 'experience' | 'place' | 'gear' | 'gymgear' | 'days' | 'fewer' | 'minutes' | 'numbers' | 'sure' | 'name' | 'more';
export type Part = 'wants' | 'moves' | 'health' | 'experience' | 'place' | 'week' | 'numbers' | 'name';
export type Light = Readonly<{ start: number; end: number; part: Part }>;
export type Question = 'why' | 'private' | 'long' | 'late' | 'other';
export type Heard = Readonly<{
  known: Known; /** What changed, by the row it belongs to. */ parts: readonly Part[]; lights: readonly Light[];
  /** Words that match the "get help now" list. Errs towards true. */ urgent: string | null;
  question: Question | null; passed: readonly Pass[]; /** "I don't know" is not a refusal. */ unsure: boolean;
  /** Something earlier was put right: the coach says so. */ fixed: readonly string[];
  /** Words in answer to a health question that could not be placed. */ lost: string | null;
}>;

type Draft = { -readonly [K in keyof Known]: Known[K] };
type Ctx = { p: Plain; ask: AskId; units: 'lb' | 'kg'; k: Draft; before: Known; lights: Light[]; fixed: string[]; passed: Pass[]; /** Sore places taken back in the same breath. */ drop: CareArea[] };
const light = (c: Ctx, s: number, e: number, part: Part) => { const [start, end] = c.p.own(s, e); c.lights.push({ start, end, part }); };

/* ---------------- shared tests ---------------- */

const NO = /\b(no|not|don't|doesn't|didn't|isn't|aren't|never|without|can't|won't|haven't|nothing|hate|avoid|nor|neither)\b/;
const OTHERS = /\b(wife|husband|partner|mom|mother|dad|father|son|daughter|friend|sister|brother|neighbor|his|her|their|he|she)(?:'s)?\b/;
const WANTING = /\b(want|like to|love to|hope|hoping|goal|aim|able to|be nice|wish|looking to|trying to|so i can|so that i can)\b/;
const YES = /^(?:(?:oh|well|um|uh|i think|i guess|mostly)[, ]+)*(yes|sure|correct|right|that's (?:right|it|fine)|fine|ok|okay|absolutely|definitely|of course|please|i can|i do|i have|he has|she has|they have|go ahead|exactly|perfect|sounds (?:good|right))\b/;
const NOPE = /^(?:(?:oh|well|um|uh|i think|honestly|actually|luckily)[, ]+)*(no|none|nothing|never|not (?:really|at all|that i know)|i can't|i don't|all (?:good|fine)|neither)\b/;
export const PASSING = /\b(?:rather|prefer) not\b(?! (?:get|go|kneel|lie|do|be|have to|use|lift|train))|\bnot (?:telling|saying|going to say|comfortable (?:saying|sharing))\b|\b(?:won't|don't want to|not going to) (?:say|share|tell|answer|discuss|talk about)\b|\bnone of your\b|\bno comment\b|\b(?:that's|it's|that is|keep (?:that|it)) (?:private|personal|to myself)\b|^(?:skip|pass|next|private)\b|\bskip (?:that|this|it)\b/;
const UNSURE = /\b(not (?:really )?sure|don't know|no idea|you (?:tell me|choose|decide|pick)|whatever you think|up to you|hard to say|haven't thought)\b/;

const find = (c: Ctx, re: RegExp): { cl: Clause; m: RegExpExecArray; s: number; e: number }[] => c.p.clauses.flatMap((cl) => {
  const m = re.exec(cl.text); return m ? [{ cl, m, s: cl.s + m.index, e: cl.s + m.index + m[0].length }] : [];
});
/** "Nope", "yes" and their like, in answer to a question, when nothing else was said first. */
const isYes = (c: Ctx) => YES.test(c.p.text) && !/^(?:right|fine)[a-z ]* (?:knee|hip|shoulder|hand)/.test(c.p.text);
const isNo = (c: Ctx) => NOPE.test(c.p.text);

/* ---------------- movements ---------------- */

const AREA: Readonly<Record<MoveId, RegExp>> = {
  floor: /\b(?:on|to|off|from|onto|doing|any|do)?\s?(?:the )?(?:floor|ground)\b(?! floor)|\bfloor (?:work|exercises|stuff|moves)\b|\bon all fours\b/,
  kneel: /\b(?:kneel\w*|on my (?:hands and )?knees|hands and knees|all fours)\b/,
  lie: /\b(?:lie|lying|lay|laying)\b(?: down| flat)?(?: on my (?:back|front))?|\bflat on my back\b/,
  overhead: /\b(?:over ?head|above (?:my )?(?:head|shoulder|shoulders)|reach\w* (?:up|high|above|over)|(?:top|high) shel(?:f|ves)|lift (?:my )?arms? (?:up|high|above)|arms? (?:up|above))\b/,
  bend: /\b(?:bend\w*(?: (?:over|down|forward))?|stoop\w*|touch my toes|(?:put|putting) (?:on )?my (?:socks|shoes)(?: on)?|pick\w* (?:things|stuff|anything) up)\b/,
  grip: /\b(?:grip\w*|open\w* jars|hold\w* (?:on to |onto )?(?:things|weights|anything|heavy|a bar|bars|a weight)|my (?:grip|hands))\b/,
  stand: /\b(?:stand\w*|on my feet)\b(?: up)?(?: (?:still|too|for|very|that)\b[a-z ]{0,18}?(?:long|while|minutes|time|hour|hours|periods))|\bstanding(?= (?:is|gets|hurts|too|bothers))|\bon my feet (?:all day|too long|long)\b/,
  balance: /\b(?:balance|unsteady|wobbly|steady on my feet|off balance|(?:i|i've|i'm|afraid of|scared of|worried about) (?:fell|fallen|falling|fall))\b/,
  stairs: /\b(?:stairs?|steps(?! (?:a|per) )|staircase|climb\w*)\b/,
};
/** False friends: none of these says anything about a movement. */
const NOT_A_LIMIT = /\b(?:ground floor|first floor|second floor|floor lamp|floor press|work life balance|can't stand (?!for|up|still|too|long|very)|balance (?:bike|sheet)|hand ?shake)\b/;
const HELP = /\b(?:with (?:a (?:bit of |little )?)?(?:help|support|something to hold|a hand|a chair|a cushion|a rail|the rail|care)|with (?:the|my) (?:sofa|couch|chair|wall|rail|banister|cushion|pad)|if i (?:hold|have|use|lean)|holding (?:on|onto|the|a|my)|hold (?:on )?(?:to |onto )?(?:the |a |my )?(?:chair|rail|something|sofa|couch|banister|counter|wall|table)|lean\w* on|need (?:a hand|help|something to hold|support|a chair|the rail)|without (?:help|holding|something|support|a hand|a chair|the rail)|using (?:a|the|my) (?:chair|sofa|couch|rail|cushion)|pull myself up)\b/;
const CANT = /\b(?:can't|couldn't|unable|impossible|not able|no way|not possible|never (?:get|manage)|don't think i (?:can|could)|not any ?more|won't (?:go|bend|let me)|no (?:longer|floor|kneeling|lying|overhead|bending|stairs)|nothing on the floor|not back up|stuck|out of the question|not happening)\b/;
const RATHER = /\b(?:rather not|prefer not|don't (?:like|enjoy|want|fancy|love)|hate|not (?:keen|a fan|mad|fond)|dislike|avoid|no thanks|wouldn't want)\b/;
const FINE = /\b(?:fine|no (?:problem|problems|trouble|issue|issues)|not a problem|ok|okay|easy|easily|all right|alright|don't mind|good (?:at|with)|is good|are good|i can|can still|can do|comfortable|happy (?:to|with))\b/;
const HARD = /\b(?:hard(?:er)?|difficult|difficulty|struggl\w*|trouble|tough|tricky|hurts?|hurting|sore|painful|pain|awkward|stiff|bad|terrible|awful|poor|not (?:great|good|easy|so good|easily|brilliant|what it was|wonderful)|isn't (?:great|good|easy)|aren't (?:great|good|easy)|shaky|worr\w*|weak|slow\w*|careful|just about|barely|a job|a struggle|getting worse|unsteady|wobbly|afraid|scared|fell|fallen|puff\w*|out of breath|an effort|bothers?|aches?|numb|problem|problems|issue|issues)\b/;

/** What a stretch of words says about being able to. Help outranks "can't": "I can't without a chair" means they can with one. */
function ability(x: string): Can | null {
  if (HELP.test(x)) return 'help';
  if (/\bno (?:problems?|trouble|issues?)\b|\bnot a problem\b|\bdon't (?:have (?:a |any )?)?(?:problem|trouble|mind)\b/.test(x)) return 'fine';
  if (CANT.test(x)) return 'cant';
  if (RATHER.test(x)) return 'rather';
  if (/\bnot (?:easy|easily|great|good|fine|ok|so)\b/.test(x)) return 'hard';
  if (HARD.test(x) && !/\b(?:doesn't|don't|isn't|never) (?:hurt|bother|ache|hard)\b/.test(x)) return 'hard';
  if (FINE.test(x) || /\b(?:doesn't|don't) (?:hurt|bother|ache)\b/.test(x)) return 'fine';
  return null;
}
const half = (x: string): Limit['part'] => {
  const up = /\b(?:back up|up again|getting up|get up|up off|up from|coming up|the up|gets? me up)\b/.test(x), down = /\b(?:getting down|get down|go down|going down|the down|down there|lowering)\b/.test(x);
  return /\bboth\b/.test(x) || (up && down) ? 'both' : up ? 'up' : down ? 'down' : null;
};

function hearMoves(c: Ctx): void {
  const limits: Partial<Record<MoveId, Limit>> = { ...c.before.limits };
  const set = (id: MoveId, can: Can, cl: Clause, s = cl.s, e = cl.e, lit = true) => {
    const was = limits[id], own = quoted(c.p, s, e);
    limits[id] = { can, said: was && was !== c.before.limits[id] && was.can === can && was.said ? was.said : own.split(' ').length > 2 ? own : was?.said ?? null, part: half(cl.text) ?? was?.part ?? null };
    if (lit) light(c, s, e, 'moves');
  };
  type Spot = { at: number; ids: MoveId[]; can: Can | null };
  const spots: Spot[] = c.p.clauses.map((cl, at) => {
    const x = cl.text;
    if (NOT_A_LIMIT.test(x) || OTHERS.test(x.split(/\b(?:floor|stairs)\b/)[0]) && !/\b(?:i|my|me)\b/.test(x)) return { at, ids: [], can: null };
    const ids = MOVES.filter((id) => AREA[id].test(x));
    return { at, ids, can: ability(x) };
  });
  for (const spot of spots) {
    const cl = c.p.clauses[spot.at];
    let { can } = spot;
    // "I can get down, but not back up": the second half is about the floor too.
    if (!spot.ids.length) {
      const prev = spots[spot.at - 1], soFar = c.p.text.slice(0, cl.s), onFloor = (AREA.floor.test(soFar) || (c.ask === 'floor' || c.ask === 'floorhow')) && !/\b(?:bed|chair|car|bath|toilet|morning)\b/.test(cl.text);
      // "…on the floor with him. I can get down all right, but getting back up is hard, I have to hold on to the sofa."
      if (onFloor && limits.floor !== c.before.limits.floor && can === 'help' && !half(cl.text)) { set('floor', 'help', cl, cl.s, cl.e); continue; }
      if (onFloor && half(cl.text) && can && !WANTING.test(cl.text) && !prev?.ids.includes('floor')) { if (can !== 'fine' || !limits.floor) { const part = half(cl.text); limits.floor = { can, said: quoted(c.p, cl.s, cl.e), part: can === 'fine' ? null : part }; } light(c, cl.s, cl.e, 'moves'); continue; }
      if (prev?.ids.includes('floor') && /\b(?:back up|up again|get(?:ting)? up|getting down)\b/.test(cl.text) && (can || /^but\b|\bnot\b|\bit's\b/.test(cl.text))) set('floor', can === 'help' ? 'help' : can === 'fine' ? limits.floor?.can ?? 'fine' : can ?? 'cant', cl);
      else if (prev && prev.ids.length === 1 && can === 'help' && limits[prev.ids[0]]) { const id = prev.ids[0]; set(id, 'help', { ...cl, text: `${c.p.clauses[spot.at - 1].text} ${cl.text}` }, c.p.clauses[spot.at - 1].s, cl.e); }
      continue;
    }
    if (can === null) {
      // "Kneeling, stairs and reaching up are hard": a bare item in a list takes the word its neighbours got.
      const bare = cl.text.split(' ').length <= 5 && !/\b(?:i|there|have|got|want)\b/.test(cl.text);
      const near = bare ? [spots[spot.at - 1], spots[spot.at + 1], spots[spot.at + 2]].find((n) => n && n.can && n.ids.length && c.p.clauses[n.at].line === cl.line) : undefined;
      can = near?.can ?? null;
      if (can === null && bare && c.ask === 'restwhich') can = 'hard';
      spots[spot.at] = { ...spot, can };
      if (can === null) continue;
    }
    // "I'd love to get down on the floor with the kids" is a wish, not a limit. The coach will ask.
    const wish = WANTING.test(cl.text) && can !== 'cant' && !/\b(?:rather|prefer|don't)\b/.test(cl.text);
    if (wish) continue;
    for (const id of spot.ids) {
      if (id === 'stairs' && can === 'fine' && /\bfine with\b/.test(cl.text)) continue;
      // "My knees hurt on the stairs": hard, and the knees are heard elsewhere.
      if (id === 'kneel' && !/\bkneel|all fours|hands and knees|on my knees/.test(cl.text)) continue;
      if (id === 'floor' && spot.ids.includes('lie') && !/\b(?:get|getting|down|up)\b/.test(cl.text) && can === 'fine') { set('floor', can, cl); continue; }
      const was = c.before.limits[id];
      set(id, can, cl);
      if (was && was.can !== can) c.fixed.push(id);
    }
  }
  // "Leave it out" and "I'm not sure" are answers about the floor as well.
  const x = c.p.text, whole: Clause = { s: 0, e: x.length, text: x, line: 0 };
  const touched = (id: MoveId) => limits[id] !== c.before.limits[id];
  const restFine = /\b(?:everything else|all the rest|the rest|the others?|others|all of (?:those|that|them)|anything else|the lot)\b[a-z ']{0,24}\b(?:fine|ok|okay|good|no problem|alright|easy)\b|\b(?:fine|ok|okay|good|no (?:problem|trouble)) with (?:the rest|everything else|all|the others?)\b|\bthat's (?:all|it|the only one)\b|\bnothing else\b/;
  if (c.ask === 'floor' || c.ask === 'floorhow') {
    if (!touched('floor')) {
      const near = ability(x), can: Can | null = /\bleave (?:it|the floor|that) out\b|\bwithout the floor\b/.test(x) ? 'rather' : UNSURE.test(x) && !HELP.test(x) ? 'unsure' : /\b(?:sort of|kind of|just about|barely|slowly|takes (?:me )?a while|not (?:really|easily|well|gracefully)|with difficulty|sometimes|depends)\b/.test(x) && !HELP.test(x) ? 'hard'
        : HELP.test(x) ? 'help' : near && near !== 'fine' ? near : isNo(c) ? 'cant' : isYes(c) || near === 'fine' ? (c.ask === 'floorhow' ? 'help' : 'fine') : null;
      // The answer to "could you, with something to hold?" settles it: "hard" has already been said.
      if (can && !PASSING.test(x)) { const settled: Can = c.ask === 'floorhow' && can === 'hard' ? 'cant' : can; set('floor', settled, whole); limits.floor = { can: settled, said: quoted(c.p, 0, x.length).split(' ').length > 2 ? quoted(c.p, 0, x.length) : c.before.limits.floor?.said ?? null, part: half(x) ?? c.before.limits.floor?.part ?? null }; }
      else if (half(x)) set('floor', 'hard', whole);
    }
  }
  if (c.ask === 'rest' || c.ask === 'restwhich' || restFine.test(x)) {
    const named = MOVES.some(touched), none = /^(?:(?:oh|well|um|honestly|actually)[, ]+)*(?:no|none|nope|nothing|all (?:fine|good|ok|okay)|i'm (?:fine|good|ok)|fine|not really|they're all (?:fine|ok|good))\b/.test(x);
    const settle = c.ask === 'rest' || c.ask === 'restwhich' ? (named || none || restFine.test(x)) && !PASSING.test(x) : true;
    if (settle) for (const id of MOVES) if (!limits[id] && (id !== 'floor' || c.ask !== 'rest')) { if (id === 'floor' && !/everything else|the rest/.test(x)) continue; limits[id] = { can: 'fine', said: null }; }
  }
  if (MOVES.some(touched)) c.k.limits = limits;
}

/* ---------------- pain, conditions, a doctor's word ---------------- */

const BODY: Readonly<Record<CareArea, RegExp>> = {
  knees: /\b(?:knees?|kneecaps?|meniscus|acl)\b/, back: /\b(?:(?:lower |upper )?back(?! (?:up|to|into|in|then|when|down|home|again|yard|garden|squat))|spine|sciatica|dis[ck]s?)\b/, shoulders: /\b(?:shoulders?|rotator cuff)\b/, hips: /\bhips?\b/,
  wrists: /\b(?:wrists?|elbows?|hands?|fingers?|thumbs?|carpal tunnel)\b/, neck: /\bneck\b/, ankles: /\b(?:ankles?|foot|feet|heels?|toes?|plantar fasciitis|achilles)\b/, balance: /\bbalance\b/,
  other: /\b(?:hamstrings?|groin|ribs?|calf|calves|thighs?|shins?|quads?|jaw|stomach|pelvis|legs?|arms?|joints?)\b/,
};
const CONDITION = /\b(?:(?:a |an |my )?(?:heart (?:condition|disease|problems?|trouble|failure|attack|murmur|surgery)|irregular heartbeat|angina|pacemaker|stents?|bypass|(?:high|low) blood pressure|blood pressure|hypertension|diabetes|(?:type (?:1|2|one|two) )?diabetic|type (?:1|2) diabetes|osteoporosis|osteopenia|stroke|cancer|chemo\w*|epilepsy|seizures|parkinson'?s?|multiple sclerosis|copd|emphysema|asthma|lupus|neuropathy|rheumatoid arthritis|fibromyalgia|hernia|pregnan(?:t|cy)|postpartum|blood thinners?|kidney (?:disease|problems?)|long covid|chronic fatigue|a ?fib|arrhythmia|palpitations|vertigo|prolapse|dialysis))\b/;
const DOCTOR = /\b(?:doctor|gp|surgeon|physio|physical therapist|therapist|nurse|cardiologist|consultant|specialist)\b/;
const CLEARED = /\b(?:(?:doctor|gp|surgeon|physio|therapist|nurse|cardiologist|specialist|they|he|she)[a-z ']{0,24}(?:fine with|says? (?:it's |i'm |that's )?(?:fine|ok|okay|good|yes|go)|said (?:it's |i'm |it was |that's )?(?:fine|ok|okay|good|yes|go)|agreed|agrees|cleared|encourages?|happy (?:for|with|about)|signed (?:me )?off|knows and|told me to (?:exercise|lift|train|get (?:moving|stronger|strong))|wants me to|recommends? (?:it|exercise|strength|lifting)|suggested (?:it|this|exercise|strength)|given me the (?:ok|okay|all clear))|all clear|cleared (?:me|to|for))\b/;
const AVOID = /\b(?:told (?:me )?(?:not to|to avoid|to stay away from|i (?:shouldn't|can't|mustn't))|said (?:not to|to avoid|i (?:shouldn't|can't|mustn't)|no)|says? (?:not to|to avoid|i (?:shouldn't|can't|mustn't)|no)|(?:not allowed|not supposed) to|advised against|warned me (?:off|about|against))\s+(.+)/;

const careOf = (k: Known): Care => (k.sore.length ? { state: 'some', areas: k.sore.map((s) => s.area), worsening: k.sore.some((s) => s.worse === null) ? null : k.sore.some((s) => s.worse === 'yes') ? 'yes' : k.sore.some((s) => s.worse === 'unsure') ? 'unsure' : 'no' } : { state: k.nothingElse ? 'none' : 'unasked', areas: [], worsening: null });

function hearHealth(c: Ctx): void {
  const { p } = c, asked = c.ask === 'health' || c.ask === 'worse', x = p.text;
  // Movement answers such as "kneeling hurts" are not read as a sore spot unless a part of the body is named.
  const heard = understand(p.raw, asked ? 'care' : 'goal', { ...EMPTY, care: careOf(c.before) });
  const care = heard.patch.care;
  let sore: Sore[] = [...c.before.sore];
  const sideIn = (text: string): Side => (/\bboth\b|\bleft and right\b/.test(text) ? 'both' : /\bleft\b(?! (?:over|it|the|that))/.test(text) ? 'left' : /\bright\b(?! (?:now|away|then|there|here|after))/.test(text) ? 'right' : null);
  const clausesFor = (area: CareArea) => p.clauses.filter((cl) => BODY[area].test(cl.text) && !(OTHERS.test(cl.text) && !/\b(?:my|i|i've|i'm)\b/.test(cl.text)));
  if (care && care.state === 'some') {
    // Let go of: "not my knee, it's fine", said about something known.
    for (const s of sore) if (!care.areas.includes(s.area)) { c.fixed.push(s.area); }
    sore = sore.filter((s) => care.areas.includes(s.area));
    for (const area of care.areas) {
      if (area === 'balance') { if (!c.k.limits.balance || c.k.limits.balance.can === 'fine') c.k.limits = { ...c.k.limits, balance: { can: 'hard', said: clausesFor('balance')[0] ? quoted(p, clausesFor('balance')[0].s, clausesFor('balance')[0].e) : null } }; continue; }
      if (sore.some((s) => s.area === area)) continue;
      const own = clausesFor(area), cl = own.find((o) => HARD.test(o.text) || /\b(?:replac|surg|operat|torn|tore|injur|broke|fractur|sprain|arthrit|ach|stiff|cranky|dodgy|gives|careful)/.test(o.text)) ?? own[0];
      // "Before the injury" points back at something already known.
      if (area === 'other' && !cl && (p.clauses.some((o) => CONDITION.test(o.text)) || c.before.sore.length > 0)) continue;
      const around = cl ? p.clauses.filter((o) => o.line === cl.line).map((o) => o.text).join(' ') : x;
      const kind: Sore['kind'] = /\b(?:replac\w*|surger\w*|operat\w*|repaired)\b/.test(around) ? 'surgery' : /\b(?:torn|tore|injur\w*|broke\w*|fractur\w*|sprain\w*|dislocat\w*)\b/.test(around) ? 'injury' : 'sore';
      sore.push({ area, side: cl ? sideIn(cl.text) : null, kind, said: cl ? quoted(p, cl.s, cl.e) : quoted(p, 0, x.length), worse: null });
      if (cl) light(c, cl.s, cl.e, 'health');
    }
  } else if (care && (care.state === 'none' || care.state === 'unasked') && sore.length && asked && c.ask !== 'worse') { c.fixed.push(...sore.map((s) => s.area)); sore = []; }
  // "Well, not my back really, it's my hip": the first place goes, the second one counts.
  const said = (cl: Clause) => (Object.keys(BODY) as CareArea[]).filter((a) => a !== 'other' && a !== 'balance' && BODY[a].test(cl.text));
  const gone = p.clauses.flatMap((cl, i) => (/\bnot (?:my |the |so much my )?/.test(cl.text) && !/\b(?:can|do|does|did|is|are)(?:n't| not) /.test(cl.text) ? said(cl).filter((a) => new RegExp(`\\bnot (?:so much )?(?:my |the )?(?:left |right )?${BODY[a].source}`).test(cl.text) && !p.clauses.slice(i + 1).some((o) => BODY[a].test(o.text))).map((a) => ({ a, i })) : []));
  for (const { a, i } of gone) {
    const was = sore.find((s) => s.area === a); if (!was) continue;
    sore = sore.filter((s) => s.area !== a); c.drop.push(a); if (c.before.sore.some((s) => s.area === a)) c.fixed.push(a);
    for (const cl of p.clauses.slice(i, i + 3)) for (const b of said(cl)) if (b !== a && !sore.some((s) => s.area === b)) { sore.push({ ...was, area: b, side: sideIn(cl.text), said: quoted(p, cl.s, cl.e) }); light(c, cl.s, cl.e, 'health'); if (c.fixed.includes(a)) c.fixed.push(b); }
  }
  // "My right knee… no, sorry, the left": the last side said is the one that counts, unless it is added to the first.
  for (const s of sore) for (const cl of p.clauses) {
    const side = sideIn(cl.text); if (!side) continue;
    const bare = /^(?:no |sorry |i mean |actually |it's |the |my |wait )*(?:left|right)(?: (?:one|side))?$/.test(cl.text) && (sore.length === 1);
    if (!BODY[s.area].test(cl.text) && !bare) continue;
    const at = sore.findIndex((o) => o.area === s.area), was = sore[at];
    if (was.side === side) continue;
    const adds = /\b(?:also|too|as well|and my)\b/.test(cl.text) && was.side !== null && was.side !== 'both';
    sore[at] = { ...was, side: adds ? 'both' : side, said: quoted(p, cl.s, cl.e).split(' ').length > 3 ? quoted(p, cl.s, cl.e) : was.said };
    light(c, cl.s, cl.e, 'health');
    if (c.before.sore.some((o) => o.area === s.area)) c.fixed.push(s.area);
  }
  // New, severe or getting worse: only ever from what they said, or their answer to that exact question.
  const open = sore.some((s) => s.worse === null);
  if (open && care?.state === 'some' && care.worsening !== null) { const { worsening } = care; sore = sore.map((s) => (s.worse === null ? { ...s, worse: worsening } : s)); if (c.ask === 'worse') light(c, 0, x.length, 'health'); }
  else if (heard.worse && sore.length) sore = sore.map((s) => ({ ...s, worse: 'yes' }));
  if (c.ask === 'worse' && PASSING.test(x)) sore = sore.map((s) => (s.worse === null ? { ...s, worse: 'unsure' } : s));
  if (JSON.stringify(sore) !== JSON.stringify(c.before.sore)) c.k.sore = sore;

  const conditions: Condition[] = [...c.before.conditions];
  for (const { cl, m, s, e } of find(c, CONDITION)) {
    const words = m[0].trim(), same = conditions.findIndex((o) => o.words.replace(/^(?:a|an|my) /, '') === words.replace(/^(?:a|an|my) /, ''));
    const lead = cl.text.slice(0, m.index);
    if (/\b(?:no|not|don't have|never had|haven't got|without|isn't)\b[a-z ]*$/.test(lead)) { if (same >= 0) { conditions.splice(same, 1); c.fixed.push('condition'); } continue; }
    if (OTHERS.test(lead) && !/\b(?:i|i've|my own)\b/.test(lead)) continue;
    if (/\b(?:avoid|prevent|worried about)\b/.test(lead)) continue;
    if (same < 0) { conditions.push({ words: /^(?:a|an|my) /.test(words) ? words : words.replace(/^(heart (?:condition|attack|murmur)|pacemaker|stent|stroke|hernia|irregular)/, 'a $1'), said: quoted(p, cl.s, cl.e) }); light(c, s, e, 'health'); }
  }
  if (conditions.length !== c.before.conditions.length) c.k.conditions = conditions;
  const avoid = [...c.before.avoid];
  for (const cl of p.clauses) { const m = DOCTOR.test(x) || /\bnot (?:allowed|supposed)\b/.test(cl.text) ? AVOID.exec(cl.text) : null; if (m) { const at = cl.s + m.index + m[0].length - m[1].length, own = quoted(p, at, cl.e); if (!avoid.includes(own)) { avoid.push(own); light(c, cl.s, cl.e, 'health'); } } }
  if (avoid.length !== c.before.avoid.length) c.k.avoid = avoid;

  // A doctor's agreement: said outright, or a plain answer to that question. "I don't have diabetes" is neither.
  const agreed = CLEARED.test(x) && !/\b(?:hasn't|haven't|didn't|not|won't|doesn't|never|don't think)\b[a-z ]{0,20}(?:agreed|cleared|said|asked|happy|fine)\b/.test(x) && !/\bif\b/.test(x);
  if (agreed) { c.k.cleared = true; const hit = find(c, CLEARED)[0]; if (hit) light(c, hit.cl.s, hit.cl.e, 'health'); }
  else if (c.ask === 'cleared') {
    const aside = conditions.length < c.before.conditions.length;
    if (!aside && /\b(?:not yet|haven't|hasn't|didn't|not sure|don't know|will ask|i'll ask|need to ask|no)\b/.test(x)) c.k.cleared = false;
    else if (!aside && isYes(c)) c.k.cleared = true;
    else if (PASSING.test(x) || UNSURE.test(x)) c.k.cleared = false;
  }
  const none = /\b(?:no (?:injuries|health (?:problems|issues|conditions)|aches|pains?|issues|medical (?:problems|conditions))|nothing (?:hurts|wrong|like that)|(?:perfectly|totally|completely) healthy|nothing (?:to report|i know of))\b/.test(x);
  // Declining to talk about health is never read as "nothing wrong".
  if ((none || (asked && care?.state === 'none') || (c.ask === 'health' && isNo(c))) && !PASSING.test(x) && !/\bi don't want to\b/.test(x) && c.ask !== 'worse') c.k.nothingElse = true;
  if ((c.ask === 'health') && (c.k.sore.length > c.before.sore.length || c.k.conditions.length > c.before.conditions.length || avoid.length > c.before.avoid.length)) c.k.nothingElse = true;
}

/* ---------------- what they want ---------------- */

const WANT = /\b(?:i (?:really |just |also |mostly |mainly |do )*(?:want|need|hope|wish)(?: to be able)?(?: to)?|i(?:'d| would) (?:really |just |also |quite )*(?:like|love)(?: to be able)?(?: to)?|(?:my |the )?(?:main |big |real )?(?:goal|aim|hope|dream) (?:is|would be)(?: to)?|(?:i'm |just )?(?:hoping|looking|trying) to|so (?:that )?i can(?: still)?|(?:would )?be (?:nice|great|lovely|good) to(?: be able to)?|to be able to|help me(?: to)?)\s+(.+)/;
const LOGISTICS = /^(?:do|try|start|begin|train|work out|exercise|come|go|keep it|make it|be honest|say|share|tell|talk|avoid|skip|use|know|see|think|ask|change|take|have a|answer|stick|mention|add)\b/;
const GOAL_HINT: readonly (readonly [Goal, RegExp])[] = [
  ['family', /\b(?:grand\w+|kids?|children|family|toddler|baby|nephews?|nieces?)\b/], ['steady', /\b(?:balance|steady|steadier|fall\w*|trip)\b/],
  ['daily', /\b(?:stairs|floor|chair|garden\w*|shopping|groceries|suitcase|luggage|bags?|housework|walk\w*|hike|hiking|travel\w*|independent\w*|own (?:house|home)|on my own|jars?|socks|shoes|dog|bath|carry\w*|hills?)\b/],
  ['muscle', /\b(?:muscles?|bigger|size|tone\w*|lean|physique)\b/], ['sore', /\b(?:less (?:pain|stiff|sore)|pain free|without (?:pain|hurting)|ache less)\b/], ['stronger', /\b(?:strong\w*|strength|lift\w*|squat|deadlift|bench|fit|fitter|shape|energy|weight)\b/],
];
const goalOf = (x: string): Goal => GOAL_HINT.find(([, re]) => re.test(x))?.[0] ?? 'stronger';

function hearWants(c: Ctx): void {
  const { p } = c, wants: Want[] = [], x = p.text;
  const add = (s: number, e: number) => {
    // "Garden without my back hurting. Well, not my back": the wish stays, the wrong place goes.
    if (c.drop.length) { const cut = / without my .*$/.exec(x.slice(s, e)); if (cut && c.drop.some((a) => BODY[a].test(cut[0]))) e = s + cut.index; }
    const text = x.slice(s, e).replace(/\s+$/, ''), own = quoted(p, s, e, 72);
    if (own.length < 3 || LOGISTICS.test(text) && !/\b(?:grand|garden|hik|walk|stairs|without)\b/.test(text)) return;
    if (/^(?:that|it|this|them|to|a|the)$/.test(text) || wants.some((w) => w.said === own)) return;
    wants.push({ goal: goalOf(text), said: own }); light(c, s, e, 'wants');
  };
  p.clauses.forEach((cl, i) => {
    const dont = /\bi (?:don't|do not) want to (end up|be|become|lose|fall|get|need|have)\b(.+)/.exec(cl.text);
    if (dont && !/\b(?:on the floor|exercises?|kneel|heavy)\b/.test(cl.text)) { add(cl.s + dont.index + dont[0].indexOf("don't"), cl.e); return; }
    if (/\b(?:don't|not) want\b|\bi (?:\w+ )?need (?:something|a hand|help|support|the rail|a rail|a chair|to hold|to ask|to sit)\b/.test(cl.text)) return;
    const m = WANT.exec(cl.text); if (!m) return;
    let from = cl.s + m.index + m[0].length - m[1].length;
    const rest = x.slice(from, cl.e), nested = /^(?:to )?be able to /.exec(rest); if (nested) from += nested[0].length;
    // "pick up my grandson and carry the shopping": two wishes, if both halves stand by themselves.
    const parts = x.slice(from, cl.e).split(/ and (?=(?:to )?(?:carry|walk|climb|get|go|play|keep|feel|be|lift|pick|do|have|stay|build|stop|garden|hike|travel|lose|run|stand)\b)/);
    let at = from; for (const part of parts) { const lead = /^to /.exec(part)?.[0].length ?? 0; add(at + lead, at + part.length); at += part.length + 5; }
    // A list goes on after the comma: "…, keep up with the kids, and sleep better".
    for (let j = i + 1; j < p.clauses.length && p.clauses[j].line === cl.line; j += 1) { const go = /^(?:and )?(?:to )?(?=(?:carry|walk|climb|get (?!down|up)|play|keep up|feel|lift|pick|stay|build|stop|hike|travel|lose|run|garden|sleep)\b)/.exec(p.clauses[j].text); if (!go) break; add(p.clauses[j].s + go[0].length, p.clauses[j].e); }
  });
  if (!wants.length && (c.ask === 'wants' || c.ask === 'open') && !PASSING.test(x)) {
    const u = understand(p.raw, 'goal', EMPTY);
    if (u.patch.goals?.length) {
      const spans = u.spans.filter((s) => s.slot === 'goal');
      for (const cl of p.clauses) { const [a, b] = p.own(cl.s, cl.e); if (spans.some((s) => s.start < b && s.end > a) && !(HARD.test(cl.text) && !/\b(?:less|without|stop|no more)\b/.test(cl.text)) && !CANT.test(cl.text)) add(cl.s, cl.e); }
    } else if (c.ask === 'wants' && !c.p.clauses.some((cl) => NO.test(cl.text)) && x.split(' ').length > 1 && !UNSURE.test(x) && !/\?$/.test(x.trim())) add(0, x.length);
  }
  if (!wants.length) return;
  const instead = /\b(?:actually|instead|not that|scratch that|forget)\b/.test(x) && c.before.wants.length > 0;
  const kept = instead ? [] : c.before.wants.filter((w) => !wants.some((n) => n.said.toLowerCase() === w.said.toLowerCase()));
  c.k.wants = [...kept, ...wants].slice(0, 5);
}

/* ---------------- experience, places, equipment, the week ---------------- */

const LIFTER = /\b(?:i (?:still |currently |already )?(?:lift|deadlift|squat|bench|train|powerlift)\b(?! (?:things|boxes|my))|(?:i've )?(?:been )?(?:lifting|training|powerlifting) (?:for|since|seriously|consistently|regularly|\d)|\d+ (?:years|days a week) (?:of )?(?:lifting|training))/;
function hearExperience(c: Ctx): void {
  const u = understand(c.p.raw, c.ask === 'experience' ? 'experience' : 'goal', EMPTY);
  // "I train at home" says where, and not for how long, unless the question was about that.
  const where = ['more', 'place', 'gear', 'gymgear'].includes(c.ask) ? /\b(?:train|exercise|work out) (?:now )?(?:at|in|outdoors|outside)\b(?!.*\b(?:years|week|regular\w*)\b)/ : null;
  const lifts = find(c, LIFTER).find(({ cl }) => !where?.test(cl.text) && !/\b(?:used to|haven't|don't|never|ago|want|like to|could|would|can't)\b/.test(cl.text));
  const value = lifts ? 'regular' as const : u.patch.experience; if (!value) return;
  const span = u.spans.find((s) => s.slot === 'experience');
  const cl = lifts?.cl ?? c.p.clauses.find((o) => { const [a, b] = c.p.own(o.s, o.e); return span && span.start < b && span.end > a; });
  c.k.experience = value; c.k.experienceSaid = cl ? quoted(c.p, cl.s, cl.e) : null;
  if (cl) light(c, cl.s, cl.e, 'experience');
}

const PLACES: Readonly<Record<Place, RegExp>> = {
  home: /\b(?:home gym|gym (?:at|in) (?:home|my|the) ?(?:garage|basement|house|spare room)?|(?:at|from) home|my (?:house|living room|garage|basement|spare room|bedroom)|(?:the|in our) (?:garage|basement|living room|spare room))\b/,
  gym: /\b(?:gyms?|ymca|the y|leisure center|fitness center|rec center|health club)\b/,
  outdoors: /\b(?:outdoors|outside|(?:in|at|to) (?:the|a|my) (?:park|garden|yard|backyard)|backyard|on walks)\b/,
};
function hearPlaces(c: Ctx): void {
  const asked = c.ask === 'place', add = new Set<Place>(), drop = new Set<Place>();
  for (const cl of c.p.clauses) {
    const home = PLACES.home.test(cl.text) || (asked && /\bhome\b/.test(cl.text));
    for (const id of ['home', 'gym', 'outdoors'] as const) {
      const own = id === 'gym' ? cl.text.replace(PLACES.home, ' ') : cl.text, m = id === 'home' ? (home ? (PLACES.home.exec(cl.text) ?? /\bhome\b/.exec(cl.text)) : null) : PLACES[id].exec(own);
      if (!m) continue;
      if (/\b(?:used to|years ago|stopped|quit|haven't been)\b/.test(cl.text)) continue;
      if (/\b(?:not|no|don't|hate|never|rather not|can't stand|intimidat\w*|forget|cancel\w*|instead of)\b/.test(cl.text.slice(0, m.index)) || (id === 'gym' && /\bintimidat|not for me/.test(cl.text))) { drop.add(id); continue; }
      if (id === 'outdoors' && !asked && (WANTING.test(cl.text) || HARD.test(cl.text) || !/\b(?:train|exercise|work ?out|do it|lift|could|walks)\b/.test(cl.text))) continue;
      if (id === 'home' && !asked && /\b(?:live|stay|alone|in my own home)\b/.test(cl.text) && !/\b(?:train|exercise|work ?out|have|got)\b/.test(cl.text)) continue;
      add.add(id); const at = id === 'home' ? cl.text.indexOf(m[0]) : PLACES[id].exec(cl.text)?.index ?? m.index; light(c, cl.s + at, cl.s + at + m[0].length, 'place');
    }
  }
  if (asked && /\bboth\b/.test(c.p.text) && !add.size) { add.add('home'); add.add('gym'); }
  if (!add.size && ![...drop].some((d) => c.before.places.includes(d))) return;
  const only = /\b(?:only|just|instead)\b/.test(c.p.text) && asked;
  const all = (['home', 'gym', 'outdoors'] as const).filter((x) => add.has(x) || (!only && c.before.places.includes(x) && !drop.has(x)));
  if (all.join() !== c.before.places.join()) { c.k.places = all; if (drop.size && c.before.places.length) c.fixed.push('place'); }
}

/** Things people really own or use, in the word the app uses for them. */
const GEAR: readonly (readonly [string, RegExp])[] = [
  ['adjustable dumbbells', /\badjustable (?:dumbbells?|weights)\b/], ['dumbbells', /\b(?:dumb ?bells?|dumbells?|hand weights|free weights|(?:some|few|light|old|small|couple of) weights|weights(?= (?:at|in|and|under|somewhere)))\b/],
  ['kettlebell', /\bkettle ?bells?\b/], ['bands', /\b(?:resistance |exercise |stretchy )?bands?\b(?! (?:practice|member))/], ['barbell and plates', /\b(?:barbells?|olympic bar|plates|bar and)\b/], ['rack', /\b(?:squat |power |half )?rack\b/], ['bench', /\bbench\b(?! press)/],
  ['cable machine', /\b(?:cables?|functional trainer|pulley)\b/], ['pull-up bar', /\b(?:pull|chin) ?-?up bar\b/], ['leg press', /\bleg press\b/], ['lat pulldown', /\b(?:lat )?pull ?-?downs?\b/],
  ['full-body trainer', /\b(?:bowflex|total gym|tonal|multi ?gym|all in one|home gym machine|full body (?:trainer|machine))\b/], ['machines', /\bmachines\b/],
  ['rowing machine', /\b(?:rower|rowing machine)\b/], ['exercise bike', /\b(?:exercise|stationary|spin) bike\b|\bpeloton\b/], ['treadmill', /\btreadmill\b/], ['elliptical', /\b(?:elliptical|cross trainer)\b/],
  ['suspension straps', /\b(?:trx|suspension (?:straps|trainer))\b/], ['medicine ball', /\b(?:medicine|slam) ball\b/], ['exercise ball', /\b(?:exercise|swiss|stability|yoga) ball\b/], ['mat', /\b(?:yoga |exercise )?mat\b/], ['step', /\b(?:aerobic |exercise )step\b/],
  ['sturdy chair', /\b(?:(?:sturdy|kitchen|dining|solid|wooden) )?chairs?\b/],
];
function hearGear(c: Ctx): void {
  const asked = c.ask === 'gear' || c.ask === 'gymgear', said: Record<'home' | 'gym', string[]> = { home: [], gym: [] }, gone: string[] = [];
  let where: 'home' | 'gym' = c.ask === 'gymgear' ? 'gym' : 'home';
  for (const cl of c.p.clauses) {
    if (c.ask !== 'gear' && PLACES.gym.test(cl.text.replace(PLACES.home, ' '))) where = 'gym'; else if (PLACES.home.test(cl.text)) where = 'home';
    for (const [id, re] of GEAR) {
      const m = re.exec(cl.text); if (!m || (id === 'dumbbells' && /adjustable/.test(cl.text) && said[where].includes('adjustable dumbbells'))) continue;
      if (/\b(?:no|don't have|haven't got|got rid of|sold|gave|lent|broke|lost|not|without|never)\b/.test(cl.text.slice(0, m.index))) { gone.push(id); for (const w of ['home', 'gym'] as const) said[w] = said[w].filter((g) => g !== id); continue; }
      // A chair to sit in is not a chair to train with.
      if ((id === 'sturdy chair' || id === 'bands' || id === 'mat' || id === 'step') && !asked && (!/\b(?:have|got|own|there's|with|also|plus|use|and)\b/.test(cl.text) || (id === 'sturdy chair' && (HELP.test(cl.text) || /\b(?:out of|up from|get|getting|from|off)\b/.test(cl.text))))) continue;
      if (/\b(?:used to|years ago|miss|want to|hate|love to|like to)\b/.test(cl.text)) continue;
      said[where].push(id); light(c, cl.s + m.index, cl.s + m.index + m[0].length, 'place');
      if (!c.k.gearSaid) c.k.gearSaid = quoted(c.p, cl.s, cl.e);
    }
  }
  const x = c.p.text, nothing = /\b(?:no (?:equipment|gear|kit|weights)|nothing (?:at all|really|yet)?|(?:just|only) (?:me|myself|my body)|don't have (?:any(?:thing)?|much|equipment)|haven't got (?:any(?:thing)?|much))\b/.test(x) || (asked && isNo(c));
  if (said.home.length) { c.k.gear = [...new Set([...(c.before.gear ?? []), ...said.home])]; if (!c.k.places.length) c.k.places = ['home']; } else if (nothing && c.ask === 'gear') { c.k.gear = []; light(c, 0, x.length, 'place'); } else if (/\bno (?:equipment|gear)\b/.test(x) && !c.before.gear) c.k.gear = [];
  if (gone.length && c.before.gear) { c.k.gear = (c.k.gear ?? c.before.gear).filter((g) => !gone.includes(g) || said.home.includes(g)); c.fixed.push('gear'); }
  if (c.ask === 'gear' && /\b(?:full|whole|proper|complete) (?:home )?gym\b|\bthe (?:lot|works)\b|\beverything\b/.test(x) && !said.home.length) c.k.gear = ['barbell and plates', 'rack', 'bench', 'dumbbells'];
  if (said.gym.length) c.k.gymGear = [...new Set([...(c.before.gymGear ?? []), ...said.gym])];
  if (c.ask === 'gymgear' && !said.gym.length) { if (isYes(c) || /\b(?:full|everything|all|normal|regular|big|most|usual|both|standard)\b/.test(x)) { c.k.gymGear = ['machines', 'dumbbells', 'barbell and plates', 'bench', 'cable machine']; light(c, 0, x.length, 'place'); } else if (/\b(?:small|basic|few|little)\b/.test(x) || UNSURE.test(x)) { c.k.gymGear = ['machines', 'dumbbells']; light(c, 0, x.length, 'place'); } }
}

function hearWeek(c: Ctx): void {
  const base: Answers = { ...EMPTY, days: c.before.days, minutes: [15, 20, 30, 45].find((m) => m === c.before.minutes) as Answers['minutes'] ?? null };
  const u = understand(c.p.raw, c.ask === 'days' ? 'days' : 'goal', base), v = c.ask === 'minutes' ? understand(c.p.raw, 'minutes', base) : u;
  const clause = (slot: 'days' | 'minutes', from: typeof u) => { const sp = from.spans.find((s) => s.slot === slot); return sp ? c.p.clauses.find((o) => { const [a, b] = c.p.own(o.s, o.e); return sp.start < b && sp.end > a; }) : undefined; };
  if (u.patch.days && u.patch.days.join() !== c.before.days.join()) {
    c.k.days = u.patch.days; c.k.daysChosen = /\b(?:mon|tue|wed|thu|fri|sat|sun|weekend|weekday)/.test(c.p.text);
    for (const s of u.spans) if (s.slot === 'days') c.lights.push({ start: s.start, end: s.end, part: 'week' });
    const cl = clause('days', u); if (cl) c.k.weekSaid = quoted(c.p, cl.s, cl.e);
    if (c.before.days.length) c.fixed.push('days');
  } else if (u.patch.days) for (const s of u.spans) if (s.slot === 'days') c.lights.push({ start: s.start, end: s.end, part: 'week' });
  if (v.patch.minutes) {
    // An hour is an hour here: this plan can be longer than the talk's.
    const hour = /\b(?:an hour|60 minutes|1 hour|one hour)\b/.test(c.p.text) && !/\bhalf an hour\b/.test(c.p.text);
    c.k.minutes = hour ? 60 : v.patch.minutes;
    for (const s of v.spans) if (s.slot === 'minutes') c.lights.push({ start: s.start, end: s.end, part: 'week' });
    if (c.before.minutes !== null && c.before.minutes !== c.k.minutes) c.fixed.push('minutes');
  }
  if (c.ask === 'fewer' && !u.patch.days && (isYes(c) || /\b(?:drop|fewer|less|good idea)\b/.test(c.p.text)) && c.before.days.length > 5) { const rest = (['sun', 'wed', 'sat'] as const).filter((d) => c.before.days.includes(d)).slice(0, c.before.days.length - 5); c.k.days = c.before.days.filter((d) => !(rest as readonly string[]).includes(d)); }
}

/* ---------------- numbers and a name ---------------- */

function hearNumbers(c: Ctx): void {
  const { text: x } = c.p, asked = c.ask === 'numbers' || c.ask === 'sure', said = (value: number) => ({ value, from: 'said' as const, sure: true }), used: [number, number][] = [];
  const mark = (m: RegExpExecArray, g = 0) => { used.push([m.index, m.index + m[0].length]); light(c, m.index, m.index + (g ? m[g].length : m[0].length), 'numbers'); };
  const last = (re: RegExp, skip: RegExp = /\bnot $/): RegExpExecArray | null => { let hit: RegExpExecArray | null = null; const g = new RegExp(re.source, 'g'); for (let m = g.exec(x); m; m = g.exec(x)) if (!skip.test(x.slice(0, m.index))) hit = m; return hit; };
  const h = last(/\b([4-6]) ?(?:'|foot|feet|ft)(?: and)? ?(1[01]|\d)?(?: ?(?:"|''|inches|inch|in)\b|")?/) ?? (asked ? last(/\b([4-6]) (1[01]|\d)\b(?! ?(?:minutes|days|pounds|kg))/) : null), m = last(/\b(1\d\d) ?(?:cm|centimet\w+)\b/) ?? last(/\b(1\.\d\d?) ?(?:m|meters?|metres?)\b/);
  const tall = h ? Number(h[1]) * 12 + Number(h[2] ?? 0) : m ? (Number(m[1]) < 3 ? Number(m[1]) * 100 : Number(m[1])) / 2.54 : null;
  if (tall && tall >= 50 && tall <= 84) { c.k.height = said(tall); mark((h ?? m)!); }
  const lb = last(/\b(\d{2,3}(?:\.\d)?) ?(?:pounds)\b/, /\b(?:lift\w*|squat\w*|deadlift\w*|bench\w*|dumbbells?|not|press\w*|up to)\b[a-z ]{0,16}$/), kg = last(/\b(\d{2,3}(?:\.\d)?) ?kg\b/, /\b(?:lift\w*|squat\w*|deadlift\w*|bench\w*|dumbbells?|not|press\w*|up to)\b[a-z ]{0,16}$/), stone = last(/\b(\d{1,2}) stone(?: (\d{1,2}))?\b/), weigh = last(/\b(?:weigh|weight is|i'm about|around)\D{0,14}(\d{2,3})\b(?! ?(?:minutes|years|%))/);
  const bodyTalk = asked || /\bweigh|\bweight\b|\bi'm\b/.test(x);
  const spoken = lb ?? kg ?? weigh, mended = spoken ? /^[^\d]{0,24}?\b(?:no|sorry|actually|i mean|make that|wait|rather)\b[, .]*(?:it's |more like |about |sorry )*(\d{2,3})\b(?! ?(?:cm|minutes|years|feet|foot|'))/.exec(x.slice(spoken.index + spoken[0].length)) : null;
  const w = mended && spoken && bodyTalk && Math.abs(Number(mended[1]) - Number(spoken[1])) < 60 ? [kg === spoken || (weigh === spoken && c.units === 'kg') ? fromKilos(Number(mended[1])) : Number(mended[1]), Object.assign(mended, { index: mended.index + spoken.index + spoken[0].length })] as const : lb && bodyTalk ? [Number(lb[1]), lb] as const : kg && bodyTalk ? [fromKilos(Number(kg[1])), kg] as const : stone ? [Number(stone[1]) * 14 + Number(stone[2] ?? 0), stone] as const : weigh && /weigh/.test(weigh[0]) ? [c.units === 'kg' ? fromKilos(Number(weigh[1])) : Number(weigh[1]), weigh] as const : null;
  if (w && w[0] >= 70 && w[0] <= 600) { c.k.weight = said(w[0]); mark(w[1]); }
  const old = last(/\b(\d{2}) ?(?:years? old|years? young|yr old)\b/) ?? last(/\b(?:i'm|i am|turned|turning|aged?|i'll be) (?:about |nearly |just |now |only )?(\d{2})\b(?! ?(?:minutes|pounds|kg|percent|stone|%|days|'|feet|foot|years (?:into|of|since)))/) , born = last(/\bborn in (?:19)?(\d{2})\b/);
  const people = old ? /\b(?:he|she|who|husband|wife|grandson|granddaughter|kids?|dog|mom|dad)(?:'s| is|,)? $/.test(x.slice(0, old.index)) : false;
  const age = old && !people ? [Number(old[1]), old] as const : born ? [new Date().getFullYear() - 1900 - Number(born[1]), born] as const : null;
  if (age && age[0] >= 18 && age[0] <= 105) { c.k.age = said(age[0]); mark(age[1]); }
  if (asked) {
    // Bare numbers, in any order: what is left is read by its size.
    const g = /\b\d{2,3}(?:\.\d)?\b/g;
    for (let n = g.exec(x); n; n = g.exec(x)) {
      const v = Number(n[0]); if (used.some(([a, b]) => n.index >= a && n.index < b) || /\bnot $/.test(x.slice(0, n.index))) continue;
      const kilos = c.units === 'kg', fitsAge = v >= 18 && v <= 99;
      if (fitsAge && c.k.age === c.before.age && (!c.before.age || !kilos) && !(kilos && c.before.age)) { c.k.age = said(v); mark(n); }
      else if (c.k.weight === c.before.weight && (kilos ? v >= 35 && v <= 250 : v >= 80 && v <= 500)) { c.k.weight = said(kilos ? fromKilos(v) : v); mark(n); }
    }
  }
  if (c.ask === 'sure' && isYes(c)) for (const id of ['age', 'weight', 'height'] as const) { const was = c.k[id]; if (was && !was.sure) c.k[id] = { ...was, sure: true }; }
}

const NOT_NAMES = /^(?:fine|good|ok|okay|not|really|just|a|an|the|so|very|about|in|on|at|sorry|sure|well|new|old|back|here|hoping|looking|trying|hard|getting|always|tired|happy|worried|yes|no|hello|hi|it|my|i|and|call|name|pretty|mostly|training|retired|diabetic|pregnant)$/i;
function hearName(c: Ctx): void {
  const { raw } = c.p;
  if (c.ask === 'name' && c.before.name && (isYes(c) || /\bthat's me\b/.test(c.p.text))) { c.k.nameSure = true; if (c.p.text.split(' ').length < 4) return; }
  const m = /\b(?:[Mm]y name(?:’s|'s| is)|[Cc]all me|[Ii]t(?:’s|'s) me,?|[Ii](?:’m|'m| am) called|[Tt]his is|[Nn]ame(?:’s|'s))\s+([A-Za-z][A-Za-z’'-]+)/.exec(raw) ?? /^(?:(?:[Hh]i|[Hh]ello|[Hh]ey)[,.!]?\s+)?[Ii](?:’m|'m| am)\s+([A-Z][a-z’'-]+)\b/.exec(raw) ?? (c.ask === 'name' ? /^\s*(?:(?:[Ii]t(?:’s|'s)|[Yy]es,?|[Ss]ure,?|[Jj]ust)\s+)?([A-Za-z][A-Za-z’'-]+)(?:\s+[A-Za-z’'-]+)?\s*[.!]?\s*$/.exec(raw) : null);
  if (!m || NOT_NAMES.test(m[1]) || PASSING.test(c.p.text)) return;
  const name = m[1].charAt(0).toUpperCase() + m[1].slice(1);
  if (c.before.name && c.before.name !== name) c.fixed.push('name');
  c.k.name = name; c.k.nameFrom = 'said'; c.k.nameSure = true;
  const at = m.index + m[0].lastIndexOf(m[1]); c.lights.push({ start: at, end: at + m[1].length, part: 'name' });
}

/* ---------------- refusals and questions ---------------- */

const PASS_ON: readonly (readonly [Pass, RegExp])[] = [['weight', /\bweigh|\bweight\b/], ['age', /\b(?:age|old i am|how old)\b/], ['height', /\b(?:height|tall)\b/], ['name', /\bname\b/], ['health', /\b(?:health|medical|condition)\b/], ['days', /\bdays\b/]];
const ASK_PASS: Readonly<Partial<Record<AskId, readonly Pass[]>>> = {
  wants: ['wants'], open: [], floor: ['floorhow'], floorhow: ['floorhow'], rest: ['rest'], restwhich: ['rest'], health: ['health'], experience: ['experience'], place: ['place'], gear: ['gear'], gymgear: ['gymgear'], days: ['days'], minutes: ['minutes'], numbers: ['age', 'weight', 'height'], sure: ['age', 'weight', 'height'], name: ['name'],
};
function hearPasses(c: Ctx): void {
  const x = c.p.text; if (!PASSING.test(x)) return;
  const near = c.p.clauses.filter((cl, i) => PASSING.test(cl.text) || (i > 0 && PASSING.test(c.p.clauses[i - 1].text) && cl.text.split(' ').length < 4)).map((cl) => cl.text).join(' ');
  const named = PASS_ON.filter(([, re]) => re.test(near)).map(([id]) => id);
  const asked = (ASK_PASS[c.ask] ?? []).filter((id) => (id === 'age' || id === 'weight' || id === 'height' ? !c.k[id] && !c.before.passed.includes(id) : true));
  const all = named.length ? named : asked;
  c.passed.push(...all);
  if (all.length) c.k.passed = [...new Set([...c.before.passed, ...all])];
}
const WHY = /\b(?:why (?:do|are|does|is|would|should) (?:you|it|that|we|i|this)|what(?:'s| is) (?:that|this|it) for|how come|what do you need (?:that|it|this) for)\b|^why\b/;
const PRIVATE = /\b(?:who (?:sees|reads|hears|gets|else)|is (?:this|that|it) (?:private|safe|secure)|where (?:does|do) (?:this|it|that|my)|(?:do|will) you (?:share|sell|keep|store)|are you (?:an? )?(?:ai|robot|real|human|recording))\b/;
const LONG = /\b(?:how (?:long|much longer|many more)|are we (?:nearly |almost )?(?:done|finished)|(?:nearly|almost) done)\b/;
const LATE = /\b(?:too (?:old|late)|at my age)\b/;

const KEYS: readonly (readonly [Part, readonly (keyof Known)[]])[] = [['wants', ['wants']], ['moves', ['limits']], ['health', ['sore', 'conditions', 'avoid', 'cleared', 'nothingElse']], ['experience', ['experience']], ['place', ['places', 'gear', 'gymGear']], ['week', ['days', 'minutes']], ['numbers', ['age', 'weight', 'height']], ['name', ['name', 'nameSure']]];

export function listen(raw: string, ask: AskId, before: Known, units: 'lb' | 'kg' = 'lb'): Heard {
  const p = plain(raw), c: Ctx = { p, ask, units, k: { ...before }, before, lights: [], fixed: [], passed: [], drop: [] }, x = p.text;
  // The same strict list as the rest of the app. On health questions it listens even harder.
  const near = understand(raw, ask === 'health' || ask === 'worse' || ask === 'cleared' ? 'care' : 'goal', EMPTY).urgent;
  hearPasses(c);
  hearName(c); hearNumbers(c); hearMoves(c); hearHealth(c); hearWants(c); hearExperience(c); hearPlaces(c); hearGear(c); hearWeek(c);
  // Words they have taken back are never quoted to them: "Tuesdays and Saturdays" goes once it is Wednesday.
  if (c.k.weekSaid && DAY_KEYS.some((d) => !c.k.days.includes(d) && new RegExp(`\\b${d}`, 'i').test(c.k.weekSaid!))) c.k.weekSaid = null;
  const owned = [...(c.k.gear ?? []), ...(c.k.gymGear ?? [])].join(' '); if (c.k.gearSaid && ['kettlebell', 'dumbbell', 'barbell', 'band', 'bench', 'rack'].some((x) => c.k.gearSaid!.toLowerCase().includes(x) && !owned.includes(x))) c.k.gearSaid = null;
  // Saying it after all takes back an earlier refusal.
  const told: Pass[] = [...(c.k.age ? ['age' as const] : []), ...(c.k.weight ? ['weight' as const] : []), ...(c.k.height ? ['height' as const] : []), ...(c.k.days !== before.days ? ['days' as const] : []), ...(c.k.minutes !== before.minutes ? ['minutes' as const] : [])];
  const passed = c.k.passed.filter((id) => !told.includes(id) || c.passed.includes(id)); if (passed.length !== c.k.passed.length) c.k.passed = passed;
  const parts = KEYS.filter(([, keys]) => keys.some((key) => c.k[key] !== before[key] && JSON.stringify(c.k[key]) !== JSON.stringify(before[key]))).map(([id]) => id);
  const question: Question | null = PRIVATE.test(x) ? 'private' : WHY.test(x) ? 'why' : LONG.test(x) && /\?|^how|^are/.test(x) && !parts.length ? 'long' : LATE.test(x) ? 'late' : /\?\s*$/.test(x) && !parts.length ? 'other' : null;
  const unsure = UNSURE.test(x);
  const health = ask === 'health' || ask === 'worse' || ask === 'cleared' || ask === 'rest' || ask === 'restwhich' || ask === 'floor' || ask === 'floorhow';
  const lost = health && !parts.length && !(unsure && ask !== 'health') && !question && !c.passed.length && !near && x.trim() !== '' && !(ask === 'restwhich' || ask === 'rest' ? YES.test(x) && x.split(' ').length < 4 : false) ? quoted(p, 0, x.length, 90) : null;
  return { known: c.k, parts, lights: tidy(c.lights, raw), urgent: near ? warning(c, ask) : null, question, passed: c.passed, unsure, fixed: [...new Set(c.fixed)], lost };
}

/** The part of their words that matched the "get help now" list. */
function warning(c: Ctx, ask: AskId): string {
  const slot = ask === 'health' || ask === 'worse' || ask === 'cleared' ? 'care' : 'goal', cl = c.p.clauses.find((o) => understand(c.p.raw.slice(...c.p.own(o.s, o.e)), slot, EMPTY).urgent);
  return cl ? quoted(c.p, cl.s, cl.e, 90) : quoted(c.p, 0, c.p.text.length, 90);
}

/** Sorted, never overlapping: the first thing heard in a stretch of words keeps it. */
function tidy(all: readonly Light[], raw: string): Light[] {
  const out: Light[] = [], lights = all.map((l) => { const x = raw.slice(l.start, l.end), lead = /^(?:[\s.,;:!?…–—-]|(?:and|but|no|so|or)\b)*/i.exec(x)![0].length; return lead < x.length ? { ...l, start: l.start + lead } : l; });
  for (const l of [...lights].sort((a, b) => a.start - b.start || a.end - b.end)) { const last = out[out.length - 1]; if (last && l.start < last.end) { if (l.end > last.end && l.start > last.start) out.push({ ...l, start: last.end }); continue; } if (l.end > l.start) out.push(l); }
  return out;
}
