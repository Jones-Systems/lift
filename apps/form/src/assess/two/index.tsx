// Version 2. The checks are the start of your first workout, and the sets change as you go.
import type { Screens } from '../../whole/core/screen';
import { Page, Txt } from '../../whole/kit';
import type { CheckVersion } from '../version';

const Start = () => <Page testID="check-start" title="In your first workout"><Txt>Not drawn yet.</Txt></Page>;
const screens: Screens = { 'check-start': { title: 'Your first check', Component: Start, place: 'cover', tab: 'today' } };
export const two: CheckVersion = { name: 'In your first workout', line: 'The checks are the start of your first workout, and the sets change as you go.', entry: 'check-start', screens, extras: {} };
