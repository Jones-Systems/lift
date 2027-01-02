// Right after first launch: today's workout is already open, and there are two equal ways to begin it. Then a few short questions, each on its own.
import { useState } from 'react';
import { View } from 'react-native';
import { toGoThrough } from '../../whole/core/care';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Chip, Chips, Tap, Toggle, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { BEFORE, DOORS, places, STEADY, warnings } from '../before';
import { firstWorkout, useFlow } from './flow';
import { Ask, Bar, Big, Frame, Pick, Picks } from './parts';
import { k, sizes, soft } from './tokens';

/** This version asks only two, and they are sets anyway. */
const sub = { check: 'Two short checks, about 3 minutes. They count as your first sets.', easy: DOORS.easy.sub } as const;

export function Start() {
  const { s, go, home, coach } = useForm(), { start } = useWorkout(), flow = useFlow(), styles = useStyles(), { short, roomy } = useLook(), w = firstWorkout(s);
  const away = () => { flow.patch({ later: true }); home('today'); };
  const check = () => { if (toGoThrough(s)) { coach(true); return; } flow.resume(); }, easy = () => { if (w) { flow.patch({ later: true }); start(w); } };
  if (!w) return <Frame testID="check-start" tone="plain" bar={<Bar close={away} />} head={<Ask title="Your plan waits for you" />} foot={<Button label="Go to Today" testID="start-today" onPress={() => home('today')} />}><Txt>There is no workout in your plan yet.</Txt></Frame>;
  const door = (id: 'check' | 'easy', pic: string, onPress: () => void) => <Tap testID={`door-${id}`} label={`${DOORS[id].name}. ${sub[id]}`} onPress={onPress} style={[styles.door, { backgroundColor: id === 'check' ? soft.door : soft.easy }]}>{roomy ? null : <Pic id={pic} box={short ? k.doorShort : k.door} plain />}<View style={styles.grow}><Txt role="sectionTitle">{DOORS[id].name}</Txt><Txt role={short ? 'caption' : 'meta'}>{sub[id]}</Txt></View></Tap>;
  return <Frame testID="check-start" tone="strength" tall bar={<Bar close={away} />} stage={roomy ? undefined : <Big id="check-pushup" />}>
    <View><Txt role="bodyStrong" tone="action">{`Your first workout${s.profile.name && !roomy ? `, ${s.profile.name}` : ''}`}</Txt><Txt role={short ? 'sectionTitle' : 'pageTitle'} accessibilityRole="header">{DOORS.title}</Txt></View>
    <View style={styles.doors}>{door('check', 'sit-to-stand', check)}{door('easy', (w.moves.find((m) => m.id !== 'sit-to-stand') ?? w.moves[0]).id, easy)}</View>
    <Txt role="meta" tone="soft" style={styles.middle}>{DOORS.same}</Txt>
  </Frame>;
}

