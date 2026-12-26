// How much someone has trained, as plates on a bar resting in a rack. Each answer slides one more pair of plates onto
// the sleeves; the pair already there becomes a heavier one, and the bar gives a little in its hooks.
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { useLook } from '../look';
import { focus } from '../tokens';
import { bar as B, steel } from './arttokens';
import { Cut, Mark, PenProvider } from './pen';
import { block } from './shapes';

type BarLevel = 0 | 1 | 2 | 3;

const CENTRE = B.width / 2;

/** How far from the middle a plate sits, and how much of its full size it shows, at a level. */
function seat(plate: number, level: BarLevel, park: number) {
  const thick = B.thick[plate][level];
  const inner = B.thick.slice(0, plate).reduce<number>((sum, one) => sum + (one[level] ? one[level] + B.gap : 0), B.collar);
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
  const [main, edge] = [[c.art.plumDeep, c.art.plum], [c.art.skyDeep, c.art.sky], [c.art.tomatoDeep, c.art.tomato]][index];
  const w = B.thick[index][3], h = B.tall[index][3];
  const x = CENTRE - w / 2, y = B.mid - h / 2;
  return (
    <Reanimated.View style={[StyleSheet.absoluteFill, motion]}>
      <Layer width={width} shown={to.sy}>
        <Cut d={block(x, y, w, h, 3)} fill={main}>
          <Mark d={`M${x + 2.6} ${y - 4} V${y + h + 4} M${x + w - 2.6} ${y - 4} V${y + h + 4}`} color={edge} thick={1.5} />
          <Mark d={`M${x - 2} ${B.mid + h * 0.28} H${x + w + 2} V${y + h + 4} H${x - 2} Z`} color={c.art.shade} />
        </Cut>
      </Layer>
    </Reanimated.View>
  );
}

const KNURL = [116, 122, 128, 134, 140, 146, 152, 184, 190, 196, 202, 208, 214, 220].map((x) => `M${x} 83.5 L${x + 6} 76.5 M${x} 76.5 L${x + 6} 83.5`).join(' ');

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
  const posts = [CENTRE - 84, CENTRE + 84];
  return (
    <View style={{ width, height: (width * B.height) / B.width }} testID={`growing-bar-${level}`} pointerEvents="none">
      <View style={StyleSheet.absoluteFill}>
        <Layer width={width}>
          {posts.map((x) => (
            <Cut key={x} d={block(x - 6, 22, 12, 152, 1.5)} fill={art.skyDeep}>
              <Mark d={[32, 44, 56, 104, 116, 128, 140, 152].map((y) => `M${x} ${y} V${y + 0.1}`).join(' ')} color={art.sky} thick={3.4} />
            </Cut>
          ))}
          {posts.map((x) => <Cut key={`f${x}`} d={block(x - 26, 171, 52, 6, 1.5)} fill={art.skyDeep} />)}
        </Layer>
      </View>
      <Reanimated.View style={[StyleSheet.absoluteFill, motion]}>
        <View style={StyleSheet.absoluteFill}>
          <Layer width={width}>
            <Cut d={block(70, B.mid - 4, 200, 8, 1.5)} fill={steel.main}><Mark d={`M60 ${B.mid + 1} H280 V${B.mid + 6} H60 Z`} color={steel.deep} /></Cut>
            <Mark d={KNURL} color={steel.dark} thick={0.9} />
            {([-1, 1] as const).map((side) => (
              <Cut key={side} d={block(side < 0 ? 4 : CENTRE + 99, B.mid - 6.5, 67, 13, 2)} fill={steel.light}><Mark d={`M0 ${B.mid + 2} H340 V${B.mid + 10} H0 Z`} color={steel.main} /></Cut>
            ))}
            {([-1, 1] as const).map((side) => <Cut key={`c${side}`} d={block(CENTRE + side * 96 - 4, B.mid - 11, 8, 22, 2)} fill={steel.main} />)}
          </Layer>
        </View>
        {([-1, 1] as const).map((side) => [2, 1, 0].map((index) => <Plate key={`${side}${index}`} index={index} side={side} level={level} width={width} />))}
      </Reanimated.View>
      <View style={StyleSheet.absoluteFill}>
        <Layer width={width}>
          {posts.map((x) => <Cut key={x} d={`M${x - 9} ${B.mid + 14} V${B.mid + 5} H${x + 8} V${B.mid - 5} H${x + 12} V${B.mid + 10} L${x + 6} ${B.mid + 14} Z`} fill={steel.dark} />)}
        </Layer>
      </View>
    </View>
  );
}
