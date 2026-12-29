import {escapeHtml as esc} from './shell.mjs';
import {JOINTS, WEIGHT, scenes} from '../public/story-in-the-body.mjs';

const {figures: finished} = await import('../public/story-in-the-body-figures.mjs').catch(() => ({figures: {}}));
const A = '../../assets/';
const n = (value, places = 3) => String(Number(value.toFixed(places)));

/** One cut-out in the calm version: a real picture, measured in metres, with its lights on top. */
function picture(item, scene, place, {eager = false, figures}) {
  const figure = figures[item.id];
  if (!figure) return '';
  const across = figure.w / figure.ppm, down = figure.h / figure.ppm, frames = figure.frames;
  // A moving picture rests on one frame: a movement at its height, a stride at its start.
  const cell = frames ? Math.round((frames.loop ? 0 : item.framed ? 1 : .5) * (frames.n - 1)) : 0;
  const joints = frames ? frames.joints[cell] : figure.joints;
  const anchor = joints ? (joints.hipL[0] + joints.hipR[0]) / 2 : .5;
  const levels = item.lit?.(1);
  const lights = joints ? JOINTS.map(name => {
    const level = levels ? levels(name) : 1, [x, y] = joints[name] ?? [];
    return x === undefined || !WEIGHT[name] ? '' : `<i style="left:${n(x * 100, 1)}%;top:${n(y * 100, 1)}%;opacity:${n(.3 + .7 * level, 2)}"${level < .2 ? ' class="is-dim"' : WEIGHT[name] < .5 ? ' class="is-small"' : ''}></i>`;
  }).join('') : '';
  const lazy = eager ? 'fetchpriority="high"' : 'loading="lazy"';
  const image = frames
    ? `<b class="itb-cell"><img src="${A}${figure.small ?? figure.file}" alt="" style="width:${frames.cols * 100}%;height:${frames.rows * 100}%;transform:translate(${n(-(cell % frames.cols) / frames.cols * 100)}%,${n(-Math.floor(cell / frames.cols) / frames.rows * 100)}%)" ${lazy} decoding="async"></b>`
    : `<picture>${figure.small ? `<source media="(max-width: 760px)" srcset="${A}${figure.small}">` : ''}<img src="${A}${figure.file}" width="${figure.w}" height="${figure.h}" alt="" ${lazy} decoding="async"></picture>`;
  return `<span class="itb-person" style="--x:${n(place.x)};--tx:${n(place.tx)};--near:${n(item.near ?? 1, 2)};--across:${n(across)};--ratio:${n(across / down)};--anchor:${n(anchor)};--under:${n((1 - figure.floor) * down)};--up:${n(item.y ?? 0, 2)}">${image}${lights}</span>`;
}

function calm(scene, figures) {
  const shown = scene.items.filter(item => item.still !== false || (!figures[item.id.replace('-turn', '-open')] && figures[item.id]?.frames));
  const order = [...shown].sort((a, b) => (typeof a.x === 'function' ? a.x(.5) : a.x) - (typeof b.x === 'function' ? b.x(.5) : b.x));
  const spot = item => { const i = order.indexOf(item), k = order.length === 1 ? .5 : i / (order.length - 1); return {x: .12 + .76 * k, tx: .16 + .68 * k}; };
  return [...shown].sort((a, b) => (a.near ?? 1) - (b.near ?? 1)).map(item => picture(item, scene, spot(item), {eager: scene.id === 1, figures})).join('');
}

