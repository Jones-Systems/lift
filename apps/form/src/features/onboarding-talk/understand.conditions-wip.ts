// DRAFT, NOT USED: nothing imports this file. It is a work in progress to replace understand.ts, and must not be wired in yet.
// To fix first: with the doctor question open, "I don't have diabetes" is wrongly read as the doctor having agreed;
// "my cardiologist said yes" is not understood; "it's getting worse" is missed when only a condition is known;
// "stopped after my heart attack" loses the experience answer; replies.ts has no matching replies yet.
// What the coach hears: ordinary spoken or typed English in, the answers in model.ts out. Local, deterministic and small,
// because it runs on every word as it arrives. It only reports what was said: nothing here guesses, scores or diagnoses.
import {
  A_CONDITION, CARE_AREAS, DAY_KEYS, GEAR, GOALS, MAX_GOALS, list, NO_CARE, suggestDays,
  type AgeBand, type Answers, type Care, type CareArea, type DayKey, type Experience, type Gear, type Goal, type Minutes,
  type Place, type SlotId, type TurnId, type Worsening,
} from './model';

export type HeardSpan = Readonly<{ start: number; end: number; slot: SlotId }>;
export type Heard = Readonly<{
  /** Only what was said, ready to merge. `care` is always the whole Care value. */
  patch: Partial<Answers>;
  /** The words behind the patch, as offsets in the original text: sorted, never overlapping. */
  spans: readonly HeardSpan[];
  slots: readonly SlotId[];
  look: 'standard' | 'clear' | null;
  /** The person passed on the current question. Never set when they also answered it. */
  skip: boolean;
  /** Words that match the "get help now" list. Errs towards true. */
  urgent: boolean;
  asksWhy: boolean;
  /** One honest line when the answer had to be changed to fit: "25 minutes. I’ll plan for 20." */
  note?: string;
  /** These words say that something is new, severe or getting worse. */
  worse?: boolean;
}>;

const SLOT_ORDER: readonly SlotId[] = ['goal', 'experience', 'days', 'minutes', 'place', 'gear', 'care', 'age'];
const TURN_SLOTS: Readonly<Record<TurnId, readonly SlotId[]>> = {
  goal: ['goal'], look: [], experience: ['experience'], days: ['days'], minutes: ['minutes'], place: ['place', 'gear'], care: ['care'], age: ['age'],
};

export function merge(current: Answers, heard: Heard): Answers {
  return { ...current, ...heard.patch };
}

/* ---------------- words ---------------- */

type Token = {
  /** Lower case, contractions repaired, a trailing 's removed from nouns. */
  w: string; start: number; end: number; n: number | null;
  /** Punctuation in front of it: 0 none, 1 a comma or dash, 2 the end of a sentence. */
  gap: 0 | 1 | 2; hyphen: boolean; seg: number; percent: boolean;
};

const words = (list: string): ReadonlySet<string> => new Set(list.split(' '));
const REPAIR: Readonly<Record<string, string>> = {
  dont: "don't", cant: "can't", cannot: "can't", wont: "won't", isnt: "isn't", arent: "aren't", doesnt: "doesn't", didnt: "didn't",
  dr: 'doctor', doc: 'doctor', docs: 'doctor', havent: "haven't", hasnt: "hasn't", wasnt: "wasn't", im: "i'm", ive: "i've", theyre: "they're", thats: "that's",
  yeah: 'yes', yep: 'yes', yup: 'yes', yea: 'yes', aye: 'yes', nope: 'no', nah: 'no', naw: 'no', wanna: 'want', mum: 'mom', gyms: 'gym',
  dumbell: 'dumbbells', dumbells: 'dumbbells', dumbbell: 'dumbbells', kettlebells: 'kettlebell', kettlebel: 'kettlebell', grandkid: 'grandkids',
  sholder: 'shoulder', sholders: 'shoulder', wensday: 'wednesday', wednsday: 'wednesday', tuseday: 'tuesday', thrusday: 'thursday',
  knees: 'knee', hips: 'hip', shoulders: 'shoulder', mins: 'minutes', min: 'minutes', minute: 'minutes', hr: 'hour', hrs: 'hours', '½': 'half', '1/2': 'half',
};
const KEEP_S = words("it's that's there's let's what's he's she's here's who's");
const UNITS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen',
  'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const NUMBER = new Map<string, number>();
UNITS.forEach((w, n) => { if (w) NUMBER.set(w, n); });
TENS.forEach((w, n) => { if (w) NUMBER.set(w, n * 10); });
NUMBER.set('fourty', 40).set('hundred', 100);
const DECADE = new Map<string, number>([
  ['teens', 15], ['twenties', 20], ['thirties', 30], ['forties', 40], ['fifties', 50], ['sixties', 60], ['seventies', 70], ['eighties', 80], ['nineties', 90],
]);

