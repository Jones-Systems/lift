// Sizes of the paper tag, in screen points before the room's own zoom.
export const paper = {
  /** Widest the tag may grow; it is centred under its string. */
  reach: 180,
  string: 8, sides: 9, above: 3, below: 5, tuck: -2, corner: 5, line: 1,
  /** How much larger than the room the tag may be in a wide view. */
  grow: 1.5,
} as const;
