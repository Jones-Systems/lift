// Evening. The page's one dark moment: a week of paper lanterns, with the app beside it showing the same
// days. After it comes the sample workspace, a cloth-bound notebook standing open on the sill.
// Everything is drawn complete here; buttons are added by the script that makes them work.
import {days, dayLine, hang, stringPath, branchArt, stemArt, numberAt, STEM_ROOM} from '../../../public/second-wind-week.mjs';
import {phone, screens} from '../../../public/second-wind-app.mjs';
import {figure} from '../../../public/second-wind-figure.mjs';
import {BASE} from '../../../public/session-model.mjs';

const body = 'M60 24C24 24 8 48 8 80s16 56 52 56 52-24 52-56S96 24 60 24Z';
const ribs = 'M60 24C42 44 38 60 38 80s4 36 22 56M60 24c18 20 22 36 22 56s-4 36-22 56M60 24v112';
const lantern = (light, paper, rib, metal) => `<svg class="sw-wk-lantern-art" viewBox="0 0 120 160" aria-hidden="true" focusable="false"><path d="M60 0v18" stroke="#f1e2eb" stroke-width="2.5"/><path d="${body}" fill="${paper}"/><path class="sw-wk-light" d="${body}" fill="url(#${light})"/><path d="${ribs}" fill="none" stroke="${rib}" stroke-width="2" opacity=".32"/><rect x="40" y="15" width="40" height="11" rx="5.5" fill="${metal}"/><rect x="42" y="131" width="36" height="10" rx="5" fill="${metal}"/><path d="M60 141v13" stroke="${metal}" stroke-width="3" stroke-linecap="round"/></svg>`;
const honey = lantern('sw-wk-lit', '#e9cf9d', '#8a560c', '#8a560c');
const moon = lantern('sw-wk-lit-calm', '#b9cdc2', '#2f5547', '#2f5547');
const bell = '<svg class="sw-wk-lantern-mark" viewBox="0 0 48 24" aria-hidden="true" focusable="false"><path d="M12 12h24" stroke="#4a1f3f" stroke-width="4"/><rect x="7" y="3" width="8" height="18" rx="4" fill="#4a1f3f"/><rect x="33" y="3" width="8" height="18" rx="4" fill="#4a1f3f"/><rect x="2" y="7" width="6" height="10" rx="3" fill="#7a4069"/><rect x="40" y="7" width="6" height="10" rx="3" fill="#7a4069"/></svg>';
const tick = '<svg class="sw-wk-lantern-mark" viewBox="0 0 48 24" aria-hidden="true" focusable="false"><path d="m13 12 8 8L36 3" fill="none" stroke="#2f5547" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const unlit = '<svg class="sw-wk-unlit" viewBox="0 0 44 62" aria-hidden="true" focusable="false"><path d="M22 0v10" stroke="#f1e2eb" stroke-width="2" opacity=".7"/><path d="M22 12C8 12 3 22 3 33s5 21 19 21 19-10 19-21-5-21-19-21Z" fill="#8a4f78"/><path d="M22 12c-7 8-8 14-8 21s1 13 8 21m0-42c7 8 8 14 8 21s-1 13-8 21" fill="none" stroke="#c79ab7" stroke-width="1.6" opacity=".6"/><rect x="15" y="8" width="14" height="6" rx="3" fill="#5b2a4e"/><rect x="16" y="52" width="12" height="5" rx="2.5" fill="#5b2a4e"/></svg>';

const strength = (mark, label) => `<span class="sw-wk-lantern"><span class="sw-wk-lantern-in">${honey}${mark}</span><span class="sw-wk-lantern-label">${label}</span></span>`;
const today = `<span class="sw-wk-lantern sw-wk-lantern-today" data-main><span class="sw-wk-lantern-in">${honey}<span class="sw-wk-lantern-min"><b data-main-minutes>35</b> min</span></span><span class="sw-wk-lantern-label">Strength</span><span class="sw-wk-carry" data-carry>Carry</span></span>`;
const calm = `<span class="sw-wk-lantern sw-wk-lantern-calm" data-calm hidden><span class="sw-wk-lantern-in">${moon}<span class="sw-wk-lantern-min"><b>20</b> min</span></span><span class="sw-wk-lantern-label">Mobility <span>and breath</span></span></span>`;
const hung = {mon: strength(tick, 'Done'), wed: today + calm, fri: strength(bell, 'Strength')};
const day = ({id, name, x}) => `<li class="sw-wk-day${hung[id] ? ' is-lit' : ''}" data-day="${id}" style="--x:${(x * 100).toFixed(1)}%;--y:${hang(x).toFixed(1)}px"><span class="sw-wk-day-in"><span class="sw-wk-day-name">${name.slice(0, 3)}<span>${name.slice(3)}</span></span><span class="sw-wk-hang" data-hang>${unlit}${hung[id] ?? ''}</span></span></li>`;

