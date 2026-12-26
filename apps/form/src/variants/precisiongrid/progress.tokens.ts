/** Progress and History measurements. */
export const PROGRESS = {
  rows: 9, rowsCompact: 6, gap: 4, columnGap: 10, dotMax: 20, edge: 0.42, faint: 0.3, columnWave: 46, rowWave: 30, marker: 12, markerRow: 22,
  labelGap: 6, calendarPitch: 0.1, calendarRows: 7, monthWave: 90, entryDot: 44, entryDotSmall: 12, entryMinutes: 36, setDot: 58, setDotSmall: 18, setWidth: 86,
  figure: 170, figureCompact: 120, miniDot: 9, miniGap: 4, miniStem: 14, tabRoom: 32, numeralLift: -6, indent: 0.25,
} as const;
/** Round amounts one dot can stand for, so the key under the chart is easy to say out loud. */
export const DOT_VALUES: Record<'kg' | 'min', readonly number[]> = { kg: [10, 25, 50, 100, 200, 250, 500, 1000, 2000], min: [1, 2, 5, 10, 15, 20, 30, 60] };
