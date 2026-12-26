import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { PaperFigure } from '../../features/shared/illustration';
import type { Profile } from '../contract';
import { p, Txt } from './kit';
import { settle, useBreath, useStill } from './motion';
import { u } from './setup.tokens';
import { Group, HopOn, Pick, Room, type Setup } from './setupParts';

type Avoid = Profile['avoid'];
export const avoidNames: Record<Avoid, string> = {
  none: 'Nothing right now', knees: 'Knees', back: 'Back', shoulders: 'Shoulders', pause: 'Pause training for now',
};
/** Where each part sits on the standing athlete, as a share of the figure's box, and where its bubble floats on the page. */
const parts = [
  { key: 'shoulders', x: 0.5, y: 0.315, side: 1, up: 0.13 },
  { key: 'back', x: 0.445, y: 0.44, side: -1, up: 0.36 },
  { key: 'knees', x: 0.51, y: 0.735, side: 1, up: 0.66 },
] as const;

function Spot({ size, on, color }: { size: number; on: boolean; color: string }) {
  const still = useStill();
  const breath = useBreath(on, 1800);
  const up = useSharedValue(on ? 1 : 0);
  useEffect(() => { up.value = still ? Number(on) : withSpring(Number(on), settle); }, [on, still, up]);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: up.value * (0.9 + breath.value * 0.2) }] }));
  return (
    <View style={[s.spot, { width: size, height: size }]}>
      <Animated.View style={[StyleSheet.absoluteFill, s.ring, { borderColor: color }, ring]} />
      <View style={[s.dot, { backgroundColor: on ? color : p.color.chalk }]} />
    </View>
  );
}

/** The athlete with three places to point at. The two whole answers sit underneath. */
export function BodyPicture({ profile, update }: Setup) {
  const { avoid } = profile;
  // The athlete nods at every new answer.
  const [seen, setSeen] = useState({ avoid, nods: 0 });
  if (seen.avoid !== avoid) setSeen({ avoid, nods: seen.nods + 1 });
  const choose = (value: Avoid) => () => update({ avoid: value });
  const pill = (value: Avoid, rest: string) => {
    const on = avoid === value;
    return (
      <Pick key={value} label={avoidNames[value]} checked={on} choose={choose(value)} testID={`intake-avoid-${value}`} style={[s.pill, { backgroundColor: on ? p.color.sun : rest }]}>
        {on && <Icon name="check" size={p.size.iconS} color={p.theme.ink} />}
        <Txt role="strong" center>{avoidNames[value]}</Txt>
      </Pick>
    );
  };
  return (
    <Group label="Work around" style={s.fill}>
      <Room least={u.body.least}>
        {({ width, height }) => {
          const figure = Math.min(width * u.body.wide, height * u.body.share);
          const left = width / 2 - figure * 0.5; const top = (height - figure * 0.95) / 2;
          const bubble = Math.min(u.body.bubble, width * 0.31);
          const spots = parts.map(part => {
            const at = { x: left + figure * part.x, y: top + figure * part.y };
            const y = top + figure * part.up;
            const edge = part.side > 0 ? width - bubble - p.space.ml : p.space.ml;
            return { ...part, at, y, edge, join: part.side > 0 ? edge + p.space.s : edge + bubble - p.space.s };
          });
          return (
            <>
              <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
                <Circle cx={width / 2} cy={top + figure * 0.5} r={figure * 0.42} fill={p.color.skyBed} />
                <Path d={`M${width * 0.12} ${top + figure * 0.945}Q${width / 2} ${top + figure * 0.9} ${width * 0.88} ${top + figure * 0.945}`} stroke={p.color.sky} strokeWidth={12} strokeLinecap="round" fill="none" />
              </Svg>
              <View pointerEvents="none" style={[s.absolute, { left, top }]}>
                <PaperFigure decorative movement="stand" size={figure} reaction={{ kind: 'nod', key: seen.nods }} />
              </View>
              <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
                {spots.map(spot => <Path key={spot.key} d={`M${spot.join} ${spot.y}Q${(spot.join + spot.at.x) / 2} ${spot.y} ${spot.at.x} ${spot.at.y}`} fill="none"
                  stroke={avoid === spot.key ? p.color.sun : p.theme.ink} strokeOpacity={avoid === spot.key ? 1 : 0.35} strokeWidth={avoid === spot.key ? 5 : 2.5} strokeLinecap="round" strokeDasharray={avoid === spot.key ? undefined : '1 7'} />)}
              </Svg>
              {spots.map(spot => {
                const on = avoid === spot.key;
                return (
                  <View key={spot.key} style={StyleSheet.absoluteFill} pointerEvents="box-none">
                    <View pointerEvents="none" style={[s.absolute, { left: spot.at.x - u.body.ring / 2, top: spot.at.y - u.body.ring / 2 }]}><Spot size={u.body.ring} on={on} color={p.color.sun} /></View>
                    <Pick label={avoidNames[spot.key]} checked={on} choose={choose(spot.key)} testID={`intake-avoid-${spot.key}`}
                      style={[s.absolute, { top: spot.y - u.units.rail / 2, minWidth: bubble }, spot.side > 0 ? { right: p.space.ml } : { left: p.space.ml }]}>
                      <HopOn on={on}>
                        <View style={[s.bubble, { backgroundColor: on ? p.color.sun : p.theme.card, borderColor: on ? p.color.sun : p.color.skyBed }]}>
                          <Txt role="strong" center>{avoidNames[spot.key]}</Txt>
                        </View>
                      </HopOn>
                    </Pick>
                  </View>
                );
              })}
            </>
          );
        }}
      </Room>
      <View style={s.whole}>
        {pill('none', p.theme.soft)}
        {pill('pause', p.color.clear)}
      </View>
    </Group>
  );
}

const s = StyleSheet.create({
  fill: { flexGrow: 1, gap: p.space.m },
  absolute: { position: 'absolute' },
  spot: { alignItems: 'center', justifyContent: 'center' },
  ring: { borderRadius: u.body.ring, borderWidth: u.progress.rim + 1 },
  dot: { width: u.body.spot * 0.6, height: u.body.spot * 0.6, borderRadius: u.body.spot, borderWidth: u.progress.rim - 1, borderColor: p.theme.ink },
  bubble: { minHeight: u.units.rail, borderRadius: p.radius.pill, borderWidth: u.progress.rim - 1, paddingHorizontal: p.space.ml, alignItems: 'center', justifyContent: 'center' },
  whole: { gap: p.space.xxs },
  pill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: p.space.xs, minHeight: p.size.touch, borderRadius: p.radius.pill, paddingHorizontal: p.space.m, paddingVertical: p.space.s, flexGrow: 1 },
});
