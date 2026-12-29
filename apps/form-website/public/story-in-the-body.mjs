/**
 * "Where it lives in the body": the scenes, and the stage that carries a reader sideways
 * through them. The page is complete without this file; it only upgrades the calm version.
 *
 * World units are metres. One camera travels along one floor, so everyone keeps one human
 * scale. `t` is time in screens of scrolling, `q` runs 0..1 inside a scene.
 */
/** Seconds between two pictures. A browser may hand over a time from before our own clock was read, so never zero or less. */
export const tick = (now, last) => Math.min(.05, Math.max(.001, (now - last) / 1000 || .016));
export const JOINTS = ['head', 'neck', 'back', 'shL', 'shR', 'elL', 'elR', 'wrL', 'wrR', 'hipL', 'hipR', 'knL', 'knR', 'anL', 'anR'];
const EYE = 1.15;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (v, a, b) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };

/** Light sits in the body, never on a face. The arms carry smaller points. */
export const WEIGHT = {head: 0, neck: .75, back: 1, shL: 1, shR: 1, elL: .4, elR: .4, wrL: .4, wrR: .4, hipL: 1, hipR: 1, knL: 1, knR: 1, anL: .9, anR: .9};
const RISE = ['anL', 'anR', 'knL', 'knR', 'hipL', 'hipR', 'back', 'wrL', 'wrR', 'elL', 'elR', 'shL', 'shR', 'neck', 'head'];
/**
 * What has gone quiet in someone: the joints it is about, large, and how far their light has faded
 * from gold (0) to a dull, cool grey-green (1). The other lights fall back with it.
 */
const ember = (at, from, to, {already = 0, cold = [], neck = .55} = {}) => ({at, fade: (q, name) => cold.includes(name) ? 1 : mix(already, 1, smooth(q, from, to)), size: 1, neck});
const lit = level => () => () => level;
/** The return: joint after joint, from the ground up. */
const RISE_STEP = .0095, RISE_TIME = .045;
const rises = (start, base, dark) => q => name => { const from = start + RISE.indexOf(name) * RISE_STEP; return mix(dark.includes(name) ? .04 : base, 1, smooth(q, from, from + RISE_TIME)); };
/** In the turn the quiet joints are still there, and turn gold again with the rest. */
const returns = (start, at) => { const fade = (q, name) => { const from = start + RISE.indexOf(name) * RISE_STEP; return 1 - smooth(q, from, from + RISE_TIME); }; return {at, fade, size: fade, returns: true}; };

/** Those who run ahead are gone by the time the next scene is here. */
const away = q => 1 - smooth(q, .72, 1);

const TURN = [['hiker', ['neck', 'hipL', 'hipR']], ['partner', []], ['player', ['anR', 'knL']], ['dancer', ['neck', 'back', 'anR']]];
/** Each rise takes two thirds of a screen, and the next begins when the one before is just past half way. */
const RISING = .219, turnAt = index => .116 + index * .121;

/*
 * A scene has a start and a length in screens, a tone, its words, and a camera path for wide
 * and for tall screens: [q, x, u, zoom, foot] puts the point x (metres) at the fraction u of
 * the width, with `zoom` stage heights to a metre, the floor line at `foot`,
 * and sometimes a number of metres that must fit across. `tx` moves a
 * person closer to the next one on tall screens, so the walk never crosses an empty stretch.
 */
