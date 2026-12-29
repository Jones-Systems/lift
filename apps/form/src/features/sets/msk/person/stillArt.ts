// Pictures of the start and the end of each move, drawn with the live person and cut out so they lie on any paper.
import type { ImageSourcePropType } from 'react-native';
import type { PoseId } from './poses';

export const stillArt: Readonly<Record<PoseId, readonly [ImageSourcePropType, ImageSourcePropType]>> = {
  'chair': [require('../assets/chair-0.webp'), require('../assets/chair-1.webp')],
  'knee-seat': [require('../assets/knee-seat-0.webp'), require('../assets/knee-seat-1.webp')],
  'knee-free': [require('../assets/knee-free-0.webp'), require('../assets/knee-free-1.webp')],
  'floor-knee': [require('../assets/floor-knee-0.webp'), require('../assets/floor-knee-1.webp')],
  'floor-stand': [require('../assets/floor-stand-0.webp'), require('../assets/floor-stand-1.webp')],
  'squat-high': [require('../assets/squat-high-0.webp'), require('../assets/squat-high-1.webp')],
  'squat-seat': [require('../assets/squat-seat-0.webp'), require('../assets/squat-seat-1.webp')],
  'squat-rail': [require('../assets/squat-rail-0.webp'), require('../assets/squat-rail-1.webp')],
  'squat-heels': [require('../assets/squat-heels-0.webp'), require('../assets/squat-heels-1.webp')],
  'squat-deep': [require('../assets/squat-deep-0.webp'), require('../assets/squat-deep-1.webp')],
  'push-worktop': [require('../assets/push-worktop-0.webp'), require('../assets/push-worktop-1.webp')],
  'push-seat': [require('../assets/push-seat-0.webp'), require('../assets/push-seat-1.webp')],
  'push-step': [require('../assets/push-step-0.webp'), require('../assets/push-step-1.webp')],
  'push-slow': [require('../assets/push-slow-0.webp'), require('../assets/push-slow-1.webp')],
  'push-full': [require('../assets/push-full-0.webp'), require('../assets/push-full-1.webp')],
  'hang-hold': [require('../assets/hang-hold-0.webp'), require('../assets/hang-hold-1.webp')],
  'hang-knees': [require('../assets/hang-knees-0.webp'), require('../assets/hang-knees-1.webp')],
  'hang-toes': [require('../assets/hang-toes-0.webp'), require('../assets/hang-toes-1.webp')],
  'hang-short': [require('../assets/hang-short-0.webp'), require('../assets/hang-short-1.webp')],
  'hang-free': [require('../assets/hang-free-0.webp'), require('../assets/hang-free-1.webp')],
};
