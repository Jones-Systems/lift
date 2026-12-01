import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { FeatureBoardResources, type FeatureDetail, type FeaturePage, type FeatureView } from '../../src/api/featureBoard';
import { FormTransport } from '../../src/api/transport';
import { FeatureBoardController } from '../../src/features/feature-board/controller';
import { FeatureBoard, createFeatureBoardRenderer, type FeatureBoardContext } from '../../src/community/feature-board-ui';

// React Native Pressable hosts expose Pressability handlers (onClick, onResponder*), not onPress, and
// those handlers read the latest config when called. Snapshot the config's onPress at capture time so a
// retained handler is the exact callback rendered then, which the leaf's fences must reject later.
type PressProps = { onPress?: unknown; onStartShouldSetResponder?: { testOnly_pressabilityConfig?: () => { onPress?: unknown } } };
function pressHandler(element: { props: object }, label: string): () => unknown {
  const props = element.props as PressProps;
  const onPress = props.onPress ?? props.onStartShouldSetResponder?.testOnly_pressabilityConfig?.().onPress;
  if (typeof onPress !== 'function') throw new Error(`Missing rendered handler: ${label}`);
  return onPress as () => unknown;
}
const control = (name: string) => pressHandler(screen.getByRole('button', { name }), name);
const byId = (testID: string) => pressHandler(screen.getByTestId(testID), testID);

const origin = 'https://form.renderer.invalid', base = '/v1/community/board/features';
const at = '2026-10-01T00:00:00.000Z';
const feature = (id = 'a', extra: Partial<FeatureView> = {}): FeatureView => ({ id, title: `Request ${id}`,
  description: `Synthetic description for ${id}.`, category: 'accessibility', status: 'planned', statusReason: null, revision: 3,
  createdAt: at, visibility: 'published', authorLabel: 'Form member', voteCount: 10, supported: false, ...extra });
const pageOf = (features: FeatureView[], extra: Partial<FeaturePage> = {}): FeaturePage =>
  ({ features, page: 1, pageSize: 20, hasMore: false, ...extra });
const detailOf = (id = 'a', extra: Partial<FeatureDetail> = {}): FeatureDetail =>
  ({ requestedId: id, canonicalId: id, combined: false, feature: feature(id), ...extra });
const json = (value: unknown, status = 200) => {
  const response = new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
  // Parse serialized bytes in the same Jest realm as the production parsers.
  response.json = async () => JSON.parse(await response.text());
  return response;
};

type Call = { method: string; path: string; search: string; body: string | undefined };
type State = { generation: string; page: FeaturePage; detail: (id: string) => FeatureDetail; respond: ((call: Call) => Response | Promise<Response>) | null };
type Fixture = { calls: Call[]; state: State; controller: FeatureBoardController; onClose: ReturnType<typeof jest.fn>;
  context: FeatureBoardContext; contextFor: (sessionGeneration?: string) => FeatureBoardContext };
const fixtures: Fixture[] = [], pendingCleanup: (() => void)[] = [], disposers: (() => void)[] = [];
function deferred() {
  let resolve!: (value: Response) => void;
  const promise = new Promise<Response>(done => { resolve = done; });
  pendingCleanup.push(() => resolve(json({ error: { code: 'board_unavailable' } }, 503)));
  return { promise, resolve };
}
async function fixture(): Promise<Fixture> {
  const calls: Call[] = [];
  const state: State = {
    generation: 'session-one', page: pageOf([feature('a'), feature('b', { title: 'Second request' })], { hasMore: true }),
    detail: id => detailOf(id), respond: null,
  };
  const transport = new FormTransport(origin, { async load() { return null; }, async save() {}, async clear() {} }, async (url, init) => {
    if (String(url).includes('/api/auth/sign-in')) return new Response('{}', { headers: { 'set-auth-token': 'synthetic-session' } });
    const parsed = new URL(String(url));
    const call: Call = { method: init?.method ?? 'GET', path: parsed.pathname, search: parsed.search, body: init?.body === undefined ? undefined : String(init.body) };
    calls.push(call);
    if (state.respond) return state.respond(call);
    return call.path === base ? json(state.page) : json(state.detail(decodeURIComponent(call.path.split('/').at(-1)!)));
  });
  await transport.signIn('synthetic@example.invalid', 'synthetic-password');
  const current = () => state.generation === 'session-one';
  const resources = new FeatureBoardResources(transport, current);
  const controller = new FeatureBoardController({ resources, sessionGeneration: 'session-one', isCurrentSession: current, keyFactory: () => 'unused-key' });
  disposers.push(() => { controller.dispose(); resources.dispose(); });
  const onClose = jest.fn();
  const contextFor = (sessionGeneration = 'session-one'): FeatureBoardContext => ({ controller, sessionGeneration,
    isCurrentSession: () => state.generation === sessionGeneration, onClose });
  const value: Fixture = { calls, state, controller, onClose, context: contextFor(), contextFor };
  fixtures.push(value);
  return value;
}
const load = () => fireEvent.press(screen.getByTestId('feature-board-load'));
const nextPage = () => fireEvent.press(screen.getByRole('button', { name: 'Next page' }));
// Support counts and the Submitted status filter are read-only text; no button or action copy may offer a write or acceptance.
const WRITE_BUTTONS = /submit|support|vote|withdraw|report|correct|mine|accept|agree|consent/i;
const WRITE_TEXT = /withdraw|report|correct|consent|policy|agree|accept/i;
afterEach(async () => {
  await cleanup();
  for (const f of fixtures.splice(0)) {
    // Every request this surface ever made is a read of the board's feature endpoints.
    expect(f.calls.filter(call => call.method !== 'GET' || call.body !== undefined || !call.path.startsWith(base))).toEqual([]);
  }
  await act(async () => { disposers.splice(0).forEach(dispose => dispose()); pendingCleanup.splice(0).forEach(finish => finish()); });
});

