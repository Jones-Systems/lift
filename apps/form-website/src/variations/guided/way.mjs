import { escapeHtml as e } from '../../shell.mjs';

// Below the walk: one path through a calm landscape to the working example, then something to
// read and a last wide view. Everything is drawn like a printed walking map: ridges with light
// from above and fine contour lines. A hill stands on a baseline, so it can grow from it.
const whole = value => Math.round(value);
/** A soft line through points. */
const flow = points => points.slice(1).reduce((line, [x, y], index) => {
  const [a, b] = points[index], before = points[index - 1] ?? points[index], after = points[index + 2] ?? points[index + 1];
  return `${line}C${whole(a + (x - before[0]) / 6)} ${whole(b + (y - before[1]) / 6)} ${whole(x - (after[0] - a) / 6)} ${whole(y - (after[1] - b) / 6)} ${x} ${y}`;
}, `M${points[0].join(' ')}`);
/** The same ridge again and again, each time nearer to one spot at its foot, as contour lines run on a map. */
const relief = (points, [x, y], steps = [.85, .7, .56, .43, .31]) => steps.map(step => flow(points.map(([a, b]) => [whole(x + (a - x) * step), whole(y + (b - y) * step)]))).join('');
const light = '<defs><linearGradient id="guided-y-light" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".42"/><stop offset=".75" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>';
/** One hill: `points` run along its top from foot to foot, `core` is where its contours gather. */
const hill = (points, base, fill, core, extra = '', more = '') => {
  const shape = `${flow(points)}L${points.at(-1)[0]} ${base}H${points[0][0]}Z`;
  return `<g class="guided-y-hump" ${extra}><path d="${shape}" fill="${fill}"/><path d="${shape}" fill="url(#guided-y-light)"/>${core ? `<path class="guided-y-contour" d="${relief(points, [core, base])}"/>` : ''}${more}</g>`;
};
const art = (name, box, body, attributes = 'aria-hidden="true"') => `<svg class="${name}" viewBox="${box}" focusable="false" ${attributes}>${body}</svg>`;
const ground = (name, line, fill) => art(name, '0 0 1440 120', `<path d="${line}V150H0Z" fill="${fill}"/>`, 'aria-hidden="true" preserveAspectRatio="none"');
const note = (x, y, text, extra = '') => `<text x="${x}" y="${y}" ${extra}>${text}</text>`;
const mark = (x, y, extra = '') => `<circle class="guided-y-mark" cx="${x}" cy="${y}" r="8" ${extra}/>`;
/** Whatever stands on a hill `up` units above the baseline goes up and down with it, so the picture is true at every height. */
const riding = (up, body) => `<g class="guided-y-riding" style="--up:${whole(up)}">${body}</g>`;

// Each step stands on its own ground: words and picture side by side above one crest, which is the top
// edge of the land that follows. The path is drawn along it and the ball rolls on it.
const crest = (line, fill) => art('guided-y-crest', '0 0 1440 120', `<path d="${line}V150H0Z" fill="${fill}"/><path class="guided-y-crest-line" data-crest d="${line}"/>`, 'aria-hidden="true" preserveAspectRatio="none"');
const crests = [
  'M0 66C180 22 330 22 520 58S860 116 1060 92S1330 28 1440 46',
  'M0 84C140 44 300 40 470 66S800 112 1000 74S1300 20 1440 52',
  'M0 40C150 74 320 96 520 88S900 62 1100 70S1340 104 1440 82'
];

// Your day. The goal is the summit, the time is how far you go today, the equipment is what is near by.
const summit = [[-70, 430], [20, 408], [104, 352], [176, 262], [250, 172], [326, 118], [398, 104], [468, 136], [540, 216], [620, 314], [706, 388], [800, 430]];
const near = [[352, 430], [440, 392], [530, 342], [620, 318], [708, 330], [800, 372], [880, 430]];
const dayScene = art('guided-y-scene guided-y-scene-day', '0 0 760 430', `
  ${hill(summit, 430, 'var(--day)', 420, '', '<path class="guided-y-way-up" d="M176 262C226 262 270 246 274 218S246 176 268 152S352 122 398 104"/>')}
  ${hill(near, 430, 'var(--day)', 690)}
  ${riding(326, `${mark(398, 104)}${note(398, 72, 'Your goal', 'text-anchor="middle"')}`)}
  ${riding(168, `${mark(176, 262)}${note(156, 256, 'you have', 'text-anchor="end"')}${note(156, 256, 'The time', 'text-anchor="end" dy="-1.15em"')}`)}
  ${riding(110, `${mark(658, 320)}${note(660, 292, 'around you', 'text-anchor="middle"')}${note(660, 292, 'Equipment', 'text-anchor="middle" dy="-1.15em"')}`)}`, 'data-spring role="img" aria-label="A hill with three places marked: your goal, the time you have and the equipment around you."');

