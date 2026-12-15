// Fictional session examples shared by the website previews and their tests.
// Every value is illustrative: nothing here is exercise advice or a personal plan.

export const BASE = Object.freeze({mode: 'strength', minutes: 35, equipment: 'dumbbells'});
export const MINUTES = Object.freeze({strength: [20, 35, 50], calm: [10, 20, 30]});
export const EQUIPMENT = Object.freeze({
  gym: {label: 'Gym', squat: 'Leg press', pull: 'Seated cable row', push: 'Chest press', carry: 'Farmer carry', single: 'Split squat'},
  dumbbells: {label: 'Dumbbells', squat: 'Goblet squat', pull: 'One-arm row', push: 'Floor press', carry: 'Suitcase carry', single: 'Split squat'},
  bodyweight: {label: 'No equipment', squat: 'Chair squat', pull: 'Towel row', push: 'Incline push-up', carry: 'Stair walk', single: 'Step-up'}
});

const strengthPlan = {
  20: [['warmup', 3, 'Easy walk'], ['squat', 5, '2 sets of 8'], ['pull', 5, '2 sets of 10'], ['push', 4, '2 sets of 8'], ['cooldown', 3, 'Slow breathing']],
  35: [['warmup', 5, 'Easy walk and hinge drill'], ['squat', 8, '3 sets of 8'], ['pull', 7, '3 sets of 10'], ['push', 6, '3 sets of 8'], ['carry', 5, '3 lengths'], ['cooldown', 4, 'Slow breathing, light stretch']],
  50: [['warmup', 6, 'Easy walk and hinge drill'], ['squat', 8, '3 sets of 8'], ['pull', 7, '3 sets of 10'], ['push', 6, '3 sets of 8'], ['single', 7, '2 sets of 8 each side'], ['carry', 5, '3 lengths'], ['mobility', 6, 'Hips and upper back'], ['cooldown', 5, 'Slow breathing, light stretch']]
};
const calmPlan = {
  10: [['settle', 2], ['spine', 2], ['hips', 3], ['shoulders', 2], ['rest', 1]],
  20: [['settle', 3], ['spine', 4], ['hips', 5], ['shoulders', 4], ['rest', 4]],
  30: [['settle', 4], ['spine', 6], ['hips', 8], ['shoulders', 6], ['rest', 6]]
};
const roles = {warmup: 'Warm-up', squat: 'Lower body', pull: 'Pull', push: 'Push', carry: 'Carry', single: 'Single leg', mobility: 'Mobility', cooldown: 'Cool-down'};
const calmBlocks = {
  settle: ['Arrive', 'Slow breathing', 'Seated or lying down'],
  spine: ['Spine', 'Cat-cow and gentle rotation', 'Slow, unforced'],
  hips: ['Hips', 'Hip circles and a supported squat hold', 'Hold a chair if you like'],
  shoulders: ['Shoulders', 'Wall slides and reaches', 'Small range first'],
  rest: ['Rest', 'Quiet breathing', 'Notice how you feel']
};
const names = {warmup: 'Warm-up', mobility: 'Mobility flow', cooldown: 'Cool-down'};

export function normalize(state = {}) {
  const mode = state.mode === 'calm' ? 'calm' : 'strength';
  const equipment = Object.hasOwn(EQUIPMENT, state.equipment) ? state.equipment : BASE.equipment;
  const allowed = MINUTES[mode];
  const wanted = Number(state.minutes);
  const minutes = allowed.includes(wanted) ? wanted : allowed.reduce((best, value) => Math.abs(value - wanted) < Math.abs(best - wanted) ? value : best, allowed[1]);
  return {mode, minutes, equipment};
}

export const sameState = (a, b) => a.mode === b.mode && a.minutes === b.minutes && a.equipment === b.equipment;

function strengthBlocks({minutes, equipment}) {
  const kit = EQUIPMENT[equipment];
  const base = new Map(strengthPlan[BASE.minutes].map(([id, time]) => [id, time]));
  const blocks = strengthPlan[minutes].map(([id, time, detail]) => {
    const name = kit[id] ?? names[id];
    const baseName = EQUIPMENT[BASE.equipment][id] ?? names[id];
    let change = 'kept';
    if (!base.has(id)) change = 'added';
    else if (name !== baseName) change = 'swapped';
    else if (time < base.get(id)) change = 'shortened';
    return {id, role: roles[id], name, detail, minutes: time, change};
  });
  if (minutes === 20) blocks.splice(4, 0, {id: 'carry', role: roles.carry, name: kit.carry, detail: 'Moved to Friday', minutes: 0, change: 'moved'});
  return blocks;
}

