// The room the page opens in: a tall window, a curtain, morning on the floor and weights waiting in it.
// The curtain is drawn at rest here, so it is complete before (or without) any script.
import {curtains} from '../../../public/second-wind-hero.mjs';
import {BASE} from '../../../public/session-model.mjs';
import {phone, screens} from '../../../public/second-wind-app.mjs';

const drape = name => `<g class="sw-drape" data-drape="${name}">${curtains[name].paths(0, 0).map(({d, fill, opacity = 1}) => `<path d="${d}" fill="${fill}" opacity="${opacity}"/>`).join('')}</g>`;
const leaf = (x, y, rx, ry, turn, fill) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${turn} ${x} ${y})" fill="${fill}"/>`;

const scene = `<svg class="sw-window" viewBox="0 0 900 860" role="img" aria-labelledby="sw-scene-title"><title id="sw-scene-title">Illustration of morning sun through a tall arched window with a curtain moving in the breeze. A pair of dumbbells and a eucalyptus plant wait in the light on the floor.</title>
<defs><linearGradient id="sw-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe9e0"/><stop offset=".42" stop-color="#fbeecb"/><stop offset="1" stop-color="#f1c679"/></linearGradient><linearGradient id="sw-beam" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9b4" stop-opacity=".95"/><stop offset="1" stop-color="#ffe9b4" stop-opacity=".25"/></linearGradient><clipPath id="sw-arch"><path d="M340 610V310a180 180 0 0 1 360 0v300z"/></clipPath></defs>
<path class="sw-beam" d="M352 722h352L560 860H96z" fill="url(#sw-beam)"/>
<g clip-path="url(#sw-arch)"><rect x="340" y="120" width="360" height="500" fill="url(#sw-sky)"/>
<g class="sw-sun"><circle cx="560" cy="402" r="150" fill="#f3c768" opacity=".28"/><circle cx="560" cy="402" r="112" fill="#efb954" opacity=".4"/><circle cx="560" cy="402" r="78" fill="#e0a33b"/></g>
<path d="M340 520c60-40 128-44 184-18s112 24 176-14v130H340z" fill="#b3c8ba"/><path d="M340 556c80-30 158-26 214-6s92 16 146-8v80H340z" fill="#86a394"/>
<g stroke="#4c6b5f" stroke-width="3" stroke-linecap="round" fill="none"><path d="M424 566v-46M640 566v-44"/><path d="M424 524c70 13 146 12 216 0" stroke-width="1.6"/></g><g><path d="M456 529l24 3-2 25-22-2z" fill="#fffdf8"/><path d="M492 533h24v18h-23z" fill="#7a4069"/><path d="M530 533h22l1 28h-23z" fill="#fffdf8"/><path d="M568 532l24-2 1 20-24 2z" fill="#e0a33b"/></g>
<path d="M340 586c94-24 210-22 360-4v40H340z" fill="#5f7f73"/></g>
<path d="M340 610V310a180 180 0 0 1 360 0v300z" fill="none" stroke="#fffdf8" stroke-width="16"/><path d="M520 134v476M340 372h360" stroke="#fffdf8" stroke-width="9"/>
<path d="M318 614h404" stroke="#fffdf8" stroke-width="22" stroke-linecap="round"/><path d="M322 629h396" stroke="#dcc7a5" stroke-width="4" stroke-linecap="round" opacity=".7"/>
<g class="sw-plant" data-sway="4"><g stroke="#3f6256" stroke-width="5" fill="none" stroke-linecap="round"><path d="M800 660c-4-104 6-196 44-280"/><path d="M801 600c-28-26-46-60-52-100"/><path d="M808 520c22-18 46-28 74-28"/><path d="M804 462c-14-24-20-50-18-76"/></g>
${[[846,372,20,27,22,'#5f7f73'],[816,420,19,26,-40,'#7f9a8c'],[868,440,19,26,50,'#5f7f73'],[748,492,20,26,-26,'#5f7f73'],[884,488,18,25,74,'#3f6256'],[770,556,19,25,-54,'#7f9a8c'],[786,384,18,25,-10,'#3f6256'],[806,512,18,25,30,'#86a394'],[836,540,18,25,58,'#5f7f73'],[780,606,17,23,-60,'#3f6256']].map(item => leaf(...item)).join('')}</g>
<ellipse cx="800" cy="776" rx="62" ry="9" fill="#3f1c36" opacity=".16"/><path d="M758 662h84l-12 100a14 14 0 0 1-14 12h-32a14 14 0 0 1-14-12z" fill="#5b2a4e"/><path d="M752 662h96" stroke="#3f1c36" stroke-width="11" stroke-linecap="round"/>
<path d="M286 96h470" stroke="#7a4069" stroke-width="7" stroke-linecap="round"/><circle cx="282" cy="96" r="9" fill="#e0a33b"/><circle cx="760" cy="96" r="9" fill="#e0a33b"/>
${drape('left')}${drape('right')}
<g transform="translate(118 0)"><ellipse cx="404" cy="816" rx="124" ry="9" fill="#3f1c36" opacity=".16"/><rect x="338" y="770" width="132" height="14" rx="7" fill="#3f1c36"/><rect x="312" y="740" width="36" height="74" rx="13" fill="#5b2a4e"/><rect x="460" y="740" width="36" height="74" rx="13" fill="#5b2a4e"/><rect x="290" y="752" width="24" height="50" rx="10" fill="#7a4069"/><rect x="494" y="752" width="24" height="50" rx="10" fill="#7a4069"/></g>
</svg>`;

