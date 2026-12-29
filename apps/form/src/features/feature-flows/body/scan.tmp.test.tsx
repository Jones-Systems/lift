import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { FlowColumn } from '../kit';
import { FoundationProvider } from '../../shared/foundation';
import { BodyFlow, type BodyState } from './BodyFlow';
const show = (state: BodyState) => render(<FoundationProvider reduceMotion><FlowColumn><BodyFlow state={state} /></FlowColumn></FoundationProvider>);
const settle = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
beforeEach(() => { jest.useFakeTimers(); }); afterEach(() => { jest.useRealTimers(); });
const tap = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };
describe('Scan', () => {
  test('nothing opens by itself; the count can be called off', async () => {
    await show('scan'); await settle(20000); expect(screen.queryByTestId('scan-frame')).toBeNull();
    await tap('scan-open-camera'); expect(screen.getByTestId('scan-frame')).toBeTruthy(); await settle(20000); expect(screen.queryByTestId('scan-live')).toBeNull();
    await tap('scan-start'); await settle(400); await tap('scan-cancel-count'); await settle(20000); expect(screen.queryByTestId('scan-live')).toBeNull();
  });
  test('start leads through the checks to filming, five reps and the finish; delete can be undone', async () => {
    await show('scan-frame'); await tap('scan-start'); await settle(30000); expect(screen.getByTestId('scan-live')).toBeTruthy();
    for (let i = 0; i < 50 && !screen.queryByTestId('scan-done'); i += 1) await settle(1000);
    expect(screen.getByTestId('scan-done')).toBeTruthy(); await tap('scan-delete'); expect(screen.getByTestId('scan-again')).toBeTruthy(); expect(screen.queryByTestId('scan-review')).toBeNull();
    await tap('scan-delete-undo'); expect(screen.getByTestId('scan-review')).toBeTruthy(); await tap('scan-review'); expect(screen.getByTestId('body-review')).toBeTruthy();
  });
  test('finish before a rep asks; pausing offers help and carry on goes back to being in view', async () => {
    await show('scan-live'); await tap('scan-finish'); expect(screen.getByTestId('scan-help-none-yet')).toBeTruthy(); await tap('scan-carry-on'); expect(screen.getByTestId('scan-frame')).toBeTruthy();
    await settle(30000); expect(screen.getByTestId('scan-live')).toBeTruthy(); await settle(11000); await tap('scan-pause'); expect(screen.getByTestId('scan-help-menu')).toBeTruthy();
    await tap('scan-help-unwell-open'); await tap('scan-stop-keep'); await tap('scan-help-close'); expect(screen.getByTestId('body-review')).toBeTruthy();
  });
});