const tree = (x, y, size, fill) => `<g transform="translate(${x} ${y}) scale(${size})"><path d="M0 0v-26" stroke="#2c1025" stroke-width="5" stroke-linecap="round"/><path d="M0-86c17 0 25 17 25 35S15-18 0-18s-25-15-25-33 8-35 25-35Z" fill="${fill}"/></g>`;
const dusk = `<div class="sw-wk-dusk" aria-hidden="true">
        <div class="sw-wk-dusk-glow"></div><div class="sw-wk-dusk-sun" data-dusk-sun></div>
        <svg class="sw-wk-ridge" viewBox="0 0 1440 340" preserveAspectRatio="none"><path d="M0 214c130-52 292-84 470-46s304 60 476 12 330-96 494-34v194H0z" fill="#8c5069"/><path d="M0 170c120 4 226 66 398 78s312-38 520-44 380 66 522 24v112H0z" fill="#6a3458"/></svg>
        <svg class="sw-wk-hamlet" viewBox="0 0 320 130">${tree(36, 122, .72, '#4a1f3f')}${tree(72, 128, 1, '#3f1c36')}<path d="M118 126V84l38-30 38 30v42z" fill="#4a1f3f"/><path d="M108 90l48-40 48 40" fill="none" stroke="#2c1025" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M178 50v22" stroke="#2c1025" stroke-width="9" stroke-linecap="round"/><rect x="130" y="88" width="20" height="24" rx="9" fill="#f3c768"/><rect x="162" y="88" width="20" height="24" rx="9" fill="#f3c768"/>${tree(236, 128, .86, '#3f1c36')}</svg>
        <svg class="sw-wk-ridge sw-wk-ridge-near" viewBox="0 0 1440 120" preserveAspectRatio="none"><path d="M0 34c150-46 330-36 520 4s392 74 590 48 254-66 330-58v92H0z" fill="#3a1731"/></svg>
      </div>`;
const stars = [[1.6, 9, 5], [31, 3, 3], [58, 7, 4], [71, 15, 3], [83, 6, 5], [94, 17, 4], [90, 30, 3], [1.4, 34, 3]].map(([x, y, size]) => `<i style="left:${x}%;top:${y}%;width:${size}px;height:${size}px"></i>`).join('');

const evening = `<section class="sw-wk-evening" data-sw-week aria-labelledby="sw-evening-title">
      <svg class="sw-wk-edge" viewBox="0 0 1440 96" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 60C120 18 268 8 420 32s236 50 384 34S1062 2 1212 6s176 34 228 50v40H0z" fill="#9bb3a6"/><path d="M0 78c140-34 262-44 412-22s262 38 420 22 238-54 372-52 180 32 236 44v26H0z" fill="#3a1731"/></svg>
      <div class="sw-wk-stars" data-stars aria-hidden="true">${stars}</div>
      <div class="v-container sw-wk-scene">
        <div class="sw-wk-line"><p class="sw-kicker">One example week</p><h2 id="sw-evening-title" data-arrive="gust">“My week changed. Can&nbsp;my plan change too?”</h2><p class="sw-wk-promise">Yes. Say what changed, and you will see what stayed, what moved and the reason for each.</p></div>
        <div class="sw-wk-week">${dusk}
          <svg class="sw-wk-string" viewBox="0 0 1000 170" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path data-string d="${stringPath()}"/></svg>
          <svg class="sw-wk-trail" data-trail="near" viewBox="0 0 200 90" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path pathLength="1" d="M0 44c30 22 62 24 84 6s10-40-8-34-6 36 22 38 62-12 88-38"/></svg><svg class="sw-wk-trail sw-wk-trail-far" data-trail="far" viewBox="0 0 400 90" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path pathLength="1" d="M0 20c70 44 150 60 204 34s24-50-2-42-10 44 38 48 104-14 150-40"/></svg>
          <ol class="sw-wk-days" aria-label="The example week">${days.map(day).join('')}</ol>
        </div>
        <div class="sw-wk-device">${phone(screens.plan(BASE, {day: 'wed'}), {label: 'The app’s Plan screen, showing Wednesday'})}</div>
        <div class="sw-wk-choices" data-wk-choices role="group" aria-label="What changed on Wednesday"></div>
        <p class="sw-wk-caption" data-wk-caption role="status" aria-live="polite">${dayLine('wed')}</p>
        <p class="sw-fine">An illustrative week with written examples. No live coach or AI is connected on this page.</p>
      </div>
      <svg class="sw-wk-edge sw-wk-edge-low" viewBox="0 0 1440 96" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 0h1440v34c-150 34-292 60-470 40S690 8 508 14 210 86 0 58z" fill="#3a1731"/></svg>
      <svg class="sw-wk-paints" width="0" height="0" aria-hidden="true" focusable="false"><defs><radialGradient id="sw-wk-lit" cy=".6" r=".62"><stop offset="0" stop-color="#fff0c4"/><stop offset=".45" stop-color="#f3c768"/><stop offset="1" stop-color="#e0a33b"/></radialGradient><radialGradient id="sw-wk-lit-calm" cy=".6" r=".62"><stop offset="0" stop-color="#f3f7ee"/><stop offset=".5" stop-color="#cfe0d6"/><stop offset="1" stop-color="#9db9ab"/></radialGradient></defs></svg>
    </section>`;

