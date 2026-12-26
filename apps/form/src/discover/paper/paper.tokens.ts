import { StyleSheet } from 'react-native';
import { space } from '../theme.tokens';

export const p = StyleSheet.create({
  cutout: { position: 'absolute' },
  pin: { transformOrigin: 'top' },
  tapInner: { flexGrow: 1 },
  dim: { opacity: 0.45 },
  snip: { position: 'absolute', top: '50%', left: '50%', width: 0, height: 0, zIndex: 5 },
  ring: { position: 'absolute', width: 56, height: 56, marginLeft: -28, marginTop: -28, borderRadius: 28, borderWidth: 2 },
  button: { minHeight: 54, borderRadius: 27, paddingHorizontal: 24, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  chip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 15, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 7 },
  round: { width: space.target, height: space.target, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start' },
});
