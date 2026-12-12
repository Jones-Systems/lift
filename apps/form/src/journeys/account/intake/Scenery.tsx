import { View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useId } from 'react';
import type { Direction } from '../../port';
import { Athlete } from '../../athlete/Athlete';
import { palettes, sheets, size, white } from './tokens';

type SceneProps = { variant: Direction };
const decorative = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

export function Mark({ variant }: SceneProps) {
  const c = palettes[variant];
  return (
    <Svg width={size.navMark} height={size.navMark} viewBox="0 0 36 36" {...decorative}>
      {variant === 'harbor' ? <>
        <Path d="M4 19a14 14 0 0 1 28 0Z" fill={c.spark} />
        <Path d="M3 23Q10 20 18 23T33 23 M7 29Q12 27 18 29T29 29" stroke={c.action} strokeWidth={3} strokeLinecap="round" fill="none" />
      </> : <>
        <Path d="M1 29 12 7h22l-4 8H17l-1.5 3H27l-3.5 7H12l-2 4Z" fill={c.near} />
        <Path d="M27 24h7l-3 6h-7Z" fill={c.spark} />
      </>}
    </Svg>
  );
}

function Shore() {
  const c = palettes.harbor;
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width="100%" height="100%" viewBox="0 0 402 242" preserveAspectRatio="xMidYMid slice" {...decorative}>
      <Defs>
        <LinearGradient id={id} x1="0%" x2="0%" y1="0%" y2="100%">
          <Stop offset={0} stopColor={c.canvas} />
          <Stop offset={0.52} stopColor={c.light} />
          <Stop offset={1} stopColor={c.canvas} />
        </LinearGradient>
      </Defs>
      <Rect width={402} height={242} fill={`url(#${id})`} />
      <Circle cx={125} cy={100} r={67} fill={c.spark} />
      <Path d="M0 83Q50 91 85 105T174 115Q267 111 311 86T402 62V154H0Z" fill={c.distant} />
      <Path d="M0 108Q58 116 100 134L0 141ZM402 82Q340 96 316 116T230 138H402Z" fill={c.near} />
      <Path d="M0 135H402V242H0Z" fill={c.sea} />
      <G fill="none" strokeLinecap="round" stroke={white} strokeWidth={2}>
        <Path d="M72 141h109m-62 7h41m-77 9h45m37 6h6m-72 6h54m157-29h68m-84 8h16m-49 13h59M0 165h50" />
        <Path d="M68 146h21m-26 21h12m55-12h22m-29 27h20" stroke={c.light} strokeWidth={4} />
      </G>
      <Path d="M402 100Q346 125 342 141H402ZM0 143Q107 166 183 198H0Z" fill={c.action} />
      <Path d="M0 163Q84 180 188 178T402 162V242H0Z" fill={c.light} />
      <Path d="M0 194Q158 223 402 186V242H0Z" fill={c.canvas} />
      <G fill="none" stroke={c.ink} strokeLinecap="round" strokeWidth={2}>
        <Path d="M291 51q8-1 13 6 4-8 12-9m11-12q6-1 10 4 3-6 9-7" />
      </G>
    </Svg>
  );
}

function Track() {
  const c = palettes.tempo;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 402 242" preserveAspectRatio="xMidYMid slice" {...decorative}>
      <Path d="M-13 65C98 45 101 183 229 139S337 5 423 39" stroke={c.sea} strokeWidth={66} fill="none" />
      <Path d="M-14 167C85 24 135 48 200 93C282 150 335 164 411 43" stroke={c.near} strokeWidth={46} fill="none" />
      <Path d="M-14 152C88 13 133 36 203 82C296 143 339 136 411 17" stroke={white} strokeWidth={3} fill="none" />
      <Path d="M-14 188C85 41 132 69 194 110C291 173 342 186 415 66" stroke={c.pressed} strokeWidth={6} fill="none" />
      <Path d="M22 87 38 60h8L30 87Zm13 0 16-27h8L43 87Zm292 83 16-27h8l-16 27Z" fill={c.spark} />
      <Ellipse cx={199} cy={209} rx={133} ry={16} fill={c.wash} />
    </Svg>
  );
}

export function Scene({ variant, practice = false, playing = false, phase }: SceneProps & {
  practice?: boolean; playing?: boolean; phase?: number;
}) {
  const { fontScale } = useWindowDimensions();
  const s = sheets[variant];
  return (
    <View style={[s.hero, { height: practice ? size.stage : fontScale > size.largeScale ? size.compactArt : size.hero }]}>
      <View style={s.art} pointerEvents="none" {...decorative}>
        {practice ? <View style={s.floor} /> : variant === 'harbor' ? <Shore /> : <Track />}
      </View>
      <Athlete movement="bodyweight-squat" variant={variant} playing={playing} phase={phase}
        label="Bodyweight squat. The athlete bends at the hips and knees, then stands tall again." />
    </View>
  );
}
