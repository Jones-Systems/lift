// Out of the window and onto the grass: today's session hangs on a washing line, one piece of cloth
// for each part, as long as its minutes. The cloth is drawn at rest here, so it is complete without a script.
import {kit} from '../../variation-kit.mjs';
import {BASE, buildSession, views} from '../../../public/session-model.mjs';
import {place, styles, cloths, sheet, rope, stripesOf, lengthOf, nameOf, noteOf, toldOf} from '../../../public/second-wind-line.mjs';

const session = buildSession(BASE), plan = place(session);
const hidden = 'aria-hidden="true" focusable="false"';

const piece = block => {
  const {base, fold, band, light} = cloths[block.id], length = lengthOf(block);
  const drawn = sheet({width: 150, height: length * 33, phase: [...block.id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 6, stripes: stripesOf(block)});
  return `<li class="sw-l-cloth${light ? ' is-light' : ''}" data-id="${block.id}" data-change="${block.change}" style="${styles.piece(plan.pieces.get(block.id), length)}"><span class="sw-l-told">${toldOf(block)}</span><span class="sw-l-min" aria-hidden="true"><b class="sw-l-count">${block.minutes}</b> min <small class="sw-l-was">${noteOf(block)}</small></span><span class="sw-l-hang"><span class="sw-l-sheet"><svg viewBox="0 0 150 ${length * 33}" preserveAspectRatio="none" ${hidden}><path data-part="was" d=""/><path data-part="mark" d=""/><path data-part="shade" d="${drawn.shade}"/><path data-part="body" d="${drawn.body}" fill="${base}"/><path data-part="folds" d="${drawn.folds}" fill="${fold}"/><path data-part="bands" d="${drawn.bands}" fill="${band}"/></svg></span><span class="sw-l-words"><strong class="sw-l-name">${nameOf(block)}</strong> <span class="sw-l-detail">${block.detail}</span></span></span><span class="sw-l-pegs" aria-hidden="true"><i></i><i></i></span></li>`;
};
const ropes = [0, 1, 2, 3].map(index => `<span class="sw-l-rope" style="${styles.rope(plan, index)}"><svg viewBox="0 0 100 40" preserveAspectRatio="none" ${hidden}><path d="${rope({sag: 28})}"/></svg></span>`).join('');
const posts = [0, 1, 2].map(index => `<span class="sw-l-post" style="${styles.post(plan, index)}">${index === 1 ? '<span class="sw-l-board sw-l-board-friday">Friday</span>' : ''}</span>`).join('');

const basket = `<svg class="sw-l-basket" viewBox="0 0 170 120" ${hidden}><ellipse cx="86" cy="112" rx="80" ry="8" fill="#3f1c36" opacity=".16"/><path d="M26 46V30c0-5 3-8 8-8h100c5 0 8 3 8 8v16z" fill="#f1e2eb"/><path d="M34 24V14c0-5 3-8 8-8h84c5 0 8 3 8 8v10z" fill="#fffdf8"/><path d="M44 15h70M36 35h84" stroke="#d9c3d0" stroke-width="2.4" stroke-linecap="round"/><path d="M18 44h134l-13 56a14 14 0 0 1-14 11H45a14 14 0 0 1-14-11z" fill="#c98f45"/><path d="M23 64h124l-3 12H26zM29 88h112l-3 11H32z" fill="#b57f3f"/><path d="M12 44h146" stroke="#d8a662" stroke-width="13" stroke-linecap="round"/></svg>`;

const tuft = (x, y, size, fill = '#3f6256') => `<path d="M${x} ${y}c-2-${size * .5}-${size * .3}-${size * .8}-${size * .55}-${size} ${size * .1} ${size * .3} ${size * .2} ${size * .6} ${size * .3} ${size}zM${x} ${y}c0-${size * .6} ${size * .02}-${size} ${size * .1}-${size * 1.3} ${size * .12} ${size * .4} ${size * .16} ${size * .8} ${size * .12} ${size * 1.3}zM${x + size * .2} ${y}c${size * .1}-${size * .5} ${size * .3}-${size * .8} ${size * .6}-${size} -${size * .1} ${size * .3} -${size * .2} ${size * .7} -${size * .3} ${size}z" fill="${fill}"/>`;
const swaying = (sway, x, y, art) => `<g data-sway="${sway}" style="transform-origin:${x}px ${y}px">${art}</g>`;

const cloud = (name, d) => `<svg class="sw-l-cloud ${name}" viewBox="0 0 220 70" ${hidden}><path d="${d}" fill="#fffdf8"/></svg>`;
const sun = `<svg class="sw-l-noon" viewBox="0 0 400 400" ${hidden}><circle cx="200" cy="200" r="200" fill="#f3c768" opacity=".2"/><circle cx="200" cy="200" r="150" fill="#efb954" opacity=".32"/><circle cx="200" cy="200" r="104" fill="#e8b04a"/></svg>`;
// The house on the hill is the one the page opens in, seen from outside.
const house = `<svg class="sw-l-house" viewBox="1130 80 180 136" ${hidden}><path d="M1154 214v-62l66-30 66 30v62z" fill="#fbf1e0"/><path d="M1140 158l80-38 80 38-4 8-76-35-76 35z" fill="#5b2a4e"/><path d="M1250 126v-20h13v26z" fill="#5b2a4e"/><path d="M1212 214v-34a14 14 0 0 1 28 0v34z" fill="#3f6256"/><path d="M1172 178h22v20h-22zM1254 178h18v20h-18z" fill="#e8b04a"/></svg>`;
const trees = '<g fill="#5f7f73"><path d="M1318 222c-20-8-30-32-26-60 4-26 16-44 28-44s24 18 27 44c3 28-8 52-29 60z"/><path d="M1364 226c-14-6-22-24-19-44 3-18 12-30 20-30s17 12 20 30c2 20-6 38-21 44z" fill="#7f9a8c"/><path d="M150 236c-22-8-34-36-29-68 4-30 18-48 31-48s26 18 30 48c4 32-9 60-32 68z"/><path d="M96 246c-15-6-24-26-21-48 3-20 13-34 23-34s19 14 21 34c3 22-6 42-23 48z" fill="#7f9a8c"/></g><path d="M1319 240v-84M1364 240v-60M151 254v-94M97 262v-64" stroke="#3f6256" stroke-width="4" stroke-linecap="round"/>';
const hills = `<svg class="sw-l-hills" viewBox="0 0 1600 420" preserveAspectRatio="xMidYMax slice" ${hidden}><path d="M0 214c170-84 330-96 520-40s330 40 500-10 390-60 580 34v222H0z" fill="#c4d5ca"/>${trees}<path d="M0 262c210-62 420-58 640-16s420 40 610-12 260-30 350-10v196H0z" fill="#a3bcae"/><path d="M0 330c250-56 460-34 700-8s560 18 900-34v132H0z" fill="#86a394"/><g fill="#97b1a3"><ellipse cx="420" cy="352" rx="190" ry="7"/><ellipse cx="860" cy="362" rx="240" ry="7"/><ellipse cx="1300" cy="346" rx="150" ry="6"/></g></svg>`;
// Clouds roll up over the edge of the floor above, so the room gives way to open sky.
const cloudbank = `<svg class="sw-l-cloudbank" viewBox="0 0 1600 70" preserveAspectRatio="none" ${hidden}><path d="M0 38C220 6 430 2 700 22s560 34 900-10v62H0z" fill="#fffaf0"/><path d="M0 56C240 26 480 24 760 40s540 24 840-14v50H0z" fill="#dfe9e0"/></svg>`;
const verge = `<svg class="sw-l-verge" viewBox="0 0 1600 120" preserveAspectRatio="xMidYMax slice" ${hidden}><path d="M0 62C180 18 380 14 620 46s470 34 660 2 250-20 320-6V119H0z" fill="#5f7f73"/><path d="M0 92C220 50 430 52 690 78s520 26 910-26V150H0z" fill="var(--sw-grass)"/>
${swaying(7, 470, 74, tuft(470, 80, 24, '#4c6b5f'))}${swaying(9, 610, 76, tuft(610, 78, 24, '#4c6b5f'))}${swaying(7, 1430, 66, tuft(1430, 80, 26, '#4c6b5f') + tuft(1400, 82, 18, '#4c6b5f'))}
${swaying(6, 330, 78, tuft(330, 84, 22, '#5f7f73'))}${swaying(8, 362, 78, tuft(362, 84, 18, '#5f7f73'))}${swaying(6, 1010, 86, tuft(1010, 84, 20, '#5f7f73'))}${swaying(8, 1042, 88, tuft(1042, 84, 18, '#5f7f73'))}${swaying(6, 1296, 74, tuft(1296, 84, 22, '#5f7f73'))}</svg>`;
const path = `<svg class="sw-l-path" viewBox="0 0 1600 90" preserveAspectRatio="none" ${hidden}><path d="M0 52c190 44 420 40 660 10S1180 4 1600 44v48H0z" fill="var(--sw-cream)"/></svg>`;
const edge = `<svg class="sw-l-edge" viewBox="0 0 220 90" ${hidden}>${swaying(7, 40, 84, tuft(40, 84, 34, '#5f7f73'))}${swaying(6, 90, 84, tuft(90, 84, 26, '#5f7f73'))}${swaying(8, 124, 84, tuft(124, 84, 20, '#5f7f73'))}${swaying(7, 164, 84, tuft(164, 84, 24, '#5f7f73'))}${swaying(6, 196, 86, tuft(196, 86, 24, '#5f7f73'))}</svg>`;
const knoll = `<svg class="sw-l-knoll" viewBox="0 0 1600 300" preserveAspectRatio="none" ${hidden}><path d="M0 210C300 120 620 130 900 180s480 10 700-90v210H0z" fill="#486b5e"/></svg>`;
const breath = `<svg class="sw-l-breath" viewBox="0 0 1600 420" preserveAspectRatio="xMidYMid slice" ${hidden}><path pathLength="1" d="M-20 236c180-50 340-40 520 6s300 50 452-14 172-150 96-160-96 92 24 112 300-46 548-40"/><path pathLength="1" d="M-20 320c220 26 420-10 640-24s420 40 620 18 260-54 380-50"/><path pathLength="1" d="M-20 130c200-40 420-20 600 4s240 10 330-20 90-86 40-88-40 64 40 74 330-20 630-6"/></svg>`;

const mark = d => `<svg class="sw-l-mark" viewBox="0 0 48 40" ${hidden}><path pathLength="1" d="${d}"/></svg>`;
const marks = {
  kept: mark('M5 21c5 3 8 8 11 13C22 21 31 11 44 5'),
  trimmed: '<svg class="sw-l-mark" viewBox="0 0 48 40" aria-hidden="true" focusable="false"><g class="is-less"><path pathLength="1" d="M4 22c8-5 16 4 24-1s10-3 16-2"/></g><g class="is-more"><path pathLength="1" d="M5 21c12-3 24-2 38-1"/><path pathLength="1" d="M24 4c-2 11-1 21 0 32"/></g><g class="is-swap"><path pathLength="1" d="M4 14c12-6 24-6 38-3M34 4c4 2 6 4 9 7-4 2-6 4-9 7"/><path pathLength="1" d="M44 28c-12 5-24 5-38 2M14 22c-4 2-6 5-9 8 4 2 7 3 10 6"/></g></svg>'
};

export const line = () => `<section class="sw-adapt" id="adapt" aria-labelledby="sw-adapt-title" ${kit.scope()}>
      ${cloudbank}
      <div class="sw-l-air v-container">
        <header class="sw-l-air-head"><h2 id="sw-adapt-title" data-arrive>Short on time? <br>Watch the plan change.</h2><p data-arrive>This example session hangs on a washing line. The longer the cloth, the more minutes it takes.</p></header>
        <div class="sw-l-ask">
          <div class="sw-l-ask-first"><div class="sw-l-ask-time">${kit.shortcut()}<p class="sw-l-said" aria-hidden="true">“I only have 20 minutes today”</p></div>${kit.undo({label: 'Undo the last change'})}</div>
          <div class="sw-l-ask-more">${kit.minutes({legend: 'Time today'}).replace(' data-view="minute-options"', '')}${kit.equipment({legend: 'Equipment'})}</div>
        </div>
      </div>
      <div class="sw-l-yard">
        ${sun}${cloud('sw-l-cloud-a', 'M6 44c30-10 62-6 88-12s60-10 82 2 30 6 38 10c-40 8-168 8-208 0zM60 60c30-6 70-4 104 0-30 5-76 5-104 0z')}${cloud('sw-l-cloud-b', 'M10 40c34-8 58-4 84-10s62-6 78 2 26 6 36 8c-46 8-152 8-198 0z')}${hills}${breath}
        <div class="sw-line" style="${styles.line(plan)}">
          ${house}
          <div class="sw-l-rig" aria-hidden="true">${posts}${ropes}</div>
          <p class="sw-l-board sw-l-board-today"><span data-view="day">${session.day}</span> <span class="sw-l-board-total"><strong data-view="total">${session.minutes}</strong> min</span></p>
          ${basket}
          <ol class="sw-l-cloths" role="list" aria-label="The parts of today’s example session">${session.blocks.map(piece).join('')}</ol>
        </div>
      </div>
      <div class="sw-l-grass">
        ${verge}${knoll}
        <div class="sw-l-answer v-container">
          <section class="sw-l-why" data-arrive><h3>Why</h3><ul data-view="why">${views.list(session.why)}</ul></section>
          <section class="sw-l-kept" data-arrive><h3>${marks.kept}<span>Kept</span></h3><ul data-view="kept">${views.list(session.kept)}</ul></section>
          <section class="sw-l-trimmed" data-arrive><h3>${marks.trimmed}<span data-view="trimmed-label">${session.label}</span></h3><ul data-view="trimmed">${views.list(session.trimmed)}</ul></section>
        </div>
        <div class="sw-l-small v-container">
          <div class="sw-l-ribbon"><div class="k-bar" data-view="bar" aria-hidden="true">${views.bar(session)}</div><p data-giveback>The whole 35 minutes</p></div>
          <div class="sw-l-small-words">${kit.status('Today’s example is 35 minutes with dumbbells. Nothing you change is saved.')}<p class="sw-fine">A fictional example with made-up targets. Not exercise instruction or a personal plan.</p></div>
          ${kit.reset({label: 'Back to 35 minutes'})}
        </div>
        ${path}${edge}
      </div>
    </section>`;
