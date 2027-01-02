// The person leads. The person fills the top of every main page, and the page rises up under them. Addresses: `at` names a screen, `state` one of the moments below.
import type { Screens } from '../../whole/core/screen';
import { wearCalm } from '../shared/person/wear';
import type { Version } from '../shared/version';
import { Frame } from '../tally/Frame';

const screens: Screens = {};
export const open: Version = { name: 'The person leads', line: 'The person fills the top of every main page, and the page rises up under them.', Frame, screens, before: wearCalm, standIns: [] };
