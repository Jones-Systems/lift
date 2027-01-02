// Before anything starts: are they well, are they steady, does anything hurt, and what to have nearby. One question at a time.
import { useRef, useState } from 'react';
import { View } from 'react-native';
import type { Place } from '../../whole/core/care';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Chip, Chips, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { BEFORE, MINUTES, nearby, places, warnings } from '../before';
import { checks, figureOf, leftOut } from '../checks';
import { useCheck } from '../useCheck';
import { Screen, Shot, useHigh } from './parts';
import { at } from './tokens';
import { listed } from './words';

type Step = 'well' | 'steady' | 'hurts' | 'near';
export function Before({ p }: { p: Params }) {
  const k = useCheck(), { s, go, back, home } = useForm(), styles = useStyles(), low = useHigh('low'), tall = useHigh(), [step, setStep] = useState<Step>((p.step as Step) ?? 'well'), past = useRef<Step[]>([]), [hurts, setHurts] = useState<Place[]>(p.where ? [p.where as Place] : k.hurts);
  const to = (next: Step) => { past.current.push(step); setStep(next); }, undoStep = () => { const last = past.current.pop(); if (last) setStep(last); else back(); };
  const high = step === 'steady' || step === 'near' ? tall : low;
  const frame = { testID: 'check-before', step, onBack: undoStep, onStop: () => home(), high, pictures: <Shot id={figureOf(s, 'balance')} phase={0} label="A person standing beside a counter" /> };
  const steady = (yes: boolean) => { if (!yes) k.say('balance', { state: 'skipped' }); else if (k.more.unsteady) k.say('balance', null); k.remember({ unsteady: !yes }); to('hurts'); };
  const gone = checks.filter((c) => !leftOut(s, c.id) && leftOut(s, c.id, hurts)).map((c) => c.name.toLowerCase());
  if (step === 'well') return <Screen {...frame} read title={BEFORE.well} line={`${BEFORE.signs}:`}
    footer={<><Button testID="well-yes" label="I’m well, none of these" onPress={() => to('steady')} /><Button kind="quiet" testID="well-sign" label="I have one of these" onPress={() => { k.patch({ unwell: true }); home(); go('get-help'); }} /><Button kind="plain" testID="well-no" label="I don’t feel well today" onPress={() => { k.patch({ unwell: true }); home(); go('unwell'); }} /></>}>
    <View style={styles.list}>{warnings.map((w) => <View key={w.id} style={styles.line}><View style={styles.dot} /><Txt style={styles.grow}>{w.name}</Txt></View>)}</View></Screen>;
  if (step === 'steady') return <Screen {...frame} title={BEFORE.steady} line="One check is standing on one leg, beside a counter."
    footer={<><Button kind="quiet" testID="steady-yes" label="Yes, I’m steady" onPress={() => steady(true)} /><Button kind="quiet" testID="steady-no" label="Not really" onPress={() => steady(false)} /></>} />;
  if (step === 'hurts') return <Screen {...frame} title={BEFORE.hurts} line={gone.length ? `Then we’ll leave out ${listed(gone)}.` : hurts.length ? 'We’ll keep an eye on it.' : BEFORE.hurtsHelp}
    footer={<Button testID="hurts-next" label={hurts.length ? 'Next' : 'Nothing hurts'} onPress={() => { k.patch({ hurts }); to('near'); }} />}>
    <Chips label={BEFORE.hurts}>{places.map((x) => <Chip key={x.id} role="checkbox" testID={`hurts-${x.id}`} label={x.name} on={hurts.includes(x.id)} onPress={() => setHurts((was) => (was.includes(x.id) ? was.filter((y) => y !== x.id) : [...was, x.id]))} />)}</Chips></Screen>;
  return <Screen {...frame} title="Have these nearby" line={k.more.unsteady ? BEFORE.notSteady : `About ${MINUTES} minutes for all of them. Stop any time, and the rest will wait.`}
    footer={<Button testID="near-next" label="I’m ready" onPress={() => { k.patch({ ready: true, unwell: false, later: false }); go('check-way'); }} />}>
    <View style={styles.list}>{nearby.map((x) => <View key={x} style={styles.line}><View style={[styles.dot, styles.dotOn]} /><Txt role="sectionTitle" style={styles.grow}>{x}</Txt></View>)}</View></Screen>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, list: { gap: space.s12, paddingTop: space.s4 }, line: { flexDirection: 'row', gap: space.s12, alignItems: 'center' }, dot: { ...at.dot, backgroundColor: c.care }, dotOn: { backgroundColor: c.action } }));
