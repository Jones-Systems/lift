// More words with a page of their own: what is hard, a body weight, and every setting. Each is a line in a table, so a new word is a few words.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { keep, keptOf, settle } from '../../whole/areas/body/plan';
import { first, type Keep } from '../../whole/areas/snacks/keep';
import { sayClock } from '../../whole/areas/snacks/pings';
import { avoids, limitIds, limits, limitWord, sayLimit, type LimitId, type LimitWord } from '../../whole/core/care';
import { shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, sayLoad, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { inUnits, putWeights, sayBody, toPounds, weightsOf } from '../../whole/core/weights';
import { Field, Txt } from '../../whole/kit';
import { makeStyles, space, textScale, type TextSize } from '../../whole/look';
import { Pic } from '../../whole/person';
import { TextScaleOverride } from '../../variants/a/theme';
import { HARD } from './Body';
import { Bank, Choices, Effect, Slider } from './controls';
import { capital, numberWord, sayList } from './say';
import { Shell } from './Shell';
import { k } from './tokens';

/* ---------------- what is hard ---------------- */

const HOW: Record<LimitWord, string> = { cant: 'I can’t', help: 'I can with help', rather: 'I’d rather not' };
export function LimitsWord() {
  const { s } = useForm(), styles = useStyles(), [profile, setP] = useState(s.profile), [avoid, setAvoid] = useState(keptOf(s).avoid), on = limitIds.filter((x) => limitWord({ profile }, x)), w = todays(s), make = (f: Facts) => { const next = { ...f, profile: { ...f.profile, limits: profile.limits, helped: profile.helped, rather: profile.rather } }; return settle(keep(next, { avoid: avoid.trim() }), limitIds.filter((x) => avoids(next, x) && !avoids(f, x))); }, after = w && make(s).workouts.find((x) => x.id === w.id);
  return <Shell list before={on.length > 1 ? 'These are hard for me:' : 'This is hard for me:'} word={on.length ? sayList(on.map((x) => HARD[x])) : 'nothing'} draft={{ make, said: on.length ? 'Your plan works around that now.' : 'Nothing is marked as hard now.' }}>
    {w && after && !w.done ? <Effect before={w.moves} after={after.moves} /> : null}
    <Bank small label="What is hard" testID="limit" list={limitIds.map((x) => ({ id: x, text: HARD[x], on: on.includes(x) }))} onPick={(x) => setP(sayLimit(profile, x as LimitId, limitWord({ profile }, x as LimitId) ? null : 'cant'))} />
    {on.map((x) => { const word = limitWord({ profile }, x)!; return <View key={x} style={styles.group}><Txt role="sectionTitle">{capital(HARD[x])}</Txt><Bank small one label={`${HARD[x]}. How is it?`} testID={`how-${x}`} list={(Object.keys(HOW) as LimitWord[]).map((y) => ({ id: y, text: HOW[y], on: y === word }))} onPick={(y) => setP(sayLimit(profile, x, y as LimitWord))} /><Txt role="meta">{word === 'help' ? `We offer it with help: ${limits[x].help}.` : word === 'cant' ? 'We never offer movements that need it.' : 'We don’t offer them. You can still choose one yourself.'}</Txt></View>; })}
    <Field label="A doctor or therapist told me to avoid" placeholder="Only if someone did" value={avoid} onChangeText={setAvoid} testID="avoid" style={styles.field} /></Shell>;
}
export function WeighWord() {
  const { s } = useForm(), { units } = s.profile, all = weightsOf(s), was = all.find((x) => x.date === TODAY), start = was?.lb ?? all[0]?.lb ?? 165, [lb, setLb] = useState(start), [mid] = useState(Math.round(inUnits(start, units))), n = inUnits(lb, units), half = units === 'kg' ? 10 : 20;
  return <Shell before="Today I weigh" word={sayBody(lb, units)} after={all[0] ? `${sayBody(all[0].lb, units)} on ${shortDate(all[0].date)}` : undefined} note="The same time of day works best, like first thing in the morning." draft={{ make: (f) => putWeights(f, { weights: [{ date: TODAY, lb }, ...weightsOf(f).filter((x) => x.date !== TODAY)] }), said: `${sayBody(lb, units)} today.` }}>
    <Slider big label="weight" testID="slide" value={Math.round(n * 5)} min={(mid - half) * 5} max={(mid + half) * 5} step={1} say={(x) => `${x / 5} ${units}`} onChange={(x) => setLb(toPounds(x / 5, units))} ends={[`${mid - half}`, `${mid + half}`]} /></Shell>;
}

/* ---------------- settings, and anything else with a few answers ---------------- */

const snacks = (f: Facts): Keep => ({ ...first, ...(f.areas.snacks as Partial<Keep> | undefined) }), putSnacks = (f: Facts, patch: Partial<Keep>): Facts => ({ ...f, areas: { ...f.areas, snacks: { ...f.areas.snacks, ...patch } } });
type Def = { before: string; after?: string; note?: string; /** What it changes, shown. */ shows?: (f: Facts, id: string) => ReactNode; now: (f: Facts) => string; word: (id: string) => string; said: (id: string) => string; make: (f: Facts, id: string) => Facts } & ({ options: readonly [id: string, sub?: string][] } | { min: number; max: number; step: number; ends: [string, string] });
const SIZE: Record<string, string> = { standard: 'standard', medium: 'large', large: 'larger', largest: 'largest' }, COLORS: Record<string, string> = { day: 'soft', clear: 'high contrast', evening: 'evening' };
export const sayRest = (sec: number) => (sec < 60 ? `${sec} seconds` : sec % 60 ? `${Math.floor(sec / 60)} min ${sec % 60} sec` : sec === 60 ? 'one minute' : `${numberWord(sec / 60)} minutes`);
const pref = (f: Facts, patch: Partial<Facts['prefs']>): Facts => ({ ...f, prefs: { ...f.prefs, ...patch } });
const defs: Record<string, Def> = {
  text: { before: 'The words are', after: 'in size', now: (f) => f.prefs.text, word: (x) => SIZE[x], said: (x) => `Words are ${SIZE[x]} now.`, make: (f, x) => pref(f, { text: x as TextSize }), options: [['standard'], ['medium'], ['large'], ['largest']], shows: (_f, x) => <TextScaleOverride fontScale={textScale[x as TextSize]}><Txt>Sit back as if you’re finding a chair.</Txt></TextScaleOverride> },
  colors: { before: 'The colors are', now: (f) => f.prefs.palette, word: (x) => COLORS[x], said: (x) => `The colors are ${COLORS[x]} now.`, make: (f, x) => pref(f, { palette: x as 'day' }), options: [['day', 'Easy on the eyes'], ['clear', 'Darker words, easier to read'], ['evening', 'Warm and low']] },
  motion: { before: 'People on the screen', now: (f) => (f.prefs.calm ? 'still' : 'move'), word: (x) => (x === 'still' ? 'hold still' : 'move'), said: (x) => (x === 'still' ? 'People hold still now.' : 'People move again.'), make: (f, x) => pref(f, { calm: x === 'still' }), options: [['move'], ['still', 'And pages fade instead of sliding']] },
  units: { before: 'Weights are in', now: (f) => f.profile.units, word: (x) => (x === 'kg' ? 'kilograms' : 'pounds'), said: (x) => `Weights are in ${x === 'kg' ? 'kilograms' : 'pounds'} now.`, make: (f, x) => ({ ...f, profile: { ...f.profile, units: x as 'lb' } }), options: [['lb'], ['kg']], shows: (_f, x) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s12 }}><Pic id="goblet-squat" box={k.effect} plain /><Txt role="sectionTitle">{`${nameOf('goblet-squat')}, ${sayLoad({ load: 25 }, 'goblet-squat', x as 'lb')}`}</Txt></View> },
  rest: { before: 'Between sets I rest', now: (f) => `${f.prefs.rest}`, word: (x) => sayRest(Number(x)), said: (x) => `You rest ${sayRest(Number(x))} between sets now.`, make: (f, x) => pref(f, { rest: Number(x) }), min: 30, max: 180, step: 15, ends: ['30 sec', '3 min'], note: 'More rest helps with heavier weights. You can add 30 seconds in any rest.' },
  'remind-workout': { before: 'On workout days, remind me', now: (f) => `${snacks(f).workoutAt}`, word: (x) => `at ${sayClock(Number(x))}`, said: (x) => `Your reminder comes at ${sayClock(Number(x))}.`, make: (f, x) => putSnacks(f, { workout: true, workoutAt: Number(x) }), min: 300, max: 1320, step: 15, ends: ['5 AM', '10 PM'] },
  'remind-snack': { before: 'On other days, offer me a short one', now: (f) => `${snacks(f).snackAt}`, word: (x) => `at ${sayClock(Number(x))}`, said: (x) => `The offer comes at ${sayClock(Number(x))}.`, make: (f, x) => putSnacks(f, { snack: true, snackAt: Number(x) }), min: 300, max: 1320, step: 15, ends: ['5 AM', '10 PM'] },
  most: { before: 'Remind me', after: 'a week, at most', now: (f) => `${snacks(f).most}`, word: (x) => (x === '1' ? 'once' : x === '2' ? 'twice' : `${numberWord(Number(x))} times`), said: (x) => `At most ${numberWord(Number(x))} a week now.`, make: (f, x) => putSnacks(f, { most: Number(x) }), min: 1, max: 7, step: 1, ends: ['once', 'every day'] },
};
export const settingWord = (f: Facts, of: string) => defs[of].word(defs[of].now(f));
export function SettingWord({ p }: { p: Params }) {
  const { s } = useForm(), def = defs[p.of] ?? defs.text, was = def.now(s), [id, setId] = useState(was);
  return <Shell lines before={def.before} word={def.word(id)} after={def.after} note={def.note} draft={id === was && !p.of.startsWith('remind') ? null : { make: (f) => def.make(f, id), said: def.said(id) }} effect={def.shows?.(s, id)}>
    {'options' in def ? <Choices label={def.before} onPick={setId} list={def.options.map(([x, sub]) => ({ id: x, text: def.word(x), sub, on: x === id }))} /> : <Slider big label={def.before} testID="slide" value={Number(id)} min={def.min} max={def.max} step={def.step} say={(n) => def.word(`${n}`)} onChange={(n) => setId(`${n}`)} ends={def.ends} />}</Shell>;
}
const useStyles = makeStyles(({ c }) => ({ group: { gap: space.s8 }, field: { backgroundColor: c.panel } }));
