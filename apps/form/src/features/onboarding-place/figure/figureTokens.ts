// The figure's canvas and timing. Multiply a canvas number by `size` (a standing adult's height) to get points.

/** The drawing board, in rig units. `stand` is the height of a standing adult without the top bun. */
export const BOARD = { w: 288, h: 252, floor: 240, stand: 187 } as const;

/** Room gear is drawn in world units, where a person is 205 tall; this brings it to the board's units. */
export const ROOM_SCALE = 187 / 205;

export const FIGURE_CANVAS = {
  /** Canvas size, as multiples of `size`. */
  width: BOARD.w / BOARD.stand,
  height: BOARD.h / BOARD.stand,
  /** The floor line, measured down from the canvas top, as a multiple of `size`. */
  floor: BOARD.floor / BOARD.stand,
  /** The middle of the canvas, where most movements are centred, as a multiple of `size`. */
  centre: BOARD.w / BOARD.stand / 2,
} as const;

/** Where to put the figure so it stands on a floor line. Returns canvas left/top and size in points. */
export function placeFigure(size: number, middleX: number, floorY: number): { left: number; top: number; width: number; height: number } {
  return {
    left: middleX - FIGURE_CANVAS.centre * size, top: floorY - FIGURE_CANVAS.floor * size, width: FIGURE_CANVAS.width * size, height: FIGURE_CANVAS.height * size,
  };
}

export const timing = {
  /** Easing from one movement to the next: a base plus a little more for every unit the hips travel. */
  settle: 520, perUnit: 6, longest: 1100,
  arrive: 340, leave: 220, calm: 160,
  glowIn: 620, glowOut: 320, breath: 2600, blinkEvery: 4200, blink: 90,
} as const;
/** The glow swells this much on a breath, and starts from this share of its size. */
export const glowSize = { breath: 0.1, from: 0.35 } as const;
export const shadowBox = { x: 0, y: -8, w: 100, h: 16 } as const;
