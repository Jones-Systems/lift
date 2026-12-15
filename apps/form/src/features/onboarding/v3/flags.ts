// Feature flags for v3 onboarding. Static configuration, never remote. `isOnboardingV3Enabled` decides whether the
// shell mounts v3 at all; the motion flags decide which bold moments play inside it. Reduce Motion overrides
// every motion flag: it is read live by each component, not here.
import { Platform } from 'react-native';
import { liveEdition } from '../../../coreLab/launch';

export type OnboardingFeatures = {
  /** Welcome rep, Equipment RDL beat and the Building loop. Off: a still figure. */
  stageFigureDemos: boolean;
  /** The rep-driven Try figure and its celebrate. Off: a still figure; the card is unchanged. */
  tryRepFigure: boolean;
  /** The Ready plan card unfolds about its top crease. Off: a short rise on `smooth`. */
  readyHingeUnfold: boolean;
  /** A flat paper sun behind the figure on Try completion and a verified Ready only. */
  paperSun: boolean;
  /** A small nod of the stage figure when an answer lands (Goals' first goal, Experience, Days, Length). Off: no nod. */
  figureNod: boolean;
};

export const DEFAULT_FEATURES: OnboardingFeatures = {
  stageFigureDemos: true, tryRepFigure: true, readyHingeUnfold: true, paperSun: true, figureNod: true,
};

let override: boolean | null = null;

/**
 * The v3 mount gate, evaluated at call time so a test can change it. Numbered
 * builds opt in directly; unnumbered builds keep their existing flag and preview behavior.
 * `EXPO_PUBLIC_*` is inlined at build time, the same pattern as `EXPO_PUBLIC_FORM_API_URL`.
 */
export function isOnboardingV3Enabled(numberedBuild = false): boolean {
  if (override !== null) return override;
  if (numberedBuild || liveEdition() || process.env.EXPO_PUBLIC_FORM_ONBOARDING_V3 === '1') return true;
  // A browser window is checked first: a host with no window never asks the platform module.
  if (typeof window !== 'undefined' && Platform.OS === 'web') {
    try { return new URLSearchParams(window.location.search).get('onboarding') === 'v3'; } catch { return false; }
  }
  return false;
}

/** Tests only. `null` returns to the environment. */
export function setOnboardingV3ForTests(value: boolean | null): void {
  override = value;
}
