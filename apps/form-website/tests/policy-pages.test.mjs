import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {access,mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {buildSite,root} from '../build.mjs';
import {readOwnerFacts} from '../src/owner-facts.mjs';
import {policyPages} from '../src/policy-pages.mjs';

const env={FORM_LEGAL_NAME:'Example & Co',FORM_CONTACT_EMAIL:'help@form.example',FORM_SITE_URL:'https://form.example/',FORM_MINIMUM_AGE:'16'};
async function scratch(visit){
 const dir=await mkdtemp(join(tmpdir(),'form-policy-'));
 try{await visit(dir);}finally{await rm(dir,{recursive:true,force:true});}
}

test('a public build names every missing owner fact and writes nothing',()=>scratch(async dir=>{
 const output=join(dir,'site');
 await assert.rejects(()=>buildSite({output,publicBuild:true,env:{}}),error=>Object.keys(env).every(name=>error.message.includes(name)));
 for(const name of Object.keys(env)){
  await assert.rejects(()=>buildSite({output,publicBuild:true,env:{...env,[name]:''}}),error=>
   error.message.startsWith('A public build needs these owner facts:')&&Object.keys(env).every(other=>error.message.includes(other)===(other===name)));
 }
 await assert.rejects(()=>access(output),{code:'ENOENT'});
 const cliEnv=Object.fromEntries(Object.entries(process.env).filter(([name])=>!Object.hasOwn(env,name)));
 await assert.rejects(()=>promisify(execFile)(process.execPath,[join(root,'build.mjs'),'--public',output],{env:cliEnv}),error=>
  error.code===1&&error.stderr.startsWith('A public build needs these owner facts:')&&!error.stderr.includes('    at '));
 await assert.rejects(()=>access(output),{code:'ENOENT'});
}));

test('a wrong owner fact stops any build',()=>{
 for(const [name,values] of Object.entries({
  FORM_LEGAL_NAME:[' ','A\nB','x'.repeat(121)],
  FORM_CONTACT_EMAIL:['help','help@form','a@b.example?bcc=c@d.example','A <a@b.example>'],
  FORM_SITE_URL:['http://form.example','https://form.example/privacy','https://user@form.example','https://localhost','https://192.0.2.1','https://host.local'],
  FORM_MINIMUM_AGE:['12','22','16.5','sixteen'],
 }))for(const value of values)assert.throws(()=>readOwnerFacts({...env,[name]:value}),new RegExp(`^Error: ${name} must be`),`${name}=${value}`);
});

test('a public build prints the supplied facts, escaped, and keeps the draft notice',()=>scratch(async dir=>{
 const {output}=await buildSite({output:join(dir,'site'),publicBuild:true,env});
 const [privacy,terms,support]=await Promise.all(['privacy','terms','support'].map(name=>readFile(join(output,name,'index.html'),'utf8')));
 for(const html of [privacy,terms,support]){
  assert.match(html,/data-draft>.*not legal advice/);
  assert.match(html,/href="mailto:help@form\.example"/);
  assert.doesNotMatch(html,/not set\]/);
 }
 for(const html of [privacy,terms]){
  assert.match(html,/Example &amp; Co/);
  assert.match(html,/at least 16\b/);
 }
 assert.match(privacy,/href="https:\/\/form\.example\/privacy\/"/);
 assert.match(terms,/href="https:\/\/form\.example\/terms\/"/);
}));

test('a preview marks each missing fact instead of inventing one',()=>{
 const [privacy,terms,support]=policyPages(readOwnerFacts()).map(page=>page.html);
 for(const label of ['legal name','contact email','web address','minimum age'])for(const html of [privacy,terms])assert.ok(html.includes(`<mark>[${label} not set]</mark>`),label);
 assert.ok(support.includes('<mark>[contact email not set]</mark>'));
 for(const html of [privacy,terms,support])assert.doesNotMatch(html,/mailto:/);
});

test('the privacy policy covers each promised topic, and its deletion link resolves',()=>{
 const [privacy,terms,support]=policyPages(readOwnerFacts()).map(page=>page.html);
 for(const topic of [/Injuries and health notes/,/body weight/,/without sending the audio/,/id="delete"/,/full copy of its database/,/What Form doesn’t collect/])assert.match(privacy,topic);
 for(const topic of [/Web transcription/,/xAI/,/Coach conversation history/,/UI customization/,/Custom exercises/,/Stripe/,/session cookie/])assert.match(privacy,topic);
 for(const topic of ['Form Plus','$7/week','$20/month','$150/year','renew automatically','does not cancel','simulated payments'])assert.ok(terms.includes(topic),topic);
 assert.doesNotMatch(terms,/can’t export your data|can’t buy anything/);
 for(const html of [terms,support])assert.match(html,/href="\/privacy\/#delete"/);
 // The app offers deletion only on some servers and accounts, so the page must hold either way and say what is kept.
 assert.doesNotMatch(privacy,/can’t delete your account inside the app|the app can’t do this yet/);
 for(const topic of [/<strong>Your whole account:<\/strong> open Settings and choose Delete account, if it’s there/,/If it isn’t, write to/,/purchase records/,/invite list/,/network address/])assert.match(privacy,topic);
});

test('the privacy policy distinguishes unscored saves from older form checks',()=>{
 const [privacy]=policyPages(readOwnerFacts()).map(page=>page.html);
 const checks=privacy.match(/<dt>Form checks you save<\/dt><dd>([^<]+)<\/dd>/)?.[1];
 assert.ok(checks);
 assert.match(checks,/lift category, the date, whether you filmed the set live or chose a video, any links to a workout or set, and your rep count if you confirmed one/);
 assert.match(checks,/Older checks may still contain earlier measurements, scores and coaching notes/);
 assert.match(checks,/never saves the video to your account/);
 assert.doesNotMatch(checks,/joint angles|tempo|path of the bar/);
});

test('the privacy policy names who delivers emailed codes and what they receive, only when that is offered and used',()=>{
 const [privacy]=policyPages(readOwnerFacts()).map(page=>page.html);
 const section=privacy.slice(privacy.indexOf('Who else receives your information'),privacy.indexOf('How long Form keeps it'));
 assert.match(section,/only if the app offers them and you use one:/);
 const item=section.match(/<li><strong>Codes by email\.<\/strong>.*<\/li>/)?.[0]??'';
 for(const fact of [/reset your password/,/change your email address/,/Postmark or Resend/,/receives the email address/,/including the code/])assert.match(item,fact);
});
