// Gallery page for the starting check on made-up answers: `&state=start|notes|pain|warning&place=settings&age=none`.
import { useMemo } from 'react';
import { EMPTY_INJURY } from '../onboarding/model';
import { BaselineFlow } from './BaselineFlow';
import { emptyBaseline, emptyResult, withStep, withWarning, type Baseline } from './model';
import type { BaselineStore } from './store';

const DAY = new Date('2026-01-05T09:00:00.000Z');
const NOTES = withStep(withStep(withStep(withStep(emptyBaseline(undefined, DAY),
  'sit-stand', { ...emptyResult('to-chair'), amount: 8, source: 'counted', sensation: ['muscles'], effort: 'manageable', pain: 'none', stop: 'limit' }, DAY),
  'push-up', { ...emptyResult('counter'), amount: 5, source: 'typed', sensation: ['shaky'], effort: 'hard', pain: 'none', stop: 'tired' }, DAY),
  'side-hold-left', { ...emptyResult('knees'), amount: 18, source: 'timer', effort: 'manageable', stop: 'chose' }, DAY),
  'side-hold-right', 'skipped', DAY);
const STATES: Record<string, Baseline | null> = {
  start: null,
  notes: NOTES,
  pain: withStep(NOTES, 'push-up', { ...emptyResult('counter'), amount: 3, source: 'counted', pain: 'new', painAreas: ['shoulder'], stop: 'pain' }, DAY),
  warning: withWarning(NOTES, 'near_fainting_now', DAY),
};
const nothing = () => undefined;

export function BaselineGallery() {
  const query = typeof window !== 'undefined' && window.location ? new URLSearchParams(window.location.search) : null;
  const state = query?.get('state') ?? 'start';
  const store = useMemo<BaselineStore>(() => {
    let saved = STATES[state] ?? null;
    let status = { pending: false, ended: false };
    return {
      load: async () => ({ notes: saved, ...status }), save: async (_, next) => { saved = next; },
      begin: async () => { status = { pending: true, ended: true }; },
      finish: async (_, ended) => { status = { pending: false, ended }; },
      deleteNotes: async (_, next) => { saved = null; status = next; },
      confirmInjury: async () => { status.pending = false; },
      clear: async () => { saved = null; status = { pending: false, ended: false }; },
    };
  }, [state]);
  return <BaselineFlow key={state} accountId="sample" isCurrent={() => true} age={query?.get('age') === 'none' ? null : 30} injury={EMPTY_INJURY} background="regular" store={store}
    place={query?.get('place') === 'settings' ? 'settings' : 'setup'} backLabel="Back" camera={null} onBack={nothing} onDone={nothing} />;
}
