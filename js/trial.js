// frame-by-frame play-out of one powershield attempt, following NTSC 1.02's update order
(function(G){'use strict'; const PSE_=G.PSE, {f,Pose}=G.PSE, {mv,concat}=G.PSS;
const EPS=1e-5, LASER={dmg:3,r:1.1718,off:[.7812,3.6443,6.5074,9.3744],x1:-45.35896,v:5};
// ---------- hit test (80006e58) ----------
const pt=(a,b,p)=>{ const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]; let t=-(dx*(a[0]-p[0])+dy*(a[1]-p[1])+dz*(a[2]-p[2]))/(dx*dx+dy*dy+dz*dz); t=t>1?1:t<0?0:t; const x=a[0]+dx*t-p[0],y=a[1]+dy*t-p[1],z=a[2]+dz*t-p[2]; return [x*x+y*y+z*z,t] };
function closest(P0,P1,a,b){ const d1=[P1[0]-P0[0],P1[1]-P0[1],P1[2]-P0[2]],d2=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[P0[0]-a[0],P0[1]-a[1],P0[2]-a[2]];
  const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2]; const A=dot(d1,d1),C=dot(d2,d2),B=dot(d1,d2),D=dot(d1,w),E=dot(d2,w),den=A*C-B*B; let s,t; const z=v=>v<EPS&&v>-EPS;
  if(z(C)){ t=0; if(z(A)) s=0; else { s=-D/A; s=s>1?1:s<0?0:s } }
  else if(z(den)){ const m=[a[0]+.5*d2[0],a[1]+.5*d2[1],a[2]+.5*d2[2]]; const q=p=>(p[0]-m[0])**2+(p[1]-m[1])**2+(p[2]-m[2])**2; if(q(P0)<q(P1)){ s=0; t=pt(a,b,P0)[1] } else { s=1; t=pt(a,b,P1)[1] } }
  else { s=(B*E-C*D)/den; t=(A*E-B*D)/den; if(s>1||s<0||t>1||t<0){ const s1=s<0?0:1,q1=pt(a,b,s<0?P0:P1); const t2=t<0?0:1,q2=pt(P0,P1,t<0?a:b); if(q1[0]<q2[0]){ s=s1; t=q1[1] } else { s=q2[1]; t=t2 } } }
  return [[P0[0]+d1[0]*s,P0[1]+d1[1]*s,P0[2]+d1[2]*s],[a[0]+d2[0]*t,a[1]+d2[1]*t,a[2]+d2[2]*t]] }
function invLen(M,v){ // |M^-1 v| for the 3x3 part
  const a=M[0],b=M[1],c=M[2],d=M[4],e=M[5],g=M[6],h=M[8],i=M[9],j=M[10]; const A=e*j-g*i,B=g*h-d*j,C=d*i-e*h,D=a*A+b*B+c*C; if(!D) return 0;
  const x=(A*v[0]+(c*i-b*j)*v[1]+(b*g-c*e)*v[2])/D,y=(B*v[0]+(a*j-c*h)*v[1]+(c*d-a*g)*v[2])/D,z=(C*v[0]+(b*h-a*i)*v[1]+(a*e-b*d)*v[2])/D; return Math.sqrt(x*x+y*y+z*z) }
// returns the margin (hit when >= 0), or null when the quick box check rejects it
function overlap(P0,P1,a,b,hr,r,k,M){ const R=r*k+hr; for(let e=0;e<3;e++){ const lo=Math.min(P0[e],P1[e])-R,hi=Math.max(P0[e],P1[e])+R; if((a[e]<lo&&b[e]<lo)||(a[e]>hi&&b[e]>hi)) return null }
  const [p,q]=closest(P0,P1,a,b),v=[p[0]-q[0],p[1]-q[1],p[2]-q[2]],d=Math.sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2]); if(d<EPS) return hr+r; const L=invLen(M,v); return hr+r*d/L-d }
// angle between the laser's path and the shield surface normal where it enters (800077a0)
function entry(P0,P1,c,M,hr){ const W=Math.hypot(M[0],M[4],M[8])+hr; const d=[P1[0]-P0[0],P1[1]-P0[1],P1[2]-P0[2]],w=[P0[0]-c[0],P0[1]-c[1],P0[2]-c[2]]; const A=d[0]*d[0]+d[1]*d[1]+d[2]*d[2]; if(A===0) return {ang:Math.PI,n:[0,0,0]};
  const B=2*(d[0]*w[0]+d[1]*w[1]+d[2]*w[2]),C=w[0]*w[0]+w[1]*w[1]+w[2]*w[2]-W*W; let q=B*B-4*A*C; if(q<0)q=0; const t=(-B-Math.sqrt(q))/(2*A); const n=[0,1,2].map(e=>w[e]+d[e]*t),l=Math.hypot(...n); for(let e=0;e<3;e++) n[e]/=l; let co=(n[0]*d[0]+n[1]*d[1])/(Math.hypot(n[0],n[1])*Math.hypot(d[0],d[1])); /* x-y plane only, like the game */ return {ang:Math.acos(Math.max(-1,Math.min(1,co))),n} }
