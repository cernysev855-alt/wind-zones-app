// ===== ЛИРА-САПР: сверка геометрии и запись НОВЫХ загружений ветра и снега в текстовый файл модели =====
// Используется, когда в модели ещё нет загружений ветра/снега (или нужно добавить набор программы целиком).
// Правила (как в файлах пользователя):
//  • стены — на стойки фасадов, глобальная равномерная нагрузка (вид 16) по X или Y, строка «q 0 0 0»;
//  • ветер на кровлю — на прогоны, местная равномерная нагрузка (вид 6) по оси Z1 — по нормали к скату с углом поворота сечения как в ЛИРА, «q 1 0 0», + — к кровле;
//  • снег — на прогоны, глобальная по Z (вид 16), «q 1 0 0», + — вниз.
(function(){
  const deg=Math.PI/180;
  // совмещение: доля точек ПРОГРАММЫ (колонны, концы прогонов), которые есть в модели ЛИРА
  window.liraFit2=function(Lr,PG){
    const pp=[]; PG.cases.forEach(C=>C.el.forEach(o=>{ if(o.t==="col") pp.push([o.x,o.y]); else { const P=a=>o.dirX?[a,o.p]:[o.p,a]; pp.push(P(o.a0),P(o.a1)); } }));
    const uniq=new Map(); pp.forEach(p=>uniq.set(p.map(v=>Math.round(v*100)).join("|"),p)); const P=[...uniq.values()];
    const L=new Map(); Lr.N.forEach(n=>{ if(n) L.set(Math.round(n[0]*20)+"|"+Math.round(n[1]*20),n); });
    const lx=[...new Set(Lr.N.filter(Boolean).map(n=>Math.round(n[0]*100)/100))], ly=[...new Set(Lr.N.filter(Boolean).map(n=>Math.round(n[1]*100)/100))];
    const px=[...new Set(P.map(p=>p[0]))], py=[...new Set(P.map(p=>p[1]))];
    let best={score:-1};
    LIRA_ORI.forEach((M,oi)=>{ // программа ← ЛИРА: X=M0·x+M1·y+dx; Y=M2·x+M3·y+dy
      const ex=M[0]?lx.map(v=>M[0]*v):ly.map(v=>M[1]*v), ey=M[2]?lx.map(v=>M[2]*v):ly.map(v=>M[3]*v);
      const cand=(pv,lv)=>{ const h=new Map(); pv.forEach(a=>lv.forEach(b=>{ const d=Math.round((a-b)*100)/100; h.set(d,(h.get(d)||0)+1); })); return [...h.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8).map(x=>x[0]); };
      const det=M[0]*M[3]-M[1]*M[2];
      cand(px,ex).forEach(dx=>cand(py,ey).forEach(dy=>{ let s=0;
        P.forEach(([X,Y])=>{ // обратное преобразование
          const x=(M[3]*(X-dx)-M[1]*(Y-dy))/det, y=(-M[2]*(X-dx)+M[0]*(Y-dy))/det;
          let hit=false; for(const ax of [-1,0,1]) for(const ay of [-1,0,1]) if(L.has((Math.round(x*20)+ax)+"|"+(Math.round(y*20)+ay))) hit=true; if(hit) s++; });
        if(s>best.score) best={score:s,oi,M,dx,dy}; })); });
    best.n=P.length; best.dz=0; let zb=Infinity; Lr.N.forEach(n=>{ if(n) zb=Math.min(zb,n[2]); }); best.dz=-zb; return best; };

  // стержни ЛИРА в осях программы
  function bars(Lr,F){ const M=F.M, T=p=>[M[0]*p[0]+M[1]*p[1]+F.dx,M[2]*p[0]+M[3]*p[1]+F.dy,p[2]+F.dz];
    const ang=new Map(); const m17=Lr.txt.match(/(^|\n)\(\s*17\s*\/([^)]*)\)/); if(m17) liraRecs(m17[2]).forEach(r=>{ if(r.length>=2) ang.set(+r[0],+r[1]); });
    const out=[]; Lr.E.forEach((e,i)=>{ if(!e||e.length<4) return; const na=Lr.N[e[2]-1], nb=Lr.N[e[3]-1]; if(!na||!nb) return;
      const a=T(na), b=T(nb), dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2], L=Math.hypot(dx,dy,dz); if(L<1e-6) return;
      const vert=Math.abs(dx)<1e-3&&Math.abs(dy)<1e-3, hor=Math.abs(dz)<1e-3;
      out.push({id:i+1,st:e[1],a,b,L,vert,hor,dirX:Math.abs(dx)>=Math.abs(dy),ang:ang.get(i+1)||0,raw:[na,nb]}); }); return out; }

  // сопоставление: элемент программы → стержни ЛИРА с долей длины
  function match(Lr,F,list,B,pst){
    const res=new Map(); // key элемента → [{bar,f}]
    const add=(o,bar,f)=>{ (res.get(o)||res.set(o,[]).get(o)).push({bar,f}); };
    const roofBars=B.filter(b=>b.hor), colBars=B.filter(b=>b.vert);
    list.forEach(o=>{
      if(o.t==="col"){ const plane=o.axis==="x"?o.x:o.y, al=o.axis==="x"?o.y:o.x;
        colBars.forEach(b=>{ const bp=o.axis==="x"?b.a[0]:b.a[1], ba=o.axis==="x"?b.a[1]:b.a[0];
          if(Math.abs(bp-plane)>0.2||Math.abs(ba-al)>0.2) return; const z0=Math.min(b.a[2],b.b[2]), z1=Math.max(b.a[2],b.b[2]);
          const ov=Math.min(z1,o.z1)-Math.max(z0,o.z0); if(ov<=1e-3) return; add(o,b,ov/(z1-z0)); });
        // стена выше / ниже стоек ЛИРА (стойка ниже отметки стены): эта полоса передаётся на крайний стержень
        const h=res.get(o); if(h&&h.length){ const zt=Math.max(...h.map(x=>Math.max(x.bar.a[2],x.bar.b[2]))), zb=Math.min(...h.map(x=>Math.min(x.bar.a[2],x.bar.b[2])));
          if(o.z1>zt+1e-3){ const t=h.find(x=>Math.max(x.bar.a[2],x.bar.b[2])===zt); t.f+=(o.z1-zt)/t.bar.L; t.top=o.z1-zt; }
          if(o.z0<zb-1e-3){ const t=h.find(x=>Math.min(x.bar.a[2],x.bar.b[2])===zb); t.f+=(zb-o.z0)/t.bar.L; t.bot=zb-o.z0; } } }
      else { const cand=[]; roofBars.forEach(b=>{ if(b.dirX!==o.dirX||(pst&&pst.size&&!pst.has(b.st))) return; const bp=o.dirX?b.a[1]:b.a[0]; if(Math.abs(bp-o.p)>0.1) return;
          const s0=o.dirX?Math.min(b.a[0],b.b[0]):Math.min(b.a[1],b.b[1]), s1=o.dirX?Math.max(b.a[0],b.b[0]):Math.max(b.a[1],b.b[1]);
          const ov=Math.min(s1,o.a1)-Math.max(s0,o.a0); if(ov<=1e-3) return; cand.push({b,f:ov/(s1-s0)}); });
        if(!cand.length) return; const zt=Math.max(...cand.map(c=>c.b.a[2])); cand.filter(c=>c.b.a[2]>zt-0.3).forEach(c=>add(o,c.b,c.f)); } });
    return res; }

  // сверка геометрии: прогоны, уклоны, углы поворота, стойки
  window.liraGeo=function(Lr,F){ const PG=liraProg(), B=bars(Lr,F), out={purl:[],slope:[],ang:[],miss:[],B};
    allBlocks().forEach(b=>{ if(!b.purl) return; const ax=b.purlDir==="X";
      const inB=x=>x.hor&&x.dirX===ax&&x.a[0]>b.x-0.01&&x.a[0]<b.x+b.Lx+0.01&&x.b[0]>b.x-0.01&&x.b[0]<b.x+b.Lx+0.01&&x.a[1]>b.y-0.01&&x.a[1]<b.y+b.Ly+0.01&&x.a[2]<(b.ridge||b.h)+1.5&&x.a[2]>b.h-3;
      const lines=new Map(); B.filter(inB).forEach(x=>{ const p=Math.round((ax?x.a[1]:x.a[0])*1000)/1000; const z=x.a[2]; const c=lines.get(p); if(!c||z>c.z+1e-3) lines.set(p,{z,sts:new Set([x.st])}); else if(Math.abs(z-c.z)<=1e-3) c.sts.add(x.st); });
      // прогоны ЛИРА: на линии стержень — самый верхний и это тот же тип сечения, что у большинства верхних
      const top=[...lines.entries()];
      const stc=new Map(); top.forEach(([p,v])=>v.sts.forEach(st=>stc.set(st,(stc.get(st)||0)+1))); const pst=[...stc.entries()].sort((a,b)=>b[1]-a[1])[0];
      const lp=top.filter(([p,v])=>pst&&v.sts.has(pst[0])).map(([p,v])=>({off:Math.round(((ax?p-b.y:p-b.x))*1000)/1000,z:v.z})).sort((a,b)=>a.off-b.off);
      const prog=String(b.purl).split(/[;\s]+/).map(Number).filter(v=>isFinite(v));
      out.purl.push({b,lira:lp,prog,st:pst&&pst[0]});
      if(lp.length>=2){ // уклон по прогонам
        if(b.roof==="mono"){ const a=lp[0], c=lp[lp.length-1]; out.slope.push({b,lira:Math.atan(Math.abs(c.z-a.z)/(c.off-a.off))/deg,prog:b.alpha,zLow:Math.min(a.z,c.z),zHigh:Math.max(a.z,c.z)}); }
        else { const half=lp.filter(x=>x.off<(ax?b.Ly:b.Lx)/2); if(half.length>=2){ const a=half[0], c=half[half.length-1]; out.slope.push({b,lira:Math.atan(Math.abs(c.z-a.z)/(c.off-a.off))/deg,prog:b.alpha,zLow:a.z,zHigh:Math.max(...lp.map(x=>x.z))}); } } }
    });
    // углы поворота сечения прогонов: местная ось Z1 должна идти по нормали к скату
    const pst=new Set(out.purl.map(x=>x.st).filter(v=>v!=null)); const m0=match(Lr,F,PG.cases[0].el.filter(o=>o.t==="roof"),B,pst); const rb=new Set(); m0.forEach(v=>v.forEach(({bar})=>rb.add(bar)));
    rb.forEach(x=>{ if(!x.ang) out.ang.push(x); }); out.roofBars=rb.size;
    // стойки программы без стержней ЛИРА
    const m=match(Lr,F,PG.cases[0].el,B,pst); PG.cases[0].el.forEach(o=>{ if(!m.has(o)) out.miss.push(o); });
    return out; };

  // принять из ЛИРА: положение прогонов и уклон кровли (по прогонам ЛИРА)
  window.liraAdopt=function(G){ const sb=b=>S.blocks.find(x=>x.id===b.id)||b, ch=[];
    G.purl.forEach(x=>{ if(x.lira.length<2) return; const v=x.lira.map(v=>+v.off.toFixed(3)).join("; "); if(v!==x.prog.map(p=>+(+p).toFixed(3)).join("; ")){ sb(x.b).purl=v; ch.push(x.b.name+": прогоны "+v); } });
    G.slope.forEach(s=>{ if(Math.abs(s.lira-s.prog)>0.1){ sb(s.b).alpha=+s.lira.toFixed(2); ch.push(s.b.name+": уклон "+fmt(s.prog,2)+"° → "+fmt(s.lira,2)+"°"); } }); return ch; };

  // кириллица → cp1251
  function cp1251(s){ let o=""; for(const ch of s){ const c=ch.charCodeAt(0); if(c<128) o+=ch; else if(c>=0x410&&c<=0x44F) o+=String.fromCharCode(c-0x410+0xC0); else if(c===0x401) o+="\xA8"; else if(c===0x451) o+="\xB8"; else if(c===0x2212) o+="-"; else if(c===0xB7) o+="\xB7"; else o+="?"; } return o; }
  const num=x=>{ const s=(+(+x).toPrecision(6)).toString(); return s==="-0"?"0":s; };

  // новые загружения: wind = [{ci,col,name}], snow = [{si,name}]
  window.liraAddTxt=function(Lr,F,{wind,snow}){ const PG=liraProg(), B=bars(Lr,F), G=Lr.KN, nl=Lr.crlf?"\r\n":"\n", M=F.M; const GG=liraGeo(Lr,F), pst=new Set(GG.purl.map(x=>x.st).filter(v=>v!=null));
    const utf=(()=>{ const u=new Uint8Array(Lr.bin.length); for(let i=0;i<u.length;i++) u[i]=Lr.bin.charCodeAt(i)&255; try{ new TextDecoder("utf-8",{fatal:true}).decode(u); return true; }catch(_){ return false; } })();
    const enc=s=>utf?unescape(encodeURIComponent(s)):cp1251(s);
    // LIRA ось ← направление программы: dir 1 = образ оси x ЛИРА (M0,M2), dir 2 = (M1,M3)
    const dirFor=axis=>{ const a1=axis==="x"?M[0]:M[2], a2=axis==="x"?M[1]:M[3]; return a1?{dir:1,sg:-a1}:{dir:2,sg:-a2}; };
    const lc0=Math.max(0,...Lr.lcs, ...Object.keys(Lr.names).map(Number)); let lc=lc0; const V=[], L=[], names=[]; let vid=Math.max(0,...Lr.V.keys())+1; const vmap=new Map();
    const val=(q,tail)=>{ const k=num(q)+" "+tail; let id=vmap.get(k); if(id==null){ id=vid++; vmap.set(k,id); V.push(id+" "+k+" /"); } return id; };
    const stat={cases:0,recs:0,miss:new Set(),bars:new Set()};
    const mW=PG.cases.map(C=>match(Lr,F,C.el,B,pst));
    wind.forEach(w=>{ lc++; names.push(lc+": "+w.name+" ;"); stat.cases++; const C=PG.cases[w.ci], mm=mW[w.ci];
      C.el.forEach(o=>{ const q=o.t==="col"?o.q[w.col]*WSIGN[o.side]:o.q[w.col]; const hit=mm.get(o); if(!hit){ if(Math.abs(q)>0.05) stat.miss.add(o.key); return; }
        hit.forEach(({bar,f})=>{ const qq=q*f; if(Math.abs(qq)<1e-6) return; stat.bars.add(bar.id);
          if(o.t==="col"){ const d=dirFor(o.axis); L.push([bar.id,16,d.dir,val(qq/(G*d.sg),"0 0 0"),lc]); }
          else L.push([bar.id,6,3,val(qq/G,"1 0 0"),lc]); stat.recs++; }); }); });
    snow.forEach(s=>{ lc++; names.push(lc+": "+s.name+" ;"); stat.cases++; const Sn=PG.snow[s.si], mm=match(Lr,F,Sn.el,B,pst);
      Sn.el.forEach(o=>{ const hit=mm.get(o); if(!hit){ if(Math.abs(o.q)>0.05) stat.miss.add(o.key); return; }
        hit.forEach(({bar,f})=>{ const qq=o.q*f; if(Math.abs(qq)<1e-6) return; L.push([bar.id,16,3,val(qq/G,"1 0 0"),lc]); stat.recs++; }); }); });
    // сборка: документ 0 (имена), 6, 7
    const Db=Lr.DB; let bin=Lr.bin;
    const ins=[]; // [позиция, вставка]
    const last=(d)=>bin.lastIndexOf("/",bin.lastIndexOf(")",d.end-1))+1;
    const recs=L.map(r=>" "+r.join(" ")+" /"); let t6=""; for(let i=0;i<recs.length;i+=4) t6+=nl+recs.slice(i,i+4).join("");
    ins.push([last(Db[6]),t6]); ins.push([last(Db[7]),nl+V.join(nl)]);
    const h=Db[0]; const hb=bin.slice(h.start,h.end); const m39=hb.match(/39;[\s\S]*?\//);
    if(m39){ const blk=m39[0], sc=blk.lastIndexOf(";"); const i39=h.start+m39.index+(sc>2?sc+1:3); ins.push([i39,nl+enc(names.join(nl))]); }
    else { const i0=h.end-1-(bin.slice(h.start,h.end).length-bin.slice(h.start,h.end).lastIndexOf(")")); ins.push([bin.lastIndexOf(")",h.end-1),"39;"+nl+enc(names.join(nl))+nl+" /"+nl]); }
    ins.sort((a,b)=>b[0]-a[0]).forEach(([p,s])=>{ bin=bin.slice(0,p)+s+bin.slice(p); });
    const u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i)&255;
    return {bytes:u,stat,lc0,lcN:lc}; };
})();

