import { cubicBezier } from 'react-native-reanimated';

/** Harbor's motion is long and soft, with no overshoot. */
export const ease = { harbor: cubicBezier(0.2, 0.75, 0.25, 1), drift: 'linear' } as const;
