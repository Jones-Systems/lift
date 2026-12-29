/**
 * "Where it lives in the body": the scenes, and the stage that carries a reader sideways
 * through them. The page is complete without this file; it only upgrades the calm version.
 *
 * World units are metres. One camera travels along one floor, so everyone keeps one human
 * scale. `t` is time in screens of scrolling, `q` runs 0..1 inside a scene.
 */
export const JOINTS = ['head', 'neck', 'back', 'shL', 'shR', 'elL', 'elR', 'wrL', 'wrR', 'hipL', 'hipR', 'knL', 'knR', 'anL', 'anR'];
const EYE = 1.15;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (v, a, b) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };

const RISE = ['anL', 'anR', 'knL', 'knR', 'hipL', 'hipR', 'back', 'wrL', 'wrR', 'elL', 'elR', 'shL', 'shR', 'neck', 'head'];
/** Every joint at one level, with single joints fading to an ember between two moments. */
const dims = (joints, from, to, level = .06, rest = 1) => q => name => joints.includes(name) ? mix(rest, level, smooth(q, from, to)) : rest;
const lit = level => () => () => level;
/** The return: joint after joint, from the ground up. */
const rises = (start, base, dark) => q => name => mix(dark.includes(name) ? .04 : base, 1, smooth(q, start + RISE.indexOf(name) * .0042, start + RISE.indexOf(name) * .0042 + .022));

const TURN = [['hiker', ['neck', 'hipL', 'hipR']], ['partner', ['knL']], ['player', ['anR']], ['dancer', ['back', 'anR']]];
const turnAt = index => .27 + index * .095;

