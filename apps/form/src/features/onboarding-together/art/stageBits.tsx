// Two small companions for someone starting on their own: a mug of tea and a bird that sits on the page's edge.
import { memo } from 'react';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const Mug = memo(function Mug({ size }: { size: number }) {
  return (
    <Svg width={size} height={size * 1.4} viewBox="0 0 60 84">
      <Path d="M22 26C18 19 27 15 23 7M35 26C31 18 40 14 36 5" {...line} stroke="#FFFFFF" strokeWidth={3.6} opacity={0.75} />
      <Path d="M44 44C60 40 60 66 42 66" {...line} stroke="#24583E" strokeWidth={6} />
      <Path d="M8 34C8 60 10 74 16 84L42 84C48 74 50 60 50 34Z" fill="#0B6957" />
      <Path d="M8 34C8 60 10 74 16 84L26 84C20 70 19 52 19 34Z" fill="#3F8560" opacity={0.7} />
      <Ellipse cx={29} cy={34} rx={21} ry={5.5} fill="#FFF1DC" />
      <Ellipse cx={29} cy={35} rx={17} ry={3.8} fill="#A65A2E" />
      <Path d="M10 56L17 62L24 56L31 62L38 56L48 63" {...line} stroke="#FFCE5B" strokeWidth={3.4} />
    </Svg>
  );
});

export const Bird = memo(function Bird({ size }: { size: number }) {
  return (
    <Svg width={size * 1.2} height={size} viewBox="0 0 72 60">
      <Path d="M50 34C60 32 68 26 72 18C72 34 64 46 52 48Z" fill="#294F67" />
      <Path d="M30 54L29 60M38 54L38 60" {...line} stroke="#AE740E" strokeWidth={2.6} />
      <Path d="M8 24C8 12 18 5 28 7C38 9 42 18 48 24C58 32 58 46 46 52C34 58 16 56 11 44C8 37 8 30 8 24Z" fill="#6B9DB8" />
      <Path d="M10 30C12 44 20 54 36 55C24 58 14 54 11 44C9 38 9 34 10 30Z" fill="#FFF1DC" />
      <Path d="M10 30C14 40 24 50 40 54C26 58 14 54 11 44C9 38 9 34 10 30Z" fill="#FFF1DC" />
      <Path d="M28 28C38 26 50 32 52 42C44 48 30 44 28 28Z" fill="#467C9B" />
      <Path d="M8 20L0 24L8 27Z" fill="#F6B638" />
      <Circle cx={18} cy={19} r={2.8} fill="#24150F" /><Circle cx={19} cy={18} r={0.9} fill="#FFFFFF" />
      <Ellipse cx={20} cy={27} rx={4} ry={2.6} fill="#EC8758" opacity={0.55} />
    </Svg>
  );
});
