// Before anything starts: are they well, have they been steady, does anything hurt, and what to have nearby. One question at a time.
import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import type { Place } from '../../whole/core/care';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { BEFORE, MINUTES, nearby, STEADY, warnings } from '../before';
import { checks, figureOf, leftOut } from '../checks';
import { field } from '../tokens';
import { useCheck } from '../useCheck';
import { Ask, Spots } from './Ask';
import { stood } from './moves';
import { Bar, Shot } from './parts';
import { at } from './tokens';
import { listed } from './words';

type Step = 'well' | 'steady' | 'hurts' | 'near';
export function Before({ p }: { p: Params }) {
  const k = useCheck(), { s, go, back, home } = useForm(), styles = useStyles(), spot = useSpot(), [step, setStep] = useState<Step>((p.step as Step) ?? 'well'), past = useRef<Step[]>([]), [hurts, setHurts] = useState<Place[]>(p.where ? [p.where as Place] : k.hurts);
  const to = (next: Step) => { past.current.push(step); setStep(next); }, undoStep = () => { const last = past.current.pop(); if (last) setStep(last); else back(); };
  const frame = { testID: 'check-before', onBack: undoStep, onStop: () => home() };
  const gone = checks.filter((c) => !leftOut(s, c.id) && !(c.id === 'balance' && k.fell !== 'no') && leftOut(s, c.id, hurts)).map((c) => c.name.toLowerCase());
  if (step === 'well') return <View testID="check-before" style={styles.page}><ScrollView testID="check-before-scroll" contentContainerStyle={styles.scroll}>
    <Arrive style={styles.fill}><View style={[styles.signs, { paddingTop: spot.top + size.target + space.s12 }]}><Txt role="display" accessibilityRole="header">{BEFORE.well}</Txt><Txt>{`${BEFORE.signs}:`}</Txt>
      <View style={styles.list}>{warnings.map((w) => <View key={w.id} style={styles.line}><View style={styles.dot} /><Txt role="sectionTitle" style={styles.grow}>{w.name}</Txt></View>)}</View></View>
      <View style={[styles.foot, { paddingBottom: spot.bottom }]}><Button testID="well-yes" label="I’m well, none of these" onPress={() => to('steady')} /><Button kind="quiet" testID="well-sign" label="I’ve had one of these" onPress={() => { k.warned(); home(); go('get-help'); }} /><Button kind="plain" testID="well-no" label="I don’t feel well today" onPress={() => { k.patch({ unwell: true }); home(); go('unwell'); }} /></View></Arrive>
  </ScrollView><Bar onBack={undoStep} onStop={() => home()} /></View>;
  // Only a clear no keeps standing on one leg in.
  if (step === 'steady') return <Ask {...frame} step="steady" tone="steady" title={BEFORE.steady} person={stood('aside')} across
    replies={STEADY.map((x) => ({ testID: `steady-${x.id}`, label: x.name, look: x.id === 'unsure' ? 'unsure' as const : undefined, onPress: () => { k.patch({ fell: x.id }); to('hurts'); } }))} />;
  if (step === 'hurts') return <Spots {...frame} name="hurts" many title={BEFORE.hurts} line={gone.length ? `Then we’ll leave these out: ${listed(gone)}.` : hurts.length ? 'We’ll keep an eye on it.' : BEFORE.hurtsHelp} on={hurts} onPick={(id) => setHurts((was) => (was.includes(id) ? was.filter((y) => y !== id) : [...was, id]))}
    next={<Button testID="hurts-next" label={hurts.length ? 'Next' : 'Nothing hurts'} onPress={() => { k.patch({ hurts }); to('near'); }} />} />;
  const near = [{ tone: 'move', id: 'check-shoulders', phase: 0.5 }, { tone: 'steady', id: figureOf(s, 'hips', 'right'), phase: 0 }, { tone: 'strong', id: figureOf(s, 'chair'), phase: 0 }] as const;
  return <View testID="check-before" style={styles.page}><ScrollView testID="check-before-scroll" contentContainerStyle={styles.scroll}>
    <View style={[styles.head, { paddingTop: spot.top + size.target + space.s12 }]}><Txt role="display" accessibilityRole="header">Have these nearby</Txt><Txt>{k.fell === 'no' ? `About ${MINUTES} minutes for all of them. Stop any time, and the rest will wait.` : BEFORE.notSteady.replace('Then we', 'We')}</Txt></View>
    {near.map((x, i) => <View key={x.id} style={[styles.band, { backgroundColor: field[x.tone] }]}><Txt role="sectionTitle" style={styles.grow}>{nearby[i]}</Txt><View style={styles.bandPic}><Shot bare id={x.id} phase={x.phase} label="" /></View></View>)}
  </ScrollView><View style={[styles.foot, { paddingBottom: spot.bottom }]}><Button testID="near-next" label="I’m ready" onPress={() => { k.patch({ ready: true, unwell: false, later: false }); go('check-way'); }} /></View><Bar onBack={undoStep} onStop={() => home()} /></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  page: { flex: 1, backgroundColor: c.panel }, fill: { flexGrow: 1 }, grow: { flex: 1, minWidth: 0 }, scroll: { flexGrow: 1 }, head: { paddingHorizontal: size.gutter, gap: space.s8, paddingBottom: space.s16 },
  signs: { flexGrow: 1, backgroundColor: c.careSoft, paddingHorizontal: size.gutter, paddingBottom: space.s24, gap: space.s12, ...at.signs }, list: { gap: space.s16, paddingTop: space.s8 }, line: { flexDirection: 'row', gap: space.s12, alignItems: 'center' }, dot: { ...at.dot, backgroundColor: c.care },
  band: { flexDirection: 'row', alignItems: 'center', paddingLeft: size.gutter, flexGrow: 1, overflow: 'hidden', ...at.band }, bandPic: roomy ? at.bandPicRoomy : at.bandPic, foot: { paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s8 },
}));