test('renderer factory shows idle without an empty claim, loads on press, and exposes no write controls', async () => {
  const f = await fixture(), Renderer = createFeatureBoardRenderer();
  await render(<Renderer context={f.context} />);
  expect(screen.getByRole('header', { name: 'Feature requests' })).toBeTruthy();
  expect(screen.getByText('Load feature requests to read the current page.')).toBeTruthy();
  expect(screen.queryByText(/no feature requests/i)).toBeNull(); expect(f.calls).toHaveLength(0);
  expect(screen.getByRole('button', { name: 'Next page' }).props.accessibilityState.disabled).toBe(true);
  await load();
  expect(f.calls).toEqual([{ method: 'GET', path: base, search: '', body: undefined }]);
  const row = within(screen.getByTestId('feature-board-row-a'));
  expect(row.getByText('Request a')).toBeTruthy(); expect(row.getByText('Synthetic description for a.')).toBeTruthy();
  for (const text of ['Planned', 'Accessibility', '10 people support this', `Requested (UTC): ${at}`]) expect(row.getByText(text)).toBeTruthy();
  expect(screen.getByText('Second request')).toBeTruthy(); expect(screen.getByText('Showing page 1 of feature requests.')).toBeTruthy();
  expect(screen.getByTestId('feature-board-notice').props.accessibilityLiveRegion).toBe('polite');
  expect(screen.getByRole('button', { name: 'Refresh requests' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: WRITE_BUTTONS })).toBeNull(); expect(screen.queryByText(WRITE_TEXT)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to Settings' })); expect(f.onClose).toHaveBeenCalledTimes(1);
});

test('list to detail to back journey reads the row id once, shows the read DTO, and keeps the list without another read', async () => {
  const f = await fixture();
  f.state.detail = id => detailOf(id, { feature: feature(id, { statusReason: 'Planned for a later release.', voteCount: 1, supported: true }) });
  await render(<FeatureBoard context={f.context} />); await load();
  await fireEvent.press(screen.getByTestId('feature-board-open-a'));
  expect(f.calls.map(call => call.path)).toEqual([base, `${base}/a`]);
  expect(screen.getByRole('header', { name: 'Request a' })).toBeTruthy();
  expect(screen.getByTestId('feature-board-detail-description').props.children).toBe('Synthetic description for a.');
  for (const text of ['Planned', 'Accessibility', '1 person supports this', 'You support this', 'Status note: Planned for a later release.',
    `Requested (UTC): ${at}`, 'Posted by Form member']) expect(screen.getByText(text)).toBeTruthy();
  expect(screen.queryByTestId('feature-board-load')).toBeNull(); expect(screen.queryByRole('button', { name: WRITE_BUTTONS })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to Requests' }));
  expect(screen.getByRole('header', { name: 'Feature requests' })).toBeTruthy(); expect(screen.getByText('Second request')).toBeTruthy();
  expect(f.calls).toHaveLength(2); expect(f.onClose).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId('feature-board-open-b')); expect(f.calls.at(-1)!.path).toBe(`${base}/b`);
});

test('empty page is distinct from idle and a filtered empty page names the filters', async () => {
  const f = await fixture(); f.state.page = pageOf([]);
  await render(<FeatureBoard context={f.context} />); await load();
  expect(screen.getByText('There are no feature requests to show yet.')).toBeTruthy();
  expect(screen.queryByTestId(/^feature-board-row-/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Next page' }).props.accessibilityState.disabled).toBe(true);
  expect(screen.getByText('No next page is available from this page.')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('feature-board-filter-status-planned'));
  expect(f.calls.at(-1)!.search).toBe('?status=planned');
  expect(screen.getByText('No feature requests match the selected filters.')).toBeTruthy();
});

test('unavailable and failed reads hide raw messages and recover only through an explicit read retry', async () => {
  const f = await fixture(); f.state.respond = () => json({ error: { code: 'board_unavailable', message: 'RAW private failure' } }, 503);
  await render(<FeatureBoard context={f.context} />); await load();
  expect(screen.getByText('Feature requests are not available right now. You can try again.')).toBeTruthy();
  expect(screen.queryByText('RAW private failure')).toBeNull(); expect(screen.queryByText('Request a')).toBeNull();
  expect(f.calls).toHaveLength(1);
  f.state.respond = () => json({ features: [{ id: 'a', title: 'Secret title' }], page: 1, pageSize: 20, hasMore: false });
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(screen.getByText('Feature requests could not be loaded. You can try again.')).toBeTruthy();
  expect(screen.queryByText('Secret title')).toBeNull(); expect(f.calls).toHaveLength(2);
  f.state.respond = null; await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(screen.getByText('Request a')).toBeTruthy(); expect(f.calls).toHaveLength(3);
});

test('next page sends the exact returned page and size, replaces rows, and refresh returns to the first page', async () => {
  const f = await fixture();
  f.state.respond = call => json(new URLSearchParams(call.search).get('page') === '2'
    ? pageOf([feature('c', { title: 'Later page request' })], { page: 2, pageSize: 25 }) : { ...f.state.page, pageSize: 25 });
  await render(<FeatureBoard context={f.context} />); await load(); await nextPage();
  expect(f.calls[1]!.search).toBe('?page=2&pageSize=25');
  expect(screen.getByText('Later page request')).toBeTruthy(); expect(screen.queryByText('Request a')).toBeNull();
  expect(screen.getByText('Showing page 2 of feature requests.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Next page' }).props.accessibilityState.disabled).toBe(true);
  await load(); expect(f.calls[2]!.search).toBe(''); expect(screen.getByText('Request a')).toBeTruthy();
  expect(f.calls).toHaveLength(3);
});

test('status and category filters carry together, mark the selection, and reset paging', async () => {
  const f = await fixture();
  await render(<FeatureBoard context={f.context} />);
  await fireEvent.press(screen.getByTestId('feature-board-filter-status-planned'));
  expect(f.calls).toHaveLength(0); expect(screen.getByTestId('feature-board-filter-status-planned').props.accessibilityState.checked).toBe(true);
  await load(); await nextPage();
  await fireEvent.press(screen.getByTestId('feature-board-filter-category-plans'));
  await fireEvent.press(screen.getByTestId('feature-board-filter-status-all'));
  expect(f.calls.map(call => call.search)).toEqual(['?status=planned', '?status=planned&page=2&pageSize=20', '?status=planned&category=plans', '?category=plans']);
  expect(screen.getByTestId('feature-board-filter-status-all').props.accessibilityState.checked).toBe(true);
  expect(screen.getByTestId('feature-board-filter-category-plans').props.accessibilityState.checked).toBe(true);
  await fireEvent.press(screen.getByTestId('feature-board-filter-category-plans')); expect(f.calls).toHaveLength(4);
});

test('combined requests show the original wording read-only and a failed detail read retries only that read', async () => {
  const f = await fixture();
  f.state.detail = id => ({ requestedId: id, canonicalId: 'canon', combined: true, feature: feature('canon', { title: 'Canonical request' }),
    original: { title: 'Original request title', description: 'Original member wording.' } });
  await render(<FeatureBoard context={f.context} />); await load();
  await fireEvent.press(screen.getByTestId('feature-board-open-a'));
  expect(screen.getByRole('header', { name: 'Canonical request' })).toBeTruthy();
  expect(screen.getByText('This request was combined with another request. The current request is shown above.')).toBeTruthy();
  expect(screen.getByTestId('feature-board-detail-original-title').props.children).toBe('Original request title');
  expect(screen.getByTestId('feature-board-detail-original-description').props.children).toBe('Original member wording.');
  await fireEvent.press(screen.getByRole('button', { name: 'Back to Requests' }));
  f.state.respond = call => call.path === base ? json(f.state.page) : json({ error: { code: 'board_unavailable', message: 'RAW private failure' } }, 503);
  await fireEvent.press(screen.getByTestId('feature-board-open-a'));
  expect(screen.getByText('This request is not available right now. You can try again.')).toBeTruthy();
  expect(screen.queryByText('RAW private failure')).toBeNull(); expect(screen.queryByTestId('feature-board-detail-description')).toBeNull();
  f.state.respond = null; await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(screen.getByRole('header', { name: 'Canonical request' })).toBeTruthy();
  expect(f.calls.map(call => call.path)).toEqual([base, `${base}/a`, `${base}/a`, `${base}/a`]);
});

test('pending hidden and withdrawn rows are redacted, labelled distinctly, and cannot be opened', async () => {
  const f = await fixture();
  f.state.page = pageOf((['pending', 'hidden', 'withdrawn'] as const).map(visibility =>
    feature(visibility, { visibility, title: `Secret ${visibility} title`, description: `Secret ${visibility} text` })));
  await render(<FeatureBoard context={f.context} />); await load();
  for (const label of ['Pending request', 'Hidden request', 'Withdrawn request']) expect(screen.getByText(label)).toBeTruthy();
  expect(screen.getByText('This request is pending. Publication is not confirmed.')).toBeTruthy();
  expect(screen.queryByText(/Secret/)).toBeNull(); expect(screen.queryByText(/Requested \(UTC\)/)).toBeNull();
  for (const id of ['pending', 'hidden', 'withdrawn']) expect(screen.queryByTestId(`feature-board-open-${id}`)).toBeNull();
  expect(f.calls).toHaveLength(1);
});

test('handlers captured before an equal-valued context replacement do nothing, and the fresh view keeps the host page', async () => {
  const f = await fixture(), result = await render(<FeatureBoard context={f.context} />); await load();
  const old = { load: byId('feature-board-load'), next: control('Next page'), open: byId('feature-board-open-a'),
    filter: byId('feature-board-filter-status-planned'), close: control('Back to Settings') };
  await result.rerender(<FeatureBoard context={{ ...f.context }} />);
  expect(screen.getByText('Request a')).toBeTruthy(); expect(f.calls).toHaveLength(1);
  await act(async () => { old.load(); old.next(); old.open(); old.filter(); old.close(); });
  expect(f.calls).toHaveLength(1); expect(f.onClose).not.toHaveBeenCalled(); expect(screen.getByRole('header', { name: 'Feature requests' })).toBeTruthy();
  await nextPage(); expect(f.calls).toHaveLength(2); expect(f.calls[1]!.search).toBe('?page=2&pageSize=20');
});

test('unmount and session replacement expire retained handlers, redact content, and ignore a late response', async () => {
  const f = await fixture(), waiting = deferred();
  const result = await render(<FeatureBoard context={f.context} />); await load();
  const old = { load: byId('feature-board-load'), next: control('Next page'), open: byId('feature-board-open-a'), close: control('Back to Settings') };
  f.state.respond = () => waiting.promise;
  await act(async () => { old.next(); });
  expect(f.calls).toHaveLength(2); expect(screen.getByText('Loading feature requests…')).toBeTruthy();
  f.state.generation = 'session-two';
  await result.rerender(<FeatureBoard context={f.contextFor('session-two')} />);
  expect(screen.getByText('Feature requests are no longer available in this session.')).toBeTruthy();
  expect(screen.queryByText('Request a')).toBeNull(); expect(screen.queryByTestId('feature-board-load')).toBeNull();
  await act(async () => { waiting.resolve(json(pageOf([feature('late', { title: 'Late private content' })]))); old.load(); old.next(); old.open(); old.close(); });
  expect(screen.queryByText('Late private content')).toBeNull(); expect(f.calls).toHaveLength(2); expect(f.onClose).not.toHaveBeenCalled();
  await result.unmount();
  await act(async () => { old.load(); old.next(); old.open(); old.close(); });
  expect(f.calls).toHaveLength(2); expect(f.onClose).not.toHaveBeenCalled();
});

test('a session guard ending without context replacement redacts list and detail on the next guarded action', async () => {
  const f = await fixture(); await render(<FeatureBoard context={f.context} />); await load();
  await fireEvent.press(screen.getByTestId('feature-board-open-a'));
  const back = control('Back to Requests');
  expect(screen.getByTestId('feature-board-detail-description')).toBeTruthy();
  f.state.generation = 'session-two';
  await act(async () => { back(); });
  expect(screen.getByText('Feature requests are no longer available in this session.')).toBeTruthy();
  expect(screen.queryByTestId('feature-board-detail-description')).toBeNull(); expect(screen.queryByText('Request a')).toBeNull();
  expect(screen.queryByRole('button', { name: /Back to/ })).toBeNull(); expect(f.calls).toHaveLength(2); expect(f.onClose).not.toHaveBeenCalled();
});
