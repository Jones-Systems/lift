// A person: always a round mark with their first letter. Coach, the AI, is always the square one, so the two are never mixed up.
import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Icon, Txt } from '../../kit';
import { makeStyles, useLook } from '../../look';
import { useShowing } from '../../place';
import { sizes } from './tokens';

type FaceSize = keyof typeof sizes.faces;
/** The ring has one piece for each workout of the week. A filled face has moved today. */
export function Face({ name, week, on, live, box = 'large' }: { name: string; week?: { done: number; of: number } | null; /** Started or done today. */ on?: boolean; /** Working out right now. */ live?: boolean; box?: FaceSize }) {
  const styles = useStyles(), { c } = useLook(), { ring, face, line } = sizes.faces[box], r = (ring - line) / 2, round = 2 * Math.PI * r, of = week?.of ?? 0, gap = of > 1 ? line * 2 : 0, piece = of ? round / of - gap : 0;
  return <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.spot, { width: ring, height: ring }]}>
    {live ? <Beat size={ring} /> : null}
    {of ? <Svg width={ring} height={ring} style={styles.ring}>{Array.from({ length: of }, (_, i) => <Circle key={i} cx={ring / 2} cy={ring / 2} r={r} fill="none" stroke={i < week!.done ? c.action : c.stageDeep} strokeWidth={line} strokeLinecap="round" strokeDasharray={`${piece} ${round - piece}`} rotation={-90 + (i * 360) / of + (gap / 2 / round) * 360} origin={`${ring / 2}, ${ring / 2}`} />)}</Svg> : null}
    <View style={[styles.face, { width: face, height: face, borderRadius: face / 2 }, on && styles.on]}><Txt role={box === 'large' || box === 'snug' ? 'sectionTitle' : 'bodyStrong'} tone={on ? 'onAction' : 'ink'} maxFontSizeMultiplier={1.2} style={box === 'large' || box === 'snug' ? sizes.letter : sizes.letterSmall}>{[...name][0]?.toUpperCase() ?? ''}</Txt></View>
  </View>;
}
/** A slow beat around someone who is working out now. Still when less motion is asked for. */
function Beat({ size: box }: { size: number }) {
  const styles = useStyles(), { calm } = useLook(), showing = useShowing(), [at] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (calm || !showing) { at.setValue(0); return undefined; }
    const run = Animated.loop(Animated.sequence([Animated.timing(at, { toValue: 1, duration: 1500, easing: Easing.out(Easing.quad), useNativeDriver: false }), Animated.delay(900), Animated.timing(at, { toValue: 0, duration: 0, useNativeDriver: false })]));
    run.start(); return () => run.stop();
  }, [at, calm, showing]);
  return <Animated.View style={[styles.beat, { width: box, height: box, borderRadius: box / 2, opacity: at.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 0.35, 0] }), transform: [{ scale: at.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.3] }) }] }]} />;
}
/** Coach's own mark. */
export function CoachMark() {
  const styles = useStyles();
  return <View aria-hidden style={styles.square}><Icon name="message-circle" tone="onAction" /></View>;
}
const useStyles = makeStyles(({ c }) => ({
  spot: { alignItems: 'center', justifyContent: 'center' }, ring: { position: 'absolute' }, beat: { position: 'absolute', backgroundColor: c.action },
  face: { backgroundColor: c.stage, alignItems: 'center', justifyContent: 'center' }, on: { backgroundColor: c.action }, square: { ...sizes.square, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
}));
