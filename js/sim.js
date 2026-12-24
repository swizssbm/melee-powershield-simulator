// builds on engine.js: character model, shield pose, world matrices
(function(G){'use strict'; const {f,b64,dv,parseAnim,descPose,applyAnim,Pose,blendJoint,sin,cos}=G.PSE;
const mk=()=>new Float32Array(12);
function concat(a,b,o){ for(let i=0;i<3;i++){ const x=a[4*i],y=a[4*i+1],z=a[4*i+2],w=a[4*i+3]; for(let j=0;j<4;j++){ let v=f(x*b[j]); v=f(y*b[4+j]+v); v=f(z*b[8+j]+v); if(j===3) v=f(w+v); T_[4*i+j]=v } } o.set(T_); return o } const T_=mk();
function srtMtx(P,j,ps,o){ const s=P.s,x=s[3*j],y=s[3*j+1],z=s[3*j+2],r=P.r,i=4*j;
  if(P.q[j]){ // quaternion joint: S, parent-scale correction, R, T
    const qx=r[i],qy=r[i+1],qz=r[i+2],qw=r[i+3]; const n=f(2/f(f(f(qx*qx)+f(qy*qy))+f(f(qz*qz)+f(qw*qw))));
    const R=[1-n*(qy*qy+qz*qz),n*(qx*qy-qw*qz),n*(qx*qz+qw*qy), n*(qx*qy+qw*qz),1-n*(qx*qx+qz*qz),n*(qy*qz-qw*qx), n*(qx*qz-qw*qy),n*(qy*qz+qw*qx),1-n*(qx*qx+qy*qy)];
    const S=[x,y,z]; for(let a=0;a<3;a++) for(let c=0;c<3;c++) o[4*a+c]=f(f(R[3*a+c])*S[c]*(ps?ps[c]:1)/(ps?ps[a]:1));
  } else {
    const sx=sin(r[i]),cx=cos(r[i]),sy=sin(r[i+1]),cy=cos(r[i+1]),sz=sin(r[i+2]),cz=cos(r[i+2]);
    let a0=x,a1=x,a2=x,b0=y,b1=y,b2=y,c0=z,c1=z,c2=z;
    if(ps){ const ix=f(1/ps[0]),iy=f(1/ps[1]),iz=f(1/ps[2]); b0=f(b0*f(ps[1]*ix)); c0=f(c0*f(ps[2]*ix)); a1=f(a1*f(ps[0]*iy)); c1=f(c1*f(ps[2]*iy)); a2=f(a2*f(ps[0]*iz)); b2=f(b2*f(ps[1]*iz)) }
    o[0]=f(cz*f(a0*cy)); o[4]=f(sz*f(a1*cy)); o[8]=f(-a2*sy);
    const sxsy=f(sx*sy),cxsz=f(cx*sz),cxcz=f(cx*cz),cxsy=f(cx*sy),sxsz=f(sx*sz),sxcz=f(sx*cz);
    o[1]=f(b0*f(cz*sxsy-cxsz)); o[5]=f(b1*f(sz*sxsy+cxcz)); o[9]=f(cy*f(b2*sx)); o[2]=f(c0*f(cz*cxsy+sxsz)); o[6]=f(c1*f(sz*cxsy-sxcz)); o[10]=f(cy*f(c2*cx));
  } o[3]=P.t[3*j]; o[7]=P.t[3*j+1]; o[11]=P.t[3*j+2]; return o }
class Char{ constructor(C,PCD){ this.C=C; this.np=C.np; this.name=C.slug; const D=this.D=dv(b64(C.fp)); this.F=o=>D.getFloat32(o); const p=this.pcd=o=>PCD.getFloat32(o);
    const skip=this.skip=new Set(C.skip); const mp=n=>{ const m=[]; for(let i=0,j=0;i<n;i++,j++){ while(skip.has(j)) j++; m.push(j) } return m }; this.def=descPose(b64(C.def),C.np,C.ndef<C.np?mp(C.ndef):null); this.tn=C.pf.findIndex((v,i)=>i>0&&(v&0x18)===0x18); const map=[]; for(let i=0,j=0;i<C.ngd;i++,j++){ while(skip.has(j)) j++; map.push(j) } this.gmap=map; this.guard=C.ngd?descPose(b64(C.gd),C.np,map):null;
    this.A={}; this.C.anims&&Object.keys(C.anims).forEach(k=>{ this.A[k]=parseAnim(b64(C.anims[k].d),C.np,skip) }); this.sb=parseInt(C.x8.slice(34,36),16); this.b10=parseInt(C.x8.slice(32,34),16);
    this.N=this.F(0x2E8); this.shSize=this.F(0x110+0x90); this.scaleY=this.F(0x38); this.fric=this.F(0x128); this.walkMax=this.F(0x118);
    this.hb=C.hb.map(h=>{ const d=dv(Uint8Array.from(h.o.match(/../g),x=>parseInt(x,16))),g=k=>d.getFloat32(4*k); return {a:[g(0),g(1),g(2)],b:[g(3),g(4),g(5)],r:g(6),bone:h.b,st:h.st} });
    this.M=[...Array(C.np)].map(mk); this.ps=[...Array(C.np)].map(()=>new Float32Array(3)) }
  pose(id,t){ const P=applyAnim(this.def.clone(),this.A[id],t); if((parseInt(this.C.anims[id].f,16)>>>31)&&this.tn>0) P.t.fill(0,3*this.tn,3*this.tn+3); return P }
  // displayed = blend(target, displayed, a, 1-a) for every joint the game blends in a normal animation
  mix(T,P,a){ for(let j=1;j<this.np;j++){ const fl=this.C.pf[j]; if(fl&0x84||!(fl&0x40)) continue; if(fl&8){ for(let k=3*j;k<3*j+3;k++) P.s[k]=T.s[k]; continue } if(a>=1){ this.cp(T,P,j); continue } blendJoint(T,P,P,j,a,f(1-a)) } }
  cp(T,P,j){ for(let k=0;k<4;k++) P.r[4*j+k]=T.r[4*j+k]; for(let k=0;k<3;k++){ P.s[3*j+k]=T.s[3*j+k]; P.t[3*j+k]=T.t[3*j+k] } P.q[j]=T.q[j] }
  mixGuard(P,a){ const Gd=this.guard; for(const j of this.gmap){ if(j===0) continue; const fl=this.C.pf[j]; if(fl&0x84) continue; if(a>=1){ if(fl&8||(j===this.b10&&0)){ for(let k=3*j;k<3*j+3;k++) P.s[k]=Gd.s[k] } else this.cp(Gd,P,j); continue } if(fl&8){ for(let k=3*j;k<3*j+3;k++) P.s[k]=Gd.s[k]; continue } blendJoint(Gd,P,P,j,a,f(1-a)) } }
  guardEnter(P){ P.t.fill(0,3*this.sb,3*this.sb+3); if(this.tn>0) P.t.fill(0,3*this.tn,3*this.tn+3); /* the root offset of a turn is dropped */ return {P,x0:0,x4:0,x8:10} }
  tilt(g,sx,sy,facing){ const p=this.pcd; let a=(sx||sy)?f(Math.atan2(sy,f(sx*facing))):0; if(a<0) a=f(a+f(2*f(Math.PI))); let d=f(a*f(180/Math.PI)); if(d<0)d=0; if(d>359)d=359; const g0=f(g.x8-10); let dl=f(d-g0); if(dl>180) dl=f(dl-360); else if(dl<-180) dl=f(dl+360);
    let s=f(dl*p(0x44C)+g0); if(s>360) s=f(s-360); else if(s<0) s=f(s+360); g.x8=f(10+s); let m=f(Math.sqrt(f(f(sx*sx)+f(sy*sy)))); if(m>1)m=1; g.x4=f(g.x4+f(p(0x44C)*f(m-g.x4))) }
  guardStep(g,t,sx,sy,facing){ this.tilt(g,sx,sy,facing); const P=g.P; if(g.x4){ const T=this.pose(38,g.x8); if(g.x4<1) this.guardInto(T,f(1-g.x4),g.x4); this.mix(T,P,t) } else this.mixGuard(P,t) }
  guardInto(T,a,b){ const Gd=this.guard; for(const j of this.gmap){ if(j===0) continue; const fl=this.C.pf[j]; if(fl&0x84) continue; if(fl&8){ for(let k=3*j;k<3*j+3;k++) T.s[k]=Gd.s[k]; continue } blendJoint(Gd,T,T,j,a,b) } }
  shieldScale(hp,ls){ const p=this.pcd,n1=f(f(hp/p(0x260))*f(ls*f(p(0x2D8)-p(0x2D4))+p(0x2D4))); return f(f(f(1-p(0x264))*n1+p(0x264))*this.shSize) }
  world(P,x,y,facing){ const M=this.M,par=this.C.par; const R=P; for(let j=0;j<this.np;j++){ const p=par[j]; const s=this.ps[j]; const cl=this.C.jf[j]&8; let pp=p>=0&&this.has[p]?this.ps[p]:null; if(cl){ this.has[j]=!!pp; if(pp) s.set(pp) } else { this.has[j]=true; for(let k=0;k<3;k++) s[k]=pp?f(P.s[3*j+k]*pp[k]):P.s[3*j+k] }
      srtMtx(P,j,pp,M[j]); if(p>=0) concat(M[p],M[j],M[j]) } return M }
}
Char.prototype.has=[];
const mv=(m,v)=>[f(f(f(m[0]*v[0])+f(m[1]*v[1]))+f(f(m[2]*v[2])+m[3])),f(f(f(m[4]*v[0])+f(m[5]*v[1]))+f(f(m[6]*v[2])+m[7])),f(f(f(m[8]*v[0])+f(m[9]*v[1]))+f(f(m[10]*v[2])+m[11]))];
// swinging parts (Fox's tail, Mewtwo's tail, Jigglypuff's tuft): the game's bone chain physics, one step per frame
// the game turns these vectors with a short polynomial instead of a true sine
const asin5=t=>{ let x=t; if(x>Math.PI) x=f(x-2*Math.PI); else if(x<-Math.PI) x=f(x+2*Math.PI); const a=f(f(f(.0056429998949170113)*x)*x),b=f(x*f(f(f(.15527099370956421)*x)*x)); return f(x*f(x*f(x*a))+f(f(f(.98786199092864990)*x)-b)) };
const V={sub:(a,b)=>[f(a[0]-b[0]),f(a[1]-b[1]),f(a[2]-b[2])],nrm:a=>{ const l=f(f(f(a[0]*a[0])+f(a[1]*a[1]))+f(a[2]*a[2])); if(!(l>1e-10)) return [0,0,0]; const r=Math.sqrt(l); return [f(a[0]/r),f(a[1]/r),f(a[2]/r)] },
  ang:(a,b)=>{ const la=f(Math.sqrt(f(f(f(a[0]*a[0])+f(a[1]*a[1]))+f(a[2]*a[2])))),lb=f(Math.sqrt(f(f(f(b[0]*b[0])+f(b[1]*b[1]))+f(b[2]*b[2])))),L=f(la*lb); if(L<1e-10) return 0; let c=f(f(f(f(a[0]*b[0])+f(a[1]*b[1]))+f(a[2]*b[2]))/L); if(c>1)c=1; if(c<-1)c=-1; return f(Math.acos(c)) },
  crs:(a,b)=>[f(f(a[1]*b[2])-f(a[2]*b[1])),f(f(a[2]*b[0])-f(a[0]*b[2])),f(f(a[0]*b[1])-f(a[1]*b[0]))],
  rot:(v,k,t)=>{ const c=asin5(f(t+Math.PI/2)),s=asin5(t),d=(k[0]*v[0]+k[1]*v[1]+k[2]*v[2])*(1-c),x=[k[1]*v[2]-k[2]*v[1],k[2]*v[0]-k[0]*v[2],k[0]*v[1]-k[1]*v[0]]; return [f(v[0]*c+x[0]*s+k[0]*d),f(v[1]*c+x[1]*s+k[1]*d),f(v[2]*c+x[2]*s+k[2]*d)] }};
const acos5=t=>asin5(f(t+Math.PI/2)); const eul=(r,s=asin5,c=acos5)=>{ const sx=s(r[0]),cx=c(r[0]),sy=s(r[1]),cy=c(r[1]),sz=s(r[2]),cz=c(r[2]); return Float32Array.of(cz*cy,cz*sx*sy-cx*sz,cz*cx*sy+sx*sz,0, sz*cy,sz*sx*sy+cx*cz,sz*cx*sy-sx*cz,0, -sy,cy*sx,cy*cx,0) };
const unE=m=>{ const m00=m[0],m10=m[4],cy=Math.sqrt(m00*m00+m10*m10); if(cy>1e-5) return [f(Math.atan2(m[9],m[10])),f(Math.atan2(-m[8],cy)),f(Math.atan2(m10,m00))]; return [f(Math.atan2(-m[6],m[5])),f(Math.atan2(-m[8],cy)),0] };
const aaM=(k,t)=>{ const l=Math.hypot(k[0],k[1],k[2]),x=k[0]/l,y=k[1]/l,z=k[2]/l,c=Math.cos(t),s=Math.sin(t),q=1-c; return Float32Array.of(c+x*x*q,x*y*q-z*s,x*z*q+y*s,0, x*y*q+z*s,c+y*y*q,y*z*q-x*s,0, x*z*q-y*s,y*z*q+x*s,c+z*z*q,0) };
const stm=(s,t)=>Float32Array.of(s[0],0,0,t?t[0]:0,0,s[1],0,t?t[1]:0,0,0,s[2],t?t[2]:0);
Object.assign(Char.prototype,{
  // on: part is simulated in this animation (the game switches it off with an animation flag)
  dynOn(id){ return !!this.C.dyn&&!((parseInt(this.C.anims[id].f,16)>>>28)&1) },
  // r: rotations now shown, pos: joint positions last frame
  dynStart(P,M){ return this.C.dyn.sets.map(S=>({r:S.n.map(n=>[P.r[4*n.j],P.r[4*n.j+1],P.r[4*n.j+2]]),p:S.n.map(n=>[M[n.j][3],M[n.j][7],M[n.j][11]]),w:S.n.map(()=>0),k:S.n.map(()=>[1,0,0])})) },
  dynRest(P,M){ const D=this.dynStart(P,M); D.forEach((d,i)=>d.r=this.C.dyn.sets[i].n.map(n=>n.rest.slice())); return D },
  dynPut(D,P){ this.C.dyn.sets.forEach((S,i)=>S.n.forEach((n,k)=>{ const j=n.j; for(let e=0;e<3;e++){ P.r[4*j+e]=D[i].r[k][e]; P.t[3*j+e]=n.t[e]; P.s[3*j+e]=n.s[e] } P.r[4*j+3]=0; P.q[j]=0 })); return P },
  dynStep(D0,M,floorY){ const cols=this.C.dyn.col.map(c=>({r:c.r,p:mv(M[c.j],c.o)})); return this.C.dyn.sets.map((S,i)=>{ const o=D0[i],D={r:o.r.map(x=>x.slice()),p:o.p.map(x=>x.slice()),w:o.w.slice(),k:o.k.map(x=>x.slice())}; let par=Float32Array.from(M[this.C.par[S.n[0].j]]),gnd=false; const N=S.n.length;
    for(let q=0;q<N-1;q++){ const n=S.n[q],T=stm([1,1,1],n.t),B0=concat(par,T,mk()),Sc=stm(n.s); const B=concat(concat(B0,eul(D.r[q]),mk()),Sc,mk()), C=concat(concat(B0,eul(n.rest),mk()),Sc,mk()); const p=D.p[q]=[B[3],B[7],B[11]]; const ct=S.n[q+1].t; let nat=V.nrm(V.sub(mv(C,ct),p)),cur=V.nrm(V.sub(mv(B,ct),p)),L=V.nrm(V.sub(D.p[q+1],p)); const saved=L.slice();
      const kk=f(n.st*S.stiff); if(kk<1){ const a=V.ang(L,cur); if(a) L=V.rot(L,V.nrm(V.crs(L,cur)),f(a*f(1-kk))) }
      { const g=[0,-1,0],a=V.ang(L,g); if(a) L=V.rot(L,V.nrm(V.crs(L,g)),Math.abs(f(n.g*sin(a)))) }
      if(D.w[q]) L=V.rot(L,D.k[q],D.w[q]);
      if(0<f(n.g*n.len)&&V.ang(saved,L)>n.max) L=V.rot(saved,V.nrm(V.crs(saved,L)),n.max);
      if(n.cv>0){ if(V.ang(nat,L)<n.cv) L=nat.slice(); else L=V.rot(L,V.nrm(V.crs(L,nat)),n.cv) }
      { const a=V.ang(nat,L); if(a>n.dev) L=V.rot(L,V.nrm(V.crs(L,nat)),f(a-n.dev)) }
      if(cols.length){ L=V.nrm(L); for(const c of cols){ const e=[0,1,2].map(i=>f(f(L[i]*n.len)+p[i])),cd=V.sub(c.p,p),dist=Math.hypot(...cd); if(dist>c.r){ const u=V.sub(e,p),uu=u[0]*u[0]+u[1]*u[1]+u[2]*u[2]; let t=uu?(cd[0]*u[0]+cd[1]*u[1]+cd[2]*u[2])/uu:0; t=Math.max(0,Math.min(1,t)); const dd=Math.hypot(cd[0]-t*u[0],cd[1]-t*u[1],cd[2]-t*u[2]); if(dd<.1+c.r){ const ca=V.ang(cd,L); if(ca){ const R=.1+c.r,av=Math.abs(Math.atan2(R,Math.sqrt(dist*dist-R*R)))-ca; if(av>0) L=V.rot(L,V.nrm(V.crs(cd,L)),av) } } } } }
      { L=V.nrm(L); const ey=f(f(L[1]*n.len)+p[1]),dn=[0,-1,0]; const flat=t=>V.rot(dn,V.nrm(V.crs(dn,L)),t); if(gnd){ const h=ey+1>floorY&&ey-1<floorY; L=flat(Math.PI/2); gnd=h } else if(p[1]+1>floorY&&p[1]<floorY){ L=flat(Math.PI/2); gnd=true } else if(p[1]>floorY&&ey<floorY){ const h=Math.abs(p[1]-floorY); L=flat(Math.abs(Math.atan2(Math.sqrt(n.len*n.len-h*h),h))); gnd=true } }
      const ad=V.ang(cur,L),ax=V.nrm(V.crs(cur,L)); L=V.rot(cur,ax,ad); let w=gnd?0:V.ang(saved,L); if(w>0) D.k[q]=V.nrm(V.crs(saved,L)); if(w) w=w>n.damp?f(w-n.damp):0; D.w[q]=w;
      if(Math.abs(ad)>=1e-5){ const la=[0,1,2].map(c=>par[c]*ax[0]+par[4+c]*ax[1]+par[8+c]*ax[2]); if(la.some(x=>Math.abs(x)>=1e-5)) D.r[q]=unE(concat(aaM(la,ad),eul(D.r[q],Math.sin,Math.cos),mk())) }
      const a=n.ax===-1?2:n.ax===0?0:1; D.r[q][a]=f(D.r[q][a]*f(.9)); par=concat(concat(B0,eul(D.r[q]),mk()),Sc,mk()) }
    const n=S.n[N-1],E=concat(par,stm([1,1,1],n.t),mk()); D.p[N-1]=[E[3],E[7],E[11]]; return D }) } });

Object.assign(G,{PSS:{Char,mv,concat,srtMtx}});
})(typeof self!=='undefined'?self:window);
