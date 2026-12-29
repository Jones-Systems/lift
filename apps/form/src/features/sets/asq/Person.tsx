// Without WebGL (a phone build, a test, an old browser) there is no picture. The questions stand on their own.
import type { PersonProps } from './personProps';
export const personAvailable = (): boolean => false;
export function Person(_: PersonProps) { return null; }
