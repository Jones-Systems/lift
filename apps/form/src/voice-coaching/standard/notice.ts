import type { StandardVoiceSnapshot } from './contracts';

export type StandardCoachingNotice = Readonly<{ title: string; message: string }>;
const notice = (title: string, message: string): StandardCoachingNotice => Object.freeze({ title, message });

const counted = 'This request counted.';
const notCounted = 'This request didn’t count.';
const unconfirmed = 'A request your coach answered usually counts.';
const undecided = 'We’re not sure yet whether this request counted.';
const onlyIfAnswered = 'It counts only if your coach had already answered.';
const canLog = 'You can still log workouts.';

/** Shown on the person's own device, so the reset uses the device's time zone unless one is given. */
function resetTime(atMs: number, timeZone?: string): string {
  const zone = timeZone === undefined ? {} : { timeZone };
  const at = new Date(atMs);
  const day = at.toLocaleDateString('en-US', { month: 'long', day: 'numeric', ...zone });
  const time = at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', ...zone });
  return `${day} at ${time}`;
}

/**
 * What happened to a coaching request that did not play in full, whether it counted, and what to do next.
 * It says a request counted, or didn't, only when that is known.
 */
export function standardCoachingNotice(snapshot: StandardVoiceSnapshot, timeZone?: string): StandardCoachingNotice | null {
  const { phase, outcome, accounting, failure } = snapshot;
  switch (snapshot.usage) {
    case 'limit_reached':
      if (snapshot.usageAvailableNow) return notice('You can ask your coach again now', `${notCounted} Ask your question again.`);
      if (snapshot.usageHeld) return notice('Your last question is still finishing', `${notCounted} Ask again in a few minutes.`);
      // A reset time comes only with proof that everything was used. Without it, the refusal may already be out of date.
      if (snapshot.usageResetsAtMs === undefined)
        return notice('Your coach couldn’t take that question', `${notCounted} Try again in a few minutes. ${canLog}`);
      return notice('You’ve reached your coaching limit',
        `You can ask your coach again on ${resetTime(snapshot.usageResetsAtMs, timeZone)}. ${notCounted} ${canLog}`);
    case 'not_entitled': return notice('Coaching isn’t included in your account', `${notCounted} ${canLog}`);
    case 'unconfigured': return notice('Coaching isn’t available yet', `${notCounted} ${canLog}`);
    case 'unavailable': return notice('Coaching isn’t available right now', `${undecided} Try again in a few minutes. ${canLog}`);
    case 'key_conflict': return notice('Your request didn’t go through', `${notCounted} Ask your question again.`);
    case 'replayed_charged': return notice('We couldn’t load that reply',
      'Your coach already answered this request, and it counted once. Asking again is a new request.');
    case 'replayed_not_charged': return notice('Your coach didn’t answer that request', `${notCounted} Ask your question again.`);
    case 'replayed': return notice('Your coach already has this request', `${undecided} It can’t count twice.`);
    case undefined: break;
  }
  if (phase !== 'failed' && phase !== 'unknown' && phase !== 'idle' && phase !== 'unavailable'
    && phase !== 'cleanup_incomplete') return null;
  // Without an outcome, nothing was sent.
  if (outcome === undefined) switch (failure) {
    case 'acquisition_failed': case 'capture_failed': case 'audio_invalid':
      return notice('We couldn’t record your question', `${notCounted} Check microphone access in Settings, then try again.`);
    case 'host_unavailable': case 'turn_unavailable':
      return notice('Coaching isn’t available right now', `${notCounted} ${canLog}`);
    case 'cleanup_failed':
      return notice('The microphone didn’t close properly', `${notCounted} Leave Coach and open it again.`);
    default: return null;
  }
  if (accounting === 'settled' || accounting === 'delivered') {
    const charge = accounting === 'settled' ? counted : unconfirmed;
    if (failure === 'cleanup_failed') return notice('The audio didn’t close properly', `${charge} Leave Coach and open it again.`);
    if (outcome === 'succeeded' && failure === undefined) return null;
    return notice('We couldn’t play your coach’s reply',
      `${charge} ${snapshot.reviewAvailable ? 'You can read the reply here.' : 'Asking again is a new request.'}`);
  }
  // A safety reply is free when the coach itself could not answer.
  if (accounting === 'not_consumed' && outcome === 'succeeded' && failure === undefined) return null;
  if (accounting === 'not_consumed' && failure === 'playback_failed' && snapshot.reviewAvailable)
    return notice('We couldn’t play your coach’s reply', `${notCounted} You can read the reply here.`);
  if (accounting === 'not_reserved' || accounting === 'released' || accounting === 'not_consumed')
    return notice('Your coach couldn’t answer', `${notCounted} Try again.`);
  if (snapshot.reviewAvailable) return notice('Something went wrong with this request', undecided);
  return failure === undefined
    ? notice('You stopped this request', `${undecided} ${onlyIfAnswered}`)
    : notice('We didn’t get your coach’s reply', `${undecided} ${onlyIfAnswered} Check your connection, then try again.`);
}
