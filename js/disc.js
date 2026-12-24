// Reads what the simulator needs out of your own copy of the game (NTSC 1.02), right here in the browser. Nothing is uploaded anywhere.
(function(G){'use strict';
const FILE={bowser:['Kp',5],captain_falcon:['Ca',2],donkey_kong:['Dk',3],dr_mario:['Dr',21],falco:['Fc',22],fox:['Fx',1],ganondorf:['Gn',25],ice_climbers:['Pp',10],jigglypuff:['Pr',15],kirby:['Kb',4],link:['Lk',6],luigi:['Lg',17],mario:['Mr',0],marth:['Ms',18],mewtwo:['Mt',16],mr_game_and_watch:['Gw',24],ness:['Ns',8],peach:['Pe',9],pichu:['Pc',23],pikachu:['Pk',12],roy:['Fe',26],samus:['Ss',13],sheik:['Sk',7],young_link:['Cl',20],zelda:['Zd',19]};
const MAIN=new Set([2,3,4,5,6,7,8,9,10,11,12,13,14,19,20,30,31,32,35,36,37,38,39,40,41,42]); // the animations every page needs; the rest are only for replays
const IDLE={fox:1,mewtwo:1,peach:8,zelda:8}; // swinging parts that the standing animation moves instead of physics, counted from the first one
class Bad extends Error{}
// one of the game's .dat files: a 32-byte header, then data whose pointers count from the end of the header, then a list of named starting points
function dat(buf){ const D=new DataView(buf),u=new Uint8Array(buf),U=p=>D.getUint32(32+p),str=p=>{ let e=p; while(u[e]) e++; return String.fromCharCode(...u.subarray(p,e)) };
  const n=D.getUint32(4),pub=D.getUint32(12),at=32+n+4*D.getUint32(8),names=at+8*(pub+D.getUint32(16)),root={}; for(let i=0;i<pub;i++) root[str(names+D.getUint32(at+8*i+4))]=D.getUint32(at+8*i);
  return {root,U,B:p=>u[32+p],F:p=>D.getFloat32(32+p),S:p=>str(32+p),cut:(p,n)=>u.slice(32+p,32+p+n)} }
async function open(file){ const read=async(o,n)=>file.slice(o,o+n).arrayBuffer(),h=new DataView(await read(0,0x440)); if(h.byteLength<0x440) throw new Bad('That file is too small to be a disc image.');
  const id=String.fromCharCode(...new Uint8Array(h.buffer,0,6)),mg=h.getUint32(0);
  if(mg===0x4349534F||mg===0x52565A01||mg===0x57494101||mg===0x01C00BB1) throw new Bad('That is a compressed disc image. In Dolphin, right-click the game, choose Convert File, and save it as a plain ISO first.');
  if(h.getUint32(0x1C)!==0xC2339F3D) throw new Bad('That doesn\'t look like a GameCube disc image.');
  const f0=h.getUint32(0x424),T=new DataView(await read(f0,h.getUint32(0x428))),n=T.getUint32(8),tu=new Uint8Array(T.buffer),files={}; for(let i=1;i<n;i++){ if(tu[12*i]) continue; let p=12*n+(T.getUint32(12*i)&0xFFFFFF),e=p; while(tu[e]) e++; files[String.fromCharCode(...tu.subarray(p,e))]=[T.getUint32(12*i+4),T.getUint32(12*i+8)] }
  if(!files['PlCo.dat']||!files['PlMsAJ.dat']) throw new Bad('That disc image isn\'t Super Smash Bros. Melee.');
  const get=async f=>{ if(!files[f]) throw new Bad(f+' is missing from that disc image.'); const b=await read(...files[f]); if(b.byteLength!==files[f][1]) throw new Bad('That disc image is cut short: '+f+' is incomplete.'); return b };
  return {id,rev:h.getUint8(7),get} }
const hex=a=>[...a].map(x=>x.toString(16).padStart(2,'0')).join('');
// every joint of a model in the order the game numbers them, leaving out the numbers it reserves for parts attached later
function bones(d,top,skip){ const J=[]; const walk=(p,par)=>{ for(;p;p=d.U(p+12)){ while(skip&&skip.has(J.length)) J.push(null); const i=J.length; J.push({p,par,fl:d.U(p+4)}); if(d.U(p+8)&&!(d.U(p+4)&0x1000)) walk(d.U(p+8),i) } }; walk(top,-1); return J }
const srt=(d,L)=>{ const o=new Uint8Array(36*L.length); L.forEach((j,i)=>o.set(d.cut(j.p+0x14,36),36*i)); return o };
async function character(disc,co,slug){ const [code,kind]=FILE[slug],d=dat(await disc.get(`Pl${code}.dat`)),m=dat(await disc.get(`Pl${code}Nr.dat`)),aj=new Uint8Array(await disc.get(`Pl${code}AJ.dat`));
  const fd=d.root[Object.keys(d.root).find(k=>k.startsWith('ftData'))],top=m.root[Object.keys(m.root).find(k=>/Share_joint$/.test(k))],R=co.root.ftLoadCommonData,pt=co.U(co.U(R+0x10)+4*kind),np=co.U(pt+8),part=q=>co.B(co.U(pt+4)+q);
  const late=[],sk=co.U(co.U(R+0x14)+4*kind); if(sk) for(let i=0;i<co.U(sk+4);i++){ const e=co.U(sk)+4*i; late.push([0,1,2,3].map(k=>co.B(e+k))) } const skip=new Set(late.map(e=>e[0]));
  const J=bones(m,top,skip); while(J.length<np) J.push(null); const par=J.map(j=>j?j.par:-1),jf=J.map(j=>j?j.fl:0),pf=J.map(j=>j?0x40:0); for(const q of [0,part(1),part(2),part(3),part(4),part(0x34)]) pf[q]|=0x10; for(const q of [part(1),part(0x35)]) pf[q]|=8; if(slug==='mewtwo') pf[1]|=8;
  for(const [i,p,how,all] of late) if(how===0&&all===255){ par[i]=p; jf[i]=8; pf[i]=0x40 } // Link's shield hangs off his arm
 
  const g=d.U(fd+0x20)?d.U(d.U(fd+0x20)):0,gd=g?bones(d,g,null):[],def=J.filter(Boolean);
  const fp=new Uint8Array(0x600),F=new DataView(fp.buffer); fp.set(d.cut(d.U(fd),0x184),0x110); for(const o of [0x34,0x38,0x3C]) F.setFloat32(o,1);
  const hs=d.U(fd+0x30),hb=[]; for(let i=0;i<d.U(hs);i++){ const e=d.U(hs+4)+0x28*i; hb.push({b:d.U(e),st:0,o:hex(d.cut(e+12,28))}) }
  const tab=d.U(fd+0xC),bt=d.U(fd+0x10),anims={},more={},at={}; for(let i=0;i<=450;i++){ const e=tab+24*i,nm=d.U(e); if(nm>=0x01800000) break; const sz=d.U(e+8); if(!nm||!sz) continue; if(sz>200000||d.U(e+4)+sz>aj.length) break; const s=d.S(nm).replace(/^Ply\w+?5K_Share_ACTION_/,'').replace(/_figatree$/,''); if(i>=295&&/^(Win|Selected|Lose|Intro)/.test(s)) break;
    const o=d.U(e+4),r={f:d.U(e+16).toString(16).padStart(8,'0'),b:d.B(bt+2*i)}; if(MAIN.has(i)||(i===46&&slug==='ice_climbers')){ anims[i]=Object.assign(r,{b1:d.B(bt+2*i+1),n:d.S(nm),d:aj.slice(o,o+sz)}); continue }
    if((i>=78&&i<=164&&!/^Light(Get|Throw)/.test(s))||(i>=229&&i<=238)||(i>=259&&i<=294)||/^(JumpAerial|FallAerial|SpecialAir|AttackAir|EscapeAir|DamageFly|Entry)/.test(s)) continue; r.n=s; if(at[o]!==undefined) r.same=at[o]; else { at[o]=i; r.d=aj.slice(o,o+sz) } more[i]=r }
  const C={slug,kind,np,par,jf,pf,skip:[...skip].sort((a,b)=>a-b),ndef:def.length,ngd:gd.length,def:srt(m,def),gd:srt(d,gd),hb,x8:hex(d.cut(d.U(fd+8),0x14)),fp,anims,more,late};
  const g37=new DataView(anims[37].d.buffer),n37=0x20+g37.getUint32(0x20+g37.getUint32(4)+4*g37.getUint32(8)); F.setFloat32(0x2E8,g37.getFloat32(n37+8)); // how long the shield takes to come up: the length of its animation
  swing(C,d,fd,m,J); return C }
// parts that swing by themselves, kept when a hurtbox sits on them. Every swinging joint is marked, as it takes no part in normal pose blending
function swing(C,d,fd,m,J){ const y=d.U(fd+0x2C); if(!y) return; const fl=x=>+x.toPrecision(9),v3=(D,p)=>[0,4,8].map(o=>fl(D.F(p+o))),sets=[],at=new Map(J.map((j,i)=>[j&&j.p,i])),hung=in_=>{ C.par.forEach((p,j)=>{ if(p>=0&&in_.has(p)) in_.add(j) }); return C.hb.some(h=>in_.has(h.b)) };
  for(let i=0;i<d.U(y);i++){ const e=d.U(y+4)+0x18*i,pr=d.U(e+4),N=[]; let j=J[d.U(e)]; for(let k=0;k<d.U(e+8)&&j;k++){ const q=pr+0x3C*k,c=m.U(j.p+8); N.push({j:at.get(j.p),t:v3(m,j.p+0x2C),s:v3(m,j.p+0x20),st:fl(d.F(q)),cv:fl(d.F(q+4)),rest:v3(d,q+8),dev:fl(d.F(q+0x18)),damp:fl(d.F(q+0x34)),max:fl(d.F(q+0x38)),len:0,ax:0,g:0}); if(i>=(IDLE[C.slug]||0)) C.pf[at.get(j.p)]|=0x80; j=c?J[at.get(c)]:null }
    const wt=d.F(e+0x14); N.forEach((n,k)=>{ const x=N[k+1]; if(!x) return; const [a,b,c]=x.t.map((v,o)=>v*n.s[o]),[tx,ty,tz]=x.t.map(Math.abs); n.len=fl(Math.fround(Math.hypot(a,b,c))); n.ax=tz>ty?(tz>tx?-1:0):ty>tx?1:0; n.g=n.len?fl(Math.fround(wt/n.len)):0 });
    if(N.length&&hung(new Set(N.map(n=>n.j)))) sets.push({stiff:fl(d.F(e+0xC)),n:N}) }
  if(sets.length){ const col=[]; for(let i=0;i<d.U(y+8);i++){ const e=d.U(y+12)+0x14*i; col.push({j:d.U(e),o:v3(d,e+4),r:fl(d.F(e+0x10))}) } C.dyn={sets,col} } }
// a short fingerprint of everything read for one character, to notice copies of the game that have been changed
function print(C){ let h=0x811C9DC5; const add=a=>{ for(let i=0;i<a.length;i++) h=Math.imul(h^a[i],0x01000193) }; add(C.fp); add(C.def); add(C.gd); add(C.par.map(v=>v&255)); for(const X of [C.anims,C.more]) for(const k in X) if(X[k].d) add(X[k].d); return h>>>0 }
G.PSX={open,dat,character,print,FILE,Bad};
})(typeof self!=='undefined'?self:window);
