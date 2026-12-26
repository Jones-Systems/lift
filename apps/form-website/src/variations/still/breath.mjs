/** The first screen with its breath pacer, and the closing scene. One flower of light: it opens at dawn and floats at dusk. */
import {kit} from '../../variation-kit.mjs';

const five = [1, 2, 3, 4, 5];
const stop = (at, colour, alpha = 1) => `<stop offset="${at}" style="stop-color:${colour};stop-opacity:${alpha}"/>`;
const light = '#fffdf4';

// One petal, five tints: deep at the heart, pale at the tip. Defined once in the hero and reused at dusk.
const tints = [['var(--st-sage)', '#6fa583'], ['var(--st-water)', '#6aaab8'], ['var(--st-gold)', '#e8a93f'], ['var(--st-apricot)', '#ea8a57'], ['var(--st-rose)', '#d47f7b']];
const petalArt = `<svg class="st-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
        <path id="st-petal-edge" d="M140 300C92 268 14 218 10 136 8 74 72 26 124 8c11-4 22-4 33 0 53 20 115 66 113 130-3 80-82 130-130 162Z"/>
        <linearGradient id="st-side" x1="0" y1=".3" x2="1" y2=".7">${stop(0, light, .66)}${stop(.46, light, 0)}${stop(1, light, .12)}</linearGradient>
        <linearGradient id="st-vein" x1="0" y1="300" x2="0" y2="0" gradientUnits="userSpaceOnUse">${stop(.36, light, .7)}${stop(.8, light, 0)}</linearGradient>
        ${tints.map(([tint, heart], index) => `<radialGradient id="st-tint-${index + 1}" cx="140" cy="300" r="300" gradientUnits="userSpaceOnUse">${stop(.34, heart, .86)}${stop(.62, tint, .84)}${stop(.86, tint, .6)}${stop(1, light, .66)}</radialGradient>`).join('')}
      </defs></svg>`;
const petal = i => `<svg class="st-petal" style="--i:${i}" viewBox="0 0 280 300" focusable="false"><use href="#st-petal-edge" fill="url(#st-tint-${i})"/><use href="#st-petal-edge" fill="url(#st-side)" stroke="${light}" stroke-opacity=".9" stroke-width="1.5"/><path d="M140 300C126 214 122 130 130 56M140 300C104 236 72 172 66 110M140 300C176 238 206 176 212 116M140 300C146 220 156 136 172 66" fill="none" stroke="url(#st-vein)" stroke-width="1.2"/></svg>`;
const petals = five.map(petal).join('');

/** The petals to come, as faint outlines. They promise the whole flower before the first breath, and without a script. */
const promise = `<svg class="st-promise" viewBox="-300 -300 600 600" focusable="false">${five.map(i => `<use href="#st-petal-edge" fill="url(#st-tint-${i})" transform="rotate(${(i - 1) * 72}) translate(-140 -300)"/>`).join('')}</svg>`;

/** Today's example session, small on the water: one pearl a part, as large as its minutes. The full one is the next section. */
const today = kit.session();
const todayLine = `<div class="st-today"><p id="st-today-title">${today.day}: <span>${today.title.toLowerCase()}, ${today.minutes} min</span></p><ol aria-labelledby="st-today-title">${today.blocks.map((block, index) => `<li data-part="${block.id}" style="--i:${index};--m:${block.minutes}"><b aria-hidden="true">${block.minutes}</b><i aria-hidden="true"></i><span class="st-sr">${block.name}, ${block.minutes} minutes</span></li>`).join('')}</ol><p class="st-fine">A fictional example. Change it just below.</p></div>`;

