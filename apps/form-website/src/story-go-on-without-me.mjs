import {escapeHtml as esc} from './shell.mjs';
import {art} from './story-go-on-without-me-art.mjs';
import {HAND, PHRASES, START, sessionView} from '../public/story-go-on-without-me.mjs';

const assets = '../../assets/';

// Scroll lengths, in hundredths of the screen height. A scene slides in while the one before it
// slides out (HAND), rests at each look (REST) and travels between looks (TRAVEL).
const REST = 8, TRAVEL = 28;

/*
 * Every scene is a list of looks. `cam` is where the view stands for that look, in hundredths of
 * the screen width (`mcam` on a phone). Inside a look, x and y are screen positions in hundredths
 * of the width and height once the view has settled; keys starting with m are the phone values.
 *
 * A picture stands with its floor line on `floor`, and the point `at` across it (0 left, 1 right,
 * usually the head) stands at x. `size` is the standing height of the person.
 * A line waits `pause` milliseconds after its look arrives, or until the scroll is `by` into it.
 * A phone can turn a shape to the other side of its speaker with `mside`.
 * In a group look people share one view: `g` is where each stands (desktop, phone), and on a phone
 * `mlift` and `mscale` set some of them further back. A walk marked `settles` comes to a stand there.
 * `span` ties a line's words, or a movement's frames, to that stretch of the look's own scroll.
 * Text: "|" breaks the line everywhere, "/" only on a phone, "~" only on a wide screen.
 */
const who = (id, place = {}) => ({kind: 'who', id, ...place});
// Each voice keeps its fill through the years: the hiker speaks on warm paper.
const say = (text, place) => ({kind: 'say', text, ...place});
const line = (text, place) => ({kind: 'line', text, ...place});
const finding = (big, small, href, place) => ({kind: 'finding', big, small, href, ...place});

