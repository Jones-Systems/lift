// Exact sizes of the frame and the Today page the four teaching versions share.
export const k = { stage: 0.47, stageRoomy: 0.36, least: 220, days: 64, panelRise: 420, panelWait: 700 } as const;
export const sizes = {
  panel: { borderTopLeftRadius: 32, borderTopRightRadius: 32 }, grip: { width: 40, height: 5, borderRadius: 3 }, day: { width: 40, height: 40, borderRadius: 20 }, dayRing: { borderWidth: 2 }, dot: { width: 6, height: 6, borderRadius: 3 }, row: { minHeight: 64 }, hair: { height: 1 },
  tab: { gap: 2 }, tabMark: { width: 56, height: 32, borderRadius: 16 }, play: { width: 40, height: 40, borderRadius: 20 }, strip: { borderRadius: 28 }, notice: { borderRadius: 24, minHeight: 56 }, sheetTop: 44, coach: { width: 52, height: 52, borderRadius: 26 },
} as const;
