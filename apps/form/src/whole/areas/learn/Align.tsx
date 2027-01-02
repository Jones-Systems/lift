// How a movement lines up, in reps someone can count, next to their own earlier checks and nobody else's.
// The camera starts only when they ask for it. This prototype has no camera: it shows the library's person and sample counts.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { answerFor, fits, helpFor, mayChoose, whyNot } from '../../core/care';
import { sayDay, shortDate, TODAY } from '../../core/dates';
import { nameOf, todays } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Empty, Icon, IconButton, Note, Page, Row, Rows, Section, Stack, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Person, Pic } from '../../person';
import { Frame, useCamera } from './Clip';
import { Beside } from './Beside';
import { Cover } from './Cover';
import { checksOf, useLearn, watches, type Check } from './data';
import { doneMovements } from './numbers';
import { sizes } from './tokens';

const REPS = 10;
/** One dot for each rep, filled when it lined up. */
function Reps({ label, good, of, now }: { label: string; good: number; of: number; now?: boolean }) {
  const styles = useStyles(), { roomy } = useLook();
  return <View accessible accessibilityLabel={`${label}, ${good} of ${of} reps lined up`} style={styles.repRow}><Txt role="meta" tone={now ? 'ink' : 'soft'} style={roomy ? undefined : styles.repDate}>{label}</Txt>{roomy ? null : <View style={styles.reps}>{Array.from({ length: of }, (_, i) => <View key={i} style={[styles.rep, i < good && (now ? styles.repGood : styles.repWas)]} />)}</View>}<Txt role={now ? 'bodyStrong' : 'meta'} tone={now ? 'ink' : 'soft'} digits>{`${good} of ${of}`}</Txt></View>;
}
function Looks({ id, checks }: { id: string; checks: readonly Check[] }) {
  const styles = useStyles(), [now, ...before] = checks, name = (c: Check) => (c.date === TODAY ? 'Today' : shortDate(c.date));
  return <Rows>{watches(id).map((words, i) => <View key={words} style={styles.look}><Txt role="bodyStrong">{words}</Txt><Stack gap="s4"><Reps now label={name(now)} good={now.good[i]} of={now.reps} />{before.slice(0, 2).map((c) => <Reps key={c.id} label={name(c)} good={c.good[i]} of={c.reps} />)}</Stack></View>)}</Rows>;
}
/** What changed most since the first check, in one sentence. */
function changed(id: string, checks: readonly Check[]): { title: string; words: string } {
  const now = checks[0], first = checks.at(-1)!, names = watches(id), up = names.map((_, i) => now.good[i] - first.good[i]), i = up.indexOf(Math.max(...up)), low = now.good.indexOf(Math.min(...now.good)), watch = now.good[low] < now.reps ? `One to watch: ${names[low][0].toLowerCase()}${names[low].slice(1)}.` : '';
  if (checks.length < 2) return { title: 'Your first check', words: `${watch} Check again in a few weeks to see what changes.`.trim() };
  return up[i] > 0 ? { title: `${names[i]} more often now`, words: `${now.good[i]} of ${now.reps} reps, up from ${first.good[i]} on ${shortDate(first.date)}.${watch && low !== i ? ` ${watch}` : ''}` } : { title: 'About the same as before', words: watch || 'Every rep lined up.' };
}