const ORDER = ['well', 'steady', 'hurts', 'near'] as const;
type Part = (typeof ORDER)[number];
/** Four short questions. No answer is never taken as a yes: each step waits for one, and "not sure" counts as the careful one. */
export function Before({ p }: { p: Params }) {
  const { go, back } = useForm(), flow = useFlow(), styles = useStyles(), { short, roomy } = useLook(), [step, setStep] = useState<Part>(ORDER.find((x) => x === p.step) ?? 'well'), at = ORDER.indexOf(step), on = () => setStep(ORDER[at + 1]), off = at ? () => setStep(ORDER[at - 1]) : back;
  const begin = () => { flow.patch({ ready: true, unwell: false, later: false }); flow.keep({ at: flow.next ? { id: flow.next.id, side: 'left', step: 'show' } : null, spent: 0 }); go(flow.next ? 'check-do' : 'check-carry'); };
  const above = `${roomy || short ? '' : `${BEFORE.title}, `}${at + 1} of ${ORDER.length}`, bar = <Bar close={back} />, rest = () => { flow.patch({ unwell: true }); go('unwell'); }, sign = () => { flow.warned(); go('get-help'); };
  if (flow.unwell && p.step !== 'well') return <Rested />;
  // Where the list doesn't fit, the answers come after it, so nobody says "none of these" before reading them all.
  const answers = <><Button label="Yes, and none of these" testID="well-yes" onPress={on} /><Button kind="quiet" label="No, or not sure" testID="well-no" onPress={rest} /></>, below = short || roomy;
  if (step === 'well') return <Frame testID="check-before" tone="plan" bar={bar} head={<Ask above={above} title={BEFORE.well} onBack={off} />} foot={below ? undefined : answers}>
    <Txt role={short ? 'body' : 'button'}>{`${BEFORE.signs}:`}</Txt>
    <View style={styles.signs}>{warnings.map((x) => <View key={x.id} style={styles.sign}><View style={styles.dot} /><Txt role="bodyStrong" style={styles.grow}>{x.name}</Txt></View>)}</View>
    <Button kind="stop" small icon="shield-alert" label="I’ve had one of these" testID="well-help" onPress={sign} style={styles.start} />{below ? answers : null}
  </Frame>;
  if (step === 'steady') return <Frame testID="check-before" tone="balance" bar={bar} stage={short || roomy ? undefined : <Big id="check-balance-left" />}>
    <Ask above={above} title={BEFORE.steady} onBack={off} />
    <Picks label={BEFORE.steady}>{STEADY.map((x) => <Pick key={x.id} role="button" open={x.id === 'unsure'} testID={`steady-${x.id}`} label={x.name} onPress={() => { flow.patch({ fell: x.id }); on(); }} />)}</Picks>
  </Frame>;
  if (step === 'hurts') { const { hurts, mine } = flow; return <Frame testID="check-before" tone="room" bar={bar} head={<Ask above={above} title={BEFORE.hurts} onBack={off}><Txt>{BEFORE.hurtsHelp}</Txt></Ask>} foot={<Button label={hurts.length ? 'Leave those out' : 'Nothing hurts'} testID="hurts-on" onPress={on} />}>
    <Chips label={BEFORE.hurts}>{places.map((x) => <Chip key={x.id} role="checkbox" testID={`hurts-${x.id}`} label={x.name} icon={hurts.includes(x.id) ? 'check' : undefined} on={hurts.includes(x.id)} onPress={() => flow.patch({ hurts: hurts.includes(x.id) ? hurts.filter((y) => y !== x.id) : [...hurts, x.id] })} />)}</Chips>
    {hurts.length ? <View accessibilityLiveRegion="polite"><Txt role="bodyStrong">{mine.length === 2 ? 'Both checks still work for you.' : mine.length ? `${mine[0].name} still works for you. The other one can wait.` : 'Both checks can wait. You go straight to your sets.'}</Txt></View> : null}
    {hurts.length ? <Button kind="plain" small icon="shield-alert" label="It’s new, severe or getting worse" testID="hurts-help" onPress={() => go('get-help')} style={styles.start} /> : null}
  </Frame>; }
  return <Frame testID="check-before" tone="strength" bar={bar} head={<Ask above={above} title="Have these close by" onBack={off} />} foot={<Button icon="play" label={roomy ? 'Start' : 'Start my workout'} testID="near-start" onPress={begin} />}>
    <View style={[styles.things, roomy && styles.column]}>{NEAR.map((x) => <View key={x.name} style={roomy ? undefined : styles.thing}>{roomy || short ? null : <View style={styles.thingPic}><Pic id={x.pic} box={sizes.thingPic} plain /></View>}<Txt role="bodyStrong" style={styles.thingName}>{x.name}</Txt></View>)}</View>
    {flow.fell === 'no' ? null : <Txt>Keep the counter within reach the whole time.</Txt>}
    <View style={styles.camera}><Toggle testID="near-camera" title="See yourself as you go" sub={short || roomy ? 'Optional. You answer either way.' : 'Optional, like a mirror. It can count one thing: getting up from the chair. Nothing is saved.'} on={flow.camera} onChange={(camera) => flow.patch({ camera })} /></View>
  </Frame>;
}
const NEAR = [{ name: 'A sturdy chair', pic: 'sit-to-stand' }, { name: 'A kitchen counter', pic: 'check-pushup' }] as const;
/** The checks ended because someone didn't feel well. Nothing to finish, nothing lost. */
export function Rested() {
  const { go, home } = useForm(), flow = useFlow();
  return <Frame testID="check-rested" tone="done" bar={<Bar close={() => home('today')} />} head={<Txt role="pageTitle" accessibilityRole="header">That’s it for today</Txt>} foot={<><Button label="Go to Today" testID="rested-today" onPress={() => home('today')} /><Button kind="quiet" label="When to get help" testID="rested-help" onPress={() => go('get-help')} /></>}>
    <Txt role="button">{BEFORE.notWell}</Txt>
    {flow.doneCount ? <Txt>{`What you did is kept: ${flow.mine.filter((c) => flow.said[c.id]).map((c) => c.name.toLowerCase()).join(', ')}.`}</Txt> : null}
    <Button kind="plain" small label="I feel well again" testID="rested-again" onPress={() => { flow.patch({ unwell: false, ready: false }); go('check-before', { step: 'well' }); }} style={styles2.start} />
  </Frame>;
}
/** After a warning sign, or a health answer that means asking first. No exercise and no easier one, here or anywhere in this version. */
export function Held() {
  const { go, home } = useForm();
  return <Frame testID="check-held" tone="done" bar={<Bar close={() => home('today')} />} head={<Txt role="pageTitle" accessibilityRole="header">Your workouts wait for now</Txt>} foot={<><Button label="When to get help" testID="held-help" onPress={() => go('get-help')} /><Button kind="quiet" label="Go to Today" testID="held-today" onPress={() => home('today')} /></>}>
    <Txt role="button">Talk with a doctor or nurse before you exercise again.</Txt><Txt>Your plan is kept for when they say it’s fine.</Txt>
  </Frame>;
}
const styles2 = { start: { alignSelf: 'flex-start' as const } };
const useStyles = makeStyles(({ c, short }) => ({
  grow: { flex: 1, minWidth: 0 }, middle: { textAlign: 'center' as const }, doors: { gap: short ? space.s8 : space.s12 }, door: { ...sizes.door, ...(short ? sizes.doorShort : null), flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: space.s12, paddingRight: space.s16, paddingVertical: short ? space.s8 : space.s12 }, things: { flexDirection: 'row', justifyContent: 'space-between' }, column: { flexDirection: 'column', gap: space.s8 }, thing: { ...sizes.thing, backgroundColor: soft.door, alignItems: 'center', paddingVertical: space.s12 }, thingPic: { alignItems: 'center' }, thingName: { textAlign: 'center' as const },
  signs: { gap: space.s8 }, sign: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' }, dot: { ...sizes.dot, backgroundColor: c.stop }, start: { alignSelf: 'flex-start' as const }, camera: { marginHorizontal: -space.s16, borderTopWidth: size.line, borderTopColor: c.line },
}));
