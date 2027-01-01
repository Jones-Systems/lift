// User-facing error copy keyed by server/native code (design/form-onboarding/v1/copy.md).
// Evidence copy and its qualifiers live beside their screens and change only with a cited source.
import { ApiError } from '../../api/client';

export const COPY = {
  network: 'Couldn’t reach Form. Check your connection, then try again.',
  requestBusy: 'Form is still working on another request for this email. Wait a moment, then try again.',
  refused: 'That didn’t work. Try again.',
  invalidEmail: 'Enter a full email address, like name@example.com.',
  invalidCredentials: 'That email and password don’t match an account. Check both and try again.',
  registrationUnavailable: 'This email isn’t on the invite list. Check it, or ask for an invite.',
  stale: 'This changed on another device. We’ve loaded the latest, so check it and save again.',
  newerItem: 'Update the app to see this',
  newerItems: 'Update the app to see newer items',
  starHelp: 'Star up to two to see them while you train. The first one you star is the largest.',
  starLimit: 'You can star two cues. Unstar one first.',
  starUnavailable: 'Starring isn’t available right now.',
  promoUnavailable: 'That code has expired or has already been used. Check it, or ask for a new one.',
  promoAlreadyRedeemed: 'You’ve already used this code. Your access is in Settings.',
  onboardingIncomplete: 'A few answers are missing. We’ll take you back to them.',
  signedOut: 'You’ve been signed out. Sign in to pick up where you left off.',
  passwordUnconfirmed: 'You’ve been signed out, so your password probably changed. Sign in with the new one. If that fails, use the old one.',
  speechDenied: 'Voice answers need microphone and speech recognition access. Turn both on for Form in Settings, or type your answer.',
  speechRestricted: 'Microphone or speech recognition is restricted on this iPhone, for example by Screen Time or device management, and Form can’t change that. You can type your answer instead.',
  speechMissed: 'We didn’t catch that. Try again, or type it.',
  appleUnconfigured: 'Apple sign-in isn’t set up yet. Use your email for now.',
  appleUnavailable: 'Apple sign-in isn’t available on this device. Use your email instead.',
  appleInvalid: 'We couldn’t confirm your Apple sign-in. Try again, or use your email.',
} as const;

/** In place of items in a list that only a newer version of the app can show. */
export const newerItemsCopy = (count: number) => count === 1 ? COPY.newerItem : COPY.newerItems;

/** "This iPhone can't turn speech into text on the device for <locale> right now…" */
export const speechUnavailableCopy = (localeName: string) =>
  `This iPhone can’t turn speech into text on the device for ${localeName} right now. Your answer won’t be sent anywhere else.`;

/** A refusal without wording repeats its code as the message. A code has no spaces, and people never see one. */
const worded = ({ message }: ApiError): string => /\s/.test(message.trim()) ? message : COPY.refused;

/** Unknown-effect copy comes from the transport: it already says to retry the same action unchanged. */
export function errorCopy(error: unknown): string {
  if (!(error instanceof ApiError)) return COPY.network;
  switch (error.code) {
    case 'network_unavailable': return error.effectUnknown ? worded(error) : COPY.network;
    case 'invalid_response': return worded(error);
    case 'credential_request_busy': return COPY.requestBusy;
    case 'registration_unavailable': return COPY.registrationUnavailable;
    case 'stale_revision': return COPY.stale;
    case 'promo_unavailable': return COPY.promoUnavailable;
    case 'promo_already_redeemed': return COPY.promoAlreadyRedeemed;
    case 'onboarding_incomplete': return COPY.onboardingIncomplete;
    case 'unauthenticated': return COPY.signedOut;
    case 'apple_unconfigured': return COPY.appleUnconfigured;
    case 'apple_unavailable': return COPY.appleUnavailable;
    case 'invalid_apple_response': return COPY.appleInvalid;
    default:
      if (error.status === 401) return COPY.invalidCredentials;
      if (error.status === 0 || error.status >= 500) return COPY.network;
      return worded(error);
  }
}

/** The Apple sheet cancelled by the user is not an error state. */
export function isUserCancel(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return code === 'ERR_REQUEST_CANCELED' || code === 'ERR_CANCELED';
}

export const setWord = (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`;
export const repsText = (min: number, max: number) => (min === max ? `${min} reps` : `${min}–${max} reps`);
export const movementWord = (n: number) => `${n} ${n === 1 ? 'movement' : 'movements'}`;

/** Weight label honoring loadUnit; storage stays canonical kg. */
export function loadText(kg: number, unit: 'kg' | 'lb'): string {
  if (kg === 0) return 'body weight';
  if (unit === 'lb') return `${Math.round(kg * 2.20462 * 2) / 2} lb`;
  return `${kg} kg`;
}

type LoadKind = 'weight' | 'band' | 'body';

/** How an exercise is loaded, from its catalog load label. */
export const loadKind = (label: string | undefined): LoadKind =>
  !label || /^Bodyweight/i.test(label) ? 'body' : /^Band/i.test(label) ? 'band' : 'weight';

/** A zero target means no weight has been chosen; only a body-weight movement reads "body weight". */
export function targetLoad(kg: number, unit: 'kg' | 'lb', label: string | undefined): string {
  if (kg !== 0) return loadText(kg, unit);
  return { weight: 'choose your weight', band: 'choose your band', body: 'body weight' }[loadKind(label)];
}

/** How to find a starting weight, how hard to work and when to move on. General fitness defaults, not clinical advice. */
export function startGuide(kind: LoadKind, low = 8, high = 12): string {
  const rest = kind === 'weight' && high <= 10 ? '2 to 3 minutes' : '1 to 2 minutes';
  const effort = `Finish each set with about 2 good reps left, and rest ${rest}. When every set reaches ${high} reps in two workouts in a row,`;
  if (kind === 'body') return `${effort} move more slowly or pause at the hardest point. If that goes badly, go back a step.`;
  const [thing, light, up, down] = kind === 'band'
    ? ['band', 'start with a light one', 'use a stronger band or shorten it', 'go lighter'] : ['weight', 'start light', 'go up a small step', 'go down'];
  return `Find your ${thing}: ${light} and do ${low} reps. If more than 3 further clean reps feel possible, ${up}. If 1 more would be a struggle, ${down}. `
    + `${effort} use ${kind === 'band' ? 'a stronger band' : 'the next weight up'} and start again at ${low}. If that goes badly, go back down.`;
}

export function shortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
