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
  'The hiker and her partner stand close on a rocky summit, her arm open toward range after range of hazy hills.',
  'The player hangs in the air at the top of a jump shot, the ball leaving his hand.',
  'The dancer flies across the studio in a wide leap, high above the floor.']},
 {id: 's3', words: 'Then life happened.', alt: [
  'The hiker works on at an office desk in the evening, lamp lit, dusk in the windows.',
  'The player sits on a changing-room bench after a game, holding an ice pack to his knee.',
  'The dancer stands beside her stopped car on a quiet road, on the phone, one arm folded.']},
 {id: 's4', words: 'Everything took a little more.', alt: [
  'The hiker, her hair greying, rests on the ridge path and lifts a hand to ask her partner to wait.',
  'The player, grey at the temples, leans with his hands on his thighs while the game goes on behind him.',
  'The dancer, her hair greying, has stopped at the barre, one hand on it and the other on her lower back.']},
 {id: 's5', words: 'So you put it away.', alt: [
  'A pair of walking boots stands by the front door.',
  'A worn basketball sits on a garage shelf among boxes and tins.',
  'A pair of ballet slippers hangs from a hook on the wall.']},
 // `focus` is where each person stands across the wide picture, 0 left to 1 right.
 {id: 'turn', words: 'But it doesn’t have to be this way.', focus: [.225,.515,.76], alt: [
  'All three, now about sixty, and the hiker’s partner walk toward us together across wide open grassland in morning light.']},
 {id: 's7', words: 'We were told that getting older means getting stiffer and doing less.'},
 {id: 's8', words: 'That isn’t the whole story.', who: ['forty', 'sixty', 'eighty'], alt: [
  'A woman of forty runs along a path beside open grass, in full stride.',
  'A man of sixty holds the top of a pull-up on an outdoor bar.',
  'A woman of eighty presses two dumbbells overhead in a bright room.'],
  // Supervised studies, not results from form. An age without a `text` stands on its own.
  findings: [
   {age: '40'},
   {age: '60', text: 'Adults 50 and over got 24 to 33% stronger with resistance training.', source: 'Peterson et al., 2010', href: 'https://doi.org/10.1016/j.arr.2010.03.004'},
   {age: '80', text: 'Nursing-home residents averaging 87 more than doubled their muscle strength in 10 weeks of training.', source: 'Fiatarone et al., 1994', href: 'https://doi.org/10.1056/NEJM199406233302501'}],
  studies: 'Supervised studies, not results from form.'},
 {id: 's9', words: 'Nothing extreme.', more: 'Keep mobile, lift a little.', alt: [
  'The hiker, grey-haired, steps up onto a low wooden step at home with a small weight in one hand.',
  'The player, grey-haired, squats in his living room holding one dumbbell close to his chest.',
  'The dancer, silver-haired, kneels on a mat at home and reaches one arm overhead.']},
 {id: 's10', words: 'Back to what you love, in your own way.', alt: [
  'The hiker and her partner, both grey-haired, walk the same ridge path at their own pace.',
  'The player, grey-haired, takes an unhurried shot on the same outdoor court, feet on the ground.',
  'The dancer, silver-haired, opens her arms in the same studio, full of light.']},
];

// Public achievements, told at the very end, away from the pictures. Each one links to a report of it.
export const realPeople = {
 lead: 'Real people at those ages:',
 results: [
  {text: 'Jo Pavey won a European 10,000 m title at 40', href: 'https://www.skysports.com/more-sports/news/12993/9419150/european-championships-jo-pavey-strikes-gold-in-10-000-metres'},
  {text: 'Tommy Hughes ran a 2:30:02 marathon in the over-60 class', href: 'https://www.athleticsireland.ie/tommy-hughes-sets-new-marathon-record/'},
  {text: 'Natalie Grabow finished the Ironman World Championship at 80', href: 'https://www.npr.org/2025/10/16/nx-s1-5575128/ironman-oldest-female-finisher-natalie-grabow'}],
 close: 'None of them is pictured here or connected with form.',
};

