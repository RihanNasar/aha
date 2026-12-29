/* The rooms. Every scene writes light, not colour: red = brightness, green = a cool tint, blue = a warm tint.
   The post pass turns that into a small dithered palette. uA and uB are each room's own dials. */
window.Scenes = (() => {
const HEAD = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outC;
uniform vec2 uR,uM; uniform float uT,uOff,uZoom; uniform vec4 uA,uB;
#define S smoothstep
#define T uT
float gid=0.;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.5+ns(p*2.1+7.)*.27+ns(p*4.3+3.)*.15+ns(p*8.7+1.)*.08;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,1e-4);}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
float cap2(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
float bx(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float bx2(vec2 p,vec2 b){vec2 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,q.y),0.);}
float cyl(vec3 p,float r,float h){return max(length(p.xz)-r,abs(p.y)-h);}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
void put(inout float d,float n,float i){if(n<d){d=n;gid=i;}}
#define BODY(f) {float g_=gid,k_=f;if(k_<d)d=k_;else gid=g_;}
float flick(float s){return .9+.1*ns(vec2(T*6.,s))+.05*sin(T*2.3+s);}
`;
const TAIL = `
#define ZERO min(int(uT),0)
vec3 nrm(vec3 p){vec3 n=vec3(0);for(int i=ZERO;i<4;i++){vec3 e=.5773*(2.*vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))-1.);n+=e*map(p+.0016*e);}return normalize(n);}
float shd(vec3 p,vec3 l,float mx){float r=1.,t=.04;for(int i=ZERO;i<22;i++){float d=map(p+l*t);r=min(r,9.*d/t);t+=clamp(d,.03,.3);if(r<.02||t>mx)break;}return clamp(r,0.,1.);}
bool hit(vec3 ro,vec3 rd,float mx,out float t){t=.05;float d=1.;for(int i=ZERO;i<96;i++){d=map(ro+rd*t);if(d<.0012*t+.0004)return true;t+=d*STEP;if(t>mx)return false;}return d<.06;}
float lamp(vec3 p,vec3 n,vec3 L,float pw){vec3 l=L-p;float d=length(l);l/=d;float c=dot(n,l);if(c<=0.)return 0.;return pw*c/(1.+d*d)*shd(p+n*.012,l,d-.12);}
vec3 dir(vec2 u,vec3 ro,vec3 ta,float z){vec3 w=normalize(ta-ro),a=normalize(cross(vec3(0,1,0),w)),b=cross(w,a);return normalize(u.x*a+u.y*b+z*w);}
void main(){vec2 u=(vec2(vUv.x,1.-vUv.y)*uR-.5*uR)/min(uR.y,uR.x*1.3);u.y-=uOff;vec3 c=scene(u);outC=vec4(clamp(c,0.,1.),1.);}
`;
const FLAT = `void main(){vec2 u=(vec2(vUv.x,1.-vUv.y)*uR-.5*uR)/min(uR.y,uR.x*1.3);u.y-=uOff;vec3 c=scene(u);outC=vec4(clamp(c,0.,1.),1.);}`;

/* shared bodies */
const MASK = `
float mface(vec3 q,float ey,float mw,float mc){float m=ell(q,vec3(.178,.265,.13));vec3 e=vec3(abs(q.x)-.072,q.y-.045,q.z+.115);
 m=smax(m,-(length(e-vec3(0,.004,-.045))-.062),.045);m=smax(m,-ell(e,vec3(.038,.024*ey,.12)),.012);
 m=smin(m,cap(q,vec3(0,.05,-.112),vec3(0,-.055,-.146),.010),.04);
 if(mw>.004)m=smax(m,-ell(q-vec3(0,-.145+mc*q.x*q.x*9.,-.11),vec3(mw,.0085,.07)),.012);
 return max(m,-ell(q-vec3(0,0,.05),vec3(.16,.24,.12)));}
`;
const FIG = MASK + `
// the one from the cellar. m: how far the mask has come off
float figure(vec3 p,float m){float d=1e3;vec3 q=p-vec3(0,1.5,0);q.xz*=rot(.12*sin(T*.4));q.xy*=rot(.05*sin(T*.23));
 float fold=.014*sin(atan(p.x,p.z+.05)*15.+p.y*5.)*S(1.25,.7,p.y);
 float cl=smin(ell(p-vec3(0,.72,.05),vec3(.46,.72,.32)),ell(q-vec3(0,.06,.06),vec3(.29,.4,.32)),.17)+fold;
 cl=smin(cl,cap(p,vec3(0,.05,.05),vec3(0,.6,.05),.36),.2);
 cl=smax(cl,-ell(q-vec3(0,-.02,-.2),vec3(.2,.3,.36)),.025);put(d,cl,1.);
 vec3 mq=q-vec3(0,-.015,-.13);mq.y+=m*1.15;mq.z+=m*.5;mq.yz*=rot(m*-1.2);put(d,mface(mq,1.,.046,0.),2.);return d;}
`;
const KID = `
// a child on the floor with their knees up. f: arm held out
float kid(vec3 p,float f){float d=1e3;float br=.006*sin(T*1.7);
 vec3 h=p-vec3(0,.66+br,-.03);h.yz*=rot(uB.x*.3-.22);
 put(d,smin(ell(h,vec3(.125,.145,.13)),ell(h-vec3(0,-.07,-.03),vec3(.085,.075,.09)),.05),1.);
 put(d,min(length(vec3(abs(h.x)-.125,h.y+.01,h.z-.01))-.03,1e3),1.);
 float hr=ell(h-vec3(0,.035,.035),vec3(.15,.148,.145))+.007*sin(h.x*70.)*sin(h.y*30.);hr=smax(hr,-ell(h-vec3(0,-.055,-.14),vec3(.125,.13,.11)),.02);put(d,hr,2.);
 float b=smin(ell(p-vec3(0,.33+br,.05),vec3(.145,.22,.125)),ell(p-vec3(0,.12,.06),vec3(.17,.13,.16)),.08);vec3 s=vec3(abs(p.x),p.yz);
 float lg=smin(cap(s,vec3(.085,.12,0),vec3(.095,.37,-.2),.07),cap(s,vec3(.095,.37,-.2),vec3(.09,.07,-.3),.058),.03);lg=min(lg,ell(p-vec3(0,.1,.05),vec3(.18,.12,.17)));put(d,lg,4.);
 vec3 hand=vec3(.02,.22,-.33);
 if(p.x<0.||f<.01)b=smin(b,min(cap(s,vec3(.14,.45,.03),vec3(.18,.27,-.16),.042),cap(s,vec3(.18,.27,-.16),hand,.036)),.03);
 else{vec3 e=mix(vec3(.18,.27,-.16),vec3(.2,.4,-.24),f),k=mix(hand,vec3(.1,.5,-.55),f);b=smin(b,min(cap(p,vec3(.14,.45,.03),e,.042),cap(p,e,k,.034)),.03);put(d,length(p-k-vec3(0,0,-.03))-.042,1.);for(int i=0;i<4;i++)put(d,cap(p,k+vec3(float(i)*.017-.026,.005,-.05),k+vec3(float(i)*.024-.036,.0,-.12),.0095),1.);}
 put(d,b,3.);put(d,length(s-vec3(.09,.03,-.36)*vec3(1,1,1))-.045,1.);return d;}
float kidface(vec3 p){vec3 h=p-vec3(0,.66,-.03);h.yz*=rot(uB.x*.3-.22);if(h.z>-.05)return 1.;vec2 q=vec2(abs(h.x),h.y);float o=mix(.35,1.,uB.y);
 float k=S(.004,.012,length((q-vec2(.047,.0))*vec2(1.,1./o))-.012);k*=S(.0,.006,abs(h.y-.045+q.x*.18*(1.-uB.z))-.004+step(.075,q.x)+step(q.x,.022));
 k*=S(.0,.006,abs(h.y+.076+(uB.z*2.-1.)*-14.*h.x*h.x)-.0045+step(.032,q.x));return k;}