export const scenes = [
  {
    id: 1, len: 1.0, rest: 0, tone: {top: '#fdfaf1', bottom: '#ffe7b3', sat: 1},
    title: 'You could do <em>anything.</em>', copy: {x: -1.32, y: .30, tall: 'bottom'},
    alt: 'Four young adults, larger than the screen: a couple walking a trail together, a man dribbling a basketball and a woman balanced in an arabesque. A warm light glows at every joint.',
    wide: {from: [-1.44, .0], to: [3.3, .60], zoom: [.60, .64], foot: [1.09, 1.13]},
    tall: {stops: [0, .85, 2, 3.3], zoom: [.56, .58], foot: [1.07, 1.08]},
    items: [
      {id: 'partner-young-walk', x: .85, near: .92},
      {id: 'hiker-young-walk', x: 0},
      {id: 'player-young-dribble', x: 2, near: 1.04},
      {id: 'dancer-young-arabesque', x: 3.3},
    ],
  },
  {
    id: 2, len: 1.1, rest: .3, tone: {top: '#ffeec2', bottom: '#fbd382', sat: 1},
    title: 'Nothing <em>held back.</em>', copy: {x: 1.62, y: .32, tall: 'bottom'},
    alt: 'The same four at full strength: the couple on a summit with their arms wide, the player high in a jump shot, the dancer stretched out in a leap. Every joint is lit.',
    wide: {from: [.4, .30], to: [5.1, .56], zoom: [.54, .54], foot: [1.07, 1.22]},
    tall: {stops: [0, .95, 3.45, 5.1], zoom: [.47, .47], foot: [.99, 1.12]},
    items: [
      {id: 'partner-young-summit', x: .95, near: .92},
      {id: 'hiker-young-summit', x: 0},
      {id: 'player-young-jumpshot', x: 3.45, air: 1},
      {id: 'dancer-young-leap', x: 5.1, air: 1},
    ],
  },
  {
    id: 3, len: 1.35, rest: .3, tone: {top: '#d3dfd9', bottom: '#b3c6be', sat: .86},
    title: 'Then <em>life happens.</em>', copy: {x: 0, y: .30, tall: 'bottom'},
    alt: 'Ordinary setbacks. The player sits with an ice pack on his ankle. The dancer stands beside a stopped car, making a quiet call. The hiker sits at a desk under a lamp at night. The lights at an ankle, a back, the hips and a neck have gone dim.',
    wide: {from: [0, .06], to: [5, .70], zoom: [.50, .50], foot: [.98, 1.0]},
    tall: {stops: [1.75, 3.35, 5], zoom: [.44, .44], foot: [.86, .90]},
    items: [
      {id: 'player-mid-ice', x: 1.75, lit: dims(['anR'], .12, .34)},
      {id: 'dancer-mid-call', x: 3.35, lit: dims(['back'], .4, .6)},
      {id: 'hiker-mid-desk', x: 5, lit: dims(['hipL', 'hipR', 'neck'], .62, .84)},
    ],
  },
  {
    id: 4, len: .85, rest: .4, tone: {top: '#e9ece6', bottom: '#d2dad2', sat: .72},
    title: 'Everyone else <em>got faster.</em>', copy: {x: 0, y: .26, tall: 'top'},
    alt: 'The player, older now, stands with his hands on his knees to catch his breath. Two younger players run ahead, far away and soft. His ankle light is dim.',
    wide: {from: [0, .07], to: [0, -.02], zoom: [.44, .42], foot: [.95, .94]},
    tall: {stops: [1.95, 2.2], zoom: [.42, .40], foot: [.95, .94]},
    items: [
      {id: 'court-a', x: q => mix(3.3, 6.2, q), near: .56, haze: .45, lit: lit(.5)},
      {id: 'court-b', x: q => mix(2.9, 5.2, q), near: .48, haze: .55, lit: lit(.5)},
      {id: 'player-mid-winded', x: 1.95, lit: dims(['anR'], -1, 0, .05, .5)},
    ],
  },
  {
    id: 5, len: 1.05, rest: .35, tone: {top: '#efefe9', bottom: '#dadfd7', sat: .66},
    title: 'She stops short. <em>The trail waits.</em>', copy: {x: .85, y: .24, tall: 'top'},
    alt: 'The dancer begins a turn and stops, one hand at her back. On the trail the hiker rests with her hands on her knees while her partner waits ahead and looks back. The lights at a back, an ankle, the hips and a neck are faint.',
    wide: {from: [0, .20], to: [3.9, .74], zoom: [.42, .41], foot: [.95, .94]},
    tall: {stops: [0, 3.1], zoom: [.40, .38], foot: [.95, .93]},
    items: [
      {id: 'dancer-mid-stop', x: 0, lit: dims(['anR', 'back'], .05, .28, .05, .55)},
      {id: 'partner-mid-wait', x: 4.35, near: .74, haze: .2, lit: dims(['knL'], -1, 0, .3, .5)},
      {id: 'hiker-mid-rest', x: 3.1, lit: dims(['hipL', 'hipR', 'neck'], -1, 0, .05, .5)},
    ],
  },
  {
    id: 6, len: .75, rest: .45, tone: {top: '#f2f1ec', bottom: '#e1e2da', sat: .5},
    title: 'So they <em>put it away.</em>', copy: {x: 0, y: .30, tall: 'top', tallShow: [.08, .22, .78, .92]},
    alt: 'Three things left where they were put: a basketball on a garage floor, ballet shoes on a hook, a pair of walking boots by a door.',
    wide: {from: [0, .08], to: [0, .03], zoom: [.56, .54], foot: [.86, .86]},
    tall: {stops: [1.55, 3.1], zoom: [.42, .40], foot: [.80, .80]},
    items: [
      {id: 'thing-ball', x: 1.55},
      {id: 'thing-shoes', x: 2.3},
      {id: 'thing-boots', x: 3.1},
    ],
  },
  {
    id: 7, len: 2.0, rest: .42, tone: {top: '#efeee9', bottom: '#dcded6', sat: .55},
    deep: {top: '#0a3730', bottom: '#165a4d'}, gold: {top: '#ffe9b4', bottom: '#f8cd73'},
    title: 'But it doesn’t have to be <em>this way.</em>', copy: {fix: 'top', show: [.2, .27, .69, .74], tall: 'top', light: true},
    alt: 'The four stand close and still in a deep green dark. One after another, from the ground up, the lights in their bodies come back on, and they open their arms. Warm gold light floods the whole screen as they grow past its edges.',
    wide: {from: [1.35, .5], to: [1.35, .5], zoom: [.36, .36], foot: [.965, .965], end: {zoom: .80, foot: 1.36, at: [.76, .97]}},
    tall: {stops: [0, .9, 1.8, 2.7], times: [.27, .37, .46, .56], zoom: [.40, .40], foot: [.97, .97], end: {zoom: .74, foot: 1.30, at: [.76, .97]}},
    items: TURN.flatMap(([who, dark], index) => {
      const swap = turnAt(index) + .085, flare = q => smooth(q, swap - .03, swap - .004) * (1 - smooth(q, swap + .006, swap + .05));
      const lights = rises(turnAt(index), .16, dark);
      return [
        {id: `${who}-turn`, x: index * .9, lit: lights, flare, alpha: q => 1 - smooth(q, swap - .004, swap + .006), still: false},
        {id: `${who}-open`, x: index * .9, lit: q => name => lights(q)(name), flare, alpha: q => smooth(q, swap - .004, swap + .006)},
      ];
    }),
  },
  {
    id: 8, len: 2.0, rest: .12, tone: {top: '#fdfcf8', bottom: '#f5f0e2', sat: 1},
    title: 'We were told: older means stiffer, <em>and doing less.</em>', copy: {x: 0, y: .26, tall: 'middle', show: [.02, .08, .2, .26], big: true},
    more: {title: 'That isn’t the <em>whole story.</em>', copy: {fix: 'top', tall: 'top', show: [.28, .35, .92, .98]}},
    alt: 'Three people of 40, 60 and 80, each strong and at ease, each fully lit.',
    wide: {from: [0, .08], to: [7.35, .66], zoom: [.50, .50], foot: [1.10, 1.10]},
    tall: {stops: [1, 3.1, 4.95, 6.8], times: [.12, .42, .64, .86], zoom: [.40, .40], foot: [1.02, 1.02]},
    items: [
      {id: 'person-40', x: 3.1},
      {id: 'person-60', x: 4.95},
      {id: 'person-80', x: 6.8},
    ],
    facts: [
      {x: 3.62, q: .42, age: 40, text: 'From 50 on, people who trained got 24 to 33% stronger.', source: 'Peterson et al., 2010', href: 'https://doi.org/10.1016/j.arr.2010.03.004'},
      {x: 5.47, q: .64, age: 60, text: 'Past 85, muscle and strength grew as well as at 65 to 75.', source: 'Marzuca-Nassr et al., 2023', href: 'https://doi.org/10.1123/ijsnem.2023-0087'},
      {x: 7.32, q: .86, age: 80, text: 'At 87 on average, strength more than doubled in 10 weeks.', source: 'Fiatarone et al., 1994', href: 'https://doi.org/10.1056/NEJM199406233302501'},
    ],
  },
  {
    id: 9, len: 1.1, rest: .3, tone: {top: '#f4fafa', bottom: '#dcf0f1', sat: 1},
    title: 'Nothing extreme. Move well. <em>Lift something ordinary.</em>', copy: {x: 0, y: .25, tall: 'top', long: true},
    alt: 'The hiker bends at the hips with a small weight, the player walks with a weight in one hand, and the dancer presses two light weights overhead, all in an ordinary room and all at ease.',
    wide: {from: [0, .06], to: [4.75, .74], zoom: [.46, .47], foot: [.97, .98]},
    tall: {stops: [2, 3.4, 4.75], zoom: [.37, .37], foot: [.975, .975]},
    items: [
      {id: 'hiker-old-hinge', x: 2, lit: lit(.9)},
      {id: 'player-old-carry', x: 3.4, lit: lit(.9)},
      {id: 'dancer-old-press', x: 4.75, lit: lit(.9)},
    ],
  },
  {
    id: 10, len: 1.3, rest: 1, tone: {top: '#fff3d3', bottom: '#fbd07c', sat: 1},
    title: 'Back in it, <em>their own way.</em>', copy: {fix: 'top', side: 'left', show: [.62, .82, 2, 3], tall: 'bottom'},
    alt: 'The four, older now and lit from head to foot, back in what they love: the couple on the trail, the player taking a set shot, the dancer in a lower, easier arabesque.',
    wide: {from: [.3, .42], to: [3.4, .58], zoom: [.70, .70], foot: [1.22, 1.22], end: {zoom: .37, foot: .965, x: 1.86, at: [.5, .94]}},
    tall: {stops: [0, .9, 2.1, 3.5], times: [.1, .34, .6, .9], zoom: [.56, .56], foot: [1.06, 1.06]},
    items: [
      {id: 'partner-old-walk', x: .9, near: .93},
      {id: 'hiker-old-walk', x: 0},
      {id: 'player-old-shot', x: 2.1},
      {id: 'dancer-old-arabesque', x: 3.5},
    ],
  },
];
let clock = 0;
for (const scene of scenes) { scene.start = clock; clock += scene.len; }
/** Screens of scrolling from the first moment to the last. */
export const LENGTH = clock;

