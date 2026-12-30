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
function optSt(){ if(!S.opt) S.opt={on:false,tol:0.05,base:"fix",el:true,fr:true,mode:"norms"}; S.opt.mode="norms"; return S.opt; }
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
  const RQ=reqs.map(r=>{ const o=ok(r); [...o].forEach(i=>{ if(mir.has(i)) o.add(mir.get(i)); }); return {...r,ok:o}; });
  // ОТБОР — по нагрузкам на поверхности (зоны стен и кровли) каждого направления:
  // комбинация не нужна, если в каждой зоне её давление того же знака и не больше, чем у оставленных (огибающая по зонам)
  // ОТБОР в два этапа (по каждому направлению ветра):
  //  1) стены: зеркальные направления симметричного здания отбрасываются целиком;
  //  2) кровля — правило знаков по табличным cpe: вариант кровли нужен, только если в какой-то зоне он даёт
  //     другой знак или большее по величине значение того же знака; варианты «того же знака, но меньше» и почти нулевые — лишние.
  //  Затем cpi±: из комбинаций с оставленными вариантами кровли берутся те, что дают наибольшее давление и отсос в зонах стен и кровли.
  const ZQ=[], byTagI={}, keepScT={}, why0=new Map(); C.forEach((cb,i)=>(byTagI[cb.tag]=byTagI[cb.tag]||[]).push(i));
  const force=new Set((st.keep||[]).map(n=>C.findIndex(c=>c.n===n)).filter(i=>i>=0)); const pick=[...force];
  const greedy=(reqs,cands)=>{ const out=[]; let left=reqs.filter(r=>![...r.ok].some(i=>force.has(i)||out.includes(i)));
    while(left.length){ const cnt=new Map(); left.forEach(r=>r.ok.forEach(i=>{ if(cands.has(i)) cnt.set(i,(cnt.get(i)||0)+1); })); let best=null,bc=-1; cnt.forEach((c,i)=>{ if(c>bc||(c===bc&&String(i)<String(best))){ bc=c; best=i; } }); if(best==null) break; out.push(best); left=left.filter(r=>!r.ok.has(best)); } return out; };
  Object.entries(byTagI).forEach(([tag,idx])=>{ if(idx.every(i=>mir.has(i))) return;
    const rows=R.zones.filter(z=>z.tag===tag), roof=rows.filter(z=>/^Кровля/.test(String(z.surf)));
    // 2) кровля — правило знаков по полному давлению w = cpe − cpi (cpi входит в комбинацию по п. 7.2.9):
    //    по каждой зоне нужна комбинация с наибольшим прижимом и с наибольшим отсосом; комбинации, где в каждой зоне тот же знак и меньше, — лишние
    const req=(zs,cand)=>{ const mx=Math.max(1e-9,...zs.flatMap(z=>cand.map(i=>Math.abs(z.w[C[i].col]||0)))), e=tol*mx, Q=[];
      zs.forEach(z=>{ const v=cand.map(i=>z.w[C[i].col]||0), hi=Math.max(...v), lo=Math.min(...v), nm=`${tag}: ${z.surf}, зона ${z.letter}`;
        if(hi>e) Q.push({w:nm+" — прижим/давление",ok:new Set(cand.filter((i,k)=>v[k]>=hi-e))}); if(lo<-e) Q.push({w:nm+" — отсос",ok:new Set(cand.filter((i,k)=>v[k]<=lo+e))}); }); return Q; };
    const RQr=req(roof,idx); RQr.forEach(r=>ZQ.push(r)); greedy(RQr,new Set(idx)).forEach(i=>{ if(!pick.includes(i)) pick.push(i); });
    // 3) стены: давление и отсос по зонам A…E — добавляется комбинация, только если оставленные их не дают
    const RQw=req(rows.filter(z=>!roof.includes(z)),idx).filter(r=>![...r.ok].some(i=>pick.includes(i))); RQw.forEach(r=>ZQ.push(r)); greedy(RQw,new Set(idx)).forEach(i=>{ if(!pick.includes(i)) pick.push(i); });
    keepScT[tag]={ks:[...new Set(pick.filter(i=>C[i].tag===tag).map(i=>C[i].sc+" "+C[i].cpi))],scs:[...new Set(idx.map(i=>C[i].sc))]};
    // причины для убранных этого направления
    idx.forEach(i=>{ if(pick.includes(i)) return; const sc=C[i].sc;
      const o=pick.filter(j=>C[j].tag===tag).map(j=>C[j].n); why0.set(i,`в каждой зоне кровли и стен тот же знак и не больше по величине (w = cpe − cpi), чем в комбинациях ${o.join(" и ")}`); }); });
  const simple=null;
  // 4) контроль каркаса: если без отброшенной комбинации усилие в раме или нагрузка на элемент меняется больше чем на 5 %, она возвращается
  const LIM=Math.min(tol,0.05), back=new Map();
  for(let it=0;it<C.length;it++){ const cov=new Set(pick); mir.forEach((j,i)=>{ if(cov.has(j)) cov.add(i); });
    let wr=null, wd=LIM; RQ.forEach(r=>{ const best=Math.max(...[...cov].map(j=>r.sg*r.v[j])), d=(r.sg*r.ext-best)/r.s; if(d>wd+1e-9){ wd=d; wr=r; } });
    if(!wr) break; let bj=-1, bv=-Infinity; C.forEach((cb,j)=>{ if(cov.has(j)) return; const v=wr.sg*wr.v[j]; if(v>bv){ bv=v; bj=j; } });
    if(bj<0) break; const j=mir.has(bj)&&!cov.has(mir.get(bj))?mir.get(bj):bj; pick.push(j); back.set(j,{w:wr.w,d:wd}); }
  pick.sort((a,b)=>a-b); const keep=new Set(pick);
  // покрытие: оставленные + зеркальные к ним (для симметричного здания)
  const cover0=new Set(pick); mir.forEach((j,i)=>{ if(keep.has(j)) cover0.add(i); });
  // для каждой убранной комбинации: чем заменяется и насколько меняются усилия, где она была крайней
  const drop=C.map((cb,i)=>i).filter(i=>!keep.has(i)).map(i=>{ let worst=0, ww="", sim=new Map();
    RQ.forEach(r=>{ const best=Math.max(...[...cover0].map(j=>r.sg*r.v[j])), here=r.sg*r.v[i]; if(here>best+1e-9){ const d=(here-best)/r.s; if(d>worst){ worst=d; ww=r.w; } } });
    // ближайшая по нагрузкам комбинация из оставленных
    let near=pick[0], nd=Infinity; pick.forEach(j=>{ let d=0; RQ.forEach(r=>{ d=Math.max(d,Math.abs(r.v[i]-r.v[j])/r.s); }); if(d<nd){ nd=d; near=j; } });
    const zr=R.zones.filter(z=>z.tag===C[i].tag), same=j=>zr.every(z=>Math.abs((z.w[C[i].col]||0)-(z.w[C[j].col]||0))<1e-9);
    const dup=pick.find(j=>C[j].tag===C[i].tag&&same(j));
    const mxT=Math.max(1e-9,...zr.flatMap(z=>C.filter(c=>c.tag===C[i].tag).map(c=>Math.abs(z.w[c.col]||0)))), eT=tol*mxT, cv=new Set();
    zr.forEach(z=>{ const v=z.w[C[i].col]||0; if(Math.abs(v)<=eT) return; const j=pick.filter(j=>C[j].tag===C[i].tag).find(j=>{ const u=z.w[C[j].col]||0; return Math.sign(u)===Math.sign(v)&&Math.abs(u)>=Math.abs(v)-eT; }); if(j!=null) cv.add(C[j].n); });
    const why=mir.has(i)?"зеркальная к "+C[mir.get(i)].n+" (здание симметрично, стены — одно направление)":dup!=null?"дублирует "+C[dup].n:(why0.get(i)||"давление и отсос не больше, чем в комбинациях "+[...cv].sort((a,b)=>a-b).join(" и "));
    return {i,cb:C[i],worst,ww,near:mir.has(i)&&keep.has(mir.get(i))?C[mir.get(i)]:C[near],nd,why}; });
  const gov=pick.map(i=>{ const own=ZQ.filter(r=>r.ok.has(i)&&[...r.ok].every(j=>j===i||!keep.has(j))); return {i,cb:C[i],n:own.length,ex:own.slice(0,3).map(r=>r.w),back:back.get(i)}; });
  // контроль: зеркальные комбинации отброшенного симметричного направления считаются покрытыми (элемент симметричен оставленному)
  const cover=new Set(pick); mir.forEach((j,i)=>{ if(keep.has(j)) cover.add(i); }); if(simple&&simple.mirror) C.forEach((cb,i)=>{ const mt=simple.mirror[cb.tag]; if(mt&&pick.some(j=>C[j].tag===mt&&C[j].sc===cb.sc&&C[j].cpi===cb.cpi)) cover.add(i); });
  let chk={worst:0,w:""}; RQ.forEach(r=>{ const best=Math.max(...[...cover].map(j=>r.sg*r.v[j])); const d=(r.sg*r.ext-best)/r.s; if(d>chk.worst) chk={worst:d,w:r.w}; });
  const val={back,lim:LIM,roofSc:keepScT,keep:pick,keepSet:keep,drop,gov,force,zN:ZQ.length,reqN:RQ.length,frames:nFr,tol,n:C.length,mode:st.mode,simple,chk};
  OPT.key=key; OPT.val=val; return val; }
