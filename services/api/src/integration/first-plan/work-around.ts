import { isDeepStrictEqual } from 'node:util';
import { strictJson } from '../../runtime-modules/configuration.js';

// Skip is an empty string. Older clients could leave "no" behind after the last detail was cleared.
const empty = { format: 'form.injury.v1', areas: [], worsening: null, note: '' };

export function noWorkAround(history: string, options?: { requireCanonical: boolean }): boolean {
  try {
    const answer = strictJson(history);
    if (options?.requireCanonical && JSON.stringify(answer) !== history) return false;
    return isDeepStrictEqual(answer, empty) || isDeepStrictEqual(answer, { ...empty, worsening: 'no' });
  } catch { return false; }
}
