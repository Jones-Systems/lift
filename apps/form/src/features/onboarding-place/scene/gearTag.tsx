// A paper tag tied to the weights, with the starting weight written on it.
import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { Circle, Path } from 'react-native-svg';
import { mix } from '../paletteTokens';
import { motion as M } from '../tokens';
import { Words, useMood } from '../ui';
import { paper } from './gearTokens';
import { Drawing, placed } from './roomsKit';
import { Timed, useStage, type Box } from './stage';

const STRING: Box = { x: -5, y: -4, w: 10, h: 15 };
const EYELET: Box = { x: -4, y: -4, w: 8, h: 8 };
const ease = { easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never } as const;

/** `x`, `y` is where the string is tied. A new text turns the tag over and shows its other side. */
export const PaperTag = memo(function PaperTag({ text, x, y }: { text: string | null; x: number; y: number }) {
  const { unit, cam, calm } = useStage();
  const { p } = useMood();
  const [said, setSaid] = useState(text);
  const show = useSharedValue(text ? 1 : 0);
  const face = useSharedValue(1);
  const swing = useSharedValue(0);
  const latest = useRef(text);
  useEffect(() => {
    const before = latest.current;
    latest.current = text;
    show.value = withTiming(text ? 1 : 0, { duration: calm ? M.calm : 260, ...ease });
    if (!text || text === before) return;
    if (calm || !before) { setSaid(text); face.value = 1; } else {
      // Only the newest text is ever written, however quickly the answers change.
      const turnOver = () => setSaid(latest.current ?? text);
      face.value = withTiming(0, { duration: 130, ...ease }, (done) => {
        if (!done) return;
        runOnJS(turnOver)();
        face.value = withTiming(1, { duration: 190, ...ease });
      });
    }
    if (!calm) {
      swing.value = withSequence(withTiming(before ? 6 : 10, { duration: 160, ...ease }), withTiming(-4, { duration: 340, ...ease }), withTiming(1.6, { duration: 340, ...ease }), withTiming(0, { duration: 340, ...ease }));
    }
  }, [calm, face, show, swing, text]);
  const hang = useAnimatedStyle(() => {
    // In a wide view the tag stays larger than the room around it, so it can still be read.
    const grow = Math.min(paper.grow, Math.max(1, 0.94 / cam.roomZoom.value));
    return { opacity: show.value, transform: [{ rotate: `${swing.value}deg` }, { scale: grow }] };
  });
  const turn = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.max(0.03, face.value) }] }));
  if (!said) return null;
  return (
    <Reanimated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.piece, s.hangs, { left: x * unit - paper.reach / 2, top: y * unit }, hang]}>
      <View style={[s.piece, placed({ x: paper.reach / 2 / unit + STRING.x, y: STRING.y, w: STRING.w, h: STRING.h }, unit)]}>
        <Drawing box={STRING}>{(q) => <Path d="M0 11 C0 5 -3 4 -3 0 C-3 -4 3 -4 3 0 C3 4 0 5 0 11 Z" fill="none" stroke={q.look === 'clear' ? q.ink : mix(q.woodShade, q.clay, 0.3)} strokeWidth={1.5} />}</Drawing>
      </View>
      <Reanimated.View style={[s.card, turn]}>
        <Timed>
          {(q) => <View style={[StyleSheet.absoluteFill, s.paper, { backgroundColor: q.lamp > 0.6 ? mix(q.lakeShine, q.marigold, 0.2) : mix(q.wallLight, q.marigold, 0.16), borderColor: q.look === 'clear' ? mix(q.shadow, q.wood, 0.2) : mix(q.wood, q.marigold, 0.35) }]} />}
        </Timed>
        <View style={[s.eyelet, { width: EYELET.w * unit, height: EYELET.h * unit }]}><Drawing box={EYELET}>{(q) => <><Circle cx={0} cy={0} r={3} fill={q.marigold} /><Circle cx={0} cy={0} r={1.5} fill={q.woodShade} /></>}</Drawing></View>
        <Words role="smallStrong" color={p.lamp > 0.6 ? p.shadow : p.ink}>{said}</Words>
      </Reanimated.View>
    </Reanimated.View>
  );
});

const s = StyleSheet.create({
  piece: { position: 'absolute' },
  hangs: { width: paper.reach, alignItems: 'center', paddingTop: paper.string, transformOrigin: '50% 0%' },
  card: { alignItems: 'center', paddingHorizontal: paper.sides, paddingTop: paper.above, paddingBottom: paper.below },
  paper: { borderRadius: paper.corner, borderWidth: paper.line },
  eyelet: { marginBottom: paper.tuck },
});