window.optAnalyze=optAnalyze;
const optChk=e=>{ const t=e.target; if(t.type!=="checkbox"||!/^opt\./.test(t.dataset.path||"")) return; e.stopImmediatePropagation(); if(e.type==="change"){ const k=t.dataset.path.split(".")[1]; optSt()[k]=t.checked; render(); } };
document.addEventListener("change",optChk,true); document.addEventListener("input",optChk,true);
document.addEventListener("click",e=>{ const b=e.target.closest("[data-act=optKeep],[data-act=optKeepReset]"); if(!b) return; e.stopImmediatePropagation(); const st=optSt();
  if(b.dataset.act==="optKeep"){ st.keep=[...new Set([...(st.keep||[]),+b.dataset.v])]; } else st.keep=[]; render(); },true);

// комбинации для выгрузки: полный набор или сокращённый, с новой сквозной нумерацией загружений
window.optCombos=function(R){ const st=optSt(); if(!st.on) return R.combos; const A=optAnalyze(); let k=0;
  return R.combos.filter((cb,i)=>A.keepSet.has(i)).map(cb=>{ k++; return {...cb,nFull:cb.n,n:k,desc:String(cb.desc||"").replace(/^Комбинация \d+\./,`Загружение ${k} (комбинация ${cb.n} полного набора).`)}; }); };

