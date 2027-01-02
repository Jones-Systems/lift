// Version 1. The person leads and you move along, one thing at a time.
import type { Screens } from '../../whole/core/screen';
import { Page, Txt } from '../../whole/kit';
import type { CheckVersion } from '../version';

const Start = () => <Page testID="check-start" title="Follow along"><Txt>Not drawn yet.</Txt></Page>;
const screens: Screens = { 'check-start': { title: 'Your first check', Component: Start, place: 'cover', tab: 'today' } };
export const one: CheckVersion = { name: 'Follow along', line: 'The person leads and you move along, one thing at a time.', entry: 'check-start', screens, extras: {} };
