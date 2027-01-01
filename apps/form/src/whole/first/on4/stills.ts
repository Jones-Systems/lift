// Pictures only first launch needs: the app's person standing, from the front and from behind, and the official sign-in buttons.
import type { ImageSourcePropType } from 'react-native';
/* eslint-disable @typescript-eslint/no-require-imports */
export const FRONT = require('./assets/front.webp') as ImageSourcePropType;
export const BACK = require('./assets/back.webp') as ImageSourcePropType;
export const SIGN_IN = { apple: require('./assets/signin/apple.png') as ImageSourcePropType, google: require('./assets/signin/google.png') as ImageSourcePropType };