const scenes = [
  {
    id: 'young', heading: 'You could do anything.', h: 1,
    about: 'Three people in their late twenties: a hiker, a basketball player and a ballet dancer. Each is about to start, and the view turns from one to the next until all three stand together.',
    looks: [
      {cam: 0, mcam: 0, items: [
        line('You~ could/ do~ anything.', {x: 4.5, y: 33, size: 10, mx: 5, my: 8.5, msize: 16.4, still: true}),
        who('y-hike', {at: 0.605, x: 80, mx: 72, size: 65, msize: 45, floor: 6, g: [38, 66], mlift: 29.5, mscale: 0.67, settles: true}),
        say('Race you|to the top.', {warm: true, side: 'l', mside: 'r', x: 76, y: 8.5, mx: 95, my: 31})
      ]},
      {cam: 92, mcam: 115, items: [
        who('y-ball', {at: 0.45, x: 60, mx: 58, size: 78, msize: 64, g: [60, 23]}),
        say('One more|game.', {side: 'r', x: 54, y: 14, mx: 47, my: 21.5})
      ]},
      {cam: 182, mcam: 230, items: [
        who('y-dance', {at: 0.335, x: 46, mx: 47, size: 76, msize: 58, g: [83, 67]}),
        say('Again,|from the top.', {side: 'l', x: 51.8, y: 4.6, mx: 43, my: 17})
      ]},
      {cam: 210, mcam: 260, rest: 12, wide: [0.74, 0.62], items: [
        line('You could/ do anything.', {x: 50, y: 13, size: 9, mx: 5, my: 14, msize: 16.4, copy: true, wideOnly: true})
      ]}
    ]
  },
  {
    id: 'full', apart: true, heading: 'At full speed', quiet: true,
    about: 'The hiker and her partner reach the top. The basketball player rises into a jump shot. The dancer leaps across the whole view.',
    looks: [
      {cam: 0, mcam: 0, items: [
        who('y-summit', {at: 0.56, x: 49, mx: 67, size: 58, msize: 33, mfloor: 15}),
        say('Look at that.', {warm: true, side: 'l', up: true, mside: 'r', x: 57.5, y: 36, mx: 97, my: 29, big: true})
      ]},
      {cam: 78, mcam: 115, rest: 22, settle: 0.84, items: [
        who('y-shot', {crop: [0, 1, 0.18], at: 0.3, x: 42, mx: 35, size: 62, msize: 50, floor: 5, mfloor: 5, best: 10, span: [-10, 18]}),
        say('Told you.', {side: 'l', up: true, x: 53, y: 43, mx: 53, my: 54, at: 12})
      ]},
      {cam: 174, mcam: 244, rest: 12, items: [who('y-leap', {crop: [0.2, 0.93], at: 0.56, x: 52, mx: 52, size: 72, msize: 38, floor: 5, mfloor: 22})]}
    ]
  },
  {
    id: 'life', heading: 'Then life happens.',
    about: 'The same three in their forties, busy and a little worn. Evening light. Each one lets the others go ahead.',
    looks: [
      {cam: 0, mcam: 0, rest: 10, items: [
        line('Then life|happens.', {x: 4.5, y: 14, size: 10.4, mx: 5, my: 8.5, msize: 15.6}),
        who('m-ice', {at: 0.57, x: 76, mx: 63.5, size: 88, msize: 53}),
        say('It’s nothing.|Really.', {side: 'r', x: 73, y: 8, mx: 63, my: 36, pause: 150, by: 0})
      ]},
      {cam: 104, mcam: 115, rest: 10, items: [
        who('m-car', {at: 0.14, x: 50, mx: 27, size: 83, msize: 62, floor: 6}),
        say('I’m all right.|I’ll be late.', {side: 'l', x: 59.5, y: 7.5, mx: 34, my: 16})
      ]},
      {cam: 212, mcam: 292, travel: 34, items: [
        who('m-desk', {alt: 'The hiker at a desk in the evening. She rests her head on her hand under a small lamp, a laptop open in front of her.', at: 0.51, x: 60, mx: 55, size: 78, msize: 58, floor: 12}),
        say('Can’t this|weekend. Work.', {warm: true, side: 'r', x: 56, y: 5, mx: 68, my: 31})
      ]}
    ]
  },
  {
    id: 'slower', heading: 'Go on without me', quiet: true,
    about: 'On the court, the basketball player stops to catch his breath. Further ahead, one of the others turns back and holds out a hand; another jogs on.',
    looks: [
      {cam: 0, mcam: 0, rest: 14, items: [
        who('m-ball', {at: 0.64, x: 31, mx: 58, size: 96, msize: 78, floor: 6, mfloor: 5}),
        say('Go on|without me.', {side: 'l', x: 37, y: 9, mx: 30, my: 17, big: true})
      ]},
      {cam: 10, mcam: 115, items: [
        who('m-others', {x: 68, mx: 52, size: 50, msize: 36, floor: 9, mfloor: 26}),
        say('You sure?', {side: 'l', x: 64.5, y: 27, mx: 36, my: 25})
      ]}
    ]
  },
  {
    id: 'notyet', heading: 'Not today', quiet: true,
    about: 'The dancer rests one hand on the barre and looks down. Out walking, the hiker stops and waves her partner on.',
    looks: [
      {cam: 0, mcam: 0, items: [
        who('m-dance', {alt: 'The dancer in her forties rests one hand on the barre and looks down.', at: 0.24, x: 40, mx: 30, size: 84, msize: 61}),
        say('Not today.', {side: 'l', x: 47, y: 7, mx: 32, my: 18.5, big: true})
      ]},
      {cam: 100, mcam: 130, rest: 10, items: [
        who('m-partner', {behind: true, at: 0.48, x: 84, mx: 85, size: 50, msize: 28, floor: 24, mfloor: 28}),
        who('m-hike', {alt: 'The hiker in her forties has stopped with one boot on a rock, waving the others on with one arm held high.', at: 0.59, x: 32, mx: 44, size: 74, msize: 56, floor: 8}),
        say('You go ahead.|I’ll catch up.', {warm: true, side: 'l', x: 38, y: 9.5, mx: 39.5, my: 25})
      ]}
    ]
  },
  {
    id: 'putaway', heading: 'One day you stop saying it.', split: true,
    about: 'Nobody in view now. A basketball, a pair of ballet shoes and a pair of hiking boots, put away.',
    looks: [
      {cam: 0, mcam: 0, rest: 6, items: [
        line('One day', {x: 12, y: 15, size: 12, mx: 7, my: 16, msize: 20, copy: true}),
        who('still-ball', {at: 0.38, x: 40, mx: 44, size: 34, msize: 22, floor: 34, mfloor: 36})
      ]},
      {cam: 88, mcam: 150, rest: 6, items: [
        line('you stop', {x: 22, y: 15, size: 12, mx: 7, my: 16, msize: 20, copy: true}),
        who('still-shoes', {at: 0.6, x: 48, mx: 52, size: 50, msize: 36, floor: 4, mfloor: 20})
      ]},
      {cam: 176, mcam: 300, items: [
        line('saying it.', {x: 32, y: 15, size: 12, mx: 7, my: 16, msize: 20, copy: true}),
        who('still-boots', {x: 58, mx: 50, size: 50, msize: 29, floor: 14, mfloor: 26})
      ]}
    ]
  },
  {
    id: 'turn', heading: 'But it doesn’t have to be this way.',
    about: 'Warm light floods across the whole view. The hiker, now in her late sixties, reaches down to her boot, then gets up from the bench and takes hold of her pack. Then she walks forward with a hand up.',
    looks: [
      {cam: 0, mcam: 0, rest: 80, settle: 0.86, items: [
        line('But it doesn’t|have to be|this way.', {x: 4.5, y: 14, size: 10.8, mx: 5, my: 8.5, msize: 13.2, span: [0, 50]}),
        who('o-rise', {alt: 'The hiker, now in her late sixties with grey hair, reaches down to her boot, then gets up from the bench and takes hold of her pack straps.', at: 0.57, x: 80, mx: 62, size: 82, msize: 58, floor: 5, mfloor: 6, best: 'last', span: [4, 60]})
      ]},
      {cam: 150, mcam: 145, rest: 30, travel: 44, items: [
        who('o-stand', {at: 0.52, x: 36, mx: 40, size: 76, msize: 62, floor: 7}),
        say('Wait|for me.', {warm: true, side: 'l', x: 45, y: 9, mx: 35, my: 9.5, huge: true})
      ]}
    ]
  },
  {
    id: 'told', heading: 'We were told to stiffen up and slow down.', deep: true,
    about: 'Two voices from out of view say to take it easy. Then three other people come into view, aged about 40, 60 and 80, all training for strength.',
    looks: [
      {cam: 0, mcam: 0, rest: 20, settle: 0.7, items: [
        say('Take it easy.', {side: 'l', x: 6, y: 17, mx: 5, my: 14, dim: true, from: 'l', at: -20}),
        say('At your age?', {side: 'r', x: 95, y: 29, mx: 95, my: 24.5, dim: true, from: 'r', pause: 0, at: -10}),
        line('We were told|to stiffen up|and slow down.', {x: 14, y: 45, size: 8.6, mx: 5, my: 42, msize: 12.9, at: -2})
      ]},
      {cam: 84, mcam: 115, rest: 10, items: [
        line('That isn’t|the whole|story.', {x: 4.5, y: 14, size: 9.4, mx: 5, my: 8.5, msize: 14.2, level: 'p'}),
        who('p-40', {at: 0.485, x: 66, mx: 58, size: 76, msize: 55, floor: 7, best: 'last'})
      ]},
      {cam: 176, mcam: 230, items: [
        who('p-60', {at: 0.63, x: 32, mx: 75, size: 84, msize: 60, floor: 10, mfloor: 9.5}),
        finding('24 to 33%|stronger', 'Adults 50 and over, in pooled trials of resistance training. Peterson 2010', 'https://doi.org/10.1016/j.arr.2010.03.004', {x: 45, y: 24, size: 9.4, mx: 5, my: 10, msize: 14})
      ]},
      {cam: 264, mcam: 345, rest: 12, items: [
        who('p-80', {at: 0.455, x: 73, mx: 66.5, size: 82, msize: 58, floor: 10, mfloor: 9.5}),
        finding('Strength more|than doubled|in 10 weeks', 'Nursing-home residents averaging 87 years old, in supervised training. Fiatarone 1994', 'https://doi.org/10.1056/NEJM199406233302501', {x: 7.5, y: 20, size: 7.4, mx: 5, my: 10, msize: 11.6})
      ]}
    ],
    note: 'Findings from supervised studies, not form results. The people pictured are illustrations.'
  },
  {
    id: 'plan', heading: 'Nothing extreme.',
    about: 'In their late sixties, the dancer stretches, the hiker squats and the basketball player lifts a pair of dumbbells.',
    looks: [
      {cam: 0, mcam: 0, items: [
        line('Nothing|extreme.', {x: 4.5, y: 47, size: 11.4, mx: 5, my: 8.5, msize: 17}),
        who('o-stretch', {at: 0.54, x: 78, mx: 60, size: 92, msize: 64, floor: 7}),
        say('Keep mobile.', {side: 'r', x: 56, y: 16, mx: 63, my: 25})
      ]},
      {cam: 94, mcam: 115, items: [
        who('o-squat', {at: 0.38, x: 52, mx: 42, size: 78, msize: 56}),
        say('Do the right|exercises.', {warm: true, side: 'r', x: 46.3, y: 7, mx: 63, my: 23.5})
      ]},
      {cam: 180, mcam: 230, rest: 20, settle: 0.7, items: [
        who('o-lift', {x: 58, mx: 62, size: 82, msize: 64, floor: 8}),
        say('Lift some|weights.', {side: 'r', x: 47, y: 7.5, mx: 50, my: 8.5}),
        say('Is that it?', {side: 'r', x: 93, y: 20, mx: 96, my: 19.5, pause: 900, by: 1, from: 'r', cool: true}),
        say('That’s it.', {side: 'r', x: 40, y: 27, mx: 47, my: 29.5, pause: 1600, by: 7})
      ]}
    ]
  },
  {
    id: 'back', heading: 'Back in it. Your way.', last: true,
    about: 'The dancer is dancing again and the basketball player is playing again. The hiker walks in front and calls back to her partner. At the end all of them are in view together.',
    looks: [
      {cam: 0, mcam: 0, items: [
        who('o-dance', {at: 0.38, x: 62, mx: 50, size: 74, msize: 54, g: [45, 33], best: 10}),
        say('Again,|from the top.', {side: 'r', x: 55, y: 8.5, mx: 58, my: 21})
      ]},
      {cam: 92, mcam: 115, items: [
        who('o-ball', {alt: 'The same man in his late sixties, grey now, dribbles a basketball.', at: 0.47, x: 44, mx: 60, size: 80, msize: 62, g: [18, 83]}),
        say('One more|game.', {side: 'r', x: 38, y: 10, mx: 52, my: 21.5})
      ]},
      {cam: 180, mcam: 230, items: [
        who('o-hike', {at: 0.67, x: 60, mx: 75, size: 72, msize: 37, mfloor: 16, g: [88, 70], mlift: 20, mscale: 0.8, settles: true}),
        say('Come on,|keep up.', {warm: true, side: 'l', mside: 'r', x: 66.5, y: 8, mx: 96, my: 27.5, big: true})
      ]},
      {cam: 210, mcam: 260, rest: 18, wide: [0.74, 0.62], items: [
        line('Back in it./ Your way.', {x: 50, y: 13, size: 9.6, mx: 5, my: 14.5, msize: 17, copy: true, wideOnly: true})
      ]}
    ]
  }
];

