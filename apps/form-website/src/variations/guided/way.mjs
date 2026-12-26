import { escapeHtml as e } from '../../shell.mjs';

// Below the walk: one path over three hills to the working example, then something to read
// and a last wide view. Hills are domes standing on a baseline, so they can swell from it.
const dome = (middle, width, height, base) => {
  const half = width / 2, left = middle - half, right = middle + half, top = base - height;
  return `M${left} ${base}C${left} ${base - height * .62} ${middle - half * .58} ${top} ${middle} ${top}S${right} ${base - height * .62} ${right} ${base}Z`;
};
// The same soft bell the hills above use.
const bell = (middle, width, height, base) => {
  const left = middle - width / 2, right = middle + width / 2, lean = width * .18, at = value => Number(value.toFixed(1));
  return `M${at(left)} ${base}C${at(left + lean)} ${at(base - height * .03)} ${at(left + lean)} ${base - height} ${middle} ${base - height}S${at(right - lean)} ${at(base - height * .03)} ${at(right)} ${base}`;
};
const hill = (middle, width, height, base, fill, extra = '') => `<g class="guided-y-hump" ${extra}><path d="${bell(middle, width, height, base)}Z" fill="${fill}"/></g>`;
const art = (name, box, body, attributes = '') => `<svg class="${name}" viewBox="${box}" aria-hidden="true" focusable="false" ${attributes}>${body}</svg>`;
// A crest is the top edge of a piece of land. The path is drawn along it and the ball rolls on it.
const crest = (line, fill) => art('guided-y-crest', '0 0 1440 120', `<path d="${line}V150H0Z" fill="${fill}"/><path class="guided-y-crest-line" data-crest d="${line}"/>`, 'preserveAspectRatio="none"');
const crests = [
  'M0 66C180 22 330 22 520 58S860 116 1060 92S1330 28 1440 46',
  'M0 84C140 44 300 40 470 66S800 112 1000 74S1300 20 1440 52',
  'M0 40C150 74 320 96 520 88S900 62 1100 70S1340 104 1440 82'
];

const ticks = Array.from({length: 7}, (_, index) => {
  const angle = Math.PI * index / 6, far = 186, near = index % 3 ? 170 : 160;
  return `M${(290 - Math.cos(angle) * near).toFixed(1)} ${(372 - Math.sin(angle) * near).toFixed(1)}L${(290 - Math.cos(angle) * far).toFixed(1)} ${(372 - Math.sin(angle) * far).toFixed(1)}`;
}).join('');
const rays = Array.from({length: 9}, (_, index) => `<path d="M0-88V-112" transform="rotate(${index * 40})"/>`).join('');
const dayScene = art('guided-y-scene guided-y-scene-day', '0 0 640 380', `
  <g class="guided-y-pop" style="--d:.24s;--sink:118px"><g transform="translate(494 170)" stroke="#ff9270" stroke-width="11" stroke-linecap="round"><circle r="66" fill="#ff9270" stroke="none"/>${rays}</g></g>
  ${hill(74, 260, 138, 380, '#93aef7', 'style="--d:.16s"')}
  <g class="guided-y-hump"><path d="${dome(290, 452, 250, 380)}" fill="var(--day)"/><path d="${ticks}" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/>
    <g class="guided-y-hand"><path d="M290 372V246" stroke="#14262e" stroke-width="10" stroke-linecap="round"/></g></g>
  <g class="guided-y-pop" style="--d:.34s;--sink:118px"><path d="M196 178V72" stroke="#14262e" stroke-width="7" stroke-linecap="round"/><path d="M200 76C226 62 240 90 272 74V124C240 140 226 112 200 126Z" fill="#9c3413"/></g>
  ${hill(530, 300, 112, 380, '#7ecb74', 'style="--d:.1s"')}
  <g class="guided-y-pop" style="--d:.42s;--sink:66px" stroke="#14262e" stroke-linecap="round"><path d="M492 252H568" stroke-width="9"/><path d="M496 230V274M564 230V274" stroke-width="17"/><path d="M478 240V264M582 240V264" stroke-width="13"/></g>`, 'data-spring');

