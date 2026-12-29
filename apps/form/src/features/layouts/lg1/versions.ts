// The ten versions in order. 1 to 7 are layouts in one look; 8 to 10 give three of them another visual treatment.
import type { ComponentType } from 'react';
import type { Session } from './ui';
import { OneNumber } from './V1OneNumber';
import { Level } from './V2Level';
import { NowNext } from './V3NowNext';
import { Ribbon } from './V4Ribbon';
import { OnItsSide } from './V5OnItsSide';
import { ThumbRail } from './V6ThumbRail';
import { Record } from './V7Record';
import { InsetWindow } from './V8Window';
import { Frost } from './V9Frost';
import { ToneOnTone } from './V10ToneOnTone';

export const VERSIONS: readonly { title: string; Design: ComponentType<{ x: Session }>; /** Also laid out for a phone held sideways. */ sideways?: boolean }[] = [
  { title: '1. One number, whole screen', Design: OneNumber },
  { title: '2. A level that rises and falls', Design: Level },
  { title: '3. Now over next', Design: NowNext },
  { title: '4. The workout as a ribbon of time', Design: Ribbon },
  { title: '5. On its side, across the room', Design: OnItsSide, sideways: true },
  { title: '6. The color is under your thumb', Design: ThumbRail },
  { title: '7. A running record that asks', Design: Record },
  { title: '8. One number, in a window of color', Design: InsetWindow },
  { title: '9. The level as frosted glass', Design: Frost },
  { title: '10. Now over next, tone on tone', Design: ToneOnTone },
];
