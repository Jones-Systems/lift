import {escapeHtml as esc} from './shell.mjs';
import {JOINTS, WEIGHT, scenes} from '../public/story-in-the-body.mjs';

const {figures: finished} = await import('../public/story-in-the-body-figures.mjs').catch(() => ({figures: {}}));
const A = '../../assets/';
const n = (value, places = 3) => String(Number(value.toFixed(places)));

/** The one frame a moving picture rests on: a movement at its height, a stride at its start. */
const restingFrame = (item, frames) => frames ? Math.round((frames.loop ? 0 : item.framed ? item.framed.hold ?? 1 : .5) * (frames.n - 1)) : 0;
/** How far a picture reaches from the hips, in metres on the shared floor. A moving picture has air above it that this moment does not need. */
function reach(item, figures) {
  const figure = figures[item.id], near = item.near ?? 1, up = item.y ?? 0;
  const across = figure.w / figure.ppm * near, down = figure.h / figure.ppm * near, frames = figure.frames;
  const cell = restingFrame(item, frames), joints = frames ? frames.joints[cell] : figure.joints;
  const anchor = joints ? (joints.hipL[0] + joints.hipR[0]) / 2 : .5;
  return {item, figure, frames, cell, joints, anchor, across, down, left: anchor * across, right: (1 - anchor) * across, top: (frames && joints ? Math.min(figure.floor * down, (figure.floor - Math.min(...Object.values(joints).map(joint => joint[1]))) * down + .42) : figure.floor * down) + up, low: up - (1 - figure.floor) * down};
}

/** One cut-out in the calm version: a real picture, measured in metres, with its lights on top. */
function picture(body, {wide = 0, tall = 0, rise = 0} = {}, {eager = false} = {}) {
  const {item, figure, frames, cell, joints, anchor, across, down, low} = body;
  const levels = item.lit?.(1), faded = item.hurt?.returns ? 0 : item.hurt ? 1 : 0;
  // The nape instead of the throat, and nothing within reach of the face. Pale cloth takes softer lights.
  const spot = name => { const at = joints[name]; if (name !== 'neck' || !at || !joints.shL || !joints.shR) return at ?? []; return at.map((v, i) => v * .55 + (joints.shL[i] + joints.shR[i]) / 2 * .45); };
  const onFace = (x, y) => joints.head && Math.hypot((x - joints.head[0]) * across, (y - joints.head[1]) * down) < .145;
  const pale = item.id.startsWith('dancer') ? .7 : 1;
  const lights = joints ? JOINTS.map(name => {
    const ember = faded && item.hurt.at.includes(name), level = (levels ? levels(name) : 1) * (faded && !ember ? .34 : 1), [x, y] = spot(name);
    return x === undefined || !WEIGHT[name] || item.mute?.includes(name) || onFace(x, y) ? '' : `<i style="left:${n(x * 100, 1)}%;top:${n(y * 100, 1)}%;opacity:${ember ? 1 : n((.3 + .7 * level) * pale, 2)}"${ember ? ' class="is-ember"' : level < .2 ? ' class="is-dim"' : WEIGHT[name] < .5 ? ' class="is-small"' : ''}></i>`;
  }).join('') : '';
  const lazy = eager ? 'fetchpriority="high"' : 'loading="lazy"';
  const image = frames
    ? `<b class="itb-cell"><img src="${A}${figure.small ?? figure.file}" alt="" style="width:${frames.cols * 100}%;height:${frames.rows * 100}%;transform:translate(${n(-(cell % frames.cols) / frames.cols * 100)}%,${n(-Math.floor(cell / frames.cols) / frames.rows * 100)}%)" ${lazy} decoding="sync"></b>`
    : `<picture>${figure.small ? `<source media="(max-width: 760px)" srcset="${A}${figure.small}">` : ''}<img src="${A}${figure.file}" width="${figure.w}" height="${figure.h}" alt="" ${lazy} decoding="sync"></picture>`;
  return `<span class="itb-person" style="--x:${n(wide)};--tx:${n(tall)};--rise:${n(rise)};--low:${n(low)};--across:${n(across)};--ratio:${n(across / down)};--anchor:${n(anchor)}${item.haze ? `;opacity:${n(1 - item.haze * .7, 2)}` : ''}">${image}${lights}</span>`;
}

