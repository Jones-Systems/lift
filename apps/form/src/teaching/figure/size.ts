import type { Show } from './clips';

/** How much smaller the person is drawn than the movement's own camera asks, so that nobody's head or hand is cut off. Marks need the same. On a phone build the person is a picture, so there is nothing to match. */
export const useSize = (_show: Show, _aspect: number, _wanted = true): number => 1;
