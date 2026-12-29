// Community, clinical (gallery page layouts-lc1): every version opens, a change can be undone where it was made, and
// reporting hides a person until the reader brings them back. The 3D figure needs WebGL and is not drawn here.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { findGalleryPage } from '../../src/gallery/registry';
import { LayoutsLc1, readAddress } from '../../src/features/layouts/lc1';
import { VERSIONS } from '../../src/features/layouts/lc1/data';

afterEach(async () => { await cleanup(); });

describe('Community, clinical', () => {
  test('the page is registered and an unknown version opens the first', () => {
    expect(findGalleryPage('layouts-lc1')?.title).toBe('Community, clinical');
    expect(readAddress('?v=10').v).toBe(10);
    expect(readAddress('?v=11').v).toBe(1);
  });
  test.each(VERSIONS.map((v, i) => [v.title, i + 1] as const))('%s opens, and leaving can be taken back', async (_title, v) => {
    await render(<LayoutsLc1 search={`?v=${v}`} />);
    expect(screen.getByTestId(`lc1-v${v}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('open-settings'));
    await fireEvent.press(screen.getByTestId('go-leave'));
    await fireEvent.press(screen.getByTestId('leave-yes'));
    expect(screen.getByTestId('rejoin')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('undo'));
    expect(screen.queryByTestId('rejoin')).toBeNull();
  });
  test('a report hides the person, and Undo brings them back', async () => {
    await render(<LayoutsLc1 search="?v=2&state=report" />);
    await fireEvent.press(screen.getByTestId('why-0'));
    await fireEvent.press(screen.getByTestId('report-send'));
    expect(screen.queryByTestId('cell-ruth-0')).toBeNull();
    await fireEvent.press(screen.getByTestId('undo'));
    expect(screen.getByTestId('cell-ruth-0')).toBeTruthy();
  });
});