export const scenes = [
  {
    id: 1, len: 1.0, rest: 0, tone: {top: '#fdfaf1', bottom: '#ffe7b3', sat: 1},
    title: 'You could do <em>anything.</em>', copy: {x: -1.42, y: .30, tall: 'bottom'},
    alt: 'Four young adults, larger than the screen: a couple walking a trail with their packs, a man dribbling a basketball and a woman balanced in an arabesque. Small warm lights glow at their joints.',
    wide: [[0, -1.52, 0, .56, 1.08], [1, 3.95, .56, .55, 1.13]],
    tall: [[0, .02, .5, .52, .99], [.3, .78, .5, .52, 1.02], [.62, 1.78, .5, .50, .97], [.95, 3.36, .5, .47, 1.04]],
    items: [
      {id: 'partner-young-walk', x: .92, tx: .8, near: .93, drift: .16},
      {id: 'hiker-young-walk', x: 0, drift: .2},
      {id: 'player-young-dribble', x: 2.2, tx: 1.72},
      {id: 'dancer-young-arabesque', x: 3.95, tx: 3.3},
    ],
  },
  {
    id: 2, len: 1.35, rest: .3, after: .55, tone: {top: '#fff1d0', bottom: '#f6dcaa', sat: 1},
    title: 'Nothing <em>held back.</em>', copy: {x: 1.84, y: .15, tall: 'bottom'},
    alt: 'The same four at full strength: the couple on a summit, her arms wide and his raised in a wave, the player high in a jump shot, the dancer stretched out in a leap. Every light is on.',
    right: {tall: 5.1},
    // The view follows the ball up and lets his feet go, then comes down for the leap, which has the whole width.
    wide: [[0, .55, .21, .48, 1.03], [.17, .95, .22, .46, 1.05], [.29, 3.2, .5, .45, 1.0], [.42, 3.42, .5, .445, 1.09], [.50, 3.52, .5, .445, 1.26], [.555, 3.58, .5, .445, 1.38], [.60, 3.66, .5, .445, 1.38], [.67, 4.2, .5, .45, 1.2], [.83, 5.95, .5, .47, 1.13], [.95, 6.2, .5, .47, 1.13], [1, 6.5, .5, .47, 1.12]],
    tall: [[.04, -.04, .5, .47, .98], [.20, 1.0, .5, .46, 1.0], [.33, 2.2, .5, .262, .735], [.47, 2.26, .5, .25, .735], [.62, 2.32, .5, .25, .735], [.84, 3.96, .5, .25, .72], [.98, 4.16, .5, .26, .72]],
    items: [
      {id: 'partner-young-summit', mute: ['anL'], x: 1.1, tx: .95, near: .94},
      {id: 'hiker-young-summit', x: 0},
      {id: 'player-young-jumpshot', x: 3.7, tx: 2.2, air: 1, play: [.98, .22], framed: {air: 0, play: undefined, hold: .62, whole: true, scrub: q => clamp((q - .26) / .42)}},
      {id: 'dancer-young-leap', x: 6.15, tx: 4.0, y: -.42, air: 1, play: [1.05, .2], travel: .6, framed: {y: 0, air: 0, play: undefined, hold: .62, whole: true, scrub: q => clamp((q - .66) / .28)}, alpha: q => 1 - smooth(q, .99, 1.06)},
    ],
  },
  {
    id: 3, len: 1.4, rest: .3, tone: {top: '#d6e1db', bottom: '#b6c8c0', sat: .9}, apart: true,
    title: 'Then <em>life happens.</em>', copy: {x: 0, y: .30, tall: 'top', tallShow: [.05, .09, .936, .986]},
    alt: 'Ordinary setbacks. The player sits on the floor beside his ball, both hands around one leg below the knee, an ice pack strapped to the other ankle. The dancer stands in a long coat on the phone, beside a stopped car with its hazard lights on. The hiker sits at a desk late, her head in her hand in front of a laptop. Single lights, at his ankle, at the dancer’s neck, at the hiker’s hips and neck, have gone dim.',
    right: {tall: 6.2}, // clear of the desk
    wide: [[0, 0, .10, .46, .965], [.17, 0, .045, .445, .97], [.6, 4.9, .5, .42, .98], [1, 7.95, .62, .44, .97]],
    tall: [[.05, -.58, .5, .37, .93], [.19, -.36, .5, .37, .93], [.46, 2.6, .5, .36, .96], [.87, 5.35, .5, .345, .93]],
    items: [
      {id: 'thing-car', behind: 'dancer-mid-call', x: 5.25, tx: 2.75, near: .76, haze: .25},
      {id: 'player-mid-ice', x: 2.35, tx: 0, mute: ['hipL'], hurt: ember(['anR'], .10, .30)},
      {id: 'dancer-mid-call', x: 5.1, tx: 2.6, hurt: ember(['neck'], .40, .64, {neck: 1.25})},
      {id: 'hiker-mid-desk', x: 7.6, tx: 5.0, hurt: ember(['hipL', 'hipR', 'neck'], .76, .98)},
    ],
  },
  {
    id: 4, len: .8, rest: .4, tone: {top: '#e9ece6', bottom: '#d2dad2', sat: .8},
    title: 'Everyone else <em>got faster.</em>', copy: {x: 0, y: .26, tall: 'top'},
    behindAbove: true, // On tall still pictures the runners stand above him: smaller and farther off.
    alt: 'The player, some years older, stands with his hands on his knees to catch his breath. The light at his ankle is still out, and now one at a knee fades too.', also: {id: 'court-a', say: ' Two younger players run on ahead, far away and soft.'},
    wide: [[0, 0, .07, .57, .965], [1, 0, -.02, .55, .955]],
    tall: [[.12, 1.9, .5, .42, .95], [.85, 2.12, .5, .40, .945]],
    items: [
      {id: 'court-a', x: q => mix(2.5, 6.4, q), tx: q => mix(2.3, 4.6, q), near: .72, haze: .3, lit: lit(.8), alpha: away},
      {id: 'court-b', x: q => mix(1.7, 5.2, q), tx: q => mix(1.8, 3.9, q), near: .64, haze: .4, lit: lit(.8), alpha: away},
      {id: 'player-mid-winded', x: 1.6, tx: 1.9, hurt: ember(['anR', 'knL'], .1, .6, {cold: ['anR']})},
    ],
  },
  {
    id: 5, len: .95, rest: .35, after: .75, tone: {top: '#efefe9', bottom: '#dadfd7', sat: .74},
    title: 'She stops short. <em>The others wait.</em>', copy: {x: .85, y: .24, tall: 'top'},
    alt: 'The dancer reaches forward into a step and stops, one hand at her lower back. On the trail the hiker rests while her partner waits ahead and looks back to her. The lights at a back, an ankle, the hips and a neck are faint.',
    wide: [[0, 0, .20, .44, .95], [1, 4.0, .74, .43, .95]],
    tall: [[.06, .04, .5, .345, .955], [.52, 1.58, .5, .355, .945], [.9, 1.74, .5, .35, .945]],
    items: [
      {id: 'dancer-mid-stop', x: 0, hurt: ember(['back', 'anR'], .02, .36, {already: .15})},
      {id: 'partner-mid-wait', x: 4.4, tx: 1.95, near: .78, haze: .12, lit: lit(.5)},
      {id: 'hiker-mid-rest', x: 3.15, tx: 1.35, hurt: ember(['hipL', 'hipR', 'neck'], .35, .8, {already: .3})},
    ],
  },
  {
    id: 6, len: .6, rest: .5, tone: {top: '#f2f1ec', bottom: '#dfe1d9', sat: .8},
    title: 'So they <em>put it away.</em>', copy: {x: 0, y: .30, tall: 'top'},
    alt: 'Three things left where they were put: a basketball, ballet shoes on a hook, and a worn pair of walking boots.',
    // The view only slides until the last hiker has gone, then moves closer.
    wide: [[0, 0, .075, .43, .95], [.5, 0, .065, .73, .82], [1, 0, .03, .74, .82]],
    tall: [[.1, .20, .5, .60, .84], [.9, .26, .5, .58, .84]],
    items: [
      {id: 'thing-shoes', x: 1.50, tx: .36, y: .36, ty: .34},
      {id: 'thing-ball', x: 1.13, tx: .40},
      {id: 'thing-boots', x: 1.86, tx: .02},
    ],
  },
  {
    id: 7, len: 3.1, rest: .42, tone: {top: '#efeee9', bottom: '#dcded6', sat: .7},
    deep: {top: '#0a3730', bottom: '#165a4d'}, gold: {top: '#ffefc9', bottom: '#f6d79a'},
    title: 'But it doesn’t have to be <em>this way.</em>', copy: {fix: 'top', show: [.075, .125, .655, .70], tallShow: [.075, .125, .615, .665], tall: 'top', light: true},
    alt: 'The four stand close and still in a deep green dark. One after another, from the ground up, the lights in their bodies come back on, and they rise and open their arms. Warm gold light floods the whole screen as they grow past its edges, the couple in the middle.',
    right: {wide: 4.5},
    // While the last one is still rising the view moves in on the couple, and stays there in the gold.
    wide: [[0, 1.46, .5, .345, .985, 4.95], [.44, 1.48, .5, .345, .985, 4.95], [.61, 1.63, .5, .35, .985, 5.2], [.705, 1.74, .5, .43, 1.08], [.805, -.60, .06, .61, 1.45], [1, -.27, .06, .64, 1.485]], bright: q => smooth(q, .72, .82),
    // On a phone the camera walks along them the other way round: each one rises as they cross the middle, and the hiker comes last.
    tall: [[.05, .08, .5, .262, .955], [.19, .1, .5, .262, .955], [.25, .24, .5, .27, .955], [.325, 1.12, .5, .302, .965], [.37, 1.32, .5, .302, .965], [.445, 2.10, .5, .29, .965], [.49, 2.30, .5, .29, .965], [.567, 3.26, .5, .30, .965], [.65, 3.36, .5, .315, .965], [.81, 3.05, .5, .405, 1.02], [.985, 3.11, .5, .42, 1.035]],
    items: TURN.flatMap(([who, dark], index) => {
      const start = turnAt(index), swap = start + .105, flare = q => smooth(q, swap - .03, swap - .004) * (1 - smooth(q, swap + .006, swap + .05));
      const lights = rises(start, .16, dark), hurt = returns(start, dark), x = who === 'dancer' ? q => 2.95 + .4 * smooth(q, start + .02, start + RISING * .8) : index, tx = [3.35, 2.13, 1.22, 0][index], ahead = start - turnAt(TURN.length - 1 - index);
      // In the gold the couple stand closer on a phone, so both faces are in the picture.
      const beside = who === 'partner' ? q => tx + .56 * smooth(q - ahead, .66, .80) : tx, near = who === 'player' ? .95 : who === 'hiker' ? 1.005 : 1, risen = start + RISING;
      return [
        // With frames the body itself rises; two stills change over inside the light instead.
        {id: `${who}-turn`, x, tx: beside, ahead, near, lit: lights, hurt, flare, alpha: q => 1 - smooth(q, swap - .004, swap + .006), still: false,
          framed: {alpha: undefined, flare: q => .05 * smooth(q, start, start + .08) * (1 - smooth(q, start + .15, start + RISING)), scrub: q => { const k = clamp((q - start) / RISING); return mix(k, smooth(k, 0, 1), .5); }}},
        {id: `${who}-open`, unless: `${who}-turn`, x, tx: beside, ahead, near, lit: lights, hurt, flare, alpha: q => smooth(q, swap - .004, swap + .006),
          // Once the rise is complete a sharper picture of the same moment takes over.
          sharp: {flare: undefined, alpha: q => smooth(q, risen, risen + .015), gone: q => smooth(q, risen + .015, risen + .02)}},
      ];
    }),
  },
  {
    id: 8, len: 1.5, rest: .1, tone: {top: '#fdfcf8', bottom: '#f5f0e2', sat: 1},
    title: 'We were told: older means stiffer, <em>and doing less.</em>', copy: {x: 0, y: .24, tall: 'top', tallShow: [.012, .05, .19, .235], big: true},
    more: {title: 'That isn’t the <em>whole story.</em>', copy: {x: 3.52, y: .2, tall: 'top', tallShow: [.25, .285, .68, .72]}},
    alt: 'Three people of 40, 60 and 80, each strong and at ease: one running, one balanced on one leg with arms and leg stretched out, one lifting two small weights overhead.',
    left: {tall: 1.02}, right: {wide: 11.05, tall: 6.4},
    // The woman of 80 is still in the picture when the last words come.
    wide: [[0, 0, .08, .45, .985], [.11, 0, .045, .445, .985], [.74, 10.95, .985, .435, .985], [1, 11.05, .985, .435, .985]],
    tall: [[.04, 1.3, .5, .34, .95], [.17, 1.45, .5, .325, .92], [.33, 1.82, .5, .30, 'notes'], [.475, 3.45, .5, .30, 'notes', 1.74], [.62, 5.06, .5, .268, 'notes'], [.67, 5.2, .5, .268, 'notes'], [.80, 6.56, .5, .27, .965], [.95, 6.6, .5, .27, .965]],
    items: [
      {id: 'person-40', x: 2.85, tx: 1.8},
      {id: 'person-60', x: 5.55, tx: 3.25},
      {id: 'person-80', x: 7.6, tx: 5.0},
    ],
    facts: [
      {x: 3.52, y: .625, q: .33, age: 40, text: 'Still running.'},
      {x: 6.10, y: .625, q: .475, age: 60, text: 'Adults 50 and over got 24 to 33% stronger by lifting weights.', source: 'Peterson et al., 2010', href: 'https://doi.org/10.1016/j.arr.2010.03.004'},
      {x: 8.08, y: .625, q: .62, age: 80, text: 'People averaging 87 more than doubled their strength in 10 weeks of weight training.', source: 'Fiatarone et al., 1994', href: 'https://doi.org/10.1056/NEJM199406233302501'},
    ],
    record: {
      x: 9.15, q: .88, title: 'At 80, Yuichiro Miura stood on <em>top of Everest.</em>', source: 'Guinness World Records', href: 'https://www.guinnessworldrecords.com/world-records/oldest-person-to-climb-mt-everest-male.html',
      also: [
        {text: 'Dara Torres won Olympic silver at 41.', source: 'Guinness World Records', href: 'https://www.guinnessworldrecords.com/world-records/oldest-olympic-swimming-medallist.html'},
        {text: 'Mariko Yugeta ran a marathon in 2:52:13 at 62.', source: 'Canadian Running', href: 'https://runningmagazine.ca/sections/runs-races/japanese-woman-sets-w60-world-record-with-252-marathon-in-osaka/'},
      ],
      note: 'Real athletes. They are not the people pictured and have no connection with form.',
    },
  },
  {
    id: 9, len: .95, rest: .3, tone: {top: '#f4fafa', bottom: '#dcf0f1', sat: 1},
    title: 'Nothing extreme. Keep moving. <em>Lift some weight.</em>', copy: {x: 1.02, y: .22, tall: 'top', long: true},
    alt: 'The hiker bends at the hips with two small weights, the player walks with a weight in each hand, and the dancer presses two light weights overhead, all of them at ease.',
    left: {wide: -.5, tall: -.32},
    wide: [[0, 0, .24, .46, .97], [.3, 0, .16, .46, .97], [1, 4.4, .70, .42, 1.045]],
    tall: [[.08, 0, .5, .36, .97], [.48, 1.12, .5, .35, .97], [.92, 2.2, .5, .30, .97]],
    items: [
      {id: 'hiker-old-hinge', x: 0, tx: 0, mute: ['knL']},
      {id: 'player-old-carry', x: 3.1, tx: 1.12},
      {id: 'dancer-old-press', x: 4.4, tx: 2.2},
    ],
  },
  {
    id: 10, len: 1.3, rest: 1, tone: {top: '#ffefc9', bottom: '#f6d79a', sat: 1}, bright: q => smooth(q, .2, .7),
    title: 'Back in it, <em>their own way.</em>', copy: {fix: 'top', show: [.27, .37, 2, 3], tallShow: [.27, .37, 2, 3], tall: 'bottom'},
    alt: 'The four, older now and lit from head to foot, back in what they love. The couple walk the trail, large and close, the hiker in the middle of the picture. Behind them the player takes a set shot and the dancer stands in an easier arabesque.',
    // The view moves in on the couple; the other two stand a little behind them.
    left: {tall: -.55},
    wide: [[0, -1.35, .5, .40, .96], [.3, -.55, .5, .405, .97], [.52, .10, .5, .405, .97], [.85, .04, .5, .485, 1.10], [1, .06, .5, .505, 1.13]],
    tall: [[.05, 0, .5, .47, 1.0], [.32, 1.72, .5, .43, 1.0], [.74, 3.59, .5, .40, .975], [.95, 3.62, .5, .425, 1.0]],
    items: [
      {id: 'player-old-shot', x: -1.56, tx: 0, near: .8},
      {id: 'dancer-old-arabesque', x: 1.66, tx: 1.72, near: .8},
      {id: 'partner-old-walk', x: -.70, tx: 3.22, near: 1, drift: .05},
      {id: 'hiker-old-walk', x: .02, tx: 3.84, near: 1.05, drift: .05},
    ],
  },
];
let clock = 0;
for (const scene of scenes) { scene.start = clock; clock += scene.len; }
/** Screens of scrolling from the first moment to the last. */
export const LENGTH = clock;

