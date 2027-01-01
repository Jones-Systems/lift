import { useRef, useState } from 'react';
import {
  AccountRow, Eyebrow, Gutter, Nav, Notice, PlainAction, RowGroup, Screen, Section, StepFooter, Subtitle, Title, Txt,
} from '../features/shared/ui';
import { formatRange, type ScanRatioId, type ScanResult as Result } from './scan/bodyScan';
import {
  bodyScanSaveInput, savedRanges, structuralNotes, type BodyScanSaveInput, type SavedBodyScan, type SavedRange,
  type StructuralNote,
} from './scan/proportions';

export const RATIO_LABELS: Readonly<Record<ScanRatioId, string>> = Object.freeze({
  torsoToLeg: 'Torso ÷ leg',
  shoulderToHip: 'Shoulder width ÷ hip width',
  upperArmToForearm: 'Upper arm ÷ forearm',
  armSpanToHeight: 'Wrist span ÷ nose-to-ankle height',
});
export const confidenceLabel = (confidence: 'medium' | 'high') => confidence === 'high' ? 'High' : 'Medium';
const VIEW_LABEL = { front: 'front photo', side: 'side photo', pair: 'two photos' } as const;

export type ScanSaver = (input: BodyScanSaveInput, key: string) => Promise<SavedBodyScan>;
type SaveState = 'idle' | 'saving' | 'saved' | 'failed';

type Props = {
  result: Result;
  /** Null when this server cannot keep scan results; the result then stays on this screen only. */
  save: ScanSaver | null;
  createKey(): string;
  current(): boolean;
  onSaved(scan: SavedBodyScan): void;
  onRetake(): void;
  onDone(): void;
};

export function ScanResult({ result, save, createKey, current, onSaved, onRetake, onDone }: Props) {
  const [state, setState] = useState<SaveState>('idle');
  // One explicit Save is one command: a retry after an unknown result repeats the same key and payload.
  const attempt = useRef<{ input: BodyScanSaveInput; key: string } | null>(null);
  const nav = <Nav back="Body" onBack={onDone} />;

  if (result.status === 'unable_to_assess') {
    return (
      <Screen testID="scan-abstain" nav={nav}
        footer={<StepFooter testID="scan-retake" label="Retake photos" onPress={onRetake} secondary="Done" onSecondary={onDone} />}>
        <Gutter>
          <Eyebrow text="No result this time" />
          <Title text="Let’s retake the photos" />
          <Subtitle text={`Form couldn’t measure reliably from the ${VIEW_LABEL[result.view]}. Nothing was saved.`} />
        </Gutter>
        <Section><Notice kind="info" announce captureId="scan-guidance" text={result.guidance} /></Section>
      </Screen>
    );
  }

  const ranges = savedRanges(result);
  const notes = structuralNotes({ ranges, femurToTibiaRatio: result.femurToTibiaRatio });
  const saveable = !!save && result.source === 'vision';
  function persist() {
    if (!save || (state !== 'idle' && state !== 'failed') || !current()) return;
    if (result.status !== 'estimated') return;
    // The Save tap is the consent to keep these derived results. Photos were already released.
    attempt.current ??= (() => {
      const input = bodyScanSaveInput(result, new Date());
      return input ? { input, key: createKey() } : null;
    })();
    const pending = attempt.current;
    if (!pending) return;
    setState('saving');
    save(pending.input, pending.key).then(scan => {
      if (!current()) return;
      setState('saved');
      onSaved(scan);
    }, () => { if (current()) setState('failed'); });
  }

  const footer = saveable && state !== 'saved'
    ? <StepFooter testID="scan-save" label={state === 'failed' ? 'Try saving again' : 'Save to profile'}
      loading={state === 'saving'} disabled={state === 'saving'} onPress={persist} secondary="Done" onSecondary={onDone} />
    : <StepFooter testID="scan-done" label="Done" onPress={onDone} />;
  return (
    <Screen testID="scan-result" nav={nav} footer={footer}>
      <Gutter>
        <Eyebrow text={result.source === 'synthetic' ? 'Sample views' : `${confidenceLabel(result.confidence)} confidence`} />
        <Title text="Your proportions" />
        <Subtitle text="Ranges are estimated from your two photos and widened for how clearly each point was seen. They describe your build, not a target." />
      </Gutter>
      {state === 'saved' ? <Section tight><Notice kind="info" announce captureId="scan-saved" text="Saved to your profile. You can delete it from Body at any time." /></Section> : null}
      {state === 'failed' ? <Section tight><Notice kind="error" announce captureId="scan-save-failed" text="Form couldn’t confirm the save. Try again; it won’t save twice." /></Section> : null}
      <ProportionRows ranges={ranges} confidence={result.confidence} />
      <StructuralNotes notes={notes} />
      <Section tight>
        <PlainAction captureId="scan-retake" label="Retake photos" chevron={null} onPress={onRetake} />
        <Txt role="meta" tone="secondary">
          {saveable ? 'Photos were released from memory when the comparison finished. Only these numbers are saved, and only if you tap Save.'
            : save === null ? 'Saving isn’t available right now, so these results stay on this screen only. Photos were released from memory.'
              : 'Sample results can’t be saved.'}
        </Txt>
      </Section>
    </Screen>
  );
}

export function ProportionRows({ ranges, confidence }: { ranges: Readonly<Record<ScanRatioId, SavedRange>>; confidence: 'medium' | 'high' }) {
  const ids = Object.keys(RATIO_LABELS) as ScanRatioId[];
  return (
    <RowGroup heading="Proportion ranges">
      {ids.map((id, i) => (
        <AccountRow key={id} testID={`scan-range-${id}`} label={RATIO_LABELS[id]}
          value={`${formatRange({ display: ranges[id] })} ${confidenceLabel(confidence)}`} last={i === ids.length - 1} />
      ))}
    </RowGroup>
  );
}

export function StructuralNotes({ notes }: { notes: readonly StructuralNote[] }) {
  if (!notes.length) {
    return <Section tight><Txt role="meta" tone="secondary">Your proportions sit in the middle ranges, so no build-specific form adjustments are expected.</Txt></Section>;
  }
  return (
    <RowGroup heading="What this means for your lifts">
      {notes.map((note, i) => (
        <AccountRow key={note.id} testID={`scan-note-${note.id}`} label={note.movement === 'squat' ? 'Squat' : 'Deadlift'}
          detail={note.text} last={i === notes.length - 1} />
      ))}
    </RowGroup>
  );
}
