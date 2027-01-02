import type { Version } from './shared/version';
import { alive } from './alive';
import { crew } from './crew';
import { open } from './open';
import { quiet } from './quiet';
import { reasons } from './reasons';
import { side } from './side';
import { stage } from './stage';
import { tally } from './tally';
import { words } from './words';

export const versions: Record<string, Version> = { words, stage, tally, reasons, crew, open, side, quiet, alive };
