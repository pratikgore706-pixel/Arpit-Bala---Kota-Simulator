/**
 * Rooms you look into from the street: halls of hostels and institutes, shops behind glass and the shelves of open shops. Nothing
 * is modelled. The shader follows the line of sight into a box with a few smaller boxes in it, so a hall shows a hall from every side.
 * Numbers go on after the windows (see WIN), so one material draws every opening.
 */
export const ROOM = { hostel: 16, institute: 17, cloth: 18, salon: 19, gym: 20, bank: 21, mobile: 22, cafe: 23, medical: 24, store: 25, books: 26, medicine: 27, sweets: 28, rack: 29, jars: 30, phones: 31 } as const;
/** What stands on the back wall of an open shop. */
export const SHELF: Record<string, number> = { kirana: 25, shop: 25, books: 26, xerox: 26, medical: 27, kachori: 28, food: 28, mess: 28, cloth: 29, cafe: 30, mobile: 31 };
/** Shops that have a glass front. The rest stand open behind a rolled-up shutter. */
export const GLASS: Record<string, [number, number]> = { cloth: [18, 0.6], salon: [19, 1], gym: [20, 1], bank: [21, 1], mobile: [22, 0.6], cafe: [23, 0.4], food: [23, 0.2], medical: [24, 0.35], books: [24, 0], xerox: [24, 0], shop: [24, 0.2] };