const WORD = /1\/2|½|[0-9]+|[a-z]+(?:'[a-z]+)*/g;

function tokenize(text: string): Token[] {
  // Length-preserving, so every offset is also an offset in the original text.
  const low = text.replace(/[A-Z‘’`]/g, (c) => (c >= 'A' && c <= 'Z' ? c.toLowerCase() : "'"));
  const out: Token[] = [];
  WORD.lastIndex = 0;
  let last = 0;
  for (let m = WORD.exec(low); m; m = WORD.exec(low)) {
    const between = low.slice(last, m.index);
    const start = m.index, end = m.index + m[0].length;
    last = end;
    let w = REPAIR[m[0]] ?? m[0];
    if (w.endsWith("'s") && !KEEP_S.has(w)) w = REPAIR[w.slice(0, -2)] ?? w.slice(0, -2);
    const n = /^[0-9]+$/.test(m[0]) ? Number(m[0]) : NUMBER.get(w) ?? null;
    const gap = /\.\.|…/.test(between) ? 1 : /[!?;\n]|\.(?:\s|$)/.test(between) ? 2 : /[,:()–—]|\s-+\s/.test(between) ? 1 : 0;
    const prev = out[out.length - 1];
    // "sixty seven" and "sixty-seven" are one number.
    if (prev && gap === 0 && n !== null && prev.n !== null && !/[0-9]/.test(prev.w + w) && prev.n >= 20 && prev.n < 100 && prev.n % 10 === 0 && n > 0 && n < 10) {
      prev.n += n; prev.end = end;
      continue;
    }
    if (prev && w === 'hundred' && gap === 0 && (prev.w === 'a' || prev.n === 1)) { prev.n = 100; prev.end = end; continue; }
    out.push({ w, start, end, n, gap, hyphen: between === '-' || between === '/', seg: 0, percent: low[end] === '%' });
  }
  const at = (i: number) => out[i]?.w ?? '';
  let seg = 0;
  out.forEach((t, i) => {
    if (i > 0 && (t.gap > 0 || opensClause(i, at))) seg += 1;
    t.seg = seg;
  });
  return out;
}

const SUBJECT = words("i i'm i've i'd i'll we we've we're it it's they they're there's that's he she maybe there");
const TURN_WORD = words('but though although however whereas because cos cause except besides excluding then otherwise plus');
const VERBISH = words("is are has hurts hurt aches feels feel gives isn't aren't doesn't don't gets plays bad fine");

const SO_VERY = words('much far many bad good sore often long little hard well painful tired stiff weak');

/** Where one thought ends and the next begins, with or without punctuation. */
function opensClause(i: number, at: (i: number) => string): boolean {
  const w = at(i), next = at(i + 1);
  if (TURN_WORD.has(w)) return true;
  if (w === 'apart' || w === 'instead' || (w === 'other' && next === 'than')) return true;
  if (w === 'while') return at(i - 1) !== 'a' && at(i - 1) !== 'little';
  if (w === 'so') return at(i - 1) !== 'not' && !SO_VERY.has(next);
  if (w === 'and' || w === 'or') return SUBJECT.has(next) || (next === 'my' && [2, 3, 4, 5].some((k) => VERBISH.has(at(i + k))));
  return false;
}

/* ---------------- a small phrase book ---------------- */

type Leaf = { /** What the phrase ending here can mean; "nothing" answers more than one question. */ codes: string[]; next: Map<string, Leaf> };
/** "(a|b c)? d" → every way to say it, stored word by word so one pass finds the longest phrase at each word. "#" is a number. */
function phraseBook(rules: Readonly<Record<string, readonly string[]>>): Leaf {
  const root: Leaf = { codes: [], next: new Map() };
  for (const code of Object.keys(rules)) {
    for (const rule of rules[code]) {
      let ends = [root];
      for (const part of rule.match(/\([^)]*\)\??|[^\s()]+/g) ?? []) {
        const longer = part.endsWith('?') ? [...ends] : [];
        for (const option of part.replace(/^\(|\)?\??$/g, '').split('|')) {
          const steps = option.split(' ');
          for (const end of ends) {
            let node = end;
            for (const w of steps) {
              let next = node.next.get(w);
              if (!next) { next = { codes: [], next: new Map() }; node.next.set(w, next); }
              node = next;
            }
            longer.push(node);
          }
        }
        ends = longer;
      }
      for (const end of ends) if (end !== root && !end.codes.includes(code)) end.codes.push(code);
    }
  }
  return root;
}

type Hit = { kind: string; id: string; weak: boolean; i: number; j: number };

function lookUp(book: Leaf, t: readonly Token[]): Hit[] {
  const hits: Hit[] = [];
  for (let i = 0; i < t.length;) {
    let codes: readonly string[] = [], j = i;
    const walk = (node: Leaf, k: number) => {
      if (node.codes.length && k > j) { codes = node.codes; j = k; }
      if (k >= t.length || (k > i && t[k].gap > 0)) return;
      const next = node.next.get(t[k].w);
      if (next) walk(next, k + 1);
      const number = t[k].n !== null ? node.next.get('#') : undefined;
      if (number) walk(number, k + 1);
    };
    walk(book, i);
    if (!codes.length) { i += 1; continue; }
    for (const code of codes) {
      const [kind, id, weak] = code.split(' ');
      hits.push({ kind, id, weak: weak === 'weak', i, j });
    }
    i = j;
  }
  return hits;
}

// Kind "x" is a false friend: it is matched so that its words cannot mean anything else.
const PHRASES = phraseBook({
  'goal family': [
    'grand? (kids|children|babies|son|sons|daughter|daughters)', '(grandkids|grandchild|grandchildren|grandson|grandsons|granddaughter|granddaughters|grandbaby|grandbabies)',
    '(kid|toddler|toddlers|nieces|nephews|niece|nephew)', 'little (ones|one)', 'family', '(keep|keeping) up with (my|our) (wife|husband|partner|spouse)',
  ],
  'goal daily': [
    '(stairs|staircase|groceries|grocery|shopping|luggage|suitcase|suitcases|housework|chores|errands|jars|everyday|mobility|independent|independence)',
    '(heavy|shopping|grocery)? bags', '(get|getting|stand|standing) (up|back up)', '(get|getting) down (on|to)? (the)? (floor|ground)?', '(get|getting) (around|about)',
    '(out of|up from|off|up off|down to|up out of|in and out of) (a|the|my)? (chair|chairs|sofa|couch|seat|bed|floor|ground|toilet|car|bath)', '(low|deep) (chair|sofa|seat)',
    '(everyday|daily|every day) (life|things|stuff|tasks|jobs|living|activities)', 'day to day (life|things|stuff)?', '(live|living|manage|managing|cope|coping) on my own',
    '(look|looking) after myself', '(jobs|things)? around the house', '(stay|staying|keep|keeping|be|being) (mobile|active)', '(stay|keep|keeping) moving', 'in my own home',
    '(carry|carrying|lift|lifting) (heavy)? (things|stuff|boxes)',
  ],
  'goal steady': [
    '(steady|steadier|steadiness|balance|stability|falls|tripping|stumbling)', '(stay|staying|keep|keeping) on my feet', '(steady|steadier|stable|safe|safer|confident|sure) on my feet',
    'falling (over|down)?', '(fall|trip|fallen) over', "(not|don't|won't|without|avoid|stop|never|i'll|might|could|will) (fall|falling) (over|down)?", 'more stable',
    "(don't|not|never) want to (fall|be falling|have a fall|end up falling)", '(avoid|prevent|stop) (a|having a|any) (fall|falls)',
  ],
  'goal stronger': [
    '(stronger|strengthen|strengthening)', '(get|getting|be|being|become|feel|feeling|stay|staying|keep|keeping|grow) (really|properly|big and|fit and)? strong',
    '(more|build|building|gain|gaining|improve|improving|regain|get my|overall|general|some) strength (back)?', 'my strength back',
  ],
  // Ordinary reasons that are not on a button: each goes to the nearest goal and keeps the person's own words (see OWN).
  'own socks': ['(put|putting|pull|pulling) (on)? (my)? (own)? (socks|shoes|tights|boots) (on)?'],
  'own laces': ['(tie|tying) my (own)? (shoes|laces|shoelaces)'],
  'own weight': ['(lose|losing|drop|dropping|shed) (some|a bit of|a little|the|my)? (weight|pounds|fat|belly)', '(slim|slimming) (down)?', 'weight loss', 'trim down'],
  'own fit': ['(get|getting|be|keep|keeping|stay|staying|feel) (fit|fitter)', 'fitter', 'fitness'],
  'own reshape': ['(get|getting) back (in|into|to) (better|good)? shape'],
  'own shape': ['(in|into) (better|good)? shape'],
  'own energy': ['(more|some|better) energy', 'less tired', '(feel|be|feeling) more energetic', 'energy'],
  'own sleep': ['(sleep|sleeping) (better|well|through)', '(better|good) sleep'],
  'own feel': ['(feel|feeling) (better|good|great|well|like myself again)', '(feel|feeling) (better|good) about myself'],
  'own fivek': ['(run|running|do|doing) (a|my first)? (5k|# k|parkrun|race)', '# k'], 'own marathon': ['(run|running|do|doing)? (a|half|a half)? marathon'],
  'own run': ['(run|running|jog|jogging|runner)'], 'own golf': ['(golf|golfing|golfer)'], 'own tennis': ['tennis'], 'own pickleball': ['pickleball'], 'own sport': ['(sport|sports|football|soccer|basketball|badminton|squash)'],
  'own swim': ['(swim|swimming|swimmer)'], 'own cycle': ['(cycling|cycle)'], 'own hike': ['(hike|hikes|hiking)'], 'own ski': ['(ski|skiing|skier)'], 'own dance': ['(dance|dancing|dancer)'],
  'own garden': ['gardening', "can't garden", '(to|and) garden', '(work|working|dig|digging) in (the|my) (garden|yard)', '(the|my) garden', 'yard work'],
  'own travel': ['(travel|traveling|travelling|trips|vacation|vacations|holidays)', '(go|going) (on|away) (on)? (holiday|vacation)', 'see the world'],
  'own doctor': ['(doctor|gp|physio|nurse|therapist|cardiologist) (said|says|told|wants|recommended|recommends|thinks|suggested|suggests|advised|insists)', 'doctor (orders|advice)'],
  'own walkdog': ['(walk|walking) (the|my|our) (dog|dogs)'], 'own dog': ['(play|playing|keep up|keeping up|run|running) (with|around with) (the|my|our) (dog|dogs|puppy)', '(the|my) (dog|puppy)'],
  'own bones': ['(avoid|prevent|preventing|avoiding) (osteoporosis|osteopenia|fractures)', 'bone (density|health|strength)', '(my|strong|stronger|better|healthy|weak|brittle) bones'],
  'own health': ['(get|getting|be|stay|staying|keep|keeping|feel) (healthy|healthier|well)', 'healthier', '(my|better|good|general|overall|heart) health'],
  'own posture': ['(better|my|improve my) posture', '(stand|standing) (up)? (straight|straighter|taller)'], 'own confident': ['(more|feel|feeling) (confident|confidence)'], 'own stress': ['(less|reduce) (stress|stressed)', 'my stress'],
  'own exercise': ['(exercise|exercising) more', '(more|some) exercise', '(need|want|have) to exercise', '(get|getting) (some|more)? exercise'], 'own moving': ['(get|getting) moving', '(move|moving) (more|better)', '(get|getting) off (the|my) (couch|sofa)'],
  'own older': ['(age|aging|ageing) well', '(getting|growing|grow) (old|older)'], 'own longer': ['(live|living) longer', 'longevity'], 'own mind': ['(my)? mental health', '(my)? mood'], 'own looks': ['(look|looking) (good|better|great)'], 'own pushups': ['(push|press|pull) ups', '(pushups|pressups|pullups)'],
  'own carer': ['(care|caring|look|looking) (for|after) my (husband|wife|partner|mom|mother|dad|father|parents)', '(carer|caregiver)'],
  'goal stronger weak': ['strength', 'strong', 'strength (training|work|workouts|workout|exercises)'],
  'goal muscle': [
    '(muscle|muscles|muscular|bulk|toned|tone|toning|physique|gains|biceps|abs)', '(get|getting|be) (big|bigger|ripped|buff)', 'bigger (arms|shoulder|chest|legs|muscles)', 'six pack',
    '(bulk|bulking|tone|toning) up',
  ],
  'place home hotel': ['(hotel|hotels|motel|motels|airbnb)', 'hotel (room|rooms)'],
  'place home': [
    'home', 'home gym', 'gym (at|from) home', 'gym in (my|the|our) (garage|basement|house|home|shed)', '(garage|basement) gym',
    '(living|front|sitting|spare|dining|family|bed) room', '(garage|basement|bedroom|lounge|kitchen|house|flat|apartment|condo|conservatory|den|hallway|indoors|shed)', 'garden shed',
  ],
  'place gym': ['hotel gym', 'gym', '(the|my|our|local) y', '(ymca|ywca)', '(fitness|leisure|sports|rec|recreation|health|community|wellness) (center|centre|club|studio)'],
  'place outdoors': [
    '(outdoors|outdoor|outside|garden|yard|backyard|park|beach|patio|porch|deck|balcony|driveway|terrace|woods|field|playground|trail)', 'back (yard|garden)', '(open|fresh) air',
  ],
  'gear chair': ['(kitchen|dining|sturdy|solid|wooden|folding|desk|office)? (chair|chairs|stool)'],
  'gear dumbbells': ['dumbbells', 'dumb (bell|bells)', '(hand|free|small|light)? weights'],
  'gear kettlebell': ['kettlebell', 'kettle (bell|bells|ball|balls)'],
  'gear bands': ['(resistance|exercise|stretchy|elastic|stretch|rubber|workout)? bands', '(resistance|exercise|stretchy|elastic|stretch|rubber|workout) (band|tubes|loops)', '(theraband|therabands)', 'thera (band|bands)'],
  'gear band weak': ['band'],
  'gear bench': ['(weight|weights|workout|exercise|gym|park)? bench'],
  'gear none': [
    '(just|only) (myself|my body|my own body|my bodyweight|my body weight|bodyweight|body weight|gravity)', 'my (own)? body', '(bodyweight|body weight)', '(no|without|without any|zero) (equipment|gear|kit)',
    "(don't|haven't) (have|got|own) (any)? (equipment|gear|kit)",
  ],
  'gear none weak': ['(just|only) me', '(nothing|none) (at all)?', "(don't|haven't) (have|got|own) (anything|a thing|any of that|any of those)", 'without anything', 'not a thing'],
  'gear all weak': ['everything', 'all of (it|them|that|those|the above)', 'the (lot|works)', 'full set'],
  'exp new': [
    "(never|haven't ever|not) (really|actually|ever)? (done|lifted|tried|touched|used|trained|exercised|worked)", 'never (really|actually)? been (to|in|inside|near) (a|the)? gym',
    'new to (this|it|strength|lifting|weights|exercise|training|working|the gym|all this|all of this)', '(beginner|newbie|novice|rookie|newcomer)', 'no experience', '(my|a|the)? first time',
    '(start|starting) (from|at) (scratch|zero|nothing)', "haven't (really)? (done|lifted) (any|much|anything|a thing|it before|this before)", "haven't (exercised|trained|worked out) (much|lately|recently)", '(just|only|mostly) (walking|yoga|running|swimming|cardio|cycling|golf)',
  ],
  'exp new weak': [
    '(never|zero|zilch|none|nothing|barely|hardly)', '(hardly|barely) (any|ever|anything)', 'not (much|a lot|any|at all|yet|really|a thing|lately|recently)', 'very little', 'little to none', 'next to nothing', 'almost (none|nothing)',
  ],
  'exp returning': [
    '(get|getting) back (in|into|to) (better|good)? shape',
    'used to', '(years|decades|ages|a while|months|long) ago', '(a|very)? long time ago', 'back in the day', '(back)? when i was (younger|young|in|at|a)', '(in|at) (college|school|high school|the army|the navy|the military|university)',
    '(get|getting|got|come|coming|ease|easing) back (into|to|in) (it|shape|lifting|training|exercise|strength|weights|working|the gym|things)', 'back into it', '(on and off|off and on)', '(rusty|lapsed)', 'out of practice',
    'not (in|for|since) (a|many|some|a few|#)? (years|ages|while|months|decades|long|school|college|then)', "haven't (lifted|done it|done any|done anything|done much|trained|exercised|worked out|been) (in|for|since)",
    "(it's|it has|has) been (a|many|a few|too|a good)? (long time|while|years|ages|months|long|decades)", '(in|from) the past', '(a while|years) back', 'in my (twenties|thirties)', 'in my # s',
  ],
  'exp returning weak': [
    '(stopped|quit)', '(gave|give) (it|that)? up', 'had to stop', '(not|nothing|none) (much)? since', "haven't (trained|exercised|lifted|worked out|done (much|anything|it|any)) since",
    '(some|sometimes|occasionally|dabbled)', '(a|just a) (bit|little|few)', 'a little bit', 'now and (then|again)', 'once in a while', 'here and there', 'a (few|couple of) times', 'from time to time', 'every (so often|now and then|once in a while)',
    'not (very|that|so)? (regularly|often|consistently|consistent|regular)', 'not (every|most) (week|weeks)', '(once|twice|# times|a few times|a couple of times) a (month|year)', '(in|on) phases',
  ],
  'exp regular': ['most weeks', '(regularly|consistently)', 'never (really)? stopped', "(i|i've|we) (still|already|currently) (lift|train|go|exercise|do|work)", 'all my life', 'my whole life', 'been (lifting|training|going|doing it|doing this|at it) for (years|ages|decades|# years|months)'],
  'exp regular weak': ['(regular|often|weekly|loads|plenty|tons)', 'a lot', 'a fair (bit|amount)', 'all the time', 'every week', 'most days', 'quite a (bit|lot)', '(always|still) (have|do)'],
  'x train': ['(lift|lifting|lifted|do|doing|did|use|using) weights', 'weight (training|lifting)', 'strength (training|work|workouts|workout|exercises)', 'chair yoga', 'bench press'],
  'x x': [
    '(get|getting|be|being|feel|stay)? (strong|fit) enough', 'strength (for|to)', '(nursing|care|retirement|old folks) home', 'work life balance', 'balanced diet', 'muscle (pain|pains|ache|aches|spasm|spasms|strain|cramps)',
    '(pulled|tore|torn|strained) (a|my)? muscle', 'never (mind|too)', 'nothing (fancy|special|heavy|much|major|big|serious|crazy|else|wrong|new)', '(falling|fall) (asleep|apart|behind)', '(run|running|walking) (around)? after', '(running|run) (out|late|low|errands)', 'lost weight', 'get up (early|at)',
    '(a|no) (bit|little) (of)? (better|worse)', '(living|play|playing|music) band', 'used to (it|this|that)', '(like|than|as|what) i used to', 'what (it|they) used to', 'in the fall',
  ],
});

const BODY = phraseBook({
  'area knees': ['(knee|kneecap|kneecaps|meniscus|acl|patella)'],
  'area back': ['(lower|upper)? back', '(spine|lumbar)'],
  'sick back': ['(sciatica|lumbago|scoliosis|stenosis|sciatic)', '(slipped|herniated|bulging|bad) (disc|disk|discs|disks)', '(disc|disk|discs|disks)'],
  'area shoulders': ['shoulder', 'rotator cuff'],
  'area hips': ['hip'],
  'area wrists': ['(wrist|wrists|elbow|elbows|hand|hands|finger|fingers|thumb|thumbs|knuckles)'],
  'sick wrists': ['carpal tunnel', '(tennis|golfers|golfer) elbow'],
  'area neck': ['neck'], 'sick neck': ['whiplash'],
  'area ankles': ['(ankle|ankles|foot|feet|heel|heels|toe|toes|achilles)'],
  'sick ankles': ['plantar fasciitis', '(bunion|bunions)'],
  'area balance': ['balance'],
  'sick balance': ['(wobbly|unsteady|dizzy|dizziness|vertigo|lightheaded)', '(light headed|off balance)', 'had (a|a few|some|a couple of|a bad)? (fall|falls)', "(i|i've) (fell|fallen|fell over)"],
  'area other': ['(hamstring|hamstrings|groin|rib|ribs|calf|calves|thigh|thighs|shin|shins|quad|quads|jaw|stomach|tummy|abdomen|pelvis|tailbone|glutes|collarbone|leg|legs|arm|arms|joints|joint|belly|bladder)'],
  'sick other': [
    '(pulled|tore|torn|strained) (a|my)? muscle',
  ],
  // Only "something else" when no part of the body is named with it.
  'vague other': ['(arthritis|arthritic|injury|injuries)', '(something|somewhere) else', '(everything|it all) (hurts|aches)'],
  'x x': [
    'hip (hop|hinge|hinges)', '(other|second|on|by|in) hand', 'hand weights', '(on|to) (my|your|both|two) feet', '# (foot|feet)', '(avoid|prevent|avoiding|without|no) (injury|injuries)', 'injury (free|prevention)', 'balanced diet', 'work life balance',
    'back (to|into|in|when|then|at|up|yard|garden|on|home|again|down|out|from)', '(get|getting|got|come|comes|coming|came|go|going|gone|been|way|strength|fitness|it|her|him|them|bounce|bouncing|years|while|right|straight|call|look|looking|sit|sitting) back',
    '(a|the) hand',
  ],
});

/**
 * Health conditions, pregnancy and the like. Never a sore spot: kept in the person's own words, for them to take up with
 * their own doctor or nurse. The first word says how it is weighed: `once` still counts years later, `now` can be over,
 * `organ` needs a sign of trouble, `quiet` only counts when care is the question. "*" keeps the words as they were said.
 */
const CONDITIONS = phraseBook({
  'once *': [
    'heart (attack|attacks|failure|disease|murmur|transplant|defect|valve|stent|stents)', 'cardiac arrest', '(coronary|valve) (artery|heart)? disease', '(pacemaker|defibrillator|stent|stents|aneurysm|angina|cardiomyopathy|dialysis|mastectomy|leukemia|lymphoma|melanoma)',
    '(stroke|strokes)', '(cancer|cancers)', '(breast|prostate|bowel|colon|lung|skin|ovarian|cervical|bladder|thyroid|blood|bone|kidney|liver|throat|stomach|brain|testicular|pancreatic) cancer', 'cancer treatment',
    '(kidney|liver|lung|bone marrow|stem cell)? transplant', '(kidney|liver|lung) (disease|failure)', '(brain|head|spinal cord|spinal) injury', '(brain|spinal)? (tumor|tumour)', 'pulmonary (embolism|fibrosis|hypertension)',
  ],
  'once heart': ['heart (condition|conditions|problem|problems|trouble|troubles|issue|issues)', 'cardiac (condition|problem|problems|issue|issues|rehab|event)', '(bad|weak|dodgy|dicky) heart'],
  'once heartop': ['(open)? heart (surgery|operation|op)'], 'once bypass': ['(heart|triple|double|quadruple)? bypass (surgery|operation)?'], 'once ministroke': ['mini (stroke|strokes)', 'tia'], 'once clot': ['blood (clot|clots)'], 'once dvt': ['dvt', 'deep vein thrombosis'],
  'once chemo': ['(chemo|chemotherapy)'], 'once radio': ['(radiotherapy|radiation)', 'radiation (therapy|treatment)'], 'once limb': ['(amputee|amputation|amputated)'], 'once prosthetic': ['(prosthetic|prosthesis) (leg|arm|limb|foot|hand)?'],
  'now rhythm': ['irregular (heartbeat|heart beat|heart rhythm)', '(arrhythmia|arrythmia)'], 'now afib': ['(afib|af)', 'a fib', 'atrial fibrillation'],
  'now *': [
    'palpitations', 'low blood pressure', '(raised|high) cholesterol', '(chronic)? bronchitis', '(lung|breathing|respiratory|kidney|liver) (condition|problem|problems|trouble|issue|issues)', 'emphysema', '(kidney stones|gallstones|gallbladder)', '(seizure|seizures)', '(cerebral palsy|muscular dystrophy|spina bifida|motor neurone disease|motor neuron disease)',
    '(concussion|neuropathy|lupus|fibromyalgia|gout|hypermobility|glaucoma|hemophilia|haemophilia|colitis|prolapse|hernia|hernias|stoma|endometriosis|polymyalgia|scleroderma)', '(psoriatic|juvenile) arthritis', 'ankylosing spondylitis', 'autoimmune (disease|condition|disorder)', '(sickle cell|chronic pain)',
    '(brittle bones|low bone density)', '(compression|stress) (fracture|fractures)', '(detached retina|retinal detachment)', '(chronic|long term|serious|terminal) (illness|disease)', 'beta blockers', 'eating disorder', '(chronic fatigue|sleep apnea|sleep apnoea) (syndrome)?',
  ],
  'now highbp': ['(high|raised|elevated) (blood pressure|bp)', 'hypertension', '(blood pressure|bp) (is|was|runs|gets|been|has been)? (a bit|a little|too|very|quite|really|always)? high'], 'now bp': ['(blood pressure|bp) (pills|tablets|medication|medicine|meds|problem|problems|issue|issues)'],
  'now thinners': ['blood thinners', '(warfarin|anticoagulants|anticoagulant)'], 'now diabetes': ['(diabetes|diabetic|insulin)', 'type # (diabetes|diabetic)?', '(borderline|gestational) (diabetes|diabetic)', 'blood sugar'], 'now prediabetes': ['(prediabetes|prediabetic)', 'pre (diabetes|diabetic)'],
  'now pregnancy': ['(pregnant|pregnancy)', 'expecting (a|our|my) (baby|child|first|second|third)', 'expecting twins', "i'm expecting", '(first|second|third) trimester', 'baby bump'], 'now birth': ['(postpartum|postnatal|childbirth)', 'post (natal|partum)', 'gave birth', 'had (a|my|our) baby'],
  'now csection': ['c section', '(caesarean|cesarean|caesarian) (section)?'], 'now bones': ['(osteoporosis|osteoporotic)'], 'now penia': ['osteopenia'], 'now asthma': ['(asthma|asthmatic)'], 'now copd': ['copd'], 'now oxygen': ['on oxygen'],
  'now epilepsy': ['(epilepsy|epileptic)'], 'now parkinsons': ['(parkinson|parkinsons) (disease)?'], 'now ms': ['multiple sclerosis', '(have|got|with|my|had) ms'], 'now dementia': ['(dementia|alzheimer|alzheimers)'], 'now paralysis': ['(paralysis|paralyzed|paralysed)'],
  'now rheumatoid': ['rheumatoid (arthritis)?'], 'now covid': ['long covid'], 'now crohns': ['(crohn|crohns)'], 'now migraines': ['(migraine|migraines)'], 'now ehlers': ['ehlers danlos'], 'now thyroid': ['thyroid (condition|problem|problems|issue|issues|disease)?'],
  'now anemia': ['(anemia|anaemia|anemic|anaemic)'], 'now floor': ['pelvic floor (problem|problems|issue|issues)?'], 'now wheelchair': ['wheelchair'], 'now disability': ['(disability|disabled)'], 'now remission': ['in remission'],
  'now general': ['(medical|health) (condition|conditions|problem|problems|issue|issues)', 'a condition', 'chronic condition'],
  'quiet *': ['(depression|anxiety|ptsd|bipolar|anorexia|bulimia|schizophrenia)'], 'quiet meds': ['(medication|medications|meds)', '(on|take|taking) (tablets|pills)'],
  'organ *': ['(heart|lung|lungs|kidney|kidneys|liver)'], 'organ bp': ['blood pressure', 'bp'],
  'surgery *': ['(surgery|surgeries|operation|operations)', '(an|my|the) op', '(knee|hip|shoulder|joint) (replacement|replacements)'],
  'x x': [
    'heart (rate|health|healthy|set|felt|strong|out)', '(by|of|from|at|to|with all my) heart', '(healthy|strong|stronger|broken|whole|good) heart', "heart isn't (really)? in it", 'the heart of', '(breast|back|butterfly|swim|swimming|golf|tennis|putting|rowing) stroke', 'stroke (of|play|rate)',
    'cancer (charity|research|walk|run|fundraiser)', 'for cancer research', "i'm expecting (to|that|it|you|some|a parcel|results)", '(blood pressure|bp|heart rate) (cuff|monitor)', '(out of|in good|in great|in better|in bad|air) condition', 'heart to heart',
  ],
});
const SAID_AS: Readonly<Record<string, string>> = {
  heart: 'my heart condition', heartop: 'my heart surgery', bypass: 'my heart bypass', ministroke: 'my mini-stroke', clot: 'my blood clot', dvt: 'my DVT', chemo: 'my chemotherapy', radio: 'my radiation treatment', limb: 'my amputation', prosthetic: 'my prosthetic limb',
  rhythm: 'my irregular heartbeat', afib: 'my atrial fibrillation', highbp: 'my high blood pressure', bp: 'my blood pressure', thinners: 'my blood thinners', diabetes: 'my diabetes', prediabetes: 'my prediabetes', pregnancy: 'my pregnancy', birth: 'my recent childbirth', csection: 'my C-section',
  bones: 'my osteoporosis', penia: 'my osteopenia', asthma: 'my asthma', copd: 'my COPD', oxygen: 'my oxygen', epilepsy: 'my epilepsy', parkinsons: 'my Parkinson’s', ms: 'my MS', dementia: 'my dementia', paralysis: 'my paralysis', rheumatoid: 'my rheumatoid arthritis', covid: 'my long COVID',
  crohns: 'my Crohn’s', migraines: 'my migraines', ehlers: 'my Ehlers-Danlos', thyroid: 'my thyroid condition', anemia: 'my anemia', floor: 'my pelvic floor', wheelchair: 'my wheelchair', disability: 'my disability', remission: 'my remission', general: 'my health condition', meds: 'my medication',
};

/* ---------------- shared word lists ---------------- */

const NOT = words("not no don't doesn't didn't isn't aren't wasn't never without can't won't haven't hasn't nor neither hate avoid except excluding minus instead skip drop remove ditch apart besides rather");
const STOP_SCAN = words("i i've i'm i'd i'll we it it's there's just only");
const PEOPLE = words('wife husband partner mom mother dad father son daughter friend sister brother grandson granddaughter grandma grandpa dog neighbor neighbour boss boyfriend girlfriend');
const WANT = words("want wants like love hope hoping need help able goal aim looking keep i'd would so wish");
const TRAIN = words('lift lifting lifted train training trained gym weights workout workouts work working worked exercise exercising exercised strength');
const OTHER_SPORT = words('walk walking walked run running swim swimming cycle cycling bike yoga golf dance dancing hike pilates garden gardening jog jogging');
const GENTLE_STRENGTH = words('yoga pilates chi barre calisthenics');
const HAVE = words("have got own use with i've there's we've has using bought");
const PAIN = words('pain pains ache aches aching achy hurt hurts hurting sore soreness stiff stiffness discomfort');
const RELIEF = words('less without reduce ease easing relieve stop rid fewer manage loosen fix free');
const BAD = words(
  'bad dodgy cranky sore hurt hurts hurting ache aches aching achy pain pains painful stiff stiffness arthritis arthritic trouble problem problems issue issues injury injured injuries replacement replaced '
  + 'surgery operation weak tricky tender torn tore tear sprained sprain strained twisted bum wonky creaky creaks clicks clicking grumbles grumble grumbling grumpy gives playing plays acting careful gentle gently easy '
  + 'protect watch slipped broke broken fracture fractured fused frozen swollen swells inflamed tendonitis tendinitis bursitis sciatica worn shot gone rubbish terrible awful worse worsening shaky poor delicate iffy '
  + 'temperamental twinge twinges twingy niggle niggles niggling niggly throbs bother bothers bothering complains complaining complain moans seizes locks buckles unstable dislocated gammy knackered messed wrecked touchy wobbly funny pulled',
);
const FINE = words('fine good ok okay great alright perfect healthy strong solid excellent normal happy better');
const LIST_WORD = words('and or my the left right lower upper both also plus a bad sore dodgy');

const LEAD: Readonly<Record<SlotId, ReadonlySet<string>>> = {
  goal: words('keep keeping up down with my our the a play playing chase chasing run after lift lifting carry carrying climb climbing get getting be being feel feeling stay staying build building more less better of off from and on pick picking go going'),
  experience: words('i'), days: words('three on'), minutes: words('about around'),
  place: words('at in the my our from a local'), gear: words('some a my pair of two light set couple few'),
  care: words('recent severe mild chronic left right lower upper both bad dodgy sore weak stiff cranky achy creaky tricky old'), age: words("i'm in my early mid late turned"),
};
const TRIM = words('my our the a of and with from on up down i more run after go be');

/* ---------------- listening ---------------- */

type Draft = { -readonly [K in keyof Answers]?: Answers[K] };
type Told = { note?: string; worse?: boolean };
type Ctx = {
  t: Token[]; flat: string; turn: TurnId; current: Answers; hits: Hit[]; body: Hit[]; patch: Draft;
  mark: (slot: SlotId, i: number, j: number) => void; past: ReadonlySet<number>;
  told: Told;
  /** Every condition in the words, whoever has it. */ ill: Hit[]; /** "My doctor says it's fine." */ agreed: boolean | null;
  /** A short answer, to be read in the light of the question. */ whole: boolean;
  /** "None of your business" holds a "none" that is not one. */ pass: boolean;
};

const SAME_AGAIN = /^(yes|yeah|yep|yup|still|same|the same|correct|that's (right|it|fine)|no change|unchanged|keep (it|that|those|them)|leave (it|that|them)|as (it is|they are|before))\b(?!.*\b(but|except|no|not|different|other|change)\b)/;

export function understand(text: string, turn: TurnId, current: Answers): Heard {
  const all = tokenize(text);
  const flatAll = flatten(all);
  const asksWhy = WHY_ASK.test(flatAll) && !WHY_NOT.test(flatAll);
  const urgent = soundsUrgent(all, turn);
  const t = asksWhy ? withoutWhy(all) : all;
  const flat = asksWhy ? flatten(t) : flatAll;
  const patch: Draft = {};
  const marks: { i: number; j: number; slot: SlotId }[] = [];
  const mark = (slot: SlotId, i: number, j: number) => { marks.push({ slot, i, j }); };

  const told: Told = {};
  if (t.length) {
    const ctx: Ctx = { t, flat, turn, current, hits: lookUp(PHRASES, t), body: lookUp(BODY, t), patch, mark, told, past: pastSegments(t), whole: t.length <= 4, pass: PASS.test(flat), ill: lookUp(CONDITIONS, t).filter((h) => h.kind !== 'x'), agreed: agreement(flat) };
    hearHealth(ctx, urgent);
    withoutTheirNumbers(ctx);
    hearGoals(ctx);
    hearPlace(ctx);
    hearGear(ctx);
    hearExperience(ctx);
    hearDays(ctx);
    hearMinutes(ctx);
    hearAge(ctx);
    if (told.note && patch.care?.condition && patch.care.condition !== current.care.condition) told.note = `Thank you for telling me. ${told.note}`;
  }
  const look = hearLook(flat, turn);
  const heardSlots = () => SLOT_ORDER.filter((s) => (s === 'goal' ? 'goals' : s) in patch);
  const answered = heardSlots().some((s) => TURN_SLOTS[turn].includes(s)) || (turn === 'look' && look !== null);
  const skip = !answered && !asksWhy && (PASS.test(flat) || UNSURE.test(flat));
  if (skip) {
    // Passing on these two is an answer of its own, and never the same as "none".
    if (turn === 'age') patch.age = 'private';
    if (turn === 'care' && current.care.state !== 'some') patch.care = { state: 'skipped', areas: [], worsening: null };
  }
  // "Yes", "still that": the coach asked "Still Monday and Friday, or other days?".
  if (!answered && !skip && !asksWhy && SAME_AGAIN.test(flat)) {
    if (turn === 'goal' && current.goals.length) { patch.goals = current.goals; patch.goalWords = current.goalWords; }
    if (turn === 'experience' && current.experience) patch.experience = current.experience;
    if (turn === 'days' && current.days.length) patch.days = current.days;
    if (turn === 'minutes' && current.minutes) patch.minutes = current.minutes;
    if (turn === 'place' && current.place && (current.place === 'gym' || current.gear.length)) patch.place = current.place;
  }
  const slots = heardSlots();
  return { patch, look, skip, urgent, asksWhy, ...told, slots, spans: toSpans(marks.filter((m) => slots.includes(m.slot)), t) };
}

const flatten = (t: readonly Token[]) => t.map((x, i) => (i && x.gap ? (x.gap === 2 ? '. ' : ', ') : i ? ' ' : '') + (x.n !== null ? String(x.n) : x.w)).join('');
const some = (t: readonly Token[], from: number, to: number, set: ReadonlySet<string>) => {
  for (let k = Math.max(0, from); k < Math.min(t.length, to); k += 1) if (set.has(t[k].w)) return true;
  return false;
};
const joinWords = (t: readonly Token[], from: number, to: number) => t.slice(from, to).map((x) => x.w).join(' ');
const segStart = (t: readonly Token[], i: number) => { let k = i; while (k > 0 && t[k - 1].seg === t[i].seg) k -= 1; return k; };
const segEnd = (t: readonly Token[], i: number) => { let k = i; while (k < t.length && t[k].seg === t[i].seg) k += 1; return k; };
const inSeg = (t: readonly Token[], i: number, set: ReadonlySet<string>) => some(t, segStart(t, i), segEnd(t, i), set);

/** Clauses about how things used to be: they say something about experience, and nothing about the plan. */
function pastSegments(t: readonly Token[]): ReadonlySet<number> {
  const past = new Set<number>();
  t.forEach((x, i) => {
    const next = t[i + 1]?.w;
    if ((x.w === 'used' && next === 'to') || x.w === 'ago' || (x.w === 'when' && next === 'i' && t[i + 2]?.w === 'was')) past.add(x.seg);
  });
  return past;
}

/** Neutral words that look like a "no" but are not one. */
const notReallyNo = (t: readonly Token[], k: number) => {
  const w = t[k].w, next = t[k + 1]?.w ?? '';
  if (w === 'not') return /^(sure|only|just|certain)$/.test(next);
  if (w === "don't") return /^(mind|know|care)$/.test(next);
  if (w === 'no') return (t[k + 1]?.gap ?? 0) > 0 || /^(idea|worries|more|longer|my)$/.test(next);
  if (w === 'rather') return next !== 'than';
  if (w === 'instead') return next !== 'of';
  return false;
};

/** Is the word at `i` inside a "no / not / don't have / except" that has not ended yet? */
function negated(t: readonly Token[], i: number, denials: ReadonlySet<string> = NOT): boolean {
  for (let k = i - 1; k >= 0 && t[k].seg === t[i].seg; k -= 1) {
    if (denials.has(t[k].w) && !notReallyNo(t, k)) return true;
    if (STOP_SCAN.has(t[k].w)) return false;
  }
  return false;
}

const FIRM_FIX = words('actually scratch make instead prefer rather change');
const SOFT_FIX = words('no sorry wait mean oops correction');
/** Did the person correct themselves between these two words? */
function corrected(t: readonly Token[], from: number, to: number): 'all' | 'last' | null {
  let soft = false;
  for (let k = from; k < to; k += 1) {
    if (FIRM_FIX.has(t[k].w) && !(t[k].w === 'instead' && t[k + 1]?.w === 'of')) return 'all';
    if (SOFT_FIX.has(t[k].w)) soft = true;
  }
  return soft ? 'last' : null;
}

/** For topics with one answer: the first thing said, unless a later one corrects it. */
function settle<T>(t: readonly Token[], found: readonly { i: number; j: number; value: T }[]): { i: number; j: number; value: T } | null {
  let chosen = found[0] ?? null;
  for (let k = 1; k < found.length; k += 1) if (corrected(t, found[k - 1].j, found[k].i)) chosen = found[k];
  return chosen;
}

/* ---------------- goals ---------------- */

const ADDS = words('also and plus too add well another');
const ALSO_AFTER = words('too well');
const DISLIKE = words("not don't no never without rather instead hate dislike");
const HELPS = words('help helps helping easier');
const MESSENGER = words('says said say told gave bought has have wants thinks think keeps');

/** The goal nearest to an ordinary reason, and how it reads after "I want strength for …". Their aim, never our promise. */
const OWN: Readonly<Record<string, readonly [Goal, string]>> = {
  socks: ['daily', 'putting on my own socks'], laces: ['daily', 'tying my own shoes'], weight: ['stronger', 'losing weight'], fit: ['stronger', 'getting fit'], shape: ['stronger', 'getting in shape'], reshape: ['stronger', 'getting back in shape'], energy: ['stronger', 'having more energy'], sleep: ['stronger', 'sleeping better'],
  feel: ['stronger', 'feeling better'], fivek: ['stronger', 'running a 5k'], marathon: ['stronger', 'running a marathon'], run: ['stronger', 'running'], golf: ['stronger', 'playing golf'], tennis: ['stronger', 'playing tennis'],
  pickleball: ['stronger', 'playing pickleball'], sport: ['stronger', 'playing sports'], swim: ['stronger', 'swimming'], cycle: ['stronger', 'cycling'], hike: ['stronger', 'hiking'], ski: ['stronger', 'skiing'], dance: ['stronger', 'dancing'],
  garden: ['daily', 'gardening'], travel: ['daily', 'travel'], doctor: ['stronger', 'following my doctor’s advice'], walkdog: ['daily', 'walking the dog'], dog: ['daily', 'playing with the dog'], bones: ['stronger', 'my bone health'],
  health: ['stronger', 'staying healthy'], posture: ['stronger', 'better posture'], confident: ['stronger', 'feeling more confident'], stress: ['stronger', 'feeling less stressed'], exercise: ['stronger', 'getting more exercise'],
  moving: ['daily', 'moving more'], older: ['stronger', 'growing older well'], longer: ['stronger', 'living longer'], mind: ['stronger', 'my mental health'], looks: ['muscle', 'looking good'], pushups: ['stronger', 'doing push-ups'], carer: ['daily', 'being a caregiver'],
};
/** Things somebody can say they don't want. "I don't sleep well" is the opposite: a reason. */
const PURSUITS = words('weight fivek marathon run golf tennis pickleball sport swim cycle hike ski dance garden travel looks pushups walkdog longer');
const CANNOT = words("can't cannot couldn't");
const PLAIN_GOAL: Readonly<Record<Goal, string>> = {
  family: 'keeping up with my family', daily: 'everyday things', steady: 'staying steady on my feet', stronger: 'feeling strong', muscle: 'building muscle', sore: 'moving with less pain',
};
type Wording = readonly (readonly [RegExp, string])[];
const WITH_THEM: Wording = [[/\bplay/, 'playing with'], [/\b(chas|run)/, 'running around after'], [/\bpick/, 'picking up'], [/\blift/, 'lifting'], [/\bcarry/, 'carrying']];
const WORDING: Readonly<Record<Goal, Wording>> = {
  family: [], stronger: [[/back$/, 'getting back to how I was']], muscle: [[/ton(e|ing)/, 'toning up'], [/arms|biceps/, 'bigger arms']], steady: [[/balance/, 'better balance'], [/fall|trip|stumbl/, 'not falling']], sore: [],
  daily: [
    [/stair/, 'climbing the stairs'], [/grocer/, 'carrying the groceries'], [/shopping/, 'carrying the shopping'], [/bags/, 'carrying bags'], [/luggage|suitcase/, 'lifting my suitcase'], [/housework|chores|house/, 'jobs around the house'], [/jars/, 'opening jars'],
    [/floor|ground|get.* down/, 'getting up off the floor'], [/chair|sofa|couch|seat/, 'getting out of a chair'], [/\bbed\b/, 'getting out of bed'], [/\bbath\b/, 'getting in and out of the bath'], [/\bcar\b/, 'getting in and out of the car'], [/independen/, 'staying independent'],
    [/on my own/, 'living on my own'], [/own home/, 'staying in my own home'], [/after myself/, 'looking after myself'], [/mobil/, 'staying mobile'], [/active/, 'staying active'], [/moving/, 'keeping on the move'], [/up$/, 'getting up easily'],
  ],
};
const pick = (table: Wording, text: string) => table.find(([p]) => p.test(text))?.[1] ?? null;

/** How a goal was put, or null when it says no more than the button does. */
function goalPhrase(t: readonly Token[], id: Goal, i: number, j: number): string | null {
  const text = joinWords(t, i, j);
  if (id !== 'family') return pick(WORDING[id], text);
  const who = text.replace(/^keep(ing)? up with (my|our) /, '');
  const phrase = `${pick(WITH_THEM, joinWords(t, Math.max(segStart(t, i), i - 5), i)) ?? 'keeping up with'} my ${who}`;
  return phrase === PLAIN_GOAL.family ? null : phrase;
}

// Things people want to be able to do. "I'd like to kneel in church" becomes "kneeling in church".
const EVERYDAY = words('kneel reach bend squat stand walk climb clean cook drive open push pull bathe dress paint build fix sew vacuum drag');
const ACTIVE = words('ride sail fish bowl camp row paddle surf skate box throw catch jump kick sing play do lift fight work train wrestle compete coach');
const NEEDS_MORE = words('do work play fix build open lift drag push pull');
const ENDS = words('without because and but so again better like when while if with for more than easily well');
const UNFINISHED = words('my the a an our some to in on at of up with and this that');
const STEMS: readonly string[] = [...EVERYDAY, ...ACTIVE];
const gerund = (w: string) => (/[^e]e$/.test(w) ? `${w.slice(0, -1)}ing` : `${w}ing`);
function activity(t: readonly Token[]): { goal: Goal; words: string; i: number; j: number } | null {
  for (let i = 0; i < t.length; i += 1) {
    // "Fishing" and "to fish" are the same wish.
    const w = /ing$/.test(t[i].w) ? STEMS.find((x) => gerund(x) === t[i].w) ?? t[i].w : t[i].w;
    if (!(EVERYDAY.has(w) || ACTIVE.has(w)) || !(i === 0 || /^(to|can|and|able|just)$/.test(t[i - 1].w)) || t[i - 2]?.w === 'used' || negated(t, i, DISLIKE)) continue;
    let j = i + 1;
    while (j < t.length && j < i + 5 && t[j].gap === 0 && !ENDS.has(t[j].w)) j += 1;
    // Still being said: "lift my…"
    while (j > i + 1 && (UNFINISHED.has(t[j - 1].w) || t[j - 1].n !== null)) j -= 1;
    if (j === i + 1 && NEEDS_MORE.has(w)) continue;
    return { goal: EVERYDAY.has(w) ? 'daily' : 'stronger', words: [gerund(w), ...t.slice(i + 1, j).map((x) => x.w)].join(' ').replace(/'/g, '’'), i, j };
  }
  return null;
}

const lettersOnly = (x: string) => x.toLowerCase().replace(/[^a-z ]/g, '');
const ON_BUTTONS: ReadonlySet<string> = new Set(GOALS.flatMap((g) => [lettersOnly(g.say), lettersOnly(g.phrase)]));

function hearGoals({ t, flat, turn, current, hits, patch, mark, past, told, agreed }: Ctx): void {
  const mine = turn === 'goal';
  const found: { id: Goal; i: number; j: number; weak: boolean; words: string | null }[] = [];
  for (const h of hits) {
    if (h.kind !== 'goal' && h.kind !== 'own') continue;
    const own = h.kind === 'own' ? OWN[h.id] : null;
    const id = own ? own[0] : (h.id as Goal);
    if ((h.kind === 'goal' ? /^(muscle|stronger|family)$/.test(id) : PURSUITS.has(h.id)) && (negated(t, h.i, DISLIKE) || some(t, h.i - 1, h.i, CANNOT))) continue;
    if (!mine && (h.weak || past.has(t[h.i].seg) || !inSeg(t, h.i, WANT) || inSeg(t, h.i, BAD) || h.id === 'doctor' || h.id === 'dog')) continue;
    // "My son says…", "the kids gave me dumbbells": family is the messenger, not the reason.
    if (id === 'family' && some(t, h.j, h.j + 2, MESSENGER)) continue;
    // "My daughter's wedding" is an occasion, not somebody to keep up with.
    if (id === 'family' && t[h.j]?.gap === 0 && t[h.j - 1].end - t[h.j - 1].start === t[h.j - 1].w.length + 2 && !/^(the|my|a|why)$/.test(t[h.j].w)) continue;
    // A shaky balance is something to be careful with; wanting a better one is a goal.
    if (id === 'steady' && turn === 'care') continue;
    if (h.id === 'doctor' && agreed !== null) continue;
    let said = own ? own[1] : goalPhrase(t, id, h.i, h.j);
    if (h.id === 'carer') { const who = t.slice(h.i).find((x) => /^(husband|wife|partner|mom|mother|dad|father|parents)$/.test(x.w)); if (who) said = `looking after my ${who.w}`; }
    if (h.id === 'fivek') { const k = t.slice(h.i, h.j).find((x) => x.n !== null)?.n; if (k) said = `running a ${k}k`; }
    if (h.id === 'doctor') said = `following my ${t[h.i].w === 'gp' ? 'GP' : t[h.i].w}’s advice`;
    found.push({ id, i: h.i, j: h.j, weak: h.weak, words: said });
  }
  // "Less pain", "without my knees hurting", "so my back stops aching".
  t.forEach((x, i) => {
    if (!PAIN.has(x.w) || (!mine && !inSeg(t, i, WANT))) return;
    const s = segStart(t, i), e = segEnd(t, i);
    const relief = some(t, s, e, RELIEF) || (x.w === 'pain' && t[i + 1]?.w === 'free') || /\bno more\b/.test(joinWords(t, s, i)) || (mine && some(t, s, i, HELPS))
      || (t[s].w === 'so' && some(t, s, i, NOT)) || (mine && x.w === 'aches' && t[i + 1]?.w === 'and' && t[i + 2]?.w === 'pains');
    const said = /^stiff/.test(x.w) ? 'feeling less stiff' : x.w === 'aches' ? 'fewer aches' : x.w === 'pain' && t[i - 1]?.w === 'back' ? 'less back pain' : null;
    if (relief) found.push({ id: 'sore', i, j: i + 1, weak: false, words: said });
  });
  const firm = found.filter((f) => !f.weak);
  let kept = (firm.length ? firm : found).sort((a, b) => a.i - b.i);
  if (mine && !firm.length) {
    const act = activity(t);
    if (act) kept = [{ id: act.goal, i: act.i, j: act.j, weak: false, words: act.words }];
  }
  if (!kept.length) return;
  const all = [...new Set(kept.map((f) => f.id))], goals = all.slice(0, MAX_GOALS);
  if (all.length > MAX_GOALS) told.note = 'Thank you. I’ll start with the first three.';
  const adds = (!mine || some(t, 0, 1, ADDS) || some(t, kept[0].j, t.length, ALSO_AFTER)) && current.goals.length > 0;
  const before = adds ? current.goals.filter((g) => !goals.includes(g)).slice(0, MAX_GOALS - goals.length) : [];
  patch.goals = [...before, ...goals];
  // Keep how they put it, unless it is exactly what a button says.
  const own = goals.map((g) => [...new Set(kept.filter((f) => f.id === g).map((f) => f.words).filter((x): x is string => x !== null))].slice(0, 2));
  const theirs = !ON_BUTTONS.has(lettersOnly(flat)) && own.some((o) => o.length > 0);
  const earlier = before.length ? [current.goalWords ?? list(before.map((g) => PLAIN_GOAL[g]))] : [];
  patch.goalWords = theirs || (before.length > 0 && current.goalWords) ? list([...earlier, ...goals.flatMap((g, k) => (own[k].length ? own[k] : [PLAIN_GOAL[g]]))]) : null;
  for (const f of kept) if (goals.includes(f.id)) mark('goal', f.i, f.j);
}

/* ---------------- place and gear ---------------- */

const PREP = words('at in from to');
const HOMEWARD = words('get go walk come way going coming getting walking carry carrying bring drive driving back');
const ONLY = words('just only instead');

function hearPlace({ t, turn, hits, patch, mark, past, told }: Ctx): void {
  const mine = turn === 'place';
  const found: { i: number; j: number; value: Place }[] = [];
  for (const h of hits) {
    if (h.kind !== 'place') continue;
    const { seg, w } = t[h.i];
    if (past.has(seg) || negated(t, h.i)) continue;
    if (w === 'home' && HOMEWARD.has(t[h.i - 1]?.w ?? '')) continue;
    if (!mine) {
      const placed = some(t, h.i - 2, h.i, PREP) || h.id === 'gym' || w === 'outdoors' || t[h.i + 1]?.w === 'gym';
      const doing = hits.some((g) => (g.kind === 'gear' || (g.kind === 'x' && g.id === 'train')) && t[g.i].seg === seg) || inSeg(t, h.i, TRAIN);
      const aboutGoal = hits.some((g) => g.kind === 'goal' && t[g.i].seg === seg);
      if (!placed || (aboutGoal && !doing) || (h.id === 'outdoors' && !doing && w !== 'outdoors') || (inSeg(t, h.i, BAD) && !doing)) continue;
    }
    found.push({ i: h.i, j: h.j, value: h.id as Place });
  }
  const chosen = settle(t, found);
  if (!chosen) return;
  patch.place = chosen.value;
  mark('place', chosen.i, chosen.j);
  if (/^(hotel|motel|airbnb)/.test(t[chosen.i].w) && chosen.value === 'home') told.note = 'I’ll plan it as I would for home.';
}

function hearGear({ t, flat, turn, current, hits, patch, mark, past, whole, pass }: Ctx): void {
  const mine = turn === 'place';
  const place = patch.place ?? current.place;
  const yes: Hit[] = [];
  const no = new Set<Gear>();
  let nothing: Hit | null = null, lot: Hit | null = null;
  for (const h of hits) {
    const activity = h.kind === 'x' && h.id === 'train' && t[h.j - 1].w === 'weights';
    if (h.kind !== 'gear' && !(activity && mine)) continue;
    if (past.has(t[h.i].seg)) continue;
    const id = activity ? 'dumbbells' : h.id;
    if (id === 'none') { if ((mine || !h.weak) && !pass) nothing = h; continue; }
    if (id === 'all') { if (mine) lot = h; continue; }
    if (id === 'band' && !mine && !inSeg(t, h.i, HAVE)) continue;
    const gear = (id === 'band' ? 'bands' : id) as Gear;
    if (negated(t, h.i)) { no.add(gear); continue; }
    if (!mine && (gear === 'chair' || gear === 'bench') && !inSeg(t, h.i, HAVE)) continue;
    // "Weights, no, bands"
    const prev = yes[yes.length - 1];
    if (prev && corrected(t, prev.j, h.i) === 'last' && !some(t, prev.j, h.i, ADDS)) yes.pop();
    yes.push({ ...h, id: gear });
  }
  // A plain "no" to "anything there to lift?"
  if (!nothing && mine && whole && !yes.length && !no.size && !patch.place && current.place !== null && !current.gear.length && /^no\b/.test(flat) && !UNSURE.test(flat) && !pass) {
    nothing = { kind: 'gear', id: 'none', weak: true, i: 0, j: 1 };
  }
  const kept = current.gear.filter((g) => g !== 'none' && !no.has(g));
  if (yes.length) {
    const said = [...new Set(yes.map((h) => h.id as Gear))].filter((g) => !no.has(g));
    const only = some(t, segStart(t, yes[0].i), yes[0].i, ONLY);
    patch.gear = only ? said : [...kept, ...said.filter((g) => !kept.includes(g))];
    for (const h of yes) if (said.includes(h.id as Gear)) mark('gear', h.i, h.j);
  } else if (lot && place && place !== 'gym') {
    patch.gear = GEAR.map((g) => g.id).filter((g) => g !== 'none' && !no.has(g));
    mark('gear', lot.i, lot.j);
  } else if (nothing && place !== 'gym') {
    patch.gear = ['none'];
    mark('gear', nothing.i, nothing.j);
  } else if (no.size && current.gear.some((g) => no.has(g))) {
    patch.gear = kept;
    for (const h of hits) if (h.kind === 'gear' && no.has(h.id as Gear)) mark('gear', h.i, h.j);
  }
}

/* ---------------- experience ---------------- */

function hearExperience({ t, flat, turn, hits, patch, mark, whole, body, pass, ill, told }: Ctx): void {
  const mine = turn === 'experience';
  const found: { i: number; j: number; value: Experience; firm: boolean }[] = [];
  const hurtIn = (seg: number) => [...body, ...ill].some((b) => b.kind !== 'x' && t[b.i].seg === seg);
  for (const h of hits) {
    if (h.kind !== 'exp' || (h.weak && (!mine || pass))) continue;
    const { seg } = t[h.i];
    // "I hurt my back years ago" is about the back; "getting back to it after my knee" is about training.
    if (hurtIn(seg) && (h.weak || !/\bback (into|to|in)\b|\bnew to\b|\bbeginner\b|^never\b|^(stopped|quit|gave|give|had to stop)\b|\bsince$/.test(joinWords(t, h.i, h.j)))) continue;
    const training = inSeg(t, h.i, TRAIN) || hits.some((g) => g.kind === 'x' && g.id === 'train' && t[g.i].seg === seg);
    if (!mine) {
      // Away from its own question, "used to" and "never done" only count when they are about training.
      const plain = /^(new to|beginner|newbie|novice|rookie|no experience|back into|get back|getting back|coming back|come back)/.test(joinWords(t, h.i, h.j));
      if (!training && !plain) continue;
    } else if (h.id === 'regular' && !training && inSeg(t, h.i, OTHER_SPORT)) continue;
    const next = t[h.j];
    if (h.weak && h.id === 'returning' && next && next.gap === 0 && (BAD.has(next.w) || FINE.has(next.w))) continue;
    found.push({ i: h.i, j: h.j, value: h.id as Experience, firm: !h.weak });
  }
  // "I go twice a week": a habit that is already there, so experience and not a wish for the days.
  for (const c of counts(t)) {
    if (c.per === 'week' && describesHabit(t, c.i, mine)) found.push({ i: c.i, j: c.j, value: 'regular', firm: true });
  }
  // "I go to the gym on Mondays and Thursdays"
  if (mine && !found.length) t.forEach((x, i) => { if (DAY_NAME.has(x.w) && x.w.length > 4 && !found.length && inSeg(t, i, TRAIN) && some(t, segStart(t, i), i, SELF) && describesHabit(t, i, true)) found.push({ i, j: i + 1, value: 'regular', firm: true }); });
  // Another activity is a habit too, though not strength work. Said aloud, so nothing is assumed in silence.
  if (mine && !found.length) {
    const i = t.findIndex((x, k) => (OTHER_SPORT.has(x.w) || GENTLE_STRENGTH.has(x.w)) && !negated(t, k) && !someoneElse(t, k));
    if (i >= 0 && !inSeg(t, i, TRAIN)) {
      const gentle = GENTLE_STRENGTH.has(t[i].w);
      found.push({ i, j: i + 1, value: gentle ? 'returning' : 'new', firm: false });
      told.note = gentle ? 'I’ll count that as some, on and off.' : 'I’ll put hardly any strength work. You can change it.';
    }
  }
  if (mine && !found.length && whole && /^no\b/.test(flat) && !UNSURE.test(flat) && !pass) found.push({ i: 0, j: 1, value: 'new', firm: false });
  if (!found.length) return;
  found.sort((a, b) => a.i - b.i);
  let from = 0;
  for (let k = 1; k < found.length; k += 1) if (corrected(t, found[k - 1].j, found[k].i)) from = k;
  const live = found.slice(from);
  // Anyone who used to train is coming back to it, whatever they do or do not do today.
  const chosen = live.find((f) => f.value === 'returning' && f.firm) ?? live.find((f) => f.firm) ?? live.find((f) => f.value === 'returning') ?? live[0];
  patch.experience = chosen.value;
  mark('experience', chosen.i, chosen.j);
}

const WISH = words("could can want like maybe would i'd i'll will hope manage let's try aim");
const HABIT = words('go lift train exercise work do going lifting training doing been already currently usually gym');
const SELF = words("i i've we already currently");
function describesHabit(t: readonly Token[], i: number, mine: boolean): boolean {
  const s = segStart(t, i);
  if (some(t, s, i, WISH) || inSeg(t, i, OTHER_SPORT) || pastSegments(t).has(t[i].seg)) return false;
  return mine || (some(t, s, i, HABIT) && some(t, s, i, SELF));
}

/* ---------------- days ---------------- */

const DAY_NAME = new Map<string, DayKey>();
const LONG_DAY: Readonly<Record<DayKey, string>> = { mon: 'monday', tue: 'tuesday', wed: 'wednesday', thu: 'thursday', fri: 'friday', sat: 'saturday', sun: 'sunday' };
for (const d of DAY_KEYS) for (const w of [d, LONG_DAY[d], `${LONG_DAY[d]}s`]) DAY_NAME.set(w, d);
for (const [w, d] of [['tues', 'tue'], ['weds', 'wed'], ['thur', 'thu'], ['thurs', 'thu'], ['mons', 'mon'], ['fris', 'fri']] as const) DAY_NAME.set(w, d);
const DAY_UNIT = words('day days morning mornings evening evenings afternoon afternoons night nights time times session sessions workout workouts x');
const COUNT_WORD = new Map([['once', 1], ['twice', 2], ['thrice', 3]]);

type Count = { i: number; j: number; n: number; /** The top of a range. */ to?: number; per: 'week' | 'other' | null; unit: string };
/** "three mornings a week", "2 or 3 times", "twice a week", "a couple of days". The smaller number of a range. */
function counts(t: readonly Token[]): Count[] {
  const out: Count[] = [];
  for (let i = 0; i < t.length; i += 1) {
    let n = COUNT_WORD.get(t[i].w) ?? null, k = i + 1, unit = 'times';
    let to: number | undefined;
    if (n) { if (/^(or|to)$/.test(t[k]?.w ?? '') && COUNT_WORD.has(t[k + 1]?.w ?? '')) { to = COUNT_WORD.get(t[k + 1].w); k += 2; } } else {
      const own = t[i].n;
      if (own !== null && own >= 1 && own <= 7) n = own;
      else if (t[i].w === 'couple' || (t[i].w === 'few' && t[i - 1]?.w === 'a')) { n = t[i].w === 'couple' ? 2 : 3; if (t[k]?.w === 'of') k += 1; }
      if (!n) continue;
      if (/^(or|to|and|maybe)$/.test(t[k]?.w ?? '') || t[k]?.hyphen) { const step = t[k].n === null ? k + 1 : k; if ((t[step]?.n ?? 0) > 0 && t[step].gap === 0) { to = t[step].n ?? undefined; k = step + 1; } }
      if (/^(good|short|full|solid|separate|different|weekday)$/.test(t[k]?.w ?? '')) k += 1;
      if (!t[k] || t[k].gap > 0 || !DAY_UNIT.has(t[k].w)) continue;
      unit = t[k].w; k += 1;
    }
    let per: Count['per'] = null;
    if (/^(a|per|each|every)$/.test(t[k]?.w ?? '') && t[k + 1]) {
      const span = t[k + 1].w;
      if (span === 'week' || span === 'wk') { per = 'week'; k += 2; } else if (/^(month|year|day|night|fortnight)$/.test(span)) per = 'other';
    } else if (t[k]?.w === 'weekly') { per = 'week'; k += 1; }
    if (/^(ago|old|later|away|straight|off)$/.test(t[k]?.w ?? '')) per = 'other';
    out.push({ i, j: k, n, to, per, unit });
    i = k - 1;
  }
  return out;
}

/** The kindest spread for a number of days, around days already chosen and days that will not work. */
function spread(count: number, keep: readonly DayKey[], avoid: ReadonlySet<DayKey>): DayKey[] {
  if (count >= 7 - avoid.size) return DAY_KEYS.filter((d) => !avoid.has(d));
  if (!keep.length && !avoid.size) {
    if (count === 2 || count === 3 || count === 4) return suggestDays(count);
    if (count === 5) return DAY_KEYS.slice(0, 5);
  }
  let best: DayKey[] = [...keep], top = -Infinity;
  for (let bits = 1; bits < 128; bits += 1) {
    const days = DAY_KEYS.filter((_, d) => bits & (1 << d));
    if (days.length !== count || days.some((d) => avoid.has(d)) || keep.some((d) => !days.includes(d))) continue;
    const at = days.map((d) => DAY_KEYS.indexOf(d));
    const rest = Math.min(...at.map((d, k) => (k + 1 < at.length ? at[k + 1] : at[0] + 7) - d));
    const score = rest * 100 - (days.includes('sun') ? 8 : 0) - (days.includes('sat') ? 3 : 0) - at[0];
    if (score > top) { top = score; best = days; }
  }
  return best;
}

const BUSY = words('babysit babysitting busy church physio bowling bingo choir appointment appointments booked volunteer volunteering working');
const NO_DAY = words('good work great possible free option ideal easy suit best happening');
const LEFT_OUT = words("can't don't won't except");
const ANY_DAY = /\b(any (other )?days?( at all)?|whenever|you (choose|pick|decide)|up to you|(don't|do not) mind|surprise me|i'm (pretty |very |quite )?flexible|doesn't matter|no preference|anything (?=but|except)|whatever (suits|works|you)( \w+)?|what (do|would) you (think|suggest|recommend))\b/;
const TO = /^(to|through|thru|till|until)$/;
const SWAP = /^(swap|move|switch|change)$/;

type FoundDays = { i: number; j: number; days: readonly DayKey[]; set: boolean };

function dayWords(t: readonly Token[], mine: boolean): FoundDays[] {
  const found: FoundDays[] = [];
  const names = t.filter((x) => DAY_NAME.has(x.w)).length;
  const at = (k: number) => t[k]?.w ?? '';
  const add = (i: number, j: number, days: readonly DayKey[], set = true) => { found.push({ i, j, days, set }); return j - 1; };
  for (let i = 0; i < t.length; i += 1) {
    const w = t[i].w, before = at(i - 1);
    const day = DAY_NAME.get(w);
    if (day) {
      if (!mine && w.length < 5 && names < 2) continue; // "sat", "sun" and "wed" are ordinary words too
      if ((w === 'sun' && before === 'the') || (w === 'sat' && !mine && /^(i|we|just)$/.test(before))) continue;
      if (/^(start|starting|from|since|next|last|until)$/.test(before === 'on' || before === 'this' ? at(i - 2) : before) && !TO.test(at(i + 1))) continue;
      const dash = t[i + 1]?.hyphen === true && names === 2;
      const end = dash ? DAY_NAME.get(at(i + 1)) : TO.test(at(i + 1)) ? DAY_NAME.get(at(i + 2)) : undefined;
      if (end && !SWAP.test(before)) {
        const days: DayKey[] = [day];
        for (let k = DAY_KEYS.indexOf(day); DAY_KEYS[k] !== end;) { k = (k + 1) % 7; days.push(DAY_KEYS[k]); }
        i = add(i, i + (dash ? 2 : 3), days);
      } else add(i, i + 1, [day], false);
      continue;
    }
    if (w === 'weekday' || w === 'weekdays') { add(i, i + 1, DAY_KEYS.slice(0, 5)); continue; }
    if (w === 'weekend' || w === 'weekends') { add(i, i + 1, ['sat', 'sun']); continue; }
    if (w === 'alternate' && /^days?$/.test(at(i + 1))) { i = add(i, i + 2, suggestDays(3)); continue; }
    if (w === 'every' && /^(other|second)$/.test(at(i + 1)) && at(i + 2) === 'day') { if (mine || !describesHabit(t, i, false)) i = add(i, i + 3, suggestDays(3)); continue; }
    if (!mine) continue;
    if ((w === 'every' || w === 'each') && /^(day|single|morning|evening)$/.test(at(i + 1)) && !/^(life|things|stuff|tasks|jobs|living|activities)$/.test(at(i + 2))) i = add(i, i + (at(i + 1) === 'single' && at(i + 2) === 'day' ? 3 : 2), DAY_KEYS);
    else if (w === 'daily' || w === 'everyday') add(i, i + 1, DAY_KEYS);
    else if (w === 'mwf') add(i, i + 1, suggestDays(3));
  }
  return found;
}

function hearDays({ t, flat, turn, current, patch, mark, past, whole, told, ill }: Ctx): void {
  const mine = turn === 'days';
  const found = dayWords(t, mine);
  let live: FoundDays[] = [];
  const no = new Set<DayKey>();
  let carried = false; // "can't do Mondays, Tuesdays or Fridays" keeps its "can't" across the commas
  found.forEach((f, k) => {
    const { seg } = t[f.i], prev = found[k - 1], just = t[f.i - 1]?.w ?? '';
    // "I have chemo on Tuesdays" keeps Tuesday for that.
    const busy = inSeg(t, f.i, BUSY) || ill.some((h) => t[h.i].seg === seg && h.j <= f.i && f.i - h.j < 3) || /\blook(ing)? after\b/.test(joinWords(t, segStart(t, f.i), segEnd(t, f.i)));
    if (!mine && (past.has(seg) || busy || describesHabit(t, f.i, false) || inSeg(t, f.i, BAD) || inSeg(t, f.i, OTHER_SPORT))) return;
    const chained = !!prev && t.slice(prev.j, f.i).every((x) => LIST_WORD.has(x.w) || x.w === 'on');
    // "Monday no Tuesday" is a slip of the tongue; after a list, "Tuesday Thursday no Friday" leaves Friday out.
    const bareNo = !!prev && just === 'no' && t[f.i].gap === 0, leftOut = bareNo && live.length > 1;
    const plainNo = bareNo && !leftOut && !t[f.i].w.endsWith('days');
    const fix = prev && !chained && !leftOut ? corrected(t, prev.j, f.i) : null;
    const lead = `${joinWords(t, segStart(t, f.i), f.i)} `;
    const free = /\b(don't work|off|free)( on)? $/.test(lead); // "I don't work Fridays"
    const atWork = /\bi work (?!out)/.test(lead);
    let off = !free && ((!plainNo && negated(t, f.i)) || atWork || busy || (just === 'but' && (prev?.set === true || /^(day|days|anything|whenever|time)$/.test(t[f.i - 2]?.w ?? ''))) || (chained && carried));
    if (SWAP.test(just) || afterwards(t, f.j, found[k + 1]?.i ?? t.length)) off = true;
    carried = off && (carried || some(t, segStart(t, f.i), f.i, LEFT_OUT) || t[f.j]?.w === 'or');
    if (off) {
      if (leftOut) told.note = `I’ve left ${capital(LONG_DAY[f.days[0]])} out.`;
      f.days.forEach((d) => no.add(d));
      live = live.map((l) => ({ ...l, days: l.days.filter((d) => !f.days.includes(d)) })).filter((l) => l.days.length);
      return;
    }
    if (fix === 'all') live = [];
    else if (fix === 'last' || plainNo) live = chainLength(t, found, k) >= 2 ? [] : live.slice(0, -1);
    f.days.forEach((d) => no.delete(d));
    live.push(f);
  });

  const picked = dayCount(t, turn, current, past, whole, live.length > 0);
  const anyDay = mine && ANY_DAY.test(flat);
  const said = DAY_KEYS.filter((d) => live.some((l) => l.days.includes(d)));
  let days: DayKey[] | null = null;
  if (said.length) {
    const last = live[live.length - 1];
    const adds = current.days.length > 0 && (some(t, segStart(t, live[0].i), live[0].i, ADDS) || some(t, last.j, last.j + 2, ALSO_AFTER));
    if (picked && picked.n < said.length && live.some((l) => l.set)) days = spread(picked.n, [], new Set(DAY_KEYS.filter((d) => !said.includes(d))));
    else if (picked && picked.n > said.length) days = spread(picked.n, said, no);
    else days = adds || current.days.some((d) => no.has(d)) ? DAY_KEYS.filter((d) => (current.days.includes(d) && !no.has(d)) || said.includes(d)) : said;
    for (const l of live) mark('days', l.i, l.j);
  } else if (picked) days = spread(picked.n, [], no);
  else if (anyDay) days = spread(3, [], no);
  else if (current.days.some((d) => no.has(d))) {
    days = current.days.filter((d) => !no.has(d));
    for (const f of found) mark('days', f.i, f.j);
  }
  if (!days) return;
  if (picked) mark('days', picked.i, picked.j);
  if (picked?.to && picked.to > picked.n && picked.to < 8 && !said.length) told.note = `${capital(UNITS[picked.n])} or ${UNITS[picked.to]} days. I’ll start with ${UNITS[picked.n]}.`;
  if (anyDay && !said.length && !picked) markPhrase(t, ANY_DAY, flat, (i, j) => mark('days', i, j));
  patch.days = days;
}

const capital = (x: string) => `${x[0].toUpperCase()}${x.slice(1)}`;

/** How many days, when a number is given instead of names. */
function dayCount(t: readonly Token[], turn: TurnId, current: Answers, past: ReadonlySet<number>, whole: boolean, named: boolean): Count | null {
  const mine = turn === 'days';
  let count: Count | null = null;
  for (const c of counts(t)) {
    const before = t[c.i - 1]?.w ?? '';
    if (c.per === 'other' || (t[c.i].w === 'once' && c.per !== 'week' && !(mine && whole))) continue;
    if (turn === 'experience' && describesHabit(t, c.i, true)) continue;
    if (!mine) {
      if (describesHabit(t, c.i, false) || past.has(t[c.i].seg) || inSeg(t, c.i, BAD) || inSeg(t, c.i, OTHER_SPORT)) continue;
      if (c.per !== 'week' && (c.n === 1 || t[c.i].w === 'few' || !/^(days|mornings|evenings|afternoons)$/.test(c.unit) || /^(for|last|past|in|few|every)$/.test(before))) continue;
    }
    if (count && !corrected(t, count.j, c.i)) continue;
    if (negated(t, c.i) && !/^(more|than|only)$/.test(before)) continue;
    count = c;
  }
  if (count) return count;
  // A bare number, read in the light of the question; "make it 3" once days are already known.
  for (let i = 0; i < t.length; i += 1) {
    const { n, w } = t[i], next = t[i + 1]?.w ?? '', before = t[i - 1]?.w ?? '';
    if (n === null || n < 1 || n > 7) continue;
    const told = turn !== 'age' && !next && /^(it|that)$/.test(before) && t[i - 2]?.w === 'make' && current.days.length > 0;
    if (!(mine && !named) && !told) continue;
    if (/^(minutes|hour|hours|am|pm|o|years|weeks|months|of|kids|s)$/.test(next) || /^(at|by|after|before|past|around|the|this|that|no|which|each|any)$/.test(before) || (w === 'one' && !whole)) continue;
    if (count && !corrected(t, count.j, i)) continue;
    count = { i, j: i + 1, n, per: null, unit: '' };
  }
  return count;
}

/** "Tuesday doesn't work", "Tuesdays are no good", "Tuesday is tricky". */
function afterwards(t: readonly Token[], from: number, to: number): boolean {
  let not = false;
  for (let k = from; k < Math.min(to, from + 6); k += 1) {
    if (t[k].gap === 2 || (t[k].gap === 1 && !not && k > from)) break;
    if (/^(busy|tricky|impossible|out|taken)$/.test(t[k].w) && t[k - 1]?.w !== 'work') return !not;
    if (not && NO_DAY.has(t[k].w)) return true;
    if (NOT.has(t[k].w) && !notReallyNo(t, k)) not = true;
  }
  return false;
}
function chainLength(t: readonly Token[], found: readonly { i: number; j: number }[], from: number): number {
  let n = 1;
  for (let k = from + 1; k < found.length && t.slice(found[k - 1].j, found[k].i).every((x) => LIST_WORD.has(x.w)); k += 1) n += 1;
  return n;
}

/* ---------------- minutes ---------------- */

const nearest = (n: number): Minutes => (n < 18 ? 15 : n <= 25 ? 20 : n <= 37 ? 30 : 45);
const SHORT = /\b(short|shorter|shortest|quick|quickest|as little as|not (too )?long)\b/;
const LONG = /\b(longest|as long as (possible|you)|the full)\b/;
const NOT_THAT_LONG = words("not can't don't never won't");
const ELSEWHERE = words('commute drive stand standing sleep bus hurts');

function hearMinutes({ t, flat, turn, current, patch, mark, told: tell }: Ctx): void {
  const mine = turn === 'minutes';
  const found: { i: number; j: number; value: { n: number; to: number } }[] = [];
  const at = (k: number) => t[k]?.w ?? '';
  const unitAt = (k: number) => at(k) === 'minutes' || (at(k) === 'm' && t[k].start === t[k - 1].end) || (at(k) === 'ish' && at(k + 1) === 'minutes');
  for (let i = 0; i < t.length; i += 1) {
    const { w, n } = t[i], before = at(i - 1);
    let value: number | null = null, start = i, j = i + 1, to = 0;
    if (w === 'half' && /^hours?$/.test(at(i + 1))) { value = 30; j = i + 2; }
    else if (w === 'half' && /^an?$/.test(at(i + 1)) && at(i + 2) === 'hour') { value = 30; j = i + 3; }
    else if (/^quarters?$/.test(w) && at(i + 1) === 'of' && at(i + 3) === 'hour') {
      const three = t[i - 1]?.n === 3;
      value = three ? 45 : 15; j = i + 4; if (three) start = i - 1;
    } else if (w === 'quarter' && at(i + 1) === 'hour') { value = 15; j = i + 2; }
    else if (w === 'hour' || (w === 'hours' && (t[i - 1]?.n ?? 0) > 0)) { value = w === 'hours' || /^and a half$/.test(joinWords(t, i + 1, i + 4)) ? 90 : 60; if (/^an?$/.test(before) || t[i - 1]?.n) start = i - 1; }
    else if (n !== null && !t[i].percent) {
      const second = t[i + 1]?.hyphen && t[i + 1].n !== null ? i + 1 : /^(to|or|and)$/.test(at(i + 1)) ? i + 2 : -1;
      const top = second > 0 ? t[second]?.n ?? 0 : 0;
      if (n >= 3 && unitAt(i + 1)) { value = n; j = i + 2; }
      else if (n >= 3 && top > n && unitAt(second + 1)) { value = n; to = top; j = second + 2; }
      else if (n >= 10 && n <= 180) {
        const told = /^(it|that)$/.test(before) && at(i - 2) === 'make' && current.minutes !== null && n <= 90 && !(turn === 'age' && current.age !== null);
        const other = /^(am|pm|times|days|x|years|year|s|sets|reps|pounds|lbs|kg|kilos|hour|hours|percent)$/.test(at(i + 1)) || /^(at|past|i'm|turned|until|by)$/.test(before);
        if ((mine || told) && !other) { value = n; if (top > n && top <= 60) to = top; }
      }
    }
    if (value === null) continue;
    const elsewhere = /^(ago|away|drive|late|early|walk|sleep)$/.test(at(j)) || (at(j) === 'before' && /^(my|it|i)$/.test(at(j + 1))) || (!mine && (inSeg(t, i, OTHER_SPORT) || inSeg(t, i, ELSEWHERE)));
    const tooMuch = /\btoo (long|much)\b/.test(t.slice(j, j + 5).filter((x) => x.gap < 2).map((x) => x.w).join(' '));
    const limit = before === 'than' || before === 'over' || at(i - 2) === 'than';
    const refused = !limit && (negated(t, i, NOT_THAT_LONG) || (before === 'no' && t[i].gap === 0 && !found.length));
    if (!elsewhere && !tooMuch && !refused) found.push({ i: start, j, value: { n: value, to } });
    i = j - 1;
  }
  const chosen = settle(t, found);
  if (chosen) {
    const { n, to } = chosen.value;
    const plan = nearest(n);
    patch.minutes = plan;
    if (to > n) tell.note = `${n} to ${to} minutes. I’ll start with ${plan}.`;
    else if (n !== plan) tell.note = n === 60 ? `An hour. I’ll plan for ${plan} minutes, the longest session.` : n > 60 ? `I’ll plan for ${plan} minutes, the longest session.` : n < 15 ? `${n} minutes. I’ll plan for ${plan}, the shortest session.` : `${n} minutes. I’ll plan for ${plan}.`;
    mark('minutes', chosen.i, chosen.j);
    return;
  }
  if (!mine || t.length > 9) return;
  const by = (pattern: RegExp, minutes: Minutes) => { patch.minutes = minutes; markPhrase(t, pattern, flat, (i, j) => mark('minutes', i, j)); };
  if (ANY_DAY.test(flat)) by(ANY_DAY, 30);
  else if (SHORT.test(flat) && !/not (too )?(short|quick)/.test(flat)) by(SHORT, 15);
  else if (LONG.test(flat)) by(LONG, 45);
}

/* ---------------- age ---------------- */

const band = (n: number): AgeBand => (n < 40 ? 'under40' : n < 50 ? '40s' : n < 60 ? '50s' : n < 70 ? '60s' : n < 80 ? '70s' : '80plus');
const NOT_YET = words('nearly almost approaching pushing under below turning');
const FILLER = words('about around only just now over past nearly almost approaching pushing under aged age turned turning already still a an in my early mid late the of');
const ME = words("i'm i me");

/** "Born in 1958", "born in 58", "1958 vintage", or only "1958" when age is the question. */
function birthYear(t: readonly Token[], i: number, mine: boolean): number | null {
  const { n } = t[i], now = new Date().getFullYear();
  if (n === null) return null;
  const born = /\bborn (in |back in |way back in |around )?$/.test(`${joinWords(t, Math.max(0, i - 4), i)} `) || (mine && /^(vintage|model|baby)$/.test(t[i + 1]?.w ?? '')) || (mine && t.length <= 3 && n > 1900);
  if (!born) return null;
  const year = n >= 1900 ? n : n >= 10 && n < 100 ? (n > now % 100 ? 1900 : 2000) + n : 0;
  return year && now - year >= 13 && now - year <= 115 ? year : null;
}

function hearAge({ t, turn, patch, mark, past }: Ctx): void {
  const mine = turn === 'age';
  const found: { i: number; j: number; value: number }[] = [];
  const at = (k: number) => t[k]?.w ?? '';
  for (let i = 0; i < t.length; i += 1) {
    const born = birthYear(t, i, mine);
    if (born !== null) { found.push({ i, j: i + 1, value: new Date().getFullYear() - born }); continue; }
    const spoken = DECADE.get(t[i].w);
    const n = spoken ?? t[i].n;
    const digits = spoken === undefined && n !== null && n % 10 === 0 && at(i + 1) === 's';
    if (n === null || n < 13 || n > 115 || t[i].percent) continue;
    let k = i - 1;
    while (k >= 0 && t[k].seg === t[i].seg && FILLER.has(t[k].w)) k -= 1;
    const lead = k >= 0 && t[k].seg === t[i].seg ? t[k].w : '';
    if (/^(was|at|since)$/.test(lead)) continue; // "when I was 20"
    const between = t.slice(k + 1, i);
    const iAm = lead === "i'm" || (lead === 'am' && at(k - 1) === 'i');
    const self = iAm || between.some((x) => /^(turned|turning|aged)$/.test(x.w));
    const next = at(i + 1);
    const old = /^years?$/.test(next) && /^(old|young|of)$/.test(at(i + 2));
    const j = digits ? i + 2 : old ? i + 3 : i + 1;
    if (spoken !== undefined || digits) {
      const inMy = between.some((x) => x.w === 'my');
      if (!mine && !(inMy && !past.has(t[i].seg) && (iAm || (turn !== 'experience' && !inSeg(t, i, TRAIN))))) continue;
    } else {
      if (/^(minutes|days|times|pounds|lbs|kg|kilos|stone|percent|weeks|months|reps|cm|inches|hour|hours|am|pm|feet)$/.test(next) || (/^years?$/.test(next) && !old && !self && !(mine && i + 2 === t.length))) continue;
      if (old && !self && inSeg(t, i, PEOPLE)) continue;
      if (!mine && !self && !(old && inSeg(t, i, ME))) continue;
    }
    const early = between.some((x) => NOT_YET.has(x.w)) || (some(t, i - 3, i, words('not')) && (next === 'yet' || some(t, i - 2, i, words('quite yet'))));
    found.push({ i, j, value: early && spoken === undefined && !digits ? n - 1 : n });
    i = j - 1;
  }
  const chosen = settle(t, found);
  if (!chosen) return;
  patch.age = band(chosen.value);
  mark('age', chosen.i, chosen.j);
}

/* ---------------- anything to be careful about ---------------- */

type Chain = { from: number; to: number; hits: Hit[] };
const HAS_ONE = words('my a');
const NOT_THIS = words('not');
const ANOTHER = words('another also else too');
const CONNECT = words('and or my the left right lower upper both also plus a bad sore dodgy in');

/* Health conditions: kept, never judged, and handed on to the person's own doctor or nurse. */

const DENIES = /^(no|not|never|without|don't|doesn't|didn't|haven't|hasn't|isn't|aren't|wasn't|nor|neither|none)$/;
const TIME_UNIT = /^(day|days|week|weeks|month|months|year|years)$/;
// The only words that may stand between "no" and what is denied. Anything else ("since", "because of", "with") means they have it.
const BETWEEN = words("any a an my the or nor history of had have got having has ever been had suffer from known real major serious other such currently really actually longer recent type personal kind i've it's that's");
// The same between somebody else and what they have.
const THEIRS = words("a an the had has having have got gets who is was been just recently now died of from diagnosed both also really type and or nor suffers suffered living survived recovering another with currently since");
const ADULTS = words('husband wife partner spouse mom mother dad father son daughter friend sister brother parent parents uncle aunt cousin neighbor neighbour boss grandma grandpa grandmother grandfather boyfriend girlfriend colleague');
const OTHERS = /^(his|her|their|he|she|they|he's|she's|they're|he'd|she'd|family|family's|mum's|grandson|granddaughter|niece|nephew|dog|cat|runs)$/;
const DREADS = /^(prevent|preventing|avoid|avoiding|risk|risks|worried|worry|scared|afraid|fear|fearing|chance|chances|against)$/;
const AGAIN = /^(another|second|my|repeat|again|more|recurring|next)$/;
const JOINTS = words('knee hip shoulder back spine spinal neck foot feet ankle hand hands wrist elbow joint');
const OPERATED = words('eye cataract abdominal stomach bowel brain lung kidney gallbladder hernia prostate breast dental thyroid pelvic bladder keyhole throat sinus appendix');
const RECENTLY = /\b(recent|recently|just had|(last|this|past) (week|month|spring|summer|fall|autumn|winter)|this year|(day|days|week|weeks|month|months) (ago|back|post)|recover(ing|y)?|still healing|post (op|surgery))\b/;
const COMING_UP = /\b(next (week|month|year)|scheduled|upcoming|waiting for|waiting list|due (for|to have|in)|about to have|going to have|having (my |an? )?(\w+ )?(surgery|operation)|haven't had my)\b/;
const LONG_AGO = /\b(years ago|years back|decades|ages ago|long (time )?ago|as a (child|kid|teenager|baby)|when i was|in my (teens|20s?|30s?|40s?|50s?|twenties|thirties|forties|fifties)|old)\b/;
const WAS_ONCE = /\b(used to (have|be|get|suffer)|grew out of|outgrew|as a (child|kid|teenager|baby)|when i was)\b/;

function deniedOrTheirs(t: readonly Token[], hits: readonly Hit[], h: Hit, book: readonly boolean[]): boolean {
  const inside = (k: number) => hits.some((x) => x !== h && k >= x.i && k < x.j);
  // "No heart problems, diabetes or strokes": the "or" shows that the "no" runs through the commas.
  const listed = (k: number) => { for (let m = k; m < t.length && t[m].gap < 2; m += 1) if (/^(or|nor)$/.test(t[m].w)) return true; else if (!inside(m) && !(m >= h.i && m < h.j) && !BETWEEN.has(t[m].w)) return false; return false; };
  for (let k = h.i - 1; k >= 0 && t[k + 1].gap < 2; k -= 1) {
    if (t[k + 1].gap === 1 && !listed(k + 1)) break; // "No, a heart condition" is an answer and a condition
    if (DENIES.test(t[k].w)) return true;
    if (!BETWEEN.has(t[k].w) && !inside(k)) break;
  }
  // "Diabetes? No."
  if (t[h.j]?.gap && /^(no|none|never)$/.test(t[h.j].w) && (!t[h.j + 1] || t[h.j + 1].gap > 0) && (h.i === 0 || t[h.i].gap > 0)) return true;
  for (let k = h.i - 1; k >= 0 && t[k + 1].gap < 2; k -= 1) {
    const { w } = t[k];
    if (OTHERS.test(w) || ADULTS.has(w)) return true;
    if (w === 'with' && !ADULTS.has(t[k - 1]?.w ?? '')) break;
    if (w === 'since' && !ADULTS.has(t[k - 1]?.w ?? '')) break;
    if (!THEIRS.has(w) && t[k].n === null && !TIME_UNIT.test(w) && !inside(k)) break;
  }
  if (t[h.j]?.gap === 0 && (ADULTS.has(t[h.j].w) || /^(grandson|granddaughter|niece)$/.test(t[h.j].w))) return true; // "my pregnant daughter"
  if (/^(that )?(runs )?in (my|the|our) family\b/.test(joinWords(t, h.j, h.j + 5))) return true;
  // "To avoid osteoporosis", but not "to avoid another heart attack".
  for (let k = h.i - 1; k >= Math.max(0, h.i - 5) && t[k + 1].gap === 0; k -= 1) {
    if (AGAIN.test(t[k].w)) break;
    if (DREADS.test(t[k].w)) return true;
  }
  return book.length > 0 && /\b(having|is this|be|like) an? $/.test(`${joinWords(t, Math.max(0, h.i - 3), h.i)} `) && h.kind === 'once'; // happening now is for urgent care
}

/** The conditions a person says they have, each in their own voice: "my heart attack". */
function conditions({ t, turn, ill, body }: Ctx, urgent: boolean): { theirs: { said: string; h: Hit }[]; denied: string[] } {
  const mine = turn === 'care';
  const theirs: { said: string; h: Hit }[] = [], denied: string[] = [];
  for (const h of ill) {
    let from = h.i, to = h.j;
    while (from > 0 && t[from].gap < 2) from -= 1;
    while (to < t.length && t[to].gap < 2) to += 1;
    const sentence = flatten(t.slice(from, to)), spoken = joinWords(t, h.i, h.j);
    let said = h.id === '*' ? `my ${spoken}` : SAID_AS[h.id];
    let has = !deniedOrTheirs(t, ill, h, urgent ? [true] : []);
    if (h.kind === 'quiet' && !mine) continue;
    if (h.kind === 'now' && WAS_ONCE.test(sentence) && !/\bstill\b/.test(sentence)) continue;
    if (h.id === 'pregnancy' && (LONG_AGO.test(sentence) || /\b(was pregnant|trying (to get|for)|(last|first|previous) pregnancy)\b/.test(sentence))) continue;
    if (/^(birth|csection)$/.test(h.id) && LONG_AGO.test(sentence)) continue;
    if (h.id === 'floor' && /\b(strengthen|stronger|improve|work on|train)\b/.test(sentence)) continue;
    if (h.kind === 'organ') {
      const verdict = judge(t, segStart(t, h.i), h.i, h.j, segEnd(t, h.j - 1));
      const held = /\b(pills|tablets|medication|medicine|meds|control|controlled|managed)\b/.test(sentence);
      if (verdict === 'fine' && !held) has = false;
      else if (h.id === 'bp') { const at = joinWords(t, h.j, h.j + 5); said = /\b(high|up|through the roof)\b/.test(at) ? 'my high blood pressure' : /\blow\b/.test(at) ? 'my low blood pressure' : 'my blood pressure'; }
      else if (verdict !== 'bad' && !(mine && t[h.i - 1]?.w === 'my') && !(mine && t.length === h.j - h.i)) continue;
    }
    if (h.kind === 'surgery') {
      const part = t[h.i - 1]?.gap !== undefined && t[h.i].gap === 0 && (JOINTS.has(t[h.i - 1].w) || OPERATED.has(t[h.i - 1].w)) ? t[h.i - 1].w : t.slice(h.j, h.j + 5).find((x, k, all) => all.slice(0, k + 1).every((y) => y.gap === 0) && (JOINTS.has(x.w) || OPERATED.has(x.w)) && /^(on|to|in)$/.test(t[h.j]?.w ?? ''))?.w ?? '';
      const replaced = /replacement/.test(spoken);
      const what = replaced ? spoken : `${part ? `${part} ` : ''}${/^(surgery|surgeries)$/.test(spoken) ? 'surgery' : 'operation'}`;
      const soon = COMING_UP.test(sentence), recent = RECENTLY.test(sentence), old = !recent && (LONG_AGO.test(sentence) || longAgoYear(t.slice(from, to)));
      if (soon) { said = `my upcoming ${what}`; if (/\bhaven't had my\b/.test(sentence)) has = true; }
      else if (recent) said = `my recent ${what}`;
      // An older one on a knee or a back is asked about as a sore spot. Any other is kept, unless it was long ago.
      else if (replaced || JOINTS.has(part) || (!part && body.some((b) => b.kind !== 'x' && b.id !== 'other' && t[b.i].seg === t[h.i].seg))) continue;
      else if (old) { if (!mine) continue; said = `my past ${what}`; } else said = `my ${what}`;
    }
    if (has) theirs.push({ said, h }); else denied.push(said);
  }
  // The plain word adds nothing next to the exact one.
  const exact = theirs.filter(({ said }) => !(/^my (heart|blood pressure|health condition|remission|medication|cancer)$/.test(said) && theirs.some((o) => o.said !== said && (said === 'my heart' ? /heart|pacemaker|stent|angina/ : said === 'my blood pressure' ? /blood pressure/ : said === 'my cancer' ? /cancer/ : /./).test(o.said))));
  return { theirs: exact.filter((x, k) => exact.findIndex((o) => o.said === x.said) === k), denied };
}
function longAgoYear(t: readonly Token[]): boolean { return t.some((x) => x.n !== null && x.n > 1930 && x.n < new Date().getFullYear() - 1); }

const CLINICIAN = '(?:doctors?|gp|physio|cardiologist|consultant|specialist|surgeon|nurse|midwife|oncologist|therapist|physiotherapist|obstetrician|hospital|clinic|(?:care |medical |heart )?team|they|she|he)';
const NOT_AGREED = new RegExp([
  "\\b(hasn't|haven't|didn't|not|never|don't|isn't)\\b[^.]{0,24}\\b(cleared|clearance|agreed|approved|go ahead|green light|signed off|happy for me)\\b",
  `\\b(haven't|not|never|didn't|need to|should|must|going to|will|i'll|have to)\\b[^.]{0,20}\\b(asked?|seen?|spoken? (to|with)|talk(ed)? (to|with)|check(ed)? with)( to| with)? (my |the |a |our )?${CLINICIAN}\\b`,
  `\\b${CLINICIAN}\\b[^.]{0,20}\\b(said no|said not|told me not|advised against|told me to (stop|rest|wait|avoid|take it easy)|(says?|said) (i )?(can't|shouldn't|not))\\b`,
].join('|'));
const AGREED = new RegExp([
  `\\b${CLINICIAN}\\b( (has|have|had|already|just|all|also|is|are|was))* (cleared|approved|okayed|agreed|happy (for|with)|fine with|okay with|ok with|signed me off)\\b`,
  `\\b${CLINICIAN}\\b( (has|have|had|already|just))* (says?|said|told me|confirmed|thinks)( (?!my\\b|not\\b|no\\b)[^ .,]+){0,4} (fine|ok|okay|safe|all right|alright|good to go|good idea|can)\\b`,
  '\\b(been|got|i was|fully|medically) cleared\\b(?! out)', "\\bi'm cleared\\b", '\\bcleared (to|for) (exercise|training|train|lift|work out|strength|activity)\\b', '\\b(have|got|given|gave me|has given me)( the| my| their| medical)? (clearance|go ahead|green light)\\b',
  `\\bwith (my |the )?${CLINICIAN} (ok|okay|blessing|permission|approval|agreement)\\b`, '\\ball clear (to|for) (exercise|train|lift|work out)\\b',
].join('|'));
/** Whether a doctor or nurse has agreed, when that is said outright. Being told to exercise is not taken for more than it says. */
function agreement(flat: string): boolean | null { return NOT_AGREED.test(flat) ? false : AGREED.test(flat) ? true : null; }
/** The same as an answer to "Has your doctor or nurse agreed?". Anything short of a clear yes is a "not yet". */
function agreementAsked(flat: string): boolean | null {
  const said = agreement(flat);
  if (said !== null) return said;
  if (/^((oh|well|um|uh|er),? )*(no problem|all (good|clear|fine))\b/.test(flat)) return true;
  if (UNSURE.test(flat) || /\b(not|no|never|haven't|hasn't|didn't|but|except|only|think so|maybe|probably|should ask|need to ask|will ask|i'll ask|ask (them|him|her)|waiting|appointment)\b/.test(flat)) return false;
  return /^((oh|well|um|uh|er|and),? )*(yes|sure|of course|absolutely|definitely|certainly|agreed|cleared|fine|he|she|they|i|it's fine|it's ok|it's okay|already)\b.{0,40}$/.test(flat) && (/\b(yes|sure|course|absolutely|definitely|certainly|agreed|cleared|fine|ok|okay|has|have|did|asked|already|happy|said so)\b/.test(flat)) ? true : null;
}

/** Sore spots and conditions, said together or apart. Neither ever overwrites the other. */
function hearHealth(ctx: Ctx, urgent: boolean): void {
  const { t, flat, turn, current, patch, mark, told, agreed } = ctx;
  hearCare(ctx, urgent);
  const mine = turn === 'care', { care } = current;
  const earlier = care.state === 'some' ? care.condition ?? null : null;
  const { theirs, denied } = conditions(ctx, urgent);
  if (!earlier && !theirs.length) return;
  const sore = patch.care;
  // "Nothing" as the answer to what to be careful with takes it all back; "nothing else" does not.
  if (mine && earlier && !theirs.length && /^((oh|well|actually|um|no),? )*(nothing|none)( (now|right now|at all|at the moment|really|any more))?[.,]?$/.test(flat)) {
    patch.care = { state: 'none', areas: [], worsening: null };
    mark('care', 0, t.length);
    return;
  }
  const kept = (earlier ? earlier.split(/, | and /) : []).filter((x) => x !== A_CONDITION || !theirs.length).filter((x) => !denied.includes(x) && !(x === 'my health condition' && theirs.length > 0));
  const added = theirs.filter((x) => !kept.includes(x.said));
  const all = [...kept, ...added.map((x) => x.said)];
  const pending = mine && !!earlier && typeof care.cleared !== 'boolean' && !(care.areas.length > 0 && care.worsening === null);
  const answer = agreed ?? (pending && !added.length && (!sore || sore.state !== 'some' || same(sore.areas, care.areas)) ? agreementAsked(flat) : null);
  const changed = added.length > 0 || kept.length < (earlier ? earlier.split(/, | and /).length : 0);
  if (!changed && !sore && answer === null) return;
  // What the sore-spot part made of it: a bare "no" there never wipes out a condition.
  const spots = sore ? (sore.state === 'some' ? sore : { areas: [], worsening: null }) : care.state === 'some' ? care : { areas: [], worsening: null };
  if (!all.length) { patch.care = spots.areas.length ? { state: 'some', areas: spots.areas, worsening: spots.worsening } : NO_CARE; for (const h of ctx.ill) mark('care', h.i, h.j); return; }
  const worse = added.some(({ h }) => /\b(get|gets|getting|got|gotten|become|becoming) (\w+ )?worse\b|\bworsening\b/.test(flatten(t.filter((x) => x.seg === t[h.i].seg))) && !/\b(not|isn't|without|never|no)\b[^.]{0,20}\bworse/.test(flat));
  patch.care = { state: 'some', areas: spots.areas, worsening: worse ? 'yes' : spots.worsening, condition: list(all), cleared: answer ?? (added.length ? null : care.cleared ?? null) };
  if (worse) told.worse = true;
  for (const { h } of theirs) mark('care', h.id === 'pregnancy' && TIME_UNIT.test(t[h.i - 1]?.w ?? '') && t[h.i - 2]?.n !== undefined && t[h.i - 2].n !== null ? h.i - 2 : h.i, h.j);
  if (!theirs.length && !sore) mark('care', 0, t.length);
}
const same = (x: readonly unknown[], y: readonly unknown[]) => x.length === y.length && x.every((v, k) => v === y[k]);

/** "Type 2 diabetes", "5 months pregnant", "three weeks after my operation": those numbers are not days, minutes or an age. */
function withoutTheirNumbers(ctx: Ctx): void {
  const { t, ill } = ctx;
  if (!ill.length) return;
  const theirs = (i: number) => t[i].n !== null && (ill.some((h) => i >= h.i && i < h.j) || (TIME_UNIT.test(t[i + 1]?.w ?? '') && ill.some((h) => t[h.i].seg === t[i].seg)));
  if (!t.some((_, i) => theirs(i))) return;
  ctx.t = t.map((x, i) => (theirs(i) ? { ...x, w: '#', n: null } : x));
  ctx.flat = flatten(ctx.t);
  ctx.hits = lookUp(PHRASES, ctx.t);
}

function hearCare(ctx: Ctx, urgent: boolean): void {
  const { t, flat, turn, current, body, hits, patch, mark, whole, pass, told, ill } = ctx;
  const mine = turn === 'care';
  const known = current.care.state === 'some' ? current.care.areas : [];
  const asked = mine && known.length > 0;
  const chains: Chain[] = [];
  for (const h of body) {
    if (h.kind === 'x' || ownedByGear(h, hits)) continue;
    // "Rheumatoid arthritis", "kidney stones": already kept as a condition.
    if (h.id === 'other' && ill.some((c) => c.i < h.j && h.i < c.j)) continue;
    const last = chains[chains.length - 1];
    const between = last ? t.slice(last.to, h.i) : [];
    const joined = !!last && t[h.i].gap < 2 && between.every((x) => CONNECT.has(x.w) && x.gap < 2);
    // "…, and my back is bad" is a new thought even though only small words sit between.
    const fresh = between.some((x) => x.gap === 0 && x.w === 'and' && x.seg !== t[last.to - 1].seg);
    // "Not my back, my neck": the "not" stops at the comma.
    const turned = !!last && t[last.to]?.gap === 1 && some(t, last.from - 2, last.from, NOT_THIS);
    if (joined && !fresh && !turned) { last.hits.push(h); last.to = h.j; } else chains.push({ from: h.i, to: h.j, hits: [h] });
  }
  const yes = new Set<CareArea>(), no = new Set<CareArea>();
  const segs = new Set<number>();
  const used: Hit[] = [];
  const vague: Hit[] = [];
  chains.forEach((c, k) => {
    const prior = chains[k - 1];
    // "No back pain or knee problems": the "no" covers both.
    const listed = !!prior && t.slice(prior.to, c.from).every((x) => CONNECT.has(x.w) || BAD.has(x.w));
    const before = Math.max(segStart(t, c.from), prior && !listed ? prior.to : 0);
    const limit = chains[k + 1]?.from ?? t.length;
    let after = Math.min(segEnd(t, c.to - 1), limit);
    // "My left knee, it's a bit cranky"
    if (after < limit && /^(it|it's|they|they're|which|that's|is|are)$/.test(t[after].w) && t[after].seg === t[c.to - 1].seg + 1) after = Math.min(segEnd(t, after), limit);
    if (someoneElse(t, c.from)) return;
    const verdict = judge(t, before, c.from, c.to, after);
    const wished = relieved(ctx, c);
    for (const h of c.hits) {
      const area = h.id as CareArea;
      if (h.kind === 'vague') { if ((!mine && t[h.j - 1].w === 'else') || (asked && !inSeg(t, h.i, ANOTHER))) continue; if (verdict !== 'fine') vague.push(h); continue; }
      // "My knee is a bit wobbly" is about the knee.
      if (h.kind === 'sick' && area === 'balance' && prior && t[h.i].seg === t[prior.to - 1].seg && prior.hits.some((p) => p.kind === 'area')) continue;
      if (verdict === 'fine' && !wished) { no.add(area); used.push(h); continue; }
      const plain = mine && (area !== 'other' || some(t, h.i - 2, h.i, HAS_ONE));
      if (!(plain || h.kind === 'sick' || verdict === 'bad' || wished)) continue;
      yes.add(area); used.push(h); segs.add(t[h.i].seg); segs.add(t[after - 1].seg);
    }
  });
  if (vague.length && !yes.size) { yes.add('other'); used.push(vague[0]); segs.add(t[vague[0].i].seg); }
  for (const a of yes) no.delete(a);

  const heard = asked ? gettingWorse(flat, true) : yes.size ? gettingWorse(mine ? flat : flatten(t.filter((x) => segs.has(x.seg))), false) : null;
  // Once that is answered, a plain "no" or "yes" is about "anything else?".
  const worse = heard?.how === 'bare' && known.length && current.care.worsening !== null ? null : heard;
  const passes = pass || (UNSURE.test(flat) && !asked);
  if (urgent && mine && !yes.size && !known.length && !ill.length) yes.add('other');

  const added = [...yes].filter((a) => !known.includes(a));
  const areas = CARE_AREAS.map((o) => o.id).filter((a) => (known.includes(a) && !no.has(a)) || yes.has(a));
  const touched = yes.size > 0 || known.some((a) => no.has(a)) || (asked && worse !== null);
  if (touched && areas.length) {
    // A new sore spot reopens the question; a plain "no" about the old one does not cover it.
    const kept: Worsening | null = current.care.state !== 'some' || (added.length > 0 && current.care.worsening === 'no') ? null : current.care.worsening;
    const said = worse && (!added.length || worse.how === 'said' || worse.value !== 'no') ? worse.value : null;
    const care: Care = { state: 'some', areas, worsening: said ?? kept };
    patch.care = care;
    if (said === 'yes') { told.worse = true; markPhrase(t, WORSE_WORDS, flat, (i, j) => mark('care', i, j)); }
  } else if (touched && known.length) {
    patch.care = mine && NO_TROUBLE.test(flat) ? { state: 'none', areas: [], worsening: null } : NO_CARE;
  } else if (mine && known.length && !passes && /^(no|nothing|none|that's (it|all|everything))\b/.test(flat)) {
    patch.care = current.care; // "nothing else"
  } else if (mine && !known.length && !passes && NO_TROUBLE.test(flat) && !/\b(except|apart from|other than|besides|but|just|only)( for)? my\b/.test(flat)) {
    patch.care = { state: 'none', areas: [], worsening: null };
  } else if (!mine && current.care.state === 'unasked' && /\b(no (injuries|health problems|aches or pains)|nothing hurts|don't have any (injuries|health problems))\b/.test(flat)) {
    patch.care = { state: 'none', areas: [], worsening: null };
  } else return;
  for (const h of used) if (!yes.size || yes.has(h.id as CareArea)) mark('care', h.i, h.j);
  if (used.length && !asked) return;
  if (whole && !used.length) mark('care', 0, t.length);
  else for (const list_ of [WORSE_WORDS, OLD, NO_TROUBLE, UNSURE]) if (list_.test(flat)) { markPhrase(t, list_, flat, (i, j) => mark('care', i, j)); break; }
}

const ownedByGear = (h: Hit, hits: readonly Hit[]) => hits.some((g) => ((g.kind === 'gear' && g.id !== 'none' && g.id !== 'all') || (g.kind === 'x' && g.id === 'train')) && g.i < h.j && g.j > h.i);

/** Away from the care question, "without my knees hurting" names both a goal and something to be careful with. */
function relieved({ t, turn }: Ctx, c: Chain): boolean {
  const s = segStart(t, c.from), e = segEnd(t, c.to - 1);
  const relief = some(t, s, e, RELIEF) || (t[s].w === 'so' && some(t, s, e, NOT)) || /\bno more\b/.test(joinWords(t, s, c.from));
  return turn !== 'care' && relief && some(t, s, e, PAIN);
}

function someoneElse(t: readonly Token[], i: number): boolean {
  for (let k = i - 1; k >= 0 && t[k].seg === t[i].seg; k -= 1) {
    if (PEOPLE.has(t[k].w) || /^(his|her|their|your|he|she|she's|he's)$/.test(t[k].w)) return true;
    if (/^(my|i|i've|i'm|i'd)$/.test(t[k].w)) return false;
  }
  return false;
}

/** What is said about a body part: trouble, fine, or nothing either way. */
function judge(t: readonly Token[], before: number, from: number, to: number, after: number): 'bad' | 'fine' | null {
  // In front: "no back pain", "nothing wrong with my knees", "not my knees", "don't have a bad back".
  for (let k = from - 1; k >= before; k -= 1) {
    const w = t[k].w, next = t[k + 1]?.w ?? '';
    if (w === 'no' && t[k + 1].gap === 0 && !/^(more|my|i|it's|it|i've|longer)$/.test(next)) return 'fine';
    if (w === 'not' && /^(my|the|a|in)$/.test(next) && k + 3 >= from) return 'fine';
    if (w === 'nothing' && next === 'wrong') return 'fine';
    if (/^(don't|never|haven't|without)$/.test(w) && /^(have|had|got|any)$/.test(next)) return 'fine';
  }
  // Behind: "is a bit cranky", "are fine", "don't hurt", "isn't great".
  let not = false;
  for (let k = to; k < Math.min(after, to + 9); k += 1) {
    const w = t[k].w, prev = t[k - 1]?.w ?? '';
    if (w === 'what' && /^(it|they)$/.test(t[k + 1]?.w ?? '')) return 'bad';
    if (w === 'right' && not) return 'bad';
    if (w === 'better') { if (not || /^(is|are|all|much|now|been|they're|it's|feel|feels|gotten|got)$/.test(prev)) return 'bad'; continue; }
    if (FINE.has(w)) return not ? 'bad' : 'fine';
    if (/^wors/.test(w)) return 'bad'; // "it's not getting worse" is still something to be careful with
    if (BAD.has(w)) return not && !/^(too|that|so|as)$/.test(prev) ? 'fine' : 'bad';
    if (NOT.has(w) && w !== "can't") not = true;
  }
  return some(t, before, to, BAD) ? 'bad' : null;
}

const NO_TROUBLE = /^((oh|well|um|uh|er|hmm|honestly|actually|luckily|thankfully),? )*(no|none|nothing|never|not (really|that i|at all|right now|at the moment|especially|particularly|currently)|all (good|fine|clear|ok|okay)|i'm (all |totally |perfectly |pretty |very )?(good|fine|ok|okay|healthy|great)|fit|healthy|(i )?don't think so)\b|\bno (injuries|problems|issues|aches|pains|pain|trouble|conditions|concerns)\b|\bnothing (hurts|wrong|comes to mind)\b|\bdon't have (any|anything)\b|\beverything (is |works |feels )?(fine|good|ok|okay|great|works)\b/;

const WORSE = /\b(worse|worsening|worsened|severe|severely|excruciating|unbearable|agony|agonizing|agonising|(really|very|so) (bad|painful|sore)|new (pain|injury|problem|thing|1)|brand new|(is|it's|are|they're|quite|fairly|very|pretty|or) new|recent|recently|sudden|suddenly|just (started|happened|hurt|injured|pulled|tweaked|had)|started (hurting|aching|last|this|recently|yesterday)|yesterday|this (week|morning)|last (week|night)|(few|couple of|several|2|3) (days|weeks) ago|flared|flaring|more than (it|they) (did|used)|hurts more|getting (really |very |more )?(bad|painful|sore|stiffer))\b/g;
const OLD = /\b(old|years|ages|decades|long time|forever|always|the same|same as|stable|settled|healed|better|improving|improved|chronic|childhood|lifelong|just how it is)\b/;

const WORSE_WORDS = new RegExp(WORSE.source);

/** The answer to "is any of it new, severe or getting worse?": in so many words, "it's an old one", or only a yes or no. */
function gettingWorse(flat: string, asked: boolean): { value: Worsening; how: 'said' | 'old' | 'bare' } | null {
  let denied = /\b(not|isn't|aren't) (really |a |very |anything )?new\b/.test(flat), depends = false;
  WORSE.lastIndex = 0;
  for (let m = WORSE.exec(flat); m; m = WORSE.exec(flat)) {
    const lead = flat.slice(0, m.index).split(/[.,]|\bbut\b|\band (?=it|my|i\b)/).pop() ?? '';
    const tail = flat.slice(m.index + m[0].length);
    if (/\b(not|no|isn't|hasn't|never|nothing|don't|doesn't|wasn't|aren't|haven't|none|without|nor|neither)\b/.test(lead)) { denied = true; continue; }
    // "My really bad knee" says how it is, not that it is changing.
    if (/^(really|very|so) /.test(m[0]) && !asked) continue;
    if (/ new$/.test(m[0]) && /^ (knee|hip|shoulder|joint)/.test(tail)) continue;
    if (m[0] === 'worse' && /^ (in|on|when|after|with|at|if)\b/.test(tail) && !/\b(getting|got|gotten)( \w+){0,2} $/.test(lead)) { depends = true; continue; }
    return { value: 'yes', how: 'said' };
  }
  if (depends) return asked ? { value: 'unsure', how: 'said' } : null;
  if (!asked) return denied ? { value: 'no', how: 'said' } : null;
  if (/^(yes,? )?(it's )?(a bit )?new\b/.test(flat) && !/\bnew (knee|hip|shoulder)/.test(flat)) return { value: 'yes', how: 'said' };
  if (UNSURE.test(flat) || /\b(maybe|perhaps|possibly|can't tell|hard to tell|might be|could be|not (getting )?(any )?better)\b/.test(flat)) return { value: 'unsure', how: 'said' };
  const old = OLD.test(flat);
  if (/^((well|um|uh|i think),? )*(yes|(it is|they are)(?=[.,]|$)|definitely|afraid so|i think so|probably|all of|unfortunately)\b/.test(flat)) return { value: old || denied ? 'unsure' : 'yes', how: 'bare' };
  if (denied) return { value: 'no', how: 'said' };
  if (old || /^((well|um|uh|oh),? )*(no\b(?! (more|idea|comment))|none|nothing (new|like that|recent|of the sort)|neither|not (really|at all|that i|new|any more)|(i )?don't think so)/.test(flat)) return { value: 'no', how: old ? 'old' : 'bare' };
  if (/\b(comes|come) and (goes|go)\b/.test(flat) || (/\b(a bit|a little|sometimes|kind of|sort of)\b/.test(flat) && !/\b(my|and|also)\b/.test(flat))) return { value: 'unsure', how: 'said' };
  return null;
}

/* ---------------- the other things people say ---------------- */

const PASS = /\bnothing( that)? i( \w+){0,4} (share|say|tell|discuss|talk about|mention)\b|^((ok|okay|um|uh|well|please|i'll|i'd|let's|can we|can i|could we|could i|just|yes|no|like to|i want to|want to|maybe),? )*(skip|pass|next)\b(?! (out|week|to|mon|tue|wed|thu|fri|sat|sun))|\b(rather|prefer) not( to)?( (say|share|answer|tell|talk|discuss|get into|go into|mention|disclose)\b|[.,]|$)|\b(don't|not going to|won't|not)( really)?( want to| wish to| like to| care to)? (say|share|answer|tell you|discuss|telling|saying|sharing)\b|\bno comment\b|\bnone of your\b|\bmind your own\b|\b(it's|that's|is|keep (it|that|this)|a bit)( \w+)? (private|personal|to myself|a secret|my secret)\b|^(private|personal)\b|\bnever tells?\b|\bleave (it|that|this) (blank|out)\b|\bmove on\b|\bcome back to (it|that|this)\b|\bask me later\b/;
const UNSURE = /\b(not (really |quite |too |entirely |so |that )?(sure|certain)|unsure|don't (really )?know|dunno|no (idea|clue)|haven't (a clue|decided|thought)|hard to say|can't (decide|say)|couldn't say|you tell me)\b/;
const WHY_ASK = /(^|[.,] |\b(but|so|and|um|sorry|ok|okay|wait|hang on) )why\b(?! not\b)|\bwhy (do|does|are|would|is|should|did) (you|it|that|this|we|i)\b|(^|[.,] )(what for|what's (that|this|it) for|how come)\b|\bwhat do you (need|want) (that|this|it|my \w+)( for)?\b|\bdoes (it|that|this) (really )?matter\b/;
const WHY_NOT = /\b(that's|that is|which is|reason|know|sure|this is) why\b/;

/** The question about the question is not an answer: drop its sentence and listen to the rest. */
function withoutWhy(t: Token[]): Token[] {
  let from = t.findIndex((x) => x.w === 'why');
  if (from < 0) from = t.findIndex((x) => /^(what|what's|how|does)$/.test(x.w));
  if (from < 0) return t;
  while (from > 0 && t[from].gap === 0) from -= 1;
  let to = from + 1;
  while (to < t.length && t[to].gap < 2) to += 1;
  return [...t.slice(0, from), ...t.slice(to)];
}

const HARD_TO_SEE = /\b(bigger|larger|big|large) (text|words|letters|writing|print|font|type|button|buttons)\b|\b(text|words|letters|writing|print|font|type|it|this|things|screen|everything)( \w+){0,4} (bigger|larger|clearer|too small|tiny|blurry|fuzzy|faint|hard to (read|see))\b|\b(can't|hard to|difficult to|struggle to|struggling to|trouble|couldn't|barely) (really |quite |even |actually )?(read|see|reading|seeing)\b(?! (myself|why|how|the point|any|a |doing))|\bsquint|\bhigh(er)? contrast\b|\b(poor|bad|failing|low|terrible) (eyesight|vision|sight|eyes)\b|\b(eyesight|vision|sight|eyes) (isn't|aren't|is|are) (bad|poor|going|great|what|not|terrible|failing|good)\b|\beasier to (see|read)\b/;
const AS_IT_WAS = /\b(back to (normal|standard)|make (it|this|the text|the words) smaller|too big|(standard|normal|regular) (look|text|size|one))\b/;

function hearLook(flat: string, turn: TurnId): Heard['look'] {
  if (/\b(no need|don't|doesn't|not|needn't|won't)( \w+){0,5} (bigger|larger|easier)\b/.test(flat)) return turn === 'look' ? 'standard' : null;
  if (HARD_TO_SEE.test(flat) && !/\b(no trouble|eyes are (good|great)|sight is (good|great))\b/.test(flat)) return 'clear';
  if (AS_IT_WAS.test(flat)) return 'standard';
  if (turn !== 'look') return null;
  if (/\b(bigger|larger|easier|clearer|(big|large|clear|second|other) (1|look|version)|zoom)\b/.test(flat)) return 'clear';
  if (/\b(not|isn't|aren't) (very |so |that |too |really )?(good|great|easy|comfortable|fine|ok|okay|clear)\b/.test(flat)) return 'clear';
  if (/\b(yes|fine|good|ok|okay|great|perfect|perfectly|comfortable|happy|easy|clear|normal|standard|leave it|keep|as (it )?is|like this|no (problem|trouble)|alright|clearly|(can|could) (read|see))\b/.test(flat)) return 'standard';
  if (/^(no|not (really|quite|very|much))\b|\b(glasses|small|squinting|tiny|eyes|struggle|hard(?! to say))\b/.test(flat)) return 'clear';
  return null;
}

/* ---------------- get help now ---------------- */

const CHEST = words('pain pains pressure tight tightness tightening hurts hurting hurt heavy heaviness squeezing crushing ache aches aching burning discomfort');
const LIMB = words('arm arms leg legs foot hand ankle wrist finger limb knee face elbow toe toes fingers feet hands shoulder side');
const LIMB_WRONG = words('deformed misshapen crooked blue pale numb dead');
const DENY = words("no not never without don't haven't isn't doesn't didn't hasn't none aren't wasn't nor neither");

/** Nothing below can match without one of these, so most sentences stop here. */
const ALARM = words(
  'chest heart stroke breath breathe breathing breathless breathlessness winded gasping air faint fainted fainting pass passed passing black blacked blacking blackout blackouts collapsed numb numbness paralysed paralyzed '
  + 'paralysis feel move feeling weak weakness droop drooping droopy drooped slurred slurring speaking talking speak talk words bladder bowel bowels incontinent incontinence wet soiled lost pee wee urinate urine muscle '
  + 'deformed misshapen crooked blue pale dead cold wrong sticking place dislocated looks',
);

/** Present-tense words that match the red flags the app already lists. A false alarm is better than a miss. */
function soundsUrgent(t: readonly Token[], turn: TurnId): boolean {
  if (!t.some((x) => ALARM.has(x.w))) return false;
  for (let s = 0; s < t.length;) {
    const e = segEnd(t, s);
    if (urgentClause(t, s, e, turn === 'care')) return true;
    s = e;
  }
  return false;
}

function urgentClause(t: readonly Token[], s: number, e: number, careful: boolean): boolean {
  const part = t.slice(s, e).map((x) => x.w), line = part.join(' ');
  let end = e;
  while (end < t.length && t[end].gap < 2) end += 1;
  const now = /\b(now|today|still|again|keep|keeps)\b/.test(joinWords(t, s, end));
  if (!now && /\b(years ago|used to|when i was|in the past|decades ago|as a (kid|child)|history of|months ago|long time ago)\b/.test(line)) return false;
  const find = (set: ReadonlySet<string>) => part.findIndex((w) => set.has(w));
  /** Denied when a "no" comes before the first word, or between the two. */
  const denied = (a: number, b = a) => {
    for (let k = Math.max(a, b) - 1; k >= 0; k -= 1) {
      if (DENY.has(part[k]) && !(part[k] === 'no' && /^(my|i|i've|i'm)$/.test(part[k + 1] ?? ''))) return true;
      if (k < Math.min(a, b) && /^(my|i|i'm|it|it's|just)$/.test(part[k])) return false;
    }
    return false;
  };
  const says = (pattern: RegExp) => { const m = pattern.exec(line); return !!m && !denied(line.slice(0, m.index).split(' ').filter(Boolean).length); };

  const chest = part.indexOf('chest'), chestSign = find(CHEST);
  if (chest >= 0 && chestSign >= 0 && !denied(chest, chestSign)) return true;
  if (says(/\bhaving a (heart attack|stroke)\b/)) return true;
  if (/\b(can't|couldn't|struggling to|struggle to|hard to|difficult to|unable to|barely) (even |really |hardly |properly )?(breathe|catch my breath|get my breath|get (enough )?air)\b/.test(line)) return true;
  if (says(/\b(short(ness)? of breath|trouble breathing|difficulty breathing|problems breathing|gasping|breathing is (hard|difficult|bad))\b/)) return true;
  if (says(/\b(out of breath|breathless|breathlessness|winded)\b/) && (careful || /\b(very|really|severe|severely|sudden|suddenly|sitting|resting|rest|lying|nothing|always|constantly|unusual|unusually|lately|now|keep|extremely|badly|time)\b/.test(line))) return true;
  if (says(/\b(fainted|fainting|(feel|feeling|going to|might|nearly|almost|about to) faint|pass(ed|ing) out|pass out|black(ed|ing)? out|blackouts?|collapsed)\b/)) return true;
  if (says(/\b(numb|numbness|paralysed|paralyzed|paralysis)\b/)) return true;
  if (/\bcan't (feel|move) my (face|arm|arms|leg|legs|foot|feet|toes|hand|hands|fingers|side)\b(?! (above|over|past|much|very|as|behind|higher))/.test(line) || /\b(no feeling|lost (all )?feeling) in (my|one|half)\b/.test(line)) return true;
  if (says(/\b(sudden|suddenly)\b/) && /\b(weak|weakness)\b/.test(line)) return true;
  if (says(/\b(weak|weakness)\b/) && /\b(one side|one arm|one leg|my face|down (my|one) (left |right )?side)\b/.test(line)) return true;
  if (says(/\bmarked weakness\b/) || says(/\b(droop|drooping|droopy|drooped)\b/)) return true;
  if (says(/\b(slurred|slurring|trouble (speaking|talking)|difficulty (speaking|talking))\b/) || /\bcan't (speak|talk|get my words out)\b(?! (right now|now|long|about|here|at|to|for))/.test(line)) return true;
  if (says(/\b(bladder|bowel|bowels)\b/) && !/\b(years|always|old)\b/.test(line)) return true;
  if (says(/\b(incontinent|incontinence|wet myself|soiled)\b/) || /\bcan't (pee|wee|urinate|pass urine|hold my (pee|urine|bladder))\b/.test(line) || says(/\blost control of my\b/)) return true;
  if (says(/\b(urine|pee|wee)\b/) && /\b(dark|brown|cola|tea|coke|black|red|blood|bloody)\b/.test(line)) return true;
  if (says(/\b(severe|extreme|unexpected|unbearable|excruciating) muscle pain\b/)) return true;
  const limb = find(LIMB), wrong = find(LIMB_WRONG);
  if (limb >= 0 && wrong >= 0 && !denied(limb, wrong) && !(part[wrong] === 'dead' && wrong < limb)) return true;
  if (limb >= 0 && !/\bcold (feet|hands)\b|\balways\b/.test(line) && says(/\b(is|has gone|gone|feels|looks|went|turned) (very |really |all |ice |stone |freezing )?cold\b/)) return true;
  if (limb >= 0 && says(/\b(wrong (way|angle)|sticking out|out of place|is dislocated|looks (wrong|bent))\b/)) return true;
  return false;
}

/* ---------------- where the words are ---------------- */

/** Finds the tokens behind a match in the flattened text. */
function markPhrase(t: readonly Token[], pattern: RegExp, flat: string, mark: (i: number, j: number) => void): void {
  const m = pattern.exec(flat);
  if (!m) return;
  const from = flat.slice(0, m.index).split(' ').filter(Boolean).length;
  mark(from, Math.min(t.length, from + m[0].split(' ').length));
}

function toSpans(marks: readonly { i: number; j: number; slot: SlotId }[], t: readonly Token[]): HeardSpan[] {
  const taken = new Uint8Array(t.length);
  for (const m of marks) taken.fill(1, m.i, m.j);
  const spans = marks.map((m) => {
    let i = m.i;
    // Take the small words that belong to it: "keep up with my grandkids", "bad back", "in the garage".
    while (i > 0 && t[i].gap === 0 && !taken[i - 1] && LEAD[m.slot].has(t[i - 1].w)) i -= 1;
    while (i < m.i && m.slot !== 'place' && TRIM.has(t[i].w)) i += 1;
    return { start: t[i].start, end: t[Math.max(m.j, m.i + 1) - 1].end, slot: m.slot };
  }).sort((a, b) => a.start - b.start || b.end - a.end);
  const out: HeardSpan[] = [];
  for (const s of spans) {
    const last = out[out.length - 1];
    if (last && s.start < last.end) continue;
    out.push(s);
  }
  return out;
}
