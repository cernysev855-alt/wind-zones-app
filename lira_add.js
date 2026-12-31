// ===== ЛИРА-САПР: сверка геометрии и запись НОВЫХ загружений ветра и снега в текстовый файл модели =====
// Используется, когда в модели ещё нет загружений ветра/снега (или нужно добавить набор программы целиком).
// Правила (как в файлах пользователя):
//  • стены — на стойки фасадов, глобальная равномерная нагрузка (вид 16) по X или Y, строка «q 0 0 0»;
//  • ветер на кровлю — на прогоны, местная равномерная нагрузка (вид 6) по оси Z1 — по нормали к скату с углом поворота сечения как в ЛИРА, «q 1 0 0», + — к кровле;
//  • снег — на прогоны, глобальная по Z (вид 16), «q 1 0 0», + — вниз.
(function(){
  const deg=Math.PI/180;
  // ±0,000 модели: отметка, на которой стоит большинство опорных узлов (документ 5); без опор — самый низ модели
  function liraZero(Lr){ let zMin=Infinity; Lr.N.forEach(n=>{ if(n) zMin=Math.min(zMin,n[2]); });
    const h=new Map(); if(Lr.D&&Lr.D[5]) liraRecs(Lr.D[5].body).forEach(r=>{ const n=Lr.N[+r[0]-1]; if(n){ const k=Math.round(n[2]*1000)/1000; h.set(k,(h.get(k)||0)+1); } });
    const top=[...h.entries()].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0];
    return {z:top?top[0]:zMin, by:top?"опоры":"низ модели", nSup:top?top[1]:0, zMin}; }
  window.liraZero=liraZero;
  // совмещение: доля точек ПРОГРАММЫ (колонны, концы прогонов), которые есть в модели ЛИРА; force — заданная ориентация
  window.liraFit2=function(Lr,PG,force){
    const pp=[]; PG.cases.forEach(C=>C.el.forEach(o=>{ if(o.t==="col") pp.push([o.x,o.y]); else { const P=a=>o.dirX?[a,o.p]:[o.p,a]; pp.push(P(o.a0),P(o.a1)); } }));
    const uniq=new Map(); pp.forEach(p=>uniq.set(p.map(v=>Math.round(v*100)).join("|"),p)); const P=[...uniq.values()];
    const L=new Map(); Lr.N.forEach(n=>{ if(n) L.set(Math.round(n[0]*20)+"|"+Math.round(n[1]*20),n); });
    const lx=[...new Set(Lr.N.filter(Boolean).map(n=>Math.round(n[0]*100)/100))], ly=[...new Set(Lr.N.filter(Boolean).map(n=>Math.round(n[1]*100)/100))];
    const px=[...new Set(P.map(p=>p[0]))], py=[...new Set(P.map(p=>p[1]))];
    const by=LIRA_ORI.map(()=>({score:-1}));
    LIRA_ORI.forEach((M,oi)=>{ if(force!=null&&force!==oi) return; // программа ← ЛИРА: X=M0·x+M1·y+dx; Y=M2·x+M3·y+dy
      const ex=M[0]?lx.map(v=>M[0]*v):ly.map(v=>M[1]*v), ey=M[2]?lx.map(v=>M[2]*v):ly.map(v=>M[3]*v);
      const cand=(pv,lv)=>{ const h=new Map(); pv.forEach(a=>lv.forEach(b=>{ const d=Math.round((a-b)*100)/100; h.set(d,(h.get(d)||0)+1); })); return [...h.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8).map(x=>x[0]); };
      const det=M[0]*M[3]-M[1]*M[2];
      cand(px,ex).forEach(dx=>cand(py,ey).forEach(dy=>{ let s=0;
        P.forEach(([X,Y])=>{ const x=(M[3]*(X-dx)-M[1]*(Y-dy))/det, y=(-M[2]*(X-dx)+M[0]*(Y-dy))/det;
          let hit=false; for(const ax of [-1,0,1]) for(const ay of [-1,0,1]) if(L.has((Math.round(x*20)+ax)+"|"+(Math.round(y*20)+ay))) hit=true; if(hit) s++; });
        if(s>by[oi].score) by[oi]={score:s,oi,M,dx,dy}; })); });
    const best=by.reduce((a,b)=>b.score>a.score?b:a,{score:-1});
    best.n=P.length; best.forced=force!=null;
    // неоднозначность (симметричный план): другая ориентация набирает почти столько же
    best.amb=force!=null?[]:by.filter(b=>b.score>=0&&b.oi!==best.oi&&b.score>=best.score-Math.max(1,0.02*best.score)).map(b=>b.oi);
    const Z=liraZero(Lr); best.z0=Lr.dzMan!=null?Lr.dzMan:Z.z; best.zInfo=Z; best.dz=-best.z0; return best; };

  // стержни ЛИРА в осях программы; Z1 — местная ось после поворота сечения (в осях программы)
  function bars(Lr,F){ const M=F.M, T=p=>[M[0]*p[0]+M[1]*p[1]+F.dx,M[2]*p[0]+M[3]*p[1]+F.dy,p[2]+F.dz], Tv=v=>[M[0]*v[0]+M[1]*v[1],M[2]*v[0]+M[3]*v[1],v[2]];
    const ang=new Map(); const m17=Lr.txt.match(/(^|\n)\(\s*17\s*\/([^)]*)\)/); if(m17) liraRecs(m17[2]).forEach(r=>{ if(r.length>=2) ang.set(+r[0],+r[1]); });
    const out=[]; Lr.E.forEach((e,i)=>{ if(!e||e.length<4||!(e[0]>=1&&e[0]<=10)) return; const na=Lr.N[e[2]-1], nb=Lr.N[e[3]-1]; if(!na||!nb) return;
      const a=T(na), b=T(nb), dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2], L=Math.hypot(dx,dy,dz); if(L<1e-6) return;
      const h=Math.hypot(dx,dy), vert=Math.abs(dz)>h, hor=Math.abs(dz)<1e-3;
      // местные оси ЛИРА (горизонтальный стержень): X1 — от 1-го узла ко 2-му, Z1 — вверх, Y1 = Z1×X1; поворот на угол φ: Z1' = cosφ·Z1 − sinφ·Y1
      let z1=null; if(hor){ const x1=[(nb[0]-na[0])/L,(nb[1]-na[1])/L,0], y1=[-x1[1],x1[0],0], f=(ang.get(i+1)||0)*deg; z1=Tv([-Math.sin(f)*y1[0],-Math.sin(f)*y1[1],Math.cos(f)]); }
      out.push({id:i+1,st:e[1],a,b,L,h,vert,hor,dirX:Math.abs(dx)>=Math.abs(dy),ang:ang.get(i+1)||0,z1}); }); return out; }
  window.liraBars=bars;

  // стены программы: колонны по сторонам; наружу: W −x, E +x, N −y, S +y
  const OUT={W:-1,E:1,N:-1,S:1};
  // колонны: стойки в плоскости стены (до 0,8 м от оси стены, наклон допускается), ближайший к наружной грани ряд, без удвоения
  function colMatch(list,B,res,rep){
    const VB=B.filter(b=>b.vert&&b.h<=0.25*Math.abs(b.b[2]-b.a[2])), cols=list.filter(o=>o.t==="col"); if(!cols.length) return;
    const loc=new Map(); cols.forEach(o=>{ const ax=o.axis, plane=ax==="x"?o.x:o.y, al=ax==="x"?o.y:o.x, k=o.side+"|"+plane.toFixed(2)+"|"+al.toFixed(2); (loc.get(k)||loc.set(k,{side:o.side,ax,plane,al,segs:[]}).get(k)).segs.push(o); });
    const walls=new Map();
    loc.forEach(Lc=>{ const s=OUT[Lc.side], pc=Lc.ax==="x"?0:1, ac=1-pc;
      const cand=VB.filter(b=>{ const pa=b.a[pc]-Lc.plane, pb=b.b[pc]-Lc.plane; if(Math.abs(pa)>0.8||Math.abs(pb)>0.8) return false;
        const a0=Math.min(b.a[ac],b.b[ac])-0.2, a1=Math.max(b.a[ac],b.b[ac])+0.2; return Lc.al>=a0&&Lc.al<=a1; });
      if(!cand.length) return;
      cand.forEach(b=>{ b._off=((b.a[pc]+b.b[pc])/2-Lc.plane); b._out=b._off*s; b._d=Math.abs((b.a[ac]+b.b[ac])/2-Lc.al); });
      const mo=Math.max(...cand.map(b=>b._out)); let grp=cand.filter(b=>b._out>=mo-0.3).sort((x,y)=>x._d-y._d);
      // один стержень на каждый участок высоты: ближайший к оси колонны; остальные параллельные — не нагружаются
      const take=[], skip=[]; grp.forEach(b=>{ const z0=Math.min(b.a[2],b.b[2]), z1=Math.max(b.a[2],b.b[2]); if(take.some(t=>Math.min(z1,t.z1)-Math.max(z0,t.z0)>0.01)) skip.push(b.id); else take.push({b,z0,z1}); });
      if(skip.length) rep.dbl.push({side:Lc.side,al:Lc.al,ids:skip,keep:take.map(t=>t.b.id)});
      if(cand.length>grp.length) rep.inner.push({side:Lc.side,al:Lc.al,ids:cand.filter(b=>!grp.includes(b)).map(b=>b.id)});
      const wk=Lc.side+"|"+Lc.plane.toFixed(2); (walls.get(wk)||walls.set(wk,{side:Lc.side,ax:Lc.ax,plane:Lc.plane,offs:[]}).get(wk)).offs.push(grp[0]._off);
      take.sort((x,y)=>x.z0-y.z0); const zb=take[0].z0, zt=take[take.length-1].z1;
      Lc.segs.forEach(o=>{ const hits=[];
        take.forEach(t=>{ const ov=Math.min(t.z1,o.z1)-Math.max(t.z0,o.z0); if(ov>1e-3) hits.push({bar:t.b,f:ov/t.b.L}); });
        // стена выше / ниже стоек ЛИРА: эта полоса — на крайний стержень, сумма сил сохраняется
        const up=Math.max(0,o.z1-Math.max(zt,o.z0)), dn=Math.max(0,Math.min(zb,o.z1)-o.z0);
        if(up>1e-3){ const t=take[take.length-1]; let h=hits.find(x=>x.bar===t.b); if(!h){ h={bar:t.b,f:0}; hits.push(h); } h.f+=up/t.b.L; rep.top.push({side:Lc.side,al:Lc.al,h:o.z1-zt,id:t.b.id}); }
        if(dn>1e-3){ const t=take[0]; let h=hits.find(x=>x.bar===t.b); if(!h){ h={bar:t.b,f:0}; hits.push(h); } h.f+=dn/t.b.L; rep.bot.push({side:Lc.side,al:Lc.al,h:zb-o.z0,id:t.b.id}); }
        if(hits.length) res.set(o,hits); }); });
    rep.nLoc=(rep.nLoc||0)+loc.size;
    walls.forEach(w=>{ const a=w.offs.slice().sort((x,y)=>x-y); w.off=a[a.length>>1]; rep.walls.push(w); }); }

  // сопоставление: элемент программы → стержни ЛИРА с долей f (нагрузка стержня = q·f, сумма сил сохраняется)
  function match(Lr,F,list,B,pk,rep){
    const res=new Map(); rep=rep||{dbl:[],inner:[],top:[],bot:[],walls:[]}; const pst=pk&&pk.pst, pmap=pk&&pk.pmap;
    colMatch(list,B,res,rep);
    const roofBars=B.filter(b=>b.hor);
    list.forEach(o=>{ if(o.t==="col") return;
      const mp=pmap&&o.e&&o.e.pIdx!=null?pmap.get(o.e.bid+"|"+o.e.pIdx):null, p=mp!=null?mp:o.p, tol=0.1;
      const cand=[]; roofBars.forEach(b=>{ if(b.dirX!==o.dirX||(pst&&pst.size&&!pst.has(b.st))) return; const bp=o.dirX?b.a[1]:b.a[0]; if(Math.abs(bp-p)>tol) return;
          const s0=o.dirX?Math.min(b.a[0],b.b[0]):Math.min(b.a[1],b.b[1]), s1=o.dirX?Math.max(b.a[0],b.b[0]):Math.max(b.a[1],b.b[1]);
          const ov=Math.min(s1,o.a1)-Math.max(s0,o.a0); if(ov<=1e-3) return; cand.push({b,f:ov/(s1-s0)}); });
      if(!cand.length) return; const zt=Math.max(...cand.map(c=>c.b.a[2])); res.set(o,cand.filter(c=>c.b.a[2]>zt-0.3).map(c=>({bar:c.b,f:c.f}))); });
    res.rep=rep; return res; }
  window.liraMatch=match;

  // сверка геометрии: прогоны (по каждому), уклоны, ось Z1, стойки, ±0
  window.liraGeo=function(Lr,F){ const PG=liraProg(), B=bars(Lr,F), out={purl:[],slope:[],z1:[],miss:[],B,block:[],pmap:new Map(),pst:new Set()};
    allBlocks().forEach(b=>{ if(!b.purl) return; const ax=(b.purlDir||"X")==="X";
      const inB=x=>x.hor&&x.dirX===ax&&x.a[0]>b.x-0.01&&x.a[0]<b.x+b.Lx+0.01&&x.b[0]>b.x-0.01&&x.b[0]<b.x+b.Lx+0.01&&x.a[1]>b.y-0.01&&x.a[1]<b.y+b.Ly+0.01&&x.b[1]>b.y-0.01&&x.b[1]<b.y+b.Ly+0.01&&x.a[2]<(b.ridge||b.h)+1.5&&x.a[2]>b.h-3;
      const lines=new Map(); B.filter(inB).forEach(x=>{ const p=Math.round((ax?x.a[1]:x.a[0])*1000)/1000; const z=x.a[2]; const c=lines.get(p);
        if(!c||z>c.z+1e-3) lines.set(p,{z,sts:new Map([[x.st,x.h]])}); else if(Math.abs(z-c.z)<=1e-3) c.sts.set(x.st,(c.sts.get(x.st)||0)+x.h); });
      // тип прогона: верхний стержень линии, на линии он идёт не меньше чем на половину длины здания; таких линий ≥ 2
      const len=ax?b.Lx:b.Ly, cnt=new Map(); lines.forEach(v=>v.sts.forEach((l,st)=>{ if(l>=0.5*len) cnt.set(st,(cnt.get(st)||0)+1); }));
      // основной тип — на большинстве линий; другие типы (связи, распорки по верху) — прогоны, только если отмечены пользователем
      const ranked=[...cnt.entries()].filter(([,n])=>n>=2).sort((a,c)=>c[1]-a[1]); const ext=Lr.pExtra||new Set();
      const pst=new Set(ranked.filter(([st],i)=>i===0||ext.has(st)).map(([st])=>st)); pst.forEach(s=>out.pst.add(s));
      const other=ranked.slice(1).map(([st,n])=>({st,n,on:ext.has(st)}));
      const lp=[...lines.entries()].filter(([p,v])=>[...v.sts.keys()].some(s=>pst.has(s))).map(([p,v])=>({p,off:Math.round((p-(ax?b.y:b.x))*1000)/1000,z:v.z})).sort((a,c)=>a.off-c.off);
      // местный уклон у каждого прогона: по соседним (у конька — круче из двух)
      lp.forEach((x,i)=>{ const s=[]; if(i>0) s.push((x.z-lp[i-1].z)/(x.off-lp[i-1].off)); if(i<lp.length-1) s.push((lp[i+1].z-x.z)/(lp[i+1].off-x.off));
        x.k=s.length===2&&Math.sign(s[0])===Math.sign(s[1])?(s[0]+s[1])/2:s.reduce((a,c)=>Math.abs(c)>Math.abs(a)?c:a,0); });
      const prog=purlinsOf(b);
      const o={b,lira:lp,prog,types:[...pst],other,ax}; out.purl.push(o);
      if(lp.length&&lp.length!==prog.length) out.block.push(`${b.name}: прогонов в программе ${prog.length}, в ЛИРА ${lp.length}`);
      else if(lp.length){ prog.forEach((v,i)=>out.pmap.set(b.id+"|"+i,lp[i].p)); const d=Math.max(...prog.map((v,i)=>Math.abs(v-lp[i].off))); o.dmax=d; if(d>0.05) out.block.push(`${b.name}: прогоны в программе и в ЛИРА расходятся до ${fmt(d,3)} м`); }
      if(lp.length>=2&&/^(gable|mono|flat)/.test(b.roof||"")){
        if(/^mono/.test(b.roof)){ const a=lp[0], c=lp[lp.length-1]; out.slope.push({b,lira:Math.atan(Math.abs(c.z-a.z)/(c.off-a.off))/deg,prog:b.alpha,zLow:Math.min(a.z,c.z),zHigh:Math.max(a.z,c.z)}); }
        else if(/^gable/.test(b.roof)){ const half=lp.filter(x=>x.off<(ax?b.Ly:b.Lx)/2); if(half.length>=2){ const a=half[0], c=half[half.length-1]; out.slope.push({b,lira:Math.atan(Math.abs(c.z-a.z)/(c.off-a.off))/deg,prog:b.alpha,zLow:a.z,zHigh:Math.max(...lp.map(x=>x.z))}); } } } });
    out.slope.forEach(s=>{ if(Math.abs(s.lira-s.prog)>0.1) out.block.push(`${s.b.name}: уклон в программе ${fmt(s.prog,2)}°, в ЛИРА ${fmt(s.lira,2)}°`); });
    // ось Z1 каждого прогона против нормали к кровле в месте прогона
    const pk={pst:out.pst,pmap:out.pmap}; const rep={dbl:[],inner:[],top:[],bot:[],walls:[]};
    const m0=match(Lr,F,PG.cases[0].el,B,pk,rep); out.rep=rep;
    const kAt=new Map(); out.purl.forEach(P=>P.lira.forEach(x=>kAt.set((P.ax?1:0)+"|"+x.p,x.k)));
    const rb=new Set(); m0.forEach((v,o)=>{ if(o.t!=="col") v.forEach(({bar})=>rb.add(bar)); }); out.roofBars=rb.size;
    rb.forEach(x=>{ const k=kAt.get((x.dirX?1:0)+"|"+Math.round((x.dirX?x.a[1]:x.a[0])*1000)/1000); if(k==null||!x.z1) return;
      const n=x.dirX?[0,-k,1]:[-k,0,1], nl=Math.hypot(...n), c=(x.z1[0]*n[0]+x.z1[1]*n[1]+x.z1[2]*n[2])/nl, dv=Math.acos(Math.max(-1,Math.min(1,c)))/deg;
      if(dv>1.5) out.z1.push({id:x.id,dv,ang:x.ang,need:Math.atan(Math.abs(k))/deg}); });
    // элементы программы без стержней ЛИРА
    PG.cases[0].el.forEach(o=>{ if(!m0.has(o)) out.miss.push(o); });
    // ±0: верх стоек ЛИРА против верха стен программы
    const dt=rep.top.map(t=>t.h); out.topMed=dt.length>=3?dt.sort((a,b)=>a-b)[dt.length>>1]:0;
    return out; };

  // принять из ЛИРА: положение прогонов и уклон кровли
  window.liraAdopt=function(G){ const sb=b=>S.blocks.find(x=>x.id===b.id)||b, ch=[];
    G.purl.forEach(x=>{ if(x.lira.length<2) return; const v=x.lira.map(v=>+v.off.toFixed(3)).join("; "); if(v!==x.prog.map(p=>+(+p).toFixed(3)).join("; ")){ sb(x.b).purl=v; ch.push(x.b.name+": прогоны "+v); } });
    G.slope.forEach(s=>{ if(Math.abs(s.lira-s.prog)>0.1){ sb(s.b).alpha=+s.lira.toFixed(2); ch.push(s.b.name+": уклон "+fmt(s.prog,2)+"° → "+fmt(s.lira,2)+"°"); } }); return ch; };

  // кириллица → cp1251
  function cp1251(s){ let o=""; for(const ch of s){ const c=ch.charCodeAt(0); if(c<128) o+=ch; else if(c>=0x410&&c<=0x44F) o+=String.fromCharCode(c-0x410+0xC0); else if(c===0x401) o+="\xA8"; else if(c===0x451) o+="\xB8"; else if(c===0x2212) o+="-"; else if(c===0xB7) o+="\xB7"; else o+="?"; } return o; }
  const num=x=>{ const s=(+(+x).toPrecision(6)).toString(); return s==="-0"?"0":s; };

  // новые загружения: wind = [{ci,col,name}], snow = [{si,name}]
  window.liraAddTxt=function(Lr,F,{wind,snow}){ const PG=liraProg(), B=bars(Lr,F), G=Lr.KN, nl=Lr.crlf?"\r\n":"\n", M=F.M; const GG=liraGeo(Lr,F), pk={pst:GG.pst,pmap:GG.pmap};
    const utf=(()=>{ const u=new Uint8Array(Lr.bin.length); for(let i=0;i<u.length;i++) u[i]=Lr.bin.charCodeAt(i)&255; try{ new TextDecoder("utf-8",{fatal:true}).decode(u); return true; }catch(_){ return false; } })();
    const enc=s=>utf?unescape(encodeURIComponent(s)):cp1251(s);
    // ось ЛИРА ← направление программы: dir 1 = образ оси x ЛИРА (M0,M2), dir 2 = (M1,M3)
    const dirFor=axis=>{ const a1=axis==="x"?M[0]:M[2], a2=axis==="x"?M[1]:M[3]; return a1?{dir:1,sg:-a1}:{dir:2,sg:-a2}; };
    const MT=v=>[M[0]*v[0]+M[2]*v[1],M[1]*v[0]+M[3]*v[1],v[2]]; // программа → ЛИРА (вектор)
    const lc0=Math.max(0,...Lr.lcs, ...Object.keys(Lr.names).map(Number)); let lc=lc0; const V=[], L=[], names=[]; let vid=Math.max(0,...Lr.V.keys())+1; const vmap=new Map();
    const val=(q,tail)=>{ const k=num(q)+" "+tail; let id=vmap.get(k); if(id==null){ id=vid++; vmap.set(k,id); V.push(id+" "+k+" /"); } return id; };
    const stat={cases:0,recs:0,miss:new Set(),bars:new Set(),sum:[]};
    const ACC=new Map(), acc=(el,kind,dir,v,tail,lc)=>{ const k=el+"|"+kind+"|"+dir+"|"+lc; const x=ACC.get(k); if(x) x.v+=v; else ACC.set(k,{el,kind,dir,v,tail,lc}); };
    // сумма нагрузки загружения в осях ЛИРА, т (Z — вверх «+»)
    const S3=()=>[0,0,0], addF=(s,v,k)=>{ s[0]+=v[0]*k; s[1]+=v[1]*k; s[2]+=v[2]*k; };
    const mW=PG.cases.map(C=>match(Lr,F,C.el,B,pk));
    wind.forEach(w=>{ lc++; names.push(lc+": "+w.name+" ;"); stat.cases++; const C=PG.cases[w.ci], mm=mW[w.ci], s=S3();
      C.el.forEach(o=>{ const q=o.t==="col"?o.q[w.col]*WSIGN[o.side]:o.q[w.col]; const hit=mm.get(o); if(!hit){ if(Math.abs(q)>0.05) stat.miss.add(o.key); return; }
        hit.forEach(({bar,f})=>{ const qq=q*f; if(Math.abs(qq)<1e-6) return; stat.bars.add(bar.id);
          if(o.t==="col"){ const d=dirFor(o.axis), v=qq/(G*d.sg); acc(bar.id,16,d.dir,v,"0 0 0",lc); const e=[0,0,0]; e[d.dir-1]=1; addF(s,e,v*bar.L); }
          else { const v=qq/G; acc(bar.id,6,3,v,"1 0 0",lc); addF(s,MT(bar.z1||[0,0,1]),-v*bar.L); } stat.recs++; }); });
      stat.sum.push({lc,name:w.name,s}); });
    snow.forEach(sn=>{ lc++; names.push(lc+": "+sn.name+" ;"); stat.cases++; const Sn=PG.snow[sn.si], mm=match(Lr,F,Sn.el,B,pk), s=S3();
      Sn.el.forEach(o=>{ const hit=mm.get(o); if(!hit){ if(Math.abs(o.q)>0.05) stat.miss.add(o.key); return; }
        hit.forEach(({bar,f})=>{ const qq=o.q*f; if(Math.abs(qq)<1e-6) return; const v=qq/G; acc(bar.id,16,3,v,"1 0 0",lc); s[2]-=v*bar.L; stat.recs++; }); });
      stat.sum.push({lc,name:sn.name,s}); });
    // сборка: документ 0 (имена), 6, 7; если 6 и 7 нет — создаются перед первым документом с номером > 7
    const Db=Lr.DB; let bin=Lr.bin;
    const ins=[]; const last=(d)=>bin.lastIndexOf("/",bin.lastIndexOf(")",d.end-1))+1;
    stat.recs=ACC.size; const recs=[...ACC.values()].map(a=>" "+[a.el,a.kind,a.dir,val(a.v,a.tail),a.lc].join(" ")+" /"); let t6=""; for(let i=0;i<recs.length;i+=4) t6+=nl+recs.slice(i,i+4).join("");
    if(Db[6]&&Db[7]){ ins.push([last(Db[6]),t6]); ins.push([last(Db[7]),nl+V.join(nl)]); }
    else { const nx=Object.keys(Db).map(Number).filter(k=>k>7).sort((a,b)=>a-b)[0]; const at=nx!=null?Db[nx].start:bin.length;
      ins.push([at,"( 6/"+t6+nl+")"+nl+"( 7/"+nl+V.join(nl)+nl+")"+nl]); }
    const h=Db[0]; const hb=bin.slice(h.start,h.end); const m39=hb.match(/39;[\s\S]*?\//);
    if(m39){ const blk=m39[0], sc=blk.lastIndexOf(";"); const i39=h.start+m39.index+(sc>2?sc+1:3); ins.push([i39,nl+enc(names.join(nl))]); }
    else ins.push([bin.lastIndexOf(")",h.end-1),"39;"+nl+enc(names.join(nl))+nl+" /"+nl]);
    ins.sort((a,b)=>b[0]-a[0]).forEach(([p,s])=>{ bin=bin.slice(0,p)+s+bin.slice(p); });
    const u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i)&255;
    return {bytes:u,stat,lc0,lcN:lc,geo:GG}; };
})();

