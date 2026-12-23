const fs=require('fs');const log=console.log;console.log=()=>{};const{A,F,D}=require('./ev.js');console.log=log;
const T={};for(const f of fs.readdirSync('pdf').filter(f=>f.endsWith('.txt'))){const t=fs.readFileSync('pdf/'+f,'utf8');const uid=f.slice(0,-4),L=[];
 for(const b of t.split(/le ?sion \d+/).slice(1)){const m=/segm ?ent num ?bers involved\s+([\d a-c,]+)/.exec(b);if(!m)continue;L.push({segs:m[1].split(/[, ]+/).filter(Boolean),to:/Tot ?al occlusion\s+Yes/.test(b)})}T[uid]=L}
let miss=Object.keys(T).filter(u=>!D.sie.some(s=>s.study_uid===u)).length;log('pdf',Object.keys(T).length,'unmatched',miss);
const TERR=s=>s==='5'?'LM':['6','7','8','9','9a','10','10a'].includes(s)?'LAD':['1','2','3','4'].includes(s)||s.startsWith('16')?'RCA':'LCx';
const ev=(p,show)=>{let L=0,Lh=0,Lt=0,TO=0,TOh=0,P=0,Ph=0,Pt=0,Lc=0;const sg={};D.sie.forEach((s,i)=>{const t=T[s.study_uid];if(!t)return;const o=A.study(F['sie'+i],()=>1,p),ps=o.lesions.map(l=>l.segs),less=o.less.map(l=>l.seg),pt=new Set(ps.flat().map(TERR)),ts=t.flatMap(l=>l.segs);
 for(const l of t){L++;const h=l.segs.some(x=>ps.flat().includes(x));Lh+=h;Lt+=l.segs.some(x=>pt.has(TERR(x)));Lc+=l.segs.some(x=>ps.flat().includes(x)||less.includes(x));if(l.to){TO++;TOh+=h}}
 for(const q of ps){P++;Ph+=q.some(x=>ts.includes(x));Pt+=q.some(x=>ts.map(TERR).includes(TERR(x)))}if(show)log(i,'expert',t.map(l=>l.segs.join('+')+(l.to?'TO':'')).join(' '),'| app',ps.map(x=>x.join('+')).join(' '),'| less',less.join(' '))});
 log(JSON.stringify(p),`lesions ${L} found exact ${Lh} (${(Lh/L*100).toFixed(0)}%) incl. less-likely ${Lc} right vessel ${Lt} | occlusions ${TO} hit ${TOh} | suggestions ${P} exact ${Ph} (${(Ph/P*100).toFixed(0)}%) right vessel ${Pt} (${(Pt/P*100).toFixed(0)}%)`)};
ev({thr:.5,w:.5},true);
