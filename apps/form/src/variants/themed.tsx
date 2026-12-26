// Themes that are a whole design of their own, rather than new colours on the Open Mat screens. Every other theme,
// and Core, gets null and keeps the Open Mat screens exactly as they are.
import type { ComponentType } from 'react';
import { variantTheme } from '../features/shared/tokens';
import type { VariantProps } from '../types';
import BoldBlock from './boldblock';
import PrecisionGrid from './precisiongrid';

const OWN_DESIGN: Readonly<Record<string, ComponentType<VariantProps>>> = { '05': BoldBlock, '06': PrecisionGrid };

export const themedVariant = (): ComponentType<VariantProps> | null => (variantTheme ? OWN_DESIGN[variantTheme.id] ?? null : null);
