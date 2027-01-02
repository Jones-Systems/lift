// A few minutes, chosen in three lines: what you have beside you, which part of the body, how long. Then it starts.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { Family } from '../../movements/contract';
import { first, type Minutes, type Where } from '../../whole/areas/snacks/keep';
import { NUMBER, places, shortFor, wheres, whyNone, type Short } from '../../whole/areas/snacks/sessions';
import { limits, suitable } from '../../whole/core/care';
import { nameOf, plannedFrom } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts } from '../../whole/core/types';
import { Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { Act, Link, Part, Words } from './parts';

type PartId = 'any' | 'legs' | 'upper' | 'core';
const parts: readonly { id: PartId; label: string; of: readonly Family[] }[] = [{ id: 'any', label: 'All of me', of: [] }, { id: 'legs', label: 'Legs', of: ['legs', 'hips'] }, { id: 'upper', label: 'Upper body', of: ['chest', 'back', 'arms'] }, { id: 'core', label: 'Core', of: ['middle'] }];
/** What suits this person here, for one part of the body, with nothing to fetch. */
export function fewFor(s: Facts, where: Where, minutes: Minutes, part: PartId): Short | null {
  if (part === 'any') return shortFor(s, { where, minutes, turn: 0 });
  const of = parts.find((x) => x.id === part)!.of, here = suitable(s).filter((m) => of.includes(m.family) && m.level < 3 && m.gear.every((g) => g === where) && !!limits.floor.out(m) === (where === 'floor')), own = [...here.filter((m) => places[where].list.includes(m.id)), ...here.filter((m) => !places[where].list.includes(m.id))].slice(0, Math.min(3, minutes)); if (!own.length) return null;
  const moves = own.map((m, i) => { const plan = plannedFrom(m.id), sets = Math.floor(minutes / own.length) + (i < minutes % own.length ? 1 : 0); return { ...plan, key: `few-${m.id}`, sets: Array.from({ length: sets }, () => ({ ...plan.sets[0] })) }; });
  return { id: null, name: `${NUMBER[minutes]} minutes ${places[where].at}`, minutes, moves, snack: true };
}
export function Few() {
  const { s, go, mine } = useForm(), { start } = useWorkout(), styles = useStyles(), [kept, keep] = mine('snacks', first), here = wheres(s), where = here.includes(kept.where) ? kept.where : here[0], [part, setPart] = useState<PartId>('any'), one = useMemo(() => fewFor(s, where, kept.minutes, part), [s, where, kept.minutes, part]);
  return <Part testID="few" title="Only a few minutes?" right={<Link testID="few-more" label="More" spoken="More short sessions" onPress={() => go('snacks')} />}><View style={styles.lines}>
    <Words label="What you have" testID="few-where" options={here.map((id) => ({ id, label: places[id].label }))} value={where} onChange={(to) => keep({ where: to })} />
    <Words label="Part of the body" testID="few-part" options={parts} value={part} onChange={setPart} />
    <Words label="How long" testID="few-minutes" options={([2, 3, 5] as const).map((n) => ({ id: `${n}` as `${Minutes}`, label: `${n} minutes` }))} value={`${kept.minutes}`} onChange={(n) => keep({ minutes: Number(n) as Minutes })} /></View>
    {one ? <><Txt>{one.moves.map((m) => nameOf(m.id)).filter((x, i, all) => all.indexOf(x) === i).join(', ')}</Txt><Act kind="line" testID="short-start" label={`Start ${kept.minutes} minutes`} spoken={`Start ${one.name}`} onPress={() => start(one)} /></> : <Txt tone="care">{part === 'any' ? whyNone(s) : `Nothing for that part ${places[where].at}. Try another place.`}</Txt>}</Part>;
}
const useStyles = makeStyles(() => ({ lines: { gap: space.s4, paddingBottom: space.s8 } }));
