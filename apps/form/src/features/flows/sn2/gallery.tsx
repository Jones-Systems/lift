// The gallery page for this flow. `&state=<name>` opens a main state; the names are the keys of STATES in model.ts.
import { Platform } from 'react-native';
import { framedGalleryPage } from '../../../gallery/FramedGalleryPage';
import { FitTheDay } from './index';

function asked(): string | null {
  if (Platform.OS !== 'web') return null;
  try { return new URLSearchParams(window.location.search).get('state'); } catch { return null; }
}
export const FlowSn2Gallery = framedGalleryPage({
  id: 'flow-sn2', title: 'Fit it into the day', subtitle: 'Exercise snacks placed around a real day · sample data', captionLead: 'Fit it into the day',
  limits: 'Sample days and moves. Nothing is saved or sent. The 3D person draws on web only.', Page: () => <FitTheDay initialState={asked()} />,
});
