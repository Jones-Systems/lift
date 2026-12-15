import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import type { Theme } from '../../contract';

const width = 320;
const baseline = 106;
type Mark = { x: number; y: number; latest: boolean };
type ArtProps = { theme: Theme; marks: Mark[] };

function Daybreak({ theme, marks }: ArtProps) {
  const path = marks.map(({ x, y }, i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
  const end = marks[marks.length - 1];
  return (
    <G>
      <Path d={`${path}V${baseline}H${marks[0].x}Z`} fill="#CEEEEA" />
      <Path d="M0 89Q46 65 110 88T235 83Q276 72 320 91V106H0Z" fill="#FFE4AD" />
      <Path d="M0 97Q53 83 115 97T239 97Q280 86 320 94V106H0Z" fill="#F9BB82" />
      <Path d={path} fill="none" stroke={theme.ink} strokeWidth={3} strokeLinejoin="round" />
      {marks.map(({ x, y, latest }) => (
        <G key={x}>
          <Path d={`M${x} ${y}V${baseline}`} stroke={theme.ink} strokeDasharray="2 4" />
          <Circle cx={x} cy={y} r={latest ? 8 : 5} stroke={theme.ink} strokeWidth={2.5}
            fill={latest ? '#FFCD52' : theme.card} />
        </G>
      ))}
      <G transform={`translate(${end.x} ${end.y})`}>
        {[0, 45, 90, 135].map(angle => (
          <Path key={angle} d="M0 -11V-13M0 11V13" transform={`rotate(${angle})`}
            stroke={theme.ink} strokeWidth={2} strokeLinecap="round" />
        ))}
      </G>
    </G>
  );
}

function Track({ theme, marks }: ArtProps) {
  const bar = Math.min(50, width / marks.length * 0.64);
  return (
    <G>
      <Path d="M0 22H320M0 50H320M0 78H320M0 106H320" stroke={theme.line} strokeWidth={1.5} />
      {marks.map(({ x, y, latest }) => (
        <G key={x} transform={`translate(${x - bar / 2} ${y})`}>
          <Rect width={bar} height={baseline - y} rx={3} fill={latest ? theme.action : theme.ink} />
          {baseline - y > 19 && (
            <Path d={`M0 10L${bar} 2V9L0 17Z`} fill={latest ? '#FFCE56' : '#B5E4EB'} />
          )}
          {latest && <Path d="M-7 -14H7L0 -5Z" transform={`translate(${bar / 2} 0)`} fill={theme.action} />}
        </G>
      ))}
    </G>
  );
}

function Meadow({ theme, marks }: ArtProps) {
  return (
    <G>
      <Path d="M0 103Q47 85 112 99T215 98Q266 85 320 102V106H0Z" fill="#D7E7C4" />
      {marks.map(({ x, y, latest }) => (
        <G key={x} transform={`translate(${x} ${y})`}>
          <Path d={`M0 0V${baseline - y}`} stroke={theme.ink} strokeWidth={latest ? 4 : 2.5} />
          {baseline - y > 30 && <Path d="M0 30Q-13 30 -12 17Q0 18 0 30Z" fill={theme.action} />}
          {baseline - y > 51 && <Path d="M0 51Q0 37 13 37Q13 50 0 51Z" fill="#739F6B" />}
          {latest && [0, 60, 120, 180, 240, 300].map(angle => (
            <Circle key={angle} cy={-8} r={5} transform={`rotate(${angle})`} fill="#EF9253" />
          ))}
          <Circle r={latest ? 6 : 5} fill={latest ? '#FFDF70' : theme.card} stroke={theme.ink} strokeWidth={2.5} />
        </G>
      ))}
    </G>
  );
}

export function TrendArt({ theme, values }: { theme: Theme; values: readonly number[] }) {
  const peak = Math.max(...values) || 1;
  const marks = values.map((value, i) => ({
    x: (i + 0.5) * width / values.length, y: baseline - 84 * value / peak, latest: i === values.length - 1,
  }));
  const Art = theme.id === 'dawn' ? Daybreak : theme.id === 'pace' ? Track : Meadow;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width: '100%', aspectRatio: width / 122 }}>
      <Svg width="100%" height="100%" viewBox="0 0 320 122">
        <Art theme={theme} marks={marks} />
      </Svg>
    </View>
  );
}
