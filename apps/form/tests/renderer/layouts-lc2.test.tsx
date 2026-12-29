import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Lc2Layout, versions } from '../../src/features/layouts/lc2';
import { answerTo, questions } from '../../src/features/layouts/lc2/data';
import { apply, goBack, start } from '../../src/features/layouts/lc2/state';
import { topicOf } from '../../src/features/layouts/lc2/V5';
import { fits } from '../../src/features/layouts/lc2/V7';
import { findGalleryPage } from '../../src/gallery/registry';

afterEach(async () => { await cleanup(); });

describe('Community, refined', () => {
  test('is one gallery page with ten differently named versions', () => {
    expect(findGalleryPage('layouts-lc2')?.title).toBe('Community, refined');
    expect(new Set(versions.map((v) => v.title)).size).toBe(10);
  });
  test('every version and every main state draws', async () => {
    for (const [i, version] of versions.entries()) for (const state of version.states) {
      const view = await render(<Lc2Layout v={i + 1} state={state} calm />);
      expect(screen.getByTestId(`layouts-lc2-${i + 1}`)).toBeTruthy();
      await view.unmount();
    }
  });
  test('a change can be taken back where it was made', async () => {
    await render(<Lc2Layout v={2} calm />);
    await fireEvent.press(screen.getByTestId('join'));
    expect(screen.getByTestId('see-plan')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('undo'));
    expect(screen.getByTestId('join')).toBeTruthy();
  });
  test('undo restores the facts from before the change, and an answer goes with its question', () => {
    const asked = apply({ facts: start, before: null, change: null }, { asked: 'Why?' }, { where: 'x', text: 'Sent.' });
    expect(goBack(apply(asked, { answered: true })).facts).toEqual(start);
  });
  test('the sentence only finds people who fit all of it, and answers match their question', () => {
    expect(fits({ count: 1, care: 0, when: 1, where: 0, see: 0 }).map((p) => p.id)).toEqual(['ruth', 'walter']);
    expect(fits({ count: 1, care: 1, when: 1, where: 0, see: 0 })).toEqual([]);
    expect(topicOf('My knee on the stairs')).toBe('knees');
    expect(topicOf('What about shoes?')).toBeNull();
    expect(new Set(questions.yours.map(answerTo)).size).toBe(3);
  });
});
