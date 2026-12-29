// Words and markup for the Guided website, shared by the static build and the browser so both always match.
// Every session, week and number here is a made-up example.
import {BASE, EQUIPMENT, MINUTES, buildSession, normalize} from './session-model.mjs';

const esc = value => String(value).replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
const usual = buildSession(BASE);
const usualPart = id => usual.blocks.find(block => block.id === id);
const lower = text => text.charAt(0).toLowerCase() + text.slice(1);
const carryOf = state => lower(EQUIPMENT[state.equipment].carry);

/** The light on the page. One quiet tone at a time, chosen by the kind of day. */
export const lightFor = state => state.mode === 'calm' ? 'calm' : state.equipment === 'bodyweight' ? 'free' : state.minutes === 20 ? 'short' : 'usual';

export const modeAnswer = {strength: 'Strength', calm: 'Something calmer'};
export const equipmentAnswer = {gym: 'A gym', dumbbells: 'Dumbbells', bodyweight: 'No equipment'};
const place = {gym: 'at the gym', dumbbells: 'with dumbbells', bodyweight: 'with no equipment'};

/** One line that says how today differs from the usual 35 minutes. */
export function changeLine(input) {
  const state = normalize(input);
  if (state.mode === 'calm') return `${state.minutes} calmer minutes. Strength moves to Thursday.`;
  const swapped = state.equipment !== BASE.equipment;
  if (state.minutes === 20) return `15 minutes shorter${swapped ? `, ${place[state.equipment]}` : ''}. The ${carryOf(state)} moves to Friday.`;
  if (state.minutes === 50) return `15 minutes longer${swapped ? `, ${place[state.equipment]}` : ''}. With single-leg work and easy movement added.`;
  return swapped ? `The same session, ${place[state.equipment]}.` : 'The usual Wednesday, unchanged.';
}

/** Why the session looks the way it does, in everyday words. */
export function reasonLine(input) {
  const state = normalize(input);
  if (state.mode === 'calm') return 'Nothing here needs equipment. A mat or a carpet is enough.';
  if (state.minutes === 20) return 'The three main exercises matter most, so they stay.';
  if (state.minutes === 50) return 'The extra time adds variety, not more of the same.';
  if (state.equipment === 'gym') return 'Each exercise has a machine or cable version.';
  if (state.equipment === 'bodyweight') return 'Each exercise has a version that uses your own weight.';
  return 'Thirty-five minutes fits the full plan for the day.';
}

/** What each exercise is, for someone who has never heard its name. A description, not instruction. */
const plain = {
  'Goblet squat': 'A squat, holding one weight close to your chest.', 'Leg press': 'Pushing a weight away with your legs, sitting down.', 'Chair squat': 'Sitting down to a chair and standing up again.',
  'One-arm row': 'Leaning on a bench and drawing a weight up to your side.', 'Seated cable row': 'Sitting and drawing a handle toward you.', 'Towel row': 'Leaning back and pulling yourself in with a towel.',
  'Floor press': 'Lying on the floor and pressing weights up.', 'Chest press': 'Sitting and pressing handles away from you.', 'Incline push-up': 'A push-up with your hands on a counter or bench.',
  'Suitcase carry': 'Walking with a weight in one hand, like a suitcase.', 'Farmer carry': 'Walking with a weight in each hand.', 'Stair walk': 'Walking up and down a flight of stairs.',
  'Split squat': 'A squat with one foot ahead of the other.', 'Step-up': 'Stepping up onto a low step.', 'Mobility flow': 'Easy movement for the hips and upper back.',
  'Warm-up': 'A few easy minutes before the main exercises.', 'Cool-down': 'A few quiet minutes to finish.'
};
export const plainOf = block => plain[block.name] ?? '';

/** Calm parts are named by the area they care for; the movements themselves are the detail. */
const calmIds = ['settle', 'spine', 'hips', 'shoulders', 'rest'];
const isCalm = block => calmIds.includes(block.id);
const calmNames = {settle: 'Settle in', spine: 'Loosen your back', hips: 'Loosen your hips', shoulders: 'Loosen your shoulders', rest: 'Rest'};
export const nameOf = block => calmNames[block.id] ?? block.name;
export const doneLine = block => isCalm(block) ? 'That part is done.' : `${block.name} is done.`;
export const detailOf = block => isCalm(block) ? `${block.name}. ${block.detail}, for about ${block.minutes} min.` : `${block.detail}, about ${block.minutes} min`;
export const placeOf = (block, at, total) => `${isCalm(block) ? 'Gentle movement, part' : block.role === block.name ? 'Part' : `${block.role}, part`} ${at + 1} of ${total}`;

/** What is different about one part, in the words shown beside it. */
function partNote(block) {
  const before = usualPart(block.id);
  if (block.change === 'moved') return 'moved to Friday';
  if (block.change === 'added') return 'added';
  if (block.change === 'swapped') return `was ${lower(before.name)}`;
  if (block.change === 'shortened') return /^\d sets/.test(block.detail) ? 'one set fewer' : `was ${before.minutes} min`;
  return '';
}

