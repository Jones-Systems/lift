import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { ScanResult } from '../../../src/body/ScanResult';
import type { ScanEstimate } from '../../../src/body/scan/bodyScan';
import type { BodyScanSaveInput, SavedBodyScan, SavedLengths } from '../../../src/body/scan/proportions';

afterEach(async () => { await cleanup(); });

const lengths: SavedLengths = {
  method: 'height_scaled_pose_v1', heightCm: 175, armSpan: { cm: 185, errorCm: 4.6 }, hipToAnkle: { cm: 85, errorCm: 2.1 },
  rounds: 2, shotsPerView: 10, depth: 'none', correction: { version: 'synthetic', testedOn: 'public_data' },
};
const range = (value: number, low: number, high: number) => ({ value, low, high, display: { low, high } });
const estimate = (changes: Partial<ScanEstimate> = {}): ScanEstimate => ({
  status: 'estimated', source: 'vision', basis: 'projected_2d', confidence: 'medium', minimumConfidence: 0.6, disagreement: 0,
  ranges: { torsoToLeg: range(0.6, 0.55, 0.65), shoulderToHip: range(1.4, 1.2, 1.6), upperArmToForearm: range(1, 0.9, 1.1),
    armSpanToHeight: range(0.86, 0.82, 0.9) },
  femurToTibiaRatio: 1.04,
  capture: { motion: 'measured', maxTiltDeg: 0.5, shortEdgePx: 1200, lensType: 'rear_wide', zoomFactor: 1, visionRevision: 1 },
  ...changes,
});
const show = async (result: ScanEstimate, unit: 'cm' | 'ft-in' = 'cm') => {
  const save = jest.fn(async (input: BodyScanSaveInput, _key: string) =>
    ({ ...input, id: 'scan-1', createdAt: '2026-12-25T10:00:00.000Z' }) as SavedBodyScan);
  const nothing = () => {};
  await render(<ScanResult result={result} unit={unit} save={save} createKey={() => 'key-1'} current={() => true}
    onSaved={nothing} onRetake={nothing} onDone={nothing} />);
  return save;
};

test('lengths are shown in whole centimetres with their range, and never as ratios or as measured', async () => {
  await show(estimate({ lengths }));
  // Pulled toward the averages for 175 cm, 180.1 and 83.5: 182.7 ± 4.3 and 84.3 ± 2.4, with the range rounded outward.
  expect(screen.getByText('about 183 cm (178–187)')).toBeTruthy();
  expect(screen.getByText('about 84 cm (81–87)')).toBeTruthy();
  expect(screen.queryByTestId('scan-range-torsoToLeg')).toBeNull();
  expect(screen.getByText(/Not a tape measurement\. We haven’t yet checked this against tape measurements\./)).toBeTruthy();
  expect(screen.queryByText(/\b(accurate|precise|measured|bone|medium|high)\b/i)).toBeNull();
});

test('someone who uses feet and inches sees inches, and centimetres are still what is saved', async () => {
  const save = await show(estimate({ lengths }), 'ft-in');
  // 182.7 cm (178.4 to 186.9) and 84.3 cm (81.9 to 86.7).
  expect(screen.getByText('about 72 in (70–74)')).toBeTruthy();
  expect(screen.getByText('about 33 in (32–35)')).toBeTruthy();
  expect(screen.queryByText(/ cm /)).toBeNull();
  await fireEvent.press(screen.getByTestId('scan-save'));
  expect(save.mock.calls[0]![0].lengths).toEqual(lengths);
});

test('Save says that lengths and height are kept, and keeps them', async () => {
  const save = await show(estimate({ lengths }));
  expect(screen.getByText(/keeps these lengths, the height you entered/)).toBeTruthy();
  await fireEvent.press(screen.getByTestId('scan-save'));
  expect(save.mock.calls[0]![0].lengths).toEqual(lengths);
});

test('a length the scan could not give is left out, and a scan with none shows the camera ratios', async () => {
  const { armSpan: _, ...legOnly } = lengths;
  await show(estimate({ lengths: legOnly }));
  expect(screen.queryByTestId('scan-length-armSpan')).toBeNull();
  expect(screen.getByTestId('scan-length-hipToAnkle')).toBeTruthy();
  await cleanup();
  const save = await show(estimate());
  expect(screen.getByText('0.55–0.65')).toBeTruthy();
  expect(screen.queryByText(/the height you entered/)).toBeNull();
  await fireEvent.press(screen.getByTestId('scan-save'));
  expect('lengths' in save.mock.calls[0]![0]).toBe(false);
});
