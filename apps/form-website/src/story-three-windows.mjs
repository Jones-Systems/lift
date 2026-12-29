// "Three windows": three fictional people, side by side, told by scrolling.
// Everything a person may want to edit is in the data at the top of this file.
import {readdirSync} from 'node:fs';
import {escapeHtml as e} from './shell.mjs';

const people = ['hike', 'ball', 'dance'];

// One entry per screen. `alt` describes each picture in the order hiker, player, dancer.
export const scenes = [
 {id: 's1', words: 'You could do anything.', alt: [
  'A young woman with dark hair in a ponytail and a moss green jumper strides up a grassy ridge path, her partner just behind her.',
  'A young Black man in an ochre T-shirt dribbles low across an outdoor court in evening light.',
  'A young woman with auburn hair in a bun and slate blue practice clothes holds an arabesque in a studio with tall windows.']},
 {id: 's2', words: 'And for years, you did.', alt: [
  'The hiker and her partner stand on a rocky summit, looking out over layers of hills.',
  'The player hangs in the air at the top of a jump shot, the ball leaving his hand.',
  'The dancer flies across the studio in a wide leap, high above the floor.']},
 {id: 's3', words: 'Then life happened.', alt: [
  'The hiker sits at an office desk late in the evening, lit by a desk lamp.',
  'The player sits on a changing-room bench after a game, holding an ice pack to his knee.',
  'The dancer stands beside her stopped car at a quiet roadside, making a phone call.']},
 {id: 's4', words: 'Everything took a little more.', alt: [
  'The hiker, her hair greying, rests on the ridge path and lifts a hand to ask her partner to wait.',
  'The player, grey at the temples, leans with his hands on his thighs while the game goes on behind him.',
  'The dancer has stopped before a turn, one hand on the barre and the other on her lower back.']},
 {id: 's5', words: 'So you put it away.', alt: [
  'A pair of walking boots stands by the front door.',
  'A worn basketball sits on a garage shelf among boxes and tins.',
  'A pair of ballet slippers hangs from a hook on the wall.']},
 // `focus` is where each person stands across the wide picture, 0 left to 1 right.
 {id: 'turn', words: 'But it doesn’t have to be this way.', focus: [.225,.515,.76], alt: [
  'All three, now about sixty, and the hiker’s partner walk toward us together across wide open grassland in morning light.']},
 {id: 's7', words: 'We were told that getting older means stiffer, and less.'},
 {id: 's8', words: 'That isn’t the whole story.', who: ['forty', 'sixty', 'eighty'], alt: [
  'A woman of forty runs along a path beside open grass, in full stride.',
  'A man of sixty holds the top of a pull-up on an outdoor bar.',
  'A woman of eighty presses two dumbbells overhead in a bright room.'],
  // Three supervised studies. None of them is a Form result.
  findings: [
   {age: '40', text: 'It adds up from here. In pooled trials, adults 50 and over got 24 to 33% stronger with resistance training.', source: 'Peterson et al., 2010', href: 'https://doi.org/10.1016/j.arr.2010.03.004'},
   {age: '60', text: 'And later. In a 12-week program, adults over 85 gained muscle and strength as well as those aged 65 to 75.', source: 'Marzuca-Nassr et al., 2023', href: 'https://doi.org/10.1123/ijsnem.2023-0087'},
   {age: '80', text: 'And later still. Nursing-home residents averaging 87 more than doubled their muscle strength in 10 weeks.', source: 'Fiatarone et al., 1994', href: 'https://doi.org/10.1056/NEJM199406233302501'}],
  // One short line may be added here, for example [{text: 'words'}, {text: 'linked words', href: 'https://…'}].
  note: [{text: 'Jo Pavey won a European 10,000 m title at 40.', href: 'https://www.skysports.com/more-sports/news/12993/9419150/european-championships-jo-pavey-strikes-gold-in-10-000-metres'},
   {text: 'Tommy Hughes ran a 2:30:02 marathon in the over-60 class.', href: 'https://www.athleticsireland.ie/tommy-hughes-sets-new-marathon-record/'},
   {text: 'Natalie Grabow finished the Ironman World Championship at 80.', href: 'https://www.npr.org/2025/10/16/nx-s1-5575128/ironman-oldest-female-finisher-natalie-grabow'},
   {text: 'None of them is pictured here or connected with form.'}]},
 {id: 's9', words: 'Nothing extreme.', more: 'Keep mobile, move well, lift something.', alt: [
  'The hiker, grey-haired, steps up onto a low wooden bench at home with a small weight in one hand.',
  'The player, grey-haired, squats in his living room holding one dumbbell close to his chest.',
  'The dancer, silver-haired, stretches slowly on a mat in window light.']},
 {id: 's10', words: 'Back to what you love, in your own way.', alt: [
  'The hiker and her partner, both grey-haired, walk the same ridge path at their own pace.',
  'The player, grey-haired, takes an unhurried shot on the same outdoor court, feet on the ground.',
  'The dancer, silver-haired, opens her arms in the same studio, full of light.']},
];