function section(scene, figures) {
  const {tone, deep, copy} = scene, level = scene.id === 1 ? 'h1' : 'h2';
  const place = spec => `itb-copy at-${spec.fix ?? 'world'} tall-${spec.tall}${spec.light ? ' is-light' : ''}${spec.big ? ' is-big' : ''}${spec.long ? ' is-long' : ''}${spec.side ? ` side-${spec.side}` : ''}`;
  const style = `--top:${(deep ?? tone).top};--bottom:${(deep ?? tone).bottom}`;
  const source = line => `<a href="${esc(line.href)}" rel="noopener">${esc(line.source)}</a>`;
  const facts = scene.facts?.map(fact => `<li class="itb-fact" style="--y:${fact.y}"><strong>${fact.age}</strong>${fact.text ? `<p>${esc(fact.text)}</p>${source(fact)}` : ''}</li>`).join('');
  const record = scene.record && `<div class="itb-record"><h3>${scene.record.title}</h3><ul>${scene.record.lines.map(line => `<li><strong>${line.age}</strong><p>${esc(line.text)} ${source(line)}</p></li>`).join('')}</ul><p class="itb-record-note">${esc(scene.record.note)}</p></div>`;
  return `<section class="itb-scene${deep ? ' is-deep' : ''}" id="scene-${scene.id}" style="${style}" aria-labelledby="scene-title-${scene.id}">
<div class="${place(copy)}"${copy.y ? ` style="--y:${copy.y}"` : ''}><${level} id="scene-title-${scene.id}">${scene.title}</${level}></div>
${scene.more ? `<div class="${place(scene.more.copy)}"><p class="itb-second">${scene.more.title}</p></div>\n` : ''}<figure class="itb-figure n-${scene.items.filter(item => item.still !== false).length}" role="img" aria-label="${esc(scene.alt)}">${calm(scene, figures)}</figure>${facts ? `\n<ul class="itb-facts">${facts}</ul>` : ''}${record ? `\n${record}` : ''}
</section>`;
}

export function storyInTheBodyPage({figures = finished} = {}) {
  const portrait = scenes[9].items[1], figure = figures[portrait.id];
  const first = scenes[0].items.map(item => figures[item.id]).filter(Boolean);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#fdfaf1"><meta name="description" content="Four people and the things they love, from young to older. A short story from Form, a strength and movement app in development.">
<title>Where it lives in the body · Form</title>
<link rel="preload" href="${A}Bricolage700.ttf" as="font" type="font/ttf" crossorigin>
<link rel="stylesheet" href="${A}story-in-the-body.css">${first.length ? `\n<link rel="modulepreload" href="${A}story-in-the-body-figures.mjs">` : ''}
<script type="module" src="${A}story-in-the-body.mjs"></script></head>
<body class="itb">
<header class="itb-header"><a class="itb-mark-word" href="./" aria-label="Form, start of the story">form</a><a class="itb-skip" href="#form">Skip the story</a></header>
<main>
<div class="itb-story"><div class="itb-stage">
${scenes.map(scene => section(scene, figures)).join('\n')}
<p class="itb-cue" aria-hidden="true">Scroll</p>
</div></div>
<section class="itb-form" id="form" aria-labelledby="form-title" tabindex="-1">
<div class="itb-form-words"><h2 id="form-title">What form <em>does</em></h2>
<ul><li>Builds a session around the time and equipment you have.</li><li>Shows each movement, and why it is there.</li><li>Changes when your day does, and keeps undo close by.</li></ul>
<p><a class="itb-button" href="../daily/">See a sample session</a></p>
<p class="itb-note">Form is in development. It is a fitness app, not medical advice. The people in this story are fictional, and the studies above are not Form results.</p></div>
${figure ? `<figure class="itb-form-figure" role="img" aria-label="The hiker, older now, walking with ease.">${picture(portrait, scenes[9], {x: .5, tx: .5}, {figures})}</figure>` : '<div class="itb-form-figure" aria-hidden="true"></div>'}
</section>
</main>
<footer class="itb-footer"><p class="itb-mark-word">form</p><nav aria-label="Footer"><a href="../">All designs</a><a href="../daily/privacy/">Privacy</a><a href="#scene-1">Start of the story</a></nav>
<p>Picture credits: Figures made with Blender from MakeHuman community assets (CC0).</p></footer>
</body></html>`;
}

export const storyInTheBodyPages = options => [{path: 'variations/in-the-body/index.html', html: storyInTheBodyPage(options)}];