`;
const RM = `vec3 sway=vec3(.06*sin(T*.31)+uM.x*.16,.025*sin(T*.57)-uM.y*.08,0);`;

const src = {};
/* 0. outside. uA.x walk up to the door, uA.y lightning, uA.z door open */
src.outside = `#define STEP .9
float map(vec3 p){float d=p.y+.02*fb(p.xz*2.);gid=1.;vec3 h=p-vec3(0,0,8);
 put(d,bx(h-vec3(0,1.7,1.6),vec3(2.5,1.75,1.6)),2.);vec3 r=h-vec3(0,3.4,1.6);float rf=max(dot(vec2(abs(r.x),r.y),normalize(vec2(.95,1.)))-1.98,abs(r.z)-1.85);rf=max(rf,-r.y-.12);put(d,rf,3.);
 put(d,bx(h-vec3(1.35,4.7,1.8),vec3(.26,.95,.26)),2.);put(d,bx(h-vec3(0,.1,-.5),vec3(1.,.12,.55)),4.);vec3 s=vec3(abs(h.x),h.yz);put(d,cap(s,vec3(.88,.1,-.95),vec3(.88,2.35,-.95),.055),4.);put(d,bx(h-vec3(0,2.42,-.5),vec3(1.12,.07,.65)),3.);
 vec3 f=p-vec3(0,.45,4.4);f.x=abs(f.x);float pk=max(bx(vec3(mod(f.x,.3)-.15,f.y,f.z),vec3(.045,.45,.02)),-(f.x-.75));put(d,pk,4.);put(d,max(abs(length(vec2(f.y-.1,f.z))-.0)-.03,-(f.x-.75)),4.);
 vec3 t=p-vec3(-4.1,0,7.);put(d,cap(t,vec3(0),vec3(.25,2.5,0),.16-.03*t.y),5.);put(d,cap(t,vec3(.25,2.4,0),vec3(1.3,4.1,.2),.07),5.);put(d,cap(t,vec3(.25,2.4,0),vec3(-.8,4.3,0),.07),5.);put(d,cap(t,vec3(.8,3.3,.1),vec3(.7,4.6,.1),.035),5.);put(d,cap(t,vec3(-.3,3.4,0),vec3(-1.5,3.8,0),.035),5.);put(d,cap(t,vec3(1.,3.65,.15),vec3(1.9,3.9,.1),.03),5.);return d;}
vec3 scene(vec2 u);`+TAIL.replace('void main','void main')+`
vec3 scene(vec2 u){${RM}float k=uA.x;vec3 ro=vec3(0,1.25+.03*sin(T*1.1),mix(-1.3,5.2,k))+sway,ta=vec3(0,mix(2.15,1.35,k),8);vec3 rd=dir(u,ro,ta,uZoom);float t;vec3 c;float L=uA.y;
 if(hit(ro,rd,17.,t)){float id=gid;vec3 p=ro+rd*t,n=nrm(p);float al=id<1.5?.22+.2*fb(p.xz*3.):id<2.5?.32:id<3.5?.16:.24;if(id>1.5&&id<2.5)al*=.72+.28*S(.0,.12,fract(p.y*4.5));
  vec3 porch=vec3(0,2.1,7.15);float fl=flick(1.)*step(.06,ns(vec2(T*9.,4.)));float g=al*lamp(p,n,porch,7.5*fl);g+=al*(.09+1.1*L)*max(dot(n,normalize(vec3(-.5,.7,-.6))),0.)+al*.02;float w=al*lamp(p,n,porch,2.)*.5;
  if(id<1.5){float wet=S(.45,.7,fb(p.xz*1.3+3.));g+=wet*.16*exp(-abs(p.x)*1.2)*S(9.,3.,abs(p.z-6.));}
  if(id>1.5&&id<2.5&&p.z<8.03&&p.z>7.9){vec2 q=p.xy;vec2 e=vec2(abs(q.x)-1.62,q.y-1.45);float win=S(.02,0.,bx2(e,vec2(.4,.5)));float bars=S(.02,.035,abs(e.x))*S(.02,.035,abs(e.y));g=mix(g,.05+.1*L,win);g*=mix(1.,.5+.5*bars,win);
   vec2 a=q-vec2(0,3.02);float up=S(.02,0.,bx2(a,vec2(.42,.42)));float kd=min(length(a-vec2(.06,-.08))-.12,length((a-vec2(.06,-.42))*vec2(1.,.8))-.2);float lit=up*S(.015,.03,abs(a.x+.0))*S(.015,.03,abs(a.y));g=mix(g,.62*flick(3.),lit);w=max(w,lit*.75);if(kd<0.){g=mix(g,.03,up);w*=1.-up;}
   vec2 o=q-vec2(0,1.2);float dr=S(.015,0.,bx2(o,vec2(.5,1.)));float pn=S(.012,.02,abs(bx2(vec2(abs(o.x)-.23,abs(o.y)-.45),vec2(.14,.32))));g=mix(g,g*.55*(.6+.4*pn),dr);float op=S(.0,.02,uA.z*1.02-(o.x+.5));if(uA.z>.01){g=mix(g,.0,dr*op);w=mix(w,0.,dr*op);}g+=dr*(1.-op)*S(.04,.03,length(o-vec2(.38,-.1)))*.6;}
  c=vec3(g,.12*g,w);c.r*=exp(-.035*t);}
 else{float cl=fb(rd.xy*vec2(2.4,5.)+vec2(T*.02,0));float sk=.03+.13*S(.35,.9,cl)*S(-.1,.6,rd.y);sk+=.24*exp(-9.*length(rd.xy-vec2(.42,.42)));sk+=L*(.35+.5*cl);c=vec3(sk,.3*sk,0);}
 float r=S(.988,1.,ns(vec2(u.x*90.+u.y*14.,u.y*3.5+T*14.)));c.r+=r*.10*(1.+3.*L);return c;}`;

/* 1. hall of masks. uA.x hovered mask (-1 none), uA.y chosen (-1), uA.z figure in the dark, uB.w daylight */
src.hall = `#define STEP .9
`+FIG+`
float amt=0.;
float map(vec3 p){float d=2.3-p.z;gid=1.;put(d,p.y,3.);put(d,2.9-p.y,3.);
 vec3 o=p-vec3(2.05,1.15,2.3);d=max(d,-bx(o,vec3(.62,1.2,2.)));put(d,3.9-p.z,8.);put(d,max(abs(bx2(o.xy,vec2(.66,1.24)))-.05,abs(p.z-2.27)-.06),6.);
 put(d,bx(p-vec3(-.1,1.63,2.25),vec3(1.12,.03,.04)),6.);put(d,bx(p-vec3(-.1,2.38,2.25),vec3(1.12,.03,.04)),6.);
 vec2 c=vec2(clamp(floor((p.x+.1)/.7+.5),-1.,1.),p.y>1.72?0.:1.);float i=c.x+1.+c.y*3.;vec3 q=p-vec3(c.x*.7-.1,2.08-c.y*.74,2.1);
 if(abs(i-uA.y)>.5){float hv=S(.6,.0,abs(i-uA.x));q.z+=.24*hv;q.y+=.01*sin(T*2.)*hv;q.xy*=rot(.05*sin(T*.7+i*2.));q*=1.02;
  float ey=i<.5?1.1:i<1.5?.75:i<2.5?1.:i<3.5?.28:i<4.5?1.25:.85,mw=i<.5?.075:i<1.5?.05:i<2.5?.04:i<3.5?.05:i<4.5?.03:0.,mc=i<.5?1.5:i<1.5?-.25:i<2.5?.7:i<3.5?.35:0.;
  put(d,mface(q,ey,mw,mc),2.+.01*i);}
 vec3 l=p-vec3(-.1+.06*sin(T*.8),2.62,.5);put(d,length(l)-.05,9.);
 if(uA.z>.01){vec3 f=p-vec3(2.05,0,3.2-uA.z*.6);if(length(f.xz)<.8)BODY(figure(f,0.)*.9)else put(d,length(f.xz)-.6,1.);}
 return d;}
