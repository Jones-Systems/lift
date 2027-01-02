// The map's own words for each place: open, half filled, filled, or left to start easy.
import { useMemo } from 'react';
import { checkById } from '../checks';
import { resultOf } from '../results';
import type { Mark } from './Standing';
import type { UseMap } from './useMap';
import { downward, NOT_YET, placeName, wordFor } from './words';

export function marksOf(map: Pick<UseMap, 'said' | 'out' | 'more'>): Mark[] {
  return downward.map((id): Mark => {
    const said = map.said[id], name = placeName[id], check = checkById[id], out = map.out[id], draft = map.more.drafts?.[id];
    if (said) {
      const words = { spoken: `${name}. ${resultOf(id, said).words} Open it.` };
      if (said.state !== 'done') return { id, is: 'rest', one: wordFor(id, said, 'left'), ...words };
      return check.sided ? { id, is: 'full', left: wordFor(id, said, 'left'), right: wordFor(id, said, 'right'), ...words } : { id, is: 'full', one: wordFor(id, said, 'left'), ...words };
    }
    if (out) return { id, is: 'rest', one: 'Left out', spoken: `${name}, left out. ${out}. Open it.` };
    if (draft && check.sided && draft.left !== undefined) return { id, is: 'half', left: wordFor(id, { ...draft, state: 'done' }, 'left'), right: draft.right === undefined ? NOT_YET : wordFor(id, { ...draft, state: 'done' }, 'right'), spoken: `${name}, your left is filled in. Go on with your right.` };
    return { id, is: 'open', spoken: `${name}, open. ${check.name}, about ${check.minutes} ${check.minutes === 1 ? 'minute' : 'minutes'}.` };
  });
}
export const useMarks = (map: UseMap) => useMemo(() => marksOf(map), [map]);