// The working sample. `plan` holds [minutes, sets] for each length; minutes add up to that length and
// sets of 0 means left out. `each` is the amount for one set; without it the movement is done once, for about its minutes.
export const lengths = [20, 35, 45];
export const movements = [
 {id: 'warm', name: 'Easy warm-up', how: 'March on the spot and roll your shoulders.', plan: {20: [3, 1], 35: [4, 1], 45: [5, 1]}, swaps: [
  {kind: 'Easier', name: 'Seated warm-up', how: 'The same, sitting on a firm chair.'}]},
 {id: 'sit', each: '8 to 10 times', name: 'Sit to stand', how: 'Stand up from a chair, then sit back down slowly.', plan: {20: [5, 2], 35: [7, 3], 45: [7, 3]}, swaps: [
  {kind: 'Easier', name: 'High sit to stand', how: 'Use a higher seat, and your hands if you like.'},
  {kind: 'With a weight', name: 'Goblet squat', how: 'Hold one weight at your chest and sit back into a squat.'}]},
 {id: 'push', each: '8 to 10 times', name: 'Counter push-up', how: 'Hands on a solid counter. Lower, then press away.', plan: {20: [5, 2], 35: [7, 3], 45: [7, 3]}, swaps: [
  {kind: 'Easier', name: 'Wall push-up', how: 'Hands on a wall, feet a step back.'},
  {kind: 'With a weight', name: 'Floor press', how: 'Lie down and press two weights up from your chest.'}]},
 {id: 'row', each: '8 to 10 times each side', name: 'Dumbbell row', how: 'One hand on a chair. Draw the weight to your hip.', plan: {20: [5, 2], 35: [7, 3], 45: [7, 3]}, swaps: [
  {kind: 'Easier', name: 'Seated band row', each: '10 to 12 times', how: 'Sit tall and draw a light band toward you.'},
  {kind: 'No equipment', name: 'Towel row', each: '8 to 10 times', how: 'Loop a towel round a solid post, lean back and pull in.'}]},
 {id: 'step', each: '8 times each side', name: 'Step-up', how: 'Step onto a low, solid step near a wall or rail, then down with control.', plan: {20: [0, 0], 35: [0, 0], 45: [6, 3]}, swaps: [
  {kind: 'Easier', name: 'Heel raise', each: '10 to 12 times', how: 'Hold a counter and rise onto your toes.'}]},
 {id: 'carry', each: '1 minute, change hands halfway', timed: true, name: 'Suitcase carry', how: 'Hold one weight at your side and walk tall.', plan: {20: [0, 0], 35: [4, 2], 45: [5, 2]}, swaps: [
  {kind: 'Easier', name: 'Light carry', how: 'The same walk with a lighter weight.'},
  {kind: 'No equipment', name: 'Shopping bag carry', how: 'Use a sturdy bag with a few books in it.'}]},
 {id: 'balance', each: '30 seconds each side', timed: true, name: 'One-leg balance', how: 'Stand on one leg, then change sides. Keep a hand on the counter if you like.', plan: {20: [0, 0], 35: [3, 2], 45: [4, 2]}, swaps: [
  {kind: 'Easier', name: 'Heel-to-toe stand', how: 'One foot in front of the other, fingertips on a counter.'}]},
 {id: 'stretch', name: 'Slow stretch', how: 'Hips, chest and calves, without forcing anything.', plan: {20: [2, 1], 35: [3, 1], 45: [4, 1]}, swaps: [
  {kind: 'Easier', name: 'Seated stretch', how: 'The same stretches from a firm chair.'}]},
];

const folder = new URL('../public/story-three-windows/', import.meta.url);
const up = '../../', at = `${up}assets/`;
function landed() {
 try { return new Set(readdirSync(folder)); } catch { return new Set(); }
}

// These clips play one time and rest on their last frame; every other clip loops.
export const onceClips = ['s2-ball', 's10-ball', 'turn'];

// A picture that has not been made yet is a quiet plain tone with the same description.
function picture(have, name, alt, eager) {
 const src = `${at}story-three-windows/`, large = `${name}.webp`, small = `${name}-s.webp`;
 const set = [[small, 640], [large, 960]].filter(([file]) => have.has(file));
 const clip = have.has(`${name}.mp4`) ? ` data-clip="${src}${name}.mp4"${onceClips.includes(name) ? ' data-once' : ''}` : '';
 if (!set.length) return `<div class="pane"><div class="film" role="img" aria-label="${e(alt)}"></div></div>`;
 return `<div class="pane"><div class="film"${clip}><div class="push"><img src="${src}${set.at(-1)[0]}" srcset="${set.map(([file, width]) => `${src}${file} ${width}w`).join(', ')}" sizes="(max-width: 759px) 84vw, 36vw" width="960" height="1440" alt="${e(alt)}" decoding="async" loading="${eager ? 'eager' : 'lazy'}"${eager ? ' fetchpriority="high"' : ''}></div></div></div>`;
}

function turnPicture(have, alt) {
 const src = `${at}story-three-windows/`, wide = have.has('turn-wide.webp'), tall = have.has('turn-tall.webp');
 if (!wide && !tall) return `<div class="pane"><div class="film" role="img" aria-label="${e(alt)}"></div></div>`;
 const main = wide ? 'turn-wide.webp' : 'turn-tall.webp';
 const source = wide && tall ? `<source media="(max-aspect-ratio: 1/1)" srcset="${src}turn-tall.webp" width="1080" height="2194">` : '';
 const clips = have.has('turn-wide.mp4') && have.has('turn-tall.mp4') ? ` data-clip="${src}turn-wide.mp4" data-clip-tall="${src}turn-tall.mp4"${onceClips.includes('turn') ? ' data-once' : ''}` : '';
 return `<div class="pane"><div class="film"${clips}><div class="push"><picture>${source}<img src="${src}${main}" width="${wide ? 2400 : 1080}" height="${wide ? 1350 : 2194}" alt="${e(alt)}" decoding="async" loading="lazy"></picture></div></div></div>`;
}

