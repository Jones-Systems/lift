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
    <Path d={JETTY.posts} stroke={mix(p.woodShade, p.shadow, 0.3)} strokeWidth={1.7} strokeLinecap="round" />
    <Path d={JETTY.side} fill={mix(p.woodShade, p.shadow, 0.15)} /><Path d={JETTY.deck} fill={mix(p.wood, p.path, 0.4)} />
    <Path d={JETTY.planks} stroke={p.woodShade} strokeWidth={0.5} opacity={0.6} /><Path d={JETTY.far} fill={mix(p.wood, p.hillMid, 0.3)} />
  </>
);

const hullBox: Box = { x: 141, y: 20, w: 31, h: 15 };
const hull = (p: Palette) => (
  <>
    <Path d="M144.6 28.8Q156 31.8 168.6 28.8L166 32.4Q156 34.4 147 32.4Z" fill={mix(p.lake, p.shadow, 0.35)} opacity={0.4} />
    <Path d="M142.6 23.4Q156 26.8 170.4 22.4Q168.6 28.8 163.8 29.6H149.2Q144.4 29 142.6 23.4Z" fill={mix(p.coral, p.clay, 0.35)} />
    <Path d="M142.6 23.4Q156 26.8 170.4 22.4L169.8 24.2Q156 28.4 143.2 25Z" fill={mix(p.wood, p.cloud, 0.5)} />
  </>
);
const shipped = (p: Palette) => <Path d="M150 25L163.4 21.2" stroke={mix(p.woodShade, p.wood, 0.3)} strokeWidth={0.9} strokeLinecap="round" />;
const rowerBox: Box = { x: 150, y: 14, w: 12, h: 13 };
const rower = (p: Palette) => (
  <>
    <Path d="M153.2 25.4C152.9 21.8 153.5 19.9 155.1 19.8C156.8 19.8 157.3 21.7 157.2 25.4Z" fill={mix(p.teal, p.leafDeep, 0.25)} />
    <Path d="M155.4 21.2L159.8 22.8" stroke={mix(p.teal, p.leafDeep, 0.5)} strokeWidth={1.3} strokeLinecap="round" />
    <Ellipse cx={155.4} cy={17.8} rx={1.25} ry={1.45} fill={mix(p.wood, p.wallLight, 0.42)} />
    <Path d="M152.9 17.2H157.9M154.1 16.9C154.2 15 156.7 15 156.8 16.9Z" stroke={mix(p.path, p.wood, 0.25)} strokeWidth={0.8} fill={mix(p.path, p.wood, 0.25)} strokeLinecap="round" />
  </>
);
const oarBox: Box = { x: 144, y: 20, w: 18, h: 12 };
const oar = (p: Palette) => (
  <><Path d="M160.6 22L149.4 28.6" stroke={mix(p.wood, p.path, 0.3)} strokeWidth={0.9} strokeLinecap="round" /><Path d="M150.6 27.2L146.4 30.6L148.2 30.4L151.4 28.4Z" fill={mix(p.wood, p.path, 0.45)} /></>
);
const GUNWALE = [(156.6 - oarBox.x) / oarBox.w, (24.3 - oarBox.y) / oarBox.h] as const;
const wakeBox: Box = { x: 104, y: 26, w: 46, h: 20 };
const WAKE = [glint(141, 31, 16, 0.8), glint(133, 34, 22, 0.9), glint(122, 38, 26, 1)].join('');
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
