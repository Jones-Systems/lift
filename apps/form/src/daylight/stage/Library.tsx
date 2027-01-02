// Every movement, found by looking. Touch the person to choose a muscle, or go by what you have, and whoever you tap in the
// group below walks on and does it. Choosing one for a workout is the same page with one more button.
import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { Family, Level as Hard, MovementItem, Muscle } from '../../movements/contract';
import { levelMeans, levelName } from '../../movements/data/levels';
import { aboutPain, movementById, movements, searchMovements } from '../../movements/data/movements';
import { muscles } from '../../movements/data/muscles';
import { families, familyName, gearChoices, gearLine, gearName } from '../../movements/find';
import { answerFor, fits, helpFor, insteadOf, suitable } from '../../whole/core/care';
import { addMove, nameOf, plural, timesDone, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Button, Buttons, Txt } from '../../whole/kit';
import { size, useLook } from '../../whole/look';
import { Cast, Doors, Say } from './bits';
import { Board, Part } from './Board';
import { facingOf } from './joints';
import { Words } from './parts';
import type { Level, Scene } from './scene';
import { turnTo } from './tokens';

export type Way = 'near' | 'muscle' | 'part' | 'gear' | 'yours' | 'find' | 'level';
type Gear = (typeof gearChoices)[number];
const wayName: Record<Way, string> = { near: 'Closest', muscle: 'Muscle', part: 'Body part', gear: 'Equipment', yours: 'Yours', find: 'Search', level: 'How hard' };
const kin = (a: Family, b: Family) => a === b || (['legs', 'hips'].includes(a) && ['legs', 'hips'].includes(b)) || (['chest', 'arms'].includes(a) && ['chest', 'arms'].includes(b));
const byLevel = (a: MovementItem, b: MovementItem) => a.level - b.level, front: readonly Muscle[] = ['shoulders', 'chest', 'front-arms', 'forearms', 'middle', 'front-thighs'], allMuscles = [...front, ...(Object.keys(muscles) as Muscle[]).filter((m) => !front.includes(m))];

