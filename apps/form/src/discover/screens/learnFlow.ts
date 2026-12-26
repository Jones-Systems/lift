/**
 * Where on the screen a cover was when it was pressed, so the article can open out of it.
 * It is used once and forgotten: coming back to an article some other way opens it plainly.
 */
export type From = { x: number; y: number; w: number };
let from: (From & { slug: string; when: number }) | null = null;
export function leaveFrom(slug: string, place: From) { from = { ...place, slug, when: Date.now() }; }
export function arrive(slug: string): From | null {
  const now = from;
  from = null;
  return now && now.slug === slug && Date.now() - now.when < 1000 ? now : null;
}