`+`vec3 scene(vec2 u);`+TAIL+`
vec3 scene(vec2 u){${RM}float tl=step(uR.x,uR.y);vec3 ro=vec3(.25-.05*tl,1.62,-1.95-1.3*tl)+sway,ta=vec3(.32-.12*tl,1.62,2.3);vec3 rd=dir(u,ro,ta,uZoom);float t;if(!hit(ro,rd,9.,t))return vec3(.01);float id=gid;vec3 p=ro+rd*t,n=nrm(p);vec3 L=vec3(-.1+.06*sin(T*.8),2.5,.35);
 float al=id<1.5?(p.z>2.35?.06:.2+.1*step(.5,fract(p.x*3.2))+.05*fb(p.xy*4.)):id<2.5?.95:id<3.5?.2+.14*step(.5,fract(p.x*2.6)):id<6.5?.17:.1;if(id<1.5&&p.y<.95&&p.z<2.35)al=.13+.06*S(.0,.04,abs(fract(p.x*2.)-.5));if(id>8.5)return vec3(1.,0,.5);
 float lm=al*lamp(p,n,L,8.*flick(2.)*(1.-.3*uA.z));float g=lm+al*.03;g+=al*uB.w*(.5+.4*max(n.z*-1.,0.));float w=al*uB.w*.25;if(id>1.99&&id<2.5){float i=floor((id-2.)*100.+.5);float hv=S(.6,.0,abs(i-uA.x));g=g*(1.+.45*hv)+.12*hv;w+=.0*hv;}return vec3(g,0.,w+lm*.05);}`;

/* 2. kitchen. uA.x hands busy, uA.y head turn, uA.z daylight, uA.w nobody there; uB.w dims */
src.kitchen = `#define STEP .88
float map(vec3 p){float d=2.6-p.z;gid=1.;put(d,p.y,3.);put(d,2.9-p.y,3.);put(d,2.7-abs(p.x),1.);
 put(d,bx(p-vec3(0,.46,2.2),vec3(2.7,.46,.4)),4.);put(d,bx(p-vec3(0,.94,2.17),vec3(2.7,.03,.45)),5.);d=max(d,-bx(p-vec3(0,.95,2.1),vec3(.42,.14,.24)));
 put(d,cap(p,vec3(0,.95,2.45),vec3(0,1.28,2.45),.022),6.);put(d,cap(p,vec3(0,1.28,2.45),vec3(0,1.3,2.18),.02),6.);
 put(d,bx(p-vec3(-1.65,2.05,2.4),vec3(.62,.38,.2)),4.);put(d,bx(p-vec3(1.65,2.05,2.4),vec3(.62,.38,.2)),4.);
 vec3 k=p-vec3(1.25,1.06,2.1);put(d,smin(ell(k,vec3(.15,.12,.15)),cap(k,vec3(-.1,.02,0),vec3(-.24,.12,0),.022),.04),6.);
 vec3 b=p-vec3(-1.35,1.06,2.1);b.y-=0.;put(d,max(cyl(b,.1,.13),-cyl(b-vec3(0,.03,0),.085,.13)),7.);
 put(d,bx(p-vec3(.15,.76,-.35),vec3(1.05,.03,.48)),5.);vec3 l=vec3(abs(p.x-.15)-.95,p.y,abs(p.z+.35)-.4);put(d,cap(l,vec3(0),vec3(0,.74,0),.03),5.);
 put(d,cyl(p-vec3(-.25,.8,-.45),.17,.012),7.);put(d,max(cyl(p-vec3(.2,.87,-.5),.045,.08),-cyl(p-vec3(.2,.9,-.5),.036,.08)),7.);
 vec3 c=p-vec3(-1.18,0,.05);c.xz*=rot(.55);put(d,bx(c-vec3(0,.5,0),vec3(.17,.02,.17)),5.);vec3 cl=vec3(abs(c.x)-.15,c.y,abs(c.z)-.15);put(d,cap(cl,vec3(0),vec3(0,.5,0),.018),5.);put(d,cap(vec3(abs(c.x)-.15,c.yz),vec3(0,.5,.16),vec3(0,1.,.2),.018),5.);put(d,bx(c-vec3(0,.9,.2),vec3(.16,.06,.012)),5.);
 vec3 lp=p-vec3(.0,2.25,.3);put(d,max(length(lp)-.2,-(lp.y+.02)),6.);put(d,cap(lp,vec3(0,.15,0),vec3(0,.8,0),.008),6.);
 if(uA.w<.5){vec3 q=p-vec3(0,0,1.45);if(length(q.xz)>.75)put(d,length(q.xz)-.62,8.);else{float br=.008*sin(T*1.3),sc=uA.x*sin(T*4.2);q.x-=.02*sc;
  float sk=max(length(q.xz*vec2(1.,1.15))-mix(.4,.17,S(.35,1.1,q.y))-.016*sin(atan(q.x,q.z)*11.)*S(1.,.4,q.y),abs(q.y-.72)-.42);put(d,sk*.8,8.);
  put(d,smin(ell(q-vec3(0,1.32+br,0),vec3(.215,.3,.14)),ell(q-vec3(0,1.08,0),vec3(.17,.12,.13)),.1),8.);
  vec3 a=vec3(abs(q.x),q.yz);float o=sign(q.x)*.05*sc;put(d,cap(a,vec3(.2,1.48,0),vec3(.29,1.2,.12),.055),8.);put(d,cap(a,vec3(.29,1.2,.12),vec3(.1+o,1.06+.03*sc*sign(q.x),.5),.04),9.);
  put(d,cap(q,vec3(0,1.5,0),vec3(0,1.68,.02),.052),9.);vec3 h=q-vec3(0,1.78+br,.05-.02*uA.y);h.yz*=rot(.3-.25*uA.y);h.xz*=rot(uA.y*1.15);
  put(d,ell(h,vec3(.115,.145,.13)),9.);float hr=ell(h-vec3(0,.025,-.03),vec3(.137,.155,.13));hr=max(hr,h.z-.055);hr=smin(hr,length(h-vec3(0,.05,-.17))-.075,.03);put(d,hr+.004*sin(h.x*90.),10.);
  put(d,max(ell(q-vec3(0,1.1,-.02),vec3(.185,.035,.15)),-1.),11.);put(d,length(vec2(abs(q.x)-.055,q.y-1.09)*vec2(.8,1.)-vec2(0.))+abs(q.z+.17)*1.-.055,11.);put(d,length(p-p)+1e3,0.);}
 }return d;}
vec3 scene(vec2 u);`+TAIL+`
vec3 scene(vec2 u){${RM}vec3 ro=vec3(.35,1.42,-2.55)+sway,ta=vec3(.05,1.22,1.6);vec3 rd=dir(u,ro,ta,uZoom);float t;if(!hit(ro,rd,10.,t))return vec3(.02);float id=gid;vec3 p=ro+rd*t,n=nrm(p);float D=uA.z;
 vec3 L=vec3(0,2.12,.3);float pw=11.*flick(5.)*(1.-.75*D)*(1.-uB.w);
 float al=id<1.5?.5:id<3.5?.3+.3*step(0.,sin(p.x*7.)*sin(p.z*7.)):id<4.5?.36:id<5.5?.42:id<6.5?.55:id<7.5?.85:id<8.5?.27+.1*S(.4,.5,ns(p.xy*24.)):id<9.5?.66:id<10.5?.05:.8;
 if(id<1.5&&p.z>2.5){vec2 q=p.xy;if(p.y>.95&&p.y<1.62)al*=.62+.38*S(.02,.06,abs(fract(q.x*4.)-.5)*1.)*S(.02,.06,abs(fract(q.y*4.)-.5));}
 if(id>3.5&&id<4.5){float e=abs(fract(p.x*1.6)-.5);al*=.55+.45*S(.47,.44,e);if(p.y<.9)al*=.6+.4*S(.0,.02,abs(p.y-.72)-.005);}
 float g=.86*(1.-exp(-1.45*al*lamp(p,n,L,pw))),w=g*.12,c=0.;g+=al*.04*(1.-uB.w);
 vec3 sl=normalize(vec3(.25,.55,.8));if(D>.01){float s=max(dot(n,sl),0.)*shd(p+n*.02,sl,.9);vec2 at=p.xy+sl.xy*(2.6-p.z)/sl.z-vec2(0,1.95);float win=S(.05,0.,bx2(at,vec2(.62,.5)));g+=D*al*(.5+2.8*s*win);w+=D*al*(.12+1.7*s*win);}
 if(id<1.5&&p.z>2.5){vec2 q=p.xy-vec2(0,1.95);float f=bx2(q,vec2(.62,.42));if(f<0.){float bar=S(.012,.03,abs(q.x))*S(.012,.03,abs(q.y));float nt=.02+.05*fb(q*5.);float tr=S(.1,.0,abs(q.x-.2-.1*sin(q.y*7.)))*.04;g=mix(nt+tr,.95,D)*bar+.02;c=.5*nt;w=D*.35*bar;float cur=S(.4,.62,abs(q.x)+.05*sin(q.y*30.)*.3);g=mix(g,.3+.5*D,cur*.8);}else if(f<.05)g=.42*(.4+D)*(1.-uB.w);}
 if(id>5.5&&id<6.5&&p.y>2.&&n.y<0.)g=.9*(1.-D)*(1.-uB.w);return vec3(g,c+.1*al*(1.-D),w);}`;

/* 3. the door. uA.x feet under it (0..1), uA.y knock shake, uA.z open, uA.w daylight; uB.x feet sway */
src.door = `#define STEP .9
float map(vec3 p){float d=1.35-abs(p.x);gid=1.;put(d,p.y,3.);put(d,2.75-p.y,1.);float w=abs(p.z-2.66)-.06;w=max(w,-bx2(p.xy-vec2(0,1.02),vec2(.52,1.06)));put(d,w,2.);
 put(d,max(abs(bx2(p.xy-vec2(0,1.02),vec2(.57,1.11)))-.045,abs(p.z-2.57)-.06),4.);
 vec3 q=p-vec3(-.51,1.045,2.68);q.xz*=rot(-uA.z*1.55);q.x-=.51;q.z+=uA.y*.02*sin(T*70.);float dr=bx(q,vec3(.505,1.015,.03));vec2 e=vec2(abs(q.x)-.23,abs(q.y+.02)-.47);dr=max(dr,-max(bx2(e,vec2(.15,.34)),-(q.z+.018)));put(d,dr,5.);put(d,length(q-vec3(.4,-.08,-.075))-.035,6.);
 put(d,5.2-p.z,7.);vec3 c=p-vec3(.1,0,4.1);c.xz*=rot(-.35);put(d,bx(c-vec3(0,.3,0),vec3(.34,.12,.3))-.07,8.);put(d,bx(c-vec3(0,.78,.28),vec3(.34,.42,.07))-.07,8.);put(d,bx(vec3(abs(c.x)-.42,c.y-.45,c.z),vec3(.06,.2,.3))-.05,8.);d=smax(d,-ell(c-vec3(0,.5,-.02),vec3(.22,.12,.22)),.03);
 vec3 s=p-vec3(-.82,.0,2.2);vec3 b=vec3(abs(s.x)-.1,s.yz);put(d,smin(ell(b-vec3(0,.06,-.06),vec3(.065,.07,.16)),cap(b,vec3(0,.08,.05),vec3(0,.26,.07),.055),.05),9.);
 vec3 k=p-vec3(.8,0,2.25);b=vec3(abs(k.x)-.055,k.yz);put(d,smin(ell(b-vec3(0,.03,-.02),vec3(.035,.035,.08)),cap(b,vec3(0,.04,.03),vec3(0,.08,.035),.03),.02),9.);return d;}
