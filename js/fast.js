// Made by tools/build_fast.py from sweep.js, arcs.js, match.js, arcmatch.js, real.js in sweep/. Change those, not this file.
// Bulk version of the simulator. Instead of playing out one laser position at a time, it works out the whole stretch of
// positions where a press reflects. Same poses, sizes and order of checks as trial.js, so every distance is covered exactly.
// The projectile flies in the +x direction. Facing -1 = facing it. X0 = its position on the press frame.
(function(G){'use strict'; const {f}=G.PSE,{invLen}=G.PST; let PCD=null; // the game's settings, read when the first character is loaded: the public page has them only once the disc is read
const LASER={r:1.1718,off:[.7812,3.6443,6.5074,9.3744],v:5,dmg:3}, LOOP=new Set([2,3,4,5,6,7,8,9,13,31,32,33,211]);
const load=c=>new Promise((ok,no)=>{ const D=G.PSD; if(!PCD) PCD=new DataView(G.PSE.b64(D.pcd).buffer); const add=u=>new Promise((y,n)=>{ const s=document.createElement('script'); s.src=G.BASE+u; s.onload=y; s.onerror=n; document.body.appendChild(s) });
  (async()=>{ if(!D.chars[c]) await add('data/'+c+'.js'); if(!(D.more&&D.more[c])) await add('data/more/'+c+'.js'); const S=new G.PST.Sim(new G.PSS.Char(D.chars[c],PCD),D.meta[c]); S.R=new G.PSR.Replay(S,D.more[c]); ok(S) })().catch(no) });
// ---------- timelines: what the defender does, frame by frame ----------
class Play{ constructor(S,face=-1){ this.S=S; this.Ch=S.Ch; this.st={}; this.dy=S.Ch.C.dyn?S.swing('stand',0):null; this.T=[]; this.x=0; this.gv=0; this.face=face; this.act=14 }
  set(id,fr){ this.S.R.has(id); this.S.start(this.st,id,fr,true); if(this.dy) this.S.R.enter(this.dy,id,this.st.P); return this }
  go(id,fr,keep){ this.S.R.has(id); if(this.dy) this.dy.shown=this.dy.put(this.st.P); this.S.start(this.st,id,fr,!keep&&!this.Ch.C.anims[id].b); if(this.dy) this.S.R.enter(this.dy,id,this.st.P) }
  next(rate=1){ const S=this.S,st=this.st,L=this.Ch.A[st.id].frames; st.rate=rate; let t=f(st.fr+rate); if(LOOP.has(st.id)&&t>=L) t=f(t-L); st.fr=t; if(st.tot) S.blend(st,rate); else st.P=S.at(st.id,t) }
  // is the animation over after one more step?
  over(rate=1){ return this.st.fr+rate>=this.Ch.A[this.st.id].frames-1e-3 }
  emit(o={}){ const A=o.A||this.st.P; if(this.dy){ this.dy.put(A); this.dy.put(this.st.P) } const e={A,F:this.st.P,act:this.act,x:this.x,gv:this.gv,face:this.face,fr:this.st.fr,id:this.st.id,...o,A}; if(this.dy) this.dy.end(e); this.T.push(e); return e } }
// standing still in one idle animation; returns the timeline and the frames to press on
function wait(S,p,n,id=2){ for(let k=0;k<n;k++){ if(p.over()&&p.T.length){ p.next(); p.go(id,0) } else p.next(); p.emit() } }
function idle(S,id,face){ const p=new Play(S,face); S.R.has(id); p.set(2,0); const L2=S.Ch.A[2].frames,L=S.Ch.A[id].frames; const lead=S.Ch.C.dyn?90:24; p.st.fr=((L2-lead)%L2+L2)%L2; p.st.P=S.at(2,p.st.fr); p.emit(); while(!p.over()){ p.next(); p.emit() } p.next(); p.go(id,0); const a=p.T.length; p.emit(); while(!p.over()){ p.next(); p.emit() } return {T:p.T,keys:range(a,p.T.length)} }
const range=(a,b)=>Array.from({length:b-a},(_,i)=>a+i);
function crouch(S,face){ const p=new Play(S,face); p.set(2,0); p.emit(); wait(S,p,S.Ch.C.dyn?90:24); p.next(); const A=p.st.P; p.act=39; p.go(30,1); const a=p.T.length; p.emit({A}); while(!p.over()){ p.next(); p.emit() } p.next(); p.act=40; p.go(31,0); const b=p.T.length; p.emit(); while(!p.over()){ p.next(); p.emit() } let c=p.T.length,d=c; if(S.R.has(32)&&[ 'jigglypuff','kirby','ness'].includes(S.Ch.name)){ p.next(); p.go(32,0); p.emit(); while(!p.over()){ p.next(); p.emit() } d=p.T.length }
  p.next(); const A2=p.st.P; p.act=41; p.go(34,0); const u=p.T.length; p.emit({A:A2}); while(!p.over()){ p.next(); p.emit() } return {T:p.T,down:range(a+1,b),keys:range(b,c),keys2:range(c,d),up:range(u+1,p.T.length)} }
// a dash (and the run it leads into) with the stick held at v (0.8 to 1). dir -1 = towards the projectile. The turn frame of a dash backwards is index -1
function dash(S,dir,v=1,len=60){ const Ch=S.Ch,M=S.M0,p=new Play(S,-1),F=o=>Ch.F(o); p.set(2,0); p.emit(); wait(S,p,S.Ch.C.dyn?90:24); const term=F(0x138),run=(M['dash_'+(dir>0?'back':'forward')]['3'].run)||M.dash_forward['3'].run; let turn=null;
  if(dir>0){ p.act=18; p.next(); p.go(10,1); p.emit(); p.next(); turn=p.st.P } else p.next(); const d0=p.T.length; const A0=p.st.P; p.go(12,1); p.act=20; p.face=dir; p.gv=f(dir*F(0x12C)); p.emit({A:turn||A0,pre:dir>0?18:14}); const acc=f(f(dir*v*F(0x130))+dir*F(0x134)); let rate=1;
  for(let d=1;d<len;d++){ let A=null; if(d===run&&v>=.625){ p.next(rate); A=p.st.P; p.act=21; p.go(13,0) } else { if(p.act===20&&p.over()) break; p.next(rate); if(p.act===21) rate=f(Math.abs(p.gv)/F(0x13C)) } let ac=acc; if(p.act===21){ const z=p.gv/f(dir*v*term); if(z>0&&z<1) ac=f(acc*f(f(1-z)*Ch.pcd(0x5C))) } p.gv=S.accel(p.gv,ac,f(dir*v*term),f(Ch.fric*Ch.pcd(0x60))); p.x=f(p.x+p.gv); p.emit({A:A||p.st.P,pre:d===run?20:p.act}) }
  return {T:p.T,d0,run} }
// steady walking with the stick at v
function walk(S,dir,v,type){ const Ch=S.Ch,p=new Play(S,dir),top=Ch.walkMax; type=type??(v>=Ch.pcd(0x2C)?2:v>=Ch.pcd(0x28)?1:0); const id=7+type,rate=f(v*top/Ch.F(0x11C+4*type)); S.R.has(id); p.act=15+type; p.gv=f(dir*v*top); p.set(id,0); const lead=S.Ch.C.dyn?70:20,n=Math.max(1,Math.round(Ch.A[id].frames/rate)); p.emit(); for(let k=1;k<lead+n;k++){ p.next(rate); p.x=f(p.x+p.gv); p.emit() } return {T:p.T,keys:range(lead,lead+n),type} }
function run(S,dir,v){ const Ch=S.Ch,p=new Play(S,dir),rate=f(v*Ch.F(0x138)/Ch.F(0x13C)); p.act=21; p.gv=f(dir*v*Ch.F(0x138)); p.set(13,0); const lead=S.Ch.C.dyn?70:20,n=Math.max(1,Math.round(Ch.A[13].frames/rate)); p.emit(); for(let k=1;k<lead+n;k++){ p.next(rate); p.x=f(p.x+p.gv); p.emit() } return {T:p.T,keys:range(lead,lead+n)} }
// a slow turn from facing f0. The shield faces the new way once the turn has flipped, the body keeps the old direction until then
function turn(S,f0){ const p=new Play(S,f0),flip=Math.round(S.Ch.F(0x194))+1; p.set(2,0); p.emit(); wait(S,p,S.Ch.C.dyn?90:24); p.next(); const A=p.st.P; p.act=18; p.go(10,1); const a=p.T.length; let c=1; p.emit({A,look:f0}); while(!p.over()){ p.next(); c++; p.emit({look:c>flip?-f0:f0}) } return {T:p.T,keys:range(a+1,p.T.length),flip} }
function landing(S,face,gv=0){ const p=new Play(S,face); S.R.has(35); p.act=42; p.gv=gv; p.set(35,0); p.emit(); const lag=S.Ch.F(0x1F4); let q=[]; while(!p.over()){ p.next(); const v=Math.abs(p.gv),fr=v>S.Ch.walkMax?f(S.Ch.fric*S.Ch.pcd(0x6C)):S.Ch.fric; p.gv=v<=fr?0:f(p.gv-Math.sign(p.gv)*fr); p.x=f(p.x+p.gv); p.emit(); if(p.st.fr>=lag) q.push(p.T.length-1) } return {T:p.T,keys:q} }
function teeter(S,face){ const p=new Play(S,face); p.act=245; p.set(210,0); p.emit(); while(!p.over()){ p.next(); p.emit() } p.next(); p.act=246; p.go(211,0); const a=p.T.length; p.emit(); while(!p.over()){ p.next(); p.emit() } return {T:p.T,start:range(1,a),keys:range(a,p.T.length)} }
// ---------- the shield that comes up from frame `key` ----------
function guard(S,T,key,o={}){ const Ch=S.Ch,e=T[key],prev=T[key-1]||e,g=Ch.guardEnter(e.A.clone()),tm=Ch.F(0x138); let gv=Math.max(-tm,Math.min(tm,prev.gv)); if((e.pre||e.act)===20) gv=f(gv-f(gv*Ch.pcd(0x54))); const face=o.face||e.look||e.face;
  const c={S:!Ch.dynOn(37)?null:prev.on?prev.S:prev.M?Ch.dynStart(e.A,prev.M):null,g,x:prev.x,px:prev.x,gv,j:-1,F:[],sx:o.sx||0,sy:o.sy||0,face}; return c }
// ---------- shapes to stretches ----------
// where along x a round-ended bar (a to b, radius r) touches the height y, for a hitbox of radius hr. null = nowhere
const UN=[0,0]; function cut(a,b,q2,y){ const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],al=dy*dy+dz*dz,ey=a[1]-y,be=ey*dy+a[2]*dz,ga=ey*ey+a[2]*a[2]; let any=false; for(const s of [-1,1]){ const A=s*dx; let t; if(al<1e-9) t=A>0?1:0; else { const H=q2-(ga-be*be/al); if(H<0) return null; const u=Math.sign(A)*Math.sqrt(A*A*H*al/(al+A*A)); t=(u-be)/al; t=t<0?0:t>1?1:t } const q=al*t*t+2*be*t+ga; if(q>q2) return null; UN[s<0?0:1]=a[0]+dx*t+s*Math.sqrt(q2-q); any=true } return any?UN:null }
const sig=(m,v)=>{ const l=Math.hypot(v[0],v[1],v[2]); if(l<1e-6) return 1; return l/invLen(m,v) };
// a few bones are stretched a little, so their thickness depends on the direction of the contact
function prep(S,hb,hy){ const o=hb.filter(h=>h.st!==2).map(h=>{ const z=S.flat?0:.7,a=[[1,0,0],[0,1,0],[.7,.7,z],[-.7,.7,z]].map(v=>sig(h.m,v)); return {a:h.a,b:h.b,r:h.r,m:h.m,k:a[0],odd:Math.max(...a)/Math.min(...a)>1.0005} }); if(hy) o.push({a:hy.c,b:hy.c,r:1,m:hy.m,k:sig(hy.m,[1,0,0]),odd:true}); return o }
// The game measures from the point of the flight path nearest to the bone. For stretched shapes that is checked point by point:
// left of the nearest spot, right of it, and passing over it. seg = how far a hitbox moves in a frame
function gap(h,x,y,hr){ const a=h.a,b=h.b,d0=b[0]-a[0],d1=b[1]-a[1],d2=b[2]-a[2],dd=d0*d0+d1*d1+d2*d2; let t=dd?((x-a[0])*d0+(y-a[1])*d1-a[2]*d2)/dd:0; t=t<0?0:t>1?1:t; const v=[x-a[0]-d0*t,y-a[1]-d1*t,-a[2]-d2*t],d=Math.hypot(v[0],v[1],v[2]); return d<1e-5?hr+h.r:hr+h.r*d/invLen(h.m,v)-d }
const far=(h,x,y)=>{ const a=h.a,b=h.b,d0=b[0]-a[0],d1=b[1]-a[1],d2=b[2]-a[2],dd=d0*d0+d1*d1+d2*d2; let t=dd?((x-a[0])*d0+(y-a[1])*d1-a[2]*d2)/dd:0; t=t<0?0:t>1?1:t; return (x-a[0]-d0*t)**2+(y-a[1]-d1*t)**2+(a[2]+d2*t)**2 };
function odd(h,y,hr,seg,out){ let lo=Math.min(h.a[0],h.b[0])-1,hi=Math.max(h.a[0],h.b[0])+1; for(let i=0;i<50;i++){ const m1=lo+(hi-lo)*.382,m2=lo+(hi-lo)*.618; if(far(h,m1,y)<far(h,m2,y)) hi=m2; else lo=m1 } const x0=(lo+hi)/2,W=hr+h.r*h.k*3+4,mid=gap(h,x0,y,hr)>=0; const side=s=>{ const g=w=>gap(h,x0+s*w,y,hr)>=0; const N=40; let i=0; if(!mid){ while(i<=N&&!g(W*i/N)) i++; if(i>N) return null } let k=i; while(k<=N&&g(W*k/N)) k++; const cross=(a,b)=>{ for(let q=0;q<26;q++){ const m=(a+b)/2; if(g(m)===g(a)) a=m; else b=m } return (a+b)/2 }; return [i&&!mid?cross(W*(i-1)/N,W*i/N):0,cross(W*(k-1)/N,W*k/N)] };
  const L=side(-1),R=side(1); if(mid){ out.push([x0-L[1],x0+R[1]]); return } if(L) out.push([x0-L[1],x0-L[0]-seg]); if(R) out.push([x0+R[0]+seg,x0+R[1]]) }
// the body's touching stretches at height y, merged. lo0,hi0,lo1,hi1...
function body(H,y,hr,seg=5){ const L=[]; for(const h of H){ if(h.odd){ odd(h,y,hr,seg,L); continue } const q=hr+h.r*h.k,c=cut(h.a,h.b,q*q,y); if(c) L.push([c[0],c[1]]) } L.sort((a,b)=>a[0]-b[0]); const o=[]; for(const e of L){ const n=o.length; if(n&&e[0]<=o[n-1]) { if(e[1]>o[n-1]) o[n-1]=e[1] } else o.push(e[0],e[1]) } return o }
// ---------- sets of positions still in play ----------
// removes [a,b] from the list, returns how much was removed; got collects the pieces when asked for
function take(L,a,b,got){ if(!(b>a)) return 0; let m=0; for(let i=0;i<L.length;i+=2){ const lo=L[i],hi=L[i+1]; if(hi<=a||lo>=b) continue; const x=lo>a?lo:a,z=hi<b?hi:b; m+=z-x; if(got) got.push(x,z); if(lo<x&&hi>z){ L.splice(i,2,lo,x,z,hi); i+=2 } else if(lo<x) L[i+1]=x; else if(hi>z) L[i]=z; else { L.splice(i,2); i-=2 } } return m }
// positions not yet touched when the press comes. off(n,h) = how far hitbox h trails on frame n
const K=17;
function before(S,T,key,y,hr,P,cache){ const x=T[key].x,L=[x-70,x+70]; for(let n=-K;n<0;n++){ const e=T[key+n]; if(!e) continue; const yk=y+1000*P.v; let U=cache&&e.u&&e.u.get(yk); if(!U){ if(!e.H){ S.body(e); e.H=prep(S,e.hb,e.hy) } U=body(e.H,y,hr,P.v); if(cache) (e.u||(e.u=new Map())).set(yk,U) } if(!U.length) continue; for(let h=0;h<P.n;h++){ if(!P.live(n)) continue; const o1=P.off(n,h),o0=P.off(n-1,h); for(let i=0;i<U.length;i+=2) take(L,U[i]-P.v*n+o1,U[i+1]-P.v*(n-1)+o0) } } return L }
// laser with its beam at full length, or k frames old on the press frame
const beam=k=>{ const z=n=>k===undefined?3:Math.min(3,Math.max(0,k+n)*5/11.25); return {n:4,v:5,r:1.1718,dmg:3,live:n=>k===undefined||k+n>=1,off:(n,h)=>k!==undefined&&k+n<1?LASER.off[h]*z(1-k)-5*(1-k-n):LASER.off[h]*z(n)} };
// shield frames as shapes: centre, scale and body per frame
function frames(S,T,key,o){ const c=guard(S,T,key,o); const F=[]; F.x0=0; for(let j=0;j<3;j++){ const g=S.guardFrame(c,j); if(!j) F.x0=f(g.x-c.px); const a=[[1,0,0],[0,1,0],[.7,.7,0],[-.7,.7,0],[0,.7,.7]].map(v=>sig(g.m,v)); F.push({c:g.c,k:a[0],H:prep(S,g.hb),m:S.flat||Math.max(...a)/Math.min(...a)>1.0005?g.m:null}) } return F }
// shield sizes for one way of pressing: per frame [size, normal shield up, reflecting], and whether it survives the hit
function press(S,tech,hp,dmg=3){ const Q=S.shieldSeq(tech,false,hp),o=[]; for(let j=0;j<3;j++) o.push({s:Q[j].s,sh:Q[j].sh,refl:Q[j].refl,broke:Q[j].broke}); o.ok=dmg<=Q[tech.startsWith('adt')?1:0].max; o.last=tech.startsWith('adt')?2:1; return o }
// a stretched shield: for each distance left and right of its centre, the size it needs to reach that far. Worked out once per frame and height, then read off for every shield size
const STEP=.2,NW=130; function table(g,y,hr){ const k=y+'|'+hr,M=g.tab||(g.tab=new Map()); let t=M.get(k); if(t) return t; t=[-1,1].map(s=>{ const o=new Float64Array(NW); for(let i=0;i<NW;i++){ const v=[s*i*STEP,y-g.c[1],-g.c[2]],d=Math.hypot(v[0],v[1],v[2]); o[i]=d<1e-6?0:Math.max(0,(d-hr)*invLen(g.m,v)/d) } return o }); M.set(k,t); return t }
function ring(t,s,seg,X){ const o=[],R=t.map(S=>{ let k=NW-1; while(k>=0&&S[k]>s) k--; if(k<0) return null; const hi=k===NW-1?k*STEP:(k+(s-S[k])/(S[k+1]-S[k]))*STEP; let i=0; while(S[i]>s) i++; return [i?(i-(s-S[i])/(S[i-1]-S[i]))*STEP:0,hi,i===0] }); if(R[0]&&R[1]&&R[0][2]){ o.push([X-R[0][1],X+R[1][1]]); return o } if(R[0]) o.push([X-R[0][1],X-R[0][0]-seg]); if(R[1]) o.push([X+R[1][0]+seg,X+R[1][1]]); return o }
// how many units of positions reflect. L0 = positions still in play, U = body stretches per shield frame
function reflect(L0,F,U,q,y,P,got){ if(!q.ok) return 0; const L=L0.slice(); let m=0; for(let j=0;j<=q.last;j++){ const e=q[j],g=F[j]; if(e.broke||!L.length) break; const dy=y-g.c[1],d2=dy*dy+g.c[2]*g.c[2],R=P.r+g.k*e.s,B=P.r+.75*g.k*e.s,wR=R*R-d2,wB=B*B-d2,cR=20+P.r,cB=15+P.r,ay=Math.max(Math.abs(dy),Math.abs(g.c[2])),sR=wR>0&&ay<=cR?Math.min(cR,Math.sqrt(wR)):-1,sB=wB>0&&ay<=cB?Math.min(cB,Math.sqrt(wB)):-1, /* the game first throws out anything outside a box 20 units around the shield (15 for the reflecting part), which trims Bowser's largest ones */X=g.c[0],u=U[j]; let fB=null,fR=null; if(g.m){ const t=table(g,y,P.r); if(e.refl) fB=ring(t,.75*e.s,P.v,X); if(e.sh) fR=ring(t,e.s,P.v,X) }
    for(let h=0;h<P.n;h++){ if(!P.live(j)) continue; const lo=-P.v*j+P.off(j,h),hi=-P.v*(j-1)+P.off(j-1,h); if(g.m){ if(fB) for(const w of fB) m+=take(L,w[0]+lo,w[1]+hi,got); if(fR) for(const w of fR) take(L,w[0]+lo,w[1]+hi) } else { if(e.refl&&sB>0) m+=take(L,X-sB+lo,X+sB+hi,got); if(e.sh&&sR>0) take(L,X-sR+lo,X+sR+hi) } for(let i=0;i<u.length;i+=2) take(L,u[i]+lo,u[i+1]+hi) } } return m }
G.SW={load,Play,idle,crouch,dash,walk,run,turn,landing,teeter,guard,frames,press,reflect,before,body,prep,beam,cut,take,LASER,range,sig,odd};
})(self);
// the bulk simulator for projectiles that rise, fall or home in. A flight is a list of frames [x, y, hitbox radius, can be reflected, first frame],
// mirrored so it travels towards +x. For every press frame it works out the whole stretch of sideways shifts of the flight that reflect
(function(G){'use strict'; const W=G.SW,{cut,take}=W;
// shifts for which a hitbox of radius r moving from p to q touches the bar a-b (radius rb)
const E2=[0,0]; function sweep(a,b,rb,p,q,r){ const R=(r+rb)*(r+rb),dy=q[1]-p[1],dx=q[0]-p[0]; if(Math.abs(dy)<1e-6){ const c=cut(a,b,R,p[1]); if(!c) return null; E2[0]=c[0]-Math.max(p[0],q[0]); E2[1]=c[1]-Math.min(p[0],q[0]); return E2 }
  let lo=1e9,hi=-1e9,sl=0,sh=0; const at=(s,k)=>{ const c=cut(a,b,R,p[1]+dy*s); return c?c[k]-p[0]-dx*s:null }; const N=8; for(let i=0;i<=N;i++){ const s=i/N,c=cut(a,b,R,p[1]+dy*s); if(!c) continue; const x=p[0]+dx*s; if(c[0]-x<lo){ lo=c[0]-x; sl=s } if(c[1]-x>hi){ hi=c[1]-x; sh=s } } if(lo>hi) return null;
  for(const k of [0,1]){ let s0=k?sh:sl,h=.5/N; for(let i=0;i<4;i++){ for(const s of [s0-h,s0+h]){ if(s<0||s>1) continue; const v=at(s,k); if(v===null) continue; if(k?v>hi:v<lo){ if(k) hi=v; else lo=v; s0=s } } h/=2 } } E2[0]=lo; E2[1]=hi; return E2 }
// Stretched shapes (Jigglypuff and Kirby when they squash down): how thick they are depends on the direction of the contact. The game measures it between the nearest points of the flight and the shape.
// For every sideways shift: how big the shape has to be to touch. Then reach() reads off the stretches for one size
const STEP=.4; let HT=0,HD=0; // where a point is nearest to a bar, and how far away (squared)
const near=(ax,ay,az,ux,uy,uz,uu,x,y,z)=>{ let t=-(ux*(ax-x)+uy*(ay-y)+uz*(az-z))/uu; t=t>1?1:t<0?0:t; const i=ax+ux*t-x,j=ay+uy*t-y,k=az+uz*t-z; HD=i*i+j*j+k*k; HT=t };
// the same steps as closest() and overlap() in simulator/js/trial.js, written out because this runs millions of times
function need(a,b,m,p,q,hr,top){ const M0=m[0],M1=m[1],M2=m[2],M4=m[4],M5=m[5],M6=m[6],M8=m[8],M9=m[9],M10=m[10],a0=M5*M10-M6*M9,b0=M6*M8-M4*M10,c0=M4*M9-M5*M8,det=M0*a0+M1*b0+M2*c0,a1=M2*M9-M1*M10,a2=M1*M6-M2*M5,b1=M0*M10-M2*M8,b2=M2*M4-M0*M6,c1=M1*M8-M0*M9,c2=M0*M5-M1*M4;
  const far=Math.hypot(M0,M1,M2)*top+hr+STEP,tall=Math.hypot(M4,M5,M6)*top+hr; /* how far a shape of size top reaches sideways and up */ if(Math.min(p[1],q[1])-tall>Math.max(a[1],b[1])||Math.max(p[1],q[1])+tall<Math.min(a[1],b[1])) return null;
  const ax=a[0],ay=a[1],az=a[2],ux=b[0]-ax,uy=b[1]-ay,uz=b[2]-az,C=ux*ux+uy*uy+uz*uz,dx=q[0]-p[0],dy=q[1]-p[1],A=dx*dx+dy*dy,B=dx*ux+dy*uy,den=A*C-B*B,z0=v=>v<1e-5&&v>-1e-5,pC=z0(C),pA=z0(A),pD=z0(den),lo=Math.min(ax,b[0])-Math.max(p[0],q[0])-far,hi=Math.max(ax,b[0])-Math.min(p[0],q[0])+far,n=Math.ceil((hi-lo)/STEP)+1,o=new Float64Array(n);
  for(let i=0;i<n;i++){ const X=p[0]+lo+i*STEP,Y=p[1],wx=X-ax,wy=Y-ay,wz=-az,D=dx*wx+dy*wy; let s,t;
    if(pC){ t=0; if(pA) s=0; else { s=-D/A; s=s>1?1:s<0?0:s } } else if(pD){ const mx=ax+.5*ux,my=ay+.5*uy,g=(X-mx)**2+(Y-my)**2,h=(X+dx-mx)**2+(Y+dy-my)**2; if(g<h){ s=0; near(ax,ay,az,ux,uy,uz,C,X,Y,0) } else { s=1; near(ax,ay,az,ux,uy,uz,C,X+dx,Y+dy,0) } t=HT }
    else { const E=ux*wx+uy*wy+uz*wz; s=(B*E-C*D)/den; t=(A*E-B*D)/den; if(s>1||s<0||t>1||t<0){ const s1=s<0?0:1,t2=t<0?0:1; near(ax,ay,az,ux,uy,uz,C,X+dx*s1,Y+dy*s1,0); const d1=HD,h1=HT; near(X,Y,0,dx,dy,0,A,ax+ux*t2,ay+uy*t2,az+uz*t2); if(d1<HD){ s=s1; t=h1 } else { s=HT; t=t2 } } }
    const vx=X+dx*s-ax-ux*t,vy=Y+dy*s-ay-uy*t,vz=-az-uz*t,d=Math.sqrt(vx*vx+vy*vy+vz*vz); if(d<=hr||d<1e-5){ o[i]=0; continue } const x=a0*vx+a1*vy+a2*vz,y=b0*vx+b1*vy+b2*vz,z=c0*vx+c1*vy+c2*vz; o[i]=(d-hr)*Math.sqrt(x*x+y*y+z*z)/Math.abs(det)/d } return {lo,o} }
const big=Q=>{ let m=0; for(const q of Q) for(const p of q) if(p.s>m) m=p.s; return m }; // the largest shield among these presses
function reach(w,s,out=[]){ if(!w) return out; const {lo,o}=w; let on=false; for(let i=0;i<o.length;i++){ const t=o[i]<=s; if(t===on) continue; const x=i?lo+(i-1+(s-o[i-1])/(o[i]-o[i-1]))*STEP:lo; out.push(x); on=t } if(on) out.push(lo+(o.length-1)*STEP); return out }
const seg=(f,i)=>{ const q=f[i]; if(!q||i<0) return null; const p=f[i-1]; return {p:q[4]||!p?q:p,q,r:q[2],refl:q[3]} };
function body(H,s,dx,L){ for(const h of H){ if(h.odd){ for(const x of reach(need(h.a,h.b,h.m,s.p,s.q,s.r,h.r),h.r)) L.push(x+dx); continue } const c=sweep(h.a,h.b,h.r*h.k,s.p,s.q,s.r); if(c) L.push(c[0]+dx,c[1]+dx) } }
const bodyAt=(S,e)=>{ if(!e.H){ S.body(e); e.H=W.prep(S,e.hb,e.hy) } return e.H };
// e = {T,key,o}: what the defender does. f = flight. m = flight frame of the press. vd = the defender's speed. Q = ways of pressing. Returns, for each, the list of shifts that reflect.
// Shifts are counted from the flight's recorded place on frame m0, so different press frames can be added up
function presses(S,e,f,m,Q,F,m0,ref,lim,B){ const T=e.T,vd=T[e.key-1].gv,off=ref-vd*(m-m0); let L=[-lim,lim]; for(let n=-16;n<0;n++){ const s=seg(f,m+n); if(!s) continue; const t=T[e.key+n]; if(!t) continue; const own=e.real||n>=-3,u=own?t:T[Math.max(0,e.key-4)],kk=own?(m+n)*32-n:(m+n)*32+31; let c=B.get(kk); if(!c){ c=[]; body(bodyAt(S,u),s,-u.x,c); B.set(kk,c) } for(let i=0;i<c.length;i+=2) take(L,c[i]+t.x-off,c[i+1]+t.x-off) } if(!L.length) return null;
  const C=[],top=F.some(g=>g.m)?big(Q):0; for(let j=0;j<3;j++){ const s=seg(f,m+j); if(!s){ C.push(null); continue } const b=[]; body(F[j].H,s,-off,b); C.push({s,b,g:F[j].m?need(F[j].c,F[j].c,F[j].m,s.p,s.q,s.r,top):null,m:F[j].m}) }
  return Q.map(q=>{ const got=[]; if(!q.ok) return got; const l=L.slice(); for(let j=0;j<=q.last;j++){ const c=C[j],g=F[j],p=q[j]; if(p.broke) break; if(!c) continue; const z=p.s*g.k; if(c.m){ if(p.refl&&c.s.refl){ const w=reach(c.g,.75*p.s); for(let i=0;i<w.length;i+=2) take(l,w[i]-off,w[i+1]-off,got) } if(p.sh){ const w=reach(c.g,p.s); for(let i=0;i<w.length;i+=2) take(l,w[i]-off,w[i+1]-off) } for(let i=0;i<c.b.length;i+=2) take(l,c.b[i],c.b[i+1]); continue } if(p.refl&&c.s.refl){ const w=sweep(g.c,g.c,.75*z,c.s.p,c.s.q,c.s.r); if(w) take(l,w[0]-off,w[1]-off,got) } if(p.sh){ const w=sweep(g.c,g.c,z,c.s.p,c.s.q,c.s.r); if(w) take(l,w[0]-off,w[1]-off) } for(let i=0;i<c.b.length;i+=2) take(l,c.b[i],c.b[i+1]) } return got }) }
const inside=(g,a,b)=>{ let m=0; for(let i=0;i<g.length;i+=2){ const x=Math.max(a,g[i]),y=Math.min(b,g[i+1]); if(y>x) m+=y-x } return m };
// average number of working frames when the flight comes in where it really did (give or take half a frame of its own movement)
function real(S,e,f,Q,m0,x0){ const F=e.F||W.frames(S,e.T,e.key,e.o),ref=e.T[e.key-1].x+F.x0+(x0||0),v=f[m0]&&f[m0-1]?Math.abs(f[m0][0]-f[m0-1][0]):2,d=Math.max(1,v/2),out=Q.map(()=>0),B=new Map(); for(let m=Math.max(1,m0-15);m<=m0+15;m++){ if(!f[m]&&!f[m+1]&&!f[m+2]) continue; const r=presses(S,e,f,m,Q,F,m0,ref,d+.01,B); if(r) r.forEach((g,i)=>{ out[i]+=inside(g,-d,d)/(2*d) }) } return out }
// the same flight slid to every distance at which it would hit somebody who does nothing. Split by the frame (and so the height) it would hit on
function slide(S,e,f,Q,m0){ const F=W.frames(S,e.T,e.key,e.o),ref=e.T[e.key-1].x+F.x0,vd=e.T[e.key-1].gv,H=bodyAt(S,e.T[e.key-1]),px=e.T[e.key-1].x,P=[]; let L=[-150,150]; for(let m=1;m<f.length;m++){ const s=seg(f,m); if(!s) continue; const c=[],got=[]; body(H,s,-px,c); for(let i=0;i<c.length;i+=2) take(L,c[i]+vd*(m-m0),c[i+1]+vd*(m-m0),got); if(got.length&&m>=9&&f[m][3]) P.push({m,got,y:(s.p[1]+s.q[1])/2,vx:s.q[0]-s.p[0],vy:s.q[1]-s.p[1],n:got.reduce((a,v,i)=>a+(i&1?v:-v),0),w:Q.map(()=>0)}) }
  if(!P.length) return P; const lo=P[0].m-14,hi=P[P.length-1].m+2,B=new Map(); for(let m=Math.max(1,lo);m<=Math.min(f.length-1,hi);m++){ const r=presses(S,e,f,m,Q,F,m0,ref,150,B); if(!r) continue; r.forEach((g,i)=>{ if(g.length) for(const p of P) for(let k=0;k<p.got.length;k+=2) p.w[i]+=inside(g,p.got[k],p.got[k+1]) }) } return P }
G.ARC={need,reach,big,sweep,presses,real,slide};
})(self);
// the match-weighted table: every real situation from the replays, played out by every character with every technique
(function(G){'use strict'; const W=G.SW; const ADT=[43,49,55,61,67,73,79,85,91,94,100,107,114,121,128,134,140];
// Fox's laser: the same kind of beam, 7 units a frame, three hitboxes instead of four
const FOXB=k=>{ const O=W.LASER.off,z=n=>k===undefined?3:Math.min(3,Math.max(0,k+n)*7/11.25); return {n:3,v:7,r:1.1718,dmg:3,live:n=>k===undefined||k+n>=1,off:(n,h)=>k!==undefined&&k+n<1?O[h]*z(1-k)-7*(1-k-n):O[h]*z(n)} };
// rows: situations against a level laser. from = how far in front of the defender it was fired
async function match(c,rows,fox){ const v=fox?7:5,mk=fox?FOXB:W.beam; const S=G.SS&&G.SS[c]||((G.SS||(G.SS={}))[c]=await W.load(c)); S.place(0); const T=['digital','zps',...ADT.map(v=>'adt'+v)],out=new Float32Array(rows.length*T.length); rows.forEach((q,i)=>{ const z=G.SIT.state(S,q),F=W.frames(S,z.T,z.key,z.o),age=Math.max(1,Math.round((-9-q.from)/v+1)),P=mk(age<9?age:undefined),hp=Math.max(1,q.hp),k=Math.round(hp*2)/2,Q=S['Q'+k]||(S['Q'+k]=T.map(t=>W.press(S,t,k))),y=Math.round(q.y*1e4)/1e4,L=W.before(S,z.T,z.key,y,P.r,P,!fox); if(!L.length) return; const U=F.map(g=>W.body(g.H,y,P.r,P.v)),rel=P.v-z.T[z.key-1].gv; Q.forEach((p,t)=>out[i*T.length+t]=W.reflect(L,F,U,p,y,P)/rel) }); return out }
// windows at every height, for a level laser of either kind. Returns posture x height x technique
async function heights(c,posts,hs,techs,hp,fox){ const S=G.SS&&G.SS[c]||((G.SS||(G.SS={}))[c]=await W.load(c)); S.place(0); const P=fox?FOXB():W.beam(),Q=techs.map(t=>W.press(S,t,hp)),n=Q.length,out=new Float32Array(posts.length*hs.length*n); posts.forEach((p,a)=>{ for(const e of G.GRID.POST[p](S)){ const fr=W.frames(S,e.T,e.key,e.o); hs.forEach((y,i)=>G.GRID.windows(S,e,y,P,Q,out,(a*hs.length+i)*n,e.w,fr)) } }); return out }
G.MATCH={match,ADT,FOXB,heights};
})(self);
// the match-weighted table for everything that is not Falco's laser: every real approach, played out by every character with every technique
(function(G){'use strict'; const W=G.SW,TT=['digital','zps',...G.MATCH.ADT.map(v=>'adt'+v)];
async function arcs(c,rows){ const S=G.SS&&G.SS[c]||((G.SS||(G.SS={}))[c]=await W.load(c)); S.place(0); const out=new Float32Array(rows.length*TT.length); rows.forEach((q,i)=>{ const z=G.SIT.state(S,q),k=Math.round(Math.max(1,q.hp)*2)/2,d=q.dmg||3,Q=S['A'+k+'|'+d]||(S['A'+k+'|'+d]=TT.map(t=>W.press(S,t,k,d))); const r=G.ARC.real(S,z,q.f,Q,16,0); r.forEach((v,t)=>out[i*TT.length+t]=v) }); return out }
// every part of the body and shield: each real flight moved to every distance where it would hit, by the height it hits at.
// Returns [flight, height, sideways speed, vertical speed, share of distances, ...working frames per way of pressing]
const ST=['digital','zps','adt49','adt94'],SH=[60,50,40,30,20,10];
async function slides(c,post,rows){ const S=G.SS&&G.SS[c]||((G.SS||(G.SS={}))[c]=await W.load(c)); S.place(0); const all=G.GRID.POST[post](S),n=all.length,pick=(n<=4?all:[0,1,2,3].map(i=>all[Math.floor((i+.5)*n/4)])),o=[]; rows.forEach((q,i)=>{ const dm=q.dmg||3,Q=S['S'+dm]||(S['S'+dm]=ST.flatMap(t=>SH.map(h=>W.press(S,t,h,dm)))); for(const e of pick) for(const p of G.ARC.slide(S,e,q.f,Q,16)) if(p.n>.05) o.push([i,p.y,p.vx,p.vy,p.n,...p.w.map(v=>v/p.n)]) }); return Float32Array.from(o.flat()) }
G.ARCS={arcs,TT,slides,ST,SH};
})(self);
// A real moment played by any character, from the recorded frames before the press and not just the last one: what they did for up to 70 frames, how they moved, the stick after the press.
// The same character gets the recording itself. Another character does the same things in the same order, with their own animations, speeds and slides.
(function(G){'use strict'; const W=G.SW,{f}=G.PSE,{mv,concat}=G.PSS,K=17;
const LOOP=new Set([2,3,4,5,6,7,8,9,13,31,32,33]),SLIDE=s=>s===14||s===18||s>=39&&s<=43||s>=70&&s<=74;
const ST=0,ID=1,FR=2,GV=3,X=4,Y=5,FACE=6,LAG=7,SX=8,SY=9,Z=10,SAFE=12; // SAFE: 1 or 2 = can't be hit (just left a ledge or respawned, for example)
// the recording, turned so that the projectile flies towards +x
const turned=q=>{ if(q.R) return q.R; const D=q.D; return q.R=q.rows.map(r=>r?[r[0],r[1],r[2],r[3]*D,r[4]*D,r[5],r[6]*D,r[7],r[8]*D,r[9],r[10]*D,r[11],r[12]]:0) };
const slow=(k,p,v)=>{ const a=Math.abs(v),q=a>k.walk?f(k.fric*p(0x6C)):k.fric; return a<=q?0:f(v-Math.sign(v)*q) };
// how far somebody slides on the three frames after the press
const slides=(k,p,gv,dash)=>{ let v=Math.max(-k.term,Math.min(k.term,gv)); if(dash) v=f(v-f(v*p(0x54))); return [0,1,2].map(()=>v=slow(k,p,v)) };
const kin=Ch=>Ch.kin||(Ch.kin={fric:Ch.fric,walk:Ch.walkMax,term:Ch.F(0x138),burst:Ch.F(0x12C),a:Ch.F(0x130),b:Ch.F(0x134)});
// the recorded actions for another character. A = who really did it: {len: animation lengths, kin}
function translate(S,q,A){ const Ch=S.Ch,R=turned(q),H=R.length-3,p=Ch.pcd,k=kin(Ch),o=R.map(r=>r?r.slice():0),len=id=>S.R.has(id)?Ch.A[id].frames:0,other=q.who!==undefined&&q.who!==Ch.name;
  for(let i=H-1;i>=0;i--){ const r=R[i]; if(!r) break; let id=r[ID]; if(id>=3&&id<=6&&!len(id)) id=2; if(r[ST]>=341&&other){ const nx=o[i+1],L=len(2); o[i][ST]=14; o[i][ID]=2; o[i][FR]=i<H-1&&nx&&nx[ID]===2&&nx[ST]===14?(nx[FR]-1+L)%L:0; continue } // a special move belongs to one character: anybody else just stands
    const L=len(id),LA=A.len[r[ID]]||L; o[i][ID]=id; if(!L) continue; const nx=R[i+1],on=i<H-1&&nx&&nx[ST]===r[ST]&&nx[ID]===r[ID]&&o[i+1][FR]!==undefined;
    if(r[ID]>=2&&r[ID]<=5||r[ID]===31){ if(on&&nx[FR]>r[FR]){ let v=o[i+1][FR]-(nx[FR]-r[FR]); o[i][FR]=v<0?v+L:v } else o[i][FR]=r[FR]*L/LA }
    else if(LOOP.has(r[ID])) o[i][FR]=r[FR]*L/LA; else if([10,12,30].includes(r[ID])) o[i][FR]=Math.min(r[FR],L-1); else o[i][FR]=L===LA?r[FR]:r[FR]*L/LA }
  let was=0,g=0; for(let i=0;i<H;i++){ const r=R[i]; if(!r){ was=0; continue } const s=r[ST],ws=was?was[ST]:-1,dashing=s===20||s===21; let move=null;
    if(dashing){ const fresh=s===20&&was&&(ws!==20||r[FR]<was[FR]); if(fresh){ move=g; g=g*r[FACE]<0?f(g+f(r[FACE]*k.burst)):f(r[FACE]*k.burst) } else if(!was||ws!==20&&ws!==21) g=f(r[GV]/A.kin.term*k.term); else { const sx=r[SX]; if(!sx) g=S.accel(g,0,0,0)||0,g=Math.abs(g)<=f(k.fric*p(0x60))?0:f(g-Math.sign(g)*f(k.fric*p(0x60))); else { let ac=f(f(sx*k.a)+(sx>0?k.b:-k.b)); const goal=f(sx*k.term); if(s===21){ const z=g/goal; if(z>0&&z<1) ac=f(ac*f(f(1-z)*p(0x5C))) } g=S.accel(g,ac,goal,f(k.fric*p(0x60))) } } }
    else if(s>=15&&s<=17) g=f(r[GV]/A.kin.walk*k.walk); else if(s===18&&ws===20) g=slow(k,p,f(g-f(g*p(0x54)))); // turning straight out of a dash takes most of the speed away
    else if(SLIDE(s)&&was&&(SLIDE(ws)||ws>=15&&ws<=21)) g=slow(k,p,g); else g=r[GV];
    o[i][GV]=g; o[i].move=move===null?g:move; was=r }
  for(let i=H-2;i>=0;i--) if(o[i]&&o[i+1]) o[i][X]=o[i+1][X]-o[i+1].move;
  const dash=R[H-1][ST]===20,mine=slides(k,p,o[H-1][GV],dash),his=slides(A.kin,p,R[H-1][GV],dash); let x=0; for(let j=0;j<3;j++){ const a=R[H+j],b=R[H+j-1]; let push=a&&b&&!(q.stop<j)?a[X]-b[X]-his[j]:0; if(Math.abs(push)>1.2) push=0; x=f(x+mine[j]+push); o[H+j]=a?a.slice():(o[H+j-1]||o[H-1]).slice(); o[H+j][X]=x }
  return o }
// {T,key,F}: the frames before the press and the three shield frames, like the timelines in sweep.js. A left out = the same character
function make(S,q,A){ const Ch=S.Ch,own=!A,R=own?turned(q):translate(S,q,A),H=R.length-3,y0=S.y; const g={has:(i,k)=>k>=0&&!!R[k],st:(i,k)=>R[k][ST],anim:(i,k)=>R[k][ID],fr:(i,k)=>f(R[k][FR]),gv:(i,k)=>R[k][GV],x:(i,k)=>R[k][X],y:(i,k)=>R[k][Y],face:(i,k)=>R[k][FACE],lag:(i,k)=>R[k][LAG],depth:(i,k)=>R[k][Z]};
  // the pose already has swinging parts (Fox's tail) where they were on that frame. dy.S is where they go next
  const T=Array(K).fill(null),B=S.R.before(g,0,H,{log:{push:e=>{ const k=e[0]; if(k<-K) return; const dy=e[8],r=R[H+k]; T[K+k]={A:e[7].clone(),act:r[ST],x:r[X],y:r[Y],z:r[Z],gv:r[GV],face:S.R.points(g,0,H+k),fr:r[FR],safe:r[SAFE]} }}}); if(!B.A){ S.y=y0; return null }
  for(const e of T) if(e){ if(e.safe){ e.H=[]; continue } S.y=e.y; const P=S.root(e.A.clone(),e.x,e.face,e.z); for(let a=0;a<3;a++) P.s[3*Ch.sb+a]=1; Ch.has=[]; const M=Ch.world(P,0,0,0); e.hb=S.hurt(M); if(S.hyb&&(e.act===14||e.act===40)&&e.face<0) e.hy={c:mv(M[S.hyb],[0,0,0]),m:Float32Array.from(M[S.hyb])}; e.H=W.prep(S,e.hb,e.hy) }
  const last=R[H-1]; T.push({x:last[X],gv:last[GV]}); if(!T[K-1]) T[K-1]={x:last[X],gv:last[GV],H:[]};
  const g0=Ch.guardEnter(B.A.clone()),F=[]; let dS=B.G; const stop=own?Math.max(0,q.stop??9):9,at=j=>{ let r=Math.min(j,stop); while(r&&!R[H+r]) r--; return R[H+r]||last }; F.x0=at(0)[X];
  for(let j=0;j<3;j++){ const r=at(j),u=at(Math.max(0,j-1)),face=at(0)[FACE]; S.y=r[Y]; Ch.guardStep(g0,j>=Ch.N?1:f(j/Ch.N),u[SX],u[SY],face); const P=S.root(g0.P,r[X],face,r[Z]); if(dS) Ch.dynPut(dS,P); for(let a=0;a<3;a++) P.s[3*Ch.sb+a]=1; Ch.has=[]; const M=Ch.world(P,0,0,0); if(dS) dS=Ch.dynStep(dS,M,S.y); const m=S.flat?concat(S.flat,M[Ch.sb],new Float32Array(12)):Float32Array.from(M[Ch.sb]),a=[[1,0,0],[0,1,0],[.7,.7,0],[-.7,.7,0],[0,.7,.7]].map(v=>W.sig(m,v)); F.push({c:mv(M[Ch.sb],[0,0,0]),k:a[0],H:at(0)[SAFE]?[]:W.prep(S,S.hurt(M)),m:S.flat||Math.max(...a)/Math.min(...a)>1.0005?m:null}) }
  S.y=y0; return {T,key:K,F,real:true} }
// every real moment, played out by character c with every technique: the average number of frames that work. A = every character's animation lengths and speeds (real_kin.json).
// q.y = height of a level laser (Falco's, or Fox's with q.fox) and q.from = how far in front of the defender it was fired; q.f = the flight of anything else
async function run(c,rows,A){ const S=G.SS&&G.SS[c]||((G.SS||(G.SS={}))[c]=await W.load(c)); S.place(0); const T=G.ARCS.TT,out=new Float32Array(rows.length*T.length); rows.forEach((q,i)=>{ const z=make(S,q,A[q.who]),hp=Math.max(1,q.hp),at=i*T.length; if(!z){ out.fill(NaN,at,at+T.length); return }
  if(q.f){ G.ARC.real(S,z,q.f,T.map(t=>W.press(S,t,hp,q.dmg||3)),16,0).forEach((v,t)=>out[at+t]=v); return }
  const v=q.fox?7:5,age=Math.max(1,Math.round((-9-q.from)/v+1)),P=(q.fox?G.MATCH.FOXB:W.beam)(age<9?age:undefined),y=Math.round(q.y*1e4)/1e4,L=W.before(S,z.T,z.key,y,P.r,P); if(!L.length) return; const U=z.F.map(g=>W.body(g.H,y,P.r,P.v)),rel=P.v-z.T[z.key-1].gv; T.forEach((t,k)=>out[at+k]=W.reflect(L,z.F,U,W.press(S,t,hp),y,P)/rel) }); return out }
// the same moments with the shield at other healths: run() for each value in HP. Everything but the shield's size stays as it was. Returns moments x HP x techniques
async function healths(c,rows,A,HP,TT){ const S=G.SS&&G.SS[c]||((G.SS||(G.SS={}))[c]=await W.load(c)); S.place(0); const n=HP.length*TT.length,out=new Float32Array(rows.length*n),PQ=new Map(),presses=dmg=>{ let Q=PQ.get(dmg); if(!Q) PQ.set(dmg,Q=HP.flatMap(h=>TT.map(t=>W.press(S,t,h,dmg)))); return Q };
  rows.forEach((q,i)=>{ const z=make(S,q,A[q.who]),at=i*n; if(!z){ out.fill(NaN,at,at+n); return }
    if(q.f){ G.ARC.real(S,z,q.f,presses(q.dmg||3),16,0).forEach((v,t)=>out[at+t]=v); return }
    const v=q.fox?7:5,age=Math.max(1,Math.round((-9-q.from)/v+1)),P=(q.fox?G.MATCH.FOXB:W.beam)(age<9?age:undefined),y=Math.round(q.y*1e4)/1e4,L=W.before(S,z.T,z.key,y,P.r,P); if(!L.length) return; const U=z.F.map(g=>W.body(g.H,y,P.r,P.v)),rel=P.v-z.T[z.key-1].gv; presses(3).forEach((p,k)=>out[at+k]=W.reflect(L,z.F,U,p,y,P)/rel) }); return out }
G.REAL={make,translate,turned,kin,run,healths};
})(self);
