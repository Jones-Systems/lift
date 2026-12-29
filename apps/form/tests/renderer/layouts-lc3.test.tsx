import { describe, expect, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { CommunityLayouts, VERSIONS } from '../../src/features/layouts/lc3/CommunityLayouts';
import { findGalleryPage } from '../../src/gallery/registry';

const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };

describe('community layouts', () => {
  test('ten named versions open from one gallery page, each with a way to privacy', async () => {
    expect(findGalleryPage('layouts-lc3')?.Component).toBe(CommunityLayouts);
    expect(VERSIONS.map((v) => Number.parseInt(v.title, 10))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (let v = 1; v <= 10; v += 1) { const view = await render(<CommunityLayouts v={v} />); expect(screen.getByTestId('lc3-privacy')).toBeTruthy(); await view.unmount(); }
  });

  test('a note to one person can be sent and taken back', async () => {
    await render(<CommunityLayouts v={10} />);
    await press('lc3-hello'); await press('lc3-line-0'); await press('lc3-send');
    expect(screen.getByText('Sent to Marian.')).toBeTruthy();
    await press('lc3-undo');
    expect(screen.queryByText('Sent to Marian.')).toBeNull(); expect(screen.getByTestId('lc3-hello')).toBeTruthy();
  });

  test('leaving the group shows the way back to the week', async () => {
    await render(<CommunityLayouts v={2} />);
    await press('lc3-privacy'); await press('lc3-leave'); await press('lc3-leave-now'); await press('lc3-left');
    expect(screen.queryByTestId('lc3-day-wed')).toBeNull();
    await press('lc3-return');
    expect(screen.getByTestId('lc3-day-wed')).toBeTruthy();
  });

  test('a shared session starts only after it is named, listed and asked for', async () => {
    await render(<CommunityLayouts v={6} />);
    await press('lc3-join'); await press('lc3-ready');
    expect(screen.queryByTestId('lc3-log')).toBeNull(); expect(screen.getByText('Calf raise')).toBeTruthy();
    await press('lc3-start'); await press('lc3-log');
    expect(screen.getByText('Set 1 logged, 8 reps.')).toBeTruthy();
  });
});
