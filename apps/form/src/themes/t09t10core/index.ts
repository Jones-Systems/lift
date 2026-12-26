// The complete apps for Clear Access (09) and Luminous Pulse (10). Any other theme gets null and keeps the shared app.
import type { ComponentType } from 'react';
import type { VariantProps } from '../../types';
import App09 from '../t09/App09';
import App10 from '../t10/App10';

export function ownThemeApp(id: string | undefined): ComponentType<VariantProps> | null {
  return id === '09' ? App09 : id === '10' ? App10 : null;
}
