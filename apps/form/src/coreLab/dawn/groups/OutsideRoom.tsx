// A drawn room in the morning. It only holds the place where someone's own photo goes, and is never offered as one.
import { useId } from 'react';
import { Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { room } from './outside.tokens';

function Dumbbell({ turn }: { turn: string }) {
  return (
    <G transform={turn}>
      <Ellipse cx={0} cy={17} rx={50} ry={7} fill={room.shade} opacity={0.28} />
      <Rect x={-26} y={-4} width={52} height={8} rx={4} fill={room.ironShine} />
      {[-1, 1].map(side => (
        <G key={side} transform={`scale(${side} 1)`}>
          <Rect x={18} y={-17} width={13} height={34} rx={5} fill={room.ironLight} />
          <Rect x={29} y={-21} width={15} height={42} rx={6} fill={room.iron} />
          <Path d="M33 -14V8" stroke={room.ironShine} strokeWidth={2.4} strokeLinecap="round" opacity={0.8} />
        </G>
      ))}
    </G>
  );
}

export function SampleRoom() {
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  return (
    <G>
      <Defs>
        <LinearGradient id={`room-wall${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={room.wall} /><Stop offset="0.5" stopColor={room.wallLight} /><Stop offset="1" stopColor={room.wallShade} />
        </LinearGradient>
        <LinearGradient id={`room-floor${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={room.floorLight} /><Stop offset="1" stopColor={room.floor} />
        </LinearGradient>
        <LinearGradient id={`room-sky${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={room.sky} /><Stop offset="1" stopColor={room.skyLow} />
        </LinearGradient>
        <LinearGradient id={`room-mat${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={room.matLight} /><Stop offset="1" stopColor={room.mat} />
        </LinearGradient>
        <LinearGradient id={`room-light${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={room.light} stopOpacity={0.62} /><Stop offset="1" stopColor={room.light} stopOpacity={0} />
        </LinearGradient>
        <RadialGradient id={`room-edge${id}`} cx="45%" cy="45%" r="75%">
          <Stop offset="0.55" stopColor={room.shade} stopOpacity={0} /><Stop offset="1" stopColor={room.shade} stopOpacity={0.34} />
        </RadialGradient>
      </Defs>
      <Rect width={360} height={350} fill={`url(#room-wall${id})`} />
      <Rect y={346} width={360} height={294} fill={`url(#room-floor${id})`} />
      <G stroke={room.floorLine} strokeWidth={1.3} opacity={0.42}>
        <Path d="M0 376H360M0 414H360M0 462H360M0 522H360M0 594H360M70 346L54 376M210 346L214 376M300 346L316 376M120 376L106 414M262 376L276 414M30 414L4 462M180 414L180 462M330 414L352 462M100 462L76 522M268 462L286 522M190 522L192 594M20 522L-10 594" fill="none" />
      </G>
      <Rect y={336} width={360} height={12} fill={room.skirting} />
      {/* The window, and a morning outside it. */}
      <G>
        <Rect x={40} y={70} width={164} height={206} rx={5} fill={room.frameShade} />
        <Rect x={36} y={66} width={164} height={206} rx={5} fill={room.frame} />
        <Rect x={46} y={76} width={144} height={186} fill={`url(#room-sky${id})`} />
        <Path d="M46 216Q74 190 104 208T158 196T190 206V262H46Z" fill={room.treeFar} />
        <Path d="M46 238Q62 214 84 230Q102 206 126 232Q148 220 164 236T190 232V262H46Z" fill={room.tree} />
        <Path d="M114 76H122V262H114ZM46 162H190V170H46Z" fill={room.frame} />
        <Rect x={28} y={268} width={180} height={12} rx={4} fill={room.frame} />
      </G>
      <Path d="M206 84L360 190V344L150 640H0V500L206 262Z" fill={`url(#room-light${id})`} />
      {/* A plant on the sill side, and a stool with a towel and a bottle. */}
      <G>
        <Ellipse cx={292} cy={372} rx={52} ry={9} fill={room.shade} opacity={0.26} />
        <Path d="M262 292L252 370M322 292L332 370M292 292V366" stroke={room.stool} strokeWidth={8} strokeLinecap="round" />
        <Rect x={244} y={280} width={96} height={15} rx={7} fill={room.stool} />
        <Path d="M252 281Q250 264 262 264H300Q308 264 307 281Z" fill={room.towel} /><Path d="M252 281Q252 272 262 272H307V281Z" fill={room.towelFold} />
        <Rect x={314} y={226} width={20} height={55} rx={8} fill={room.bottle} /><Rect x={317} y={216} width={14} height={13} rx={4} fill={room.bottleCap} />
        <Path d="M320 240V270" stroke={room.light} strokeWidth={3} strokeLinecap="round" opacity={0.6} />
      </G>
      <G transform="translate(18 300)">
        <Ellipse cx={18} cy={64} rx={36} ry={8} fill={room.shade} opacity={0.26} />
        <Path d="M16 18Q-26 -6 -20 -46Q14 -30 16 18M20 16Q8 -46 36 -74Q56 -30 20 16M22 20Q36 -18 66 -22Q60 14 22 20" fill={room.leaf} />
        <Path d="M16 18Q-8 -14 -20 -46M20 16Q26 -34 36 -74M22 20Q44 -6 66 -22" stroke={room.leafLight} strokeWidth={2} fill="none" />
        <Path d="M-8 16H46L39 64H-1Z" fill={room.pot} /><Path d="M24 16H46L39 64H26Z" fill={room.potShade} />
      </G>
      <G>
        <Path d="M92 398H312L352 530H30Z" fill={room.matEdge} transform="translate(0 5)" />
        <Path d="M92 398H312L352 530H30Z" fill={`url(#room-mat${id})`} />
        <Path d="M100 408H305L338 518H46Z" stroke={room.light} strokeWidth={1.6} fill="none" opacity={0.36} />
      </G>
      <Dumbbell turn="translate(118 428) rotate(-9)" />
      <Dumbbell turn="translate(150 474) rotate(7) scale(1.14)" />
      <Rect width={360} height={640} fill={`url(#room-edge${id})`} />
    </G>
  );
}
