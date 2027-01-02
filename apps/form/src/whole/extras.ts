// Places on the shared tabs where one design may add something of its own. Empty unless a design fills them before the first screen is drawn.
import type { ComponentType } from 'react';

export const extras: { /** On Today, right under today's workout. */ today?: ComponentType; /** On Plan, right under the calendar. */ plan?: ComponentType; /** On Progress, above everything. */ progress?: ComponentType; /** Plan opens on one week, and the whole month only when asked. */ oneWeek?: boolean; /** Anyone shown exercising has their working muscles in red and blue. */ muscles?: boolean } = {};