const changeScene = art('guided-y-scene guided-y-scene-change', '0 0 640 380', `
  ${hill(560, 290, 104, 380, '#7ecb74', 'style="--d:.2s"')}
  <path class="guided-y-ghost" d="${bell(206, 440, 316, 380)}" fill="#fff" fill-opacity=".55" stroke="#46606b" stroke-width="4" stroke-dasharray="3 13" stroke-linecap="round"/>
  <g class="guided-y-hump guided-y-shrink"><path d="${bell(206, 440, 180, 380)}Z" fill="#93aef7"/></g>
  <text x="206" y="124" text-anchor="middle" class="guided-y-art-small">35 min</text>
  <text x="206" y="288" text-anchor="middle" class="guided-y-art-big">20 min</text>
  <g class="guided-y-pop guided-y-lean" style="--d:.38s"><path d="M486 380V214" stroke="#14262e" stroke-width="10" stroke-linecap="round"/><path d="M364 116Q364 94 386 94H594Q608 94 616 104L634 138Q642 152 634 166L616 200Q608 210 594 210H386Q364 210 364 188Z" fill="#fff"/><text x="386" y="140" class="guided-y-art-small">Why?</text><text x="386" y="180" class="guided-y-art-mid">Less time today</text></g>
  <g class="guided-y-pop" style="--d:.56s;--sink:30px"><circle cx="560" cy="296" r="34" fill="#14262e"/><path d="M547 283L536 295L548 306M538 295H562A13 13 0 0 1 562 320H552" transform="translate(6 -4)" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g>`, 'data-spring');

const days = [[106, 250, 112, '#ff9270'], [262, 270, 172, '#93aef7'], [410, 220, 92, '#fff4da'], [560, 290, 206, '#7ecb74'], [716, 240, 128, '#ff9270']];
const tops = days.map(([middle, , height]) => [middle, 330 - height]);
const flank = days[0][1], fall = days[4][1], tail = days[4][0] + fall / 2;
const thread = `M${days[0][0] - flank / 2} 330C${days[0][0] - flank * .32} 327 ${days[0][0] - flank * .32} ${tops[0][1]} ${tops[0].join(' ')}${tops.slice(1).map(([x, y], index) => `Q${(x + tops[index][0]) / 2} ${Math.min(y, tops[index][1]) - 74} ${x} ${y}`).join('')}C${tail - fall * .18} ${tops[4][1]} ${tail - fall * .18} 327 ${tail} 330`;
const threadScene = art('guided-y-scene guided-y-scene-thread', '0 0 820 330', `
  ${days.map(([middle, width, height, fill]) => `<g class="guided-y-hump" data-spring><path d="${bell(middle, width, height, 330)}Z" fill="${fill}"/>${[0, 1, 2].map(dot => `<circle cx="${middle + (dot - 1) * 22}" cy="${330 - height + 46}" r="6.5" fill="#14262e"/>`).join('')}</g>`).join('')}
  <path class="guided-y-thread" data-thread d="${thread}"/>`);

// Small company for the long stretches: they stand on the crest and spring up as the ball rolls by.
const tree = (x, height, fill) => `<path d="M${x} 200V${200 - height * .6}" stroke="#14262e" stroke-width="6" stroke-linecap="round"/><ellipse cx="${x}" cy="${(200 - height * .72).toFixed(1)}" rx="${(height * .27).toFixed(1)}" ry="${(height * .32).toFixed(1)}" fill="${fill}"/>`;
const bits = [
  [['3%', 300, `${hill(120, 240, 128, 200, '#7ecb74')}${hill(214, 180, 92, 200, '#5bb8b4', 'style="--d:.1s"')}`], ['39%', 200, `<g class="guided-y-pop">${tree(64, 140, '#7ecb74')}</g><g class="guided-y-pop" style="--d:.12s">${tree(118, 104, '#5bb8b4')}</g>`]],
  [['66%', 220, `<g class="guided-y-pop">${tree(60, 126, '#22602a')}</g><g class="guided-y-pop" style="--d:.1s">${tree(120, 178, '#5bb8b4')}</g><g class="guided-y-pop" style="--d:.2s">${tree(172, 112, '#22602a')}</g>`]],
  [['14%', 260, `${hill(130, 250, 118, 200, '#93aef7')}`]]
];
const company = index => bits[index].map(([left, width, body]) => art('guided-y-bit', `0 0 ${width} 200`, body, `style="left:${left};--w:${width}" data-spring`)).join('');

const steps = [
  ['day', dayScene, 'Begin with your day', 'Your goals, the time you have and the equipment around you are the starting point.'],
  ['change', changeScene, 'See what changed, and why', 'Every adjustment comes with its reason. You can look it over and put the details right.'],
  ['thread', threadScene, 'Keep the thread', 'Guided sessions and the sets you log join up with progress you can look back on.']
];
const lands = ['var(--g-land-1)', 'var(--g-land-2)', 'var(--g-land-3)'];
const onward = `<div class="guided-y-onward"><a class="guided-link" href="/variations/guided/how-it-works/">How Form is taking shape</a><a class="guided-link" href="/variations/guided/use-cases/">Explore other starting points</a></div>`;
const idea = `<section class="guided-y-idea" aria-labelledby="guided-y-idea-heading">
  ${art('guided-y-dawn', '0 0 1440 120', '<path d="M0 70C200 6 420 6 640 60S1050 118 1210 74S1390 26 1440 40V121H0Z" fill="var(--g-dawn)"/>', 'preserveAspectRatio="none"')}
  ${art('guided-y-cloud', '0 0 220 92', '<path d="M34 92A33 33 0 0 1 30 27 46 46 0 0 1 116 22 34 34 0 0 1 168 36 29 29 0 0 1 188 92Z" fill="#fff"/>')}
  <div class="guided-wrap guided-y-idea-top"><h2 id="guided-y-idea-heading">One path joins it all up</h2><p class="guided-lede">What Form is aiming for: your plan, your session and what you learn along the way, all connected.</p></div>
  <ol class="guided-y-lands">${steps.map(([name, scene, title, text], index) => `<li class="guided-y-land guided-y-land-${name}" style="--land:${lands[index]}">${company(index)}${scene}${crest(crests[index], lands[index])}<div class="guided-wrap"><div class="guided-y-land-copy"><h3>${title}</h3><p>${text}</p>${index === 2 ? onward : ''}</div></div></li>`).join('')}</ol>
</section>`;

