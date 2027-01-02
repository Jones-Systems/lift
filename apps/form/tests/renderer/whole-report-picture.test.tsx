// Reporting a problem with the picture first: the whole way through, and the small sums behind it.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { launch } from '../../src/whole/core/store';
import { around, asksToReport, blocks, freePlace, itemsOf, listed, mayBeHurt, packetLines, point, reshape, takeAway, toggleWhole, under, type PicPage } from '../../src/whole/report/picture/model';
import { emptyReport, newPage, packetOf, type Details } from '../../src/whole/report/report';
import type { Part, Shot } from '../../src/whole/report/shot';
import { WholeApp } from '../../src/whole/Shell';

const mockPart = (id: number, patch: Partial<Part>): Part => ({ id, up: null, kind: 'words', label: 'Words', x: 0, y: 0, w: 100, h: 20, ...patch });
const mockShot = (...parts: Part[]): Shot => ({ uri: 'data:image/png;base64,AAAA', x: 0, y: 0, w: 400, h: 800, parts, seen: { top: 0, height: 800 } });
const mockCard = mockPart(0, { kind: 'group', label: 'Card', x: 20, y: 100, w: 360, h: 200 }), mockStart = mockPart(1, { up: 0, kind: 'button', label: 'Start', code: 'start', x: 40, y: 200, w: 300, h: 56 }), mockTitle = mockPart(2, { label: 'Full body', x: 40, y: 120, w: 120, h: 24 }), mockFriend = mockPart(3, { label: 'Robin is working out now.', x: 40, y: 500, w: 200, h: 20 });
// The test runtime has no screen to take a picture of.
let mockReady: Promise<void> = Promise.resolve();
jest.mock('../../src/whole/report/capture', () => ({ canPicture: true, takePicture: () => mockReady.then(() => mockShot(mockCard, mockStart, mockTitle, mockFriend)), paintOver: (shot: Shot) => Promise.resolve(shot.uri) }));
jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
afterEach(async () => { await cleanup(); });
const open = (at: string, on = true) => render(<WholeApp start={() => launch(at)} report={on ? {} : undefined} />), press = (id: string) => fireEvent.press(screen.getByTestId(id));
const begin = async (at: string) => { await open(at); await press('coach-button'); await press('report-start'); await screen.findByTestId('report-point'); };

describe('the whole way through', () => {
  test('without the address there is no way in, and nothing is added', async () => { await open('today', false); await press('coach-button'); expect(screen.queryByTestId('report-start')).toBeNull(); expect(screen.queryByTestId('report-said')).toBeNull(); });
  test('mark two, take one away, say what is wrong, see it, send it', async () => {
    await begin('today'); expect(screen.getByTestId('report-next').props.accessibilityState?.disabled ?? screen.getByTestId('report-next').props['aria-disabled']).toBe(true);
    await press('report-list'); await press('part-1'); await press('part-2'); await press('part-2'); await press('report-next');
    expect(screen.getByTestId('report-item-1')).toBeTruthy(); expect(screen.queryByTestId('report-item-2')).toBeNull(); await fireEvent.changeText(screen.getByTestId('report-note'), 'Start did nothing'); await press('report-next');
    await screen.findByTestId('report-check'); await press('report-lines'); expect(screen.getAllByText(/Start did nothing/).length).toBeGreaterThan(1); expect(screen.queryByText(/Version: /)).toBeNull();
    await press('report-details-yes'); await press('report-send'); expect(await screen.findByTestId('report-sample')).toBeTruthy(); await press('report-done'); expect(screen.queryByTestId('report')).toBeNull();
  });
  test('while the picture is being taken, the screen says so', async () => {
    let ready = () => {}; mockReady = new Promise<void>((done) => { ready = done; });
    try { await open('today'); await press('coach-button'); await press('report-start'); expect(screen.getByText('Taking the picture…')).toBeTruthy(); } finally { ready(); mockReady = Promise.resolve(); }
    await screen.findByTestId('report-point'); expect(screen.queryByText('Taking the picture…')).toBeNull();
  });
  test('something else: the app can be used, Stop brings the same marks back, and a second page keeps the first', async () => {
    await begin('today'); await press('report-list'); await press('part-1'); await press('report-else'); await press('report-go'); expect(screen.queryByTestId('report')).toBeNull();
    await press('report-stop'); await press('report-next'); expect(screen.getByTestId('report-item-1')).toBeTruthy(); await press('report-add'); await press('report-go');
    await press('tab-progress'); await press('report-here'); await screen.findByTestId('report-point'); await press('report-whole'); await press('report-next'); expect(screen.getByTestId('report-item-1')).toBeTruthy(); expect(screen.getByTestId('report-item-2')).toBeTruthy();
  });
  test('a friend’s name starts covered, so a mark on it goes without the words', async () => {
    await begin('today'); await press('report-list'); await press('part-3'); await press('report-next'); await press('report-next'); await screen.findByTestId('report-check'); await press('report-lines'); expect(screen.getByText(/^1\. Covered/)).toBeTruthy(); expect(screen.queryByText(/^1\. .*Robin/)).toBeNull();
  });
  test('closing asks first once something is marked, and keeps it', async () => {
    await begin('today'); await press('report-whole'); await press('report-close'); expect(screen.getByTestId('report-leave')).toBeTruthy(); await press('report-keep'); await press('report-next'); expect(screen.getByTestId('report-item-1')).toBeTruthy();
  });
  test('from Help, the first question is where the problem is', async () => { await open('help'); await press('report-start'); expect(screen.getByTestId('report-find')).toBeTruthy(); expect(screen.getByText('The problem is on Help')).toBeTruthy(); await press('report-go'); expect(screen.getByTestId('report-here')).toBeTruthy(); });
});

