// Opening one page of the first launch by its address, for reviewing it: `first=on6&at=week&with=six`. Sample answers only.
import { Platform } from 'react-native';
import type { FirstLaunchProps } from './FirstLaunch';
import { PAGES, SAMPLE, START, type Answers, type PageId } from './model';

const STATES: Record<string, Partial<Answers>> = {
  six: { days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'] }, seven: { days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] }, hold: { worsening: 'yes' }, clear: { areas: [], worsening: null, limits: {}, limitsNone: true, areasNone: true },
  all: { limits: { floor: 'cant', overhead: 'rather', grip: 'help', balance: 'cant' } }, everywhere: { places: ['home', 'gym', 'outdoors'], gear: { home: ['dumbbells', 'bench'], gym: ['dumbbells', 'bench', 'cable'], outdoors: ['stairs'] }, minutes: 45, experience: 'regular' },
};
export function firstAddress(): Pick<FirstLaunchProps, 'page' | 'answers' | 'talking'> | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search); if (q.get('first') !== 'on6') return null;
  const page = PAGES.find((p) => p === q.get('at')) as PageId | undefined, state = q.get('with'), talking = q.get('talk');
  return { page, answers: page && state !== 'nothing' ? { ...SAMPLE, ...(state ? STATES[state] : null) } : START, talking: talking === 'silent' ? 'silent' : talking ? 'heard' : undefined };
}
