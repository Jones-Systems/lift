import type { ComponentType } from 'react';
import type { VersionProps } from './data';
import type { LookId } from './tokens';
import V1 from './V1';
import V2 from './V2';
import V3 from './V3';
import V4 from './V4';
import V5 from './V5';
import V6 from './V6';
import V7 from './V7';
import V8 from './V8';
import V9 from './V9';
import V10 from './V10';

export type Version = { title: string; look: LookId; Take: ComponentType<VersionProps> };
export const VERSIONS: readonly Version[] = [
  { title: '1. Standard: one sentence', look: 'standard', Take: V1 },
  { title: '2. Standard: the hard part', look: 'standard', Take: V2 },
  { title: '3. Standard: I did it', look: 'standard', Take: V3 },
  { title: '4. Standard: what it’s for', look: 'standard', Take: V4 },
  { title: '5. Refined: working back from May', look: 'refined', Take: V5 },
  { title: '6. Refined: a letter for later', look: 'refined', Take: V6 },
  { title: '7. Refined: three things, once a month', look: 'refined', Take: V7 },
  { title: '8. Clinical: every set has a job', look: 'clinical', Take: V8 },
  { title: '9. Clinical: three readings', look: 'clinical', Take: V9 },
  { title: '10. Clinical: life next to training', look: 'clinical', Take: V10 },
];
