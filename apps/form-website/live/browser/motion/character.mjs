// How each theme moves. This is the one place to change it: charts, cards, checks and the theme change all read from here.
// pace: 1 is the shared timing, higher is slower. step: milliseconds between neighbours. from: where a card comes from, in px.
// order: which bar goes first. grow: how a bar gets to its height. wash: how the theme arrives across the page.

/** A damped spring as a CSS easing. Lower damping swings further past the end before it settles. */
export function spring(damping, speed, points = 24) {
  const swing = speed * Math.sqrt(1 - damping * damping);
  const at = (t) =>
    1 - Math.exp(-damping * speed * t) * (Math.cos(swing * t) + ((damping * speed) / swing) * Math.sin(swing * t));
  const values = Array.from({ length: points }, (_, i) => +at(i / points).toFixed(3));
  return `linear(${[...values, 1].join(', ')})`;
}
const settle = 'cubic-bezier(.16, 1, .3, 1)';

export const characters = {
  // Noon: clear and direct. The light opens out from where you touched.
  daylight: { pace: 1, step: 45, from: [0, 18], ease: settle, pop: spring(0.62, 11), order: 'forward', grow: 'rise', wash: 'sun' },
  // First light: everything comes up from below the horizon, unhurried.
  sunrise: { pace: 1.3, step: 60, from: [0, 30], ease: 'cubic-bezier(.22, .8, .24, 1)', pop: spring(0.72, 9), order: 'forward', grow: 'rise', wash: 'horizon' },
  // Wide awake: quick, springy, in no particular order.
  citrus: { pace: 1.1, step: 32, from: [0, 24], ease: spring(0.55, 12), pop: spring(0.42, 13), order: 'scatter', grow: 'rise', wash: 'burst' },
  // Open water: comes in from the side, runs a little past the mark and drifts back.
  coastal: { pace: 1.35, step: 65, from: [-26, 0], ease: 'cubic-bezier(.3, .7, .2, 1)', pop: spring(0.66, 9), order: 'forward', grow: 'swell', wash: 'tide' },
  // A poster: exact, brisk, no wobble.
  swiss: { pace: 0.75, step: 28, from: [34, 0], ease: 'cubic-bezier(.7, 0, .15, 1)', pop: 'cubic-bezier(.7, 0, .15, 1)', order: 'forward', grow: 'rise', wash: 'cut' },
  // Clay: heavy, pressed up from the middle, sinks into place.
  terracotta: { pace: 1.25, step: 55, from: [0, -16], ease: 'cubic-bezier(.45, .05, .15, 1)', pop: spring(0.85, 8), order: 'centre', grow: 'rise', wash: 'dusk' },
  // A lamp coming on: things are already there and warm up slowly.
  evening: { pace: 1.45, step: 75, from: [0, 8], ease: 'cubic-bezier(.33, 0, .2, 1)', pop: spring(0.9, 8), order: 'forward', grow: 'glow', wash: 'lamp' },
};

/** The character for whatever theme this element sits in. Unknown and custom themes move like Daylight. */
export const characterOf = (el) =>
  characters[el?.closest?.('[data-form-theme]')?.dataset.formTheme] ?? characters.daylight;

/** The turn each of `count` marks takes, so the last one never waits longer than `count - 1` steps. */
export function turns(order, count) {
  if (order === 'centre') {
    const middle = (count - 1) / 2;
    return Array.from({ length: count }, (_, i) => Math.floor(Math.abs(i - middle)));
  }
  if (order === 'scatter') {
    // Walk the row in strides that share no factor with its length: looks random, is always the same.
    let stride = 3;
    while (stride < count && count % stride === 0) stride += 2;
    const result = Array(count).fill(0);
    for (let i = 0; i < count; i++) result[(i * stride) % count] = i;
    return result;
  }
  return Array.from({ length: count }, (_, i) => i);
}

/** Height over time, as shares of the finished bar. */
export const growth = {
  rise: [0, 1],
  swell: [0, 1.06, 0.975, 1],
  glow: [0.55, 1],
};
