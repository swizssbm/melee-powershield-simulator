// Falco's sideways movement during a short hop, by the game's own rules and numbers, and where his laser would have come out had he picked another of the 49 timings or drifted another way.
// Directions here: + is towards where the laser flies. Frame 1 is his first frame in the air, frame 0 the last one of jumpsquat
(function(G){'use strict'; const f=Math.fround,MUL=f(.05),BASE=f(.02),MAX=f(.83),FRIC=f(.02),PUSH=f(.7),TOP=f(1.7);
// speed on the first frame in the air: the ground speed plus the stick on the last frame of jumpsquat
const jump=(gv,sx)=>{ const v=f(gv+f(sx*PUSH)); return Math.abs(v)>TOP?Math.sign(v)*TOP:v };
const slow=v=>Math.abs(v)<=FRIC?0:f(v-Math.sign(v)*FRIC);
// speed on the next frame in the air
const step=(v,sx)=>{ const goal=f(sx*MAX); if(!goal) return slow(v); let a=f(f(sx*MUL)+(sx>0?BASE:-BASE)); if(!(v*a<0)){ if(a>0){ if(f(v+a)>goal){ a=-FRIC; if(f(v+a)<goal) a=f(goal-v) } } else if(f(v+a)<goal){ a=FRIC; if(f(v+a)>goal) a=f(goal-v) } } return f(v+a) };
// ---------- the 49 timings: B on frame b, fast fall on frame ff (0 = not before the laser), y = the laser's height. Two heights can be made in two ways ----------
const L=G.PSD.lasers,TIM=Object.keys(L).map(i=>({id:+i,b:L[i].b,ff:L[i].ff||0,y:L[i].y})).concat([{id:35,b:13,ff:0,y:L[35].y},{id:47,b:14,ff:25,y:L[47].y}]).sort((a,b)=>a.b-b.b||(a.ff||99)-(b.ff||99)),GUN=[14.6402,9.3127];
// how high Falco is on every frame until he is back on the floor
const rise=t=>{ const y=[0]; let v=f(1.9),h=0; for(let k=1;k<60;k++){ if(k>1) v=t.ff&&k>=t.ff?-3.5:Math.max(-3.1,f(v-f(.17))); h+=v; y.push(h) } return y }; for(const t of TIM) t.h=rise(t);
// ---------- floors: the main floor from end to end as [x, y] corners, and Fountain's moving platforms ----------
const FLOOR={2:[[-63.348,.624],[-53.584,.624],[-51.261,.003],[51.261,.003],[53.584,.624],[63.348,.624]],3:[[-87.75,0],[87.75,0]],8:[[-56,-3.5],[-39.2,0],[39.2,0],[56,-3.5]],28:[[-77.271,.009],[77.271,.009]],31:[[-68.4,0],[68.4,0]],32:[[-85.566,0],[85.566,0]]};
const floor=(st,x)=>{ const F=FLOOR[st]; for(let i=1;i<F.length;i++) if(x>=F[i-1][0]&&x<=F[i][0]) return F[i-1][1]+(F[i][1]-F[i-1][1])*(x-F[i-1][0])/(F[i][0]-F[i-1][0]); return null };
const flat=(st,x)=>{ const F=FLOOR[st]; for(let i=1;i<F.length;i++) if(x>=F[i-1][0]&&x<=F[i][0]) return F[i-1][1]===F[i][1]; return false };
// ---------- which way a laser comes out: a push of the stick the other way less than 20 frames before B turns him round ----------
const turns=(s,b,face)=>{ let last=0,at=-99; for(let k=b-20;k<=b;k++){ const v=s(k),w=s(k-1); if(v>=.25&&w<.25){ last=1; at=k } else if(v<=-.25&&w>-.25){ last=-1; at=k } } return b-at<20&&last===-face };
// ---------- the four ways to drift. Each gives the sideways stick on frame k for one timing, or null when that timing makes no sense ----------
const WAYS=['neutral','back','forward','real'];
// the real jump, moved to another timing. o.s(k) = the real stick, o.b = the real B frame, o.f = the real fast fall frame (0 = never), o.lead = frames before it on which the stick was already on its way down, o.end = his last frame in the air
const retime=(o,t)=>{ const at=k=>o.s(Math.max(0,Math.min(o.end,k))),{b,ff}=t,b0=o.b,f0=o.f,hold=f0&&(ff||f0<=b0+11)?Math.max(b0,f0-1-o.lead):o.end; let s=k=>k<=0?(k<0?o.s(k):at(0)):
    k<=b-3?at(Math.min(k,b0-3)):k<b?at(b0+k-b):                                                     // up to three frames before B: the real start, its last value held longer if needed. Then the real two frames before B
    ff&&k>=ff?(f0?at(f0+k-ff):0):ff&&f0&&k>=ff-o.lead?at(f0+k-ff):at(Math.min(b0+k-b,hold));          // from B on: the real stick until just before his fast fall, held until the new one
  if((turns(s,b,o.face)?-o.face:o.face)!==1){ if(b===1) return null; const s1=s; s=k=>k===b-1?1:s1(k); if((turns(s,b,o.face)?-o.face:o.face)!==1) return null } // the shorter version lost the flick that points him the right way: it goes on the frame before B
  return s };
const stick=(way,t,o)=>way===0?()=>0:way===1?(t.b===1?null:k=>k<=t.b-2?-1:k===t.b-1?1:0):way===2?k=>k<t.b?1:0:retime(o,t);
// ---------- one real jump ----------
// everything needed from the replay about shot s (shots.js) against player d on frame n. null = not a plain short hop on flat ground, why = what was in the way
function read(g,s){ const i=s.i,nA=s.n-s.age-s.b+1,q=s.t.p[s.t.n0],F=Math.sign(q.vx),st=g.stage; if(!s.h||s.loop) return {why:'height'}; if(!FLOOR[st]) return {why:'stage'}; const x=g.x(i,nA-1),y=g.y(i,nA-1); if(!flat(st,x)||Math.abs(y-floor(st,x))>.02) return {why:'floor'};
  let end=nA; while(g.has(i,end+1)&&g.u[g.post[i][end+1]+0x2F]) end++; // his last frame in the air
  let v=jump(g.gv(i,nA-1),g.stick(i,nA-1)[0]),off=0,extra=0,ff=0; for(let n=nA;n<=Math.min(end,s.n);n++){ if(n>nA) v=step(v,g.stick(i,n)[0]); const own=g.pf(i,n,0x35); off=Math.max(off,Math.abs(own-v)); extra=Math.max(extra,Math.abs(g.x(i,n)-g.x(i,n-1)-own)) } if(extra>.01||off>.2) return {why:'pushed'}; // wind, a hit on the way, knockback he still had
  for(let n=nA;n<=end&&!ff;n++) if(g.pf(i,n,0x39)<=-3.45) ff=n-nA+1; let lead=0; while(ff&&lead<3&&g.stick(i,nA+ff-2-lead)[1]<0&&ff-1-lead>s.b) lead++;
  return {i,nA,F,st,x,y,gv:f(g.gv(i,nA-1)*F),face:g.face(i,nA)*F,b:s.b,h:s.h,f:ff,lead,end:end-nA+1,s:k=>nA-1+k<1?0:g.stick(i,nA-1+k)[0]*F} }
// every timing with every drift: x of the laser on its first frame. NaN = that jump would have gone another way (off the stage, onto a platform, into the other player). plat(n) = heights of Fountain's side platforms
function plan(o,d){ return WAYS.map((_,w)=>TIM.map(t=>{ const s=stick(w,t,o); if(!s) return NaN; const own=w===3&&t.id===o.h&&t.b===o.b; /* that one really happened */ let v=jump(o.gv,s(0)),x=o.x,out=0,X=NaN; for(let k=1;k<60;k++){ if(k>1) v=step(v,s(k)); x+=v*o.F; if(k===t.b+11) X=x+GUN[0]*o.F; if(own){ if(X===X) return X; continue } const y=o.y+t.h[k],h=floor(o.st,x); if(h===null) return NaN; if(k<=t.b+10&&y<=h&&h>o.y+.001) return NaN; if(o.plat&&k<=t.b+11&&Math.abs(x)>19&&Math.abs(x)<51.5){ const p=o.plat[x<0?0:1]; if(p===undefined||p>0&&p<y+8) return NaN } if(d&&d.busy&&d.busy(k)&&Math.abs(x-d.x)<30) return NaN; if(k>=t.b+11&&y<=h) break } return d&&(X-d.x)*o.F>14?NaN:X })) }
G.PSDRIFT={jump,step,TIM,WAYS,GUN,FLOOR,floor,flat,turns,retime,stick,read,plan};
})(typeof self!=='undefined'?self:window);