export const hero = () => `<section class="st-hero" data-breath data-phase="rest" aria-labelledby="st-title">
      ${petalArt}
      <div class="st-dawn" aria-hidden="true"><i class="st-dawn-warm"></i>
        <svg class="st-hills" viewBox="0 0 1440 260" preserveAspectRatio="none" focusable="false"><defs>
          <linearGradient id="st-hill-1" x1="0" y1="0" x2="0" y2="260" gradientUnits="userSpaceOnUse">${stop(.1, '#a9cbcb', .9)}${stop(.95, '#f3e9da', 0)}</linearGradient>
          <linearGradient id="st-hill-2" x1="0" y1="60" x2="0" y2="260" gradientUnits="userSpaceOnUse">${stop(0, '#8fbab3', .85)}${stop(1, '#f0e8da', .1)}</linearGradient></defs>
          <path d="M-40 104C60 44 150 18 250 48c90 28 150 92 270 122 90 22 180 30 270 14 110-20 190-96 320-128 120-28 240 10 370 60v144H-40Z" fill="url(#st-hill-1)"/>
          <path d="M-40 168c90-40 190-44 290-14 100 32 170 66 290 78 140 12 260 8 400-22 130-28 250-92 390-86 60 4 110 20 150 34v102H-40Z" fill="url(#st-hill-2)"/></svg>
        <div class="st-water"><i></i><i></i></div>
      </div>
      <div class="st-stage">
        <p class="st-kicker st-hero-kicker">Form is a strength and movement app. Its breath pacer works right here.</p>
        <h1 id="st-title"><span>Be still.</span> <em>Then move.</em></h1>
        <div class="st-flower" data-flower aria-hidden="true"><i class="st-halo"></i>${promise}<div class="st-petals">${petals}</div><i class="st-ring"></i><i class="st-pearl"><i></i></i>${five.map(i => `<i class="st-mote" style="--i:${i};--tint:${tints[i - 1][0]}"></i>`).join('')}</div>
        <div class="st-say"><p class="st-say-phase" data-breath-phase role="status" aria-live="polite">In for four. Out for six.</p><span class="st-say-number" data-breath-number aria-hidden="true"></span><p class="st-say-count" data-breath-count></p></div>
        <div class="st-act"><button type="button" class="v-button st-begin" data-breath-toggle aria-pressed="false">Begin five slow breaths</button><p class="st-fine">A simple pacing aid, not breathing instruction.<span class="st-reduced-note"> With reduced motion on, the words and petals change and the light stays still.</span></p></div>
        <div class="st-lede st-lede-still"><p><span>Some days ask for strength.</span> <span>Some ask for something slower.</span></p>${todayLine}</div>
        <div class="st-lede st-lede-move"><p>Form is being built to hear the difference, and to change the session without losing the week.</p><a class="st-link" href="#today">See today’s session change</a></div>
      </div>
    </section>`;

const ridge = (id, top, foot) => `<linearGradient id="st-ridge-${id}" x1="0" y1="0" x2="0" y2="1">${stop(0, top)}${stop(1, foot)}</linearGradient>`;

export const closing = () => `<section class="st-closing" aria-labelledby="st-closing-title">
      <div class="st-dusk" aria-hidden="true">
        <svg class="st-dusk-far" viewBox="0 0 1440 160" preserveAspectRatio="none" focusable="false"><path d="M0 96C120 40 230 26 360 58c130 32 220 74 360 84 160 12 280-24 400-66 110-38 210-36 320-4v88H0Z" fill="#5d6f6d" fill-opacity=".55"/><path d="M0 132c150-40 300-34 430-8 120 24 250 34 400 28 210-8 330-58 610-44v52H0Z" fill="#3e5553" fill-opacity=".7"/></svg>
        <div class="st-dusk-water"></div>
        <svg class="st-dusk-ridges" viewBox="0 0 1440 300" preserveAspectRatio="none" focusable="false"><defs>${ridge(1, '#d3e2de', '#c3d8d4')}${ridge(2, '#a9c6c3', '#8fb2b0')}${ridge(3, '#6b9190', '#4b706d')}${ridge(4, '#2f524d', '#1d3530')}</defs>
          <path d="M0 74C170 20 330 14 520 60c190 46 330 60 500 26 150-30 290-60 420-34V262H0Z" fill="url(#st-ridge-1)"/>
          <path d="M0 150C130 160 250 128 400 92c140-34 270-22 420 20 190 54 360 62 620-28V262H0Z" fill="url(#st-ridge-2)"/>
          <path d="M0 142c190-34 330 6 500 44 180 40 330 30 480-10 170-46 300-58 460-14V262H0Z" fill="url(#st-ridge-3)"/>
          <path d="M0 236c220-56 420-46 640-22 280 30 520 24 800-32V300H0Z" fill="url(#st-ridge-4)"/></svg>
      </div>
      <div class="st-closing-words v-container"><h2 id="st-closing-title">Take a breath. <em>Look around.</em></h2><p>No account is needed. Real memberships are not open yet.</p><a class="v-button st-closing-go" href="#today">Try today’s session</a></div>
      <div class="st-lotus" data-lotus>
        <div class="st-lotus-mirror" aria-hidden="true"><div class="st-lotus-flip"><div class="st-petals">${petals}</div><i class="st-pearl"></i></div></div>
        <div class="st-lotus-bloom" aria-hidden="true"><i class="st-halo"></i><div class="st-petals">${petals}</div><i class="st-ring"></i><i class="st-pearl"><i></i></i></div>
        <p class="st-lotus-say" data-once-say role="status" aria-live="polite"></p>
        <button type="button" class="st-once" data-once hidden>One more breath</button>
      </div>
    </section>`;
