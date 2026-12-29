// The gallery page for this set: `?gallery=1&page=set-asi&chrome=0&v=1` to `v=10`. `&state=<name>` opens a main state; the
// names are listed per version in model.ts.
import { Platform } from 'react-native';
import { framedGalleryPage } from '../../../gallery/FramedGalleryPage';
import { SignInSet } from './index';
import { clampVersion } from './model';

function asked(name: string): string | null {
  if (Platform.OS !== 'web') return null;
  try { return new URLSearchParams(window.location.search).get(name); } catch { return null; }
}

export const SetAsiGallery = framedGalleryPage({
  id: 'set-asi', title: 'Signing in: ten takes', subtitle: 'Sign in, getting back in, and using Form before signing in · sample data', captionLead: 'Signing in',
  limits: 'Sample people, codes and workouts. Nothing is sent or saved, and Apple’s and Google’s own sheets are stand-ins.',
  Page: () => <SignInSet version={clampVersion(asked('v'))} state={asked('state')} />,
});
