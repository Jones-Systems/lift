// What the three hero demonstration pages share: the document, the header, the ending and the controls.
// Every address is relative, so the pages also work from a subfolder or inside a frame.
import {escapeHtml as e} from '../shell.mjs';
import {phone as drawn} from '../../public/hf-screens.mjs';

export const demos = [
  {id: 'hero-one-phone', name: 'One phone, many moments', file: 'hf-one-phone', look: 'stone'},
  {id: 'hero-one-day', name: 'One day with form', file: 'hf-one-day', look: 'ink'},
  {id: 'hero-out-of-the-screen', name: 'Out of the screen', file: 'hf-out-of-the-screen', look: 'clay'},
];
const icons = {
  pause: '<path d="M8 6v12M16 6v12"/>', play: '<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>', again: '<path d="M18 8.5A7 7 0 1 0 19 13M18.5 4.5v4.3h-4.3"/>', back: '<path d="M4 9V4h5M20 15v5h-5M4.5 4.5 10 10M19.5 19.5 14 14"/>',
};
export const icon = name => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</g></svg>`;
/** Pause and replay. The words of the first button change with what it does; without a script there is nothing to control. */
export const controls = (say = '') => `<div class="hf-controls" data-controls hidden><button type="button" data-ctl="toggle"><span class="hf-when-playing">${icon('pause')}Pause</span><span class="hf-when-paused">${icon('play')}Play</span></button><button type="button" data-ctl="replay">${icon('again')}Replay</button>${say ? `<p data-say>${say}</p>` : ''}</div>`;
/** The phone as the page is served: a picture, until the script makes it work. */
export const phone = state => drawn(state).replace(' data-app>', ' data-app inert>');
export {e};

/* The still pictures of the person come last in the page, so the words and the phone never wait for them. */
export function heroPage(id, {title, description, tone = '#eef3ef', body, ending}) {
  const demo = demos.find(x => x.id === id), assets = '../../assets/';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="${tone}"><meta name="description" content="${e(description)}"><title>${e(title)} · form</title>
<link rel="preload" href="${assets}Bricolage700.ttf" as="font" type="font/ttf" crossorigin><link rel="stylesheet" href="${assets}hf-app.css"><link rel="stylesheet" href="${assets}hf-page.css"><link rel="stylesheet" href="${assets}${demo.file}.css"><script type="module" src="${assets}${demo.file}.mjs"></script></head>
<body class="${demo.file}"><a class="hf-skip" href="#main">Skip to the demonstrations</a>
<header class="hf-top"><a class="hf-word" href="./" aria-label="form, home">form</a><nav aria-label="Page">${ending ? '<a href="#more">About form</a>' : ''}</nav></header>
<main id="main">${body}</main>
<footer class="hf-end" id="more">${ending}<p class="hf-small">form is in development. The phone shows a made-up example: nobody’s real plan, weights or weeks. Nothing you tap or write is saved or sent. It is not medical advice.</p><p class="hf-small hf-credit">The muscle areas are adapted from BodyParts3D, © The Database Center for Life Science, CC BY 4.0.</p></footer>
<link rel="stylesheet" href="${assets}hf-figure-stills-${demo.look}.css"></body></html>`;
}
