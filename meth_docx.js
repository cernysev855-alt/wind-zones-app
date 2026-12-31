// ===== Методология в Word (.docx): тот же документ, что вкладка «Методология», с проверкой каждого шага =====
// Библиотека docx (vendor/docx.iife.js) грузится при первом нажатии. Чертежи переводятся из SVG в PNG в браузере.
(function(){
  let LOADING=null;
  function loadDocx(){ if(window.docx) return Promise.resolve(); if(LOADING) return LOADING;
    LOADING=new Promise((ok,no)=>{ const s=document.createElement("script"); s.src="vendor/docx.iife.js"; s.onload=()=>ok(); s.onerror=()=>{ LOADING=null; no(new Error("не загрузилась библиотека Word (vendor/docx.iife.js)")); }; document.head.appendChild(s); }); return LOADING; }
  const STY=["fill","stroke","stroke-width","stroke-dasharray","stroke-opacity","fill-opacity","opacity","font-size","font-family","font-weight","font-style","text-anchor","dominant-baseline","display","visibility","stroke-linecap","stroke-linejoin","paint-order","letter-spacing"];
  // SVG (строка) → PNG: стили страницы переносятся в атрибуты, затем рисуется на холсте (×2)
  async function svgPng(svg,maxW=1000){ const box=document.createElement("div"); box.style.cssText=`position:fixed;left:-20000px;top:0;width:${maxW}px;background:#fff;color:#1f2a37`; box.className="mexp"; box.innerHTML=svg; document.body.appendChild(box);
    try{ const el=box.querySelector("svg"); if(!el) return null; const r=el.getBoundingClientRect(); let w=Math.round(r.width)||maxW, h=Math.round(r.height)||Math.round(w*0.6);
      const cl=el.cloneNode(true), A=[el,...el.querySelectorAll("*")], B=[cl,...cl.querySelectorAll("*")];
      A.forEach((a,i)=>{ const cs=getComputedStyle(a), b=B[i]; if(!b) return; let st=""; STY.forEach(p=>{ const v=cs.getPropertyValue(p); if(v) st+=p+":"+v+";"; }); if(a.tagName==="text"||a.tagName==="tspan") st+="fill:"+cs.fill+";"; b.setAttribute("style",st); b.removeAttribute("class"); });
      cl.setAttribute("xmlns","http://www.w3.org/2000/svg"); cl.setAttribute("width",w); cl.setAttribute("height",h); cl.querySelectorAll("image,foreignObject").forEach(x=>x.remove());
      const txt=new XMLSerializer().serializeToString(cl), img=new Image(); img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(txt); await img.decode();
      const k=2, cv=document.createElement("canvas"); cv.width=w*k; cv.height=h*k; const cx=cv.getContext("2d"); cx.fillStyle="#fff"; cx.fillRect(0,0,cv.width,cv.height); cx.drawImage(img,0,0,cv.width,cv.height);
      const blob=await new Promise(ok=>cv.toBlob(ok,"image/png")); return {b:new Uint8Array(await blob.arrayBuffer()),w,h}; }
    catch(err){ console.warn("SVG→PNG",err); return null; } finally{ box.remove(); } }
  async function pngFile(url){ try{ const r=await fetch(url); if(!r.ok) return null; const b=new Uint8Array(await r.arrayBuffer()); const dv=new DataView(b.buffer); if(dv.getUint32(0)!==0x89504E47) return null; return {b,w:dv.getUint32(16),h:dv.getUint32(20)}; }catch(_){ return null; } }
  function picsOf(id){ try{  const r=methodResults().find(x=>x.e.id===id), st=r.states&&r.states[0]; if(!st) return [];
      const U=METH_UTIL, out=[]; const snowSc={"s-gable":"g","s-valley":"v","s-vault":"cyl","s-step":"d","s-par":"p","s-acc":"bd"};
      const chart=(pts,xl,yl,title)=>{ const W=520,H=300,m=50, xs=pts.map(p=>p[0]), ys=pts.map(p=>p[1]), x0=0, x1=Math.max(...xs)*1.05, y0=0, y1=Math.max(...ys);
        const X=x=>m+(x-x0)/(x1-x0)*(W-m-20), Y=y=>H-m+ (y0-y)/(y1-y0)*(H-m-20);
        let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" font-family="Arial" font-size="12"><rect width="${W}" height="${H}" fill="#fff"/><text x="${W/2}" y="16" text-anchor="middle" font-weight="bold">${title}</text>`;
        for(let i=0;i<=5;i++){ const yv=y0+(y1-y0)*i/5, xv=x0+(x1-x0)*i/5; s+=`<line x1="${m}" y1="${Y(yv)}" x2="${W-20}" y2="${Y(yv)}" stroke="#ddd"/><text x="${m-6}" y="${Y(yv)+4}" text-anchor="end">${fmt(yv,0)}</text><line x1="${X(xv)}" y1="${H-m}" x2="${X(xv)}" y2="24" stroke="#eee"/><text x="${X(xv)}" y="${H-m+16}" text-anchor="middle">${fmt(xv,2)}</text>`; }
        s+=`<polyline fill="none" stroke="#2f6fed" stroke-width="2" points="${pts.map(p=>X(p[0])+","+Y(p[1])).join(" ")}"/><text x="${W/2}" y="${H-12}" text-anchor="middle">${xl}</text><text x="14" y="${H/2}" transform="rotate(-90 14 ${H/2})" text-anchor="middle">${yl}</text></svg>`; return s; };
      return U.sandboxS(st,()=>{ const K=siteConsts();
        if(/^w-(qp|terr|oro)$/.test(id)){ const pts=[]; for(let z=0;z<=50;z+=0.5) pts.push([qpAt(K,Math.max(z,0.01)),z]);
          out.push({t:"Профиль пикового скоростного давления qp(z) для площадки примера",svg:chart(pts,"qp, кПа","z, м","qp(z)")}); 
          if(id==="w-oro"){ const O=K.oro; out.push({t:"Схема холма (по рис. А.1): H = "+fmt(O.H)+" м, Lu = Ld = "+fmt(O.Lu)+" м, здание в x = "+fmt(O.x)+" м",svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 220" width="560" font-family="Arial" font-size="12"><rect width="560" height="220" fill="#fff"/><path d="M20 180 L130 180 L280 60 L430 180 L540 180" fill="#e8efe2" stroke="#333"/><rect x="306" y="62" width="30" height="24" fill="#cfe0ff" stroke="#333" transform="translate(0,18)"/><line x1="280" y1="60" x2="280" y2="180" stroke="#888" stroke-dasharray="4 3"/><text x="286" y="125">H = ${fmt(O.H)} м</text><text x="190" y="198">Lu = ${fmt(O.Lu)} м</text><text x="340" y="198">Ld = ${fmt(O.Ld)} м</text><text x="300" y="52">x = ${fmt(O.x)} м</text><path d="M30 120 H100" stroke="#2f6fed" stroke-width="2"/><text x="30" y="112" fill="#2f6fed">ветер</text></svg>`}); }
          return out; }
        if(/^w-/.test(id)&&S.blocks.length&&!S.posts.length){ const c=S.cases[0]; S.curCase=c.id; S.mode="wind"; S.cmode="zone"; S.lbl="cpe"; const g=computeCase(c);
          out.push({t:"План здания примера с зонами ветра ("+caseName(c)+"), подписи — cpe",svg:planSVG(g)});
          S.view="3d"; out.push({t:"То же в 3D",svg:view3d(g,c)});
          if(id==="w-dome"){ const D=S.dome; out.push({t:"Купол примера: d = "+fmt(D.d)+" м, f = "+fmt(D.f)+" м, h = "+fmt(D.h)+" м (рис. 7.12)",svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 220" width="520" font-family="Arial" font-size="12"><rect width="520" height="220" fill="#fff"/><path d="M110 190 V140 Q260 40 410 140 V190 Z" fill="#cfe0ff" stroke="#333"/><line x1="100" y1="190" x2="420" y2="190" stroke="#333"/><text x="260" y="208" text-anchor="middle">d = ${fmt(D.d)} м</text><text x="420" y="168">h = ${fmt(D.h)} м</text><text x="270" y="86">f = ${fmt(D.f)} м</text><path d="M20 120 H90" stroke="#2f6fed" stroke-width="2"/><text x="20" y="112" fill="#2f6fed">ветер</text><text x="150" y="128">A</text><text x="255" y="70">B</text><text x="360" y="128">C</text></svg>`}); out.splice(0,2); }
          return out; }
        if(/^s-/.test(id)){ S.mode="snow"; const A=snowAll(), k=snowSc[id]; const i=k?A.schemes.findIndex(x=>x.kind===k):0; S.snowSc=Math.max(0,i); const sc=A.schemes[S.snowSc];
          out.push({t:"План кровли примера: снег по схеме «"+sc.name+"», цвет — s, кПа",svg:snowPlanSVG()}); S.view="3d"; out.push({t:"То же в 3D",svg:view3d(null,null)}); return out; }
        if(S.posts.length){ S.posts.forEach(p=>{ if(p.kind==="canopy"){ out.push({t:p.name+" — план навеса с зонами A, B, C (табл. 7.6)",svg:canSVG(canCalc(p))}); }
            else if(!p.kind){ out.push({t:p.name+" — эпюры погонной нагрузки q по высоте, ветер по X и по Y",svg:postSVG(postCalc(p))}); }
            else { const h=objBody(p), m=h.match(/<svg[\s\S]*?<\/svg>/); const R=objCalc(p);
              if(m) out.push({t:p.name+" — схема из программы",svg:m[0]});
              else if(p.kind==="sign") out.push({t:p.name+" — щит "+fmt(R.b)+" × "+fmt(R.h)+" м, низ на "+fmt(R.zg)+" м (рис. 7.21)",svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 260" width="420" font-family="Arial" font-size="12"><rect width="420" height="260" fill="#fff"/><line x1="40" y1="230" x2="380" y2="230" stroke="#333"/><rect x="110" y="60" width="200" height="100" fill="#cfe0ff" stroke="#333"/><line x1="210" y1="160" x2="210" y2="230" stroke="#333" stroke-width="4"/><text x="210" y="52" text-anchor="middle">b = ${fmt(R.b)} м</text><text x="318" y="114">h = ${fmt(R.h)} м</text><text x="218" y="200">zg = ${fmt(R.zg)} м</text><circle cx="260" cy="110" r="4" fill="#c0392b"/><text x="268" y="100" fill="#c0392b">Fw, e = ${fmt(R.e)} м</text></svg>`});
              else if(p.kind==="sphere") out.push({t:p.name+" — сфера ⌀"+fmt(R.b)+" м, низ на "+fmt(R.zg)+" м",svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 260" width="360" font-family="Arial" font-size="12"><rect width="360" height="260" fill="#fff"/><line x1="30" y1="230" x2="330" y2="230" stroke="#333"/><circle cx="180" cy="90" r="50" fill="#cfe0ff" stroke="#333"/><line x1="180" y1="140" x2="180" y2="230" stroke="#888" stroke-dasharray="4 3"/><text x="188" y="190">zg = ${fmt(R.zg)} м</text><text x="236" y="94">b = ${fmt(R.b)} м</text><path d="M40 90 H120" stroke="#2f6fed" stroke-width="2"/><text x="40" y="82" fill="#2f6fed">ветер</text></svg>`});
              else if(p.kind==="flag") out.push({t:p.name+" — флаг "+fmt(nv(p.h))+" × "+fmt(nv(p.l))+" м, верх на "+fmt(nv(p.zt))+" м",svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 260" width="360" font-family="Arial" font-size="12"><rect width="360" height="260" fill="#fff"/><line x1="30" y1="240" x2="330" y2="240" stroke="#333"/><line x1="100" y1="20" x2="100" y2="240" stroke="#333" stroke-width="4"/><path d="M100 30 Q150 20 190 34 T270 34 V100 Q230 88 190 102 T100 96 Z" fill="#cfe0ff" stroke="#333"/><text x="180" y="122">l = ${fmt(nv(p.l))} м, h = ${fmt(nv(p.h))} м</text><text x="108" y="200">zt = ${fmt(nv(p.zt))} м</text></svg>`}); } });
          return out; }
        return out; });  }catch(err){ console.warn("рисунки "+id,err); return []; } }
  function dimsOf(id){ try{  const R=methodResults().find(x=>x.e.id===id), st=R.states&&R.states[0]; if(!st) return null;
      return METH_UTIL.sandboxS(st,()=>{ const f=(v,d=2)=>fmt(v,d), T=(x,y,t,o="")=>`<text x="${x}" y="${y}" ${o}>${t}</text>`;
        const dimH=(x1,x2,y,t,up)=>`<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#333" marker-start="url(#da)" marker-end="url(#da)"/><line x1="${x1}" y1="${y-6}" x2="${x1}" y2="${y+6}" stroke="#333"/><line x1="${x2}" y1="${y-6}" x2="${x2}" y2="${y+6}" stroke="#333"/>`+T((x1+x2)/2,up?y-6:y+15,t,'text-anchor="middle"');
        const dimV=(x,y1,y2,t,left)=>`<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="#333" marker-start="url(#da)" marker-end="url(#da)"/><line x1="${x-6}" y1="${y1}" x2="${x+6}" y2="${y1}" stroke="#333"/><line x1="${x-6}" y1="${y2}" x2="${x+6}" y2="${y2}" stroke="#333"/>`+T(left?x-6:x+6,(y1+y2)/2+4,t,left?'text-anchor="end"':"");
        const defs=`<defs><marker id="da" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 1L10 5L0 9z" fill="#333"/></marker><marker id="wa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#2f6fed"/></marker></defs>`;
        const params=[]; const P=(a,b,c)=>params.push([a,b,c||""]); const K=siteConsts(), site=S.site||{};
        // ---------- сооружения ----------
        if(S.posts&&S.posts.length&&!S.blocks.length){ S.posts.forEach(p=>{ if(p.kind==="canopy"){ P(p.name+": тип",p.ctype==="mono"?"односкатный":"двускатный","табл. 7.6 / 7.7"); P("b × d (поперёк × вдоль ветра)",f(+p.cb)+" × "+f(+p.cd)+" м","зоны A, B, C: b/10, d/10 (рис. 7.15)"); P("Высота h",f(+p.ch)+" м","ze = h"); P("Уклон α",f(+p.alpha)+"°","строка табл. 7.6"); P("Заполнение под навесом φ",f(+p.phi),"cf min между φ = 0 и 1"); }
            else if(!p.kind){ const Dm=postDims(p); P(p.name+": сечение",postSecLabel(p),p.sec==="pipe"?"п. 7.9 (круглое)":p.sec==="rect"?"п. 7.6":p.sec==="poly"?"п. 7.8":p.sec==="lat"?"п. 7.11":"п. 7.7"); P("Высота H, низ z0",f(+p.H)+" м, "+f(+p.z0||0)+" м","λ по табл. 7.16 (l < 15 / 15…50 / > 50 м); ze — верх участка");
              P("b при ветре по X / по Y",f(Dm.X.b*1000,0)+" / "+f(Dm.Y.b*1000,0)+" мм","ширина поперёк ветра; λ = l/b"); if(p.sec==="rect") P("d/b",f(Dm.X.d/Dm.X.b,2),"cf,0 по рис. 7.23"); if(p.sec==="pipe") P("k (шероховатость)",p.k+" мм","cf,0 по рис. 7.28, табл. 7.13"); if(p.sec==="lat") P("φ (заполнение)",f(+p.phiX,2),"рис. 7.33, 7.36");
              if(nv(p.n1)>0) P("n1, m, δs",f(nv(p.n1))+" Гц, "+f(nv(p.mE),0)+" кг/м, "+f(nv(p.dS??0.012),3),"прил. Е, F"); }
            else { const R=objCalc(p); if(p.kind==="fwall"){ P(p.name+": высота h, длина l",f(R.h)+" м, "+f(R.l)+" м","l/h → строка табл. 7.9"); P("φ, угол на конце",f(R.phi)+", "+(p.corner==="yes"?"есть":"нет"),"табл. 7.9"); }
              if(p.kind==="sign") P(p.name+": b × h, zg",f(R.b)+" × "+f(R.h)+" м, "+f(R.zg)+" м","ze = zg + h/2; zg ≥ h/4 → щит (п. 7.4.3)");
              if(p.kind==="sphere") P(p.name+": диаметр b, zg",f(R.b)+" м, "+f(R.zg)+" м","zg ≥ b/2 → без учёта земли (п. 7.10)");
              if(p.kind==="flag") P(p.name+": h × l, верх",f(nv(p.h))+" × "+f(nv(p.l))+" м, "+f(nv(p.zt))+" м",p.ftype==="fixed"?"закреплённый":"незакреплённый (табл. 7.15)");
              if(p.kind==="bridge"){ P(p.name+": b, d, L",f(R.b)+" м, "+f(R.d)+" м, "+f(R.L)+" м","b/dtot → рис. 8.3, табл. 8.2"); P("ze",f(R.ze)+" м","от земли до середины пролётного строения"); P("Ограждения, движение",p.prot+", "+p.traffic,"табл. 8.1, п. 8.3.1(5)"); } } });
          P("Площадка","район "+site.zone+", местность "+["0","I","II","III","IV"][+(site.terr??2)],"табл. 4.1, НП"); return {svg:null,params}; }
        const B=allBlocks(); if(!B.length) return null; const c=S.cases[0], dir=c?c.dir:"S", g=geomOf(B), along=dir==="N"||dir==="S";
        const d=along?g.y1-g.y0:g.x1-g.x0, b=along?g.x1-g.x0:g.y1-g.y0, mid=along?(g.x0+g.x1)/2:(g.y0+g.y1)/2;
        const pt=u=>{ const s=dir==="S"?g.y1-u:dir==="N"?g.y0+u:dir==="W"?g.x0+u:g.x1-u; return along?[mid,s]:[s,mid]; };
        const zAt=(x,y)=>{ let z=null; for(const k of B) if(x>=k.x-1e-6&&x<=k.x+k.Lx+1e-6&&y>=k.y-1e-6&&y<=k.y+k.Ly+1e-6) z=Math.max(z??-1,roofTopAt(k,x,y)); return z; };
        const N=240, prof=[]; for(let i=0;i<=N;i++){ const u=d*i/N, [x,y]=pt(u); prof.push([u,zAt(x,y)]); }
        const hmax=Math.max(...prof.map(p=>p[1]??0)), hpar=Math.max(0,...B.filter(k=>k.roof==="flat"&&k.eave==="parapet").map(k=>+k.hp||0));
        // разрез
        const SW=580, SH=330, sc=Math.min(400/d,210/(hmax+hpar)), ox=110, gy=SH-50, X=u=>ox+u*sc, Z=z=>gy-z*sc;
        let sec=`<rect width="${SW}" height="${SH}" fill="#fff"/><text x="10" y="18" font-weight="bold">${/^s-/.test(id)?"Разрез":"Разрез вдоль ветра"}</text><line x1="${ox-40}" y1="${gy}" x2="${X(d)+40}" y2="${gy}" stroke="#333" stroke-width="1.5"/>`;
        const poly=prof.filter(p=>p[1]!=null).map(p=>`${X(p[0])},${Z(p[1])}`); sec+=`<polygon points="${X(0)},${gy} ${poly.join(" ")} ${X(d)},${gy}" fill="#dce8fb" stroke="#1f2a37" stroke-width="1.5"/>`;
        B.filter(k=>k.roof==="flat"&&k.eave==="parapet"&&+k.hp>0).forEach(k=>{ sec+=`<rect x="${X(0)-2}" y="${Z(k.h+(+k.hp))}" width="4" height="${(+k.hp)*sc}" fill="#1f2a37"/><rect x="${X(d)-2}" y="${Z(k.h+(+k.hp))}" width="4" height="${(+k.hp)*sc}" fill="#1f2a37"/>`; sec+=T(X(d)+8,Z(k.h+(+k.hp)/2)+4,"hp = "+f(+k.hp)); });
        if(!/^s-/.test(id)){ const wy=Z(prof[0][1]*0.88); sec+=`<path d="M${ox-80} ${wy} H${ox-24}" stroke="#2f6fed" stroke-width="2.5" marker-end="url(#wa)"/>`+T(ox-80,wy-6,"ветер",'fill="#2f6fed"'); }
        sec+=dimH(X(0),X(d),gy+22,"d = "+f(d)+" м");
        const hw=prof[0][1]; sec+=dimV(ox-14,gy,Z(hw),"h = "+f(hw)+" м",true).replace(/<text x="[^"]+" y="([^"]+)" text-anchor="end">/,(m,y)=>`<text x="${ox-20}" y="${Math.min(+y,gy-8)+ (hw*sc<60?0:14)}" text-anchor="end">`);
        if(hmax-hw>0.01){ const im=prof.reduce((a,p,i)=>p[1]>prof[a][1]?i:a,0); sec+=`<line x1="${X(prof[im][0])}" y1="${gy}" x2="${X(prof[im][0])}" y2="${Z(hmax)}" stroke="#999" stroke-dasharray="4 3"/>`+T(X(prof[im][0])+4,Z(hmax)-6,"верх "+f(hmax)+" м"); }
        const he=prof[N][1]; if(Math.abs(he-hw)>0.01) sec+=dimV(X(d)+14,gy,Z(he),f(he)+" м");
        B.filter(k=>k.roof!=="flat"&&!/^vault/.test(k.roof)&&Math.abs(+k.alpha)>0).forEach((k,i)=>{ sec+=T(SW-150,40+i*16,`${k.name}: α = ${f(+k.alpha,1)}°`); });
        B.filter(k=>/^vault/.test(k.roof)).forEach(k=>{ const V=vaultGeo(k); sec+=T(SW-170,40,`свод: пролёт ${f(V.s)} м, f = ${f(V.f)} м`); });
        // план
        const PW=540, PH=330, ps=Math.min(340/(g.x1-g.x0),200/(g.y1-g.y0)), px=x=>60+(x-g.x0)*ps, py=y=>50+(y-g.y0)*ps;
        let pl=`<rect width="${PW}" height="${PH}" fill="#fff"/><text x="10" y="18" font-weight="bold">План</text>`;
        B.forEach(k=>{ pl+=`<rect x="${px(k.x)}" y="${py(k.y)}" width="${k.Lx*ps}" height="${k.Ly*ps}" fill="#eef3fb" stroke="#1f2a37" stroke-width="1.5"/>`+T(px(k.x+k.Lx/2),py(k.y+k.Ly/2)+4,`${k.name}, h = ${f(k.h)} м`,'text-anchor="middle" font-size="14"');
          if(k.roof==="gableX") pl+=`<line x1="${px(k.x)}" y1="${py(k.y+k.Ly/2)}" x2="${px(k.x+k.Lx)}" y2="${py(k.y+k.Ly/2)}" stroke="#c0392b" stroke-dasharray="6 4"/>`;
          if(k.roof==="gableY") pl+=`<line x1="${px(k.x+k.Lx/2)}" y1="${py(k.y)}" x2="${px(k.x+k.Lx/2)}" y2="${py(k.y+k.Ly)}" stroke="#c0392b" stroke-dasharray="6 4"/>`;
          if(k.roof==="hip"){ const m=Math.min(k.Lx,k.Ly)/2; pl+=`<path d="M${px(k.x)} ${py(k.y)} L${px(k.x+m)} ${py(k.y+m)} L${px(k.x+k.Lx-m)} ${py(k.y+k.Ly-m)} L${px(k.x+k.Lx)} ${py(k.y+k.Ly)} M${px(k.x+k.Lx)} ${py(k.y)} L${px(k.x+k.Lx-m)} ${py(k.y+m)} M${px(k.x)} ${py(k.y+k.Ly)} L${px(k.x+m)} ${py(k.y+k.Ly-m)} M${px(k.x+m)} ${py(k.y+m)} L${px(k.x+m)} ${py(k.y+k.Ly-m)}" stroke="#c0392b" fill="none" stroke-dasharray="6 4"/>`; }
          if(k.roof==="mono") pl+=T(px(k.x+k.Lx/2),k.hi==="S"?py(k.y+k.Ly)-6:py(k.y)+14,"высокая сторона",'text-anchor="middle" font-size="14" fill="#c0392b"');
          obsList(k).forEach(o=>{ pl+=`<rect x="${px(o.x0)}" y="${py(o.y0)}" width="${(o.x1-o.x0)*ps}" height="${(o.y1-o.y0)*ps}" fill="#ccc" stroke="#333"/>`; }); });
        pl+=dimH(px(g.x0),px(g.x1),36,(along?"b = ":"d = ")+f(g.x1-g.x0)+" м",true)+dimV(px(g.x1)+16,py(g.y0),py(g.y1),(along?"d = ":"b = ")+f(g.y1-g.y0)+" м");
        const wa={S:[px((g.x0+g.x1)/2),py(g.y1)+48,px((g.x0+g.x1)/2),py(g.y1)+8],N:[px((g.x0+g.x1)/2),py(g.y0)-40,px((g.x0+g.x1)/2),py(g.y0)-6],W:[px(g.x0)-50,py((g.y0+g.y1)/2),px(g.x0)-8,py((g.y0+g.y1)/2)],E:[px(g.x1)+60,py((g.y0+g.y1)/2),px(g.x1)+20,py((g.y0+g.y1)/2)]}[dir];
        if(!/^s-/.test(id)) pl+=`<line x1="${wa[0]}" y1="${wa[1]}" x2="${wa[2]}" y2="${wa[3]}" stroke="#2f6fed" stroke-width="2.5" marker-end="url(#wa)"/>`+T(wa[0]+6,wa[1]-2,"ветер",'fill="#2f6fed"');
        const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PW+SW} ${Math.max(PH,SH)}" width="${PW+SW}" font-family="Arial" font-size="16" fill="#1f2a37">${defs}<g>${pl}</g><g transform="translate(${PW},0)">${sec}</g></svg>`;
        // параметры
        const hT=Math.max(...B.map(k=>k.ridge)), hE=Math.max(...B.map(k=>k.h)), main=B[0];
        if(/^s-/.test(id)){ const sn=snowSt(); P("Снеговой район, sk","III, "+f(snowSk50())+" кПа","карта 4 НП"); P("Ce, Ct",f(+sn.Ce||1)+"; "+f(+sn.Ct||1),"табл. 5.1, НП.2.7.5");
          B.forEach(k=>P(k.name+": кровля",ROOF_RU[k.roof]+(k.roof!=="flat"&&!/^vault/.test(k.roof)?", α = "+f(+k.alpha,1)+"°":""),k.roof==="flat"||Math.abs(+k.alpha)<=30?"μ1 = 0,8 (табл. 5.2: α ≤ 30°)":Math.abs(+k.alpha)<60?"μ1 = 0,8(60 − α)/30 (30° < α < 60°)":"μ1 = 0 (α ≥ 60°)"));
          B.forEach(k=>P(k.name+": размеры, высота",f(k.Lx)+" × "+f(k.Ly)+" м, h = "+f(k.h)+" м",""));
          if(B.length>1){ const st=snowSteps(B)[0]; if(st) P("Перепад высот h, b1, b2",f(st.h)+" м; "+f(st.b1)+" м; "+f(st.b2)+" м","п. 5.3.6: ls = 2h, μw = (b1 + b2)/2h"); const v=snowValleys(B)[0]; if(v) P("Ендова: α1, α2, ᾱ",f(v.aP)+"°, "+f(v.aQ)+"°, "+f(v.am)+"°","μ2 по табл. 5.2 (п. 5.3.4)"); }
          B.forEach(k=>{ if(k.roof==="flat"&&k.eave==="parapet") P(k.name+": парапет hp",f(+k.hp)+" м","п. 6.2: μ2 = γh/sk"); if(obsList(k).length) P(k.name+": надстройка",obsList(k).map(o=>f(o.x1-o.x0)+" × "+f(o.y1-o.y0)+" м, h = "+f(o.h)+" м").join("; "),"п. 6.2, прил. В.4"); const V=vaultGeo(k); if(V) P(k.name+": свод b, h",f(V.s)+" м, "+f(V.f)+" м","μ3 = 0,2 + 10h/b (п. 5.3.5)"); });
          return {svg,params}; }
        P("Ветер","на ось "+wallLabel(B,dir)+" "+SIDE_ARROW[dir],"определяет b и d");
        P("b — поперёк ветра",f(b)+" м",""); P("d — вдоль ветра",f(d)+" м","");
        P("h — высота стен (карниз)",f(hE)+" м",S.hMode==="eave"?"ze стен — по карнизу":"");
        if(hT-hE>0.01) P("Верх кровли (конёк)",f(hT)+" м","ze кровли — по верху (рис. 7.7–7.9)");
        const hW=S.hMode==="eave"?hE:hT; P("h/d",f(hW/d,3),"строка табл. 7.1 (линейно между 0,25; 1; 5); k по п. 7.2.2(3): h/d ≤ 1 → 0,85");
        P("Случай рис. 7.4",hW<=b?"h ≤ b":hW<=2*b?"b < h ≤ 2b":"h > 2b",hW<=b?"одна полоса, ze = h":hW<=2*b?"две полосы: ze = b и h":"полосы: низ b, промежуточные, верх b");
        const e=Math.min(b,2*hW); P("e = min(b; 2h)",f(e)+" м",e<d?"e < d → на боковых стенах зоны A, B, C":"e ≥ d → на боковых стенах зоны A, B");
        B.forEach(k=>{ const rt={flat:k.eave==="parapet"?"табл. 7.2, «с парапетом», hp/h = "+f((+k.hp)/k.h,3):"табл. 7.2, острый карниз",mono:"табл. 7.3a/7.3b",gableX:"табл. 7.4a/7.4b",gableY:"табл. 7.4a/7.4b",hip:"табл. 7.5",vaultX:"рис. 7.11",vaultY:"рис. 7.11"}[k.roof]||"";
          P(k.name+": кровля",ROOF_RU[k.roof]+(k.roof!=="flat"&&!/^vault/.test(k.roof)?", α = "+f(+k.alpha,1)+"°":""),rt+(B.length>1&&/gable|mono/.test(k.roof)?"; несколько пролётов — рис. 7.10":"")); });
        P("Площадка","район "+site.zone+" (vb,0 = "+f(K.vb0,0)+" м/с), местность "+["0","I","II","III","IV"][+(site.terr??2)],"НП, табл. 4.1"+(K.oro?"; орография — прил. А.3":""));
        P("cpi",site.cpi==="undef"?"+0,2 и −0,3":"по п. 7.2.9 ("+site.cpi+")","п. 7.2.9"); P("cs·cd",site.cscd==="calc"?"по прил. В":"1","п. 6.2");
        return {svg,params}; });  }catch(err){ console.warn("схема "+id,err); return null; } }
  window.__WDOC={loadDocx,svgPng};
  window.methDocx=async function(prog){ const say=t=>{ try{ prog&&prog(t); }catch(_){ } };
    say("Загружаю библиотеку Word…"); await loadDocx();
    const {Document,Packer,Paragraph,TextRun,Table,TableRow,TableCell,WidthType,ShadingType,AlignmentType,HeadingLevel,ImageRun,PageBreak,Footer,Header,PageNumber,TableOfContents,BorderStyle,LevelFormat}=window.docx;
    const TODAY=new Date().toLocaleDateString("ru-RU");
    const D=methodResults().map(r=>({id:r.e.id,g:r.e.g,t:r.e.t,refs:r.e.refs,n:r.n,ok:r.ok,bad:r.bad,items:JSON.parse(JSON.stringify(r.items))}));
    const DIMS={}, PICS={}, FIGS_IMG={}; let k=0;
    for(const x of D){ k++; say(`Готовлю чертежи: пример ${k} из ${D.length}`); await new Promise(r=>setTimeout(r,0));
      for(const it of x.items){ if(it.k==="svg") it.png=await svgPng(it.s,520); if(it.k==="fig"&&!(it.f in FIGS_IMG)) FIGS_IMG[it.f]=await pngFile("norms/"+it.f); }
      const dm=dimsOf(x.id); if(dm) DIMS[x.id]={f:dm.svg?await svgPng(dm.svg,1120):null,params:dm.params};
      const ps=picsOf(x.id)||[]; PICS[x.id]=[]; for(const p of ps){ if(!p.svg) continue; const f=await svgPng(p.svg,1000); if(f) PICS[x.id].push({f,t:p.t}); } }
    say("Собираю документ…");
    const clean=s=>String(s??"").replace(/<[^>]+>/g,"").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&amp;/g,"&");
const W=10206; // ширина текста, DXA (A4, поля 1,5 см)
const F="Arial";
const run=(t,o={})=>new TextRun({text:clean(t),font:F,...o});
const P=(t,o={})=>new Paragraph({spacing:{after:80,line:276},...o,children:Array.isArray(t)?t:[run(t,o.run||{})]});
const bd={style:BorderStyle.SINGLE,size:4,color:"B7BEC8"}, borders={top:bd,bottom:bd,left:bd,right:bd};
const cell=(children,w,o={})=>new TableCell({borders,width:{size:w,type:WidthType.DXA},margins:{top:50,bottom:50,left:80,right:80},shading:o.fill?{type:ShadingType.CLEAR,color:"auto",fill:o.fill}:undefined,children:children.map(c=>typeof c==="string"?new Paragraph({spacing:{after:0},alignment:o.align,children:[run(c,{size:o.size||18,bold:o.bold,color:o.color})]}):c)});
function table(head,rows,widths,opt={}){ const sz=opt.size||18;
  return new Table({width:{size:W,type:WidthType.DXA},columnWidths:widths,rows:[new TableRow({tableHeader:true,children:head.map((h,i)=>cell([h],widths[i],{fill:"E8EDF3",bold:true,size:sz,align:i&&opt.numR?AlignmentType.RIGHT:undefined}))}),
    ...rows.map(r=>new TableRow({cantSplit:true,children:r.map((c,i)=>cell(Array.isArray(c)?c:[clean(c)],widths[i],{size:sz,align:i&&opt.numR?AlignmentType.RIGHT:undefined}))}))]}); }
function image(o,maxW=560,maxH=640){ if(!o) return null; const {b,w,h}=o; const k=Math.min(maxW/w,maxH/h,1); return new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:60,after:40},keepNext:true,children:[new ImageRun({type:"png",data:b,transformation:{width:Math.round(w*k),height:Math.round(h*k)}})]}); }
const multi=(lines,o={})=>lines.filter(x=>x!=="").map((t,j)=>new Paragraph({spacing:{after:j<lines.length-1?40:0},children:[run(t,{size:o.size||17,bold:o.bold&&j===0,italics:o.it&&j>0,color:o.it&&j>0?"555555":undefined})]}));

// ---- связи шагов: откуда берутся числа подстановки и куда идёт результат
const NUMRE=/−?-?\d+(?:,\d+)?/g;
function deps(steps){ const from=new Map(), to=new Map(), add=(m,k,v)=>{ const a=m.get(k)||[]; if(!a.includes(v)) a.push(v); m.set(k,a); };
  const match=(t,v)=>{ const u=t.replace(/[−-]/,""); const dg=u.replace(",","").replace(/^0+/,"").length; if(dg<3&&!(u.includes(",")&&u.split(",")[1].length>=2)) return false;
    const dec=u.includes(",")?u.split(",")[1].length:0, x=parseFloat(u.replace(",",".")); return Math.abs(x-Math.abs(v))<=0.5*Math.pow(10,-dec)*1.001+1e-12; };
  steps.forEach((b,j)=>{ const nums=(clean(b.s||"")+" "+clean(b.f||"")).match(NUMRE)||[];
    nums.forEach(t=>{ for(let i=0;i<j;i++){ const a=steps[i]; if(a.vn==null||!isFinite(a.vn)||Math.abs(a.vn)<1e-9) continue; if(match(t,a.vn)){ add(from,b.n,a.n); add(to,a.n,b.n); break; } } }); });
  return {from,to}; }
const rng=a=>{ const v=[...new Set(a)].sort((x,y)=>x-y), out=[]; for(let i=0;i<v.length;i++){ let j=i; while(j+1<v.length&&v[j+1]===v[j]+1) j++; out.push(j>i+1?`${v[i]}–${v[j]}`:j===i+1?`${v[i]}, ${v[j]}`:`${v[i]}`); i=j; } return out.join(", "); };
const SW=[480,2650,3950,1500,1626];
function stepRow(s,DP,nm){ const fr=DP.from.get(s.n)||[], tt=DP.to.get(s.n)||[];
  const fromTxt=fr.length?"← из шагов "+fr.sort((a,b)=>a-b).map(n=>`${n} (${nm.get(n)})`).join("; "):(s.s?"← числа подстановки — из исходных данных и таблиц/рисунков норм (см. выше)":""), toTxt=tt.length?"→ используется в шагах "+rng(tt):"";
  const chk=s.chk==="ok"?run("  ✓",{color:"1B7F3B",bold:true,size:18}):s.chk==="bad"?run("  ✗",{color:"C0392B",bold:true,size:18}):null;
  return new TableRow({cantSplit:true,children:[
    cell([String(s.n)],SW[0]),
    cell([new Paragraph({spacing:{after:30},children:[run(clean(s.t),{size:17,bold:true})]}),...(s.r?[new Paragraph({spacing:{after:0},children:[run("Норма: ",{size:15,color:"777777"}),run(clean(s.r),{size:16,italics:true,color:"444444"})]})]:[])],SW[1]),
    cell([...(s.f?[new Paragraph({spacing:{after:30},children:[run("Формула: ",{size:16,color:"777777"}),run(clean(s.f),{size:17})]})]:[]),...(s.s?[new Paragraph({spacing:{after:30},children:[run("Подстановка: ",{size:16,color:"777777"}),run(clean(s.s),{size:17,color:"333333"})]})]:[]),...(fromTxt?[new Paragraph({spacing:{after:20},children:[run(fromTxt,{size:15,color:"2F6FED"})]})]:[]),...(toTxt?[new Paragraph({spacing:{after:0},children:[run(toTxt,{size:15,color:"1B7F3B"})]})]:[])],SW[2]),
    cell([new Paragraph({alignment:AlignmentType.RIGHT,spacing:{after:0},children:[run(clean(s.v),{bold:true,size:18}),run(s.u?" "+clean(s.u):"",{size:16,color:"555555"})]})],SW[3]),
    cell([new Paragraph({alignment:AlignmentType.RIGHT,spacing:{after:0},children:[run(clean(s.pv)||"—",{size:18}),...(chk?[chk]:[])]})],SW[4])]}); }
const stepHead=()=>new TableRow({tableHeader:true,children:["№","Величина, пункт норм","Формула и подстановка чисел","Результат","Программа"].map((h,i)=>cell([h],SW[i],{fill:"E8EDF3",bold:true,size:17,align:i>=3?AlignmentType.RIGHT:undefined}))});


function outOf(id){
  const Q=["qp(z) считается для каждой опорной высоты ze и подставляется во все зоны стен и кровли, в нагрузки на элементы и сооружения.","Excel: лист «Исходные» (vb,0, cprob, cdir, cseason, z0, zmin, kr, qb — ячейки с формулами), лист «qp» (по строке на каждую высоту: cr, vm, Iv, qp — формулами).","Экран: раздел «Площадка» и карточка зоны (qp, ze)."];
  const Z=["cpe и w каждой зоны: экран — план, 3D, развёртка стен, карточка зоны; вкладка «Нагрузки».","Excel: лист «cpe» (интерполяция таблиц формулами), лист «Зоны» (w = cs·cd·qp·cpe·k − qp(zi)·cpi по 8 столбцам: 4 сочетания знаков × cpi±), лист «Комбинации».","Нагрузки на элементы: листы «Колонны» и «Прогоны» (q = w·B, для A < 10 м² — cpe по рис. 7.2).","DXF ветра для ЛИРА-САПР: каждая комбинация — отдельный лист со схемой зон и нагрузками q на колонны и прогоны."];
  const P=["Экран: режим «Сооружения» — карточка элемента с таблицами и эпюрой.","Excel: листы «Стойки» (по участкам высоты + блок прил. Е), «Навесы», «Сооружения» (стены, щиты, сферы, флаги, мосты) — формулами, qp берётся с листа «qp».","DXF сооружений: эпюры q на стойки, зоны навесов и стен, силы на щиты, сферы, флаги и мосты."];
  const SN=["Экран: режим «Снег» — план кровли с заливкой s по схеме, разрез, 3D, карточка точки; вкладка «Нагрузки» (q на прогоны по всем схемам).","Excel: лист «Снег» (sk, Ce, Ct, μ, s по схемам и q на прогоны — формулами).","DXF снега для ЛИРА-САПР: на каждую схему — план кровли с s по участкам и q на прогонах."];
  if(/^w-(qp|terr|oro)$/.test(id)) return Q;
  if(id==="w-cscd") return ["cs·cd умножает внешнее давление всех зон и нагрузки на сооружения (кроме мостов).","Excel: лист «cs_cd» — расчёт по прил. В формулами для двух направлений, принимается большее; на листе «Исходные» — ячейка cscd.",...Z.slice(1,2)];
  if(id==="w-fric") return ["Экран: шаг «Ветер» → блок «Трение (п. 7.5)».","Excel: лист «Трение» (e, Afr, cfr, qp, Ffr — формулами), лист «Описание» — строка о трении.","В схемы зон и DXF не входит: сила прикладывается к каркасу (связям) отдельно."];
  if(id==="w-layer") return ["Экран: шаг «Ветер» → «Многослойные ограждения» — таблица нагрузок на слои по зонам.","Excel: лист «Слои». Элементы каркаса и DXF считаются на полную разность cpe − cpi."];
  if(id==="w-dome") return ["Экран: шаг «Ветер» → «Купол» — cpe зон A, B, C. В DXF и элементы не входит (круглых планов в модели нет)."];
  if(id==="w-cpi") return ["cpi входит во все зоны: w = … − qp(zi)·cpi; для неизвестных проёмов каждая комбинация строится дважды (cpi+ и cpi−).","Excel: лист «Исходные» (cpi_p, cpi_n), лист «Зоны» — столбцы по cpi±."];
  if(/^w-/.test(id)&&["w-can","w-fwall","w-rect","w-ibeam","w-pipe","w-poly","w-lat","w-sph","w-bridge","w-vortex"].includes(id)) return P;
  if(/^w-/.test(id)) return Z;
  if(id==="s-over") return ["Экран: режим «Снег» → «Снег, свисающий с края кровли» — se по каждому корпусу и краю.","Нагрузка на карниз задаётся отдельно (в DXF снега не входит)."];
  if(id==="s-guard") return ["Экран: режим «Снег» → «Снегозадержатели» — Fs на 1 м по каждому скату.","В DXF снега не входит — нагрузка на снегозадержатели и их крепление."];
  return SN; }
const body=[];
// ---- титул
body.push(P([run("Ветровые и снеговые нагрузки",{size:22,color:"555555"})],{spacing:{before:2400,after:120}}));
body.push(new Paragraph({heading:HeadingLevel.TITLE,children:[run("Методология расчёта: примеры по пунктам норм с проверкой программы")]}));
body.push(P("Программа «Зоны ветрового давления». СП РК EN 1991-1-4:2005/2011 «Ветровые воздействия», СП РК EN 1991-1-3:2003/2011 «Снеговые нагрузки» и Национальные приложения к ним.",{run:{size:22}}));
const tot=D.reduce((a,x)=>a+x.n,0), ok=D.reduce((a,x)=>a+x.ok,0), bad=D.reduce((a,x)=>a+x.bad,0);
body.push(P(`Примеров: ${D.length}. Шагов расчёта: ${tot}. Сверено с программой: ${ok}. Расхождений: ${bad}.`,{run:{size:22,bold:true},spacing:{before:240,after:120}}));
body.push(P("Документ сформирован "+TODAY+" из вкладки «Методология» программы: все числа ниже посчитаны программой при формировании документа.",{run:{size:20,color:"555555"}}));
body.push(new Paragraph({children:[new PageBreak()]}));
// ---- общие положения
body.push(new Paragraph({heading:HeadingLevel.HEADING_1,children:[run("Общие положения")]}));
[
 "Назначение. Документ нужен для ручной проверки: для каждого пункта норм, который применяет программа, приведён простой пример — исходные данные, расчёт по шагам с формулами и подстановкой чисел, пункт, таблица или рисунок норм, комментарий.",
 "Как сделана проверка. Каждый шаг посчитан отдельно — своими формулами, а не функциями программы, — и сравнён с тем, что выдаёт программа для того же примера. В столбце «Программа» — значение программы; знак ✓ — совпадение (расхождение не больше 0,01 % значения, но не меньше 0,0001), ✗ — расхождение. Пустой столбец «Программа» — промежуточная величина, которую программа отдельно не выводит.",
 "Табличные значения берутся из базы норм программы (папка norms/); под таблицами и рисунками приведены их изображения из PDF норм — числа можно сверить с оригиналом. Для рисунков-графиков (рис. 5.x, 7.11, 7.12, 7.28, 7.33, 7.36, 8.3, табл. Е.8) указаны точки оцифровки, между которыми идёт интерполяция: проверяйте эти точки по рисунку.",
 "Числа в тексте округлены для показа; сверка выполнена по полным значениям. Все нагрузки — нормативные (характеристические). Знак давления: «+» — к поверхности, «−» — от поверхности (отсос).",
 "Общие исходные данные, если в примере не сказано иное: ветровой район III (vb,0 = 30 м/с), тип местности II (z0 = 0,05 м, zmin = 2 м), орография не учитывается (c0 = 1), cdir = cseason = 1, ρ = 1,25 кг/м³, kI = 1 (НП), cs·cd = 1; cpi = +0,2 и −0,3 (проёмы не известны); снеговой район III (sk = 1,5 кПа), Ce = 1,0, Ct = 1,0. Границы зон округляются в большую сторону с шагом 0,5 м; коэффициент k по п. 7.2.2(3) — только для стен D и E (НП).",
 "Обозначения пунктов: «п.», «ф.», «табл.», «рис.» — СП РК EN 1991-1-4 (разделы «Ветер») и СП РК EN 1991-1-3 (раздел «Снег»); «НП.х.х» — пункты Национальных приложений; «прил.» — приложения норм."
].forEach(t=>body.push(P(t,{run:{size:21}})));

body.push(new Paragraph({heading:HeadingLevel.HEADING_2,children:[run("Как читать таблицу расчёта")]}));
["Столбец «Величина, пункт норм» — что считается и по какому пункту, формуле, таблице или рисунку норм (строка «Норма»).","Столбец «Формула и подстановка чисел»: «Формула» — формула из норм в обозначениях норм; «Подстановка» — те же действия с числами этого примера.","Синяя строка «← из шагов …» — номера предыдущих шагов, чьи результаты подставлены в этот шаг (найдены по совпадению чисел подстановки с результатами). Зелёная строка «→ используется в шагах …» — куда идёт результат дальше. Числа без ссылки на шаг — исходные данные (таблица «Исходные данные») или значения из таблиц и рисунков норм.","«Результат» — значение, посчитанное в документе; «Программа» — то же значение, выданное программой; ✓ — совпало.","В конце примера — «Куда идёт результат в программе»: где его видно на экране, на каком листе Excel и в каком DXF.","«Схема и параметры» — план и разрез здания примера с размерами (b — поперёк ветра, d — вдоль ветра, h — высота стен, верх кровли, уклон α, парапет hp) и таблица параметров, от которых зависит выбор методики: случай рис. 7.4, строка табл. 7.1 по h/d, e и состав зон, таблица для типа кровли, μ1 по уклону. «Чертежи программы» — чертежи, построенные самой программой для здания или сооружения этого примера: план с зонами и значениями cpe, 3D-вид, план кровли со снегом (цвет — s), эпюры q по высоте стоек. Стрелки — направление ветра. Подписи осей и размеры — как в программе."].forEach(t=>body.push(new Paragraph({numbering:{reference:"bul",level:0},spacing:{after:50},children:[run(t,{size:20})]})));
body.push(new Paragraph({heading:HeadingLevel.HEADING_2,children:[run("Порядок расчёта ветра в программе")]}));
["1. Площадка → базовая скорость vb = cprob·cdir·cseason·vb,0 (п. 4.2, НП.2.2).","2. Тип местности → z0, zmin (табл. 4.1) → kr (ф. 4.5); орография → c0(z) (прил. А.3).","3. Для каждой опорной высоты ze: cr(z) → vm(z) → Iv(z) → qp(z) (ф. 4.3–4.8).","4. Здание и направление ветра → b, d, h, e → зоны стен (рис. 7.4, 7.5) и кровли (рис. 7.6–7.12) с границами, округлёнными вверх до 0,5 м.","5. Для каждой зоны: cpe,10 и cpe,1 по таблицам 7.1–7.5 и рисункам 7.10–7.12 (интерполяция), k по п. 7.2.2(3) для стен.","6. cpi (п. 7.2.9) и cs·cd (разд. 6, прил. В).","7. w = cs·cd·qp(ze)·cpe·k − qp(zi)·cpi для каждой зоны и каждого из 8 сочетаний (4 варианта знаков кровли × cpi±) → комбинации.","8. Элементы (колонны, прогоны, ригели): грузовая площадь A и ширина B → cpe(A) по рис. 7.2 при A < 10 м² → q = w·B (худшая зона полосы).","9. Вывод: экран, Excel (все шаги формулами), DXF для ЛИРА-САПР, сверка с моделью ЛИРА."].forEach(t=>body.push(P(t,{run:{size:20},spacing:{after:40}})));
body.push(new Paragraph({heading:HeadingLevel.HEADING_2,children:[run("Порядок расчёта снега в программе")]}));
["1. Район → sk (карта 4 НП); при другом периоде — sn по прил. D. Ce (табл. 5.1), Ct (НП.2.7.5).","2. Формы кровли → схемы: равномерный снег (μ1, табл. 5.2), 50 % на скате (рис. 5.3), ендовы (μ2, рис. 5.4), своды (μ3, рис. 5.6), мешки у перепадов (μs + μw, рис. 5.7), у парапетов и надстроек (рис. 6.1).","3. s = μ·Ce·Ct·sk в каждой точке кровли; особые: s = μ·sk (прил. В) и s = μ·Ce·Ct·sAd (карта 5).","4. Прогоны: s усредняется по грузовой полосе, q = s·b (в плане). Свес (п. 6.3) и снегозадержатели (п. 6.4) — отдельные нагрузки.","5. Вывод: экран, Excel (лист «Снег»), DXF снега для ЛИРА-САПР."].forEach(t=>body.push(P(t,{run:{size:20},spacing:{after:40}})));
body.push(new Paragraph({heading:HeadingLevel.HEADING_2,children:[run("Обозначения")]}));
body.push(table(["Обозначение","Что это","Где в нормах"],[
 ["vb,0 / vb","основная базовая / базовая скорость ветра, м/с","п. 4.2, ф. (4.1), НП.2.2.1"],["cdir, cseason, cprob","коэффициенты направления, сезона, вероятности","п. 4.2(2)Р, прим. 2–5, ф. (4.2); НП.2.2.2.3 (cdir), НП.2.2.2.4 (cseason), НП.2.2.2.5 (K, n для cprob)"],
 ["z0, zmin, z0,II","параметр шероховатости, минимальная высота; z0 для типа II = 0,05 м","табл. 4.1, п. 4.3.2"],["kr","коэффициент местности","ф. (4.5)"],["cr(z)","коэффициент шероховатости","ф. (4.4)"],["c0(z)","орографический коэффициент","п. 4.3.3, прил. А.3"],
 ["vm(z)","средняя скорость ветра","ф. (4.3)"],["Iv(z), kI","интенсивность турбулентности, коэффициент турбулентности (kI = 1)","ф. (4.7), НП"],["ρ","плотность воздуха 1,25 кг/м³","п. 4.5, НП"],["qp(z), qb","пиковое и базовое скоростное давление, кПа","ф. (4.8), (4.10)"],
 ["ze, zi","опорная высота для внешнего и внутреннего давления","рис. 7.4, 7.6, п. 7.2.9(7)"],["b, d, h","размер поперёк ветра, вдоль ветра, высота","п. 7.2.2, рис. 7.4"],["e","параметр размера зон: min(b; 2h)","рис. 7.5–7.9"],
 ["cpe,10, cpe,1","коэффициенты внешнего давления для площади 10 м² и 1 м²","п. 7.2.1, рис. 7.2"],["cpi","коэффициент внутреннего давления","п. 7.2.9, рис. 7.13"],["μ (ветер)","проёмность: Σ проёмов с cpe ≤ 0 / Σ всех проёмов","ф. (7.3)"],
 ["k","коэффициент корреляции для стен D и E","п. 7.2.2(3), НП"],["cs·cd","конструктивный коэффициент","разд. 6, прил. В"],["w","давление ветра на поверхность, кПа","ф. (5.1), (5.2)"],["A, B","грузовая площадь, грузовая ширина элемента","п. 7.2.1"],
 ["q","погонная нагрузка на элемент, кН/м",""],["cf, cf,0","коэффициент силы, то же без учёта гибкости","п. 7.6–7.12"],["ψr, ψλ, κ","понижающие коэффициенты: скругление углов, гибкость, ряд цилиндров","рис. 7.24, 7.36, табл. 7.14"],
 ["λ, φ","эффективная гибкость, коэффициент заполнения","табл. 7.16, ф. (7.28)"],["Re, ν","число Рейнольдса, кинематическая вязкость 15·10⁻⁶ м²/с","ф. (7.15)"],["k (шероховатость)","эквивалентная шероховатость поверхности, мм","табл. 7.13"],
 ["cp,net","результирующий коэффициент давления (навесы, стены)","табл. 7.6–7.9"],["cfr, Afr","коэффициент трения, площадь трения","п. 7.5, табл. 7.10"],["St, Sc, vcrit","число Струхаля, число Скрутона, критическая скорость","прил. Е, ф. (Е.2), (Е.4)"],
 ["n1, δs, me","собственная частота, декремент, эквивалентная масса","прил. F"],["sk, sAd, sn","нагрузка на грунт: характеристическая, чрезвычайная, для периода n лет","НП (карты 4, 5), прил. D"],["Ce, Ct","коэффициенты окружающей среды и температурный","табл. 5.1, НП.2.7.5"],
 ["μ1, μ2, μ3, μs, μw","коэффициенты формы снеговой нагрузки","табл. 5.2, рис. 5.3–5.7, 6.1, прил. В"],["ls","длина снегового мешка","ф. (5.9), (6.2), прил. В"],["γ","удельный вес снега, кН/м³","п. 5.3.6, 6.2, 6.3"],["s, se, Fs","нагрузка на кровлю, от свеса, на снегозадержатели","ф. (5.1), (6.4), (6.5)"]
],[2200,5200,2806],{size:17}));
body.push(new Paragraph({heading:HeadingLevel.HEADING_2,children:[run("Перечень примеров")]}));
body.push(table(["№","Пример","Пункты норм","Шагов","Сверено"],D.map((x,i)=>[String(i+1),x.t,x.refs,String(x.n),x.bad?`${x.ok} ✓, ${x.bad} ✗`:`${x.ok} ✓`]),[480,3300,4300,900,1226],{size:17}));
body.push(new Paragraph({children:[new PageBreak()]}));
body.push(new Paragraph({heading:HeadingLevel.HEADING_1,children:[run("Содержание")]}));
body.push(new TableOfContents("Содержание",{hyperlink:true,headingStyleRange:"1-2"}));
// ---- примеры
let grp=null;
D.forEach((x,i)=>{
  body.push(new Paragraph({children:[new PageBreak()]}));
  if(x.g!==grp){ grp=x.g; body.push(P([run(grp.toUpperCase(),{size:18,color:"777777",bold:true})],{spacing:{after:40}})); }
  body.push(new Paragraph({heading:HeadingLevel.HEADING_1,children:[run(`${i+1}. ${x.t}`)]}));
  body.push(P([run("Пункты норм: ",{bold:true,size:20}),run(x.refs,{size:20})]));
  const steps=x.items.filter(i=>i.k==="step"), DP=deps(steps), nm=new Map(steps.map(i=>[i.n,clean(i.t).slice(0,48)]));
  let rows=[]; const flush=()=>{ if(!rows.length) return; body.push(new Table({width:{size:W,type:WidthType.DXA},columnWidths:SW,rows:[stepHead(),...rows]})); body.push(P("",{spacing:{after:60}})); rows=[]; };
  let picsDone=false; const addPics=()=>{ if(picsDone) return; picsDone=true; const Dm=DIMS[x.id]; if(Dm){ body.push(new Paragraph({heading:HeadingLevel.HEADING_3,children:[run("Схема и параметры, от которых зависит методика")]}));
      if(Dm.f){ const im=image(Dm.f,680,420); if(im){ body.push(im); body.push(P([run(`Рис. ${i+1}.0. Схема примера: план и разрез с размерами${/^w-/.test(x.id)?"; стрелка — направление ветра":""}`,{size:18,italics:true,color:"444444"})],{alignment:AlignmentType.CENTER,spacing:{after:100}})); } }
      if(Dm.params&&Dm.params.length){ body.push(table(["Параметр","Значение","Что определяет (пункт, таблица, случай)"],Dm.params,[3100,2500,4606],{size:18})); body.push(P("",{spacing:{after:80}})); } }
    const L=PICS[x.id]||[]; if(!L.length) return;
    body.push(new Paragraph({heading:HeadingLevel.HEADING_3,children:[run("Чертежи программы для этого примера")]}));
    L.forEach((p,k)=>{ const im=image(p.f,600,560); if(!im) return; body.push(im); body.push(P([run(`Рис. ${i+1}.${k+1}. ${p.t}`,{size:18,italics:true,color:"444444"})],{alignment:AlignmentType.CENTER,spacing:{after:140}})); }); };
  x.items.forEach((it,ix)=>{
    if(!picsDone&&(it.k==="step"||it.k==="fig"||it.k==="table"||it.k==="h")) addPics();
    if(it.k==="step"){ if(!rows.length) body.push(new Paragraph({heading:HeadingLevel.HEADING_3,children:[run("Расчёт")]})); rows.push(stepRow(it,DP,nm)); return; }
    flush();
    if(it.k==="p") body.push(P(it.t,{run:{size:21}}));
    else if(it.k==="h") body.push(new Paragraph({heading:HeadingLevel.HEADING_2,children:[run(it.t)]}));
    else if(it.k==="note"){ body.push(new Paragraph({spacing:{before:120,after:120,line:276},shading:{type:ShadingType.CLEAR,color:"auto",fill:"F1F4F7"},border:{left:{style:BorderStyle.SINGLE,size:18,color:"2F6FED",space:6}},indent:{left:120},children:[run("Комментарий. ",{bold:true,size:20}),run(it.t,{size:20})]})); }
    else if(it.k==="warn") body.push(P(it.t,{run:{size:20,color:"B26A00"}}));
    else if(it.k==="given"){ body.push(new Paragraph({heading:HeadingLevel.HEADING_3,children:[run("Исходные данные")]})); body.push(table(["Величина","Значение","Откуда"],it.rows,[3400,2400,4406],{size:18})); body.push(P("",{spacing:{after:60}})); addPics(); }
    else if(it.k==="table"){ const n=it.head.length, w0=Math.round(W*(n>6?0.16:0.3)), wr=Math.floor((W-w0)/(n-1)), ws=[w0,...Array(n-1).fill(wr)]; ws[n-1]+=W-ws.reduce((a,b)=>a+b,0);
      body.push(P([run("Значения из базы норм (таблица / график):",{size:18,italics:true,color:"555555"})],{keepNext:true})); body.push(table(it.head.map(clean),it.rows,ws,{size:n>8?14:17,numR:true})); body.push(P("",{spacing:{after:60}})); }
    else if(it.k==="fig"){ const im=image(FIGS_IMG[it.f]); if(im){ body.push(P([run(`Из норм: ${clean(it.lab)}`,{size:18,italics:true,color:"555555"})],{keepNext:true,spacing:{before:80,after:20}})); body.push(im); } }
    else if(it.k==="svg"&&it.png){ const im=image(it.png,420,300); if(im){ body.push(P([run("Схема примера",{size:18,italics:true,color:"555555"})],{keepNext:true})); body.push(im); } }
  });
  flush(); addPics();
  const OUT=outOf(x.id); body.push(new Paragraph({heading:HeadingLevel.HEADING_3,children:[run("Куда идёт результат в программе")]})); OUT.forEach(t=>body.push(new Paragraph({numbering:{reference:"bul",level:0},spacing:{after:40},children:[run(t,{size:19})]})));
  body.push(P([run(`Итог проверки примера: шагов ${x.n}, сверено с программой ${x.ok}, расхождений ${x.bad}.`,{size:19,bold:true,color:x.bad?"C0392B":"1B7F3B"})],{spacing:{before:120}}));
});
const doc=new Document({numbering:{config:[{reference:"bul",levels:[{level:0,format:LevelFormat.BULLET,text:"•",alignment:AlignmentType.LEFT,style:{paragraph:{indent:{left:360,hanging:240}}}}]}]},features:{updateFields:true},creator:"Зоны ветрового давления",title:"Методология расчёта ветровых и снеговых нагрузок",
  styles:{default:{document:{run:{font:F,size:21}}},paragraphStyles:[
   {id:"Title",name:"Title",basedOn:"Normal",run:{font:F,size:40,bold:true},paragraph:{spacing:{before:0,after:240},keepNext:true}},
   {id:"Heading1",name:"Heading 1",basedOn:"Normal",next:"Normal",quickFormat:true,run:{font:F,size:30,bold:true,color:"1F2A37"},paragraph:{spacing:{before:120,after:120},keepNext:true,outlineLevel:0}},
   {id:"Heading2",name:"Heading 2",basedOn:"Normal",next:"Normal",quickFormat:true,run:{font:F,size:24,bold:true,color:"1F2A37"},paragraph:{spacing:{before:200,after:80},keepNext:true,outlineLevel:1}},
   {id:"Heading3",name:"Heading 3",basedOn:"Normal",next:"Normal",quickFormat:true,run:{font:F,size:21,bold:true,color:"2F6FED"},paragraph:{spacing:{before:140,after:60},keepNext:true,outlineLevel:2}}]},
  sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:850,bottom:850,left:850,right:850}}},
    headers:{default:new Header({children:[P([run("Методология расчёта ветровых и снеговых нагрузок — примеры с проверкой",{size:16,color:"888888"})],{alignment:AlignmentType.RIGHT})]})},
    footers:{default:new Footer({children:[new Paragraph({alignment:AlignmentType.CENTER,children:[run("Стр. ",{size:16,color:"888888"}),new TextRun({children:[PageNumber.CURRENT],font:F,size:16,color:"888888"}),run(" из ",{size:16,color:"888888"}),new TextRun({children:[PageNumber.TOTAL_PAGES],font:F,size:16,color:"888888"})]})]})},
    children:body}]});

    return await Packer.toBlob(doc); };
  document.addEventListener("click",async e=>{ const b=e.target.closest("[data-act=methDocx]"); if(!b) return; e.stopImmediatePropagation(); if(b.disabled) return; b.disabled=true; const t0=b.innerHTML;
    try{ const blob=await methDocx(t=>{ toast(t); }); await doDownload("Методология_расчёта_ветер_снег.docx",blob,"Готово. "); }
    catch(err){ console.error(err); toast("Word не собрался: "+(err.message||err),true); } finally{ b.disabled=false; b.innerHTML=t0; } },true);
})();
