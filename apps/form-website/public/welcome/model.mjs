// The rule behind the three welcome pages, with no page attached, so it can be tested on its own.
// A section that has been on screen never changes. Sections still ahead take the words, the example
// and the order of the answer. Sections that were jumped over change their words but keep their place.

export const NORMAL = 'normal';

/** Fills the open places with the wanted order and leaves every fixed section exactly where it is. */
export function arrange(order, fixed, wanted) {
  const held = new Set(fixed);
  const moving = order.filter(id => !held.has(id));
  const rank = id => { const at = wanted.indexOf(id); return at < 0 ? wanted.length + order.indexOf(id) : at; };
  const next = [...moving].sort((a, b) => rank(a) - rank(b));
  return order.map(id => held.has(id) ? id : next.shift());
}

export const fresh = order => ({answer: null, asked: null, order: [...order], shown: Object.fromEntries(order.map(id => [id, NORMAL])), seen: []});

/** Marks sections as seen. Returns the same state when nothing is new. */
export function see(state, ids) {
  const added = ids.filter(id => Object.hasOwn(state.shown, id) && !state.seen.includes(id));
  return added.length ? {...state, seen: [...state.seen, ...added]} : state;
}

/**
 * Shapes what is still ahead. `above` lists sections before the reader's place: they never move.
 * `answer` is null for the usual page.
 */
export function shape(state, answer, orders, {above = []} = {}) {
  const variant = answer ?? NORMAL;
  const wanted = orders[variant] ?? orders[NORMAL];
  const shown = Object.fromEntries(state.order.map(id => [id, state.seen.includes(id) ? state.shown[id] : variant]));
  return {...state, answer: answer ?? null, shown, order: arrange(state.order, [...state.seen, ...above], wanted)};
}

/** The sections that differ between two states, in page order. */
export const changed = (before, after) => after.order.filter((id, at) => before.shown[id] !== after.shown[id] || before.order[at] !== id);

/** Reads a saved state back, or returns null when it does not describe this page. */
export function revive(value, order, answers) {
  if (!value || typeof value !== 'object' || value.v !== 1) return null;
  const known = id => id === null || answers.includes(id);
  if (!known(value.answer) || ![null, 'open', 'yes', 'no'].includes(value.asked)) return null;
  if (!Array.isArray(value.order) || value.order.length !== order.length || order.some(id => !value.order.includes(id))) return null;
  if (!Array.isArray(value.seen) || value.seen.some(id => !order.includes(id))) return null;
  if (!value.shown || order.some(id => value.shown[id] !== NORMAL && !answers.includes(value.shown[id]))) return null;
  return {answer: value.answer, asked: value.asked, order: [...value.order], shown: Object.fromEntries(order.map(id => [id, value.shown[id]])), seen: [...new Set(value.seen)], letter: value.letter === true, at: value.at ?? null};
}

/** One sample session at a chosen length, with what differs from the usual 35 minutes. */
export function sessionAt(session, minutes) {
  const at = {20: 0, 35: 1, 45: 2}[minutes];
  const rows = session.moves.map(([name, detail, times]) => {
    const now = times[at], usual = times[1];
    return {name, detail, minutes: now, usual, state: now === usual ? 'same' : usual === 0 ? 'added' : now === 0 ? 'out' : now < usual ? 'less' : 'more'};
  }).filter(row => row.minutes || row.usual);
  return {minutes, rows, total: rows.reduce((sum, row) => sum + row.minutes, 0)};
}

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const places = {2: [1, 4], 3: [0, 2, 4], 4: [0, 1, 3, 5]};
export const weekOf = (week, count) => { const days = Array(7).fill(null); places[count].forEach((day, index) => { days[day] = week.sessions[index]; }); return days; };
/** Moves one session to the next free day, or to the nearest earlier one at the end of the week. */
export function moveDay(days, from) {
  if (!days[from]) return null;
  let to = days.findIndex((session, day) => day > from && !session);
  if (to < 0) for (let day = from - 1; day >= 0; day--) if (!days[day]) { to = day; break; }
  if (to < 0) return null;
  const next = [...days]; next[to] = days[from]; next[from] = null;
  return {days: next, from, to};
}
