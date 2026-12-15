// Body: two views of the same place. Form review is the side-view replay of a recorded set; Measurements is
// the tape entry and its trend. One segmented control at the top of both moves between them.
import { useState } from 'react';
import { FlowScreen, ScreenHeader, Segmented } from '../kit';
import { FormReview } from './FormReview';
import { MeasurementsScreen, type MeasureStart } from './Measurements';
import { SAMPLE_SET } from './reviewModel';

export const BODY_STATES = [
  { id: 'review', label: 'Form review' },
  { id: 'review-empty', label: 'No set yet' },
  { id: 'measure', label: 'Measure' },
  { id: 'first-entry', label: 'First entry' },
  { id: 'trend', label: 'Trend' },
  { id: 'delete', label: 'Delete entry' },
] as const;

export type BodyState = (typeof BODY_STATES)[number]['id'];

const TABS = [
  { value: 'review', label: 'Form review' },
  { value: 'measure', label: 'Measurements' },
] as const;

type Tab = (typeof TABS)[number]['value'];

export function BodyFlow({ state }: { state: BodyState }) {
  const [tab, setTab] = useState<Tab>(state === 'review' || state === 'review-empty' ? 'review' : 'measure');
  const tabs = <Segmented testID="body-tabs" label="Body view" items={TABS} value={tab} onChange={setTab} />;

  if (tab === 'measure') {
    const start: MeasureStart = state === 'review' || state === 'review-empty' ? 'measure' : state;
    return <MeasurementsScreen testID="body-measure" tabs={tabs} start={start} />;
  }
  const empty = state === 'review-empty';
  return (
    <FlowScreen testID="body-review">
      {tabs}
      <ScreenHeader eyebrow="Form review" title={empty ? 'Your lift, from the side' : SAMPLE_SET.exercise}
        subtitle={empty ? undefined : SAMPLE_SET.context} testID="review-title" />
      <FormReview empty={empty} />
    </FlowScreen>
  );
}
