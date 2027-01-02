// Reporting a problem in place: the whole flow, what it never loses, and what it never sends.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { launch } from '../../src/whole/core/store';
import { newPage, toggleSpot } from '../../src/whole/report/report';
import type { Part, Shot } from '../../src/whole/report/shot';
import { asked } from '../../src/whole/report/in-place/address';
import { asksToReport } from '../../src/whole/report/in-place/start';
import { aim, around, behindPin, EMPTY, numberAt, numberUnder, pinsOf, placeOn } from '../../src/whole/report/in-place/still';
import { everyLine, soundsHurt } from '../../src/whole/report/in-place/words';
import { takePicture } from '../../src/whole/report/capture';
import { WholeApp } from '../../src/whole/Shell';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
jest.mock('../../src/whole/report/in-place/address', () => ({ asked: jest.fn() }));
jest.mock('../../src/whole/report/capture', () => ({ canPicture: true, takePicture: jest.fn(), paintOver: async (shot: { uri: string }, places: unknown[]) => `${shot.uri}#${places.length}` }));

const part = (id: number, patch: Partial<Part>): Part => ({ id, up: null, kind: 'button', label: 'Part', x: 0, y: 0, w: 100, h: 40, ...patch });
const shot = (parts: Part[], patch: Partial<Shot> = {}): Shot => ({ uri: 'picture', x: 0, y: 0, w: 400, h: 800, parts, seen: { top: 0, height: 800 }, ...patch });
const START = part(1, { up: 0, label: 'Start', code: 'start', x: 20, y: 120 }), CARD = part(0, { kind: 'group', label: 'Card', y: 100, w: 300, h: 200 }), SORE = part(2, { kind: 'words', label: 'My knee is sore', y: 400 });
const picture = takePicture as jest.MockedFunction<typeof takePicture>, address = asked as jest.MockedFunction<typeof asked>;
const on = (yes: boolean) => address.mockReturnValue({ on: yes, step: null, mark: [], words: null });
const open = (at: string, state?: string) => render(<WholeApp start={() => launch(at, state)} />);
const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id, { includeHiddenElements: true })); };
const held = async () => { await act(async () => { await new Promise((done) => { setTimeout(done, 400); }); }); };
const point = (x: number, y: number) => fireEvent.press(screen.getByTestId('picture'), { nativeEvent: { locationX: x, locationY: y } });

beforeEach(() => { on(true); picture.mockReset(); picture.mockResolvedValue(shot([CARD, START, SORE])); });
afterEach(async () => { await cleanup(); });

test('without the address nothing of it exists', async () => {
  on(false); await open('help'); expect(screen.queryByTestId('report-row')).toBeNull(); await cleanup(); await open('weigh'); expect(screen.queryByTestId('report-here')).toBeNull(); await cleanup();
  await open('finish'); expect(screen.queryByTestId('report-corner')).toBeNull(); expect(screen.queryByTestId('told')).toBeNull();
});

test('several spots, one taken away, words, a look, and sent', async () => {
  await open('weigh'); await press('report-here'); await held(); expect(screen.getByText('Tap what’s wrong')).toBeTruthy();
  await point(30, 130); await point(250, 280); expect(screen.getByText('2 spots marked')).toBeTruthy(); await point(30, 130); expect(screen.getByText('1 spot marked')).toBeTruthy();
  await point(30, 130); expect(screen.getByText('Tap what’s wrong')).toBeTruthy(); await point(30, 700); await point(30, 130); expect(screen.getByText('2 spots marked')).toBeTruthy(); // Start lies in the marked card, so that tap took the card away.
 
  await press('to-write'); expect(screen.getByTestId('to-check').props.accessibilityState?.disabled ?? screen.getByTestId('to-check').props['aria-disabled']).toBe(true); await fireEvent.changeText(screen.getByTestId('report-words'), 'Nothing happens.'); await press('to-check'); await held();
  await press('every-line'); expect(screen.getByText(/Mark 2: Start \(start\)/)).toBeTruthy(); expect(screen.getByText(/^Version: Form/)).toBeTruthy(); expect(screen.queryByTestId('details')).toBeNull();
  await press('send'); await held(); expect(screen.getByText('This is a sample, so nothing was really sent.')).toBeTruthy(); await press('sent-done'); expect(screen.queryByTestId('report-sent')).toBeNull(); expect(screen.getByTestId('sheet')).toBeTruthy();
});

test('something else: the app works, the page that is found takes the place of the one nobody marked, and Stop gives back what was there', async () => {
  await open('plan'); await press('coach-button'); await press(screen.queryByTestId('report-from-coach') ? 'report-from-coach' : 'report-here'); await held(); expect(screen.queryByTestId('sheet')).toBeNull();
  await press('something-else'); await press('where-go'); expect(screen.getByTestId('report-bar')).toBeTruthy(); await press('tab-progress'); await press('report-page'); await held();
  await press('whole-page'); await press('to-write'); expect(screen.getByTestId('see-progress')).toBeTruthy(); expect(screen.queryByTestId('see-plan')).toBeNull();
  await fireEvent.changeText(screen.getByTestId('report-words'), 'Too slow'); await press('another-page'); await press('where-go'); await press('tab-more'); await press('report-stop'); expect(screen.getByTestId('see-progress')).toBeTruthy(); expect(screen.getByTestId('report-words').props.value).toBe('Too slow');
});

test('closing asks first, and only when there is something to lose', async () => {
  await open('weigh'); await press('report-here'); await held(); await press('whole-page'); await press('tray-close'); await press('keep-report'); expect(screen.getByText('Whole page marked')).toBeTruthy();
  await press('tray-close'); await press('throw-away'); expect(screen.queryByTestId('held')).toBeNull(); await press('report-here'); await held(); await press('tray-close'); expect(screen.queryByTestId('held')).toBeNull();
});

