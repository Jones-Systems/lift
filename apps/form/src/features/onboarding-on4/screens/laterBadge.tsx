// What there is to keep, as one thing: the person's own stripe wound into a rosette, with their minute in the middle
// and a bead for each day they chose. It hangs from the stripe and swings when something changes.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { goalColors } from '../bandShapes';
import type { Answers } from '../model';
import { stripe, white } from '../tokens';
import { Txt, useUi } from '../ui';
import { paint } from './later.tokens';

const PETALS = 14;
/** A soft scalloped ring, `r` across the bumps and `inner` across the dips. */
function scallop(r: number, inner: number): string {
  const at = (i: number, d: number) => { const a = (i / (PETALS * 2)) * Math.PI * 2 - Math.PI / 2; return `${(100 + Math.cos(a) * d).toFixed(1)} ${(100 + Math.sin(a) * d).toFixed(1)}`; };
  let d = `M${at(-1, inner)}`;
  for (let i = 0; i < PETALS; i += 1) d += `Q${at(i * 2, r * 1.1)} ${at(i * 2 + 1, inner)}`;
  return `${d}Z`;
}
export function Badge({ answers, size, label }: { answers: Answers; size: number; label: string }) {
  const ui = useUi();
  const colors = goalColors(answers);
  const did = answers.minute === 'done' || answers.minute === 'some';
  const swing = useSharedValue(ui.reduce ? 0 : -9);
  const turn = useSharedValue(ui.reduce ? 0 : -70);
  const light = useSharedValue(answers.reminder === 'none' ? 0 : 1);
  useEffect(() => {
    if (ui.reduce) return;
    swing.value = withSpring(0, { stiffness: 46, damping: 3.4, mass: 1, reduceMotion: ReduceMotion.Never });
    turn.value = withDelay(60, withSpring(0, { stiffness: 80, damping: 11, mass: 1, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never);
  }, [swing, turn, ui.reduce]);
  useEffect(() => {
    const on = answers.reminder === 'none' ? 0 : 1;
    if (ui.reduce) { light.value = on; return; }
    light.value = on ? withSequence(withTiming(0, { duration: 60, reduceMotion: ReduceMotion.Never }), withSpring(1, { stiffness: 150, damping: 14, mass: 1, reduceMotion: ReduceMotion.Never })) : withTiming(0, { duration: 160, reduceMotion: ReduceMotion.Never });
    if (on) swing.value = withSequence(withTiming(answers.reminder === 'morning' ? 7 : -7, { duration: 110, reduceMotion: ReduceMotion.Never }), withSpring(0, { stiffness: 60, damping: 4, mass: 1, reduceMotion: ReduceMotion.Never }));
  }, [answers.reminder, light, swing, ui.reduce]);
  const hang = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value}deg` }] }));
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const side = answers.reminder === 'evening' ? 1 : -1;
  // A sun or a moon looks out from behind the rosette, on the side of the day the reminder will come.
  const rise = useAnimatedStyle(() => ({ transform: [{ translateX: side * light.value * size * 0.54 }, { translateY: -light.value * size * 0.28 }, { scale: 0.4 + light.value * 0.6 }] }));
  const lamp = size * 0.42, days = answers.days.length;
  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Reanimated.View style={[s.center, { left: (size - lamp) / 2, top: (size - lamp) / 2, width: lamp, height: lamp }, rise]}>
        <Svg width={lamp} height={lamp} viewBox="0 0 100 100">
          {answers.reminder === 'evening' ? <><Circle cx={50} cy={50} r={36} fill={paint.moonShade} /><Path d="M60 24 C40 30 34 58 54 74 C36 76 22 62 24 46 C26 30 42 20 60 24Z" fill={paint.moon} /><Circle cx={66} cy={44} r={3.5} fill={paint.moon} /><Circle cx={72} cy={60} r={2.5} fill={paint.moon} /></>
            : <><Path d={Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return `M${50 + Math.cos(a) * 36} ${50 + Math.sin(a) * 36}L${50 + Math.cos(a) * 45} ${50 + Math.sin(a) * 45}`; }).join('')} stroke={paint.sunRay} strokeWidth={7} strokeLinecap="round" /><Circle cx={50} cy={50} r={27} fill={paint.sunFace} /></>}
        </Svg>
      </Reanimated.View>
      <Reanimated.View style={[StyleSheet.absoluteFill, s.hang, hang]}>
        <Reanimated.View style={[StyleSheet.absoluteFill, spin]}>
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Path d={scallop(98, 86)} fill={white} />
            {colors.map((c, i) => <Path key={c} d={scallop(92 - i * (30 / colors.length), 81 - i * (30 / colors.length))} fill={stripe[c]} />)}
            <Circle cx={100} cy={100} r={56} fill={white} stroke={ui.ink} strokeWidth={ui.easier ? 5 : 3} />
            {Array.from({ length: days }, (_, i) => { const a = (i / days) * Math.PI * 2 - Math.PI / 2; return <Circle key={i} cx={100 + Math.cos(a) * 71} cy={100 + Math.sin(a) * 71} r={7} fill={white} stroke={ui.ink} strokeWidth={3} />; })}
          </Svg>
        </Reanimated.View>
        <View style={[StyleSheet.absoluteFill, s.middle]}><Txt role={size > 190 * ui.scale ? 'title' : size > 120 * ui.scale ? 'heading' : 'strong'} align="center">{did ? '1 min' : `${days} ${days === 1 ? 'day' : 'days'}`}</Txt><Txt role="meta" tone="soft" align="center">{did ? 'done' : 'a week'}</Txt></View>
      </Reanimated.View>
    </View>
  );
}
const s = StyleSheet.create({ center: { position: 'absolute' }, middle: { alignItems: 'center', justifyContent: 'center' }, hang: { transformOrigin: 'top center' } });