// ===== панель «Новые загружения в модель ЛИРА» =====
(function(){
  const cpiTxt=v=>(v>0?"+":"")+String(v).replace(".",",");
  window.liraAddList=function(){ const R=calcAll(), PG=liraProg(), per=R.per.map(P=>P.M.tag);
    const C=typeof optCombos==="function"?optCombos(R):R.combos;
    const wind=C.map(cb=>{ const ci=per.indexOf(cb.tag); const ax=(caseName(PG.cases[ci].c).match(/ось (\S+)/)||[])[1]||cb.tag; const cp=cb.col%2?S.site.cpiN:S.site.cpiP;
      return {ci,col:cb.col,name:`ВЕТЕР ПО ОСИ ${ax.toUpperCase()} КРОВЛЯ ${cb.sc.replace("/","-")} <CPI ${cpiTxt(cp)}>`,av:false}; });
    const A=snowAll(); const snow=A.schemes.map((sc,si)=>({si,av:snowAv(sc),name:(snowAv(sc)?"АВАРИЙНЫЙ СНЕГ: ":"СНЕГ: ")+String(sc.short).replace(/^Чрезвычайн\S+\s+/,"").replace(/[:;\/]/g,"").replace(/\s+/g," ").trim().toUpperCase()}));
    return {wind,snow,nFull:R.combos.length}; };
  let CACHE={key:null};
  function geo(Lr){ const k=stateKey()+"|"+Lr.name+"|"+Lr.txt.length; if(CACHE.key===k&&CACHE.Lr===Lr) return CACHE;
    const PG=liraProg(); const F=Lr.fit2||(Lr.fit2=liraFit2(Lr,PG)); const G=liraGeo(Lr,F); CACHE={key:k,Lr,F,G}; return CACHE; }
  window.liraAddPanel=function(Lr){ if(!Lr||typeof liraFit2!=="function") return ""; let g; try{ g=geo(Lr); }catch(err){ console.error(err); return `<div class="msg err">Не удалось сверить геометрию: ${esc(err.message||err)}</div>`; }
    const {F,G}=g, f3=v=>fmt(v,3), L=liraAddList();
    const diffP=G.purl.filter(x=>x.lira.length>=2&&x.lira.map(v=>+v.off.toFixed(3)).join("; ")!==x.prog.map(p=>+(+p).toFixed(3)).join("; "));
    const diffS=G.slope.filter(s=>Math.abs(s.lira-s.prog)>0.1);
    const rowsP=G.purl.map(x=>{ const bad=diffP.includes(x); const s=G.slope.find(v=>v.b.id===x.b.id);
      return `<tr><td>${esc(x.b.name)}</td><td class="mono" style="font-size:12px;white-space:normal">${x.prog.map(f3).join("; ")}</td><td class="mono" style="font-size:12px;white-space:normal;${bad?"color:var(--err)":""}">${x.lira.length?x.lira.map(v=>f3(v.off)).join("; "):"не найдены"}</td>
        <td class="num">${fmt(x.b.alpha,2)}°</td><td class="num" ${s&&Math.abs(s.lira-s.prog)>0.1?'style="color:var(--err)"':""}>${s?fmt(s.lira,2)+"°":"—"}</td><td class="num">${s?fmt(s.zLow,2)+"…"+fmt(s.zHigh,2):"—"}</td></tr>`; }).join("");
    const nAv=L.snow.filter(s=>s.av).length;
    return `<div class="sec" style="margin-top:14px"><h3>${IC("add")} Новые загружения в модель ЛИРА</h3>
     <div class="hint">Для модели без ветра и снега (или чтобы добавить набор программы целиком): загружения дописываются в конец документов 0, 6 и 7, остальное в файле не меняется.
      Стены — на стойки фасадов (глобальная нагрузка по X/Y; полоса стены выше или ниже стоек ЛИРА передаётся на крайний стержень, сумма сил сохраняется).
      Ветер на кровлю — на прогоны, местная нагрузка по Z1 (по нормали к скату, с углом поворота сечения из ЛИРА), «+» — к кровле. Снег — на прогоны, глобальная по Z, «+» — вниз.</div>
     <div class="hint">Совмещение: ${LIRA_ORI_RU[F.oi]}, сдвиг x ${fmt(F.dx,2)}, y ${fmt(F.dy,2)} м — найдено ${F.score} из ${F.n} точек программы (колонны, концы прогонов).</div>
     <div class="tbl" style="margin-top:6px"><table><thead><tr><th>Здание</th><th>Прогоны программы, м от грани</th><th>Прогоны ЛИРА</th><th class="num">Уклон программы</th><th class="num">Уклон ЛИРА</th><th class="num">Отметки прогонов ЛИРА</th></tr></thead><tbody>${rowsP}</tbody></table></div>
     ${diffP.length||diffS.length?`<div class="msg warn" style="margin-top:6px">Положение прогонов${diffS.length?" и уклон":""} в программе отличаются от модели ЛИРА. Нагрузка на прогон зависит от его грузовой полосы, поэтому перед записью примите геометрию из ЛИРА.
       <button class="b" data-act="liraAdopt" style="margin-left:6px">Принять прогоны и уклоны из ЛИРА</button></div>`:`<div class="msg ok" style="margin-top:6px">Прогоны и уклоны программы совпадают с моделью ЛИРА.</div>`}
     ${G.ang.length?`<div class="msg warn">Прогоны без угла поворота сечения (ось Z1 вертикальна, а не по нормали к скату): ${liraRange(G.ang.map(b=>b.id))}.</div>`:G.roofBars?`<div class="hint">Углы поворота всех ${G.roofBars} стержней прогонов заданы — ось Z1 идёт по нормали к скату.</div>`:""}
     ${G.miss.length?`<div class="msg warn">Нет стержней ЛИРА для ${G.miss.length} элементов программы: ${esc(G.miss.slice(0,8).map(o=>liraElName(o)).join("; "))}${G.miss.length>8?"…":""}</div>`:""}
     <div class="hint" style="margin-top:6px">Будет добавлено: <b>${L.wind.length} загружений ветра</b>${L.wind.length<L.nFull?` (сокращённый набор из ${L.nFull} по нормам — вкладка «Набор для ЛИРА»)`:" (полный набор по нормам; сократить — вкладка «Набор для ЛИРА»)"} и <b>${L.snow.length} снега</b>${nAv?`, из них аварийных — ${nAv} (в названии «АВАРИЙНЫЙ»)`:""}.
      <details><summary>Список</summary><ol class="lst">${[...L.wind,...L.snow].map(x=>`<li>${esc(x.name)}${x.av?' <span class="pill av">аварийная</span>':""}</li>`).join("")}</ol></details></div>
     <div class="row" style="margin-top:8px"><button class="b p" data-act="liraAdd" ${diffP.length||diffS.length?'title="Сначала примите геометрию из ЛИРА"':""}>${IC("download")}Скачать .txt с новыми загружениями (${L.wind.length+L.snow.length})</button></div></div>`; };
  document.addEventListener("click",async e=>{ const b=e.target.closest("[data-act=liraAdopt],[data-act=liraAdd]"); if(!b) return; e.stopImmediatePropagation(); const Lr=LIRA; if(!Lr) return;
    try{ const g=geo(Lr);
      if(b.dataset.act==="liraAdopt"){ const ch=liraAdopt(g.G); render(); toast(ch.length?"Принято из ЛИРА: "+ch.join("; "):"Геометрия уже совпадает"); return; }
      const L=liraAddList(), r=liraAddTxt(Lr,g.F,{wind:L.wind,snow:L.snow}); const base=Lr.name.replace(/\.txt$/i,"");
      await liraSave(base+"_ветер_снег.txt",r.bytes,`Добавлено загружений: ${r.stat.cases} (№ ${r.lc0+1}–${r.lcN}), нагрузок: ${r.stat.recs}. `); }
    catch(err){ console.error(err); toast("Не удалось: "+(err.message||err),true); } },true);
})();
