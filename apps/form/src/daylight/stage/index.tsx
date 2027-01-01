// On the mat. See README.md one folder up for the idea.
import { View } from 'react-native';
import { Txt } from '../../whole/kit';
import { useSpot } from '../../whole/place';
import type { Version } from '../shared/version';

const Frame = () => <View style={{ paddingTop: useSpot().top }}><Txt role="display">On the mat</Txt></View>;
export const stage: Version = { name: 'On the mat', line: 'One person fills the screen and acts out whatever you look at, with everything else on a panel you pull up.', Frame, screens: {}, standIns: [] };