// The same hill, smaller, with the reason written beside it.
const planned = [[-14, 400], [50, 384], [108, 308], [160, 186], [214, 104], [274, 78], [338, 112], [396, 210], [452, 322], [510, 386], [566, 400]];
const today = planned.map(([x, y]) => [x, whole(400 - (400 - y) * .57)]);
const changeScene = art('guided-y-scene guided-y-scene-change', '0 0 760 400', `
  <g class="guided-y-hump"><path class="guided-y-planned" d="${flow(planned)}"/></g>
  ${hill(today, 400, 'var(--g-coral)', 330)}
  ${riding(322, note(274, 58, '35 min planned', 'text-anchor="middle"'))}${riding(50, note(270, 296, '20 min today', 'text-anchor="middle" class="guided-y-note-big"'))}
  ${riding(239, `<path class="guided-y-lead" d="M364 160C390 146 412 142 438 142"/>${mark(362, 161)}${note(450, 150, 'For example', 'class="guided-y-note-soft" dy="-1.25em"')}${note(450, 150, 'Less time today')}`)}`, 'data-spring role="img" aria-label="For example: 35 minutes planned, 20 minutes today, because there is less time today."');

// Past weeks. Every session adds to the same rising ridge, so each week starts where the last one ended.
const threadScene = demo => {
  const weeks = [...demo.matchAll(/<th scope="row">([^<]+)<\/th><td>(\d+)</g)].map(match => [match[1], Number(match[2])]), each = 250 / weeks.reduce((sum, week) => sum + week[1], 0);
  let height = 26;
  const tops = weeks.map(([name, count], index) => [name, count, 190 + index * 235, whole(350 - (height += count * each))]);
  const ridge = [[-20, 350], [40, 344], ...tops.flatMap(([, , x, y], index) => [[x - 78, whole(y + 26 + (index ? 14 : 0))], [x, y], [x + 62, y + 4]]), [860, 176], [930, 268], [1000, 336], [1060, 350]];
  return art('guided-y-scene guided-y-scene-thread', '0 0 1000 350', `
  ${hill(ridge, 350, 'var(--g-teal)', 760, '', `<path class="guided-y-thread" d="${flow(ridge)}"/>`)}<path class="guided-y-guide" data-thread d="${flow(ridge)}"/>
  ${tops.map(([name, count, x, y], index) => riding(350 - y, `${mark(x, y, 'data-stop')}${note(x + (index - 1) * 20, y - 16, name, 'text-anchor="middle" dy="-2.3em"')}${note(x + (index - 1) * 20, y - 16, `${count} sessions`, 'text-anchor="middle" class="guided-y-note-soft" dy="-1.1em"')}`)).join('')}`, `data-spring role="img" aria-label="An example of three weeks on one rising line: ${tops.map(([name, count]) => `${name}, ${count} sessions`).join('; ')}."`);
};

// Grasses at the edge of the path.
const blades = (seed, tall) => Array.from({length: 8}, (_, index) => {
  const lean = (index - 2.4) * 5 + Math.sin(seed + index * 2) * 4, height = tall * (1 - Math.abs(index - 3.5) * .13 - Math.abs(Math.sin(seed + index)) * .16), foot = 28 + index * 4;
  return `M${foot} 120Q${whole(foot + lean * .1)} ${whole(120 - height * .62)} ${whole(foot + lean)} ${whole(120 - height)}`;
}).join('');
const grass = (left, seed, tall) => art('guided-y-grass', '0 0 90 120', `<path d="${blades(seed, tall)}"/>`, `aria-hidden="true" style="left:${left}"`);

const steps = demo => [
  ['day', dayScene, 'Begin with your day', 'Your goals, the time you have and the equipment around you are the starting point.', grass('31%', 1, 74)],
  ['change', changeScene, 'See what changed, and why', 'Every adjustment comes with its reason. You can look it over and put the details right.', grass('70%', 4, 66)],
  ['thread', threadScene(demo), 'Keep the thread', 'Guided sessions and the sets you log join up with progress you can look back on.', '']
];
const far = art('guided-y-far', '0 0 1440 460', `
  <path d="${flow([[-20, 300], [150, 262], [330, 282], [520, 214], [700, 246], [880, 150], [1060, 186], [1230, 104], [1460, 170]])}V460H-20Z" fill="#eaf0ed"/>
  <path d="${flow([[-20, 384], [180, 350], [380, 366], [600, 318], [800, 340], [1010, 262], [1210, 304], [1460, 250]])}V460H-20Z" fill="#dfe9e5"/>`, 'aria-hidden="true" preserveAspectRatio="xMidYMax slice"');
