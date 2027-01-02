// Today. The person does what you will do first; the panel lists the workout and starts it. Everything else is further up.
import { useState } from 'react';
import { View } from 'react-native';
import { answerFor, helpFor } from '../../whole/core/care';
import { addDays, longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { countSets, lastTime, nameOf, nextWorkout, plural, sayMove, shorten, todays, totalLifted } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { groups, peopleStart, type Friend } from '../../whole/areas/people/groups';
import { dueGoals, partsOf, useLearn } from '../../whole/areas/learn/data';
import { shortFor } from '../../whole/areas/snacks/sessions';
import { keepOf } from '../../whole/areas/snacks/keep';
import { loggedThisWeek, lowName, roomFor, weekParts } from '../../whole/areas/snacks/week';
import { Button, Buttons, Note, Txt } from '../../whole/kit';
import { size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Board, Part } from './Board';
import { Line, Lines, Lineup, SetTable } from './parts';

/** Which movement of a list is on the stage, and the ways to change it. */
export function useWalk(count: number, first = 0) {
  const [at, setAt] = useState(first), i = Math.min(Math.max(0, at), Math.max(0, count - 1));
  return { at: i, pick: setAt, walk: count > 1 ? (by: 1 | -1) => setAt((i + by + count) % count) : undefined };
}
export const sayWhen = (date: string) => { const said = sayDay(date); return /^(Today|Tomorrow|Yesterday)$/.test(said) ? said : longDay(date); };

export function Now(_: { p: Params }) {
  const { s, go, change } = useForm(), { start, live } = useWorkout(), w = todays(s), done = w?.done ? s.sessions.find((x) => x.id === w.done) : undefined, next = nextWorkout(s), hold = s.profile.onHold, { short, roomy } = useLook();
  const shown = done ?? (w && !w.done ? w : next), moves = shown?.moves ?? [], { at, pick, walk } = useWalk(moves.length), m = moves[at], planned = w && !done ? w.moves[at] : undefined, units = s.profile.units;
  const last = m && lastTime(done ? { sessions: s.sessions.filter((x) => x.id !== done.id) } : s, m.id), answer = m && answerFor(s, m.id), total = done ? totalLifted(done.moves) : 0;
  const [, keepGoals] = useLearn(), due = w && !done ? dueGoals(s, partsOf(w.moves)) : [];
  // Anything in today that doesn't suit someone is said from the start, not when they reach it.
  const misfits = w && !done && !hold && !live ? w.moves.filter((x) => /never|rather/.test(answerFor(s, x.id).is)) : [], misfit = misfits[0];
  const title = done ? 'Done for today' : w ? w.name : 'No workout today';
  const line = done ? [total ? `${total.toLocaleString('en-US')} lb lifted` : '', plural(countSets(done.moves), 'set'), plural(done.minutes, 'minute')].filter(Boolean).join(', ')
    : hold ? 'On hold until you have asked a doctor.' : w ? [w.time, `${w.minutes} minutes`, plural(countSets(w.moves), 'set')].filter(Boolean).join(', ') : next ? `Next is ${next.name}, ${sayWhen(next.date) === 'Tomorrow' ? 'tomorrow' : `on ${sayWhen(next.date)}`}.` : 'Nothing is planned yet.';
  // With large text on a small phone the stage has only room for the name, so what to watch for is said on the panel.
  const care = done || !answer || answer.is === 'yes' ? null : answer.is === 'help' ? helpFor(s, m.id)! : `${answer.why}.`;
  return <Board testID="today" title={title} line={short && roomy && care && !hold ? care : line}
    scene={m ? { id: m.id, title: nameOf(m.id), line: !care ? sayMove(m, units) : answer?.is === 'help' ? care : `${care} Swap it below.`, brand: true } : { id: 'calf-raise', title: 'Nothing planned', pose: 'stands', brand: true }} acts={{ walk }}
    under={misfit && roomy ? <View style={{ marginHorizontal: size.gutter }}><Button small kind="quiet" icon="repeat" testID="swap-misfit" label={`Swap ${nameOf(misfit.id)}`} spoken={`${nameOf(misfit.id)} may not suit you today. Swap it`} onPress={() => go('add-move', { id: w!.id, key: misfit.key })} /></View> : misfit ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s12, marginHorizontal: size.gutter }}><Txt role="meta" tone="care" style={{ flex: 1 }}>{`${nameOf(misfit.id)}${misfits.length > 1 ? ` and ${misfits.length - 1} more` : ''} may not suit you today.`}</Txt><Button small kind="quiet" icon="repeat" testID="swap-misfit" label="Swap" spoken={`Swap ${nameOf(misfit.id)}`} onPress={() => go('add-move', { id: w!.id, key: misfit.key })} /></View> : undefined}
    shelf={moves.length ? <Lineup label={w ? 'Today’s movements' : 'Movements in your next workout'} ids={moves.map((x) => x.id)} at={at} onPick={pick} done={done ? () => true : undefined} /> : undefined}
    foot={live ? <Button testID="start" icon="play" label="Back to your workout" onPress={() => start()} /> : hold ? <Button kind="quiet" label="Body and health" onPress={() => go('body')} />
      : done ? <Button testID="see-done" kind="quiet" label="See the whole workout" onPress={() => go('session', { id: done.id })} /> : w ? <Button testID="start" icon="play" label="Start" spoken={`Start ${w.name}, ${w.minutes} minutes`} onPress={() => start(w)} />
      : next ? <Button testID="start" kind="quiet" label={`See ${next.name}`} onPress={() => go('day', { id: next.id })} /> : <Button kind="quiet" label="Open your week" onPress={() => go('plan')} />}>
    {hold ? <Note kind="care" icon="shield-check" title="Ask a doctor first">One of your health answers means it is safest to ask before you start. You can look at everything in the meantime.</Note> : null}
    {m ? <Part title={nameOf(m.id)} action="How to do it" actionID="how" onAction={() => go('movement', { id: m.id })}>
      {!done && answer && answer.is !== 'yes' ? <Note kind="care" icon="shield-check">{answer.is === 'help' ? helpFor(s, m.id)! : `${answer.why}. You can swap it for something that suits you.`}</Note> : null}
      {planned && answer && (answer.is === 'never' || answer.is === 'rather') ? <Button kind="quiet" icon="repeat" testID="swap-now" label={`Swap ${nameOf(m.id)}`} onPress={() => go('add-move', { id: w!.id, key: planned.key })} /> : null}
      <SetTable id={m.id} sets={m.sets} title={done || w ? 'Today' : sayWhen(next!.date)} then={last ? { title: `Last time, ${shortDate(last.date)}`, sets: last.sets } : null} />
      {last ? null : <Txt tone="soft">{planned?.find ? 'Your first time. You’ll find your weight as you go.' : 'Your first time doing this one.'}</Txt>}
    </Part> : null}
    {w && !done && !live && !hold ? <Part title="Change today"><Buttons>
      <Button fill kind="quiet" testID="shorter" label="20 minutes" spoken="Make it 20 minutes" disabled={w.minutes <= 20} onPress={() => change('Today is now 20 minutes.', (f) => shorten(f, w.id))} /><Button fill kind="quiet" testID="move" label="Another day" onPress={() => go('move-day', { id: w.id })} /></Buttons>
      <Lines><Line testID="change-day" title="Swap, add or change sets" onPress={() => go('day', { id: w.id })} /></Lines></Part> : null}
    {w && !done && !live && !hold && due.length ? <Part title={due.length > 1 ? `How do ${due.length} of your goals feel now?` : `${due[0].name}: how is it now?`}><Buttons><Button fill kind="quiet" testID="offer-go" label="Check in" spoken={`Check in, about ${due.length > 2 ? 'two minutes' : 'a minute'}`} onPress={() => go('check-in')} /><Button fill kind="quiet" testID="offer-later" label="Not today" onPress={() => keepGoals({ notBefore: addDays(TODAY, 7) }, 'Check-in moved to next week.')} /></Buttons></Part> : null}
    <Crew />
    <Part title="Any time"><Short /><BodyLine /></Part>
  </Board>;
}

