// What it is for. See README.md one folder up for the idea.
import { View } from 'react-native';
import { Txt } from '../../whole/kit';
import { useSpot } from '../../whole/place';
import type { Version } from '../shared/version';

const Frame = () => <View style={{ paddingTop: useSpot().top }}><Txt role="display">What it is for</Txt></View>;
export const reasons: Version = { name: 'What it is for', line: 'Everything hangs from the things you want to be able to do.', Frame, screens: {}, standIns: [] };
