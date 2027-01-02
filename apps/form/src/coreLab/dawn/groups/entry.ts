import { useEffect } from 'react';
import { Platform } from 'react-native';

/** Screens a review link can open directly, as &view=<name>. */
export const views = [
  'groups', 'preview', 'invite', 'create', 'chat', 'replies', 'reply', 'workout', 'add', 'log', 'log-post', 'share', 'share-words', 'share-weights', 'share-pick', 'share-sent', 'shared',
  'together', 'checking-in', 'checking-in-own', 'checked-in', 'checked-in-own', 'people', 'manage', 'safety', 'quiet', 'fresh',
  'find', 'find-filtered', 'find-none', 'person', 'block', 'outside', 'outside-photo', 'outside-list', 'outside-more', 'outside-send',
] as const;
export type View = typeof views[number];

function query() {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof document === 'undefined') return null;
  const embedded = window.location.href === 'about:srcdoc' ? document.getElementById('root')?.getAttribute('data-form-preview') : null;
  return new URLSearchParams(embedded ?? window.location.search);
}
export function openingView(): View | undefined {
  const params = query();
  return params?.get('at') === 'groups' ? views.find(view => view === params.get('view')) : undefined;
}
/** Tells a surrounding preview frame which screen is showing. Only the screen's name leaves the page. */
export function useScreenName(screen: string, visible: boolean) {
  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
    window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
  }, [screen, visible]);
}
