// Movement check by camera: ten takes, `?gallery=1&page=set-bmc&chrome=0&v=1` to `v=10`, and `&state=` for a main state.
import { asked, Phone } from './kit';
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

const ALL = [V1, V2, V3, V4, V5, V6, V7, V8, V9, V10];
export function SetBmcGallery() {
  const n = Math.round(Number(asked('v') ?? 1)), v = n >= 1 && n <= ALL.length ? n : 1, Version = ALL[v - 1];
  return <Phone v={v}><Version /></Phone>;
}