vec3 scene(vec2 u);`+TAIL+`
vec3 scene(vec2 u){${RM}vec3 ro=vec3(0,1.12,-1.25)+sway*.8,ta=vec3(0,mix(.62,.9,uA.w),2.6);vec3 rd=dir(u,ro,ta,uZoom);float t;if(!hit(ro,rd,9.,t))return vec3(0);float id=gid;vec3 p=ro+rd*t,n=nrm(p);float D=uA.w;
 float al=id<1.5?.26+.09*step(.5,fract((p.x+p.z)*3.)):id<2.5?.26+.09*step(.5,fract(p.x*3.)):id<3.5?.24+.1*S(.03,.05,abs(fract(p.x*3.4)-.5))+.1*ns(p.xz*vec2(26.,2.)):id<4.5?.22:id<5.5?.3+.06*ns(p.xy*vec2(30.,3.)):id<6.5?.9:id<7.5?.2:id<8.5?.42:.3;
 float g=al*.022,w=0.;float tv=.75+.25*ns(vec2(T*13.,1.));
 // light that comes under the door, broken by whoever is standing there
 if(p.z<2.62&&id>2.5&&id<3.5){float sp=.5+.42*(2.6-p.z),x=p.x/sp;float fx=.1*sin(uB.x);float ft=uA.x*(S(.075,.05,abs(x-.13-fx))+S(.075,.05,abs(x+.13-fx)));float s=S(.56,.46,abs(x))*exp(-1.35*(2.6-p.z))*(1.-ft)*(1.-uA.z);g+=al*s*3.2*tv;w+=al*s*2.4;}
 if(p.z<2.6&&id>8.5){g+=al*.5*max(n.z,0.)*tv;w+=al*.3*max(n.z,0.);}if(id>3.5&&id<5.5&&p.y<.05){g+=.7*(1.-uA.x*.7);w+=.6;}
 vec3 A=vec3(.2,2.5,-.4);g+=al*lamp(p,n,A,8.)*(1.-.4*uA.z);
 if(uA.z>.02){vec3 L=mix(vec3(-.55,.95,3.15),vec3(.9,2.2,3.6),D);float lm=lamp(p,n,L,mix(1.6*tv,5.,D));g+=al*lm;w+=al*lm*.35*D;g+=al*D*.22;if(id>6.5&&id<7.5&&D>.01){float win=S(.04,0.,bx2(p.xy-vec2(.1,1.75),vec2(.62,.6)))*S(.015,.03,abs(p.x-.1))*S(.015,.03,abs(p.y-1.75));g=mix(g,1.,win*D);w=mix(w,.5,win*D);}}
 return vec3(g,(1.-D)*.35*g*step(2.62,p.z),w);}`;

/* 4. the bedroom, seen from the pillow. uA.x wardrobe, uA.y it comes closer, uA.z lights, uA.w mask */
src.bedroom = `#define STEP .86
`+FIG+`
float map(vec3 p){float d=4.6-p.z;gid=11.;put(d,p.y,13.);put(d,2.8-p.y,11.);put(d,2.1-p.x,11.);put(d,p.x+2.1,12.);
 float bl=.58+.035*fb(p.xz*3.)+.012*sin(p.x*9.+p.z*4.)+.16*exp(-9.*((abs(p.x)-.17)*(abs(p.x)-.17)*3.+(p.z-1.75)*(p.z-1.75)*1.3))+.07*exp(-14.*(abs(p.x)-.13)*(abs(p.x)-.13))*S(1.9,.6,p.z);
 float bd=max(p.y-bl,max(abs(p.x)-.72,abs(p.z-.9)-1.12));put(d,bd*.7,14.);put(d,bx(p-vec3(0,.55,2.1),vec3(.78,.34,.035))-.02,15.);put(d,length(vec3(abs(p.x)-.76,p.y-.98,p.z-2.1))-.06,15.);
 vec3 w=p-vec3(.55,1.12,4.35);float wr=bx(w,vec3(.72,1.12,.3));wr=max(wr,-bx(w-vec3(0,0,-.12),vec3(.64,1.04,.32)));put(d,wr,15.);
 for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec3 q=w-vec3(s*.66,0,-.32);q.xz*=rot(s*uA.x*(i==0?1.75:.5));q.x+=s*.32;put(d,bx(q,vec3(.315,1.04,.02)),15.);put(d,length(q-vec3(-s*.25,0,-.045))-.025,16.);}
 vec3 m=p-vec3(-.35,2.18,1.7);m.xz*=rot(T*.25);put(d,cap(m,vec3(0,.05,0),vec3(0,.7,0),.006),17.);put(d,min(cap(m,vec3(-.42,.05,0),vec3(.42,.05,0),.008),cap(m,vec3(0,.05,-.42),vec3(0,.05,.42),.008)),17.);
 for(int i=0;i<4;i++){float a=float(i)*1.5708;vec3 s=m-vec3(cos(a)*.42,-.2-.06*sin(T*.7+a),sin(a)*.42);put(d,i%2==0?length(s)-.065:max(length(s)-.09,-(length(s-vec3(.05,.02,0.))-.085)),18.);}
 vec3 n=p-vec3(1.55,.92,3.);put(d,bx(p-vec3(1.55,.38,3.),vec3(.26,.38,.24)),15.);put(d,max(length(n)-.15,-(length(n-vec3(.075,.05,0))-.135)),19.);
 vec3 b=p-vec3(-.48,.78,1.25);b.xz*=rot(.5);float br=smin(ell(b,vec3(.1,.12,.085)),length(b-vec3(0,.16,-.01))-.085,.02);br=min(br,length(vec3(abs(b.x)-.065,b.y-.235,b.z))-.032);br=min(br,length(vec3(abs(b.x)-.09,b.y-.0,b.z+.06))-.036);put(d,br,20.);
 vec3 f=p-vec3(mix(.35,.02,uA.y),0,mix(4.2,2.42,uA.y));if(uA.x>.02){if(length(f.xz)<.75)BODY(figure(f,uA.w)*.88)else put(d,length(f.xz)-.6,1.);}return d;}
