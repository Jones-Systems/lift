// The designs that replace Open Mat's screens instead of restyling them. Any other theme answers null and is untouched.
import type { ComponentType } from 'react';
import { themeChoice } from '../../features/shared/tokens';
import type { VariantProps } from '../../types';
import QuietEditorial from '../t1';
import PerformanceLab from '../t2';

export function themeApp(id: string = themeChoice.id): ComponentType<VariantProps> | null {
  if (id === '01') return QuietEditorial;
  if (id === '02') return PerformanceLab;
  return null;
}