const onward = `<div class="guided-y-onward"><a class="guided-link" href="/variations/guided/how-it-works/">How Form is taking shape</a><a class="guided-link" href="/variations/guided/use-cases/">Explore other starting points</a></div>`;
const idea = demo => `<section class="guided-y-idea" aria-labelledby="guided-y-idea-heading">
  <svg class="guided-y-defs" aria-hidden="true" focusable="false">${light}</svg>
  <div class="guided-wrap guided-y-idea-top"><h2 id="guided-y-idea-heading">One path joins it all up</h2><p class="guided-lede">What Form is aiming for: your plan, your session and what you learn along the way, all connected.</p></div>
  <ol class="guided-y-lands">${steps(demo).map(([name, scene, title, text, tuft], index) => `<li class="guided-y-land guided-y-land-${name}" style="--land:${index ? `var(--g-land-${index})` : 'transparent'}">${index ? '' : far}${scene}${tuft}${crest(crests[index], `var(--g-land-${index + 1})`)}<div class="guided-wrap"><div class="guided-y-land-copy"><h3>${title}</h3><p>${text}</p>${index === 2 ? onward : ''}</div></div></li>`).join('')}</ol>
</section>`;

// The plan and the progress of the example, in view without a press. Their facts are read from the example itself, so they always agree.
const bar = ([label, number, share], index) => `<li style="--v:${share};--d:${(index * .08).toFixed(2)}s"><b>${number}</b><i aria-hidden="true"></i><span>${label}</span></li>`;
const glance = demo => {
  const minutes = demo.match(/data-demo-duration>(\d+)</)?.[1] ?? '';
  const names = [...demo.matchAll(/data-demo-day="(\w+)"/g)].map(match => match[1].slice(0, 3)), weeks = [...demo.matchAll(/<th scope="row">([^<]+)<\/th><td>(\d+)</g)];
  const most = Math.max(...weeks.map(week => Number(week[2])));
  return `<section class="guided-y-glance" aria-labelledby="guided-y-glance-heading"><h3 id="guided-y-glance-heading">The same example at a glance</h3>
    <div class="guided-y-views"><div><h4>Plan</h4><p>Minutes each day</p><ol class="guided-y-hills">${names.map((name, index) => bar([name, `<span data-week-minutes>${minutes}</span>`, (minutes / 45).toFixed(3)], index)).join('')}</ol></div>
    <div><h4>Progress</h4><p>Sessions each week</p><ol class="guided-y-hills guided-y-hills-back">${weeks.map(([, label, count], index) => bar([label, count, (count / most).toFixed(3)], index)).join('')}</ol></div></div>
  </section>`;
};
const example = demo => `<section class="guided-y-demo" id="demo" aria-labelledby="guided-y-demo-heading">
  <div class="guided-wrap guided-y-demo-grid">
    <div class="guided-y-demo-intro"><h2 id="guided-y-demo-heading">See the rest of Form</h2><p class="guided-lede">Pick a day, change the length, mark a set, read an answer or look back. It is a small made-up example, and nothing you do here is saved or sent.</p></div>
    ${demo}
    ${glance(demo)}
  </div>
  ${ground('guided-y-rim', 'M0 34C160 84 330 112 560 82S900 10 1130 34S1360 96 1440 78', 'var(--v-bg)')}
</section>`;