function strengthLedger({minutes, equipment}) {
  const kit = EQUIPMENT[equipment];
  const lifts = `${kit.squat}, ${kit.pull.toLowerCase()} and ${kit.push.toLowerCase()}`;
  const swapped = equipment !== BASE.equipment;
  const ledger = {
    20: {
      label: 'Trimmed',
      kept: [`All three main lifts: ${lifts}`, 'A warm-up and a cool-down, both shorter', 'The order of the session'],
      trimmed: ['One set from each main lift, 3 down to 2', `The ${kit.carry.toLowerCase()}, moved to Friday`, '3 minutes from the warm-up and cool-down'],
      why: ['The main lifts carry the purpose of the day, so they stay.', 'The carry is the easiest piece to move without unbalancing the week.', 'A shorter session you finish keeps the week on track.']
    },
    35: {
      label: 'Trimmed',
      kept: [`All three main lifts: ${lifts}`, `The ${kit.carry.toLowerCase()} to finish`, 'A full warm-up and cool-down'],
      trimmed: ['Nothing. This is the whole session.'],
      why: ['Thirty-five minutes fits the full plan for the day.']
    },
    50: {
      label: 'Added',
      kept: [`All three main lifts: ${lifts}`, `The ${kit.carry.toLowerCase()} to finish`, 'The order of the session'],
      trimmed: [`${kit.single}, 2 sets each side`, 'A 6-minute mobility flow', 'One more minute to warm up and to cool down'],
      why: ['Extra time goes to single-leg work and mobility, not more of the same lifts.', 'The purpose of the day stays the same at any length.']
    }
  }[minutes];
  if (swapped) {
    ledger.kept = [...ledger.kept.slice(0, 2), 'The same movement patterns: squat, pull, push'];
    ledger.why = [...ledger.why, equipment === 'gym' ? 'With a gym available, each pattern uses a machine or cable version.' : 'With no equipment, each pattern uses a bodyweight version.'];
    if (minutes === 35) { ledger.label = 'Swapped'; ledger.trimmed = [`Dumbbell movements, for ${equipment === 'gym' ? 'gym' : 'bodyweight'} versions of the same patterns`]; }
  }
  return ledger;
}

function calmLedger({minutes}) {
  return {
    label: 'Changed',
    kept: [`Your slot in the day${minutes === 20 ? ' and a 20-minute length' : ''}`, 'Attention on hips, spine and shoulders', 'A clear beginning and end'],
    trimmed: ['Loaded lifts become unloaded mobility', 'Sets and reps become slow, timed movement', 'Strength moves to Thursday in this example week'],
    why: ['You asked for a calmer day, so the session changes and the week keeps its shape.', 'Nothing here needs equipment. A mat or a carpet is enough.']
  };
}

/** Builds one fictional session and the ledger that explains how it differs from the 35-minute base. */
export function buildSession(input) {
  const state = normalize(input);
  if (state.mode === 'calm') {
    const blocks = calmPlan[state.minutes].map(([id, time]) => ({id, role: calmBlocks[id][0], name: calmBlocks[id][1], detail: calmBlocks[id][2], minutes: time, change: 'changed'}));
    return {...state, title: 'Mobility and breath', day: 'Wednesday', blocks, ...calmLedger(state), changed: true};
  }
  return {...state, title: 'Full-body strength', day: 'Wednesday', blocks: strengthBlocks(state), ...strengthLedger(state), changed: !sameState(state, BASE)};
}

/** One fictional session with an undo history. Held in memory only; nothing is stored or sent. */
export function createSessionStore(input) {
  const initial = normalize(input);
  let state = initial, history = [];
  return {
    get state() { return state; },
    get canUndo() { return history.length > 0; },
    move(next) {
      const wanted = normalize(next);
      if (sameState(wanted, state)) return false;
      history.push(state); state = wanted;
      return true;
    },
    undo() {
      if (!history.length) return false;
      state = history.pop();
      return true;
    },
    reset() { history = []; state = initial; }
  };
}

const step = (list, value, direction) => list[Math.min(list.length - 1, Math.max(0, list.indexOf(value) + direction))];

