import {escapeHtml as e} from './shell.mjs';
import {scenes} from '../public/story-in-the-body-scenes.mjs';

// This page is served from the site root or from a subfolder, so every address is relative.
const A = '../../assets/';
const words = (scene, index) => {
  const tag = index ? 'h2' : 'h1';
  return `<${tag} class="say">${e(scene.say[0])} <em>${e(scene.say[1])}</em></${tag}>`;
};
const sceneSection = (scene, index) => `<section class="scene scene-${scene.id}" id="${scene.id}" data-scene="${scene.id}"><div class="view"><div class="world" role="img" aria-label="${e(scene.alt)}"></div><div class="words">${words(scene, index)}</div></div></section>`;

export function inTheBodyPages() {
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="description" content="Three people, the things they love, and getting them back. A short story from form, told in pictures."><meta name="theme-color" content="#fcfbf7"><title>Where it lives in the body · form</title><link rel="stylesheet" href="${A}story-in-the-body.css"></head><body><a class="skip" href="#form">Skip the story</a><header class="top"><a class="mark" href="#young" aria-label="form, back to the start">form</a></header><main><div class="story">${scenes.map(sceneSection).join('')}</div><section class="form" id="form"><h2>Get back to <em>what you love.</em></h2><p>form plans a short session around your day, and shows you each move.</p><a class="go" href="../../app/">See today’s session</a></section></main><footer class="foot"><span class="mark">form</span><p>The three people in this story are fictional. form is a fitness app, not medical care.</p></footer></body></html>`;
  return [{path: 'variations/in-the-body/index.html', html}];
}
