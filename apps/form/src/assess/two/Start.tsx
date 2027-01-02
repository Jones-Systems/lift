// Right after first launch: today's workout is already open, and there are two equal ways to begin it. Then a few short questions, each on its own.
import { useState } from 'react';
import { View } from 'react-native';
import { toGoThrough } from '../../whole/core/care';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Buttons, Chip, Chips, Icon, Note, Tap, Toggle, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { BEFORE, DOORS, nearby, places, warnings } from '../before';
import { checkById, figureOf } from '../checks';
import { firstWorkout, useFlow } from './flow';
import { Ask, Bar, Big, Frame, Pick, Picks } from './parts';
import { k, sizes, soft } from './tokens';

export function Start() {
  const { s, go, home, coach } = useForm(), { start } = useWorkout(), flow = useFlow(), styles = useStyles(), { short, roomy } = useLook(), w = firstWorkout(s);
  const away = () => { flow.patch({ later: true }); home('today'); };
  const check = () => { if (toGoThrough(s)) { coach(true); return; } flow.resume(); }, easy = () => { if (w) { flow.patch({ later: true }); start(w); } };
  if (s.profile.onHold || !w) return <Frame testID="check-start" tone="plain" bar={<Bar close={away} />} foot={<Button label="Go to Today" testID="start-today" onPress={() => home('today')} />}><Ask title="Your plan waits for you" />{s.profile.onHold ? <Note kind="care" icon="shield-check" title="Check with a doctor first">One of your health answers means it is safest to ask before you start.</Note> : <Txt>There is no workout in your plan yet.</Txt>}</Frame>;
  const door = (id: 'check' | 'easy', pic: string, onPress: () => void) => <Tap testID={`door-${id}`} label={`${DOORS[id].name}. ${DOORS[id].sub}`} onPress={onPress} style={styles.door}>{roomy ? null : <Pic id={pic} box={short ? k.doorShort : k.door} plain />}<View style={styles.grow}><Txt role="sectionTitle">{DOORS[id].name}</Txt><Txt role={short ? 'caption' : 'meta'}>{DOORS[id].sub}</Txt></View></Tap>;
  return <Frame testID="check-start" tone="moving" tall bar={<Bar close={away} />} stage={roomy ? undefined : <Big id="check-shoulders" />}>
    <View><Txt role="bodyStrong" tone="action">{`Your first workout${s.profile.name && !roomy ? `, ${s.profile.name}` : ''}`}</Txt><Txt role={short ? 'sectionTitle' : 'pageTitle'} accessibilityRole="header">{DOORS.title}</Txt></View>
    <View style={styles.doors}>{door('check', 'check-ankles-left', check)}{door('easy', w.moves[0].id, easy)}</View>
    <Txt role="meta" tone="soft" style={styles.middle}>{short ? DOORS.same : `The checks are your warm-up and first sets. ${DOORS.same}`}</Txt>
  </Frame>;
}

