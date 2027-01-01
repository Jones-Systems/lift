// Exact sizes of the shared parts. Areas keep theirs in their own `tokens.ts`.
export const part = {
  dim: { opacity: 0.7 }, off: { opacity: 0.4 }, soft: { opacity: 0.6 }, veil: { opacity: 0.35 },
  tabMark: { width: 52, height: 30, borderRadius: 15 }, tab: { gap: 2 }, round: { width: 40, height: 40, borderRadius: 20 },
  lifted: { shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }, flat: { shadowOpacity: 0 },
  track: { width: 52, height: 32, borderRadius: 16, padding: 3 }, knob: { width: 26, height: 26, borderRadius: 13 },
  slideTrack: { height: 8, borderRadius: 4 }, slideRoom: { left: 0, right: 32, top: 8, height: 32 }, slideKnob: { width: 32, height: 32, borderRadius: 16, borderWidth: 3 },
  inputTall: { minHeight: 112 }, rowWord: { maxWidth: '45%' }, line: { minHeight: 28 }, setName: { width: 48 }, setTight: { width: 38 }, setAmount: { width: 84 },
  picture: { height: 300 }, pictureSmall: { height: 230 }, firstPage: { paddingTop: 76, paddingBottom: 46 },
} as const;
