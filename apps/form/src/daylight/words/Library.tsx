// The movements: one sentence that narrows itself. What doesn't suit someone is kept apart, with the reason, and never offered.
import { useState } from 'react';
import { View } from 'react-native';
import { movementById, movements, searchMovements } from '../../movements/data/movements';
import { muscles } from '../../movements/data/muscles';
import type { Family, Muscle } from '../../movements/contract';
import { Figure } from '../../whole/areas/body/Figure';
import { answerFor, type Place } from '../../whole/core/care';
import { nameOf, plural, swapMove, swapNow } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Field, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { wash } from '../shared/tokens';
import { Bank } from './controls';
import { byHand, near } from './facts';
import { Line, Page, Part } from './page';
import { low, Sentence } from './say';
import { Tell } from './Tell';
import { k } from './tokens';

const WHAT: Record<string, string> = { all: 'every movement', favorites: 'my favorites', done: 'ones I’ve done', gentle: 'gentle ones', like: 'ones like it' };
const PART: Record<Family, string> = { legs: 'my legs', hips: 'my hips', chest: 'my chest', back: 'my back', arms: 'my arms', middle: 'my core' };
const WITH: Record<string, string> = { any: 'anything I have', none: 'no weights', dumbbells: 'dumbbells', bench: 'a bench', chair: 'a chair', wall: 'a wall', step: 'a step' };
/** A joint someone points at stands for the muscles that move it. */
const NEAR: Partial<Record<Place, Muscle>> = { knee: 'front-thighs', hip: 'glutes', ankle: 'calves', shin: 'calves', elbow: 'back-arms', wrist: 'forearms', neck: 'upper-back' };
const sayMuscle = (x: Muscle) => { const n = muscles[x].name.toLowerCase(); return /^(front|back) of/.test(n) ? `the ${n.replace(' the ', ' my ')}` : `my ${n}`; };
const sayPart = (x: string) => (x === 'any' ? 'my whole body' : PART[x as Family] ?? sayMuscle(x as Muscle));
const SOME = 12;
type Kept = { what: string; part: string; gear: string };
const first: Kept = { what: 'all', part: 'any', gear: 'any' };

