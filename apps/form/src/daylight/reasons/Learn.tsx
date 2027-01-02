// Learning a movement by doing it slowly, a few things worth a minute, and how a movement lines up in front of the phone.
// This preview has no camera: the library's person and sample counts stand in, and it says so.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { movementById } from '../../movements';
import { useCamera } from '../../whole/areas/learn/Clip';
import { checksOf, useLearn, watches, type Check } from '../../whole/areas/learn/data';
import { answerFor, fits, helpFor, mayChoose, suitable, whyNot } from '../../whole/core/care';
import { shortDate, TODAY } from '../../whole/core/dates';
import { cuesFor, nameOf, timesDone, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, IconButton, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Stand } from './Goals';
import { Line, MoveLine, Pill, Pills } from './parts';
import { Band, Pile, Steps, turn } from './Pile';
import { at } from './tokens';
import { adds, mainFor, options, reasonsOf } from './why';

const reads: Record<string, { title: string; id: string; words: string[] }> = {
  start: { title: 'How heavy should it feel?', id: 'goblet-squat', words: ['Pick a weight you could lift two or three more times when the set ends.', 'If your last reps look different from your first, go a little lighter next set. If you could easily keep going, add 5 lb next time.', 'Some days the same weight feels heavier. Sleep, food and stress all change it. Going lighter that day still counts.'] },
  brace: { title: 'Keeping your middle firm', id: 'dead-bug', words: ['Breathe in so your ribs widen all the way around. Then firm up your middle, as if someone were about to nudge you.', 'Keep that feeling as you lower and lift. Breathe out on the harder half.', 'No need to suck your stomach in, or to hold your breath for a whole set.'] },
  rest: { title: 'Why rest days count', id: 'glute-bridge', words: ['You get stronger between workouts, while your body repairs. Most people do well with a day between lifting days.', 'A walk, some stretching or a five minute session is fine on a rest day.'] },
};
/** One to practice for each reason: today's newest one first, then something they have not done yet. */
export function Learn() {
  const { s, go } = useForm(), [k] = useLearn(), w = todays(s), today = w && !w.done ? w.moves.map((m) => m.id) : [], reasons = reasonsOf(s), used = new Set<string>();
  const forEach = reasons.flatMap((r) => { const mine = today.filter((id) => mainFor(s, id)?.id === r.id && fits(s, id) && !used.has(id)).sort((a, b) => timesDone(s, a).length - timesDone(s, b).length)[0], fresh = options(s, r, [...used]).find((m) => !timesDone(s, m.id).length)?.id, id = mine && timesDone(s, mine).length < 3 ? mine : fresh ?? mine; if (!id) return []; used.add(id); return [{ r, id }]; });
  const gentle = forEach.length ? [] : suitable(s).filter((m) => m.level === 1).slice(0, 3);
  return <Pile testID="learn" title="Learn by doing" intro="Two slow minutes with no weight. Nothing is logged.">
    {s.profile.onHold ? <Band tone="care" title="On hold for now" sub="Check with a doctor before you practice. You can still read." /> : null}
    {s.profile.onHold ? null : forEach.map(({ r, id }, i) => <Band key={r.id} tone={r.tone} title={`For ${r.about}`} move={id} live={!i} testID={`learn-${r.id}`} beside><Txt role="button">{nameOf(id)}</Txt><Txt>{adds(r, id) ?? movementById[id].everyday}</Txt>{helpFor(s, id) ? <Txt role="meta">{helpFor(s, id)}</Txt> : null}<Pills><Pill ground testID={`practice-${id}`} icon="play" label={today.includes(id) ? 'Practice before today' : 'Try it'} spoken={`Practice ${nameOf(id)}`} onPress={() => go('practice', { id })} /></Pills></Band>)}
    {gentle.length && !s.profile.onHold ? <Band tone="aqua" title="Gentle ones to start with" move={gentle[0].id} live><View>{gentle.map((m, i) => <MoveLine bare key={m.id} id={m.id} testID={`practice-${m.id}`} sub={m.everyday} last={i === gentle.length - 1} onPress={() => go('practice', { id: m.id })} />)}</View></Band> : null}
    <Band title="Worth a minute"><View>{Object.entries(reads).map(([id, x], i, all) => <Line key={id} testID={`read-${id}`} title={x.title} right={k.read.includes(id) ? 'Read' : undefined} last={i === all.length - 1} onPress={() => go('article', { id })} />)}</View></Band>
    <Band tone="leaf" title="See how you line up" sub="Ten reps in front of your phone, next to your own earlier ones."><Pills><Pill ground testID="to-alignment" label="Open" onPress={() => go('alignment')} /><Pill ground testID="to-library" label="Every movement" onPress={() => go('library')} /></Pills></Band>
  </Pile>;
}
export function Article({ p }: { p: Params }) {
  const { s, go, back } = useForm(), [k, keep] = useLearn(), x = reads[p.id] ?? reads.start, ok = fits(s, x.id);
  return <Pile testID="article" title={x.title} foot={k.read.includes(p.id) ? undefined : <Button kind="quiet" testID="article-done" icon="check" label="I’ve read this" onPress={() => { back(); keep({ read: [...k.read, p.id] }); }} />}>
    {x.words.map((words, i) => <Band key={words} tone={turn[i % 3]} move={!i && ok ? x.id : null} live beside={!i && ok}><Txt role={i ? 'body' : 'button'}>{words}</Txt></Band>)}
    {ok ? <Band><Pills><Pill testID="article-practice" icon="play" label={`Practice: ${nameOf(x.id).toLowerCase()}`} onPress={() => go('practice', { id: x.id })} /></Pills></Band> : null}</Pile>;
}
/** Watch it, take it a step at a time, then try a few slow ones. */
export function Practice({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), [step, setStep] = useState(0), { short, roomy } = useLook(), m = movementById[p.id] ?? movementById['goblet-squat'], r = mainFor(s, m.id);
  if (!mayChoose(s, m.id)) return <Stand testID="practice" out="Close" onLeave={back}><Txt role="exerciseTitle" accessibilityRole="header">Leave this one for now</Txt><Txt>{s.profile.onHold ? 'Check with a doctor first.' : `${whyNot(s, m.id)}. It can wait.`}</Txt></Stand>;
  const last = step === m.steps.length + 1, help = answerFor(s, m.id).help, title = step === 0 ? m.name : last ? (m.start.seconds ? 'Hold it for ten seconds' : m.perSide ? 'Three slow ones on each side' : 'Try five slow ones') : m.steps[step - 1];
  return <Stand testID="practice" name={step === 0 ? 'Practice' : last ? 'Now you' : `Step ${step} of ${m.steps.length}`} tone={r} move={m.id} out="Close" onLeave={back} foot={<View style={styles.foot}><View style={styles.trail}>{Array.from({ length: m.steps.length + 2 }, (_, i) => <View key={i} style={[styles.bead, i <= step && styles.beadOn]} />)}</View>
    <View style={styles.two}>{step ? <Button kind="quiet" testID="practice-back" label="Back" onPress={() => setStep(step - 1)} style={styles.grow} /> : null}<Button testID="practice-next" label={last ? 'Done' : step || roomy ? 'Next' : 'Show me the steps'} onPress={() => (last ? back() : setStep(step + 1))} style={styles.grow} /></View></View>}>
    <Txt role={short || roomy || (step > 0 && !last) ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" accessibilityLiveRegion="polite">{title}</Txt>
    {step === 0 ? <><Txt>{(r && adds(r, m.id)) ?? m.everyday}</Txt>{help ? <Txt>{help}</Txt> : null}<Txt tone="soft">Use a light weight, or none.</Txt></> : null}
    {last ? <>{cuesFor(s, m.id).filter((x) => !x.hidden).slice(0, 3).map((x) => <View key={x.text} style={styles.cue}><Icon name="check" tone="action" box={size.iconSmall} /><Txt role="button" style={styles.grow}>{x.text}</Txt></View>)}<Txt role="meta" tone="soft">{m.care}</Txt><Pills><Pill testID="practice-felt" label="Say how it felt" onPress={() => { back(); go('felt', { id: m.id, date: TODAY }); }} /></Pills></> : null}
  </Stand>;
}

/* ---------------- lining up ---------------- */

const REPS = 10;
/** What changed most since the first check, in one sentence. */
function changed(id: string, checks: readonly Check[]): { title: string; words: string } {
  const now = checks[0], first = checks[checks.length - 1], names = watches(id), up = names.map((_, i) => now.good[i] - first.good[i]), i = up.indexOf(Math.max(...up)), low = now.good.indexOf(Math.min(...now.good)), watch = now.good[low] < now.reps ? `One to watch: ${names[low][0].toLowerCase()}${names[low].slice(1)}.` : '';
  if (checks.length < 2) return { title: 'Your first check', words: `${watch} Check again in a few weeks to see what changes.`.trim() };
  return up[i] > 0 ? { title: `${names[i]} more often now`, words: `${now.good[i]} of ${now.reps} reps, up from ${first.good[i]} on ${shortDate(first.date)}.${watch && low !== i ? ` ${watch}` : ''}` } : { title: 'About the same as before', words: watch || 'Every rep lined up.' };
}
/** For each thing it watches: a dot for every rep, filled when it lined up, newest check first. */
function Looks({ id, checks }: { id: string; checks: readonly Check[] }) {
  const styles = useStyles(), { roomy, narrow } = useLook();
  return <View style={styles.looks}>{watches(id).map((words, i) => <View key={words}><Txt role="bodyStrong">{words}</Txt>{checks.slice(0, 3).map((c, n) => { const day = c.date === TODAY ? 'Today' : shortDate(c.date); return <View key={c.id} accessible accessibilityLabel={`${day}, ${c.good[i]} of ${c.reps} reps lined up`} style={styles.look}><Txt role="meta" tone={n ? 'soft' : 'ink'} style={roomy ? styles.grow : at.saidDay}>{day}</Txt>{roomy || narrow ? null : <View style={styles.reps}>{Array.from({ length: c.reps }, (_, x) => <View key={x} style={[styles.rep, x < c.good[i] && (n ? styles.repWas : styles.repGood)]} />)}</View>}<Txt role={n ? 'meta' : 'bodyStrong'} tone={n ? 'soft' : 'ink'} digits>{`${c.good[i]} of ${c.reps}`}</Txt></View>; })}</View>)}</View>;
}
export function Alignment({ p }: { p: Params }) { return p.id ? <Lined id={p.id} /> : <AllLined />; }
function AllLined() {
  const { s, go } = useForm(), [k] = useLearn(), seen = [...new Set([...k.checks].sort((a, b) => b.date.localeCompare(a.date)).map((c) => c.move))].filter((id) => movementById[id]), more = [...new Set([...s.favorites, ...(todays(s)?.moves.map((m) => m.id) ?? []), ...s.sessions.slice(0, 6).flatMap((x) => x.moves.map((m) => m.id))])].filter((id) => !seen.includes(id) && fits(s, id)).slice(0, 4);
  return <Pile testID="alignment" title="How you line up" intro="Do ten reps in front of your phone and see which ones lined up. Only ever next to your own earlier checks.">
    {seen.map((id, i) => { const list = checksOf(k, id), x = changed(id, list); return <Band key={id} tone={turn[i % 3]} title={nameOf(id)} move={fits(s, id) ? id : null} live={!i} sub={`${x.title}. ${x.words}`}><Pills><Pill ground testID={`aligned-${id}`} label="Open" spoken={`Open ${nameOf(id)}`} onPress={() => go('alignment', { id })} /></Pills></Band>; })}
    {more.length ? <Band title={seen.length ? 'Check another' : 'Choose one to check'}><View>{more.map((id, i) => <MoveLine bare key={id} id={id} testID={`align-${id}`} sub={helpFor(s, id)} last={i === more.length - 1} onPress={() => go('alignment', { id })} />)}</View></Band> : null}</Pile>;
}
function Lined({ id }: { id: string }) {
  const { s, go } = useForm(), [k, keep] = useLearn(), checks = checksOf(k, id), ok = mayChoose(s, id), x = checks.length ? changed(id, checks) : null, r = mainFor(s, id), help = helpFor(s, id);
  return <Pile testID="alignment" over="How you line up" title={nameOf(id)} move={ok ? id : null} foot={ok ? <Button testID="align-start" label={checks.length ? 'Check again' : 'Check it'} onPress={() => go('align-check', { id })} /> : undefined}>
    {ok ? null : <Band tone="care" title="Leave this one for now" sub={s.profile.onHold ? 'Check with a doctor first.' : `${whyNot(s, id)}. Your checks are kept.`} />}
    {x ? <Band tone={r?.tone ?? 'aqua'} title={x.title} sub={x.words}><Looks id={id} checks={checks} /></Band> : <Band tone={r?.tone ?? 'aqua'} title="Not checked yet" sub="The phone counts the reps where each of these holds."><Steps of={watches(id)} /></Band>}
    {ok ? <Band tone="paper" title="Only you see it" sub={`Nothing records until you start. The video is never saved.${help ? ` ${help}` : ''}`}><Pills><Pill ground testID="align-how" label="How to do it" onPress={() => go('movement', { id })} /></Pills></Band> : null}
    {checks.length ? <Band title="Your checks"><View>{checks.map((c, i) => <Line key={c.id} title={shortDate(c.date)} last={i === checks.length - 1} right={<IconButton bare icon="trash-2" tone="soft" testID={`drop-${c.id}`} label={`Delete the check from ${shortDate(c.date)}`} onPress={() => keep({ checks: k.checks.filter((y) => y !== c) }, 'Check deleted.')} />} />)}</View></Band> : null}
  </Pile>;
}
/** Set the phone down, do ten reps, see what lined up, and choose whether to keep it. */
export function AlignCheck({ p }: { p: Params }) {
  const { s, go, back } = useForm(), [k, keep] = useLearn(), [can, allow] = useCamera(), [now, setNow] = useState<'set' | 'on' | 'done'>('set'), [n, setN] = useState(0), id = p.id ?? 'goblet-squat', old = checksOf(k, id).filter((c) => c.date !== TODAY), names = watches(id), r = mainFor(s, id);
  useEffect(() => { if (now !== 'on') return undefined; const timer = setInterval(() => setN((x) => Math.min(REPS, x + 1)), 900); return () => clearInterval(timer); }, [now]);
  useEffect(() => { if (now === 'on' && n >= REPS) { const timer = setTimeout(() => setNow('done'), 500); return () => clearTimeout(timer); } return undefined; }, [n, now]);
  if (!mayChoose(s, id)) return <Stand testID="align-check" out="Close" onLeave={back}><Txt role="exerciseTitle" accessibilityRole="header">Leave this one for now</Txt><Txt>{s.profile.onHold ? 'Check with a doctor first.' : `${whyNot(s, id)}. It can wait.`}</Txt></Stand>;
  const made: Check = { id: `c-new-${k.checks.length + 1}`, move: id, date: TODAY, reps: n, good: names.map((_, i) => Math.min(n, Math.round(((old[0]?.good[i] ?? 7 + (i % 2)) + (i === 1 ? 1 : 0)) * (n / REPS)))) }, x = n ? changed(id, [made, ...old]) : null;
  if (now === 'done') return <Pile testID="align-check" bare title={x?.title ?? 'No reps seen'} intro={x?.words ?? 'Step back until all of you is in view, then start again.'} foot={n ? <><Button testID="align-keep" label="Keep this check" onPress={() => { back(); keep({ checks: [made, ...k.checks.filter((c) => !(c.move === id && c.date === TODAY))] }, `${nameOf(id)} is checked.`); }} /><Button kind="quiet" testID="align-drop" label="Don’t keep it" onPress={back} /></> : <Button label="Try again" onPress={() => setNow('set')} />}>
    {n ? <Band tone={r?.tone ?? 'aqua'}><Looks id={id} checks={[made, ...old]} /><Txt role="meta">Sample counts. This shows how reps looked, not whether anything is wrong.</Txt></Band> : null}</Pile>;
  return <Stand testID="align-check" name={now === 'on' ? `${n} of ${REPS}` : 'Ten reps'} tone={r} move={id} frame={can} onLeave={back} foot={!can ? <Button testID="camera-allow" icon="camera" label="Turn on the camera" onPress={allow} /> : now === 'set' ? <Button testID="align-go" label="Start" onPress={() => { setN(0); setNow('on'); }} /> : <Button kind="quiet" testID="align-stop" label="Stop here" onPress={() => setNow('done')} />}>
    <Txt role="exerciseTitle" accessibilityRole="header">{now === 'on' ? 'Ten easy reps' : nameOf(id)}</Txt>{helpFor(s, id) ? <Txt>{helpFor(s, id)}</Txt> : null}
    {now === 'on' ? <Txt>Go at your own pace. Stop any time.</Txt> : <Steps of={['Stand your phone against something, at about hip height.', 'Step back until your head and feet are in view.', 'Use a light weight or none. The video is never saved.']} />}
    {can ? <Txt role="meta" tone="soft">A sample camera view.</Txt> : null}{now === 'set' ? <Pills><Pill testID="align-hurts" label="Something hurts" onPress={() => { back(); go('sore'); }} /></Pills> : null}
  </Stand>;
}

const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, foot: { gap: space.s12 }, trail: { flexDirection: 'row', ...at.beadGap }, bead: { flex: 1, ...at.bead, backgroundColor: c.stageDeep }, beadOn: { backgroundColor: c.action }, two: { flexDirection: 'row', gap: space.s12 }, cue: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  looks: { gap: space.s16 }, look: { flexDirection: 'row', alignItems: 'center', gap: space.s8, ...at.logLine }, reps: { flex: 1, flexDirection: 'row', ...at.beadGap }, rep: { ...at.repDot, borderColor: c.soft }, repGood: { backgroundColor: c.action, borderColor: c.action }, repWas: { backgroundColor: c.soft },
}));
