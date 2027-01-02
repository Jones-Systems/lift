import { page, squat } from './public-pages.mjs';
const email =
  '<label class="field">Email<input class="input" type="email" name="email" maxlength="254" autocomplete="username" required></label>';
const password = (
  fresh,
) => `<label class="field">${fresh ? 'New password' : 'Password'}<input class="input" type="password" name="password" autocomplete="${fresh ? 'new' : 'current'}-password" minlength="12" maxlength="128" required><span class="hint">12–128 characters</span></label>
<button type="button" class="link" data-show>Show password</button>`;
export function authPage(signup = false) {
  const title = signup ? 'Create your account' : 'Sign in';
  return page(
    title,
    `<div class="auth"><div class="scene-side"><div class="sun" aria-hidden="true"></div><p class="t-section">${signup ? 'Start with the day you’ve got.' : 'Your plan’s where you left it.'}</p><div>${squat}</div></div>
<div class="form-side"><div class="authform" data-auth="${signup ? 'signup' : 'login'}">
<div id="credentials" class="stack"><h1 class="t-section">${title}</h1>
${signup ? '<p>Form is invite-only. Use the email you were invited with. <a href="/login/">Sign in instead</a></p>' : '<p>New here? <a href="/signup/">Create an account</a></p>'}
<div class="providers">${['Google', 'Apple', 'Facebook'].map((name) => `<button class="provider" data-provider="${name.toLowerCase()}" aria-disabled="true" aria-describedby="${name}"><span>Continue with ${name}<small id="${name}">Not connected on this server yet</small></span></button>`).join('')}</div>
<div class="or">or use your email</div>
<form method="post" id="email"><fieldset disabled class="fields">${signup ? '<label class="field">Name<input class="input" name="name" maxlength="100" required autocomplete="name"></label>' : ''}${email}${password(signup)}
${signup ? '<div id="signup-code" hidden><label class="field">Email code<input class="input" name="otp" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{8}" maxlength="8" disabled required></label><button id="signup-resend" type="button">Send another code</button></div>' : ''}
<button class="btn">${title}</button></fieldset></form>
${signup ? '' : '<a href="#reset">Forgot password?</a>'}</div>
${
  signup
    ? ''
    : `<div class="stack" id="reset" hidden><h1 class="t-section">Reset password</h1>
<form method="post" id="request"><fieldset disabled class="fields">${email}<button class="btn">Send code</button></fieldset></form>
<form method="post" id="confirm" hidden><fieldset class="fields"><label class="field">8-digit code<input class="input" name="otp" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{8}" required></label>
${password(true)}<p>Changing your password signs you out on every device.</p><button class="btn">Change password</button></fieldset></form><a href="/login/">Back to sign in</a></div>`
}
<p role="status" id="message">Checking sign-in options…</p></div></div></div>`,
    { script: 'auth-billing', active: 'login' },
  );
}
const plans = [
  ['weekly', 'Weekly', '$7', 'a week', '$364 over a full year'],
  ['monthly', 'Monthly', '$20', 'a month', '$240 over a full year'],
  ['yearly', 'Yearly', '$150', 'a year', '$12.50 a month'],
];
const chooser = (name, picked, { off = false } = {}) =>
  `<fieldset class="plans"${off ? ' disabled' : ''}><legend class="sr">How often to pay</legend>${plans.map(([v, l, p, per, note]) => `<label class="plan"><input type="radio" name="${name}" value="${v}"${v === picked ? ' checked' : ''}><span><b>${l}</b><span class="t-meta">${note}</span></span><span class="amt">${p}<span class="t-meta">${per}</span></span></label>`).join('')}</fieldset>`;
