// Slippi replay reader: frame data, inputs and projectiles, plus finding powershield attempts against Falco's lasers
(function(G){'use strict'; const {KIND,jolt,reach}=G.PSI,{own,foreign}=G.PSM;
const PASS=new Set([107,60,61]); // Blizzard and boomerangs fly on after a hit
// floors seen to let someone shield-drop, by stage
const THIN=Object.fromEntries(Object.entries({2:[0,1,2],3:[11,17,18,21,24,29,30,31,32,35,36,41,42,45,48,60,65,112,114,116,118,119,120,121,122,125,127,128,130,131,132,134,135],8:[0,1,4,5],9:[36,43,44],10:[1,2,4,5,8,9,11,13,18,23],11:[8,16,48,54,58,60,63,64,73,74,118,121,128],12:[3],13:[25],14:[21],20:[0],28:[0,1,2],29:[1,4,6,8,10],30:[0,1,2,3,4,5],31:[2,3,4]}).map(([k,v])=>[k,new Set(v)])),T66=Math.fround(.66);
const GRIP={2:new Set([3,7]),3:new Set([19,20,22,25,26,27,28,29,30,31,32,33,55]),16:new Set([5,6,7])};
const SLUG=['mario','fox','captain_falcon','donkey_kong','kirby','bowser','link','sheik','ness','peach','ice_climbers','nana','pikachu','samus','yoshi','jigglypuff','mewtwo','luigi','marth','zelda','young_link','dr_mario','falco','pichu','mr_game_and_watch','ganondorf','roy'];
const F0=123;                                        // frame -123 is index 0
const T8=Math.fround(.8),T7=Math.fround(.7),T6=Math.fround(.6625);    // stick thresholds as the game stores them (single precision)
const WIDE=[3.3,3.3,3.5,5.2,3.5,8,3.3,3.3,3.1,2.9,3.3,3.3,3.8,3.3,3.3,3.5,3.3,3.3,3.3,3.5,3.3,3.3,3.3,2.8,3.3,3.5,3.3]; // half of each fighter's standing room, in units
const LASER=55, L_R=0x60, Z=0x10;
const sj=typeof TextDecoder!=='undefined'?new TextDecoder('shift_jis'):null;
const str=(u,o,n)=>{ let e=o; while(e<o+n&&u[e]) e++; if(e===o) return ''; try{ return sj.decode(u.subarray(o,e)).normalize('NFKC') }catch(x){ return '' } };
class Game{
  constructor(buf){ const D=this.D=new DataView(buf),u=this.u=new Uint8Array(buf); let p=0,end=buf.byteLength; if(u[0]===0x7B){ p=15; const n=D.getUint32(11); if(n>0&&p+n<=end) end=p+n } if(u[p]!==0x35) throw Error('not a Slippi replay');
    const sz=new Int32Array(256).fill(-1); sz[0x35]=u[p+1]; for(let i=p+2;i<p+1+u[p+1]-2;i+=3) sz[u[i]]=u[i+1]<<8|u[i+2]; this.sz=sz;
    this.pre=[]; this.post=[]; this.fpost=[]; this.items=[]; this.players=[]; this.last=0; let q=p,odd=false; const kinds=new Set(),made=new Set(),deep=sz[0x38]>=0x50;
    const n0=q=>D.getInt32(q+1)+F0;
    while(q<end){ const k=u[q],s=sz[k]; if(s<0||q+s+1>end) break;
      if(k===0x38||k===0x37){ const pl=u[q+5],n=D.getInt32(q+1)+F0,fo=u[q+6]; const T=k===0x37?this.pre:fo?this.fpost:this.post; if(k===0x38){ const kd=u[q+7]; kinds.add(kd); if(deep&&!odd){ const st=D.getUint16(q+8); if(st>=341&&!own(kd,st,D.getInt32(q+0x4D))) odd=true } } if(k===0x37&&fo){ q+=s+1; continue } (T[pl]||(T[pl]=[]))[n]=q; if(n>this.last) this.last=n }
      else if(k===0x3B){ const n=D.getInt32(q+1)+F0; const ty=D.getUint16(q+5); if(s<0x2A||D.getInt8(q+0x2A)>=0) made.add(ty); if(ty===LASER||KIND[ty]) (this.items[n]||(this.items[n]=[])).push(q) }
      else if(k===0x3A) this.items[D.getInt32(q+1)+F0]=undefined;          // a rolled-back frame is sent again: keep the last version
      else if(k===0x3F){ if(s>=9) (this.moves||(this.moves=[[],[]]))[u[q+5]?0:1].push([n0(q),D.getFloat32(q+6)]) } // one of Fountain's side platforms moved: left, right
      else if(k===0x36) this.start(q,s+1);
      else if(k===0x39) break;
      q+=s+1 }
    this.old=sz[0x38]<0x50; this.swapped=odd||foreign(made,kinds,[...kinds].some(k=>k>26)); this.track() }
  start(q,n){ const {D,u}=this; this.ver=[u[q+1],u[q+2],u[q+3]]; this.stage=D.getUint16(q+0x13); this.teams=!!u[q+0xD];
    for(let i=0;i<4;i++){ const o=q+0x24*i; if(u[o+0x66]===3) continue; const P={port:i,cpu:u[o+0x66]===1,team:u[o+0x6E],code:'',name:'',tag:''}; if(n>=0x221+0x28){ P.code=str(u,q+0x221+10*i,10); P.name=str(u,q+0x1A5+31*i,31) } if(n>=0x161+0x40) P.tag=str(u,q+0x161+16*i,16); this.players[i]=P } }
  label(i){ const p=this.players[i]; return p?(p.code||p.name||p.tag||'Port '+(i+1)):'Port '+(i+1) }
  // recorded values; n is the frame index
  ground(i,n){ return this.sz[0x38]<0x32?-1:this.D.getUint16(this.post[i][n]+0x30) } // the piece of floor they stand on, or stood on last
  plats(n){ return [0,1].map(e=>{ let h; for(const m of this.moves?this.moves[e]:[]){ if(m[0]>n) break; h=m[1] } return h===undefined?h:h<-.9?-1:h*.75+1.125 }) } // heights of Fountain's side platforms: left, right. undefined = not recorded, -1 = under water
  has(i,n){ return !!(this.post[i]&&this.post[i][n]) }
  st(i,n){ return this.D.getUint16(this.post[i][n]+8) } kind(i,n){ return this.u[this.post[i][n]+7] }
  pf(i,n,o){ return this.D.getFloat32(this.post[i][n]+o) }
  x(i,n){ return this.pf(i,n,0xA) } y(i,n){ return this.pf(i,n,0xE) } face(i,n){ return this.pf(i,n,0x12)>=0?1:-1 } pct(i,n){ return this.pf(i,n,0x16) } sh(i,n){ return this.pf(i,n,0x1A) } fr(i,n){ return this.pf(i,n,0x22) } lag(i,n){ return this.pf(i,n,0x49) } gv(i,n){ return this.pf(i,n,0x45) }
  anim(i,n){ return this.D.getInt32(this.post[i][n]+0x4D) } safe(i,n){ return this.u[this.post[i][n]+0x34] }
  btn(i,n){ const o=this.pre[i]&&this.pre[i][n]; return o?this.D.getUint32(o+0x2D):0 } raw(i,n){ const o=this.pre[i]&&this.pre[i][n]; return o?this.D.getUint16(o+0x31):0 } trig(i,n){ const o=this.pre[i]&&this.pre[i][n]; return o?this.D.getFloat32(o+0x29):0 }
  // the replay keeps the stick from before UCF turns a full push along one axis (other axis 6 or less) into exactly 1.0
  stick(i,n){ const o=this.pre[i]&&this.pre[i][n]; if(!o) return [0,0]; let x=this.D.getFloat32(o+0x19),y=this.D.getFloat32(o+0x1D); if(this.sz[0x37]>=0x40){ const a=this.D.getInt8(o+0x3B),b=this.D.getInt8(o+0x40); if(Math.abs(b)<=6&&Math.abs(a)>=80&&Math.abs(x)>.95){ x=Math.sign(x); y=0 } else if(Math.abs(a)<=6&&Math.abs(b)>=80&&Math.abs(y)>.95){ y=Math.sign(y); x=0 } } return [x,y] }
  cst(i,n){ const o=this.pre[i]&&this.pre[i][n]; return o?[this.D.getFloat32(o+0x21),this.D.getFloat32(o+0x25)]:[0,0] }
  // frames since the stick was pushed this way along one axis (0 = this frame)
  // the stick's sideways position as the controller sent it, before the game rounds it
  raw8(i,n){ const o=this.pre[i]&&this.pre[i][n]; return o&&this.sz[0x37]>=0x3C?this.D.getInt8(o+0x3B):0 }
  // floor pieces with extra grip, where a cancelled dash loses 1.5 times as much speed: the ends of Fountain, parts of Stadium's transformations, Kongo Jungle. The Ice Climbers don't feel it
  // which passing projectiles have already hit player i, and when. They keep flying but can't touch the same player again until they turn round
  spent(i){ if(this.used&&this.used[i]) return this.used[i]; const U=new Map(),T=[...this.lasers.values()].filter(t=>PASS.has(t.kind)); if(T.length) for(let k=1;k<this.post[i].length;k++){ if(!this.has(i,k)||!this.has(i,k-1)||!(this.pct(i,k)>this.pct(i,k-1))) continue; let b=null,d=9; for(const t of T){ const q=t.p[k]; if(!q||!t.p[k+1]||q.own===i||U.has(t)) continue; const e=Math.hypot(q.x-this.x(i,k),q.y-this.y(i,k)-5); if(e<d){ d=e; b=t } } if(b) U.set(b,k) } (this.used||(this.used=[]))[i]=U; return U }
  grip(i,n){ if(!this.has(i,n)||this.sz[0x38]<0x32) return 1; const c=this.kind(i,n),F=GRIP[this.stage]; return F&&c!==10&&c!==11&&F.has(this.D.getUint16(this.post[i][n]+0x30))?1.5:1 }
  since(i,n,e){ const v=Math.sign(this.stick(i,n)[e]); let k=n,t=-1; while(k>0&&Math.sign(this.stick(i,k)[e])===v&&Math.abs(this.stick(i,k)[e])>=.25&&t<9){ t++; k-- } return t }
  // nobody reacts within 10 frames, so what they pressed right after the real contact would have been pressed anyway. After that the last input is held
  known(i,n,stop){ let k=Math.min(n,stop+10); while(k>stop&&!(this.pre[i]&&this.pre[i][k])) k--; return k }
  // inputs that take a fighter out of shield on frame n: jump, spot dodge, roll, grab or dropping through a platform (the game's own thresholds). f0 = the frame the shield came up
  leaves(i,n,f0=n){ const now=this.btn(i,n),was=this.btn(i,n-1),nw=now&~was; if(nw&0xC00) return 'jump'; const [x,y]=this.stick(i,n),[cx,cy]=this.cst(i,n); const held=e=>{ const t=this.since(i,n,e); if(!e) for(let k=Math.min(n,f0)-1;k>=n-1-t&&this.has(i,k)&&this.has(i,k-1);k--) if(this.st(i,k)===20&&(this.st(i,k-1)!==20||this.fr(i,k)<this.fr(i,k-1))) return 9; return t }; /* a dash uses its flick up, so the same flick can't also roll */
    if((y<=-T7&&held(1)<4)||cy<=-.7) return 'dodge'; if((Math.abs(x)>=T7&&held(0)<4)||Math.abs(cx)>=.7) return 'roll'; if((y>=T6&&held(1)<4)||cy>=.6625) return 'jump'; if(nw&0x100) return 'grab'; if((y<=-T66&&this.since(i,n,1)<6&&this.thin(i,n-1))||this.sank(i,n)) return 'drop'; return null }
  // standing on a platform that can be dropped through
  thin(i,n){ const F=THIN[this.stage]; return !!F&&this.has(i,n)&&F.has(this.D.getUint16(this.post[i][n]+0x30)) }
  // a shield drop the replay shows. Controller fixes widen the stick range for it by a bit, so the recording settles those. When a hit lands on the same frame, only the first bit of the fall is left to see.
  // Sliding off an edge looks the same: the game only uses its three midair hit animations (84-86) on somebody who had already left the ground
  sank(i,n){ if(!this.has(i,n)||!this.has(i,n-1)||this.sz[0x38]<0x32||this.u[this.post[i][n-1]+0x2F]) return false; const s=this.st(i,n); return s===244||(s>=84&&s<=86)||(s>=87&&s<=91&&this.thin(i,n-1)&&this.stick(i,n)[1]<=-.6&&this.y(i,n)<this.y(i,n-1)-.3) }
  // during a dash the game takes a new dash or turn (a stick flick) before it takes shield, so a press on the same frame brings no shield up
  flick(i,n){ if(!this.has(i,n-1)||this.st(i,n-1)!==20) return false; const x=k=>this.stick(i,k)[0],v=x(n),s=Math.sign(v); if(Math.abs(v)<T8) return false; if(s===this.face(i,n-1)&&this.fr(i,n-1)+1<=20) return false; return !(x(n-1)*s>=.25&&x(n-2)*s>=.25) }
  // two fighters standing inside each other are pushed apart in depth, .1 a frame up to 1.4, and drift back at the same rate. Replays don't record it, so it is worked out here
  depth(i,n){ if(!this.dz) this.sink(); const a=this.dz[i]; return a&&n<a.length?a[n]:0 }
  sink(){ const up=Math.fround(.1),top=Math.fround(1.4),fr=Math.fround,Z=this.dz=[0,1,2,3].map(i=>this.post[i]?new Float32Array(this.last+2):null),I=[0,1,2,3].filter(i=>Z[i]);
    const on=(i,k)=>!this.u[this.post[i][k]+0x2F],out=(i,k)=>{ const s=this.st(i,k); return s<=13||(s>=223&&s<=232)||(this.u[this.post[i][k]+0x2A]&0x50) };
    for(let n=1;n<=this.last;n++) for(const i of I){ const k=n-1; if(!this.has(i,k)||!this.has(i,n)) continue; let z=Z[i][k]; const s=this.st(i,k); if(s<=11||!on(i,n)){ Z[i][n]=0; continue } /* leaving the ground clears it */ if(!on(i,k)||this.lag(i,k)>1){ Z[i][n]=z; continue }
      let v=0; if(!(s>=233&&s<=236)&&!(s>=252&&s<=263)) for(const o of I){ if(o===i||!this.has(o,k)||out(o,k)||!on(o,k)) continue; const dx=this.x(i,k)-this.x(o,k); if(Math.abs(this.y(i,k)-this.y(o,k))>4||Math.abs(dx)>=(WIDE[this.kind(i,k)]||3.3)+(WIDE[this.kind(o,k)]||3.3)) continue; const e=z-Z[o][k]||dx||(o<i?-1:1); v=fr(v+(e<0?-up:up)) }
      if(v===0&&z!==0) v=z<0?up:-up; if((v>0&&z<0&&fr(z+v)>=0)||(v<0&&z>0&&fr(z+v)<=0)){ v=-z; } if(fr(z+v)>top) v=fr(top-z); else if(fr(z+v)<-top) v=fr(-top-z); Z[i][n]=fr(z+v) } }
  // projectiles, one track per spawn: where it was on every recorded frame, who owned it, and when its flight changed
  track(){ const {D}=this,T=this.lasers=new Map(); this.items.forEach((L,n)=>{ if(L) for(const q of L){ const id=D.getUint32(q+0x22); let t=T.get(id); if(!t) T.set(id,t={id,kind:D.getUint16(q+5),n0:n,n1:n,p:[]}); t.n1=n; t.p[n]={x:D.getFloat32(q+0x14),y:D.getFloat32(q+0x18),vx:D.getFloat32(q+0xC),vy:D.getFloat32(q+0x10),own:D.getInt8(q+0x2A),st:this.u[q+7],t:D.getFloat32(q+0x1E)} } }) }
}
const SHIELD=new Set([178,179,181,182]);
const same=(a,b)=>Math.abs(a.vx-b.vx)<.01&&Math.abs(a.vy-b.vy)<.01;
const beam=t=>t.kind===LASER||!!KIND[t.kind].beam; // lasers are long and fly straight
// did another fighter's own attack land on this frame? Landing a hit freezes the attacker for as long as the defender. Throwing a projectile doesn't
const struck=(g,i,k)=>{ const lag=g.lag(i,k); if(!(lag>0)) return false; for(const T of [g.post,g.fpost]) for(let o=0;o<4;o++){ const P=T[o]; if(o===i||!P||!P[k]||!P[k-1]) continue; const v=(m,q)=>g.D.getFloat32(P[m]+q); if(v(k,0x49)===lag&&v(k-1,0x49)<=1&&v(k,0x16)<=v(k-1,0x16)+.01&&g.D.getUint16(P[k]+8)!==181) return true } return false };
// did the laser go into somebody else who was closer to it on this frame?
const taken=(g,i,k,a)=>[0,1,2,3].some(o=>o!==i&&o!==a.own&&g.has(o,k)&&g.has(o,k-1)&&g.pct(o,k)>g.pct(o,k-1)+.01&&(g.x(o,k-1)-a.x)*a.vx>0&&Math.abs(g.x(o,k-1)-a.x)<Math.abs(g.x(i,k-1)-a.x)-8&&Math.abs(g.y(o,k-1)+9-a.y)<16);
const FAR=15; // units from the middle of the body: further than this and it can't be the projectile that touched the shield
// what the replay shows happening between a defender and the projectiles from the press on
function outcome(g,i,n,near,max=16){ for(let k=n;k<n+max;k++){ if(!g.has(i,k)) return {type:'end',j:k-n};
    const st=g.st(i,k),hurt=g.pct(i,k)>g.pct(i,k-1)+.01,stun=st===181&&(k===n||g.st(i,k-1)!==181),direct=(stun||hurt)&&struck(g,i,k); let any=false;
    for(const t of near){ const a=t.p[k-1],b=t.p[k]; if(!a) continue; if(a.own===i) continue; if(b&&b.own===i) return {type:'reflected',j:k-n,t}; if(direct&&Math.hypot(a.x+a.vx-g.x(i,k),a.y+a.vy-g.y(i,k)-9)>FAR) continue; const bm=beam(t); if(bm?!b||!same(a,b):jolt(t,k)){ if(bm&&!b&&(stun||hurt)&&taken(g,i,k,a)) continue; if(!bm&&(stun||hurt)&&!reach(t,k,g.x(i,k),g.y(i,k))) continue; if(!bm&&b&&!stun&&!hurt) continue; any=true; if(stun) return {type:b?'bounced':'blocked',j:k-n,t}; if(hurt) return {type:'hit',j:k-n,t}; } }
    if(stun||hurt) return {type:'other',j:k-n,st}; if(any) return {type:'gone',j:k-n};
    if(k>n&&!SHIELD.has(st)) return {type:'left',j:k-n,st}; }
  return {type:'none',j:max} }
// When the simulator and the replay disagree, was something other than the projectile behind it? Either another attack landed on that frame while the
// projectile hadn't reached the defender yet, or Nana was closer to it and took it for Popo
function mixed(g,a,sim){ const i=a.i,k=a.n+a.real.j,t=a.real.t; if(!t||!g.has(i,k)) return false; const later=sim.type==='none'||sim.type==='left'||sim.j>a.real.j; if(later&&a.real.type!=='reflected'&&struck(g,i,k)) return true;
  const N=g.fpost[i]; if(g.kind(i,k)===10&&N) for(let m=a.n;m<=k;m++){ const q=N[m],p=N[m-1],b=t.p[m-1]; if(!q||!p||!b||g.u[q+7]!==11) continue; const v=o=>g.D.getFloat32(q+o),st=g.D.getUint16(q+8),was=g.D.getUint16(p+8); if(Math.abs(v(0xA)-b.x)>=Math.abs(g.x(i,m)-b.x)) continue; const c=t.p[m]; if(v(0x16)>g.D.getFloat32(p+0x16)+.01||(st===181&&was!==181)||(st===182&&c&&c.own===i)) return true } return false }
// could a press on this frame bring the shield up? used when the laser hit on the press frame, so the replay never shows a shield
const ready=(g,i,n)=>{ const s=g.st(i,n-1),fr=g.fr(i,n-1); if(g.lag(i,n-1)>1) return false; if((s>=14&&s<=18)||s===21||s===23||(s>=39&&s<=41)) return true; if(s===42) return fr+1>=(g.kind(i,n)===5?6:4); if(s===20){ if(fr>3.5) return true; let k=n-1; while(k>0&&g.has(i,k)&&g.st(i,k)===20&&g.fr(i,k)>=1&&(k===n-1||g.fr(i,k)<g.fr(i,k+1))) k--; return g.has(i,k)&&g.st(i,k)===18&&fr>=1 } return false };
// every shield press with a projectile close by. n = the first frame of the press. kind: digital, zps, held (trigger already down before the click),
// adt (light press, then the click on the next frame) or late (light press, but the click came too late to count)
// a Z-powershield try whose two buttons landed on different frames: A already held, Z and a shoulder click up to 6 frames apart. 1 to 6 = Z came that many frames after the click, -1 to -6 = before it, 0 = not one.
// n is the frame of whichever came first, because that is when the shield comes up
const A_=0x100,GAP=6;
function missed(g,i,n){ const fresh=(m,k)=>!!(g.btn(i,k)&m)&&!(g.btn(i,k-1)&m); if(fresh(L_R,n)||g.btn(i,n)&L_R){ if(g.btn(i,n)&Z) return 0; for(let k=1;k<=GAP;k++) if(fresh(Z,n+k)) return g.btn(i,n+k-1)&A_?k:0; return 0 } if(!(g.btn(i,n)&Z)||!(g.btn(i,n-1)&A_)) return 0; for(let k=1;k<=GAP;k++) if(fresh(L_R,n+k)) return -k; return 0 }
function attempts(g){ const out=[]; for(let i=0;i<4;i++){ const P=g.post[i]; if(!P) continue; for(let n=60;n<P.length;n++){ if(!P[n]||!P[n-1]) continue; const s=g.st(i,n),s0=g.st(i,n-1); if(SHIELD.has(s0)) continue; const press=!!(g.btn(i,n)&L_R)&&!(g.btn(i,n-1)&L_R); let kind=null;
      if(s===182) kind='digital'; else if(s===181) kind=press?'digital':'light'; else if(press&&g.pct(i,n)>g.pct(i,n-1)+.01&&s>=75&&s<=91&&ready(g,i,n)) kind='digital'; else if(s===178) kind='light'; if(!kind) continue;
      let v=0; if(kind==='light'){ const click=k=>P[n+k]&&(g.btn(i,n+k)&L_R)&&!(g.btn(i,n+k-1)&L_R),s1=P[n+1]?g.st(i,n+1):0; v=Math.round(g.trig(i,n)*140); if(!v||g.btn(i,n)&L_R) continue; if(click(1)) kind=s===181||s1===182||(s1>=75&&s1<=91)?'adt':SHIELD.has(s1)?'late':null; else { let k=2; if(!click(2)) k=-missed(g,i,n); /* a Z-powershield try can have its click up to 6 frames late */ kind=k>=2&&click(k)&&(s===181||SHIELD.has(s1))?'late':null } if(!kind) continue; if(g.trig(i,n-1)>0&&kind==='adt'&&s===181) kind='late' }
      if(kind==='digital'&&s!==182&&g.trig(i,n-1)>0&&g.trig(i,n-2)>0) kind='held'; /* trigger already down for 2 frames: the game no longer allows a powershield */ if(kind==='digital'&&(g.btn(i,n)&Z)) kind='zps'; const x=g.x(i,n),y=g.y(i,n),near=[]; for(const t of g.lasers.values()){ if(t.n0>n+14||t.n1<n-1) continue; const hit=PASS.has(t.kind)?g.spent(i).get(t):undefined; if(hit!==undefined&&hit<n&&t.p[Math.min(n,t.n1)]&&t.p[hit].vx*t.p[Math.min(n,t.n1)].vx>0) continue; const k=Math.max(t.n0,n-1),q=t.p[k]; if(!q||q.own===i||(g.teams&&g.players[q.own]&&g.players[i]&&g.players[q.own].team===g.players[i].team)) continue;
        if(!beam(t)){ let ok=false; for(let m=n-1;m<=n+15&&!ok;m++){ const e=t.p[m]; if(e&&(KIND[t.kind].s[e.st]||(KIND[t.kind].burst||{}).st===e.st)&&Math.abs(e.x-x)<30&&e.y-y>-12&&e.y-y<34) ok=true } if(ok) near.push(t); continue }
        const v=q.vx||1,d=(x-q.x)*Math.sign(v),at=q.y+q.vy*(x-q.x)/v-y; if(d<-45||d>90||at<-6||at>32) continue; near.push(t) }
      if(!near.length) continue; const real=outcome(g,i,n,near),fz=kind==='zps'?0:missed(g,i,n); out.push({i,n,kind,v,fz,z:!!fz||v===49&&!!(g.btn(i,n)&Z),near,real,s0,s,char:g.kind(i,n)}) } } return out }
G.SLP={beam,struck,Game,attempts,outcome,mixed,SLUG,F0,SHIELD,same};
})(typeof self!=='undefined'?self:window);
