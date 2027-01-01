import type { Version } from './shared/version';
import { crew } from './crew';
import { reasons } from './reasons';
import { stage } from './stage';
import { tally } from './tally';
import { words } from './words';

export const versions: Record<string, Version> = { words, stage, tally, reasons, crew };
