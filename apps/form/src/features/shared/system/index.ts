// The Open Mat 4 design system in code: theme (text size and mode), tokens and the shared components.
export {
  FormThemeProvider, isTextSizePreference, resolveTextSize, textSizePreferences, typeStylesFor, useFormTheme,
  type FormMode, type FormTheme, type FormThemeProviderProps, type ResolvedTextSize, type TextSizePreference, type TextSizeStore,
} from './theme';
export {
  PressSurface, usePressMotion, type PressSurfaceProps,
} from './press';
export { useSlide } from './slide';
export {
  chrome, density, displayRoles, elevation, highlight, maxMultiplierFor, press, pressClassOf, pressScale, radius, ring, stroke,
  systemColor, textSizeThreshold, textSizes, typeCeiling, typeRamp,
  type Density, type ElevationStep, type PressClass, type PressKind, type SystemColor, type SystemColorRole, type SystemRadius,
  type SystemTypeRole, type TextSize, type TypeSpec,
} from './tokens';
export * from './components';
