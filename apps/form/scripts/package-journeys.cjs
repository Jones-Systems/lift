// Export with EXPO_NO_BUNDLE_SPLITTING=1 first. See “Review Harbor and Tempo” in BUILD.md.
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { leakKind } = require('./public-leak-guard.mjs');

const app = fs.realpathSync(path.join(__dirname, '..'));
const digest = data => createHash('sha256').update(data).digest('hex');
const policy = "default-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'; " +
  "script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; frame-src about:";

// Only callers with a fixed path or an allowlisted Expo reference can select a file.
function read(root, file) {
  const full = path.join(root, file);
  if (!full.startsWith(root + path.sep) || fs.realpathSync(full) !== full || !fs.lstatSync(full).isFile()) {
    throw Error(`Expected a regular file without symlinks: ${file}`);
  }
  return fs.readFileSync(full);
}

function readText(root, file) {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(read(root, file));
  if (!text.trim() || text.includes('\0')) throw Error(`Invalid text input: ${file}`);
  return text;
}

function collectAssets(dist) {
  const fonts = JSON.parse(readText(app, 'assets/fonts/manifest.json'));
  const registry = readText(app, 'src/journeys/portraits.ts');
  const portraits = new Set(Array.from(
    registry.matchAll(/^\s*'[a-z-]+': require\('\.\.\/\.\.\/assets\/(journeys\/[a-z-]+\.png)'\),$/gm),
    match => match[1],
  ));
  if (!portraits.size) throw Error('Missing exercise portrait registry');
  const { faces: sampleFaces } = JSON.parse(readText(app, 'src/journeys/sample/fonts.json'));
  const licenses = new Set();
  const assets = new Map();

  function embed(file) {
    const ref = /^(?:\.\/|\/)?assets\/assets\/(fonts|journeys|figure|figure\/stills)\/([\w-]+)\.[a-f0-9]{32}\.(ttf|jpg|png|webp|bin)$/.exec(file);
    if (!ref) throw Error('Unsupported Expo asset reference');
    const [, folder, name, ext] = ref;
    const source = `${folder}/${name}.${ext}`;
    const font = folder === 'fonts' && ext === 'ttf' && fonts.find(entry => entry.file === name + '.ttf');
    const portrait = portraits.has(source);
    const pose = /^figure\/stills\/[a-z-]+-[0-3]\.webp$/.test(source);
    // The offline page may not fetch anything, so the live 3D body stays out and its pictures take over.
    if (source === 'figure/figure.bin') return 'data:,';
    if (!font && !portrait && !pose) throw Error(`Unexpected app asset: ${source}`);

    const bytes = read(dist, file.replace(/^\.?\//, ''));
    if (font) {
      if (!/^[a-z0-9-]+-OFL\.txt$/.test(font.license) || digest(bytes) !== font.sha256) {
        throw Error(`Font does not match the app manifest: ${source}`);
      }
      // The Expo module table also contains the older gallery's fonts. Validate
      // every input, but only ship the faces the sample entry loads in fonts.ts.
      if (!sampleFaces.includes(font.alias)) return 'data:,';
      licenses.add(font.license);
    } else if (!bytes.equals(read(app, 'assets/' + source))) {
      throw Error(`Image does not match the app source: ${source}`);
    }

    if (!assets.has(source)) {
      const mime = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', ttf: 'font/ttf' }[ext];
      assets.set(source, { index: assets.size, url: `data:${mime};base64,${bytes.toString('base64')}` });
    }
    return `__FORM_ASSET_${assets.get(source).index}__`;
  }

  function finish() {
    for (const alias of sampleFaces) {
      const font = fonts.find(entry => entry.alias === alias);
      if (!font || !assets.has('fonts/' + font.file)) throw Error('Missing sample typeface: ' + alias);
    }
    for (const portrait of portraits) {
      if (!assets.has(portrait)) throw Error('Missing exercise portrait: ' + portrait);
    }
    const poses = [...assets.keys()].filter(source => source.startsWith('figure/stills/'));
    if (!licenses.size || !poses.length) {
      throw Error('Expected the Form fonts and the pictures of the movements in this export');
    }
    const notices = [
      readText(app, 'UPSTREAM-LICENSE'),
      readText(path.resolve(app, '../..'), 'design/form-onboarding/v1/assets/icons/LUCIDE-LICENSE.txt'),
      ...[...licenses].sort().map(name => readText(app, 'assets/fonts/' + name)),
    ].join('\n\n');
    return { urls: [...assets.values()].map(asset => asset.url), notices };
  }

  return { embed, finish };
}

// Consume the Expo single-page template. Do not copy arbitrary export HTML,
// other files from dist, or source maps into the offline document.
function readExport(directory) {
  const api = process.env.EXPO_PUBLIC_FORM_API_URL;
  if (process.env.FORM_PRIVATE_OVERLAY_FILE || (api && api !== 'http://127.0.0.1:9')) {
    throw Error('Package a public web export with the Form API disabled and no private overlay');
  }
  const dist = fs.realpathSync(directory);
  const html = readText(dist, 'index.html').replace(/<!--[\s\S]*?-->/g, '');
  const scripts = [...html.matchAll(/<script src="\.\/(_expo\/static\/js\/web\/index-[a-f0-9]+\.js)" defer><\/script>/g)];
  if (scripts.length !== 1 || html.match(/<script\b/gi)?.length !== 1 ||
      html.match(/<div id="root"><\/div>/g)?.length !== 1) {
    throw Error('Expected one Expo web index bundle and one empty app root');
  }

  const bundle = readText(dist, scripts[0][1]);
  if (!bundle.includes('data-form-journey') || !bundle.includes('form.journeys.') ||
      !bundle.includes('form.sample-fonts/v1')) {
    throw Error('Build the Form journeys app with separate practice profiles before packaging');
  }
  const { embed, finish } = collectAssets(dist);
  const styles = [];
  const remainder = html.replace(scripts[0][0], '').replace(
    /<style(?: id="expo-reset")?>([\s\S]*?)<\/style>|(?:<link rel="preload" href="\.\/(_expo\/static\/css\/[\w.-]+\.css)" as="style">\s*)?<link rel="stylesheet" href="\.\/(_expo\/static\/css\/[\w.-]+\.css)">/g,
    (_, inline, preload, file) => {
      if (preload && preload !== file) throw Error('Unmatched CSS preload');
      styles.push(inline ?? readText(dist, file));
      return '';
    },
  );
  if (!styles.length || /<(?:style|link|base|iframe)\b|\b(?:src|srcset|href)\s*=/i.test(remainder)) {
    throw Error('Unexpected Expo template or unresolved resource');
  }
  const css = styles.join('\n');
  for (const code of [bundle, css]) {
    const leak = leakKind(code, { binary: true });
    if (leak) throw Error(`Export contains ${leak}`);
    if (/__FORM_ASSET_|sourceMappingURL=|\/Users\/[^/]+\/|\bapiBaseUrl["']?\s*:\s*["']https?:/.test(code.replaceAll('\\"', '"'))) {
      throw Error('Refusing embedded API configuration, host paths, source maps or ambiguous asset markers');
    }
  }
  if (/@import\b|<\/style/i.test(css)) throw Error('Unexpected CSS dependency');
  const style = css.replace(/url\(([^)]*)\)/gi, (_, argument) => {
    const file = argument.trim().replace(/^(['"])(.*)\1$/, '$2');
    if (file.startsWith('#') || file.startsWith('data:')) return `url("${file}")`;
    // Expo's linked CSS lives three levels below the export root.
    return `url("${embed(file.replace(/^(\.\.\/){3}(?=assets\/)/, ''))}")`;
  });
  const script = bundle.replace(/(["'])((?:\.\/|\/)?assets\/assets\/[^"']+)\1/g,
    (_, quote, file) => quote + embed(file) + quote);
  if (/(?:\.\/assets\/|assets\/assets\/|_expo\/static\/(?:js|css)\/[^"'\s]+\.(?:js|css)\b)/.test(script) ||
      /["'](?:https?:\/\/|\/|assets\/)[^"'\s]+\.(?:ttf|woff2?|otf|png|jpe?g|webp|gif|css)(?:[?#][^"']*)?["']/i.test(script) ||
      /assets\/assets\/|url\((?!"(?:#|data:|__FORM_ASSET_))/i.test(style)) {
    throw Error('Unresolved Expo resource or split bundle. Export with EXPO_NO_BUNDLE_SPLITTING=1.');
  }
  return { script, style, ...finish() };
}

// Serialized into the outer page. Share one local script URL for the lifetime
// of the page, including profiles opened later.
function compare({ script, style, urls }) {
  const expand = text => text.replace(/__FORM_ASSET_(\d+)__/g, (_, index) => urls[index]);
  const program = URL.createObjectURL(new Blob([expand(script)], { type: 'text/javascript' }));
  const css = expand(style);
  const stage = document.querySelector('main');
  const phones = [...document.querySelectorAll('figure')];
  const controls = [...document.querySelectorAll('header button')];
  const narrow = matchMedia('(max-width: 699px)');
  let split = true;
  let selected = 'harbor';
  let sample = 'fresh';

  function open(figure) {
    // Each practice profile has its own journal key in the app. Keep even
    // unsaved edits and scroll position by never moving or replacing a frame.
    const screen = figure.querySelector('.screen');
    for (const frame of screen.children) frame.hidden = frame.dataset.sample !== sample;
    if (screen.querySelector('iframe:not([hidden])')) return;
    const frame = document.createElement('iframe');
    frame.dataset.sample = sample;
    frame.title = figure.querySelector('figcaption').textContent +
      (sample === 'week' ? ' · Sample week' : ' · Fresh start');
    frame.srcdoc = `<!doctype html><html lang="en"><head>
      <meta charset="utf-8"><meta name="referrer" content="no-referrer">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>${frame.title}</title><style>${css}</style></head><body>
      <div id="root" data-form-journey="journey=${figure.id}&amp;sample=${sample}"></div>
      <script src="${program}" defer><\/script></body></html>`;
    // All panes share one speech output. Yield it to the most recent request
    // and invalidate earlier callbacks before the browser cancels playback.
    frame.addEventListener('load', () => {
      frame.contentWindow?.addEventListener('form-panel-speaking', () => {
        for (const other of stage.querySelectorAll('iframe')) {
          if (other !== frame) other.contentWindow?.dispatchEvent(new Event('form-panel-quiet'));
        }
      });
    });
    screen.append(frame);
  }

  function fit() {
    if (narrow.matches) return;
    const gap = split ? parseFloat(getComputedStyle(stage).columnGap) : 0;
    const caption = split ? phones[0].querySelector('figcaption').offsetHeight : 0;
    const width = (stage.clientWidth - gap) / (split ? 2 : 1);
    const scale = Math.max(0, Math.min(1, width / 402, (stage.clientHeight - caption) / 874));
    stage.style.setProperty('--scale', scale);
  }

  function render() {
    const mode = split && !narrow.matches ? 'split' : selected;
    stage.dataset.mode = mode;
    for (const button of controls) {
      const { view, scenario } = button.dataset;
      button.setAttribute('aria-pressed', view ? view === mode : scenario === sample);
    }
    for (const phone of phones) {
      phone.hidden = mode !== 'split' && phone.id !== mode;
      if (!phone.hidden) open(phone);
      // CSS-hidden frames can still speak. Let the active player cancel
      // only its own pending cues when its comparison panel disappears.
      for (const frame of phone.querySelectorAll('iframe')) {
        const hidden = phone.hidden || frame.hidden;
        frame.toggleAttribute('data-quiet', hidden);
        if (hidden) frame.contentWindow?.dispatchEvent(new Event('form-panel-quiet'));
      }
    }
    fit();
  }

  for (const button of controls) {
    button.addEventListener('click', () => {
      const { view, scenario } = button.dataset;
      if (scenario) sample = scenario;
      if (view && !narrow.matches) split = view === 'split';
      if (view && view !== 'split') selected = view;
      render();
    });
  }
  narrow.addEventListener('change', render);
  new ResizeObserver(fit).observe(stage);
  render();
}

const chrome = `
  * { box-sizing: border-box }
  [hidden] { display: none !important }
  body {
    margin: 0; height: 100vh; height: 100dvh; min-height: 260px;
    display: grid; grid-template: auto minmax(0, 1fr) / minmax(0, 1fr);
    color: #202622; background: #f0f1ee;
    font: 500 0.875rem/1.3 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  }
  header {
    display: grid; grid-template-columns: 1fr auto 1fr; align-items: center;
    gap: 12px; padding: 10px clamp(18px, 3vw, 48px);
    border-bottom: 1px solid #dedfda; background: #fafbf9;
  }
  h1 { display: flex; align-items: center; gap: 12px; margin: 0; font-size: 1.375rem; letter-spacing: -.05em }
  h1 small { font-size: .8125rem; font-weight: 500; letter-spacing: 0; color: #5d665f }
  [role="group"] {
    display: flex; background: #eaece8; border-radius: 12px; padding: 3px; gap: 2px;
  }
  [role="group"]:last-child { justify-self: end }
  button {
    display: flex; align-items: center; justify-content: center; gap: 7px; cursor: pointer;
    padding: 7px 13px; border: 0; border-radius: 9px; min-height: 34px;
    color: #505b54; background: transparent; font: inherit; font-size: .8125rem; font-weight: 600;
  }
  button:hover { background: #ffffff80; color: #171f19 }
  button[aria-pressed="true"] { background: white; color: #142019; box-shadow: 0 1px 3px #13281624, 0 0 0 1px #18231f0a }
  button:focus-visible { outline: 3px solid #255fba; outline-offset: 2px }
  main {
    display: flex; align-items: center; justify-content: center;
    gap: clamp(28px, 5vw, 72px); margin: clamp(14px, 2.5vh, 34px) 20px;
    --scale: 1;
  }
  figure { margin: 0; flex: none }
  .screen {
    position: relative; width: calc(402px * var(--scale)); height: calc(874px * var(--scale));
    background: white; border-radius: calc(24px * var(--scale)); overflow: hidden;
    box-shadow: 0 0 0 1px #1522181a, 0 3px 7px #182b1d0a, 0 14px 32px -8px #15271d20;
  }
  iframe {
    position: absolute; inset: 0; width: 402px; height: 874px; border: 0;
    transform-origin: top left; transform: scale(var(--scale));
  }
  figcaption {
    display: flex; align-items: center; justify-content: center; gap: 7px;
    font-size: .8125rem; font-weight: 600; color: #464f48; padding-top: 13px;
  }
  figcaption::before, button:is([data-view="harbor"],[data-view="tempo"])::before {
    content: ""; width: 8px; height: 8px; background: #15705b; border-radius: 50%;
  }
  #tempo figcaption::before, button[data-view="tempo"]::before { background: #3252e3 }
  main:not([data-mode="split"]) figcaption { display: none }
  @media (max-width: 699px) {
    header {
      display: flex; justify-content: space-between; flex-wrap: wrap; gap: 5px;
      padding: 6px max(7px, env(safe-area-inset-right)) 6px max(7px, env(safe-area-inset-left));
    }
    h1, [data-view="split"], button:is([data-view])::before { display: none }
    [role="group"] { flex: 1 1 auto; min-width: 0; max-width: 100% }
    button { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; padding: 5px 7px; min-height: 38px }
    main, figure, .screen, iframe { width: 100%; height: 100%; margin: 0; min-width: 0; min-height: 0 }
    .screen { border-radius: 0; box-shadow: none }
    iframe { transform: none }
  }
  @media (max-width: 389px) { .long { display: none } }
`;

function standalone(directory) {
  const { notices, ...payload } = readExport(directory);
  const data = JSON.stringify(payload).replaceAll('<', '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,">
<title>Form · Harbor and Tempo</title>
<style>${chrome}</style>
</head>
<body>
<header>
  <h1>Form <small>Web preview</small></h1>
  <div role="group" aria-label="View">
    <button data-view="split" title="Show both versions side by side">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
        <rect x="1.5" y="2" width="13" height="12" rx="2"/><path d="M8 2v12"/>
      </svg>Split
    </button>
    <button data-view="harbor" title="Focus on Harbor">Harbor</button>
    <button data-view="tempo" title="Focus on Tempo">Tempo</button>
  </div>
  <div role="group" aria-label="Practice profile">
    <button data-scenario="fresh" title="Return to the first-visit profile without resetting it"><span>Fresh<span class="long"> start</span></span></button>
    <button data-scenario="week" title="Open a separate profile with sample workouts">Sample week</button>
  </div>
</header>
<main aria-label="Form app">
  <figure id="harbor"><div class="screen"></div><figcaption>Harbor</figcaption></figure>
  <figure id="tempo"><div class="screen"></div><figcaption>Tempo</figcaption></figure>
</main>
<noscript>Open this file in a browser with JavaScript enabled to use Form.</noscript>
<template id="licenses">${notices.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</template>
<script>(${compare})(${data});</script>
</body>
</html>
`;
}

if (require.main === module) {
  const [directory, output] = process.argv.slice(2);
  if (process.argv.length !== 4 || !directory || !output?.endsWith('.html')) {
    throw Error('Usage: node scripts/package-journeys.cjs <dist> <new-output.html>');
  }
  const document = standalone(directory);
  fs.writeFileSync(output, document, { flag: 'wx' });
  console.log(digest(document), output);
}
module.exports = { standalone };
