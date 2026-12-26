/**
 * Where on the screen a cover was when it was pressed, so the article can open out of it.
 * It only counts for a moment: reaching an article some other way opens it plainly.
 */
export type From = { x: number; y: number; w: number };
let from: (From & { slug: string; when: number }) | null = null;
export function leaveFrom(slug: string, place: From) { from = { ...place, slug, when: Date.now() }; }
export const arrive = (slug: string): From | null => from && from.slug === slug && Date.now() - from.when < 1000 ? from : null;
