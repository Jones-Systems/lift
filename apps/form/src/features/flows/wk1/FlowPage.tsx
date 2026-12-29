// The gallery page: `?gallery=1&page=flow-wk1&chrome=0`, with `&state=<name>` for any state in model.ts.
import { useCallback } from 'react';
import { Platform } from 'react-native';
import { framedGalleryPage } from '../../../gallery/FramedGalleryPage';
import { Flow } from './Flow';

const asked = () => { if (Platform.OS !== 'web') return null; try { return new URLSearchParams(window.location.search).get('state'); } catch { return null; } };

function Page() {
  // Sent a moment late so that it follows the gallery's own page title.
  const onScreen = useCallback((screen: string) => { if (Platform.OS === 'web') setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen }, '*'), 0); }, []);
  return <Flow initial={asked()} onScreen={onScreen} />;
}

export const CuesTakeOverPage = framedGalleryPage({
  id: 'flow-wk1', title: 'Doing a set: cues take over', subtitle: 'The movement plays twice, then steps aside for the cues · sample workout',
  captionLead: 'Cues take over', Page, limits: 'A sample workout; nothing is saved. The moving person is web only for now, and this page doesn’t prove VoiceOver or native text sizes.',
});
