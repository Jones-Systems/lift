// The Articles list and reader over a made-up client, and the way in on Today. Every article here is invented.
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AppState, Linking, Pressable, Text } from 'react-native';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { LibraryArticle, LibraryClient, LibrarySummary } from '../../../src/api/library';
import type { HomeSlotContext } from '../../../src/features/contract';
import { LibraryHomeEntry, LibrarySlot } from '../../../src/features/library/LibraryScreens';

jest.mock('../../../src/api/library', () => ({ createLibraryClient: () => { throw new Error('Tests pass a client'); } }));
afterEach(async () => { await cleanup(); });

const hash = 'a'.repeat(64);
const entry = (slug: string, area: string, title: string, over: Partial<LibrarySummary> = {}): LibrarySummary =>
  ({ schemaVersion: 1, slug, area, title, summary: `${title}, in short.`, contentHash: hash, kinds: ['guideline'], minutes: 2, ...over });
const bag = entry('bag', 'equipment', 'Pack a small bag'), log = entry('log', 'training-log', 'Read a log');
const article = (over: Partial<LibraryArticle> = {}): LibraryArticle => {
  const { kinds: _, ...rest } = bag;
  return { ...rest, answer: ['Pack what you use. [[s1,s2]]'],
    sections: [{ heading: 'Begin small', paragraphs: ['One towel is enough. [[s2]]'], checklist: ['Towel', 'Bottle'] }],
    sources: [{ kind: 'guideline', title: 'Made-up guide', url: 'https://example.org/guide' },
      { kind: 'trial', title: 'Made-up trial', url: 'https://example.org/trial', publisher: 'Nobody', accessed: '2026-01-15' }],
    sourceYears: [2024, 2025], clinicianReview: null, ...over };
};

type Reply<T> = T | Error;
function library(start: { items?: Reply<LibrarySummary[]>; article?: Reply<LibraryArticle | null>; saved?: boolean; body?: Record<string, string> } = {}) {
  const now = { items: [bag, log] as Reply<LibrarySummary[]>, article: article() as Reply<LibraryArticle | null>, saved: false, body: {} as Record<string, string>, ...start };
  const give = <T,>(reply: Reply<T>, onSaved?: () => void) => {
    if (reply instanceof Error) throw reply;
    if (now.saved) onSaved?.();
    return reply;
  };
  const client: LibraryClient = {
    list: jest.fn(async ({ q }: { q?: string } = {}, onSaved?: () => void) => ({ schemaVersion: 1 as const,
      articles: give(now.items, onSaved).filter(a => !q || (now.body[a.slug] ?? '').includes(q)) })),
    article: jest.fn(async (_slug: string, onSaved?: () => void) => give(now.article, onSaved)),
  };
  return { now, client };
}
const open = async (client: LibraryClient) => { await render(<LibrarySlot onClose={() => {}} client={client} />); };
const openBag = async (client: LibraryClient) => {
  await open(client);
  await fireEvent.press(await screen.findByRole('button', { name: /^Pack a small bag/ }));
};
const rows = () => screen.queryAllByTestId(/^a-article-(bag|log)$/).map(row => row.props.testID);

test('the list shows each title, summary, topic and reading time', async () => {
  await open(library().client);
  expect(await screen.findByText('2 articles')).toBeTruthy();
  expect(screen.getByText('Pack a small bag, in short.\nEquipment · 2 min read')).toBeTruthy();
  expect(screen.getByText('Read a log, in short.\nTraining log · 2 min read')).toBeTruthy();
});

test('topics are checkboxes that narrow the list, and clearing brings everything back', async () => {
  await open(library().client);
  const topic = await screen.findByRole('checkbox', { name: 'Equipment, Topic' });
  await fireEvent.press(topic);
  expect(screen.getByRole('checkbox', { name: 'Equipment, Topic', checked: true })).toBeTruthy();
  expect(rows()).toEqual(['a-article-bag']);
  await fireEvent.press(screen.getByRole('button', { name: 'Clear search and topics' }));
  expect(rows()).toEqual(['a-article-bag', 'a-article-log']);
});

test('search finds words in the list at once and words inside an article from the service', async () => {
  await open(library({ body: { log: 'columns' } }).client);
  await fireEvent.changeText(await screen.findByLabelText('Search articles'), 'small');
  expect(rows()).toEqual(['a-article-bag']);
  await fireEvent.changeText(screen.getByLabelText('Search articles'), 'columns');
  expect(screen.getByText('Searching…')).toBeTruthy();
  await waitFor(() => expect(rows()).toEqual(['a-article-log']));
  await fireEvent.changeText(screen.getByLabelText('Search articles'), 'nothing');
  expect(await screen.findByText('No articles match. Try another word or clear the filters.')).toBeTruthy();
});

test('an article gives its answer first, then sections, then numbered sources with the kind of study', async () => {
  await openBag(library().client);
  const order = JSON.stringify((await screen.findByTestId('screen-article')).toJSON());
  const at = ['Pack what you use.', 'No clinician has reviewed this article.', 'Begin small', 'One towel is enough.', '1. Made-up guide', '2. Made-up trial']
    .map(words => order.indexOf(words));
  expect(at.every(place => place >= 0)).toBe(true);
  expect(at).toEqual([...at].sort((a, b) => a - b));
  expect(screen.getByLabelText('Pack what you use. (source 1, source 2)')).toBeTruthy();
  expect(order).not.toContain('[[s');
  expect(screen.getByText('Guideline · 2024')).toBeTruthy();
  expect(screen.getByText('Trial · 2025 · Nobody')).toBeTruthy();
  expect(order).not.toMatch(/strength|strong|weak|certainty|grade|rating/i);
});

