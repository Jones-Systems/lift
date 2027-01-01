// At a glance. See README.md one folder up for the idea.
import { View } from 'react-native';
import { Txt } from '../../whole/kit';
import { useSpot } from '../../whole/place';
import type { Version } from '../shared/version';

const Frame = () => <View style={{ paddingTop: useSpot().top }}><Txt role="display">At a glance</Txt></View>;
export const tally: Version = { name: 'At a glance', line: 'The whole workout sits on one page, and you log any set where it stands.', Frame, screens: {}, standIns: [] };
