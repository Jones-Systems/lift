// What people have written to each other, or to Coach. These words start covered wherever they show.
import { talkWith } from '../areas/people/Coach';
import { groups, moreGroups, proStart, type PeopleKept } from '../areas/people/groups';
import { notesWith } from '../areas/people/Trainer';
import type { Facts } from '../core/types';

/** `coach` is the app's own way to open Coach, which the talk is kept under. */
export function chatWords(f: Pick<Facts, 'areas'>, coach?: object): string[] {
  const kept = f.areas.people as Partial<PeopleKept> | undefined, all = [...groups, ...moreGroups, ...(kept?.made ?? [])].flatMap((g) => g.messages);
  const talk = (coach ? talkWith(coach) : []).flatMap((t) => (t.said ? [t.said, t.a.text, ...(t.a.lines ?? [])] : []));
  return [...new Set([...all, ...(kept?.sent ?? []), ...notesWith(kept?.trainer ?? proStart)].map((m) => m.text).concat(talk).map((text) => text?.trim()).filter(Boolean))];
}