export function Finder({ testID, title, line, ways, first, from, taken = [], foot, lead }: { testID: string; title: string; line?: string; ways: readonly Way[]; first: Way; /** What it takes the place of. */ from?: string; taken?: readonly string[]; foot: (id: string | null) => ReactNode; /** Someone is on the stage doing the first one right away. */ lead?: boolean }) {
  const { s, go } = useForm(), { roomy } = useLook(), [way, setWay] = useState<Way>(first), [muscle, setMuscle] = useState<Muscle | null>(null), [part, setPart] = useState<Family>('legs'), [gear, setGear] = useState<Gear>('dumbbells'), [hard, setHard] = useState<`${Hard}`>('1'), [query, setQuery] = useState(''), [tried, setTried] = useState<string | null>(null), [level, setLevel] = useState<Level>(first === 'muscle' ? 'low' : 'half'), [rest, setRest] = useState(false);
  const family = from ? movementById[from]?.family : undefined, near = from ? insteadOf(s, from, taken) : null, free = (m: MovementItem) => !taken.includes(m.id) && m.id !== from, pain = way === 'find' && aboutPain(query);
  const all = useMemo((): MovementItem[] => {
    const open = suitable(s).filter(free), fine = (test: (m: MovementItem) => boolean) => open.filter(test).sort(byLevel);
    if (way === 'near') return [...open.filter((m) => m.id === near), ...open.filter((m) => m.id !== near && kin(m.family, family!) && m.level <= movementById[from!].level + 1)];
    if (way === 'muscle') return muscle ? [...fine((m) => m.main.includes(muscle)), ...fine((m) => m.also.includes(muscle))] : [];
    if (way === 'part') return fine((m) => m.family === part); if (way === 'gear') return fine((m) => (gear === 'none' ? !m.gear.includes('dumbbells') : m.gear.includes(gear))); if (way === 'level') return fine((m) => `${m.level}` === hard);
    if (way === 'yours') { const mine = [...s.favorites, ...movements.map((m) => m.id).filter((id) => !s.favorites.includes(id) && timesDone(s, id).length)]; return mine.map((id) => movementById[id]).filter((m) => m && open.includes(m)); }
    return pain ? [] : searchMovements(movements, { query }).filter((m) => open.includes(m));
  }, [s, way, muscle, part, gear, hard, query, from, taken.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const match = (m: MovementItem) => (way === 'near' ? kin(m.family, family!) : way === 'muscle' ? !!muscle && m.main.includes(muscle) : way === 'part' ? m.family === part : way === 'gear' ? (gear === 'none' ? !m.gear.includes('dumbbells') : m.gear.includes(gear)) : way === 'level' ? `${m.level}` === hard : way === 'yours' ? s.favorites.includes(m.id) : true), out = (way === 'find' ? (pain ? [] : searchMovements(movements, { query })) : movements.filter(match)).filter((m) => free(m) && !fits(s, m.id));
  const on = tried && (all.some((m) => m.id === tried) || (rest && out.some((m) => m.id === tried))) ? tried : lead || (way !== 'muscle' && all.length) ? all[0]?.id ?? null : null, i = all.findIndex((m) => m.id === on), help = on ? helpFor(s, on) : null, stand = way === 'muscle' && !on, m = on ? movementById[on] : null;
  const turn = (next: Way) => { setWay(next); setTried(null); setRest(false); setLevel(next === 'muscle' && !lead ? 'low' : next === 'find' ? 'full' : 'half'); }, point = (x: Muscle | null) => { setMuscle(x); setTried(null); setRest(false); if (x) setLevel('half'); };
  const paint = muscle && way === 'muscle' ? { main: [muscle], also: [], steady: [], focus: muscle } : undefined;
  const scene: Scene = stand || !m ? { id: 'calf-raise', pose: 'stands', title: muscle && way === 'muscle' ? muscles[muscle].name : way === 'muscle' ? 'Tap a muscle' : title, line: way === 'muscle' && !muscle ? 'Drag to turn them around.' : undefined, face: turnTo[facingOf(muscle ? { place: muscle } : null)], paint: paint ?? { main: [], also: [], steady: [], focus: null } } : { id: m.id, title: m.name, line: m.everyday, paint };
  const say = way === 'muscle' ? (muscle ? `${plural(all.length, 'movement')} for ${muscles[muscle].name.toLowerCase()}` : undefined) : way === 'level' ? levelMeans[Number(hard) as Hard] : undefined;
  const values = way === 'muscle' ? (muscle || !roomy ? <Words<Muscle | 'any'> label="Which muscle" testID="muscle" options={[...(muscle ? [{ id: 'any' as const, label: 'Point again' }] : []), ...allMuscles.map((x) => ({ id: x, label: muscles[x].short }))]} value={muscle ?? 'any'} onChange={(x) => point(x === 'any' ? null : x)} /> : null)
    : way === 'part' ? <Words label="Part of the body" testID="part" options={families.map((x) => ({ id: x, label: familyName[x] }))} value={part} onChange={(x) => { setPart(x); setTried(null); }} />
    : way === 'gear' ? <Words label="What you have" testID="gear" options={gearChoices.map((x) => ({ id: x, label: gearName[x] }))} value={gear} onChange={(x) => { setGear(x); setTried(null); }} />
    : way === 'level' ? <Words label="How hard" testID="level" options={([1, 2, 3, 4] as const).map((x) => ({ id: `${x}` as const, label: levelName[x] }))} value={hard} onChange={(x) => { setHard(x); setTried(null); }} /> : null;
  return <Board testID={testID} title={title} line={say ?? line} level={level} onLevel={setLevel} scene={scene} acts={stand ? { pick: point } : { walk: all.length > 1 && i >= 0 ? (by) => setTried(all[(i + by + all.length) % all.length].id) : undefined }}
    under={<View style={{ marginHorizontal: size.gutter }}><Words label="Find by" testID="by" options={ways.map((x) => ({ id: x, label: wayName[x] }))} value={way} onChange={turn} />{values}</View>} foot={<>{help && level !== 'low' ? <Txt role="meta" tone="care">{help}</Txt> : null}{foot(on)}</>}>
    {way === 'find' ? <Say label="Search movements" hideLabel placeholder="A name, or a part of the body" value={query} onChange={(x) => { setQuery(x); setTried(null); }} sample="back" testID="move-search" /> : null}
    {pain ? <Part title="Is something sore?"><Doors list={[{ id: 'find-sore', title: 'Show us where', sub: 'We’ll leave it alone in every workout', onPress: () => go('sore') }]} /></Part>
      : all.length ? <Cast testID="pick" label="Movements" ids={all.map((x) => x.id)} at={on} onPick={setTried} sub={(id) => (id === near && way === 'near' ? 'Closest match' : way === 'muscle' && muscle && !movementById[id].main.includes(muscle) ? 'Helps' : way === 'gear' ? undefined : roomy ? gearLine(movementById[id].gear) : undefined)} />
      : stand && !muscle ? <Txt tone="soft">Tap the person, or pick a muscle above.</Txt> : <Txt tone="soft">{way === 'yours' ? 'Nothing here yet. Tap the star on a movement and it stays here.' : way === 'find' ? 'Nothing by that name. Try a part of the body, like legs or back.' : 'Nothing here fits what you told us. Try another one.'}</Txt>}
    {out.length && !pain ? <View><Button small kind="plain" testID="left-out" style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} icon={rest ? 'chevron-up' : 'chevron-down'} label={`${out.length} left out for you`} onPress={() => setRest(!rest)} />{rest ? <Doors label="Left out" list={out.map((x) => ({ id: `out-${x.id}`, title: x.name, sub: answerFor(s, x.id).why, onPress: () => go('movement', { id: x.id }) }))} /> : null}</View> : null}
  </Board>;
}

/** The library by itself. */
function Shelf({ way = 'muscle' }: { way?: Way }) {
  const { s, go, change } = useForm(), { roomy, narrow, short } = useLook(), w = todays(s), open = !!w && !w.done && !s.live && !s.profile.onHold;
  // What was left out is said before anything is tapped.
  const gone = movements.filter((m) => !fits(s, m.id)).length, tight = short && roomy, left = gone ? `${gone} of ${movements.length} left out for you` : undefined;
  return <Finder testID="library" title={tight && gone ? `Movements, ${gone} left out` : 'Movements'} line={tight ? undefined : left} ways={['muscle', 'part', 'gear', 'yours', 'find', 'level']} first={way} foot={(id) => (id ? <Buttons>{open && !roomy && !w.moves.some((x) => x.id === id) && fits(s, id) ? <Button kind="quiet" fill testID="library-add" label={narrow ? 'Add it' : 'Add to today'} spoken="Add to today" onPress={() => change(`${nameOf(id)} is in today’s workout.`, (f) => addMove(f, w.id, id))} /> : null}<Button fill testID="library-open" label={narrow ? 'How to' : 'How to do it'} spoken={`How to do ${nameOf(id)}`} onPress={() => go('movement', { id })} /></Buttons> : null)} />;
}
export const Library = () => <Shelf />, LibraryMuscle = () => <Shelf />, LibraryLevel = () => <Shelf way="level" />, LibrarySort = () => <Shelf way="part" />;

/** Try a movement on the stage before taking it. Nothing that doesn't suit this person is shown. */
export function Choose({ title, line, from, taken, onUse, say }: { title: string; line?: string; /** What it takes the place of. */ from?: string; taken: readonly string[]; onUse: (id: string) => void; say: (name: string) => string }) {
  return <Finder testID="add-move" lead title={title} line={line} from={from} taken={taken} ways={from ? ['near', 'part', 'gear', 'yours', 'find', 'muscle'] : ['part', 'muscle', 'gear', 'yours', 'find']} first={from ? 'near' : 'part'} foot={(id) => <Button testID="use-move" disabled={!id} label={id ? say(nameOf(id)) : 'Pick a movement'} onPress={() => id && onUse(id)} />} />;
}
