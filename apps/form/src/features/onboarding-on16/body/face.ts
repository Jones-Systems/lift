// The face and hair, painted on the sculpted head in rest coordinates: natural eyes under soft lids, brows, lips, a little
// uneven colour and the first lines of age. The sculpt gives the nose, jaw and ears; this makes them somebody. Everything
// is soft, because the face is seen from across a room.
import { EYE } from './surface';

const f = (x: number) => x.toFixed(5);
/** Runs inside the body shader for points of the head. It may change `base`, `N`, `gloss`, `wet`, `ao` and `hair`. */
export const faceGLSL = `
  if(head>.5){
    float ax=abs(p.x), mottle=noise(p*140.)*.6+noise(p*420.)*.4;
    base*=.95+.1*mottle;
    // Blood is nearer the surface in the ears, the nose and the cheeks.
    vec3 cheek=(vec3(ax,p.yz)-vec3(.044,1.54,.118))/vec3(.02,.017,.03), nose=(p-vec3(0.,1.546,.162))/vec3(.014,.013,.02);
    base=mix(base,warm,max(smoothstep(.074,.084,ax)*.5,max(exp(-dot(cheek,cheek))*.27,exp(-dot(nose,nose))*.4)));
    if(p.z>.05){
      vec2 q=vec2(ax,p.y)-vec2(${f(EYE[0])},${f(EYE[1])}); float side=sign(p.x);
      // The hollow round the eye, the fold under it, and the line from the nose to the corner of the mouth.
      base*=1.-.2*exp(-dot(q/vec2(.022,.012),q/vec2(.022,.012)));
      base*=1.-uAge*.17*exp(-pow((q.y+.0135-18.*q.x*q.x)/.0016,2.))*smoothstep(.02,.008,abs(q.x-.001));
      { float t=clamp((1.538-p.y)/.036,0.,1.), at=.0195+.0185*pow(t,.8), d=(ax-at); base*=1.-uAge*.2*exp(-d*d/(d>0.?4e-6:1.6e-5))*smoothstep(1.541,1.533,p.y)*smoothstep(1.496,1.506,p.y); }
      for(int i=0;i<3;i++){ float y=1.6215+float(i)*.0078; float d=p.y-y-.0022*sin(p.x*46.+float(i)*1.7)-.9*p.x*p.x; base*=1.-uAge*.085*exp(-d*d/8e-7)*smoothstep(.042,.02,ax)*step(1.6,p.y); }
      for(int i=0;i<3;i++){ vec2 c=q-vec2(.019,.0005); float a=(float(i)-1.)*.42, d=dot(c,vec2(-sin(a),cos(a))), l=dot(c,vec2(cos(a),sin(a))); base*=1.-uAge*.14*exp(-d*d/3.5e-7)*smoothstep(.0,.003,l)*smoothstep(.012,.005,l); }
      // Lips, a shade deeper than the skin.
      { float mid=1.5066-.9*p.x*p.x, wide=1.-pow(ax/.0305,2.), up=.0085*sqrt(max(wide,0.))*(1.-.16*exp(-p.x*p.x/1.6e-5)), low=.0125*sqrt(max(wide,0.)), y=p.y-mid; float lip=smoothstep(-.0012,.0012,y>0.?up-y:low+y)*step(0.,wide)*step(.118,p.z);
        base=mix(base,mix(warm,base,.35)*(y>0.?.82:.95),lip*.72); gloss=mix(gloss,.09,lip); base*=1.-.78*exp(-pow(y/.0024,4.))*smoothstep(.0325,.027,ax)*step(.1,p.z); }
      // Brows: short hairs, thick near the nose and thin at the end.
      { vec2 b=q-vec2(.004,.0235); float t=(b.x+.021)/.04, line=.0045*sin(clamp(t,0.,1.)*2.5)-.0022, thick=mix(.0043,.0014,smoothstep(.25,1.,t)); float hairs=.62+.38*noise(vec3(b.x*900.+b.y*600.,b.y*500.,3.));
        base=mix(base,lin(uBrow),smoothstep(thick,thick*.35,abs(b.y-line))*smoothstep(0.,.12,t)*smoothstep(1.,.82,t)*hairs*.82); }
      // The eye: a lid that covers the top of the ball, a soft white, an iris half under the lid, and one small light.
      { vec2 e=q-vec2(0.,-.0012); float x=e.x/.0148, open=max(0.,1.-x*x), top2=.0039*pow(open,.75)-.0002, bottom=-.0039*pow(open,.85); float ball=1.-smoothstep(1.,1.12,length(vec3(ax,p.yz)-vec3(${EYE.map(f).join()}))/.01445);
        float in1=smoothstep(-.00035,.00035,top2-e.y)*smoothstep(-.00035,.00035,e.y-bottom)*step(abs(x),1.);
        base=mix(base,skin*mix(.8,.92,smoothstep(.004,.009,e.y)),ball*(1.-in1));
        float r=length(e-vec2(0.,.0003)); vec3 white=vec3(.52,.47,.42)*(.62+.38*smoothstep(top2+.0002,top2-.0032,e.y))*(1.-.35*smoothstep(.55,1.,abs(x)));
        vec3 iris=lin(uIris)*(.8+.7*smoothstep(.0052,.0022,r)); iris=mix(iris,vec3(.008),smoothstep(.0026,.0021,r)); iris*=mix(.45,1.,smoothstep(top2,top2-.0028,e.y));
        vec3 eye=mix(iris,white,smoothstep(.0051,.0058,r)); eye=mix(eye,eye*.45,exp(-pow((r-.0055)/.0006,2.))*.8);
        base=mix(base,eye,in1); wet=vec3(.55)*in1*smoothstep(.0011,.0006,length(e-vec2(-.0016*side,.0019)));
        // Lashes and the shadow of the lid.
        base*=1.-.72*exp(-pow((e.y-top2)/.0009,2.))*step(abs(x),1.05); base*=1.-.25*exp(-pow((e.y-bottom)/.0008,2.))*step(abs(x),1.);
        base*=1.-.22*exp(-pow((e.y-top2-.0042+.0012*x*x)/.0009,2.))*smoothstep(1.2,.8,abs(x)); }
    }
    // Hair thins out over a finger's width at its edge, and lies back from the forehead and down at the sides.
    float in2=-hairAt(p,uCut.y), a=atan(p.x,p.z-.045), crown=smoothstep(1.6,1.66,p.y); vec3 lie=mix(vec3(a*3.4,p.y*3.,1.),vec3(p.x*34.,p.z*5.,p.y*4.),crown);
    float near=smoothstep(.0022,.0007,fwidth(p.y)+fwidth(ax)), strand=mix(.5,noise(lie*vec3(26.,9.,9.))*.55+noise(lie*vec3(64.,14.,14.))*.45,near), tuft=noise(p*vec3(70.,38.,38.));
    // Locks a centimetre wide stay visible from across the room, and the edge follows them instead of a drawn line.
    float locks=mix(.5,noise(lie*vec3(13.,2.4,2.4)+3.)*.65+noise(lie*vec3(27.,4.,4.))*.35,smoothstep(.009,.004,fwidth(p.y)+fwidth(ax)));
    hair=smoothstep(-.002,.0125,in2+(strand-.5)*.009+(locks-.5)*.014);
    vec3 h=lin(uHair)*(.5+.62*strand)*(.86+.22*tuft)*(.68+.64*locks)*mix(.8,1.,smoothstep(.002,.03,in2)); h=mix(h,h*.55+lin(uBrow)*.3,crown*.55); h=mix(h,lin(uBrow)*.9,mix(.3,smoothstep(.52,.78,noise(lie*vec3(40.,7.,7.)+9.)),near)*.34); base=mix(base,h,hair);
    if(hair>.4) N=normalize(N+((strand-.5)*.5+(locks-.5)*.55)*normalize(vec3(cos(a),0.,-sin(a))+1e-4)*hair);
    ao=mix(ao,mix(ao,1.,.4),hair);
  }
`;
