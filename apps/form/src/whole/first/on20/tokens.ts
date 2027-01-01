// The exact sizes only the chat needs, and the companies' own colors for their sign-in buttons. Everything else comes from the app.
export const z = {
  field: { minHeight: 56 }, most: 132, send: { width: 44, height: 44, borderRadius: 22 }, talk: { minHeight: 56, borderRadius: 28 },
  meter: { gap: 3 }, step: { width: 9, height: 5, borderRadius: 3 }, line: 1.5, edge: 2, bullet: { width: 6, height: 6, borderRadius: 3 }, tick: { width: 22, height: 22, borderRadius: 11 }, dotOn: 7,
  wave: { height: 84 }, bar: { width: 5, borderRadius: 3 }, bars: 40, least: 6, tall: 84, swatch: { paddingHorizontal: 3 }, sheetTop: 90, /** A question never starts lower than this share of the page, or nearer its end than this. */ askAt: 0.3, askRoom: 230, /** A long answer shows this many letters until it is opened. */ shown: 120, long: 170,
  label: { width: '38%' },
  hero: { height: 330 }, heroShort: { height: 250 }, heroPerson: { width: '52%', top: 62, bottom: 8 }, heroWords: { width: '52%', marginTop: 40 }, day: { width: 38, height: 38, borderRadius: 19 },
  brand: { height: 54 }, brandWide: { maxWidth: 358 }, brandRadius: { borderRadius: 27 }, brandIcon: { width: 22, height: 22 },
} as const;
export const brand = { facebook: '#1877F2', onFacebook: '#ffffff', google: '#ffffff', googleEdge: '#747775', onGoogle: '#1f1f1f' } as const;
/** How the sample voice comes in, and how long a silence lasts before we say so. */
export const pace = { beat: 90, calmBeat: 450, letters: 4, silence: 2600 } as const;