/* ---------------- who is with you ---------------- */

const doing = (f: Friend) => (f.today === 'doing' ? `${f.name} has started` : f.today === 'done' ? `${f.name} is done today` : f.today === 'resting' ? `${f.name} is resting today` : f.name), first = (f: Friend) => (f.today === 'doing' ? 0 : f.today === 'done' ? 1 : f.today ? 2 : 3);
function Crew() {
  const { s, go, mine } = useForm(), [kept, keep] = mine('people', peopleStart), group = groups.find((g) => !kept.left.includes(g.id));
  if (!group) return <Part title="Work out with people you know"><Button kind="quiet" label="Start or join a group" onPress={() => go('people')} /></Part>;
  return <Part testID="crew" title={group.name} action="Open" onAction={() => go('group', { id: group.id })}><Lines>{[...group.friends].sort((a, b) => first(a) - first(b)).slice(0, 3).map((f) => { const sent = kept.cheers.includes(f.id); return <Line key={f.id} title={doing(f)} sub={f.week ? `${f.week.done} of ${f.week.of} this week` : undefined}
    right={<Button small kind={sent ? 'plain' : 'quiet'} icon={sent ? 'check' : 'heart'} testID={`cheer-${f.id}`} disabled={sent} label={sent ? 'Cheered' : 'Cheer'} spoken={sent ? `Cheer sent to ${f.name}` : `Cheer ${f.name}`} onPress={() => keep({ cheers: [...kept.cheers, f.id] }, `Cheer sent to ${f.name}.`)} />} />; })}</Lines></Part>;
}
function Short() {
  const { s, go } = useForm(), made = s.profile.onHold ? null : shortFor(s, keepOf(s)); if (!made) return null;
  return <Line testID="today-snack" left={<Pic id={made.moves[0].id} plain />} title={made.name} sub={made.moves.map((x) => nameOf(x.id)).join(', ')} onPress={() => go('snacks')} />;
}
function BodyLine() {
  const { s, go } = useForm(), parts = weekParts(s), room = roomFor(s, parts).slice(0, 2).map((p) => lowName(p.id)), reached = parts.filter((p) => p.state === 'reached').length;
  return <Line testID="body-week" left={<Pic id="bodyweight-squat" start plain />} title="Your body this week" sub={!loggedThisWeek(s).length ? 'Nothing logged yet this week' : [reached ? `${plural(reached, 'part')} reached` : '', room.length ? `Room for ${room.join(' and ')}` : ''].filter(Boolean).join('. ') || 'Sets for each part'} onPress={() => go('week-body')} />;
}
