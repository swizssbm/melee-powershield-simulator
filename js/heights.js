// height types of Falco's lasers, and groups for the frame B was pressed on. The 47 short-hop heights fall into five groups; a laser in between (slopes, full hops, platforms) goes to the group of the nearest one.
// Nobody agrees on what counts as low, mid or high, so the limits can be moved: CUT = where Low, Mid, High and Very high start, TCUT = where Early, Middle, Late and Very late start. The browser remembers them, for the data site too
(function(G){'use strict'; const L=G.PSD.lasers,ids=Object.keys(L).map(Number).sort((a,b)=>L[a].y-L[b].y),LOW=L[ids[0]].y,TOP=L[ids[ids.length-1]].y,E=.02;
const T=[['under','Lower than normally possible'],['vlow','Very low'],['low','Low'],['mid','Mid'],['high','High'],['vhigh','Very high'],['over','Higher than normally possible']],TNAMES=['','Very early','Early','Middle','Late','Very late'],CUT0=[7.5,9.7,14.5,18],TCUT0=[4,6,9,12];
const load=(k,d)=>{ try{ const v=JSON.parse(localStorage.getItem(k)); if(Array.isArray(v)&&v.length===4&&v.every((x,i)=>Number.isFinite(x)&&(!i||x>=v[i-1]))) return v }catch(e){} return [...d] },save=(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)) }catch(e){} };
const CUT=load('heightGroups',CUT0),TCUT=load('timeGroups',TCUT0),of={},group=(v,cut)=>1+cut.filter(c=>v>=c).length,sort=()=>{ for(const i of ids) of[i]=group(Math.round(L[i].y*10)/10,CUT) }; sort(); // a height counts as it is shown, with one decimal
const nearest=y=>ids.reduce((a,b)=>Math.abs(L[b].y-y)<Math.abs(L[a].y-y)?b:a);
const type=y=>y<LOW-E?0:y>TOP+E?6:of[nearest(y)];
const range=k=>{ if(k===0) return 'under '+LOW.toFixed(1); if(k===6) return 'over '+TOP.toFixed(1); const y=ids.filter(i=>of[i]===k).map(i=>L[i].y); return y.length?y[0].toFixed(1)+' to '+y[y.length-1].toFixed(1):'none' };
const time=b=>group(b,TCUT),frames=k=>{ const a=k>1?TCUT[k-2]:1,b=Math.min(14,k<5?TCUT[k-1]-1:14); return a>b?'none':a===b?'frame '+a:`frames ${a} to ${b}` };
const set=()=>{ sort(); save('heightGroups',CUT); save('timeGroups',TCUT) };
G.PSL={type,nearest,range,NAMES:T.map(t=>t[1]),KEYS:T.map(t=>t[0]),ids,of,time,frames,TNAMES,CUT,TCUT,CUT0,TCUT0,set} })(typeof self!=='undefined'?self:window);