test('a workout goes on under it, and the pause sheet makes way for the workout', async () => {
  await open('pause'); await press('report-row'); await held(); expect(screen.getByTestId('still-going')).toBeTruthy(); expect(screen.queryByTestId('pause-sheet', { includeHiddenElements: true })).toBeNull(); await press('tray-close'); expect(screen.getByTestId('workout')).toBeTruthy();
});

test('from Help it asks where, and offers the page they were on', async () => {
  await open('plan'); await press('tab-more'); await press('more-help'); await press('report-row'); expect(screen.getByTestId('report-where')).toBeTruthy(); expect(picture).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Go back to Plan')); expect(screen.getByTestId('report-bar')).toBeTruthy(); expect(screen.getByTestId('plan')).toBeTruthy();
});

test('every part can be chosen by name, and a phone that can’t take a picture still takes words', async () => {
  await open('weigh'); await press('report-here'); await held(); await press('to-list'); await press('part-start'); expect(screen.getByTestId('part-start').props.accessibilityState?.checked ?? screen.getByTestId('part-start').props['aria-checked']).toBe(true); await press('list-done'); expect(screen.getByText('1 spot marked')).toBeTruthy(); await cleanup();
  picture.mockResolvedValue(null); await open('weigh'); await press('report-here'); await held(); expect(screen.getByTestId('report-words')).toBeTruthy();
});

describe('a long page, laid out as the screen it was', () => {
  const TAB = part(3, { code: 'tab-plan', label: 'Plan', x: 80, y: 1900, w: 80, h: 60 }), COACH = part(4, { code: 'coach-button', label: 'Coach', x: 320, y: 1830, w: 56, h: 56 }), long = shot([START, TAB, COACH], { h: 2000, seen: { top: 300, height: 800 }, moves: { from: 0, to: 800 } }), pins = pinsOf(long, 28);
  test('the tabs and Coach stand where they stood', () => { expect(pins.map((p) => [p.y, p.at, p.round])).toEqual([[1899, 699, 0], [1830, 630, 28]]); });
  test('a finger on a tab finds the tab, and elsewhere what is scrolled under it', () => { expect(placeOn(pins, 100, 720, 300)).toEqual({ x: 100, y: 1920 }); expect(placeOn(pins, 100, 200, 300)).toEqual({ x: 100, y: 500 }); });
  test('a Coach button above the part that moves stays with the top', () => { expect(pinsOf(shot([part(4, { code: 'coach-button', x: 320, y: 66, w: 48, h: 48 })], { h: 840, seen: { top: 0, height: 800 }, moves: { from: 142, to: 500 } }), 28).map((p) => p.round)).toEqual([0, 0]); });
  test('what scrolls under the tabs is behind them, until everything moves', () => { expect([behindPin(pins, 100, 1020, 300, 1200), behindPin(pins, 100, 900, 300, 1200), behindPin(pins, 100, 1020, 0, 1200)]).toEqual([true, false, false]); });
  test('a screen that fits has nothing to lay out again', () => { expect(pinsOf(shot([TAB]), 28)).toEqual([]); });
});

describe('aiming', () => {
  const page = newPage(shot([CARD, START]), 'today', 'Today');
  test('an empty place can be marked, and a tap on it takes it away', () => { const spot = aim(page, 200, 600); expect(spot.label).toBe(EMPTY); const with1 = toggleSpot(page, spot); expect(toggleSpot(with1, aim(with1, 205, 610)).spots).toEqual([]); });
  test('the next tap anywhere on a mark, or on its number, is that mark and nothing behind it', () => {
    const grown = toggleSpot(page, CARD), inside = aim(grown, START.x + 5, START.y + 5); expect(inside.label).toBe('Card'); expect(toggleSpot(grown, inside).spots).toEqual([]);
    const two = toggleSpot(toggleSpot(page, CARD), START), at = numberAt(two.spots[1]); expect(aim(two, START.x + 5, START.y + 5).label).toBe('Start'); expect(numberUnder(two.spots, [], at, at)?.label).toBe('Start'); expect(numberUnder(two.spots, [], { x: at.x + 60, y: at.y + 60 }, null)).toBeUndefined();
  });
  test('a mark can grow to what is around it', () => { const with1 = toggleSpot(page, START); expect(around(page.shot, with1.spots[0])?.label).toBe('Card'); });
});

test('a covered mark loses its name in every line that goes, and the phone’s details are in them', () => {
  const lines = everyLine({ words: 'Hi', details: { version: '1.0', device: 'A phone', screenSize: '400 by 800', textSize: 'Standard', when: 'Jan 6' }, pages: [{ screen: 'sore', title: 'Sore', whole: false, spots: [{ x: 1, y: 2, w: 3, h: 4, label: 'Hidden' }], picture: null }] }).flatMap((x) => x.lines); expect(lines).toEqual(['Hi', 'Page name: sore', 'Mark 1: Hidden, 1 across, 2 down, 3 by 4', 'No picture', 'Version: 1.0', 'Phone: A phone', 'Screen: 400 by 800', 'Text size: Standard', 'Time: Jan 6']);
});
test('words that sound hurt bring help first, and Coach knows when someone wants to report', () => {
  expect(['My knee hurts now', 'I feel dizzy'].map(soundsHurt)).toEqual([true, true]); expect(soundsHurt('The button is slow')).toBe(false);
  expect(['I want to report a problem', 'there is a bug', 'this screen is frozen'].map(asksToReport)).toEqual([true, true, true]); expect(['My knee isn’t working well', 'Make today shorter', 'how did my group do'].map(asksToReport)).toEqual([false, false, false]);
});
