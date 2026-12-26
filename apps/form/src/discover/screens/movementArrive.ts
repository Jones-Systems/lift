/** A place on the phone, measured from the top left of the screen. */
export type Rect = { x: number; y: number; w: number; h: number };
/** `from` is the piece someone tapped. `left` is the movement they stepped away from, if they took a step. */
export type Arrival = { id: string; from: Rect; left?: string };

/** The size of the last page measured, so the next one is laid out from its very first frame. */
export const page = { w: 0, h: 0 };

let next: { arrival: Arrival; at: number } | null = null;
/** Remember where a movement was tapped, so its page can grow out of that very piece of paper. */
export function leaveFrom(arrival: Arrival) { next = { arrival, at: Date.now() }; }
export function arriveAt(id: string): Arrival | null {
  if (!next || next.arrival.id !== id) return null;
  const { arrival, at } = next;
  next = null;
  return Date.now() - at < 1500 ? arrival : null;
}
