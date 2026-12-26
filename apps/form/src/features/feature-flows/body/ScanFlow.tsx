import { ActionButton, T } from '../kit';
import { BodyPage, Gutter } from './BodyPage';
export type ScanStep = 'guide' | 'frame' | 'live' | 'done';
export function ScanFlow({ step, onStep, onClose, onReview }: { step: ScanStep; onStep: (s: ScanStep) => void; onClose: () => void; onReview: () => void }) {
  const next = ({ guide: 'frame', frame: 'live', live: 'done', done: null } as const)[step];
  return <BodyPage testID="body-scan"><Gutter><T role="exerciseTitle">Film a set</T><T tone="secondary">The filming guide is on its way.</T><ActionButton label="Carry on" onPress={() => (next ? onStep(next) : onReview())} /><ActionButton label="Back to review" onPress={onClose} /></Gutter></BodyPage>;
}