/* ------------------------------------------------------------------ the stage */

const hex = value => [1, 3, 5].map(at => parseInt(value.slice(at, at + 2), 16) / 255);
const lerp3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const luminance = c => { const l = c.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; };

/** Smooth interpolation through keys without overshoot, so the camera never lurches. */
function curve(keys) {
  const n = keys.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((keys[i + 1][1] - keys[i][1]) / Math.max(1e-6, keys[i + 1][0] - keys[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return t => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], s = (t - keys[i][0]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * keys[i][1] + (s3 - 2 * s2 + s) * h * m[i] + (3 * s2 - 2 * s3) * keys[i + 1][1] + (s3 - s2) * h * m[i + 1];
  };
}

/** Places the scenes along the floor and plots the camera for this shape of screen. `notes` is the floor line of those who stand above their notes. */
export function plan(aspect, notes = .765) {
  const tall = aspect < .8, xs = [], zooms = [], feet = [], placed = [];
  let cursor = 0;
  for (const scene of scenes) {
    const path = tall ? scene.tall : scene.wide, first = scene.id === 1, last = scene.id === scenes.length;
    const pad = q => tall ? q : mix(first ? 0 : .15 / scene.len, last ? 1 : 1 - .15 / scene.len, q);
    const local = path.map(([q, x, u, near, floor, fit]) => { const above = floor === 'notes', foot = above ? notes : floor, zoom = (fit ? Math.min(near, aspect / fit) : near) * (above ? clamp((notes - .25) / .515, .7, 1) : 1); return {t: scene.start + pad(q) * scene.len, x: x - (u - .5) * aspect / zoom, zoom, foot}; });
    const spots = scene.items.flatMap(item => { const x = tall ? item.tx ?? item.x : item.x; return typeof x === 'function' ? [x(0)] : [x]; });
    const half = local.map(key => aspect / key.zoom / 2 * .9);
    // Tall screens keep neighbours within reach; wide ones give each scene the whole view.
    const shape = tall ? 'tall' : 'wide';
    const left = scene.left?.[shape] ?? (tall ? Math.min(local[0].x, ...spots) - .42 : Math.min(local[0].x - half[0], ...spots.map(x => x - .5)));
    const right = scene.right?.[shape] ?? (tall ? Math.max(local.at(-1).x, ...spots) + .42 : Math.max(...local.map((key, i) => key.x + (i && scene.deep ? half[0] : half[i])), ...spots.map(x => x + .5)));
    const origin = cursor - left;
    placed.push({origin, left: cursor, right: origin + right});
    cursor = origin + right + .05 + (tall ? 0 : scene.after ?? 0);
    local.forEach((key, i) => {
      const dwell = tall ? Math.min(.05, scene.len * .02) : 0, x = key.x + origin;
      if (dwell && i && i < local.length - 1) xs.push([key.t - dwell, x - .02], [key.t + dwell, x + .02]); else xs.push([key.t, x]);
      zooms.push([key.t, key.zoom]); feet.push([key.t, key.foot]);
    });
  }
  return {tall, aspect, placed, x: curve(xs), zoom: curve(zooms), foot: curve(feet)};
}

const HEAD = `#version 300 es
precision highp float;`;
const WARP = `
uniform vec2 uJ[15]; uniform vec4 uPlace; uniform vec4 uFrame; uniform vec4 uMove; uniform vec4 uLoose[4]; uniform float uBody; uniform float uTime;
vec2 warp(vec2 p){
  vec2 o=p;
  if(uBody>.5){
    float foot=min(uJ[13].y,uJ[14].y); vec2 hip=(uJ[9]+uJ[10])*.5; vec2 chest=mix(uJ[2],uJ[1],.45);
    float up=smoothstep(foot+.06,max(hip.y,foot+.3),o.y);
    p.x+=uMove.y*up*(o.y-foot);
    vec2 d=o-chest; float g=exp(-dot(d,d)/.040);
    p+=d*g*uMove.x*.030; p.y+=uMove.x*.0065*smoothstep(uJ[2].y,uJ[1].y,o.y);
    d=o-uJ[0]; g=exp(-dot(d,d)/.030); vec2 r=o-uJ[1]; p+=vec2(-r.y,r.x)*uMove.z*g;
    for(int i=7;i<9;i++){ d=o-uJ[i]; g=exp(-dot(d,d)/.026); p+=vec2(1.,.35)*uMove.w*g*(i==7?1.:-.8); }
  }
  for(int i=0;i<4;i++){ if(uLoose[i].z<=0.) continue; vec2 d=abs(o-uLoose[i].xy)/uLoose[i].zw; float w=(1.-smoothstep(.2,1.,d.x))*(1.-smoothstep(.2,1.,d.y));
    p+=w*vec2(.012*sin(uTime*1.7+o.y*7.),.004*sin(uTime*1.25+o.x*6.))+w*vec2(uMove.y*.9,0.); }
  return p;
}
vec4 place(vec2 p){ vec2 s=uPlace.xy+vec2(p.x,-p.y)*uPlace.z; return vec4(2.*s.x/uPlace.w-1.,1.-2.*s.y,0.,1.); }`;
const BODY_V = `${HEAD}
layout(location=0) in vec2 aUv; out vec2 vA; out vec2 vB; out float vG;${WARP}
uniform float uL[15]; uniform float uSpread; uniform float uDark; uniform float uFrames;
uniform vec2 uP[30]; uniform vec2 uPA[30]; uniform vec2 uPB[30];
void main(){ vec2 p=vec2((aUv.x-uFrame.x)*uFrame.z,(uFrame.y-aUv.y)*uFrame.w); vA=vB=aUv; vG=0.;
  if(uFrames>.5){
    // Between two frames both pictures are first carried to the joints as they are now, so limbs meet instead of doubling.
    vec2 da=vec2(0.),db=vec2(0.); float s=.02;
    for(int i=0;i<30;i++){ vec2 d=p-uP[i]; bool arm=(i>4&&i<9)||(i>14&&i<19)||(i>23&&i<28); float w=exp(-dot(d,d)/(arm?.0055:.012)); da+=w*(uP[i]-uPA[i]); db+=w*(uP[i]-uPB[i]); s+=w; }
    vec2 toUv=vec2(1./uFrame.z,-1./uFrame.w); vA-=da/s*toUv; vB-=db/s*toUv; }
  if(uBody>.5){ float g=0.;
    for(int i=0;i<15;i++){ vec2 d=p-uJ[i]; float r=.0062*(1.+uSpread*9.+uDark*.7)*(.35+.65*uL[i]); g+=uL[i]*exp(-dot(d,d)/r); }
    // Off the face: whatever is near the head stays as it was lit.
    vec2 f=p-uJ[0]; g*=smoothstep(.011,.034,dot(f,f)); vG=1.-exp(-g*(.74+.45*uDark+uSpread)); }
  gl_Position=place(warp(p)); }`;
const BODY_F = `${HEAD}
in vec2 vA; in vec2 vB; in float vG; out vec4 o; uniform sampler2D uTex; uniform vec4 uCellA; uniform vec4 uCellB; uniform float uCellMix;
uniform vec4 uGrade; uniform vec3 uHaze; uniform float uRim; uniform vec4 uFrame;
vec4 cell(vec4 box,vec2 uv){ return texture(uTex,box.xy+clamp(uv,.002,.998)*box.zw); }
void main(){
  vec4 c;
  if(uCellMix>.001&&uCellMix<.999){ vec4 ca=cell(uCellA,vA), cb=cell(uCellB,vB); c=mix(ca,cb,uCellMix);
    // One solid body at every moment: colors mix, the outline never turns see-through.
    if(c.a>.001) c*=max(ca.a,cb.a)/c.a; }
  else c=uCellMix<.5?cell(uCellA,vA):cell(uCellB,vB);
  if(c.a<.004) discard;
  float l=dot(c.rgb,vec3(.3,.59,.11)); c.rgb=mix(vec3(l),c.rgb,uGrade.x);
  if(vG>.002&&c.a>.02){
    // Soft light: the body's own shading decides how much shows, so cloth keeps its color. Pale cloth takes less, or it washes out.
    vec3 a=c.rgb/c.a; float g=vG*(1.-.38*smoothstep(.45,.75,l/c.a)); vec3 b=.5+.5*g*vec3(1.,.70,.34); a=(1.-2.*b)*a*a+2.*b*a; a*=1.-g*vec3(0.,.035,.15)*smoothstep(.35,.9,l/c.a);
    c.rgb=a*c.a; }
  // In the dark the light also draws a soft line around whoever has risen.
  if(uRim>.01&&c.a>.1){ vec2 e=vec2(.011/uFrame.z,.011/uFrame.w), q=uCellMix<.5?vA:vB; vec4 box=uCellMix<.5?uCellA:uCellB;
    float in_=(cell(box,q+vec2(e.x,0.)).a+cell(box,q-vec2(e.x,0.)).a+cell(box,q-vec2(0.,e.y)).a+cell(box,q+vec2(e.x,-e.y)*.7).a+cell(box,q-vec2(e.x,e.y)*.7).a)*.2;
    c.rgb+=vec3(1.,.74,.40)*(1.-in_)*smoothstep(.55,.95,c.a)*uRim; }
  c.rgb=mix(c.rgb,vec3(1.,.90,.66)*(.60*c.a+.62*l),uGrade.y*.94);
  c.rgb=mix(c.rgb,uHaze*c.a,uGrade.z);
  o=min(c,vec4(1.))*uGrade.w;
}`;
const DOT_V = `${HEAD}
layout(location=0) in vec3 aDot; uniform float uL[15]; uniform float uW[15]; uniform float uE[15]; uniform float uB[15]; uniform float uSize; out vec2 vD; out float vL; out float vW; out vec2 vE;${WARP}
void main(){ int i=int(aDot.z); vD=aDot.xy; vL=uL[i]; vec2 off=uJ[i]-uJ[0]; vW=uW[i]*smoothstep(.0145,.028,dot(off,off)); /* never on a face */ vE=vec2(uE[i],uB[i]); vec2 c=warp(uJ[i]); gl_Position=place(c+aDot.xy*uSize*(vW<.01?0.:mix(.62,1.,vW)*(1.+1.2*uB[i]))); }`;
const DOT_F = `${HEAD}
in vec2 vD; in float vL; in float vW; in vec2 vE; out vec4 o; uniform vec4 uGrade; uniform float uDark; uniform float uPale;
void main(){ float d=dot(vD,vD); if(d>1.||vW<.01) discard; float edge=(1.-d)*(1.-d);
  float core=exp(-d*230.), near=exp(-d*62.), far=(exp(-d*15.)*.5+exp(-d*5.)*.16)*edge;
  float live=smoothstep(.1,.7,vL), on=mix(.26,1.,vL)*mix(.55,1.,vW);
  vec3 warm=mix(vec3(.58,.68,.68),vec3(1.,.66,.22),live), hot=mix(vec3(.84,.89,.87),vec3(1.,.97,.89),live);
  // On pale tones the point is held by a little amber; in the dark it is free to bloom.
  float halo=near*mix(.50,.42,uDark)+far*mix(.10,.42,uDark)*live; halo*=1.-.45*uPale; core*=1.-.2*uPale;
  // An ember: larger than the rest, and it cools from gold to a dull grey-green while the scene passes.
  float ember=vE.y, disc=(exp(-d*13.)*.78+exp(-d*34.)*.22)*edge;
  warm=mix(warm,mix(vec3(1.,.66,.20),vec3(.37,.49,.43),vE.x),ember); hot=mix(hot,mix(vec3(1.,.97,.89),vec3(.60,.69,.64),vE.x),ember);
  halo=mix(halo,disc*mix(.95,.90,vE.x),ember); core=mix(core,core*mix(1.,.7,vE.x),ember); on=mix(on,1.,ember);
  vec3 rgb=hot*core+warm*halo*(1.-core); float cover=core+(1.-core)*halo*mix(mix(.92,.35,uDark),.96,ember);
  o=vec4(rgb,cover)*on*smoothstep(0.,.25,vW)*uGrade.w; }`;
const FULL_V = `${HEAD}
layout(location=0) in vec2 aUv; out vec2 vUv; out vec3 vTop; out vec3 vBottom; uniform vec3 uTop[6]; uniform vec3 uBottom[6];
void main(){ vUv=aUv; vec3 a=vec3(0.),b=vec3(0.); float s=0.;
  for(int i=0;i<6;i++){ float d=(aUv.x-float(i)/5.)*5.; float w=exp(-d*d*.9); a+=uTop[i]*w; b+=uBottom[i]*w; s+=w; }
  vTop=a/s; vBottom=b/s; gl_Position=vec4(aUv.x*2.-1.,1.-aUv.y*2.,0.,1.); }`;
const FULL_F = `${HEAD}
in vec2 vUv; in vec3 vTop; in vec3 vBottom; out vec4 o; uniform vec4 uGlow; uniform vec3 uGlowColor; uniform vec4 uVeil; uniform vec2 uCorner; uniform float uAspect;
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec3 c=mix(vTop,vBottom,smoothstep(-.05,1.,vUv.y));
  vec2 g=vec2((vUv.x-uGlow.x)*uAspect,(vUv.y-uGlow.y)*1.15); c=mix(c,uGlowColor,uGlow.z*exp(-dot(g,g)/uGlow.w)*(1.-smoothstep(.72,1.,vUv.y)));
  float al=1.; if(uVeil.x>=0.) { al=max(uVeil.x*smoothstep(uVeil.w-.072,uVeil.w-.008,vUv.y),uVeil.y*(1.-smoothstep(uVeil.z-.03,uVeil.z+.035,vUv.y)));
    float ends=max(1.-smoothstep(uCorner.x,uCorner.x*2.,vUv.x),smoothstep(1.-uCorner.y*1.6,1.-uCorner.y,vUv.x)); al=max(al,.8*ends*(1.-smoothstep(.03,.10,vUv.y))); }
  c+=(hash(gl_FragCoord.xy)-.5)/160.; o=vec4(c*al,al); }`;

// Joints, the middle of each limb, and what lies past the last joint (hands, toes, crown): enough points to carry one frame onto the next.
const LIMBS = [[3, 5], [4, 6], [5, 7], [6, 8], [9, 11], [10, 12], [11, 13], [12, 14], [1, 2]], ENDS = [[5, 7, .55], [6, 8, .55], [5, 7, .3], [6, 8, .3], [1, 0, .8], [1, 0, .4]];
const POINTS = JOINTS.length + LIMBS.length + ENDS.length;
/** The farthest any joint moves from one frame to the next, in metres, beside the movement of the body as a whole. */
function stride(a, b) {
  const core = [2, 3, 4, 9, 10], move = k => core.reduce((sum, i) => sum + b[i][k] - a[i][k], 0) / core.length, dx = move(0), dy = move(1);
  return Math.max(...a.map((p, i) => Math.hypot(b[i][0] - p[0] - dx, b[i][1] - p[1] - dy)));
}
/** True when a still shows the last frame of a movement: the same body, joint for joint. */
function same(still, moving) {
  const place = (figure, set) => { const middle = (set.hipL[0] + set.hipR[0]) / 2; return JOINTS.map(name => set[name] && [(set[name][0] - middle) * figure.w / figure.ppm, (figure.floor - set[name][1]) * figure.h / figure.ppm]); };
  if (!still.joints) return false;
  const a = place(still, still.joints), b = place(moving, moving.frames.joints.at(-1));
  return a.every((p, i) => !p || !b[i] || Math.hypot(p[0] - b[i][0], p[1] - b[i][1]) < .05);
}
function withLimbs(j, out = new Float32Array(POINTS * 2)) {
  out.set(j); let k = 30;
  for (const [a, b] of LIMBS) { out[k++] = (j[a * 2] + j[b * 2]) / 2; out[k++] = (j[a * 2 + 1] + j[b * 2 + 1]) / 2; }
  for (const [a, b, on] of ENDS) { out[k++] = j[b * 2] + (j[b * 2] - j[a * 2]) * on; out[k++] = j[b * 2 + 1] + (j[b * 2 + 1] - j[a * 2 + 1]) * on; }
  return out;
}

function program(gl, vertex, fragment) {
  const make = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); return s; };
  const p = gl.createProgram(), vs = make(gl.VERTEX_SHADER, vertex), fs = make(gl.FRAGMENT_SHADER, fragment);
  gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(vs) || gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(p));
  const at = {};
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace('[0]', ''); at[name] = gl.getUniformLocation(p, name); }
  return {p, at};
}

