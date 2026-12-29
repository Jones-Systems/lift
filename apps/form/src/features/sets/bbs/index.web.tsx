// Body scan and proportions, `?gallery=1&page=set-bbs&chrome=0&v=1`, and `&state=` for a main state.
import { useEffect, type ComponentType } from 'react';
import { asked, Phone } from './kit';
import { studio } from './person';
import { V1 } from './v1';
import { V2 } from './v2';
import { V3 } from './v3';
import { V4 } from './v4';
import { V5 } from './v5';
import { V6 } from './v6';
import { V7 } from './v7';
import { V8 } from './v8';
import { V9 } from './v9';
import { V10 } from './v10';

const ALL: Readonly<Record<number, ComponentType>> = { 1: V1, 2: V2, 3: V3, 4: V4, 5: V5, 6: V6, 7: V7, 8: V8, 9: V9, 10: V10 };
export function SetBbsGallery() {
  const n = Math.round(Number(asked('v') ?? 1)), v = ALL[n] ? n : 1, Version = ALL[v];
  // Some versions open on a page with no 3D person. Getting it ready there means the first one doesn't hold up a tap.
  useEffect(() => { studio().catch(() => undefined); }, []);
  return <Phone v={v}><Version /></Phone>;
}
