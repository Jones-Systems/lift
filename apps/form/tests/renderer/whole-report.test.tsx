// What a problem report holds, and what it never gives away.
import { describe, expect, test } from '@jest/globals';
import { emptyReport, newPage, packetOf, privateParts, toggleCover, toggleSpot, withPage, type Details } from '../../src/whole/report/report';
import { otherNames } from '../../src/whole/report/names';
import { partsAt, type Part, type Shot } from '../../src/whole/report/shot';

const part = (id: number, patch: Partial<Part>): Part => ({ id, up: null, kind: 'words', label: 'Words', x: 0, y: 0, w: 100, h: 20, ...patch });
const shot = (...parts: Part[]): Shot => ({ uri: 'data:image/png;base64,AAAA', x: 0, y: 0, w: 400, h: 800, parts, seen: { top: 0, height: 800 } });
const details: Details = { version: '1.0', device: 'A phone', screenSize: '400 by 800', textSize: 'standard', when: 'Jan 6' };

describe('pointing at a part', () => {
  const card = part(0, { kind: 'group', label: 'Card', y: 100, w: 300, h: 200 }), button = part(1, { up: 0, kind: 'button', label: 'Start', x: 20, y: 120, w: 100, h: 40 }), under = part(2, { label: '168 lb', y: 110, x: 10, w: 20, h: 20, behind: true });
  test('finds the smallest first, then what is around it, and never what lies behind a sheet', () => { expect(partsAt(shot(card, button, under), 25, 125).map((p) => p.label)).toEqual(['Start', 'Card']); });
  test('a near miss still counts, and empty space finds nothing', () => { expect(partsAt(shot(button), 125, 140).map((p) => p.label)).toEqual(['Start']); expect(partsAt(shot(button), 300, 700)).toEqual([]); });
  test('several spots can be marked, a second tap takes one away, and a spot ends the whole page', () => {
    let page = { ...newPage(shot(card, button), 'today', 'Today'), whole: true };
    page = toggleSpot(toggleSpot(page, card), button); expect([page.spots.map((x) => x.label), page.whole]).toEqual([['Card', 'Start'], false]); expect(toggleSpot(page, card).spots.map((x) => x.label)).toEqual(['Start']);
  });
});

describe('private things', () => {
  const weight = part(0, { label: '168.4 lb' }), title = part(1, { label: 'Body weight', heading: true }), save = part(2, { kind: 'button', label: 'Save' }), slider = part(3, { kind: 'button', label: 'Weight', amount: true }), chart = part(4, { kind: 'picture', label: 'Picture' });
  test('on a health screen numbers, pictures and sliders start covered, and titles and plain buttons do not', () => { expect(privateParts(shot(weight, title, save, slider, chart), 'body-weight').map((p) => p.id)).toEqual([0, 3, 4]); });
  test('a weight that shows behind a sheet is covered too', () => { const behind = { ...weight, behind: true }; expect(privateParts(shot(behind, save), 'help', 'body-weight').map((p) => p.id)).toEqual([0]); });
  test('other people’s names start covered on every screen, and a word that only holds one does not', () => {
    const list = shot(part(0, { kind: 'button', label: 'Robin. Started' }), part(1, { kind: 'button', label: 'Cheer Jo' }), part(2, { label: 'Robin is working out now.' }), part(3, { label: 'Joint care' }), part(4, { kind: 'button', label: 'Start' }), part(5, { kind: 'button', label: 'Chat, 2 new', shows: 'Chat, Robin: Starting mine now.' }));
    expect(privateParts(list, 'today', 'today', otherNames({ areas: {} })).map((p) => p.id)).toEqual([0, 1, 2, 5]);
  });
  test('ordinary screens stay as they are, apart from words about pain or an address', () => { expect(privateParts(shot(part(0, { label: '3 sets, 25 lb' }), part(1, { label: 'Your knee is sore' }), part(2, { label: 'sam@example.com' })), 'today').map((p) => p.id)).toEqual([1, 2]); });
});

describe('what is sent', () => {
  const weight = part(0, { label: '168.4 lb', y: 50 }), page = newPage(shot(weight), 'body-weight', 'Body weight');
  test('a covered spot keeps its place and loses its words', async () => { const sent = await packetOf({ ...emptyReport, pages: [toggleSpot(page, weight)] }, details, '#000'); expect(sent.pages[0].spots).toEqual([{ x: 0, y: 50, w: 100, h: 20, label: 'Covered' }]); expect(JSON.stringify({ ...sent, pages: sent.pages.map((p) => ({ ...p, picture: null })) })).not.toContain('168'); });
  test('uncovering is the person’s own choice', async () => { const sent = await packetOf({ ...emptyReport, pages: [toggleSpot(toggleCover(page, weight), weight)] }, details, '#000'); expect(sent.pages[0].spots[0].label).toBe('168.4 lb'); });
  test('details go only after a clear yes, and a picture can stay behind', async () => {
    const r = withPage({ ...emptyReport, pages: [page] }, page.id, (p) => ({ ...p, noPicture: true }));
    expect((await packetOf(r, details, '#000')).details).toBeNull(); expect((await packetOf({ ...r, details: false }, details, '#000')).details).toBeNull(); expect((await packetOf({ ...r, details: true }, details, '#000')).details).toEqual(details); expect((await packetOf(r, details, '#000')).pages[0].picture).toBeNull();
  });
});