export const ROOMS = /* glsl */ `
/* a box in the way of the look: keeps the nearest hit and what was hit */
void bx(vec3 o,vec3 i,vec3 a,vec3 b,float k,inout float t,inout vec3 n,inout float m){ vec3 p=(a-o)*i,q=(b-o)*i,l=min(p,q),M=max(p,q); float e=max(l.x,max(l.y,l.z)),f=min(M.x,min(M.y,M.z)); if(e<f&&e>0.&&e<t){ t=e; m=k; n=l.x>l.y&&l.x>l.z?vec3(1.,0.,0.):l.y>l.z?vec3(0.,1.,0.):vec3(0.,0.,1.); } }
/* colours of packets */
vec3 pal(float h){ vec3 c=.5+.5*cos(6.2831*(h+vec3(0.,.36,.62))); return h1(h*37.)<.3?vec3(.70,.67,.58):c*c*.72+.02; }
/* goods on a wall. q: metres along it and up from the floor. 0 groceries 1 books 2 medicine 3 trays 4 clothes 5 jars 6 phones */
vec3 goods(vec2 q,float ty,float s,vec2 v,float px){
  float rh=ty<.5?.37:ty<1.5?.31:ty<2.5?.26:ty<3.5?.44:ty<4.5?1.06:ty<5.5?.42:.40; float r=floor(q.y/rh), y=q.y-r*rh; vec3 bk=ty<1.5?vec3(.30,.21,.13):ty>3.5&&ty<4.5?vec3(.52,.47,.40):vec3(.58,.58,.56), pl=ty<1.5?vec3(.36,.24,.14):ty<2.5?vec3(.72,.74,.74):vec3(.44,.42,.38);
  if(ty>3.5&&ty<4.5){ /* clothes on a rail, folded ones on the board above */
    if(y>rh-.055) return vec3(.42,.43,.44)*(.6+.4*step(.03,abs(y-rh+.03))); float dy=rh-.055-y; float w=.062, c=floor(q.x/w), u=fract(q.x/w); float g=h2(vec2(floor(c/(1.+floor(3.*h1(r+s*7.)))),r*3.+s*19.)); float len=.62+.3*h1(g*9.); vec3 k=pal(fract(g*5.3+s)); k=mix(k,vec3(dot(k,vec3(.33))),.25);
    if(dy>len) return bk*.45; k*=.55+.5*sin(3.14159*u)*(.8+.2*sin(y*9.+g*20.)); if(h1(g*51.)>.6) k*=.75+.4*step(.5,fract(y*14.)); return mix(k,vec3(.26,.21,.19),smoothstep(.4*w,1.6*w,px))*(.6+.4*smoothstep(0.,.12,dy)); }
  if(y<.026) return pl*1.15; float w=ty<.5?mix(.07,.165,h1(r*3.1+s*9.)):ty<1.5?mix(.026,.042,h1(r+s*5.)):ty<2.5?.082:ty<3.5?.36:ty<5.5?.13:.15; float x=q.x/w+r*.37, c=floor(x), u=fract(x), run=floor(c/(1.+floor((ty<1.5&&ty>.5?6.:3.)*h1(r*5.+s*3.+.3)))); float g=h2(vec2(run+floor(s*97.),r*7.+floor(s*53.)));
  float top=(rh-.05)*(ty<.5?mix(.5,.95,g):ty<1.5?mix(.68,.92,h2(vec2(c,r))):ty<2.5?mix(.6,.9,g):ty<3.5?.36:mix(.62,.8,g)), ly=(y-.026)/top; float dk=.42+.58*smoothstep(.0,.11,rh-y);
  if(ly>1.||g<.07||(ty>.5&&ty<1.5?false:abs(u-.5)>.465)) { vec2 b=q+v*.27; float yb=fract(b.y/rh)*rh; return bk*(.34+.25*smoothstep(0.,.16,rh-yb)); }
  vec3 k=pal(fract(g*7.13+s*3.)); float rd=.72+.33*sin(3.14159*u);
  if(ty<.5){ if(ly>.3&&ly<.72&&abs(u-.5)<.38) k=mix(vec3(.72,.69,.6),k.gbr,.35+.3*step(.5,fract(ly*9.))); if(ly>.88) k=k.brg*.8; }
  else if(ty<1.5){ k=h1(g*23.)<.35?vec3(.62,.58,.48):k*.8; if(abs(ly-.72)<.05||abs(ly-.2)<.02) k=mix(k,vec3(.75,.62,.3),.7); rd=.7+.35*sin(3.14159*clamp(u,.05,.95)); }
  else if(ty<2.5){ k=mix(vec3(.74,.75,.74),k,step(.52,ly)*step(ly,.86)); if(ly<.3) k=mix(k,vec3(.5,.6,.68),.5); rd=.85+.15*sin(3.14159*u); }
  else if(ty<3.5){ /* steel trays with sweets and snacks piled up */ float hp=.55+.45*sin(3.14159*u); if(ly>hp) return bk*.4; k=h1(g*3.)<.4?vec3(.62,.36,.10):h1(g*3.)<.7?vec3(.72,.55,.26):vec3(.68,.64,.5); if(ly<.28) k=vec3(.55,.56,.57); else k*=.7+.5*h2(floor(vec2(q.x*38.,y*38.))); rd=1.; }
  else if(ty<5.5){ k=mix(vec3(.60,.60,.56),k*.8,.5); if(ly>.82) k=vec3(.42,.06,.05); if(ly>.25&&ly<.6) k=mix(k,vec3(.7),.6); }
  else { k=h1(g*11.)<.5?vec3(.7):vec3(.04); if(abs(u-.5)<.3&&ly>.2&&ly<.85) k=pal(fract(g*3.7)); rd=.95; }
  k*=rd*dk; vec3 avg=ty<1.5&&ty>.5?vec3(.27,.20,.15):ty<2.5&&ty>1.5?vec3(.48,.49,.48):vec3(.33,.28,.21); return mix(k,avg,smoothstep(.3*w,1.3*w,px));
}
#ifndef LITE
/* The inside of a hall or a shop: c colour, e own light, h where, n which way it faces, gl how much the floor mirrors, px size of a pixel there. Goods on a shelf are only ordered: G has the place on the shelf, their kind
   (none below 0) and a seed, P the slant of the look, how bright they are and how much of the glass in front of them is seen. The Windows compiler copies every call of a function into the shader, so what is long is called once. */
void room(vec3 o,vec3 d,vec2 S,float K,float sd,vec3 ac,inout float px,out vec3 c,out vec3 e,out vec3 h,out vec3 n,out float gl,out vec4 G,out vec4 P){
  float W=S.x,a=h1(sd*3.3+1.),b=h1(sd*5.7+2.),g=h1(sd*9.1+3.),sg=a<.5?-1.:1.; vec3 lo=vec3(-.04,0.,0.),hi=vec3(W+.04,2.75,3.6+b*1.6);
  if(K<16.5){ lo.x=sg<0.?-2.2:-.28; hi=vec3(sg<0.?W+.28:W+2.2,2.95,7.4); } else if(K<17.5){ lo.x=-2.6; hi=vec3(W+2.6,3.3,7.2); }
  vec3 i=1./mix(d,vec3(1e-4),lessThan(abs(d),vec3(1e-4))), w=max((lo-o)*i,(hi-o)*i); float t=min(w.x,min(w.y,w.z)); n=t==w.z?vec3(0.,0.,1.):t==w.x?vec3(1.,0.,0.):vec3(0.,1.,0.); float m=0.; e=vec3(0.); gl=0.; vec3 nn=n; float tt=t;
  float nx=sg<0.?hi.x:lo.x; /* the wall right next to the door */
  /* the furniture, box by box from A to B. How many there are is only known at run time, so that this stays a loop */
  int boxes=K<16.5?4:K<17.5?6:K<18.5?3:K<19.5?6:K<20.5?9:K<21.5?1:K<22.5?2:K<23.5?7:1;
  for(int j=0;j<boxes;j++){
    vec3 A,B; float k,r=float(j),s=0.,f=sg<0.?0.:1.;
    if(K<16.5){ /* desk, its top, shoe rack, water cooler */ A=r<1.5?vec3(mix(-1.05,W+.4,f),0.,1.5):vec3(sg<0.?nx-.3:nx,0.,r<2.5?.75:3.3); if(r>.5&&r<1.5) A+=vec3(-.05,1.06,-.05); B=A+(r<.5?vec3(.65,1.06,2.2):r<1.5?vec3(.75,.05,2.3):r<2.5?vec3(.3,1.,1.35):vec3(.34,1.28,.36)); k=r+1.; }
    else if(K<17.5){ /* reception, two benches */ if(r<1.5){ vec3 q=r<.5?vec3(1.5,0.,4.7):vec3(1.56,1.08,4.62); A=vec3(W*.5-q.x,q.yz); B=vec3(W*.5+q.x,r<.5?vec2(1.08,5.4):vec2(1.13,5.45)); k=r+1.; } else { bool l=r<3.5, u=mod(r,2.)>.5; A=vec3(l?lo.x+.05:hi.x-(u?.25:.8),u?.44:0.,1.4); B=A+(u?vec3(.2,.41,2.):vec3(.75,.44,2.)); k=6.; } }
    else if(K<18.5){ /* table with folded clothes, counter */ if(r<1.5){ vec3 q=r<.5?vec3(.42,.72,1.5):vec3(.3,.77,1.6); A=vec3(W*.5-q.x,q.yz); B=vec3(W*.5+q.x,r<.5?vec2(.77,2.5):vec2(.92,2.4)); k=r<.5?2.:7.; } else { A=vec3(sg<0.?.35:W-1.3,0.,hi.z-1.1); B=A+vec3(.95,1.02,.4); k=1.; } }
    else if(K<19.5){ /* two chairs: seat, back, post */ if(r>2.5){ r-=3.; s=1.; } A=vec3(sg<0.?.42:W-1.,.42,1.1+s*1.25); k=r<1.5?8.:4.; B=A+(r<.5?vec3(.58,.16,.55):r<1.5?vec3(sg<0.?.58:.12,.78,.55):vec3(.34,0.,.32)); A+=r<.5?vec3(0.):r<1.5?vec3(sg<0.?.46:0.,.1,0.):vec3(.24,-.42,.22); }
    else if(K<20.5){ /* two treadmills, dumb-bells */ if(r>7.5){ A=vec3(.1,.35,hi.z-.5); B=vec3(W-.1,.95,hi.z-.1); k=9.; } else { if(r>3.5){ r-=4.; s=1.; } A=vec3(.3+s*(W-1.2),0.,1.2+s*.9); k=r<.5||r>2.5?8.:4.; B=A+(r<.5?vec3(.6,.18,1.5):r<1.5?vec3(.05,1.35,1.42):r<2.5?vec3(.6,1.35,1.42):vec3(.64,1.4,1.45)); A+=r<.5?vec3(0.):r<1.5?vec3(0.,.18,1.35):r<2.5?vec3(.55,.18,1.35):vec3(-.04,1.2,1.1); } }
    else if(K<21.5){ A=vec3(sg<0.?.3:W-1.1,0.,1.7); B=A+vec3(.8,1.62,.8); k=10.; }
    else if(K<22.5){ A=vec3(r<.5?lo.x:W-.55,0.,.7); B=vec3(r<.5?.55:hi.x,.95,hi.z-.4); k=11.; }
    else if(K<23.5){ /* two tables: top, post, stool; the counter */ if(r>5.5){ A=vec3(lo.x,0.,hi.z-1.2); B=vec3(W-.8,1.05,hi.z-.65); k=1.; } else { if(r>2.5){ r-=3.; s=1.; } A=vec3(sg*(s-.5)>0.?.3:W-1.,0.,.7+s*.95); k=r<.5?12.:r<1.5?4.:8.; B=A+(r<.5?vec3(.7,.75,.7):r<1.5?vec3(.38,.7,.38):vec3(.1,.45,.55)); A+=r<.5?vec3(0.,.7,0.):r<1.5?vec3(.32,0.,.32):vec3(-.2,.4,.15); } }
    else { A=vec3(lo.x,0.,.9); B=vec3(W-.75,1.,1.4); k=11.; }
    bx(o,i,A,B,k,tt,nn,m);
  }
  if(K<16.5){ /* stairs going up behind the desk */
    float q=(o.y-(o.z-5.)*.66)/(d.z*.66-d.y); vec3 k=o+d*q; if(q>0.&&q<tt&&k.z>5.&&k.y<3.&&(sg<0.?k.x<-.1:k.x>W+.1)){ tt=q; m=5.; float f=fract(k.z/.27); nn=f<.5?vec3(0.,0.,1.):vec3(0.,1.,0.); }
  }
  t=tt; n=nn; h=o+d*t; vec3 dv=d/max(abs(dot(d,n)),.05); float ap=px*(1.+t*1.2); px=ap; c=vec3(0.);
  vec2 q=n.x>.5?vec2(h.z,h.y):n.z>.5?h.xy:h.xz; vec3 cream=b<.3?vec3(.72,.67,.55):b<.6?vec3(.70,.71,.68):b<.8?vec3(.62,.68,.62):vec3(.72,.62,.55), dado=mix(ac,vec3(dot(ac,vec3(.33))),.25)*.8+.03; G=vec4(q,-1.,sd); P=vec4(dv.zy,1.,0.);
  if(m<.5){
    if(n.y>.5){
      if(d.y<0.){ vec2 f=h.xz/.6; vec2 j=abs(fract(f)-.5); c=(K>19.5&&K<20.5?vec3(.05):K>22.5&&K<23.5?vec3(.27,.17,.09):g<.5?vec3(.66,.62,.55):vec3(.52,.50,.47))*(.92+.12*h2(floor(f)))*(1.-.35*step(.488,max(j.x,j.y))*smoothstep(.05,.01,ap)); gl=K>19.5&&K<20.5?.05:.4; if(K>22.5&&K<23.5) gl=.15; if(h.z<1.1&&h.z>.25&&h.x>W*.5-.5&&h.x<W*.5+.5) { c=ac*.35+.02; gl=0.; } }
      else { c=vec3(.80,.80,.78); vec2 f=vec2((h.x-W*.5)/1.9+.5,h.z/2.1), u=abs(fract(f)-.5)*vec2(1.9,2.1); float p=step(u.x,.3)*step(u.y,.3); if(K>22.5&&K<23.5) p=step(length(u),.13); e=vec3(1.,.98,.93)*p*2.6; c*=1.-.25*step(abs(max(u.x,u.y)-.32),.02); if(K>19.5&&K<20.5) c=vec3(.08); }
    } else if(K<17.5){
      /* walls of a hall: glossy paint up to the chest, a dark line, cream above */
      c=h.y<1.25?dado:h.y<1.29?vec3(.04):cream; bool near=n.x>.5&&abs(h.x-nx)<.05, desk=n.x>.5&&!near; if(K>16.5) c=n.z>.5?mix(vec3(.30,.18,.10),vec3(.38,.24,.14),step(.5,fract(h.x*2.2))):cream;
      if(K<16.5&&h.y<.1) c=vec3(.2,.12,.08);
      if(near&&K<16.5){ vec2 z=vec2(h.z-2.7,h.y-1.62); if(abs(z.x)<.52&&abs(z.y)<.36){ c=vec3(.33,.20,.10); if(abs(z.x)<.48&&abs(z.y)<.32){ c=vec3(.10,.22,.14); vec2 k=z*vec2(5.2,4.6)+.5; vec2 f=fract(k); float r=h2(floor(k)+3.); if(r>.25&&abs(f.x-.5)<.33+.1*r&&abs(f.y-.5)<.42) c=(r>.8?vec3(.75,.55,.1):r>.65?vec3(.55,.7,.75):vec3(.75))*(1.-.45*step(.5,fract(f.y*7.))*step(abs(f.x-.5),.27)); } } if(h.z>4.4&&h.z<5.3&&h.y<2.1) c=vec3(.20,.10,.05)*(.8+.3*step(.06,abs(h.z-4.85))); if(h.z>6.1&&h.z<6.95&&h.y<2.1) c=vec3(.20,.10,.05); }
      if(desk&&K<16.5){ vec2 z=vec2(h.z-2.6,h.y-1.85); if(abs(z.x)<.24&&abs(z.y)<.31){ c=vec3(.5,.36,.08); if(abs(z.x)<.2&&abs(z.y)<.27) c=mix(vec3(.55,.28,.06),vec3(.08,.16,.42),smoothstep(.02,.16,length(z*vec2(1.3,1.)))); } float r=length(z*vec2(1.,.85)-vec2(0.,.05)); if(z.y<.2&&abs(r-.33)<.035) c=vec3(.85,.35,.02); vec2 k=vec2(h.z-1.75,h.y-1.6); if(abs(k.x)<.32&&abs(k.y)<.24){ c=vec3(.24,.14,.07); vec2 f=abs(fract(k*vec2(12.5,8.))-.5); if(f.x<.1&&f.y<.3) c=vec3(.7,.6,.3); } }
      if(n.z>.5&&K<16.5){ float z=h.x-(sg<0.?W*.45:W*.55); c=h.y<1.25?dado*.9:cream; if(abs(z)<.52&&h.y<2.15){ c=vec3(.05,.045,.04); } }
      if(K>16.5&&n.z>.5){ vec2 z=vec2(h.x-W*.5,h.y-2.05); if(abs(z.x)<1.35&&abs(z.y)<.36){ c=ac*.9+.04; e=(ac+.08)*.55; if(abs(z.y)<.1+.06*sin(z.x*9.)&&abs(z.x)<1.05&&fract(z.x*3.2)>.22) e=vec3(1.4); } }
      if(K>16.5&&n.x>.5){ /* the wall of last year's toppers */ vec2 z=vec2(h.z-3.4,h.y-1.75); if(abs(z.x)<2.3&&abs(z.y)<.72){ c=mix(ac,vec3(.8,.62,.1),.35)*.8; vec2 k=z*vec2(2.1,1.5)+vec2(0.,.5),f=fract(k)-.5; if(abs(f.x)<.38&&abs(f.y)<.42){ c=vec3(.66,.70,.76); float R=h2(floor(k)); if(length((f-vec2(0.,.1))*vec2(1.,1.3))<.17) c=vec3(.35,.2,.12); else if(length((f-vec2(0.,.17))*vec2(1.,1.2))<.2) c=vec3(.02); else if(f.y<-.06&&length((f-vec2(0.,-.3))*vec2(.9,1.))<.27) c=R<.5?vec3(.7):vec3(.1,.2,.5); if(f.y<-.28) c=vec3(.75,.1,.08); } } }
    } else if(K<18.5){ c=cream; if(h.y<2.12){ G.z=n.x>.5||h.y>1.06?4.:0.; if(n.z>.5&&h.y>1.06) G.y=h.y-1.06; } }
    else if(K<19.5){ c=vec3(.70,.70,.68); if(n.x>.5&&(sg<0.?h.x<.5:h.x>.5)&&abs(fract((h.z-.75)/1.25)-.5)<.36&&h.z>.75&&h.z<3.25&&h.y>.95&&h.y<2.05){ c=vec3(.36,.42,.45); e=vec3(.10); float f=abs(fract((h.z-.75)/1.25)-.5); if(f>.335||h.y>2.01||h.y<.99) e=vec3(1.5,1.45,1.3); } else if(n.x>.5&&h.y<.93&&h.y>.78) c=vec3(.03); else if(n.z>.5){ c=ac*.8+.05; vec2 z=vec2(h.x-W*.5,h.y-1.6); if(abs(z.x)<W*.3&&abs(z.y)<.42){ c=vec3(.10,.08,.08); if(length(z*vec2(1.2,1.)-vec2(.0,-.02))<.22) c=vec3(.45,.27,.18); } } else if(h.y>1.3&&h.y<2.) G.yz=vec2(h.y-1.3,2.); }
    else if(K<20.5){ c=n.z>.5&&h.y>.5&&h.y<2.2?vec3(.16,.18,.2):h.y>1.1&&h.y<1.32?ac+.05:vec3(.10,.10,.11); if(n.x>.5&&h.y>1.45&&h.y<2.35&&abs(h.z-2.1)<.7) c=mix(vec3(.02),ac+.1,step(.5,fract((h.z+h.y)*2.4))); }
    else if(K<21.5){ c=h.y>.95&&h.y<1.12?ac:vec3(.76,.77,.77); vec2 z=vec2(q.x-(n.z>.5?W*.5:2.3),h.y-1.75); if(abs(z.x)<.46&&abs(z.y)<.34){ c=ac*.8+.05; if(z.y<.05&&abs(z.x)<.38&&fract(z.y*14.)>.45) c=vec3(.75); e=c*.35; } }
    else if(K<22.5){ c=vec3(.72); if(n.z<.5) G.z=6.; vec2 z=vec2(h.x-W*.5,h.y-1.55); if(n.z>.5){ vec2 k=vec2(z.x/.8,z.y); float f=abs(fract(k.x)-.5); if(f<.42&&abs(z.y)<.62){ float R=h1(floor(k.x)+sd*9.); c=pal(fract(R*3.+.1)); e=c*.55+vec3(.1)*step(abs(z.y),.36)*step(f,.18); if(f<.16&&abs(z.y)<.34) e=mix(pal(fract(R*5.)),vec3(.7),z.y+.4)*.9; } } }
    else if(K<23.5){ vec2 f=vec2(q.x*4.3+.5*step(.5,fract(h.y*6.5)),h.y*13.),j=abs(fract(f)-.5); c=n.x>.5&&sg*(h.x-W*.5)>0.?vec3(.34,.15,.09)*(.75+.4*h2(floor(f)))*(1.-.4*step(.44,max(j.x*.6+.16,j.y))*smoothstep(.02,.004,ap)):h.y<1.1?vec3(.06,.12,.10):vec3(.10,.16,.13); if(n.z>.5&&h.y>1.05&&h.y<1.75){ G.yz=vec2(h.y-1.05,5.); P.xy=dv.xy; } vec2 z=vec2(h.x-W*.5,h.y-2.12); if(n.z>.5&&abs(z.x)<W*.36&&abs(z.y)<.26){ c=vec3(.02); if(abs(z.x)<W*.33&&abs(z.y)<.22&&fract(z.y*13.)>.5&&h2(floor(vec2(z.x*26.,z.y*13.)))>.35) e=vec3(.9,.8,.6); } }
    else { c=vec3(.74); if(h.y<2.2){ G.z=2.; if(n.z>.5) P.xy=dv.xy; } }
  } else if(m<1.5){ c=K<17.5?(n.y>.5?vec3(.2):fract(q.x*(K<16.5?1.4:.9))<.03?vec3(.05):ac*.85+.04):vec3(.30,.19,.11)*(.8+.3*step(.04,fract(q.x*1.7))); if(K>16.5&&K<17.5&&h.y<.16) e=(ac+.2)*1.1; }
  else if(m<2.5) c=vec3(.10,.095,.09); 
  else if(m<3.5){ /* shoes on a rack */ float r=.25,y=fract(h.y/r)*r; vec2 z=vec2(h.z/.15,floor(h.y/r)); float R=h2(floor(z)); c=vec3(.16,.09,.05); if(n.x>.5&&y>.03){ c*=.35; if(R>.2&&abs(fract(z.x)-.5)<.4&&y<.13+.03*sin(z.x*6.28)) c=R<.45?vec3(.03):R<.6?vec3(.7):R<.75?vec3(.10,.16,.4):R<.87?vec3(.45,.08,.06):vec3(.35,.2,.1); } }
  else if(m<4.5) c=vec3(.52,.53,.54)*(.75+.35*step(.02,abs(fract(h.y*1.3)-.5)));
  else if(m<5.5){ float f=fract(h.z/.27); c=n.y>.5?vec3(.52,.50,.47):vec3(.20,.18,.16); if(abs(h.x-(sg<0.?-.16:W+.16))<.05) c=vec3(.02); }
  else if(m<6.5) c=ac*.35+vec3(.03,.028,.026); else if(m<7.5){ vec2 f=vec2(h.x*5.5,h.z*3.7); c=n.y>.5?pal(h2(floor(f)+sd*9.))*(1.-.4*step(.44,max(abs(fract(f.x)-.5),abs(fract(f.y)-.5)))):pal(h1(floor(h.y*28.)+floor(q.x*5.)*7.+sd))*.8; }
  else if(m<8.5) c=vec3(.035,.032,.032); else if(m<9.5){ float f=fract(h.x*5.),y=fract(h.y*3.4); c=y<.3?vec3(.4):length(vec2((f-.5)*.2,(y-.6)*.29))<.075?vec3(.02,.02,.022):vec3(.12); }
  else if(m<10.5){ c=mix(ac,vec3(.7),step(.75,h.y)*step(h.y,1.45)*.0)+.04; if(n.z>.5){ vec2 z=vec2(h.x-(sg<0.?.7:W-.7),h.y-1.18); if(abs(z.x)<.2&&abs(z.y)<.15) e=vec3(.25,.55,.95); else if(abs(z.x)<.3&&z.y<-.2&&z.y>-.42) c=vec3(.45); else if(z.y>.24) c=vec3(.75); } }
  else if(m<11.5){ c=vec3(.55); if(h.y>.92) c=vec3(.6); else if(n.y>.5) c=vec3(.47,.52,.53); else if(h.y>.35){ G=vec4(q.x,(h.y-.35)*1.2,K<22.5?6.:2.,sd+.3); P=vec4(0.,0.,.85,1.); } if(n.y<.5&&h.y>.88) e=vec3(.5,.55,.6); }
  else c=vec3(.42,.27,.15);
  /* light: panels on the ceiling, daylight from the street, shadow in the corners */
}
vec3 roomLit(vec3 c,vec3 e,vec3 h,vec3 n,vec2 S,float K,float day,vec3 L){
  float z=h.z, da=(K<17.5?.42:.50)/(1.+z*z*(K<17.5?.20:.28))*(n.y>.5?1.15:1.)*mix(1.,.55,smoothstep(1.6,3.,h.y)); vec3 dl=(skH*.85+skS*.30)*da*(.6+.4*max(0.,L.z)); bool warm=K>22.5&&K<23.5; vec3 lc=warm?vec3(1.,.70,.40):vec3(1.,.97,.90);
  float p=n.y>.5&&h.y>2.5?.45:n.y>.5?1.:.55+.35*smoothstep(0.,2.4,h.y); float pool=.75+.35*cos((h.z/2.1-.5)*6.2831); float ao=mix(.55,1.,smoothstep(0.,.35,h.y))*mix(.75,1.,smoothstep(0.,.5,abs(2.9-h.y)));
  float lp=p*pool*ao*(K>19.5&&K<20.5?1.1:1.)*(warm?.55:.8); return c*(dl*day*ao+lc*lp*mix(.32,K<17.5?1.15:1.5,uNight))+e*mix(.55,.9,uNight);
}
#endif
`;

