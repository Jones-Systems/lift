import test from 'node:test';
import assert from 'node:assert/strict';
import {JOINTS, LENGTH, plan, scenes, tick} from '../public/story-in-the-body.mjs';
import {storyInTheBodyPage, storyInTheBodyPages} from '../src/story-in-the-body.mjs';

const joints = Object.fromEntries(JOINTS.map((name, i) => [name, [.5, .05 + i * .06]]));
const figures = Object.fromEntries(scenes.flatMap(scene => scene.items).map(({id}) => [id, {file: `itb-${id}.webp`, small: `itb-${id}-s.webp`, w: 600, h: 1200, ppm: 600, floor: .98, ...(id.startsWith('thing-') ? {} : {joints})}]));
const html = storyInTheBodyPage({figures});
const words = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<!doctype html>/i, '').replace(/<[^>]+>/g, ' ');

test('the story is one page with its ten scenes in order, each with a heading and a description', () => {
  assert.deepEqual(storyInTheBodyPages({figures}).map(page => page.path), ['variations/in-the-body/index.html']);
  assert.deepEqual([...html.matchAll(/<section class="itb-scene[^"]*" id="scene-(\d+)"/g)].map(match => Number(match[1])), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(html.match(/<h1 /g).length, 1);
  assert.equal([...html.matchAll(/<figure class="itb-figure"[^>]* role="img" aria-label="([^"]{40,})"/g)].length, 10);
  assert.match(html, /<section class="itb-form" id="form"/);
});

test('every link and asset is relative, apart from the named sources', () => {
  const links = [...html.matchAll(/(?:href|src|srcset)="([^"]*)"/g)].map(match => match[1]);
  assert.deepEqual(links.filter(link => /^[a-z]+:|^\//i.test(link)), [
    'https://doi.org/10.1016/j.arr.2010.03.004', 'https://doi.org/10.1056/NEJM199406233302501',
    'https://www.guinnessworldrecords.com/world-records/oldest-person-to-climb-mt-everest-male.html',
    'https://www.guinnessworldrecords.com/world-records/oldest-olympic-swimming-medallist.html',
    'https://runningmagazine.ca/sections/runs-races/japanese-woman-sets-w60-world-record-with-252-marathon-in-osaka/',
  ]);
  assert.ok(links.includes('../daily/#demo') && links.includes('#form'));
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/);
});

test('the words stay few, calm and honest', () => {
  assert.doesNotMatch(words, /!/);
  assert.doesNotMatch(words, /\b(senior|elderly|cure|heal|fixes|guarantee)/i);
  for (const scene of scenes) assert.ok(scene.title.replace(/<[^>]+>/g, '').split(/\s+/).length <= 12, scene.title);
  for (const line of [/not medical advice/, /people in this story are fictional/, /not form results/, /Real athletes\. They are not the people pictured and have no connection with form\./, /MakeHuman community assets \(CC0\)/]) assert.match(words, line);
});

test('pictures that have not arrived are left out, and the page still stands', () => {
  const bare = storyInTheBodyPage({figures: {}});
  assert.doesNotMatch(bare, /<img/);
  assert.equal([...bare.matchAll(/id="scene-\d+"/g)].length, 10);
});

test('the camera keeps the scenes apart and moves through them on wide and tall screens', () => {
  assert.ok(LENGTH > 11 && LENGTH < 13);
  for (const aspect of [.46, .75, 1.33, 1.6, 2.2]) {
    const route = plan(aspect);
    route.placed.reduce((edge, place) => { assert.ok(place.left >= edge - .001); return place.right; }, -Infinity);
    for (let t = 0; t <= LENGTH; t += .05) for (const value of [route.x(t), route.zoom(t), route.foot(t)]) assert.ok(Number.isFinite(value));
    assert.ok(route.x(LENGTH) > route.x(0));
  }
});

test('time between two pictures is always a small step forward, even when the browser hands over an older time', () => {
  for (const [now, last] of [[100, 3400], [500, 500], [516, 500], [9000, 10], [NaN, 0]]) { const step = tick(now, last); assert.ok(step > 0 && step <= .05); }
  assert.equal(tick(516, 500), .016);
});
