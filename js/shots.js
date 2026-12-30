// every laser Falco fires from a short hop, whether or not anybody shielded against it: how high it flies, on which frame it was fired, and what the other player was doing when it got there
(function(G){'use strict'; const {SHIELD,SLUG}=G.SLP,LASER=55,AIR=344,JUMP=new Set([25,26]),inAir=s=>s>=AIR&&s<=AIR+2;
const LVL=G.PSD.lasers,HT=Object.keys(LVL).map(Number).sort((a,b)=>a-b); // the 47 heights a short hop on flat ground allows, 1 = highest
const heightNo=y=>{ let b=0,e=.0026; for(const i of HT){ const d=Math.abs(LVL[i].y-y); if(d<e){ e=d; b=i } } return b };
// the 22 stances of the data site, by what the replay says on one frame. to = 1 when facing the laser, -1 when facing away. -1 = none of them
const stance=(s,fr,to)=>{ const a=to>0?0:1; if(s===14) return a; if(s===40) return 2+a; if(s===39) return 4; if(s===41) return 5; if(s>=15&&s<=17) return s-9+3*a; if(s===18) return (fr<=1?to:-to)<0?12:13; if(s===42||s===43) return 14+a; if(s===20) return 16+a; if(s===21) return 18+a; return -1 };
// y0 = the floor Falco jumped from. b = the frame of B, counted from the first one in the air. h = which of the 47 heights, 0 = another one. d, c = the other player and their character, ps = their stance when it got there (or before they put up a shield), near = they were on that same floor
function shots(g){ const out=[]; for(const t of g.lasers.values()){ if(t.kind!==LASER) continue; const q=t.p[t.n0],i=q&&q.own; if(i===undefined||i<0||i>3||!g.has(i,t.n0)||SLUG[g.kind(i,t.n0)]!=='falco') continue;
    let k=t.n0; if(!inAir(g.st(i,k))) k--; /* the lowest ones come out on the frame he lands */ if(!g.has(i,k)||!inAir(g.st(i,k))) continue; while(g.has(i,k-1)&&inAir(g.st(i,k-1))) k--; const nB=k,loop=t.n0-nB>20; while(g.has(i,k-1)&&JUMP.has(g.st(i,k-1))) k--; if(!g.has(i,k-1)||g.st(i,k-1)!==24) continue; /* a second jump, a fall or a run off an edge */
    const y0=g.y(i,k-1),up=g.has(i,k)?g.y(i,k)-y0:9; if(up>2.6) continue; /* full hop */ const y=q.y-y0,h=loop?0:heightNo(y),s={t,i,n:t.n0,b:nB-k+1,age:t.n0-nB,y,h,y0,up,loop,d:-1,ps:-1};
    const o=[0,1,2,3].find(o=>o!==i&&g.players[o]&&g.has(o,t.n0)); if(o!==undefined){ s.d=o; s.c=SLUG[g.kind(o,t.n0)]; const dir=Math.sign(q.vx); for(let n=t.n0;n<=t.n1;n++){ const a=t.p[n]; if(!a||a.own!==i||!g.has(o,n)) break; const gap=(g.x(o,n)-a.x)*dir; if(gap<-5) break; if(gap>10&&!(n===t.n1&&gap<25)) continue; let m=n; while(m>1&&g.has(o,m-1)&&SHIELD.has(g.st(o,m))) m--; s.met=n; s.st=g.st(o,m); s.dy=g.y(o,m)-y0; s.air=g.old?0:g.u[g.post[o][m]+0x2F]; if(!s.air) s.ps=stance(s.st,g.fr(o,m),-dir*g.face(o,m)); s.near=!s.air&&s.ps>=0&&Math.abs(s.dy)<.05; break } }
    out.push(s) } return out }
G.PSHOTS={shots,heightNo,stance,HT};
})(typeof self!=='undefined'?self:window);