function createStage(story, figures) {
  const stage = story.querySelector('.itb-stage'), sections = [...story.querySelectorAll('.itb-scene')], page = document.documentElement;
  const canvas = document.createElement('canvas'); canvas.className = 'itb-canvas'; canvas.setAttribute('aria-hidden', 'true');
  const wish = {alpha: false, antialias: false, powerPreference: 'high-performance'}, able = canvas.getContext('webgl2', {...wish, failIfMajorPerformanceCaveat: true});
  const gl = able ?? canvas.getContext('webgl2', wish);
  if (!gl) return null;
  const base = new URL('./', import.meta.url), narrow = matchMedia('(max-width: 760px)').matches;
  const body = program(gl, BODY_V, BODY_F), dot = program(gl, DOT_V, DOT_F), full = program(gl, FULL_V, FULL_F);

  const buffer = (data, size) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0); return vao; };
  const cols = 40, rows = 56, grid = [], faces = [];
  for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) grid.push(x / cols, y / rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const a = y * (cols + 1) + x, b = a + cols + 1; faces.push(a, b, a + 1, a + 1, b, b + 1); }
  const mesh = buffer(grid, 2);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW);
  const bands = Array.from({length: 40}, (_, i) => [i / 40, (i + 1) / 40]), quad = buffer(bands.flatMap(([a, b]) => [a, 0, a, 1, b, 0, b, 0, a, 1, b, 1]), 2);
  const dots = buffer(JOINTS.flatMap((_, i) => [-1, -1, i, -1, 1, i, 1, -1, i, 1, -1, i, -1, 1, i, 1, 1, i]), 3);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  /* Everything that can be drawn, with its picture measured in metres. */
  const items = scenes.flatMap((scene, index) => scene.items.flatMap((item, order) => {
    const figure = figures[item.id];
    const moving = figures[item.unless]?.frames && figures[item.unless];
    if (!figure || moving && !(item.sharp && same(figure, moving))) return [];
    if (moving) item = {...item, ...item.sharp};
    if (figure.frames) item = {...item, ...item.framed};
    const across = figure.w / figure.ppm, down = figure.h / figure.ppm;
    const joints = set => set ? JOINTS.map(name => set[name] ?? [.5, .5]) : null;
    const frames = figure.frames?.joints?.map(joints) ?? [joints(figure.joints)];
    const hips = set => (set.hipL[0] + set.hipR[0]) / 2, first = frames.find(Boolean);
    // A still that takes over from a movement stands where the last frame stands, not where the first one did.
    const step = moving ? (hips(moving.frames.joints.at(-1)) - hips(moving.frames.joints[0])) * moving.w / moving.ppm / across : 0;
    const anchor = first ? (first[9][0] + first[10][0]) / 2 - step : .5;
    const metres = set => {
      const at = set?.map(([x, y]) => [(x - anchor) * across, (figure.floor - y) * down]);
      if (at) at[1] = [mix(at[1][0], (at[3][0] + at[4][0]) / 2, .45), mix(at[1][1], (at[3][1] + at[4][1]) / 2, .45)]; // the nape, clear of the jaw
      return at;
    };
    const loose = new Float32Array(16);
    (figure.loose ?? []).slice(0, 4).forEach(([x, y, w, h], i) => loose.set([(x + w / 2 - anchor) * across, (figure.floor - y - h / 2) * down, w * across / 2, h * down / 2], i * 4));
    return [{...item, pale: item.id.startsWith('dancer'), figure, across, down, anchor, index, frames: frames.map(metres), far: frames.map((set, k) => frames[k + 1] && first ? stride(metres(set), metres(frames[k + 1])) > .19 : false), flat: frames.map(set => withLimbs(set ? metres(set).flat() : new Float32Array(30))), points: new Float32Array(POINTS * 2), loose, body: Boolean(first), phase: (index * 3 + order) * 1.93, texture: null, ready: 0, state: 'idle', j: new Float32Array(30), l: new Float32Array(15), e: new Float32Array(15), b: new Float32Array(15), w: new Float32Array(JOINTS.map(name => item.mute?.includes(name) ? 0 : WEIGHT[name]))}];
  }));
  for (const item of items) { item.near ??= 1; if (item.gone) items.find(other => other.id === item.unless).over = item; }
  const weights = new Float32Array(JOINTS.map(name => WEIGHT[name]));
  const drawOrder = [...items].sort((a, b) => a.near - b.near);

  async function load(item) {
    item.state = 'loading';
    try {
      const image = new Image(); image.decoding = 'async';
      image.src = new URL((narrow || slow) && item.figure.small ? item.figure.small : item.figure.file, base).href;
      await image.decode();
      if (item.state !== 'loading' || !running) { item.state = 'idle'; return; }
      const bitmap = await createImageBitmap(image, {premultiplyAlpha: 'premultiply'}).catch(() => image);
      if (item.state !== 'loading' || !running) { item.state = 'idle'; return; }
      item.bitmap = bitmap; item.state = 'here';
      wake(); // the chip gets them one at a time, between two pictures
    } catch { item.state = 'missing'; }
  }
  /** Hands one decoded picture to the graphics chip. */
  function hand(item) {
    const {bitmap} = item; item.bitmap = null;
    item.texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, item.texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !bitmap.close);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap); bitmap.close?.();
    if (!slow) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, slow ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    item.state = 'ready'; changed = true; if (!slow) skip = Math.max(skip, 1); wake();
  }
  const drop = item => { item.bitmap?.close?.(); item.bitmap = null; if (item.texture) gl.deleteTexture(item.texture); item.texture = null; item.state = 'idle'; item.ready = 0; };
  /** The scene in view first, then the next two; far scenes give their memory back. */
  function stock(current) {
    const waiting = items.some(item => item.index === current && item.state !== 'ready' && item.state !== 'missing');
    // The four at the turn come early, in the quiet once everything nearer is here: that moment must not be empty.
    const near = items.some(item => item.index >= current && item.index <= current + 2 && item.state !== 'ready' && item.state !== 'missing');
    for (const item of items) {
      const ahead = item.index - current;
      const turn = item.id.endsWith('-turn') && ahead > 2 && ahead <= (narrow ? 5 : 6);
      if (item.state === 'idle' && (ahead === 0 || (!waiting && ahead >= -1 && ahead <= 2) || (turn && !near))) load(item);
      else if ((item.state === 'ready' || item.state === 'here') && (ahead < -2 || (ahead > 3 && !turn))) drop(item);
    }
  }

  const copies = sections.flatMap((section, index) => {
    const scene = scenes[index];
    return [
      ...[...section.querySelectorAll('.itb-copy')].map((node, i) => ({node, scene, index, spec: i ? scene.more.copy : scene.copy})),
      ...[...section.querySelectorAll('.itb-fact')].map((node, i) => ({node, scene, index, fact: scene.facts[i]})),
      ...[...section.querySelectorAll('.itb-record')].map(node => ({node, scene, index, fact: scene.record, last: true})),
    ];
  });
  const cue = story.querySelector('.itb-cue');
  const tones = scenes.map(scene => ({top: hex(scene.tone.top), bottom: hex(scene.tone.bottom), deep: scene.deep && {top: hex(scene.deep.top), bottom: hex(scene.deep.bottom)}, gold: scene.gold && {top: hex(scene.gold.top), bottom: hex(scene.gold.bottom)}}));
  let route, H = 1, W = 1, dpr = 1, running = false, seen = true, raf = 0, t = 0, target = 0, last = 0, lean = 0, still = 0, lastX = 0, current = -1, marks = [];
  let slow = false, over = false, changed = true, skip = 2; // the pace, see below

  const within = (scene, t) => (t - scene.start) / scene.len;
  const deepIndex = scenes.findIndex(scene => scene.deep), deepTone = tones[deepIndex];
  /** The world's own tone at one place across the screen; in the turn, green and then gold sweep over it. */
  function toneAt(u, t, x, zoom) {
    const at = x + (u - .5) * route.aspect / zoom, turn = within(scenes[deepIndex], t);
    const own = index => index === deepIndex && turn > .815 ? deepTone.gold : tones[index];
    let index = route.placed.findIndex(p => at < p.right + .075); if (index < 0) index = scenes.length - 1;
    let {top, bottom} = own(index); const p = route.placed[index], soft = .55 / zoom * Math.min(1, route.aspect);
    const over = (tone, k) => { top = lerp3(top, tone.top, k); bottom = lerp3(bottom, tone.bottom, k); };
    if (index + 1 < scenes.length && at > p.right - soft) over(own(index + 1), .5 * smooth(at, p.right - soft, p.right + .075));
    else if (index > 0 && at < p.left + soft) over(own(index - 1), .5 * (1 - smooth(at, p.left - .075, p.left + soft)));
    if (turn > 0 && turn < 1.04) {
      const front = (from, to) => smooth(smooth(turn, from, to) * 1.9 - .45, u - .45, u + .45);
      over(deepTone.deep, front(.025, .125) * (turn < .82 ? 1 : 0)); over(deepTone.gold, front(.70, .81) * (1 - smooth(turn, .95, 1.04)));
    }
    return {top, bottom};
  }

  function measure() {
    const width = stage.clientWidth, height = stage.clientHeight;
    if (!width || !height) return;
    W = width; H = height; resize();
    route = plan(W / H); story.classList.toggle('is-tall', route.tall);
    for (const copy of copies) { copy.top = copy.node.offsetTop / H; copy.end = copy.top + copy.node.offsetHeight / H; }
    // On a phone the three stand on a floor just above the tallest of their notes.
    if (route.tall) route = plan(W / H, Math.min(.8, ...copies.filter(copy => copy.fact && !copy.last).map(copy => copy.top)) - .03);
    read(); if (Math.abs(target - t) > 0) t = target;
  }

  /*
   * The pace. Scrolling always comes first: where drawing is slow, the picture gets coarser, then it is
   * drawn only when the place in the story changes, with rests in between, and where even that is too
   * much the finished still pictures take over at the same place.
   */
  const best = page.dataset.itbQuality === 'full'; // for making our own pictures
  let levels = [1], level = -1, lowered = false, raised = false, eased = false, gaps = [], heavy = 0, fence = null, drawnAt = 0, drawnFor = -1, restUntil = 0, handedAt = 0, steady = 0, lastFrame = 0, drew = false, life = 0, blank = true;
  function resize() {
    const cap = Math.min(devicePixelRatio || 1, W < 760 ? 1.5 : 2);
    levels = [cap, ...[1.5, 1.25, 1, .75, .5].filter(step => step < cap)];
    if (level < 0) { level = 0; if (!able && !best) { slow = true; while (level < levels.length - 1 && levels[level] > .75) level++; } }
    level = Math.min(level, levels.length - 1); dpr = levels[level];
    changed = true; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width === w && canvas.height === h) return;
    canvas.width = w; canvas.height = h; blank = true; // a new size empties the picture, so the next one may not wait
  }
  /** Takes in what one picture cost, in milliseconds, and settles how many we can afford. */
  function note(cost) {
    if (best) return;
    if (skip > 0 && !slow) { skip--; return; }
    gaps.push(cost); if (gaps.length > 12) gaps.shift();
    const middle = [...gaps].sort((a, b) => a - b)[gaps.length >> 1], last = level === levels.length - 1;
    if (gaps.length < (middle > 150 ? (slow ? 1 : 2) : middle > 60 ? 4 : 12)) return;
    if (middle > 60) slow = true; else if (slow && middle < 40 && !eased) { slow = false; eased = true; gaps = []; return; }
    if (middle > 34 && !last) {
      const afford = levels[level] * Math.sqrt(30 / middle);
      do level++; while (level < levels.length - 1 && levels[level] > afford);
      lowered = true; gaps = []; skip = 1; heavy = 0; resize();
    } else if (middle < 20 && lowered && !raised && !slow && gaps.length === 12) { level--; raised = true; gaps = []; skip = 1; resize(); }
    else if (middle > 160 && last) { heavy ||= performance.now(); if (performance.now() - heavy > 1500) { over = true; stop(); story.classList.add('is-still'); } }
    else heavy = 0;
  }
  function frame(now) {
    raf = 0;
    if (!running || !seen || document.hidden || !route) return;
    if (fence) {
      if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) { raf = requestAnimationFrame(frame); return; }
      gl.deleteSync(fence); fence = null; const done = performance.now(); restUntil = done + 3 * (done - drawnAt); if (drew) note(done - drawnAt);
    } else if (drew && !slow) note(now - lastFrame);
    if (!running) return;
    steady = now - lastFrame < 45 ? steady + 1 : 0; // a big picture is handed over only once the last one has been digested
    drew = false; lastFrame = now; read();
    const moved = Math.abs(target - drawnFor) > .0006, wanted = slow ? changed || moved || gaps.length < 3 : best || moved || changed || Math.abs(target - t) > .0015 || now - last > 29;
    const next = (slow || now - handedAt > 70 && steady > 2 || now - handedAt > 350) && items.filter(item => item.state === 'here').sort((a, b) => Math.abs(a.index - current) - Math.abs(b.index - current))[0];
    if ((wanted || next) && (!slow || blank || performance.now() >= restUntil)) {
      drawnAt = performance.now();
      if (next) { hand(next); handedAt = now; steady = 0; }
      if (!next || !slow || blank) { changed = blank = false; draw(now); drew = true; drawnFor = target; }
      if (slow) { fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
    }
    if (wanted || next || !slow) raf ||= requestAnimationFrame(frame); // otherwise the next scroll wakes us
  }

  const header = document.querySelector('.itb-header');
  function read() {
    const at = -story.getBoundingClientRect().top / H, left = 1 - smooth(at, LENGTH - .1, LENGTH + .01);
    target = clamp(at, 0, LENGTH);
    if (header && header.dataset.left !== left.toFixed(2)) { header.dataset.left = left.toFixed(2); header.style.opacity = left; header.style.visibility = left < .02 ? 'hidden' : 'visible'; }
  }

  function copyAt(copy, t, x, zoom) {
    const {scene, spec, fact, node} = copy, q = within(scene, t);
    let opacity, dx = 0;
    if (fact) {
      const p = route.placed[copy.index];
      if (route.tall) { opacity = copy.last ? smooth(q, .73, .775) * (1 - smooth(q, .95, .985)) : smooth(q, fact.q - .076, fact.q - .055) * (1 - smooth(q, fact.q + .046, fact.q + .064)); dx = (fact.q - q) * W * .4; }
      else { opacity = (H < 500 && copy.last ? smooth(q, .73, .78) : smooth(q, .1, .18)) * (1 - (H < 500 && fact.age === 80 ? smooth(q, .67, .72) : smooth(q, 1, 1.07))); dx = (W / 2) + (p.origin + fact.x - x) * zoom * H; }
    } else {
      const edge = 1 / scene.len, first = scene.id === 1, final = scene.id === scenes.length;
      const s = (route.tall ? spec.tallShow : null) ?? spec.show ?? [first ? -2 : 0, first ? -1 : edge * .06, 1 - edge * .09, 1 - edge * .02];
      const free = !route.tall && !spec.fix;
      if (free && !spec.show) opacity = (first ? 1 : smooth(q, -.12 / scene.len, .12 / scene.len)) * (1 - smooth(q, 1 - .05 / scene.len, 1 + .16 / scene.len));
      else opacity = smooth(q, s[0], s[1]) * (final ? 1 : 1 - smooth(q, s[2], s[3]));
      if (free) dx = (W / 2) + (route.placed[copy.index].origin + spec.x - x) * zoom * H;
      else dx = (clamp((s[1] + Math.min(1, s[2])) / 2 - q, -.5, .5)) * W * (final ? 0 : .05);
    }
    if (Math.abs((copy.opacity ?? -1) - opacity) > .002) { node.style.opacity = opacity.toFixed(3); node.style.pointerEvents = opacity > .6 ? 'auto' : 'none'; copy.opacity = opacity; }
    if (opacity > 0) node.style.transform = `translate3d(${dx.toFixed(1)}px,0,0)`;
    return opacity;
  }

  function draw(now) {
    const dt = tick(now, last); last = now;
    t = slow || Math.abs(target - t) > 2.2 || Math.abs(target - t) < .0004 ? target : t + (target - t) * (1 - Math.exp(-dt / .11));
    // At rest a movement settles on a real picture, never between two.
    const resting = Math.abs(target - t) < .0015; still = slow ? 1 : still + ((resting ? 1 : 0) - still) * (1 - Math.exp(-dt / (resting ? .22 : .07)));
    if (!slow) life += dt;
    const time = life, breathe = Math.sin(time * .33);
    const zoom = route.zoom(t) * (1 + .004 * breathe), foot = route.foot(t), x = route.x(t) + .010 * Math.sin(time * .21), hy = foot - EYE * zoom, aspect = route.aspect;
    lean = slow ? 0 : lean + (clamp((x - lastX) / dt * .004, -.012, .012) - lean) * (1 - Math.exp(-dt / .25)); lastX = x;
    let now_ = scenes.findIndex(scene => t < scene.start + scene.len); if (now_ < 0) now_ = scenes.length - 1;
    stock(now_);
    if (now_ !== current) { current = now_; stage.dataset.scene = scenes[current].id; }

    let veilBottom = 0, veilTop = 0, veilEnd = .24, veilFrom = .8;
    for (const copy of copies) {
      if (Math.abs(copy.index - current) > 1) { if (copy.opacity !== 0) { copy.node.style.opacity = 0; copy.node.style.pointerEvents = 'none'; copy.opacity = 0; } continue; }
      const o = copyAt(copy, t, x, zoom);
      if (route.tall) { if (copy.last) continue; if (copy.fact) continue; if (copy.spec.tall === 'bottom') { if (o > veilBottom) { veilBottom = o; veilFrom = copy.top; } } else if (copy.spec.tall === 'top' && o * .85 > veilTop) { veilTop = o * .85; veilEnd = copy.end; } }
    }
    if (cue) cue.style.opacity = (1 - smooth(t, .08, .3)).toFixed(2);

    const top = new Float32Array(18), bottom = new Float32Array(18), samples = [];
    for (let i = 0; i < 6; i++) { const tone = toneAt(i / 5, t, x, zoom); samples.push(tone); top.set(tone.top, i * 3); bottom.set(tone.bottom, i * 3); }
    const deepNow = clamp(1 - luminance(samples[2].top) * 2.2);
    const under = (a, b) => luminance(lerp3(lerp3(samples[a].top, samples[b].top, .5), samples[a].bottom, .06)) < .24, dark = under(0, route.tall ? 1 : 0), darkRight = under(5, route.tall ? 4 : 5);
    page.classList.toggle('itb-dark-left', dark); page.classList.toggle('itb-dark-right', darkRight);

    gl.viewport(0, 0, canvas.width, canvas.height); gl.activeTexture(gl.TEXTURE0);
    const ground = veil => {
      gl.useProgram(full.p); gl.bindVertexArray(quad);
      gl.uniform3fv(full.at.uTop, top); gl.uniform3fv(full.at.uBottom, bottom); gl.uniform1f(full.at.uAspect, aspect);
      const warm = scenes[current].tone.sat, turn = within(scenes[deepIndex], t);
      // In the turn the light behind the four grows and moves along with whoever is rising.
      const dawn = smooth(turn, .16, .70);
      if (deepNow > .5) { gl.uniform4f(full.at.uGlow, route.tall ? .5 : mix(.12, .82, clamp((turn - .12) / .56)), .62, .12 + .30 * dawn, mix(.35, .9, dawn)); gl.uniform3fv(full.at.uGlowColor, lerp3([.14, .44, .36], [.62, .60, .30], dawn)); }
      else { const lamp = scenes[current].bright?.(within(scenes[current], t)) ?? 0; // in the gold the light gathers behind the couple
        gl.uniform4f(full.at.uGlow, mix(.30 + .16 * Math.sin(time * .09), .48, lamp), mix(.18 + .08 * Math.sin(time * .07 + 1), .44, lamp), mix(.42 * warm, .8, lamp), mix(1.1, .42, lamp)); gl.uniform3fv(full.at.uGlowColor, [1, .985, .93]); }
      gl.uniform4f(full.at.uVeil, veil ? veilBottom : -1, veil ? veilTop : 0, veilEnd, veilFrom);
      gl.uniform2f(full.at.uCorner, 92 / W, 150 / W);
      gl.drawArrays(gl.TRIANGLES, 0, bands.length * 6);
    };
    gl.disable(gl.BLEND); ground(false); gl.enable(gl.BLEND);

    for (const item of drawOrder) {
      if (item.state !== 'ready' || Math.abs(item.index - current) > 1) continue;
      const scene = scenes[item.index], q = within(scene, t) + (route.tall ? item.ahead ?? 0 : 0), scale = zoom * item.near;
      const spot = route.tall ? item.tx ?? item.x : item.x, count = item.frames.length;
      const home = route.placed[item.index].origin + (typeof spot === 'function' ? spot(clamp(q)) : spot);
      const span = item.play, passing = aspect / 2 + (home - x) * scale;
      const run = count > 1 ? item.scrub ? item.scrub(clamp(q)) : span ? smooth(passing / aspect, span[0], span[1]) : item.figure.frames.loop ? (slow ? t * 2.6 : time) / (item.figure.frames.seconds ?? (item.id.includes('dribble') ? .75 : 1.15)) + item.phase : smooth(q, .1, .9) : 0;
      let sx = passing + (item.travel && count > 1 ? item.travel * (run - .5) : item.travel ? item.travel * .5 * (.5 - passing / aspect) : 0) * scale + (item.drift ? item.drift * (clamp(q) + .25 * Math.sin(time * .22 + item.phase)) * scale : 0);
      let sy = hy + (EYE - ((route.tall ? item.ty : undefined) ?? item.y ?? 0)) * scale;
      if (sx + (1 - item.anchor) * item.across * scale < -.02 || sx - item.anchor * item.across * scale > aspect + .02) continue;
      if (sy - item.figure.floor * item.down * scale > 1.02 || sy + (1 - item.figure.floor) * item.down * scale < -.02) continue;
      item.ready = slow ? 1 : clamp(item.ready + dt / .5);
      const alpha = (item.alpha?.(q) ?? 1) * (item.over?.ready === 1 ? 1 - item.over.gone(q) : 1) * item.ready * item.ready * (3 - 2 * item.ready);
      if (alpha < .003) continue;
      const flare = item.flare?.(q) ?? 0, bright = scene.bright?.(within(scene, t)) ?? 0;
      // Between two frames of a movement the lights travel with the body. Where a hand moves too far between them, the frames change over at once: stretched, an arm would tear.
      const looped = Boolean(item.figure.frames?.loop), along = clamp(run) * (count - 1), far = item.far?.[Math.min(count - 2, Math.floor(along))], at = looped ? (run % 1 + 1) % 1 * count : item.whole || far ? Math.round(along) : mix(along, Math.round(along), still);
      const f0 = clamp(Math.floor(at), 0, count - 1), f1 = looped ? (f0 + 1) % count : Math.min(count - 1, f0 + 1), fk = at - f0, mixed = smooth(fk, .38, .62);
      if (item.body) for (let i = 0; i < 15; i++) { item.j[i * 2] = mix(item.frames[f0][i][0], item.frames[f1][i][0], fk); item.j[i * 2 + 1] = mix(item.frames[f0][i][1], item.frames[f1][i][1], fk); }
      // Someone with a ball in the hands is shown frame by frame, or the ball would be pulled out of shape; the body as a whole still travels smoothly in between.
      if (item.whole) { const a = Math.floor(along), b = Math.min(count - 1, a + 1), k = mix(along, Math.round(along), still) - a; let mx = 0, my = 0;
        for (const i of [2, 3, 4, 9, 10]) { mx += mix(item.frames[a][i][0], item.frames[b][i][0], k) - item.frames[f0][i][0]; my += mix(item.frames[a][i][1], item.frames[b][i][1], k) - item.frames[f0][i][1]; }
        sx += mx / 5 * scale; sy -= my / 5 * scale; }
      const levels = item.lit?.(q), pulse = time * 1.05 + item.phase;
      const quiet = item.hurt && !item.hurt.returns ? 1 - .66 * item.hurt.fade(q) : 1;
      if (item.hurt) for (let i = 0; i < 15; i++) { const mine = item.hurt.at.includes(JOINTS[i]), fade = mine ? item.hurt.fade(q, JOINTS[i]) : 0; item.e[i] = fade; item.b[i] = !mine ? 0 : (typeof item.hurt.size === 'function' ? item.hurt.size(q, JOINTS[i]) : item.hurt.size) * (i === 1 ? item.hurt.neck ?? .55 : 1); }
      for (let i = 0; i < 15; i++) item.l[i] = (levels ? levels(JOINTS[i]) : 1) * (item.b[i] > 0 ? 1 - item.e[i] : quiet) * item.w[i] * (.92 + .08 * Math.sin(pulse - i * .22)) * (1 - (item.haze ?? 0));
      const calmer = looped ? .35 : 1, breath = calmer * Math.sin(time * 2 * Math.PI / (4.3 + item.phase % .9) + item.phase), sway = calmer * (.0042 * Math.sin(time * .83 + item.phase) + .0016 * Math.sin(time * 1.9 + item.phase * 2)) - lean;
      const lift = item.air ? .012 * Math.sin(time * .9 + item.phase) : 0;

      const shared = at => {
        gl.uniform2fv(at.uJ, item.j); gl.uniform1fv(at.uL, item.l); gl.uniform1f(at.uBody, item.body ? 1 : 0); gl.uniform1f(at.uTime, time + item.phase);
        gl.uniform4f(at.uPlace, sx, sy - lift * scale, scale, aspect); gl.uniform4f(at.uFrame, item.anchor, item.figure.floor, item.across, item.down);
        gl.uniform4f(at.uMove, breath, sway, -.013 * Math.sin(time * .61 + item.phase) - sway * 1.4, .006 * Math.sin(time * 1.1 + item.phase)); gl.uniform4fv(at.uLoose, item.loose);
        const drained = scene.deep ? mix(.62, 1, smooth(item.l[2] + item.l[1], .3, 1.4)) : scene.tone.sat;
        gl.uniform4f(at.uGrade, drained, flare, item.haze ?? 0, alpha);
      };
      gl.useProgram(body.p); gl.bindVertexArray(mesh); shared(body.at); gl.uniform1f(body.at.uDark, Math.max(deepNow, bright * .8));
      const cells = item.figure.frames, cell = k => cells ? [k % cells.cols / cells.cols, Math.floor(k / cells.cols) / cells.rows, 1 / cells.cols, 1 / cells.rows] : [0, 0, 1, 1];
      gl.uniform1f(body.at.uFrames, count > 1 && item.body && !item.whole ? 1 : 0);
      if (count > 1 && item.body && !item.whole) { gl.uniform2fv(body.at.uP, withLimbs(item.j, item.points)); gl.uniform2fv(body.at.uPA, item.flat[f0]); gl.uniform2fv(body.at.uPB, item.flat[f1]); }
      gl.uniform4fv(body.at.uCellA, cell(f0)); gl.uniform4fv(body.at.uCellB, cell(f1)); gl.uniform1f(body.at.uCellMix, mixed);
      gl.uniform1f(body.at.uRim, deepNow * smooth(item.l[2] + item.l[9] + item.l[10] + item.l[3], .6, 3) * .55);
      gl.uniform3fv(body.at.uHaze, lerp3(samples[3].top, samples[3].bottom, .4)); gl.uniform1f(body.at.uSpread, flare); gl.uniform1i(body.at.uTex, 0);
      gl.bindTexture(gl.TEXTURE_2D, item.texture); gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
      if (item.body) { gl.useProgram(dot.p); gl.bindVertexArray(dots); shared(dot.at); gl.uniform1fv(dot.at.uW, item.w); gl.uniform1fv(dot.at.uE, item.e); gl.uniform1fv(dot.at.uB, item.b); gl.uniform1f(dot.at.uDark, deepNow); gl.uniform1f(dot.at.uPale, item.pale ? 1 : 0); gl.uniform1f(dot.at.uSize, mix(.125, .17, Math.max(deepNow, bright * .8)) * (1 + flare * .4)); gl.drawArrays(gl.TRIANGLES, 0, 90); }
    }
    // The veils behind the words lie only along the top and the bottom, so only those strips are drawn.
    const strip = (from, to) => { const a = Math.floor((1 - Math.min(1, to)) * canvas.height), b = Math.ceil((1 - from) * canvas.height); gl.scissor(0, a, canvas.width, b - a); ground(true); };
    gl.enable(gl.SCISSOR_TEST); strip(0, veilTop > .003 ? Math.max(.11, veilEnd + .04) : .11); if (veilBottom > .003) strip(veilFrom - .12, 1); gl.disable(gl.SCISSOR_TEST);
  }
  function wake() { if (!raf && running) { last = performance.now(); drew = false; raf = requestAnimationFrame(frame); } }

  const watcher = new IntersectionObserver(entries => { seen = entries.at(-1).isIntersecting; page.classList.toggle('itb-past', !seen); if (seen) wake(); });
  const sizer = new ResizeObserver(() => { measure(); wake(); });
  const toScene = id => { const mark = marks.find(m => m.id === `scene-${id}`); if (mark) scrollTo({top: scrollY + mark.getBoundingClientRect().top, behavior: 'instant'}); };
  // The tall track has no sections to focus, so a focused link brings its own moment with it.
  const focus = event => {
    const copy = copies.find(c => c.node.contains(event.target)), box = event.target.getBoundingClientRect();
    if (!copy || ((copy.opacity ?? 0) > .6 && box.left >= 0 && box.right <= W)) return;
    let q = copy.fact?.q ?? copy.scene.rest ?? .5;
    if (copy.fact && !route.tall) { // on a wide screen the notes stand in the world: go where this one stands in view
      const near = k => Math.abs(route.placed[copy.index].origin + copy.fact.x + .3 - route.x(copy.scene.start + k * copy.scene.len));
      for (let k = 0; k <= 1; k += .02) if (near(k) < near(q)) q = k;
    }
    scrollTo({top: scrollY + story.getBoundingClientRect().top + (copy.scene.start + q * copy.scene.len) * H, behavior: 'instant'});
  };
  const lost = event => { event.preventDefault(); stop(); story.classList.add('is-still'); };

  function start() {
    if (running || over) return;
    running = true; const below = story.getBoundingClientRect().bottom <= innerHeight * .4 ? story.getBoundingClientRect().bottom : null;
    const wanted = decodeURIComponent(location.hash.slice(1)), before = sections.findIndex(s => { const r = s.getBoundingClientRect(); return r.bottom > innerHeight * .4; });
    const inside = scrollY > 40 && story.getBoundingClientRect().bottom > innerHeight * .4;
    stage.prepend(canvas); story.style.setProperty('--itb-screens', LENGTH + 1); story.classList.add('is-live');
    marks = sections.map((section, i) => {
      const mark = document.createElement('span'); mark.className = 'itb-mark'; mark.id = section.id; section.removeAttribute('id');
      mark.style.top = `calc(${(scenes[i].start + scenes[i].rest * scenes[i].len).toFixed(3)} * var(--itb-h))`; story.append(mark); return mark;
    });
    measure(); sizer.observe(stage); watcher.observe(stage); stage.addEventListener('focusin', focus);
    document.addEventListener('visibilitychange', wake); canvas.addEventListener('webglcontextlost', lost);
    if (/^scene-\d+$/.test(wanted)) toScene(wanted.slice(6)); else if (wanted) document.getElementById(wanted)?.scrollIntoView(); else if (inside && before > 0) toScene(scenes[before].id);
    if (!wanted && below !== null) scrollBy({top: story.getBoundingClientRect().bottom - below, behavior: 'instant'});
    addEventListener('scroll', wake, {passive: true});
    read(); t = target; wake();
  }
  function stop() {
    if (!running) return;
    const end = story.getBoundingClientRect().bottom, at = end > innerHeight * .4 ? current : -1;
    running = false; cancelAnimationFrame(raf); raf = 0; fence = null; removeEventListener('scroll', wake);
    sizer.disconnect(); watcher.disconnect(); stage.removeEventListener('focusin', focus); document.removeEventListener('visibilitychange', wake);
    marks.forEach((mark, i) => { mark.remove(); sections[i].id = mark.id; }); marks = [];
    items.forEach(drop); canvas.remove(); story.classList.remove('is-live', 'is-tall'); header?.removeAttribute('style'); if (header) delete header.dataset.left; page.classList.remove('itb-dark-left', 'itb-dark-right', 'itb-past');
    for (const copy of copies) { copy.node.removeAttribute('style'); copy.opacity = undefined; }
    if (at > 0) sections[at].scrollIntoView({behavior: 'instant'}); else if (at < 0 && end <= innerHeight * .4) scrollBy({top: story.getBoundingClientRect().bottom - end, behavior: 'instant'});
  }
  return {start, stop, get t() { return t; }, get over() { return over; }};
}

async function begin() {
  const story = document.querySelector('.itb-story');
  if (!story) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // In the still version a body's lights wait for the body.
  for (const image of document.querySelectorAll('.itb-person img')) if (!image.complete) {
    const person = image.closest('.itb-person'), show = () => person.classList.remove('is-coming');
    person.classList.add('is-coming'); image.addEventListener('load', show, {once: true}); image.addEventListener('error', show, {once: true});
  }
  let stage;
  const settle = async () => {
    if (calm.matches) { stage?.stop(); return; }
    story.classList.remove('is-still');
    if (stage === undefined) {
      const {figures} = await import('./story-in-the-body-figures.mjs').catch(() => ({figures: {}}));
      try { stage = createStage(story, figures); } catch { stage = null; }
    }
    if (!calm.matches) stage?.start();
    if (!stage || stage.over) story.classList.add('is-still');
  };
  calm.addEventListener('change', settle);
  await settle();
}
if (typeof document !== 'undefined') begin();
