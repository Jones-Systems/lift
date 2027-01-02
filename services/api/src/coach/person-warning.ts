import { spokenStop } from '../voice-coaching/spoken-warning.js';
import { mostUrgent, safetyWarnings, type SafetyWarning } from './rules.js';

/**
 * The fixed warning for something a person typed or said, on every coach route. It runs both wording checks, because
 * each catches signs the other misses, and returns the most urgent result. When both find something equally urgent,
 * `reply` keeps the coach rules' wording and `spoken` keeps the wording Standard voice already uses.
 * Do not use it on the coach's own speech: the wider check reads "Keep your chest up and squeeze" as chest pain.
 *
 * `recent` limits the wider check, whose cost grows steeply with length, when a growing transcript is checked repeatedly.
 */
export function personWarning(message: string, recent = message): SafetyWarning | null {
  const wider = spokenStop(recent), found = mostUrgent([...safetyWarnings(message), wider]);
  return found && { ...found, spoken: wider?.urgency === found.urgency ? wider.spoken : found.spoken };
}
