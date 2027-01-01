// Adding to the plan: a movement to a workout, one in place of another, or a whole workout on a free day.
import { useState } from 'react';
import { movementById, movements, searchMovements } from '../../../movements/data/movements';
import type { Family, MovementItem } from '../../../movements/contract';
import { fits, helpFor, mayChoose, whyNot } from '../../core/care';
import { addDays, TODAY } from '../../core/dates';
import { addMove, nameOf, plural, swapMove } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Facts, Params } from '../../core/types';
import { Chip, Chips, Empty, Field, Row, Rows, Section, SheetBody, Stack, Txt } from '../../kit';
import { Pic } from '../../person';
import { addWorkout, canGo, capital, dayWord, edit, keepAnyway, kinds, onDay, openDay, place, sayShifts, shiftsFor } from './changes';
import { sizeOf } from './Today';

const parts: [Family, string][] = [['legs', 'Legs'], ['hips', 'Hips'], ['chest', 'Chest'], ['back', 'Back'], ['arms', 'Arms'], ['middle', 'Core']];

/** Adds a movement to a planned workout, or swaps the one named by `key`. */
export function AddMove({ p }: { p: Params }) {
  const { s, back, change } = useForm(), [query, setQuery] = useState(''), [part, setPart] = useState<Family | null>(null), [bare, setBare] = useState(false), w = s.workouts.find((x) => x.id === p.id); if (!w) return null;
  const from = w.moves.find((m) => m.key === p.key), was = from && movementById[from.id], have = new Set(w.moves.map((m) => m.id)), free = (m: MovementItem) => !have.has(m.id) && (!bare || !m.gear.includes('dumbbells')), open = (m: MovementItem) => free(m) && fits(s, m.id), looking = !!query.trim() || !!part;
  const asked = (query.trim() ? searchMovements(movements, { query }) : movements).filter((m) => free(m) && (!part || m.family === part)), fine = asked.filter(open), found = [...fine.filter((m) => !helpFor(s, m.id)), ...fine.filter((m) => helpFor(s, m.id))];
  // What they would rather skip is never suggested. It shows only when they look for it, with the reason beside it.
  const hold = s.profile.onHold, scope = was && !looking ? asked.filter((m) => m.family === was.family) : asked, choose = scope.filter((m) => mayChoose(s, m.id) && !fits(s, m.id)), theirs = looking ? choose : [], never = hold ? 0 : scope.filter((m) => !mayChoose(s, m.id)).length;
  const left = [never ? `${plural(never, 'movement')} left out: ${never === 1 ? 'it asks' : 'they ask'} for something you can't do, or ${never === 1 ? 'leans' : 'lean'} on a sore spot.` : '', choose.length && !looking ? "To see ones you'd rather skip, search or pick a part of the body." : ''].filter(Boolean).join(' ');
  const mind = (f: Facts, id: string) => (mayChoose(f, id) && !fits(f, id) ? keepAnyway(f, [id]) : f);
  const pick = (id: string) => { back(); if (from) change(`${nameOf(id)} in place of ${nameOf(from.id)}.`, (f) => edit(mind(f, id), w.id, (x) => swapMove(x, w.id, from.key, id))); else change(`${nameOf(id)} is in ${w.name}.`, (f) => edit(mind(f, id), w.id, (x) => addMove(x, w.id, id))); };
  const row = (m: MovementItem, sub = helpFor(s, m.id) ?? m.everyday) => <Row key={m.id} testID={`pick-${m.id}`} left={<Pic id={m.id} />} title={m.name} sub={sub} plain onPress={() => pick(m.id)} />;
  const near = ([[was?.easier, 'Easier'], [was?.harder, 'Harder']] as const).flatMap(([step, word]) => { const m = step && movementById[step.id]; return m && open(m) ? [{ m, sub: `${word}. ${step.how}` }] : []; });
  const same = was ? found.filter((m) => m.family === was.family && !near.some((x) => x.m.id === m.id)) : found;
  return <SheetBody testID="add-move">
    {was ? <Txt tone="soft">{`In place of ${was.name}.`}</Txt> : null}
    <Field label="Search movements" hideLabel placeholder="Search by name, like squat" value={query} onChangeText={setQuery} testID="find-move" />
    <Chips label="Part of the body">{parts.map(([id, label]) => <Chip key={id} testID={`part-${id}`} label={label} on={part === id} onPress={() => setPart(part === id ? null : id)} />)}<Chip testID="no-weights" label="No weights" on={bare} onPress={() => setBare(!bare)} /></Chips>
    {was && !looking ? <>{near.length ? <Section title="Close to it"><Rows>{near.map(({ m, sub }) => row(m, sub))}</Rows></Section> : null}{same.length ? <Section title="Same part of the body"><Rows>{same.map((m) => row(m))}</Rows></Section> : null}</>
      : found.length ? <Rows>{found.map((m) => row(m))}</Rows> : theirs.length ? null : hold ? <Empty title="On hold for now">Check with a doctor first. Then you can add movements here.</Empty> : <Empty title="Nothing like that here">Try a part of the body, or another name.</Empty>}
    {theirs.length ? <Section title="Yours to choose"><Rows>{theirs.map((m) => row(m, `${whyNot(s, m.id)}.`))}</Rows></Section> : null}
    {left ? <Txt testID="left-out" role="meta" tone="soft">{left}</Txt> : null}
  </SheetBody>;
}

/** Puts a workout on a free day: one that is already planned, or one more. */
export function AddWorkout({ p }: { p: Params }) {
  const { s, back, change } = useForm(), day = p.date ?? TODAY, move = s.workouts.filter((w) => canGo(s, w.id, day) && w.date <= addDays(day, 13)).sort((a, b) => a.date.localeCompare(b.date));
  return <SheetBody testID="add-workout"><Txt tone="soft">{`${capital(dayWord(day))} is free.`}</Txt>
    {move.length ? <Section title="Move one here"><Rows>{move.slice(0, 3).map((w) => <Row key={w.id} testID={`bring-${w.id}`} left={<Pic id={w.moves[0]?.id ?? ''} />} title={w.name} sub={`From ${dayWord(w.date)}`} plain onPress={() => { const shifts = shiftsFor(s, w.id, day); back(); change(sayShifts(shifts), (f) => openDay(place(f, shifts), day)); }} />)}</Rows></Section> : null}
    <Section title={move.length ? 'Or do one more' : 'Choose a workout'}><Stack gap="s12"><Rows>{kinds(s).map((w) => <Row key={w.name} testID={`add-${w.name}`} left={<Pic id={w.moves[0]?.id ?? ''} />} title={w.name} sub={sizeOf(w)} plain onPress={() => { back(); change(`${w.name} is now ${onDay(day)}.`, (f) => openDay(addWorkout(f, w, day), day)); }} />)}</Rows></Stack></Section>
  </SheetBody>;
}