const signs = [['today', 'Pick a day'], ['plan', 'Change the length'], ['workout', 'Mark a set'], ['coach', 'Read an answer'], ['progress', 'Look back']];
// Two boards of the app that need no pressing. Their facts are read from the example itself, so they always agree.
const bar = ([label, number, unit, share, hue], index) => `<li style="--v:${share};--d:${(index * .12).toFixed(2)}s;--hue:${hue}"><b>${number}<small>${unit}</small></b><i aria-hidden="true"></i><span>${label}</span></li>`;
const boards = demo => {
  const read = pattern => demo.match(pattern)?.[1] ?? '', minutes = read(/data-demo-duration>(\d+)</), movements = read(/data-demo-movements>(\d+)</);
  const names = [...demo.matchAll(/data-demo-day="(\w+)"/g)].map(match => match[1]), weeks = [...demo.matchAll(/<th scope="row">([^<]+)<\/th><td>(\d+)</g)];
  const most = Math.max(...weeks.map(week => Number(week[2]))), hues = ['var(--g-teal)', 'var(--g-coral)', 'var(--g-lake)'];
  return `<div class="guided-y-boards">
    <section class="guided-y-board guided-y-board-week" aria-labelledby="guided-y-week"><h3 id="guided-y-week">Your training week</h3><p><span data-week-movements>${movements}</span> movements each day. A made-up week.</p>
      <ol class="guided-y-hills" style="--tall:clamp(110px,12vw,168px)">${names.map((name, index) => bar([name, `<span data-week-minutes>${minutes}</span>`, 'min', (minutes / 45).toFixed(3), hues[index]], index)).join('')}</ol></section>
    <section class="guided-y-board guided-y-board-back" aria-labelledby="guided-y-back"><h3 id="guided-y-back">Looking back</h3><p>Three made-up weeks.</p>
      <ol class="guided-y-hills" style="--tall:clamp(96px,10vw,140px)">${weeks.map(([, label, count], index) => bar([label, count, 'sessions', (count / most).toFixed(3), ['var(--g-green)', 'var(--g-lake)', 'var(--g-coral)'][index]], index)).join('')}</ol></section>
  </div>`;
};
const example = demo => `<section class="guided-y-demo" id="demo" aria-labelledby="guided-y-demo-heading">
  <div class="guided-wrap guided-y-demo-grid">
    <div class="guided-y-demo-intro"><h2 id="guided-y-demo-heading">Have a look around</h2><p class="guided-lede">Today, Plan, Workout, Coach and Progress in one small working example. Nothing you do here is saved or sent.</p></div>
    <div class="guided-y-demo-stand"><div class="guided-y-signpost" role="group" aria-label="Try this in the example">${signs.map(([tab, label], index) => `<button type="button" data-demo-jump="${tab}" aria-current="${index === 0}"><span>${label}</span></button>`).join('')}</div>${demo}</div>
    ${boards(demo)}
  </div>
  ${art('guided-y-dawn', '0 0 1440 120', '<path d="M0 34C160 84 330 112 560 82S900 10 1130 34S1360 96 1440 78V150H0Z" fill="var(--v-bg)"/>', 'preserveAspectRatio="none"')}
</section>`;