const sets = block => /^\d+ (sets of \d+|lengths)/.exec(block.detail)?.[0] ?? '';
export const partInner = block => `<span class="g-part-name">${esc(nameOf(block))}</span><span class="g-part-note"${isCalm(block) ? ' data-long' : ''}>${esc(isCalm(block) ? lower(block.name).replace('a supported squat hold', 'a squat hold') : partNote(block) || sets(block))}</span>${block.minutes ? `<span class="g-part-min">${block.minutes} min</span>` : ''}`;
export const partWeight = block => ['squat', 'pull', 'push'].includes(block.id) ? 'main' : ['carry', 'single', 'hips', 'spine', 'shoulders'].includes(block.id) ? 'mid' : 'soft';
export const parts = session => session.blocks.map(block => `<li data-part="${block.id}" data-weight="${partWeight(block)}" data-change="${block.change}" style="--m:${block.minutes}">${partInner(block)}</li>`).join('');

/** Sets to mark for one part. Timed parts have a single step. */
export function setsOf(block) {
  const match = /^(\d+) (sets of (\d+)( each side)?|lengths)/.exec(block.detail);
  if (!match) return {count: 1, each: `${block.minutes} min`, timed: true};
  return {count: Number(match[1]), each: match[3] ? `${match[3]} reps${match[4] ? ' each side' : ''}` : 'one length', timed: false};
}
export const walkParts = session => session.blocks.filter(block => block.minutes > 0);
export const breathing = block => ['settle', 'rest', 'cooldown'].includes(block.id);

export function rail(session, index, done = {}) {
  return walkParts(session).map((block, at) => {
    const total = setsOf(block).count, marked = Math.min(total, done[block.id] ?? 0);
    return `<li style="--m:${block.minutes}"><button type="button" data-go="${at}" data-part="${block.id}"${at === index ? ' aria-current="step"' : ''} aria-label="${esc(nameOf(block))}, ${block.minutes} minutes, ${marked === total ? 'done' : marked ? `${marked} of ${total} marked` : 'not started'}"><span class="g-rail-track"><span class="g-rail-fill" style="--fill:${marked / total}"></span></span><span class="g-rail-name">${esc(nameOf(block))}</span></button></li>`;
  }).join('');
}

export function setButtons(block, marked = 0) {
  const {count, each, timed} = setsOf(block);
  return Array.from({length: count}, (_, at) => `<button type="button" class="g-set" data-set="${at + 1}" aria-pressed="${at < marked}"><span class="g-set-name">${timed ? 'Mark this part done' : `${/length/.test(each) ? 'Length' : 'Set'} ${at + 1}`}</span><span class="g-set-each">${at < marked ? 'Done' : esc(each)}</span></button>`).join('');
}

/** What today holds, for the week chart. */
function todayText(state) {
  if (state.mode === 'calm') return `${state.minutes} minutes of gentle movement and breathing.`;
  if (state.minutes === 20) return '20 minutes, with two sets of each main exercise.';
  if (state.minutes === 50) return '50 minutes, with single-leg work and easy movement added.';
  return `The usual 35 minutes, ${place[state.equipment]}.`;
}

/** The example week around today. Moved work shows up on the day that takes it. */
export function week(input) {
  const state = normalize(input), session = buildSession(state);
  const calm = state.mode === 'calm', short = !calm && state.minutes === 20;
  const day = (id, name, minutes, title, text, today = false) => ({id, name, minutes, title, text, today});
  const usualDay = 'The usual 35 minutes with dumbbells.';
  return [
    day('mon', 'Monday', 35, 'Full-body strength', usualDay),
    day('tue', 'Tuesday', 0),
    day('wed', 'Wednesday', session.minutes, session.title, todayText(state), true),
    calm ? day('thu', 'Thursday', 35, 'Full-body strength', 'Moved here from Wednesday.') : day('thu', 'Thursday', 0),
    calm ? day('fri', 'Friday', 0) : day('fri', 'Friday', short ? 40 : 35, 'Full-body strength', short ? `The usual 35 minutes, plus the ${carryOf(state)} from Wednesday.` : usualDay),
    calm ? day('sat', 'Saturday', 35, 'Full-body strength', 'Moved from Friday, to leave a day of rest after Thursday.') : day('sat', 'Saturday', 0),
    day('sun', 'Sunday', 0)
  ];
}

const patterns = [['squat', 'Lower body'], ['pull', 'Pulling'], ['push', 'Pushing'], ['carry', 'Carrying']];
export const patternTabs = active => patterns.map(([id, label]) => `<button type="button" data-pattern="${id}" aria-pressed="${id === active}">${label}</button>`).join('');
export const patternName = (id, equipment) => EQUIPMENT[equipment][id];
export const timeOptions = state => MINUTES[state.mode];
