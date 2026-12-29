// The ten versions, in order, with the names people see beside them.
import type { ComponentType } from 'react';
import { V1 } from './v01';
import { V2 } from './v02';
import { V3 } from './v03';
import { V4 } from './v04';
import { V5 } from './v05';
import { V6 } from './v06';
import { V7 } from './v07';
import { V8 } from './v08';
import { V9 } from './v09';
import { V10 } from './v10';

export type Version = { title: string; View: ComponentType; /** Its controls run down the side, where a tab bar would cut them off. */ noTabs?: boolean };
export const versions: readonly Version[] = [
  { title: '1. One number, read from across the room', View: V1 },
  { title: '2. Color rises as you count', View: V2 },
  { title: '3. The row you do fills the screen', View: V3 },
  { title: '4. Person above, log on paper below', View: V4 },
  { title: '5. The next step shows at the edge', View: V5 },
  { title: '6. Ask and answer', View: V6 },
  { title: '7. Everything under one thumb', View: V7, noTabs: true },
  { title: '8. One calm tone, person up close', View: V8 },
  { title: '9. Palest, number in the page’s own color', View: V9 },
  { title: '10. White sheets, two still moments', View: V10 },
];
