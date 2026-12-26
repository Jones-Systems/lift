// Themes that are a whole design of their own, not a recolour: each brings its own screens over the shared headless app.
import type { ComponentType } from 'react';
import type { VariantProps } from '../types';
import { variantTheme } from '../features/shared/tokens';
import MotionColor from './t07';
import TrainingJournal from './t08';

const APPS: Record<string, ComponentType<VariantProps>> = { '07': MotionColor, '08': TrainingJournal };
/** The active theme's own app, or null when the theme only restyles the shared screens. */
export const ThemedApp: ComponentType<VariantProps> | null = (variantTheme && APPS[variantTheme.id]) || null;
