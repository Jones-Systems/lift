import Svg, { Path } from 'react-native-svg';
import { Icon, type IconName } from '../../../features/shared/icons';

export type GlyphName = IconName | 'book';

/** The shared icons plus an open book, which stands for just reading along. */
export function Glyph({ name, size, color }: { name: GlyphName; size: number; color: string }) {
  if (name !== 'book') return <Icon name={name} size={size} color={color} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d="M12 7.5Q9 4.5 3 4.5V18Q9 18 12 20.5Q15 18 21 18V4.5Q15 4.5 12 7.5V20.5M6 9Q8 9.2 9.2 10M6 13Q8 13.2 9.2 14M18 9Q16 9.2 14.8 10M18 13Q16 13.2 14.8 14"
        fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