// ===== панель «Новые загружения в модель ЛИРА» =====
(function(){
  const cpiTxt=v=>(v>0?"+":"")+String(v);
  window.liraAddList=function(){ const R=calcAll(), PG=liraProg(), per=R.per.map(P=>P.M.tag);
    const C=typeof optCombos==="function"?optCombos(R):R.combos;
    const wind=C.map(cb=>{ const ci=per.indexOf(cb.tag); const ax=(caseName(PG.cases[ci].c).match(/ось (\S+)/)||[])[1]||cb.tag; const cp=cb.col%2?S.site.cpiN:S.site.cpiP;
      const scs=[...new Set(R.combos.filter(x=>x.tag===cb.tag).map(x=>x.sc))].sort(); // варианты кровли по всем комбинациям → номера 1…4
      return {ci,col:cb.col,name:`Ветер по оси ${ax.toUpperCase()}${scs.length<2?"":" кровля "+(scs.indexOf(cb.sc)+1)} <cpi ${cpiTxt(cp)}>`,av:false}; });
    const A=snowAll(), nS=[0,0]; const snow=A.schemes.map((sc,si)=>{ const av=snowAv(sc); return {si,av,name:(av?"Аварийный снег ":"Снег ")+(++nS[av?1:0])}; }); // как в модели пользователя: «СНЕГ 1», «АВАРИЙНЫЙ СНЕГ 1»
    return {wind,snow,nFull:R.combos.length}; };
  let CACHE={key:null};
  function geo(Lr){ const k=stateKey()+"|"+Lr.name+"|"+Lr.txt.length+"|"+Lr.oriSel+"|"+Lr.dzMan+"|"+[...(Lr.pExtra||[])].join(","); if(CACHE.key===k&&CACHE.Lr===Lr) return CACHE;
    const PG=liraProg(); const F=Lr.fit2=liraFit2(Lr,PG,Lr.oriSel); const G=liraGeo(Lr,F); CACHE={key:k,Lr,F,G}; return CACHE; }
  window.liraGeoCached=geo;
  const SIDE={W:"сторона x min",E:"сторона x max",N:"сторона y min",S:"сторона y max"};
  const wallTxt=(w,F)=>{ const M=F.M, B=allBlocks(); let lab=""; try{ lab=wallLabel(B,w.side); }catch(_){}
    const c=w.plane, isX=w.ax==="x", m=isX?[M[0],M[1],F.dx]:[M[2],M[3],F.dy], v=m[0]?(c-m[2])/m[0]:(c-m[2])/m[1], la=m[0]?"X":"Y";
    return `${lab?"ось "+esc(lab):SIDE[w.side]} (${isX?"x":"y"} = ${fmt(c,2)} м) → в ЛИРА ${la} = ${fmt(v,3)} м`; };
  // блокировки записи: что мешает правильно приложить нагрузку
  function blocks(Lr,g){ const B=[...g.G.block]; if(g.F.amb&&g.F.amb.length&&Lr.oriSel==null) B.unshift("План симметричен: несколько ориентаций модели совпадают одинаково — выберите ориентацию вручную и проверьте оси стен");
    if(g.F.score<0.6*g.F.n) B.unshift(`Модель совмещена плохо: найдено ${g.F.score} из ${g.F.n} точек программы — проверьте, что модель и проект — одно здание`); return B; }
  window.liraAddPanel=function(Lr){ if(!Lr||typeof liraFit2!=="function") return ""; let g; try{ g=geo(Lr); }catch(err){ console.error(err); return `<div class="msg err">Не удалось сверить геометрию: ${esc(err.message||err)}</div>`; }
    const {F,G}=g, f3=v=>fmt(v,3), L=liraAddList(), R=G.rep, BL=blocks(Lr,g);
    let dry=null; try{ if(!BL.length){ if(!CACHE.dry) CACHE.dry=liraAddTxt(Lr,F,{wind:L.wind,snow:L.snow}); dry=CACHE.dry; } }catch(err){ console.error(err); }
    const oriSel=`<select data-act="liraOri" style="width:auto;display:inline-block;padding:2px 6px;min-height:0;font-size:12px"><option value="">авто: ${esc(LIRA_ORI_RU[F.oi])}</option>${LIRA_ORI_RU.map((t,i)=>`<option value="${i}" ${Lr.oriSel===i?"selected":""}>${esc(t)}</option>`).join("")}</select>`;
    const Z=F.zInfo, zTxt=`<input data-act="liraZ0" type="number" step="0.001" value="${+F.z0.toFixed(3)}" style="width:90px;display:inline-block;padding:2px 6px;min-height:0;font-size:12px"> м`;
    const rowsP=G.purl.map(x=>{ const s=G.slope.find(v=>v.b.id===x.b.id); const bad=x.lira.length&&(x.lira.length!==x.prog.length||x.dmax>0.05);
      return `<tr><td>${esc(x.b.name)}</td><td class="mono" style="font-size:12px;white-space:normal">${x.prog.map(f3).join("; ")}</td><td class="mono" style="font-size:12px;white-space:normal;min-width:170px;${bad?"color:var(--err)":""}">${x.lira.length?x.lira.map(v=>f3(v.off)).join("; "):"не найдены"}</td><td>${x.types.map(k=>esc(stName(Lr,k))).join(", ")||"—"}${x.other.length?`<div style="font-size:12px">${x.other.map(o=>`<label style="display:block;white-space:nowrap"><input type="checkbox" style="width:auto;min-height:0;display:inline;margin:0 4px 0 0;vertical-align:middle" data-act="liraPx" data-st="${o.st}" ${o.on?"checked":""}> тоже прогон: ${esc(stName(Lr,o.st))} (${o.n} линий)</label>`).join("")}</div>`:""}</td>
        <td class="num">${fmt(x.b.alpha,2)}°</td><td class="num" ${s&&Math.abs(s.lira-s.prog)>0.1?'style="color:var(--err)"':""}>${s?fmt(s.lira,2)+"°":"—"}</td><td class="num">${s?fmt(s.zLow,2)+"…"+fmt(s.zHigh,2):"—"}</td></tr>`; }).join("");
    const nAv=L.snow.filter(s=>s.av).length;
    const exist=new Set(Object.values(Lr.names).map(n=>String(n).toUpperCase().replace(/\s+/g," ").trim())), dupN=[...L.wind,...L.snow].filter(x=>exist.has(x.name.toUpperCase())), oldWS=Lr.lcs.filter(lc=>/ВЕТ|СНЕГ|СНЕЖ/i.test(Lr.names[lc]||""));
    const par=R.top.filter(t=>t.h>1.0), parU=new Map(); par.forEach(t=>parU.set(t.side+"|"+t.al.toFixed(2),t));
    const tsum=dry?dry.stat.sum:[], t=v=>fmt(v,1);
    return (typeof liraCheckHtml==="function"?liraCheckHtml(Lr):"")+`<div class="sec" style="margin-top:14px"><h3>${IC("add")} Новые загружения в модель ЛИРА</h3>
     <details style="margin:4px 0 8px"><summary><b>Как программа прикладывает нагрузку</b></summary><ol class="lst" style="font-size:13px">
      <li><b>Совмещение.</b> Модель ЛИРА поворачивается/зеркалится (8 вариантов) и сдвигается так, чтобы совпало больше всего колонн и концов прогонов программы (допуск 5 см). Если план симметричен и несколько вариантов совпадают одинаково, запись блокируется до выбора ориентации вручную — проверьте по строкам «стена → в ЛИРА», что оси стоят на своих местах.</li>
      <li><b>Отметка ±0,000</b> модели — по опорным узлам (отметка, на которой их больше всего). Высоты нагрузок считаются в программе от земли; отметка нужна только чтобы понять, какой стержень стойки на какой высоте.</li>
      <li><b>Стены → стойки.</b> Для каждой колонны программы берутся стержни модели в плоскости стены (до 0,8 м от оси стены, наклонные тоже) у этой колонны (±0,2 м). Если рядов несколько (колонна и фахверк, ветви) — нагружается ряд, ближайший к наружной грани; на каждом участке высоты — один стержень, параллельные не нагружаются, нагрузка не удваивается. Нагрузка q, кН/м по высоте, — глобальная по X/Y (вид 16), сила на стержень = q × его участок высоты. Полоса стены выше или ниже стоек модели (парапет, цоколь) передаётся на крайний стержень — сила сохраняется, но момент консоли парапета не передаётся.</li>
      <li><b>Кровля → прогоны.</b> Прогоны модели — верхние горизонтальные стержни на линии, тип жёсткости которых идёт по линии не меньше чем на половину длины здания (типов может быть несколько). Прогоны программы сопоставляются с прогонами модели <b>по порядку</b> (1-й с 1-м…); если их число или положение (больше 5 см) отличается, запись блокируется до «Принять прогоны и уклоны из ЛИРА». Ветер — местная нагрузка по Z1 (вид 6, «+» к кровле), снег — глобальная по Z (вид 16, «+» вниз).</li>
      <li><b>Ось Z1 прогонов</b> проверяется по каждому стержню: местная ось с учётом угла поворота сечения и направления стержня должна идти по нормали к кровле в месте прогона (наклон — по соседним прогонам). Отклонение больше 1,5° — в списке ниже: ветер на эти прогоны ляжет не по нормали.</li>
      <li><b>Запись.</b> Загружения добавляются в конец документов 0, 6 и 7 с номерами после последнего; остальное в файле не меняется. Единицы — по строке 33 файла (кН/м → т/м: ÷ 9,80665).</li>
      <li><b>Проверка в ЛИРА.</b> Внизу — сумма нагрузки каждого загружения в осях ЛИРА. Посчитайте модель: сумма реакций опор по каждому загружению равна этим числам с обратным знаком. Совпало — направления и знаки верны.</li></ol></details>
     <div class="hint">Совмещение: ${oriSel}, сдвиг x ${fmt(F.dx,2)}, y ${fmt(F.dy,2)} м — найдено ${F.score} из ${F.n} точек программы.
       ±0,000 программы = Z ЛИРА ${zTxt} ${Lr.dzMan!=null?"(задано вручную)":`(по ${Z.by==="опоры"?Z.nSup+" опорам":"низу модели"})`}${Math.abs(Z.zMin-F.z0)>0.01?`; самый низ модели Z = ${fmt(Z.zMin,3)}`:""}.</div>
     ${R.walls.length?`<details style="margin-top:4px"><summary>Стены → стойки модели (${R.walls.length}) — проверьте, что оси на своих местах</summary><ul class="lst" style="font-size:13px">${R.walls.map(w=>`<li>${wallTxt(w,F)}${Math.abs(w.off)>0.02?`; стойки модели ${w.off*OUTS[w.side]>0?"снаружи":"внутри"} на ${fmt(Math.abs(w.off),3)} м от оси стены`:""}</li>`).join("")}</ul></details>`:""}
     ${F.amb&&F.amb.length?`<div class="msg ${Lr.oriSel==null?"err":"warn"}" style="margin-top:6px">План симметричен: так же хорошо совпадают ${F.amb.map(i=>"«"+LIRA_ORI_RU[i]+"»").join(", ")}. Неверная ориентация переставит стены и зоны кровли. ${Lr.oriSel==null?"Выберите ориентацию в списке выше и проверьте оси стен.":"Ориентация выбрана вручную."}</div>`:""}
     ${Math.abs(G.topMed)>0.1&&new Set(R.top.map(t=>t.side+t.al)).size>=0.6*(R.nLoc||1)?`<div class="msg warn" style="margin-top:6px">Стены программы выше стоек модели в среднем на ${fmt(G.topMed,2)} м. Если в модели так и есть (парапет без стоек) — ничего не делайте; если нет — проверьте отметку ±0,000.</div>`:""}
     <div class="tbl" style="margin-top:6px"><table><thead><tr><th>Здание</th><th>Прогоны программы, м от грани</th><th>Прогоны ЛИРА</th><th>Тип прогона</th><th class="num">Уклон программы</th><th class="num">Уклон ЛИРА</th><th class="num">Отметки ЛИРА, м</th></tr></thead><tbody>${rowsP}</tbody></table></div>
     ${G.block.length?`<div class="msg warn" style="margin-top:6px">${G.block.map(esc).join("<br>")}<br><button class="b" data-act="liraAdopt" style="margin-top:4px">Принять прогоны и уклоны из ЛИРА</button></div>`:`<div class="msg ok" style="margin-top:6px">Прогоны и уклоны программы совпадают с моделью ЛИРА.</div>`}
     ${G.z1.length?`<div class="msg warn">Ось Z1 не по нормали к кровле у ${G.z1.length} прогонов (отклонение до ${fmt(Math.max(...G.z1.map(z=>z.dv)),1)}°): ${liraRange(G.z1.map(z=>z.id))}. Проверьте угол поворота сечения (документ 17): при обратном направлении стержня знак угла меняется.</div>`:G.roofBars?`<div class="hint">Ось Z1 всех ${G.roofBars} стержней прогонов идёт по нормали к кровле.</div>`:""}
     ${R.dbl.length?`<details><summary>У ${R.dbl.length} колонн несколько стоек в одном ряду — нагружается одна, ближайшая к оси колонны</summary><ul class="lst" style="font-size:13px">${R.dbl.slice(0,30).map(d=>`<li>${SIDE[d.side]}, ${fmt(d.al,2)} м: нагружается ${esc(liraRange(d.keep))}, без нагрузки ${esc(liraRange(d.ids))}</li>`).join("")}</ul></details>`:""}
     ${R.inner.length?`<details><summary>У ${R.inner.length} колонн внутри есть ещё ряд стоек — ветер идёт на наружный</summary><ul class="lst" style="font-size:13px">${R.inner.slice(0,30).map(d=>`<li>${SIDE[d.side]}, ${fmt(d.al,2)} м: внутренний ряд ${esc(liraRange(d.ids))}</li>`).join("")}</ul></details>`:""}
     ${parU.size?`<div class="msg warn">У ${parU.size} колонн стена выше стоек модели больше чем на 1 м (парапет): сила с этой полосы передана на верхний стержень, но момент консоли — нет. Если парапет работает на стойку, добавьте в модель стойку парапета.</div>`:""}
     ${G.miss.length?`<div class="msg warn">Нет стержней ЛИРА для ${G.miss.length} элементов программы — их нагрузка не будет записана: ${esc(G.miss.slice(0,8).map(o=>liraElName(o)).join("; "))}${G.miss.length>8?"…":""}</div>`:""}
     ${dupN.length?`<div class="msg err">В модели уже есть загружения с такими названиями: ${esc(dupN.slice(0,4).map(x=>x.name).join("; "))}${dupN.length>4?"…":""}. Похоже, нагрузки уже записаны — запись добавит их второй раз.</div>`:oldWS.length?`<div class="msg warn">В модели уже есть загружения ветра или снега (№ ${liraRange(oldWS)}). Новые будут добавлены рядом, старые не удаляются.</div>`:""}
     <div class="hint" style="margin-top:6px">Будет добавлено: <b>${L.wind.length} загружений ветра</b>${L.wind.length<L.nFull?` (сокращённый набор из ${L.nFull} по нормам — вкладка «Набор для ЛИРА»)`:" (полный набор)"} и <b>${L.snow.length} снега</b>${nAv?` (из них аварийных ${nAv})`:""}.
      <details><summary>Список</summary><ol class="lst">${[...L.wind,...L.snow].map(x=>`<li>${esc(x.name)}${x.av?' <span class="pill av">аварийная</span>':""}</li>`).join("")}</ol></details></div>
     ${BL.length?`<div class="msg err" style="margin-top:6px"><b>Запись заблокирована:</b><br>${BL.map(esc).join("<br>")}</div>`:""}
     <div class="row" style="margin-top:8px"><button class="b p" data-act="liraAdd" ${BL.length?"disabled":""}>${IC("download")}Скачать .txt с новыми загружениями (${L.wind.length+L.snow.length})</button></div>
     ${tsum.length?`<details style="margin-top:8px"><summary>Контроль в ЛИРА: сумма нагрузки по загружениям, т (сумма реакций = минус эти числа)</summary><div class="tbl"><table><thead><tr><th class="num">№</th><th>Загружение</th><th class="num">ΣX</th><th class="num">ΣY</th><th class="num">ΣZ (вверх +)</th></tr></thead><tbody>${tsum.map(x=>`<tr><td class="num">${x.lc}</td><td>${esc(x.name)}</td><td class="num">${t(x.s[0])}</td><td class="num">${t(x.s[1])}</td><td class="num">${t(x.s[2])}</td></tr>`).join("")}</tbody></table></div>${dry.stat.miss.size?`<div class="msg warn">Не записано элементов программы: ${dry.stat.miss.size}.</div>`:""}</details>`:""}
    </div>`; };
  const OUTS={W:-1,E:1,N:-1,S:1};
  const stName=(Lr,k)=>{ if(!Lr._stn){ Lr._stn={}; const m=Lr.txt.match(/\{13\/([\s\S]*?)\}/); if(m) for(const x of m[1].matchAll(/\[(\d+)\][^\[]*?Comment\s*=\s*\|([^|]*)\|/g)) Lr._stn[+x[1]]=x[2].trim(); } return "тип "+k+(Lr._stn[k]?" «"+Lr._stn[k]+"»":""); };
  const reset=Lr=>{ Lr.fit=null; Lr.fit2=null; Lr.cases=null; Lr.key=null; CACHE={key:null}; };
  document.addEventListener("change",e=>{ const el=e.target.closest("[data-act=liraOri],[data-act=liraZ0],[data-act=liraPx]"); if(!el||!LIRA) return; e.stopImmediatePropagation();
    if(el.dataset.act==="liraPx"){ const st=+el.dataset.st; LIRA.pExtra=LIRA.pExtra||new Set(); el.checked?LIRA.pExtra.add(st):LIRA.pExtra.delete(st); }
    else if(el.dataset.act==="liraOri") LIRA.oriSel=el.value===""?null:+el.value; else { const v=parseFloat(String(el.value).replace(",",".")); LIRA.dzMan=isFinite(v)?v:null; }
    reset(LIRA); setTimeout(()=>render(),0); },true);
  document.addEventListener("click",async e=>{ const b=e.target.closest("[data-act=liraAdopt],[data-act=liraAdd]"); if(!b) return; e.stopImmediatePropagation(); const Lr=LIRA; if(!Lr) return;
    try{ const g=geo(Lr);
      if(b.dataset.act==="liraAdopt"){ const ch=liraAdopt(g.G); reset(Lr); render(); toast(ch.length?"Принято из ЛИРА: "+ch.join("; "):"Геометрия уже совпадает"); return; }
      const BL=blocks(Lr,g); if(BL.length){ toast(BL[0],true); return; }
      const L=liraAddList(), r=liraAddTxt(Lr,g.F,{wind:L.wind,snow:L.snow}); const base=Lr.name.replace(/\.txt$/i,"");
      await liraSave(base+"_ветер_снег.txt",r.bytes,`Добавлено загружений: ${r.stat.cases} (№ ${r.lc0+1}–${r.lcN}), нагрузок: ${r.stat.recs}. `); }
    catch(err){ console.error(err); toast("Не удалось: "+(err.message||err),true); } },true);
})();

// ===== проверка модели ЛИРА (только чтение; в файле ничего не меняется) =====
(function(){
  window.liraCheck=function(Lr){
    const N=Lr.N, E=Lr.E, R=[], add=(lvl,t,ids,x)=>R.push({lvl,t,ids:ids||[],x:x||""});
    // жёсткости: «k EF EIy EIz GJ …», «0 RO γ»
    const ST=new Map(); let cur=null; const nm={};
    if(Lr.D[3]) liraRecs(Lr.D[3].body.split(/\n\s*\)/)[0]).forEach(r=>{ if(!/^\d+$/.test(r[0])) return; if(r[0]!=="0"){ cur=+r[0]; ST.set(cur,{}); } else if(cur!=null&&r[1]==="RO") ST.get(cur).RO=+r[2]; });
    const m13=Lr.txt.match(/\{13\/([\s\S]*?)\}/); if(m13) for(const m of m13[1].matchAll(/\[(\d+)\][^\[]*?Comment\s*=\s*\|([^|]*)\|/g)) nm[+m[1]]=m[2].trim();
    const sn=k=>`тип ${k}${nm[k]?" «"+nm[k]+"»":""}`;
    const bar=e=>e&&e[0]>=1&&e[0]<=10&&e.length>=4; // стержневые КЭ
    const ids=[...E.keys()].map(i=>i+1).filter(i=>E[i-1]);
    // 1. ссылки
    const badN=ids.filter(i=>{ const e=E[i-1]; return e.slice(2).some(n=>!(n>=1&&n<=N.length&&N[n-1])); });
    badN.length?add("err","Элементы ссылаются на несуществующие узлы",badN):add("ok","Все узлы элементов существуют");
    const noSt=ids.filter(i=>!ST.has(E[i-1][1]));
    noSt.length?add("err","Стержни без жёсткости (тип жёсткости не задан в документе 3)",noSt):add("ok","У всех элементов есть жёсткость");
    // 2. длина и дубли
    const zero=[], key=new Map();
    ids.forEach(i=>{ const e=E[i-1]; if(!bar(e)||badN.includes(i)) return; const a=N[e[2]-1], b=N[e[3]-1];
      if(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])<1e-4) zero.push(i);
      const k=Math.min(e[2],e[3])+"|"+Math.max(e[2],e[3]); (key.get(k)||key.set(k,[]).get(k)).push(i); });
    zero.length?add("err","Стержни нулевой длины",zero):add("ok","Стержней нулевой длины нет");
    const dup=[...key.values()].filter(v=>v.length>1);
    dup.length?add("warn",`Повторяющиеся стержни на одних и тех же узлах: ${dup.length} пар`,dup.flat(),dup.slice(0,6).map(v=>v.map(i=>i+" ("+sn(E[i-1][1])+")").join(" = ")).join("; ")):add("ok","Повторяющихся стержней нет");
    // 3. узлы
    const nk=new Map(); N.forEach((p,i)=>{ if(!p) return; const k=p.map(v=>Math.round(v*1000)).join("|"); (nk.get(k)||nk.set(k,[]).get(k)).push(i+1); });
    const coin=[...nk.values()].filter(v=>v.length>1);
    coin.length?add("warn",`Совпадающие узлы (одинаковые координаты): ${coin.length} групп`,[],coin.slice(0,8).map(v=>v.join("=")).join("; ")):add("ok","Совпадающих узлов нет");
    const used=new Set(); ids.forEach(i=>E[i-1].slice(2).forEach(n=>used.add(n)));
    const un=N.map((p,i)=>p&&!used.has(i+1)?i+1:0).filter(Boolean);
    un.length?add("warn",`Узлы без элементов: ${un.length}`,[],liraRange(un)):add("ok","Висящих узлов нет");
    // 4. связность и опоры
    const par=new Map(), fd=x=>{ while(par.has(x)&&par.get(x)!==x){ par.set(x,par.get(par.get(x))??par.get(x)); x=par.get(x); } return x; };
    used.forEach(n=>par.set(n,n)); ids.forEach(i=>{ const e=E[i-1]; const r=fd(e[2]); e.slice(3).forEach(n=>{ if(par.has(n)) par.set(fd(n),r); }); });
    const comp=new Map(); used.forEach(n=>{ const r=fd(n); comp.set(r,(comp.get(r)||0)+1); });
    const sup=Lr.D[5]?liraRecs(Lr.D[5].body).map(r=>+r[0]).filter(n=>n>0):[];
    const supC=new Set(sup.filter(n=>par.has(n)).map(fd)), freeC=[...comp.keys()].filter(c=>!supC.has(c));
    comp.size>1?add(freeC.length?"err":"warn",`Схема распадается на ${comp.size} части`+(freeC.length?`, из них без опор: ${freeC.length}`:""),[],"узлов в частях: "+[...comp.values()].sort((a,b)=>b-a).slice(0,8).join(", ")):add("ok","Схема связная (одна часть)");
    sup.length?add("ok",`Опорных узлов: ${sup.length}`):add("err","Нет опорных узлов (документ 5)");
    // 5. жёсткости
    const usedSt=new Set(ids.map(i=>E[i-1][1]));
    const unSt=[...ST.keys()].filter(k=>!usedSt.has(k)); if(unSt.length) add("info","Жёсткости, не назначенные ни одному стержню",[],unSt.map(sn).join("; "));
    const noRO=[...ST.keys()].filter(k=>usedSt.has(k)&&ST.get(k).RO==null); if(noRO.length) add("info","Жёсткости без объёмного веса RO (собственный вес не будет посчитан автоматически)",[],noRO.map(sn).join("; "));
    // 6. собственный вес — загружение 1 (или названное «собственный вес»)
    let lc1=1; for(const k in Lr.names) if(/СОБСТВ/i.test(Lr.names[k])){ lc1=+k; break; }
    const cnt=new Map(), bad=new Map(); Lr.L.filter(r=>r.lc===lc1).forEach(r=>{ cnt.set(r.el,(cnt.get(r.el)||0)+1);
      const e=E[r.el-1], ro=e&&ST.get(e[1])&&ST.get(e[1]).RO, v=+(Lr.V.get(r.idx)||[])[0]; if(ro!=null&&isFinite(v)&&Math.abs(v-ro)>1e-4*Math.max(1,ro)) bad.set(r.el,[e[1],v,ro]); });
    const sw=ids.filter(i=>bar(E[i-1]));
    const miss=sw.filter(i=>!cnt.has(i)), dbl=sw.filter(i=>cnt.get(i)>1), lcn=`загружение ${lc1}${Lr.names[lc1]?" «"+Lr.names[lc1]+"»":""}`;
    const byT=a=>{ const c=new Map(); a.forEach(i=>c.set(E[i-1][1],(c.get(E[i-1][1])||0)+1)); return [...c].sort((x,y)=>y[1]-x[1]).map(([k,n])=>sn(k)+" — "+n).join("; "); };
    if(!Lr.L.some(r=>r.lc===lc1)) add("info",`Собственный вес не проверялся: в ${lcn} нет нагрузок`);
    else { miss.length?add("warn",`Стержни без собственного веса (${lcn}): ${miss.length}`,miss,byT(miss)):add("ok",`Собственный вес задан на всех стержнях (${lcn})`);
      if(dbl.length) add("warn",`Собственный вес задан дважды: ${dbl.length}`,dbl,byT(dbl));
      if(bad.size) add("warn",`Собственный вес не равен RO жёсткости: ${bad.size}`,[...bad.keys()],[...new Map([...bad.values()].map(v=>[v[0],v])).values()].slice(0,8).map(v=>`${sn(v[0])}: ${v[1]} вместо ${v[2]}`).join("; ")); }
    return {R,n:{nodes:N.filter(Boolean).length,el:ids.length,st:ST.size,sup:sup.length}};
  };
  window.liraCheckHtml=function(Lr){ let c; try{ c=liraCheck(Lr); }catch(err){ console.error(err); return `<div class="msg err">Проверка модели не выполнена: ${esc(err.message||err)}</div>`; }
    const ic={ok:"✓",warn:"!",err:"✕",info:"i"}, col={ok:"var(--ok,#2a7)",warn:"var(--warn,#c80)",err:"var(--err,#c33)",info:"var(--mut,#888)"};
    const nBad=c.R.filter(r=>r.lvl==="err").length, nW=c.R.filter(r=>r.lvl==="warn").length;
    return `<div class="sec" style="margin-top:14px"><h3>Проверка модели ЛИРА</h3>
     <div class="hint">Узлов ${c.n.nodes}, элементов ${c.n.el}, жёсткостей ${c.n.st}, опорных узлов ${c.n.sup}. Только проверка — в файле ничего не меняется, исправления вносите в ЛИРА.</div>
     <div class="msg ${nBad?"err":nW?"warn":"ok"}" style="margin-top:6px">${nBad?`Ошибок: ${nBad}. `:""}${nW?`Замечаний: ${nW}.`:""}${!nBad&&!nW?"Ошибок и замечаний нет.":""}</div>
     <div class="tbl" style="margin-top:6px"><table><tbody>${c.R.map(r=>`<tr><td style="width:22px;text-align:center;font-weight:700;color:${col[r.lvl]}">${ic[r.lvl]}</td><td>${esc(r.t)}${r.ids.length?`<div class="mono" style="font-size:12px;white-space:normal;color:var(--mut,#888)">стержни ${esc(liraRange(r.ids).slice(0,400))}${liraRange(r.ids).length>400?"…":""}</div>`:""}${r.x?`<div style="font-size:12px;white-space:normal;color:var(--mut,#888)">${esc(r.x)}</div>`:""}</td></tr>`).join("")}</tbody></table></div></div>`; };
})();
