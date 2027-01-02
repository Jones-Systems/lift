// Body lengths with the camera: optional, after everything else, ranges only, and sometimes nothing at all. It changes nothing in the plan.
import { useState } from 'react';
import { View } from 'react-native';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { scanSample } from '../results';
import { Ask, Bar, Big, Frame, Mirror } from './parts';

export function Scan({ p }: { p: Params }) {
  const { back } = useForm(), { short, roomy } = useLook(), styles = useStyles(), [step, setStep] = useState(p.step === 'result' || p.step === 'none' ? p.step : 'start'), bar = <Bar close={back} />, small = short && roomy;
  if (step === 'none') return <Frame testID="check-scan" tone="plain" bar={bar} stage={small ? undefined : <Big id="check-shoulders" still start />} foot={<><Button label="Skip it" testID="scan-skip" onPress={back} /><Button kind="quiet" label="Try once more" testID="scan-again" onPress={() => setStep('result')} /></>}>
    <Ask title="No lengths this time" /><Txt role="button">We couldn’t see you clearly from head to toe.</Txt><Txt tone="soft">Nothing is missing from your plan.</Txt></Frame>;
  if (step === 'result') return <Frame testID="check-scan" tone="plain" bar={bar} stage={small ? undefined : <Mirror id="check-shoulders" />} foot={<Button label="Done" testID="scan-done" onPress={back} />}>
    <Ask title="Two lengths, as ranges" /><Txt tone="soft">These are samples. A camera can’t give an exact number.</Txt>
    <View style={styles.tall}>{Object.values(scanSample).map((x) => <View key={x.name} accessible accessibilityLabel={`${x.name}, ${x.from} to ${x.to}`} ><Txt role="bodyStrong">{x.name}</Txt><Txt role="sectionTitle" digits>{`${x.from} to ${x.to}`}</Txt></View>)}</View>
    <Txt>Your plan stays the same.</Txt></Frame>;
  return <Frame testID="check-scan" tone="plain" bar={bar} stage={small ? undefined : <Big id="check-shoulders" />} foot={<><Button icon="camera" label="Show a sample" testID="scan-start" onPress={() => setStep('result')} /></>} second={<Button kind="plain" label="Not now" testID="scan-skip" onPress={back} />}>
    <Ask title="Body lengths, if you’re curious" />
    {['Your arm span and your leg length, each as a range.', 'It changes nothing in your plan.', 'Sometimes it can’t tell. That’s fine.'].map((x) => <View key={x} style={styles.line}><Icon name="check" tone="action" /><Txt style={styles.grow}>{x}</Txt></View>)}</Frame>;
}
const useStyles = makeStyles(() => ({ grow: { flex: 1, minWidth: 0 }, tall: { gap: space.s8 }, line: { flexDirection: 'row', gap: space.s12 } }));
