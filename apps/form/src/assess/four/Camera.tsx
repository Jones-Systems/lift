// With the camera or without it, as two equal pictures. Then standing the phone up once, for every check.
// This prototype opens no camera: a person from the cast stands in for someone's own video.
import { useState } from 'react';
import { View } from 'react-native';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Row, Txt } from '../../whole/kit';
import { makeStyles, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { checkById, SIDES } from '../checks';
import { useCheck } from '../useCheck';
import { Arriving, Doors } from './Doors';
import { seen, stood } from './moves';
import { Backdrop, Duo, Plain, Sample, Screen, Shot, useHigh } from './parts';
import { at } from './tokens';

export function Way({ p: _ }: { p: Params }) {
  const k = useCheck(), { s, go } = useForm(), { roomy, short } = useLook(), styles = useStyles(), spot = useSpot(), high = useHigh(), first = () => go('check-do', k.next ? { id: k.next.id } : {});
  return <View testID="check-way" style={styles.page}><Arriving><Doors back top={spot.top} bottom={spot.bottom} high={Math.round(high * (roomy ? 0.8 : short ? 0.52 : 0.66))} title="Want to see yourself?" line="The same checks and the same plan. Change it at any step."
    foot="Clips stay on this phone. Delete them any time."
    items={[
      { testID: 'way-camera', title: 'With the camera', sub: 'It saves a short clip of each side, to look at together.', button: 'Use the camera', picture: <><Shot id={stood('aside')} who="you" phase={0.001} label="Sample picture of someone’s own video" /><Corners half /><Sample /></>, onPress: () => go('check-camera') },
      { testID: 'way-none', title: 'Without it', sub: 'You pick the picture that looks like you, left and then right.', button: 'No camera', picture: <Shot playing id={seen(s, 'guide', 'hips', 'left')} />, onPress: () => { k.patch({ camera: false }); first(); } },
    ]} /></Arriving></View>;
}
/** What has to be in view. */
function Corners({ half }: { half?: boolean }) { const styles = useStyles(); return <View pointerEvents="none" aria-hidden style={[styles.corners, half && at.cornerHalf]}><View style={[styles.corner, styles.tl]} /><View style={[styles.corner, styles.tr]} /><View style={[styles.corner, styles.bl]} /><View style={[styles.corner, styles.br]} /></View>; }

type Step = 'stand' | 'step' | 'feet' | 'good';
export function Camera({ p }: { p: Params }) {
  const k = useCheck(), { go, back } = useForm(), { roomy } = useLook(), high = useHigh(roomy ? 'low' : 'tall'), [step, setStep] = useState<Step>((p.step as Step) ?? 'stand'), [tries, setTries] = useState(Number(p.tries ?? 0)), you = stood('aside');
  const without = () => { k.patch({ camera: false }); go('check-do', k.next ? { id: k.next.id } : {}); }, on = () => { k.patch({ camera: true }); k.remember({ placed: true }); go('check-do', k.next ? { id: k.next.id } : {}); };
  const frame = { testID: 'check-camera', step, high, onBack: () => (step === 'stand' ? back() : setStep('stand')) }, room = <Sample />;
  if (step === 'stand') return <Screen {...frame} title="Stand your phone up once" line="Lean it on something heavy at about hip height. Then walk back about three big steps." pictures={<><Backdrop room /><View style={[{ flex: 1 }, at.ghost]}><Shot bare id={you} who="you" phase={0.001} label="Where you will stand" /></View><Corners /></>}
    footer={<><Button testID="camera-on" icon="camera" label="Turn on the camera" onPress={() => setStep('step')} /><Button kind="plain" testID="camera-none" label="Go without the camera" onPress={without} /></>}><Txt role="meta" tone="soft">Clips stay on this phone. Nobody else sees them, and you can delete them any time.</Txt></Screen>;
  if (step === 'step') return <Screen {...frame} title="Step into the shape" line="Head, hands and feet inside the corners." pictures={<><Backdrop room /><View style={[{ flex: 1 }, at.ghost]}><Shot bare id={you} who="you" phase={0.001} label="Where you will stand" /></View><Corners /></>}
    footer={<><Button testID="camera-look" label="I’m in place" onPress={() => { setTries(tries + 1); setStep(tries ? 'good' : 'feet'); }} /><Button kind="plain" testID="camera-none" label="Go without the camera" onPress={without} /></>} />;
  if (step === 'feet') return <Screen {...frame} read title="We can’t see your feet" line="Going without the camera works just as well. Or take one more step back and try again." pictures={<><Shot id={you} who="you" cut phase={0.001} label="Sample picture. The feet are outside it" /><Corners />{room}</>}
    footer={<><Button testID="camera-none" label="Go without the camera" onPress={without} /><Button kind="quiet" testID="camera-again" label="Try again" onPress={() => setStep('step')} /></>} />;
  return <Screen {...frame} title="We can see all of you" line="Leave the phone there. It works for every check." pictures={<><Shot id={you} who="you" phase={0.001} label="Sample picture. All of you is in view" /><Corners />{room}</>} footer={<Button testID="camera-start" label="Start the checks" onPress={on} />} />;
}
/** Where the clips are, and the way to delete them. */
export function Clips({ p: _ }: { p: Params }) {
  const k = useCheck(), { s, back, change } = useForm(), high = useHigh('low'), had = Object.entries(k.said).filter(([, x]) => x?.camera).map(([id]) => checkById[id as 'hips']), none = !!k.more.dropped || !had.length;
  return <Screen testID="check-clips" title={none ? 'No clips on this phone' : 'Your clips'} line={none ? 'Your answers and your plan stay as they are.' : 'They’re only on this phone. Deleting them changes nothing in your plan.'} high={high}
    pictures={none ? <Duo high={high}><Shot id={seen(s, 'guide', 'hips', 'left')} phase={0} /><Shot id={seen(s, 'guide', 'hips', 'right')} phase={0} /></Duo> : <><Duo high={high}><Shot near check="hips" side="left" id={seen(s, 'you', 'hips', 'left')} who="you" phase={0.5} /><Shot near check="hips" side="right" id={seen(s, 'you', 'hips', 'right')} who="you" phase={0.5} /></Duo><Sample /></>}
    footer={none ? <Button testID="clips-back" label="Back" onPress={back} /> : <Button kind="stop" icon="trash-2" testID="clips-drop" label="Delete all clips" onPress={() => change('Clips deleted.', (f) => ({ ...f, areas: { ...f.areas, check: { ...f.areas.check, more: { ...k.more, dropped: true } } } }))} />}>
    {none ? null : <Plain>{had.map((c) => <Row key={c.id} title={c.name} right={c.sided && c.id !== 'shoulders' ? `${SIDES.length} clips` : '1 clip'} />)}</Plain>}</Screen>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.panel }, corners: { position: 'absolute', ...at.cornerIn }, corner: { position: 'absolute', ...at.corner, borderColor: c.ink },
  tl: { top: 0, left: 0, borderTopWidth: at.cornerLine, borderLeftWidth: at.cornerLine, borderTopLeftRadius: at.cornerRound }, tr: { top: 0, right: 0, borderTopWidth: at.cornerLine, borderRightWidth: at.cornerLine, borderTopRightRadius: at.cornerRound },
  bl: { bottom: 0, left: 0, borderBottomWidth: at.cornerLine, borderLeftWidth: at.cornerLine, borderBottomLeftRadius: at.cornerRound }, br: { bottom: 0, right: 0, borderBottomWidth: at.cornerLine, borderRightWidth: at.cornerLine, borderBottomRightRadius: at.cornerRound },
}));
