// Review environment for the design gallery: Experience mode, text scale and motion chosen in the gallery's
// review bar. Only the gallery provides it. Product screens never mount the provider, so `usePreviewEnvironment()`
// returns null there and every consumer keeps the system behaviour (OS text size, OS Reduce Motion).
import { createContext, useContext, type ReactNode } from 'react';

export type ExperienceMode = 'basic' | 'advanced';
export type PreviewTextScale = 'standard' | 'ax2';
export type PreviewMotion = 'full' | 'reduced';

export type PreviewEnvironment = Readonly<{
  experience: ExperienceMode;
  textScale: PreviewTextScale;
  motion: PreviewMotion;
}>;

export const DEFAULT_PREVIEW: PreviewEnvironment = { experience: 'basic', textScale: 'standard', motion: 'full' };

/** Text multiplier the gallery applies for Large AX2 (Apple's AX2 size is about 2× the default body size). */
export const PREVIEW_AX2_SCALE = 2;

const PreviewContext = createContext<PreviewEnvironment | null>(null);

export function PreviewEnvironmentProvider({ value, children }: { value: PreviewEnvironment; children: ReactNode }) {
  return <PreviewContext.Provider value={value}>{children}</PreviewContext.Provider>;
}

/** The gallery's review choices, or null outside the gallery. */
export function usePreviewEnvironment(): PreviewEnvironment | null {
  return useContext(PreviewContext);
}

/** Explicit text multiplier forced by the gallery (2 at Large AX2), or null to let the OS scale text. */
export function usePreviewTextScale(): number | null {
  const preview = useContext(PreviewContext);
  return preview?.textScale === 'ax2' ? PREVIEW_AX2_SCALE : null;
}

/** True when the gallery asks for Reduce Motion; false outside the gallery (callers OR it with the OS value). */
export function usePreviewReducedMotion(): boolean {
  return useContext(PreviewContext)?.motion === 'reduced';
}

/** The gallery's Experience mode; screens outside the gallery use `fallback`. */
export function usePreviewExperience(fallback: ExperienceMode = 'basic'): ExperienceMode {
  return useContext(PreviewContext)?.experience ?? fallback;
}
