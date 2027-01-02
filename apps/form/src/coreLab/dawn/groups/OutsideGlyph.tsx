// A few plain line icons this page needs beside the shared set. None of them belongs to any company.
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type OutsideGlyphName = 'tall' | 'square' | 'bottom' | 'top' | 'sticker' | 'download' | 'story' | 'photo' | 'world';

export function OutsideGlyph({ name, size = 24, color }: { name: OutsideGlyphName; size?: number; color: string }) {
  const line = { stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {name === 'tall' && <Rect x={6.5} y={2.5} width={11} height={19} rx={2.5} {...line} />}
      {name === 'square' && <Rect x={4} y={4} width={16} height={16} rx={2.5} {...line} />}
      {(name === 'bottom' || name === 'top' || name === 'sticker') && <Rect x={5} y={2.5} width={14} height={19} rx={2.5} {...line} />}
      {name === 'bottom' && <Path d="M5.6 15Q9 12.6 12 14.6T18.4 14V19Q18.4 21 16.5 21H7.5Q5.6 21 5.6 19Z" fill={color} />}
      {name === 'top' && <Path d="M5.6 9Q9 11.4 12 9.4T18.4 10V5Q18.4 3 16.5 3H7.5Q5.6 3 5.6 5Z" fill={color} />}
      {name === 'sticker' && <Path d="M8 15.5A4 4 0 0 1 16 15.5ZM12 9.2V7.4M8.4 11L7.6 9.8M15.6 11L16.4 9.8" {...line} strokeWidth={1.7} />}
      {name === 'download' && <Path d="M12 3V15M7 10L12 15L17 10M4 16V18.5Q4 21 6.5 21H17.5Q20 21 20 18.5V16" {...line} />}
      {name === 'story' && <><Rect x={6} y={2.5} width={12} height={19} rx={3} {...line} /><Path d="M12 9V15M9 12H15" {...line} /></>}
      {name === 'photo' && <><Rect x={3} y={4} width={18} height={16} rx={3} {...line} /><Circle cx={9} cy={9.6} r={1.7} {...line} /><Path d="M4 18L10 13.4L13 15.6L16.4 12L21 16.4" {...line} /></>}
      {name === 'world' && <><Circle cx={12} cy={12} r={9.5} {...line} /><Path d="M2.5 12H21.5M12 2.5Q16 7 16 12T12 21.5Q8 17 8 12T12 2.5" {...line} /></>}
    </Svg>
  );
}
