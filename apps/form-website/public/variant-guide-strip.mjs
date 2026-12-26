// The folding plan at the top of The Field Guide. The markup functions are pure, so the static page
// and the live page are written by the same hand; `start` adds the folding, the flipping and the pen.
// Everything on it is a fictional example held in memory. Nothing is stored or sent.
import {BASE, EQUIPMENT, MINUTES, barSegments, buildSession} from './session-model.mjs';
import {figure, playFigure} from './variant-guide-figures.mjs';
import {calm} from './variant-guide-pen.mjs';

const FULL = 50, LEAST = 4.8;
/** The three main lifts. Other equipment changes the exercise, never the kind of movement. */
const LIFTS = ['squat', 'pull', 'push'];
/** How long a part is drawn, in minutes of paper. The shortest keep enough room for their words. */
const span = minutes => minutes && Math.max(minutes, LEAST);
const lengthOf = session => slots(session).reduce((sum, slot) => sum + slot.span, 0);
const esc = value => String(value).replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
const upper = text => text.charAt(0).toUpperCase() + text.slice(1);
const written = buildSession(BASE);

/* ---- Markup ---------------------------------------------------------------------------------- */

/** The eight places in the plan, in order. A crease is near (0) or far (1); an absent part has no width. */
export function slots(session) {
  const blocks = new Map(session.blocks.map(block => [block.id, block]));
  let crease = 0;
  return barSegments(session).filter(part => part.id !== 'back' && part.id !== 'free').map(({id, minutes}) => {
    const block = blocks.get(id), left = crease;
    if (minutes) crease = 1 - crease;
    return {id, minutes, span: span(minutes), left, right: crease, same: session.label === 'Swapped' && LIFTS.includes(id), change: block?.change ?? 'absent', detail: block?.detail ?? '', name: block?.name ?? EQUIPMENT[session.equipment][id] ?? ''};
  });
}

/** Fewer sets than were written says so in words. The reps give way first where the paper is narrow. */
function detail(slot) {
  const before = written.blocks.find(block => block.id === slot.id)?.detail.match(/^(\d+) sets/)?.[1];
  const [, sets, now, reps] = slot.detail.match(/^((\d+) sets)(.*)$/) ?? [];
  return before && now && before !== now ? `<span class="gs-whole">${sets}<span class="gs-reps">${esc(reps)}</span>,</span> <span class="gs-whole">not ${before}</span>` : esc(slot.detail);
}
/** Words with a hyphen stay in one piece. */
const whole = text => esc(text).replace(/\S+-\S+/g, '<span class="gs-whole">$&</span>');

const inside = (slot, equipment) => `<span class="gs-name">${whole(slot.name)}</span><span class="gs-min"><b>${slot.minutes}</b> min</span><span class="gs-detail">${detail(slot)}</span>${slot.same ? `<span class="gs-still g-hand">still the ${slot.id}</span>` : ''}${figure(slot.id, {equipment, className: 'gs-move'})}${slot.change === 'added' ? '<span class="gs-new g-hand">new</span>' : ''}<span class="gs-sr">Show the movement</span>`;

const fold = (slot, equipment) => `<li class="gs-fold" data-part="${slot.id}" style="--long:${slot.span};--l:${slot.left};--r:${slot.right}"${slot.minutes ? '' : ' hidden'}><span class="gs-cast" aria-hidden="true"></span><button type="button" class="gs-panel"><span class="gs-turn"><span class="gs-face" aria-hidden="true"></span><span class="gs-ink">${inside(slot, equipment)}</span></span></button></li>`;

const circle = '<svg class="gs-ring" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path pathLength="1" d="M31 7C56 0 90 5 96 25c5 19-19 32-48 32C20 57 3 46 4 28 5 12 30 3 60 5c12 1 21 3 27 8"/></svg>';
const pick = (attribute, value, label, said, on) => `<button type="button" data-set-${attribute}="${value}" aria-pressed="${on}"><span>${label}</span>${said ? `<span class="gs-sr"> ${said}</span>` : ''}${circle}</button>`;
const kitWords = {gym: 'a gym', dumbbells: 'dumbbells', bodyweight: 'no equipment'};

/** One sentence to finish: "I have 35 minutes and dumbbells." */
export const ask = ({minutes, equipment}) => `<div class="gs-choice gs-choice-time" role="group" aria-label="Time today"><span aria-hidden="true">I have</span>${MINUTES.strength.map(value => pick('minutes', value, value, 'minutes', value === minutes)).join('')}<span aria-hidden="true">minutes</span></div><div class="gs-choice gs-choice-kit" role="group" aria-label="Equipment"><span aria-hidden="true">and</span>${Object.keys(EQUIPMENT).map(id => pick('equipment', id, kitWords[id], '', id === equipment)).join('')}</div>`;

