// What someone has beside them when they start on their own: a mug of tea, and a notebook with reading glasses on it.
import { memo } from 'react';
import Svg, { Ellipse, Path } from 'react-native-svg';

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const Mug = memo(function Mug({ size }: { size: number }) {
  return (
    <Svg width={size} height={size * 1.2} viewBox="0 0 60 72">
      <Path d="M25 18C22 13 28 10 25 4M33 18C30 13 36 10 33 4" {...line} stroke="#FFFFFF" strokeWidth={1.4} opacity={0.6} />
      <Path d="M43 34C57 31 57 54 41 54" {...line} stroke="#2E5B4A" strokeWidth={4.4} />
      <Path d="M9 24C9 48 10 62 14 72L43 72C47 62 48 48 48 24Z" fill="#3E6E5B" />
      <Path d="M9 24C9 48 10 62 14 72L24 72C19 58 18 42 18 24Z" fill="#2E5B4A" opacity={0.6} />
      <Ellipse cx={28.5} cy={24} rx={19.5} ry={4.4} fill="#E9E0CB" />
      <Ellipse cx={28.5} cy={24.6} rx={16.4} ry={3.2} fill="#8A5333" />
    </Svg>
  );
});

export const Notebook = memo(function Notebook({ size }: { size: number }) {
  return (
    <Svg width={size} height={size * 0.44} viewBox="0 0 82 36">
      <Path d="M6 21L76 19C79 19 80 21 80 23L80 32C80 34.6 78 36 76 36L6 36C3 36 2 34 2 31L2 25C2 22 3.6 21 6 21Z" fill="#8F4634" />
      <Path d="M5 24.4L79 23L79 31.6L5 32.6Z" fill="#F4ECDA" />
      <Path d="M5 27.2L79 25.8M5 29.8L79 28.8" {...line} stroke="#D8CDB4" strokeWidth={0.8} />
      <Path d="M5 21L76 19C78 19 79.4 20.4 79.6 23L4 24.6C3.6 22.6 4 21 5 21Z" fill="#B4604A" />
      <Path d="M22 11.4C22 8 25 6.4 30 6.4C35 6.4 38 8 38 11.4C38 16 35 19 30 19C25 19 22 16 22 11.4ZM44 11C44 7.6 47 6 52 6C57 6 60 7.6 60 11C60 15.6 57 18.6 52 18.6C47 18.6 44 15.6 44 11Z" fill="#FFFFFF" fillOpacity={0.35} stroke="#5A4633" strokeWidth={1.7} />
      <Path d="M38 10.6Q41 8.6 44 10.4M22 11C20 12 18 15 16.4 19.6M60 10.6C62.6 11.6 65 14.4 67 18.6" {...line} stroke="#5A4633" strokeWidth={1.7} />
    </Svg>
  );
});