/** The written quick replies a visitor can choose from in a given state. */
export function quickReplies(input, {canUndo = false} = {}) {
  const state = normalize(input);
  const replies = [];
  if (state.minutes !== MINUTES[state.mode][0]) replies.push({id: 'short', label: 'I have less time today'});
  replies.push(state.mode === 'calm' ? {id: 'strength', label: 'Back to strength'} : {id: 'calm', label: 'I would like a calmer day'});
  if (state.mode === 'strength' && state.equipment !== 'bodyweight') replies.push({id: 'home', label: 'I have no equipment here'});
  if (canUndo) replies.push({id: 'why', label: 'Why did that change?'}, {id: 'undo', label: 'Undo that'});
  return replies;
}

/** Applies a quick reply. Returns the next state and the written coach line; never calls a service. */
export function applyReply(id, input) {
  const before = normalize(input);
  let after = before;
  if (id === 'short') after = {...before, minutes: step(MINUTES[before.mode], before.minutes, -1)};
  else if (id === 'calm') after = normalize({...before, mode: 'calm', minutes: before.minutes === 50 ? 30 : 20});
  else if (id === 'strength') after = normalize({...before, mode: 'strength', minutes: before.minutes === 30 ? 50 : before.minutes === 10 ? 20 : 35});
  else if (id === 'home') after = {...before, equipment: 'bodyweight'};
  else throw new RangeError('Unknown quick reply');
  const session = buildSession(after);
  const coach = {
    short: `Then we keep it to ${after.minutes} minutes. ${after.mode === 'calm' ? 'Every part stays, each a little shorter.' : after.minutes === 20 ? 'I kept the three main lifts and moved the carry to Friday.' : 'The single-leg work and mobility flow come out. The main lifts stay.'}`,
    calm: `A calmer day it is. Here is ${after.minutes} minutes of mobility and breath in the same slot. Strength moves to Thursday.`,
    strength: `Back to full-body strength, ${after.minutes} minutes. The mobility session stays available whenever you want it.`,
    home: 'No equipment needed. Each lift becomes a bodyweight version of the same pattern, in the same order.'
  }[id];
  return {state: after, session, coach};
}

const esc = value => String(value).replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
const changeLabels = {shortened: 'Shortened', moved: 'Moved', swapped: 'Swapped', added: 'Added'};
const barOrder = {strength: ['warmup', 'squat', 'pull', 'push', 'single', 'carry', 'mobility', 'cooldown'], calm: ['settle', 'spine', 'hips', 'shoulders', 'rest']};

/** Proportional timeline segments in a stable order, so a view can update them in place. */
export function barSegments(session) {
  const scale = MINUTES[session.mode].at(-1);
  const byId = new Map(session.blocks.map(block => [block.id, block]));
  const segments = barOrder[session.mode].map(id => ({id, minutes: byId.get(id)?.minutes ?? 0, change: byId.get(id)?.change ?? 'absent', label: byId.get(id)?.role ?? ''}));
  const back = session.mode === 'strength' ? Math.max(0, BASE.minutes - session.minutes) : 0;
  segments.push({id: 'back', minutes: back, change: 'back', label: back ? `${back} min given back` : ''});
  segments.push({id: 'free', minutes: scale - session.minutes - back, change: 'free', label: ''});
  return segments;
}

// Markup shared by the static build and the browser, so the no-script page and the live page match.
export const views = {
  blocks: session => session.blocks.map(block => `<li data-change="${block.change}"><span class="blk-min">${block.minutes ? `${block.minutes}<small> min</small>` : '<small>Moved</small>'}</span><span class="blk-body"><small>${esc(block.role)}</small><strong>${esc(block.name)}</strong><span>${esc(block.detail)}</span></span>${changeLabels[block.change] && block.minutes ? `<span class="blk-tag">${changeLabels[block.change]}</span>` : ''}</li>`).join(''),
  bar: session => barSegments(session).map(segment => `<span class="bar-seg" data-id="${segment.id}" data-change="${segment.change}" style="flex-grow:${segment.minutes}"${segment.label ? ` title="${esc(segment.label)}"` : ''}></span>`).join(''),
  list: items => items.map(item => `<li>${esc(item)}</li>`).join(''),
  minuteOptions: state => MINUTES[state.mode].map(minutes => `<button type="button" data-set-minutes="${minutes}" aria-pressed="${minutes === state.minutes}">${minutes}<span> min</span></button>`).join(''),
  replies: replies => replies.map(reply => `<button type="button" data-reply="${reply.id}">${esc(reply.label)}</button>`).join('')
};