/** Three notes, each led by one line of the session's own reasoning; the rest follows in small type. */
export function notes(session) {
  const swapped = session.equipment !== BASE.equipment, short = session.minutes === 20;
  const lead = {kept: swapped ? 2 : 0, trimmed: short ? 1 : 0, why: short ? 2 : swapped && session.minutes === 35 ? session.why.length - 1 : 0};
  return [['kept', 'Kept'], ['trimmed', session.label], ['why', 'Why']].map(([key, label]) => {
    const items = [...session[key]], [first] = items.splice(lead[key], 1), [head, tail] = first.split(/: |, (?=for )/);
    return {key, label, lead: head, rest: [...(tail ? [upper(tail)] : []), ...items]};
  });
}
const marks = {
  kept: 'M3 15C6 17 8 20 10 24 14 14 20 7 28 3',
  trimmed: 'M4 6 26 21M4 21 26 6M4 6a3 3 0 1 0 .1 0M4 21a3 3 0 1 1 .1 0',
  added: 'M15 4c1 7 0 15 .4 22M4 15.6c8-1 15 .4 22-.6',
  swapped: 'M4 10C10 5 19 5 25 9M25 9l-7 .6M25 9l-1-6.6M26 20C20 25 11 25 5 21M5 21l7-.6M5 21l1 6.6',
  why: 'M7 9C7 3 23 1 23 10c0 6-8 6-8 12M15 27l.2.2'
};
const noteInside = ({label, lead, rest}) => `<div class="gs-say"><h3 class="g-hand"><svg viewBox="0 0 30 30" aria-hidden="true" focusable="false"><path d="${marks[label.toLowerCase()]}"/></svg>${esc(label)}</h3><p class="gs-lead g-hand">${esc(lead)}</p></div>${rest.length ? `<ul>${rest.map(item => `<li>${whole(item)}</li>`).join('')}</ul>` : ''}`;
const note = part => `<section class="gs-note gs-note-${part.key}" data-note="${part.key}">${noteInside(part)}</section>`;

/** Everything the session has to say, for a narrow page where only the first lines fit beside the plan. */
const moreInside = session => [['kept', 'Kept'], ['trimmed', session.label], ['why', 'Why']].map(([key, label]) => `<p>${esc(label)}</p><ul>${session[key].map(item => `<li>${whole(item)}</li>`).join('')}</ul>`).join('');
export const more = session => `<details class="gs-more"><summary>More detail<svg viewBox="0 0 20 12" aria-hidden="true" focusable="false"><path d="M2 3C5 5 8 8 10 10 12 8 15 5 18 2"/></svg></summary><div data-more>${moreInside(session)}</div></details>`;

/** A dotted continuation of the concertina: two more folds that are not there today. */
const dots = (className, from, start, end) => {
  const outline = (rise, fall) => { const at = [from, 1 - from, from].map(z => [z * rise, 100 - z * fall]); return [[0, at[0][0]], [50, at[1][0]], [100, at[2][0]], [100, at[2][1]], [50, at[1][1]], [0, at[0][1]]]; };
  const path = points => `M${points.map(point => point.join(' ')).join('L')}Z`;
  return `<svg class="gs-dots ${className}" style="--at:${start.toFixed(1)};--to:${end.toFixed(1)}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="gs-across" vector-effect="non-scaling-stroke" d="${path(outline(4.9, 8.1))}"/><path class="gs-down" vector-effect="non-scaling-stroke" d="${path(outline(2.9, 4.8).map(([a, b]) => [b, a]))}"/></svg>`;
};
const slipWords = session => `${esc(EQUIPMENT[session.equipment].carry)}, <span class="gs-whole">on Friday</span>`;
const slip = session => `<p class="gs-slip"${session.minutes === 20 ? '' : ' hidden'}>${figure('carry', {equipment: session.equipment, className: 'gs-slip-figure'})}<span class="g-hand">${slipWords(session)}</span></p>`;

export const stage = session => `<div class="gs-stage" data-fold="${session.minutes}" style="--total:${lengthOf(session)}"><h2 class="gs-sr">A sample session: ${esc(session.title.toLowerCase())}, ${esc(session.day)}</h2>
  <p class="gs-measure g-hand"><svg class="gs-measure-line" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path vector-effect="non-scaling-stroke" d="M0 11C18 8 34 13 52 10S84 9 100 11"/></svg><svg class="gs-measure-end gs-measure-start" viewBox="0 0 16 24" aria-hidden="true" focusable="false"><path d="M12 5 3 12l10 7M2 3v18"/></svg><svg class="gs-measure-end" viewBox="0 0 16 24" aria-hidden="true" focusable="false"><path d="M4 5l9 7-10 7M14 3v18"/></svg><span class="gs-total"><b data-count>${session.minutes}</b> min</span></p>
  <div class="gs-plan">
    ${dots('gs-dots-back', 1, lengthOf(buildSession({...BASE, minutes: 20})), lengthOf(written))}${dots('gs-dots-more', 0, lengthOf(written), FULL)}
    <p class="gs-room gs-room-more g-hand">room for 15 more, if you have it</p>
    <p class="gs-room gs-room-back g-hand"><b>15 min</b> back<svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path pathLength="1" d="M4 9C52 3 132 4 196 7M30 16C82 10 128 10 176 13"/></svg></p>
    <ol class="gs-folds">${slots(session).map(slot => fold(slot, session.equipment)).join('')}</ol>
    ${slip(session)}
  </div>
  <div class="gs-notes">${notes(session).map(note).join('')}</div>
  <svg class="gs-pen-layer" aria-hidden="true" focusable="false"></svg>
</div>`;

