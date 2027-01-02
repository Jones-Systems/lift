// Learning by watching and trying: one movement taken a step at a time, a few things worth a minute, and how a movement lines up.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { answerFor, fits, helpFor, mayChoose, suitable, whyNot } from '../../whole/core/care';
import { shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, plural, timesDone, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { useCamera } from '../../whole/areas/learn/Clip';
import { checksOf, useLearn, watches, type Check } from '../../whole/areas/learn/data';
import { doneMovements } from '../../whole/areas/learn/numbers';
import { Button, Buttons, IconButton, Note, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Cast, Doors, Steps } from './bits';
import { Board, Part } from './Board';
import { CueList } from './Movement';
import { useWalk } from './Now';
import { sayOn } from './Past';
import { Lineup } from './parts';
import { sizes } from './tokens';

const STAND = { id: 'calf-raise', pose: 'stands' as const };
const reads: Record<string, { title: string; id: string; words: string[] }> = {
  start: { title: 'How heavy should it feel?', id: 'goblet-squat', words: ['Pick a weight you could lift two or three more times when the set ends.', 'If your last reps look different from your first, go a little lighter next set. If you could easily keep going, add 5 lb next time.', 'Some days the same weight feels heavier. Sleep, food and stress all change it. Going lighter that day still counts.'] },
  brace: { title: 'Keeping your middle firm', id: 'dead-bug', words: ['Breathe in so your ribs widen all the way around. Then firm up your middle, as if someone were about to nudge you.', 'Keep that feeling as you lower and lift. Breathe out on the harder half.', 'No need to suck your stomach in, or to hold your breath for a whole set.'] },
  rest: { title: 'Why rest days count', id: 'glute-bridge', words: ['You get stronger between workouts, while your body repairs. Most people do well with a day between lifting days.', 'A walk, some stretching or a five minute session is fine on a rest day.'] },
};
/** Said beside a movement that needs a hand, or that someone would rather skip. */
const Said = ({ id }: { id: string }) => { const { s } = useForm(), { is, why, help } = answerFor(s, id); return is === 'help' ? <Txt tone="care">{help}</Txt> : is === 'rather' ? <Txt tone="care">{`${why}. This one is up to you.`}</Txt> : null; };
export function Learn() {
  const { s, go } = useForm(), [k] = useLearn(), w = todays(s), ids = [...new Set([...(w && !w.done ? w.moves.map((m) => m.id) : []), ...s.favorites])].filter((id) => fits(s, id)), list = (ids.length ? ids : suitable(s).filter((m) => m.level === 1).map((m) => m.id)).slice().sort((a, b) => Number(!!helpFor(s, a)) - Number(!!helpFor(s, b)) || timesDone(s, a).length - timesDone(s, b).length).slice(0, 5), { at, pick, walk } = useWalk(list.length), id = list[at];
  const more = <><Part title="Worth a minute"><Doors list={Object.entries(reads).map(([x, r]) => ({ id: `read-${x}`, title: r.title, sub: k.read.includes(x) ? 'Read' : undefined, onPress: () => go('article', { id: x }) }))} /></Part><Doors list={[{ id: 'learn-library', title: 'Every movement', sub: 'Find one by touching a muscle', onPress: () => go('library') }, { id: 'learn-align', title: 'How you line up', sub: 'Ten reps in front of your phone', onPress: () => go('alignment') }]} /></>;
  if (!id) return <Board testID="learn" start="half" title="Learn" line={s.profile.onHold ? 'Check with a doctor before you practice. You can still read.' : undefined} scene={{ ...STAND, title: 'Something to read' }}>{more}</Board>;
  return <Board testID="learn" title="Practice one" line={w?.moves.some((m) => m.id === id) && !w.done ? 'It’s in today’s workout.' : 'Two minutes, with no weight.'} scene={{ id, title: nameOf(id), line: movementById[id].everyday }} acts={{ walk }} shelf={<Lineup testID="practice" label="Movements to practice" ids={list} at={at} onPick={pick} />} foot={<Button icon="play" testID="practice-first" label="Practice" spoken={`Practice ${nameOf(id)}`} onPress={() => go('practice', { id })} />}><Said id={id} />{more}</Board>;
}
export function Article({ p }: { p: Params }) {
  const { s, go, back } = useForm(), [k, keep] = useLearn(), r = reads[p.id]; if (!r) return <Board testID="article" title="This one isn’t here" scene={{ ...STAND, title: 'Learn' }} foot={<Button label="Go back" onPress={back} />} />;
  return <Board testID="article" start="half" title={r.title} scene={{ id: r.id, title: nameOf(r.id) }} foot={<Buttons>{fits(s, r.id) ? <Button fill kind="quiet" testID="article-try" label="Try it" spoken={`Practice ${nameOf(r.id)}`} onPress={() => go('practice', { id: r.id })} /> : null}<Button fill testID="article-done" label="Done" onPress={() => { back(); if (!k.read.includes(p.id)) keep({ read: [...k.read, p.id] }); }} /></Buttons>}>{r.words.map((x, i) => <Txt key={x} role={i ? 'body' : 'button'}>{x}</Txt>)}</Board>;
}
/** Watch it, take it a step at a time, then try a few slow ones. Nothing is logged. */
export function Practice({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), { roomy } = useLook(), [at, setAt] = useState(0), m = movementById[p.id];
  if (!m || !mayChoose(s, m.id)) return <Board testID="practice" title={m ? 'Leave this one for now' : 'Not in the library'} line={!m ? undefined : s.profile.onHold ? 'Check with a doctor first.' : `${whyNot(s, m.id)}. It can wait.`} scene={{ ...STAND, title: 'Another time' }} foot={<Button label="Close" onPress={back} />} />;
  const n = m.steps.length, last = at === n + 1, amount = m.start.seconds ? 'Hold it for ten seconds' : m.perSide ? 'Three slow ones on each side' : 'Try five slow ones';
  return <Board testID="practice" title={at === 0 ? m.name : last ? amount : `Step ${at}`} line={at === 0 ? `${plural(n, 'step')}, then a few slow tries. No weight, or a light one.` : undefined} scene={{ id: m.id, title: last ? 'Your turn' : at ? `${at} of ${n}` : 'Watch first', line: last ? undefined : m.everyday }} acts={{ walk: (by) => setAt(Math.max(0, Math.min(n + 1, at + by))) }}
    under={at && !last ? <View accessibilityLiveRegion="polite" style={styles.pad}><Txt role="button">{m.steps[at - 1]}</Txt></View> : last ? <View style={styles.pad}><CueList id={m.id} /></View> : undefined}
    foot={<Buttons>{at ? <Button kind="quiet" fill={!roomy} testID="practice-back" label="Back" onPress={() => setAt(at - 1)} /> : null}<Button fill testID={last ? 'practice-done' : 'practice-next'} label={last ? 'Done' : at ? 'Next' : 'Show me the steps'} onPress={() => (last ? back() : setAt(at + 1))} /></Buttons>}>
    <Said id={m.id} />{last ? <><Txt tone="care">{m.care}</Txt><Button kind="quiet" testID="practice-felt" label="Say how it felt" onPress={() => { back(); go('felt', { id: m.id, date: TODAY }); }} /></> : <Steps of={m.steps} lit={at ? at - 1 : undefined} />}
  </Board>;
}

/* ---------------- alignment ---------------- */
const REPS = 10, lower = (x: string) => `${x[0].toLowerCase()}${x.slice(1)}`;
/** One dot for each rep, filled when it lined up, over the same row from the time before. */
function Looks({ id, checks }: { id: string; checks: readonly Check[] }) {
  const styles = useStyles(), [now, before] = checks;
  return <View style={styles.looks}>{watches(id).map((words, i) => <View key={words} accessible accessibilityLabel={`${words}, ${now.good[i]} of ${now.reps}${before ? `, was ${before.good[i]} on ${shortDate(before.date)}` : ''}`} style={styles.look}><View style={styles.between}><Txt role="bodyStrong" style={styles.grow}>{words}</Txt><Txt role="bodyStrong" digits>{`${now.good[i]} of ${now.reps}`}</Txt></View><View style={styles.dots}>{Array.from({ length: now.reps }, (_, n) => <View key={n} style={[styles.dot, n < now.good[i] && styles.dotOn]} />)}</View>{before ? <Txt role="meta" tone="soft">{`Was ${before.good[i]} on ${shortDate(before.date)}`}</Txt> : null}</View>)}</View>;
}
function changed(id: string, checks: readonly Check[]): string {
  const now = checks[0], first = checks.at(-1)!, names = watches(id), up = names.map((_, i) => now.good[i] - first.good[i]), i = up.indexOf(Math.max(...up)), low = now.good.indexOf(Math.min(...now.good)), watch = now.good[low] < now.reps ? `One to watch: ${lower(names[low])}.` : 'Every rep lined up.';
  return checks.length < 2 ? `Your first check. ${watch}` : up[i] > 0 ? `${names[i]} more often than on ${shortDate(first.date)}.` : watch;
}
export function Alignment({ p }: { p: Params }) {
  const { s, go } = useForm(), [k, keep] = useLearn(), seen = [...new Set([...k.checks].sort((a, b) => b.date.localeCompare(a.date)).map((c) => c.move))], { stars, rest } = doneMovements(s), more = [...new Set([...stars, ...(todays(s)?.moves.map((m) => m.id) ?? []), ...rest, ...suitable(s).filter((m) => m.level === 1).map((m) => m.id)])].filter((id) => !seen.includes(id) && fits(s, id)).slice(0, 8), list = [...new Set([...(p.id ? [p.id] : []), ...seen, ...more])], [picked, setPicked] = useState(p.id ?? list[0]), id = picked ?? list[0];
  if (!id) return <Board testID="alignment" title="How you line up" line={s.profile.onHold ? 'Check with a doctor first.' : 'Nothing to check yet.'} scene={{ ...STAND, title: 'Another time' }} />;
  const checks = checksOf(k, id), ok = mayChoose(s, id);
  return <Board testID="alignment" start="half" title={nameOf(id)} line={checks.length ? changed(id, checks) : 'Not checked yet. Do ten reps in front of your phone.'} scene={{ id, title: 'How you line up', line: checks.length ? sayOn(checks[0].date) : 'Next to your own earlier checks only' }} acts={{ walk: list.length > 1 ? (by) => setPicked(list[(list.indexOf(id) + by + list.length) % list.length]) : undefined }}
    foot={ok ? <Button icon="camera" testID="align-start" label={checks.length ? 'Check again' : 'Check it'} onPress={() => go('align-check', { id })} /> : undefined}>
    {ok ? <Said id={id} /> : <Note kind="care" icon="shield-check">{s.profile.onHold ? 'Check with a doctor first.' : `${whyNot(s, id)}. Your checks are kept.`}</Note>}
    {checks.length ? <Looks id={id} checks={checks} /> : <Part title="What the camera looks for"><Steps loose of={watches(id)} /></Part>}
    <Part title="Another one"><Cast testID="aligned" label="Movements to check" ids={list} at={id} onPick={setPicked} sub={(x) => (seen.includes(x) ? shortDate(checksOf(k, x)[0].date) : undefined)} /></Part>
    {checks.length ? <Part title="Your checks">{checks.map((c) => <View key={c.id} style={styles2.row}><Txt style={styles2.grow}>{sayOn(c.date)}</Txt><IconButton bare icon="trash-2" label={`Delete the check from ${sayOn(c.date)}`} onPress={() => keep({ checks: k.checks.filter((y) => y !== c) }, 'Check deleted.')} /></View>)}</Part> : null}
    <Txt role="meta" tone="soft">Nothing records until you start. Video stays on your phone.</Txt>
  </Board>;
}
/** Set the phone down, do ten reps, see what lined up, and choose whether to keep it. */
export function AlignCheck({ p }: { p: Params }) {
  const { s, go, back } = useForm(), [k, keep] = useLearn(), [can, allow] = useCamera(), [state, setState] = useState<'set' | 'on' | 'done'>('set'), [n, setN] = useState(0), id = p.id ?? 'goblet-squat', old = checksOf(k, id).filter((c) => c.date !== TODAY), names = watches(id);
  useEffect(() => { if (state !== 'on') return undefined; const timer = setInterval(() => setN((x) => Math.min(REPS, x + 1)), 900); return () => clearInterval(timer); }, [state]);
  useEffect(() => { if (state === 'on' && n >= REPS) { const timer = setTimeout(() => setState('done'), 500); return () => clearTimeout(timer); } return undefined; }, [n, state]);
  if (!mayChoose(s, id)) return <Board testID="align-check" title="Leave this one for now" line={s.profile.onHold ? 'Check with a doctor first.' : `${whyNot(s, id)}. It can wait.`} scene={{ ...STAND, title: 'Another time' }} foot={<Button label="Close" onPress={back} />} />;
  const made: Check = { id: `c-new-${k.checks.length + 1}`, move: id, date: TODAY, reps: n, good: names.map((_, i) => Math.min(n, Math.round(((old[0]?.good[i] ?? 7 + (i % 2)) + (i === 1 ? 1 : 0)) * (n / REPS)))) };
  if (state === 'done' && !n) return <Board testID="align-check" title="No reps seen" line="Step back until all of you is in view." scene={{ id, title: 'Let’s try that again' }} foot={<Button label="Try again" onPress={() => setState('set')} />} />;
  if (state === 'done') return <Board testID="align-check" start="half" title="What lined up" line={changed(id, [made, ...old])} scene={{ id, number: true, title: plural(n, 'rep'), line: nameOf(id) }} foot={<Buttons><Button fill kind="quiet" label="Don’t keep it" onPress={back} /><Button fill testID="align-keep" label="Keep it" onPress={() => { back(); keep({ checks: [made, ...k.checks.filter((c) => !(c.move === id && c.date === TODAY))] }, `${nameOf(id)} is checked.`); }} /></Buttons>}><Looks id={id} checks={[made, ...old]} /><Txt role="meta" tone="soft">Sample counts. This shows how reps looked, not whether anything is wrong.</Txt></Board>;
  return <Board testID="align-check" start={state === 'on' ? 'low' : 'half'} level={state === 'on' ? 'low' : undefined} title={state === 'on' ? 'Ten easy reps' : 'Set your phone down'} line={state === 'on' ? 'Your own pace. Stop any time.' : can ? 'We can see all of you. Sample camera view.' : undefined} scene={state === 'on' ? { id, number: true, title: `${n}`, line: `of ${REPS}` } : { id, title: nameOf(id) }}
    foot={!can ? <Button testID="camera-allow" icon="camera" label="Turn on the camera" onPress={allow} /> : state === 'set' ? <Button testID="align-go" label="Start" onPress={() => { setN(0); setState('on'); }} /> : <Button testID="align-stop" kind="quiet" label="Stop here" onPress={() => setState('done')} />}>
    <Said id={id} /><Steps of={['Stand your phone against something, at about hip height.', 'Step back until your head and feet are in view.', 'Use a light weight or none.']} /><Txt role="meta" tone="soft">Video stays on your phone and is not saved.</Txt><Doors list={[{ id: 'align-hurts', title: 'Something hurts', sub: 'Show us where', care: true, onPress: () => { back(); go('sore'); } }]} />
  </Board>;
}
const styles2 = { row: { flexDirection: 'row' as const, alignItems: 'center' as const }, grow: { flex: 1 } };
const useStyles = makeStyles(({ c }) => ({
  pad: { marginHorizontal: size.gutter }, grow: { flex: 1, minWidth: 0 }, looks: { gap: space.s20 }, look: { gap: space.s8 }, between: { flexDirection: 'row', gap: space.s12 }, dots: { flexDirection: 'row', gap: space.s8 }, dot: { ...sizes.cueDot, marginTop: 0, backgroundColor: c.quietDown }, dotOn: { backgroundColor: c.action },
}));
