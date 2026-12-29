// On a phone build there is no live 3D view yet, so the cues take the whole width.
import { useEffect } from 'react';
import type { PersonProps } from './types';
export function Person({ onMissing }: PersonProps) { useEffect(onMissing, [onMissing]); return null; }