const breaks = text => esc(text).replace(/\|/g, ' <br>').replace(/\/ ?/g, '<br class="bm"> ').replace(/~ ?/g, '<br class="bd"> ');
const vars = values => Object.entries(values).filter(([, value]) => value !== undefined).map(([key, value]) => `--${key}:${value}`).join(';');
const data = values => Object.entries(values).filter(([, value]) => value !== undefined && value !== false).map(([key, value]) => ` data-${key}="${value}"`).join('');

function picture(item, eager) {
  const meta = art[item.id];
  if (!meta) throw new Error(`Unknown picture: ${item.id}`);
  const frames = meta.frames ?? 1;
  const size = `width="${meta.w}" height="${meta.h}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"`;
  // A strip walks on (loop), goes there and back (swing) or follows the scroll (scrub).
  const best = item.best === 'last' ? frames - 1 : item.best ?? meta.best ?? (meta.loop ? 0 : Math.floor(frames / 2));
  // The page itself shows only a still of each strip; the script fetches the strip once the still is there.
  // A movement that follows the scroll also has a still of its start, for whoever comes from before it.
  const cut = name => assets + meta.file.replace('.webp', `-${name}.webp`);
  const strip = frames > 1 ? data({strip: assets + meta.file, first: meta.scrub ? cut('start') : undefined, frames, fps: meta.loop ? meta.fps ?? 12 : undefined, period: meta.swing ? meta.period ?? 5 : undefined, best, from: item.span?.[0], to: item.span?.[1], settles: item.settles && 1}) : '';
  // On the plain page a roomy picture can be cropped to the person: left, right and top edge, as fractions.
  const [left, right, top = 0] = item.crop ?? [];
  const crop = item.crop ? {cx: +(-left / (right - left) * 100).toFixed(2) + '%', cy: +(-top / (1 - top) * 100).toFixed(2) + '%', cw: +(right - left).toFixed(4), ch: 1 - top} : {};
  const style = vars({ar: +(meta.w / meta.h).toFixed(4), r: +(meta.h / (meta.body ?? meta.h)).toFixed(4), foot: meta.foot, h: item.size ?? 82, mh: item.msize ?? 64, floor: item.floor ?? 9, mfloor: item.mfloor ?? 7, cap: item.cap ?? 96, mcap: item.mcap ?? 190, at: item.at ?? 0.5, x: item.x, mx: item.mx, ...crop});
  // Someone who holds still breathes, each in their own time. Objects do not.
  const breathes = !strip && meta.body;
  return `<div class="item who${item.behind ? ' behind' : ''}${item.settles ? ' back-row' : ''}" style="${style}"${data({rate: 1, x: item.x, mx: item.mx, g: item.g?.[0], mg: item.g?.[1], mlift: item.mlift, mscale: item.mscale})}><div class="window${breathes ? ' breathes' : ''}"${strip}${breathes ? ` style="--phase:-${(item.id.charCodeAt(2) * 7 + item.id.length * 13) % 50 / 10}s"` : ''}><img src="${strip ? cut('still') : assets + esc(meta.file)}" alt="${esc(item.alt ?? meta.alt)}" ${size}></div></div>`;
}

