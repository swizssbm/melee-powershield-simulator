// finds the replays inside a .zip and unpacks them one at a time, when they are needed. The browser does the unpacking (DecompressionStream)
(function(){'use strict';
const MAX=2**28,DEEP=2; // nothing over 256 MB is unpacked (replays are a few MB), and zips inside zips are opened two levels down
const u64=(v,o)=>v.getUint32(o,true)+v.getUint32(o+4,true)*2**32,view=async b=>new DataView(await b.arrayBuffer());
const DAMAGED='it is damaged or incomplete';

// ---------- the checksum every zip stores for each file, so a damaged replay is reported instead of read ----------
const T=[...Array(4)].map(()=>new Uint32Array(256)); for(let i=0;i<256;i++){ let c=i; for(let k=0;k<8;k++) c=c&1?c>>>1^0xEDB88320:c>>>1; T[0][i]=c } for(let i=0;i<256;i++) for(let k=1;k<4;k++) T[k][i]=T[k-1][i]>>>8^T[0][T[k-1][i]&255];
function crc(u){ const [a,b,c,d]=T,n=u.length&~3; let x=-1,i=0; for(;i<n;i+=4){ x^=u[i]|u[i+1]<<8|u[i+2]<<16|u[i+3]<<24; x=d[x&255]^c[x>>>8&255]^b[x>>>16&255]^a[x>>>24] } for(;i<u.length;i++) x=a[(x^u[i])&255]^x>>>8; return ~x>>>0 }

// ---------- one file in a zip. It stands in for a File: same name, size, slice(0, n) and arrayBuffer() ----------
class Entry{
  constructor(src,path,e){ this.src=src; this.path=path; this.name=path.replace(/^.*\//,''); this.size=e.size; this.crc=e.crc; this.e=e; this.zip=true }
  // where the packed bytes are: after a second header, which has its own lengths
  async packed(){ const {at,packed}=this.e,h=await view(this.src.slice(at,at+30)); if(h.byteLength<30||h.getUint32(0,true)!==0x04034B50) throw Error(DAMAGED); const a=at+30+h.getUint16(26,true)+h.getUint16(28,true),b=this.src.slice(a,a+packed); if(b.size!==packed) throw Error(DAMAGED); return b }
  // the first n bytes. Anything past the size the zip gives is an error, so a zip can't unpack into more than it says
  async read(n){ const b=await this.packed(),out=new Uint8Array(n),r=(this.e.how===8?b.stream().pipeThrough(new DecompressionStream('deflate-raw')):b.stream()).getReader(); let k=0;
    for(;;){ const {done,value}=await r.read(); if(done) break; if(k+value.length>=n&&n<this.size){ out.set(value.subarray(0,n-k),k); k=n; r.cancel().catch(()=>{}); break } if(k+value.length>n){ r.cancel().catch(()=>{}); throw Error(DAMAGED) } out.set(value,k); k+=value.length }
    if(k!==n) throw Error(DAMAGED); return out }
  slice(a,b){ return {arrayBuffer:async()=>(await this.read(Math.min(b,this.size))).slice(a).buffer} }
  async arrayBuffer(){ const u=await this.read(this.size); if(crc(u)!==this.e.crc) throw Error(DAMAGED); return u.buffer }
}

// ---------- the list of files, kept at the end of the zip ----------
async function list(f){ const n=Math.min(f.size,65557),v=await view(f.slice(f.size-n)); let p=n-22; while(p>=0&&!(v.getUint32(p,true)===0x06054B50&&p+22+v.getUint16(p+20,true)<=n)) p--;
  if(p<0) throw Error(DAMAGED); if(v.getUint16(p+4,true)&&v.getUint16(p+4,true)!==0xFFFF) throw Error('it is one part of a split zip');
  let size=v.getUint32(p+12,true),at=v.getUint32(p+16,true),end=f.size-n+p;
  // zips over 4 GB or 65,535 files have a second, bigger record in front of this one
  const l=end>=76?await view(f.slice(end-20,end)):null; if(l&&l.getUint32(0,true)===0x07064B50){ let z=null; for(const q of [u64(l,8),end-76]){ z=await view(f.slice(q,q+56)); if(z.byteLength===56&&z.getUint32(0,true)===0x06064B50){ size=u64(z,40); at=u64(z,48); end=q; break } z=null } if(!z) throw Error(DAMAGED) }
  if(size>MAX||size>end) throw Error(DAMAGED); const shift=end-size-at,d=await view(f.slice(end-size,end)),out=[],u8=new TextDecoder('utf-8',{fatal:true}),old=new TextDecoder('windows-1252'); if(shift<0) throw Error(DAMAGED);
  for(let o=0;o+46<=d.byteLength;){ if(d.getUint32(o,true)!==0x02014B50) throw Error(DAMAGED); const nl=d.getUint16(o+28,true),xl=d.getUint16(o+30,true),b=new Uint8Array(d.buffer,o+46,Math.min(nl,d.byteLength-o-46)); let name; try{ name=u8.decode(b) }catch(x){ name=old.decode(b) }
    const e={flag:d.getUint16(o+8,true),how:d.getUint16(o+10,true),crc:d.getUint32(o+16,true),packed:d.getUint32(o+20,true),size:d.getUint32(o+24,true),at:d.getUint32(o+42,true),name:name.replace(/\\/g,'/')};
    for(let x=o+46+nl,m=Math.min(x+xl,d.byteLength);x+4<=m;){ const id=d.getUint16(x,true),l=d.getUint16(x+2,true); if(id===1){ let q=x+4; for(const k of ['size','packed','at']) if(e[k]===0xFFFFFFFF&&q+8<=m){ e[k]=u64(d,q); q+=8 } } x+=4+l }
    e.at+=shift; out.push(e); o+=46+nl+xl+d.getUint16(o+32,true) }
  return out }

// every replay in a zip. What can't be opened goes in problems, as [zip, why, whether the rest of it did open]
async function open(f,path,problems=[],deep=0){ const out=[],why=new Set(); let L; if(typeof DecompressionStream==='undefined'){ problems.push([path,'this browser is too old to open zips, so extract it first']); return out }
  try{ L=await list(f) }catch(x){ problems.push([path,x.message===DAMAGED||/split/.test(x.message)?x.message:'it could not be read']); return out }
  for(const e of L){ const slp=/\.slp$/i.test(e.name),zip=/\.zip$/i.test(e.name); if(!slp&&!zip||/(^|\/)(__MACOSX\/|\._)/.test(e.name)) continue; // Macs add a hidden twin of every file
    if(zip&&deep>=DEEP){ problems.push([path+'/'+e.name,'it is too many zips deep, so extract it first']); continue }
    if(e.flag&1){ why.add('it has a password'); continue } if(e.how!==8&&e.how!==0){ why.add('it is packed in a way browsers can\'t open, so extract it first'); continue } if(e.size>MAX){ if(slp) why.add(DAMAGED); else problems.push([path+'/'+e.name,'it is a very big zip inside another one, so extract it first']); continue }
    const x=new Entry(f,path+'/'+e.name,e); if(slp){ out.push(x); continue }
    try{ const b=new Blob([await x.arrayBuffer()]); for(const y of await open(b,x.path,problems,deep+1)) out.push(y) }catch(z){ problems.push([x.path,DAMAGED]) } }
  for(const w of why) problems.push([path,w,out.length>0]); return out }
window.PSZ={open,list,crc};
})();
