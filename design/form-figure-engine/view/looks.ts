// The seven looks. A look is colours, a surface shader and which layers to draw. It cannot touch the motion:
// it only ever reads the pose buffer, so changing a look can never change how an exercise moves.
export type Layer = { kind: 'bone' | 'muscle' | 'skin'; mode: 'solid' | 'glass' | 'ghost'; hull?: number };
export type Look = {
  id: string; name: string; line: string;
  /** Background top, background bottom, floor, ink. */
  bg: [string, string]; ink: string; dim: string; primary: string; secondary: string; dark: boolean;
  layers: Layer[]; shader: string; shadow: number; floor: 'shadow' | 'grid' | 'line' | 'none';
  prop: { color: string; flat: number }; overlay?: 'lab'; ghosts?: number;
};

export const LOOKS: Look[] = [
  { id: 'ecorche', name: 'Écorché', line: 'Real muscle, tendon and bone under studio light', bg: ['#e9e6e1', '#cfcac3'], ink: '#231f1c', dim: '#6f6861', primary: '#c3211c', secondary: '#d98a5b', dark: false,
    layers: [{ kind: 'bone', mode: 'solid' }, { kind: 'muscle', mode: 'solid' }, { kind: 'skin', mode: 'solid' }], shadow: 1, floor: 'shadow', prop: { color: '#3a3836', flat: 0 },
    shader: `
      if (kind > 1.5 && vInf.x < .5) discard;
      float fib = fibre(vSt, vSeed); vec3 n = bump(N, fib, kind > .5 && kind < 1.5 ? .0011 * (1. - vInf.x * .6) : 0.);
      vec3 base;
      if (kind < .5) base = mix(vec3(.86,.80,.68), vec3(.78,.80,.80), vInf.x);
      else if (kind > 1.5) base = vec3(.80,.755,.70);
      else { vec3 rest = mix(vec3(.60,.37,.33), vec3(.66,.44,.39), fib); vec3 hot = mix(vec3(.43,.035,.035), vec3(.74,.13,.10), fib); vec3 warm = mix(vec3(.68,.27,.16), vec3(.80,.40,.24), fib);
        base = act > .8 ? hot : act > .4 ? warm : rest; base = mix(base, vec3(.80,.71,.63), vInf.x * .82); }
      float d = dot(n, L); float wrap = clamp((d + .35) / 1.35, 0., 1.); float key = wrap * mix(.35, 1., sh);
      float ao = mix(.35, 1., vInf.y);
      vec3 c = base * (key * vec3(1.12,1.05,.98) + (.30 + .16 * n.y) * ao * vec3(.86,.92,1.)) ;
      float wet = kind > 1.5 ? .06 : kind > .5 ? .26 : .10; float sp = pow(max(dot(n, H), 0.), kind > 1.5 ? 18. : 46.);
      c += wet * sp * sh * ao; c += .10 * pow(1. - max(dot(n, V), 0.), 4.) * ao;
      col = vec4(c * mix(.72, 1., ao), 1.);` },
  { id: 'glass', name: 'Glass', line: 'The skeleton and only the muscles that are working', bg: ['#1a2027', '#0b0e12'], ink: '#eef3f6', dim: '#8b98a3', primary: '#ff7a45', secondary: '#e2b866', dark: true,
    layers: [{ kind: 'bone', mode: 'solid' }, { kind: 'muscle', mode: 'solid' }, { kind: 'skin', mode: 'glass' }], shadow: 0.5, floor: 'none', prop: { color: '#7d8a95', flat: 0.2 },
    shader: `
      float f = pow(1. - max(abs(dot(N, V)), 0.), 2.2);
      if (kind > 1.5) { vec3 c = mix(vec3(.30,.42,.50), vec3(.80,.93,1.), f); col = vec4(c * (.05 + .62 * f + .10 * pow(max(dot(N,H),0.),30.)), 1.); }
      else if (kind > .5) { if (act < .4) discard; float fib = fibre(vSt, vSeed); vec3 b = act > .8 ? uPrimary : uSecondary; b *= mix(.68, 1.08, fib); float d = clamp(dot(N, L) * .5 + .5, 0., 1.);
        col = vec4(b * (.28 + .78 * d) * mix(.55, 1., vInf.y) * mix(.8, 1.12, uEffort) + f * .18, 1.); }
      else { float d = clamp(dot(N, L) * .5 + .5, 0., 1.); vec3 b = vec3(.80,.84,.86); col = vec4(b * (.16 + .66 * d * d) * mix(.45, 1., vInf.y) + f * .12, 1.); }` },
  { id: 'sculpture', name: 'Sculpture', line: 'One calm plaster figure with the working area tinted', bg: ['#f3f1ed', '#e4e0d9'], ink: '#26241f', dim: '#77726a', primary: '#c8553d', secondary: '#dfa58c', dark: false,
    layers: [{ kind: 'skin', mode: 'solid' }], shadow: 1, floor: 'shadow', prop: { color: '#a8a39a', flat: 0.15 },
    shader: `
      float ao = mix(.42, 1., vInf.y); vec3 base = mix(vec3(.87,.85,.815), vec3(.66,.645,.62), shorts());
      base = mix(base, uSecondary, vTint.y * .75); base = mix(base, uPrimary, vTint.x * .88);
      float d = clamp((dot(N, L) + .28) / 1.28, 0., 1.) * mix(.45, 1., sh);
      vec3 c = base * (d * vec3(.86,.83,.79) + (.40 + .12 * N.y) * ao * vec3(.90,.94,1.));
      c += .05 * pow(max(dot(N, H), 0.), 14.) * sh + .07 * pow(1. - max(dot(N, V), 0.), 3.);
      col = vec4(c, 1.);` },
  { id: 'lab', name: 'Kinematic lab', line: 'Joint angles, bar path and balance, drawn live', bg: ['#fbfbfa', '#eff0ef'], ink: '#17191b', dim: '#74797d', primary: '#1f5eff', secondary: '#7fa1f5', dark: false,
    layers: [{ kind: 'bone', mode: 'solid' }, { kind: 'skin', mode: 'ghost' }], shadow: 0, floor: 'grid', prop: { color: '#5b6166', flat: 0.5 }, overlay: 'lab',
    shader: `
      float f = 1. - max(dot(N, V), 0.);
      if (kind > 1.5) { col = vec4(vec3(.36,.40,.45), .05 + .50 * pow(f, 2.6)); }
      else { float d = clamp(dot(N, L) * .5 + .5, 0., 1.); vec3 b = mix(vec3(.80,.81,.81), vec3(.92,.93,.93), d); b *= mix(.60, 1., vInf.y); col = vec4(b * (1. - .35 * pow(f, 3.)), 1.); }` },
  { id: 'engraving', name: 'Engraving', line: 'Ink lines that follow the muscle, like an anatomy plate', bg: ['#f6f0e2', '#efe7d5'], ink: '#1d1914', dim: '#7a6e5b', primary: '#b3261e', secondary: '#c98a4a', dark: false,
    layers: [{ kind: 'bone', mode: 'solid' }, { kind: 'muscle', mode: 'solid', hull: 1.1 }, { kind: 'skin', mode: 'solid', hull: 1.2 }], shadow: 0, floor: 'line', prop: { color: '#1d1914', flat: 1 },
    shader: `
      if (kind > 1.5 && vInf.x < .5) discard;
      float d = clamp(dot(N, L) * .62 + .38, 0., 1.) * mix(.5, 1., vInf.y); float tone = 1. - d;
      vec3 paper = vec3(.962,.935,.872);
      float a = kind > .5 && kind < 1.5 ? strandLine(vSt, vSeed) : vRest.y * 210.;
      float ink = hatch(a, tone * 1.05 - .02); ink = max(ink, hatch(vRest.y * 260. + vRest.x * 90., tone * 1.5 - .82));
      ink = max(ink, smoothstep(.22, .10, dot(N, V)) );
      vec3 tone3 = act > .8 ? uPrimary : act > .4 ? uSecondary : vec3(.115,.10,.08);
      vec3 wash = act > .8 ? mix(paper, uPrimary, .30) : act > .4 ? mix(paper, uSecondary, .26) : paper;
      if (kind > .5 && kind < 1.5) { ink *= 1. - vInf.x * .8; wash = mix(wash, paper, vInf.x); }
      col = vec4(mix(wash, tone3, ink), 1.);` },
  { id: 'contour', name: 'Contour', line: 'The body as a map, with the working muscles lit', bg: ['#10231f', '#0a1815'], ink: '#e6f0ea', dim: '#86a196', primary: '#f0c33c', secondary: '#7fb89b', dark: true,
    layers: [{ kind: 'skin', mode: 'solid', hull: 1.0 }], shadow: 0, floor: 'none', prop: { color: '#5f7f74', flat: 0.8 },
    shader: `
      float step1 = vView * 95.; float w = fwidth(step1); float e = abs(fract(step1) - .5); float l = 1. - smoothstep(.5 - w * .5 - .0, .5 - w * 1.4, e) ; l *= 1. - smoothstep(.5, 1.1, w);
      float major = abs(fract(step1 / 5.) - .5); float l2 = 1. - smoothstep(.5 - w * .2, .5 - w * .42, major);
      vec3 ground = vec3(.055,.125,.108) * (.75 + .55 * max(dot(N, V), 0.));
      vec3 line = vec3(.56,.74,.66); vec3 hot = uPrimary;
      ground = mix(ground, uSecondary * .30, vTint.y * .8); ground = mix(ground, uPrimary * .42, vTint.x);
      line = mix(line, uSecondary * 1.1, vTint.y); line = mix(line, hot, vTint.x);
      col = vec4(mix(ground, line, max(l * .62, l2)), 1.);` },
  { id: 'sequence', name: 'Sequence', line: 'The whole rep in one picture, with the live position in front', bg: ['#e8eaed', '#d6d9de'], ink: '#15171c', dim: '#666c77', primary: '#e0402a', secondary: '#eb9a7d', dark: false,
    layers: [{ kind: 'skin', mode: 'solid' }], shadow: 0.8, floor: 'shadow', prop: { color: '#33363d', flat: 0.1 }, ghosts: 4,
    shader: `
      float f = pow(1. - max(dot(N, V), 0.), 2.);
      if (uGhost > 0.) { col = vec4(mix(vec3(.38,.42,.50), vec3(.16,.19,.25), f), uGhost * (.10 + .75 * f)); }
      else { float ao = mix(.4, 1., vInf.y); vec3 base = mix(vec3(.215,.23,.265), vec3(.12,.13,.155), shorts()); base = mix(base, uSecondary, vTint.y * .8); base = mix(base, uPrimary, vTint.x * .95);
        float d = clamp((dot(N, L) + .25) / 1.25, 0., 1.) * mix(.5, 1., sh); vec3 c = base * (d * 1.15 + (.42 + .15 * N.y) * ao) + .16 * pow(max(dot(N, H), 0.), 26.) * sh + .18 * f * ao; col = vec4(c, 1.); }` },
];
