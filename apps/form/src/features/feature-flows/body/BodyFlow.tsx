// Body: film a movement, look at it, and keep the measurements you choose to keep. Two views share one row at the
// top: Form review (a side-view replay of a filmed set) and Measurements (the tape and its trend). Filming is its own
// short path and always starts with a guide; the camera never turns on by itself.
// The first six ids are the original gallery screens; the filming screens follow them.
import { useCallback, useRef, useState } from 'react';
import { BodyTabs, type BodyTab } from './BodyPage';
import { FormReview } from './FormReview';
import type { MeasureMemory } from './measureModel';
import { MeasurementsScreen, type MeasureStart } from './Measurements';
import { usePreviewScreen } from './preview';
import type { KeptCue } from './reviewModel';
import { ScanFlow, type ScanStep } from './ScanFlow';

export const BODY_STATES = [
  { id: 'review', label: 'Form review' },
  { id: 'review-empty', label: 'No set yet' },
  { id: 'measure', label: 'Measure' },
  { id: 'first-entry', label: 'First entry' },
  { id: 'trend', label: 'Trend' },
  { id: 'delete', label: 'Delete entry' },
  { id: 'scan', label: 'Film a set' },
  { id: 'scan-frame', label: 'Step into view' },
  { id: 'scan-live', label: 'Filming' },
  { id: 'scan-done', label: 'Set filmed' },
] as const;

export type BodyState = (typeof BODY_STATES)[number]['id'];

const LABELS = Object.fromEntries(BODY_STATES.map((item) => [item.id, item.label])) as Record<BodyState, string>;
const SCAN_STEPS: Partial<Record<BodyState, ScanStep>> = { scan: 'guide', 'scan-frame': 'frame', 'scan-live': 'live', 'scan-done': 'done' };
const SCAN_STATES: Record<ScanStep, BodyState> = { guide: 'scan', frame: 'scan-frame', live: 'scan-live', done: 'scan-done' };

export function BodyFlow({ state }: { state: BodyState }) {
  const [screen, setScreen] = useState<BodyState>(state);
  // How many reps of the next set have been filmed here; null until one is, and again if that film is deleted. Leaving
  // the finish by any door still finds it. `fresh` is the first look, when the reps draw themselves in once.
  const [filmed, setFilmed] = useState<number | null>(null);
  // What was lifted in it, when that is not what was planned.
  const [load, setLoad] = useState<string | null>(null);
  // The film of the set before it was deleted.
  const [gone, setGone] = useState(false);
  const [fresh, setFresh] = useState(false), [quiet, setQuiet] = useState(false);
  // The one cue the person chose to carry into the next set. It lives here so every screen of the flow remembers it.
  const [kept, setKept] = useState<KeptCue | null>(null);
  // Saved numbers, the unit and the saving choice outlive a visit to the other view, so what was saved is still there.
  const memory = useRef<MeasureMemory | null>(null);
  usePreviewScreen(LABELS[screen]);

  const go = useCallback((next: BodyState) => { setFresh(false); setQuiet(false); setScreen(next); }, []);
  const home: BodyState = state === 'review-empty' && filmed === null ? 'review-empty' : 'review';
  const onTab = useCallback((tab: BodyTab) => go(tab === 'review' ? home : 'measure'), [go, home]);
  const film = useCallback(() => go('scan'), [go]);

  const onFilmed = useCallback((reps: number | null, lifted?: string) => { setFilmed(reps || null); setLoad(reps ? lifted ?? null : null); }, []);
  const step = SCAN_STEPS[screen];
  if (step) {
    return (
      <ScanFlow step={step} onStep={(next) => go(SCAN_STATES[next])} onClose={(stopped) => { go(home); setQuiet(!!stopped); }} kept={kept} onFilmed={onFilmed}
        onReview={() => { setFresh(true); setScreen('review'); }} />
    );
  }
  if (screen === 'review' || screen === 'review-empty') {
    const tabs = <BodyTabs value="review" onChange={onTab} onFilm={film} />;
    return <FormReview tabs={tabs} empty={screen === 'review-empty'} filmed={filmed} load={load} quiet={quiet} gone={gone} onGone={setGone} onUnfilm={setFilmed} fresh={fresh} kept={kept} onKeep={setKept} onFilm={film} />;
  }
  const tabs = <BodyTabs value="measure" onChange={onTab} />;
  // Measurements moves between its own entry and trend views and reports them, so the screen name stays true.
  return <MeasurementsScreen testID="body-measure" memory={memory} tabs={tabs} start={(state === 'review' || state === 'review-empty' || SCAN_STEPS[state] ? 'measure' : state) as MeasureStart}
    onView={setScreen} />;
}
