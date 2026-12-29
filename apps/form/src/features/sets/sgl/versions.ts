import type { ComponentType } from 'react';
import type { VersionProps } from './data';
import type { LookId } from './tokens';
import V1 from './V1';
import V2 from './V2';
import V3 from './V3';
import V4 from './V4';

export type Version = { title: string; look: LookId; Take: ComponentType<VersionProps> };
export const VERSIONS: readonly Version[] = [
  { title: '1. Standard: one sentence', look: 'standard', Take: V1 },
  { title: '2. Standard: the hard part', look: 'standard', Take: V2 },
  { title: '3. Standard: I did it', look: 'standard', Take: V3 },
  { title: '4. Standard: what it’s for', look: 'standard', Take: V4 },
];
