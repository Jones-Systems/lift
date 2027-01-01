// What a phone can read, for the sample person. Shown only. None of it changes a plan by itself. Body weight is in core/weights.ts.
export type ReadId = 'sleep' | 'pulse' | 'steps' | 'weight';
export const reads: Record<ReadId, { name: string; sub: string; icon: 'moon' | 'heart' | 'footprints' | 'weight'; /** Oldest first, one a day. */ days: readonly number[]; say: (n: number) => string; each: string }> = {
  sleep: { name: 'Sleep', sub: 'Hours asleep each night', icon: 'moon', days: [430, 412, 445, 398, 425, 460, 418, 435, 402, 441, 428, 410, 395, 425], say: (n) => `${Math.floor(n / 60)} h ${n % 60} min`, each: 'Last night' },
  pulse: { name: 'Resting heart rate', sub: 'Beats a minute while you rest', icon: 'heart', days: [63, 62, 64, 61, 63, 65, 62, 61, 63, 62, 64, 62, 63, 62], say: (n) => `${n} beats a minute`, each: 'Today' },
  steps: { name: 'Steps', sub: 'How much you walk in a day', icon: 'footprints', days: [6200, 7400, 5100, 8800, 6900, 4300, 7200, 8100, 5600, 6600, 9100, 7000, 4800, 6400], say: (n) => `${n.toLocaleString('en-US')} steps`, each: 'Yesterday' },
  weight: { name: 'Body weight', sub: 'From a scale that’s linked to your phone', icon: 'weight', days: [], say: (n) => `${n}`, each: '' },
};
export const readIds = Object.keys(reads) as ReadId[];
/** The middle of the last two weeks. */
export function usual(id: ReadId): string { const d = [...reads[id].days].sort((a, b) => a - b), mid = d[Math.floor(d.length / 2)]; return `Usually about ${id === 'sleep' ? `${Math.round(mid / 30) / 2} hours` : id === 'steps' ? (Math.round(mid / 100) * 100).toLocaleString('en-US') : mid}`; }
