'use strict';
// Writes screens.md and the area pages from surfaces.json. Run from apps/form:  node ui-map/render.cjs
// check.test.cjs fails when a written page no longer matches.

const fs = require('node:fs');
const path = require('node:path');

const HEADER = '<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->\n';
const FORM = 'apps/form/';

const short = (file) => file.replace(FORM + 'src/', '').replace(FORM, '');
const link = (file) => `[${short(file)}](../${file.replace(FORM, '')})`;
const cell = (text) => text.replace(/\|/g, '\\|');

function reach(s) {
  if (s.mounted === 'yes') return 'Shipped';
  if (s.mounted === 'partial') return 'Shipped, in part';
  if (s.mounted === 'switch') return `Switch: ${s.switch}`;
  if (s.mounted === 'gallery-only') return 'Web design gallery only';
  return 'Nobody can reach it';
}

function screensPage(map) {
  const screens = map.surfaces.filter((s) => s.screen);
  const count = (mounted) => screens.filter((s) => s.mounted === mounted).length;
  const lines = [
    HEADER,
    '# Every screen',
    '',
    `Screens, sheets and in-screen pages drawn by \`apps/form\`: ${screens.length} in all. ${count('yes')} are in the shipped setup, `
      + `${count('switch')} need a switch, ${count('gallery-only')} are in the web design gallery and ${count('no')} cannot be reached.`,
    '',
    '"Shipped" means the release build settings in [BUILD.md](../../../BUILD.md), with none of the optional switches set.',
  ];
  for (const area of map.areas) {
    const here = screens.filter((s) => s.area === area.id);
    if (!here.length) continue;
    lines.push('', `## [${area.title}](${path.posix.basename(area.doc)})`, '',
      '| Screen | How you get there | Drawn by | Reachable |', '| --- | --- | --- | --- |');
    for (const s of here) {
      lines.push(`| ${cell(s.title)} | ${cell(s.entryPoints.join('; '))} | ${link(s.sourceAnchors[0].path)} | ${cell(reach(s))} |`);
    }
  }
  return lines.join('\n') + '\n';
}

function areaPage(map, area) {
  const lines = [HEADER, `# ${area.title}`, '', area.intro, '', 'All screens: [screens.md](screens.md). About this map: [README](README.md).'];
  if (area.gotchas.length) lines.push('', '## Watch out for', '', ...area.gotchas.map((g) => `- ${g}`));
  for (const s of map.surfaces.filter((x) => x.area === area.id)) {
    lines.push('', `## ${s.title}`, '',
      `- Map id: \`${s.id}\``,
      `- How you get there: ${s.entryPoints.join('; ')}`,
      `- Reachable: ${reach(s)}`,
      `- Source: ${s.sourceAnchors.map((a) => link(a.path)).filter((v, i, all) => all.indexOf(v) === i).join(', ')}`);
    if (s.states.join() !== 'default') lines.push(`- States: ${s.states.join('; ')}`);
    if (s.selectors.length) lines.push(`- Test ids: ${s.selectors.map((x) => `\`${x.testID}\``).join(' ')}`);
    if (s.notes) lines.push(`- Note: ${s.notes}`);
  }
  return lines.join('\n') + '\n';
}

function render(map) {
  const pages = { 'screens.md': screensPage(map) };
  for (const area of map.areas) pages[path.posix.basename(area.doc)] = areaPage(map, area);
  return pages;
}

module.exports = { render };

if (require.main === module) {
  const map = JSON.parse(fs.readFileSync(path.join(__dirname, 'surfaces.json'), 'utf8'));
  for (const [name, text] of Object.entries(render(map))) fs.writeFileSync(path.join(__dirname, name), text);
}