// Printed covers. Each follows the article it belongs to, with the first as the fallback.
const rings = (x, y, wide, tall, count) => Array.from({length: count}, (_, ring) => {
  const size = 1 - ring / (count + .6), points = Array.from({length: 13}, (_, index) => {
    const angle = Math.PI * index / 6, reach = size * (1 + .13 * Math.sin(2 * angle + .7) + .07 * Math.sin(3 * angle + 2 + ring * .16));
    return [whole(x + ring * wide * .035 + Math.cos(angle) * wide * reach), whole(y - ring * tall * .03 + Math.sin(angle) * tall * reach)];
  });
  return `${flow(points)}Z`;
}).join('');
const rise = (middle, width, height, base) => [[-.5, 0], [-.36, .1], [-.24, .46], [-.12, .87], [0, 1], [.12, .87], [.24, .46], [.36, .1], [.5, 0]].map(([x, y]) => [whole(middle + x * width), whole(base - y * height)]);
const covers = {
  clearance: art('guided-y-cover', '0 0 720 400', `<path d="M0 0H720V400H0Z" fill="#f4ebe1"/>${hill([[-40, 400], [60, 306], [180, 262], [320, 282], [470, 206], [600, 180], [760, 252]], 400, '#ecd3c1', 0)}<g><path d="M206 74H398V330H206Z" fill="#fff"/><path d="M232 114H330M232 148H370M232 172H364M232 196H370M232 220H340" fill="none" stroke="#46606b" stroke-width="3" stroke-linecap="round" opacity=".6"/></g>${hill([[180, 400], [300, 346], [440, 262], [560, 222], [680, 250], [790, 320]], 400, '#dba384', 610, 'style="--d:.08s"')}${hill([[-60, 400], [40, 332], [170, 292], [320, 316], [480, 368], [600, 400]], 400, '#d08a68', 160, 'style="--d:.16s"')}`, 'aria-hidden="true" preserveAspectRatio="xMidYMax slice"'),
  week: art('guided-y-cover', '0 0 520 260', `<path d="M0 0H520V260H0Z" fill="#e4eeeb"/>${[62, 98, 44, 116, 54, 84, 36].map((height, index) => hill(rise(52 + index * 69, 190, height, 208), 208, index % 2 ? '#7fb1ac' : '#bcd4d0', 0, `style="--d:${(index * .04).toFixed(2)}s"`)).join('')}<path d="M0 207H520V260H0Z" fill="#f6f8f6"/>${[...'MTWTFSS'].map((day, index) => note(52 + index * 69, 243, day, 'text-anchor="middle"')).join('')}`, 'aria-hidden="true" preserveAspectRatio="xMidYMax slice"'),
  map: art('guided-y-cover', '0 0 420 320', `<path d="M0 0H420V320H0Z" fill="#e3ead9"/><g fill="none" stroke="#3b5a30" stroke-opacity=".34" stroke-width="1.6"><path d="${rings(286, 118, 236, 170, 8)}"/><path d="${rings(66, 300, 170, 120, 6)}"/></g><path class="guided-y-route" d="M118 254C156 258 152 212 184 204S226 214 240 172 270 124 300 118"/>${mark(118, 254)}${mark(300, 118)}`, 'aria-hidden="true" preserveAspectRatio="xMidYMid slice"')
};
const coverFor = (href, index) => /clearance/.test(href) ? covers.clearance : /week/.test(href) ? covers.week : /map/.test(href) ? covers.map : Object.values(covers)[index % 3];
const reading = articles => `<section class="guided-y-reading" aria-labelledby="guided-y-reading-heading">
  <div class="guided-wrap"><div class="guided-y-reading-head"><h2 id="guided-y-reading-heading">Worth a read</h2><a class="guided-link" href="/variations/guided/journal/">The Form journal <span aria-hidden="true">→</span></a></div>
    <div class="guided-y-cards">${articles.map((article, index) => `<a class="guided-y-card guided-y-card-${['wide', 'side', 'last'][index % 3]}" href="${e(article.href)}">${coverFor(article.href, index)}<div class="guided-y-card-copy"><h3>${e(article.title)}</h3><p>${e(article.description)}</p></div></a>`).join('')}</div>
  </div>
</section>`;

const fell = [[560, 700], [690, 668], [800, 590], [890, 468], [980, 330], [1068, 232], [1160, 196], [1252, 236], [1346, 340], [1450, 452], [1560, 540]];
const closing = `<section class="guided-y-close" aria-labelledby="guided-y-close-heading">
  ${art('guided-y-dusk', '0 0 1440 700', `${hill([[500, 700], [700, 590], [880, 452], [1050, 372], [1230, 272], [1390, 232], [1560, 280]], 700, '#dce7e4', 0, 'style="--d:.06s"')}${hill([[-60, 700], [80, 560], [260, 506], [440, 552], [640, 640], [800, 700]], 700, '#cfdfdb', 0, 'style="--d:.04s"')}${hill(fell, 700, '#8dbab4', 1230)}${hill([[840, 700], [1000, 622], [1160, 512], [1300, 456], [1450, 470], [1560, 520]], 700, '#6aa39e', 1390, 'style="--d:.1s"')}${hill([[-240, 700], [-60, 612], [120, 584], [300, 602], [500, 650], [700, 700]], 700, '#4f8a86', 80, 'style="--d:.14s"')}<path class="guided-y-guide" data-slope d="${flow(fell.slice(0, 7))}"/><path d="M0 646C190 594 420 592 640 634S1090 682 1240 642S1400 610 1440 618V730H0Z" fill="var(--g-ground)"/>`, 'aria-hidden="true" preserveAspectRatio="xMaxYMax slice"')}
  <div class="guided-wrap"><h2 id="guided-y-close-heading">Today is a good place to <span class="guided-y-close-end">start<span class="guided-y-you" aria-hidden="true"></span></span></h2>
    <p class="guided-lede">Pick the day you are having and see the session change shape.</p>
    <a class="v-button" href="#main">Choose a day <span aria-hidden="true">↑</span></a>
    <p class="guided-small">Form is still being made. Sign-up is not open yet, so there is nothing to join.</p></div>
</section>`;

export const wayForward = ({ demo, articles }) => `<div class="guided-y-way" data-way>${idea(demo)}${example(demo)}</div>${reading(articles)}${closing}`;