/** The branch of the window shader for these rooms. Uses its S, p, d, N, T, V, L, px, tint, sd. */
export const ROOM_MAIN = /* glsl */ `
  float K=floor(vWin.w+.5);
  bool rack=K>24.5; vec3 em=vec3(0.);
  #define RACK (c*tint*((skH*.8+skS*.25)*.17*day+vec3(1.,.90,.74)*mix(.30,1.15,uNight))*mix(.62,1.,smoothstep(0.,1.4,p.y))*(1.-.25*smoothstep(H-.5,H,p.y)))
  #ifndef LITE
    /* shelves of an open shop, or a room; its second round is the picture in the shiny floor */
    vec3 o=vec3(p,0.),d1=d; float F=1.,ps=px; int rounds=rack?1:2;
    for(int k=0;k<rounds;k++){
      vec3 c=vec3(0.),e=vec3(0.),h=vec3(0.),n=vec3(0.,0.,1.); float gl=0.,ap=ps; vec4 G=vec4(p,K-25.,h1(sd*7.7)),P=vec4(d.xy/d.z,1.,0.);
      if(!rack) room(o,d1,S,K,sd,tint,ap,c,e,h,n,gl,G,P);
      if(G.z>-.5) c=goods(G.xy,G.z,G.w,P.xy,ap)*P.z+vec3(.05,.06,.06)*P.w;
      if(rack) em=RACK; else { c=roomLit(c,e,h,n,S,K,day,L); em=k<1?c:mix(em,c,F); if(gl<=0.) break; F=gl*(.12+.88*pow(1.-clamp(-d.y/length(d),0.,1.),4.)); o=h+vec3(0.,.002,0.); d1.y=-d.y; ps=px*3.; }
    }
    diffuseColor.rgb=vec3(0.); wRough=.9; wEmit=em;
    if(K>16.5&&!rack){ /* aluminium frame, glass and a door with a steel handle */
      float a=h1(sd*4.7+5.), dw=K<17.5?W:min(1.02,W*.5), dx=K<17.5?0.:a<.33?0.:a<.66?W-dw:(W-dw)*.5, x=p.x-dx; bool dr=x>0.&&x<dw; float edge=min(min(p.x,W-p.x),min(p.y+.02,H-p.y)); float fr=1.-smoothstep(.045-px*.5,.045+px*.5,edge); fr=max(fr,ln(p.y-2.12,.026,px)); fr=max(fr,max(ln(x,.026,px),ln(x-dw,.026,px))*step(p.y,2.12)); if(dr&&p.y<2.12){ fr=max(fr,1.-smoothstep(.09,.09+px,p.y)); if(K<17.5) fr=max(fr,ln(x-dw*.5,.02,px)); } else if(p.y<2.12){ float rest=dx>0.&&p.x<dx?dx:W-dx-dw, y=p.x<dx?p.x:p.x-dx-dw; if(rest>1.5) fr=max(fr,ln(y-rest*.5,.02,px)); }
      vec3 fc=a<.5?vec3(.52,.53,.54):vec3(.05,.05,.055); float pid=h1(sd*7.1+(dr?1.:p.x<dx?2.:3.)+(p.y>2.12?5.:0.)); vec3 wob=T*((pid-.5)*.03+.003*sin(p.y*4.+pid*20.))+vec3(0.,(h1(pid*5.)-.5)*.02,0.); vec3 GN=normalize(N+wob), r=reflect(V,GN); float cs=clamp(dot(-V,GN),0.,1.), Fr=.06+.94*pow(1.-cs,5.), of=1.;
      vec3 out_=em*vec3(.88,.93,.91)*(1.-Fr); vec3 dif=vec3(.55,.52,.46)*.02;
      if(p.y>2.12&&K>17.5){ of=.25; dif=mix(dif,tint*.75+.02,.8); }
      /* frosted band and dots on the glass, steel handles */
      if(p.y<2.12&&abs(p.y-1.0)<.05&&fract(p.x*8.)>.35){ dif=mix(dif,vec3(.62),.6); of*=.45; }
      if(!dr&&K>17.5&&p.y>.09&&p.y<.62){ dif=mix(dif,tint*.7+.03,.75); of*=.25; }
      float hx=K<17.5?min(abs(x-dw*.5+.12),abs(x-dw*.5-.12)):abs(x-(a<.33?dw-.13:.13)), hd=dr?ln(hx,.014,px)*step(.78,p.y)*step(p.y,1.42):0.;
      diffuseColor.rgb=mix(mix(dif,fc,fr),vec3(.6,.61,.62),hd); of*=(1.-fr)*(1.-hd); wEmit=out_*of; mr=r; mw=vec3(Fr*of); wGlass=(1.-fr)*uGloss; wRough=mix(.4,.08,wGlass);
    }
  #else
  /* the short version for slow computers: the empty room, goods on its walls and one desk */
  bool hall=K<17.5; vec3 lo=vec3(hall?-2.2:0.,0.,0.),hi=vec3(hall?W+2.2:W,hall?2.95:2.75,hall?6.8:3.8),o=vec3(p,0.),i=1./mix(d,vec3(1e-4),lessThan(abs(d),vec3(1e-4))),w=max((lo-o)*i,(hi-o)*i); float t=min(w.x,min(w.y,w.z)); vec3 n=t==w.y?vec3(0.,1.,0.):t==w.x?vec3(1.,0.,0.):vec3(0.,0.,1.),c=vec3(0.),e=vec3(0.); float m=0.; vec4 G=vec4(p,K-25.,h1(sd*7.7)),P=vec4(d.xy/d.z,px,0.);
  if(!rack){
  bx(o,i,vec3(hall?W*.5-.2:.2,0.,hi.z-1.5),vec3(hall?W+1.6:W*.62,1.06,hi.z-.85),1.,t,n,m); vec3 h=o+d*t; vec2 q=n.x>.5?h.zy:h.xy; float g=h1(sd*9.1+3.); vec3 cream=g<.5?vec3(.72,.67,.55):vec3(.68,.70,.66); G=vec4(q,-1.,sd);
  if(m>.5) c=n.y>.5?vec3(.14,.12,.11):tint*.7+.05;
  else if(n.y>.5){ if(d.y<0.){ vec2 f=abs(fract(h.xz/.6)-.5); c=(g<.5?vec3(.62,.58,.51):vec3(.50,.48,.45))*(1.-.3*step(.485,max(f.x,f.y))*step(px,.02)); } else { vec2 f=abs(fract(vec2((h.x-W*.5)/1.9+.5,h.z/2.1))-.5); c=vec3(.78); e=vec3(2.5,2.45,2.3)*step(f.x,.16)*step(f.y,.14); } }
  else if(hall){ c=h.y<1.25?mix(tint,vec3(dot(tint,vec3(.33))),.25)*.8+.03:h.y<1.29?vec3(.04):cream; if(n.z>.5&&abs(h.x-W*.5)<1.1&&abs(h.y-2.05)<.32) c=tint*.5+.25; }
  else if(K<18.5||K>21.5){ c=cream; if(h.y<2.2){ G.z=K<18.5?4.:K<22.5?6.:K<23.5?5.:2.; P.xyz=vec3(n.x>.5?d.zy/max(abs(d.x),.05):d.xy/d.z,px*2.); } }
  else { c=K>19.5&&K<20.5?vec3(.12):cream; if(abs(h.y-1.7)<.4&&abs(q.x-(n.x>.5?hi.z:W)*.5)<.9) c=tint*.8+.05; }
  P.w=n.y>.5?1.:.6+.3*smoothstep(0.,2.4,h.y); o=h;
  }
  if(G.z>-.5) c=goods(G.xy,G.z,G.w,P.xy,P.z);
  em=rack?RACK:c*((skH*.8+skS*.25)*(.5/(1.+o.z*o.z*.22))*day+vec3(1.,.95,.86)*P.w*mix(.30,1.2,uNight))+e*mix(.55,.9,uNight);
  diffuseColor.rgb=vec3(0.); wRough=.9; wEmit=em;
  if(K>16.5&&!rack){ float edge=min(min(p.x,W-p.x),min(p.y+.02,H-p.y)),fr=max(1.-smoothstep(.045-px*.5,.045+px*.5,edge),ln(p.y-2.12,.026,px)); fr=max(fr,ln(p.x-W*.5,.026,px)); mr=reflect(V,N); float Fr=.06+.94*pow(1.-clamp(-dot(V,N),0.,1.),5.); wEmit=em*vec3(.88,.93,.91)*(1.-Fr)*(1.-fr); mw=vec3(Fr*(1.-fr)); wGlass=(1.-fr)*uGloss; wRough=mix(.4,.08,wGlass); diffuseColor.rgb=vec3(.4)*fr; }
  #endif
`;