function speech(item) {
  const kind = ['say', item.side === 'r' ? 'from-right' : 'from-left', item.big && 'big', item.huge && 'huge', item.dim && 'dim', item.cool && 'cool', item.warm && 'warm', item.up && 'up'].filter(Boolean).join(' ');
  return `<div class="item talk ${item.side === 'r' ? 'at-right' : 'at-left'}${item.mside ? ` m-${item.mside}` : ''}" style="${vars({x: item.x, y: item.y, mx: item.mx, my: item.my})}"${data({rate: 1.1})}><p class="${kind}"${data({speak: 1, at: item.at, pause: item.pause, by: item.by, enter: item.from})}>${breaks(item.text)}</p></div>`;
}

function headline(item, scene, index) {
  const tag = item.copy ? 'p' : item.level ?? (scene.h === 1 ? 'h1' : 'h2');
  const id = !item.copy && !item.level ? ` id="${scene.id}-title"` : '';
  const kind = ['item', 'line', item.copy && 'only-slides', item.wideOnly && 'wide-only', item.x === 50 && 'centred'].filter(Boolean).join(' ');
  return `<${tag} class="${kind}"${id}${item.copy ? ' aria-hidden="true"' : ''} style="${vars({x: item.x, y: item.y, size: item.size, mx: item.mx, my: item.my, msize: item.msize})}"${data({look: index, rate: 0.88})}><span class="words"${item.still ? '' : data({speak: 1, at: item.at, pause: item.pause, by: item.by, from: item.span?.[0], to: item.span?.[1], quick: 1})}>${breaks(item.text)}</span></${tag}>`;
}

