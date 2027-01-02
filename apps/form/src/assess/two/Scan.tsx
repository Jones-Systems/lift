// Body lengths with the camera: optional, after everything else, ranges only, and sometimes nothing at all. Height comes first. It changes nothing in the plan.
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { SCAN, scanSample } from '../results';
import { Ask, Bar, Frame, Pick } from './parts';
import { sizes } from './tokens';

const STEPS = ['start', 'height', 'wall', 'result', 'none'] as const;
export function Scan({ p }: { p: Params }) {
  const { back } = useForm(), { short, roomy } = useLook(), styles = useStyles(), [step, setStep] = useState<(typeof STEPS)[number]>(STEPS.find((x) => x === p.step) ?? 'start'), bar = <Bar close={back} />, photo = <Button icon="camera" label="Show a sample" testID="scan-start" onPress={() => setStep('result')} />;
  if (step === 'none') return <Frame testID="check-scan" tone="room" bar={bar} head={<Ask title="Couldn’t tell this time" />} foot={<><Button label="Skip it" testID="scan-skip" onPress={back} /><Button kind="quiet" label="Try once more" testID="scan-again" onPress={() => setStep('result')} /></>}>
    <Txt role="button">We couldn’t see you clearly from head to toe. That happens often.</Txt><Txt>Nothing is missing from your plan.</Txt></Frame>;
  if (step === 'height') return <Frame testID="check-scan" tone="room" bar={bar} head={<Ask title="First, your height" onBack={() => setStep('start')} />} foot={photo}>
    <Txt role="button">{SCAN.before}</Txt><Pick role="button" icon="ruler" testID="scan-wall" label="Mark your arms on a wall too" sub="Optional. It can make the range closer." onPress={() => setStep('wall')} /></Frame>;
  if (step === 'wall') return <Frame testID="check-scan" tone="room" bar={bar} head={<Ask title="Mark how far your arms reach" onBack={() => setStep('height')} />} foot={photo}>
    {['Stand with your back to a wall and your arms straight out to the sides.', 'Ask someone to mark where your longest fingers end.', 'Measure from one mark to the other.'].map((x) => <View key={x} style={styles.line}><Icon name="check" tone="action" /><Txt role="button" style={styles.grow}>{x}</Txt></View>)}<Txt tone="soft">Skip it if it’s any bother.</Txt></Frame>;
  if (step === 'result') return <Frame testID="check-scan" tone="room" tall bar={bar} stage={roomy || short ? undefined : <Drawn />} foot={<Button label="Done" testID="scan-done" onPress={back} />} second={<Button kind="plain" small label="What if it can’t tell?" testID="scan-none" onPress={() => setStep('none')} />}>
    <Ask title="Two lengths, as ranges" />
    <View style={styles.tall}>{Object.values(scanSample).map((x) => <View key={x.name} accessible accessibilityLabel={`${x.name}, ${x.from} to ${x.to}`}><Txt role="bodyStrong" tone="soft">{x.name}</Txt><Txt role="sectionTitle" digits>{`${x.from} to ${x.to}`}</Txt></View>)}</View>
    <Txt>{`Sample numbers. ${SCAN.ranges}`}</Txt><Txt role="bodyStrong">Your plan stays the same.</Txt></Frame>;
  return <Frame testID="check-scan" tone="room" bar={bar} head={<Ask title="Body lengths, if you’re curious" />} foot={<Button label="Go on" testID="scan-on" onPress={() => setStep('height')} />} second={<Button kind="plain" label="Not now" testID="scan-skip" onPress={back} />}>
    {['Your arm span and your leg length, each as a range.', 'It changes nothing in your plan.', 'Sometimes it can’t tell. That’s fine.'].map((x) => <View key={x} style={styles.line}><Icon name="check" tone="action" /><Txt role="button" style={styles.grow}>{x}</Txt></View>)}</Frame>;
}
/** A drawn figure, the same for everyone. The light ends show that each length is a range. */
function Drawn() {
  const { c } = useLook(), f = sizes.figure, line = (d: string, color: string, w: number, flat?: boolean) => <Path d={d} stroke={color} strokeWidth={w} strokeLinecap={flat ? 'butt' : 'round'} fill="none" />;
  return <View style={useStyles().drawn} accessible accessibilityLabel="A drawn figure with arm span across and hip to ankle down the side"><Svg viewBox={f.box} width="100%" height="100%">
    <Circle {...f.head} fill={c.panel} />{line(f.arms, c.panel, f.limb)}{line(f.legs, c.panel, f.leg)}{line(f.trunk, c.panel, f.body)}
    {line(f.spanEnds, c.stageDeep, f.end, true)}{line(f.legEnds, c.stageDeep, f.end, true)}{line(f.span, c.action, f.line, true)}{line(f.leg2, c.action, f.line, true)}</Svg></View>;
}
const useStyles = makeStyles(() => ({ grow: { flex: 1, minWidth: 0 }, tall: { gap: space.s8 }, line: { flexDirection: 'row', gap: space.s12 }, drawn: { flex: 1, paddingVertical: space.s12 } }));
