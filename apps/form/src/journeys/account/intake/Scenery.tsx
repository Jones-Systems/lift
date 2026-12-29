import { View, useWindowDimensions } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useId } from 'react';
import type { Direction } from '../../port';
import { Athlete } from '../../athlete/Athlete';
import { field, tones } from '../../harbor/tone.tokens';
import { palettes, sheets, size, white } from './tokens';

type SceneProps = { variant: Direction };
const decorative = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

/** Tempo's mark beside the name. Harbor uses the name alone. */
export function Mark({ variant }: SceneProps) {
  if (variant === 'harbor') return null;
  const c = palettes.tempo;
  return (
    <Svg width={size.navMark} height={size.navMark} viewBox="0 0 36 36" {...decorative}>
      <Path d="M1 29 12 7h22l-4 8H17l-1.5 3H27l-3.5 7H12l-2 4Z" fill={c.near} />
      <Path d="M27 24h7l-3 6h-7Z" fill={c.spark} />
    </Svg>
  );
}

/** Harbor's daylight page color, the same one its everyday pages stand on. */
export function Ground({ variant }: SceneProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  if (variant !== 'harbor') return null;
  const [from, to] = tones.day.field;
  return (
    <View style={sheets.harbor.art} pointerEvents="none" {...decorative}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <Stop offset={0} stopColor={from} />
            <Stop offset={field.settle} stopColor={to} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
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

/** Tempo's picture. Harbor shows its 3D person in the practice set and leaves the sign-in page to the words. */
export function Scene({ practice = false, playing = false, phase }: { practice?: boolean; playing?: boolean; phase?: number }) {
  const { fontScale } = useWindowDimensions();
  const s = sheets.tempo;
  return (
    <View style={[s.hero, { height: practice ? size.stage : fontScale > size.largeScale ? size.compactArt : size.hero }]}>
      <View style={s.art} pointerEvents="none" {...decorative}>
        {practice ? <View style={s.floor} /> : <Track />}
      </View>
      <Athlete movement="bodyweight-squat" variant="tempo" playing={playing} phase={phase}
        label="Bodyweight squat. The athlete bends at the hips and knees, then stands tall again." />
    </View>
  );
}
