// Three short questions, one at a time, before anything starts. What isn't answered counts as the safer answer.
import { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import type { Place } from '../../whole/core/care';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Chip, Chips, Note, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { BEFORE, nearby, places, warnings } from '../before';
import { Choice, Choices, Sky, Top } from './parts';
import { Standing, useTurn } from './Standing';
import { k } from './tokens';
import { useMap } from './useMap';

const steps = ['well', 'steady', 'hurts'] as const;
type Ask = (typeof steps)[number];
export function Before({ p }: { p: Params }) {
  const { go, back } = useForm(), map = useMap(), styles = useStyles(), { bottom } = useSpot(), [step, setStep] = useState<Ask>((p.step as Ask) ?? 'well'), [hurts, setHurts] = useState<Place[]>(map.hurts), at = steps.indexOf(step), { width } = useWindowDimensions(), [room, setRoom] = useState(0), hand = useTurn(k.front - 20);
  const stop = (where: 'get-help' | 'unwell') => { map.patch({ unwell: true }); back(); go('check-map'); go(where); }, done = (list: Place[]) => { map.patch({ ready: true, unwell: false, hurts: list }); back(); go('check-map'); };
  const steady = (yes: boolean) => { map.remember({ steady: yes }); setStep('hurts'); };
  return <Sky testID="check-before"><Top coach={false} onBack={at ? () => setStep(steps[at - 1]) : back} onClose={back} />
    <ScrollView key={step} contentContainerStyle={[styles.body, { paddingBottom: bottom }]}><Arrive side={20} rise={0} style={styles.page}>
      {step === 'well' ? <>
        <Txt role="pageTitle" accessibilityRole="header">{BEFORE.well}</Txt>
        <View style={styles.signs}><Txt role="bodyStrong">{BEFORE.signs}</Txt>{warnings.map((w) => <Choice light key={w.id} testID={`sign-${w.id}`} label={w.name} onPress={() => stop('get-help')} />)}</View>
        <View style={styles.end}><Button testID="well-yes" label="I’m well, none of these" onPress={() => setStep('steady')} /><Button testID="well-no" kind="quiet" style={styles.white} label="Not today" onPress={() => stop('unwell')} /></View>
      </> : step === 'steady' ? <>
        <Txt role="pageTitle" accessibilityRole="header">{BEFORE.steady}</Txt>
        <Choices label={BEFORE.steady}><Choice light testID="steady-yes" label="Yes" onPress={() => steady(true)} /><Choice light testID="steady-no" label="No, or not sure" sub={BEFORE.notSteady} onPress={() => steady(false)} /></Choices>
        <View style={styles.person} onLayout={(e) => setRoom(Math.round(e.nativeEvent.layout.height))}>{room > k.personLeast ? <Standing w={width} h={room} hand={hand} marks={[]} words={false} /> : null}</View>
      </> : <>
        <View style={styles.top}><Txt role="pageTitle" accessibilityRole="header">{BEFORE.hurts}</Txt><Txt tone="soft">{BEFORE.hurtsHelp}</Txt></View>
        <Chips label={BEFORE.hurts}>{places.map((x) => <Chip key={x.id} role="checkbox" testID={`hurts-${x.id}`} label={x.name} on={hurts.includes(x.id)} onPress={() => setHurts(hurts.includes(x.id) ? hurts.filter((y) => y !== x.id) : [...hurts, x.id])} />)}</Chips>
        {map.more.steady === false ? <Note icon="shield-check">{BEFORE.notSteady}</Note> : null}
        <View style={styles.end}><Txt tone="soft">{`Have these near you: ${nearby.map((x) => x.toLowerCase()).join(', ')}.`}</Txt><Button testID="before-go" label={hurts.length ? 'Leave those alone' : 'Nothing hurts'} onPress={() => done(hurts)} /></View>
      </>}
    </Arrive></ScrollView></Sky>;
}
const useStyles = makeStyles(({ c }) => ({ body: { flexGrow: 1, paddingHorizontal: space.s24, paddingTop: space.s8 }, page: { flexGrow: 1, gap: space.s24 }, person: { flex: 1, marginHorizontal: -space.s24 }, signs: { gap: space.s8 }, top: { gap: space.s8 }, end: { marginTop: 'auto', gap: space.s12 }, white: { backgroundColor: c.panel } }));
