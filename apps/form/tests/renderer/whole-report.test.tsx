// What a problem report holds, and what it never gives away.
import { describe, expect, test } from '@jest/globals';
import { coverKind, emptyReport, flipCover, hiddenOn, newPage, packetOf, toggleCover, toggleSpot, withPage, type Details } from '../../src/whole/report/report';
import { chatWords } from '../../src/whole/report/chat';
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

describe('what starts covered', () => {
  const weight = part(0, { label: '168.4 lb' }), title = part(1, { label: 'Body weight', heading: true }), save = part(2, { kind: 'button', label: 'Save' }), slider = part(3, { kind: 'button', label: 'Weight', amount: true }), chart = part(4, { kind: 'picture', label: 'Picture' });
  const covered = (shown: Shot, screen: string, under?: string, chat?: string[]) => shown.parts.filter((p) => coverKind(p, screen, under, chat)).map((p) => p.id);
  test('on a health screen numbers, pictures and sliders start covered, and titles and plain buttons do not', () => { expect(covered(shot(weight, title, save, slider, chart), 'body-weight')).toEqual([0, 3, 4]); });
  test('a weight that shows behind a sheet is covered too', () => { expect(covered(shot({ ...weight, behind: true }, save), 'help', 'body-weight')).toEqual([0]); });
  test('chats start covered wherever they show, and names, workouts and the weights in them do not', () => {
    const chat = chatWords({ areas: {} }), list = shot(part(0, { kind: 'button', label: 'Robin. Started' }), part(1, { kind: 'button', label: 'Cheer Jo' }), part(2, { label: 'Robin is working out now.' }), part(3, { label: 'Goblet squat, 3 sets, 30 lb' }), part(4, { kind: 'button', label: 'Chat, 2 new', shows: 'Chat, Robin: Starting mine now.' }), part(5, { label: 'Me. Early one.' }), part(6, { label: 'alex@example.com' }));
    for (const screen of ['today', 'people', 'group', 'person', 'account']) expect(covered(list, screen, screen, chat)).toEqual([4, 5]);
  });
  test('a short message is not found inside other words', () => { expect(covered(shot(part(0, { label: 'Done' }), part(1, { label: 'Done for today' }), part(2, { kind: 'button', label: 'Chat', shows: 'Chat, Jo: Done' })), 'people', 'people', ['Done'])).toEqual([0, 2]); });
  test('what someone is writing to a person is a chat, and an empty box is not', () => { expect(covered(shot(part(0, { kind: 'field', label: 'Message Morning crew', code: 'group-input', filled: true }), part(1, { kind: 'field', label: 'Message Morning crew', code: 'group-input' }), part(2, { kind: 'field', label: 'Name', code: 'name', filled: true })), 'group')).toEqual([0]); });
  test('words about pain start covered on any screen', () => { expect(covered(shot(part(0, { label: '3 sets, 25 lb' }), part(1, { label: 'Your knee is sore' })), 'today')).toEqual([1]); });
  test('an eye shows a part and hides it again, and pieces that lie together go as one', () => {
    const page = newPage(shot(weight, { ...chart, y: 30, h: 100 }, part(5, { label: 'Since Oct 26', y: 600 })), 'body-weight', 'Body weight'), open = flipCover(page, page.covers[0].id); expect(page.covers).toHaveLength(3); expect(hiddenOn(open).map((c) => c.y)).toEqual([600]); expect(hiddenOn(flipCover(open, page.covers[1].id))).toHaveLength(3);
  });
  test('a line gets room for its eye, unless something else is there', () => { const wide = (...more: Part[]) => newPage(shot(weight, ...more), 'body-weight', 'Body weight').covers[0].w; expect(wide()).toBe(142); expect(wide(part(6, { kind: 'button', label: 'Save', x: 120 }))).toBe(100); });
  test('a password or a card number is always covered, and no eye opens it', async () => {
    const page = newPage(shot(part(0, { kind: 'field', label: 'Password', secret: true }), part(1, { label: 'Card 4242 4242 4242 4242', y: 60 })), 'sign-in', 'Sign in'); expect(page.covers.map((c) => c.never)).toEqual([true, true]); const tried = page.covers.reduce((p, c) => flipCover(p, c.id), page); expect(hiddenOn(tried)).toHaveLength(2);
    expect((await packetOf({ ...emptyReport, pages: [toggleSpot(tried, { x: 0, y: 60, w: 100, h: 20, label: 'Card 4242 4242 4242 4242' })] }, details, '#000')).pages[0].spots[0].label).toBe('Hidden');
  });
  test('someone’s own video is always covered, no eye opens it, and a part with one in it keeps its name', async () => {
    const film = part(0, { kind: 'picture', label: 'Your video', film: true, y: 100, w: 72, h: 72 }), row = { x: 0, y: 90, w: 300, h: 90, label: 'Chair stand, easier' }; for (const screen of ['clip', 'goal', 'align-check', 'today']) { const page = newPage(shot(film, part(1, { label: '6 of 10 reps', y: 120, x: 100 })), screen, 'A page'); expect(page.covers.map((c) => [c.film, c.never, c.y])).toEqual([[true, true, 100]]); expect(hiddenOn(toggleCover(flipCover(page, page.covers[0].id), film))).toHaveLength(1); expect((await packetOf({ ...emptyReport, pages: [toggleSpot(page, row)] }, details, '#000')).pages[0].spots[0].label).toBe('Chair stand, easier'); }
  });
  test('a widened line stays inside the card around it', () => { const card = part(3, { kind: 'group', w: 130, h: 60 }), line = part(7, { label: '168.4 lb', up: 3 }); expect(newPage(shot(line, card), 'body-weight', 'Body weight').covers[0].w).toBe(124); });
});

describe('what is sent', () => {
  const weight = part(0, { label: '168.4 lb', y: 50 }), page = newPage(shot(weight), 'body-weight', 'Body weight');
  test('a covered spot keeps its place and loses its words', async () => { const sent = await packetOf({ ...emptyReport, pages: [toggleSpot(page, weight)] }, details, '#000'); expect(sent.pages[0].spots).toEqual([{ x: 0, y: 50, w: 100, h: 20, label: 'Hidden' }]); expect(JSON.stringify({ ...sent, pages: sent.pages.map((p) => ({ ...p, picture: null })) })).not.toContain('168'); });
  test('uncovering is the person’s own choice', async () => { const sent = await packetOf({ ...emptyReport, pages: [toggleSpot(flipCover(page, page.covers[0].id), weight)] }, details, '#000'); expect(sent.pages[0].spots[0].label).toBe('168.4 lb'); });
  test('details about the phone always go, and a picture can stay behind', async () => { const sent = await packetOf(withPage({ ...emptyReport, pages: [page] }, page.id, (p) => ({ ...p, noPicture: true })), details, '#000'); expect(sent.details).toEqual(details); expect(sent.pages[0].picture).toBeNull(); });
});