/** Side by side by their real widths, so only a hand or a foot may cross into a neighbour. */
function lineUp(bodies, cross) {
  let edge = 0;
  const spots = bodies.map((body, i) => { const x = edge + body.left - (i ? cross : 0); edge = x + body.right; return x; });
  return {span: edge, spots: spots.map(x => x - edge / 2)};
}

/** The fewest rows no wider than `room`, as even as they can be. */
function rows(bodies, room, cross) {
  let best;
  for (let cut = 0; cut < 1 << (bodies.length - 1); cut++) {
    const set = [[]];
    bodies.forEach((body, i) => { set.at(-1).push(body); if (cut >> i & 1) set.push([]); });
    const lines = set.map(row => ({row, ...lineUp(row, cross)})), widest = Math.max(...lines.map(line => line.span));
    if ((widest <= room || set.every(row => row.length === 1)) && (!best || lines.length < best.lines.length || (lines.length === best.lines.length && widest < best.widest))) best = {lines, widest};
  }
  return best;
}

/** The composed picture of one scene: one line on wide screens, as many rows as it takes on tall ones. */
function compose(scene, figures) {
  const place = item => typeof item.x === 'function' ? item.x(.7) : item.x;
  const shown = scene.items.filter(item => figures[item.id] && (item.still !== false || (!figures[item.id.replace('-turn', '-open')] && figures[item.id].frames)));
  const all = shown.map(item => reach(item, figures)), standing = all.filter(body => !body.item.behind).sort((a, b) => place(a.item) - place(b.item));
  if (!standing.length) return {html: '', style: '', group: false};
  const cross = scene.deep ? .3 : .15, wide = lineUp(standing, cross), stacked = rows(scene.behindAbove ? [...standing].reverse() : standing, scene.apart ? 0 : scene.behindAbove ? 2 : 2.5, cross);
  // Whoever runs ahead stays ahead inside each row too.
  if (scene.behindAbove) for (const line of stacked.lines) { line.row.reverse(); Object.assign(line, lineUp(line.row, cross)); }
  const spots = new Map(standing.map((body, i) => [body.item.id, {wide: wide.spots[i]}]));
  let floor = 0;
  for (const line of [...stacked.lines].reverse()) {
    // A leap keeps a little of its air, not a whole empty storey; a rock or a shadow needs its room below the floor line.
    const least = Math.min(...line.row.map(body => body.low)), low = least > 0 ? Math.max(0, least - .12) : least * .7;
    line.row.forEach((body, i) => Object.assign(spots.get(body.item.id), {tall: line.spots[i], rise: floor - low}));
    floor += Math.max(...line.row.map(body => body.top)) - low + .14;
  }
  for (const body of all) if (body.item.behind && spots.has(body.item.behind)) { const lead = spots.get(body.item.behind); spots.set(body.item.id, {wide: lead.wide + .15, tall: lead.tall + .15, rise: lead.rise + .16}); }
  const top = Math.max(...standing.map(body => body.top)), group = wide.span > 3;
  const html = [...all].sort((a, b) => (a.item.near ?? 1) - (b.item.near ?? 1)).filter(body => spots.has(body.item.id)).map(body => picture(body, spots.get(body.item.id), {eager: scene.id === 1})).join('');
  return {html, group, style: `--span:${n(wide.span)};--high:${n(top)};--tall-span:${n(stacked.widest)};--tall-high:${n(floor)}`};
}

