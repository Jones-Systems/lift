import { useWindowDimensions } from 'react-native';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTextScale } from '../../../variants/a/theme';
import { k } from './tokens';

/** Room to keep clear at the top and bottom, and how much there is to use. A small phone has no camera cut-out. */
export function useRoom(): { top: number; bottom: number; tall: boolean; large: boolean } {
  const frame = useSafeAreaFrame(), window = useWindowDimensions(), inset = useSafeAreaInsets(), { fontScale } = useTextScale(), high = Math.min(frame.height, window.height), small = high < k.tiny;
  return { top: small ? k.radius : inset.top, bottom: small ? k.slide : Math.max(inset.bottom, k.radius), tall: high >= k.tall, large: fontScale >= k.largeText };
}
