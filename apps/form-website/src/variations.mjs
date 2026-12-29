import {variations,variationPage,demoPanel,chooserPage} from './variation-kit.mjs';
import {renderVariant as daily} from './variations/daily.mjs';
import {renderVariant as session} from './variations/session.mjs';
import {renderVariant as guided} from './variations/guided.mjs';
import {renderVariant as guide} from './variations/guide.mjs';
import {renderVariant as secondWind} from './variations/second-wind.mjs';
import {renderPages as secondWindPages} from './variations/second-wind/pages.mjs';
import {renderVariant as still} from './variations/still.mjs';
import {escapeHtml as e} from './shell.mjs';
const renderers={daily,session,guided,guide,'second-wind':secondWind,still};
// A direction may lay out its own inner pages. It can only restyle routes that already exist.
const ownPages={'second-wind':secondWindPages};
const useCases=[
 {id:'everyday-strength',name:'Strength around real life',text:'A shorter session, a change of equipment, or a week that looks different. Explore how editable context could help a plan stay understandable.',detail:'Form is being developed around a purpose-preserving loop: explain your context, inspect a proposed plan, adjust it, and record what you actually did. The working browser example shows fictional session durations and sample set counters. It does not generate a personalized training program.',reading:'a-movement-week-that-fits'},
 {id:'movement-after-weight-loss',name:'Movement after weight loss',text:'A place to explore a new routine and ask better questions about strength and movement. No weight-loss or clinical results are promised.',detail:'Changes in your body or routine can make old plans feel less relevant. Form intends to make goals, context, and adjustments visible. The preview demonstrates that product idea only; it cannot determine what is safe or suitable for your individual circumstances.',reading:'a-routine-map-without-a-weight-promise'},
 {id:'returning-to-movement',name:'Returning to movement',text:'After illness or injury, your clinician’s guidance comes first. Explore the idea of keeping clearance notes and training context clear.',detail:'This is a general-information planning context, not rehabilitation, diagnosis, or treatment. Follow the instructions and restrictions given by your clinician. Form does not replace clinical care or assess readiness to resume exercise. Its intended role is to help organize the context of a plan you can review and question.',reading:'a-clearance-note-is-not-a-training-program'}
];
const intro=(kicker,title,text)=>`<section class="v-detail-intro v-container"><p class="v-eyebrow">${e(kicker)}</p><h1>${e(title)}</h1><p class="v-muted">${e(text)}</p></section>`;
export function variationPages({editorialRecords}) {
 const articleRecords=editorialRecords.filter(record=>/^journal\/[^/]+\/index\.html$/.test(record.path));
 const records=[{path:'variations/index.html',html:chooserPage()}];
 for(const variant of variations){
  const base=`/variations/${variant.id}/`;
  const articles=articleRecords.map(record=>{
   const slug=record.path.split('/')[1];
   const title=record.html.match(/<h1>(.*?)<\/h1>/s)?.[1]??slug;
   const description=record.html.match(/<p class="ed-lede">(.*?)<\/p>/s)?.[1]??'';
   // These strings originate in the existing escaped, review-gated renderer.
   const decode=value=>value.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
   return {href:`${base}journal/${slug}/`,title:decode(title),description:decode(description),slug,record};
  });
  records.push({path:`variations/${variant.id}/index.html`,html:variationPage(variant,variant.name,renderers[variant.id]({demo:demoPanel(),articles:articles.slice(0,3)}))});
  const articleCards=articles.map(article=>`<article class="v-detail-card"><p class="v-eyebrow">Form journal</p><h2><a href="${article.href}">${e(article.title)}</a></h2><p>${e(article.description)}</p><a href="${article.href}">Read the full article →</a></article>`).join('');
  records.push({path:`variations/${variant.id}/journal/index.html`,html:variationPage(variant,'The Form journal',`${intro('Useful perspective','The Form journal','Source-linked general information and practical planning prompts. Editorial review is distinguished from clinical review.')}<section class="v-container v-detail-grid" aria-label="Journal articles">${articleCards}</section>`,{active:'journal'})});
  for(const article of articles){
   let body=article.record.html.match(/<article class="ed-article">([\s\S]*?)<\/article>/)?.[1];
   if(!body)throw new Error('Expected reviewed article body');
   body=body.replaceAll('href="/journal/"',`href="${base}journal/"`);
   records.push({path:`variations/${variant.id}/journal/${article.slug}/index.html`,html:variationPage(variant,article.title,`<div class="v-container"><article class="v-article">${body}</article></div>`,{active:'journal'})});
  }
  records.push({path:`variations/${variant.id}/use-cases/index.html`,html:variationPage(variant,'Room for real life',`${intro('Explore the intended experience','Room for real life.','Different starting points, with context and clear limits. The examples illustrate a product in development.')}<section class="v-container v-detail-grid">${useCases.map(item=>`<article class="v-detail-card"><h2>${e(item.name)}</h2><p>${e(item.text)}</p><a href="${base}use-cases/${item.id}/">Explore this starting point →</a></article>`).join('')}</section>`,{active:'use-cases'})});
  for(const item of useCases){records.push({path:`variations/${variant.id}/use-cases/${item.id}/index.html`,html:variationPage(variant,item.name,`${intro('A Form use case',item.name,item.text)}<section class="v-container v-how"><div class="v-how-copy"><h2>Context comes first.</h2><p>${e(item.detail)}</p><p><a href="${base}journal/${item.reading}/">Related reading →</a></p><a class="v-button" href="#demo">Explore the sample</a></div><div id="demo">${demoPanel()}</div></section>`,{active:'use-cases'})});}
  records.push({path:`variations/${variant.id}/how-it-works/index.html`,html:variationPage(variant,'How Form works',`${intro('The idea behind Form','A plan you can understand.','Form is developing a more personal approach to strength and movement. Here is what this working preview demonstrates—and what remains intended.')}<section class="v-container v-how"><div class="v-how-copy"><h2>One connected practice.</h2><ol><li><strong>Today:</strong> find a clear starting point.</li><li><strong>Plan:</strong> inspect the week and the context behind it.</li><li><strong>Workout:</strong> record what actually happened.</li><li><strong>Coach:</strong> ask questions and understand an adjustment.</li><li><strong>Progress:</strong> see confirmed history without promised outcomes.</li></ol><h2>Try the available example.</h2><p>The tabs, duration selection, sample set logging, and written example responses work in your browser. They use synthetic data only, live in memory, and reset on reload.</p><p>Personalized recommendations, real membership login, checkout, voice coaching, photo assessment, and mobile synchronization are not available in this website release.</p></div><div id="demo">${demoPanel()}</div></section>`,{active:'how'})});
  records.push({path:`variations/${variant.id}/account/index.html`,html:variationPage(variant,'Account availability',`${intro('Membership readiness','Explore first.','Real website signup, login, and payment are not connected in this private preview.')}<section class="v-container v-article"><h2>What is available now?</h2><p>Browse the website and try the synthetic workspace without an account.</p><button class="v-button secondary" type="button" disabled>Real signup and checkout unavailable</button><h2>What remains?</h2><p>A verified HTTPS browser/API origin, credentialed session qualification, and a tested purchase and cancellation provider are required. Private HTTP API metadata reach does not satisfy those requirements.</p><p>App and website membership will use one server-authoritative identity and entitlement contract. The local demo does not activate a membership.</p><a class="v-button" href="${base}#demo">Explore the demo →</a></section>`)});
  records.push({path:`variations/${variant.id}/privacy/index.html`,html:variationPage(variant,'Privacy and choices',`${intro('Privacy & choices','A clear preview.','No credentials, photos, microphone audio, or health answers are collected by these sample workspaces.')}<section class="v-container v-article"><h2>Demo data stays temporary.</h2><p>Sample set counters, chosen duration, and example selection exist only in page memory. They are not sent to an account, persisted in browser storage, or used for analytics. Reloading clears the interactions.</p><h2>Separate choices for future features.</h2><p>Progress storage, external AI processing, and optional improvement or training must have distinct choices and verified implementation. This website does not activate those features or claim their production privacy behavior is verified.</p><p><a href="/privacy/">Read the retained product privacy readiness notes →</a></p></section>`)});
  for(const own of ownPages[variant.id]?.({variant,base,articles,useCases})??[]){
   const record=records.find(item=>item.path===own.path);
   if(!record)throw new Error(`Unknown page: ${own.path}`);
   record.html=own.html;
  }
 }
 return records;
}
