// projectiles besides Falco's laser: hitbox sizes (units) and how each one moves. Measured in the real game
(function(G){'use strict';
// s: hitbox radius in each state that can be reflected. g, T: gravity and top fall speed. h: height of its centre when it lies on the floor (by age for the tumbling pill)
// off: hitbox place relative to the recorded position, for something moving right. ages: size by age. first: the state it is in as it leaves the hand
// burst: the state it is in once it has blown up, with the size on each frame since. A burst can be shielded but never reflected
const F=(n,r,o)=>({n,s:{0:r},...o}), PILL=[3.5,1.5,1.5,1.5,0,0,0,1.5,1.5,1.5,3.5,4], all=(r,n)=>Array(n).fill(r);
const KIND={
  54:{n:"Fox's laser",beam:3},
  48:F("Mario's fireball",2.3436,{g:.036,T:1.66,h:1.5}), 105:F("Luigi's fireball",1.953), 49:F("Dr. Mario's pill",3.1248,{g:.04,T:1.66,h:a=>PILL[a%12]}),
  50:F("Kirby's cutter",3.1248,{off:[-5.4684,5.4684]}),
  58:{n:"Link's bomb",s:{2:3.663828,3:3.663828},g:.048,T:2.33,first:2,burst:{st:5,r:[4.99968,3.831786,3.831786,2.49984,2.49984]}},
  59:{n:"Young Link's bomb",s:{2:3.663828,3:3.663828},g:.049,T:2.31,first:2,burst:{st:5,r:[...Array(20)].map((_,i)=>i%3===1?6.6402:0)}},
  60:{n:"Link's boomerang",s:{1:4.6872,2:3.1248,3:2.7342},first:1}, 61:{n:"Young Link's boomerang",s:{1:4.2966,2:3.331818,3:3.331818},first:1},
  64:{n:"Link's arrow",s:{1:.999936},g:.053,first:1}, 65:{n:"Young Link's arrow",s:{1:.999936},g:.06,first:1},
  66:F('PK Fire',2.1483), 86:{n:"Yoshi's egg",s:{1:3.906},g:.08,T:2.6,first:1,cracks:true,burst:{st:2,r:all(9.764999,9)}}, 88:F("Yoshi's star",2.999808),
  89:F("Pikachu's Thunder Jolt",3.999744,{end:1}), 91:F("Pichu's Thunder Jolt",3.999744,{end:1}), 93:{n:"Samus's bomb",s:{1:1.953},g:.03,T:1.21,first:1,burst:{st:3,r:[...all(5.999615,11),...all(3.999744,3),...all(1.999872,3)]}},
  94:{n:'Charge Shot',s:{1:1.1718,2:1.5624,3:1.953,4:2.3436,5:2.7342,6:3.1248,7:3.5154,8:4.6872}}, 95:{n:"Samus's missile",s:{0:1.953,1:2.3436}},
  99:{n:"Peach's turnip",s:{2:3.04668},g:.051,T:1.85,first:2}, 106:{n:"Ice Climbers' ice",s:{2:3.1248,3:3.1248},g:.2,T:1.8,h:4,first:2}, 107:F('Blizzard',2.3436,{ages:[3,3.906]}),
  122:F("Game & Watch's sausage",2.9295,{g:.04}) };
// short names for sentences
const WORD={55:'laser',54:'laser',48:'fireball',105:'fireball',49:'pill',50:'cutter',58:'bomb',59:'bomb',60:'boomerang',61:'boomerang',64:'arrow',65:'arrow',66:'PK Fire',86:'egg',88:'star',89:'jolt',91:'jolt',93:'bomb',94:'charge shot',95:'missile',99:'turnip',106:'ice block',107:'blizzard',122:'sausage'};
const name=k=>k===55?"Falco's laser":KIND[k].n;
const near=(a,b,e)=>Math.abs(a-b)<=e;
// how the speed changes on the next frame, going by the last recorded change
function drift(K,a,z){ let ex=0,ey=-(K.g||0); if(z&&z.st===a.st){ const dx=a.vx-z.vx,dy=a.vy-z.vy; if(Math.abs(dx)<.13) ex=dx; if(K.g){ if(dy<=.002&&dy>=-K.g-.004) ey=dy } else if(Math.abs(dy)<.13) ey=dy } if(K.T&&a.vy+ey<-K.T-.02) ey=Math.min(0,-K.T-a.vy); return [ex,ey] }
// did something happen to it on frame k that free flight does not explain?
function jolt(t,k){ const K=KIND[t.kind],a=t.p[k-1],b=t.p[k]; if(!a) return false; if(!b) return true; if(a.st===K.end) return false; if(b.st!==a.st) return b.st!==K.end; const [ex,ey]=drift(K,a,t.p[k-2]); return !near(b.vx-a.vx,ex,.07)||!near(b.vy-a.vy,ey,.07)||(b.x===a.x&&b.y===a.y&&Math.abs(a.vx)+Math.abs(a.vy)>.01) }
// is it close enough to a fighter standing at x, y on frame k to be what touched them?
const reach=(t,k,x,y)=>{ const q=t.p[k]||t.p[k-1]; return !!q&&Math.abs(q.x-x)<26&&q.y-y>-12&&q.y-y<36 };
// where its hitboxes are on frame n when nothing has touched it before frame stop: recorded up to there, carried on by its own motion after
// at = {floor: height of the ground under the defender, real: what the replay shows happening on frame stop}
function spot(t,n,stop,at={}){ const K=KIND[t.kind],B=K.burst,b=t.p[stop]; if(n<t.n0) return null; const one=(p,r,refl,fresh)=>r?{k:n-t.n0+1,X:p.x,Y:p.y,c:[[p.x,p.y,0]],r:[r],refl:[refl],p0:fresh?[[p.x,p.y,0]]:null}:null;
  let k=Math.min(n,t.n1,stop-1); if(k<t.n0) k=t.n0; let p=t.p[k]; if(!p) return null; const live=K.s[p.st]!==undefined;
  if(B&&p.st===B.st){ let a=k; while(a>t.n0&&t.p[a-1]&&t.p[a-1].st===B.st) a--; const m=n>=stop&&b&&b.st===B.st?stop:k; return one(p,B.r[Math.round(t.p[a].t-t.p[m].t)+n-m],false,true) } /* already blown up. Its own timer says how far along it is: the blast pauses while it is hitting someone */
  if(!live){ if(n<stop||!b||K.first===undefined) return null; return one(b,K.s[K.first],true,true) } /* still in the hand a frame before it touched something: it was thrown point-blank */
  const blown=B&&b&&n>=stop&&b.st===B.st; if(blown){ const [,ey]=drift(K,p,t.p[k-1]); /* the floor lifts it a little as it lands, a shield does not. Bombs also bounce off shields without blowing up */ if(b.y>p.y+p.vy+ey+.01||(!K.cracks&&at.real!=='hit')) return one(b,B.r[n-stop],false,true) }
  let {x,y,vx,vy}=p; if(n>k){ const z=t.p[k-1],[ex,ey]=drift(K,p,z),lies=K.h&&z&&z.st===p.st&&z.y===p.y&&Math.abs(vy)>.1; for(let i=k+1;i<=n;i++){ vx+=ex; vy+=ey; if(K.T&&vy<-K.T) vy=Math.min(-K.T,p.vy); x+=vx; if(lies) continue; y+=vy; const f=at.floor;
    if(f!==undefined&&p.y>f-1&&K.h){ const h=f+(typeof K.h==='function'?K.h(i-t.n0):K.h); if(y<h){ y=h; if(vy<0){ vx*=.85; vy*=-.85 } } } } }
  const r=K.ages&&n-t.n0<K.ages[0]?K.ages[1]:K.s[p.st]; let c=[x,y,0]; if(K.off){ const s=Math.hypot(vx,vy)||1,u=vx/s,w=vy/s,q=u<0?-1:1; c=[x+K.off[0]*u-K.off[1]*w*q,y+K.off[0]*w+K.off[1]*u*q,0] }
  const o={k:n-t.n0+1,X:x,Y:y,c:[c],r:[r],refl:[true],p0:null}; if(blown&&B.r[n-stop]){ o.c.push([b.x,b.y,0]); o.r.push(B.r[n-stop]); o.refl.push(false) } return o }
G.PSI={KIND,WORD,name,jolt,spot,reach};
})(typeof self!=='undefined'?self:window);
