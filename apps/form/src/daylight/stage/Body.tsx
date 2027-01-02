// The week by body part: the same person, standing still. Turn them, tap a part, and its sets stand beside it.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { Muscle } from '../../movements/contract';
import { shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, sayMove } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { first, type Pace } from '../../whole/areas/snacks/keep';
import { allParts, goalOf, loggedThisWeek, logFor, lowName, MOST, partName, quickFor, quickMove, quickSession, roomFor, sayCount, sayState, sideOf, sides, soreFor, weekParts, type Part as Bit } from '../../whole/areas/snacks/week';
import { Button, Txt } from '../../whole/kit';
import { Pic } from '../../whole/person';
import { size, useLook } from '../../whole/look';
import { Doors } from './bits';
import { Board, Part } from './Board';
import { Dial, Line, Lines, SetTable, Words } from './parts';
import { turnTo } from './tokens';

type Side = 'front' | 'back';
const paces: readonly { id: Pace; label: string }[] = [{ id: 'light', label: 'Lighter' }, { id: 'steady', label: 'Steady' }, { id: 'more', label: 'More' }], views: readonly { id: Side; label: string }[] = [{ id: 'front', label: 'Front' }, { id: 'back', label: 'Back' }];
export function BodyWeek({ p: asked }: { p: Params }) {
  const { s, mine } = useForm(), [kept, keep] = mine('snacks', first), { start } = useWorkout(), { roomy, short } = useLook(), parts = useMemo(() => weekParts(s), [s]), from = allParts.find((m) => m === asked.part) ?? null;
  const [chosen, setChosen] = useState<Muscle | null>(from), [side, setSide] = useState<Side>(from ? sideOf(from) : 'front'), part = parts.find((x) => x.id === chosen), rest = kept.restOn === TODAY, reached = parts.filter((x) => x.state === 'reached').length, room = roomFor(s, parts).slice(0, 4);
  const pick = (m: Muscle) => { const id = m === 'forearms' ? 'front-arms' : m; if (!allParts.includes(id)) return; if (id !== 'shoulders' && sideOf(id) !== side) setSide(sideOf(id)); setChosen(id === chosen ? null : id); }, worked = (share: (x: Bit) => boolean) => parts.filter((x) => x.done && share(x)).map((x) => x.id);
  const paint = { main: worked((x) => x.done >= x.goal), also: worked((x) => x.done < x.goal && x.done / x.goal >= 0.5), steady: worked((x) => x.done / x.goal < 0.5), focus: chosen }, sore = part && soreFor(s, part.id), choices = part && !s.live && !s.profile.onHold && !sore ? quickFor(s, part.id) : [], log = part ? logFor(s, part.id) : [], goal = part ? goalOf(s, part.id) : 0;
  return <Board testID="week-body" start="low" title={part ? partName(part.id) : 'Your body this week'} line={part ? [`${sayCount(part)} this week`, sayState(part) || (part.planned ? `${part.planned} more in your plan` : '')].filter(Boolean).join(', ') : loggedThisWeek(s).length ? `${reached} of ${parts.length} parts have reached their goal.` : 'Any set you log fills its part in.'}
    scene={{ id: 'calf-raise', pose: 'stands', title: side === 'front' ? 'Front' : 'Back', line: part || roomy ? undefined : 'Tap a part. Greener means more sets.', paint, face: turnTo[side], tag: part && (part.id === 'shoulders' || sideOf(part.id) === side) ? { part: part.id, name: partName(part.id), count: sayCount(part) } : undefined }}
    acts={{ pick, turned: (degrees) => { const off = (((degrees - turnTo.front) % 360) + 360) % 360, near: Side = off < 90 || off > 270 ? 'front' : 'back'; setSide(near); } }}
    under={<View style={{ marginHorizontal: size.gutter, gap: size.gutter / 2 }}>
      <Words label="Which side" testID="side" options={views} value={side} onChange={(x) => { setSide(x); setChosen(null); }} />
      {part || roomy ? null : rest || !room.length ? <Txt tone="soft">{rest ? 'Resting today. Nothing to pick up until tomorrow.' : 'Your plan covers the rest of the week.'}</Txt> : <View><Txt role="meta" tone="soft">Room for a little more</Txt><Doors list={room.slice(0, short ? 2 : 4).map((x) => ({ id: `near-${x.id}`, title: partName(x.id), sub: sayCount(x), onPress: () => pick(x.id) }))} /></View>}</View>}>
    {part ? <>
      {sore ? <Txt tone="soft">{`Resting for your ${sore}.`}</Txt> : choices.length ? <Part title="Two sets, right now"><Lines>{choices.map((m) => <Line key={m.id} testID={`quick-${m.id}`} left={<Pic id={m.id} plain />} title={nameOf(m.id)} sub={sayMove(quickMove(s, m.id), s.profile.units)} right={<Button small label="Start" spoken={`Start ${m.name}`} onPress={() => start(quickSession(s, part.id, m.id))} />} />)}</Lines></Part> : null}
      <Part title="What counted">{log.length ? log.map((x, i) => <SetTable key={`${x.session}-${i}`} id={x.id} sets={x.sets} title={`${nameOf(x.id)}, ${shortDate(x.date)}`} />) : <Txt tone="soft">{`Nothing yet this week. A set counts for your ${lowName(part.id)} when they do most of the work.`}</Txt>}</Part>
      <Part title="Goal"><Dial testID="goal" label={`sets a week for ${lowName(part.id)}`} unit="sets a week" value={`${goal}`} lessOff={goal <= 1} less={() => keep({ goals: { ...kept.goals, [part.id]: goal - 1 } })} more={() => goal < MOST && keep({ goals: { ...kept.goals, [part.id]: goal + 1 } })} /></Part>
      <Button kind="quiet" testID="part-close" label="Back to the whole body" onPress={() => setChosen(null)} />
    </> : <>
      <Part title={rest ? 'Resting today' : 'Room for a little more'}>{rest || !room.length ? <Txt tone="soft">{rest ? 'Nothing to pick up until tomorrow.' : 'Your plan covers the rest of the week.'}</Txt> : <Lines>{room.map((x) => <Line key={x.id} testID={`room-${x.id}`} title={partName(x.id)} sub={sayCount(x)} onPress={() => pick(x.id)} />)}</Lines>}<Button kind="quiet" testID="rest-today" label={rest ? 'I can do a little after all' : 'Rest today'} onPress={() => keep({ restOn: rest ? null : TODAY })} /></Part>
      <Part title="Every part"><Lines>{sides[side].map((m) => parts.find((x) => x.id === m)!).map((x) => <Line key={x.id} testID={`part-${x.id}`} title={partName(x.id)} sub={[sayCount(x), sayState(x)].filter(Boolean).join('. ')} onPress={() => pick(x.id)} />)}</Lines></Part>
      <Part title="Your goals"><Txt tone="soft">A gentle number of sets a week for each part.</Txt><Words label="Goals" testID="aim" options={paces} value={kept.aim} onChange={(aim) => keep({ aim, goals: {} }, aim === 'light' ? 'Lighter goals for every part.' : aim === 'more' ? 'Bigger goals for every part.' : 'Steady goals for every part.')} /></Part>
    </>}
  </Board>;
}