const result = item => `<div class="item finding" style="${vars({x: item.x, y: item.y, size: item.size, mx: item.mx, my: item.my, msize: item.msize})}" data-rate="1.06"><p class="finding-big">${breaks(item.big)}</p><p class="finding-small"><a href="${esc(item.href)}">${esc(item.small)}</a></p></div>`;

function scenePage(scene, sceneIndex) {
  let at = sceneIndex === 0 ? 0 : HAND;
  const anchors = [], body = [];
  scene.looks.forEach((look, index) => {
    if (index) at += look.travel ?? TRAVEL;
    const rest = look.rest ?? REST;
    const stop = at + rest * (look.settle ?? 0.5);
    // Links such as #life-2 open the page with that look settled.
    const names = index ? [`${scene.id}-${index + 1}`] : [scene.id, `${scene.id}-1`];
    const top = index || sceneIndex ? stop : 0;
    for (const name of names) anchors.push(`<span class="anchor" id="${name}" style="--top:${+top.toFixed(1)}"></span>`);
    const lines = look.items.filter(item => item.kind === 'line').map(item => headline(item, scene, index)).join('');
    const rest_ = look.items.filter(item => item.kind !== 'line');
    // Words come before the picture, so a still page reads in order.
    const words = rest_.filter(item => item.kind !== 'who').map(item => item.kind === 'say' ? speech(item) : result(item)).join('');
    const pictures = rest_.filter(item => item.kind === 'who').map(item => picture(item, sceneIndex === 0 && index === 0)).join('');
    const attributes = data({cam: look.cam, mcam: look.mcam, start: at, rest, travel: index ? look.travel ?? TRAVEL : undefined, wide: look.wide?.[0], mwide: look.wide?.[1]});
    body.push(`${lines}<div class="look${rest_.length ? '' : ' empty'}" data-n="${index}"${attributes}>${words}${pictures}</div>`);
    at += rest;
  });
  const out = scene.last ? 0 : HAND;
  const title = scene.quiet || scene.split || scene.last ? `<h2 class="${scene.quiet ? 'vh' : 'line only-still'}" id="${scene.id}-title">${esc(scene.heading)}</h2>` : '';
  return `<section class="sc tone-${scene.id}${scene.deep ? ' deep' : ''}" data-scene="${scene.id}" data-out="${out}"${scene.apart ? ' data-apart' : ''} style="--len:${at + out}" aria-labelledby="${scene.id}-title">${anchors.join('')}<div class="stage"><p class="vh">${esc(scene.about)}</p><div class="world">${title}${body.join('')}</div>${scene.note ? `<p class="note">${esc(scene.note)}</p>` : ''}</div></section>`;
}