const ORDER = ['well', 'steady', 'hurts', 'near'] as const;
type Part = (typeof ORDER)[number];
/** Four short questions. No answer is never taken as a yes: each step waits for one, and "not sure" counts as the careful one. */
export function Before({ p }: { p: Params }) {
  const { go, back } = useForm(), flow = useFlow(), styles = useStyles(), { short, roomy } = useLook(), { s } = useForm(), [step, setStep] = useState<Part>(ORDER.find((x) => x === p.step) ?? 'well'), at = ORDER.indexOf(step), on = () => setStep(ORDER[at + 1]), off = at ? () => setStep(ORDER[at - 1]) : back;
  const ill = (to: 'get-help' | 'unwell') => { flow.patch({ unwell: true }); go(to); };
  const begin = () => { flow.patch({ ready: true, unwell: false, later: false }); flow.keep({ at: { id: flow.next?.id ?? 'shoulders', side: 'left', step: 'show' }, spent: 0 }); go(flow.next ? 'check-do' : 'check-carry'); };
  const above = `${roomy || short ? '' : `${BEFORE.title}, `}${at + 1} of ${ORDER.length}`, bar = <Bar close={back} />, person = (id: string, still = false) => (roomy || (short && step !== 'steady') ? undefined : <Big id={id} still={still} start={still} />);
  if (flow.unwell && p.step !== 'well') return <Rested />;
  if (step === 'well') return <Frame testID="check-before" tone="plain" tall bar={bar} stage={person('check-hips-left', true)} foot={short && !roomy ? <Buttons><Button fill kind="quiet" label="No, or not sure" testID="well-no" onPress={() => ill('unwell')} /><Button fill label="Yes, I am" testID="well-yes" onPress={on} /></Buttons> : <><Button label="Yes, I feel well" testID="well-yes" onPress={on} /><Button kind="quiet" label="No, or not sure" testID="well-no" onPress={() => ill('unwell')} /></>}>
    <Ask above={above} title={BEFORE.well} onBack={off} />
    <Txt>{`${BEFORE.signs}:`}</Txt>
    <View style={styles.signs}>{warnings.map((x) => <View key={x.id} style={styles.sign}><View style={styles.dot} /><Txt role="bodyStrong" style={styles.grow}>{x.name}</Txt></View>)}</View>
    <Button kind="stop" small icon="shield-alert" label="I have one of these now" testID="well-help" onPress={() => ill('get-help')} style={styles.start} />
  </Frame>;
  if (step === 'steady') return <Frame testID="check-before" tone="balance" bar={bar} stage={person('check-balance-left')}>
    <Ask above={above} title={BEFORE.steady} onBack={off} />
    <Picks label={BEFORE.steady}><Pick role="button" testID="steady-yes" label="Yes" onPress={() => { flow.keep({ unsteady: false }); on(); }} /><Pick role="button" testID="steady-no" label="No, or not sure" sub={BEFORE.notSteady} onPress={() => { flow.keep({ unsteady: true }); on(); }} /></Picks>
  </Frame>;
  if (step === 'hurts') { const { hurts } = flow; return <Frame testID="check-before" tone="plain" bar={bar} stage={person('check-hips-left', true)} foot={<Button label={hurts.length ? 'Leave those out' : 'Nothing hurts'} testID="hurts-on" onPress={on} />}>
    <Ask above={above} title={BEFORE.hurts} onBack={off}><Txt tone="soft">{BEFORE.hurtsHelp}</Txt></Ask>
    <Chips label={BEFORE.hurts}>{places.map((x) => <Chip key={x.id} role="checkbox" testID={`hurts-${x.id}`} label={x.name} icon={hurts.includes(x.id) ? 'check' : undefined} on={hurts.includes(x.id)} onPress={() => flow.patch({ hurts: hurts.includes(x.id) ? hurts.filter((y) => y !== x.id) : [...hurts, x.id] })} />)}</Chips>
    {hurts.length ? <View accessibilityLiveRegion="polite"><Txt>{flow.mine.length === 7 ? 'Every check still works for you.' : `${flow.mine.length} of 7 checks are left. ${Object.entries(flow.out).filter(([, x]) => x).map(([id]) => checkById[id as 'hips'].name).join(', ')} can wait.`}</Txt></View> : null}
    {hurts.length ? <Button kind="plain" small icon="shield-alert" label="It’s new, severe or getting worse" testID="hurts-help" onPress={() => go('get-help')} style={styles.start} /> : null}
  </Frame>; }
  return <Frame testID="check-before" tone="moving" tall bar={bar} stage={person(figureOf(s, 'pushup'))} foot={<Button icon="play" label={roomy ? 'Start' : 'Start my workout'} testID="near-start" onPress={begin} />}>
    <Ask above={above} title="Have these close by" onBack={off} />
    <View style={styles.signs}>{nearby.map((x) => <View key={x} style={styles.sign}><Icon name="check" tone="action" /><Txt role="button" style={styles.grow}>{x}</Txt></View>)}</View>
    <View style={styles.camera}><Toggle testID="near-camera" title="See yourself as you go" sub="Optional. Your camera works like a mirror. Nothing is saved, and you answer either way." on={flow.camera} onChange={(camera) => flow.patch({ camera })} /></View>
  </Frame>;
}
/** The checks ended because someone felt unwell. Nothing to finish, nothing lost. */
export function Rested() {
  const { go, home } = useForm(), flow = useFlow(), { short, roomy } = useLook();
  return <Frame testID="check-rested" tone="plain" bar={<Bar close={() => home('today')} />} stage={roomy || short ? undefined : <Big id="check-hips-left" still start />} foot={<><Button label="Go to Today" testID="rested-today" onPress={() => home('today')} /><Button kind="quiet" label="When to get help" testID="rested-help" onPress={() => go('get-help')} /></>}>
    <Ask title="That’s it for today" />
    <Txt role="button">Leave it for another day. Your plan starts easy until then.</Txt>
    {flow.doneCount ? <Txt tone="soft">{`What you did is kept: ${flow.mine.filter((c) => flow.said[c.id]).map((c) => c.name.toLowerCase()).join(', ')}.`}</Txt> : null}
    <Button kind="plain" small label="I feel well again" testID="rested-again" onPress={() => { flow.patch({ unwell: false, ready: false }); go('check-before', { step: 'well' }); }} style={{ alignSelf: 'flex-start' }} />
  </Frame>;
}
const useStyles = makeStyles(({ c, short }) => ({
  grow: { flex: 1, minWidth: 0 }, middle: { textAlign: 'center' as const }, doors: { gap: short ? space.s8 : space.s12 }, door: { ...sizes.door, ...(short ? sizes.doorShort : null), flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: space.s12, paddingRight: space.s16, paddingVertical: short ? space.s8 : space.s12, backgroundColor: soft.door },
  signs: { gap: space.s8 }, sign: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' }, dot: { ...sizes.dot, backgroundColor: c.stop }, start: { alignSelf: 'flex-start' as const }, camera: { marginHorizontal: -space.s16, borderTopWidth: size.line, borderTopColor: c.line },
}));