vec3 scene(vec2 u);`+TAIL+`
vec3 scene(vec2 u){${RM}vec3 ro=vec3(.02,1.1,-.62)+sway*.7,ta=vec3(.08,1.08,3.6);vec3 rd=dir(u,ro,ta,uZoom*.92);float t;if(!hit(ro,rd,9.,t))return vec3(0);float id=gid;vec3 p=ro+rd*t,n=nrm(p);float on=uA.z;
 float al=id<1.5?.12:id<2.5?.92:id<11.5?.26+.07*S(.42,.5,abs(fract(p.x*1.6)-.5)):id<12.5?.26:id<13.5?.2:id<14.5?.44+.16*step(.5,fract(p.x*4.2))*step(.0,1.):id<15.5?.2:id<16.5?.7:id<17.5?.1:id<18.5?.75:id<19.5?1.:.4;
 vec3 L=vec3(1.4,1.02,2.78);float g=al*lamp(p,n,L,17.*on*flick(7.)),w=0.;g=.74*(1.-exp(-1.5*g));w=g*.55;g+=al*.10;if(id>18.5&&id<19.5){g=.1+.9*on;w=on*.9;}
 vec3 ml=normalize(vec3(-.75,.5,-.12));float mo=max(dot(n,ml),0.);vec3 a=p+ml*((-2.1-p.x)/ml.x);vec2 wq=a.zy-vec2(1.35,1.75);float win=S(.05,.0,bx2(wq,vec2(.5,.55)))*S(.02,.05,abs(wq.x))*S(.02,.05,abs(wq.y));float brn=S(.05,.02,abs(wq.y-.3*wq.x-.1*sin(wq.x*6.+T*.4)));if(mo>.01&&win>.01)mo*=shd(p+n*.02,ml,1.6);g+=al*2.2*mo*win*(1.-.8*brn);float c=al*1.4*mo*win;
 // something keeps its eyes on you
 if(id<1.5||id>14.)g+=0.;if(id>1.9&&id<2.5){g+=.10*(1.-on);g=max(g,.18+.3*max(-n.z,0.)*S(.0,.6,uA.y));}
 return vec3(g,c+.1*al,w);}`;

/* 5. the other side of the bed. uA.x headlights pass, uA.y they are gone, uA.z phone */
src.bed = `#define STEP .82
float map(vec3 p){float d=3.4-p.z;gid=1.;put(d,p.y,3.);
 float hill=mix(1.,.0,uA.y);float sh=.5+.03*fb(p.xz*4.)+.012*sin(p.x*13.+p.z*3.);
 float body=hill*(.40*exp(-3.6*(p.z-.95)*(p.z-.95)*2.2-.9*(p.x-.2)*(p.x-.2)*S(.0,.3,abs(p.x-.2)))+.12*exp(-5.*(p.z-.95)*(p.z-.95)-3.*(p.x-.95)*(p.x-.95)));body*=1.+.02*sin(T*1.2);float dent=uA.y*.09*exp(-6.*(p.z-.95)*(p.z-.95)-.6*p.x*p.x);
 float bd=max(p.y-sh-body*S(-.42,-.15,p.x)+dent,max(abs(p.x)-2.2,abs(p.z-.6)-1.25));put(d,bd*.6,2.);
 vec3 a=p-vec3(-.78,.66,.95);put(d,ell(a,vec3(.36,.15,.3))-.02+.03*uA.y*exp(-20.*dot(a.xz,a.xz)),4.);vec3 b=p-vec3(-.8,.62,-.2);put(d,ell(b,vec3(.36,.14,.3))-.02,4.);
 if(uA.y<.9){vec3 h=p-vec3(-.7,.86,.9);h.xy*=rot(-.25);put(d,ell(h,vec3(.155,.135,.13))+.006*sin(h.x*60.+h.y*50.),5.);put(d,ell(h-vec3(-.05,-.06,-.07),vec3(.2,.075,.07))+.006*sin(h.x*50.),5.);put(d,cap(p,vec3(-.52,.8,.92),vec3(-.3,.78,.95),.085),6.);put(d,ell(p-vec3(-.18,.8,.92),vec3(.24,.17,.19)),6.);}
 vec3 f=p-vec3(-.38,.60,.12);f.xz*=rot(.5);f.xy*=rot(.12);put(d,bx(f,vec3(.09,.009,.16))-.006,7.);
 put(d,bx(p-vec3(-1.25,.75,.6),vec3(.05,.5,1.3)),8.);return d;}
vec3 scene(vec2 u);`+TAIL+`
vec3 scene(vec2 u){${RM}vec3 ro=vec3(-.22,1.2,-1.65)+sway*.6,ta=vec3(-.2,.86,.9);vec3 rd=dir(u,ro,ta,uZoom*.95);float t;if(!hit(ro,rd,8.,t))return vec3(0);float id=gid;vec3 p=ro+rd*t,n=nrm(p);
 float al=id<1.5?.3:id<2.5?.5:id<3.5?.15:id<4.5?.62:id<5.5?.07:id<6.5?.62:id<7.5?.1:.16;float g=al*.03,c=0.,w=0.;
 vec3 P=vec3(-.36,.76,.1);float ph=lamp(p,n,P,1.7*uA.z*(.93+.07*sin(T*8.)));g+=al*ph;c+=al*ph*1.6;if(id>6.5&&id<7.5&&n.y>.6){g=.08+.9*uA.z;c=uA.z;vec3 f=p-vec3(-.38,.60,.12);f.xz*=rot(.5);float ln=step(.5,fract(f.z*22.))*step(abs(f.x),.06);g-=ln*.35*uA.z;}
 // cars go by behind the blind
 float sw=uA.x*6.-3.;vec3 cl=normalize(vec3(.15-.12*sw,.32,.8));float fc=max(dot(n,cl),0.);if(id<1.5){float bl=S(.25,.35,abs(fract(p.y*7.)-.5));vec2 q=p.xy-vec2(.75,2.);float win=S(.04,.0,bx2(q,vec2(.72,.62)));float beam=exp(-2.2*pow(p.x-.75-sw*.55,2.));g+=win*bl*(.075+.75*beam*S(0.,.1,uA.x)*S(1.,.9,uA.x));w+=win*bl*beam*.4*S(0.,.1,uA.x)*S(1.,.9,uA.x);vec2 r=vec2(p.x+sw*.9+.6,p.y-1.7);float pt=S(.6,.3,abs(r.x))*S(.6,.3,abs(r.y))*step(.35,fract(p.y*7.));g+=al*.0*pt;}
 float rim=pow(clamp(1.-dot(n,-rd),0.,1.),2.4)*S(-.2,.7,n.y+n.z);g+=al*rim*(.32+1.6*exp(-1.*pow(sw,2.))*S(0.,.1,uA.x)*S(1.,.9,uA.x));g+=al*.10*max(n.y,0.)*fc;c+=.06*al;return vec3(g,c,w);}`;

/* 6. the glass. uA.x it leans in, uA.y mask coming off, uA.z cracks, uB.w daylight */
src.mirror = `#define STEP .86
`+FIG+`
float map(vec3 p){float d=abs(p.z-2.03)-.03;gid=11.;float fr=length(vec2(p.x,(p.y-1.45)*.68));float hole=fr-.72;d=max(d,-hole);
 put(d,max(abs(fr-.76)-.055-.012*sin(atan(p.x,p.y-1.45)*26.),abs(p.z-1.97)-.05),12.);put(d,5.-p.z,13.);
 vec3 s=vec3(abs(p.x)-1.08,p.y-1.22,p.z-1.78);put(d,cyl(s,.03,.13),14.);put(d,cyl(s-vec3(0,-.14,0),.09,.012),12.);put(d,cap(s,vec3(0,-.15,0),vec3(0,-.2,.2),.015),12.);
 vec3 f=p-vec3(-uM.x*.25,.0-.05,3.05-uA.x*.95);if(length(f.xz)<.8)BODY(figure(f,uA.y)*.88)else put(d,length(f.xz)-.62,1.);return d;}