// What the sets add up to. This session is a person beside one branch. The weeks stand apart below it, as
// stems counted in sessions, with a place for this week that stays bare until the sample session is finished.
// The past weeks are read from the workspace's own fictional table, so the two can never disagree.
function growth(demo) {
  const weeks = [...demo.matchAll(/<th scope="row">([^<]+)<\/th><td>(\d+)<\/td>/g)].map(([, name, value]) => ({name, value: Number(value)}));
  const unit = STEM_ROOM / Math.max(...weeks.map(week => week.value));
  const stem = (name, value, place, hook, now = false) => `<li class="sw-wk-stem"${hook}><span class="sw-wk-stem-plot">${stemArt({value, unit, place, leaves: now ? 0 : value}).replace('<svg', '<svg aria-hidden="true"')}<i class="sw-wk-rise" style="transform:${numberAt(now ? 0 : value * unit)}"><b>${now ? 0 : value}</b></i></span><span>${name}</span></li>`;
  return `<div class="sw-wk-growth" data-wk-growth>
          <h3>Every set grows a leaf.</h3><p class="sw-wk-branch-note">Twelve sample sets, twelve leaves to come.</p>
          <div class="sw-wk-session" aria-hidden="true"><div class="sw-wk-person">${figure('squat', {ground: false})}</div><div class="sw-wk-branch is-bare">${branchArt(12)}</div></div>
          <div class="sw-wk-past"><p class="sw-wk-past-title">Sessions each week</p><ol class="sw-wk-stem-bed" aria-label="Sample sessions each week">${weeks.map(({name, value}, place) => stem(name, value, place, ` data-wk-week="${value}"`)).join('')}${stem('This week', 1, 3, ` data-wk-now="${unit}"`, true)}</ol>
          <p class="sw-fine">Fictional history, a pair of leaves for each sample session. Illustrative numbers are not customer outcomes.</p></div>
        </div>`;
}

const sill = {
  plant: '<svg class="sw-wk-sill-plant" data-sill-sway viewBox="0 0 170 330" aria-hidden="true" focusable="false"><g class="sw-wk-sill-stems"><g stroke="#3f6256" stroke-width="5" fill="none" stroke-linecap="round"><path d="M84 238c-2-70 2-134 26-196"/><path d="M84 206c-20-22-36-50-40-84"/><path d="M90 150c14-16 30-26 48-28"/></g><g fill="#5f7f73"><ellipse cx="114" cy="34" rx="17" ry="25" transform="rotate(20 114 34)"/><ellipse cx="42" cy="108" rx="17" ry="24" transform="rotate(-24 42 108)"/><ellipse cx="146" cy="120" rx="16" ry="24" transform="rotate(66 146 120)"/></g><g fill="#7f9a8c"><ellipse cx="80" cy="78" rx="16" ry="23" transform="rotate(-42 80 78)"/><ellipse cx="60" cy="166" rx="15" ry="22" transform="rotate(-58 60 166)"/><ellipse cx="112" cy="176" rx="15" ry="22" transform="rotate(54 112 176)"/></g><g fill="#3f6256"><ellipse cx="124" cy="82" rx="15" ry="23" transform="rotate(48 124 82)"/><ellipse cx="68" cy="212" rx="14" ry="20" transform="rotate(-62 68 212)"/></g></g><path d="M38 236h92l-12 82a12 12 0 0 1-12 10H62a12 12 0 0 1-12-10z" fill="#5b2a4e"/><path d="M34 236h100" stroke="#3f1c36" stroke-width="11" stroke-linecap="round"/></svg>',
  mug: '<svg class="sw-wk-sill-mug" viewBox="0 0 120 110" aria-hidden="true" focusable="false"><path d="M82 44h12a17 17 0 0 1 0 34H82" fill="none" stroke="#cf9026" stroke-width="10"/><path d="M14 30h72v54a22 22 0 0 1-22 22H36a22 22 0 0 1-22-22z" fill="#e0a33b"/><path d="M14 52h72v9H14z" fill="#f8e7c4"/><ellipse cx="50" cy="30" rx="36" ry="7" fill="#8a560c"/></svg>'
};

export const week = ({demo}) => `${evening}

    <section class="sw-wk-tour" aria-labelledby="sw-tour-title"><div class="v-container">
      <header class="sw-wk-tour-head"><h2 id="sw-tour-title" data-arrive>Log a set. Watch&nbsp;it add up.</h2><p>A working sample of the app, with made-up entries. The day, the plan and the progress are a tab away.</p></header>
      <div class="sw-wk-book">${sill.mug}<div class="sw-wk-book-page" id="demo">${demo}</div>${growth(demo)}${sill.plant}</div>
    </div></section>`;
