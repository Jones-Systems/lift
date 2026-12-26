// coach-find.mjs API_DIR ENTRIES.json QUESTIONS.json  -> does the app's own search find the right made-up entry for a spoken question, and does it stay quiet otherwise?
// ENTRIES: [{id,title,year,summary,limits,population}]. QUESTIONS: [{id,text,kind: answerable|near|off,topic: entry id or null,facts}].
import { readFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
export async function corpus(api, entriesFile) {
  const u = p => pathToFileURL(`${api}/dist/${p}`).href, { createGroundingRetriever } = await import(u('src/grounding/index.js')), { syntheticFixture, syntheticRecord } = await import(u('tests/grounding/fixture.js'));
  const records = JSON.parse(readFileSync(entriesFile)).map((e, i) => syntheticRecord(`SYN-S${+e.id.slice(1)}`, { topic_ids: [`SYN-A${i + 1}`], title: e.title, url: `https://example.invalid/${e.id}`, published: String(e.year), summary: e.summary,
    source_native_certainty: e.limits, form_appraisal: 'Written for this test.', applicability: e.population }));
  const { projection, binding } = syntheticFixture(records); return { records, retriever: createGroundingRetriever(projection, binding) };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [api, entries, questions] = process.argv.slice(2), { retriever } = await corpus(api, entries), t = {};
  for (const q of JSON.parse(readFileSync(questions))) { const got = retriever.retrieve({ query: q.text, limit: 3 }).observations.map(o => o.record.id), k = t[q.kind] ??= { asked: 0, found: 0, right: 0 }; k.asked++; k.found += got.length > 0; k.right += got.includes(`SYN-S${+(q.topic ?? "E0").slice(1)}`); }
  console.log(JSON.stringify(t));
}
