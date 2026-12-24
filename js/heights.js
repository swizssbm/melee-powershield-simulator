// height types of Falco's lasers. The 47 short-hop heights fall into five groups; a laser in between (slopes, full hops, platforms) goes to the nearer group
(function(G){'use strict'; const L=G.PSD.lasers,ids=Object.keys(L).map(Number).sort((a,b)=>L[a].y-L[b].y),LOW=L[ids[0]].y,TOP=L[ids[ids.length-1]].y,E=.02;
const T=[['under','Lower than normally possible'],['vlow','Very low'],['low','Low'],['mid','Mid'],['high','High'],['vhigh','Very high'],['over','Higher than normally possible']],CUT=[7.5,9.7,14.5,18];
const type=y=>y<LOW-E?0:y>TOP+E?6:1+CUT.filter(c=>y>c).length;
const nearest=y=>ids.reduce((a,b)=>Math.abs(L[b].y-y)<Math.abs(L[a].y-y)?b:a);
const range=k=>{ if(k===0) return 'under '+LOW.toFixed(1); if(k===6) return 'over '+TOP.toFixed(1); const y=ids.map(i=>L[i].y).filter(y=>type(y)===k); return y[0].toFixed(1)+' to '+y[y.length-1].toFixed(1) };
G.PSL={type,nearest,range,NAMES:T.map(t=>t[1]),KEYS:T.map(t=>t[0]),ids} })(typeof self!=='undefined'?self:window);
