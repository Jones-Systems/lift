// Quiet pages. White pages and large type that you slide through one at a time. Addresses: `at` names a screen, `state` one of the moments below.
import type { Screens } from '../../whole/core/screen';
import { serif, wearLetters } from '../shared/lettering/tokens';
import { wearCalm } from '../shared/person/wear';
import type { Version } from '../shared/version';
import { Frame } from '../tally/Frame';

const screens: Screens = {};
export const quiet: Version = { name: 'Quiet pages', line: 'White pages and large type that you slide through one at a time.', Frame, screens, before: () => { wearCalm(); wearLetters(serif); }, standIns: [] };
