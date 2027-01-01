// Turns spoken or typed words into an answer. One reader for both, so talking and typing always agree. It starts from the
// answers as they were before the words, so editing the words simply reads them again. Unclear words change nothing.
import { AREAS, capital, clock, DAY_KEYS, DAY_NAMES, GOALS, heightWords, KIT_NAMES, LEVELS, LIMITS, PLACES, placeOf, sortedDays, STARTS, LB_PER_KG, type Answers, type Area, type DayKey, type Effort, type Goal, type Kit, type Level, type Limit, type Minutes, type Place, type Step } from './model';

export type Heard = Readonly<{ /** What was understood, in words to show. */ found: readonly string[]; patch: Partial<Answers>; /** They would rather not say: the pop-up opens. */ declined: boolean }>;
const NONE: Heard = { found: [], patch: {}, declined: false };
const DECLINE = /\b(rather not (say|answer|tell|share)|prefer not to|not (going to|gonna) (say|tell)|(don'?t|do not) (want|wanna)( to)? (say|answer|tell|share)|skip (this|that|it)|none of your business|pass on (this|that))\b/;
const clean = (text: string) => text.toLowerCase().replace(/[’`]/g, "'").replace(/[“”"]/g, '').replace(/\s+/g, ' ').trim();
const NOT = /\b(no|not|don'?t|doesn'?t|without|except|isn'?t|haven'?t|never)\b(?:\s+\S+){0,3}\s*$/;
/** Is it said, and not ruled out just before, as in "no kettlebell"? */
function said(text: string, pattern: RegExp): boolean | null {
  const m = pattern.exec(text); if (!m) return null;
  const clause = text.slice(0, m.index).split(/[,.;]|\b(?:but|and|just)\b/).pop() ?? '';
  return !NOT.test(`${clause.trimEnd()} `.trimEnd());
}
function pickAll<T extends string>(text: string, words: Record<T, RegExp>, had: readonly T[]): { list: T[]; hit: boolean; named: T[] } {
  let list = [...had]; const named: T[] = []; let hit = false;
  for (const key of Object.keys(words) as T[]) { const yes = said(text, words[key]); if (yes === null) continue; hit = true; if (yes) { named.push(key); if (!list.includes(key)) list.push(key); } else list = list.filter((x) => x !== key); }
  return { list, hit, named };
}

/* ---------------- numbers and times ---------------- */

const SMALL: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
/** "one hundred and sixty-five" becomes 165, "one sixty-five" becomes 165; everything else stays as it is. */
export function digits(text: string): string {
  const words = text.replace(/(\d+)'(\d+)"?/g, '$1 foot $2').replace(/([a-z])-(?=[a-z])/g, '$1 ').split(' '), out: string[] = [];
  let total: number | null = null, last = '';
  const flush = () => { if (total !== null) out.push(String(total)); total = null; last = ''; };
  words.forEach((raw, i) => {
    const w = raw.replace(/[,.;!?]+$/, ''), tail = raw.slice(w.length);
    if (w in SMALL) { const n = SMALL[w]; if (total !== null && (last === 'tens' && n < 10 && n > 0 || last === 'hundred')) total += n; else { flush(); total = n; } last = 'small'; }
    else if (w in TENS) { const n = TENS[w]; if (total !== null && last === 'hundred') total += n; else if (total !== null && last === 'small' && total < 5 && total > 0) total = total * 100 + n; else { flush(); total = n; } last = 'tens'; }
    else if (w === 'hundred') { total = (total ?? 1) * 100; last = 'hundred'; }
    else if ((w === 'a' || w === 'and') && (words[i + 1] ?? '').startsWith('hundred') || (w === 'and' && last === 'hundred' && ((words[i + 1] ?? '').replace(/\W/g, '') in SMALL || (words[i + 1] ?? '').replace(/\W/g, '') in TENS))) return;
    else { flush(); out.push(raw); return; }
    if (tail) { flush(); out[out.length - 1] += tail; }
  });
  flush();
  return out.join(' ');
}
/** A time of day in minutes after midnight: "quarter to seven", "6:45 pm", "half past five in the evening", "noon". */
export function timeIn(raw: string, near = 7 * 60 + 30): number | null {
  const text = digits(clean(raw)); let h: number, m = 0, found: RegExpExecArray | null;
  if (/\b(noon|midday)\b/.test(text) && !/\d/.test(text)) return 720;
  const late = /\b(pm|p\.m\.?|p m|evening|afternoon|tonight|night)\b/.test(text), early = /\b(am|a\.m\.?|a m|morning)\b/.test(text);
  if ((found = /\b(quarter|half|\d{1,2})(?: minutes?)? (to|past|after|before|til) (\d{1,2})\b/.exec(text))) { const by = found[1] === 'quarter' ? 15 : found[1] === 'half' ? 30 : Number(found[1]); h = Number(found[3]); m = found[2] === 'past' || found[2] === 'after' ? by : -by; }
  else if ((found = /\b(\d{1,2})[:.](\d{2})\b/.exec(text))) { h = Number(found[1]); m = Number(found[2]); }
  else if ((found = /\b(\d{1,2}) (\d{2})(?= ?(am|pm|a\.m|p\.m|in the|$|[,.]))/.exec(text))) { h = Number(found[1]); m = Number(found[2]); }
  else if ((found = /(?:\bat |\baround |\babout |^)(\d{1,2})(?: o'?clock)?\b(?! ?(min|day|time|year|pound|set))/.exec(text) ?? /\b(\d{1,2}) ?(?:o'?clock|am|pm|a\.m|p\.m|in the)/.exec(text))) h = Number(found[1]);
  else return early && late ? null : early ? 450 : /\bafternoon\b/.test(text) ? 900 : late ? 1080 : null;
  if (h > 24 || m > 59) return null;
  if (late && h < 12) h += 12; else if (early && h === 12) h = 0; else if (!early && !late && h < 12 && h > 0) { const a = h * 60 + m, b = a + 720; return (Math.abs(a - near) <= Math.abs(b - near) ? a : b) % 1440; }
  return (h * 60 + m + 1440) % 1440;
}

/* ---------------- the words for each answer ---------------- */

const GOAL_WORDS: Record<Goal, RegExp> = {
  everyday: /\b(everyday|daily|stairs?|bags?|groceries|shopping|getting up|get up|chairs?|carry|carrying|housework|garden\w*)\b/, stronger: /\b(strong|stronger|strength|muscles?|lift more|build up|tone\w*)\b/, active: /\b(hik\w*|sports?|travel\w*|golf|tennis|ski\w*|swim\w*|cycl\w*|run\w*|walk\w*|keep up|keep doing|grand\w*|kids|dancing|active)\b/,
  balance: /\b(balance|steady|steadier|fall|falls|falling|footing|trip\w*)\b/, joints: /\b(joints?|arthritis|stiff\w*)\b/, bones: /\b(bones?|osteo(porosis|penia)|density)\b/, comeback: /\b(back into|come ?back|getting back|get back|after (a|an|my) (break|surgery|illness|injury)|restart\w*|start again)\b/,
};
const KIT_WORDS: Record<Kit, RegExp> = {
  dumbbells: /\b(dumb ?bells?|hand weights?|free weights?)\b/, bands: /\b(resistance bands?|bands?|tubes?|therabands?)\b/, kettlebell: /\bkettle ?bells?\b/, barbell: /\b(bar ?bells?|weight plates?)\b/, rack: /\b(squat rack|power rack|rack|cage)\b/, bench: /\b(weight bench|workout bench|(?<!park )bench(?! press))\b/, chair: /\b(chairs?|stool)\b/, step: /\b(low step|step(?! ?ups?)|stepper|aerobic step)\b/, mat: /\bmats?\b/, pullup: /\b(pull ?-?ups? bar|chin ?-?up bar|monkey bars?)\b/, straps: /\b(straps?|trx|suspension|rings)\b/,
  trainer: /\b(full[- ]body (trainer|machine)|home gym|all[- ]in[- ]one|bowflex|total gym|multi ?-?gym)\b/, cable: /\b(cables?|pulleys?|functional trainer)\b/, pulldown: /\b(lat )?pull ?-?downs?\b/, legpress: /\bleg press\b/, chestpress: /\bchest press\b/, rower: /\b(rower|rowing machine|erg)\b/, bike: /\b(bikes?|treadmill|elliptical|cross ?trainer)\b/, stairs: /\b(stairs?|steps|bleachers)\b/, parkbench: /\b(park bench|benches)\b/,
};
const LIMIT_WORDS: Record<Limit, RegExp> = {
  floor: /\b(floor|ground)\b/, kneel: /\b(kneel\w*|on my knees)\b/, lie: /\b(ly(ing|e)|lie|lay(ing)?)\b(?: \w+)?(?: (down|flat|back))?/, overhead: /\b(overhead|over my head|above my (head|shoulders?)|reach(ing)? up|arms up)\b/, bend: /\b(bend\w*|stoop\w*|lean(ing)? (over|forward)|touch my toes)\b/, grip: /\b(grip\w*|grasp\w*|hold(ing)? (on|things|onto|weights)|open(ing)? jars?)\b/, stand: /\b(stand(ing)?( (for|too))? (a )?(long|longer|very long)|stand(ing)? (for|up long)|on my feet)\b/, balance: /\b(balance|balancing|unsteady|wobbly|one leg)\b/,
};
const AREA_WORDS: Record<Area, RegExp> = { neck: /\bneck\b/, shoulders: /\b(shoulders?|rotator cuff)\b/, elbows: /\belbows?\b/, wrists: /\b(wrists?|hands?|fingers?|thumbs?|carpal)\b/, back: /\b(back(?! (to|into|up|and|injury))|spine|sciatica|dis[ck]s?)\b/, hips: /\bhips?\b/, knees: /\b(knees?|meniscus|acl)\b/, ankles: /\b(ankles?|foot|feet|heels?|achilles|plantar)\b/ };
const ALL_FINE = /\b(none|nothing|no(pe)?|not really|all (fine|good|okay|ok)|i'?m (fine|good|okay)|everything'?s? (is )?(fine|good|okay|ok))\b/;
const DAY_WORDS: Record<DayKey, RegExp> = { mon: /\bmon(days?)?\b/, tue: /\btue(s|sdays?)?\b/, wed: /\bwed(nesdays?|s)?\b/, thu: /\bthu(r|rs|rsdays?)?\b/, fri: /\bfri(days?)?\b/, sat: /\bsat(urdays?)?\b/, sun: /\bsun(days?)?\b/ };
const daysIn = (text: string): DayKey[] => {
  const out = DAY_KEYS.filter((d) => DAY_WORDS[d].test(text));
  const add = (days: readonly DayKey[]) => days.forEach((d) => { if (!out.includes(d)) out.push(d); });
  if (/\bweekends?\b/.test(text)) add(['sat', 'sun']); if (/\b(weekdays|week days)\b/.test(text)) add(['mon', 'tue', 'wed', 'thu', 'fri']); if (/\b(every ?day|all week|seven days|7 days)\b/.test(text)) add(DAY_KEYS);
  return sortedDays(out);
};
const level = (text: string): Level => (/\b(with (some |a little |a bit of )?(help|support)|(some|need) help|holding on|if (i|someone) (hold|help)s?)\b/.test(text) ? 'help' : /\b(can'?t|can ?not|unable|impossible|not (able|possible)|no longer)\b/.test(text) ? 'cant' : 'rather');
/** Splits at pauses, and at "and" when a new thought follows it. */
const clauses = (text: string) => text.split(/[.;,!?]|\bbut\b|\band (?=i |can|need|would|make|then|keep)/).map((x) => x.trim()).filter(Boolean);

function readLimits(text: string, had: Answers['limits']): { limits: Partial<Record<Limit, Level>>; named: Limit[] } {
  const limits = { ...had }, named: Limit[] = []; let carried: Level | null = null;
  for (const part of clauses(text)) for (const { id } of LIMITS) if (LIMIT_WORDS[id].test(part)) {
    if (/\b(fine|okay|no problem|easy|all right)\b/.test(part)) { delete limits[id]; continue; }
    const own = /\b(can'?t|can ?not|unable|help|support|hard|rather|hate|avoid|not)\b/.test(part), now: Level = own ? level(part) : carried ?? level(part);
    limits[id] = now; if (own) carried = now; if (!named.includes(id)) named.push(id);
  }
  return { limits, named };
}
const limitWords = (l: Limit, v: Level) => `${capital(LIMITS.find((x) => x.id === l)!.words)}: ${LEVELS.find((x) => x.id === v)!.words}`;
const title = (x: string) => x.replace(/(^|[\s'-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());

/** Reads words as an answer to one question. `base` holds the answers from before the words began. */
export function understand(step: Step, raw: string, base: Answers): Heard {
  const text = clean(raw); if (!text) return NONE;
  if (DECLINE.test(text)) return { ...NONE, declined: true };
  const ok = (found: readonly string[], patch: Partial<Answers>): Heard => ({ found, patch, declined: false }), place = placeOf(step);

  if (step === 'name') {
    const m = /(?:my name is|my name's|i am|i'm|im|call me|it's|it is|this is|name is)\s+([a-zà-ÿ'-]+(?: (?!and|but|or|please|thanks)[a-zà-ÿ'-]+)?)/i.exec(text), said1 = (m ? m[1] : text).replace(/[^a-zà-ÿ' -]/gi, '').trim(), words = said1.split(' ');
    if (!said1 || words.length > 3 || /^(call|call me|my name|my name is|my|name|i'm|i am|i|it's|this is)$/.test(said1) || /\b(um|what|why|hello|yes|no|the|not|sure)\b/.test(said1)) return NONE;
    const name = /[A-Z]/.test(raw) && !m ? raw.replace(/[^\p{L}' -]/gu, '').trim() : title(said1); return ok([name], { name, nameFrom: null });
  }
  if (step === 'goals') {
    const { list, hit } = pickAll(text, GOAL_WORDS, base.goals);
    if (hit) return ok(GOALS.filter((g) => list.includes(g.id)).map((g) => g.title), { goals: list, goalNote: base.goalNote });
    // Something of their own is kept in their words, once it is long enough to mean something.
    return text.split(' ').length >= 3 && /\b(want|like|able|hope|wish|need|love|to)\b/.test(text) ? ok([`In your words: ${raw.trim()}`], { goalNote: raw.trim() }) : NONE;
  }
  if (step === 'before') {
    const start = /\b(on and off|off and on|years ago|used to|a (long )?while|some|a (little|bit)|now and then|once|stopped|before)\b/.test(text) && !/\b(never|haven'?t)\b/.test(text) ? 'returning' : /\b(most weeks|every week|regular\w*|weekly|times a week|always|still do)\b/.test(text) ? 'regular' : /\b(no|never|new|first time|beginner|haven'?t|nope|not really)\b/.test(text) ? 'new' : /\b(yes|yeah|yep)\b/.test(text) ? 'returning' : null;
    return start ? ok([STARTS.find((x) => x.id === start)!.title], { start }) : NONE;
  }
  if (step === 'body') {
    const t = digits(text), found: string[] = [], patch: { age?: number; heightIn?: number; weightLb?: number; unit?: 'lb' | 'kg' } = {}; let rest = t; const eat = (x: string) => { rest = rest.replace(x, ' '); };
    const tall = /\b([4-7]) ?(?:foot|feet|ft)\.?(?: and)?(?: (\d{1,2})(?! ?(?:pound|lb|kilo|kg|year))(?: ?(?:inch(?:es)?|in)\b)?)?/.exec(t), cm = /\b(1[2-9]\d|2[01]\d) ?(?:cm|centimet\w+)/.exec(t), lb = /\b(\d{2,3}) ?(?:pounds?|lbs?)\b/.exec(t), kg = /\b(\d{2,3}) ?(?:kilos?|kgs?|kilograms?)\b/.exec(t);
    if (tall) { patch.heightIn = Number(tall[1]) * 12 + Math.min(11, Number(tall[2] ?? 0)); eat(tall[0]); } else if (cm) { patch.heightIn = Math.round(Number(cm[1]) / 2.54); eat(cm[0]); }
    if (lb && Number(lb[1]) >= 70) { patch.weightLb = Number(lb[1]); patch.unit = 'lb'; eat(lb[0]); } else if (kg && Number(kg[1]) >= 32) { patch.weightLb = Number(kg[1]) * LB_PER_KG; patch.unit = 'kg'; eat(kg[0]); }
    const heavy = patch.weightLb === undefined ? /\bweigh(?:t is|ing)?(?: about| around)? (\d{2,3})\b/.exec(rest) : null; if (heavy && Number(heavy[1]) >= 70) { patch.weightLb = base.unit === 'kg' ? Number(heavy[1]) * LB_PER_KG : Number(heavy[1]); eat(heavy[0]); }
    const age = /\b(1[89]|[2-9]\d|10\d)\b(?! ?(?:%|percent))/.exec(rest); if (age) patch.age = Number(age[1]);
    if (patch.age !== undefined) found.push(`Age ${patch.age}`); if (patch.heightIn !== undefined) found.push(heightWords(patch.heightIn)); if (patch.weightLb !== undefined) found.push(patch.unit === 'kg' ? `${Math.round(patch.weightLb / LB_PER_KG)} kg` : `${Math.round(patch.weightLb)} lb`);
    return found.length ? ok(found, patch) : NONE;
  }
  if (step === 'where') {
    const { list, hit } = pickAll<Place>(/\bboth\b/.test(text) ? `${text} home gym` : text, { home: /\b(home|house|garage|living room|apartment)\b/, gym: /\b(gym|club|studio|fitness cent\w+|ymca|the y)\b/, outdoors: /\b(outdoors?|outside|park|yard|track|trail)\b/ }, base.places);
    return hit ? ok(PLACES.filter((p) => list.includes(p.id)).map((p) => p.title), { places: PLACES.map((p) => p.id).filter((p) => list.includes(p)) }) : NONE;
  }
  if (place) {
    const none = { ...base.kitNone, [place]: false }, { list, hit } = pickAll(place === 'outdoors' ? text.replace(/\bbench\b/, 'park bench') : text, KIT_WORDS, base.kit[place]);
    if (hit) { const kit = place === 'outdoors' ? list : list.filter((k) => k !== 'parkbench').map((k) => (k === 'stairs' ? 'step' : k)); return ok([...new Set(kit)].map((k) => KIT_NAMES[k]), { kit: { ...base.kit, [place]: [...new Set(kit)] }, kitNone: none }); }
    if (/\b(nothing|none|no equipment|no|not yet|don'?t have any\w*|just me|body ?weight)\b/.test(text)) return ok(['Nothing yet'], { kit: { ...base.kit, [place]: [] }, kitNone: { ...base.kitNone, [place]: true }, kitNote: { ...base.kitNote, [place]: '' } });
    const other = /\b(?:i have|i've got|there'?s|we have|got)(?: an?| the| some| my)? (.{3,40})/.exec(text);
    return other ? ok([`Something else: ${other[1].replace(/[.]$/, '')}`], { kitNote: { ...base.kitNote, [place]: other[1].replace(/[.]$/, '') }, kitNone: none }) : NONE;
  }
  if (step === 'moves') {
    const { limits, named } = readLimits(text, base.limits);
    if (named.length) return ok(LIMITS.filter((l) => limits[l.id]).map((l) => limitWords(l.id, limits[l.id]!)), { limits, limitsNone: false });
    return ALL_FINE.test(text) ? ok(['None of these are hard'], { limits: {}, limitsNone: true }) : NONE;
  }
  if (step === 'care') {
    const { list, hit } = pickAll(text, AREA_WORDS, base.care);
    if (hit && list.length) return ok(AREAS.filter((x) => list.includes(x.id)).map((x) => x.title), { care: list, careNone: false, worsening: null });
    return ALL_FINE.test(text) ? ok(['Nothing right now'], { care: [], careNone: true, worsening: null }) : NONE;
  }
  if (step === 'care-check') {
    // Words that point both ways are never guessed at: the question stays open.
    const unsure = /\b(not sure|unsure|don'?t know|maybe|might be|hard to say)\b/.test(text), plain = text.replace(/\b(not|isn'?t|nothing|no) (really |getting |any |been )?(new|severe|worse|worsening|changed)\b/g, 'steady');
    const yes = /\b(yes|yeah|yep|worse|worsening|severe|new|sudden\w*|started)\b/.test(plain), no = /\b(no|nope|steady|same|years|a while|long time|always)\b/.test(plain);
    const worsening = unsure ? 'unsure' : yes && no ? null : yes ? 'yes' : no ? 'no' : null;
    return worsening ? ok([worsening === 'no' ? 'No, it’s been like this a while' : worsening === 'yes' ? 'Yes' : 'Not sure'], { worsening }) : NONE;
  }
  if (step === 'doctor') {
    const { limits, named } = readLimits(text, {}), areas = pickAll(text, AREA_WORDS, []).named, lifting = /\b(heavy|lift\w*|strain\w*|blood pressure|heart|pressure|surgery|replac\w*|avoid|told me|said|shouldn'?t|careful)\b/.test(text);
    if (!named.length && !areas.length && !lifting) return /\b(no|nope|nothing|none|never)\b/.test(text) ? ok(['No'], { doctor: 'no', doctorNote: '', doctorLimits: [], doctorAreas: [] }) : /\b(yes|yeah)\b/.test(text) ? ok(['Yes'], { doctor: 'yes' }) : NONE;
    const list = (Object.keys(limits) as Limit[]).filter((l) => named.includes(l));
    return ok([...list.map((l) => `Avoid ${LIMITS.find((x) => x.id === l)!.words}`), ...(areas.length ? [`Avoid loading your ${areas.map((x) => AREAS.find((y) => y.id === x)!.noun).join(', ')}`] : []), ...(list.length || areas.length ? [] : ['Saved in your words'])], { doctor: 'yes', doctorNote: raw.trim(), doctorLimits: list, doctorAreas: areas });
  }
  if (step === 'days') {
    let days: DayKey[] = [...base.days], fresh = false; const tweaks = { ...base.tweaks }, patch: { minutes?: Minutes; time?: number } = {}, found: string[] = [], changed: string[] = []; let hit = false;
    const t = digits(text), long = /\b(\d{2}) ?(?:min\w*)\b/.exec(t), hour = /\b(an hour|half an hour|half hour)\b/.exec(t);
    if (long || hour) { const n = long ? Number(long[1]) : hour![1] === 'an hour' ? 45 : 30; patch.minutes = ([10, 20, 30, 45] as const).reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)); hit = true; }
    let on: DayKey[] = [];
    for (const part of clauses(t.replace(/, (?=(and )?(mon|tue|wed|thu|fri|sat|sun))/g, ' ').replace(/\b(\d{1,2})\.(\d{2})\b/g, '$1:$2'))) {
      const named = daysIn(part), off = /\b(off|rest|no|not|skip|free|can'?t)\b/.test(part), effort: Effort | null = /\b(hard|harder|heavy|heavier|tough|big)\b/.test(part) ? 'harder' : /\b(light|lighter|easy|easier|gentle)\b/.test(part) ? 'lighter' : null, bare = part.replace(/\b\d{2} ?min\w*/g, ''), time = timeIn(bare);
      if (named.length) { on = named; hit = true; if (off && !effort) { days = days.filter((d) => !named.includes(d)); continue; } if (!effort && time === null || !days.length) { if (!fresh && !base.days.length) { fresh = true; } } days = sortedDays([...days, ...named]); }
      const aim = named.length ? named : on;
      if (effort) { hit = true; aim.forEach((d) => { tweaks[d] = { ...tweaks[d], effort }; changed.push(`${DAY_NAMES[d]}: ${effort}`); }); }
      if (time !== null) { hit = true; const some = named.length && named.length < days.length; if (some) named.forEach((d) => { tweaks[d] = { ...tweaks[d], time }; changed.push(`${DAY_NAMES[d]} at ${clock(time)}`); }); else { patch.time = time; changed.push(`${clock(time)}`); } }
    }
    if (!hit) return NONE;
    if (days.length) found.push(days.length === 7 ? 'Every day' : days.map((d) => DAY_NAMES[d]).join(', ')); if (patch.minutes) found.push(`${patch.minutes} minutes`);
    return ok([...found, ...changed], { days, tweaks, ...patch });
  }
  if (step === 'remind') {
    if (/\b(off|no( thanks| reminders?)?|don'?t|stop|never)\b/.test(text)) return ok(['Reminders off'], { remind: 'off' });
    const time = timeIn(text, base.remindAt ?? base.time), named = daysIn(text);
    if (time === null && !named.length) return /\b(yes|on|sure|please|okay|ok)\b/.test(text) ? ok(['Reminders on'], { remind: 'on' }) : NONE;
    const one = named.length && time !== null && named.every((d) => (base.remindDays ?? base.days).includes(d)) && named.length < (base.remindDays ?? base.days).length;
    return ok([...(named.length ? [named.map((d) => DAY_NAMES[d]).join(', ')] : []), ...(time !== null ? [clock(time)] : [])], { remind: 'on', ...(one ? { remindEach: { ...base.remindEach, ...Object.fromEntries(named.map((d) => [d, time!])) } } : { ...(time !== null ? { remindAt: time } : {}), ...(named.length ? { remindDays: named } : {}) }) });
  }
  return NONE;
}

/* ---------------- the questions, for talking and typing ---------------- */

export type Ask = Readonly<{ title: string; hint: string; example: string; /** Sample voices for the preview: two answers and one that is not an answer. */ samples: readonly [string, string]; unclear: string }>;
export const ASKS: Partial<Record<Step, Ask>> = {
  name: { title: 'What should we call you?', hint: 'First name is plenty.', example: 'Call me Sam', samples: ['Call me Sam', 'My name is Maria'], unclear: 'Um, hello, is this thing on' },
  goals: { title: 'What do you want strength for?', hint: 'Say as many as you like.', example: 'Stairs, and feeling steadier', samples: ['I want the stairs to be easier and to feel steadier', 'I want to keep hiking and get stronger'], unclear: 'Well, let me think about that' },
  before: { title: 'Have you done strength work before?', hint: 'Weights, machines, bands or classes all count.', example: 'On and off, years ago', samples: ['On and off, but not for a few years', 'No, never, I’m new to it'], unclear: 'Hmm, what counts as that' },
  body: { title: 'Your age, height and weight', hint: 'Say them in any order.', example: 'I’m 58, 5 foot 7, 172 pounds', samples: ['I’m fifty-eight, five foot seven, and one hundred seventy-two pounds', 'I’m sixty-four, five foot four and a hundred and forty-five pounds'], unclear: 'It changes all the time' },
  where: { title: 'Where will you train?', hint: 'Any mix of home, gym and outdoors.', example: 'At home, and sometimes the gym', samples: ['Mostly at home, and the gym on weekends', 'At home and in the park'], unclear: 'Wherever works, really' },
  'kit-home': { title: 'What do you have at home?', hint: 'Name everything you own, big or small.', example: 'Dumbbells, bands and a chair', samples: ['Dumbbells, some bands and a sturdy chair', 'I have a full-body trainer and a bench, no kettlebell'], unclear: 'Oh, all sorts of things' },
  'kit-gym': { title: 'What does your gym have?', hint: 'Name what you’d be happy to use.', example: 'Cables, a leg press and dumbbells', samples: ['There’s a leg press, cables and dumbbells', 'Lat pulldown, chest press and a rack'], unclear: 'The usual things, I suppose' },
  'kit-outdoors': { title: 'What can you use outdoors?', hint: 'What’s there, and what you’d bring.', example: 'A park bench, stairs and my bands', samples: ['There’s a park bench and some stairs, and I’d bring bands', 'Just stairs and a pull-up bar'], unclear: 'It depends on the weather' },
  moves: { title: 'Which movements are hard for you?', hint: 'Say what you can’t do, can do with help, or would rather not.', example: 'I can’t get down to the floor', samples: ['I can’t get down to the floor, and I need help with balance', 'I’d rather not do kneeling, everything else is fine'], unclear: 'Some days are better than others' },
  care: { title: 'Anything to be gentle with?', hint: 'Sore, stiff, injured or healing.', example: 'My right knee and my lower back', samples: ['My knees, and my lower back a little', 'Nothing right now'], unclear: 'It comes and goes' },
  'care-check': { title: 'Is any of it new, severe or getting worse?', hint: 'Say yes, no or not sure.', example: 'No, it’s been like this for years', samples: ['No, it’s been like this for years', 'I’m not sure'], unclear: 'It’s just one of those things' },
  doctor: { title: 'Has a doctor told you to avoid anything?', hint: 'A doctor, physical therapist or other clinician.', example: 'No, nothing like that', samples: ['No, nothing like that', 'My doctor said to avoid reaching overhead'], unclear: 'Let me think' },
  days: { title: 'Which days suit you?', hint: 'You can say a length, a time, and which to make harder or lighter.', example: 'Monday, Wednesday and Friday, 30 minutes', samples: ['Monday, Wednesday and Friday, thirty minutes', 'Tuesday and Thursday at six in the evening, make Thursday lighter'], unclear: 'My weeks are a bit all over the place' },
  remind: { title: 'Would you like a reminder?', hint: 'Say a time, and days if you like.', example: 'Quarter to seven in the morning', samples: ['Quarter to seven in the morning', 'Fridays at half past five in the evening'], unclear: 'Not too early, not too late' },
};