const pay = (gate = false) => `<section class="panel stack"><h2 class="t-section">${gate ? 'Choose a plan' : 'Form Plus'}</h2>
<p class="notice" id="availability" role="status">Checking test checkout availability…</p>
<form id="checkout" method="post" class="stack">${chooser('plan', 'monthly')}
<label class="agree"><input type="checkbox" name="consent" required> I agree to automatic renewal.</label>
<p id="terms" role="status"></p>
<button class="btn" aria-disabled="true" aria-describedby="availability terms">Start test checkout</button></form>
<div id="preview" class="stack stack--tight" hidden>
<button type="button" class="btn btn--quiet" id="skip-payment" aria-describedby="preview-status">Skip payment</button>
<p id="preview-status" role="status">Your test account includes Form Plus. No card or subscription needed.</p></div>
<a href="${gate ? '#promo' : '/account/#promo'}">Have a promo code?</a></section>`;
const promo = `<form id="promo" class="stack" method="post"><h2 class="t-card">Use a code</h2><p>Code access starts immediately. No charge or automatic renewal.</p>
<label class="field">Promo code<input class="input" name="code" pattern="[a-zA-Z0-9_\\-]{3,64}" maxlength="64" required></label>
<button class="btn" disabled>Redeem code</button><p role="status" id="redeemed"></p></form>`;

export const subscriptionGate = `<template id="subscription">
<link rel="stylesheet" href="/assets/styles/public.css">
<div class="wrap price"><div class="price-head stack">
<h1 class="t-page">Form Plus Subscription Required</h1>
<p class="t-lede">Choose a plan or <a href="#promo">redeem a code</a> to open your workouts, progress, Coach and Studio.</p>
<p><a href="/account/#settings">Account settings</a> stay available for data export and account deletion.</p>
</div>${pay(true)}<div class="price-how">${promo}</div></div></template>`;
export function billingPage(account = false) {
  return page(
    account ? 'Account' : 'Pricing',
    account
      ? `
<div class="wrap account"><nav class="side" aria-label="Account"><a href="#membership">Membership</a><a href="#promo">Promo code</a><a href="#settings">Settings</a><a href="/app/">Open app</a></nav>
<div class="main"><h1 class="t-page">Your account</h1><section class="member stack" id="membership">
<h2 class="t-section" id="access">Checking your membership…</h2><p id="grant"></p><a href="/account/">Check again</a></section>
${promo}
${pay()}<section class="stack" id="settings"><h2 class="t-card">Profile and settings</h2><p id="profile"></p><a href="/studio/">UI Customizer Studio</a>
<button class="btn btn--quiet" id="signout" hidden>Sign out</button>
<h3 class="t-small">Export data</h3>
<p id="export-status" role="status">Checking export availability…</p>
<form class="stack" id="export" method="post" hidden>${password(false)}
<button type="submit" class="btn btn--quiet">Download data</button></form>
<h3 class="t-small">Delete account</h3>
<p>Deletion permanently closes your account and signs you out everywhere. It does not cancel subscriptions.
<a href="/privacy/#delete">What stays on file and how to request deletion</a></p>
<p id="delete-status" role="status">Checking deletion availability…</p>
<form class="stack" id="delete" method="post" hidden>${password(false)}
<label><input type="checkbox" name="confirm" required> I understand this permanently deletes my account.</label>
<button class="btn btn--quiet">Delete account</button></form>
</section></div></div>`
      : `
<div class="price-bg"><div class="wrap price"><div class="stack price-head"><h1 class="t-page">One membership. Pay by the week, month or year.</h1><p class="t-lede">Prices in US dollars. Checkout is for testing only. No real charges.</p></div>
${pay()}<section class="stack price-how"><h2 class="t-card">How paying works</h2><p>Form Plus renews automatically until canceled. There’s no free trial. Cancel before renewal to avoid the next payment. Access continues to the end of the paid period.</p><p>Manage Apple subscriptions in your Apple account. Online cancellation isn’t available here yet.</p><a href="/account/">View membership</a></section></div></div>`,
    { script: 'auth-billing', active: account ? 'account' : 'pricing', member: account },
  );
}
