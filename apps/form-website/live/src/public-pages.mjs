import { escapeHtml as e } from '../../src/shell.mjs';
export const squat = `<svg viewBox="0 0 320 168" aria-hidden="true" focusable="false"><path fill="var(--form-art-mat)" d="M24 146C19 132 62 121 150 119C226 117 296 112 305 122C313 133 291 149 216 155C142 161 30 159 24 146Z"/><path stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="var(--form-art-trousers)" stroke-width="23" d="M151 94L127 114"/><path stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="var(--form-art-trousers)" stroke-width="18" d="M127 114L135 139"/><path stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="var(--form-art-trousers)" stroke-width="23" d="M156 94L198 116"/><path stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="var(--form-art-trousers)" stroke-width="18" d="M198 116L204 139"/><path stroke-linecap="round" stroke-linejoin="round" fill="var(--form-art-trousers)" d="M136 92C136 84 146 80 158 81C168 82 172 88 170 96C168 104 158 107 149 106C140 105 136 100 136 92Z"/><rect stroke-linecap="round" stroke-linejoin="round" x="119" y="138" width="32" height="10" rx="5" fill="var(--form-art-shoe)"/><rect stroke-linecap="round" stroke-linejoin="round" x="192" y="138" width="32" height="10" rx="5" fill="var(--form-art-shoe)"/><path stroke-linecap="round" stroke-linejoin="round" fill="var(--form-art-shirt)" stroke="var(--form-art-shirt)" stroke-width="6" d="M161 49C171 44 183 45 190 51L183 89C171 95 153 96 140 91Z"/><path stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="var(--form-art-skin)" stroke-width="9" d="M181 40L178 48"/><circle stroke-linecap="round" stroke-linejoin="round" cx="184" cy="31" r="14" fill="var(--form-art-skin)"/><path stroke-linecap="round" stroke-linejoin="round" fill="var(--form-art-shoe)" d="M170 30C170 21 177 16 186 17C193 18 197 22 198 27C191 25 184 26 178 30C176 34 175 38 173 40C171 37 170 34 170 30Z"/><path stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="var(--form-art-shirt)" stroke-width="14" d="M176 57L188 77"/><path stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="var(--form-art-skin)" stroke-width="11" d="M189 79L199 66"/><rect stroke-linecap="round" stroke-linejoin="round" x="190" y="57" width="7" height="14" rx="2" fill="var(--form-art-shoe)"/><rect stroke-linecap="round" stroke-linejoin="round" x="207" y="57" width="7" height="14" rx="2" fill="var(--form-art-shoe)"/><rect stroke-linecap="round" stroke-linejoin="round" x="196" y="62" width="12" height="4" fill="var(--form-art-shoe)"/><circle stroke-linecap="round" stroke-linejoin="round" cx="202" cy="65" r="5.5" fill="var(--form-art-skin)"/></svg>`;
const line = (d) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const icon = {
  arrow: line('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  menu: line('<path d="M4 8h16M4 16h16"/>'),
  down: line('<path d="m6 9 6 6 6-6"/>'),
};
const mat =
  '<path fill="var(--form-art-mat)" d="M28 168c-6-14 38-28 126-31 80-3 134-7 144 4 9 12-14 29-92 36-76 7-172 7-178-9Z"/>';
const wrap = (body) =>
  `<svg viewBox="0 0 320 200" aria-hidden="true" preserveAspectRatio="xMidYMax slice">${mat}${body}</svg>`;
const S = 'var(--form-art-shirt)',
  T = 'var(--form-art-trousers)',
  K = 'var(--form-art-shoe)',
  N = 'var(--form-art-skin)',
  P = 'var(--form-surface)',
  L = 'var(--form-line)';
export const scenes = {
  'strength-beginners': [
    '',
    wrap(
      `<rect x="96" y="112" width="26" height="46" rx="8" fill="${T}"/><rect x="82" y="120" width="14" height="30" rx="6" fill="${T}"/><rect x="198" y="106" width="26" height="46" rx="8" fill="${T}"/><rect x="224" y="114" width="14" height="30" rx="6" fill="${T}"/><path d="M120 136 200 129" stroke="${K}" stroke-width="10" stroke-linecap="round"/><circle cx="160" cy="78" r="25" fill="${S}"/>`,
    ),
  ],
  'everyday-longevity': [
    'scene--mat',
    wrap(
      `<path d="M86 52h148v98H86z" fill="${P}"/><path d="M86 52h148v24H86z" fill="${T}"/>${[0, 1, 2, 3, 4, 5, 6].map((i) => `<circle cx="${100 + i * 20}" cy="98" r="6.500" fill="${[1, 3, 5].includes(i) ? S : L}"/><circle cx="${100 + i * 20}" cy="124" r="6.500" fill="${[0, 4].includes(i) ? N : L}"/>`).join('')}<path d="M112 42v18M208 42v18" stroke="${K}" stroke-width="6" stroke-linecap="round"/>`,
    ),
  ],
  'weight-management': [
    'scene--sel',
    wrap(
      `<path d="M92 150c12-54 40-20 56-52s34-42 74-38" fill="none" stroke="${K}" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 14"/><circle cx="92" cy="150" r="13" fill="${N}"/><circle cx="148" cy="98" r="13" fill="${S}"/><path d="M222 24c14 0 24 10 24 23 0 16-24 38-24 38s-24-22-24-38c0-13 10-23 24-23Z" fill="${T}"/><circle cx="222" cy="47" r="8" fill="${P}"/>`,
    ),
  ],
  'after-physical-therapy': [
    'scene--warm',
    wrap(
      `<rect x="106" y="40" width="108" height="118" rx="10" fill="${T}"/><rect x="116" y="54" width="88" height="94" rx="4" fill="${P}"/><rect x="140" y="32" width="40" height="18" rx="7" fill="${K}"/><path d="M130 78h60M130 96h44M130 114h52" stroke="${L}" stroke-width="7" stroke-linecap="round"/><path d="m128 131 6 6 12-13" fill="none" stroke="${T}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
    ),
  ],
  'return-after-illness': [
    '',
    wrap(
      `<path d="M108 158V40h72v118z" fill="${P}"/><path d="M108 40h72v118h-72z" fill="none" stroke="${K}" stroke-width="6"/><path d="M180 40l46 16v112l-46-10z" fill="${S}"/><circle cx="190" cy="106" r="4.500" fill="${K}"/><circle cx="144" cy="82" r="18" fill="var(--form-glow-warm)"/>`,
    ),
  ],
  'joint-aware-movement': [
    'scene--sel',
    wrap(
      `<path d="M66 158h188l-62-54h-36z" fill="${T}"/><path d="M156 104V52 M192 104V52" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M84 132V84l72-32M236 132V84l-44-32" fill="none" stroke="${S}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`,
    ),
  ],
  'recovery-consistency': [
    'scene--mat',
    wrap(
      `<path d="M80 156c0-24 12-32 30-32h104c18 0 28 10 28 32Z" fill="${T}"/><rect x="88" y="104" width="62" height="28" rx="13" fill="${P}"/><path d="M214 34a30 30 0 1 0 22 48 26 26 0 0 1-22-48Z" fill="${S}"/>`,
    ),
  ],
};
export const scene = (id, extra = '') =>
  `<div class="scene ${(scenes[id] ?? scenes['strength-beginners'])[0]} ${extra}">${(scenes[id] ?? scenes['strength-beginners'])[1]}</div>`;
const nav = [
  ['studio', 'Studio'],
  ['blog', 'Journal'],
  ['pricing', 'Pricing'],
];
export const status = '<span class="status status--soon">In development</span>';
export function page(
  title,
  body,
  {
    active = '',
    head = '',
    foot = true,
    theme = 'daylight',
    script = 'public-interactions',
    member = false,
    freeRelease = false,
  } = {},
) {
  const me = member
    ? `<a class="link" href="/account/"${active === 'account' ? ' aria-current="page"' : ''}>Account</a>`
    : `<a class="link" href="/login/"${active === 'login' ? ' aria-current="page"' : ''}>Sign in</a>`;
  const links = (freeRelease ? [['privacy', 'Privacy'], ['terms', 'Terms'], ['support', 'Get help']] : nav)
    .map(([k, l]) => `<a href="/${k}/"${k === active ? ' aria-current="page"' : ''}>${l}</a>`)
    .join('');
  return `<!doctype html><html lang="en" data-form-theme="${theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${e(title)} · Form</title>
<link rel="icon" href="/assets/form.svg" type="image/svg+xml">
${['tokens', 'base', 'public'].map((name) => `<link rel="stylesheet" href="/assets/styles/${name}.css">`).join('')}</head><body>
<a class="skip" href="#main">Skip to content</a>
<header class="head"><div class="wrap"><a class="mark" href="/" aria-label="Form home">form</a><nav aria-label="Main">${links}</nav>${freeRelease ? '' : `<div class="acts">${me}<a class="btn btn--compact" href="/app/">Open app</a></div>`}<details class="menu"><summary>${icon.menu.replace('<svg', '<svg width="20" height="20"')} Menu</summary><nav aria-label="Main, small screens">${links}${freeRelease ? '' : '<a href="/app/">Open app</a>'}</nav></details></div>${head}</header>
<main id="main" tabindex="-1">${body}</main>
${freeRelease ? `<footer class="foot"><div class="wrap"><a class="mark" href="/">form</a>${links}</div></footer>` : foot ? `<footer class="foot"><div class="wrap"><div class="stack"><a class="mark" href="/">form</a><p>Strength training that fits the day you’ve got.</p></div><div><h2>Explore</h2><ul class="list"><li><a href="/app/">Workouts</a></li><li><a href="/app/">Open app</a></li><li><a href="/pricing/">Pricing</a></li></ul></div><div><h2>Read</h2><ul class="list"><li><a href="/blog/">Journal</a></li><li><a href="/blog/compose/">Write an article</a></li><li><a href="/studio/">Themes</a></li></ul></div><div><h2>Help</h2><ul class="list"><li><a href="/account/">Account</a></li><li><a href="/login/">Sign in</a></li><li><a href="/signup/">Create account</a></li><li><a href="/privacy/">Privacy</a></li><li><a href="/terms/">Terms</a></li></ul></div><p class="fine t-meta">Form is in development. It offers general exercise information. It doesn’t diagnose or treat anything, and it isn’t a substitute for medical care.</p></div></footer>` : ''}${script && !freeRelease ? `<script type="module" src="/assets/${script}.mjs"></script>` : ''}</body></html>`;
}
const select = (id, label, options, value) =>
  `<span class="pickwrap"><label class="sr" for="${id}">${label}</label><select disabled class="pick" id="${id}">${options.map(([v, t]) => `<option value="${v}"${v === value ? ' selected' : ''}>${t}</option>`).join('')}</select>${icon.down}</span>`;
const lights = {
  sunrise: ['Sunrise Mat', 'Peach sky, berry actions, first light.'],
  citrus: ['Citrus Studio', 'Lime mat, orange shirt, wide-awake morning.'],
  daylight: ['Open Mat Daylight', 'Noon sun on the mat. The Form default.'],
  coastal: ['Coastal Aqua', 'Sea-glass mat, coral shirt, open water.'],
  swiss: ['Warm Swiss', 'Cobalt, vermilion and yellow on warm white. Tighter corners.'],
  terracotta: ['Terracotta Clay', 'Late sun on a clay court, sage shirt.'],
  evening: ['Evening Slate', 'Lamp-lit slate for late sessions. The one dark preset.'],
};
function lightPicker() {
  return `<section class="section light"><div class="wrap"><h2 class="t-section">Pick your light</h2><p class="t-lede">Seven themes, from first light to late lamp.</p>
<fieldset class="arc"><legend class="sr">Theme</legend>
<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M4 92A46 80 0 0 1 96 92" fill="none" stroke="var(--form-control-border)" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-dasharray="2 7"/></svg>
${Object.entries(lights)
  .map(
    ([id, [name, note]]) =>
      `<label data-form-theme="${id}"><input type="radio" name="light" value="${id}" aria-label="${e(name)}" data-note="${e(note)}"${id === 'daylight' ? ' checked' : ''}><i></i></label>`,
  )
  .join('')}</fieldset>
<output><b class="t-small" data-light-name>Open Mat Daylight</b><span class="t-meta" data-light-note>${e(lights.daylight[1])}</span></output></div></section>`;
}
export const landing = (lead) =>
  page(
    'Strength training that fits the day you’ve got',
    `
<section class="hero"><div class="wrap">
 <div class="copy"><h1 class="t-display">Train for the day you’ve got.</h1><p class="t-lede">A strength app in the making. You say how long you have and what’s in the room. It fits the workout to that, and tells you why.</p>
 <div class="rowline"><a class="btn" href="/app/">Open app</a><a class="link" href="/studio/">Try Studio</a></div>${status}</div>
 <div class="stage"><div class="sun" aria-hidden="true"></div><div class="figure">${squat}</div>
 <section class="today" aria-labelledby="try"><h2 class="sr" id="try">Try it: change today’s workout</h2>
 <p class="madlib">Today I have ${select(
   'time',
   'Time today',
   [
     ['20', '20 minutes'],
     ['30', '30 minutes'],
     ['45', '45 minutes'],
   ],
   '30',
 )} and ${select(
   'kit',
   'Equipment today',
   [
     ['dumbbells', 'dumbbells'],
     ['bodyweight', 'no equipment'],
     ['gym', 'a full gym'],
   ],
   'dumbbells',
 )}</p>
 <p class="why" data-why role="status">Four lifts with dumbbells fit a half hour.</p><ul class="moves" data-moves>${['Goblet squat', 'Dumbbell row', 'Floor press', 'Split squat'].map((name) => `<li><b>${name}</b>3 sets of 8</li>`).join('')}</ul>
 <div class="base t-meta"><span data-count role="status"></span><span>Sample only. Nothing is saved.</span></div></section></div>
</div></section>
<section class="section"><div class="wrap loop">
 <div class="beat"><div class="say"><h2 class="t-section">Text &amp; voice coach</h2><p>Type or speak a request. See why a lift changed. Keep it, put it back, or ask for something else.</p></div>
 <div class="show panel change"><div class="labelrow"><b>Today’s change</b><span class="t-meta">Sample</span></div><div class="swap"><div><b>Back squat</b><p class="t-meta">3 sets of 8</p></div>${icon.arrow}<div><b>Goblet squat</b><p class="t-meta">3 sets of 10</p></div></div><p role="status" data-swap>You said the rack was busy. Same muscles, no waiting.</p><div class="rowline"><button class="btn btn--compact" type="button">Keep this</button><button class="btn btn--compact btn--quiet" type="button">Put it back</button></div></div></div>
 <div class="beat"><div class="say"><h2 class="t-section">Interactive reports</h2><p>Log each set as you finish it. A short session goes in the record too, as the session it was.</p></div>
 <div class="show panel stack" role="img" aria-label="Sample chart. Sessions per week for eight weeks: 2, 3, 2, 1, 3, 3, 2, 3."><div class="labelrow"><b>Sessions a week</b><span class="t-meta">Sample data</span></div><div class="bars">${[2, 3, 2, 1, 3, 3, 2, 3].map((v, i) => `<i${i === 7 ? ' class="now"' : ''} data-value="${v}"></i>`).join('')}</div><div class="axis t-caption">${[2, 3, 2, 1, 3, 3, 2, 3].map((v) => `<span>${v}</span>`).join('')}</div><div class="labelrow t-meta"><span>8 weeks ago</span><span>This week, so far</span></div></div></div>
</div></section>
<section class="section light"><div class="wrap stack"><h2 class="t-section">Web + iOS workouts</h2><p class="t-lede">Bring your plan to the gym. Log sets on your phone or at your desk.</p><h2 class="t-card">UI Customizer Studio</h2><p>Pick your colors, shape your cards and keep your favorite tabs close.</p><a href="/studio/">Try Studio</a></div></section>
<section class="section limits"><div class="wrap"><div class="stack"><h2 class="t-section">Where Form stops</h2><p>It’s a training app. Knowing its limits is part of using it well.</p></div>
<dl><div><dt>It isn’t medical care</dt><dd>Form doesn’t diagnose, treat or rehabilitate.</dd></div><div><dt>Coming back from injury or illness</dt><dd>Get clinician clearance before exercising and follow their restrictions.</dd></div><div><dt>No promised results</dt><dd>You won’t find a guaranteed weight, timeline or outcome here.</dd></div></dl></div></section>
${
  lead
    ? `<section class="section"><div class="wrap"><div class="journal-top"><h2 class="t-section">From the journal</h2><a class="link" href="/blog/">Read blog</a></div>
<article class="lead">${scene(lead.siteId)}<div class="stack"><p class="t-meta">Form Journal</p><h3 class="t-section"><a href="/blog/${lead.slug}/">${e(lead.title)}</a></h3><p>${e(lead.summary)}</p></div></article></div></section>`
    : ''
}
${lightPicker()}`,
  );