/** The plan as written, small enough to sit in a line of text. */
const tiny = () => {
  let x = 0;
  return `<svg class="gs-tiny" viewBox="0 0 123 24" aria-hidden="true" focusable="false">${slots(written).filter(slot => slot.minutes).map(slot => {
    const from = x, to = x += slot.minutes * 3.5, high = z => 1 + z * 3, low = z => 23 - z * 4;
    return `<path data-part="${slot.id}" d="M${from} ${high(slot.left)}L${to} ${high(slot.right)}V${low(slot.right)}L${from} ${low(slot.left)}Z"/>`;
  }).join('')}</svg>`;
};
export const caption = session => `<p class="gs-fig"><span class="gs-fig-a">${tiny()}<span>Fig. 1a, the plan as written: 35 minutes.</span></span> <span class="gs-fig-b">Fig. 1b, today: <span data-today>${session.minutes}</span> minutes.</span> <span>A fictional example, not exercise instruction. Nothing is saved or sent.</span></p>`;

/* ---- Folding ---------------------------------------------------------------------------------- */

/** One damped spring step. Springs keep their speed when the target moves, so a new tap never jumps. */
function spring(state, target, stiffness, damping, dt) {
  state.v += (stiffness * stiffness * (target - state.x) - 2 * damping * stiffness * state.v) * dt;
  state.x += state.v * dt;
}
const settled = (state, target, near, slow) => Math.abs(state.x - target) < near && Math.abs(state.v) < slow;
const at = x => ({x, v: 0});
/** The first of these from a visitor ends the demonstration. */
const signs = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'];
/** How hard a panel folds on its way to a new length, in creases per second. */
const KICK = 17;
/** The page's own easing: it arrives, and settles once. */
const SETTLE = 'cubic-bezier(.25,1.12,.4,1)';
const mix = (from, to, amount) => from + (to - from) * amount;