export function Alignment({ p }: { p: Params }) { return p.id ? <One id={p.id} /> : <All />; }
function All() {
  const { s, go } = useForm(), [k] = useLearn(), seen = [...new Set([...k.checks].sort((a, b) => b.date.localeCompare(a.date)).map((c) => c.move))], { stars, rest } = doneMovements(s), more = [...new Set([...stars, ...(todays(s)?.moves.map((m) => m.id) ?? []), ...rest])].filter((id) => !seen.includes(id) && fits(s, id)).slice(0, 4);
  return <Page testID="alignment" title="Alignment"><Txt tone="soft">Do ten reps in front of your phone and see which ones lined up. You are only ever compared with your own earlier checks.</Txt>
    {seen.length ? <Section title="Checked so far"><Rows>{seen.map((id) => { const list = checksOf(k, id), x = changed(id, list); return <Row key={id} testID={`aligned-${id}`} left={<Pic id={id} />} title={nameOf(id)} sub={`${list.length > 1 ? `${x.title}. ` : ''}${sayDay(list[0].date)}`} onPress={() => go('alignment', { id })} />; })}</Rows></Section> : null}
    {more.length ? <Section title={seen.length ? 'Check another' : 'Choose one to check'}><Rows>{more.map((id) => <Row key={id} testID={`align-${id}`} left={<Pic id={id} />} title={nameOf(id)} sub={helpFor(s, id) ?? undefined} onPress={() => go('alignment', { id })} />)}</Rows></Section> : null}</Page>;
}
function One({ id }: { id: string }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), [k, keep] = useLearn(), checks = checksOf(k, id), ok = mayChoose(s, id), said = checks.length ? changed(id, checks) : null;
  return <Page testID="alignment" title={nameOf(id)} kicker="Alignment">
    <View style={styles.person}><Person id={id} /></View>
    {said ? <View style={styles.said}><Txt role="sectionTitle">{said.title}</Txt><Txt tone="soft">{said.words}</Txt></View> : <View style={styles.said}><Txt role="sectionTitle">Not checked yet</Txt><Txt tone="soft">The camera counts the reps where each of these holds.</Txt></View>}
    {ok ? <Stack gap="s8"><Beside said={answerFor(s, id)} /><Button icon="camera" testID="align-start" label={checks.length ? 'Check again' : 'Check it'} onPress={() => go('align-check', { id })} /><Txt role="meta" tone="soft" style={styles.center}>Nothing records until you start. Video stays on your phone.</Txt></Stack> : <Note kind="care" icon="shield-check" title="Leave this one for now">{s.profile.onHold ? 'Check with a doctor first.' : `${whyNot(s, id)}. Your checks are kept.`}</Note>}
    {checks.length ? <Section title="Reps that lined up"><Looks id={id} checks={checks} />{roomy ? null : <Txt role="meta" tone="soft">Each dot is one rep.</Txt>}</Section> : <Rows>{watches(id).map((x) => <Row key={x} icon="eye" title={x} />)}</Rows>}
    {checks.length ? <Section title="Your checks"><Rows>{checks.map((c) => <Row key={c.id} title={sayDay(c.date)} right={<IconButton bare icon="trash-2" tone="soft" label={`Delete the check from ${sayDay(c.date)}`} onPress={() => keep({ checks: k.checks.filter((y) => y !== c) }, 'Check deleted.')} />} />)}</Rows></Section> : null}
    <Rows><Row icon="person-standing" title="How to do it" sub="Steps and cues" onPress={() => go('movement', { id })} /></Rows>
  </Page>;
}

