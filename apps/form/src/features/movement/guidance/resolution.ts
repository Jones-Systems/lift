import type { AdaptiveFact, AdaptiveRequest } from '../../../../../../services/api/src/planning/adaptive/contracts';

type Entry = { fact: AdaptiveFact; turn: string; at: number; confirmed: boolean };

function sameAnswer(left: AdaptiveFact['value'], right: AdaptiveFact['value']): boolean {
  return left === right || (Array.isArray(left) && Array.isArray(right) &&
    left.length === right.length && left.every(key => right.includes(key)));
}

// Mirror only the check-in portion of resolveConversation. The API owns history,
// preflight and clinical escalation. The parity test runs both on the same inputs.
export function resolvedCheckIn(request: AdaptiveRequest, now: number): boolean {
  if (!Number.isFinite(now)) return false;
  const turns = new Set<string>();
  const ids = new Set<string>();
  const active = new Map<string, Entry>();
  let last = -Infinity;
  for (const turn of request.turns) {
    const at = Date.parse(turn.at);
    if (!Number.isFinite(at) || at > now || at < last || turns.has(turn.id)) return false;
    turns.add(turn.id);
    last = at;
    for (const fact of turn.facts) {
      if (ids.has(fact.id)) return false;
      ids.add(fact.id);
      if (fact.kind === 'symptoms' && fact.value !== 'uncertain' &&
          fact.value !== 'none' && fact.value !== 'familiar_stable_soreness') return false;
      if (fact.corrects !== undefined) {
        const prior = active.get(fact.corrects);
        if (!prior || prior.turn === turn.id || prior.fact.kind !== fact.kind || turn.source !== 'user') return false;
        active.delete(fact.corrects);
      }
      active.set(fact.id, { fact, turn: turn.id, at, confirmed: turn.source === 'user' });
    }
  }
  const fields = new Set<AdaptiveFact['kind']>();
  const confirmed = new Map<AdaptiveFact['kind'], AdaptiveFact['value']>();
  for (const { fact, at, confirmed: user } of active.values()) {
    if (fact.kind === 'symptoms' && fact.value === 'uncertain') return false;
    fields.add(fact.kind);
    if (now - at >= 24 * 60 * 60 * 1000) continue;
    const previous = confirmed.get(fact.kind);
    if (!user || (previous !== undefined && !sameAnswer(previous, fact.value))) return false;
    confirmed.set(fact.kind, fact.value);
  }
  return confirmed.has('symptoms') && confirmed.size === fields.size;
}