vec3 scene(vec2 u);`+TAIL+`
vec3 scene(vec2 u){${RM}vec3 ro=vec3(0,1.46,-1.02)+sway*.7,ta=vec3(0,1.46,2.);vec2 q0=u;
 float cr=0.;if(uA.z>.01){vec2 k=u-vec2(.05,.03);float a=atan(k.y,k.x),r=length(k);float q=a*1.75+1.6*ns(vec2(a*1.3+4.,2.))+.35*ns(vec2(r*13.,floor(a*2.)));float sp=floor(q),e=min(fract(q),1.-fract(q))*r;cr=S(.0065,.002,e);float rr=.13+.10*h1(vec2(sp,3.)),r2=.30+.16*h1(vec2(sp,8.));cr=max(cr,S(.006,.002,abs(r-rr-.05*(fract(q)-.5)))*step(.3,h1(vec2(sp,5.))));cr=max(cr,S(.006,.002,abs(r-r2+.07*(fract(q)-.5)))*step(.4,h1(vec2(sp,6.))));cr*=step(r,uA.z*.62)*step(.25*(1.-uA.z),h1(vec2(sp,9.)));u+=.018*uA.z*(vec2(h1(vec2(sp,1.)),h1(vec2(sp,7.)))-.5)*step(r,uA.z*.62);}
 vec3 rd=dir(u,ro,ta,uZoom);float t;if(!hit(ro,rd,9.,t))return vec3(0);float id=gid;vec3 p=ro+rd*t,n=nrm(p);
 float al=id<1.5?.07:id<2.5?.95:id<11.5?.2+.08*fb(p.xy*3.)-.06*S(.55,.8,fb(p.xy*vec2(5.,.8)+4.)):id<12.5?.5:id<13.5?.06:.85;
 vec3 A=vec3(-1.08,1.52,1.6),B=vec3(1.08,1.52,1.6);bool ins=p.z>2.02;if(ins){A.z=2.3;B.z=2.3;}float a=lamp(p,n,A,2.6*flick(1.)),b=lamp(p,n,B,1.5*flick(9.));float g=al*(a+b)+al*.02,w=al*(a+b)*.2;g+=al*uB.w*.55;w+=al*uB.w*.2;
 if(id>13.5){g=.75;w=.2;}vec3 F=vec3(abs(p.x),p.yz);vec3 fl=vec3(1.08,1.42,1.78);float z=dot(vec3(sign(rd.x)*fl.x,fl.yz)-ro,rd);if(z<t){vec3 e=ro+rd*z-vec3(sign(rd.x)*fl.x,fl.yz);float y=(e.y+.05)/.16;float fm=S(.02*sqrt(clamp(y*2.4,0.,1.))*(1.-S(.25,1.,y))+.006,.0,length(e.xz+vec2(.006*sin(T*7.+e.y*30.),0)))*step(0.,y)*step(y,1.);g=mix(g,1.,fm);w=mix(w,1.,fm);w+=.32*exp(-9.*length(e));g+=.12*exp(-7.*length(e));}
 g+=cr*.7*step(length(vec2(p.x,(p.y-1.45)*.68)),.72+3.*step(2.02,p.z));return vec3(g,.0,w);}`;

/* 7. the cellar. uA.x child turns, uA.y camera closes in, uA.z light from above, uA.w warmth; uB.x look up, uB.y eyes, uB.z mouth, uB.w hand */
src.cellar = `#define STEP .86
`+KID+`
float wat(vec2 p){return .012*sin(p.x*5.+T*1.1)+.01*sin(p.y*7.-T*.8+p.x*2.)+.006*sin(length(p-vec2(.0,1.2))*22.-T*3.);}
float map(vec3 p){float d=5.5-p.z;gid=11.;put(d,3.1-abs(p.x),11.);put(d,3.4-p.y,11.);vec3 k=vec3(abs(p.x)-1.75,p.y,mod(p.z,2.4)-1.2);put(d,bx(k,vec3(.2,4.,.2)),12.);
 vec3 q=p-vec3(0,0,1.2);put(d,smax(ell(q-vec3(0,-.13,0),vec3(.95,.24,.62))+.03*fb(p.xz*5.),q.y-.055,.02),13.);
 vec3 c=q-vec3(0,.05,0);if(length(c.xz)<.75&&c.y<1.){c.xz*=rot(3.14159*(1.-uA.x));BODY(kid(c,uB.w)*.88)}else put(d,max(length(c.xz)-.6,c.y-.9)+.02,1.);return d;}
vec3 scene(vec2 u);`+TAIL+`
vec3 lit(vec3 ro,vec3 rd,float mx,bool rf,out bool ok){float t;ok=hit(ro,rd,mx,t);if(!ok)return vec3(0);float id=gid;vec3 p=ro+rd*t,n=nrm(p);vec3 kp=p-vec3(0,.05,1.2);kp.xz*=rot(3.14159*(1.-uA.x));
 float al=id<1.5?.86:id<2.5?.1:id<3.5?.10+.34*step(.5,fract(kp.y*17.+1.2*kp.z)):id<4.5?.12+.06*step(.5,fract(kp.x*20.)):id<11.5?.3*(.7+.3*S(.02,.08,abs(fract(p.y*2.4)-.5)))*(.6+.5*fb(p.zy*3.+p.x)):id<12.5?.26*(.6+.5*fb(p.zy*4.)):.24+.1*fb(p.xz*6.);
 vec3 L=vec3(-.75,2.9,-.1);float s=lamp(p,n,L,17.*uA.z);vec2 q=p.xz-mix(vec2(0,1.2),L.xz,p.y/2.9);float cone=S(1.3,.45,length(q));float g=al*s*(.18+.95*cone)+al*.018;float w=al*s*cone*uA.w*.8;float ca=pow(ns(p.xy*4.+vec2(T*.5,p.z*3.))*ns(p.yx*5.-T*.4),1.6);float c=al*ca*.55*S(2.2,.0,p.y)*step(10.5,id);g+=c*.35;
 if(!rf){vec3 F=vec3(.35,1.05,-.7);vec3 l=F-p;float dd=length(l);float f=3.8*uA.y*max(dot(n,l/dd),0.)/(1.+dd*dd);g+=al*f;w+=al*f*.4*uA.w;}
 if(id<1.5&&uA.x>.5&&!rf){g*=mix(1.,kidface(kp),step(kp.z,0.));if(uB.y>.3||uA.w>.4){vec3 h=kp-vec3(0,.66,-.03);h.yz*=rot(uB.x*.3-.22);float ty=fract(T*.35+step(0.,h.x)*.5);float tr=S(.012,.004,abs(abs(h.x)-.052-.004*sin(h.y*60.)))*step(h.y,-.015)*step(-.1,h.y)*S(.03,.0,abs(h.y+.015+ty*.09)-.015)*step(h.z,-.05);g=mix(g,.95,tr*uA.w);c+=tr;}}
 return vec3(g,c,w)*exp(-.05*t);}
vec3 scene(vec2 u){${RM}float k=uA.y;vec3 ro=mix(vec3(.35,1.35,-2.9),vec3(.05,.86,-.42),k)+sway*mix(1.,.45,k),ta=mix(vec3(0,.72,1.2),vec3(.01,.6,1.2),k);vec3 rd=dir(u,ro,ta,uZoom);float tw=rd.y<0.?-ro.y/rd.y:1e3;float t;vec3 c;
 float fr=1.;vec3 add=vec3(0);c=vec3(0);vec3 o=ro,r=rd;for(int b=ZERO;b<2;b++){float mx=b==0?min(tw,12.):8.;bool g0=false;vec3 q=lit(o,r,mx,b==1,g0);if(b==1||g0||tw>12.){c=q*fr+add;break;}
  vec3 p=ro+rd*tw;float e=.02;vec3 n=normalize(vec3(wat(p.xz)-wat(p.xz+vec2(e,0)),e*2.2,wat(p.xz)-wat(p.xz+vec2(0,e))));r=reflect(rd,n);r.y=abs(r.y);o=p+vec3(0,.02,0);fr=.3+.7*pow(1.-max(dot(n,-rd),0.),3.);float sp=pow(max(dot(r,normalize(vec3(-.75,2.9,-.1)-p)),0.),60.)*uA.z;add=vec3(.7,.3,.4*uA.w)*sp+vec3(.012,.03,0);}
 // dust in the shaft
 vec2 sh=u-vec2(-.13,.5);float b=S(.32,.0,abs(sh.x-(-sh.y)*.12)-(-sh.y)*.16)*S(.1,-.5,sh.y)*(1.-k);c.r+=b*.06*uA.z*(.7+.5*fb(u*5.+vec2(0,T*.1)));return c;}`;

/* 8. letting go. uA.x stage 0..3, uA.y breath held, uA.z burst, uA.w opening */
src.release = `vec3 scene(vec2 u){float r=length(u),a=atan(u.x,u.y);float in_=uA.y,bu=uA.z,op=uA.w;float z=.35/(r+.05);float sp=T*(.25+uA.x*.35)+bu*2.5-in_*.8;
 vec2 q=vec2(a*3.,z*2.2+sp);float sm=fb(q*vec2(1.,1.)+fb(q*.7+T*.1)*2.2);float sm2=fb(vec2(a*6.+sin(z)*.5,z*4.+sp*1.8)+sm*2.);
 float fl=floor(z*1.6+sp*.6);float ring=S(.10,.0,abs(fract(z*1.6+sp*.6)-.5)-.36)*S(.03,.14,r);float brk=step(.42+.13*uA.x,ns(vec2(a*4.+fl*7.,fl*3.)));float house=(1.-ring)*brk*S(1.6,.2,r)*(1.-S(1.8,3.,uA.x+op));
 float hole=S(.05+.55*op+.1*bu,.0,r);float ray=pow(max(ns(vec2(a*9.,T*.25)),ns(vec2(a*17.+3.,T*.4))),3.);
 float g=.10+.32*S(.42,.75,sm)*(1.-.4*op)-.35*S(.4,.7,sm2)*(1.-.32*uA.x);g=max(g,0.);g*=S(.0,.35,r)*.8+.2;g=mix(g,.03+.12*sm,house*.8);
 g+=hole*1.2+ray*(.12+.35*uA.x*.5+.9*bu)*exp(-r*(2.6-1.6*op));g+=op*(.55-.25*r)+bu*.45*exp(-r*1.2);g*=1.-.65*in_*S(.05,.6,r);g+=in_*.55*exp(-r*(16.-8.*in_));
 float w=clamp(hole+ray*(.3+uA.x*.3)+op*.7+bu*.5,0.,1.);w*=S(.0,.5,uA.x+op+in_);float red=(1.-op)*S(.5,.8,sm)*.6;return vec3(g,.0,max(w,red*S(.4,1.4,uA.x+in_)));}
