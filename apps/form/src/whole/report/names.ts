// Everyone else whose name this app can show. They did not choose to be in a report.
import { groups, moreGroups, type PeopleKept } from '../areas/people/groups';
import type { Facts } from '../core/types';

export function otherNames(f: Pick<Facts, 'areas'>): string[] {
  const kept = f.areas.people as Partial<PeopleKept> | undefined, all = [...groups, ...moreGroups, ...(kept?.made ?? [])];
  return [...new Set(all.flatMap((g) => [...g.friends.map((x) => x.name), ...g.messages.map((x) => x.from)]))].filter((name) => name && name !== 'You');
}
