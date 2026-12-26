// Package an Expo web export as a self-contained, account-free walkthrough.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

// Runs inside each offline srcdoc. This changes browser text metrics only.
function installPreviewText() {
  const root = document.getElementById('root');
  const percent = new URLSearchParams(root.dataset.formPreview).get('text');
  if (percent !== '150' && percent !== '200') return;
  const factor = Number(percent) / 100;

  // React Native Web uses dir=auto on Text hosts and spans for nested Text.
  const text = ':is([dir="auto"], [dir="auto"] span, input, textarea)';
  const style = document.createElement('style');
  style.textContent = `
    #root ${text} {
      font-size: var(--preview-size) !important;
      line-height: var(--preview-line) !important;
      overflow-wrap: anywhere !important;
      max-width: 100%;
    }
    #root [role="button"] { max-width: 100%; }
    #root [role="tablist"] { flex-wrap: wrap !important; }
    #root [role="tablist"] > [role="tab"] { flex-basis: 100px !important; }
  `;
  document.head.append(style);

  function measure(nodes) {
    if (!nodes.size) return;
    // Read the whole batch with our overrides off, including inherited sizes.
    // React remains free to replace its own classes and inline styles.
    style.sheet.disabled = true;
    try {
      const metrics = Array.from(nodes, node => {
        const { fontSize, lineHeight } = getComputedStyle(node);
        return [node, parseFloat(fontSize), parseFloat(lineHeight)];
      });
      for (const [node, size, line] of metrics) {
        if (!Number.isFinite(size)) continue;
        node.style.setProperty('--preview-size', size * factor + 'px');
        node.style.setProperty('--preview-line', Number.isFinite(line) ? line * factor + 'px' : 'normal');
      }
      observer.takeRecords(); // Ignore our own custom property writes.
    } finally {
      style.sheet.disabled = false;
    }
  }

  function collect(node, nodes) {
    if (!(node instanceof HTMLElement) || !root.contains(node)) return;
    if (node.matches(text)) nodes.add(node);
    for (const child of node.querySelectorAll(text)) nodes.add(child);
  }
  const observer = new MutationObserver(records => {
    const nodes = new Set();
    for (const { type, target, addedNodes } of records) {
      if (type === 'attributes' && target.matches(text)) collect(target, nodes);
      for (const node of addedNodes) collect(node, nodes);
    }
    measure(nodes);
  });
  observer.observe(root, { subtree: true, childList: true, attributeFilter: ['class', 'style'] });
  const refresh = () => measure(new Set(root.querySelectorAll(text)));
  window.addEventListener('resize', refresh);
  refresh();
}

function standalone(directory) {
  const source = fs.readFileSync(path.join(directory, 'index.html'), 'utf8');
  const files = [...source.matchAll(/<script src="\.\/(_expo\/static\/js\/web\/index-[a-f0-9]+\.js)" defer><\/script>/g)];
  if (files.length !== 1) throw Error('Expected one Expo index bundle');
  const bundle = fs.readFileSync(path.join(directory, files[0][1]), 'utf8');
  if (!bundle.includes('data-form-preview')) throw Error('Build this version of the studio first');
  const program = bundle.replace(/\.\/assets\/assets\/fonts\/[a-zA-Z0-9_]+\.[a-f0-9]{32}\.ttf/g, filename =>
    'data:font/ttf;base64,' + fs.readFileSync(path.join(directory, filename)).toString('base64'))
    // The offline page has no room for the 3D figure, so its flat athlete shows instead.
    .replace(/\.\/assets\/assets\/figure\/figure\.[a-f0-9]{32}\.bin/g, 'data:,');
  if (program.includes('./assets/assets/')) throw Error('Unresolved app assets');
  const policy = "default-src 'none'; font-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'";
  const inline = code => '<script>' + code.replace(/<\/script/gi, '<\\/script') + '</script>';
  const partial = source.replace(files[0][0], () => inline(`(${installPreviewText})();`) + inline(program))
    .replace('<div id="root">', '<div id="root" data-form-preview="__QUERY__">')
    .replace('<head>', '<head><meta http-equiv="Content-Security-Policy" content="' + policy + '">');
  const fonts = path.join(__dirname, '..', 'assets', 'fonts');
  const notices = fs.readdirSync(fonts).filter(f => f.endsWith('-OFL.txt')).sort()
    .map(f => fs.readFileSync(path.join(fonts, f), 'utf8')).join('\n\n');
  const html = fs.readFileSync(path.join(__dirname, 'studio.html'), 'utf8');
  // Identify the exact JS input independently of the working tree or packaging date.
  const digest = createHash('sha256').update(bundle).digest('hex');
  const revision = process.env.FORM_PREVIEW_BASE;
  const base = /^[a-f0-9]{40}$/.test(revision ?? '') ? revision : 'unrecorded';
  return html.replace('__BASE__', base).replace('__BUNDLE__', digest)
    .replace('__LICENSES__', () => notices.replaceAll('&', '&amp;').replaceAll('<', '&lt;'))
    .replace('__APP__', () => Buffer.from(partial, 'utf8').toString('base64'));
}

if (require.main === module) {
  const [, , directory, output] = process.argv;
  if (!directory || !output || !output.endsWith('.html')) throw Error('Pass an Expo web export directory and a new HTML file');
  const document = standalone(directory);
  fs.writeFileSync(output, document, { flag: 'wx' });
  console.log(createHash('sha256').update(document).digest('hex'), output);
}
module.exports = { standalone };
