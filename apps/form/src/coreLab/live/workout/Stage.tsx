import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import type { Theme } from '../../contract';
import { StudioFloor, StudioProps, WindowLight } from '../../dawn/Studio';
import { MeadowEdge, Sky, Swifts, Valley } from '../../grove/Vista';
import { colors } from '../../pace/print';

const Backdrop = memo(function Backdrop({ theme, height }: { theme: Theme; height: number }) {
  switch (theme.id) {
    case 'dawn':
      return (
        <Svg width="100%" height="100%" viewBox="0 0 400 312" preserveAspectRatio="xMidYMax meet">
          <WindowLight />
          <StudioFloor />
          <StudioProps />
        </Svg>
      );
    case 'grove':
      return (
        <>
          <Sky time="noon" height={height} />
          <Valley time="noon" />
          <View style={s.birds}><Swifts /></View>
          <MeadowEdge lush={false} />
        </>
      );
    case 'pace':
      return (
        <Svg width="100%" height="100%" viewBox="0 0 348 184" preserveAspectRatio="xMidYMid meet">
          <G transform="rotate(-12 174 92)" fill="none" strokeWidth={12}>
            <Path d="M392 128H74a36 36 0 0 1 0-72H392" stroke={colors.tomato} />
            <Path d="M392 113H74a21 21 0 0 1 0-42H392" stroke={colors.peach} />
            <Path d="M392 98H74a6 6 0 0 1 0-12H392" stroke={colors.mustard} />
          </G>
          <Circle cx={174} cy={92} r={82} fill={colors.pool} />
          <Path d="M268 117l26-84m-12 84 26-84" stroke={theme.paper} strokeWidth={5} />
          <Path d="M48 145h32m-12 8h35m-4 8h24" stroke={theme.ink} strokeWidth={3} />
        </Svg>
      );
  }
});

export function Stage({ theme, size, children }: { theme: Theme; size: number; children: ReactNode }) {
  const height = Math.round(size * 1.1);
  return (
    <View style={[s.stage, { height, backgroundColor: theme.paper, borderRadius: theme.radius }]}
      testID={`live-workout-${theme.id}`}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Backdrop theme={theme} height={height} />
      </View>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  stage: { alignSelf: 'stretch', overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  birds: { position: 'absolute', left: `${v3.percent.p21}%` as const, top: `${v3.percent.p8}%` as const, width: `${v3.percent.p13}%` as const, height: `${v3.percent.p13}%` as const },
});
