import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {scenes, findings, pictureFiles, storyPage, storyPages} from '../src/story-the-long-road.mjs';
import {root} from '../build.mjs';

const everyName = scenes.flatMap((_, index) => ['webp', 'webm', 'mp4'].map(kind => `story-the-long-road-${String(index + 1).padStart(2, '0')}.${kind}`));
const full = storyPage({names: everyName});
const text = html => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<\/?(?:span|a)\b[^>]*>/g, '').replace(/<[^>]+>/g, '\n').replaceAll('&#39;', '\'').replaceAll('&amp;', '&');

test('all ten scenes are in the document in order, with their words as text and an address each', () => {
  assert.equal(scenes.length, 10);
  assert.deepEqual([...full.matchAll(/<section class="lr-scene [^"]*" id="scene-(\d+)"/g)].map(match => Number(match[1])), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  let from = 0;
  const words = text(full);
  for (const scene of scenes) {
    const at = words.indexOf(scene.words.join(' '), from);
    assert.ok(at >= from, scene.words.join(' '));
    from = at;
    assert.ok(scene.words.join(' ').split(' ').length <= 13, scene.words.join(' '));
  }
  assert.equal((full.match(/<h1>/g) ?? []).length, 1);
  assert.ok(full.includes('<h1><span>You could do anything.</span></h1>'));
  assert.ok(full.includes('id="form"'));
});

test('every picture has its own description and is a plain image, whether or not the script runs', () => {
  const images = [...full.matchAll(/<div class="lr-plate"><img [^>]*alt="([^"]+)"/g)].map(match => match[1]);
  assert.equal(images.length, 10);
  assert.equal(new Set(images).size, 10);
  for (const alt of images) assert.ok(alt.length > 40 && alt.length < 260, alt);
  assert.ok(!/<video|lr-on|hidden="?until/.test(full), 'films and the moving layout are added by the script only');
  assert.equal((full.match(/data-webm=/g) ?? []).length, 10);
  assert.ok(/lr-motion" type="button" hidden>/.test(full));
});

test('only pictures and films that exist are embedded', async () => {
  const some = storyPage({names: ['story-the-long-road-02.webp', 'story-the-long-road-02.webm', 'story-the-long-road-kit.webp', 'other.webp']});
  assert.ok(some.includes('story-the-long-road-02.webp') && some.includes('data-webm="../../assets/story-the-long-road-02.webm"'));
  assert.ok(!some.includes('data-mp4') && !some.includes('story-the-long-road-01') && !some.includes('kit.webp'));
  assert.equal((some.match(/role="img" aria-label=/g) ?? []).length, 9);
  assert.deepEqual(pictureFiles([]), {});
  const names = new Set(await readdir(join(root, 'public'))), [page] = storyPages();
  assert.equal(page.path, 'variations/the-long-road/index.html');
  for (const [, file] of page.html.matchAll(/"\.\.\/\.\.\/assets\/([^"]+)"/g)) assert.ok(names.has(file), file);
});

test('the page works from any folder: no address starts at the site root and nothing is inline script', () => {
  for (const [, address] of full.matchAll(/(?:href|src|data-webm|data-mp4)="([^"]*)"/g)) assert.match(address, /^(?:\.\.\/\.\.\/|https:\/\/|#[a-z])/, address);
  assert.ok(!/<script(?![^>]*\bsrc=)/i.test(full));
  assert.ok(!/\son[a-z]+=/i.test(full));
});

test('the three ages are real text that belongs to picture eight', () => {
  const eight = full.slice(full.indexOf('id="scene-8"'), full.indexOf('id="scene-9"'));
  assert.deepEqual([...eight.matchAll(/<p class="lr-age" style="left:\d+(?:\.\d+)?%;top:\d+(?:\.\d+)?%">([^<]+)<\/p>/g)].map(match => match[1]), ['At 40', 'At 60', 'At 80']);
  assert.equal((full.match(/class="lr-age"/g) ?? []).length, 3);
});

test('the finding carries its source and is kept apart from results of Form', () => {
  assert.equal(findings.length, 1);
  const eight = full.slice(full.indexOf('id="scene-8"'), full.indexOf('id="scene-9"'));
  for (const {text: line, source, href} of findings) {
    assert.match(href, /^https:\/\/doi\.org\/10\./);
    assert.ok(eight.includes(`<p>${line}</p><p class="lr-source"><a href="${href}">${source}</a> <span>From supervised studies, not results from form.</span></p>`), href);
  }
  assert.doesNotMatch(text(full), /nursing.home/i);
});

test('the closing picture is number eleven, and picture ten until it exists', () => {
  const closing = html => /<img class="lr-close-picture" src="([^"]+)"/.exec(html)?.[1];
  assert.equal(closing(full), '../../assets/story-the-long-road-10.webp');
  assert.equal(closing(storyPage({names: [...everyName, 'story-the-long-road-11.webp']})), '../../assets/story-the-long-road-11.webp');
});

test('the words stay calm, make no medical claims and say what is real', () => {
  const words = text(full);
  assert.ok(!words.includes('!'));
  for (const claim of [/\bcures?\b/i, /\bheals?\b/i, /\btreats?\b/i, /\binjur/i, /\bposture\b/i, /\balignment\b/i, /pain[- ]free/i, /\bseniors?\b/i, /guarantee/i, /\bthe elderly\b/i, /testimonial/i]) assert.ok(!claim.test(words), String(claim));
  for (const line of ['The people in this story are fictional.', 'The form app is for fitness, not medical care.', 'This is a preview with made-up data', 'Human Base Meshes, Blender Studio', 'CC BY 4.0']) assert.ok(words.includes(line), line);
  assert.ok(full.includes('href="../../privacy/"'));
});

test('the script only follows native scrolling and steps aside when motion is not welcome', async () => {
  const script = await readFile(join(root, 'public/story-the-long-road.mjs'), 'utf8');
  assert.ok(!/preventDefault|['"](?:wheel|touchstart|touchmove|keydown)['"]/.test(script));
  assert.ok(script.includes('prefers-reduced-motion: reduce'));
  assert.ok(!/^\s*(?:import|export)\b/m.test(script), 'loads as a plain blocking script');
  assert.ok(Buffer.byteLength(script) < 24000);
});
