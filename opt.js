// =====================================================================================
//  Оптимизация загружений ветра для ЛИРА-САПР.
//  Цель — не раздувать число загружений: оставить только те комбинации, без которых
//  меняется хотя бы одно расчётное усилие. Проверка — по факту, на этой модели:
//   1) элементы (колонны стен, прогоны, ригели) — наибольшая и наименьшая нагрузка q;
//   2) поперечные рамы каждого корпуса (по осям колонн) — M у базы, в карнизах и в коньке,
//      N и Q колонн; плоская рама, МКЭ (стержни Бернулли), базы жёсткие или шарнирные.
//  Комбинация лишняя, если после её удаления любое крайнее значение меняется не больше
//  чем на допуск от наибольшего |значения| этого же усилия (подбор — жадное покрытие).
//  Полный набор по нормам остаётся в Excel; сокращённый — в DXF и в «Комбинациях».
// =====================================================================================
(function(){
const OPT={key:null,val:null};
function optSt(){ if(!S.opt) S.opt={on:false,tol:0.05,base:"fix",el:true,fr:true,mode:"norms"}; if(!S.opt.mode||S.opt.mode==="check") S.opt.mode="norms"; return S.opt; }
window.optSt=optSt;

// ---- плоская рама: жёсткость одна на все комбинации — LU один раз, нагрузок много
function frameModel(L,hL,zr,hR,base){ const h=hL;
  const nodes=[], els=[], nc=6, nr=12, add=p=>(nodes.push(p),nodes.length-1);
  const EIc=2.1e8*3e-4, EIr=2.1e8*2e-4, EA=2.1e8*1e-2;
  let prev=add([0,0]); const b1=prev, cL=[], cR=[], rf=[];
  for(let k=1;k<=nc;k++){ const cur=add([0,h*k/nc]); els.push({n:[prev,cur],EI:EIc,z:[h*(k-1)/nc,h*k/nc],kind:"L"}); cL.push(els.length-1); prev=cur; }
  for(let k=1;k<=nr;k++){ const y1=L*k/nr, cur=add([y1,zr(y1)]); els.push({n:[prev,cur],EI:EIr,y:[L*(k-1)/nr,y1],kind:"R"}); rf.push(els.length-1); prev=cur; }
  for(let k=1;k<=nc;k++){ const cur=add([L,hR*(nc-k)/nc]); els.push({n:[prev,cur],EI:EIc,z:[hR*(nc-k+1)/nc,hR*(nc-k)/nc],kind:"Rc"}); cR.push(els.length-1); prev=cur; }
  const b2=prev, n=nodes.length*3, K=Array.from({length:n},()=>new Float64Array(n));
  els.forEach(e=>{ const [i,j]=e.n, [x1,y1]=nodes[i], [x2,y2]=nodes[j], Le=Math.hypot(x2-x1,y2-y1), c=(x2-x1)/Le, s=(y2-y1)/Le, EI=e.EI;
    const kl=[[EA/Le,0,0,-EA/Le,0,0],[0,12*EI/Le**3,6*EI/Le**2,0,-12*EI/Le**3,6*EI/Le**2],[0,6*EI/Le**2,4*EI/Le,0,-6*EI/Le**2,2*EI/Le],[-EA/Le,0,0,EA/Le,0,0],[0,-12*EI/Le**3,-6*EI/Le**2,0,12*EI/Le**3,-6*EI/Le**2],[0,6*EI/Le**2,2*EI/Le,0,-6*EI/Le**2,4*EI/Le]];
    const T=[[c,s,0,0,0,0],[-s,c,0,0,0,0],[0,0,1,0,0,0],[0,0,0,c,s,0],[0,0,0,-s,c,0],[0,0,0,0,0,1]];
    const dof=[3*i,3*i+1,3*i+2,3*j,3*j+1,3*j+2]; Object.assign(e,{L:Le,kl,T,dof});
    for(let a=0;a<6;a++) for(let b=0;b<6;b++){ let v=0; for(let p=0;p<6;p++){ const tp=T[p][a]; if(!tp) continue; for(let q=0;q<6;q++) v+=tp*kl[p][q]*T[q][b]; } K[dof[a]][dof[b]]+=v; } });
  const fix=base==="pin"?[3*b1,3*b1+1,3*b2,3*b2+1]:[3*b1,3*b1+1,3*b1+2,3*b2,3*b2+1,3*b2+2];
  const free=[]; for(let k=0;k<n;k++) if(!fix.includes(k)) free.push(k);
  const m=free.length, A=free.map(a=>Float64Array.from(free.map(b=>K[a][b]))), P=[...Array(m).keys()];
  for(let i=0;i<m;i++){ let p=i; for(let r=i+1;r<m;r++) if(Math.abs(A[r][i])>Math.abs(A[p][i])) p=r; [A[i],A[p]]=[A[p],A[i]]; [P[i],P[p]]=[P[p],P[i]];
    for(let r=i+1;r<m;r++){ const f=A[r][i]/A[i][i]; A[r][i]=f; if(f) for(let c=i+1;c<m;c++) A[r][c]-=f*A[i][c]; } }
  // qn(e) — нормальная равномерная нагрузка на стержень (+ в локальную y)
  function solve(qn){ const F=new Float64Array(n), fl=els.map((e,k)=>{ const q=qn[k]||0, L=e.L; return [0,q*L/2,q*L*L/12,0,q*L/2,-q*L*L/12]; });
    els.forEach((e,k)=>{ for(let a=0;a<6;a++){ let v=0; for(let p=0;p<6;p++) v+=e.T[p][a]*fl[k][p]; F[e.dof[a]]+=v; } });
    const b=P.map(i=>F[free[i]]); for(let i=0;i<m;i++) for(let r=i+1;r<m;r++) b[r]-=A[r][i]*b[i];
    const x=new Float64Array(m); for(let i=m-1;i>=0;i--){ let s=b[i]; for(let c=i+1;c<m;c++) s-=A[i][c]*x[c]; x[i]=s/A[i][i]; }
    const U=new Float64Array(n); free.forEach((k,i)=>U[k]=x[i]);
    const f=els.map((e,k)=>{ const ug=e.dof.map(d=>U[d]), ul=e.T.map(r=>r.reduce((s,v,j)=>s+v*ug[j],0)); return e.kl.map((r,a)=>r.reduce((s,v,j)=>s+v*ul[j],0)-fl[k][a]); });
    const rm=rf.map(i=>f[i][2]); let mr=0; rm.forEach(v=>{ if(Math.abs(v)>Math.abs(mr)) mr=v; });
    return {"M у базы, левая колонна":base==="pin"?null:f[cL[0]][2],"M в карнизе, слева":-f[cL[nc-1]][5],"M в пролёте ригеля (наиб.)":mr,"M в карнизе, справа":f[cR[0]][2],"M у базы, правая колонна":base==="pin"?null:-f[cR[nc-1]][5],
      "N левой колонны":f[cL[0]][0],"N правой колонны":-f[cR[nc-1]][3],"Q у базы слева":f[cL[0]][1],"Q у базы справа":-f[cR[nc-1]][4]}; }
  return {els,solve}; }

// ---- рамы корпуса: поперёк конька (для плоских и вальмовых — поперёк короткой стороны), по осям колонн
function framesOf(b){ const roof=b.roof, a=Math.abs(+b.alpha||0);
  let across="Y"; // пролёт рамы вдоль Y (рамы стоят на осях X)
  if(roof==="gableY"||roof==="vaultY") across="X"; else if(roof==="mono") across=(b.hi==="E"||b.hi==="W")?"X":"Y"; else if(roof==="flat"||roof==="hip") across=b.Lx>=b.Ly?"Y":"X";
  const axes=across==="Y"?b.xs:b.ys, labs=across==="Y"?b.lx:b.ly, L=across==="Y"?b.Ly:b.Lx;
  const top=(u)=>{ const x=across==="Y"?null:b.x+u, y=across==="Y"?b.y+u:null; return {x,y}; };
  return axes.map((p,i)=>{ const tr=((i<axes.length-1?axes[i+1]-p:0)+(i>0?p-axes[i-1]:0))/2; return {b,across,pos:p,lab:labs[i],trib:tr,L,
    zAt:u=>{ const q=top(u); return roofTopAt(b,q.x==null?p:q.x,q.y==null?p:q.y); },
    sides:across==="Y"?["N","S"]:["W","E"]}; }).filter(f=>f.trib>1e-6); }

// ---- нагрузки рамы для комбинации (tag, col) из зон программы
function frameLoads(F,cs,col){ const b=F.b, zs=cs.zs, rows=cs.rows;
  const wOf=(Z,z)=>{ const rs=rows.get(Z.id); if(!rs) return 0; const r=rs.find(r=>r.z0==null||(z>=r.z0-1e-6&&z<=r.z1+1e-6))||rs[0]; return r.w[col]||0; };
  const wall=(side,z)=>{ const Z=zs.find(Z=>Z.surf==="wall"&&Z.side===side&&String(Z.id).includes(b.id)&&F.pos>=Z.s0-1e-6&&F.pos<=Z.s1+1e-6); return Z?wOf(Z,z):0; };
  const roof=u=>{ const x=F.across==="Y"?F.pos:b.x+u, y=F.across==="Y"?b.y+u:F.pos;
    const Z=zs.find(Z=>Z.surf==="roof"&&String(Z.roof||"").split("+").includes(b.id)&&x>=Z.x0-1e-6&&x<=Z.x1+1e-6&&y>=Z.y0-1e-6&&y<=Z.y1+1e-6); return Z?wOf(Z,0):0; };
  return {wall,roof}; }

// пары направлений, зеркальные для этого здания: W/E — симметрия относительно середины по X, N/S — по Y
function symDrop(){ const B=allBlocks(); if(B.length!==1) return []; const b=B[0]; if(["N","S","W","E"].some(sd=>String(b["col"+sd]||"").trim())) return [];
  const pal=a=>a.every((v,i)=>Math.abs(v-a[a.length-1-i])<1e-3), out=[], by=d=>S.cases.find(c=>c.dir===d);
  const P=purlinsOf(b), pd=(b.purlDir||"X"), Lp=pd==="X"?b.Ly:b.Lx, purlSym=P.every(v=>P.some(w=>Math.abs(w-(Lp-v))<2e-3));
  // зеркало по X (ветер на ось 1 ↔ на последнюю ось): шаги X симметричны, кровля не меняется по X, прогоны поперёк X симметричны
  const symX=pal(b.sx)&&!(b.roof==="mono"&&(b.hi==="W"||b.hi==="E"))&&(pd==="X"||purlSym);
  const symY=pal(b.sy)&&!(b.roof==="mono"&&(b.hi==="N"||b.hi==="S"))&&(pd==="Y"||purlSym);
  if(symX&&by("W")&&by("E")) out.push(by("E").id); if(symY&&by("N")&&by("S")) out.push(by("S").id); return out; }
function optAnalyze(){ const st=optSt(), key=stateKey()+JSON.stringify([st.tol,st.base,st.el,st.fr,st.mode]); if(OPT.key===key) return OPT.val;
  const R=calcAll(), tol=+st.tol||0.05, C=R.combos, reqs=[], src=[];
  // 1) элементы
  if(st.el!==false){ const byTag={}; R.elems.forEach(e=>(byTag[e.tag]=byTag[e.tag]||[]).push(e));
    const val=new Map(); C.forEach((cb,ci)=>(byTag[cb.tag]||[]).forEach(e=>{ let o=val.get(e.id); if(!o){ o={t:e.type,el:e.el,surf:e.surf,v:new Array(C.length).fill(0)}; val.set(e.id,o); } o.v[ci]=e.q[cb.col]||0; }));
    const sc={}; val.forEach(o=>{ sc[o.t]=Math.max(sc[o.t]||0,...o.v.map(Math.abs)); });
    val.forEach(o=>{ const mx=Math.max(...o.v), mn=Math.min(...o.v), s=sc[o.t]||1;
      if(mx>0.02*s) reqs.push({w:`${o.t} ${o.el} (${String(o.surf).replace(/^Кровля: /,"кровля ")}), q max`,ext:mx,sg:1,s,v:o.v,g:"el"});
      if(mn<-0.02*s) reqs.push({w:`${o.t} ${o.el} (${String(o.surf).replace(/^Кровля: /,"кровля ")}), q min`,ext:mn,sg:-1,s,v:o.v,g:"el"}); }); }
  // 2) рамы
  let nFr=0;
  if(st.fr!==false){ const cases=new Map(); S.cases.forEach(c=>{ const tag=caseTag(c); const zs=computeCase(c).flatMap(G=>G.zones); const rows=new Map(); R.zones.filter(z=>z.tag===tag).forEach(z=>{ (rows.get(z.zid)||rows.set(z.zid,[]).get(z.zid)).push(z); }); cases.set(tag,{zs,rows}); });
    allBlocks().forEach(b=>{ if(/^vault/.test(b.roof)) return; framesOf(b).forEach(F=>{ nFr++;
      const zr=u=>F.zAt(u), M=frameModel(F.L,zr(0),zr,zr(F.L),st.base==="pin"?"pin":"fix");
      const res=C.map(cb=>{ const cs=cases.get(cb.tag); if(!cs) return null; const W=frameLoads(F,cs,cb.col);
        const qn=M.els.map(e=>{ if(e.kind==="L"){ const z=(e.z[0]+e.z[1])/2; return -W.wall(F.sides[0],z)*F.trib; } if(e.kind==="Rc"){ const z=(e.z[0]+e.z[1])/2; return -W.wall(F.sides[1],z)*F.trib; } return -W.roof((e.y[0]+e.y[1])/2)*F.trib; });
        return M.solve(qn); });
      const keys=Object.keys(res.find(Boolean)||{});
      keys.forEach(k=>{ const v=res.map(r=>r?r[k]:0); if(v.some(x=>x==null)) return; const s=Math.max(...v.map(Math.abs),1e-9), mx=Math.max(...v), mn=Math.min(...v), nm=`${b.name}, рама по оси ${F.lab}: ${k}`;
        if(mx>0.03*s) reqs.push({w:nm+" max",ext:mx,sg:1,s,v,g:"fr"}); if(mn<-0.03*s) reqs.push({w:nm+" min",ext:mn,sg:-1,s,v,g:"fr"}); }); }); }); }
  // 3) жадное покрытие: каждое крайнее значение должно быть получено с точностью до tol·s
  const ok=r=>{ const set=new Set(); r.v.forEach((x,i)=>{ if(r.sg>0?x>=r.ext-tol*r.s:x<=r.ext+tol*r.s) set.add(i); }); return set; };
  // зеркальные направления симметричного здания: комбинация направления B эквивалентна той же комбинации направления A
  const symTags={}; symDrop().forEach(id=>{ const c=S.cases.find(x=>x.id===id); if(!c) return; const mc=S.cases.find(x=>x.dir===({E:"W",W:"E",S:"N",N:"S"})[c.dir]); if(mc) symTags[caseTag(c)]=caseTag(mc); });
  const mir=new Map(); C.forEach((cb,i)=>{ const mt=symTags[cb.tag]; if(!mt) return; const j=C.findIndex(x=>x.tag===mt&&x.sc===cb.sc&&x.cpi===cb.cpi); if(j>=0){ mir.set(i,j); } });
  const RQ=reqs.map(r=>{ const o=ok(r); [...o].forEach(i=>{ if(mir.has(i)) o.add(mir.get(i)); }); return {...r,ok:o}; }); let left=RQ.slice(); const pick=[];
  while(left.length){ const cnt=new Map(); left.forEach(r=>r.ok.forEach(i=>cnt.set(i,(cnt.get(i)||0)+1))); let best=-1,bc=-1; cnt.forEach((c,i)=>{ if(mir.has(i)) return; if(c>bc||(c===bc&&i<best)){ bc=c; best=i; } }); if(best<0){ left=[]; break; } if(best<0) break; pick.push(best); left=left.filter(r=>!r.ok.has(best)); }
  // простое правило: симметричное направление — одно (наветренная сторона), по кровле — max отсос и max прижим
  let simple=null;
  if(st.mode==="simple"){ const drop=new Set(symDrop()); pick.length=0; simple={sym:[]};
    const byTag={}; C.forEach((cb,i)=>(byTag[cb.tag]=byTag[cb.tag]||[]).push(i));
    S.cases.forEach(c=>{ const tag=caseTag(c); const idx=byTag[tag]; if(!idx) return; if(drop.has(c.id)){ simple.sym.push(tag); const mc=S.cases.find(x=>x.dir===({E:"W",W:"E",S:"N",N:"S"})[c.dir]); simple.mirror=simple.mirror||{}; simple.mirror[tag]=mc?caseTag(mc):null; return; }
      const zs=computeCase(c).flatMap(G=>G.zones).filter(z=>z.surf==="roof"); const area=new Map(zs.map(z=>[z.id,Math.max(0,(z.x1-z.x0)*(z.y1-z.y0))]));
      const res=idx.map(i=>{ let r=0; R.zones.filter(z=>z.tag===tag&&area.has(z.zid)).forEach(z=>{ r+=(z.w[C[i].col]||0)*area.get(z.zid); }); return [i,r]; });
      const lo=res.reduce((a,b)=>b[1]<a[1]?b:a), hi=res.reduce((a,b)=>b[1]>a[1]?b:a); pick.push(lo[0]); if(hi[0]!==lo[0]) pick.push(hi[0]); }); }
  pick.sort((a,b)=>a-b); const keep=new Set(pick);
  // покрытие: оставленные + зеркальные к ним (для симметричного здания)
  const cover0=new Set(pick); mir.forEach((j,i)=>{ if(keep.has(j)) cover0.add(i); });
  // для каждой убранной комбинации: чем заменяется и насколько меняются усилия, где она была крайней
  const drop=C.map((cb,i)=>i).filter(i=>!keep.has(i)).map(i=>{ let worst=0, ww="", sim=new Map();
    RQ.forEach(r=>{ const best=Math.max(...[...cover0].map(j=>r.sg*r.v[j])), here=r.sg*r.v[i]; if(here>best+1e-9){ const d=(here-best)/r.s; if(d>worst){ worst=d; ww=r.w; } } });
    // ближайшая по нагрузкам комбинация из оставленных
    let near=pick[0], nd=Infinity; pick.forEach(j=>{ let d=0; RQ.forEach(r=>{ d=Math.max(d,Math.abs(r.v[i]-r.v[j])/r.s); }); if(d<nd){ nd=d; near=j; } });
    const why=mir.has(i)?"зеркальная к "+C[mir.get(i)].n+" (здание симметрично)"+(keep.has(mir.get(i))?"":", обе не дают крайних усилий"):nd<1e-6?"дублирует "+C[near].n:nd<=tol?"почти как "+C[near].n+" (нагрузки отличаются ≤ "+fmt(nd*100,1)+" %)":"не даёт крайних усилий (влияние ≤ "+fmt(worst*100,1)+" %)";
    return {i,cb:C[i],worst,ww,near:mir.has(i)&&keep.has(mir.get(i))?C[mir.get(i)]:C[near],nd,why}; });
  const gov=pick.map(i=>{ const own=RQ.filter(r=>r.ok.has(i)&&[...r.ok].every(j=>j===i||!keep.has(j))); return {i,cb:C[i],n:own.length,ex:own.slice(0,3).map(r=>r.w)}; });
  // контроль: зеркальные комбинации отброшенного симметричного направления считаются покрытыми (элемент симметричен оставленному)
  const cover=new Set(pick); mir.forEach((j,i)=>{ if(keep.has(j)) cover.add(i); }); if(simple&&simple.mirror) C.forEach((cb,i)=>{ const mt=simple.mirror[cb.tag]; if(mt&&pick.some(j=>C[j].tag===mt&&C[j].sc===cb.sc&&C[j].cpi===cb.cpi)) cover.add(i); });
  let chk={worst:0,w:""}; RQ.forEach(r=>{ const best=Math.max(...[...cover].map(j=>r.sg*r.v[j])); const d=(r.sg*r.ext-best)/r.s; if(d>chk.worst) chk={worst:d,w:r.w}; });
  const val={keep:pick,keepSet:keep,drop,gov,reqN:RQ.length,frames:nFr,tol,n:C.length,mode:st.mode,simple,chk};
  OPT.key=key; OPT.val=val; return val; }
window.optAnalyze=optAnalyze;
const optChk=e=>{ const t=e.target; if(t.type!=="checkbox"||!/^opt\./.test(t.dataset.path||"")) return; e.stopImmediatePropagation(); if(e.type==="change"){ const k=t.dataset.path.split(".")[1]; optSt()[k]=t.checked; render(); } };
document.addEventListener("change",optChk,true); document.addEventListener("input",optChk,true);

// комбинации для выгрузки: полный набор или сокращённый, с новой сквозной нумерацией загружений
window.optCombos=function(R){ const st=optSt(); if(!st.on) return R.combos; const A=optAnalyze(); let k=0;
  return R.combos.filter((cb,i)=>A.keepSet.has(i)).map(cb=>{ k++; return {...cb,nFull:cb.n,n:k,desc:String(cb.desc||"").replace(/^Комбинация \d+\./,`Загружение ${k} (комбинация ${cb.n} полного набора).`)}; }); };

// панель: настройки и итог
window.optPanel=function(){ const st=optSt(), A=optAnalyze(), C=calcAll().combos;
  const d=cb=>`${cb.n} · ${esc(cb.tag)} ${cb.sc} ${cb.cpi}`;
  return `<div class="sec"><h3>Оптимизация загружений для ЛИРА</h3>
   <label class="f full" style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-path="opt.on" ${st.on?"checked":""} style="width:auto;min-height:0"> Выгружать сокращённый набор (DXF и таблицы): <b>${A.keep.length} из ${A.n}</b></label>
   <div class="fields">${sel("Способ","opt.mode",st.mode,[["norms","По нормам с отбором: дубли, зеркальные и похожие комбинации (рекомендуется)"],["simple","Упрощённо: max отсос и max прижим кровли на направление"]],{full:true})}${sel("Допуск","opt.tol",String(st.tol),[["0.02","2 % — почти без потерь"],["0.05","5 % — рекомендуется"],["0.1","10 % — грубо"]])}${sel("Базы рам","opt.base",st.base,[["fix","жёсткие"],["pin","шарнирные"]])}</div>
   ${A.mode==="simple"?`<div class="fhint">Для каждого направления оставлены две комбинации: с наибольшим отсосом кровли (суммарно по площади) и с наибольшим прижимом. Остальные дают на кровлю меньше. Стены от варианта кровли не зависят; наибольшее давление на наветренную стену и отсос с подветренной дают эти же две комбинации (cpi− и cpi+).${A.simple&&A.simple.sym.length?` Направления ${A.simple.sym.join(", ")} не выгружаются: здание симметрично, они повторяют противоположные.`:""}</div>
   <div class="msg ${A.chk.worst>A.tol?"warn":"ok"}">Контроль по усилиям в элементах и рамах: ${A.chk.worst>1e-4?`наибольшее занижение ${fmt(A.chk.worst*100,1)} % от наибольшего значения усилия — ${esc(A.chk.w)}`:"ни одно крайнее значение не теряется"}.</div>`:""}
   ${A.mode==="norms"?`<div class="fhint">Комбинации строятся по нормам (табл. 7.4a прим. 1, п. 7.2.9 — все сочетания знаков и cpi). Затем отбрасываются: <b>дубли</b> — те же нагрузки; <b>зеркальные</b> — то же для симметричного здания с другой стороны; <b>похожие</b> — комбинации, без которых ни одна нагрузка на элемент и ни одно усилие M, N, Q в рамах каркаса не меняется больше чем на допуск. Оставлены только комбинации, которые дают хотя бы одно расчётное (крайнее) усилие.</div><div class="msg ${A.chk.worst>A.tol+1e-9?"warn":"ok"}">Контроль: ${A.chk.worst>1e-4?`наибольшее отличие от полного набора ${fmt(A.chk.worst*100,1)} % — ${esc(A.chk.w)}`:"все крайние усилия полного набора сохранены"}.</div>`:""}
   <div class="fhint">Проверено: ${A.reqN} крайних значений — нагрузки q на элементы${A.frames?` и усилия M, N, Q в ${A.frames} поперечных рамах`:""}. Комбинация убирается, если без неё ни одно из них не меняется больше чем на ${fmt(A.tol*100,0)} % от наибольшего значения этого усилия. Полный набор по нормам остаётся в Excel.</div>
   ${A.drop.length?`<div class="tbl"><table><thead><tr><th>Убирается</th><th>Почему</th><th>Заменяет</th><th class="num">Влияние на каркас</th></tr></thead><tbody>${A.drop.map(x=>`<tr><td class="mono">${d(x.cb)}</td><td>${esc(x.why||"")}</td><td class="mono">${d(x.near)}</td><td class="num" title="${esc(x.ww||"ни одно усилие не меняется")}">${x.worst>1e-4?"≤ "+fmt(x.worst*100,1)+" %":"0 %"}</td></tr>`).join("")}</tbody></table></div>`:`<div class="msg ok">Все комбинации нужны: каждая даёт крайнее значение какого-то усилия.</div>`}
   <details><summary>Почему оставлены ${A.keep.length}</summary><ul class="lst">${A.gov.map(g=>`<li><b>${d(g.cb)}</b> — единственная даёт ${g.n} крайн. ${g.ex.length?"(напр.: "+g.ex.map(esc).join("; ")+")":""}</li>`).join("")}</ul></details>
   <div class="fhint">Модель рам упрощённая: однопролётная рама каждого корпуса по осям колонн, без связи с соседними корпусами; своды не проверяются. Решение об исключении загружений — за инженером.</div></div>`; };
})();
