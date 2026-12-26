import {escapeHtml, safeHref} from '../../shell.mjs';
import {dial, scene} from '../../../public/still-reading.mjs';

/** Four thin rings on still water, three small lights on each: one for every sample set. The words say the same. */
function pond() {
  const n = value => Math.round(value * 10) / 10;
  const rings = [0, 1, 2, 3].map(row => {
    const rx = 138 + row * 41, ry = rx * .5;
    const lamps = [0, 1, 2].map(set => {
      const turn = (row * 47 + set * 120 - 150) * Math.PI / 180, x = Math.round(280 + rx * Math.cos(turn)), y = Math.round(146 + ry * Math.sin(turn));
      // Nearer lights are a little larger.
      const r = Math.round(9 + (y - 16) / 260 * 4);
      return `<g class="st-pond-lamp" transform="translate(${x} ${y})"><ellipse class="st-pond-rest" rx="${n(r * .62)}" ry="${n(r * .36)}"/><g class="st-pond-light"><ellipse class="st-pond-glow" rx="${n(r * 2.6)}" ry="${n(r * 1.25)}"/><path d="M${n(-r * .8)} ${n(r * .98)}h${n(r * 1.6)}"/><ellipse rx="${r}" ry="${n(r * .54)}"/></g></g>`;
    }).join('');
    return `<g class="st-pond-orbit" data-orbit="${row}"><ellipse class="st-pond-line" cx="280" cy="146" rx="${rx}" ry="${ry}"/>${lamps}</g>`;
  }).join('');
  return `<div class="st-pond-place"><div class="st-pond" data-pond><svg viewBox="0 0 560 296" aria-hidden="true" focusable="false"><g data-rings></g>${rings}</svg><p class="st-pond-words"><strong data-pond-count>12</strong><span data-pond-words>sets</span></p></div><p class="st-pond-hint" data-pond-hint>Four movements: goblet squat, dumbbell floor press, one-arm row and dead bug. Three sets of each.</p></div>`;
}

/** The plan and the progress, always in view. Choosing one turns the panel beside it to that screen. */
const glimpses = () => `<div class="st-glimpses">
        <button type="button" class="st-glimpse st-glimpse-plan" data-demo-jump="plan"><span class="st-glimpse-name">Plan</span><span class="st-glimpse-art" aria-hidden="true">${['Mon', 'Wed', 'Fri'].map(day => `<span><span class="st-demo-face">${dial(30, 60)}<b data-glimpse-minutes>30</b></span><small>${day}</small></span>`).join('')}</span><span class="st-glimpse-note">Three days, <span data-glimpse-minutes>30</span> minutes each</span></button>
        <button type="button" class="st-glimpse st-glimpse-progress" data-demo-jump="progress"><span class="st-glimpse-name">Progress</span><span class="st-glimpse-art" aria-hidden="true">${[2, 3, 2].map((sessions, week) => `<span><b>${sessions}</b><span class="st-stack">${'<i></i>'.repeat(sessions)}</span><small><span>Week </span>${week + 1}</small></span>`).join('')}<span><b data-glimpse-today>0</b><span class="st-glimpse-now">${dial(0, 12)}</span><small>Today</small></span></span><span class="st-glimpse-note"><span class="st-sr">Sessions each week: 2, 3 and 2. </span><span data-glimpse-note>Made-up weeks, then today</span></span></button>
      </div>`;

/** The working example. One kind of light on the page: a set that has been marked. */
export const workspace = ({demo}) => `<section class="st-workspace" aria-labelledby="st-workspace-title"><div class="v-container st-workspace-grid">
      <div class="st-try">
        <p class="st-kicker">A working example</p>
        <h2 id="st-workspace-title">Try a session.</h2>
        <p class="st-try-lede">This is a second made-up week, separate from the one above. Here Wednesday starts at 30 minutes. Mark a set and it lights up. Nothing is saved.</p>
      </div>
      ${pond()}
      <div id="demo">${demo}</div>
      ${glimpses()}
      <p class="st-try-more"><a class="st-link" href="/variations/still/use-cases/">Find your starting point</a><button type="button" class="st-link" data-demo-jump="coach">Read a sample answer</button></p>
    </div></section>`;

export function journal({articles = []}) {
  const papers = articles.map(item => {
    const slug = String(item.href).split('/').filter(Boolean).at(-1);
    return `<li class="st-paper"><a href="${escapeHtml(safeHref(item.href))}"><div class="st-paper-art">${scene(slug)}</div><div class="st-paper-words"><h3>${escapeHtml(item.title).replace(/\S+-\S+/g, '<span class="st-whole">$&</span>')}</h3><p>${escapeHtml(item.description)}</p></div></a></li>`;
  });
  return `<section class="st-journal" aria-labelledby="st-journal-title"><div class="v-container">
      <header class="st-journal-head"><div><p class="st-kicker">The Form journal</p><h2 id="st-journal-title">Slow reading.</h2></div><a class="st-link" href="/variations/still/journal/">All articles</a></header>
      <ul class="st-papers">${papers.join('')}</ul>
    </div></section>`;
}
