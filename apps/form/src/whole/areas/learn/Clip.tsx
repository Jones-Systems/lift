// Short clips of someone moving. Only if they want one, only on their phone, gone with one tap.
// This prototype has no camera: the library's person stands in.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { sayDay, shortDate } from '../../core/dates';
import { nameOf } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Empty, Icon, SheetBody, Tap, Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';
import { Person, Pic } from '../../person';
import { Cover } from './Cover';
import { feelName, thingOf, useLearn, type Felt } from './data';
import { sizes } from './tokens';

const LONGEST = 20;
/** Whether the camera may be used. Nothing turns it on but the person. */
export function useCamera(): [on: boolean, allow: () => void] { const { mine } = useForm(), [p, keep] = mine('account', { camera: false }); return [p.camera, () => keep({ camera: true })]; }
/** Four corners around the person: what the camera needs to see. */
export function Frame() { const styles = useStyles(); return <View pointerEvents="none" aria-hidden style={styles.frame}><View style={[styles.corner, styles.tl]} /><View style={[styles.corner, styles.tr]} /><View style={[styles.corner, styles.bl]} /><View style={[styles.corner, styles.br]} /></View>; }

/** Records one short clip. Nothing runs until Record is tapped. */
export function Recorder({ testID, move, onBack, onKeep }: { testID: string; move: string; onBack: () => void; onKeep: (seconds: number) => void }) {
  const styles = useStyles(), [can, allow] = useCamera(), [state, setState] = useState<'ready' | 'on' | 'done'>('ready'), [secs, setSecs] = useState(0);
  useEffect(() => { if (state !== 'on') return undefined; const timer = setInterval(() => setSecs((x) => x + 1), 1000); return () => clearInterval(timer); }, [state]);
  useEffect(() => { if (secs >= LONGEST) setState('done'); }, [secs]);
  const clock = `0:${String(secs).padStart(2, '0')}`;
  return <Cover film testID={testID} id={move} playing={state !== 'done'} onBack={onBack} over={<>{can ? <Frame /> : null}{state === 'on' ? <View style={styles.live}><View style={styles.dot} /><Txt role="bodyStrong" digits>{clock}</Txt></View> : null}</>}
    footer={!can ? <><Button testID="camera-allow" icon="camera" label="Turn on the camera" onPress={allow} /><Button kind="plain" label="No clip" onPress={onBack} /></>
      : state === 'ready' ? <Button testID="clip-start" icon="camera" label="Record" onPress={() => { setSecs(0); setState('on'); }} /> : state === 'on' ? <Button testID="clip-stop" label="Stop" onPress={() => setState('done')} />
      : <><Button testID="clip-keep" label="Keep it" onPress={() => onKeep(Math.max(1, secs))} /><Button kind="plain" label="Record again" onPress={() => { setSecs(0); setState('ready'); }} /></>}>
    <Txt role="sectionTitle" accessibilityRole="header">{state === 'done' ? `Got it, ${clock}` : state === 'on' ? 'Recording' : 'A short clip'}</Txt>
    <Txt tone="soft">{state === 'done' ? 'Keep it to compare with later, or record again.' : state === 'on' ? 'A few slow ones are plenty.' : 'It stays on this phone and only you can see it. Delete it any time.'}</Txt>
    {can ? <Txt role="meta" tone="soft">Sample camera view. Nothing is really recorded.</Txt> : null}
  </Cover>;
}
/** A kept clip, small. Opens it. */
export function ClipPic({ felt, move }: { felt: Felt; move: string }) {
  const { go } = useForm(), styles = useStyles();
  return <Tap testID={`clip-${felt.id}`} label={`Your clip, ${sayDay(felt.date)}, ${felt.clip} seconds`} onPress={() => go('clip', { id: felt.id })}><View testID="film"><Pic id={move} box={sizes.clip.width} playing={false} /></View><View style={styles.play}><Icon name="play" box={size.small} tone="onAction" /></View></Tap>;
}
export function ClipSheet({ p }: { p: Params }) {
  const { back } = useForm(), styles = useStyles(), [kept, keep] = useLearn(), x = kept.felt.find((y) => y.id === p.id), thing = x && thingOf(kept, x.of); if (!x?.clip) return <SheetBody><Empty title="This clip is deleted" /></SheetBody>;
  const drop = () => { back(); keep({ felt: kept.felt.map((y) => (y === x ? { ...y, clip: undefined } : y)) }, 'Clip deleted.'); };
  return <SheetBody testID="clip-sheet" footer={<Button kind="stop" icon="trash-2" testID="clip-delete" label="Delete this clip" onPress={drop} />}>
    <View testID="film" style={styles.view}><Person id={thing?.move ?? x.of} /></View><View style={styles.words}><Txt role="bodyStrong">{`${thing?.name ?? nameOf(x.of)}, ${shortDate(x.date)}`}</Txt><Txt tone="soft">{[x.feel && feelName(x.feel), x.words].filter(Boolean).join('. ')}</Txt><Txt role="meta" tone="soft">Only on this phone. Sample picture.</Txt></View></SheetBody>;
}
const useStyles = makeStyles(({ c, short, roomy }) => ({
  frame: { position: 'absolute', ...sizes.frame }, corner: { position: 'absolute', ...sizes.corner, borderColor: c.ink }, tl: { top: 0, left: 0, borderTopWidth: sizes.cornerLine, borderLeftWidth: sizes.cornerLine, borderTopLeftRadius: size.small }, tr: { top: 0, right: 0, borderTopWidth: sizes.cornerLine, borderRightWidth: sizes.cornerLine, borderTopRightRadius: size.small }, bl: { bottom: 0, left: 0, borderBottomWidth: sizes.cornerLine, borderLeftWidth: sizes.cornerLine, borderBottomLeftRadius: size.small }, br: { bottom: 0, right: 0, borderBottomWidth: sizes.cornerLine, borderRightWidth: sizes.cornerLine, borderBottomRightRadius: size.small },
  live: { position: 'absolute', top: space.s8, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: space.s8, backgroundColor: c.panel, borderRadius: size.radius, paddingHorizontal: space.s16, paddingVertical: space.s8 }, dot: { ...sizes.dot, backgroundColor: c.action },
  play: { position: 'absolute', right: space.s4, bottom: space.s4, ...sizes.clipPlay, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' }, view: { ...(short || roomy ? sizes.practice : sizes.view), backgroundColor: c.stage, borderRadius: size.radius, overflow: 'hidden' }, words: { gap: space.s4 },
}));
