/** A place on the phone, measured from the top left of the screen. */
export type Rect = { x: number; y: number; w: number; h: number };
/** `from` is the piece someone tapped. `left` is the movement they came from, which shrinks onto its own step. */
export type Arrival = { id: string; from: Rect; left?: { id: string; from: Rect } };

let next: { arrival: Arrival; at: number } | null = null;
/** Remember where a movement was tapped, so its page can grow out of that very piece of paper. */
export function leaveFrom(arrival: Arrival) { next = { arrival, at: Date.now() }; }
export function arriveAt(id: string): Arrival | null {
  const found = next && next.arrival.id === id && Date.now() - next.at < 1500 ? next.arrival : null;
  if (found) next = null;
  return found;
}
