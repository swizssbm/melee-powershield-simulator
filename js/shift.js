// the same moment with the trigger pressed a few frames earlier or later, or with another kind of press
// Only the trigger moves. The stick and other buttons stay as recorded, up to 10 frames after the projectile really made contact
(function(G){'use strict'; const G_=G,{f}=G.PSE,{mv}=G.PSS,{SHIELD}=G.SLP,R=G.PSR.Replay.prototype;
const TURN=18,DASH=20,RUN=21,T8=f(.8),T58=f(.625),ACT=0xF10; // ACT: A, B, X, Y and Z
const REGEN=f(.07);
// stopping out of a run holds on this frame of the animation until the character stands still
const STOP={mr_game_and_watch:8}; for(const c of ['mario','sheik','peach','ice_climbers','pikachu','samus','mewtwo','luigi','zelda','dr_mario']) STOP[c]=11;
// presses the page can try. v = analog value of the light press
const parse=t=>t==='digital'?{m:'digital',v:140}:t==='zps'?{m:'digital',v:49,z:true}:{m:'adt',v:+t.slice(3)};
Object.assign(R,{
  // a replay whose defender follows other rows from frame n0 on
  ghost(g,i,rows){ const o=Object.create(g); for(const k of ['st','anim','fr','gv','x','face']) o[k]=(j,n)=>j===i&&rows[n]?rows[n][k]:g[k](j,n); o.has=(j,n)=>j===i&&!!rows[n]||g.has(j,n); o.lag=(j,n)=>j===i&&rows[n]?0:g.lag(j,n); o.depth=(j,n)=>g.depth(j,n); return o },
  // what the stage or another fighter adds to the recorded movement on frame n: wind, slopes, being pushed. v = the simulated speed
  drift(g,i,n,stop,v){ if(!g.has(i,n)||!g.has(i,n-1)||n>stop) return 0; const s=g.st(i,n),s0=g.st(i,n-1); if(s===181&&n===stop) return this.drift(g,i,n-1,stop,v); /* the hit's own push only moves them from the next frame on */ let w=g.gv(i,n); if(s===DASH&&(s0!==DASH||g.fr(i,n)<g.fr(i,n-1))){ if(s0===DASH) return 0; w=g.gv(i,n-1) } const d=g.x(i,n)-g.x(i,n-1)-w; if(!((s>=14&&s<=18)||s===DASH||s===21||s===23||(s>=39&&s<=43)||(s>=70&&s<=74)||(s>=178&&s<=182))||Math.abs(d)>1.2) return 0; return Math.abs(d)<.12&&Math.abs(w)>.05?v*d/w:d },
  // what the defender does on frames n0 to n1-1 when no shield comes out, following the game's ground movement rules. Stops where a rule isn't modelled
  carry(g,i,n0,n1,stop,opt={}){ const Ch=this.Ch,p=Ch.pcd,a=k=>Ch.F(k),rows={},o=this.ghost(g,i,rows),fric=a(0x128),top=a(0x144),term=a(0x138),end=Math.max(n0,stop),lim=g.known(i,1e9,end); o.why=null; o.rows=rows;
    let s; const cap=v=>s===DASH||s===RUN?Math.max(-term,Math.min(term,v)):v,brake=(v,q)=>Math.abs(v)<=q?0:f(v-Math.sign(v)*q),slow=v=>brake(v,Math.abs(v)>a(0x118)?f(fric*p(0x6C)):fric);
    const push=(v,acc,goal,q)=>{ if(!goal) return brake(v,q); if(!(v*acc<0)){ const s=acc>0?1:-1; if(s*f(v+acc)>s*goal){ acc=-s*q; if(s*f(v+acc)<s*goal) acc=f(goal-v); if(s*f(v+acc)>top) acc=f(s*top-v) } } return f(v+acc) };
    const walkType=v=>{ v=Math.abs(v); return v>=f(p(0x2C)*a(0x118))?2:v>=f(p(0x28)*a(0x118))?1:0 };
    for(let n=n0;n<n1;n++){ s=o.st(i,n-1); const q=n-1,r=Math.min(n,lim),[sx,sy]=g.stick(i,r),old=n-r,hold=e=>g.since(i,r,e)+old,[cx,cy]=g.cst(i,r),was=g.cst(i,r-1);
      const deaf=s===43||(s>=70&&s<=74)||(s===42&&o.fr(i,q)+1<a(0x1F4)); /* landing lag ignores buttons */
      if(!old&&!deaf&&!opt.look&&((g.btn(i,n)&~g.btn(i,n-1))&(opt.z?ACT&~16:ACT)||Math.max(Math.abs(cx),Math.abs(cy))>=.6&&Math.max(Math.abs(was[0]),Math.abs(was[1]))<.6)){ o.why='acts'; break } if(!this.has(o.anim(i,q))){ o.why='pose'; break }
      const e={st:s,anim:o.anim(i,q),fr:o.fr(i,q),gv:o.gv(i,q),x:o.x(i,q),face:o.face(i,q)},L=Ch.A[e.anim].frames; let flip=false,t0=0,smashed=false,stopped=null;
      // the animation moves on
      let rate=(s>=15&&s<=17)||s===RUN?this.speed(o,i,n,s,1):s===TURN||s===DASH||s===23||s===14||(s>=39&&s<=42)?1:o.st(i,q-1)===s&&e.fr>=o.fr(i,q-1)?f(e.fr-o.fr(i,q-1)):1;
      if(s===23){ const hold=STOP[Ch.name]; if(hold!==undefined&&e.fr===hold&&Math.abs(o.gv(i,q-1))>p(0x42C)) rate=0 }
      e.fr=f(e.fr+rate); let done=e.fr>=L-1e-3; if(s===23){ let c=1; while(o.has(i,q-c)&&o.st(i,q-c)===23) c++; if(c>=a(0x140)) done=true }
      if(s===TURN){ let c=1; while(o.has(i,q-c)&&o.st(i,q-c)===TURN&&o.fr(i,q-c)<o.fr(i,q-c+1)) c++; const first=q-c+1,X0=k=>g.stick(i,Math.min(k,lim))[0],T=k=>g.since(i,Math.min(k,lim),0)+Math.max(0,k-lim); t0=rows[first]?rows[first].from:o.face(i,first);
        smashed=Math.abs(X0(first))>=T8&&T(first)<2&&X0(first)*-t0>0; let set=smashed; for(let k=first+1;k<=n;k++) if(X0(k)*-t0>=T8&&T(k)<2) set=true;
        if(c===(smashed?1:Math.round(a(0x194))+1)){ e.face=-t0; flip=set } else if(c===1&&!smashed&&X0(n)*-t0>=T8&&g.has(i,n-2)&&Math.abs(g.raw8(i,r)-g.raw8(i,Math.max(0,r-2)))>75){ e.face=-t0; flip=true } /* the controller fix most setups run: a fast flick that the game first saw as a slow turn */ }
      const go=(st,anim,fr=1)=>{ e.st=st; e.anim=anim; e.fr=fr; e.gv=cap(e.gv) };
      if(done){ if(s===14||s===40) e.fr=0; else if((s>=15&&s<=17)||s===RUN) e.fr=f(e.fr-L); else { const d=s===39; go(d?40:14,d?31:2,0); if(!this.has(e.anim)){ o.why='pose'; break } } }
      // then the stick is read
      const X=f(sx*e.face),smash=Math.abs(sx)>=T8&&hold(0)<2,T=e.st,lag=a(0x1F4); let burst=0;
      const jump=()=>{ if(sy>=(T===RUN||T===DASH||T===23?f(.5625):f(.6625))&&hold(1)<4) stopped='acts'; return !!stopped };
      const dash=()=>{ const v=cap(e.gv); go(DASH,12); burst=v*e.face<0?f(e.face*a(0x12C)):f(f(e.face*a(0x12C))-v) },turn=()=>{ e.from=e.face; go(TURN,10) },flick=()=>{ if(!smash) return false; if(X<0) turn(); else dash(); return true };
      const squat=()=>{ if(!(sy<-p(0x90))) return false; go(39,30); return true },walk=()=>{ if(X<p(0x24)) return false; e.gv=cap(e.gv); go(15+walkType(e.gv),7+walkType(e.gv)); return true };
      if(T===43||(T>=70&&T<=74)||(T===42&&e.fr<lag)||T===39&&jump()){} else if(jump()){}
      else if(T===14) flick()||squat()||(X<=-.25?(turn(),1):walk());
      else if(T===42){ if(!flick()){ if(e.fr<rate+lag&&sy<-p(0x90)) go(40,31,0); else if(X<=-.25) turn(); else walk() } }
      else if(T>=15&&T<=17){ if(!flick()&&!squat()){ if(X<0||Math.abs(sx)<p(0x24)) go(14,2,0); else { const w=walkType(e.gv); if(15+w!==T){ const cur=e.fr%L; go(15+w,7+w,0); if(!this.has(7+w)){ o.why='pose'; break } e.fr=Math.trunc(Ch.A[7+w].frames*(cur/L))+1 } } } }
      else if(T===TURN){ if(flip&&sx*e.face>=T8) dash() }
      else if(T===DASH){ let k=q; while(k>0&&o.has(i,k-1)&&o.st(i,k-1)===DASH&&o.fr(i,k-1)<o.fr(i,k)) k--; const out=o.has(i,k-1)&&o.st(i,k-1)===TURN,run=((this.S.M.dash_forward||{})['3']||{}).run; if((!out&&e.fr<=4)||!smash||(X>=0&&e.fr<=20)){ if(run&&e.fr>=run+1&&X>=T58) go(RUN,13,0) } else { if(X<0) turn(); else dash(); e.gv=f(e.gv-f(f(e.gv*p(0x54))*g.grip(i,Math.min(q,end)))) } }
      else if(T===RUN){ let c=1; while(c<11&&o.has(i,q-c)&&o.st(i,q-c)===RUN) c++; if(c>10||o.has(i,q-c)&&o.st(i,q-c)!==19){ if(X<=-.3) stopped='moves'; else if(Math.abs(sx)<T58) go(23,14,0) } }
      else if(T===23){ if(X<=-.3) stopped='moves'; else squat() }
      else if(T===40){ if(!flick()&&sy>-p(0x94)) go(41,33,0) }
      else if(T===41) walk();
      else if(T!==39){ if(n===n0&&opt.free) { if(!flick()&&!squat()){ if(X<=-.25) turn(); else walk() } } else stopped='moves' } /* the shield really came out here, so the move could be cancelled */
      if(stopped){ o.why=stopped; break } if(!this.has(e.anim)){ o.why='pose'; break }
      // then it moves. The first dash frame still moves at the old speed
      const S=e.st; let v; if(burst){ v=e.gv; e.gv=f(e.gv+burst) }
      else if(S===DASH||S===RUN){ let acc=f(f(sx*a(0x130))+(sx>0?a(0x134):-a(0x134))); const goal=f(sx*term); if(S===RUN&&goal){ const z=e.gv/goal; if(z>0&&z<1) acc=f(acc*f(f(1-z)*p(0x5C))) } v=e.gv=push(e.gv,acc,goal,f(fric*p(0x60))) }
      else if(S>=15&&S<=17){ let acc=f(f(sx*a(0x110))+(sx>0?a(0x114):-a(0x114))); const goal=f(sx*a(0x118)); if(goal){ const z=e.gv/goal; if(z>0&&z<1) acc=f(acc*f(f(1-z)*p(0x30))) } v=e.gv=push(e.gv,acc,goal,fric) }
      else if(S===23) v=e.gv=brake(e.gv,f(fric*p(0x60))); else v=e.gv=slow(e.gv);
      e.x=f(e.x+v+this.drift(g,i,n,stop,v)); rows[n]=e }
    return o },
  // can a shield come out on frame n? ok, or why not: roll (the first frames of a dash), brake (stopping out of a run), flick (a dash or turn wins), wait (dash frame 4) or busy
  can(g,i,n,at){ if(at&&n===at.n&&SHIELD.has(g.st(i,n))) return 'ok'; const s=g.st(i,n-1),fr=g.fr(i,n-1); if(g.lag(i,n-1)>1) return 'busy'; if(SHIELD.has(s)) return 'busy'; if(s===23) return 'brake'; if((s>=14&&s<=18)||s===RUN||(s>=39&&s<=41)) return 'ok'; if(s===42) return fr+1>=this.Ch.F(0x1F4)?'ok':'busy';
    if(s===DASH){ if(g.flick(i,n)) return 'flick'; if(fr+1<=4){ let k=n-1; while(k>0&&g.has(i,k)&&g.st(i,k)===DASH&&(k===n-1||g.fr(i,k)<g.fr(i,k+1))) k--; if(!(g.has(i,k)&&g.st(i,k)===TURN)) return fr+1<=3?'roll':'wait' } return 'ok' }
    const L=this.has(g.anim(i,n-1))?this.Ch.A[g.anim(i,n-1)].frames:0,rate=g.has(i,n-2)&&g.st(i,n-2)===s?fr-g.fr(i,n-2):1; if(s>13&&L&&fr+rate>=L-1e-3) return 'ok'; if(at&&n<at.n&&s>=44&&s<=91&&(s<70||s>74)){ let k=n; while(k<at.n&&g.st(i,k)===s) k++; if(k===at.n) return '?' } /* that move could be cancelled by the real press; from which frame on isn't known */ return 'busy' },
  // every pose needed around the press, worked out in one pass
  around(g,at,span){ if(at.near5&&at.near5.span>=span) return at.near5; const i=at.i,n0=at.n,stop=n0+at.real.j,G=this.carry(g,i,n0,n0+span,stop,{free:SHIELD.has(g.st(i,n0)),z:at.kind==='zps'||at.z}),marks=new Map(),log=new Map(); let last=n0; while(last<n0+span&&G.rows[last]) last++; g.depth(i,n0); for(let k=Math.max(2,n0-span);k<=last;k++) marks.set(k,null); this.before(G,i,last,{marks,log:{push:e=>{ if(last+e[0]>=n0) log.set(last+e[0],{P:e[7].clone(),S:null}) /* the pose already has swinging parts where they were on that frame. e[8].S is where they go next */ }}}); return at.near5={span,G,marks,log,last} },
  // press tech d frames after the real one (before it when d < 0). full: play on past the frames where it can still reflect
  shifted(g,at,tech,d,opt_={}){ const {full=true,trace=null,ts=d}=opt_; /* ts: how far the recorded trigger is moved */ const S=this.S,Ch=this.Ch,p=Ch.pcd,i=at.i,n0=at.n,F=n0+d,real=at.real,stop=n0+real.j,end=Math.max(n0,stop),lim=g.known(i,1e9,end),q=parse(tech),N=this.around(g,at,Math.max(5,Math.abs(d))),G=N.G,on={floor:g.y(i,Math.max(0,n0-1)),real:real.type}; if(F>N.last||F<2) return G.why==='acts'?{type:'busy',why:'acts',j:0}:{type:'?',why:G.why};
    const own=opt_.own!==false&&(at.kind===tech||at.kind==='adt'&&tech==='adt'+at.v),free=this.can(d>0?G:g,i,F,d>0?null:at); if(free==='?') return {type:'?',why:'cancel'}; if(free==='roll') return {type:'roll',j:0}; let m=q.m,v=q.v,f0=F; if(free!=='ok'){ if(m==='adt'&&F+1<=N.last&&this.can(G,i,F+1)==='ok'){ m='digital'; v=140; f0=F+1 } /* only the click counts: it comes out as a normal powershield */ else return {type:'busy',why:free,j:0} }
    const B=N.marks.get(f0); if(!B||!B.A) return {type:'?',why:'pose'}; const mem=new Map(),near={near:null},drain=l=>f(p(0x278)*f(f(l*f(p(0x2F0)-p(0x2EC)))+p(0x2EC)));
    const shots=(b,sh,n,j)=>{ const all=[]; for(const t of at.near){ const cur=this.laser(t,n,stop,on); if(!cur) continue; const pv=this.laser(t,n-1,stop,on),from=cur.p0||(pv||cur).c,p0=cur.c.map((c,h)=>from[h]||c); let k=mem.get(t); if(!k) mem.set(t,k={near:null,graze:null}); const h=S.touch(b,sh,p0,cur.c,cur.k,k,cur.r,cur.refl); if(k.near!==null&&(near.near===null||Math.abs(k.near)<Math.abs(near.near))) near.near=k.near; if(k.graze&&k.graze.fresh) delete k.graze.fresh; all.push({t,p0,cur:cur.c,r:cur.r,refl:cur.refl,h}) } return all };
    const build=(P,x,face,n,dS)=>{ S.y=g.y(i,Math.min(n,end)); P=S.root(P,x,face,g.depth(i,Math.min(n,end))); if(dS) Ch.dynPut(dS,P); for(let e=0;e<3;e++) P.s[3*Ch.sb+e]=1; Ch.has=[]; const M=Ch.world(P,0,0,0); return [{hb:g.safe(i,Math.min(n,end))&&n<f0?[]:S.hurt(M),m:S.flat?G_.PSS.concat(S.flat,M[Ch.sb],new Float32Array(12)):Float32Array.from(M[Ch.sb]),c:mv(M[Ch.sb],[0,0,0]),x},M] };
    // frames without a shield, up to a late press
    for(let n=n0;n<f0;n++){ const e=N.log.get(n); if(!e) return {type:'?',why:'pose'}; const [b]=build(e.P.clone(),G.x(i,n),this.points(G,i,n),n,e.S),all=shots(b,null,n,n-f0); if(trace) trace.push({j:n-F,n,b,sh:null,x:b.x,y:S.y,face:G.face(i,n),L:all}); const hit=all.find(a=>a.h); if(hit) return {...hit.h,j:n-F,early:true,near:near.near} }
    const g0=Ch.guardEnter(B.A.clone()); let dS=B.G,x=G.x(i,f0-1),gv=G.gv(i,f0-1),hp=f0===n0?(real.j===0&&real.type!=='reflected'?g.sh(i,n0-1):g.sh(i,n0)):f0<n0?g.sh(i,f0-1):Math.min(f(p(0x260)),f(g.sh(i,n0-1)+REGEN*(f0-n0))) /* it refills by .07 a frame, but not on the frame of the press */,ls=S.lsOf(f(v/140)); const max=f(p(0x260)); let off=false;
    { const t=Ch.F(0x138),s=G.st(i,f0-1); if(s===DASH||s===RUN) gv=Math.max(-t,Math.min(t,gv)); if(s===DASH) gv=f(gv-f(f(gv*p(0x54))*g.grip(i,Math.min(f0-1,end)))) } const face=f0===n0?g.face(i,n0):f0<n0?g.face(i,f0):this.turned(G,i,f0,end);
    for(let j=0;f0+j<n0+16+Math.max(0,d);j++){ const n=f0+j,u=Math.min(Math.max(f0,n-1),lim); if(j&&!(d===0&&own&&n<=stop&&SHIELD.has(g.st(i,n)))&&n<=lim&&!(m==='adt'&&j===1)){ if(own&&!(g.trig(i,n-ts)>0)) off=true; const out=off&&j>=p(0x268)?'release':G.leaves(i,n,f0); if(out) return {type:'left',how:out,j:n-F,near:near.near} }
      let sh=true,refl=false; if(own&&!(m==='adt'&&(j===1||j===2))){ const q=S.lsOf(f(g.trig(i,Math.min(Math.max(f0,n-1),Math.max(f0,lim))-ts))); ls=q<0?j?ls:0:q } if(m==='digital'){ if(j) hp=f(hp-drain(ls)); refl=j<2 } else if(j===1||j===2){ if(j===1) hp=f(hp-drain(ls)); else hp=Math.min(max,f(hp+REGEN)); sh=false; refl=true } else if(j>2){ if(j===3){ hp=Math.min(max,f(hp+REGEN)); if(!own) ls=S.lsOf(1) } hp=f(hp-drain(ls)) } if(hp<0) hp=0;
      if(!full&&!refl&&j>0) return {type:'none',j,near:near.near,quick:true};
      const [sx,sy]=g.stick(i,u); Ch.guardStep(g0,j>=Ch.N?1:f(j/Ch.N),sx,sy,face);
      if(at.kind!=='late'&&d===0&&f0===n0&&g.has(i,Math.min(n,end))) x=g.x(i,Math.min(n,end)); else { let q=Ch.fric; if(Math.abs(gv)>Ch.walkMax) q=f(q*p(0x6C)); gv=Math.abs(gv)<=q?0:f(gv-Math.sign(gv)*q); x=f(x+gv+this.drift(g,i,n,stop,gv)) }
      const [b,M]=build(g0.P,x,face,n,dS); if(dS) dS=Ch.dynStep(dS,M,S.y); if(g.safe(i,n0)&&d===0) b.hb=[]; const s={s:Ch.shieldScale(hp,ls),sh,refl,hp,ls},all=shots(b,s,n,j); if(trace) trace.push({j:n-F,n,b,sh:s,x,y:S.y,face,L:all}); const hit=all.find(a=>a.h); if(hit&&trace&&hit.h.type==='reflected') trace.more=this.onward(g0,j,sx,sy,face,()=>{ let q=Ch.fric; if(Math.abs(gv)>Ch.walkMax) q=f(q*p(0x6C)); gv=Math.abs(gv)<=q?0:f(gv-Math.sign(gv)*q); return x=f(x+gv) },dS,g.depth(i,Math.min(n,end))); if(hit) return {...hit.h,j:n-F,near:near.near,t:hit.t,burst:!!(hit.refl&&!hit.refl[hit.h.hb])} }
    return {type:'none',j:16,near:near.near} },
  // the way they face as frame n starts: only a turn in progress changes it
  turned(G,i,n,end){ const s=G.st(i,n-1); if(s!==TURN) return G.face(i,n-1); const H=this.carry(G,i,n,n+1,end,{look:true}),e=H.rows[n]; return e?(e.st===TURN||e.st===DASH?e.face:G.face(i,n-1)):G.face(i,n-1) }
});
G.PSH={parse};
})(typeof self!=='undefined'?self:window);
