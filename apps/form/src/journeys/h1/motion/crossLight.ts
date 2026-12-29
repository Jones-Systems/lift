// The native app changes light at once. The travelling edge is drawn by the browser, see crossLight.web.ts.
import type { Experience } from '../theme';
export const calm = () => false;
export function crossLight(_to: Experience, change: () => void): void { change(); }
export const crossing = () => false;