// The working sample. Minutes for each length add up to that length; sets of 0 means left out.
export const lengths = [20, 35, 45];
export const movements = [
 {id: 'warm', name: 'Easy warm-up', how: 'March on the spot and roll your shoulders.', plan: {20: [3, 1], 35: [4, 1], 45: [5, 1]}, swaps: [
  {kind: 'Easier', name: 'Seated warm-up', how: 'The same, sitting on a firm chair.'}]},
 {id: 'sit', name: 'Sit to stand', how: 'Stand up from a chair, then sit back down slowly.', plan: {20: [5, 2], 35: [7, 3], 45: [7, 3]}, swaps: [
  {kind: 'Easier', name: 'High sit to stand', how: 'Use a higher seat, and your hands if you like.'},
  {kind: 'With a weight', name: 'Goblet squat', how: 'Hold one weight at your chest and sit back into a squat.'}]},
 {id: 'push', name: 'Counter push-up', how: 'Hands on a solid counter. Lower, then press away.', plan: {20: [5, 2], 35: [7, 3], 45: [7, 3]}, swaps: [
  {kind: 'Easier', name: 'Wall push-up', how: 'Hands on a wall, feet a step back.'},
  {kind: 'With a weight', name: 'Floor press', how: 'Lie down and press two weights up from your chest.'}]},
 {id: 'row', name: 'Dumbbell row', how: 'One hand on a chair. Draw the weight to your hip.', plan: {20: [5, 2], 35: [7, 3], 45: [7, 3]}, swaps: [
  {kind: 'Easier', name: 'Seated band row', how: 'Sit tall and draw a light band toward you.'},
  {kind: 'No equipment', name: 'Towel row', how: 'Loop a towel round a solid post, lean back and pull in.'}]},
 {id: 'step', name: 'Step-up', how: 'Step onto a low, solid step, then down with control.', plan: {20: [0, 0], 35: [0, 0], 45: [6, 3]}, swaps: [
  {kind: 'Easier', name: 'Heel raise', how: 'Hold a counter and rise onto your toes.'}]},
 {id: 'carry', name: 'Suitcase carry', how: 'Hold one weight at your side and walk tall.', plan: {20: [0, 0], 35: [4, 2], 45: [5, 2]}, swaps: [
  {kind: 'Easier', name: 'Light carry', how: 'The same walk with a lighter weight.'},
  {kind: 'No equipment', name: 'Shopping bag carry', how: 'Use a sturdy bag with a few books in it.'}]},
 {id: 'balance', name: 'One-leg balance', how: 'Stand on one leg near a counter, then change sides.', plan: {20: [0, 0], 35: [3, 2], 45: [4, 2]}, swaps: [
  {kind: 'Easier', name: 'Heel-to-toe stand', how: 'One foot in front of the other, fingertips on a counter.'}]},
 {id: 'stretch', name: 'Slow stretch', how: 'Hips, chest and calves, without forcing anything.', plan: {20: [2, 1], 35: [3, 1], 45: [4, 1]}, swaps: [
  {kind: 'Easier', name: 'Seated stretch', how: 'The same stretches from a firm chair.'}]},
];

const folder = new URL('../public/story-three-windows/', import.meta.url);
const up = '../../', at = `${up}assets/`;
function landed() {
 try { return new Set(readdirSync(folder)); } catch { return new Set(); }
}

// A picture that has not been made yet is a quiet plain tone with the same description.
function picture(have, name, alt, eager) {
 const src = `${at}story-three-windows/`, large = `${name}.webp`, small = `${name}-s.webp`;
 const set = [[small, 640], [large, 960]].filter(([file]) => have.has(file));
 const clip = have.has(`${name}.mp4`) ? ` data-clip="${src}${name}.mp4"` : '';
 if (!set.length) return `<div class="pane"><div class="film" role="img" aria-label="${e(alt)}"></div></div>`;
 return `<div class="pane"><div class="film"${clip}><div class="push"><img src="${src}${set.at(-1)[0]}" srcset="${set.map(([file, width]) => `${src}${file} ${width}w`).join(', ')}" sizes="(max-width: 759px) 84vw, 36vw" width="960" height="1440" alt="${e(alt)}" decoding="async" loading="${eager ? 'eager' : 'lazy'}"${eager ? ' fetchpriority="high"' : ''}></div></div></div>`;
}

