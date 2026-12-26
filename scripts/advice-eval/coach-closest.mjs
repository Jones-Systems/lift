// coach-closest.mjs API_DIR jobs ENTRIES.json QUESTIONS.json OUT.jsonl MODEL EFFORT  -> one request per question with the eight closest entries, through the app's own provider code; no network
// coach-closest.mjs API_DIR score ENTRIES.json QUESTIONS.json OUT.jsonl ANSWERS_DIR  -> how often the reply rests on the right entry, and how often it uses one it should pass over
// ENTRIES: [{id,title,summary,limits,population,asked:[everyday phrases]}]. QUESTIONS: [{id,text,kind: answerable|near|off,topic: entry id or null,facts}]. ANSWERS_DIR/<id>/answer.txt holds one reply.
import { readFileSync, writeFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const [api, mode, entriesFile, questionsFile, out, ...rest] = process.argv.slice(2), load = path => import(pathToFileURL(`${api}/dist/src/${path}`).href), read = file => JSON.parse(readFileSync(file));
const { createClosestEntries } = await load('grounding/closest.js'), { closestResearchText, readClosestReply } = await load('voice-coaching/closest-research.js'), { createGroqStandardProvider } = await load('voice-coaching/standard/groq.js');
const closest = createClosestEntries(read(entriesFile)), jobs = [], tally = {};
for (const q of read(questionsFile)) {
  const found = closest(q.text, 8).map(e => ({ id: e.id, finding: e.summary, limits: e.limits, studied: e.population })), made = closestResearchText(q.text, q.facts ?? [], found, 8000);
  if (mode === 'score') {
    const reply = readFileSync(`${rest[0]}/${q.id}/answer.txt`, 'utf8'), used = made && readClosestReply(reply, made.offered, 200), t = tally[q.kind] ??= { asked: 0, listed: 0, used: 0, right: 0 };
    t.asked++; t.listed += !!made?.offered.some(f => f.id === q.topic); t.used += !!used; t.right += !!used && used.finding.id === q.topic; continue;
  }
  if (!made) continue;
  let sent; const provider = createGroqStandardProvider({ apiKey: 'offline', transcriptionModel: 'whisper-large-v3-turbo', completionModel: 'unpinned', speechModel: 'canopylabs/orpheus-v1-english', voice: 'hannah' },
    async (_, init) => { sent = JSON.parse(init.body); return new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: 'ok' } }] })); });
  await provider.complete({ actor: {}, signal: new AbortController().signal, assertCurrent() {} }, { text: made.text });
  jobs.push({ id: q.id, model: rest[0], effort: rest[1], prompt: `Skip startup reading and use no tools. Act as the model behind this request and output only the reply text.\n[SYSTEM]\n${sent.messages[0].content}\n[USER]\n${made.text}` });
}
if (mode === 'score') console.log(JSON.stringify(tally)); else { writeFileSync(out, jobs.map(j => JSON.stringify(j)).join('\n') + '\n'); console.log(jobs.length, 'jobs'); }
