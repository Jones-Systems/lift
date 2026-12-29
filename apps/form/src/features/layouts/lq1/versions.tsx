// The ten versions in order. 1 to 7 are layouts in one look; 8 to 10 dress the three strongest in a look of their own.
import type { ComponentType, ReactNode } from 'react';
import { Flow } from './kit';
import { OnePage } from './V1OnePage';
import { RepLine } from './V2RepLine';
import { OnTheBody } from './V3OnTheBody';
import { Steps } from './V4Steps';
import { Talk } from './V5Talk';
import { Roll } from './V6Roll';
import { OneButton } from './V7OneButton';
import { SHEETS, TONE, WHITE, type Skin } from './tokens';

type ScreenProps = { opening: string | null; onScreen: () => void };
export type Version = { title: string; Screen: ComponentType<ScreenProps> };
const version = (title: string, body: ReactNode, skin?: Skin): Version => ({ title, Screen: (props: ScreenProps) => <Flow {...props} skin={skin}>{body}</Flow> });

export const VERSIONS: readonly Version[] = [
  version('1. One page', <OnePage />),
  version('2. The rep as a line', <RepLine />),
  version('3. Cues on the body', <OnTheBody />),
  version('4. Steps to the working weight', <Steps />),
  version('5. A conversation', <Talk />),
  version('6. The whole workout in view', <Roll />),
  version('7. One button', <OneButton />),
  version('8. Cues on the body, close up on white', <OnTheBody close />, WHITE),
  version('9. The rep as a line, three moments', <RepLine moments />, SHEETS),
  version('10. One button, a calm colour for the lift', <OneButton tide />, TONE),
];
export const versionAt = (v: string | null): Version => VERSIONS[Math.min(VERSIONS.length, Math.max(1, Number(v) || 1)) - 1];
