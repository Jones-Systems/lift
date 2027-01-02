// Before the first film: where the phone goes, in three steps, and where the film goes. Asked once, in plain words, before the camera is on.
import { useState } from 'react';
import { Image, View } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import { useForm } from '../../core/store';
import { Button, Icon, Stack, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { useAccount } from '../account/facts';
import { PhoneAsks, Points, SheetPage } from '../account/parts';
import { Corners } from './Camera';
import { useKept, withKept } from './keep';
import { onFilm, sizes } from './tokens';

export const PRIVATE = ['Your film stays on this phone. Nobody else can see it', 'To check your form, Form sends only dots and lines, never the picture', 'No sound is recorded', 'Delete a film any time, in two taps'];
export const STEPS = [{ short: 'To the side', title: 'Put the phone to your side', words: 'From there it can see how low you go.' }, { short: 'Hip high', title: 'Stand it at hip height', words: 'A chair or a bench is about right. Lean it on something steady.' }, { short: 'Step back', title: 'Take about three steps back', words: 'Your head and your feet should both be in view.' }] as const;
const stand = require('./clip/stand.jpg');
/** The step on a real picture: seen from the side, level with the hip, head and feet in view. */
export function StepPicture({ at }: { at: number }) {
  const styles = useStyles(), { short, roomy } = useLook(), h = short || roomy ? sizes.setupShort : sizes.setup, w = h * sizes.ratio;
  return <View aria-hidden style={styles.scene}><View style={[styles.phoneSide, { height: h }]}><Svg width={space.s32 * 2} height={h} viewBox="0 0 64 250" preserveAspectRatio="xMidYMid meet">
      <Path d="M8 146 h48 M14 146 v84 M50 146 v84 M14 186 h36" stroke={onFilm.edge} strokeWidth={5} strokeLinecap="round" fill="none" /><Rect x={22} y={at === 0 ? 96 : 98} width={20} height={46} rx={5} fill={onFilm.edge} /><Rect x={26} y={103} width={12} height={34} rx={2} fill={onFilm.line} />
    </Svg></View>
    <View style={[styles.photo, { width: w, height: h }]}><Image source={stand} style={styles.image} resizeMode="cover" />{at === 2 ? <Corners /> : null}
      {at === 1 ? <Svg style={styles.over} viewBox="0 0 100 178"><Line x1={0} x2={100} y1={79} y2={79} stroke={onFilm.center} strokeWidth={2.5} strokeDasharray="6 5" /></Svg> : null}</View></View>;
}
/** One, two, three. */
export function StepRow({ at }: { at: number }) {
  const styles = useStyles();
  return <View accessible accessibilityLabel={`Step ${at + 1} of ${STEPS.length}`} style={styles.steps}>{STEPS.map((x, i) => <View key={x.short} style={styles.step}><View style={[styles.number, i <= at && styles.numberOn]}>{i < at ? <Icon name="check" tone="onAction" box={size.iconSmall} /> : <Txt role="bodyStrong" digits maxFontSizeMultiplier={1.2} tone={i <= at ? 'onAction' : 'soft'}>{`${i + 1}`}</Txt>}</View><Txt role="meta" tone={i === at ? 'ink' : 'soft'} style={styles.center}>{x.short}</Txt></View>)}</View>;
}
/** The reason, then the phone's own question. `onYes` runs once the camera may be used. */
export function useAgree(onYes: () => void) {
  const { set } = useForm(), [{ asks }, keepAccount] = useAccount(), [asking, setAsking] = useState(false), [no, setNo] = useState(false);
  const agreed = () => { set((f) => withKept(f, { agreed: true })); onYes(); };
  return { asking, no, /** Turning it on. */ go: () => { if (asks.camera === 'on') agreed(); else { setNo(false); setAsking(true); } },
    question: <PhoneAsks who="Your phone" asks="Form would like to use the camera" yes="Allow" no="Don’t allow" onYes={() => { keepAccount({ asks: { ...asks, camera: 'on' } }); agreed(); }} onNo={() => { setAsking(false); setNo(true); }} /> };
}
/** The same things in one short sheet, for the first time during a workout. */
export function FilmFirst() {
  const { back, set } = useForm(), [k] = useKept(), styles = useStyles(), ask = useAgree(() => { back(); set((f) => withKept(f, { begin: true })); });
  return <SheetPage testID="film-first" footer={ask.asking ? undefined : <Stack gap="s8"><Button testID="film-agree" icon="camera" label={k.agreed ? 'Film my set' : 'Turn on the camera'} onPress={ask.go} /><Button kind="plain" small label="Not now" onPress={back} /></Stack>}>
    {ask.asking ? ask.question : <><View style={styles.three}>{STEPS.map((x, i) => <View key={x.short} style={styles.line}><View style={[styles.number, styles.numberOn]}><Txt role="bodyStrong" digits tone="onAction" maxFontSizeMultiplier={1.2}>{`${i + 1}`}</Txt></View><View style={styles.grow}><Txt role="bodyStrong">{x.title}</Txt><Txt role="meta" tone="soft">{x.words}</Txt></View></View>)}</View>
      {ask.no ? <Txt tone="care" accessibilityLiveRegion="polite">That’s fine. The camera stays off, and you can log your set as usual.</Txt> : null}<Points icon="lock" list={PRIVATE} /></>}
  </SheetPage>;
}
const useStyles = makeStyles(({ c }) => ({
  scene: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: space.s24 }, phoneSide: { justifyContent: 'flex-end' }, photo: { borderRadius: sizes.filmRadius, overflow: 'hidden' }, image: { width: '100%', height: '100%' }, over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  steps: { flexDirection: 'row', gap: space.s8 }, step: { flex: 1, minWidth: 0, alignItems: 'center', gap: space.s4 }, number: { ...sizes.step, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, numberOn: { backgroundColor: c.action }, center: { textAlign: 'center' as const },
  three: { gap: space.s12 }, line: { flexDirection: 'row', gap: space.s12, alignItems: 'center' }, grow: { flex: 1, minWidth: 0 },
}));
