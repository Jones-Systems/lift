// Colors and measures that only the group screens use. Everything else comes from the edition tokens.
export const crew = {
  color: {
    /** Blue belongs to the reader: the denim of the studio art. Nothing written by anyone else is ever blue. */
    own: '#2a6385', ownInk: '#ffffff', ownSoft: '#e0eef5', ownLine: '#a5c6d8',
    /** Everyone else speaks on warm sand. */
    sand: '#f7f0df', sandDeep: '#ebe1c9',
    /** The warm light a new arrival cools down from. */
    warm: '#ffe7ad', warmSoft: '#fff5da',
    sky: '#d1f0f1', skyDeep: '#b8dfe2', hill: '#43998d', hillDeep: '#17524f', ridge: '#f99b6d', path: '#fff0be',
    ember: '#ec8758', sun: '#ffce5b', sunDeep: '#ffb53c', shadow: '#193d38',
  },
  radius: { bubble: 20, tail: 6, card: 26, pill: 999 },
  size: { face: 40, replyFace: 32, indent: 52, field: 48, composer: 64 },
  ray: { width: 3, length: 9 },
} as const;