`+FLAT;

/* 9. stairs between floors. uA.x distance walked, uA.y going up (0/1), uA.z light ahead, uA.w it follows */
src.stairs = `#define STEP .62
`+MASK+`
float map(vec3 p){float s=uA.y>.5?1.:-1.;float d=1.02-abs(p.x);gid=1.;float w=.42,h=.24;float i=floor(p.z/w);float y0=(i*h)*s;float st=p.y-y0;vec2 e=vec2(fract(p.z/w)*w,p.y);
 float a=p.y-y0,b;if(s<0.){b=max(p.y-(i-1.)*h*s,-(e.x)+0.);b=length(max(vec2(-e.x*-1.,p.y-(i-1.)*h*s),0.));}else b=length(max(vec2(w-e.x,p.y-(i+1.)*h),0.));put(d,min(a,b),3.);
 float ln=p.y-p.z*h/w*s;put(d,(2.75-ln)*.86,2.);put(d,length(vec2(abs(p.x)-.93,(ln-.95)*.86))-.035,4.);
 vec3 q=p;float n=3.4;float j=floor(p.z/n);q.z=p.z-(j+.5)*n;q.y=ln-1.62;put(d,max(bx(vec3(p.x-1.02*sign(h1(vec2(j,2.))-.5),q.y,q.z),vec3(.03,.24,.18)),-1.),5.);return d;}
vec3 scene(vec2 u);`+TAIL+`
vec3 scene(vec2 u){float s=uA.y>.5?1.:-1.;float z=uA.x*1.;float bob=.045*abs(sin(z*3.74))*1.;vec3 ro=vec3(.05*sin(z*1.87)+uM.x*.1,z*.5714*s+1.42+bob,z);vec3 ta=ro+vec3(uM.x*.15,(s>0.?.42:-.70)-uM.y*.1,1.);vec3 rd=dir(u,ro,ta,uZoom*.85);float t;vec3 c=vec3(0);bool ok=hit(ro,rd,14.,t);vec3 E=ro+vec3(0,s*5.6+.5,9.6);
 if(ok){float id=gid;vec3 p=ro+rd*t,n=nrm(p);float al=id<1.5?.3+.1*step(.5,fract(p.z*2.6)):id<2.5?.12:id<3.5?.3+.12*ns(vec2(p.x*22.,p.z*3.)):id<4.5?.5:.13;vec3 L=ro+vec3(.25,s>0.?.25:-1.15,s>0.?1.15:2.3);float a=lamp(p,n,L,13.*flick(4.)*(1.-.6*uA.y*uA.z));float g=.72*(1.-exp(-1.7*al*a))+al*.012,w=g*.3;float b=uA.z*max(dot(n,normalize(E-p)),0.)*S(13.,2.,length(E-p));g+=al*b*2.2;w+=al*b*1.4;c=vec3(g,0.,w)*exp(-.12*t*(1.-.7*uA.z));}
 float gl=exp(-7.*length(rd-normalize(E-ro)))*uA.z;c+=vec3(1.3,0,.9)*gl;
 if(uA.w>.01&&uA.y<.5){vec3 mp=ro+vec3(.0,-3.9,6.6)*mix(1.,.5,uB.x);vec3 v=mp-ro;float k=dot(v,rd);vec3 e=ro+rd*k-mp;float m=length(e*vec3(1.35,1.,1.));if(k>0.&&k<t+1.2){float f=S(.21,.19,m);vec2 y=vec2(abs(e.x)-.06,e.y-.035);f*=S(.0,.02,length(y*vec2(1.,1.5))-.03);c.r=max(c.r,f*.42*uA.w);}}
 return c;}`;

/* 10. outside again. uA.x sun, uA.y the two of them, uA.z the child steps in, uA.w door light opening */
src.dawn = `
float person(vec2 p,float h,float hs,float w){p/=h;p.x+=.006*sin(T*.9);vec2 q=p-vec2(0,.91);float d=length(q*vec2(1.12,1.))-.078*hs;d=min(d,length(q-vec2(-.012,.012))-.08*hs);d=min(d,bx2(p-vec2(0,.80),vec2(.028,.05)));
 float t=clamp((p.y-.34)/.44,0.,1.);float hw=mix(.150,.108,t)*w+.008*sin(p.y*30.+T)*(1.-t);d=min(d,max(abs(p.x)-hw,abs(p.y-.56)-.215)-.012);d=min(d,length((p-vec2(0,.765))*vec2(.62,1.4))-.075*w);
 d=min(d,cap2(p,vec2(.055,.36),vec2(.062,.02),.036));d=min(d,cap2(p,vec2(-.055,.36),vec2(-.062,.02),.036));d=min(d,cap2(p,vec2(-.115*w,.74),vec2(-.155*w,.44),.034));return d*h*.8;}
vec3 scene(vec2 u){u*=1.25/uZoom;float sun=uA.x;vec2 sp=vec2(.16,-.10+.3*sun);u+=vec2(uM.x*.02,-uM.y*.012);float hz=-.02;float day=S(0.,1.,sun);
 float d=length(u-sp);float y=u.y-hz;float g=mix(.17,.74,day)*exp(-1.25*max(y,0.))+.06+.16*day;g+=(.5*exp(-3.2*d)+.34*exp(-9.*d))*day;float w=(.55*exp(-2.1*d)+.25*exp(-5.*abs(y)))*S(.0,.5,sun);
 // clouds lit from underneath
 vec2 q=vec2(u.x*1.5+T*.006,y*4.4/(1.+y*1.3));float c1=fb(q*2.2+3.),c2=fb(q*2.2+3.+normalize(sp-u+1e-3)*.14);float cl=S(.46,.72,c1)*S(.02,.2,y);float edge=clamp((c1-c2)*5.+.45,0.,1.);g=mix(g,mix(.12,.36,day)+edge*.66*day,cl*.85);w=mix(w,edge*.8*day,cl*.7);
 float st=step(.9965,h1(floor(u*170.)))*S(.05,.5,y)*(1.-S(.1,.55,sun))*(.5+.5*sin(T*2.+u.x*90.));g+=st*.8;
 float ray=ns(vec2(atan(u.y-sp.y,u.x-sp.x)*8.,T*.12));g+=.16*S(.45,.9,ray)*exp(-1.6*d)*day;if(d<.088&&y>0.){g=1.05;w=.85;}
 float cool=0.;
 if(y<0.){float dp=-y;vec2 r=vec2(u.x-sp.x,dp);float wv=ns(vec2(u.x*(9.+60.*(.12/(dp+.02))*.15),dp*95./(dp*5.+.35)-T*.8));g=mix(.12,.46,day)+.2*(wv-.5);float gl=exp(-abs(r.x)*(9.-6.*dp))*S(.38,.7,wv);g+=gl*1.1*day;w=gl*.95*day+.2*day*wv;cool=(1.-gl)*.75*day+.12;}
 // the hill, the grass, the flowers
 float hl=-.205+.075*sin(u.x*1.7+.7)+.012*sin(u.x*9.)-.05*u.x;for(int i=0;i<3;i++){float f=float(i);float wd=.012*sin(T*1.3+u.x*7.+f*2.);float bl=ns(vec2((u.x+wd*(u.y-hl)*30.)*(58.-f*12.)+f*31.,f*3.))*(.052+.02*f);float top=hl-.05*f+bl;if(u.y<top){float k=S(-.02,.05,u.y-hl+.05*f);g=mix(.05,.12,day)+.30*day*k*S(.35,.95,ns(vec2(u.x*70.+f*9.,f)))*exp(-1.2*abs(u.x-sp.x));cool=.6*day;w=.25*day*k*exp(-2.*abs(u.x-sp.x));
   vec2 fc=vec2(u.x*24.,(u.y-hl+.05*f)*26.);vec2 ci=floor(fc);float rr=h1(ci+f*17.);if(rr>.80&&day>.3){vec2 o=fract(fc)-.5;if(length(o)<.24){g=.55+.45*day;w=rr>.9?.95:.0;cool=0.;}}}}
 if(uA.y>.01){float gy=hl+.008;float x0=-.115;vec2 a=u-vec2(x0,gy);float ad=person(a,.25,1.,1.);float kk=1.-S(.0,.75,uA.z);vec2 b=u-vec2(mix(x0,x0+.098,kk),gy+.002);float kd=person(b,mix(.10,.152,kk),1.55,.95);vec2 h1_=vec2(x0+.026,gy+.186),h2=vec2(x0+.086,gy+.112);float lk=min(cap2(u,h1_,vec2(x0+.050,gy+.112),.0085),cap2(u,vec2(x0+.050,gy+.112),h2,.0075));lk=mix(1.,lk,step(.02,kk)*step(uA.z,.1));
  float sil=min(ad,min(uA.z<.98?kd:1.,uA.z<.1?lk:1.));float m=S(.004,-.002,sil)*uA.y;float rs=min(person(a-vec2(.006,.003),.25,1.,1.),person(b-vec2(.006,.003),mix(.10,.152,kk),1.55,.95));float rim=S(-.001,.002,rs)*S(-.001,.002,lk)*day;g=mix(g,.03+.85*rim,m);w=mix(w,.8*rim,m);cool*=1.-m;if(uA.z>.05){float ch=exp(-620.*dot(a-vec2(0,.155),a-vec2(0,.155)))*S(.2,1.,uA.z)*(.8+.2*sin(T*1.6));g+=ch*1.2;w+=ch*1.2;float ks=S(.004,-.002,kd)*S(0.,.2,uA.z)*S(1.,.6,uA.z);g=mix(g,.95,ks);w=mix(w,1.,ks);}}
 if(uA.w<1.){float o=uA.w;float dw=bx2(u-vec2(0,.02),vec2(.13+.9*o*o,.3+.9*o*o));float in_=S(.004,-.004,dw);g=mix(.015+.35*exp(-9.*max(dw,0.))*S(0.,.1,o),g+(1.-o)*.8,in_);w=mix(.4*exp(-9.*max(dw,0.))*S(0.,.1,o),w,in_);cool*=in_;}
 return vec3(g,cool,w);}
