// How much someone has trained, as plates on a bar. Each answer slides one more plate on from the ends; the ones
// already there grow a little, and the whole bar gives when it lands.
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { useLook } from '../look';
import { focus } from '../tokens';
import { bar as B } from './arttokens';
import { Cut, Mark, PenProvider } from './pen';
import { block, snip } from './shapes';

type BarLevel = 0 | 1 | 2 | 3;

const CENTRE = B.width / 2;

/** How far from the middle a plate sits, and how much of its full size it shows, at a level. */
function seat(plate: number, level: BarLevel, park: number) {
  const thick = B.thick[plate][level];
  const inner = B.thick.slice(0, plate).reduce<number>((sum, one) => sum + one[level], B.collar);
  return { out: thick ? inner + thick / 2 : park, sx: (thick || B.thick[plate][3]) / B.thick[plate][3], sy: B.tall[plate][level] / B.tall[plate][3] };
}

/** One full-size sheet of the drawing. `shown` keeps the outline bold on a plate that is shown smaller. */
function Layer({ width, shown = 1, children }: { width: number; shown?: number; children: ReactNode }) {
  return (
    <Svg width={width} height={(width * B.height) / B.width} viewBox={`0 0 ${B.width} ${B.height}`}>
      <PenProvider unit={(width / B.width) * shown}>{children}</PenProvider>
    </Svg>
  );
}

function Plate({ index, side, level, width }: { index: number; side: -1 | 1; level: BarLevel; width: number }) {
  const { c, still, width: page } = useLook();
  const unit = width / B.width;
  // Plates not in use wait a whole page away, and are not drawn while they wait.
  const park = page / unit;
  const to = seat(index, level, park);
  const out = useSharedValue(to.out);
  const sx = useSharedValue(to.sx);
  const sy = useSharedValue(to.sy);
  useEffect(() => {
    if (still) { out.value = to.out; sx.value = to.sx; sy.value = to.sy; return; }
    out.value = withSpring(to.out, B.slide);
    // The plates already on the bar grow as the new one lands against them.
    sx.value = withDelay(B.landMs, withSpring(to.sx, focus.spring));
    sy.value = withDelay(B.landMs, withSpring(to.sy, focus.spring));
  }, [out, still, sx, sy, to.out, to.sx, to.sy]);
  const motion = useAnimatedStyle(() => ({ opacity: out.value > park - 1 ? 0 : 1, transform: [{ translateX: side * out.value * unit }, { scaleX: sx.value }, { scaleY: sy.value }] }));
  const [main, deep] = [[c.art.tomato, c.art.tomatoDeep], [c.art.plum, c.art.plumDeep], [c.art.sun, c.art.sunDeep]][index];
  const w = B.thick[index][3] - 1, h = B.tall[index][3];
  const x = CENTRE - w / 2, y = B.mid - h / 2;
  return (
    <Reanimated.View style={[StyleSheet.absoluteFill, motion]}>
      <Layer width={width} shown={to.sy}>
        <Cut d={snip([[x, y + (side < 0 ? 1 : 3)], [x + w, y + (side < 0 ? 3 : 0)], [x + w, y + h - 1], [x, y + h]], 13)} fill={main}>
          <Mark d={`M${x - 4} ${B.mid + h * 0.2} H${x + w + 4} V${y + h + 4} H${x - 4} Z`} color={deep} />
          <Mark d={`M${x + w * 0.36} ${y + h * 0.13} V${y + h * 0.3}`} color={c.art.cream} thick={8} />
        </Cut>
      </Layer>
    </Reanimated.View>
  );
}

export function GrowingBar({ level: asked, width }: { level: number; width: number }) {
  const level: BarLevel = asked >= 3 ? 3 : asked >= 2 ? 2 : asked >= 1 ? 1 : 0;
  const { c, still } = useLook();
  const dip = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (still) return;
    dip.value = withDelay(B.landMs, withSequence(withTiming(B.dip, { duration: B.dipMs }), withSpring(0, focus.hop)));
  }, [dip, level, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: dip.value }] }));
  const { art } = c;
  return (
    <View style={{ width, height: (width * B.height) / B.width }} testID={`growing-bar-${level}`} pointerEvents="none">
      <Reanimated.View style={[StyleSheet.absoluteFill, motion]}>
        <View style={StyleSheet.absoluteFill}>
          <Layer width={width}>
            <Cut d={block(6, 79, 328, 22, 9)} fill={art.skyDeep}><Mark d="M0 74 H340 V87 H0 Z" color={art.sky} /></Cut>
            <Cut d={block(122, 75, 96, 30, 8)} fill={art.sunDeep}>
              <Mark d="M144 72 V108 M161 72 V108 M178 72 V108 M195 72 V108" color={art.tomatoDeep} thick={5} />
            </Cut>
          </Layer>
        </View>
        {([-1, 1] as const).map((side) => [2, 1, 0].map((index) => <Plate key={`${side}${index}`} index={index} side={side} level={level} width={width} />))}
      </Reanimated.View>
    </View>
  );
}
