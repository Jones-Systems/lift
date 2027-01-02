import { useRef, useState } from 'react';
import {
  AccountRow, Eyebrow, Gutter, Nav, Notice, PlainAction, RowGroup, Screen, Section, StepFooter, Subtitle, Title, Txt,
} from '../features/shared/ui';
import { CM_PER_IN } from '../features/onboarding/model';
import type { HeightUnit } from './capture/savedHeight';
import { formatRange, usedLength, type ScanRatioId, type ScanResult as Result } from './scan/bodyScan';
import {
  bodyScanSaveInput, savedRanges, type BodyScanSaveInput, type SavedBodyScan, type SavedLengths, type SavedRange,
} from './scan/proportions';

// The other saved ratios have no use in the app and no evidence of accuracy, so they are kept but not shown.
const SHOWN_RATIOS = [
  ['torsoToLeg', 'Torso ÷ leg'],
  ['armSpanToHeight', 'Wrist span ÷ nose-to-ankle height'],
] as const satisfies readonly (readonly [ScanRatioId, string])[];
// Shown instead of the ratios whenever the scan has them.
const SHOWN_LENGTHS = [['armSpan', 'Arm span'], ['hipToAnkle', 'Hip to ankle']] as const;
const VIEW_LABEL = { front: 'front photo', side: 'side photo', pair: 'photos' } as const;

export type ScanSaver = (input: BodyScanSaveInput, key: string) => Promise<SavedBodyScan>;
type SaveState = 'idle' | 'saving' | 'saved' | 'failed';

type Props = {
  result: Result;
  /** The unit the person saw their height in. */
  unit: HeightUnit;
  /** Null when this server cannot keep scan results; the result then stays on this screen only. */
  save: ScanSaver | null;
  createKey(): string;
  current(): boolean;
  onSaved(scan: SavedBodyScan): void;
  onRetake(): void;
  onDone(): void;
  backToToday?: boolean;
};

export function ScanResult({ result, unit, save: saveScan, createKey, current, onSaved, onRetake, onDone, backToToday }: Props) {
  const [state, setState] = useState<SaveState>('idle');
  // One explicit Save is one command: a retry after an unknown result repeats the same key and payload.
  const attempt = useRef<{ input: BodyScanSaveInput; key: string } | null>(null);
  const nav = <Nav back={backToToday ? 'Today' : 'Body'} onBack={onDone} />;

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

  const ranges = result.status === 'leg_only' ? null : savedRanges(result);
  const save = result.status === 'leg_only' ? null : saveScan;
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
        <Eyebrow text={result.source === 'synthetic' ? 'Sample views' : 'From your photos'} />
        <Title text="Your proportions" />
        <Subtitle text={result.lengths
          ? 'Estimated from your photos and your height. Not a tape measurement. We haven’t yet checked this against tape measurements.'
          : 'These are camera ratios, not tape measurements. They describe your build, not a target. We haven’t yet checked them against a tape measure.'} />
      </Gutter>
      {state === 'saved' ? <Section tight><Notice kind="info" announce captureId="scan-saved" text="Saved to your profile. You can delete it from Body at any time." /></Section> : null}
      {state === 'failed' ? <Section tight><Notice kind="error" announce captureId="scan-save-failed" text="Form couldn’t confirm the save. Try again; it won’t save twice." /></Section> : null}
      <ScanRows ranges={ranges} lengths={result.lengths} unit={unit} />
      <Section tight>
        <PlainAction captureId="scan-retake" label="Retake photos" chevron={null} onPress={onRetake} />
        <Txt role="meta" tone="secondary">
          {saveable ? `Photos were released from memory when the comparison finished. ${result.lengths
            ? 'Tapping Save keeps these lengths, the height you entered, the camera ratios behind them and how the photos were taken.'
            : 'Only these numbers are saved, and only if you tap Save.'}`
            : save === null ? 'Saving isn’t available right now, so these results stay on this screen only. Photos were released from memory.'
              : 'Sample results can’t be saved.'}
        </Txt>
      </Section>
    </Screen>
  );
}

/** The lengths when the scan has any, otherwise the camera ratios. */
export function ScanRows({ ranges, lengths, unit }: {
  ranges: Readonly<Record<ScanRatioId, SavedRange>> | null; lengths?: SavedLengths; unit: HeightUnit;
}) {
  if (!lengths) return ranges && <ProportionRows ranges={ranges} />;
  // Whole inches rather than feet, as on a tape measure.
  const [perUnit, name] = unit === 'ft-in' ? [CM_PER_IN, 'in'] : [1, 'cm'];
  const rows = SHOWN_LENGTHS.flatMap(([id, label]) => {
    const length = lengths[id];
    if (!length) return ranges === null && id === 'armSpan' ? [{ id, label, value: 'Not measured' }] : [];
    const { cm, low, high } = usedLength(id, length, lengths.heightCm);
    return [{ id, label, value: `about ${Math.round(cm / perUnit)} ${name} (${Math.floor(low / perUnit)}–${Math.ceil(high / perUnit)})` }];
  });
  return (
    <RowGroup heading="Estimated lengths">
      {rows.map(({ id, label, value }, i) => (
        <AccountRow key={id} testID={`scan-length-${id}`} label={label} value={value} last={i === rows.length - 1} />
      ))}
    </RowGroup>
  );
}

function ProportionRows({ ranges }: { ranges: Readonly<Record<ScanRatioId, SavedRange>> }) {
  return (
    <RowGroup heading="Camera ratios">
      {SHOWN_RATIOS.map(([id, label], i) => (
        <AccountRow key={id} testID={`scan-range-${id}`} label={label}
          value={formatRange({ display: ranges[id] })} last={i === SHOWN_RATIOS.length - 1} />
      ))}
    </RowGroup>
  );
}