function section(scene, figures) {
  const {tone, deep, copy} = scene, level = scene.id === 1 ? 'h1' : 'h2';
  const place = spec => `itb-copy at-${spec.fix ?? 'world'} tall-${spec.tall}${spec.light ? ' is-light' : ''}${spec.big ? ' is-big' : ''}${spec.long ? ' is-long' : ''}${spec.side ? ` side-${spec.side}` : ''}`;
  const style = `--top:${(deep ?? tone).top};--bottom:${(deep ?? tone).bottom}`;
  const source = line => `<a href="${esc(line.href)}" rel="noopener">${esc(line.source)}</a>`;
  const still = compose(scene, figures), widest = scene.facts ? Math.max(1, ...scene.items.filter(item => figures[item.id]).map(item => reach(item, figures).across)) : 0;
  const portrait = i => { const item = scene.items[i]; if (!figures[item.id]) return ''; const body = reach(item, figures), middle = (body.left - body.right) / 2; return `<span class="itb-portrait" aria-hidden="true">${picture(body, {wide: middle, tall: middle})}</span>`; };
  const facts = scene.facts?.map((fact, i) => `<li class="itb-fact" style="--y:${fact.y}">${portrait(i)}<strong>${fact.age}</strong><p>${esc(fact.text)}</p>${fact.href ? source(fact) : ''}</li>`).join('');
  const named = line => `<span>${esc(line.text)} ${source(line)}</span>`;
  const record = scene.record && `<div class="itb-record"><h3>${scene.record.title}</h3><p class="itb-record-source">${source(scene.record)}</p><p class="itb-record-also">${scene.record.also.map(named).join(' ')}</p><p class="itb-record-note">${esc(scene.record.note)}</p></div>`;
  return `<section class="itb-scene${deep ? ' is-deep' : ''}${still.group ? ' is-group' : ''}" id="scene-${scene.id}" style="${style}" aria-labelledby="scene-title-${scene.id}">
<div class="${place(copy)}"${copy.y ? ` style="--y:${copy.y}"` : ''}><${level} id="scene-title-${scene.id}">${scene.title}</${level}></div>
${scene.more ? `<div class="${place(scene.more.copy)}"><p class="itb-second">${scene.more.title}</p></div>\n` : ''}<figure class="itb-figure" style="${still.style}" role="img" aria-label="${esc(scene.alt + (scene.also && figures[scene.also.id] ? scene.also.say : ''))}">${scene.facts ? '' : still.html}</figure>${facts ? `\n<ul class="itb-facts" style="--span:${n(widest)}">${facts}</ul>` : ''}${record ? `\n${record}` : ''}
</section>`;
}

export function storyInTheBodyPage({figures = finished} = {}) {
  const portrait = scenes[8].items[0], figure = figures[portrait.id], portraitBody = figure && reach(portrait, figures);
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
<ul><li>Builds a session around the time and equipment you have.</li><li>Shows each movement, and why it is there.</li><li>Changes when your day does. You can undo a change.</li></ul>
<p><a class="itb-button" href="../daily/#demo">See a sample session</a></p>
<p class="itb-note">form is in development. It is a fitness app, not medical advice. The people in this story are fictional, and the studies above are not form results.</p></div>
${figure ? `<figure class="itb-form-figure" role="img" aria-label="The hiker, older now, bending at the hips to lift two small weights.">${picture(portraitBody, {tall: (portraitBody.left - portraitBody.right) / 2})}</figure>` : '<div class="itb-form-figure" aria-hidden="true"></div>'}
</section>
</main>
<footer class="itb-footer"><p class="itb-mark-word">form</p><nav aria-label="Footer"><a href="../">All designs</a><a href="../daily/privacy/">Privacy</a><a href="#scene-1">Start of the story</a></nav>
<p>Picture credits: Figures made with Blender from MakeHuman community assets (CC0).</p></footer>
</body></html>`;
}

export const storyInTheBodyPages = options => [{path: 'variations/in-the-body/index.html', html: storyInTheBodyPage(options)}];
