// There is no live 3D view on a phone build yet, so the cues simply take the room.
import { useEffect } from 'react';
import type { PersonProps } from './types';
export function Person({ onMissing }: PersonProps) { useEffect(() => { onMissing?.(); }, [onMissing]); return null; }
