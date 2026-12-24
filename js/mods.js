// finds games where characters have moves that aren't theirs, as in Build a Melee. Mods that only change how the game looks pass
(function(G){'use strict';
// the animation each special-move action uses, from action 341 up, by in-game character number. From the Melee decomp; [a,n] stands for n numbers counting up from a
const RAW=[
  /* Mario */ [-1,-1,[295,8]],
  /* Fox */ [[295,15],[309,8],314,[317,4],318,[321,6]],
  /* Captain Falcon */ [[295,20],316,315,317],
  /* Donkey Kong */ [[295,24],[315,22]],
  /* Kirby */ [[295,10],52,52,[305,4],[308,6],317,[314,3],318,[318,2],[319,3],[307,2],[308,3],318,[318,2],319,317,[322,32],[353,2],[354,3],[356,2],[357,122]],
  /* Bowser */ [[295,9],302,[304,5],307,[309,7]],
  /* Link */ [295,-1,-1,[296,18]],
  /* Sheik */ [[295,9],305,304,306,308,307,309,[309,3],[311,6]],
  /* Ness */ [62,66,[295,2],67,[297,25],319,[322,4],323],
  /* Peach */ [[295,3],[68,5],[298,4],[301,7],304,[308,10]],
  /* Popo */ [[295,26]],
  /* Nana */ [[295,26]],
  /* Pikachu */ [[295,4],[300,2],299,[302,2],300,305,304,[306,14]],
  /* Samus */ [[295,18]],
  /* Yoshi */ [37,-1,[39,2],37,[295,2],[296,2],[297,3],[299,2],[300,14]],
  /* Jigglypuff */ [[295,32]],
  /* Mewtwo */ [[295,13],309,308,310,309,[311,3]],
  /* Luigi */ [[295,4],[301,2],[299,2],[303,2],301,307,[305,2],[308,4]],
  /* Marth */ [[295,32]],
  /* Zelda */ [[295,9],[303,3],[305,6]],
  /* Young Link */ [295,[239,2],[296,18]],
  /* Dr. Mario */ [[239,2],[295,8]],
  /* Falco */ [[295,15],[309,8],314,[317,4],318,[321,6]],
  /* Pichu */ [[295,4],[300,2],299,[302,2],300,305,304,[306,14]],
  /* Game & Watch */ [46,[49,3],59,62,68,[70,2],73,[75,2],[295,28]],
  /* Ganondorf */ [-1,-1,-1,-1,-1,-1,[301,14],316,315,317],
  /* Roy */ [[295,32]]];
const MOVES=RAW.map(r=>r.flatMap(v=>Array.isArray(v)?[...Array(v[1])].map((_,i)=>v[0]+i):v));
// whose item each one is. Anyone can end up holding or reflecting it, but only that character can make it
const OWNER={48:0,49:21,50:4,51:4,54:1,55:22,56:1,57:22,58:6,59:20,60:6,61:20,62:6,63:20,64:6,65:20,66:8,67:8,68:8,69:8,70:8,71:8,72:8,73:8,74:1,75:22,76:6,77:20,78:8,79:7,80:7,81:12,82:23,83:0,84:21,85:7,86:14,88:14,89:12,90:12,91:23,92:23,93:13,94:13,95:13,96:13,97:7,98:9,99:9,100:5,101:8,102:8,103:9,104:9,105:17,106:10,107:10,108:19,109:19,110:16,111:9,112:16,113:10,114:24,115:24,116:24,117:24,118:24,119:24,120:24,121:24,122:24,124:24};
const own=(kind,state,anim)=>!MOVES[kind]||MOVES[kind][state-341]===anim;
// kinds: every character seen in the match. extra: it has characters Melee doesn't, whose items can't be judged
const foreign=(items,kinds,extra)=>!extra&&[...items].some(t=>{ const k=OWNER[t]; return k!==undefined&&!kinds.has(k)&&!(k===10&&kinds.has(11)) });
G.PSM={MOVES,OWNER,own,foreign};
})(typeof self!=='undefined'?self:window);
