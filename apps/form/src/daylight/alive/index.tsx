// Comes alive. Each part of a page starts moving as you reach it, with big, sporty numbers. Addresses: `at` names a screen, `state` one of the moments below.
import type { Screens } from '../../whole/core/screen';
import { sporty, wearLetters } from '../shared/lettering/tokens';
import { wearCalm } from '../shared/person/wear';
import type { Version } from '../shared/version';
import { Frame } from '../tally/Frame';

const screens: Screens = {};
export const alive: Version = { name: 'Comes alive', line: 'Each part of a page starts moving as you reach it, with big, sporty numbers.', Frame, screens, before: () => { wearCalm(); wearLetters(sporty); }, standIns: [] };
