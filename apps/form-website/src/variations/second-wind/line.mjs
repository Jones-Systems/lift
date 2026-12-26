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

const basket = `<svg class="sw-l-basket" viewBox="0 0 170 120" ${hidden}><ellipse cx="86" cy="112" rx="80" ry="8" fill="#3f1c36" opacity=".16"/><path d="M28 44c2-22 18-34 36-30 8-14 34-14 42 0 20-4 34 8 36 30z" fill="#fffdf8"/><path d="M60 44c-2-14 8-26 24-24 12-10 34-2 34 24z" fill="#f1e2eb"/><path d="M96 44c0-12 10-20 22-18 10 2 16 10 16 18z" fill="#dde9e2"/><path d="M18 44h134l-13 56a14 14 0 0 1-14 11H45a14 14 0 0 1-14-11z" fill="#c98f45"/><path d="M23 64h124l-3 12H26zM29 88h112l-3 11H32z" fill="#b57f3f"/><path d="M12 44h146" stroke="#d8a662" stroke-width="13" stroke-linecap="round"/></svg>`;
const bird = `<svg class="sw-l-bird" viewBox="0 0 60 48" ${hidden}><path d="M8 24 0 14l16 3z" fill="#3f6256"/><path d="M10 28C10 12 24 4 36 6c12 2 18 11 17 20-1 11-11 17-22 17C19 43 10 38 10 28z" fill="#5f7f73"/><path d="M26 42c14 3 27-3 27-17-8-3-22 3-27 17z" fill="#e0a33b"/><path class="sw-l-wing" d="M14 24c8-6 18-4 22 4-6 8-18 8-22-4z" fill="#3f6256"/><circle cx="43" cy="17" r="2.6" fill="#2b1e2b"/><path d="m52 18 8 3-8 4z" fill="#8a560c"/></svg>`;

const flower = (x, y, size, fill, lean = 0) => `<path d="M${x} ${y}q${lean} ${size * 1.6} ${lean * .4} ${size * 3.4}" stroke="#2a4b3f" stroke-width="2.4" fill="none" stroke-linecap="round"/><g fill="${fill}">${[0, 72, 144, 216, 288].map(turn => `<circle cx="${Math.round((x + Math.sin(turn * Math.PI / 180) * size * .62) * 10) / 10}" cy="${Math.round((y - Math.cos(turn * Math.PI / 180) * size * .62) * 10) / 10}" r="${size * .46}"/>`).join('')}</g><circle cx="${x}" cy="${y}" r="${size * .36}" fill="${fill === '#e0a33b' ? '#fffdf8' : '#e0a33b'}"/>`;
const tuft = (x, y, size, fill = '#3f6256') => `<path d="M${x} ${y}c-2-${size * .5}-${size * .3}-${size * .8}-${size * .55}-${size} ${size * .1} ${size * .3} ${size * .2} ${size * .6} ${size * .3} ${size}zM${x} ${y}c0-${size * .6} ${size * .02}-${size} ${size * .1}-${size * 1.3} ${size * .12} ${size * .4} ${size * .16} ${size * .8} ${size * .12} ${size * 1.3}zM${x + size * .2} ${y}c${size * .1}-${size * .5} ${size * .3}-${size * .8} ${size * .6}-${size} -${size * .1} ${size * .3} -${size * .2} ${size * .7} -${size * .3} ${size}z" fill="${fill}"/>`;
const swaying = (sway, x, y, art) => `<g data-sway="${sway}" style="transform-origin:${x}px ${y}px">${art}</g>`;

