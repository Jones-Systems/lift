import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {buildSite, root} from '../build.mjs';
import {art} from '../src/story-go-on-without-me-art.mjs';
import {goOnWithoutMePages} from '../src/story-go-on-without-me.mjs';
import {PHRASES, START, changeWords, say, sessionView, toSession, whyLine} from '../public/story-go-on-without-me.mjs';

const [record] = goOnWithoutMePages();
const html = record.html;
const visible = html.replace(/<!DOCTYPE[^>]*>/i, '').replace(/<head>[\s\S]*?<\/head>/, '').replace(/<[^>]*>/g, ' ');
const local = reference => reference && !/^(?:https:|#)/.test(reference);

test('the story page builds with every file it asks for, from any folder', async () => {
  const fixture = await mkdtemp(join(tmpdir(), 'form-story-'));
  try {
    const receipt = await buildSite({output: join(fixture, 'site')});
    assert.equal(await readFile(join(receipt.output, record.path), 'utf8'), html);
    const references = [...html.matchAll(/(?:href|src)="([^"]*)"/g)].map(match => match[1]).filter(local);
    assert.ok(references.length > 30);
    for (const reference of references) {
      assert.ok(reference.startsWith('../../'), `${reference} must be relative`);
      const path = reference.slice(6);
      assert.ok(Object.hasOwn(receipt.files, path.endsWith('/') ? `${path}index.html` : path), `missing ${reference}`);
    }
  } finally { await rm(fixture, {recursive: true, force: true}); }
  const css = await readFile(join(root, 'public/story-go-on-without-me.css'), 'utf8');
  assert.ok(!/url\(['"]?\//.test(css), 'styles must use relative links');
});

test('the page has no inline script and no exclamation marks', () => {
  assert.ok(!/<script(?![^>]*\bsrc=)/i.test(html));
  assert.ok(!/\son[a-z]+="/i.test(html));
  assert.ok(!visible.includes('!'), visible.match(/.{0,40}!.{0,10}/)?.[0]);
  for (const [, words] of html.matchAll(/(?:alt|aria-label)="([^"]*)"/g)) assert.ok(!words.includes('!'), words);
});

test('every scene can be linked to, is described and is named once', () => {
  const ids = [...html.matchAll(/\sid="([^"]*)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'ids must be unique');
  const scenes = ['young', 'full', 'life', 'slower', 'notyet', 'putaway', 'turn', 'told', 'plan', 'back'];
  for (const id of [...scenes, 'form', 'full-3', 'life-2', 'turn-2', 'told-2', 'told-3', 'told-4', 'plan-2', 'plan-3', 'back-3', 'back-4']) assert.ok(ids.includes(id), id);
  assert.deepEqual([...html.matchAll(/data-scene="([^"]*)"/g)].map(match => match[1]), scenes);
  for (const id of scenes) assert.ok(html.includes(`aria-labelledby="${id}-title"`) && ids.includes(`${id}-title`), id);
  assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1);
});

/** Width and height from a WebP header: extended, lossless or simple. */
function webpSize(bytes) {
  const kind = bytes.toString('latin1', 12, 16);
  assert.equal(bytes.toString('latin1', 0, 4) + bytes.toString('latin1', 8, 12), 'RIFFWEBP');
  if (kind === 'VP8X') return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1];
  if (kind === 'VP8L') { const bits = bytes.readUInt32LE(21); return [(bits & 0x3fff) + 1, (bits >>> 14 & 0x3fff) + 1]; }
  assert.equal(kind, 'VP8 ');
  return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
}

test('every picture exists, matches its measurements and has alternative text', async () => {
  for (const [id, picture] of Object.entries(art)) {
    assert.match(picture.file, /^gowm-[a-z0-9-]+\.webp$/, id);
    assert.ok(picture.alt.length > 10, id);
    for (const key of ['w', 'h', 'foot']) assert.ok(picture[key] > 0, `${id} ${key}`);
    assert.deepEqual(webpSize(await readFile(join(root, 'public', picture.file))), [picture.w * (picture.frames ?? 1), picture.h], `${picture.file} does not match its measurements`);
    assert.ok(html.includes(`assets/${picture.file}"`), `${id} is not used`);
  }
  for (const [tag] of html.matchAll(/<img [^>]*>/g)) for (const key of ['alt=', 'width=', 'height=', 'decoding="async"']) assert.ok(tag.includes(key), tag);
});

test('the page shows a still of every strip, so nobody waits for the movement', async () => {
  const shown = [...html.matchAll(/<img src="[^"]*assets\/([^"]*)"/g)].map(match => match[1]);
  const strips = Object.values(art).filter(picture => picture.frames > 1);
  assert.ok(strips.length > 5);
  for (const {file, w, h, scrub} of strips) {
    const still = file.replace('.webp', '-still.webp'), start = file.replace('.webp', '-start.webp');
    assert.ok(!shown.includes(file), `${file} must not load with the page`);
    assert.ok(shown.includes(still), `${still} is not used`);
    for (const cut of scrub ? [still, start] : [still]) assert.deepEqual(webpSize(await readFile(join(root, 'public', cut))), [w, h], `${cut} is not one frame of its strip`);
    if (scrub) assert.ok(html.includes(`data-first="../../assets/${start}"`), `${start} is not used`);
  }
});

test('findings link to their sources and are not presented as results from the app', () => {
  for (const doi of ['10.1016/j.arr.2010.03.004', '10.1056/NEJM199406233302501']) assert.ok(html.includes(`href="https://doi.org/${doi}"`), doi);
  assert.ok(visible.includes('not form results'));
  assert.ok(visible.includes('not medical care'));
});

test('the example starts finished and each phrase changes the session in words', () => {
  assert.ok(html.includes(sessionView(START)));
  assert.equal((html.match(/data-phrase="/g) ?? []).length, PHRASES.length);
  assert.ok(html.includes('role="status"') && html.includes('data-undo hidden'));
  const marks = said => Object.fromEntries(toSession(said).blocks.map(block => [block.id, changeWords(block, said.easy)]));
  assert.ok(Object.values(marks(START)).every(words => words === ''));
  const short = say(START, 'short');
  assert.equal(toSession(short).minutes, 20);
  assert.equal(marks(short).squat, 'shortened');
  assert.equal(marks(short).carry, 'moved to another day');
  assert.equal(marks(say(short, 'gym')).squat, 'swapped, shortened');
  assert.equal(toSession(say(short, 'long')).minutes, 50);
  assert.equal(marks(say(START, 'none')).push, 'swapped');
  assert.equal(toSession(say(START, 'easy')).title, 'Mobility and breath');
  // An easy day takes back what contradicts it, and the other way round. Undo returns to what was said before.
  const before = say(say(START, 'long'), 'none');
  assert.deepEqual(say(before, 'easy'), {time: null, kit: null, easy: true});
  assert.deepEqual(before, {time: 50, kit: 'bodyweight', easy: false});
  assert.deepEqual(say(say(START, 'short'), 'easy'), {time: 20, kit: null, easy: true});
  for (const id of ['long', 'gym', 'none']) assert.equal(say(say(START, 'easy'), id).easy, false, id);
  for (const phrase of PHRASES) {
    assert.deepEqual(say(say(START, phrase.id), phrase.id), START, 'saying it again takes it back');
    assert.ok(whyLine(say(START, phrase.id), phrase.part).length > 20);
  }
  assert.throws(() => say(START, 'fly'), RangeError);
});
