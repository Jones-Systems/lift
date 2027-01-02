// You move the person yourself, see what changes, then try it.
import { teach } from '../base';
import { Panel, stub } from '../base/stub';

export const show = teach({ name: 'Try it on the person', line: 'You move the person yourself, see what changes, then try it.', Panel, screens: stub, standIns: ['lesson', 'lessons'] });
