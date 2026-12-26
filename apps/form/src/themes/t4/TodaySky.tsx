// The strip of sky behind the status bar, so a screen's landscape or map reaches the very top of the phone.
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRoom } from '../t3t4-core/app';
import { size } from './tokens';

/** Paints the shell's own top inset in the colour the screen starts with. Place it after `Page`. */
export function StatusBand({ color }: { color: string }) {
  const { tall } = useRoom();
  const insets = useSafeAreaInsets();
  const top = Platform.OS === 'web' ? (tall ? size.topTall : size.topShort) : insets.top;
  return <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: -top, height: top + size.hair, backgroundColor: color }} />;
}