// Covers follow the article they belong to, with the first drawing as the fallback.
const covers = {
  clearance: art('guided-y-cover', '0 0 720 380', `<path d="M0 0H720V380H0Z" fill="#ffe6dc"/><g class="guided-y-hump" style="--d:.05s"><path d="${bell(120, 589, 210, 380)}Z" fill="#ff9270"/></g><g class="guided-y-hump" style="--d:.15s"><path d="${bell(590, 666, 270, 380)}Z" fill="#7ecb74"/></g><path d="M360 380C410 340 470 330 500 290S560 210 590 200" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round" stroke-dasharray="1 30"/><g class="guided-y-hump" style="--d:.1s"><path d="${bell(330, 538, 84, 380)}Z" fill="#5bb8b4"/></g><g class="guided-y-pop" style="--d:.3s"><path d="M306 380V120" stroke="#14262e" stroke-width="13" stroke-linecap="round"/><path d="M214 60Q214 44 230 43L392 36Q408 35 409 51L416 206Q417 222 401 223L240 232Q224 233 223 217Z" fill="#fff"/><circle cx="312" cy="60" r="9" fill="#9c3413"/><path d="M250 106L376 100M252 138L380 132M254 170L322 167" stroke="#46606b" stroke-width="9" stroke-linecap="round"/></g>`, 'preserveAspectRatio="xMidYMax slice"'),
  week: art('guided-y-cover', '0 0 520 260', `<path d="M0 0H520V260H0Z" fill="#e5ebfe"/>${[70, 128, 46, 168, 58, 104, 34].map((height, index) => `<g class="guided-y-hump" style="--d:${(.05 + index * .05).toFixed(2)}s"><path d="${bell(52 + index * 69, 122, height, 214)}Z" fill="${['#93aef7', '#ff9270', '#c5d2fb', '#5bb8b4', '#c5d2fb', '#7ecb74', '#c5d2fb'][index]}"/></g>`).join('')}<path d="M0 212H520V260H0Z" fill="#fff"/>${[...'MTWTFSS'].map((day, index) => `<text x="${52 + index * 69}" y="246" text-anchor="middle" class="guided-y-art-day">${day}</text>`).join('')}`, 'preserveAspectRatio="xMidYMax slice"'),
  map: art('guided-y-cover', '0 0 420 320', `<path d="M0 0H420V320H0Z" fill="#d8f1ee"/><g class="guided-y-hump"><path d="${bell(330, 422, 190, 320)}Z" fill="#5bb8b4"/></g><g class="guided-y-pop" style="--d:.2s"><path d="M56 92L156 62V246L56 276Z" fill="#fff"/><path d="M156 62L256 92V276L156 246Z" fill="#e0f4da"/><path d="M256 92L356 62V246L256 276Z" fill="#fff"/><path d="M84 232C120 150 160 236 196 186S250 104 312 122" fill="none" stroke="#14262e" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 17"/><path d="M318 128C292 98 298 70 318 70S344 98 318 128Z" fill="#9c3413"/></g>`, 'preserveAspectRatio="xMidYMid slice"')
};
const coverFor = (href, index) => /clearance/.test(href) ? covers.clearance : /week/.test(href) ? covers.week : /map/.test(href) ? covers.map : Object.values(covers)[index % 3];
const reading = articles => `<section class="guided-y-reading" aria-labelledby="guided-y-reading-heading">
  <div class="guided-wrap"><div class="guided-y-reading-head"><h2 id="guided-y-reading-heading">Worth a read</h2><a class="guided-link" href="/variations/guided/journal/">The Form journal <span aria-hidden="true">→</span></a></div>
    <div class="guided-y-cards">${articles.map((article, index) => `<a class="guided-y-card guided-y-card-${['wide', 'post', 'sign'][index % 3]}" href="${e(article.href)}">${coverFor(article.href, index)}<div class="guided-y-card-copy"><h3>${e(article.title)}</h3><p>${e(article.description)}</p></div></a>`).join('')}</div>
  </div>
</section>`;

const closing = `<section class="guided-y-close" aria-labelledby="guided-y-close-heading">
  ${art('guided-y-dusk', '0 0 1440 760', `${hill(1330, 900, 330, 760, '#93aef7', 'style="--d:.1s"')}${hill(1120, 940, 600, 760, '#ff9270')}${hill(120, 900, 190, 760, '#5bb8b4', 'style="--d:.14s"')}${hill(620, 760, 150, 760, '#7ecb74', 'style="--d:.22s"')}<path data-crest d="M1120 160C1420.8 160 1420.8 742 1590 760" fill="none"/><path d="M0 706C190 654 420 652 640 694S1090 742 1240 702S1400 670 1440 678V790H0Z" fill="var(--g-ground)"/>`, 'preserveAspectRatio="xMaxYMax slice"')}
  <div class="guided-wrap"><h2 id="guided-y-close-heading">Today is a good place to <span class="guided-y-close-end">start<span class="guided-y-you" data-stop aria-hidden="true"><i></i></span></span></h2>
    <p class="guided-lede">Pick the day you are having and see the session change shape.</p>
    <a class="v-button" href="#main">Choose a day <span aria-hidden="true">↑</span></a>
    <p class="guided-small">Form is still being made. Sign-up is not open yet, so there is nothing to join.</p></div>
</section>`;

export const wayForward = ({ demo, articles }) => `<div class="guided-y-way" data-way>${idea}${example(demo)}</div>${reading(articles)}${closing}`;
