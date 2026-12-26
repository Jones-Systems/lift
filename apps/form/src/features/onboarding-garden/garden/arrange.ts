// Finds every object its own spot on the plot, so nothing piles up. It depends only on which days are planted: choosing
// one more piece of equipment never moves the others.
export type Spots = Readonly<{ bench: number; place: number; vine: number; can: number; stones: number; spade: number; puddle: number }>;

/** Positions are in planting spots: 2 is on spot 2, 2.5 between spots 2 and 3. */
export function arrange(plots: readonly boolean[]): Spots {
  const free = (at: number) => Number.isInteger(at) && !plots[at];
  const taken: { at: number; half: number }[] = [];
  const everywhere = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5];
  const pick = (half: number, wish: number, options: readonly number[] = everywhere) => {
    let best = wish, least = Infinity;
    for (const at of options) {
      const crowd = taken.reduce((sum, t) => sum + Math.max(0, half + t.half - Math.abs(at - t.at)), 0);
      // Standing on a planted spot hides a stem; an empty spot is the best seat, a gap is fine.
      const cost = crowd * 6 + (Number.isInteger(at) ? (free(at) ? 0 : 5) : half > 0.6 ? 1.1 : 0.5) + Math.abs(at - wish) * 0.35;
      if (cost < least - 1e-6) { least = cost; best = at; }
    }
    taken.push({ at: best, half });
    return best;
  };
  const bench = pick(0.72, 3, [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]);
  const vine = pick(0.36, 1.5), can = pick(0.45, 5.5), stones = pick(0.42, 0.5), spade = pick(0.24, 4.5), puddle = pick(0.4, 4.5);
  /** How much of something standing here is lost behind flowers. */
  const hidden = (at: number) => plots.reduce((sum, on, i) => sum + (on ? Math.max(0, 1 - Math.abs(at - i)) : 0), 0);
  // The setting stands far behind on the hill, so it only keeps clear of the tall things and the flowers in front of it.
  const place = [5, 5.5, 4.5, 1, 1.5, 0.5, 5.7].map(at => ({
    at, cost: Math.max(0, 1.4 - Math.abs(at - bench)) * 3 + Math.max(0, 0.9 - Math.abs(at - vine)) * 3 + hidden(at) * 1.3 + Math.abs(at - 5) * 0.2,
  })).sort((a, b) => a.cost - b.cost)[0]!.at;
  return { bench, place, vine, can, stones, spade, puddle };
}