describe('pointing', () => {
  const page = (): PicPage => newPage(mockShot(mockCard, mockStart, mockTitle), 'today', 'Today');
  test('the smallest part wins, a near miss counts, and an empty place can be marked', () => { expect(under(page(), 60, 220)[0].label).toBe('Start'); expect(under(page(), 60, 262)[0].label).toBe('Start'); expect(under(page(), 200, 285)[0].label).toBe('Card'); expect(under(page(), 200, 700)[0].label).toBe('An empty place'); });
  test('the list leaves out parts with no name, but never one that is marked', () => {
    const bare = mockPart(7, { kind: 'group', label: 'This part', x: 20, y: 400, w: 360, h: 200 }), short = mockPart(8, { label: 'Mon', x: 20, y: 620 }), all = newPage(mockShot(mockStart, mockTitle, bare, short), 'today', 'Today');
    expect(listed(all).map((p) => p.label)).toEqual(['Start', 'Full body']); expect(listed(point(all, 200, 500).page).map((p) => p.label)).toEqual(['Start', 'Full body', 'This part']);
  });
  test('bigger keeps the number and the words', () => { const a = point(page(), 60, 220), said = { ...a.page, spots: a.page.spots.map((s) => ({ ...s, words: 'Stuck' })) }, [big] = around(said, said.spots[0]), after = reshape(said, a.id, big); expect([after.spots[0].id, after.spots[0].label, after.spots[0].words]).toEqual([a.id, 'Card', 'Stuck']); expect(takeAway(after, a.id).spots).toEqual([]); });
  test('the whole page sets spots aside, and changing one’s mind brings them back', () => { const a = point(page(), 60, 220).page, whole = toggleWhole(a); expect([whole.whole, whole.spots.length]).toEqual([true, 0]); expect(toggleWhole(whole).spots).toEqual(a.spots); });
  test('numbers run on through the pages', () => { const a = point(point(page(), 60, 220).page, 60, 130).page, b = toggleWhole(page()); expect(itemsOf({ ...emptyReport, pages: [a, b] }).map((x) => [x.n, x.label])).toEqual([[1, 'Start'], [2, 'Full body'], [3, 'The whole page']]); });
});

describe('words', () => {
  const details: Details = { version: '1.0', device: 'A phone', screenSize: '400 by 800', textSize: 'Standard', when: 'Jan 6' };
  test('every line shown is from what is sent, and details only after a yes', async () => {
    const page = point(newPage(mockShot(mockPart(0, { label: '168.4 lb', y: 50 })), 'body-weight', 'Body weight'), 20, 55).page, no = packetLines(await packetOf({ ...emptyReport, pages: [page], words: 'Wrong' }, details, '#000')), yes = packetLines(await packetOf({ ...emptyReport, pages: [page], details: true }, details, '#000'));
    expect(no[0]).toBe('Your note: Wrong'); expect(no.join()).not.toContain('168'); expect(no.at(-1)).toBe('Phone details: none'); expect(yes).toContain('Phone: A phone');
  });
  test('a hurt body is not a broken app', () => { expect([asksToReport('The timer is stuck'), asksToReport('report a problem'), asksToReport('My knee hurts'), asksToReport('Is my squat working?')]).toEqual([true, true, false, false]); expect([mayBeHurt('my chest feels tight'), mayBeHurt('the button did nothing')]).toEqual([true, false]); });
});

test('the floating button finds room beside what must stay free', () => {
  const room = { x: 12, y: 60, w: 376, h: 700 }, save = { x: 0, y: 680, w: 400, h: 80 }, home = { x: 12, y: 700 }, things = { hard: [save], firm: [], soft: [] }, at = freePlace(260, 56, room, home, things);
  expect(blocks(home, 260, 56, things)).toBeGreaterThan(0); expect([at.blocked, blocks(at, 260, 56, things)]).toEqual([0, 0]); expect(at.y + 56).toBeLessThanOrEqual(680);
});