const tones = scenes.map(scene => `<div class="tone tone-${scene.id}" data-tone="${scene.id}">${scene.id === 'turn' ? '<div class="flood"></div>' : ''}${scene.id === 'told' ? '<div class="lift"></div>' : ''}</div>`).join('');

const example = `<section class="ask" id="form" aria-labelledby="ask-title">
  <div class="ask-you">
    <h2 id="ask-title">Tell form what today is like.</h2>
    <p class="ask-what">form plans your strength and movement, and reshapes today when your day changes.</p>
    <p class="ask-try" id="ask-try">Try one:</p>
    <div class="phrases" role="group" aria-labelledby="ask-try">${PHRASES.map(phrase => `<button type="button" class="phrase" data-phrase="${phrase.id}" aria-pressed="false">${esc(phrase.text)}</button>`).join('')}</div>
    <p class="fine">A fictional example. Nothing is saved or sent.</p>
  </div>
  <div class="ask-form" data-session>${sessionView(START)}</div>
  <p class="vh" role="status" aria-live="polite" data-status></p>
</section>`;

const closing = `<section class="go" aria-label="Try form"><a class="go-button" href="../../app/sample/">Try a sample day in form</a><p>An early preview. form is still being made.</p></section>`;

const footer = `<footer class="end"><p class="wordmark">form</p><p>form is a fitness app, not medical care.<br>The people in this story are made up. Pictures are computer-made.</p><p><a href="../../privacy/">Privacy</a><a href="../../variations/">All designs</a></p><p class="credit">Figures built with MakeHuman (CC0) and Blender.</p></footer>`;

/** The scroll story and its small working example, as one page. */
export function goOnWithoutMePages() {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Go on without me · form</title>
<meta name="description" content="A short story about three people, what they used to say, and getting back to it.">
<meta name="theme-color" content="#ddf3f5">
<link rel="preload" href="${assets}Bricolage700.ttf" as="font" type="font/ttf" crossorigin>
<link rel="stylesheet" href="${assets}story-go-on-without-me.css">
<script type="module" src="${assets}story-go-on-without-me.mjs" blocking="render"></script>
</head>
<body>
<a class="skip" href="#form">Skip the story</a>
<div class="tones" aria-hidden="true">${tones}</div>
<main>
<div class="story" style="--hand:${HAND}">
<header class="top"><p class="wordmark">form</p><nav aria-label="Page"><button type="button" class="motion" data-motion>Pause motion</button><a href="#form">What form does</a></nav></header>
${scenes.map(scenePage).join('\n')}
</div>
${example}
${closing}
</main>
${footer}
</body>
</html>`;
  return [{path: 'variations/go-on-without-me/index.html', html}];
}
