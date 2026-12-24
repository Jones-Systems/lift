import type { StandardVoiceSnapshot } from './contracts';

export type StandardCoachingNotice = Readonly<{ title: string; message: string }>;
const notice = (title: string, message: string): StandardCoachingNotice => Object.freeze({ title, message });

/** Shown on the person's own device, so the reset uses the device's time zone unless one is given. */
function resetTime(atMs: number, timeZone?: string): string {
  const zone = timeZone === undefined ? {} : { timeZone };
  const at = new Date(atMs);
  const day = at.toLocaleDateString('en-US', { month: 'long', day: 'numeric', ...zone });
  const time = at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', ...zone });
  return `${day} at ${time}`;
}

/** What happened to a coaching request that gave no reply, whether it counted, and what to do next. */
export function standardCoachingNotice(snapshot: StandardVoiceSnapshot, timeZone?: string): StandardCoachingNotice | null {
  switch (snapshot.usage) {
    case 'limit_reached': return notice('You’ve reached your coaching limit', (snapshot.usageResetsAtMs === undefined
      ? 'You can ask your coach again when your next month starts.'
      : `You can ask your coach again on ${resetTime(snapshot.usageResetsAtMs, timeZone)}.`)
      + ' This request didn’t count, and you can still log workouts.');
    case 'not_entitled': return notice('Coaching isn’t included in your account',
      'This request didn’t count, and you can still log workouts.');
    case 'unconfigured': return notice('Coaching isn’t available yet', 'This request didn’t count, and you can still log workouts.');
    case 'unavailable': return notice('Coaching isn’t available right now', 'Try again in a few minutes. You can still log workouts.');
    case 'key_conflict': return notice('Your request didn’t go through', 'It didn’t count. Ask your question again.');
    case 'replayed': return notice('We couldn’t load that reply',
      'Your coach already received this request, so it won’t count twice. Asking again is a new request.');
    case undefined: break;
  }
  if (snapshot.phase !== 'failed' && snapshot.phase !== 'unknown') return null;
  if (snapshot.outcome === undefined || snapshot.outcome === 'succeeded') return null;
  if (snapshot.accounting === 'not_reserved' || snapshot.accounting === 'released' || snapshot.accounting === 'not_consumed')
    return notice('Your coach couldn’t answer', 'This request didn’t count. Try again.');
  return notice('We didn’t get your coach’s reply',
    'If your coach had already finished answering, this request counts. Check your connection and try again.');
}