function chapter(scene, index, have) {
 const tag = index === 0 ? 'h1' : 'h2';
 const studies = scene.studies ? `<p class="studies">${e(scene.studies)}</p>` : '';
 const words = `<div class="words"><${tag}>${e(scene.words)}</${tag}>${scene.more ? `<p class="more">${e(scene.more)}</p>` : ''}${studies}</div>`;
 let figures = '';
 if (scene.id === 'turn') figures = `<figure class="window turn-window" data-focus="${scene.focus.join(' ')}">${turnPicture(have, scene.alt[0])}</figure>`;
 else if (scene.alt) figures = (scene.who ?? people).map((who, k) => {
  const f = scene.findings?.[k];
  const caption = f ? `<figcaption><strong class="age">${e(f.age)}</strong>${f.text ? `<span class="finding">${e(f.text)}</span> <a class="source" href="${e(f.href)}">${e(f.source)}</a>` : ''}</figcaption>` : '';
  return `<figure class="window" data-k="${k}">${picture(have, `${scene.id}-${who}`, scene.alt[k], index === 0)}${caption}</figure>`;
 }).join('');
 return `<section class="chapter" id="${scene.id}" data-scene="${scene.id}">${words}${figures}</section>`;
}

const count = sets => `${sets} ${sets === 1 ? 'set' : 'sets'}`;
const dose = (m, [minutes, sets]) => !sets ? 'Left out today' : m.each ? `${count(sets)} of ${m.each}, ${minutes}\u00a0min` : `About ${minutes} minutes`;
function sample() {
 const start = 35, used = movements.filter(m => m.plan[start][1]).length;
 const rows = movements.map(m => `<li class="move${m.plan[start][1] ? '' : ' is-out'}" data-id="${m.id}" data-move="${e(JSON.stringify(m))}"><div class="move-line"><span class="move-name">${e(m.name)}</span><span class="move-dose">${e(dose(m, m.plan[start]))}</span></div></li>`).join('');
 return `<div class="sample" id="sample" data-lengths="${lengths.join(' ')}" data-start="${start}"><div class="plan"><div class="plan-choose"><h2 id="sample-title" tabindex="-1">Start where you are.</h2><p class="plan-lead">form is a strength and movement app, in development.</p><div class="plan-time"></div><p class="plan-change"><span class="plan-said">${start} minutes, ${used} movements.</span></p><div class="plan-go"></div><p class="small">Example session. Nothing is saved or sent.</p></div><ul class="moves" aria-label="Movements in this session">${rows}</ul></div><div class="run" hidden></div><p class="unseen" aria-live="polite"></p></div>`;
}

function real() {
 const links = realPeople.results.map(({text, href}, k, all) => `<span>${k === all.length - 1 ? 'and ' : ''}<a href="${e(href)}">${e(text)}</a>${k === all.length - 1 ? '.' : ','}</span>`);
 return `<p class="ages">${e(realPeople.lead)} ${links.join(' ')} <span>${e(realPeople.close)}</span></p>`;
}

export function threeWindowsPages() {
 const have = landed();
 const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#fcfbf7"><meta name="description" content="Three lives, side by side, and the way back to what you love. form is a friendly strength and movement app in development."><title>Three windows · form</title><link rel="preload" href="${at}Bricolage700.ttf" as="font" type="font/ttf" crossorigin><link rel="stylesheet" href="${at}story-three-windows.css"><script type="module" src="${at}story-three-windows.mjs" blocking="render"></script></head><body><a class="skip" href="#what">Skip the story</a><header class="top"><a class="wordmark" href="#story" aria-label="form, back to the start">form</a><a class="top-link" href="#what">How form works</a></header><main><section class="story" id="story" aria-label="Three people, one story"><div class="stage">${scenes.map((scene, index) => chapter(scene, index, have)).join('')}</div></section><section class="what" id="what" tabindex="-1" aria-labelledby="sample-title"><div id="end">${sample()}</div></section></main><footer class="foot">${real()}<p>form is in development. The people in this story are fictional and digitally made.</p><nav aria-label="More"><a href="${up}privacy/">Privacy</a><a href="${up}journal/">Journal</a><a href="${up}variations/">Other designs</a></nav></footer></body></html>`;
 return [{path: 'variations/three-windows/index.html', html}];
}
