// Turns what someone said or typed into an answer for the question they are on. Pure and local. It never guesses past
// what the words say: without a match it answers null, and the page asks again in its own words.
import { AREAS, DAY_KEYS, DAY_NAMES, GOALS, heightLabel, listed, MINUTE_CHOICES, spreadDays, STARTS, timeLabel, weightIn, weightKgOf, type Answers, type DayKey, type Goal, type InjuryArea, type StepId } from '../model';
import { GEAR, gearIn, PLACES, type Place } from '../gear';
import { levelIn, LEVELS, limitsIn, LIMITS, type Limits } from '../limits';
import { LIGHT_NAMES, SIZE_NAMES, type LightId, type SizeStep } from '../tokens';

export type Heard = Readonly<{ patch: Partial<Answers>; /** The answer in words, to check before using it. */ said: string }>;

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/** Every number in a sentence, in order, written or spoken: "a hundred and sixty-eight" is 168, "one sixty eight" too. */
export function numbersIn(text: string): number[] {
  const out: number[] = [];
  let now: number | null = null, tens = false;
  const end = () => { if (now !== null) out.push(now); now = null; tens = false; };
  const parts = text.toLowerCase().replace(/[‐-–-]/g, ' ').match(/\d+(?:\.\d+)?|[a-z]+/g) ?? [];
  parts.forEach((word, i) => {
    if (/^\d/.test(word)) { end(); out.push(Number(word)); return; }
    const one = ONES.indexOf(word), ten = TENS.indexOf(word, 2);
    if (word === 'hundred') { now = (now ?? 1) * 100; tens = false; return; }
    if (word === 'a' && parts[i + 1] === 'hundred') { end(); now = 1; return; }
    if (word === 'and' && now !== null && now % 100 === 0) return;
    if (ten > 0) {
      // "one sixty" is how people say 160.
      if (now !== null && now > 0 && now < 10) now = now * 100 + ten * 10; else if (now !== null && now >= 100 && now % 100 === 0) now += ten * 10; else { end(); now = ten * 10; }
      tens = true; return;
    }
    if (one >= 0) {
      if (now !== null && ((tens && one > 0 && one < 10) || (now >= 100 && now % 100 === 0))) { now += one; tens = false; } else { end(); now = one; }
      return;
    }
    end();
  });
  end();
  return out;
}

const RATHER = /rather not|prefer not|don.?t want to (say|tell)|skip|none of your/;
const UNSURE = /not sure|unsure|don.?t know|no idea|maybe/;
const NO = /^(no|nope|nah|not|none|nothing|no thanks)\b|\b(nothing|none|no thank)/;
const YES = /\b(yes|yeah|yep|yup|sure|please|ok|okay|go ahead)\b/;

export function weightFrom(text: string, unit: Answers['unit']): { kg: number; unit: Answers['unit'] } | null {
  const said = text.toLowerCase();
  const value = numbersIn(said)[0];
  const own = /kilo|\bkgs?\b/.test(said) ? 'kg' : /pound|\blbs?\b/.test(said) ? 'lb' : unit;
  if (value === undefined) return null;
  const kg = weightKgOf(value, own);
  return kg >= 27 && kg <= 320 ? { kg, unit: own } : null;
}

export function heightFrom(text: string, unit: Answers['unit']): number | null {
  const said = text.toLowerCase(), numbers = numbersIn(said);
  const [first, second = 0] = numbers;
  if (first === undefined) return null;
  const metres = /\bm(et(er|re)s?)?\b/.test(said) && first > 1 && first < 2.5;
  const cm = metres ? first * 100 + (second && Number.isInteger(first) ? second : 0) : /cm|centi/.test(said) || (first > 100 && first < 230) ? first : /inch/.test(said) && !/f(oo|ee)?t/.test(said) && first > 40 ? first * 2.54 : unit === 'kg' && first > 100 ? first : first >= 3 && first <= 7 && second < 12 ? (first * 12 + second) * 2.54 : null;
  return cm !== null && cm >= 110 && cm <= 230 ? cm : null;
}

