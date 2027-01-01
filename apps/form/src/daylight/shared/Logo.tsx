// The Form name and icon, exactly as they are everywhere else. Never redrawn, recolored or stretched.
import { Image } from 'react-native';
import { Txt } from '../../whole/kit';

const icon = require('../../../assets/icons/form-main.png');

export const Wordmark = () => <Txt role="sectionTitle" accessibilityLabel="Form">form</Txt>;
export const AppIcon = ({ box = 64 }: { box?: number }) => <Image source={icon} accessibilityLabel="Form" style={{ width: box, height: box, borderRadius: box * 0.225 }} />;
