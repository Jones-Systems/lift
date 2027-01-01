// What was said, in the light of the question on screen. understand.ts reads ordinary English about one place; this adds
// several places at once, equipment for each, names, measurements, movements that are hard, and times of day.
import { KITS, LIMITS, PLACES, type Answers, type Gear, type Goal, type How, type Limit, type Place, type TurnId } from './model';
import { KG, NOTHING, answered, bandOf, forPlace, gearPlace, type Slot, type StepId, type Told } from './told';
import { understand } from './understand';

export type Span = Readonly<{ start: number; end: number; slot: Slot }>;
export type HeardNow = Readonly<{
  told: Told; slots: readonly Slot[]; look: 'standard' | 'clear' | null; skip: boolean; urgent: boolean; why: boolean; worse: boolean; note?: string;
  /** These words answer the question on screen. */ answers: boolean;
}>;

const TURN: Readonly<Partial<Record<StepId, TurnId>>> = {
  goal: 'goal', look: 'look', experience: 'experience', care: 'care', check: 'care', age: 'age', place: 'place', 'gear-home': 'place', 'gear-gym': 'place', 'gear-outdoors': 'place', days: 'days', minutes: 'minutes',
};
const plain = (text: string) => text.replace(/[‘’]/g, "'").toLowerCase();
const YES = /^\W*(yes|yeah|yep|yup|sure|ok|okay|please|that's (right|me|it)|right|correct|perfect|of course|go ahead|sounds good)\b/;
const NO = /^\W*(no|nope|nah|not|none|nothing|don't|never)\b/;

/* ---------------- numbers ---------------- */

const ONES: Readonly<Record<string, number>> = Object.fromEntries(['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'].map((w, n) => [w, n]));
const TENS: Readonly<Record<string, number>> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
/** Spoken numbers as digits: "one sixty four" and "a hundred and sixty-four" both become 164. */
export function digits(text: string): string {
  const out: string[] = [];
  let run: number[] = [], hundred = false;
  const flush = () => {
    if (run.length) {
      const [a, b] = run;
      out.push(String(!hundred && run.length === 2 && a > 0 && a < 10 && b >= 10 ? a * 100 + b : run.reduce((x, y) => x + y, 0)));
    }
    run = []; hundred = false;
  };
  for (const raw of plain(text).replace(/(\d)\s*(lbs?|kgs?|cm|ft|in|st)\b/g, '$1 $2').replace(/([a-z])-([a-z])/g, '$1 $2').split(/\s+/)) {
    const w = raw.replace(/[.,!?]+$/, ''), stop = /[.,!?]$/.test(raw);
    const n = ONES[w] ?? TENS[w];
    if (n !== undefined) {
      const last = run[run.length - 1];
      // "thirty four" is one number; "five six" is two.
      if (last === undefined || (last >= 20 && last < 100 && n > 0 && n < 10)) { if (last !== undefined) run[run.length - 1] = last + n; else run.push(n); }
      else if (hundred || (run.length === 1 && last < 10 && n >= 10)) run.push(n);
      else { flush(); run.push(n); }
    } else if (w === 'hundred') { run = [(run[0] ?? 1) * 100]; hundred = true; }
    else if (w === 'and' && hundred) continue;
    else if (w === 'a' && /\bhundred\b/.test(text)) continue;
    else { flush(); out.push(raw); continue; }
    if (stop) { flush(); out.push(raw.slice(-1)); }
  }
  flush();
  return out.join(' ');
}
/** Pounds, or null when it is not a weight a grown person could have. */
export function readWeight(text: string, units: Told['units'] = 'lb'): { lb: number; units: Told['units'] } | null {
  const d = digits(text);
  const stone = /(\d+(?:\.\d+)?) ?(?:stones?|st)\b(?: ?(\d+))?/.exec(d);
  const kg = /(\d+(?:\.\d+)?) ?(?:kg|kgs|kilos?|kilograms?)\b/.exec(d), lb = /(\d+(?:\.\d+)?) ?(?:lbs?|pounds?)\b/.exec(d), bare = /\b(\d{2,3}(?:\.\d+)?)\b/.exec(d);
  const as: Told['units'] = kg ? 'kg' : lb ? 'lb' : units;
  const value = stone ? Number(stone[1]) * 14 + Number(stone[2] ?? 0) : kg ? Number(kg[1]) / KG : lb ? Number(lb[1]) : bare ? (units === 'kg' ? Number(bare[1]) / KG : Number(bare[1])) : NaN;
  return value >= 60 && value <= 700 ? { lb: value, units: as } : null;
}
/** Inches, or null. */
export function readHeight(text: string, units: Told['units'] = 'lb'): number | null {
  const d = digits(text);
  const feet = /(\d)\s*(?:'|feet|foot|ft)\.?\s*(?:and )?(\d{1,2})?(?:\s*(?:"|''|inches|inch|in)\b)?/.exec(d), metres = /\b([12])[.,](\d{1,2})\s*(?:m|metres?|meters?)?\b/.exec(d);
  const cm = /\b(\d{3})\s*(?:cm|centimetres?|centimeters?)?\b/.exec(d), inches = /\b(\d{2})\s*(?:inches|inch|in)\b/.exec(d), pair = /\b([4-7]) (\d{1,2})\b/.exec(d);
  const value = feet ? Number(feet[1]) * 12 + Number(feet[2] ?? 0) : inches ? Number(inches[1]) : metres ? (Number(metres[1]) * 100 + Number(metres[2].padEnd(2, '0'))) / 2.54 : cm ? Number(cm[1]) / 2.54
    : pair && units === 'lb' ? Number(pair[1]) * 12 + Number(pair[2]) : NaN;
  return value >= 48 && value <= 90 ? Math.round(value * 2) / 2 : null;
}
/** Minutes after midnight, to the nearest quarter of an hour. */
export function readTime(text: string): number | null {
  const d = digits(text).replace(/\bhalf past (\d+)/, '$1:30').replace(/\bquarter past (\d+)/, '$1:15').replace(/\bquarter (?:to|of) (\d+)/, (_, h: string) => `${Number(h) === 1 ? 12 : Number(h) - 1}:45`);
  if (/\b(noon|midday|lunch ?time)\b/.test(d)) return 720;
  const m = /\b(\d{1,2})(?:[:. ](\d{2}))?\s*(a\.?m\b|p\.?m\b|o'?clock)?/.exec(d);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (h > 23 || min > 59) return null;
  const pm = /^p/.test(m[3] ?? '') || /\b(evening|afternoon|tonight|night)\b/.test(d), am = /^a/.test(m[3] ?? '') || /\bmorning\b/.test(d);
  if (pm && h < 12) h += 12; else if (am && h === 12) h = 0; else if (!pm && !am && h > 0 && h < 6) h += 12; // "five" means the afternoon
  return Math.round((h * 60 + min) / 15) * 15 % 1440;
}
function readYears(text: string, asked: boolean): number | null {
  const d = digits(text), born = /\b(19[2-9]\d|20[01]\d)\b/.exec(d);
  if (born && asked) { const n = new Date().getFullYear() - Number(born[1]); return n >= 13 && n <= 115 ? n : null; }
  const m = (asked ? /\b(1[3-9]|[2-9]\d|10\d)\b(?!\s*(?:s\b|'s|minutes|mins?|lbs?|pounds|kg|days|ish))/ : /\bi(?:'m| am) (?:nearly |almost |about )?(1[3-9]|[2-9]\d|10\d)\b(?!\s*(?:s\b|'s|minutes|lbs?|pounds|kg|percent|days))/).exec(d);
  return m ? Number(m[1]) : null;
}

/* ---------------- names ---------------- */

const NOT_A_NAME = new Set('the a an my me is it and but so well um uh er hello hi hey yes no please sure ok okay just call name not here good fine from in at on to of for with want would like rather say i you that this coach form'.split(' '));
export function readName(text: string): string | null {
  const clean = text.replace(/[’]/g, "'").trim();
  const led = [...clean.matchAll(/\b(?:call me|name is|name's|known as|go by|i'm|i am|it's|this is|prefer|make it)\s+([\p{L}][\p{L}'-]*)/giu)].map((m) => m[1]).filter((w) => !NOT_A_NAME.has(w.toLowerCase()));
  const words = clean.replace(/[^\p{L}' -]/gu, ' ').split(/\s+/).filter(Boolean);
  const bare = words.length > 0 && words.length <= 3 && words.every((w) => !NOT_A_NAME.has(w.toLowerCase())) ? words.join(' ') : null;
  const name = led[led.length - 1] ?? bare;
  return name ? name.replace(/(^|[\s-])\p{Ll}/gu, (x) => x.toUpperCase()).slice(0, 40) : null;
}

/* ---------------- places and equipment ---------------- */

const WHERE: readonly (readonly [Place, RegExp])[] = [
  ['home', /\b(home gym|home|house|garage|basement|living room|lounge|bedroom|spare room|apartment|flat)\b/g], ['gym', /\b(gym|the y\b|ymca|leisure cent(?:er|re)|fitness cent(?:er|re)|health club)\b/g],
  ['outdoors', /\b(outdoors|outside|park|garden|back ?yard|yard|beach|trail|woods)\b(?! (?:bench|bars?))/g],
];
const DENIED = /\b(not|no|don't|never|hate|without|except|isn't|can't|instead of|rather than)\b[^.,;]*$/;
function readPlaces(text: string): Place[] {
  const t = plain(text).replace(/\bhome gym\b/g, 'home');
  const found = WHERE.filter(([, rx]) => [...t.matchAll(rx)].some((m) => !DENIED.test(t.slice(0, m.index)))).map(([id]) => id);
  if (/\b(all (three|of (them|those))|anywhere|everywhere|any of (them|those))\b/.test(t)) return PLACES.map((o) => o.id);
  return found.length ? found : /\bboth\b/.test(t) ? ['home', 'gym'] : [];
}
const MORE_KIT: readonly (readonly [Gear, RegExp])[] = [
  ['barbell', /\b(barbells?|(weight )?plates|olympic bar)\b/], ['rack', /\b((squat|power|half) (rack|cage)|rack)\b/], ['trainer', /\b(full[- ]body (trainer|machine)|functional trainer|all[- ]in[- ]one|multi ?gym|bowflex|tonal|total gym|home gym machine)\b/],
  ['cable', /\b(cables?( (machine|tower|station)s?)?|pulleys?)\b/], ['legpress', /\bleg press\b/], ['smith', /\bsmith( machine)?\b/], ['machines', /\b((weight|resistance|exercise) machines|machines)\b/], ['pullup', /\b(pull|chin)[- ]?up bar\b/],
  ['straps', /\b(trx|suspension (straps|trainer)|straps)\b/], ['parkbars', /\b(park|parallel|monkey|calisthenics) bars?\b/], ['steps', /\b(steps|stairs|hill)\b/], ['cardio', /\b(treadmill|(exercise |stationary )?bike|rower|rowing machine|elliptical|peloton)\b/],
  ['bench', /\bbench(es)?\b/], ['kettlebell', /\bkettle ?bells?\b/], ['dumbbells', /\bdumb ?bells?\b/],
];
const MOST = /\b(everything|most (gym )?(equipment|things|stuff|machines)|all of (it|them|that)|full gym|the (usual|lot|works)|you name it|well equipped)\b/;
/** Equipment in one part of what was said. */
function readKit(text: string, place: Place, now: readonly Gear[]): Gear[] {
  const t = plain(text);
  const known: Answers = { ...forPlace(NOTHING), place: 'home', gear: now.filter((g) => g !== 'full') };
  const patch = understand(text, 'place', known).patch.gear;
  const allowed = new Set(KITS[place].map((o) => o.id));
  if (place === 'gym' && MOST.test(t)) return ['full'];
  const more = MORE_KIT.filter(([id, rx]) => { const m = rx.exec(t); return m && allowed.has(id) && !DENIED.test(t.slice(0, m.index)); }).map(([id]) => id);
  const gone = MORE_KIT.filter(([, rx]) => { const m = rx.exec(t); return m && DENIED.test(t.slice(0, m.index)); }).map(([id]) => id);
  const base = patch ?? now;
  if (patch?.length === 1 && patch[0] === 'none' && !more.length) return ['none'];
  return [...new Set([...base.filter((g) => allowed.has(g) && (!more.length || (g !== 'none' && g !== 'full'))), ...more])].filter((g) => !gone.includes(g));
}

/* ---------------- movements that are hard ---------------- */

const HARD: readonly (readonly [Limit, RegExp])[] = [
  ['doctor', /\b(doctor|physio\w*|surgeon|therapist|consultant|nurse)\b.*\b(avoid|not to|told|said|says|shouldn't)\b/], ['floor', /\b(floor|ground)\b|\bget(ting)? (back )?up from\b/], ['kneel', /\b(kneel\w*|on my knees)\b/], ['lie', /\b(lie|lying|laying|lay) (down|flat|on)\b/],
  ['overhead', /\b(overhead|above my head|over my head|reach(ing)? up)\b/], ['bend', /\b(bend\w*|stoop\w*)\b/], ['grip', /\b(grip\w*|hold(ing)? (things|weights|on tight)|opening jars)\b/], ['stand', /\bstand(ing)?\b(?! up)/], ['balance', /\b(balanc\w*|wobbl\w*|one leg)\b/],
];
const howOf = (t: string): How | null => (/\b(rather not|don't (like|want|enjoy)|prefer not|hate)\b/.test(t) ? 'rather' : /\b(help|a hand|support|something to hold|hold(ing)? on|slowly|with a chair)\b/.test(t) ? 'help'
  : /\b(can't|cannot|can not|unable|impossible|not possible|couldn't|never|no longer|not able)\b/.test(t) ? 'cant' : null);
function readLimits(text: string, t: Told): Told['limits'] | null {
  const said = plain(text);
  const how: Partial<Record<Limit, How | null>> = {};
  let doctor = '', last: How | null = null;
  for (const part of said.split(/[.;]|,? but |,? and (?=i\b|i'd\b|my\b|the\b)|, (?=i\b|i'd\b|my\b)/)) {
    const manner: How | null = howOf(part) ?? (/\b(hard|difficult|trouble|struggle|tricky|painful)\b/.test(part) ? null : last);
    for (const [id, rx] of HARD) if (rx.test(part) && (id === 'doctor' || !HARD[0][1].test(part))) how[id] = id === 'doctor' ? 'cant' : manner;
    if (HARD[0][1].test(part)) doctor = /\b(?:avoid|not to|shouldn't)\s+(.+)$/.exec(part)?.[1]?.trim().slice(0, 80) ?? '';
    last = manner;
  }
  if (Object.keys(how).length) return { state: 'some', how, doctor: doctor || t.limits.doctor };
  return NO.test(said) || /\b(all (fine|good|of them)|everything|no problem|no trouble|i can do)\b/.test(said) ? { state: 'none', how: {}, doctor: '' } : null;
}

/* ---------------- all together ---------------- */

const SLOTS: readonly Slot[] = ['name', 'goal', 'experience', 'care', 'limits', 'age', 'height', 'weight', 'place', 'gear-home', 'gear-gym', 'gear-outdoors', 'days', 'minutes', 'remind'];
const valueOf = (slot: Slot, t: Told): unknown => {
  const place = slot.startsWith('gear-') ? (slot.slice(5) as Place) : null;
  if (place) return t.gear[place] ?? [];
  switch (slot) {
    case 'goal': return [t.goals, t.goalWords];
    case 'place': return t.places;
    case 'age': return [t.age, t.years];
    case 'weight': return [t.weight, t.units];
    default: return t[slot as keyof Told];
  }
};

export function hear(text: string, step: StepId, base: Told): HeardNow {
  const turn = TURN[step], known = forPlace(base, gearPlace(step) ?? base.places[0] ?? null);
  // On questions of its own, other topics are left alone: "call me May" is not a month and "160" is not a day.
  const read = understand(text, turn ?? 'goal', known);
  const flat = plain(text);
  let t = base, look: HeardNow['look'] = null, skip = turn ? read.skip : /\b(rather not|prefer not|skip|none of your business|no comment)\b/.test(flat), confirmed = false;
  const set = (patch: Partial<Told>) => { t = { ...t, ...patch }; };

  if (turn) {
    const p = read.patch;
    look = read.look;
    if (p.goals) set({ goals: p.goals, goalWords: p.goalWords ?? null, goalFrom: p.goalWords ? p.goals : [] });
    if (p.experience) set({ experience: p.experience });
    if (p.care) set({ care: p.care });
    if (p.days) set({ days: p.days });
    if (p.minutes) set({ minutes: p.minutes });
    const years = readYears(text, step === 'age');
    if (years !== null && (p.age || step === 'age')) set({ years, age: bandOf(years) });
    else if (p.age) set({ age: p.age, years: null });
    if (step === 'place' || gearPlace(step)) {
      const here = readPlaces(text), adds = /\b(also|too|as well|plus|and the|sometimes)\b/.test(flat) && base.places.length > 0;
      if (step === 'place' && here.length) set({ places: PLACES.map((o) => o.id).filter((id) => here.includes(id) || (adds && base.places.includes(id))) });
      // Equipment belongs to the place it was said with: "dumbbells at home, and the gym has everything".
      let at: Place = gearPlace(step) ?? here[0] ?? base.places[0] ?? 'home';
      for (const part of text.split(/[.;,]|\band (?=the gym|at the gym|at home|outdoors|outside|the park)/i)) {
        const named = readPlaces(part)[0];
        if (named && (step === 'place' || named !== at) && (named !== 'outdoors' || step === 'place')) at = named;
        const now = t.gear[at] ?? [], kit = readKit(part, at, now);
        if (kit.join() !== now.join()) set({ gear: { ...t.gear, [at]: kit } });
      }
      const home = gearPlace(step);
      if (home && NO.test(flat) && !(t.gear[home]?.length)) set({ gear: { ...t.gear, [home]: ['none'] } });
    } else {
      if (p.place && !t.places.includes(p.place)) set({ places: PLACES.map((o) => o.id).filter((id) => id === p.place || t.places.includes(id)) });
      const at = p.place ?? base.places[0] ?? 'home';
      if (p.gear && at !== 'gym') set({ gear: { ...t.gear, [at]: p.gear } });
    }
  }
  switch (step) {
    case 'name': { const name = readName(text); if (name) set({ name, noName: false }); else if (base.name && YES.test(flat)) confirmed = true; break; }
    case 'first': {
      const first = understand(text, 'goal', known).patch.goals?.find((g: Goal) => base.goals.includes(g));
      if (first) set({ goals: [first, ...base.goals.filter((g) => g !== first)] }); else if (/\b(same|equal|all|none|no)\b/.test(flat)) confirmed = true;
      break;
    }
    case 'condition': {
      const no = /\b(not yet|haven't|hasn't|no|i'll ask|going to ask|don't know|not sure)\b/.test(flat);
      if (no || YES.test(flat) || /\b(agreed|said (yes|it's fine|ok)|happy for me|cleared me|they have|she has|he has)\b/.test(flat)) set({ care: { ...base.care, cleared: !no } });
      break;
    }
    case 'limits': case 'how': {
      const limits = readLimits(text, base);
      if (limits && step === 'limits') set({ limits });
      else if (limits?.state === 'some') set({ limits: { ...base.limits, how: { ...base.limits.how, ...Object.fromEntries(Object.entries(limits.how).filter(([, how]) => how)) } } });
      else if (step === 'how') { const how = howOf(flat); if (how) set({ limits: { ...base.limits, how: Object.fromEntries(Object.entries(base.limits.how).map(([id, now]) => [id, id === 'doctor' ? now : how])) } }); }
      break;
    }
    case 'health': {
      if (/\b(myself|no|not|rather|type|tell you)\b/.test(flat)) set({ health: 'skip' }); else if (YES.test(flat) || /\b(health|fill|use it|do it)\b/.test(flat)) set({ health: 'use' });
      break;
    }
    case 'body': case 'height': case 'weight': {
      const weight = step === 'height' ? null : /\b(weigh|pounds|lbs?|kg|kilos?|stone)\b/.test(flat) || step === 'weight' ? readWeight(text, base.units) : null;
      const height = step === 'weight' ? null : readHeight(text, base.units);
      if (weight) set({ weight: weight.lb, units: weight.units });
      if (height) set({ height });
      if (step === 'body') { const years = readYears(text, false); if (years !== null) set({ years, age: bandOf(years) }); if (YES.test(flat)) confirmed = true; }
      break;
    }
    case 'remind': {
      const at = readTime(text);
      if (at !== null) set({ remind: { on: true, at } }); else if (NO.test(flat) || /\b(off|no thanks|not now)\b/.test(flat)) set({ remind: { on: false, at: base.remind?.at ?? 1050 } });
      break;
    }
    default:
  }
  const slots = SLOTS.filter((slot) => JSON.stringify(valueOf(slot, t)) !== JSON.stringify(valueOf(slot, base)));
  const own = !!text.trim() && (confirmed || look !== null || (t !== base && answered(step, t) && ownChanged(step, slots, t, base)));
  return { told: t, slots, look, skip: skip && !own, urgent: read.urgent || understand(text, 'care', known).urgent, why: read.asksWhy, worse: !!read.worse || (t.care.worsening === 'yes' && base.care.worsening !== 'yes'), note: turn ? read.note : undefined, answers: own };
}
function ownChanged(step: StepId, slots: readonly Slot[], t: Told, base: Told): boolean {
  switch (step) {
    case 'first': return slots.includes('goal');
    case 'check': case 'condition': return slots.includes('care');
    case 'how': return slots.includes('limits');
    case 'health': return t.health !== base.health;
    case 'body': return slots.length > 0;
    default: return slots.includes(step as Slot);
  }
}
/** Names for a movement, for reading back what was heard. */
export const limitName = (id: Limit): string => LIMITS.find((o) => o.id === id)?.say ?? id;
