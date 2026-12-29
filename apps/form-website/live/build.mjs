import { mkdir, readdir, readFile, writeFile, lstat } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readLocalJson, validateArticle, validateSites, publicationStatus } from '../src/editorial.mjs';
import { landing, page as publicPage, squat } from './src/public-pages.mjs';
import { blog, reader, composer } from './src/blog-pages.mjs';
import { authPage, billingPage } from './src/auth-billing-pages.mjs';
import { appPage } from './src/app-page.mjs';
import { policyPages } from '../src/policy-pages.mjs';
import { readOwnerFacts } from '../src/owner-facts.mjs';

const website = fileURLToPath(new URL('../', import.meta.url));
async function approved(root) {
  const sites = validateSites(await readLocalJson(join(root, 'content/editorial-sites.json')));
  const directory = join(root, 'content/articles');
  const result = [];
  for (const file of (await readdir(directory)).sort()) {
    if (!file.endsWith('.json')) continue;
    const article = validateArticle(await readLocalJson(join(directory, file)));
    if (file !== article.slug + '.json' || !sites.some((site) => site.id === article.siteId))
      throw new Error('Article filename or site mismatch');
    if (!publicationStatus(article).publishable) continue;
    if (article.slug === 'compose') throw new Error('Reserved article slug');
    result.push(article);
  }
  return result;
}

export async function buildLiveSite({ output, sourceRoot = website, env = {} } = {}) {
  if (env.FORM_FREE_RELEASE !== undefined && !['true', 'false'].includes(env.FORM_FREE_RELEASE))
    throw new Error('Set FORM_FREE_RELEASE to true or false.');
  const freeRelease = env.FORM_FREE_RELEASE === 'true';
  const facts = readOwnerFacts(env, { required: freeRelease });
  if (!output) throw new Error('Choose an empty output directory');
  const target = resolve(output);
  await mkdir(target, { recursive: true });
  if (!(await lstat(target)).isDirectory() || (await readdir(target)).length)
    throw new Error('Expected an empty output directory');
  const files = [],
    routes = {};
  async function emit(file, content) {
    if (
      !/^(?:[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(file) ||
      file.includes('..')
    )
      throw new Error('Unsafe asset name');
    const path = join(target, file);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, content, { flag: 'wx' });
    files.push(file);
  }
  async function copy(path, name) {
    if (!(await lstat(path)).isFile()) throw new Error('Expected a regular asset file');
    await emit(name, await readFile(path));
  }
  async function browser(directory, prefix = 'assets') {
    if (!(await lstat(directory)).isDirectory()) throw new Error('Invalid browser source');
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name),
        name = prefix + '/' + entry.name;
      if (entry.isSymbolicLink()) throw new Error('Unexpected browser symlink');
      if (entry.isDirectory()) await browser(path, name);
      else if (/\.(?:m?js|css|svg)$/.test(name)) await copy(path, name);
      else throw new Error('Unsupported live browser asset: ' + name);
    }
  }
  if (freeRelease) {
    for (const asset of ['form.svg', 'styles/tokens.css', 'styles/base.css', 'styles/public.css'])
      await copy(join(sourceRoot, 'live/browser', asset), 'assets/' + asset);
  } else {
    await browser(join(sourceRoot, 'live/browser'));
    await copy(join(sourceRoot, 'public/voice/mic-owner.mjs'), 'assets/voice/mic-owner.mjs');
  }
  for (const name of ['Bricolage700.ttf', 'AtkinsonNext700.ttf', 'bricolagegrotesque-OFL.txt'])
    await copy(join(sourceRoot, '../form/assets/fonts', name), 'assets/fonts/' + name);
  for (const name of [
    'AtkinsonNext400.ttf',
    'AtkinsonNext600.ttf',
    'SchibstedGrotesk_400Regular.ttf',
    'SchibstedGrotesk_700Bold.ttf',
    'atkinsonhyperlegiblenext-OFL.txt',
    'schibstedgrotesk-OFL.txt',
  ])
    await copy(join(sourceRoot, 'public', name), 'assets/fonts/' + name);

  async function page(path, html, ...aliases) {
    const file = path ? path + '/index.html' : 'index.html';
    await emit(file, html);
    for (const slug of [path, ...aliases]) {
      routes['/' + slug] = file;
      if (slug) routes['/' + slug + '/'] = file;
    }
  }
  if (freeRelease) {
    // The web workspace includes its own billing gate. This site supports the native app.
    await page('', publicPage('Strength training on iPhone', `
      <section class="hero"><div class="wrap"><div class="copy">
        <h1 class="t-display">Train for the day you’ve got.</h1>
        <p class="t-lede">Open Form on your iPhone to make a plan, log your sets and see your progress.</p>
        <a class="btn" href="/support/">Get help</a>
      </div><div class="stage"><div class="figure">${squat}</div></div></div></section>`, { freeRelease }));
    for (const path of ['app', 'studio', 'coach', 'account', 'pricing', 'login', 'signup', 'blog', 'journal', 'membership',
      'access', 'plus-preview', 'redeem', 'community', 'activity', 'scan', 'body-scan', 'apple-health', 'voice'])
      routes['/' + path] = routes['/' + path + '/*'] = 'index.html';
  } else {
    const articles = await approved(sourceRoot);
    const lead = articles.find((a) => a.slug === 'before-your-first-strength-plan') ?? articles[0];
    await page('', landing(lead));
    await page('blog', blog(articles, lead), 'journal');
    await page('blog/compose', composer());
    for (const article of articles)
      await page('blog/' + article.slug, reader(article, articles), 'journal/' + article.slug);
    await page('login', authPage());
    await page('signup', authPage(true));
    await page('pricing', billingPage());
    await page('account', billingPage(true));
  }
  const render = (title, body) => publicPage(title, `<div class="wrap policy stack">${body}</div>`, { freeRelease });
  for (const policy of policyPages(facts, { render, preview: false, freeRelease }))
    await page(policy.path.split('/')[0], policy.html);
  if (!freeRelease) {
    await page('app', appPage(files.sort()), 'studio');
    routes['/app/*'] = routes['/studio/*'] = 'app/index.html';
  }
  // The host reads this descriptor separately. Only served assets belong in files.
  const manifest = { version: 1, ...(freeRelease ? { freeRelease } : {}), files: files.sort(), routes };
  await writeFile(join(target, 'live-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', {
    flag: 'wx',
  });
  return manifest;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [flag, output, ...rest] = process.argv.slice(2);
  if (flag !== '--output' || !output || rest.length)
    throw new Error('Usage: node live/build.mjs --output <empty directory>');
  await buildLiveSite({ output, env: process.env });
}