export function Library({ p }: { p: Params }) {
  const { s, go, back, change, mine } = useForm(), styles = useStyles(), { roomy, width, short } = useLook(), [kept, keep] = mine<Kept>('wordsLibrary', first), live = p.swap && p.id === 'live' ? s.live : null, w = p.swap ? s.workouts.find((x) => x.id === p.id) : undefined, moves = live?.moves ?? w?.moves ?? [], swap = moves.find((m) => m.key === p.swap);
  const [look, setLook] = useState<Kept>(swap ? { ...first, what: 'like' } : { ...kept, ...(p.part ? { part: p.part } : null), ...(p.gear ? { gear: p.gear } : null), ...(p.what ? { what: p.what } : null) }), [words, setWords] = useState<string | null>(p.find ?? null), [all, setAll] = useState(false), [left, setLeft] = useState(false), put = (x: Partial<Kept>) => { const next = { ...look, ...x }; setLook(next); setAll(false); if (!swap) keep(next); };
  const family = look.part in PART ? look.part as Family : null, muscle = look.part in muscles ? look.part as Muscle : null, done = new Set(s.sessions.flatMap((x) => x.moves.map((m) => m.id))), taken = moves.map((m) => m.id);
  const pool = look.what === 'like' && swap ? near(s, swap.id, taken).map((id) => movementById[id]) : searchMovements(movements, { query: words ?? '', family, muscle, gear: look.gear === 'any' ? null : look.gear as 'none' }).filter((m) => !taken.includes(m.id) && (look.what === 'favorites' ? s.favorites.includes(m.id) : look.what === 'done' ? done.has(m.id) : look.what === 'gentle' ? m.level === 1 : true));
  const list = pool.filter((m) => { const { is } = answerFor(s, m.id); return is === 'yes' || is === 'help'; }), out = pool.filter((m) => !list.includes(m)), shown = all ? list : list.slice(0, SOME), cell = (Math.min(width, k.wide) - k.gutter * 2 - space.s12) / 2;
  const pick = (id: string) => { if (!swap) { go('movement', { id }); return; } back(); change(`${nameOf(id)} instead of ${low(nameOf(swap.id))}.`, live ? (f) => swapNow(f, id) : byHand(w!.id, (f) => swapMove(f, w!.id, swap.key, id))); };
  const bank = (of: Record<string, string>, key: keyof Kept, skip?: string) => (close: () => void) => <Bank small one label="Choose" testID={`pick-${key}`} list={Object.entries(of).filter(([id]) => id !== skip).map(([id, text]) => ({ id, text, on: look[key] === id }))} onPick={(id) => { put({ [key]: id }); close(); }} />;
  const say = `${swap ? `Instead of ${low(nameOf(swap.id))}, show` : 'Show'} me {what}${look.what === 'like' ? '.' : ' for {part} with {gear}.'}`;
  return <Page testID="library" title={swap ? 'Swap a movement' : 'Movements'} trailing={<IconButton bare icon={words === null ? 'search' : 'x'} testID="find" label={words === null ? 'Find by name' : 'Close the search'} onPress={() => setWords(words === null ? '' : null)} />}>
    {words !== null ? <Field autoFocus hideLabel label="Find a movement" placeholder="A name, or what it’s like" value={words} onChangeText={(x) => { setWords(x); if (look.what === 'like') put({ what: 'all' }); }} testID="find-words" /> : null}
    <Tell key={`${p.open}`} start={p.open} testID="library-sentence" say={say} fills={{
      what: { text: WHAT[look.what], panel: bank(WHAT, 'what', swap ? undefined : 'like') }, gear: { text: WITH[look.gear], panel: bank(WITH, 'gear') },
      part: { text: sayPart(look.part), panel: (close) => <><Bank small one label="Part of the body" testID="pick-part" list={[['any', 'my whole body'], ...Object.entries(PART)].map(([id, text]) => ({ id, text, on: look.part === id }))} onPick={(part) => { put({ part }); close(); }} /><Txt tone="soft">Or point at it.</Txt><Figure testID="figure" tall={short ? k.personShort - space.s24 : k.personShort + space.s24} onPick={(x) => { const m = x.place in muscles ? x.place as Muscle : NEAR[x.place]; if (m) { put({ part: m }); close(); } }} picked={muscle ? { place: muscle } : null} /></> },
    }} />
    {muscle ? <Txt tone="soft">{`You use this for: ${low(muscles[muscle].daily)}`}</Txt> : null}
    {list.length ? roomy ? <View>{shown.map((m, i) => <Line key={m.id} first={!i} testID={`open-${m.id}`} pic={m.id} title={m.name} sub={answerFor(s, m.id).is === 'help' ? 'With help' : m.everyday} onPress={() => pick(m.id)} />)}</View>
      : <View style={styles.grid}>{shown.map((m) => { const help = answerFor(s, m.id).is === 'help'; return <Tap key={m.id} testID={`open-${m.id}`} label={`${m.name}. ${m.everyday}${help ? ' With help' : ''}`} hint={swap ? 'Takes its place' : 'Opens this movement'} onPress={() => pick(m.id)} down={k.pressed} style={{ width: cell }}><View style={styles.stage}><Pic id={m.id} box={cell - space.s24} plain />{s.favorites.includes(m.id) ? <View style={styles.star}><Icon name="star" tone="action" box={size.iconSmall} /></View> : null}</View><Txt role="bodyStrong">{m.name}</Txt>{help ? <Txt role="meta" tone="soft">With help</Txt> : null}</Tap>; })}</View>
      : <View style={styles.none}><Txt role="sectionTitle">{words ? 'No movement by that name.' : look.what === 'favorites' ? 'Tap the star on a movement to keep it here.' : 'Nothing is all of that.'}</Txt><Button small kind="quiet" testID="wider" label="Show every movement" onPress={() => { put(first); setWords(null); }} style={styles.left} /></View>}
    {list.length > shown.length ? <Button kind="quiet" testID="all" label={`Show all ${list.length}`} onPress={() => setAll(true)} /> : null}
    {out.length && !swap ? <Part><Sentence role="sectionTitle" bits={['Form keeps', { id: 'left', text: plural(out.length, 'movement'), hint: 'Shows them, and why', on: left, onPress: () => setLeft(!left) }, 'out of your way right now.']} />{left ? <Arrive rise={12}>{out.map((m, i) => <Line key={m.id} first={!i} testID={`out-${m.id}`} pic={m.id} title={m.name} sub={answerFor(s, m.id).why} onPress={() => go('movement', { id: m.id })} />)}</Arrive> : null}</Part> : null}
  </Page>;
}
const useStyles = makeStyles(() => ({ grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s12, rowGap: space.s24 }, stage: { alignItems: 'center', justifyContent: 'center', backgroundColor: wash.aqua, borderRadius: k.cornerRadius, paddingVertical: space.s12, marginBottom: space.s8 }, star: { position: 'absolute', top: space.s12, right: space.s12 }, none: { gap: space.s16 }, left: { alignSelf: 'flex-start' } }));
