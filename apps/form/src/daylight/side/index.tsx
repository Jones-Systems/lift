// Side by side. The person stands beside the words, so you read and watch at the same time. Addresses: `at` names a screen, `state` one of the moments below.
import type { Screens } from '../../whole/core/screen';
import { crisp, wearLetters } from '../shared/lettering/tokens';
import { wearCalm } from '../shared/person/wear';
import type { Version } from '../shared/version';
import { Frame } from '../tally/Frame';

const screens: Screens = {};
export const side: Version = { name: 'Side by side', line: 'The person stands beside the words, so you read and watch at the same time.', Frame, screens, before: () => { wearCalm(); wearLetters(crisp); }, standIns: [] };
