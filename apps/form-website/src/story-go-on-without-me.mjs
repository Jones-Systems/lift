import {escapeHtml as esc} from './shell.mjs';
import {art} from './story-go-on-without-me-art.mjs';
import {PHRASES, START, sessionView} from '../public/story-go-on-without-me.mjs';

const assets = '../../assets/';

// Scroll lengths, in hundredths of the screen height. A scene slides in while the one before it
// slides out (HAND), rests at each look (REST) and travels between looks (TRAVEL).
const HAND = 52, REST = 14, TRAVEL = 46;

/*
 * Every scene is a list of looks. `cam` is where the view stands for that look, in hundredths of
 * the screen width (`mcam` on a phone). Inside a look, x and y are screen positions in hundredths
 * of the width and height once the view has settled; keys starting with m are the phone values.
 *
 * A line waits `pause` milliseconds after its look arrives, or until the scroll is `by` into it.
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
        line('You could/ do~ anything.', {x: 4.5, y: 45, size: 11, mx: 5, my: 8.5, msize: 16.4, still: true}),
        who('y-hike', {x: 72, mx: 70, g: [23, 18]}),
        say('Race you|to the top.', {warm: true, side: 'r', x: 60, y: 17, mx: 53, my: 26})
      ]},
      {cam: 70, mcam: 100, items: [
        who('y-ball', {x: 36, mx: 32, g: [50, 50]}),
        say('One more|game.', {side: 'l', x: 48, y: 19, mx: 46, my: 20})
      ]},
      {cam: 146, mcam: 200, items: [
        who('y-dance', {x: 62, mx: 64, g: [77, 82]}),
        say('Again,|from the top.', {side: 'r', x: 49, y: 24, mx: 62, my: 13})
      ]},
      {cam: 176, mcam: 260, wide: [0.64, 0.58], items: [
        line('You could/ do anything.', {x: 50, y: 13, size: 9, mx: 5, my: 16, msize: 16.4, copy: true, wideOnly: true})
      ]}
    ]
  },
  {
    id: 'full', heading: 'At full speed', quiet: true,
    about: 'The hiker and her partner reach the top. The basketball player rises into a jump shot. The dancer leaps across the whole view.',
    looks: [
      {cam: 0, mcam: 0, items: [
        who('y-summit', {x: 66, mx: 56, size: 80}),
        say('Look at that.', {warm: true, side: 'r', x: 43, y: 26, mx: 74, my: 13, big: true})
      ]},
      {cam: 78, mcam: 100, rest: 22, settle: 0.8, items: [
        who('y-shot', {x: 42, mx: 44, size: 68, msize: 56}),
        say('Told you.', {side: 'l', x: 59, y: 22, mx: 40, my: 12, at: 8, big: true})
      ]},
      {cam: 160, mcam: 200, rest: 20, items: [who('y-leap', {x: 50, mx: 50, size: 70, msize: 46, cap: 90, mcap: 120, drift: 10})]}
    ]
  },
  {
    id: 'life', heading: 'Then life happens.',
    about: 'The same three in their forties, busy and a little worn. Evening light. Each one lets the others go ahead.',
    looks: [
      {cam: 0, mcam: 0, items: [
        line('Then life|happens.', {x: 4.5, y: 12, size: 11, mx: 5, my: 8.5, msize: 15.6}),
        who('m-ice', {x: 74, mx: 76}),
        say('It’s fine.|You go ahead.', {warm: true, side: 'r', x: 60, y: 58, mx: 63, my: 26, pause: 500})
      ]},
      {cam: 72, mcam: 100, items: [
        who('m-car', {x: 34, mx: 34}),
        say('I’m all right.|I’ll be late.', {side: 'l', x: 46, y: 20, mx: 34, my: 13})
      ]},
      {cam: 146, mcam: 200, items: [
        who('m-desk', {x: 66, mx: 62}),
        say('Can’t this|weekend. Work.', {side: 'r', x: 52, y: 26, mx: 70, my: 13})
      ]}
    ]
  },
  {
    id: 'slower', heading: 'Go on without me', quiet: true,
    about: 'On the court, the basketball player stops to catch his breath. The others, further ahead, turn to look back.',
    looks: [
      {cam: 0, mcam: 0, rest: 20, items: [
        who('m-ball', {x: 27, mx: 36}),
        say('Go on|without me.', {side: 'l', x: 41, y: 27, mx: 10, my: 12, big: true})
      ]},
      {cam: 58, mcam: 100, items: [
        who('m-others', {x: 72, mx: 60, size: 58, msize: 48, floor: 17, mfloor: 18}),
        say('You sure?', {side: 'r', x: 55, y: 26, mx: 58, my: 24})
      ]}
    ]
  },
  {
    id: 'notyet', heading: 'Not today', quiet: true,
    about: 'At the bar, the dancer holds her lower back. Out walking, the hiker stops and waves her partner on.',
    looks: [
      {cam: 0, mcam: 0, items: [
        who('m-dance', {x: 78, mx: 66, size: 76}),
        say('Not today.', {side: 'r', x: 63, y: 25, mx: 66, my: 14, big: true})
      ]},
      {cam: 66, mcam: 100, items: [
        who('m-partner', {x: 86, mx: 84, size: 50, msize: 34, floor: 24, mfloor: 26}),
        who('m-hike', {x: 30, mx: 34}),
        say('You go ahead.|I’ll catch up.', {warm: true, side: 'l', x: 44, y: 30, mx: 30, my: 13})
      ]}
    ]
  },
  {
    id: 'putaway', heading: 'One day you stop saying it.', split: true,
    about: 'Nobody in view now. A basketball, a pair of ballet shoes and a pair of hiking boots, put away.',
    looks: [
      {cam: 0, mcam: 0, rest: 8, items: [
        line('One day', {x: 12, y: 24, size: 10.5, mx: 7, my: 22, msize: 20, copy: true}),
        who('still-ball', {x: 30, mx: 50, size: 34, msize: 32, floor: 16, mfloor: 22})
      ]},
      {cam: 52, mcam: 100, rest: 8, travel: 38, items: [
        line('you stop', {x: 28, y: 24, size: 10.5, mx: 7, my: 22, msize: 20, copy: true}),
        who('still-shoes', {x: 48, mx: 50, size: 34, msize: 32, floor: 16, mfloor: 22})
      ]},
      {cam: 104, mcam: 200, rest: 12, travel: 38, items: [
        line('saying it.', {x: 44, y: 24, size: 10.5, mx: 7, my: 22, msize: 20, copy: true}),
        who('still-boots', {x: 66, mx: 50, size: 34, msize: 32, floor: 16, mfloor: 22})
      ]}
    ]
  },
  {
    id: 'turn', heading: 'But it doesn’t have to be this way.',
    about: 'Warm light floods across the whole view. The hiker, now in her late sixties, ties her boots, stands up and steps forward.',
    looks: [
      {cam: 0, mcam: 0, rest: 44, settle: 0.86, items: [
        line('But it/ doesn’t|have to be|this way.', {x: 4.5, y: 22, size: 11.6, mx: 5, my: 8.5, msize: 15, at: 12}),
        who('o-lace', {x: 82, mx: 68, size: 84, msize: 56})
      ]},
      {cam: 74, mcam: 100, rest: 18, items: [
        who('o-stand', {x: 36, mx: 34, size: 88}),
        say('Wait|for me.', {warm: true, side: 'l', x: 50, y: 22, mx: 37, my: 12, huge: true})
      ]}
    ]
  },
  {
    id: 'told', heading: 'We were told to stiffen up and slow down.', deep: true,
    about: 'Voices from out of view say to take it easy. Then three other people come into view, aged about 40, 60 and 80, all training for strength.',
    looks: [
      {cam: 0, mcam: 0, rest: 28, settle: 0.7, items: [
        say('Take it easy.', {side: 'l', x: 6, y: 17, mx: 5, my: 14, dim: true, from: 'l'}),
        say('At your age?', {side: 'r', x: 95, y: 29, mx: 95, my: 24.5, dim: true, from: 'r', pause: 900, by: -3}),
        say('Slow down.', {side: 'l', x: 13, y: 78, mx: 5, my: 77, dim: true, from: 'l', pause: 1700, by: 4}),
        line('We were told|to stiffen up|and slow down.', {x: 18, y: 41, size: 7.6, mx: 5, my: 41, msize: 12.9, pause: 2300, by: 9})
      ]},
      {cam: 100, mcam: 100, items: [
        line('That isn’t|the whole/ story.', {x: 4.5, y: 14, size: 7.2, mx: 5, my: 8.5, msize: 12.6, level: 'p'}),
        who('p-40', {x: 61, mx: 68, size: 80, msize: 58}),
        finding('24 to 33%|stronger', 'Adults 50 and over, in pooled trials of resistance training. Peterson 2010', 'https://doi.org/10.1016/j.arr.2010.03.004', {x: 74, y: 34, mx: 5, my: 36})
      ]},
      {cam: 194, mcam: 200, items: [
        who('p-60', {x: 62, mx: 66, size: 82, msize: 62}),
        finding('Strength more|than doubled|in 10 weeks', 'Nursing-home residents averaging 87 years old, in supervised training. Fiatarone 1994', 'https://doi.org/10.1056/NEJM199406233302501', {x: 15, y: 26, mx: 5, my: 11})
      ]},
      {cam: 268, mcam: 300, items: [
        who('p-80', {x: 42, mx: 66, size: 78, msize: 60}),
        finding('Past 85, gains|as good as|at 65 to 75', 'Muscle and strength after a 12-week supervised program. Marzuca-Nassr 2023', 'https://doi.org/10.1123/ijsnem.2023-0087', {x: 57, y: 24, mx: 5, my: 11})
      ]}
    ],
    note: 'Findings from supervised studies, not Form results. The people pictured are illustrations.'
  },
  {
    id: 'plan', heading: 'Nothing extreme.',
    about: 'In their late sixties, the dancer stretches, the hiker squats and the basketball player lifts a pair of dumbbells.',
    looks: [
      {cam: 0, mcam: 0, items: [
        line('Nothing|extreme.', {x: 4.5, y: 47, size: 11.4, mx: 5, my: 8.5, msize: 17}),
        who('o-stretch', {x: 71, mx: 74}),
        say('Keep mobile.', {side: 'r', x: 57, y: 20, mx: 60, my: 27})
      ]},
      {cam: 72, mcam: 100, items: [
        who('o-squat', {x: 33, mx: 36}),
        say('Do the right|exercises.', {side: 'l', x: 47, y: 26, mx: 30, my: 13})
      ]},
      {cam: 142, mcam: 200, rest: 32, settle: 0.7, items: [
        who('o-lift', {x: 50, mx: 60, msize: 60}),
        say('Lift some|weights.', {warm: true, side: 'r', x: 37, y: 18, mx: 62, my: 9.5}),
        say('Is that it?', {side: 'r', x: 94, y: 33, mx: 96, my: 24, pause: 1300, by: 7, from: 'r', cool: true}),
        say('That’s it.', {warm: true, side: 'r', x: 37, y: 47, mx: 45, my: 34, pause: 2300, by: 15})
      ]}
    ]
  },
  {
    id: 'back', heading: 'Back in it. Your way.', last: true,
    about: 'The basketball player is playing again and the dancer is dancing again. The hiker walks in front and calls back to her partner. At the end all of them are in view together.',
    looks: [
      {cam: 0, mcam: 0, items: [
        who('o-ball', {x: 34, mx: 34, g: [20, 15]}),
        say('One more|game.', {side: 'l', x: 47, y: 20, mx: 46, my: 14})
      ]},
      {cam: 72, mcam: 100, items: [
        who('o-dance', {x: 64, mx: 64, g: [45, 42]}),
        say('Again,|from the top.', {side: 'r', x: 50, y: 24, mx: 62, my: 13})
      ]},
      {cam: 146, mcam: 200, items: [
        who('o-hike', {x: 38, mx: 46, size: 86, msize: 62, g: [74, 76]}),
        say('Come on,|keep up.', {warm: true, side: 'l', x: 58, y: 18, mx: 36, my: 13, big: true})
      ]},
      {cam: 176, mcam: 260, rest: 22, wide: [0.64, 0.48], items: [
        line('Back in it./ Your way.', {x: 50, y: 13, size: 9.6, mx: 5, my: 12, msize: 17, copy: true, wideOnly: true})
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
  const size = `width="${meta.w * frames}" height="${meta.h}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"`;
  const style = vars({ar: +(meta.w / meta.h).toFixed(4), r: +(meta.h / (meta.body ?? meta.h)).toFixed(4), foot: meta.foot, frames, h: item.size ?? 82, mh: item.msize ?? 64, floor: item.floor ?? 9, mfloor: item.mfloor ?? 7, cap: item.cap ?? 78, mcap: item.mcap ?? 135, x: item.x, mx: item.mx});
  const strip = frames > 1 ? data({frames, fps: meta.loop ? meta.fps ?? 12 : undefined, scrub: meta.scrub ? 1 : undefined, best: meta.best}) : '';
  // Without script, a movement strip rests on its best moment.
  const still = strip && meta.scrub ? ` style="--still:${-(meta.best ?? Math.floor(frames / 2)) / frames * 100}%"` : '';
  const second = meta.breath ? `<img class="breath" src="${assets}${esc(meta.breath)}" alt="" ${size}>` : '';
  return `<div class="item who" style="${style}"${data({rate: 1, x: item.x, mx: item.mx, g: item.g?.[0], mg: item.g?.[1], drift: item.drift})}><div class="window"${strip}${still}><img src="${assets}${esc(meta.file)}" alt="${esc(meta.alt)}" ${size}>${second}</div></div>`;
}

function speech(item) {
  const kind = ['say', item.side === 'r' ? 'from-right' : 'from-left', item.big && 'big', item.huge && 'huge', item.dim && 'dim', item.cool && 'cool', item.warm && 'warm'].filter(Boolean).join(' ');
  return `<div class="item talk ${item.side === 'r' ? 'at-right' : 'at-left'}" style="${vars({x: item.x, y: item.y, mx: item.mx, my: item.my})}"${data({rate: 1.1})}><p class="${kind}"${data({speak: 1, at: item.at, pause: item.pause, by: item.by, enter: item.from})}>${breaks(item.text)}</p></div>`;
}

function headline(item, scene, index) {
  const tag = item.copy ? 'p' : item.level ?? (scene.h === 1 ? 'h1' : 'h2');
  const id = !item.copy && !item.level ? ` id="${scene.id}-title"` : '';
  const kind = ['item', 'line', item.copy && 'only-slides', item.wideOnly && 'wide-only', item.x === 50 && 'centred'].filter(Boolean).join(' ');
  return `<${tag} class="${kind}"${id}${item.copy ? ' aria-hidden="true"' : ''} style="${vars({x: item.x, y: item.y, size: item.size, mx: item.mx, my: item.my, msize: item.msize})}"${data({look: index, rate: 0.88})}><span class="words"${item.still ? '' : data({speak: 1, at: item.at, pause: item.pause, by: item.by, quick: 1})}>${breaks(item.text)}</span></${tag}>`;
}

const result = item => `<div class="item finding" style="${vars({x: item.x, y: item.y, mx: item.mx, my: item.my})}" data-rate="1.06"><p class="finding-big">${breaks(item.big)}</p><p class="finding-small"><a href="${esc(item.href)}">${esc(item.small)}</a></p></div>`;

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
    const pictures = rest_.filter(item => item.kind === 'who').map(item => picture(item, sceneIndex === 0 && index < 2)).join('');
    const attributes = data({cam: look.cam, mcam: look.mcam, start: at, rest, travel: index ? look.travel ?? TRAVEL : undefined, wide: look.wide?.[0], mwide: look.wide?.[1]});
    body.push(`${lines}<div class="look${rest_.length ? '' : ' empty'}" data-n="${index}"${attributes}>${words}${pictures}</div>`);
    at += rest;
  });
  const out = scene.last ? 0 : HAND;
  const title = scene.quiet || scene.split || scene.last ? `<h2 class="${scene.quiet ? 'vh' : 'line only-still'}" id="${scene.id}-title">${esc(scene.heading)}</h2>` : '';
  return `<section class="sc tone-${scene.id}${scene.deep ? ' deep' : ''}" data-scene="${scene.id}" data-out="${out}" style="--len:${at + out}" aria-labelledby="${scene.id}-title">${anchors.join('')}<div class="stage"><p class="vh">${esc(scene.about)}</p><div class="world">${title}${body.join('')}</div>${scene.note ? `<p class="note">${esc(scene.note)}</p>` : ''}</div></section>`;
}

const tones = scenes.map(scene => `<div class="tone tone-${scene.id}" data-tone="${scene.id}">${scene.id === 'turn' ? '<div class="flood"></div>' : ''}${scene.id === 'told' ? '<div class="lift"></div>' : ''}</div>`).join('');

const example = `<section class="ask" id="form" aria-labelledby="ask-title">
  <div class="ask-you">
    <h2 id="ask-title">Tell form what today is like.</h2>
    <div class="phrases" role="group" aria-label="What today is like">${PHRASES.map(phrase => `<button type="button" class="phrase" data-phrase="${phrase.id}" aria-pressed="false">${esc(phrase.text)}</button>`).join('')}</div>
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
<div class="story">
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