// The underline of "second wind." runs on past the full stop and becomes the breeze that lifts the curtain.
const swash = '<svg class="sw-swash" viewBox="0 0 900 150" aria-hidden="true" focusable="false"><path class="sw-swash-under" pathLength="1" d="M5 44C72 34 150 31 236 33.5S356 38 395 42"/><path class="sw-swash-run" pathLength="1" d="M300 39c96 3 170 30 262 24s150-60 204-44c40 12 30 62-8 60s-32-52 12-66 96-8 128 2"/><path class="sw-swash-run sw-swash-low" pathLength="1" d="M60 58c128-10 236-4 330 6s190 36 300 34 130-12 170-14"/></svg>';

// The 20-minute plan is the real screen. The 35-minute one lies on top for a moment and blows away.
const app = `<div class="sw-hero-app">${phone(screens.plan({...BASE, minutes: 20}) + `<div class="sw-hero-before" aria-hidden="true">${screens.plan(BASE)}</div>`, {label: 'The Plan screen of the app after the change: a 20-minute session with three lifts kept and the carry moved to Friday'})}</div>`;

export const hero = () => `<section class="sw-hero" aria-labelledby="sw-title">
      <div class="sw-floor" aria-hidden="true"></div>
      <div class="sw-hero-copy v-container">
        <p class="sw-kicker">Form, for coming back to strength</p>
        <h1 id="sw-title">Strength has&nbsp;a <em>second wind.${swash}</em></h1>
        <p class="sw-lede">Maybe you lifted years ago. Maybe you always meant to start. Form is being built to meet you where you are today, and to tell you why whenever the plan changes.</p>
        <div class="sw-actions"><a class="v-button" href="#adapt">Watch a plan adapt</a><a class="sw-link" href="/variations/second-wind/how-it-works/">How Form works</a></div>
        <p class="sw-fine">In development. Everything on this page is a fictional example.</p>
      </div>
      <figure class="sw-hero-art">${scene}${app}<figcaption class="sw-slip" data-slip><span class="sw-note-time">Wednesday, 7:10</span><span class="sw-note-text">“I only have twenty minutes.”</span><span class="sw-note-answer">Three lifts kept. Carry moved to Friday.</span></figcaption></figure>
    </section>`;
