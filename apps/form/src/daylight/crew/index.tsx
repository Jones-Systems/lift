// Together. See README.md one folder up for the idea.
import { View } from 'react-native';
import { Txt } from '../../whole/kit';
import { useSpot } from '../../whole/place';
import type { Version } from '../shared/version';

const Frame = () => <View style={{ paddingTop: useSpot().top }}><Txt role="display">Together</Txt></View>;
export const crew: Version = { name: 'Together', line: 'You move around by the people you train with, and your own day sits beside theirs.', Frame, screens: {}, standIns: [] };