/** Set the phone down, do ten reps, see what lined up, and choose whether to keep it. */
export function AlignCheck({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), [k, keep] = useLearn(), [can, allow] = useCamera(), [state, setState] = useState<'set' | 'on' | 'done'>('set'), [n, setN] = useState(0), id = p.id ?? 'goblet-squat', old = checksOf(k, id), names = watches(id);
  useEffect(() => { if (state !== 'on') return undefined; const timer = setInterval(() => setN((x) => Math.min(REPS, x + 1)), 900); return () => clearInterval(timer); }, [state]);
  useEffect(() => { if (state === 'on' && n >= REPS) { const timer = setTimeout(() => setState('done'), 500); return () => clearTimeout(timer); } return undefined; }, [n, state]);
  if (!mayChoose(s, id)) return <Cover testID="align-check" tall><Empty title="Leave this one for now" action="Close" onAction={back}>{s.profile.onHold ? 'Check with a doctor first.' : `${whyNot(s, id)}. It can wait.`}</Empty></Cover>;
  const made: Check = { id: `c-new-${k.checks.length + 1}`, move: id, date: TODAY, reps: n, good: names.map((_, i) => Math.min(n, Math.round(((old[0]?.good[i] ?? 7 + (i % 2)) + (i === 1 ? 1 : 0)) * (n / REPS)))) };
  if (state === 'done') return <Cover testID="align-check" tall footer={n ? <><Button testID="align-keep" label="Keep this check" onPress={() => { back(); keep({ checks: [made, ...k.checks.filter((c) => !(c.move === id && c.date === TODAY))] }, `${nameOf(id)} is checked.`); }} /><Button small kind="plain" label="Don't keep it" onPress={back} /></> : <Button label="Try again" onPress={() => setState('set')} />}>
    {n ? <><View style={styles.said}><Txt role="pageTitle" accessibilityRole="header">{changed(id, [made, ...old.filter((c) => c.date !== TODAY)]).title}</Txt><Txt tone="soft">{changed(id, [made, ...old.filter((c) => c.date !== TODAY)]).words}</Txt></View><Looks id={id} checks={[made, ...old.filter((c) => c.date !== TODAY)]} /><Txt role="meta" tone="soft">Sample counts. This shows how reps looked, not whether anything is wrong.</Txt></> : <Empty title="No reps seen">Step back until all of you is in view, then start again.</Empty>}</Cover>;
  return <Cover film testID="align-check" id={id} over={<>{can ? <Frame /> : null}{state === 'on' ? <View accessibilityLiveRegion="polite" style={styles.count}><Txt role="sectionTitle" digits>{`${n} of ${REPS}`}</Txt></View> : null}</>}
    footer={!can ? <Button testID="camera-allow" icon="camera" label="Turn on the camera" onPress={allow} /> : state === 'set' ? <Button testID="align-go" label="Start" onPress={() => { setN(0); setState('on'); }} /> : <Button testID="align-stop" kind="quiet" label="Stop here" onPress={() => setState('done')} />}>
    <View style={styles.said}><Txt role="sectionTitle" accessibilityRole="header">{state === 'on' ? 'Ten easy reps' : nameOf(id)}</Txt>{can ? <View style={styles.seen}><Icon name="check" tone="action" box={size.iconSmall} /><Txt tone="action" role="bodyStrong">We can see all of you</Txt></View> : null}</View>
    <Beside said={answerFor(s, id)} />
    {state === 'on' ? <Txt tone="soft">Go at your own pace. Stop any time.</Txt> : <Stack gap="s8"><Txt>Stand your phone against something, at about hip height.</Txt><Txt>Step back until your head and feet are in view.</Txt><Txt>Use a light weight or none. Video stays on your phone and is not saved.</Txt></Stack>}
    {can ? <Txt role="meta" tone="soft">Sample camera view.</Txt> : null}
    {state === 'set' ? <Button small kind="plain" label="Something hurts" onPress={() => { back(); go('sore'); }} style={styles.flush} /> : null}
  </Cover>;
}
const useStyles = makeStyles(({ c, short, roomy, narrow }) => ({
  person: { ...(short || roomy ? sizes.practice : sizes.view), borderRadius: size.radius, backgroundColor: c.stage, overflow: 'hidden' }, said: { gap: space.s4, marginBottom: -space.s8 }, center: { textAlign: 'center' as const }, look: { padding: space.s16, gap: space.s8 }, flush: { alignSelf: 'flex-start', paddingHorizontal: 0 }, seen: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  repRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s8 }, repDate: { ...(narrow ? sizes.repDateSmall : sizes.repDate) }, reps: { flex: 1, flexDirection: 'row', ...(narrow ? sizes.repRowSmall : sizes.repRow) }, rep: { ...(narrow ? sizes.repSmall : sizes.rep), borderWidth: size.line, borderColor: c.stageDeep }, repGood: { backgroundColor: c.action, borderColor: c.action }, repWas: { backgroundColor: c.stageDeep, borderColor: c.stageDeep },
  count: { position: 'absolute', top: space.s8, alignSelf: 'center', backgroundColor: c.panel, borderRadius: size.radius, paddingHorizontal: space.s16, paddingVertical: space.s8 },
}));
