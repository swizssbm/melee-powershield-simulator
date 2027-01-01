// How many frames would have worked for one real press: on average with 19 techniques (room), and frame by frame for 25 timings (grid).
// Both are worked out the way the real replays page's numbers were (sweep/run/ranked), so the two pages can be compared
(function(G){'use strict'; const {beam}=G.SLP,{spot}=G.PSI,r=(v,k)=>+v.toFixed(k),OK=s=>s>=14&&s<=18||s===20||s===21||s>=39&&s<=43||s>=70&&s<=74;
const TT=G.ARCS.TT,VALUES=G.MATCH.ADT; // normal, ZPS and 17 ADT values
// a simulator of its own around the page's unpacked character, so nothing here can disturb the replay viewer. R = the character from the page
const SS=G.SS||(G.SS={}),KIN={},sim=(c,R)=>{ if(!SS[c]){ const S=new G.PST.Sim(R.Ch,G.PSD.meta[c]); S.R=new G.PSR.Replay(S,G.PSD.more[c]); SS[c]=S; KIN[c]={len:{},kin:G.REAL.kin(S.Ch)} } return SS[c] };
// what real.js needs to know about a press: the recorded frames before it and how the projectile flew. null = not a moment the real replays page counts (see OK), or a projectile that hardly moves sideways
function moment(g,a){ const {i,n}=a,t=a.real.t; if(!t||!OK(a.s0)||Math.round(g.lag(i,n-1))>1||!['hit','blocked','bounced','reflected'].includes(a.real.type)) return null; const j=a.real.j,stop=n+j,more={}; let D;
  if(beam(t)){ const k=Math.min(Math.max(n,t.n0),t.n1),p=t.p[Math.min(stop-1,t.n1)]||t.p[k]||t.p[t.n0],v=t.kind===55?5:7,vx=r(p.vx,4); if(Math.abs(p.vy)>=1e-3||Math.abs(Math.abs(vx)-v)>=.01) return null; D=vx>0?1:-1; more.y=r(p.y-g.y(i,n),4); more.fox=t.kind===54; more.from=(r(p.x-g.x(i,n),3)+vx*(1-j))*D-v*(n-t.n0) }
  else { const at={floor:g.y(i,n-1),real:a.real.type},x0=g.x(i,n),y0=g.y(i,n-1),f=[]; for(let m=n-16;m<=n+18;m++){ const s=spot(t,m,stop,at); f.push(s?[r(s.c[0][0]-x0,3),r(s.c[0][1]-y0,3),s.r?s.r[0]:1.1718,s.refl?+s.refl[0]:1,s.p0?1:0]:null) } if(!f[16]&&!f[17]&&!f[18]) return null; const q=f.slice(12,20).filter(p=>p),d=q[q.length-1][0]-q[0][0]; if(Math.abs(d)<.5) return null; D=d>0?1:-1; more.f=f.map(p=>p&&[D*p[0],p[1],p[2],p[3],p[4]]); more.dmg=g.has(i,stop)&&g.has(i,stop-1)?r(g.pct(i,stop)-g.pct(i,stop-1),2):0 }
  const m=G.PSCOVER.moment(g,i,n,j,D); return Object.assign(m,more,{hp:r(g.sh(i,n-1),2)}) }
// the average number of working frames with each technique, or null. q = from moment()
async function room(q,c,R){ if(!q) return null; sim(c,R); q.who=c; const v=await G.REAL.run(c,[q],KIN); return v[0]===v[0]?v:null }
// ---------- 25 timings: 10 frames earlier to 14 later ----------
const A0=-10,B0=14,N=25,NEAR=45;
// is any projectile close enough to matter on the three frames after a press on frame F? Only for presses before the real one, where everything is recorded
function close(R,g,a,F){ const stop=a.n+a.real.j,at={floor:g.y(a.i,a.n-1),real:a.real.type}; for(let m=F;m<=F+4;m++){ const x=g.x(a.i,Math.max(0,Math.min(m,a.n))); for(const t of a.near){ const s=R.laser(t,m,stop,at); if(s&&s.c.some(p=>Math.abs(p[0]-x)<NEAR)) return true } } return false }
// For every technique: w = a bit for every timing that reflects. s = the 11 timings from 5 earlier to 5 later as letters: P reflects, n doesn't, ? can't say or too close to call. hit = the first timing that comes after the projectile would already have hit, or null
function grid(R,g,a,T,e){ const w=new Uint32Array(T.length); let s='',hit=null; R.around(g,a,B0); const far=[]; for(let d=A0;d<-5;d++) far.push(!close(R,g,a,a.n+d)); T.forEach((t,k)=>{ for(let d=A0;d<=B0;d++){ const mid=d>=-5&&d<=5; if(d<-5&&far[d-A0]||d>5&&hit!==null&&d>=hit) continue; let x; try{ x=R.shifted(g,a,t,d,{full:false}) }catch(q){ x={type:'?'} } if(x.early&&!k&&hit===null) hit=d; if(x.type==='reflected') w[k]|=1<<d-A0; if(mid) s+=x.type==='?'||x.near!==null&&x.near!==undefined&&Math.abs(x.near)<e?'?':x.type==='reflected'?'P':'n' } }); return {w,s,hit} }
// the average working frames at an analog value between two that were tried: in between, by distance
const at=(v,value)=>{ let k=0; while(k<VALUES.length-2&&VALUES[k+1]<value) k++; const f=Math.max(0,Math.min(1,(value-VALUES[k])/(VALUES[k+1]-VALUES[k]))); return v[2+k]*(1-f)+v[3+k]*f };
G.PSROOM={moment,room,grid,sim,at,TT,VALUES,A0,B0,N,OK};
})(window);
