// Exact sizes for Today, the plan and the calendar.
export const sizes = {
  /** The calendar: one row of days, and the disc a workout is. */ row: 48, rowShort: 44, disc: 38, discRoomy: 46, ring: 46, ringRoomy: 54, grow: 1.18,
  ringLine: { borderWidth: 2 }, now: { width: 14, height: 3, borderRadius: 2 }, missedLine: { borderWidth: 1.5 },
  /** Today's top: the list of movements beside the person. */ person: { width: '58%' }, /** Beside larger words on a small phone. */ personSmall: { width: '42%' }, words: { width: '56%' }, head: { width: '66%' }, name: { minHeight: 36, borderRadius: 20 }, nameShort: { minHeight: 33 }, sets: { minHeight: 32 }, rest: { minHeight: 232 }, restShort: { minHeight: 176 }, restWords: { width: '62%' },
  /** An opened movement. */ half: { width: '50%', aspectRatio: 0.86 }, whole: { width: '100%', height: 300 }, wholeNarrow: { height: 200 }, cue: { minHeight: 52 }, dot: { width: 6, height: 6, borderRadius: 3 }, setNumber: { width: 22 }, set: { minHeight: 48 },
  tile: { minWidth: 84, maxWidth: '50%' }, tileRoomy: { minWidth: 132, maxWidth: '50%' }, past: { opacity: 0.45 }, clear: { backgroundColor: 'transparent' },
  /** Changing the order. */ slot: 68, slotRoomy: 104, grip: { width: 40 }, lifted: { shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
} as const;
