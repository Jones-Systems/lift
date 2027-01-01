// Say it. See README.md one folder up for the idea.
import { View } from 'react-native';
import { Txt } from '../../whole/kit';
import { useSpot } from '../../whole/place';
import type { Version } from '../shared/version';

const Frame = () => <View style={{ paddingTop: useSpot().top }}><Txt role="display">Say it</Txt></View>;
export const words: Version = { name: 'Say it', line: 'Every page is one plain sentence, and you change the app by changing its words.', Frame, screens: {}, standIns: [] };
