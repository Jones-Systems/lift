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

const less = {Four: 'Three', Three: 'Two', Two: 'One'}, count = {One: 1, Two: 2, Three: 3, Four: 4};
/** "Three sets of 8" becomes "Two sets of 8". One set stays one. */
export const oneFewer = detail => detail.replace(/^(Four|Three|Two) (set|length)s/, (all, many, thing) => `${less[many]} ${thing}${less[many] === 'One' ? '' : 's'}`);

/**
 * The example session with the changes that were accepted. A change names movements by their first name,
 * so it does not matter which one was accepted first.
 *   out: left out today   swap: another movement   shift: minutes more or less   fewer: one set less   note: a few words more
 */
export function planned(day, changes = []) {
  const last = (key, name) => changes.map(change => change[key]?.[name]).filter(Boolean).at(-1);
  const moves = day.moves.filter(([name]) => !changes.some(change => change.out?.includes(name))).map(([name, detail, times]) => {
    const [now, how] = last('swap', name) ?? [name, detail], note = last('note', name), shift = changes.reduce((sum, change) => sum + (change.shift?.[name] ?? 0), 0);
    const cut = changes.some(change => change.fewer === 'all' || change.fewer?.includes(name));
    return [now, `${cut ? oneFewer(how) : how}${note ? `, ${note}` : ''}`, times.map(time => time && time + shift)];
  });
  return Object.assign({}, day, ...changes.map(change => change.day ?? {}), {moves});
}

/** The app screen for the same session: its list, the place in it, and as many sets as the plan has now. */
export function screenOf(app, day, minutes = 35, changes = []) {
  const now = Object.assign({}, app, ...changes.map(change => change.app ?? {}));
  const session = sessionAt(planned(day, changes), minutes), rows = session.rows.filter(row => row.minutes);
  const at = rows.findIndex(row => row.name === now.move);
  if (changes.some(change => change.lighter)) now.load = Math.max(0, now.load - now.inc);
  return {...now, rows, total: session.total, step: `${at + 1} of ${rows.length}`, sets: count[rows[at].detail.split(' ')[0]]};
}

/** One sample session at a chosen length, with what differs from the usual 35 minutes. */
export function sessionAt(session, minutes) {
  const at = {20: 0, 35: 1, 45: 2}[minutes];
  const rows = session.moves.map(([name, detail, times]) => {
    const now = times[at], usual = times[1];
    return {name, detail: now && now < usual ? oneFewer(detail) : detail, minutes: now, usual, state: now === usual ? 'same' : usual === 0 ? 'added' : now === 0 ? 'out' : now < usual ? 'less' : 'more'};
  }).filter(row => row.minutes || row.usual);
  return {minutes, rows, total: rows.reduce((sum, row) => sum + row.minutes, 0)};
}

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const places = {2: [1, 4], 3: [0, 2, 4], 4: [0, 1, 3, 5]};
export const weekOf = (week, count) => { const days = Array(7).fill(null), sessions = count === 4 && week.four || week.sessions; places[count].forEach((day, index) => { days[day] = sessions[index]; }); return days; };
/** Moves one session to the free day that was chosen. Every other day stays. */
export function moveDay(days, from, to) {
  if (!days[from] || !(to in days) || days[to]) return null;
  const next = [...days]; next[to] = days[from]; next[from] = null;
  return {days: next, from, to};
}
/** The day beside this one that also has a session, or null. */
export const beside = (days, day) => [day - 1, day + 1].find(near => days[near]) ?? null;
/** Where a session goes when its day falls through: the next free day of that week, or null when nothing has to move or nothing is free. */
export function nextFree(days, from) {
  const to = days.findIndex((session, day) => day > from && !session);
  return days[from] && to > 0 ? {session: days[from], from, to} : null;
}