export function timeFrom(text: string): number | null {
  const said = text.toLowerCase().replace(/([ap])\.?\s?m\b\.?/g, '$1m');
  if (/\bnoon|midday\b/.test(said)) return 720;
  if (/\bmidnight\b/.test(said)) return 0;
  const clock = said.match(/(\d{1,2})[:.](\d{2})/);
  const numbers = clock ? [Number(clock[1]), Number(clock[2])] : numbersIn(said);
  let [hour, minute = 0] = numbers;
  if (hour === undefined) return null;
  // "Nine thirty" reads as 930.
  if (hour >= 100) { minute = hour % 100; hour = Math.floor(hour / 100); }
  if (/half past/.test(said)) minute = 30; else if (/quarter past/.test(said)) minute = 15; else if (/quarter to/.test(said)) { hour -= 1; minute = 45; }
  const late = /pm\b|afternoon|evening|tonight|night/.test(said), early = /am\b|morning/.test(said);
  if (late && hour < 12) hour += 12;
  if (early && hour === 12) hour = 0;
  // Without "morning" or "evening", the small hours are not what anyone means.
  if (!late && !early && !clock?.[0].startsWith('0') && hour > 0 && hour < 6) hour += 12;
  return hour >= 0 && hour < 24 && minute >= 0 && minute < 60 ? hour * 60 + minute : null;
}