function liveStrip(root) {
  const stageBox = root.querySelector('.gs-stage'), plan = root.querySelector('.gs-plan'), list = root.querySelector('.gs-folds');
  const noteBox = root.querySelector('.gs-notes'), layer = root.querySelector('.gs-pen-layer'), measure = root.querySelector('.gs-measure');
  const count = root.querySelector('[data-count]'), today = root.querySelector('[data-today]'), card = root.querySelector('.gs-slip');
  if (!plan || !list || !layer || !measure || !card) return;
  const lineOfMeasure = measure.querySelector('.gs-measure-line'), endOfMeasure = measure.querySelector('.gs-measure-end:not(.gs-measure-start)'), total = measure.querySelector('.gs-total');
  const details = root.querySelector('[data-more]');
  let trial = 0, hello = 0;
  const read = () => buildSession({mode: 'strength', minutes: trial || root.dataset.minutes, equipment: root.dataset.equipment});
  let session = read(), upright = false, unit = 1;
  const folds = slots(session).map((slot, index) => {
    const el = list.children[index];
    return {
      slot, index, el, turn: el.querySelector('.gs-turn'), face: el.querySelector('.gs-face'), cast: el.querySelector('.gs-cast'), ink: el.querySelector('.gs-ink'), old: null,
      size: at(slot.span), aim: slot.span, room: slot.span, bend: at(0), spin: at(0), goal: 0, goalNow: 0, due: 0, kick: 0, spinDue: 0
    };
  });
  // Creases belong to the gaps between places, so neighbours always share an edge while they move.
  const creases = [at(0), ...folds.map(fold => at(fold.slot.right))];
  const creaseAims = creases.map(crease => crease.x);
  const paper = {way: at(session.minutes === 20 ? 1 : 0), aim: session.minutes === 20 ? 1 : 0, due: 0};
  // What the measure reads while the paper moves: from one number to the next, in step with its length.
  const tally = {from: session.minutes, to: session.minutes, start: 0, end: lengthOf(session)};
  const longNow = () => folds.reduce((sum, fold) => sum + fold.size.x, 0);
  let frame = 0, last = 0, covered = 0, drawnAt = '', opening = list.getAnimations?.()[0] ?? null;

  const measureUnit = () => {
    upright = getComputedStyle(list).flexDirection === 'column';
    unit = (upright ? plan.offsetHeight : plan.offsetWidth) / FULL;
  };

  /** Puts every piece where its spring says it is. Transforms and one outline per panel; no layout. */
  function draw() {
    const shift = (value, across = 0) => upright ? `translate(${across}px,${value}px)` : `translate(${value}px,${across}px)`;
    const squeeze = value => upright ? `scaleY(${value})` : `scaleX(${value})`;
    const edges = creases.map((crease, index) => {
      const bend = ((folds[index - 1]?.bend.x ?? 0) + (folds[index]?.bend.x ?? 0)) / (index === 0 || index === folds.length ? 1 : 2);
      return .5 + (crease.x - .5) * (1 + Math.max(-.5, bend) * 1.6);
    });
    let place = 0, rest = 0, length = 0;
    for (const fold of folds) {
      const {el, face, cast, ink, turn, old} = fold;
      const seen = Math.max(0, fold.size.x * (1 - .36 * fold.bend.x)), ratio = fold.room ? seen / fold.room : 0;
      el.style.transform = shift(((place - rest) * unit).toFixed(2));
      // Set on the two plain shapes, not on the panel, so the words and the figure are not restyled every frame.
      for (const shape of [face, cast]) { shape.style.setProperty('--l', edges[fold.index].toFixed(3)); shape.style.setProperty('--r', edges[fold.index + 1].toFixed(3)); }
      face.style.setProperty('--dim', Math.max(0, fold.bend.x * .45).toFixed(3));
      face.style.transform = cast.style.transform = squeeze(ratio.toFixed(4));
      const lean = fold.spin.x - fold.goal, showsOld = old && Math.abs(lean) > 90;
      ink.style.transform = ratio < .998 ? `${squeeze(Math.max(.02, ratio).toFixed(4))}` : '';
      if (old) {
        const angle = showsOld ? lean + (lean < 0 ? 180 : -180) : lean, lift = Math.sin(Math.abs(angle) * Math.PI / 180);
        turn.style.transform = `perspective(760px) translateZ(${(lift * 46).toFixed(1)}px) ${upright ? 'rotateX' : 'rotateY'}(${(upright ? -angle : angle).toFixed(2)}deg)`;
        ink.style.opacity = showsOld ? '0' : ''; old.style.opacity = showsOld ? '' : '0';
        el.style.zIndex = lift > .02 ? '3' : '';
      }
      place += seen; rest += fold.slot.span; length += fold.size.x;
    }
    const goal = tally.end, gap = upright ? 0 : (place - goal) * unit;
    lineOfMeasure.style.transform = `scaleX(${(upright ? 1 : place / goal).toFixed(4)})`;
    endOfMeasure.style.transform = `translateX(${gap.toFixed(2)}px)`;
    total.style.transform = `translateX(${(gap / 2).toFixed(2)}px)`;
    const done = Math.abs(goal - tally.start) < .5 ? 1 : Math.min(1, Math.max(0, (length - tally.start) / (goal - tally.start) * 1.05));
    const now = String(Math.round(mix(tally.from, tally.to, done)));
    if (count.textContent !== now) count.textContent = now;
    if (plan.dataset.was && length > goal - .8 && length > covered) delete plan.dataset.was;
    drawSlip();
  }

  /** The carry leaves as a slip: flat in the crease at 0, lying in the free space at 1. */
  function drawSlip() {
    const way = paper.way.x;
    if (card.hidden) return;
    let crease = 0;
    for (const fold of folds) { if (fold.slot.id === 'carry') break; crease += fold.size.x * (1 - .36 * fold.bend.x); }
    const home = upright ? card.offsetTop + card.offsetHeight / 2 : card.offsetLeft + card.offsetWidth / 2;
    const across = upright ? card.offsetLeft + card.offsetWidth / 2 : card.offsetTop + card.offsetHeight / 2, middle = (upright ? plan.offsetWidth : plan.offsetHeight) / 2;
    const main = mix(crease * unit - home, 0, way), side = mix(middle - across, 0, way) - Math.sin(Math.min(1, Math.max(0, way)) * Math.PI) * (upright ? 6 : 14);
    const thin = Math.max(.02, mix(.02, 1, way)), tall = mix(upright ? plan.offsetWidth / card.offsetWidth : plan.offsetHeight / card.offsetHeight, 1, Math.min(1, way * 1.3));
    card.style.transform = `translate(${(upright ? side : main).toFixed(2)}px,${(upright ? main : side).toFixed(2)}px) rotate(${(mix(0, -2, way) + Math.sin(Math.min(1, Math.max(0, way)) * Math.PI) * 2).toFixed(2)}deg) scale(${(upright ? tall : thin).toFixed(3)},${(upright ? thin : tall).toFixed(3)})`;
  }

  function rest() {
    for (const fold of folds) {
      const {el, face, cast, ink, turn, slot} = fold;
      fold.old?.remove(); fold.old = null; fold.spin = at(0); fold.goal = fold.goalNow = 0;
      fold.size = at(slot.span); fold.bend = at(0); fold.room = slot.span; fold.kick = 0;
      for (const node of [el, face, cast, ink, turn]) node.style.transform = '';
      for (const node of [face, cast, ink]) node.style.width = node.style.height = '';
      ink.style.opacity = el.style.zIndex = '';
      for (const shape of [face, cast]) for (const name of ['--l', '--r', '--dim']) shape.style.removeProperty(name);
      el.hidden = !slot.minutes; el.classList.remove('is-leaving');
    }
    creases.forEach((crease, index) => { crease.x = creaseAims[index]; crease.v = 0; });
    paper.way = at(paper.aim); card.hidden = !paper.aim; card.style.transform = '';
    for (const node of [lineOfMeasure, endOfMeasure, total]) node.style.transform = '';
    count.textContent = String(session.minutes);
    list.classList.remove('is-folding'); delete plan.dataset.was;
  }

  function tick(now) {
    let left = Math.min(.05, (now - last) / 1000 || .016), busy = false;
    last = now;
    while (left > 0) {
      const dt = Math.min(left, 1 / 120); left -= dt;
      for (const fold of folds) {
        if (now >= fold.due) { fold.aim = fold.slot.span; if (fold.kick) { fold.bend.v += fold.kick; fold.size.v += (fold.aim - fold.size.x) * 4; fold.kick = 0; } }
        if (now >= fold.spinDue && fold.goalNow !== fold.goal) { fold.spin.v += Math.sign(fold.goal - fold.spin.x) * 420; fold.goalNow = fold.goal; }
        spring(fold.size, fold.aim, 11, .9, dt); spring(fold.bend, 0, 9.5, .74, dt); spring(fold.spin, fold.goalNow, 9, .94, dt);
      }
      creases.forEach((crease, index) => { const gate = folds[Math.min(index, folds.length - 1)]; if (now >= gate.due) spring(crease, creaseAims[index], 14, 1, dt); });
      if (!paper.aim && paper.way.x < .08) { card.hidden = true; paper.way = at(0); }
      if (now >= paper.due) spring(paper.way, paper.aim, paper.aim ? 9 : 13, paper.aim ? .92 : 1, dt);
    }
    for (const fold of folds) busy ||= now < fold.due || now < fold.spinDue || !settled(fold.size, fold.aim, .025, .3) || !settled(fold.bend, 0, .015, .15) || !settled(fold.spin, fold.goal, .5, 8);
    busy ||= creases.some((crease, index) => !settled(crease, creaseAims[index], .02, .2)) || now < paper.due || !settled(paper.way, paper.aim, .006, .08);
    if (busy) { draw(); frame = requestAnimationFrame(tick); } else { frame = 0; rest(); }
  }

  /** Takes over from the opening fold, wherever it has got to. */
  function takeOver() {
    if (!opening || opening.playState !== 'running') { opening = null; return; }
    const style = getComputedStyle(list), ratio = new DOMMatrix(style.transform)[upright ? 'd' : 'a'] || 1;
    opening.cancel(); opening = null;
    for (const fold of folds) fold.size.x = fold.slot.span * ratio;
  }

  function change() {
    const next = read();
    if (next.minutes === session.minutes && next.equipment === session.equipment) return;
    const before = session, still = calm(), planned = slots(next), now = performance.now();
    takeOver();
    session = next;
    const swaps = before.equipment !== next.equipment, resized = before.minutes !== next.minutes;
    const back = root.querySelector('[data-undo]') === document.activeElement || root.querySelector('[data-reset]') === document.activeElement;
    const arrivals = planned.filter((slot, index) => !slot.minutes !== !folds[index].slot.minutes).map(slot => slot.id);
    const greet = [];
    const from = Math.max(0, planned.findIndex(slot => slot.id === arrivals[0]));
    planned.forEach((slot, index) => {
      const fold = folds[index], {el, ink} = fold, was = fold.slot;
      if (!slot.minutes && was.minutes) { for (const node of [ink, fold.face, fold.cast]) node.style[upright ? 'height' : 'width'] = `${was.span * unit}px`; el.classList.add('is-leaving'); }
      else if (slot.minutes) {
        for (const node of [ink, fold.face, fold.cast]) node.style.width = node.style.height = '';
        el.classList.remove('is-leaving'); if (el.hidden || !was.minutes) greet.push(fold);
        el.hidden = false; fold.room = slot.span;
        const words = inside(slot, next.equipment);
        if (words !== fold.words) {
          if (!still && swaps && was.name !== slot.name && was.minutes) {
            // Mid-flip with the old side still up: keep turning and only change what is on the back.
            if (!fold.old || Math.abs(fold.spin.x - fold.goal) <= 90) {
              fold.old?.remove(); fold.old = ink.cloneNode(true); fold.old.classList.add('gs-old'); fold.old.setAttribute('aria-hidden', 'true');
              greet.push(fold); ink.after(fold.old); fold.goal += back ? -180 : 180; fold.spinDue = now + index * 45;
            }
          }
          stopMove(fold); ink.innerHTML = words; fold.words = words;
        }
      }
      fold.slot = slot; for (const [name, value] of [['--long', slot.span], ['--l', slot.left], ['--r', slot.right]]) el.style.setProperty(name, value);
      el.inert = !slot.minutes;
      if (resized) { fold.due = now + Math.abs(index - from) * 27; fold.kick = KICK + Math.max(0, was.span - slot.span); }
      creaseAims[index + 1] = slot.right;
    });
    Object.assign(tally, {from: Number(count.textContent), to: next.minutes, start: longNow(), end: lengthOf(next)});
    stageBox.style.setProperty('--total', tally.end);
    stageBox.dataset.fold = next.minutes;
    if (!trial) today.textContent = root.dataset.minutes;
    paper.aim = next.minutes === 20 ? 1 : 0;
    if (paper.aim) { card.querySelector('.gs-slip-figure').outerHTML = figure('carry', {equipment: next.equipment, className: 'gs-slip-figure'}); card.querySelector('.g-hand').innerHTML = slipWords(next); if (card.hidden) { card.hidden = false; paper.due = now + 110; } }
    writeNotes(still);
    if (still) { cancelAnimationFrame(frame); frame = 0; rest(); mark(false); return; }
    list.classList.add('is-folding');
    if (resized) { plan.dataset.was = before.minutes; covered = lengthOf(before); writeRoom(); }
    draw();
    if (!frame) { last = now; frame = requestAnimationFrame(tick); }
    mark(true, 260);
    // Whoever is new to the plan shows their movement once, when the paper has come to rest.
    clearTimeout(hello);
    if (!trial && greet.length) hello = setTimeout(() => greet.forEach((fold, index) => setTimeout(() => { if (session === next) move(fold); }, index * 110)), 640);
  }

  /* The pen. Old marks lift off the page, new ones are drawn towards the real panels. */
  function writeNotes(still) {
    if (details && !trial) details.innerHTML = moreInside(session);
    for (const part of notes(session)) {
      const el = noteBox.querySelector(`[data-note="${part.key}"]`), html = noteInside(part);
      if (el.dataset.html === html) continue;
      el.dataset.html = html;
      el.innerHTML = html;
      if (!still) for (const [index, piece] of [...el.children].entries()) piece.animate([{transform: `translateY(${9 + index * 5}px) rotate(-.8deg)`}, {transform: 'none'}], {duration: 420, easing: SETTLE});
    }
  }

  /** What the free space says is written once the paper has folded out of the way. */
  function writeRoom() {
    const words = plan.querySelector(session.minutes === 20 ? '.gs-room-back' : session.minutes === 35 ? '.gs-room-more' : 'none');
    if (!words) return;
    words.animate([{clipPath: 'inset(-20% 100% -30% -5%)'}, {clipPath: 'inset(-20% -5% -30% -5%)'}], {duration: 420, delay: 130, easing: 'cubic-bezier(.4,.2,.5,1)', fill: 'backwards'});
    words.querySelector('path')?.animate([{strokeDashoffset: 1.03}, {strokeDashoffset: 0}], {duration: 360, delay: 430, easing: 'cubic-bezier(.5,.1,.3,1)', fill: 'backwards'});
  }

  const sizeOfStage = () => `0 0 ${stageBox.offsetWidth} ${stageBox.offsetHeight}`;
  function mark(drawn, wait = 0) {
    const lines = [];
    layer.setAttribute('viewBox', drawnAt = sizeOfStage());
    const starts = {}; let sum = 0;
    for (const fold of folds) { starts[fold.slot.id] = {from: sum, to: sum += fold.slot.span}; }
    const mid = id => (starts[id].from + starts[id].to) / 2 * unit;
    const box = el => { let x = 0, y = 0, node = el; while (node && node !== stageBox) { x += node.offsetLeft; y += node.offsetTop; node = node.offsetParent; } return {x, y, w: el.offsetWidth, h: el.offsetHeight}; };
    const area = box(plan), head = key => box(noteBox.querySelector(`[data-note="${key}"] h3`));
    const {minutes} = session, swapped = session.label === 'Swapped', kept = head('kept'), changed = head('trimmed'), why = head('why');
    const slipBox = box(card), end = lengthOf(session) * unit;
    // A brace gathers several panels; an arrow only ever points at the one thing its note is about.
    if (!upright) {
      const floor = area.y + area.h, from = starts.squat.from * unit + 8, to = (swapped ? starts.carry : starts.push).to * unit - 8;
      const about = swapped ? changed : kept, tip = Math.min(to - 60, Math.max(from + 60, about.x + 92));
      lines.push(brace(from, to, floor + 9, tip, about.x + 66, about.y - 5));
      if (minutes === 20) lines.push(arrow(changed.x + 40, changed.y - 6, slipBox.x + slipBox.w * .5, slipBox.y + slipBox.h + 10, .22));
      if (minutes === 50) lines.push(arrow(changed.x + 40, changed.y - 6, mid('single'), floor - 22, .2));
      if (swapped) lines.push(arrow(why.x - 10, why.y + 20, changed.x + changed.w + 16, changed.y + 19, .07));
      else {
        const [x, y] = minutes === 20 ? [area.w * .8, area.y + area.h * .66] : minutes === 50 ? [mid('mobility'), floor - 22] : [end + 8, floor - 12];
        lines.push(arrow(why.x + 40, why.y - 6, x, y, minutes === 50 ? .2 : -.24));
      }
    } else {
      const edge = area.x + area.w + 5, top = area.y, from = top + starts.squat.from * unit + 6, to = top + (swapped ? starts.carry : starts.push).to * unit - 6;
      const about = swapped ? changed : kept;
      lines.push(standingBrace(from, to, edge, Math.min(to - 34, Math.max(from + 34, about.y + 13)), about.x - 6));
      if (minutes === 20) lines.push(arrow(changed.x - 4, changed.y + 15, slipBox.x + slipBox.w + 5, slipBox.y + slipBox.h * .42, .24));
      if (minutes === 50) lines.push(arrow(changed.x - 4, changed.y + 15, edge - 9, top + mid('single'), .2));
      if (!swapped) {
        const back = box(plan.querySelector('.gs-room-back'));
        const [x, y, bend] = minutes === 20 ? [Math.min(back.x + back.w - 8, why.x - 34), back.y - 3, .3] : minutes === 50 ? [edge - 9, top + mid('mobility'), .16] : [area.w * .74, top + end + 14, -.2];
        lines.push(arrow(why.x - 4, why.y + 15, x, y, bend));
      }
    }
    const old = [...layer.children];
    for (const path of old) {
      if (!drawn || !path.animate) { path.remove(); continue; }
      path.animate([{strokeDashoffset: 0, transform: 'none'}, {strokeDashoffset: -1.02, transform: 'translateY(-10px)'}], {duration: 170, easing: 'ease-in', fill: 'forwards'}).onfinish = () => path.remove();
    }
    // Each mark is one or two strokes of the pen: the line first, then its head or tail.
    lines.forEach((d, index) => d.split(/(?=M)/).forEach((stroke, second) => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', stroke); path.setAttribute('pathLength', '1'); layer.append(path);
      if (drawn) path.animate([{strokeDashoffset: 1.03}, {strokeDashoffset: 0}], {duration: second ? 150 : 330, delay: wait + index * 110 + second * 320, easing: second ? 'ease-out' : 'cubic-bezier(.5,.1,.4,1)', fill: 'backwards'});
    }));
  }

  /**
   * Once, a moment after the page opens, the plan folds to twenty minutes and back, so its idea is
   * plain without a tap. Any touch, key or scroll ends that for good. Only the drawing changes: the
   * choice, the history and what is announced stay as they are.
   */
  function showTrick() {
    const twenty = root.querySelector('[data-set-minutes="20"]');
    let timer = 0;
    const act = minutes => { trial = minutes; root.toggleAttribute('data-trying', !!minutes); twenty.classList.toggle('is-tried', !!minutes); change(); };
    const stop = () => {
      clearTimeout(timer);
      for (const sign of signs) removeEventListener(sign, stop, true);
      root.removeEventListener('pointermove', reach);
      // A tap on a time is about to arrive as a click; let that decide where the paper goes.
      if (trial) timer = setTimeout(() => act(0), 160);
    };
    // Someone already reaching for the plan does not need to be shown it.
    endTrick = stop;
    const reach = event => { if (event.pointerType === 'mouse' && !trial) stop(); };
    if (calm() || !twenty || root.dataset.minutes !== '35' || touched || scrollY > 4) return;
    for (const sign of signs) addEventListener(sign, stop, {capture: true, passive: true});
    root.addEventListener('pointermove', reach);
    timer = setTimeout(() => {
      const box = plan.getBoundingClientRect();
      if (document.hidden || box.top + unit * 12 > innerHeight || root.dataset.minutes !== '35') return stop();
      act(20); timer = setTimeout(() => { act(0); stop(); }, 2500);
    }, 1500);
  }

  /**
   * Folds the plan to twenty minutes once more, as soon as it can be seen. It is the visitor's own
   * choice made again: undo works, and focus stays where it is.
   */
  function foldAgain() {
    touched = true; endTrick?.();
    const twenty = root.querySelector('[data-set-minutes="20"]');
    const fold = () => {
      if (root.dataset.minutes !== '20') return twenty.click();
      if (calm()) return;
      // Already folded: open it out first, without touching the choice or its history.
      trial = 35; change();
      setTimeout(() => { if (trial) { trial = 0; change(); } }, 1000);
    };
    const eye = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .5) return;
      eye.disconnect(); clearTimeout(late); setTimeout(fold, calm() ? 0 : 320);
    }, {threshold: [0, .5, .8]});
    const late = setTimeout(() => eye.disconnect(), 6000);
    eye.observe(plan);
  }

  /* A panel lifts and shows one repetition. */
  function stopMove(fold) { fold.stop?.(); fold.stop = null; }
  function move(fold) {
    const drawing = fold.ink.querySelector('.gs-move');
    if (drawing) { stopMove(fold); fold.stop = playFigure(drawing, {reps: 1}); }
  }
  function show(fold) {
    const now = performance.now();
    if (fold.busyUntil > now) return;
    fold.busyUntil = now + 900; move(fold);
    fold.el.classList.add('is-up'); setTimeout(() => fold.el.classList.remove('is-up'), 620);
  }
  for (const fold of folds) {
    fold.words = inside(fold.slot, session.equipment);
    const button = fold.el.querySelector('.gs-panel');
    button.addEventListener('click', () => { fold.busyUntil = 0; show(fold); });
    button.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') show(fold); });
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) show(fold); });
  }
  noteBox.querySelectorAll('[data-note]').forEach((el, index) => { el.dataset.html = noteInside(notes(session)[index]); });

  measureUnit();
  new MutationObserver(() => { if (trial) { trial = 0; root.removeAttribute('data-trying'); root.querySelector('.is-tried')?.classList.remove('is-tried'); } change(); }).observe(root, {attributes: true, attributeFilter: ['data-minutes', 'data-equipment']});
  let ready = false, touched = false, endTrick = null;
  // Anyone who has started to read, scroll or tap is already on their way: the plan then stays still.
  const early = () => { touched = true; };
  if (!calm()) for (const sign of signs) addEventListener(sign, early, {capture: true, passive: true, once: true});
  new ResizeObserver(() => { if (drawnAt === sizeOfStage()) return; measureUnit(); if (ready) mark(false); }).observe(stageBox);
  const first = () => { ready = true; mark(!calm()); showTrick(); };
  if (opening && opening.playState === 'running') opening.finished.then(first, first); else first();
  return foldAgain;
}

