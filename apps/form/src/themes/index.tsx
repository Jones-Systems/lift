// Themes that bring their own version of the prototype shell. A theme not listed here keeps the shared one.
import type { ComponentType } from 'react';
import { themeChoice } from '../features/shared/tokens';
import type { VariantProps } from '../types';
import T3App from './t3/App';
import T4App from './t4/App';

const themedApps: Partial<Record<string, ComponentType<VariantProps>>> = { '03': T3App, '04': T4App };
/** The chosen theme's own app, or null to use the shared shell. The design-system showcase always stays shared. */
export const themedApp: ComponentType<VariantProps> | null = themedApps[themeChoice.id] ?? null;
