// Gallery page for the short workout on Today, on synthetic data: `&state=offer|small`.
import { useState } from 'react';
import type { Exercise, Plan } from '../../api/domain';
import { TodayScreen } from './screens';
import { shorten } from './shortSession';

const NAMES: Record<string, string> = { squat: 'Goblet squat', row: 'Supported row', press: 'Dumbbell press', calf: 'Calf raise' };
const exercises = Object.fromEntries(Object.entries(NAMES).map(([id, name]): [string, Exercise] =>
  [id, { id, name, loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] }]));
const at = '2026-01-02T12:00:00.000Z';
const plan = (count: number): Plan => ({
  id: 'plan', revision: 1, name: 'Morning session', minutes: 35, archived: false, createdAt: at, updatedAt: at,
  items: Object.keys(NAMES).slice(0, count).map(id => ({ id, exerciseId: id, setTarget: 3, repMin: 6, repMax: 10, targetKg: 10 })),
});
const nothing = () => undefined;

export function ShortSessionGallery() {
  const query = typeof window !== 'undefined' && window.location ? new URLSearchParams(window.location.search) : null;
  const activePlan = plan(query?.get('state') === 'small' ? 2 : 4), shortened = shorten(activePlan);
  const [chosen, setChosen] = useState(false);
  return <TodayScreen name="Sam" appMode="basic" activePlan={activePlan} active={null} exercises={exercises} entries={[]}
    week={{ status: 'loading' }} history={{ status: 'loading' }} onRetryWeek={nothing} onSettings={nothing} onStart={nothing} onResume={nothing} onCreatePlan={nothing}
    short={chosen && shortened ? { ...shortened, planId: activePlan.id } : null} shortOffered={!!shortened}
    onShorten={() => setChosen(true)} onRestore={() => setChosen(false)} />;
}
