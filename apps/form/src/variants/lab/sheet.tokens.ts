import { StyleSheet } from 'react-native';

export const sheetMotion = { dragToClose: 90, flingToClose: 800, maxHeight: 0.9 } as const;
export const sheetStyles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 40, justifyContent: 'flex-end' },
  scrim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  panel: { overflow: 'hidden' },
  handleZone: { height: 26, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 44, height: 5, borderRadius: 3 },
  body: { flexShrink: 1 },
});
