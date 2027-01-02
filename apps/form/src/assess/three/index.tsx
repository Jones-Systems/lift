// Version 3. Your body is the page. Tap a part, try it, and it fills in, in any order.
import type { Screens } from '../../whole/core/screen';
import { Page, Txt } from '../../whole/kit';
import type { CheckVersion } from '../version';

const Start = () => <Page testID="check-start" title="A map of you"><Txt>Not drawn yet.</Txt></Page>;
const screens: Screens = { 'check-start': { title: 'Your first check', Component: Start, place: 'cover', tab: 'today' } };
export const three: CheckVersion = { name: 'A map of you', line: 'Your body is the page. Tap a part, try it, and it fills in, in any order.', entry: 'check-start', screens, extras: {} };
