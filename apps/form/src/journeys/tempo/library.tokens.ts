import { Platform, StyleSheet } from 'react-native';
import { color, type } from './tokens';

const round = { borderRadius: 500, borderCurve: 'continuous' } as const;

export const lib = StyleSheet.create({
  field: { ...round, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingLeft: 18, paddingRight: 4, backgroundColor: color.surface },
  input: { ...type.body, flex: 1, minWidth: 0, alignSelf: 'stretch', color: color.ink, ...Platform.select({ web: { outlineStyle: 'none' } as object }) },
  filters: { marginTop: 10, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 20, marginTop: 6 },
  half: { flexBasis: '44%', flexGrow: 1, minWidth: 0, maxWidth: '50%' },
  whole: { flexBasis: '100%' },
  card: { gap: 2, minHeight: 48 },
  tile: { height: 150, borderRadius: 24, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: color.tint, marginBottom: 8 },
  picture: { position: 'absolute', top: 6, bottom: 6, left: 0, right: 0, width: '100%', height: 138 },
  none: { gap: 6, alignItems: 'flex-start', paddingVertical: 24 },
});