function turnPicture(have, alt) {
 const src = `${at}story-three-windows/`, wide = have.has('turn-wide.webp'), tall = have.has('turn-tall.webp');
 if (!wide && !tall) return `<div class="pane"><div class="film" role="img" aria-label="${e(alt)}"></div></div>`;
 const main = wide ? 'turn-wide.webp' : 'turn-tall.webp';
 const source = wide && tall ? `<source media="(max-aspect-ratio: 1/1)" srcset="${src}turn-tall.webp" width="1080" height="2194">` : '';
 const clips = have.has('turn-wide.mp4') && have.has('turn-tall.mp4') ? ` data-clip="${src}turn-wide.mp4" data-clip-tall="${src}turn-tall.mp4"` : '';
 return `<div class="pane"><div class="film"${clips}><div class="push"><picture>${source}<img src="${src}${main}" width="${wide ? 2400 : 1080}" height="${wide ? 1350 : 2194}" alt="${e(alt)}" decoding="async" loading="lazy"></picture></div></div></div>`;
}

function chapter(scene, index, have) {
 const tag = index === 0 ? 'h1' : 'h2';
 const note = scene.note?.length ? `<p class="note">${scene.note.map(part => part.href ? `<a href="${e(part.href)}">${e(part.text)}</a>` : e(part.text)).join(' ')}</p>` : '';
 const words = `<div class="words"><${tag}>${e(scene.words)}</${tag}>${scene.more ? `<p class="more">${e(scene.more)}</p>` : ''}${note}</div>`;
 let figures = '';
 if (scene.id === 'turn') figures = `<figure class="window turn-window" data-focus="${scene.focus.join(' ')}">${turnPicture(have, scene.alt[0])}</figure>`;
 else if (scene.alt) figures = (scene.who ?? people).map((who, k) => {
  const f = scene.findings?.[k];
  const caption = f ? `<figcaption><strong class="age">${e(f.age)}</strong><span class="finding">${e(f.text)}</span> <a class="source" href="${e(f.href)}">${e(f.source)}</a></figcaption>` : '';
  return `<figure class="window" data-k="${k}">${picture(have, `${scene.id}-${who}`, scene.alt[k], index === 0)}${caption}</figure>`;
 }).join('');
 return `<section class="chapter" id="${scene.id}" data-scene="${scene.id}">${words}${figures}</section>`;
}

const count = sets => `${sets} ${sets === 1 ? 'set' : 'sets'}`;
function sample() {
 const start = 35;
 const rows = movements.map(m => {
  const [minutes, sets] = m.plan[start];
  return `<li class="move${sets ? '' : ' is-out'}" data-id="${m.id}" data-move="${e(JSON.stringify(m))}"><div class="move-line"><span class="move-name">${e(m.name)}</span><span class="move-dose">${sets ? `${count(sets)}, ${minutes} min` : 'Left out today'}</span></div></li>`;
 }).join('');
 return `<div class="sample" id="sample" data-lengths="${lengths.join(' ')}" data-start="${start}"><div class="plan"><div class="plan-choose"><h2 id="sample-title" tabindex="-1">A session that fits today.</h2><p class="plan-lead">Form plans around the day you actually have.</p><div class="plan-time"></div><p class="plan-change"><span class="plan-said">${start} minutes, ${movements.filter(m => m.plan[start][1]).length} movements.</span></p><div class="plan-go"></div><p class="small">Example session. Nothing is saved or sent.</p></div><ul class="moves" aria-label="Movements in this session">${rows}</ul></div><div class="run" hidden></div><p class="unseen" aria-live="polite"></p></div>`;
}

export function threeWindowsPages() {
 const have = landed();
 const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#fcfbf7"><meta name="description" content="Three lives, side by side, and the way back to what you love. Form is a friendly strength and movement app in development."><title>Three windows · Form</title><link rel="preload" href="${at}Bricolage700.ttf" as="font" type="font/ttf" crossorigin><link rel="stylesheet" href="${at}story-three-windows.css"><script type="module" src="${at}story-three-windows.mjs" blocking="render"></script></head><body><a class="skip" href="#what">Skip the story</a><header class="top"><a class="wordmark" href="#story" aria-label="Form, back to the start">form</a><a class="top-link" href="#what">How form works</a></header><main><section class="story" id="story" aria-label="Three people, one story"><div class="stage">${scenes.map((scene, index) => chapter(scene, index, have)).join('')}</div></section><section class="what" id="what" tabindex="-1" aria-label="What form does">${sample()}</section><section class="close" id="end"><p class="close-line">Start where you are. Go from there.</p><a class="button" href="#sample" data-to-sample>Try a sample session</a></section></main><footer class="foot"><p>form is in development. The people in this story are fictional and digitally made.</p><nav aria-label="More"><a href="${up}privacy/">Privacy</a><a href="${up}journal/">Journal</a><a href="${up}variations/">Other directions</a></nav></footer></body></html>`;
 return [{path: 'variations/three-windows/index.html', html}];
}
