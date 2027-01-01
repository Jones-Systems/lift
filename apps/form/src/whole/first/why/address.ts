// Opening one page of this first launch by its address, for reviewing it: `first=on6&step=week&with=six`. Sample answers only.
import { Platform } from 'react-native';
import { PAGES, SAMPLE, START, type Answers, type PageId } from './model';

const STATES: Record<string, Partial<Answers>> = {
  six: { days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'] }, seven: { days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] }, hold: { worsening: 'yes' }, clear: { areas: [], worsening: null, limits: {}, limitsNone: true, areasNone: true },
  back: { areas: ['lower-back'] }, all: { limits: { floor: 'cant', overhead: 'rather', grip: 'help', balance: 'cant' } }, everywhere: { places: ['home', 'gym', 'outdoors'], gear: { home: ['dumbbells', 'bench'], gym: ['dumbbells', 'bench', 'cable'], outdoors: ['stairs'] }, minutes: 45, experience: 'regular' },
};
export type Opening = { page: PageId; answers: Answers; talking: 'heard' | 'silent' | null };
export function opening(): Opening {
  const q = new URLSearchParams(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.search : '');
  const page = PAGES.find((p) => p === q.get('step')), state = q.get('with'), talk = q.get('talk');
  return { page: page ?? 'welcome', answers: page && state !== 'nothing' ? { ...SAMPLE, ...(state ? STATES[state] : null) } : START, talking: talk === 'silent' ? 'silent' : talk ? 'heard' : null };
}
