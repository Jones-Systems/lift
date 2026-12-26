import {escapeHtml, safeHref} from '../../shell.mjs';
import {scene} from '../../../public/still-reading.mjs';

/** Three lights on each of four rings, one for every sample set. The words beside it say the same. */
function pond() {
  const orbits = [0, 1, 2, 3].map(row => {
    const rx = 122 + row * 45, ry = rx * .6;
    const lamps = [0, 1, 2].map(set => {
      const turn = (row * 47 + set * 120 - 150) * Math.PI / 180, x = Math.round(280 + rx * Math.cos(turn)), y = Math.round(190 + ry * Math.sin(turn));
      const r = Math.round(13 + (y - 28) / 324 * 9);
      return `<g class="st-pond-lamp" transform="translate(${x} ${y})"><g><ellipse class="st-pond-shine" cy="${r + 9}" rx="${r * 1.5}" ry="${r * .9}"/><circle class="st-pond-rest" r="${r}"/><circle class="st-pond-light" r="${r}"/></g></g>`;
    }).join('');
    return `<g class="st-pond-orbit" data-orbit="${row}"><ellipse class="st-pond-line" cx="280" cy="190" rx="${rx}" ry="${ry}"/>${lamps}</g>`;
  }).join('');
  return `<div class="st-pond-place"><div class="st-pond" data-pond><svg viewBox="0 0 560 380" aria-hidden="true" focusable="false"><defs><radialGradient id="st-pond-lit" cx=".36" cy=".3" r=".82"><stop offset="0" stop-color="#fffdf4"/><stop offset=".42" stop-color="#f3cd83"/><stop offset="1" stop-color="#f4b48c"/></radialGradient><radialGradient id="st-pond-pale" cx=".36" cy=".3" r=".82"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#e4efec"/><stop offset="1" stop-color="#b9d3d3"/></radialGradient></defs><g data-rings></g>${orbits}</svg><p class="st-pond-words"><strong data-pond-count>12</strong><span data-pond-words>sample sets</span></p></div><p class="st-pond-hint" data-pond-hint>Each ring is a movement: goblet squat, dumbbell floor press, one-arm row, dead bug. Each light is one set.</p></div>`;
}

/** The plan and the progress, always in view. Tapping one turns the panel beside it to that screen. */
const glimpses = () => `<div class="st-glimpses">
        <button type="button" class="st-glimpse st-glimpse-plan" data-demo-jump="plan"><span class="st-glimpse-name">Plan</span><span class="st-glimpse-art" aria-hidden="true">${['Mon', 'Wed', 'Fri'].map(day => `<span><b data-glimpse-minutes>30</b><i></i><small>${day}</small></span>`).join('')}</span><span class="st-glimpse-note">Three days, <span data-glimpse-minutes>30</span> minutes each</span></button>
        <button type="button" class="st-glimpse st-glimpse-progress" data-demo-jump="progress"><span class="st-glimpse-name">Progress</span><span class="st-glimpse-art" aria-hidden="true">${[2, 3, 2].map((sessions, week) => `<span><b>${sessions}</b>${'<i></i>'.repeat(sessions)}<small><span>Week </span>${week + 1}</small></span>`).join('')}</span><span class="st-glimpse-note"><span class="st-sr">2, 3 and 2 sessions. </span>Three made-up weeks, <span data-glimpse-sets>12 sets to mark</span></span></button>
      </div>`;

/** The working example. The pond holds one light for every sample set. */
export const workspace = ({demo}) => `<section class="st-workspace" aria-labelledby="st-workspace-title"><div class="v-container st-workspace-grid">
      <div class="st-try">
        <p class="st-kicker">Try it here</p>
        <h2 id="st-workspace-title">Give it a gentle try.</h2>
        <p class="st-try-lede">One made-up week, with its workout, plan and progress. Mark a set and watch it light up. Nothing is saved.</p>
      </div>
      ${pond()}
      ${glimpses()}
      <div id="demo">${demo}</div>
      <p class="st-try-more"><a class="st-link" href="/variations/still/use-cases/">Find your starting point</a><button type="button" class="st-link" data-demo-jump="coach">Read a sample answer</button></p>
    </div></section>`;

export function journal({articles = []}) {
  const papers = articles.map(item => {
    const slug = String(item.href).split('/').filter(Boolean).at(-1);
    return `<li class="st-paper"><a href="${escapeHtml(safeHref(item.href))}"><div class="st-paper-art">${scene(slug)}</div><div class="st-paper-words"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.description)}</p></div></a></li>`;
  });
  return `<section class="st-journal" aria-labelledby="st-journal-title"><div class="v-container">
      <header class="st-journal-head"><div><p class="st-kicker">The Form journal</p><h2 id="st-journal-title">Slow reading.</h2></div><a class="st-link" href="/variations/still/journal/">All articles</a></header>
      <ul class="st-papers">${papers.join('')}</ul>
    </div></section>`;
}
