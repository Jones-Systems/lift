// Every colour, size and time of the 3D person. The person wears the same calm clothes on every page.

/** Clothes, skin and equipment, chosen to read on the deep evergreen behind the person. */
export const bodyPalette = {
  skin: '#C99B7B', lip: '#A86F5D', hair: '#8E8B86', hairDark: '#5B5854', brow: '#6A625B',
  eyeWhite: '#EDE6DC', iris: '#5A4636', lash: '#3A2D26',
  shirt: '#E3D8C4', trousers: '#8494A0', shoe: '#A3988A', sole: '#EEE8DC',
  /** What light turns into where it does not reach: a soft tint, never grey. */ shadeTint: '#8E8A86', rim: '#DCEBDD',
  /** Colour and strength of the soft shadow under feet and hands. */ shadow: '#0B1F1A', shade: 0.72,
  steel: '#929B98', handle: '#C6CBC8', plate: '#505956', plateInner: '#6E7875', bench: '#59625F',
} as const;

export const stage = {
  /** How the one canvas is laid over the stage it is in. Web only. */
  layerCss: { position: 'absolute', inset: '0', overflow: 'hidden' },
  canvasCss: { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'grab' },
  /** The picture of the last pose, on its way out. */ ghostCss: { pointerEvents: 'none', transition: 'opacity 220ms ease-out' },
  /** One exercise gives way to the next, out and in. */ changeMs: 300,
  /** The least height the person is given, however much of the stage is covered. */ minRoom: 80,
} as const;

/** The still picture lies over the live body for a moment and then lets it through. */
export const fade = { shown: 1, gone: 0, css: { transitionProperty: 'opacity', transitionDuration: '220ms' } } as const;

/** The ring round the person when the arrow keys can turn the body. */
export const focusRing = { outlineColor: '#ECC78F' } as const;
