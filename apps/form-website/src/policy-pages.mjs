import { escapeHtml as e, page, safeHref } from './shell.mjs';
import { factLabel } from './owner-facts.mjs';

// These pages describe the app and server as they run by default. When a feature that collects or sends something is
// turned on, change the matching sentence in the same pull request.
const draft = '<aside class="notice" data-draft><p><strong>Draft.</strong> This text is waiting for the owner’s approval. It is not legal advice.</p></aside>';

export function policyPages(facts, { render = page, preview = true, freeRelease = false } = {}) {
  const fact = key => facts[key] === null ? `<mark>[${factLabel(key)} not set]</mark>` : e(facts[key]);
  const mail = facts.contactEmail === null ? fact('contactEmail') : `<a href="mailto:${e(facts.contactEmail)}">${e(facts.contactEmail)}</a>`;
  const address = path => facts.siteUrl === null ? fact('siteUrl')
    : `<a href="${e(safeHref(facts.siteUrl + path))}">${e(facts.siteUrl + path)}</a>`;
  const policy = (path, title, description, lead, body) => ({ path: `${path}/index.html`, html: render(title,
    `<section class="page-intro container"><p class="eyebrow">The Form app</p><h1>${title}</h1><p>${lead}</p></section><article class="prose">${draft}${body}</article>`,
    { description, styles: ['/assets/policy.css'] }) });

  const privacy = policy('privacy', 'Privacy policy', 'What the Form app collects, why, where it goes and how to have it deleted.',
    'What the Form app collects, why, and what you can do about it.', `
<h2>The short version</h2>
<ul>
<li>Form keeps the answers you give and the workouts you log, so it can show them back to you and plan your training.</li>
${freeRelease ? '<li>On iPhone, on-device dictation keeps audio on your phone.</li>' : `<li>On iPhone, on-device dictation keeps audio on your phone. On the web, voice features can send audio to a transcription service.</li>`}
<li>There are no ads and no analytics trackers. Form has no code that sends your information to advertisers or data brokers.</li>
<li>If your account can be deleted in the app, Settings shows Delete account. If it doesn’t, write to ${mail}.</li>
</ul>

<h2>Who runs Form</h2>
<p>${fact('legalName')} runs Form. For anything about your information, write to ${mail}.</p>

<h2>What Form keeps on its server</h2>
<dl>
<dt>Your account</dt><dd>Your name, your email address and a scrambled form of your password. Form can’t read the password itself.</dd>
<dt>Your sign-ins</dt><dd>The network address and the type of app or browser each sign-in came from. Form also counts requests from each network address, to slow down password guessing.</dd>
<dt>Your profile</dt><dd>Your training experience and goals, and your age, height and body weight if you give them. You can skip those three.</dd>
<dt>Injuries and health notes</dt><dd>The body areas you want to work around, whether they’re getting worse, and any note you add. This is health information. Form uses it to decide what plan, if any, to offer you. You can skip it.</dd>
<dt>Your setup</dt><dd>Your equipment, schedule, units, ${freeRelease ? 'communication style' : 'coach style'}, and which exercise cues you keep or hide.</dd>
${freeRelease ? '<dt>UI customization</dt><dd>Form can remember your theme, layout and navigation.</dd>' : `<dt>UI customization</dt><dd>Form remembers the theme, layout, navigation and labels you save in Studio.</dd>`}
<dt>Custom exercises</dt><dd>Form keeps the names, cues, notes and targets you enter. Retiring an exercise keeps its history in your plans and workouts.</dd>
${freeRelease ? '' : `<dt>Coach conversation history</dt><dd>Form saves messages you send, replies, proposed plan changes and a record of changes you apply or undo.</dd>
<dt>Web transcription</dt><dd>When you use server transcription, Form keeps the attempt outcome and any returned text, even if you don’t send it to Coach. Form doesn’t save the recording.</dd>`}
<dt>Your training</dt><dd>Your plans and workouts: each set, its reps and weight, and when you did it.</dd>
<dt>Form checks you save</dt><dd>Numbers such as joint angles, tempo and the path of the bar, plus the coaching notes. Never the video.</dd>
${freeRelease ? '' : `<dt>Form Plus</dt><dd>Form uses purchase and promo records, subscription status and access dates to check your membership and prevent duplicate purchases.</dd>`}
</dl>
<p>When you change your profile, a plan or a set, Form keeps the earlier version too. A set you remove no longer counts in your totals, but its record stays on the server.</p>

<h2>What stays on your phone</h2>
<dl>
<dt>On-device dictation</dt><dd>When you dictate on your iPhone using on-device recognition, your phone turns speech into text without sending the audio anywhere. Only the text you check and accept is saved.</dd>
<dt>Form check videos</dt><dd>Your phone analyzes the video itself, whether you pick one or film it in Form. Form works from a temporary copy and deletes it when you finish or cancel. If the app closes partway, the copy is deleted the next time the app loads form check.</dd>
<dt>Body measurements</dt><dd>Lengths you type on the Body screens aren’t saved or uploaded. They clear when you leave those screens or the app.</dd>
<dt>Your sign-in</dt><dd>A key in your iPhone’s Keychain keeps you signed in. Signing out removes it.</dd>
<dt>Sets waiting to be saved</dt><dd>If a set hasn’t reached the server, your phone keeps it in the Keychain and sends it when you reopen that workout. Signing out doesn’t remove a waiting set.</dd>
</dl>

<h2>What Form doesn’t collect</h2>
<ul>
<li>Photos or videos. The server doesn’t accept them.</li>
<li>Your location or contacts.</li>
${freeRelease ? '' : `<li>Apple Health data. This version doesn’t read it.</li>
<li>Full payment card numbers. You enter payment details with the checkout provider.</li>`}
<li>Advertising identifiers, usage analytics or crash reports.</li>
</ul>

<h2>Who else receives your information</h2>
<p>Some choices involve someone else, and only if the app offers them and you use one:</p>
<ul>
${freeRelease ? '' : `<li><strong>Voice on the web.</strong> Your browser may send audio to its speech recognition provider. If server transcription is enabled, Form sends the recording to xAI’s Grok transcription service for conversion to text. You can type instead.</li>
<li><strong>Subscriptions.</strong> Stripe handles web checkout and Apple handles App Store purchases. The provider receives a purchase reference and plan details and sends Form transaction and renewal information.</li>
<li><strong>Apple, Google or Facebook sign-in.</strong> That company learns you’re signing in to Form, and gives Form an account identifier and your email address. It may also give Form your name.</li>
<li><strong>Phone sign-in.</strong> Your number goes to Twilio, which texts you the code and checks it.</li>`}
<li><strong>Codes by email.</strong> If you ask for a code to reset your password or change your email address, a mail company delivers it: Postmark or Resend, whichever Form is using. It receives the email address the code goes to and the email itself, including the code.</li>
</ul>
<p>Links in the app, such as research sources, open other websites. Those sites have their own policies.</p>

<h2>How long Form keeps it</h2>
<p>Form doesn’t delete your information on a schedule. It stays until someone deletes it.</p>
<p>Before some updates, the server makes a full copy of its database, so a failed update can be undone. Nothing deletes those copies automatically. Information that has been deleted can remain in an older copy until that copy is deleted too.</p>

<h2 id="delete">How to delete it</h2>
<ul>
<li><strong>A form check:</strong> open it in Progress and choose Delete. Form keeps a small record that something was deleted, without the numbers.</li>
<li><strong>Your age, height, weight or injury notes:</strong> clear them in the app, under Settings, where you can also change your other answers. The earlier version stays on the server, as described above.</li>
<li><strong>Your whole account:</strong> open Settings and choose Delete account, if it’s there. If it isn’t, write to ${mail} from the email address on your account and ask for it to be deleted.</li>
</ul>
${freeRelease ? '<p>After deletion, Form keeps a random account ID with a record that it was deleted and counts of recent sign-in attempts by network address. Older copies of the database can still hold your information, as described above.</p>' : `<p>After your account is deleted, Form keeps a random account ID with a record that it was deleted, purchase records linked to that ID if you made any, and counts of recent sign-in attempts by network address. If you were invited, your email address stays on the invite list until we remove it. Older copies of the database can still hold your information, as described above.</p>`}

<h2>Age</h2>
<p>You must be at least ${fact('minimumAge')} to use Form. The app asks your age but doesn’t check it.</p>

${freeRelease ? '' : `<h2>This website</h2>
<p>Form uses a session cookie to keep you signed in on the web. Your browser stores a signal so other tabs can refresh when your session changes. During checkout, your tab remembers which workspace page to reopen. Blog drafts stay in your browser until you remove them.</p>`}
${preview ? '<p><a href="/preview-privacy/">How the website preview handles your choices</a></p>' : ''}

<h2>Changes</h2>
<p>The current version of this policy is at ${address('/privacy/')}.</p>`);

  const terms = policy('terms', 'Terms of use', 'The rules for using the Form app.',
    'What you can expect from Form, and what it expects from you.', `
<h2>Who this is between</h2>
<p>These terms are between you and ${fact('legalName')}, who runs Form. By using the app you agree to them. If you don’t agree, don’t use it.</p>

<h2>Who can use Form</h2>
<ul>
<li>You must be at least ${fact('minimumAge')}.</li>
${freeRelease ? '<li>Create your account in the iPhone app with your email address.</li>' : `<li>Form is invite-only for now. Sign up with the email address you were invited with.</li>`}
<li>Keep your password to yourself. If you think someone else has it, choose “Sign out everywhere” in Settings and write to ${mail}.</li>
</ul>

<h2>Form isn’t medical care</h2>
<p>Form offers general exercise information. It doesn’t diagnose, treat or replace a doctor or physical therapist, and nobody watches your workouts or answers in real time.</p>
<ul>
<li>If you’re returning after an injury or illness, get cleared by a clinician first and follow their limits.</li>
<li>Stop if something hurts or feels wrong.</li>
<li>In an emergency, such as chest pain, fainting or sudden weakness, call your local emergency number. Don’t wait for the app or for support.</li>
</ul>
<p>Form check estimates movement from a side-view video. It can be wrong, and it can’t tell you whether a lift is safe for you.</p>

${freeRelease ? '<h2>What to expect</h2><p>Check dictated answers before saving them. Keep your own copy of important records.</p>' : `<h2>What it costs</h2>
<p>The web workspace requires active Form Plus access. Plans cost $7/week, $20/month or $150/year in US dollars. A redeemed promo code gives access for its stated period without a charge or automatic renewal.</p>
<p>Subscriptions renew automatically at your chosen rate until canceled. There’s no free trial. The first charge is due at checkout. Cancel through your purchase provider before renewal to avoid the next charge. You retain access through the paid period. Signing out or deleting your Form account does not cancel a subscription.</p>
<p>Checkout marked as a test uses simulated payments. No real charges are made.</p>

<h2>What to expect</h2>
<p>Review voice transcripts, Coach proposals and custom exercises before using them. Saving a layout in Studio changes how your workspace looks. Form keeps your Coach conversation history and saved settings as described in the privacy policy.</p>
<p>Form is still being built. Features can change and information can be lost. Account settings remain available without Form Plus. Where offered, you can export your data there. Check the export for omissions and keep your own copy of important records.</p>`}

<h2>Your information</h2>
<p>The <a href="/privacy/">privacy policy</a> says what Form keeps, where, and how to have it deleted.</p>

<h2>Leaving</h2>
<p>You can stop using Form at any time. To have your account deleted, <a href="/privacy/#delete">follow these steps</a>.</p>

<h2>Changes</h2>
<p>The current version of these terms is at ${address('/terms/')}.</p>`);

  const support = policy('support', 'Get help', 'How to reach a person about the Form app, and answers to common problems.',
    `Write to ${mail}.`, `
<h2>What to put in your email</h2>
${freeRelease ? '<p>Tell us what you tried, what happened and which iPhone model you use. Don’t send your password or medical records.</p>' : `<p>Say what you were doing, what you expected and what happened. Add your iPhone model and the version line at the bottom of the app’s Settings screen. Don’t send your password or medical records.</p>`}
<p>Support can’t help with a medical emergency. Call your local emergency number.</p>

<h2>Common problems</h2>
<h3>I can’t create an account</h3>
${freeRelease ? '<p>In Form, choose Continue with email and then Create an account. If you already have an account, sign in instead.</p>' : `<p>Form is invite-only for now. Use the exact email address you were invited with.</p>`}
<h3>I forgot my password</h3>
<p>Look for “Forgot password?” where you enter your password. If it isn’t there, write to us.</p>
<h3>A set didn’t save</h3>
<p>Reopen the same workout on the same iPhone while you’re online. Form keeps an unsent set on that phone and sends it again.</p>
<h3>Voice answers don’t work</h3>
<p>In your iPhone’s Settings, check that Form can use the microphone and speech recognition. Voice also needs speech recognition that works on the phone itself, which not every phone and language has. You can always type instead.</p>
<h3>I want something deleted</h3>
<p><a href="/privacy/#delete">How to delete a form check, a health answer or your whole account</a></p>

<h2>More about Form</h2>
<ul><li><a href="/privacy/">Privacy policy</a></li><li><a href="/terms/">Terms of use</a></li></ul>`);
  return [privacy, terms, support];
}
