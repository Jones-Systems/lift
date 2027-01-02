// Draws the movement pictures again from the app's own 3D people. Needs a web export, Playwright and a Chromium:
//   node scripts/draw-form-movements.cjs <export folder> <playwright-core folder> <chromium file> [movement id ...]
// The people in the calmer clothes of the newer Daylight apps go in a folder of their own: SET=calm ASK='page=daylight&v=open&draw=1'
const fs = require('fs'), http = require('http'), path = require('path');
const [dist, playwright, chromium, ...only] = process.argv.slice(2);
const root = path.resolve(dist), out = path.join(__dirname, '..', 'apps', 'form', 'assets', 'figure', process.env.SET || '.');
const kinds = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf', '.webp': 'image/webp' };
const server = http.createServer((request, answer) => {
  let file = path.join(root, decodeURIComponent(request.url.split('?')[0]));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, 'index.html');
  answer.writeHead(200, { 'content-type': kinds[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(answer);
});
(async () => {
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const browser = await require(playwright).chromium.launch({ executablePath: chromium, args: ['--mute-audio', `--use-angle=${process.env.ANGLE || 'metal'}`, '--enable-gpu', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage(); page.setDefaultTimeout(0);
  page.on('pageerror', (error) => console.error(String(error)));
  await page.goto(`http://127.0.0.1:${server.address().port}/?gallery=1&${process.env.ASK || 'direction=d&screen=today&draw=1'}`);
  await page.waitForFunction(() => window.drawMovements && window.drawMovements.ready(), null, { timeout: 60000, polling: 300 });
  const ids = only.length ? only : await page.evaluate(() => window.drawMovements.ids);
  for (const folder of ['stills', 'loops']) fs.mkdirSync(path.join(out, folder), { recursive: true });
  let size = 0;
  for (const id of ids) {
    const made = await page.evaluate((one) => window.drawMovements.draw(one), id);
    for (const [name, address] of [[`stills/${id}`, made.still], [`stills/${id}-start`, made.start], [`loops/${id}-small`, made.small], [`loops/${id}`, made.large]]) {
      const bytes = Buffer.from(address.split(',')[1], 'base64'); size += bytes.length; fs.writeFileSync(path.join(out, `${name}.webp`), bytes);
    }
  }
  console.log(`${ids.length} movements, ${(size / 1e6).toFixed(1)} MB`);
  await browser.close(); server.close();
})().catch((error) => { console.error(error); process.exit(1); });