/* ------------------------------------------------------------------ the stage */

const hex = value => [1, 3, 5].map(at => parseInt(value.slice(at, at + 2), 16) / 255);
const lerp3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const luminance = c => { const l = c.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; };

/** Smooth interpolation through keys without overshoot, so the camera never lurches or backs up. */
function curve(keys) {
  const n = keys.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((keys[i + 1][1] - keys[i][1]) / Math.max(1e-6, keys[i + 1][0] - keys[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return t => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], s = (t - keys[i][0]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * keys[i][1] + (s3 - 2 * s2 + s) * h * m[i] + (3 * s2 - 2 * s3) * keys[i + 1][1] + (s3 - s2) * h * m[i + 1];
  };
}

/** Places the scenes along the floor and plots the camera for this shape of screen. */
export function plan(aspect) {
  const tall = aspect < .8, xs = [], zooms = [], feet = [], placed = [];
  let cursor = 0;
  for (const scene of scenes) {
    const view = tall ? scene.tall : scene.wide, [z0, z1] = view.zoom, [f0, f1] = view.foot;
    const first = scene.id === 1, last = scene.id === scenes.length;
    const a = scene.start + (first ? 0 : .16), b = scene.start + scene.len - (last ? 0 : .16);
    const local = [];
    if (tall) {
      const stops = view.stops, times = view.times?.map(q => scene.start + q * scene.len) ?? stops.map((_, i) => mix(a, b, stops.length === 1 ? 0 : i / (stops.length - 1)));
      stops.forEach((x, i) => {
        const dwell = Math.min(.1, (times[1] - times[0]) * .2);
        local.push([times[i] - (i || !first ? dwell : 0), x - .03]);
        local.push([times[i] + dwell, x + .03]);
      });
    } else {
      const at = ([x, u], z) => x - (u - .5) * aspect / z;
      local.push([a, at(view.from, z0)], [b, at(view.to, z1)]);
    }
    const low = Math.min(...local.map(k => k[1])), high = Math.max(...local.map(k => k[1]));
    const half = aspect / Math.min(z0, z1) / 2;
    const items = scene.items.flatMap(item => typeof item.x === 'function' ? [item.x(0), item.x(1)] : [item.x]);
    const left = Math.min(low - half * .9, ...items.map(x => x - .5)), right = Math.max(high + half * .9, ...items.map(x => x + .5));
    const origin = cursor - left;
    placed.push({origin, left: cursor, right: origin + right});
    cursor = origin + right + .15;
    for (const [t, x] of local) xs.push([t, x + origin]);
    const end = view.end;
    if (end) {
      const e0 = scene.start + end.at[0] * scene.len, e1 = scene.start + end.at[1] * scene.len;
      zooms.push([a, z0], [e0, z1], [e1, end.zoom]); feet.push([a, f0], [e0, f1], [e1, end.foot]);
      if (end.x !== undefined) { xs.pop(); xs.push([e0, origin + view.to[0] - (view.to[1] - .5) * aspect / z1], [e1, origin + end.x]); }
    } else { zooms.push([a, z0], [b, z1]); feet.push([a, f0], [b, f1]); }
  }
  xs.sort((p, q) => p[0] - q[0]);
  return {tall, aspect, placed, x: curve(xs), zoom: curve(zooms), foot: curve(feet)};
}

const HEAD = `#version 300 es
precision highp float;`;
const WARP = `
uniform vec2 uJ[15]; uniform vec4 uPlace; uniform vec4 uFrame; uniform vec4 uMove; uniform vec4 uLoose[4]; uniform float uBody; uniform float uTime;
vec2 warp(vec2 p){
  vec2 o=p;
  if(uBody>.5){
    float foot=min(uJ[13].y,uJ[14].y); vec2 hip=(uJ[9]+uJ[10])*.5; vec2 chest=mix(uJ[2],uJ[1],.45);
    float up=smoothstep(foot+.06,max(hip.y,foot+.3),o.y);
    p.x+=uMove.y*up*(o.y-foot);
    vec2 d=o-chest; float g=exp(-dot(d,d)/.040);
    p+=d*g*uMove.x*.030; p.y+=uMove.x*.0065*smoothstep(uJ[2].y,uJ[1].y,o.y);
    d=o-uJ[0]; g=exp(-dot(d,d)/.030); vec2 r=o-uJ[1]; p+=vec2(-r.y,r.x)*uMove.z*g;
    for(int i=7;i<9;i++){ d=o-uJ[i]; g=exp(-dot(d,d)/.026); p+=vec2(1.,.35)*uMove.w*g*(i==7?1.:-.8); }
  }
  for(int i=0;i<4;i++){ if(uLoose[i].z<=0.) continue; vec2 d=abs(o-uLoose[i].xy)/uLoose[i].zw; float w=(1.-smoothstep(.2,1.,d.x))*(1.-smoothstep(.2,1.,d.y));
    p+=w*vec2(.012*sin(uTime*1.7+o.y*7.),.004*sin(uTime*1.25+o.x*6.))+w*vec2(uMove.y*.9,0.); }
  return p;
}
vec4 place(vec2 p){ vec2 s=uPlace.xy+vec2(p.x,-p.y)*uPlace.z; return vec4(2.*s.x/uPlace.w-1.,1.-2.*s.y,0.,1.); }`;
const BODY_V = `${HEAD}
layout(location=0) in vec2 aUv; out vec2 vUv; out vec2 vP;${WARP}
void main(){ vUv=aUv; vec2 p=vec2((aUv.x-uFrame.x)*uFrame.z,(uFrame.y-aUv.y)*uFrame.w); vP=p; gl_Position=place(warp(p)); }`;
const BODY_F = `${HEAD}
in vec2 vUv; in vec2 vP; out vec4 o; uniform sampler2D uTex; uniform vec4 uCellA; uniform vec4 uCellB; uniform float uCellMix;
uniform vec2 uJ[15]; uniform float uL[15]; uniform float uBody; uniform vec4 uGrade; uniform vec3 uHaze; uniform float uSpread;
void main(){
  vec4 c=texture(uTex,uCellA.xy+vUv*uCellA.zw); if(uCellMix>.001) c=mix(c,texture(uTex,uCellB.xy+vUv*uCellB.zw),uCellMix);
  if(c.a<.004) discard;
  float l=dot(c.rgb,vec3(.3,.59,.11)); c.rgb=mix(vec3(l),c.rgb,uGrade.x);
  if(uBody>.5){ float g=0.,w=0.; float r=.0105*(1.+uSpread*5.);
    for(int i=0;i<15;i++){ vec2 d=vP-uJ[i]; float q=dot(d,d); g+=uL[i]*exp(-q/r); w+=uL[i]*exp(-q/.055); }
    g=1.-exp(-g*1.15); w=1.-exp(-w*.35);
    vec3 warm=vec3(1.,.70,.30); float room=1.-.80*smoothstep(.25,.85,l/max(c.a,.01));
    c.rgb=c.rgb*(1.+vec3(1.,.74,.42)*(.62*g+.16*w)*room)+warm*c.a*(.15*g+.025*w)*room; c.rgb=mix(c.rgb,c.rgb*vec3(1.03,.95,.80),.55*g*(1.-room)); }
  c.rgb=mix(c.rgb,vec3(1.,.90,.66)*c.a,uGrade.y*.94);
  c.rgb=mix(c.rgb,uHaze*c.a,uGrade.z);
  o=min(c,vec4(1.))*uGrade.w;
}`;
const DOT_V = `${HEAD}
layout(location=0) in vec3 aDot; uniform float uL[15]; uniform float uSize; out vec2 vD; out float vL;${WARP}
void main(){ int i=int(aDot.z); vD=aDot.xy; vL=uL[i]; float grow=uSize; vec2 c=warp(uJ[i]); gl_Position=place(c+aDot.xy*grow); }`;
const DOT_F = `${HEAD}
in vec2 vD; in float vL; out vec4 o; uniform vec4 uGrade;
void main(){ float d=dot(vD,vD); if(d>1.) discard; float edge=(1.-d)*(1.-d);
  float core=exp(-d*190.)*1.1+exp(-d*70.)*.35, halo=(exp(-d*16.)*.36+exp(-d*5.)*.13)*edge;
  float live=smoothstep(.1,.7,vL); vec3 warm=mix(vec3(.62,.72,.72),vec3(1.,.73,.30),live); vec3 hot=mix(vec3(.80,.86,.84),vec3(1.,.965,.86),live);
  float on=mix(.22,1.,vL); core*=on; halo*=vL*1.05;
  o=vec4(hot*core+warm*halo,clamp(core*.95+halo*.55,0.,1.))*uGrade.w; }`;
const FULL_V = `${HEAD}
layout(location=0) in vec2 aUv; out vec2 vUv; void main(){ vUv=aUv; gl_Position=vec4(aUv.x*2.-1.,1.-aUv.y*2.,0.,1.); }`;
const FULL_F = `${HEAD}
in vec2 vUv; out vec4 o; uniform vec3 uTop[6]; uniform vec3 uBottom[6]; uniform vec4 uGlow; uniform vec3 uGlowColor; uniform vec2 uVeil; uniform vec2 uCorner; uniform float uAspect; uniform float uTime;
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec3 a=vec3(0.),b=vec3(0.); float s=0.;
  for(int i=0;i<6;i++){ float d=(vUv.x-float(i)/5.)*5.; float w=exp(-d*d*.9); a+=uTop[i]*w; b+=uBottom[i]*w; s+=w; }
  vec3 c=mix(a/s,b/s,smoothstep(-.05,1.05,vUv.y));
  vec2 g=vec2((vUv.x-uGlow.x)*uAspect,(vUv.y-uGlow.y)*1.15); c=mix(c,uGlowColor,uGlow.z*exp(-dot(g,g)/uGlow.w));
  float al=1.; if(uVeil.x>=0.) { al=max(uVeil.x*smoothstep(.54,.78,vUv.y),uVeil.y*(1.-smoothstep(.20,.36,vUv.y)));
    float ends=max(1.-smoothstep(uCorner.x,uCorner.x*2.,vUv.x),smoothstep(1.-uCorner.y*1.6,1.-uCorner.y,vUv.x)); al=max(al,.86*ends*(1.-smoothstep(.035,.125,vUv.y))); }
  c+=(hash(gl_FragCoord.xy)-.5)/160.; o=vec4(c*al,al); }`;
const SHADE_F = `${HEAD}
in vec2 vUv; out vec4 o; uniform vec4 uInk;
void main(){ vec2 d=vUv*2.-1.; float r=dot(d,d); float a=uInk.a*(exp(-r*4.5)*.75+exp(-r*18.)*.5)*(1.-smoothstep(.7,1.,r)); o=vec4(uInk.rgb*a,a); }`;
const SHADE_V = `${HEAD}
layout(location=0) in vec2 aUv; out vec2 vUv; uniform vec4 uBox; uniform float uAspect;
void main(){ vUv=aUv; vec2 s=uBox.xy+(aUv*2.-1.)*uBox.zw; gl_Position=vec4(2.*s.x/uAspect-1.,1.-2.*s.y,0.,1.); }`;

function program(gl, vertex, fragment) {
  const make = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); return s; };
  const p = gl.createProgram(), vs = make(gl.VERTEX_SHADER, vertex), fs = make(gl.FRAGMENT_SHADER, fragment);
  gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(vs) || gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(p));
  const at = {};
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace('[0]', ''); at[name] = gl.getUniformLocation(p, name); }
  return {p, at};
}