const laserAt=(k,y)=>{ // hitbox centres on laser frame k (1 = first frame)
  const x=f(LASER.x1+5*(k-1)),z=Math.min(3,k*5/11.25); return LASER.off.map(o=>[x-o*z,y,0]) };
// ---------- character timelines ----------
class Sim{ constructor(Ch,M){ this.Ch=Ch; this.M=this.M0=M; this.TL={}; this.GC={}; this.hp0=60; this.kmax=60; const p=Ch.pcd; this.go=M.go; const x10=p(0x10); const hy={link:[68,2.2392001152038574,2.805999994277954,-.5719000101089478],young_link:[72,2.813100099563599,3.442800045013428,-.7570999860763550]}[Ch.name]; if(hy){ const [b,sx,sy,tx]=hy; for(const D of [Ch.def,Ch.guard]) if(D){ D.s[3*b]=sx; D.s[3*b+1]=sy; D.s[3*b+2]=1; D.t[3*b]=tx; D.t[3*b+1]=.3276999890804291; D.t[3*b+2]=-.13470000028610230 } this.hyb=b }
    this.lsOf=t=>f(f(t-x10)/f(1-x10)); this.flat=M.x34[2]!==1?Float32Array.from(M.flat):null; this.y=M.y; this.hs=null }
  // a different starting spot (units from where the tests stood) and shield health. Everything that depends on the spot is worked out again
  place(dx){ const m=this.M0; if((this.dx||0)===dx) return; this.dx=dx; this.M=dx?{...m,x:f(m.x+dx),x_back:f(m.x_back+dx)}:m; this.TL={}; this.GC={}; this.IB=null; this.kmax=dx>0?99:60 /* a laser lasts 99 frames */ }
  health(h){ this.hp0=h }
  // one animation player: current pose, frame, rate and blend state
  start(st,id,fr,noBlend){ const Ch=this.Ch,b=noBlend?0:(Ch.C.anims[id].b||0); st.id=id; st.fr=fr; st.rate=1; st.tot=b; st.prog=0; if(!b){ st.P=this.at(id,fr) } else this.blend(st,1); }
  at(id,t){ const L=this.Ch.A[id].frames; return this.Ch.pose(id,t>=L?(id===13||id===31||id===2?t-L:L):t) }
  blend(st,rate){ const T=this.at(st.id,st.fr); st.prog=f(st.prog+rate); const P=st.P.clone(); if(st.tot<=st.prog){ this.Ch.mix(T,P,1); st.tot=0; st.prog=0 } else this.Ch.mix(T,P,f(rate/f(f(rate+st.tot)-st.prog))); st.P=P }
  step(st){ st.fr=f(st.fr+st.rate); const L=this.Ch.A[st.id].frames; if(st.id===13&&st.fr>=L) st.fr=f(st.fr-L); if(st.tot) this.blend(st,st.rate); else st.P=this.at(st.id,st.fr) }
  // idle poses: n -> {A pose after the animation step, F pose used for hits}
  timeline(post){ if(this.TL[post]) return this.TL[post]; const Ch=this.Ch,M=this.M,T={}; const list=M[post==='crouch'?'crouch':'stand'].filter(e=>e[1]===14||e[1]===39||e[1]===40); const ev={}; for(const e of list) ev[e[0]]=e; const n0=list[0][0]; const dy=Ch.C.dyn?this.swing(post,0):null; const st={}; st.P=Ch.A[35]?this.at(35,Math.min(Ch.A[35].frames,30)):Ch.pose(2,0); let act=0;
    for(let n=n0;n<n0+140;n++){ let A=null; if(act&&(ev[n]&&ev[n][1]===39)){ this.step(st); A=st.P; this.start(st,30,1,true); act=39 } else if(ev[n]){ if(act) this.step(st); this.start(st,ev[n][2],0); act=ev[n][1] } else { const L=Ch.A[st.id].frames; if(st.fr+st.rate>=L&&(act===14||act===40)&&n>(M[post==="crouch"?"crouch_end":"stand_end"])) this.step(st),this.start(st,act===14?2:31,0); else this.step(st) }
      if(dy){ if(A) dy.put(A); if(Ch.dynOn(st.id)&&!dy.on){ dy.M=dy.world(st.P,M.x,-1); dy.S=Ch.dynRest(st.P,dy.M); dy.on=true } }
      T[n]={A:A||st.P,F:st.P,act,x:M.x,gv:0,face:-1,fr:st.fr}; if(dy) dy.end(T[n]) }
    return this.TL[post]=T }
  accel(v,a,T,F){ if(!a) return v; const s=a<0?-1:1; v*=s; a*=s; T*=s; if(v<0) return f(s*f(v+a)); let d=a; if(f(v+a)>T){ d=-F; if(f(v-F)<T) d=f(T-v) } const mx=this.Ch.F(0x144); if(f(v+d)>mx) d=f(mx-v); return f(s*f(v+d)) }
  // d = frames since the dash state began; index -1 is the turn frame (dash back)
  dash(post,D0=null){ const Ch=this.Ch,M=this.M,dy=Ch.C.dyn?this.swing(post,D0):null,tk=dy?post+D0:post; if(this.TL[tk]) return this.TL[tk]; const back=post==='dash_back',T={},s=back?1:-1; const a=Ch.F(0x130),b=Ch.F(0x134),term=Ch.F(0x138),run=(M['dash_'+(back?'back':'forward')]['3'].run)||M.dash_forward['3'].run; let x=back?M.x_back:M.x,gv=0; const st={P:null}; let turn=null;
    if(dy) dy.idle(back?-1:0,x); if(back){ st.P=Ch.pose(2,0); this.start(st,10,1,true); if(dy) dy.enter(10); T[-1]={A:st.P,F:st.P,act:18,x,gv:0,face:-1,fr:1}; if(dy) dy.end(T[-1]); this.step(st); turn=st.P; if(dy) dy.shown=dy.put(turn) }
    this.start(st,12,1,true); if(dy) dy.enter(12); gv=f(s*Ch.F(0x12C)); T[0]={A:turn,F:st.P,act:20,x,gv,face:s,fr:1,pre:back?18:14}; if(dy) dy.end(T[0]); const acc=f(f(s*a)+s*b);
    for(let d=1;d<90;d++){ let A=null,act; if(d===run){ this.step(st); A=st.P; if(dy) dy.shown=dy.put(A); this.start(st,13,0); if(dy) dy.enter(13); act=21 } else { this.step(st); act=d>run?21:20; if(d===run+1) st.rate=f(Math.abs(gv)/Ch.F(0x13C)) } gv=this.accel(gv,acc,f(s*term),f(Ch.fric*Ch.pcd(0x60))); x=f(x+gv); T[d]={A:A||st.P,F:st.P,act,x,gv,face:s,fr:st.fr,pre:d===run?20:act}; if(dy) dy.end(T[d]) }
    if(dy) T.tag=":"+D0; return this.TL[tk]=T }
  // standing before a dash begins, on absolute frame n
  idle(post,n){ if(post==="dash_forward") return this.timeline("stand")[n]||null; const Ch=this.Ch,I=this.IB||(this.IB={}),w=this.M.wb,L=Ch.A[2].frames,x=this.M.x_back; if(I[n]) return I[n]; if(n<w) return null; const at=k=>Ch.pose(2,(k-w)%L);
    if(!Ch.C.dyn){ const P=at(n); return I[n]={A:P,F:P,act:14,x,gv:0,face:-1} }
    const dy=this.swing("dash_back",0),on=Ch.dynOn(2); for(let k=w;k<w+260;k++){ const P=at(k),e={A:P,F:P,act:14,x,gv:0,face:-1}; if(on&&!dy.on){ dy.M=dy.world(P,x,-1); dy.S=Ch.dynRest(P,dy.M); dy.on=true } dy.end(e); I[k]=e } return I[n]||null }
  // swinging parts through an idle stretch and a dash: on = simulated now, S = chain state, M = last frame's matrices
  swing(post,D0){ const Ch=this.Ch,self=this,wb=this.M.wait0[post],o={on:false,S:null,M:null,
      put(P){ if(o.on) Ch.dynPut(o.S,P); return P },
      world(P,x,face){ const Q=self.root(P.clone(),x,face); Ch.has=[]; return Ch.world(Q,0,0,0).map(m=>Float32Array.from(m)) },
      enter(id){ const w=Ch.dynOn(id); if(w&&!o.on) o.S=Ch.dynStart(o.shown,o.M); o.on=w },
      end(e){ o.put(e.F); o.M=o.world(e.F,e.x,e.face); o.shown=e.F; if(o.on) o.S=Ch.dynStep(o.S,o.M,self.y); e.S=o.S; e.on=o.on; if(!o.on) e.M=o.M },
      idle(d0,x){ const L=Ch.A[2].frames,at=n=>Ch.pose(2,((n-wb)%L+L)%L); const n1=D0+d0,on=Ch.dynOn(2); for(let n=on?Math.max(wb,n1-90):n1-1;n<n1;n++){ const P=at(n); if(on&&!o.on){ o.M=o.world(P,x,-1); o.S=Ch.dynRest(P,o.M); o.on=true } o.end({F:P,x,face:-1}) } o.shown=o.put(at(n1)) } }; return o }
  hurt(M_){ const o=[]; for(const h of this.Ch.hb){ let m=M_[h.bone]; const a=mv(m,h.a),b=mv(m,h.b); if(this.flat){ m=concat(this.flat,m,new Float32Array(12)); a[2]=0; b[2]=0 } o.push({a,b,r:h.r,m:m===M_[h.bone]?Float32Array.from(m):m,st:h.st}) } return o }
  root(P,x,face,z=0){ const m=this.M; for(let e=0;e<3;e++) P.s[e]=m.rs[e]; P.r[0]=0; P.r[1]=f(face*Math.PI/2); P.r[2]=0; P.q[0]=0; P.t[0]=x; P.t[1]=this.y; P.t[2]=z; return P }
  body(e){ if(e.hb) return e; const P=this.root(e.F.clone(),e.x,e.face,e.z); this.Ch.has=[]; const M=this.Ch.world(P,0,0,0); e.hb=this.hurt(M); if(this.hyb&&(e.act===14||e.act===40)&&e.face<0) e.hy={c:mv(M[this.hyb],[0,0,0]),m:Float32Array.from(M[this.hyb])}; return e }
  // shield frames after a press on timeline frame key; j = 0 is the press frame
  guard(post,key,T,ck=post+key+(T.tag||""),wait=0){ { const h=this.GC[post==="dash_forward"&&key===0?ck+"@"+wait:ck]; if(h) return h } const Ch=this.Ch; let e=T[key],prev=T[key-1]; if(e&&!e.A&&post==="dash_forward"){ const S0=this.timeline("stand"),w=S0[wait]||S0[Math.max(...Object.keys(S0))]; e={...w,x:e.x,gv:0}; prev={...w,x:e.x,gv:0} } const g=Ch.guardEnter(e.A.clone()); const dash=post.startsWith('dash'); const sx=dash?(post==='dash_back'?1:-1):0, sy=post==='crouch'?-1:0; const face=dash?(post==='dash_back'?1:-1):-1; let gv=prev?prev.gv:0; { const tm=Ch.F(0x138); if(gv>tm) gv=tm; else if(gv<-tm) gv=-tm; } if((e.pre||e.act)===20) gv=f(gv-f(gv*Ch.pcd(0x54))); return this.GC[post==="dash_forward"&&key===0?ck+"@"+wait:ck]={S:!prev||!Ch.dynOn(37)?null:prev.on?prev.S:prev.M?Ch.dynStart(e.A,prev.M):null /* raising the shield switches swinging parts to physics or back to the animation, whatever they were doing before (Fox's tail when he stands) */,g,x:prev?prev.x:e.x,px:prev?prev.x:e.x,gv,j:-1,F:[],sx,sy,face} }
  guardFrame(c,j,push=0){ const Ch=this.Ch; while(c.j<j){ c.j++; Ch.guardStep(c.g,c.j>=Ch.N?1:f(c.j/Ch.N),c.sx,c.sy,c.face); let fr=Ch.fric; const v=Math.abs(c.gv); if(v>Ch.walkMax) fr=f(fr*Ch.pcd(0x6C)); c.gv=v<=fr?0:f(c.gv-Math.sign(c.gv)*fr); c.x=f(c.x+c.gv+push); const P=this.root(c.g.P,c.x,c.face,c.z); if(c.S) Ch.dynPut(c.S,P); for(let e=0;e<3;e++) P.s[3*Ch.sb+e]=1; Ch.has=[]; const M=Ch.world(P,0,0,0); if(c.S) c.S=Ch.dynStep(c.S,M,this.y); c.F.push({S:c.S,hb:this.hurt(M),m:this.flat?concat(this.flat,M[Ch.sb],new Float32Array(12)):Float32Array.from(M[Ch.sb]),c:mv(M[Ch.sb],[0,0,0]),x:c.x}) } return c.F[j] }
  // forward roll out of a press on the first dash frame: i = 0 is the first roll frame
  roll(i,x,face,c,now){ const Ch=this.Ch,dy=c&&c.S&&Ch.dynOn(42),R=c.RL||(c.RL=[]); if(R[i]) return R[i]; const t=i+1; if(t>Ch.A[42].frames) return null; /* roll over: what follows is not modelled */ let dx=0; if(i||now) dx=f(PSE_.applyAnim(Ch.def.clone(),Ch.A[42],t).t[3*Ch.tn+2]*this.M.rs[2]); const X=f(x+f(face*dx)); const P=this.root(Ch.pose(42,t),X,face); let S0=null; if(dy){ S0=i?this.roll(i-1,x,face,c,now).S:c.F.length?c.F[c.F.length-1].S:c.S; Ch.dynPut(S0,P) } Ch.has=[]; const M=Ch.world(P,0,0,0); return R[i]={hb:this.hurt(M),S:S0?Ch.dynStep(S0,M,this.y):null,x:X,safe:rollSafe(Ch.name,t)} }
  // Nana: copies Popo's inputs 6 frames later and drifts 5% of the way to where he was 6 frames ago
  nana(post,laser,off,T,tech,P,popoX){ const zps=tech==='zps',back=post==='dash_back',dash=post.startsWith('dash'),M=this.M; const S0=this.timeline('stand'),lag=back?5:6; const X={},H={},Z={}; let n0,x; if(back){ n0=laser.spawn-20; x=f(M.x_back-2.2835128*Math.pow(.95,n0-180)) } else { n0=88; x=f(M.x+9.94142*Math.pow(.95,n0-(zps?63:86))) } X[n0]=x; Z[n0]=back?Math.max(-3.8,-2.6-.2*(n0-173)):zps?-3.4:0;
    let PN=P===null?1e9:P+6, roll=false; if(back&&P!==null){ if(P-off<=1) roll=true; else if(P-off===2) PN++ } let r1=0; if(dash&&!back&&P!==null){ const d=P-off; if(d===1||d===2) roll=true; else if(d===0) r1=tech&&tech.startsWith("adt")?2:1 } let c=null; const self=this;
    const D=off+lag; const JB=zps&&back&&laser.jab!==false&&self.Ch.A[46]; const wait=n=>{ if(JB) { const p=self.Ch.pose(46,Math.max(0,Math.min(n-159,28))); return {A:p,F:p} } const m=back?n-63:zps?n-5:n; return S0[m]||S0[Math.max(m,88)] };
    const base=n=>{ if(dash&&n>=D){ const d=n-D; return {A:T[d].A,F:T[d].F,act:T[d].act,pre:T[d].pre,gv:T[d].gv,mvx:d>0?T[d].gv:0,face:T[d].face} } if(post==='crouch'&&n-6>=97&&T[n-6]&&T[n-6].act!==14){ const e=T[n-6]; return {A:e.A,F:e.F,act:e.act,gv:0,mvx:0,face:-1,still:n-6>97} } const e=wait(n); return {A:e.A,F:e.F,act:14,gv:0,mvx:0,face:-1} };
    const TT={}; const N=n=>{ if(H[n]) return H[n]; for(let k=n0+1;k<=n;k++){ if(X[k]!==undefined) continue; const px=popoX(k-6), drift=f(.05*f(px-X[k-1])); let v,still=0; const zz=Z[k]=!((roll||r1&&k>=PN+r1)&&k>PN)&&Math.abs(popoX(k-1)-X[k-1])<=6.6?Math.max(-3.8,Z[k-1]-.2):Math.min(0,Z[k-1]+.2);
        if(k<PN){ const e=base(k); v=e.mvx; still=e.still; X[k]=f(X[k-1]+v+(still?0:drift)); e.x=X[k]; e.z=zz; TT[k]=e; H[k]=e; }
        else if(roll||r1&&k>=PN+r1){ const i=k-PN-r1,fr=i+1,rf=back?1:-1,z=t=>f(PSE_.applyAnim(self.Ch.def.clone(),self.Ch.A[42],t).t[3*self.Ch.tn+2]*M.rs[2]); v=f(rf*(r1&&!i?0:z(fr)-(i>(r1?1:0)?z(fr-1):0))); X[k]=f(X[k-1]+v+(i?0:drift)); const PP=self.root(self.Ch.pose(42,fr),X[k],rf,zz); self.Ch.has=[]; H[k]={hb:self.hurt(self.Ch.world(PP,0,0,0)),x:X[k],safe:rollSafe("ice_climbers",fr),roll:1} }
        else { if(!c){ if(r1){ const w=wait(PN); TT[PN]={A:w.A,F:w.F,act:14,gv:0,mvx:0,face:-1} } else TT[PN]=TT[PN]||base(PN); TT[PN].x=X[k-1]; const pv=TT[PN-1]; pv.x=X[PN-1]; self.GC['nana']=null; c=self.guard(post,PN,TT,'nana') } const j=k-PN; c.x=X[k-1]; c.z=zz; const F=self.guardFrame(c,j,j===0&&post==="crouch"?0:drift); X[k]=F.x; H[k]=F; H[k].j=j } } return H[n] }; N.Z=Z; N.X=X; N.PN=PN; N.roll=roll; return N }
  // shield size and which bubbles are up, j frames after the press. max = the most damage the reflect bubble takes, which is the shield health when it came up
  // broke = the shield ran out by itself on this frame. adt0 is Nana's copy of an ADT. h = shield health at the press
  shieldSeq(tech,skip,h=this.hp0){ const key='q'+tech+'|'+h; if(skip) return tech.startsWith("adt")?this.shieldSeq("digital",false,h):this["k"+key]||(this["k"+key]=this.shieldSeq(tech,false,h).map(q=>({...q,refl:false}))); if(this[key]) return this[key]; const Ch=this.Ch,p=Ch.pcd,full=1; const drain=ls=>f(p(0x278)*f(f(ls*f(p(0x2F0)-p(0x2EC)))+p(0x2EC))); const max=f(p(0x260)),Q=[]; let hp=Math.min(max,f(h)),out=false; const adt=tech.startsWith('adt'),tr=tech==='digital'?1:tech==='zps'?.35:+tech.slice(3)/140; let ls=tech==="adt0"?0:this.lsOf(f(tr));
    const use=()=>{ hp=f(hp-drain(ls)); if(hp<0) out=true };
    for(let j=0;j<this.kmax+20;j++){ let sh=true,refl=false; if(!adt){ if(j) use(); refl=j<2 } else { if(j===1) use(); if(j===1||j===2){ sh=false; refl=true } if(j>=3){ ls=this.lsOf(full); use() } } if(hp<0) hp=0; Q.push({s:Ch.shieldScale(hp,ls),sh:sh&&!out,refl:refl&&!out,hp,ls,broke:out}); if(adt&&(j===1||j===2)) hp=Math.min(max,f(hp+p(0x27C))) }
    const cap=Q[adt?1:0].hp; for(const q of Q) q.max=cap; return this[key]=Q }
  // a weak shield breaks when the laser hits it, and a powershield weaker than the laser breaks instead of reflecting
  breaks(hit,sh){ if(!hit||!sh) return false; if(hit.type==='reflected') return LASER.dmg>sh.max; if(hit.type!=='blocked'&&hit.type!=='bounced') return false; const p=this.Ch.pcd; return f(sh.hp-f(p(0x284)*f(LASER.dmg*f(1-f(f(sh.ls*f(p(0x2E0)-p(0x2DC)))+p(0x2DC))))+p(0x288)))<0 }
  // one fighter against the laser on one frame, in the game's order; st keeps phantom-hit state
  touch(B,shield,p0,cur,k,st,rs,rf){ const near=o=>{ if(o!==null&&(st.near===null||Math.abs(o)<Math.abs(st.near))) st.near=o };
    for(let h=0;h<cur.length;h++){ const r=rs?rs[h]:LASER.r;
      if(shield){ const M2=Float32Array.from(B.m); for(const q of [0,1,2,4,5,6,8,9,10]) M2[q]*=shield.s;
        if(shield.refl&&(!rf||rf[h])){ const o=overlap(p0[h],cur[h],B.c,B.c,r,.75,20,M2); near(o); if(o!==null&&o>=0) return {type:"reflected",hb:h,margin:o} }
        if(shield.sh){ const o=overlap(p0[h],cur[h],B.c,B.c,r,1,20,M2); near(o); if(o!==null&&o>=0){ const e=entry(p0[h],cur[h],B.c,M2,r); return {type:e.ang<135*Math.PI/180?'bounced':'blocked',hb:h,ang:e.ang*180/Math.PI,nrm:e.n,margin:o} } } }
      else if(B.hy&&cur0ok(B,cur,k)){ const o=overlap(p0[h],cur[h],B.hy.c,B.hy.c,r,1,20,B.hy.m); if(o!==null&&o>=0) return {type:'gone',hb:h,margin:o} }
      for(let i=0;i<B.hb.length;i++){ const b=B.hb[i]; if(b.st===2) continue; const o=overlap(p0[h],cur[h],b.a,b.b,r,b.r,3,b.m); near(o); if(o!==null&&o>=0){ if(o<.01){ if(!st.graze) st.graze={hb:h,hurt:i,margin:o,fresh:true}; break } return {type:"hit",hb:h,hurt:i,margin:o} } } }
    return null }
  // laser: {y, spawn}; press P (or null). Returns {type,n,j,hb,ang,margin}
  run(post,laser,tech,P,opt={}){ if(this.Ch.name==="ice_climbers"&&opt.nana!==false) return this.runIC(post,laser,tech,P,opt); const dash=post.startsWith('dash'), T=dash?this.dash(post,laser.d0??(laser.spawn-4)):this.timeline(post), off=dash?(laser.d0??(laser.spawn-4)):0, skip=post==="dash_forward"&&P!==null&&P-off===3, Q=tech?this.shieldSeq(tech,skip):null, y=laser.y, st={near:null,graze:null}; let c=null,jj=null,rolled=false,prev=null,late=false,lag=0,fz=0; if(skip) P++;
    const adt=tech&&tech.startsWith("adt"); const popoAt=(m,Pe)=>{ // Popo's (or the only fighter's) body on his own frame m
      if(P!==null&&Pe!==null&&m>=Pe){ if(!c) c=this.guard(post,Pe-off,T,undefined,Pe); const j=m-Pe,r0=rollAt(post,Pe-off,adt); return j>=r0?{roll:1,B:this.roll(j-r0,r0?this.guardFrame(c,0).x:c.px,c.face,c,true),j}:{B:this.guardFrame(c,j),shield:Q[j],j} } const e=T[m-off]||(dash&&m<off?this.idle(post,m):null); return e?{B:this.body(e)}:null };
    for(let k=1;k<=this.kmax;k++){ const n=laser.spawn+k-1; if(n<=fz) lag++; const m=n-lag, cur=laserAt(k,y), p0=prev||cur; prev=cur; const g=st.graze, Pe=P===null?null:g&&P>g.n?Math.max(P-g.H+1,g.n+1):P;
      let q=P!==null&&n>=P&&m>=Pe?popoAt(m,Pe):popoAt(m,1e9); if(!q){ if(!dash) return {type:"?"}; continue }
      if(q&&q.roll&&!q.B) return {type:"?",rolled:true,n}; const px=q?q.B.x:this.M.x_back??0; if(q&&q.j!==undefined) jj=q.j; if(q&&q.roll) rolled=true; const base=x=>Object.assign(x,{late,n,j:jj,rolled,near:st.near,graze:st.graze});
      if(late) return base({type:"none"}); if(opt.runner!==false&&LASER.x1+5*(k-1)-px>30) late=true; if(cur[3][0]-px>45) return base({type:"none"});
      if(opt.trace) opt.trace.push({n,k,B:q.B,sh:q.shield,j:q.j,roll:!!q.roll,p0,cur}); if(q.shield&&q.shield.broke) return base({type:'broke',how:'drain'}); let hit=q&&!q.B.safe?this.touch(q.B,q.shield,p0,cur,k,st):null; if(st.graze&&st.graze.fresh){ const act=P!==null&&n>=P?0:(T[m-off]||{act:14}).act; const G=st.graze; delete G.fresh; G.n=n; G.H=act===39||act===40?2:3; fz=n+G.H-1 }
      if(hit) return base(this.breaks(hit,q.shield)?{...hit,type:'broke',how:hit.type}:hit) }
    return {type:"none",near:st.near,graze:st.graze} }
  // Ice Climbers: Popo and Nana against the same laser, following it through bounces.
  // verdict is what the emulator test records: hit, reflected, blocked (laser gone, Popo in shieldstun), gone (Nana took it) or passed
  runIC(post,laser,tech,P,opt={}){ const dash=post.startsWith('dash'), back=post==='dash_back', T=dash?this.dash(post,laser.d0??(laser.spawn-4)):this.timeline(post), off=dash?(laser.d0??(laser.spawn-4)):0, skip=post==="dash_forward"&&P!==null&&P-off===3, Q=tech?this.shieldSeq(tech,skip):null, adt=tech&&tech.startsWith('adt'), late2=back&&P!==null&&P-off===2, QN=tech?(late2||skip?this.shieldSeq(tech,true,60):this.shieldSeq(adt?"adt0":tech,false,60)):null /* Nana's own shield is full */; let c=null; if(skip) P++;
    const st={near:null,graze:null},ns={near:null,graze:null}; const popoAt=(m,Pe)=>{ if(P!==null&&Pe!==null&&m>=Pe){ if(!c) c=this.guard(post,Pe-off,T,undefined,Pe); const j=m-Pe,r0=rollAt(post,Pe-off,adt); return j>=r0?{roll:1,B:this.roll(j-r0,r0?this.guardFrame(c,0).x:c.px,c.face,c,true),j}:{B:this.guardFrame(c,j),shield:Q[j],j} } const e=T[m-off]||(dash&&m<off?this.idle(post,m):null); return e?{B:this.body(e)}:null };
    const still=dash?(back?T[-1].x:T[0].x):this.M.x; const N=this.nana(post,laser,off,T,tech,P,n=>{ const q=popoAt(A&&A.type!=="reflected"?Math.min(n,A.n):n,P); return q?q.B.x:still });
    let age=0,X=LASER.x1,Y=laser.y,vx=5,vy=0,prev=null,A=null,Z=null,late=false,lag=0,fz=0; const out=(verdict,o)=>({type:(A&&A.type)||(Z?'gone':'none'),...(A||Z||{}),who:A?'popo':Z?'nana':undefined,verdict,late,near:st.near,graze:st.graze,popo:A,nana:Z,...o});
    for(let k=1;k<=this.kmax;k++){ const n=laser.spawn+k-1; if(k>1){ X=f(X+vx); Y=f(Y+vy) } age++; const z=Math.min(3,age*5/11.25), sp=Math.hypot(vx,vy), cur=LASER.off.map(o=>[X-o*z*vx/sp,Y-o*z*vy/sp,0]), p0=prev||cur; prev=cur; if(n<=fz) lag++; const g=st.graze,m=n-lag,Pe=P===null?null:g&&P>g.n?Math.max(P-g.H+1,g.n+1):P;
      const q=P!==null&&n<P?popoAt(m,1e9):popoAt(m,Pe===null?1e9:Pe), px=A&&A.type!=="reflected"?A.px:q?q.B.x:still; if(late) return out("passed",{n}); if(opt.runner!==false&&X-px>30) late=true; if(X-px>60||Y>90) return out('passed',{n}); if(Y<0) return out(X-px>30?"passed":A&&n-A.n<=2+Math.floor((3*(.65*(1-(Q?Q[A.j].ls:1))+.3)*1.5+2)*200/201)?"blocked":"gone",{n,X,px});
      if(opt.trace){ const e=N(n); opt.trace.push({n,k,B:q&&q.B,sh:q&&q.shield,j:q&&q.j,roll:!!(q&&q.roll),p0,cur,N:e&&(e.hb?e:this.body(e)),Nsh:e&&e.j!==undefined?QN[e.j]:null}) } let a=null,b=null; if(!A&&q&&q.shield&&q.shield.broke) return out('broke',{n,how:'drain'}); if(!A&&q&&!q.B.safe){ a=this.touch(q.B,q.shield,p0,cur,k,st); if(st.graze&&st.graze.fresh){ const act=P!==null&&n>=P?0:(T[m-off]||{}).act, G=st.graze; delete G.fresh; G.n=n; G.H=act===39||act===40?2:3; fz=n+G.H-1 } if(this.breaks(a,q.shield)) return out('broke',{n,how:a.type,hb:a.hb,margin:a.margin}); if(a) a={...a,n,j:q.j,rolled:!!q.roll,px:q.B.x} }
      if(!Z){ const e=N(n); if(e&&!e.safe){ const w=e.hb?e:this.body(e); b=this.touch(w,e.j!==undefined?QN[e.j]:null,p0,cur,k,ns); if(b) b={...b,n,j:e.j} } }
      if(a) A=a; if(b) Z=b; if(!a&&!b) continue;
      if(a&&a.type==='hit') return out('hit',{n}); if(b&&b.type==="hit"&&!(a&&a.type==="bounced")) return out(A&&A.type!=="reflected"?"blocked":"gone",{n});
      const sh=v=>v&&(v.type==="blocked"||v.type==="bounced"); const s=sh(b)?b:sh(a)?a:null; if(!s) return out(b&&b.type==="gone"?"gone":"reflected",{n}); if(s.type==='blocked') return out(A?'blocked':'gone',{n}); const nx=s.nrm[0],ny=s.nrm[1],d=vx*nx+vy*ny,rx=vx-2*d*nx,ry=vy-2*d*ny,sc=Math.hypot(vx,vy)/Math.hypot(rx,ry); vx=f(rx*sc); vy=f(ry*sc); if(opt.log) opt.log.push([n,s===b?"nana":"popo",X,Y,nx,ny,vx,vy,p0[s.hb][0],p0[s.hb][1],cur[s.hb][0],cur[s.hb][1]]); age=0 }
    return out('passed',{}) }
}
// a shield press at the very start of a dash becomes a roll: frames of shield before it (99 = never)
// dash frame 1: shield, then roll. Dash frames 2-3 out of standing: roll at once (dash code, frame <= 3). Dashes out of a turn skip that check.
// roll frames that cannot be hit, from each character's move script
const rollSafe=(c,t)=>t>=(c==="jigglypuff"?2:4)&&t<({samus:24,mewtwo:22,jigglypuff:19}[c]||20);
const rollAt=(post,d,adt)=>d===0&&post.startsWith("dash")?(adt?2:1):post==="dash_forward"&&(d===1||d===2)?0:99;
const cur0ok=(B,cur,k)=>(LASER.x1+5*(k-1))<=B.x;
G.PST={Sim,overlap,closest,entry,invLen,laserAt,LASER};
})(typeof self!=='undefined'?self:window);
