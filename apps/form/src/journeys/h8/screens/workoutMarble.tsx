import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Reanimated, { useAnimatedProps, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useApp, useTheme } from '../app';
import { gradient } from '../parts/paint';
import { base, type Palette } from '../theme.tokens';
import { marble as m, restPage } from './workout.tokens';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const TALL = m.ribbons.reduce((sum, r) => sum + r[0], 0);
const TOPS = m.ribbons.reduce<number[]>((list, r) => [...list, list[list.length - 1] + r[0]], [0]);

/**
 * The lower edge of one ribbon after the comb has passed. Every ribbon follows the same comb, as real
 * marbled paper does, with a little of its own thickness, so ribbons never cross. `life` runs from 1,
 * freshly combed, to 0, settled.
 */
function ribbon(k: number, width: number, height: number, t: number, slide: number, life: number, breath: number): string {
  'worklet';
  const turn = Math.floor(k / m.ribbons.length), own = k % m.ribbons.length;
  const y0 = TOPS[own] + turn * TALL - TALL + (slide % TALL);
  const comb = m.comb * (0.06 + 0.94 * life) * (0.86 + 0.2 * breath), sway = m.sway * (0.16 + 0.84 * life), lean = m.lean * (0.1 + 0.9 * life);
  const wave = (x: number) => sway * Math.sin(6.283 * x / m.swayWide + 0.23 * t) + sway * 0.4 * Math.sin(6.283 * x / 133 - 0.31 * t + 1)
    + m.thick * Math.sin(x / 47 + own * 1.9 + 0.2 * t);
  const push = (x: number, y: number) => x + lean * Math.sin(6.283 * y / m.leanTall + 0.35 * t) + lean * 0.35 * Math.sin(6.283 * y / 71 - 0.2 * t + x * 0.01);
  const tooth = m.tooth, start = -tooth * 1.5;
  let x = start, y = y0 - comb * 0.5 + wave(x);
  let d = 'M' + push(x, y).toFixed(1) + ' ' + y.toFixed(1);
  while (x < width + tooth * 1.5) {
    const mid = x + tooth / 2, end = x + tooth;
    const cy = y0 + comb * 0.5 + wave(mid), ey = y0 - comb * 0.5 + wave(end);
    d += 'Q' + push(mid, cy).toFixed(1) + ' ' + cy.toFixed(1) + ' ' + push(end, ey).toFixed(1) + ' ' + ey.toFixed(1);
    x = end; y = ey;
  }
  return d + 'V' + (height + 90) + 'H' + -90 + 'Z';
}

/** A combed endpaper that keeps flowing, breathes with the person, and settles as the rest runs out. */
export function Marble({ life, breath }: { life: SharedValue<number>; breath: SharedValue<number> }) {
  const { calm, current } = useApp();
  const { c } = useTheme();
  const [box, measure] = useState({ width: 0, height: 0 });
  const t = useSharedValue(4), slide = useSharedValue(0), shown = useSharedValue(life.value);
  const flow = useFrameCallback(({ timeSincePreviousFrame }) => {
    const dt = Math.min(0.05, (timeSincePreviousFrame ?? 16) / 1000);
    shown.value += (life.value - shown.value) * Math.min(1, dt * 1.6);
    t.value += dt * (0.25 + 0.75 * shown.value);
    slide.value += dt * m.drift * (0.2 + 0.8 * shown.value);
  }, false);
  useEffect(() => { flow.setActive(!calm && current); return () => flow.setActive(false); }, [flow, calm, current]);
  const count = box.height ? Math.ceil((box.height + m.comb * 2 + TALL) / TALL + 1) * m.ribbons.length : 0;
  return <View style={restPage.picture} pointerEvents="none" aria-hidden onLayout={e => { const { width, height } = e.nativeEvent.layout; measure({ width, height }); }}>
    <Svg width={box.width} height={box.height} style={base.cover}>
      {Array.from({ length: count }, (_, k) => <Ribbon key={k} k={k} box={box} t={t} slide={slide} life={calm ? life : shown} breath={breath} color={c[m.ribbons[k % m.ribbons.length][1] as keyof Palette]} />)}
    </Svg>
    <View style={[base.cover, gradient(restPage.shade)]} />
  </View>;
}

function Ribbon({ k, box, t, slide, life, breath, color }: { k: number; box: { width: number; height: number }; t: SharedValue<number>; slide: SharedValue<number>; life: SharedValue<number>; breath: SharedValue<number>; color: string }) {
  const { width, height } = box;
  const props = useAnimatedProps(() => ({ d: ribbon(k, width, height, t.value, slide.value, life.value, breath.value) }));
  return <AnimatedPath animatedProps={props} d={ribbon(k, width, height, t.value, slide.value, life.value, 0)} fill={color} />;
}
