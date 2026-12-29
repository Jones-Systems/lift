// The gallery page for "Arrange it yourself". `state` opens one moment of the flow; `text` and `motion` follow the gallery.
import { PREVIEW_TEXT_SCALE } from '../../../gallery/GalleryPreview';
import { ArrangeWorkout } from './ArrangeWorkout';

const asked = (name: string): string | null => { try { return typeof window === 'undefined' ? null : new URLSearchParams(window.location?.search ?? '').get(name); } catch { return null; } };
export function ArrangeWorkoutGallery() {
  const text = asked('text'), motion = asked('motion');
  return <ArrangeWorkout state={asked('state')} text={text === 'ax2' || text === 'large' ? PREVIEW_TEXT_SCALE[text] : 1} calm={motion === 'reduced' ? true : motion === 'full' ? false : undefined} />;
}