`+FLAT;

/* the last pass: palette, dithering, the dark that gathers at the edges, and the tube */
const POST = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outC;
uniform sampler2D uTex; uniform vec2 uR,uS; uniform float uT,uLoad,uFade,uFlash,uGl,uHold,uCrt; uniform vec3 uP[9];
#define S smoothstep
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float bay(vec2 p){ivec2 q=ivec2(p)&7;int x=q.x^q.y,y=q.y;int v=((x&1)<<5)|((y&1)<<4)|((x&2)<<2)|((y&2)<<1)|((x&4)>>1)|((y&4)>>2);return (float(v)+.5)/64.;}
vec3 ramp(float l,float d){float x=clamp(l,0.,.999)*4.;int i=int(floor(x));if(fract(x)>d)i++;return uP[min(i,4)];}
vec3 look(vec2 px){
 vec2 uv=(px+.5)/uR;vec3 s=texture(uTex,uv).rgb;vec2 c=(uv-.5)*vec2(uR.x/uR.y,1.);float l=s.r;
 float e=length(c*vec2(.82,1.));float a=atan(c.y,c.x);float tn=ns(vec2(a*5.,e*5.-uT*.16))*.6+ns(vec2(a*13.+4.,e*9.-uT*.3))*.4;float reach=mix(1.25,.30,uLoad)-.10*uHold;float dk=S(reach-.05,reach+.24,e+(tn-.5)*.62*(.3+uLoad));l*=1.-dk*.97;s.gb*=1.-dk;
 float bt=S(.60,.93,uv.y);if(uR.x<uR.y)bt=S(.50,.70,uv.y);l*=1.-bt*.94;s.gb*=1.-bt;
 l=pow(max(l-.012,0.),.80)*1.06+uFlash;float d=bay(px);l+=(h1(px+fract(uT)*61.)-.5)*.025;if(uFade<1.){float f=uFade*1.15-.06;if(d>f)return uP[0];l*=.3+.7*uFade;}
 vec3 col=ramp(l,d);float d2=bay(px.yx+vec2(3,5));
 if(s.b*1.35>d2*1.05+.04)col=l*2.>d+.55?uP[6]:l*3.>d+.3?uP[5]:col;
 else if(s.g*1.25>d2*1.05+.06)col=l*2.>d+.55?uP[8]:l*3.2>d+.22?uP[7]:col;
 return col;}
void main(){vec2 v=vec2(vUv.x,1.-vUv.y);vec2 k=v*2.-1.;k*=1.+uCrt*.028*k.yx*k.yx;v=k*.5+.5;if(v.x<0.||v.x>1.||v.y<0.||v.y>1.){outC=vec4(uP[0]*.5,1);return;}
 vec2 px=floor(v*uR);if(uGl>.001){float b=floor(px.y/6.);px.x+=floor((h1(vec2(b,floor(uT*17.)))-.5)*46.*uGl*step(1.-uGl*.8,h1(vec2(b,floor(uT*11.)+3.))));}
 vec3 c;if(uGl>.02)c=vec3(look(px+vec2(1.+floor(3.*uGl),0)).r,look(px).g,look(px-vec2(1.+floor(3.*uGl),0)).b);else c=look(px);
 vec2 f=fract(v*uR);float sl=1.-uCrt*.17*S(.55,1.,f.y)*(1.-.75*dot(c,vec3(.33)));c*=sl;c*=1.-uCrt*.20*dot(k*.72,k*.72);c*=1.+uCrt*.10;c*=1.-.02*uCrt*sin(uT*7.+v.y*5.);outC=vec4(c,1);}`;
const VERT = `#version 300 es
in vec2 aPosition;out vec2 vUv;void main(){vUv=aPosition;gl_Position=vec4(aPosition*2.-1.,0.,1.);}`;

const hex = s => s.trim().split(/\s+/).flatMap(h => [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) / 255));
/* five tones dark to light, then two warm, then two cool */
const PAL = {
  outside: hex('0a0d1a 1c2440 3f4c70 8d97a8 e6e2cf  c9702c ffd98a  274a63 6d9cab'),
  hall: hex('0d0a0c 2b1d20 5c4138 a5825c f0dfb8  8a3b22 f2b35e  2c3b3a 6d8a78'),
  kitchen: hex('0a0f0e 1c302c 48655a 9cad8c f0ecc9  a8492c f5bd6a  1f4648 6fa398'),
  kitchenDay: hex('2a2430 5e4a55 a77f72 e3bd90 fff3d0  e08a4a ffd984  5b7c7c a9c7a4'),
  door: hex('090609 23131a 4e2a2c 8f5a48 e3bd94  c23b1c ff9a3d  2a3550 7f93b5'),
  doorDay: hex('241c2a 584250 a07368 dfb488 fff1d2  dd8347 ffd680  5b7c7c a9c7a4'),
  bedroom: hex('080817 1b1a3c 41396e 8a7da8 e8dcd8  b0622f ffd47d  243c70 7ba0cf'),
  bed: hex('0b0911 241d30 52405a 97798a e8d0c8  a14a3c f0a878  23507a 8fd0e8'),
  mirror: hex('060606 201c1c 54494a a39588 f4eee0  8c3a20 ffbf66  333a3c 88908c'),
  cellar: hex('04090c 0d2229 28474e 73908a eae6d2  a5603a ffd9a0  0f4a55 5cb3ae'),
  release: hex('0a0406 34101a 7c2426 d8733a fff0c4  b8301c ffc850  333a3c 88908c'),
  releaseGold: hex('2b1230 7a2c44 d4604a ffb35c fff8dc  ff8a3c ffe08a  333a3c 88908c'),
  stairs: hex('070608 1d1518 45302c 8a6748 ecd3a2  9c4a22 f6b45c  2a3b46 6d8a90'),
  stairsUp: hex('17121e 46323f 90665a d8aa78 fff0cc  d9803e ffd27a  5b7c7c a9c7a4'),
  preDawn: hex('0c1030 27305e 5a5f8e a896a8 f3dcc4  c0604a ffbf80  1d4668 5f9db0'),
  dawn: hex('251c4a 6f4680 cf7389 f9b98c fff6da  ff8f52 ffe27a  2f6d86 7cc6b4')
};
const scenes = {}; for (const k in src) scenes[k] = HEAD + src[k];
return { scenes, POST, VERT, PAL };
})();
