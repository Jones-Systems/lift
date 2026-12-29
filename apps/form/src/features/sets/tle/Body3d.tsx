// Where there is no live 3D yet (a phone build today, or tests), the list of parts does the same job.
import { useEffect } from 'react';
import type { Body3dProps } from './body3dProps';

export function Body3d({ onLive }: Body3dProps) {
  useEffect(() => { onLive?.(false); }, [onLive]);
  return null;
}
