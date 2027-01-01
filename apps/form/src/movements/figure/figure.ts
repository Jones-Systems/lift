export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** A value people change by dragging. Plain and mutable, so a drag never re-renders the page. */
export type Turn = { value: number; /** Set by the figure on show: a wall hides the person past some angles. */ limits?: [least: number, most: number]; watch: Set<() => void>; set(next: number): void };
export function makeTurn(value = 0): Turn {
  const turn: Turn = { value, watch: new Set(), set(next) {
    const [least, most] = turn.limits ?? [-Infinity, Infinity];
    turn.value = Math.max(least, Math.min(most, next));
    turn.watch.forEach(f => f()); } };
  return turn;
}
