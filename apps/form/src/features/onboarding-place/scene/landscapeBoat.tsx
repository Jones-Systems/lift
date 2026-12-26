// The rowing boat. Each length of session takes it further along the lake, and it stays where it was rowed to.
import { memo, useEffect, useRef } from 'react';
import { cancelAnimation, Easing, interpolate, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { Ellipse, Path } from 'react-native-svg';
import type { SessionMinutes } from '../model';
import { mix, type Palette } from '../paletteTokens';
import { Group, Holder, Lamp, span, Sprite, useIdle, usePresence } from './landscapeParts';
import { glint, walk, type Pt } from './landscapeShapes';
import { COURSE, EVENING, time as T } from './landscapeTokens';
import { useStage, type Box } from './stage';

/** Where the keel sits: moored, then along the lake to the far landing. */
const HOME = [156, 29] as const;
const WATERWAY: Pt[] = [[HOME[0], HOME[1]], [167, 24.4], [185, 17.6], [207, 10.6], [229, 4.4]];
const line = walk(WATERWAY, 6);
const AT = line.map((_, i) => i / (line.length - 1));
const XS = line.map((q) => q[0]);
const YS = line.map((q) => q[1]);

/** The two landings; drawn with the water, so the shore covers their feet. */
export const JETTY = {
  deck: 'M108 29.2L145.5 23.8L149 26.8L111 32.8Z', side: 'M111 32.8L149 26.8V28.4L111 34.4Z',
  planks: 'M120.6 27.4L124 30.8M127 26.5L130.4 29.8M133.4 25.6L136.8 28.8M139.6 24.7L143 27.8',
  posts: 'M147.8 24.6V33M136.4 29V35.6M125 31V38', far: 'M233 2.6H250V1.1H233ZM235 1.1V4.2H236.2V1.1ZM241 1.1V4.2H242.2V1.1Z',
};
export const jetty = (p: Palette) => (
  <>
    <Path d={JETTY.posts} stroke={mix(p.woodShade, p.shadow, 0.3)} strokeWidth={1.2} strokeLinecap="round" />
    <Path d={JETTY.side} fill={mix(p.woodShade, p.shadow, 0.15)} /><Path d={JETTY.deck} fill={mix(p.wood, p.path, 0.4)} />
    <Path d={JETTY.planks} stroke={p.woodShade} strokeWidth={0.5} opacity={0.6} /><Path d={JETTY.far} fill={mix(p.wood, p.hillMid, 0.3)} />
  </>
);

const hullBox: Box = { x: 141, y: 20, w: 31, h: 15 };
const hull = (p: Palette) => (
  <>
    <Path d="M144.6 28.6Q156 31 168.6 28.6L165 31.4Q156 32.8 148 31.4Z" fill={mix(p.lake, p.shadow, 0.35)} opacity={0.38} />
    <Path d="M142.4 24.3Q155 26.6 170.6 23.2Q169 28.2 164.4 29.2H149.4Q144.6 28.6 142.4 24.3Z" fill={mix(p.wood, p.clay, 0.45)} />
    <Path d="M143.4 26.2Q156 28.4 169.6 25.4" stroke={mix(p.woodShade, p.shadow, 0.15)} strokeWidth={0.35} fill="none" opacity={0.7} />
    <Path d="M142.4 24.3Q155 26.6 170.6 23.2L170.2 24.2Q155.4 27.5 142.8 25.2Z" fill={mix(p.wood, p.cloud, 0.45)} />
  </>
);
const shipped = (p: Palette) => <Path d="M149 25L163.6 22.4" stroke={mix(p.woodShade, p.wood, 0.3)} strokeWidth={0.6} strokeLinecap="round" />;
const rowerBox: Box = { x: 150, y: 14, w: 12, h: 13 };
const rower = (p: Palette) => {
  const top = mix(p.leafDeep, p.shadow, 0.2);
  return (
    <>
      <Path d="M153.8 26C153.4 23.2 153.9 20.9 155 20.8C156.2 20.8 156.8 22.4 156.8 26Z" fill={top} /><Path d="M155.3 21.9L158.8 23.4" stroke={mix(top, p.haze, 0.14)} strokeWidth={0.9} strokeLinecap="round" />
      <Ellipse cx={155.3} cy={19.4} rx={0.85} ry={1.05} fill={mix(p.wood, p.wallLight, 0.4)} /><Path d="M154.4 19.4C154.2 17.9 156.2 17.8 156.2 19C155.6 18.8 155.1 19 155 19.8Z" fill={mix(p.stoneShade, p.shadow, 0.3)} />
    </>
  );
};
const oarBox: Box = { x: 144, y: 20, w: 18, h: 12 };
const oar = (p: Palette) => (
  <><Path d="M159.4 23L149.4 28.6" stroke={mix(p.wood, p.path, 0.2)} strokeWidth={0.6} strokeLinecap="round" /><Path d="M150.6 27.6L146.8 30.3L148.2 30.2L151.2 28.4Z" fill={mix(p.wood, p.path, 0.35)} /></>
);
const GUNWALE = [(156.6 - oarBox.x) / oarBox.w, (24.3 - oarBox.y) / oarBox.h] as const;
const wakeBox: Box = { x: 104, y: 26, w: 46, h: 20 };
const WAKE = [glint(141, 31, 16, 0.5), glint(133, 34, 22, 0.55), glint(122, 38, 26, 0.6)].join('');
const wake = (p: Palette) => <Path d={WAKE} fill={p.lakeShine} opacity={0.85} />;
const lampBox: Box = { x: 156, y: 10, w: 24, h: 22 };
const bowLamp = (p: Palette) => <><Path d="M168 23V20.6" stroke={p.woodShade} strokeWidth={0.7} /><Lamp x={168} y={19.8} r={11} p={p} /></>;

export const Boat = memo(function Boat({ minutes, dusk, evening }: { minutes: SessionMinutes | null; dusk: SharedValue<number>; evening: boolean }) {
  const { calm, unit } = useStage();
  const to = minutes ? COURSE[minutes] : 0;
  const at = useSharedValue(to);
  const going = useSharedValue(0);
  const back = useSharedValue(0);
  const first = useRef(true);
  const bob = useIdle(T.boat);
  const { t: aboard, shown } = usePresence(minutes !== null, T.aboard, T.aboard);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    cancelAnimation(at);
    cancelAnimation(going);
    if (calm) { at.value = to; going.value = 0; return; }
    const way = Math.abs(to - at.value);
    if (way < 0.01) return;
    const long = T.row * (0.35 + way * 0.9);
    const move = (v: number, duration: number) => withTiming(v, { duration, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never });
    back.value = to < at.value ? 1 : 0;
    at.value = move(to, long);
    going.value = withSequence(move(1, 260), withDelay(Math.max(0, long - 760), move(0, 500), ReduceMotion.Never));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to, calm]);
  const float = useAnimatedStyle(() => {
    const y = interpolate(at.value, AT, YS);
    const surge = Math.sin(at.value * 62) * 0.7 * going.value;
    return {
      transform: [
        { translateX: (interpolate(at.value, AT, XS) - HOME[0] + surge) * unit }, { translateY: (y - HOME[1] + (bob.value - 0.5) * 0.9) * unit },
        { scale: 0.4 + (0.6 * y) / HOME[1] }, { rotate: `${(bob.value - 0.5) * 2.2}deg` },
      ],
    };
  });
  const pull = useAnimatedStyle(() => ({ opacity: aboard.value, transform: [{ rotate: `${Math.sin(at.value * 62) * 9 * going.value}deg` }] }));
  const stroke = useAnimatedStyle(() => ({ opacity: aboard.value, transform: [{ rotate: `${Math.cos(at.value * 62) * 17 * going.value - 2}deg` }] }));
  const rested = useAnimatedStyle(() => ({ opacity: 1 - aboard.value }));
  const trail = useAnimatedStyle(() => ({ opacity: going.value, transform: [{ rotate: back.value > 0.5 ? '180deg' : '0deg' }, { scaleX: 0.6 + going.value * 0.4 }] }));
  const light = useAnimatedStyle(() => ({ opacity: span(dusk.value, EVENING.boat[0], EVENING.boat[1]) }));
  return (
    <Group depth={0.6}>
      <Holder style={float} around={HOME}>
        <Sprite box={wakeBox} pivot={WAKE_PIVOT} style={trail}>{wake}</Sprite>
        {shown ? <Sprite box={rowerBox} pivot={SEAT} style={pull}>{rower}</Sprite> : null}
        <Sprite box={hullBox}>{hull}</Sprite>
        <Sprite box={hullBox} style={rested}>{shipped}</Sprite>
        {shown ? <Sprite box={oarBox} pivot={GUNWALE} style={stroke}>{oar}</Sprite> : null}
        {evening ? <Sprite box={lampBox} style={light}>{bowLamp}</Sprite> : null}
      </Holder>
    </Group>
  );
});
const SEAT = [0.45, 0.9] as const;
const WAKE_PIVOT = [(HOME[0] - wakeBox.x) / wakeBox.w, (HOME[1] - wakeBox.y) / wakeBox.h] as const;