/* Hand-drawn lines. A little too long, never quite straight. */
function arrow(x1, y1, x2, y2, bend) {
  const dx = x2 - x1, dy = y2 - y1, cx = (x1 + x2) / 2 - dy * bend, cy = (y1 + y2) / 2 + dx * bend;
  const angle = Math.atan2(y2 - cy, x2 - cx), tip = turn => `${(x2 - Math.cos(angle + turn) * 14).toFixed(1)} ${(y2 - Math.sin(angle + turn) * 14).toFixed(1)}`;
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}M${tip(.5)}L${x2.toFixed(1)} ${y2.toFixed(1)}L${tip(-.62)}`;
}
function brace(x1, x2, y, cx, x3, y3) {
  const n = value => value.toFixed(1);
  return `M${n(x1)} ${n(y)}c1 9 6 13 18 13Q${n((x1 + cx) / 2)} ${n(y + 16)} ${n(cx - 16)} ${n(y + 13)}c9 0 14 3 16 11c2-8 8-12 17-11Q${n((x2 + cx) / 2)} ${n(y + 10)} ${n(x2 - 18)} ${n(y + 12)}c11 0 16-4 18-13M${n(cx)} ${n(y + 24)}Q${n(cx - 4)} ${n((y + 24 + y3) / 2 + 4)} ${n(x3)} ${n(y3)}`;
}

const standingBrace = (y1, y2, x, cy, x3) => {
  const n = value => value.toFixed(1), tip = Math.max(5, Math.min(11, x3 - x - 7));
  return `M${n(x)} ${n(y1)}c5 1 7 4 7 12Q${n(x + 9)} ${n((y1 + cy) / 2)} ${n(x + 7)} ${n(cy - 12)}c0 7 2 11 ${n(tip)} 12c-${n(tip - 1)} 2-6 6-5 13Q${n(x + 6)} ${n((y2 + cy) / 2)} ${n(x + 7)} ${n(y2 - 12)}c0 8-2 11-8 12${x3 - x > 24 ? `M${n(x + 7 + tip)} ${n(cy)}Q${n((x + x3) / 2 + 6)} ${n(cy - 5)} ${n(x3)} ${n(cy - 1)}` : ''}`;
};

let again = null;
export function start(root = document) {
  root.querySelectorAll('.g-strip[data-session-scope]').forEach(strip => { again = liveStrip(strip) ?? again; });
}
/** For a button elsewhere on the page: once the plan is in view, fold it to twenty minutes again. */
export const replay = () => again?.();
