// What there is to keep, as one thing: the person's own stripe tied into a single loop, with what they really did in
// the middle. The fine marks inside count the seconds spent moving, or the days ahead when the minute was left for later.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import Reanimated, { ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { goalColors } from '../bandShapes';
import { DAY_KEYS } from '../../shared/controls/model';
import type { Answers } from '../model';
import { easy, stripe, white } from '../tokens';
import { softEase, Txt, useUi } from '../ui';
import { late, paint } from './later.tokens';

const Band = Reanimated.createAnimatedComponent(Path);

/** What really happened today, or the days ahead when the minute was left for later. */
export function earned(a: Answers): { big: string; under: string; line: string } {
  const did = a.minute === 'done' || a.minute === 'some', days = a.days.length;
  const thing = a.move === 'reach' ? ['reach', 'reaches'] : ['stand', 'stands'];
  if (did && a.reps > 0) { const under = thing[a.reps === 1 ? 0 : 1]; return { big: `${a.reps}`, under, line: `${a.reps} ${under}, today` }; }
  if (did && a.seconds >= 60) return { big: '1', under: 'minute', line: '1 minute, today' };
  if (did && a.seconds > 0) { const under = a.seconds === 1 ? 'second' : 'seconds'; return { big: `${a.seconds}`, under, line: `${a.seconds} ${under}, today` }; }
  if (did) return { big: '1st', under: 'try', line: 'Your first try, today' };
  return { big: `${days}`, under: days === 1 ? 'day' : 'days', line: `${days} ${days === 1 ? 'day' : 'days'} a week` };
}

/** `band` is one stripe band as the flow draws it here, so the loop and the line are the same width where they meet. */
export function Seal({ answers, size, band, label }: { answers: Answers; size: number; band: number; label: string }) {
  const ui = useUi();
  const colors = goalColors(answers), n = colors.length;
  const won = earned(answers);
  const mid = size / 2, across = band * (1 + (n - 1) * 0.97), disc = mid - across;
  const drawn = useSharedValue(ui.reduce ? 1 : 0);
  const light = useSharedValue(answers.reminder === 'none' ? 0 : 1);
  useEffect(() => { drawn.value = ui.reduce ? 1 : withDelay(240, withTiming(1, { duration: 720, easing: softEase, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never); }, [drawn, ui.reduce]);
  useEffect(() => {
    const on = answers.reminder === 'none' ? 0 : 1;
    if (ui.reduce) { light.value = on; return; }
    if (on) light.value = 0;
    light.value = withSpring(on, { stiffness: 110, damping: 20, mass: 1, reduceMotion: ReduceMotion.Never });
  }, [answers.reminder, light, ui.reduce]);
  // First light or a crescent moon stands behind the loop, on the side of the day the reminder will come.
  const side = answers.reminder === 'evening' ? 1 : -1, lamp = size * 0.34;
  const rise = useAnimatedStyle(() => ({ transform: [{ translateX: side * light.value * size * 0.43 }, { translateY: (0.1 - light.value * 0.47) * size }] }));
  const number = ui.large ? (disc > 50 ? 'title' : 'heading') : disc > 66 * ui.scale ? 'number' : disc > 52 * ui.scale ? 'title' : 'heading';
  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Reanimated.View style={[s.pinned, { left: mid - lamp / 2, top: mid - lamp / 2, width: lamp, height: lamp }, rise]}>
        <Svg width={lamp} height={lamp} viewBox="0 0 100 100">
          {answers.reminder === 'evening' ? <><Circle cx={50} cy={50} r={48} fill={paint.moonShade} /><Circle cx={57} cy={44} r={27} fill={paint.moon} /><Circle cx={68} cy={35} r={24} fill={paint.moonShade} /></> : <Circle cx={50} cy={50} r={48} fill={paint.sunFace} />}
        </Svg>
      </Reanimated.View>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={mid} cy={mid} r={disc + 1} fill={white} />
        {disc > 50 ? <Track answers={answers} mid={mid} r={disc - 9} /> : null}
        {colors.map((c, i) => <Ring key={c} mid={mid} r={mid - across / 2 + (i - (n - 1) / 2) * band * 0.97} width={band} color={stripe[c]} drawn={drawn} />)}
        {ui.easier ? <Circle cx={mid} cy={mid} r={disc} fill="none" stroke={ui.ink} strokeWidth={easy.edge} /> : null}
      </Svg>
      {/* With very large words the loop keeps the number and the screen says the rest underneath. */}
      <View style={[StyleSheet.absoluteFill, s.middle]}><Txt role={number} align="center">{won.big}</Txt>{ui.large ? null : <Txt role="meta" tone="soft" align="center" style={s.under}>{won.under}</Txt>}</View>
    </View>
  );
}
/** One band of the loop, drawn once around from the point where the line meets it. */
function Ring({ mid, r, width, color, drawn }: { mid: number; r: number; width: number; color: string; drawn: { value: number } }) {
  const around = 2 * Math.PI * r + 1;
  const pen = useAnimatedProps(() => ({ strokeDashoffset: around * (1 - drawn.value) }));
  return <Band d={`M${mid} ${mid + r}A${r} ${r} 0 1 0 ${mid} ${mid - r}A${r} ${r} 0 1 0 ${mid} ${mid + r}`} stroke={color} strokeWidth={width} fill="none" strokeDasharray={[around, around]} animatedProps={pen} />;
}
/** Sixty fine marks, dark for each second spent moving; or seven, dark for each day chosen. */
function Track({ answers, mid, r }: { answers: Answers; mid: number; r: number }) {
  const ui = useUi();
  const did = answers.minute === 'done' || answers.minute === 'some';
  const on = did ? Array.from({ length: 60 }, (_, i) => i < answers.seconds) : DAY_KEYS.map((d) => answers.days.includes(d));
  const long = (i: number) => (did ? (i % 5 ? 5 : 9) : 9);
  const marks = (want: boolean) => on.map((x, i) => {
    if (x !== want) return '';
    const a = (i / on.length) * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), t = Math.sin(a), to = r - long(i);
    return `M${(mid + c * r).toFixed(1)} ${(mid + t * r).toFixed(1)}L${(mid + c * to).toFixed(1)} ${(mid + t * to).toFixed(1)}`;
  }).join('');
  return <><Path d={marks(false)} stroke={ui.ink} strokeOpacity={0.25} strokeWidth={did ? 1.5 : 4} strokeLinecap="round" /><Path d={marks(true)} stroke={ui.ink} strokeWidth={did ? 2 : 4} strokeLinecap="round" /></>;
}
const s = StyleSheet.create({ pinned: { position: 'absolute' }, middle: { alignItems: 'center', justifyContent: 'center' }, under: { marginTop: late.tuck } });
