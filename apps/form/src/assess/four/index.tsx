// Version 4. Left beside right, with your own camera or without it.
import type { Screens } from '../../whole/core/screen';
import { Page, Txt } from '../../whole/kit';
import type { CheckVersion } from '../version';

const Start = () => <Page testID="check-start" title="See yourself"><Txt>Not drawn yet.</Txt></Page>;
const screens: Screens = { 'check-start': { title: 'Your first check', Component: Start, place: 'cover', tab: 'today' } };
export const four: CheckVersion = { name: 'See yourself', line: 'Left beside right, with your own camera or without it.', entry: 'check-start', screens, extras: {} };
