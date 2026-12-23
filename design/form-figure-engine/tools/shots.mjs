// node design/form-figure-engine/tools/shots.mjs name=query ...  : one Chrome, one tab per picture, always exits.
import { spawn } from 'node:child_process'; import { writeFileSync, mkdirSync } from 'node:fs';
const dir = process.cwd(), port = 9377, jobs = process.argv.slice(2).map((a) => { const i = a.indexOf('='); return [a.slice(0, i), a.slice(i + 1)]; });
mkdirSync('shots', { recursive: true });
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--use-angle=metal', '--no-first-run', '--disable-background-networking', '--disable-component-update', '--simulate-outdated-no-au=Tue, 31 Dec 2099 23:59:59 GMT', '--password-store=basic', '--use-mock-keychain', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}/chrome-cdp`, 'about:blank'], { stdio: 'ignore' });
const stop = (c) => { chrome.kill('SIGKILL'); process.exit(c); }; setTimeout(() => { console.log('TIMEOUT'); stop(2); }, 55000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 60; i += 1) { try { await fetch(`http://127.0.0.1:${port}/json/version`); break; } catch { await wait(150); } }
const shot = async ([name, q]) => {
  const url = q.startsWith('http') ? q : `http://127.0.0.1:8791/shot.html?${q}`;
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' })).json(), ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
  let id = 0; const pend = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); pend.get(d.id)?.(d); };
  const ev = (e) => new Promise((r) => { const n = ++id; pend.set(n, r); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression: e, returnByValue: true, awaitPromise: true } })); });
  for (let i = 0; i < 250; i += 1) { const r = (await ev('document.title')).result?.result?.value; if (r === 'done') break; if (r === 'error') { console.log(name, (await ev('document.body.textContent')).result.result.value.slice(0, 900)); return; } await wait(120); }
  const r = (await ev("document.querySelector('canvas').toDataURL('image/jpeg',.9)")).result?.result?.value; if (r) writeFileSync(`shots/${name}.jpg`, Buffer.from(r.split(',')[1], 'base64')); else console.log(name, 'no picture'); ws.close();
};
for (let i = 0; i < jobs.length; i += 2) await Promise.all(jobs.slice(i, i + 2).map(shot));
console.log('ok'); stop(0);