export function nameFrom(text: string): string | null {
  const plain = text.trim().replace(/[.!,]+$/, '').replace(/^(hi|hello|hey)[,\s]+/i, '').replace(/^(my name is|my name’s|my name's|the name is|you can call me|please call me|call me|i am|i’m|i'm|it’s|it's|it is|this is|just)\s+/i, '').trim();
  if (!plain || plain.length > 60 || RATHER.test(text.toLowerCase())) return null;
  return plain.split(/\s+/).slice(0, 4).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

const GOAL_WORDS: readonly [Goal, RegExp][] = [
  ['steady', /stair|steady|steadier|balance|fall/], ['carry', /carry|grocer|shopping|bags|lift things|luggage/], ['rise', /chair|getting up|get up|standing up|stand up|sofa|couch/], ['active', /walk|hik|sport|golf|tennis|keep up|kids|grandchild|travel/],
  ['ease', /bend|reach|stiff|flexib|tie my|move better|comfort/], ['keep', /keep (my|some)? ?muscle|older|age|aging|muscle loss|bone/], ['strong', /stronger|strength|strong|muscle|lift more/],
];
const AREA_WORDS: readonly [InjuryArea, RegExp][] = [
  ['neck', /\bneck/], ['shoulder', /shoulder|rotator/], ['upper-back', /upper back/], ['lower-back', /lower back|low back|bad back|my back\b|sciatica/], ['elbow-wrist', /elbow|wrist|hand\b|thumb/], ['hip', /\bhips?\b/], ['knee', /knee/], ['ankle-foot', /ankle|foot|feet|heel|toe/],
];
const DAYS: readonly [DayKey, RegExp][] = DAY_KEYS.map((key) => [key, new RegExp(`\\b(${DAY_NAMES[key].toLowerCase()}|${key})s?\\b`)]);

export function hear(step: StepId, text: string, a: Answers): Heard | null {
  const said = text.toLowerCase().replace(/’/g, '\'').trim();
  if (!said) return null;
  switch (step) {
    case 'hello': {
      const size: number | null = /largest|biggest|as big/.test(said) ? 3 : /standard|normal|smallest/.test(said) ? 0 : /bigger|larger|too small/.test(said) ? Math.min(3, a.size + 1) : /smaller|too big/.test(said) ? Math.max(0, a.size - 1) : /\blarge\b/.test(said) ? 1 : /good|fine|right|comfortable|perfect/.test(said) ? a.size : null;
      return size === null ? null : { patch: { size: size as SizeStep }, said: `${SIZE_NAMES[size]} words` };
    }
    case 'light': {
      const light: LightId | null = /bold|clear|contrast|white/.test(said) ? 'clear' : /evening|warm|soft|glare|night/.test(said) ? 'evening' : /day|paper|first/.test(said) ? 'daylight' : null;
      return light && { patch: { light }, said: LIGHT_NAMES[light].title };
    }
    case 'name': { const name = nameFrom(text); return name ? { patch: { name }, said: name } : null; }
    case 'goal': {
      const found = GOAL_WORDS.filter(([, pattern]) => pattern.test(said)).map(([id]) => id);
      const goals: Goal[] = found.length ? found : UNSURE.test(said) ? ['unsure'] : [];
      return goals.length ? { patch: { goals }, said: GOALS.filter((goal) => goals.includes(goal.id)).map((goal) => goal.title).join('\n') } : null;
    }
    case 'start': {
      const start = /most weeks|every week|regular|all the time|(two|three|four|2|3|4) (times|days)|i do\b/.test(said) ? 'regular' : /before|used to|a bit|a little|some|years ago|once|on and off/.test(said) ? 'returning' : /never|new|first time|beginner|not really|^no\b/.test(said) ? 'new' : null;
      return start && { patch: { start }, said: STARTS.find((item) => item.id === start)?.title ?? '' };
    }
    case 'health': return NO.test(said) || /myself|by hand|enter/.test(said) ? { patch: { health: 'no' }, said: 'I’ll enter them myself' } : YES.test(said) || /apple|health|use it/.test(said) ? { patch: { health: 'yes' }, said: 'Use Apple Health' } : null;
    case 'weight': {
      if (RATHER.test(said)) return { patch: { weightKg: null, kept: keep(a, 'weight') }, said: 'You’d rather not say' };
      const found = weightFrom(said, a.unit);
      return found && { patch: { weightKg: found.kg, unit: found.unit, kept: drop(a, 'weight') }, said: `${weightIn(found.kg, found.unit)} ${found.unit === 'kg' ? 'kilograms' : 'pounds'}` };
    }
    case 'tall': {
      if (RATHER.test(said)) return { patch: { heightCm: null, kept: keep(a, 'height') }, said: 'You’d rather not say' };
      const cm = heightFrom(said, a.unit);
      return cm === null ? null : { patch: { heightCm: cm, kept: drop(a, 'height') }, said: heightLabel(cm, a.unit) };
    }
    case 'age': {
      if (RATHER.test(said)) return { patch: { age: null, kept: keep(a, 'age') }, said: 'You’d rather not say' };
      const age = numbersIn(said).find((n) => n >= 18 && n <= 110);
      return age === undefined ? null : { patch: { age: Math.round(age), kept: drop(a, 'age') }, said: `${Math.round(age)} years old` };
    }
    case 'care': {
      const areas = AREA_WORDS.filter(([, pattern]) => pattern.test(said)).map(([id]) => id);
      if (areas.length) return { patch: { areas, careNone: false, worsening: null }, said: AREAS.filter((area) => areas.includes(area.key)).map((area) => area.label).join('\n') };
      return NO.test(said) || /\bfine\b|all good/.test(said) ? { patch: { careNone: true, areas: [], worsening: null }, said: 'Nothing right now' } : null;
    }
    case 'care-check': {
      // Only a plain "no" counts as no. Anything mixed is left for the person to say again.
      const parts = said.split(/[,.;]|\bbut\b|\band\b/).map((part) => part.trim()).filter(Boolean);
      const denied = (part: string) => /^no\b|\b(not|isn't|hasn't)\b.*\b(new|severe|worse|worsening)\b|\bsame\b|a while|for years|long time/.test(part);
      const calm = parts.some(denied), worse = parts.some((part) => !denied(part) && /\b(new|severe|worse|worsening|yes|yeah)\b/.test(part));
      const worsening = UNSURE.test(said) ? 'unsure' : calm && !worse ? 'no' : worse && !calm ? 'yes' : null;
      return worsening && { patch: { worsening }, said: worsening === 'no' ? 'No, it’s been like this a while' : worsening === 'yes' ? 'Yes' : 'Not sure' };
    }
    case 'limits': {
      const limits: Record<string, string> = {};
      // Each part of a sentence carries its own "can't", "with help" or "rather not"; a part without one shares the one before.
      let level = levelIn(said);
      for (const part of said.split(/[,.;]|\bbut\b|\band i\b/)) {
        if (/can't|cannot|can not|help|support|rather not|don't (like|want)|slowly/.test(part)) level = levelIn(part);
        for (const id of limitsIn(part)) limits[id] = level;
      }
      const ids = LIMITS.filter((item) => limits[item.id]);
      if (ids.length) return { patch: { limits: { ...a.limits, ...(limits as Limits) }, limitsNone: false }, said: ids.map((item) => `${item.title}: ${LEVELS.find((one) => one.id === limits[item.id])?.label.toLowerCase().replace(/^i/, 'I')}`).join('\n') };
      return NO.test(said) || /can do (them )?all|all fine/.test(said) ? { patch: { limits: {}, limitsNone: true }, said: 'None of these are hard for me' } : null;
    }
    case 'doctor': return /^(no|nope|nothing|none|never|not that)\b/.test(said) && !limitsIn(said).length ? { patch: { doctor: 'no', doctorNote: '' }, said: 'No' } : /^(yes|yeah)[.!]?$/.test(said) ? { patch: { doctor: 'yes' }, said: 'Yes' } : { patch: { doctor: 'yes', doctorNote: text.trim().replace(/^(yes|yeah)[,.\s]+/i, '') }, said: text.trim().replace(/^(yes|yeah)[,.\s]+/i, '') };
    case 'week': {
      const named = DAYS.filter(([, pattern]) => pattern.test(said)).map(([id]) => id);
      const range = /weekend/.test(said) ? (['sat', 'sun'] as const) : /weekday/.test(said) ? (['mon', 'tue', 'wed', 'thu', 'fri'] as const) : null;
      const count = /twice/.test(said) ? 2 : numbersIn(said).find((n) => n >= 1 && n <= 7);
      const days = named.length || range ? DAY_KEYS.filter((day) => named.includes(day) || range?.some((other) => other === day)) : count ? spreadDays([], count) : [];
      return days.length ? { patch: { days }, said: listed(days.map((day) => DAY_NAMES[day])) } : null;
    }
    case 'time': {
      const value = /half (an )?hour/.test(said) ? 30 : /three quarters/.test(said) ? 45 : /an hour|one hour/.test(said) ? 60 : numbersIn(said)[0];
      if (!value || value < 5 || value > 120) return null;
      const near = MINUTE_CHOICES.reduce((best, item) => (Math.abs(item.minutes - value) < Math.abs(best.minutes - value) ? item : best));
      return { patch: { minutes: near.minutes }, said: near.minutes === value ? `${value} minutes` : `${near.minutes} minutes, the closest to ${value}` };
    }
    case 'place': {
      const everywhere = /everywhere|all (three|of them)|anywhere/.test(said);
      const places: Place[] = PLACES.map((place) => place.id).filter((id) => everywhere || (id === 'home' ? /home|house|garage|basement/ : id === 'gym' ? /\bgym|fitness|health club/ : /outdoor|outside|park|yard|garden/).test(said));
      return places.length ? { patch: { places }, said: listed(PLACES.filter((place) => places.includes(place.id)).map((place) => place.title)) } : null;
    }
    case 'kit-home': case 'kit-gym': case 'kit-outdoors': {
      const place = step.slice(4) as Place, gear = gearIn(said, place);
      if (!gear.length && !NO.test(said)) return null;
      return { patch: { gear: { ...a.gear, [place]: gear } }, said: gear.length ? gear.map((id) => GEAR[id].label).join('\n') : 'Nothing, just me' };
    }
    case 'remind': {
      if (/^(no|nope|not|don't)\b/.test(said)) return { patch: { remind: 'no' }, said: 'No reminders' };
      const at = timeFrom(said);
      return at !== null ? { patch: { remind: 'yes', remindAt: at }, said: `Yes, at ${timeLabel(at)}` } : YES.test(said) ? { patch: { remind: 'yes' }, said: 'Yes. Next, choose a time' } : null;
    }
    default: return null;
  }
}

type Kept = Answers['kept'][number];
export const keep = (a: Answers, item: Kept): Answers['kept'] => [...a.kept.filter((one) => one !== item), item];
export const drop = (a: Answers, item: Kept): Answers['kept'] => a.kept.filter((one) => one !== item);

/** Steps that take a spoken or typed answer, and the words their sample voice says in a preview. */
export const SAMPLE_WORDS: Readonly<Partial<Record<StepId, string>>> = {
  hello: 'A bit bigger please', light: 'The warm one with less glare', name: 'You can call me Sam', goal: 'I want to get stronger and feel steadier on the stairs', start: 'I did some before, years ago', health: 'No, I’ll enter them myself',
  weight: 'I’m about a hundred and sixty-eight pounds', tall: 'Five foot seven', age: 'I’m fifty-eight', care: 'My left knee and my lower back', 'care-check': 'No, it’s been the same for years',
  limits: 'I can’t get down to the floor, and I need help reaching overhead', doctor: 'Yes, nothing overhead since my shoulder surgery', week: 'Monday, Wednesday and Friday', time: 'Half an hour', place: 'At home and sometimes in the park',
  'kit-home': 'I have a chair, some dumbbells and an exercise bike', 'kit-gym': 'Dumbbells, benches and a cable machine', 'kit-outdoors': 'There’s a bench and some steps', remind: 'Yes, at half past nine in the morning',
};
/** What to try when the words don't match an answer. */
export const TRY_SAYING: Readonly<Partial<Record<StepId, string>>> = {
  hello: '“Bigger” or “smaller”', light: '“Bold and clear”', name: '“Call me Sam”', goal: '“Get stronger” or “not sure yet”', start: '“I’m new to it”', health: '“Yes” or “no”', weight: '“One hundred sixty-eight pounds”', tall: '“Five foot seven”', age: '“Fifty-eight”',
  care: '“My knee” or “nothing right now”', 'care-check': '“No”, “yes” or “not sure”', limits: '“I can’t kneel” or “none of these”', doctor: '“No”, or what you were told to avoid', week: '“Monday and Thursday”', time: '“Thirty minutes”', place: '“Home and the gym”',
  'kit-home': '“Dumbbells and bands”, or “nothing”', 'kit-gym': '“Dumbbells and a cable machine”', 'kit-outdoors': '“A bench and some steps”', remind: '“Nine thirty in the morning”, or “no”',
};
