// Melee powershield engine: skeletons, animation curves, pose blending and hit tests, following NTSC 1.02
(function(G){'use strict';
const f=Math.fround, EPS=1.1920929e-7;
const b64=s=>{if(typeof s!=='string') return s; /* already bytes */ const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<a.length;i++)a[i]=b.charCodeAt(i);return a};
const dv=a=>new DataView(a.buffer,a.byteOffset,a.byteLength);
// ---------- animation curves ----------
function readVal(D,p,fr){ // value format byte: type in the top 3 bits, shift in the low 5
  const t=fr&0xE0,d=1<<(fr&31);
  if(fr===0) return [D.getFloat32(p,true),p+4];
  if(t===0x20) return [f(D.getInt16(p,true)/d),p+2];
  if(t===0x40) return [f(D.getUint16(p,true)/d),p+2];
  if(t===0x60) return [f(D.getInt8(p)/d),p+1];
  if(t===0x80) return [f(D.getUint8(p)/d),p+1];
  return [0,p];
}
function parseTrack(D,p,len,start,type,fv,fs){ // -> segments {op,t0,n,p0,p1,d0,d1}
  const end=p+len; let nb=0,op=0,prev=0,p0=0,p1=0,d0=0,d1=0,first=true,t=0,n=0,q; const S=[];
  let pend=false, val=null;
  for(;;){
    // load one key (state 1 or 2)
    if(p>=end) break;
    prev=op;
    if(nb===0){ let b=D.getUint8(p++); op=b&15; nb=((b>>4)&7)+1; let sh=3; while(b&0x80){ b=D.getUint8(p++); nb+=(b&0x7F)<<sh; sh+=7 } }
    nb--;
    if(op===1||op===2){ p0=p1; [q,p]=readVal(D,p,fv); p1=q; if(prev!==5){d0=d1;d1=0} }
    else if(op===3){ p0=p1; d0=d1; [q,p]=readVal(D,p,fv); p1=q; d1=0 }
    else if(op===4){ p0=p1; [q,p]=readVal(D,p,fv); p1=q; d0=d1; [q,p]=readVal(D,p,fs); d1=q }
    else if(op===5){ d0=d1; [q,p]=readVal(D,p,fs); d1=q; continue }
    else if(op===6){ if(pend){p0=p1} [q,p]=readVal(D,p,fv); p1=q; pend=true }
    else break;
    if(!first){ S.push({op:prev===5?lastOp:prev,t0:t,n,p0,p1,d0,d1}); t+=n }
    first=false; var lastOp=op;
    if(p>=end){ break }
    n=0; let sh=0,b; do{ b=D.getUint8(p++); n|=(b&0x7F)<<sh; sh+=7 }while(b&0x80);
  }
  return {type,start,S,p1};
}
function herm(it,t,p0,p1,d0,d1){
  const t2=f(t*t), i2=f(it*it), a=f(t2*t), b=f(f(3)*t2);
  let f11=f(t2*it), f9=f(i2*a), f10=f(b*i2), f0=f(f(2)*f9); f9=f(f9-f11); let f1=f(f0*it), f8=f(f9-f11); f0=-f1; f1=f(f1-f10); const f2=f(t+f8); f0=f(f0+f10); f1=f(1+f1);
  let r=f(p1*f0); r=f(p0*f1+r); r=f(d0*f2+r); return f(d1*f9+r);
}
function evalTrack(T,time){
  const t=f(time+T.start), S=T.S; if(!S.length) return T.p1;
  let i=0; while(i<S.length-1&&t>=S[i].t0+S[i].n) i++;
  const s=S[i], u=f(t-s.t0);
  switch(s.op){
    case 1: return u>=s.n?s.p1:s.p0;
    case 2: if(!s.n) return s.p1; return f(f(f(s.p1-s.p0)/s.n)*u+s.p0);
    case 3: case 4: case 5: return s.n?herm(f(1/s.n),u,s.p0,s.p1,s.d0,s.d1):s.p1;
    case 6: return s.p0;
  } return s.p1;
}
function parseAnim(bytes,np,skip){
  const D=dv(bytes), dsz=D.getUint32(4), nr=D.getUint32(8), B=0x20, root=B+D.getUint32(B+dsz+4*nr);
  const frames=D.getFloat32(root+8), nodes=B+D.getUint32(root+12); let tr=B+D.getUint32(root+16), T=[], part=0;
  for(let i=0;;i++){ const c=D.getInt8(nodes+i); if(c===-1) break; while(skip&&skip.has(part)) part++; const L=[];
    for(let k=0;k<c;k++,tr+=12) L.push(parseTrack(D,B+D.getUint32(tr+8),D.getUint16(tr),D.getInt16(tr+2),D.getUint8(tr+4),D.getUint8(tr+5),D.getUint8(tr+6)));
    T[part++]=L; }
  return {frames,T,nodes:part};
}
// ---------- poses ----------
class Pose{ constructor(n){ this.n=n; this.r=new Float32Array(4*n); this.s=new Float32Array(3*n); this.t=new Float32Array(3*n); this.q=new Uint8Array(n) }
  copy(o){ this.r.set(o.r); this.s.set(o.s); this.t.set(o.t); this.q.set(o.q); return this } clone(){ return new Pose(this.n).copy(this) } }
function descPose(b,n,map){ const D=dv(b),P=new Pose(n); for(let i=0;i<b.length/36;i++){ const j=map?map[i]:i; for(let k=0;k<3;k++){ P.r[4*j+k]=D.getFloat32(36*i+4*k); P.s[3*j+k]=D.getFloat32(36*i+12+4*k); P.t[3*j+k]=D.getFloat32(36*i+24+4*k) } } return P }
function applyAnim(P,A,time){ for(let j=0;j<P.n;j++){ const L=A.T[j]; if(!L) continue; for(const T of L){ const v=evalTrack(T,time), y=T.type; if(y>=1&&y<=3) P.r[4*j+y-1]=v; else if(y>=5&&y<=7) P.t[3*j+y-5]=v; else if(y>=8&&y<=10) P.s[3*j+y-8]=v } } return P }
const sin=x=>f(Math.sin(x)), cos=x=>f(Math.cos(x));
function e2q(r,i,o){ const x=f(.5*r[i]),y=f(.5*r[i+1]),z=f(.5*r[i+2]),c1=cos(x),c2=cos(y),c3=cos(z),s1=sin(x),s2=sin(y),s3=sin(z);
  const a=f(s2*s3),b=f(s1*c2),c=f(s1*s2),d=f(c2*c3); o[3]=f(c1*d+f(s1*a)); o[0]=f(s1*d-f(c1*a)); o[1]=f(c3*f(c1*s2)+f(s3*b)); o[2]=f(s3*f(c1*c2)-f(c3*c)); return o }
function slerp(t,a,b,o){ let d=f(a[1]*b[1]); d=f(a[0]*b[0]+d); d=f(a[2]*b[2]+d); d=f(a[3]*b[3]+d); let k0,k1;
  if(f(1+d)>1e-10){ if(f(1-d)>1e-10){ const w=f(Math.acos(d)),s=sin(w); k0=f(sin(f(f(1-t)*w))/s); k1=f(sin(f(t*w))/s) } else { k0=f(1-t); k1=t } for(let i=0;i<4;i++) o[i]=f(k0*a[i]+f(k1*b[i])) }
  else throw Error('opposite quats'); return o }
const Q1=new Float32Array(4),Q2=new Float32Array(4),Q3=new Float32Array(4);
// dst joint = blend(A joint weight wa, B joint weight wb)
function blendJoint(A,B,O,j,wa,wb){
  for(let k=3*j;k<3*j+3;k++){ O.s[k]=f(A.s[k]*wa+f(B.s[k]*wb)); O.t[k]=f(A.t[k]*wa+f(B.t[k]*wb)) }
  const i=4*j;
  if(!A.q[j]&&!B.q[j]&&Math.abs(f(A.r[i]-B.r[i]))<=G.PS_ROTEPS&&Math.abs(f(A.r[i+1]-B.r[i+1]))<=G.PS_ROTEPS&&Math.abs(f(A.r[i+2]-B.r[i+2]))<=G.PS_ROTEPS){ O.r[i]=A.r[i];O.r[i+1]=A.r[i+1];O.r[i+2]=A.r[i+2]; O.q[j]=0; return }
  if(A.q[j]) for(let k=0;k<4;k++)Q1[k]=A.r[i+k]; else e2q(A.r,i,Q1);
  if(B.q[j]) for(let k=0;k<4;k++)Q2[k]=B.r[i+k]; else e2q(B.r,i,Q2);
  let m=0,p=0; for(let k=0;k<4;k++){ const x=f(Q1[k]-Q2[k]),y=f(Q1[k]+Q2[k]); m=f(m+f(x*x)); p=f(p+f(y*y)) } if(m>p) for(let k=0;k<4;k++) Q2[k]=-Q2[k];
  slerp(wb,Q1,Q2,Q3); for(let k=0;k<4;k++) O.r[i+k]=Q3[k]; O.q[j]=1;
}
G.PS_ROTEPS=f(1e-4);
Object.assign(G,{PSE:{f,b64,dv,parseTrack,evalTrack,parseAnim,Pose,descPose,applyAnim,e2q,slerp,blendJoint,sin,cos}});
})(typeof self!=='undefined'?self:window);