function createStage(story, figures) {
  const stage = story.querySelector('.itb-stage'), sections = [...story.querySelectorAll('.itb-scene')], page = document.documentElement;
  const canvas = document.createElement('canvas'); canvas.className = 'itb-canvas'; canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', {alpha: false, antialias: true, powerPreference: 'high-performance'});
  if (!gl) return null;
  const base = new URL('./', import.meta.url), narrow = matchMedia('(max-width: 760px)').matches;
  const body = program(gl, BODY_V, BODY_F), dot = program(gl, DOT_V, DOT_F), full = program(gl, FULL_V, FULL_F), shade = program(gl, SHADE_V, SHADE_F);

  const buffer = (data, size) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0); return vao; };
  const cols = 22, rows = 32, grid = [], faces = [];
  for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) grid.push(x / cols, y / rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const a = y * (cols + 1) + x, b = a + cols + 1; faces.push(a, b, a + 1, a + 1, b, b + 1); }
  const mesh = buffer(grid, 2);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW);
  const quad = buffer([0, 0, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1], 2);
  const dots = buffer(JOINTS.flatMap((_, i) => [-1, -1, i, -1, 1, i, 1, -1, i, 1, -1, i, -1, 1, i, 1, 1, i]), 3);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  /* Everything that can be drawn, with its picture measured in metres. */
  const items = scenes.flatMap((scene, index) => scene.items.flatMap((item, order) => {
    const figure = figures[item.id];
    if (!figure) return [];
    const across = figure.w / figure.ppm, down = figure.h / figure.ppm;
    const joints = set => set ? JOINTS.map(name => set[name] ?? [.5, .5]) : null;
    const frames = figure.frames?.joints?.map(joints) ?? [joints(figure.joints)];
    const first = frames[0], anchor = first ? (first[9][0] + first[10][0]) / 2 : .5;
    const metres = set => set?.map(([x, y]) => [(x - anchor) * across, (figure.floor - y) * down]);
    const loose = new Float32Array(16);
    (figure.loose ?? []).slice(0, 4).forEach(([x, y, w, h], i) => loose.set([(x + w / 2 - anchor) * across, (figure.floor - y - h / 2) * down, w * across / 2, h * down / 2], i * 4));
    return [{...item, figure, across, down, anchor, index, frames: frames.map(metres), loose, body: Boolean(first), phase: (index * 3 + order) * 1.93, texture: null, ready: 0, state: 'idle', j: new Float32Array(30), l: new Float32Array(15)}];
  }));
  for (const item of items) item.near ??= 1;
  const drawOrder = [...items].sort((a, b) => a.near - b.near);

  async function load(item) {
    item.state = 'loading';
    try {
      const image = new Image(); image.decoding = 'async';
      image.src = new URL(narrow && item.figure.small ? item.figure.small : item.figure.file, base).href;
      await image.decode();
      if (item.state !== 'loading' || !running) { item.state = 'idle'; return; }
      const bitmap = await createImageBitmap(image, {premultiplyAlpha: 'premultiply'}).catch(() => image);
      if (item.state !== 'loading' || !running) { item.state = 'idle'; return; }
      item.texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, item.texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, bitmap === image);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap); bitmap.close?.();
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      item.state = 'ready';
    } catch { item.state = 'missing'; }
  }
  const drop = item => { if (item.texture) gl.deleteTexture(item.texture); item.texture = null; item.state = 'idle'; item.ready = 0; };
  /** The scene in view first, then the next two; far scenes give their memory back. */
  function stock(current) {
    const waiting = items.some(item => item.index === current && item.state !== 'ready' && item.state !== 'missing');
    for (const item of items) {
      const ahead = item.index - current;
      if (item.state === 'idle' && (ahead === 0 || (!waiting && ahead >= -1 && ahead <= 2))) load(item);
      else if (item.state === 'ready' && (ahead < -2 || ahead > 3)) drop(item);
    }
  }

  const copies = sections.flatMap((section, index) => {
    const scene = scenes[index];
    return [
      ...[...section.querySelectorAll('.itb-copy')].map((node, i) => ({node, scene, index, spec: i ? scene.more.copy : scene.copy})),
      ...[...section.querySelectorAll('.itb-fact')].map((node, i) => ({node, scene, index, fact: scene.facts[i]})),
    ];
  });
  const cue = story.querySelector('.itb-cue');
  const tones = scenes.map(scene => ({top: hex(scene.tone.top), bottom: hex(scene.tone.bottom), deep: scene.deep && {top: hex(scene.deep.top), bottom: hex(scene.deep.bottom)}, gold: scene.gold && {top: hex(scene.gold.top), bottom: hex(scene.gold.bottom)}}));
  let route, H = 1, W = 1, dpr = 1, running = false, seen = true, raf = 0, t = 0, target = 0, last = 0, lean = 0, lastX = 0, current = -1, marks = [];

  const within = (scene, t) => (t - scene.start) / scene.len;
  const deepIndex = scenes.findIndex(scene => scene.deep), deepTone = tones[deepIndex];
  /** The world's own tone at one place across the screen; in the turn, green and then gold sweep over it. */
  function toneAt(u, t, x, zoom) {
    const at = x + (u - .5) * route.aspect / zoom, turn = within(scenes[deepIndex], t);
    const own = index => index === deepIndex && turn > .93 ? deepTone.gold : tones[index];
    let index = route.placed.findIndex(p => at < p.right + .075); if (index < 0) index = scenes.length - 1;
    let {top, bottom} = own(index); const p = route.placed[index], soft = .55 / zoom * Math.min(1, route.aspect);
    const over = (tone, k) => { top = lerp3(top, tone.top, k); bottom = lerp3(bottom, tone.bottom, k); };
    if (index + 1 < scenes.length && at > p.right - soft) over(own(index + 1), .5 * smooth(at, p.right - soft, p.right + .075));
    else if (index > 0 && at < p.left + soft) over(own(index - 1), .5 * (1 - smooth(at, p.left - .075, p.left + soft)));
    if (turn > 0 && turn < 1.04) {
      const front = (from, to) => smooth(smooth(turn, from, to) * 1.9 - .45, u - .45, u + .45);
      over(deepTone.deep, front(.08, .24) * (turn < .94 ? 1 : 0)); over(deepTone.gold, front(.75, .92) * (1 - smooth(turn, .95, 1.04)));
    }
    return {top, bottom};
  }

  function measure() {
    const width = stage.clientWidth, height = stage.clientHeight;
    if (!width || !height) return;
    W = width; H = height; dpr = Math.min(devicePixelRatio || 1, W < 760 ? 1.5 : 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    route = plan(W / H); story.classList.toggle('is-tall', route.tall);
    read(); if (Math.abs(target - t) > 0) t = target;
  }
  function read() { target = clamp(-story.getBoundingClientRect().top / H, 0, LENGTH); }

  function copyAt(copy, t, x, zoom) {
    const {scene, spec, fact, node} = copy, q = within(scene, t);
    let opacity, dx = 0;
    if (fact) {
      const p = route.placed[copy.index];
      if (route.tall) { opacity = smooth(q, fact.q - .1, fact.q - .05) * (1 - smooth(q, fact.q + .06, fact.q + .11)); dx = (fact.q - q) * W * .5; }
      else { opacity = smooth(q, .1, .2) * (1 - smooth(q, 1, 1.12)); dx = (W / 2) + (p.origin + fact.x - x) * zoom * H; }
    } else {
      const edge = .16 / scene.len, first = scene.id === 1, final = scene.id === scenes.length;
      const s = (route.tall ? spec.tallShow : null) ?? spec.show ?? [first ? -2 : edge * .5, first ? -1 : edge * 1.6, 1 - edge * 1.6, 1 - edge * .5];
      const free = !route.tall && !spec.fix;
      if (free && !spec.show) opacity = (first ? 1 : smooth(q, -.12 / scene.len, .12 / scene.len)) * (1 - smooth(q, 1 - .05 / scene.len, 1 + .16 / scene.len));
      else opacity = smooth(q, s[0], s[1]) * (final ? 1 : 1 - smooth(q, s[2], s[3]));
      if (free) dx = (W / 2) + (route.placed[copy.index].origin + spec.x - x) * zoom * H;
      else dx = (clamp((s[1] + Math.min(1, s[2])) / 2 - q, -.5, .5)) * W * (final ? 0 : .05);
    }
    if (Math.abs((copy.opacity ?? -1) - opacity) > .002) { node.style.opacity = opacity.toFixed(3); node.style.pointerEvents = opacity > .6 ? 'auto' : 'none'; copy.opacity = opacity; }
    if (opacity > 0) node.style.transform = `translate3d(${dx.toFixed(1)}px,0,0)`;
    return opacity;
  }

  function draw(now) {
    raf = 0;
    if (!running || !seen || document.hidden || !route) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    read();
    t = Math.abs(target - t) > 2.2 || Math.abs(target - t) < .0004 ? target : t + (target - t) * (1 - Math.exp(-dt / .11));
    const time = now / 1000, breathe = Math.sin(time * .33);
    const zoom = route.zoom(t) * (1 + .004 * breathe), foot = route.foot(t), x = route.x(t) + .010 * Math.sin(time * .21), hy = foot - EYE * zoom, aspect = route.aspect;
    lean += (clamp((x - lastX) / dt * .004, -.012, .012) - lean) * (1 - Math.exp(-dt / .25)); lastX = x;
    let now_ = scenes.findIndex(scene => t < scene.start + scene.len); if (now_ < 0) now_ = scenes.length - 1;
    stock(now_);
    if (now_ !== current) { current = now_; stage.dataset.scene = scenes[current].id; }

    let veilBottom = 0, veilTop = 0;
    for (const copy of copies) {
      if (Math.abs(copy.index - current) > 1) { if (copy.opacity !== 0) { copy.node.style.opacity = 0; copy.node.style.pointerEvents = 'none'; copy.opacity = 0; } continue; }
      const o = copyAt(copy, t, x, zoom);
      if (route.tall) { if (copy.fact || copy.spec.tall === 'bottom') veilBottom = Math.max(veilBottom, o); else if (copy.spec.tall === 'top') veilTop = Math.max(veilTop, o * .85); }
    }
    if (cue) cue.style.opacity = (1 - smooth(t, .08, .3)).toFixed(2);

    const top = new Float32Array(18), bottom = new Float32Array(18), samples = [];
    for (let i = 0; i < 6; i++) { const tone = toneAt(i / 5, t, x, zoom); samples.push(tone); top.set(tone.top, i * 3); bottom.set(tone.bottom, i * 3); }
    const dark = luminance(lerp3(samples[0].top, samples[0].bottom, .08)) < .22, darkRight = luminance(lerp3(samples[5].top, samples[5].bottom, .08)) < .22;
    page.classList.toggle('itb-dark-left', dark); page.classList.toggle('itb-dark-right', darkRight);

    gl.viewport(0, 0, canvas.width, canvas.height); gl.activeTexture(gl.TEXTURE0);
    const ground = veil => {
      gl.useProgram(full.p); gl.bindVertexArray(quad);
      gl.uniform3fv(full.at.uTop, top); gl.uniform3fv(full.at.uBottom, bottom); gl.uniform1f(full.at.uAspect, aspect);
      const deepNow = clamp(1 - luminance(samples[2].top) * 2.2), warm = scenes[current].tone.sat;
      gl.uniform4f(full.at.uGlow, .30 + .16 * Math.sin(time * .09), .18 + .08 * Math.sin(time * .07 + 1), mix(.42 * warm, .16, deepNow), 1.1);
      gl.uniform3fv(full.at.uGlowColor, deepNow > .5 ? [.16, .46, .39] : [1, .985, .93]);
      gl.uniform2f(full.at.uVeil, veil ? veilBottom : -1, veil ? veilTop : 0);
      gl.uniform2f(full.at.uCorner, 92 / W, 150 / W);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };
    ground(false);

    for (const item of drawOrder) {
      if (item.state !== 'ready' || Math.abs(item.index - current) > 1) continue;
      const scene = scenes[item.index], q = within(scene, t), scale = zoom * item.near;
      const home = route.placed[item.index].origin + (typeof item.x === 'function' ? item.x(clamp(q)) : item.x);
      const sx = aspect / 2 + (home - x) * scale, sy = hy + EYE * scale;
      if (sx + item.across * scale < 0 || sx - item.across * scale > aspect) continue;
      item.ready = Math.min(1, item.ready + dt / .5);
      const alpha = (item.alpha?.(q) ?? 1) * item.ready * item.ready * (3 - 2 * item.ready);
      if (alpha < .003) continue;
      const flare = item.flare?.(q) ?? 0;
      // Between two frames of a movement the lights travel with the body.
      const count = item.frames.length, at = count > 1 ? clamp(item.play ? item.play(q) : smooth(q, .1, .9)) * (count - 1) : 0;
      const f0 = Math.floor(at), f1 = Math.min(count - 1, f0 + 1), fk = smooth(at - f0, .3, .7);
      if (item.body) for (let i = 0; i < 15; i++) { item.j[i * 2] = mix(item.frames[f0][i][0], item.frames[f1][i][0], fk); item.j[i * 2 + 1] = mix(item.frames[f0][i][1], item.frames[f1][i][1], fk); }
      const levels = item.lit?.(q), pulse = time * 1.05 + item.phase;
      for (let i = 0; i < 15; i++) item.l[i] = (levels ? levels(JOINTS[i]) : 1) * (.9 + .1 * Math.sin(pulse - i * .22));
      const breath = Math.sin(time * 2 * Math.PI / (4.3 + item.phase % .9) + item.phase), sway = .0042 * Math.sin(time * .83 + item.phase) + .0016 * Math.sin(time * 1.9 + item.phase * 2) - lean;
      const lift = item.air ? .012 * Math.sin(time * .9 + item.phase) : 0;

      gl.useProgram(shade.p); gl.bindVertexArray(quad); gl.uniform1f(shade.at.uAspect, aspect);
      if (sy < 1.12) {
        const reach = item.body ? Math.max(.34, Math.abs(item.j[26] - item.j[28]) * .5 + .30) : item.across * .42, middle = item.body ? (item.j[26] + item.j[28]) / 2 : 0;
        gl.uniform4f(shade.at.uBox, sx + middle * scale + .02 * scale, sy - .012 * scale, reach * scale, .060 * scale);
        const deepShade = luminance(samples[2].bottom) < .2; gl.uniform4f(shade.at.uInk, deepShade ? .01 : .13, deepShade ? .09 : .22, deepShade ? .08 : .19, alpha * (item.air ? .22 : .5) * (1 - (item.haze ?? 0)));
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      const shared = at => {
        gl.uniform2fv(at.uJ, item.j); gl.uniform1fv(at.uL, item.l); gl.uniform1f(at.uBody, item.body ? 1 : 0); gl.uniform1f(at.uTime, time + item.phase);
        gl.uniform4f(at.uPlace, sx, sy - lift * scale, scale, aspect); gl.uniform4f(at.uFrame, item.anchor, item.figure.floor, item.across, item.down);
        gl.uniform4f(at.uMove, breath, sway, -.013 * Math.sin(time * .61 + item.phase) - sway * 1.4, .006 * Math.sin(time * 1.1 + item.phase)); gl.uniform4fv(at.uLoose, item.loose);
        const drained = scene.deep ? mix(.62, 1, smooth(item.l[2] + item.l[0], .3, 1.6)) : scene.tone.sat;
        gl.uniform4f(at.uGrade, drained, flare, item.haze ?? 0, alpha);
      };
      gl.useProgram(body.p); gl.bindVertexArray(mesh); shared(body.at);
      const cells = item.figure.frames, cell = k => cells ? [k % cells.cols / cells.cols, Math.floor(k / cells.cols) / cells.rows, 1 / cells.cols, 1 / cells.rows] : [0, 0, 1, 1];
      gl.uniform4fv(body.at.uCellA, cell(f0)); gl.uniform4fv(body.at.uCellB, cell(f1)); gl.uniform1f(body.at.uCellMix, fk);
      gl.uniform3fv(body.at.uHaze, lerp3(samples[3].top, samples[3].bottom, .4)); gl.uniform1f(body.at.uSpread, flare); gl.uniform1i(body.at.uTex, 0);
      gl.bindTexture(gl.TEXTURE_2D, item.texture); gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
      if (item.body) { gl.useProgram(dot.p); gl.bindVertexArray(dots); shared(dot.at); gl.uniform1f(dot.at.uSize, .19 * (1 + flare * .5)); gl.drawArrays(gl.TRIANGLES, 0, 90); }
    }
    ground(true);
    raf = requestAnimationFrame(draw);
  }
  const wake = () => { if (!raf && running) { last = performance.now(); raf = requestAnimationFrame(draw); } };

  const watcher = new IntersectionObserver(entries => { seen = entries.at(-1).isIntersecting; page.classList.toggle('itb-past', !seen); if (seen) wake(); });
  const sizer = new ResizeObserver(() => { measure(); wake(); });
  const toScene = id => { const mark = marks.find(m => m.id === `scene-${id}`); if (mark) scrollTo({top: scrollY + mark.getBoundingClientRect().top, behavior: 'instant'}); };
  // The tall track has no sections to focus, so a focused link brings its own moment with it.
  const focus = event => {
    const copy = copies.find(c => c.node.contains(event.target));
    if (!copy || (copy.opacity ?? 0) > .6) return;
    const q = copy.fact?.q ?? copy.scene.rest; scrollTo({top: scrollY + story.getBoundingClientRect().top + (copy.scene.start + q * copy.scene.len) * H, behavior: 'instant'});
  };
  const lost = event => { event.preventDefault(); stop(); story.classList.add('is-still'); };

  function start() {
    if (running) return;
    running = true;
    const wanted = decodeURIComponent(location.hash.slice(1)), before = sections.findIndex(s => { const r = s.getBoundingClientRect(); return r.bottom > innerHeight * .4; });
    const inside = scrollY > 40 && story.getBoundingClientRect().bottom > innerHeight * .4;
    stage.prepend(canvas); story.style.setProperty('--itb-screens', LENGTH + 1); story.classList.add('is-live');
    marks = sections.map((section, i) => {
      const mark = document.createElement('span'); mark.className = 'itb-mark'; mark.id = section.id; section.removeAttribute('id');
      mark.style.top = `calc(${(scenes[i].start + scenes[i].rest * scenes[i].len).toFixed(3)} * var(--itb-h))`; story.append(mark); return mark;
    });
    measure(); sizer.observe(stage); watcher.observe(stage); stage.addEventListener('focusin', focus);
    document.addEventListener('visibilitychange', wake); canvas.addEventListener('webglcontextlost', lost);
    if (/^scene-\d+$/.test(wanted)) toScene(wanted.slice(6)); else if (wanted) document.getElementById(wanted)?.scrollIntoView(); else if (inside && before > 0) toScene(scenes[before].id);
    read(); t = target; wake();
  }
  function stop() {
    if (!running) return;
    const at = story.getBoundingClientRect().bottom > innerHeight * .4 ? current : -1;
    running = false; cancelAnimationFrame(raf); raf = 0;
    sizer.disconnect(); watcher.disconnect(); stage.removeEventListener('focusin', focus); document.removeEventListener('visibilitychange', wake);
    marks.forEach((mark, i) => { mark.remove(); sections[i].id = mark.id; }); marks = [];
    items.forEach(drop); canvas.remove(); story.classList.remove('is-live', 'is-tall'); page.classList.remove('itb-dark-left', 'itb-dark-right', 'itb-past');
    for (const copy of copies) { copy.node.removeAttribute('style'); copy.opacity = undefined; }
    if (at > 0) sections[at].scrollIntoView({behavior: 'instant'});
  }
  return {start, stop, get t() { return t; }};
}

async function begin() {
  const story = document.querySelector('.itb-story');
  if (!story) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let stage;
  const settle = async () => {
    if (calm.matches) { stage?.stop(); return; }
    story.classList.remove('is-still');
    if (stage === undefined) {
      const {figures} = await import('./story-in-the-body-figures.mjs').catch(() => ({figures: {}}));
      try { stage = createStage(story, figures); } catch { stage = null; }
    }
    if (!calm.matches) stage?.start();
    if (!stage) story.classList.add('is-still');
  };
  calm.addEventListener('change', settle);
  await settle();
}
if (typeof document !== 'undefined') begin();
