// Exact sizes of the small controls every version's workout shares.
export const a = { hold: 320, line: 44, seen: 5, spare: 7, wheel: 220, near: 1.35, settle: 140, turn: 5200 } as const;
export const exact = {
  pill: { height: 54, borderRadius: 27 }, step: { width: 46, height: 54 }, line: { height: 44 }, wheel: { height: 220, borderRadius: 26 }, under: { bottom: 60 }, over: { zIndex: 5 }, far: { top: -1400, bottom: -400, left: -900, right: -900 }, mid: { top: 88, height: 44, borderRadius: 22 }, off: { opacity: 0.32 }, faint: { opacity: 0.45 }, type: { minWidth: 56, padding: 0, outlineStyle: 'none' as const, textAlign: 'center' as const }, unit: { marginTop: -3 },
} as const;