const cloud = (name, d) => `<svg class="sw-l-cloud ${name}" viewBox="0 0 220 70" ${hidden}><path d="${d}" fill="#fffdf8"/></svg>`;
const sun = `<svg class="sw-l-noon" viewBox="0 0 400 400" ${hidden}><circle cx="200" cy="200" r="200" fill="#f3c768" opacity=".2"/><circle cx="200" cy="200" r="150" fill="#efb954" opacity=".32"/><circle cx="200" cy="200" r="104" fill="#e8b04a"/></svg>`;
// The house on the hill is the one the page opens in, seen from outside.
const house = `<svg class="sw-l-house" viewBox="1140 80 160 136" ${hidden}><path d="M1168 214v-74l52-36 52 36v74z" fill="#fffaf0"/><path d="M1220 104l52 36v74h-26v-92z" fill="#f3e5cf"/><path d="M1156 146l64-46 64 46" fill="none" stroke="#7a4069" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><path d="M1204 188v-22a16 16 0 0 1 32 0v22z" fill="#efb954"/><path d="M1220 150v38M1204 170h32" stroke="#fffdf8" stroke-width="3"/><path d="M1200 190h40" stroke="#fffdf8" stroke-width="5" stroke-linecap="round"/><path d="M1254 116v-26h12v34z" fill="#7a4069"/></svg>`;
const trees = '<g fill="#5f7f73"><path d="M1318 222c-20-8-30-32-26-60 4-26 16-44 28-44s24 18 27 44c3 28-8 52-29 60z"/><path d="M1364 226c-14-6-22-24-19-44 3-18 12-30 20-30s17 12 20 30c2 20-6 38-21 44z" fill="#7f9a8c"/><path d="M150 236c-22-8-34-36-29-68 4-30 18-48 31-48s26 18 30 48c4 32-9 60-32 68z"/><path d="M96 246c-15-6-24-26-21-48 3-20 13-34 23-34s19 14 21 34c3 22-6 42-23 48z" fill="#7f9a8c"/></g><path d="M1319 240v-84M1364 240v-60M151 254v-94M97 262v-64" stroke="#3f6256" stroke-width="4" stroke-linecap="round"/>';
const hills = `<svg class="sw-l-hills" viewBox="0 0 1600 420" preserveAspectRatio="xMidYMax slice" ${hidden}><path d="M0 214c170-84 330-96 520-40s330 40 500-10 390-60 580 34v222H0z" fill="#c4d5ca"/>${trees}<path d="M0 262c210-62 420-58 640-16s420 40 610-12 260-30 350-10v196H0z" fill="#a3bcae"/><path d="M0 330c250-56 460-34 700-8s560 18 900-34v132H0z" fill="#86a394"/><g fill="#97b1a3"><ellipse cx="420" cy="352" rx="190" ry="7"/><ellipse cx="860" cy="362" rx="240" ry="7"/><ellipse cx="1300" cy="346" rx="150" ry="6"/></g></svg>`;
// Clouds roll up over the edge of the floor above, so the room gives way to open sky.
const cloudbank = `<svg class="sw-l-cloudbank" viewBox="0 0 1600 70" preserveAspectRatio="xMidYMax slice" ${hidden}><path d="M0 44c40-26 96-26 128-4 44-34 128-30 158 2 50-22 104-18 130 4 60-44 176-38 206 0 44-18 92-14 112 4 52-36 148-32 180-2 46-28 128-26 156 0 60-46 178-42 212-2 50-22 110-18 134 2 48-24 122-24 184-4v26H0z" fill="#fffaf0"/><path d="M0 60c70-20 142-18 190-4 64-24 160-22 206 0 80-18 160-16 206 2 74-28 186-26 236-2 66-20 152-18 200 2 76-28 188-26 238-2 72-20 156-18 200 0 40-12 80-12 124-6v20H0z" fill="#dfe9e0"/></svg>`;
const verge = `<svg class="sw-l-verge" viewBox="0 0 1600 120" preserveAspectRatio="xMidYMax slice" ${hidden}><path d="M0 62C180 18 380 14 620 46s470 34 660 2 250-20 320-6V119H0z" fill="#5f7f73"/><path d="M0 92C220 50 430 52 690 78s520 26 910-26V150H0z" fill="var(--sw-grass)"/>
${swaying(7, 470, 74, tuft(470, 80, 24, '#4c6b5f'))}${swaying(9, 610, 76, tuft(610, 78, 24, '#4c6b5f'))}${swaying(7, 1430, 66, tuft(1430, 80, 26, '#4c6b5f') + tuft(1400, 82, 18, '#4c6b5f'))}
${swaying(6, 330, 78, flower(330, 38, 9, '#fffdf8', 5))}${swaying(8, 362, 78, flower(362, 50, 7, '#e0a33b', 3))}${swaying(6, 1010, 86, flower(1010, 48, 8, '#e0a33b', 4))}${swaying(8, 1042, 88, flower(1042, 60, 7, '#f1e2eb', 3))}${swaying(6, 1296, 74, flower(1296, 34, 9, '#fffdf8', 4))}</svg>`;
const path = `<svg class="sw-l-path" viewBox="0 0 1600 90" preserveAspectRatio="none" ${hidden}><path d="M0 52c190 44 420 40 660 10S1180 4 1600 44v48H0z" fill="var(--sw-cream)"/></svg>`;
const edge = `<svg class="sw-l-edge" viewBox="0 0 220 90" ${hidden}>${swaying(7, 40, 84, tuft(40, 84, 34, '#5f7f73'))}${swaying(6, 90, 84, flower(90, 44, 11, '#fffdf8', 5))}${swaying(8, 124, 84, flower(124, 58, 8, '#e0a33b', 4))}${swaying(7, 164, 84, flower(164, 36, 10, '#f1e2eb', 6))}${swaying(6, 196, 86, tuft(196, 86, 24, '#5f7f73'))}</svg>`;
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
        ${sun}${cloud('sw-l-cloud-a', 'M20 66a24 24 0 0 1 6-47 40 40 0 0 1 72-6 30 30 0 0 1 48 12 22 22 0 0 1 46 12c14 0 20 29 0 29z')}${cloud('sw-l-cloud-b', 'M16 66c-16-4-12-30 8-30a30 30 0 0 1 54-12 38 38 0 0 1 66 8 26 26 0 0 1 48 10c18 2 18 24 0 24z')}${hills}${breath}
        <div class="sw-line" style="${styles.line(plan)}">
          ${house}
          <div class="sw-l-rig" aria-hidden="true">${posts}${ropes}</div>
          <p class="sw-l-board sw-l-board-today"><span data-view="day">${session.day}</span> <span class="sw-l-board-total"><strong data-view="total">${session.minutes}</strong> min</span></p>
          ${basket}
          <ol class="sw-l-cloths" role="list" aria-label="The parts of today’s example session">${session.blocks.map(piece).join('')}</ol>
          ${bird}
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