// панель: настройки и итог
window.optPanel=function(){ const st=optSt(), A=optAnalyze(), C=calcAll().combos;
  const d=cb=>`${cb.n} · ${esc(cb.tag)} ${cb.sc} ${cb.cpi}`;
  return `<div class="sec"><h3>Оптимизация загружений для ЛИРА</h3>
   <label class="f full" style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-path="opt.on" ${st.on?"checked":""} style="width:auto;min-height:0"> Выгружать сокращённый набор (DXF и таблицы): <b>${A.keep.length} из ${A.n}</b></label>
   <div class="fields">${sel("Допуск","opt.tol",String(st.tol),[["0.02","2 % — почти без потерь"],["0.05","5 % — рекомендуется"],["0.1","10 % — грубо"]])}${sel("Базы рам","opt.base",st.base,[["fix","жёсткие"],["pin","шарнирные"]])}</div>
   ${A.force.size?`<div class="fhint">Оставлены вручную: ${[...A.force].map(i=>C[i].n).join(", ")} <button class="b ghost" data-act="optKeepReset">сбросить</button></div>`:""}
   ${A.mode==="norms"?`<div class="fhint">Комбинации строятся по нормам (табл. 7.4a прим. 1, п. 7.2.9 — все сочетания знаков и cpi). Затем: <b>1) стены</b> — зеркальные направления симметричного здания отбрасываются; <b>2) кровля — правило знаков</b> по полному давлению w = cpe − cpi: по каждой зоне остаётся комбинация с наибольшим прижимом и с наибольшим отсосом; комбинации, где во всех зонах тот же знак и меньше, отбрасываются (cpi учитывается: при cpi−0,3 «малый отсос» кровли становится прижимом); <b>3) стены</b> — комбинация добавляется, только если оставленные не дают наибольшего давления или отсоса какой-то зоны; <b>4) контроль каркаса</b> — если без отброшенной комбинации любое усилие M, N, Q в раме или нагрузка на элемент меньше больше чем на ${fmt(A.lim*100,0)} %, комбинация возвращается${A.back.size?` (возвращены: ${[...A.back.keys()].map(i=>C[i].n).join(", ")})`:""}.</div>${Object.entries(A.roofSc||{}).map(([t,o])=>`<div class="fhint">${t}: из ${o.scs.length*2} комбинаций оставлены ${o.ks.join(", ")}</div>`).join("")}<div class="msg ${A.chk.worst>A.tol+1e-9?"warn":"ok"}">Контроль по каркасу (рамы M, N, Q и нагрузки на элементы): ${A.chk.worst>1e-4?`наибольшее отличие от полного набора ${fmt(A.chk.worst*100,1)} % — ${esc(A.chk.w)}${A.chk.worst>A.tol+1e-9?". Если это существенно — нажмите «оставить» у комбинации с наибольшим влиянием":""}`:"все крайние усилия полного набора сохранены"}.</div>`:""}
   <div class="fhint">Проверено: ${A.reqN} крайних значений — нагрузки q на элементы${A.frames?` и усилия M, N, Q в ${A.frames} поперечных рамах`:""}. Комбинация убирается, если без неё ни одно из них не меняется больше чем на ${fmt(A.tol*100,0)} % от наибольшего значения этого усилия. Полный набор по нормам остаётся в Excel.</div>
   ${A.drop.length?`<div class="tbl"><table><thead><tr><th>Убирается</th><th>Почему</th><th class="num" title="Контроль: насколько изменится самое чувствительное усилие в раме или нагрузка на элемент, если убрать эту комбинацию">Влияние на каркас</th><th></th></tr></thead><tbody>${A.drop.map(x=>`<tr><td class="mono">${d(x.cb)}</td><td>${esc(x.why||"")}</td><td class="num ${x.worst>A.tol?"warnc":""}" title="${esc(x.ww||"ни одно усилие не меняется")}">${x.worst>1e-4?fmt(x.worst*100,1)+" %":"0 %"}</td><td><button class="b ghost" data-act="optKeep" data-v="${x.cb.n}" title="Всё-таки выгружать эту комбинацию">оставить</button></td></tr>`).join("")}</tbody></table></div>`:`<div class="msg ok">Все комбинации нужны: каждая даёт крайнее значение какого-то усилия.</div>`}
   <details><summary>Почему оставлены ${A.keep.length}</summary><ul class="lst">${A.gov.map(g=>`<li><b>${d(g.cb)}</b> — ${g.back?`возвращена контролем каркаса: без неё «${esc(g.back.w)}» меньше на ${fmt(g.back.d*100,1)} % (> ${fmt(A.lim*100,0)} %)`:`единственная даёт ${g.n} крайн. ${g.ex.length?"(напр.: "+g.ex.map(esc).join("; ")+")":""}`}</li>`).join("")}</ul></details>
   <div class="fhint">Модель рам упрощённая: однопролётная рама каждого корпуса по осям колонн, без связи с соседними корпусами; своды не проверяются. Решение об исключении загружений — за инженером.</div></div>`; };
})();
