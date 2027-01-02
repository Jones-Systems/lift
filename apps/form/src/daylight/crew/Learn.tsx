// Learning by doing: a short practice with one movement, a few things worth a minute, and a look at how you line up. Your face rides the same line through each.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { answerFor, fits, helpFor, mayChoose, suitable, whyNot } from '../../whole/core/care';
import { shortDate, TODAY } from '../../whole/core/dates';
import { cuesFor, nameOf, timesDone, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { useCamera } from '../../whole/areas/learn/Clip';
import { checksOf, useLearn, watches, type Check } from '../../whole/areas/learn/data';
import { doneMovements } from '../../whole/areas/learn/numbers';
import { Arrive, Button, IconButton, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { Lens } from './Goals';
import { Line, Link, Links, Paper, Part } from './parts';
import { Aside, Full, Mark, Marks, Points, Top } from './pieces';
import { box, face, lane, round, text } from './tokens';
import { logDay } from './people';

const plain = (t?: string | null) => t?.replace(/’/g, "'") ?? undefined;
const help = (a: ReturnType<typeof answerFor>) => plain(a.is === 'help' ? a.help : a.is === 'rather' ? `${a.why}. This one is up to you.` : undefined);
export const reads: Record<string, { title: string; short: string; id: string; words: string[] }> = {
  start: { title: 'How heavy should it feel?', short: 'How heavy?', id: 'goblet-squat', words: ['Pick a weight you could lift two or three more times when the set ends.', 'If your last reps look different from your first, go a little lighter next set. If you could easily keep going, add 5 lb next time.', 'Some days the same weight feels heavier. Sleep, food and stress all change it. Going lighter that day still counts.'] },
  brace: { title: 'Keeping your middle firm', short: 'A firm middle', id: 'dead-bug', words: ['Breathe in so your ribs widen all the way around. Then firm up your middle, as if someone were about to nudge you.', 'Keep that feeling as you lower and lift. Breathe out on the harder half.', 'No need to suck your stomach in, or to hold your breath for a whole set.'] },
  rest: { title: 'Why rest days count', short: 'Rest days', id: 'glute-bridge', words: ['You get stronger between workouts, while your body repairs. Most people do well with a day between lifting days.', 'A walk, some stretching or a five minute session is fine on a rest day.'] },
};
export function Learn() {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), [k] = useLearn(), w = todays(s), ids = [...new Set([...(w && !w.done ? w.moves.map((m) => m.id) : []), ...s.favorites])].filter((id) => fits(s, id)), list = (ids.length ? ids : suitable(s).filter((m) => m.level === 1).map((m) => m.id)).slice().sort((a, b) => Number(!!helpFor(s, a)) - Number(!!helpFor(s, b)) || timesDone(s, a).length - timesDone(s, b).length).slice(0, 4), [lead, ...rest] = list;
  return <Paper testID="learn" back footer={lead ? <Button icon="play" testID="practice-first" label="Practice, 2 minutes" onPress={() => go('practice', { id: lead })} /> : undefined} under={<>{rest.length ? <Part title="Or practice"><Marks label="Practice">{rest.map((id) => <Mark key={id} testID={`practice-${id}`} pic={id} title={nameOf(id)} onPress={() => go('practice', { id })} />)}</Marks></Part> : null}
    <Part title="Worth a minute"><Marks label="Reads">{Object.entries(reads).map(([id, r], i) => <Mark key={id} testID={`read-${id}`} pic={r.id} tone={(['sun', 'aqua', 'leaf'] as const)[i]} title={r.short} now={k.read.includes(id) ? 'Read' : '1 minute'} onPress={() => go('article', { id })} />)}</Marks></Part>
    <Links><Link icon="dumbbell" testID="learn-library" label="All movements" onPress={() => go('library')} /><Link icon="camera" testID="learn-align" label="See how a movement lines up" onPress={() => go('alignment')} /></Links></>}>
    <Top title="Learn" />{lead ? <>{roomy ? null : <View style={styles.person}><Person id={lead} /></View>}<View><Txt tone="soft">{w?.moves.some((m) => m.id === lead) && !w.done ? "In today's workout" : 'A good one to practice'}</Txt><Txt role="exerciseTitle">{nameOf(lead)}</Txt>{help(answerFor(s, lead)) ? <Txt>{help(answerFor(s, lead))}</Txt> : null}</View></> : s.profile.onHold ? <Aside title="On hold for now">Check with a doctor before you practice. You can still read.</Aside> : null}
  </Paper>;
}
/** One thought at a time, large. */
export function Article({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), { roomy } = useLook(), [k, keep] = useLearn(), r = reads[p.id]; if (!r) return <Paper testID="article" back><Top title="This one isn't here" /></Paper>;
  return <Paper testID="article" back footer={<Button testID="article-done" label={k.read.includes(p.id) ? 'Done' : "I've read this"} onPress={() => { back(); if (!k.read.includes(p.id)) keep({ read: [...k.read, p.id] }); }} />}>{roomy ? null : <View style={styles.person}><Person id={r.id} /></View>}<Top title={r.title} />{r.words.map((x, i) => <Txt key={x} style={i || roomy ? undefined : text.said}>{x}</Txt>)}{fits(s, r.id) ? <Links><Link icon="play" testID="article-practice" label={`Practice the ${nameOf(r.id).toLowerCase()}`} onPress={() => go('practice', { id: r.id })} /></Links> : null}</Paper>;
}
/** Watch it, take it a step at a time, then try a few slow ones. Nothing is logged. */
export function Practice({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), { roomy } = useLook(), [at, setAt] = useState(0), m = movementById[p.id]; if (!m || !mayChoose(s, m.id)) return <Full testID="practice" middle onClose={back}><Top title={m ? 'Leave this one for now' : "This movement isn't in the library"} sub={m ? (s.profile.onHold ? 'Check with a doctor first.' : `${plain(whyNot(s, m.id))}. It can wait.`) : undefined} /></Full>;
  const steps = m.steps.length, last = at === steps + 1;
  return <Full testID="practice" steps={[1, steps, 1]} at={at} label={`${at + 1} of ${steps + 2}`} onClose={back} onBack={at ? () => setAt(at - 1) : undefined} footer={last ? <Button testID="practice-done" label="Done" onPress={back} /> : <Button testID="practice-next" label={at ? 'Next' : 'Show me the steps'} onPress={() => setAt(at + 1)} />}>
    <View style={styles.large}><Person id={m.id} /></View>
    <Arrive key={at} style={styles.step}>{at === 0 ? <><Top title={m.name} sub={m.everyday} />{help(answerFor(s, m.id)) ? <Txt role="bodyStrong">{help(answerFor(s, m.id))}</Txt> : null}<Txt tone="soft">Use a light weight, or none.</Txt></>
      : last ? <><Top title={m.start.seconds ? 'Hold it for ten seconds' : m.perSide ? 'Three slow ones on each side' : 'Try five slow ones'} /><Points list={cuesFor(s, m.id).filter((x) => !x.hidden).slice(0, 3).map((x) => x.text)} /><Txt tone="care">{m.care}</Txt><Links><Link testID="practice-felt" label="Say how it felt" onPress={() => { back(); go('felt', { id: m.id, date: TODAY }); }} /></Links></>
      : <View accessibilityLiveRegion="polite"><Txt tone="soft">{`Step ${at} of ${steps}`}</Txt><Txt role="exerciseTitle" style={roomy ? undefined : styles.stepWords}>{m.steps[at - 1]}</Txt></View>}</Arrive></Full>;
}

/* ---------------- how a movement lines up ---------------- */

const REPS = 10;
function changed(id: string, checks: readonly Check[]): { title: string; words: string } {
  const now = checks[0], from = checks.at(-1)!, names = watches(id), up = names.map((_, i) => now.good[i] - from.good[i]), i = up.indexOf(Math.max(...up)), low = now.good.indexOf(Math.min(...now.good)), watch = now.good[low] < now.reps ? `One to watch: ${names[low][0].toLowerCase()}${names[low].slice(1)}.` : '';
  if (checks.length < 2) return { title: 'Your first check', words: `${watch} Check again in a few weeks to see what changes.`.trim() };
  return up[i] > 0 ? { title: `${names[i]} more often now`, words: `${now.good[i]} of ${now.reps} reps, up from ${from.good[i]} on ${shortDate(from.date)}.${watch && low !== i ? ` ${watch}` : ''}` } : { title: 'About the same as before', words: watch || 'Every rep lined up.' };
}
/** One mark for each rep. Filled where it lined up, with your earlier checks under it. */
function Looks({ id, checks }: { id: string; checks: readonly Check[] }) {
  const styles = useStyles();
  return <View style={styles.step}>{watches(id).map((words, i) => <View key={words} style={styles.look}><Txt role="bodyStrong">{words}</Txt>{checks.slice(0, 3).map((c, n) => <View key={c.id} accessible accessibilityLabel={`${c.date === TODAY ? 'Today' : shortDate(c.date)}, ${c.good[i]} of ${c.reps} reps lined up`} style={styles.repLine}><Txt role="caption" tone={n ? 'soft' : 'ink'} style={styles.when}>{c.date === TODAY ? 'Today' : shortDate(c.date)}</Txt><View style={styles.reps}>{Array.from({ length: c.reps }, (_, r) => <View key={r} style={[styles.rep, r < c.good[i] && (n ? styles.repWas : styles.repOn)]} />)}</View><Txt role="caption" digits tone={n ? 'soft' : 'ink'}>{`${c.good[i]} of ${c.reps}`}</Txt></View>)}</View>)}</View>;
}
export function Alignment({ p }: { p: Params }) { return p.id ? <One id={p.id} /> : <Every />; }
function Every() {
  const { s, go } = useForm(), [k] = useLearn(), seen = [...new Set([...k.checks].sort((a, b) => b.date.localeCompare(a.date)).map((c) => c.move))], { stars, rest } = doneMovements(s), more = [...new Set([...stars, ...(todays(s)?.moves.map((m) => m.id) ?? []), ...rest])].filter((id) => !seen.includes(id) && fits(s, id)).slice(0, 6);
  return <Paper testID="alignment" back under={more.length ? <Part title={seen.length ? 'Check another' : 'Choose one to check'}><Marks label="Movements">{more.map((id) => <Mark key={id} testID={`align-${id}`} pic={id} title={nameOf(id)} onPress={() => go('alignment', { id })} />)}</Marks></Part> : undefined}><Top title="How you line up" sub="Ten reps in front of your phone show which ones lined up, next to your own earlier checks and nobody else's." />
    {seen.length ? <View>{seen.map((id, i) => { const list = checksOf(k, id); return <Line key={id} last={i === seen.length - 1} testID={`aligned-${id}`} left={<Pic id={id} box={box.pic} plain />} title={nameOf(id)} sub={`${list.length > 1 ? `${changed(id, list).title}. ` : ''}${logDay(list[0].date)}`} onPress={() => go('alignment', { id })} />; })}</View> : null}</Paper>;
}
function One({ id }: { id: string }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), [k, keep] = useLearn(), checks = checksOf(k, id), ok = mayChoose(s, id), said = checks.length ? changed(id, checks) : null;
  return <Paper testID="alignment" back footer={ok ? <Button icon="camera" testID="align-start" label={checks.length ? 'Check again' : 'Check it'} onPress={() => go('align-check', { id })} /> : undefined} under={<>{checks.length ? <Part title="Your checks"><View>{checks.map((c, i) => <Line key={c.id} last={i === checks.length - 1} title={logDay(c.date)} right={<IconButton bare icon="trash-2" tone="soft" label={`Delete the check from ${logDay(c.date)}`} onPress={() => keep({ checks: k.checks.filter((y) => y !== c) }, 'Check deleted.')} />} />)}</View></Part> : null}<Links><Link icon="person-standing" testID="align-how" label="How to do it" onPress={() => go('movement', { id })} /></Links></>}>
    <Top title={nameOf(id)} sub={said ? undefined : 'Not checked yet'} />{roomy ? null : <View style={styles.person}><Person id={id} /></View>}
    {ok ? help(answerFor(s, id)) ? <Txt role="bodyStrong">{help(answerFor(s, id))}</Txt> : null : <Aside title="Leave this one for now">{s.profile.onHold ? 'Check with a doctor first.' : `${plain(whyNot(s, id))}. Your checks are kept.`}</Aside>}
    {said ? <><View><Txt role="sectionTitle">{said.title}</Txt><Txt tone="soft">{said.words}</Txt></View><Looks id={id} checks={checks} /></> : <Part title="What it counts"><Points icon="eye" list={watches(id)} /></Part>}</Paper>;
}
export function AlignCheck({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), [k, keep] = useLearn(), [can, allow] = useCamera(), [state, setState] = useState<'set' | 'on' | 'done'>('set'), [n, setN] = useState(0), id = p.id ?? 'goblet-squat', old = checksOf(k, id), names = watches(id);
  useEffect(() => { if (state !== 'on') return undefined; const timer = setInterval(() => setN((x) => Math.min(REPS, x + 1)), 900); return () => clearInterval(timer); }, [state]);
  useEffect(() => { if (state === 'on' && n >= REPS) { const timer = setTimeout(() => setState('done'), 500); return () => clearTimeout(timer); } return undefined; }, [n, state]);
  if (!mayChoose(s, id)) return <Full testID="align-check" middle onClose={back}><Top title="Leave this one for now" sub={s.profile.onHold ? 'Check with a doctor first.' : `${plain(whyNot(s, id))}. It can wait.`} /></Full>;
  const made: Check = { id: `c-new-${k.checks.length + 1}`, move: id, date: TODAY, reps: n, good: names.map((_, i) => Math.min(n, Math.round(((old[0]?.good[i] ?? 7 + (i % 2)) + (i === 1 ? 1 : 0)) * (n / REPS)))) }, all = [made, ...old.filter((c) => c.date !== TODAY)];
  if (state === 'done') return <Full testID="align-check" onClose={back} footer={n ? <Button testID="align-keep" label="Keep this check" onPress={() => { back(); keep({ checks: [made, ...k.checks.filter((c) => !(c.move === id && c.date === TODAY))] }, `${nameOf(id)} is checked.`); }} /> : <Button label="Try again" testID="align-again" onPress={() => setState('set')} />}>{n ? <><Top title={changed(id, all).title} sub={changed(id, all).words} /><Looks id={id} checks={all} /><Txt role="meta" tone="soft">Sample counts. This shows how reps looked, not whether anything is wrong.</Txt></> : <Top title="No reps seen" sub="Step back until all of you is in view, then start again." />}</Full>;
  return <Full testID="align-check" steps={[REPS]} at={n} label={`${n} of ${REPS} reps`} onClose={back} footer={!can ? <Button testID="camera-allow" icon="camera" label="Turn on the camera" onPress={allow} /> : state === 'set' ? <Button testID="align-go" label="Start" onPress={() => { setN(0); setState('on'); }} /> : <Button testID="align-stop" kind="quiet" label="Stop here" onPress={() => setState('done')} />}>
    <Lens id={id} on={can}>{state === 'on' ? <View accessibilityLiveRegion="polite" style={styles.count}><Txt role="value" digits>{`${n}`}</Txt></View> : null}</Lens><Top title={state === 'on' ? 'Ten easy reps' : nameOf(id)} sub={can ? 'We can see all of you.' : undefined} />{help(answerFor(s, id)) ? <Txt role="bodyStrong">{help(answerFor(s, id))}</Txt> : null}
    {state === 'on' ? <Txt tone="soft">Go at your own pace. Stop any time.</Txt> : <><Points list={['Stand your phone against something, at about hip height.', 'Step back until your head and feet are in view.', 'Use a light weight or none. Video stays on your phone and is not saved.']} /><Links><Link tone="stop" testID="align-hurts" label="Something hurts" onPress={() => { back(); go('sore'); }} /></Links></>}</Full>;
}
const useStyles = makeStyles(({ c, short, roomy }) => ({
  person: { height: short ? box.shortLow : box.shortTall }, large: { height: short || roomy ? box.shortLow : box.figureShort }, step: { gap: space.s16 }, stepWords: { fontSize: text.big.fontSize / 2, lineHeight: text.big.lineHeight / 1.6 }, look: { gap: space.s8 }, repLine: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, when: { width: box.logCol }, reps: { flex: 1, flexDirection: 'row', gap: lane.set }, rep: { flex: 1, height: lane.mark, borderRadius: lane.mark, backgroundColor: c.line }, repOn: { backgroundColor: c.action }, repWas: { backgroundColor: c.quietDown },
  count: { position: 'absolute', right: space.s16, top: space.s12, width: face.pick, height: face.pick, borderRadius: round.button, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' },
}));
