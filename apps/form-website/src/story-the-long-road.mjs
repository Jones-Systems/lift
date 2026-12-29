import {readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {escapeHtml as e} from './shell.mjs';

/**
 * The long road: one life told in ten wide pictures.
 *
 * The document is a calm vertical set of pictures by default. The script in
 * public/story-the-long-road.mjs turns it into a sideways journey when motion is welcome.
 *
 * Tuning a scene. Every pair is [wide screens, tall screens such as phones].
 *   x, y, w  left edge, top edge and widest line of the words, in % of the screen
 *   size     type size, 1 is the normal story size
 *   len      how much scrolling the scene gets, 1 is one screen height (--pace in the
 *            style sheet stretches the whole journey on low screens)
 *   rest     which part of the picture is centred when the scene is at rest,
 *            0 is its left end, 1 its right end
 *   linger   a second spot of the picture to stay on before the road goes on, -1 for none
 *   zoom     how much larger the picture is shown, around `about`, in % from its left side
 *   sit      which part stays when a wide screen is too low for the whole picture,
 *            50 the middle, 100 the ground
 *   marks    small labels that belong to the picture and travel with it:
 *            [words, x, y] in % of the picture, x at the middle, y at the foot of the words
 *   hold     the words stay in place while the picture passes, on every screen
 *   ink      'dark' or 'light' words; veil is the soft local light behind them,
 *            [colour, strength 0 to 1]
 */
export const scenes = [
  {
    tone: '#dcd9d2', ink: 'dark', veil: ['#e6e0d6', .4], len: [.9, 1.3], rest: [.45, 0],
    x: [34, 6], y: [9, 13], w: [52, 84], size: [1.3, 1.2],
    words: ['You could do anything.'],
    alt: 'Early morning. Four people in their twenties: a couple hiking over a green hill, a man bouncing a basketball, and a dancer rising onto her toes.'
  },
  {
    tone: '#b0c8d4', ink: 'dark', veil: ['#d9dfde', .4], len: [.95, 1.15], rest: [.64, .5],
    x: [20, 6], y: [4.5, 12], w: [50, 84], size: [1, 1.16],
    words: ['And you did.'],
    alt: 'Clear daylight. The couple stand on a summit rock, the basketball player rises into a jump shot, and the dancer is in the middle of a wide leap.'
  },
  {
    tone: '#c4c6c8', ink: 'dark', veil: ['#d5d8d9', .4], len: [1, 1.15], rest: [.45, .5], sit: [90, 50],
    x: [6, 6], y: [12, 12], w: [60, 84], size: [1.06, 1.06],
    words: ['Then life happened.'],
    alt: 'A quiet evening. The hiker works late at a desk lamp. The basketball player, now in his forties, sits with an ice pack on his knee. The dancer makes a phone call beside a stopped car.'
  },
  {
    tone: '#cfd0cd', ink: 'dark', veil: ['#d6d7d3', .4], len: [1, 1.15], rest: [.6, .74], sit: [95, 50],
    x: [6, 6], y: [20, 12], w: [50, 84], size: [1.06, 1],
    words: ['It got slower.', 'A little less fun.'],
    alt: 'A pale afternoon court. The basketball player rests with his hands on his knees while younger players carry on behind him.'
  },
  {
    tone: '#cfcfcc', ink: 'dark', veil: ['#d6d6d2', .4], len: [1, 1.5], rest: [.46, .07], linger: [-1, .86], zoom: [.92, 1], about: 50, sit: [100, 50],
    x: [42, 6], y: [6.5, 11], w: [54, 86], size: [.96, .88],
    words: ['Your back said no.', 'The trail got longer.'],
    alt: 'Flat afternoon light. The hiker has stopped on the trail and leans on her walking pole while the others wait for her further up. Nearby, the dancer holds the barre with one hand on her lower back.'
  },
  {
    tone: '#b9a98d', ink: 'dark', veil: ['#d6c9b0', .55], len: [.7, .85], rest: [.4, .66], sit: [100, 50],
    x: [6, 6], y: [50, 12], w: [58, 84], size: [1.06, 1],
    words: ['So you put it away.'],
    alt: 'Things left behind: a basketball on a garage shelf, ballet shoes on a hook, and walking boots by a door.'
  },
  {
    tone: '#ebddc5', ink: 'dark', veil: ['#f7f0e4', .4], len: [1.35, 1.4], rest: [.6, .67], zoom: [1, 1.2], about: 100, sit: [100, 50],
    x: [6, 6], y: [7.5, 10], w: [58, 88], size: [1.76, 1.4],
    words: ['But it doesn’t have to be this way.'],
    hold: true,
    alt: 'A wide golden field in warm light. The hiker stands with her back to us and looks out over it, arms easy at her sides.'
  },
  {
    tone: '#e0deda', ink: 'dark', veil: ['#ece8e0', .5], len: [1.3, 2.1], rest: [.4, .5], linger: [-1, .89],
    x: [36, 6], y: [5, 7], w: [62, 88], size: [.58, .74],
    words: ['We were told getting older means doing less.', 'It isn’t the whole story.'],
    findings: true,
    marks: [['At 40', 23.5, 27.5], ['At 60', 51.9, 45.2], ['At 80', 81.1, 46.5]],
    alt: 'Soft, bright light. A man of about forty does pull-ups, a man of about sixty lifts a barbell, and a woman of about eighty stands tall, lifting a kettlebell.'
  },
  {
    tone: '#c8b69e', ink: 'dark', veil: ['#e1dbd0', .45], len: [1.05, 1.2], rest: [.5, .5], sit: [85, 50],
    x: [27, 6], y: [7, 10], w: [70, 88], size: [.88, .88],
    words: ['Nothing extreme.', 'Move well. Lift a little.', 'Keep going.'],
    alt: 'At home in the morning, a window of light on the wall. The basketball player curls light dumbbells, the hiker holds a split squat on a mat, and the dancer holds light dumbbells at her shoulders, ready to press.'
  },
  {
    tone: '#e6d5c4', ink: 'dark', veil: ['#f1e6d6', .5], len: [1.3, 1.6], rest: [.75, .5], zoom: [.92, 1], about: 60, sit: [100, 50],
    x: [6, 6], y: [6.5, 11], w: [80, 90], size: [.88, 1],
    words: ['Back in what you love,', 'in your own way.'],
    alt: 'A wide golden evening. The same people at about seventy: the couple on the trail, the basketball player finishing a shot, and the dancer balancing on one leg with her arms open.'
  }
];

/** The finding for scene eight. It keeps to what its source reports. */
export const findings = [
  {text: 'Adults 50 and over got 24 to 33% stronger on average with resistance training, across pooled trials.', source: 'Ageing Research Reviews, 2010', href: 'https://doi.org/10.1016/j.arr.2010.03.004'}
];

const FILE = /^story-the-long-road-(\d\d)\.(webp|webm|mp4)$/;
const publicFiles = () => readdirSync(fileURLToPath(new URL('../public/', import.meta.url)));
/** Which pictures and films exist, by scene number. */
export function pictureFiles(names = publicFiles()) {
  const found = {};
  for (const name of names) {
    const match = FILE.exec(name);
    if (match) (found[Number(match[1])] ??= {})[match[2]] = name;
  }
  return found;
}

const pair = (name, [wide, tall]) => `--${name}-w:${wide};--${name}-t:${tall}`;
const total = side => {
  const lengths = scenes.map(scene => scene.len[side]);
  return Math.round((lengths.reduce((sum, value) => sum + value, 0) - lengths[0] / 2) * 1000) / 1000;
};
const alpha = (hex, strength) => `${hex}${Math.round(strength * 255).toString(16).padStart(2, '0')}`;

export function storyPage({names, assets = '../../assets/', site = '../../'} = {}) {
  const files = pictureFiles(names);
  const picture = number => files[number]?.webp;
  const scene = (item, index) => {
    const number = index + 1, media = files[number] ?? {};
    const next = scenes[index + 1]?.tone ?? '#efd2a3';
    const style = [`--i:${index}`, `--tone:${item.tone}`, `--next:${next}`, `--veil:${alpha(...item.veil)}`, `--veil-0:${item.veil[0]}00`,
      pair('x', item.x), pair('y', item.y), pair('m', item.w), pair('size', item.size), pair('len', item.len), pair('rest', item.rest), ...(item.linger ? [pair('linger', item.linger)] : []), ...(item.zoom ? [pair('zoom', item.zoom), `--about:${item.about}%`] : []), ...(item.sit ? [pair('sit', item.sit)] : [])].join(';');
    const load = number === 1 ? 'fetchpriority="high"' : 'loading="lazy"';
    const film = ['webm', 'mp4'].filter(kind => media[kind]).map(kind => ` data-${kind}="${assets}${media[kind]}"`).join('');
    const marks = item.marks ? `<div class="lr-frame lr-labels"><div class="lr-view"><div class="lr-plate">${item.marks.map(([words, x, y]) => `<p class="lr-age" style="left:${x}%;top:${y}%">${e(words)}</p>`).join('')}</div></div></div>` : '';
    const image = media.webp
      ? `<div class="lr-frame"${film}><div class="lr-view"><div class="lr-plate"><img src="${assets}${media.webp}" width="2000" height="1000" alt="${e(item.alt)}" ${load} decoding="async"></div></div></div>${marks}`
      : `<div class="lr-frame lr-frame-empty"><div class="lr-view" role="img" aria-label="${e(item.alt)}"></div></div>`;
    const level = number === 1 ? 'h1' : 'h2';
    const proof = item.findings ? findings.map(finding => `<div class="lr-finding"><p>${e(finding.text)}</p><p class="lr-source"><a href="${finding.href}">${e(finding.source)}</a> <span>From supervised studies, not results from form.</span></p></div>`).join('') : '';
    return `<section class="lr-scene lr-${item.ink}${item.zoom?.[0] < 1 ? ' lr-small' : ''}" id="scene-${number}"${item.hold ? ' data-hold' : ''} style="${style}">${image}<div class="lr-words">${number === 1 ? '<p class="lr-mark">form</p>' : ''}<${level}>${item.words.map(line => `<span>${e(line)}</span>`).join(' ')}</${level}>${proof}</div></section>`;
  };
  const sky = scenes.map((item, index) => `<i style="background:${item.tone}${index ? ';opacity:0' : ''}"></i>`).join('');
  const dusk = picture(11) ?? picture(10);
  const closing = dusk ? `<img class="lr-close-picture" src="${assets}${dusk}" width="2000" height="1000" alt="" loading="lazy" decoding="async">` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="${scenes[0].tone}"><meta name="description" content="The long road: a life in ten pictures, and a way back to the things you love. From form, a strength and movement app in development."><title>The long road · form</title><link rel="preload" href="${assets}Bricolage700.ttf" as="font" type="font/ttf" crossorigin>${picture(1) ? `<link rel="preload" href="${assets}${picture(1)}" as="image" fetchpriority="high">` : ''}<link rel="stylesheet" href="${assets}story-the-long-road.css"><script src="${assets}story-the-long-road.mjs"></script></head><body class="lr"><a class="lr-skip" href="#form">Skip the story</a><main>
<div class="lr-road" style="${pair('total', [total(0), total(1)])}"><div class="lr-stage"><div class="lr-sky" aria-hidden="true">${sky}</div><div class="lr-track">
${scenes.map(scene).join('\n')}
<div class="lr-dawn" aria-hidden="true"></div></div><p class="lr-cue" aria-hidden="true">Scroll</p><button class="lr-motion" type="button" hidden>Pause motion</button></div></div>
<section class="lr-close" id="form" tabindex="-1" aria-labelledby="form-title"><div class="lr-close-words"><h2 id="form-title">Start with the week you have.</h2><p>With form, strength and movement are planned around your time, your body and the things you want to do again. It shows you each movement clearly, remembers what you did, and builds the next session from there.</p><p class="lr-go"><a class="lr-button" href="${site}variations/session/#demo">Try a sample session</a></p><p class="lr-small">We are still making form. This is a preview with made-up data, and sign-up is not open yet.</p></div>${closing}</section></main>
<footer class="lr-foot"><p class="lr-mark">form</p><nav aria-label="Footer"><a href="${site}privacy/">Privacy</a><a href="${site}variations/">All designs</a></nav><div class="lr-foot-notes"><p>The people in this story are fictional. The form app is for fitness, not medical care.</p><p>Bodies: <a href="https://www.blender.org/download/demo-files/#assets">Human Base Meshes, Blender Studio</a>, <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>. Joint positions adapted from <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html">BodyParts3D</a>, © The Database Center for Life Science, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p></div></footer></body></html>`;
}

export const storyPages = () => [{path: 'variations/the-long-road/index.html', html: storyPage()}];