test('a citation opens its source, and a source opens in the browser or says that it could not', async () => {
  const visit = jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('No browser')).mockResolvedValue(true);
  await openBag(library().client);
  await fireEvent.press((await screen.findAllByText('2'))[0]!);
  expect(screen.getByText('Source 2')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Open in browser' }));
  expect(visit).toHaveBeenLastCalledWith('https://example.org/trial');
  expect(await screen.findByText('Couldn’t open this source. Please try again.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Open in browser' }));
  await waitFor(() => expect(screen.queryByText('Source 2')).toBeNull());
  await fireEvent.press(screen.getByRole('button', { name: /^1\. Made-up guide/ }));
  expect(visit).toHaveBeenLastCalledWith('https://example.org/guide');
});

test.each([[null, 'No clinician has reviewed this article.'], [undefined, 'There is no record of a clinician reviewing this article.'],
  ['2026-02-01', 'Reviewed by a clinician on February 1, 2026.']])('clinician review %s is said plainly', async (clinicianReview, words) => {
  await openBag(library({ article: article({ clinicianReview }) }).client);
  expect(await screen.findByText(words)).toBeTruthy();
});

test('findings show their four parts and an interactive block shows its plain words', async () => {
  await openBag(library({ article: article({ blocks: [{ type: 'interactive', fallback: 'The door opens left.' },
    { type: 'findings', finding: 'One line each.', study: 'Invented', who: 'Nobody real', limits: 'One layout' }] }) }).client);
  for (const words of ['The door opens left.', 'Finding', 'One line each.', 'Kind of study', 'Who was studied', 'Limits', 'One layout']) {
    expect(await screen.findByText(words)).toBeTruthy();
  }
});

test('an article without a given reading time or answer uses its own words', async () => {
  await openBag(library({ article: article({ minutes: undefined, answer: undefined }) }).client);
  expect(await screen.findByText('1 min read')).toBeTruthy();
  expect(screen.getByTestId('a-article-answer')).toHaveTextContent('Pack a small bag, in short.');
});

test('the list says when it is loading, and a failed read can be tried again', async () => {
  const { now, client } = library({ items: new Error('Offline') });
  let answer = () => {};
  (client.list as jest.Mock<LibraryClient['list']>).mockImplementationOnce(() => new Promise((_, no) => { answer = () => no(new Error('Offline')); }));
  await open(client);
  expect(screen.getByLabelText('Loading')).toBeTruthy();
  await act(async () => answer());
  expect(screen.getByText('Couldn’t load the articles. Check your connection and try again.')).toBeTruthy();
  now.items = [bag];
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('1 article')).toBeTruthy();
});

test('an article that was never saved says it could not load, and can be tried again', async () => {
  const { now, client } = library({ article: new Error('Offline') });
  await openBag(client);
  expect(await screen.findByText('Couldn’t load this article. Check your connection and try again.')).toBeTruthy();
  now.article = article();
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Begin small')).toBeTruthy();
});

test('a saved copy shown without a connection says so, in the list and in the article', async () => {
  const { client } = library({ saved: true });
  await openBag(client);
  expect(await screen.findByTestId('a-article-saved')).toHaveTextContent('Can’t reach Form right now. This is the copy saved on this phone.');
  await fireEvent.press(screen.getByRole('button', { name: 'Back to Articles' }));
  expect(screen.getByTestId('a-articles-saved')).toBeTruthy();
});

test('an article withdrawn while it is open is replaced by a plain explanation, and leaves the list', async () => {
  const listen = jest.spyOn(AppState, 'addEventListener');
  const { now, client } = library();
  await openBag(client);
  await screen.findByText('Begin small');
  now.article = null; now.items = [log];
  await act(async () => { for (const [event, tell] of listen.mock.calls) if (event === 'change') tell('active'); });
  expect(await screen.findByText('This article is no longer available')).toBeTruthy();
  expect(screen.queryByText('Begin small')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'All articles' }));
  await waitFor(() => expect(rows()).toEqual(['a-article-log']));
});

test('going back keeps the search', async () => {
  await open(library().client);
  await fireEvent.changeText(await screen.findByLabelText('Search articles'), 'small');
  await fireEvent.press(screen.getByTestId('a-article-bag'));
  await fireEvent.press(await screen.findByRole('button', { name: 'Back to Articles' }));
  expect(screen.getByDisplayValue('small')).toBeTruthy();
  expect(rows()).toEqual(['a-article-bag']);
});

test('Today offers Articles only while some are published', async () => {
  const listen = jest.spyOn(AppState, 'addEventListener');
  const { now, client } = library({ items: [] });
  const ctx = { openArticles: jest.fn() } as unknown as HomeSlotContext;
  const home = (given: HomeSlotContext) => given.openArticles ? <Pressable onPress={given.openArticles}><Text>Articles</Text></Pressable> : <Text>No way in</Text>;
  const foreground = () => act(async () => { for (const [event, tell] of listen.mock.calls) if (event === 'change') tell('active'); });
  // Tests before this one published articles, so start from a list that Form says is empty.
  await render(<LibraryHomeEntry ctx={ctx} client={client} render={home} />);
  expect(await screen.findByText('No way in')).toBeTruthy();
  now.items = new Error('Offline');
  await foreground();
  expect(screen.getByText('No way in')).toBeTruthy();
  now.items = [bag];
  await foreground();
  await fireEvent.press(await screen.findByText('Articles'));
  expect(ctx.openArticles).toHaveBeenCalledTimes(1);
  now.items = [];
  await foreground();
  expect(await screen.findByText('No way in')).toBeTruthy();
});
