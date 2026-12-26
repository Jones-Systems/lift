import { readFileSync, existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
export const root = new URL('../../../',import.meta.url);
export const worktree = dir => pathToFileURL(resolve(dir) + '/');
registerHooks({
  resolve(name, context, next) {
    if (!name.startsWith('.') || !context.parentURL?.endsWith('.ts') || /\.\w+$/.test(name)) return next(name, context);
    const url = new URL(name + '.ts', context.parentURL);
    return { shortCircuit: true, url: existsSync(url) ? url.href : new URL(name + '/index.ts', context.parentURL).href };
  },
  load(url, context, next) {
    if (url.endsWith('.json')) return { shortCircuit:true, format:'module', source:'export default ' + readFileSync(new URL(url),'utf8') };
    if (!url.endsWith('.ts')) return next(url, context);
    let source = readFileSync(new URL(url), 'utf8');
    if (url === new URL('apps/form/src/pose/liftReview.ts', root).href) {
      const pull = 'if (bottomShinDeg !== null) shins.push(bottomShinDeg);';
      if (!source.includes(pull)) throw Error('Check bottomShinDeg instrumentation');
      source += '\nexport const observedShins: number[] = [];';
      source = source.replace(pull, pull + 'if (bottomShinDeg !== null) observedShins.push(bottomShinDeg);');
    }
    return { shortCircuit:true, format:'module-typescript', source };
  },
});
const part = name => import(new URL('apps/form/src/features/shared/figure3d/' + name + '.ts', root));
export const E = Object.assign({}, ...await Promise.all(['body','motion','fit/fit','fit/shape','fit/person','exercises/index','math','solve'].map(part)));
export const header = JSON.parse(readFileSync(new URL('apps/form/assets/figure/anatomy.json', root)));
export const was = E.createBody(header);
export const review = await import(new URL('apps/form/src/pose/liftReview.ts', root));
export function random(seed) {
  const u = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) + 0.5) / 4294967296;
  u.g = () => Math.sqrt(-2*Math.log(u())) * Math.cos(2*Math.PI*u());
  u.range = (a,b) => a + (b-a)*u();
  return u;
}
export function person(u) {
  const group = u() < .5 ? 'men':'women', heightCm = (group === 'men'?175.6:163) + u.g()*6.9;
  const build = E.buildOf({group,heightCm}), L = build.spread.map(row => row.map(() => 0));
  const z = L.map(u.g);
  E.PARTS.forEach((part,i) => {
    for(let j=0;j<=i;j++) {
      let s = build.spread[i][j];
      for(let k=0;k<j;k++) s -= L[i][k]*L[j][k];
      L[i][j] = i === j ? Math.sqrt(Math.max(s,1e-9)) : s/L[j][j];
      build.parts[part].cm += L[i][j]*z[j];
    }
  });
  return {build, ...E.shapeBody(header,E.factorsOf(build,group))};
}
export function joints(bones) {
  const out = { root:bones.pelvis.p, neck:bones.neckA.p, nose:E.add(bones.head.p,E.rotate(bones.head.r,[0,.08,.1])) };
  for (const side of ['left','right']) {
    const s = side === 'left' ? 'L':'R';
    for (const [name,b] of Object.entries({Shoulder:'hum',Elbow:'ulna',Wrist:'hand',Hip:'fem',Knee:'tib',Ankle:'foot'})) out[side+name] = bones[b+s].p;
  }
  return out;
}
