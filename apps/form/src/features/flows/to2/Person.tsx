// The 3D person needs WebGL2, which only the web preview has. On a phone build the movement shows its words alone.
import { useEffect } from 'react';
import type { PersonProps } from './personProps';

export function Person({ onLive }: PersonProps) {
  useEffect(() => { onLive?.(false); }, [onLive]);
  return null;
}
