// ===== Расчёт нагрузок для ТЕКУЩЕГО здания в Word (.docx): исходные данные, qp, зоны и w, комбинации, нагрузки на элементы, снег =====
(function(){
  window.projDocx=async function(prog){ const say=t=>{ try{ prog&&prog(t); }catch(_){ } };
    if(!window.__WDOC) throw new Error("не загружен meth_docx.js"); const {loadDocx,svgPng}=window.__WDOC;
    if(!S.blocks.length||S.mode==="posts") throw new Error("отчёт пока делается для зданий (вкладки «Ветер» и «Снег»)");
    say("Загружаю библиотеку Word…"); await loadDocx();
    const {Document,Packer,Paragraph,TextRun,Table,TableRow,TableCell,WidthType,ShadingType,AlignmentType,HeadingLevel,ImageRun,PageBreak,Footer,Header,PageNumber,TableOfContents,BorderStyle,PageOrientation}=window.docx;
    const F="Arial", W=15138, f2=(v,d=2)=>v==null||!isFinite(v)?"—":fmt(v,d), f3=v=>f2(v,3);
    const run=(t,o={})=>new TextRun({text:String(t??""),font:F,...o});
    const P=(t,o={})=>new Paragraph({spacing:{after:80,line:276},...o,children:Array.isArray(t)?t:[run(t,o.run||{})]});
    const H=(t,l=1)=>new Paragraph({heading:[0,HeadingLevel.HEADING_1,HeadingLevel.HEADING_2,HeadingLevel.HEADING_3][l],children:[run(t)]});
    const bd={style:BorderStyle.SINGLE,size:4,color:"B7BEC8"}, borders={top:bd,bottom:bd,left:bd,right:bd};
    const cell=(t,w,o={})=>new TableCell({borders,width:{size:w,type:WidthType.DXA},margins:{top:40,bottom:40,left:70,right:70},shading:o.fill?{type:ShadingType.CLEAR,color:"auto",fill:o.fill}:undefined,
      children:String(t??"").split("\n").map(l=>new Paragraph({spacing:{after:0},alignment:o.align,children:[run(l,{size:o.size||17,bold:o.bold,color:o.color})]}))});
    const table=(head,rows,ws,o={})=>{ const sz=o.size||17, sum=ws.reduce((a,b)=>a+b,0), k=W/sum, w=ws.map(x=>Math.floor(x*k)); w[w.length-1]+=W-w.reduce((a,b)=>a+b,0);
      return new Table({width:{size:W,type:WidthType.DXA},columnWidths:w,rows:[new TableRow({tableHeader:true,children:head.map((h,i)=>cell(h,w[i],{fill:"E8EDF3",bold:true,size:sz}))}),
        ...rows.map(r=>new TableRow({cantSplit:true,children:r.map((c,i)=>cell(c,w[i],{size:sz,align:i>=(o.numFrom??99)?AlignmentType.RIGHT:undefined,fill:o.fills&&o.fills(r,i)}))}))]}); };
    const image=(im,maxW=900,maxH=520)=>{ if(!im) return null; const k=Math.min(maxW/im.w,maxH/im.h,1); return new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:60,after:40},keepNext:true,children:[new ImageRun({type:"png",data:im.b,transformation:{width:Math.round(im.w*k),height:Math.round(im.h*k)}})]}); };
    const cap=t=>P([run(t,{size:17,italics:true,color:"444444"})],{alignment:AlignmentType.CENTER,spacing:{after:140}});
    const note=t=>new Paragraph({spacing:{before:80,after:100,line:264},shading:{type:ShadingType.CLEAR,color:"auto",fill:"F1F4F7"},border:{left:{style:BorderStyle.SINGLE,size:18,color:"2F6FED",space:6}},indent:{left:120},children:[run(t,{size:18})]});
    const formula=(name,expr,sub,res,ref)=>[P([run(name+": ",{bold:true,size:19}),run(expr,{size:19}),run("   ["+ref+"]",{size:17,color:"666666"})],{spacing:{after:20}}),P([run("= "+sub+" = ",{size:19}),run(res,{size:19,bold:true})],{indent:{left:360},spacing:{after:80}})];

    const R=calcAll(), K=siteConsts(), site=S.site, B=allBlocks(), TODAY=new Date().toLocaleDateString("ru-RU");
    const UI={mode:S.mode,view:S.view,curCase:S.curCase,snowSc:S.snowSc,cmode:S.cmode,lbl:S.lbl};
    const body=[];
    // ---- титул
    body.push(P([run("Ветровые и снеговые нагрузки — нормативные значения",{size:22,color:"555555"})],{spacing:{before:1600,after:120}}));
    body.push(new Paragraph({heading:HeadingLevel.TITLE,children:[run("Расчёт нагрузок: "+(projName()||"здание"))]}));
    body.push(P("СП РК EN 1991-1-4:2005/2011 «Ветровые воздействия» и СП РК EN 1991-1-3:2003/2011 «Снеговые нагрузки» с Национальными приложениями (НП). Программа «Зоны ветрового давления».",{run:{size:21}}));
    const nC=R.combos.length, opt=typeof optSt==="function"&&optSt().on&&typeof optAnalyze==="function"?optAnalyze():null;
    body.push(P(`Здания: ${B.map(b=>b.name).join(", ")}. Направлений ветра: ${R.per.length}, комбинаций по нормам: ${nC}${opt?`, в ЛИРА после отбора: ${opt.keep.length}`:""}. Схем снега: ${snowAll().schemes.length}.`,{run:{size:21,bold:true},spacing:{before:200}}));
    body.push(P("Документ сформирован "+TODAY+" из текущего проекта программы. Все значения — нормативные (характеристические), без коэффициентов надёжности. Знак давления: «+» — к поверхности, «−» — от поверхности (отсос).",{run:{size:19,color:"555555"}}));
    body.push(new Paragraph({children:[new PageBreak()]}));
    body.push(H("Содержание")); body.push(new TableOfContents("Содержание",{hyperlink:true,headingStyleRange:"1-2"})); body.push(new Paragraph({children:[new PageBreak()]}));

    // ---- 1. исходные данные
    body.push(H("1. Исходные данные"));
    body.push(H("1.1. Площадка (ветер)",2));
    const terr=["0","I","II","III","IV"][+(site.terr??2)];
    body.push(table(["Параметр","Значение","Пункт норм"],[
      ["Ветровой район / основная базовая скорость vb,0","район "+site.zone+", vb,0 = "+f2(K.vb0,0)+" м/с","НП.2.2.1, карта НП"],
      ["cdir · cseason · cprob","1 · 1 · "+f3(K.cprob),"п. 4.2, ф. (4.2), НП.2.2.2"],
      ["Базовая скорость vb = cdir·cseason·cprob·vb,0",f2(K.vb)+" м/с","ф. (4.1)"],
      ["Тип местности, z0, zmin",terr+"; z0 = "+f3(K.z0)+" м; zmin = "+f2(K.zmin,0)+" м","табл. 4.1"],
      ["Коэффициент местности kr = 0,19·(z0/0,05)^0,07",fmt(K.kr,4),"ф. (4.5)"],
      ["Рельеф c0(z)",K.oro?"холм/откос, прил. А.3":"ровный, c0 = 1","п. 4.3.3"],
      ["Плотность воздуха ρ / коэффициент турбулентности kI",f2(K.rho)+" кг/м³ / "+f2(K.kI,1),"п. 4.5, п. 4.4, НП"],
      ["Внутреннее давление cpi",site.cpi==="undef"?"+"+f2(K.cpiP,1)+" и "+f2(K.cpiN,1)+" (проёмы не известны)":"по п. 7.2.9 ("+site.cpi+")","п. 7.2.9(6)"],
      ["Конструктивный коэффициент cs·cd",f2(K.cscd),"разд. 6"],
      ["Коэффициент корреляции k (стены D, E)","по h/d: 0,85 при h/d ≤ 1, 1 при h/d ≥ 5","п. 7.2.2(3), НП.2.3.1.1"]],[5200,4600,3200]));
    body.push(H("1.2. Здания",2));
    body.push(table(["Здание","Положение x; y, м","Размеры Lx × Ly, м","h (карниз), м","Верх, м","Кровля","Уклон α","Прогоны (от грани), м"],
      B.map(b=>[b.name,f2(b.x)+"; "+f2(b.y),f2(b.Lx)+" × "+f2(b.Ly),f2(b.h),f2(b.ridge),ROOF_RU[b.roof]||b.roof,b.roof==="flat"?"—":f2(+b.alpha)+"°",String(b.purl||"—").replace(/\./g,",")]),[1700,1500,1700,1100,900,1600,900,4000]));
    body.push(P("Шаг рам / колонн: "+B.map(b=>b.name+": по x "+(b.sx||[]).map(v=>f2(v)).join("+")+" м; по y "+(b.sy||[]).map(v=>f2(v)).join("+")+" м").join("; ")+".",{run:{size:18}}));
    const sn=snowSt(), A=snowAll();
    body.push(H("1.3. Снег",2));
    body.push(table(["Параметр","Значение","Пункт норм"],[["Снеговой район, sk (на грунт)",sn.region+", sk = "+f2(A.sk)+" кПа","НП.2.4.1, карта 4 НП"],["Ce / Ct",f2(A.Ce)+" / "+f2(A.Ct),"табл. 5.1 / НП.2.7.5"],["Чрезвычайный снегопад sAd",A.sAd?f2(A.sAd)+" кПа (аварийная схема, только равномерный снег — случай В3)":"не рассматривается","НП.2.2.1, карта 5, ф. (5.2)"]],[5200,4600,3200]));

    // ---- 2. схема
    say("Рисую схемы…"); body.push(new Paragraph({children:[new PageBreak()]})); body.push(H("2. Схема здания"));
    try{ S.mode="wind"; S.curCase=S.cases[0].id; S.cmode="zone"; S.lbl="cpe"; const g=computeCase(S.cases[0]);
      const im1=await svgPng(planSVG(g),1100); if(im1){ body.push(image(im1)); body.push(cap("Рис. 2.1. План с осями и зонами ветра ("+caseName(S.cases[0])+"), подписи — cpe")); }
      S.view="3d"; const im2=await svgPng(view3d(g,S.cases[0]),1000); if(im2){ body.push(image(im2,800,440)); body.push(cap("Рис. 2.2. 3D-вид")); } }catch(err){ console.warn(err); }

    // ---- 3. ветер: qp
    body.push(new Paragraph({children:[new PageBreak()]})); body.push(H("3. Ветер"));
    body.push(H("3.1. Пиковое скоростное давление qp(ze)",2));
    body.push(P("Опорные высоты ze — по рис. 7.4 (стены) и п. 7.2.3–7.2.8 (кровли: ze = верх здания). Формулы: cr(z) = kr·ln(max(z; zmin)/z0) (ф. 4.4); vm(z) = cr(z)·c0(z)·vb (ф. 4.3); Iv(z) = kI/(c0(z)·ln(max(z; zmin)/z0)) (ф. 4.7); qp(z) = [1 + 7·Iv(z)]·½·ρ·vm²(z) (ф. 4.8).",{run:{size:19}}));
    const zes=[...new Set(R.zones.map(z=>Math.round(z.ze*1000)/1000))].sort((a,b)=>a-b);
    zes.forEach(z=>{ const zz=Math.max(z,K.zmin), c0=K.oro?null:1, cr=K.kr*Math.log(zz/K.z0), vm=cr*(c0||1)*K.vb, Iv=K.kI/((c0||1)*Math.log(zz/K.z0)), qp=(1+K.peak*Iv)*0.5*K.rho*vm*vm/1000, qpP=qpAt(K,z);
      body.push(P([run("ze = "+f3(z)+" м",{bold:true,size:20,color:"1F2A37"})],{spacing:{before:120,after:40},keepNext:true}));
      body.push(...formula("cr","kr·ln(max(z; zmin)/z0)",`${fmt(K.kr,4)}·ln(${f3(zz)}/${f3(K.z0)})`,fmt(cr,4),"ф. 4.4"));
      if(c0) { body.push(...formula("vm","cr·c0·vb",`${fmt(cr,4)}·1·${f2(K.vb)}`,f3(vm)+" м/с","ф. 4.3"));
        body.push(...formula("Iv","kI/(c0·ln(max(z; zmin)/z0))",`${f2(K.kI,1)}/(1·ln(${f3(zz)}/${f3(K.z0)}))`,fmt(Iv,4),"ф. 4.7"));
        body.push(...formula("qp","[1 + 7·Iv]·½·ρ·vm²",`[1 + 7·${fmt(Iv,4)}]·0,5·${f2(K.rho)}·${f3(vm)}²/1000`,fmt(qp,4)+" кПа"+(Math.abs(qp-qpP)>1e-4?"  (программа: "+fmt(qpP,4)+")":"  ✓ совпадает с программой"),"ф. 4.8")); }
      else body.push(P("Рельеф учтён по прил. А.3: qp = "+fmt(qpP,4)+" кПа (значение программы).",{run:{size:19}})); });

    // ---- 3.2… по направлениям
    body.push(H("3.2. Давление на поверхности по направлениям ветра",2));
    body.push(P("w = cs·cd·qp(ze)·k·cpe − qp(zi)·cpi (ф. 5.1, 5.2, п. 7.2.9); k — только для стен D и E (НП.2.3.1.1); cpe = cpe,10 для зон площадью ≥ 10 м² (п. 7.2.1). Для двускатных кровель при θ = 0° — четыре сочетания знаков (табл. 7.4a, прим. 1): «1/1» и т. п. — вариант для F, G, H / вариант для I, J.",{run:{size:19}}));
    let ci=0;
    for(const Pp of R.per){ ci++; const c=S.cases.find(x=>x.id===Pp.M.c.id)||Pp.M.c, G0=Pp.M.Gs[0], tag=Pp.M.tag, cb=R.combos.filter(x=>x.tag===tag);
      say(`Ветер: направление ${ci} из ${R.per.length}`); body.push(new Paragraph({children:[new PageBreak()]}));
      body.push(H(`3.2.${ci}. ${caseName(c)} (${tag})`,2));
      body.push(table(["b — поперёк ветра","d — вдоль ветра","h (опорная)","h/d","e = min(b; 2h)","Случай рис. 7.4"],[[f2(G0.b)+" м",f2(G0.d)+" м",f2(G0.hW)+" м",f3(G0.hd),f2(G0.e)+" м",G0.hW<=G0.b?"h ≤ b: ze = h":G0.hW<=2*G0.b?"b < h ≤ 2b":"h > 2b"]],[2000,2000,2000,1500,2000,3500]));
      try{ S.curCase=c.id; S.mode="wind"; S.view="plan"; S.cmode="zone"; S.lbl="w"; const im=await svgPng(planSVG(computeCase(c)),1100); if(im){ body.push(image(im,900,420)); body.push(cap(`Рис. 3.${ci}. ${caseName(c)}: зоны, подписи — w, кПа`)); } }catch(err){ console.warn(err); }
      const roofs=Pp.M.Gs.flatMap(g=>g.roofs||[]);
      const src=z=>{ if(/^Кровля/.test(z.surf)){ const r=roofs.find(r=>z.surf.includes(r.name)); return r?(r.tname||"")+(r.theta!=null&&!/θ/.test(r.tname||"")?", θ = "+r.theta+"°":"")+(r.alpha!=null&&r.kind!=="flat"?", α = "+f2(r.alpha,1)+"°":""):"кровля"; } return "табл. 7.1, h/d = "+f3(z.hd); };
      const head=["Поверхность","Зона","ze, м","qp, кПа","cpe","Источник cpe","k",...cb.map(x=>`№${x.n}\n${x.sc} ${x.cpi.replace("cpi","cpi ")}`)];
      const rows=R.zones.filter(z=>z.tag===tag).map(z=>{ const cv=[...new Set(cb.map(x=>f2(z.cpe[x.col])))].join(" / ");
        return [z.surf,z.letter,f2(z.ze),f3(z.qp),cv,src(z),z.k&&z.k!==1?f2(z.k):"1",...cb.map(x=>f3(z.w[x.col]))]; });
      body.push(P([run("Давление w, кПа, по зонам (столбцы — комбинации; cpi+ = "+f2(K.cpiP,1)+", cpi− = "+f2(K.cpiN,1)+"):",{size:18,italics:true,color:"555555"})],{keepNext:true,spacing:{before:120}}));
      body.push(table(head,rows,[2400,600,700,800,1100,2300,500,...cb.map(()=>900)],{size:cb.length>6?14:16,numFrom:7}));
      // нагрузки на элементы
      const els=(R.elems||[]).filter(e=>e.tag===tag);
      if(els.length){ body.push(P([run("Нагрузки на элементы q = Σ w·B, кН/м (B — ширина грузовой полосы):",{size:18,italics:true,color:"555555"})],{keepNext:true,spacing:{before:160}}));
        body.push(table(["Элемент","Тип","Поверхность","Пролёт / отметки","B, м",...cb.map(x=>`№${x.n}`)],els.map(e=>[e.el,e.type,String(e.surf).replace("Кровля: ",""),e.span||(e.from!=null?f2(e.from)+"…"+f2(e.to)+" м":""),f3(e.B),...cb.map(x=>f3(e.q[x.col]))]),[1500,900,2200,1400,700,...cb.map(()=>900)],{size:cb.length>6?14:16,numFrom:5})); } }

    // ---- 3.3 комбинации
    body.push(new Paragraph({children:[new PageBreak()]})); body.push(H("3.3. Комбинации (загружения) ветра",2));
    body.push(table(["№","Направление","Кровля","cpi","Описание",...(opt?["В ЛИРА"]:[])],R.combos.map((x,i)=>[String(x.n),x.name,x.sc,x.cpi,x.desc.replace(/^Комбинация \d+\. /,""),...(opt?[opt.keepSet.has(i)?"да":"нет"]:[])]),[600,3200,800,700,6800,...(opt?[900]:[])],{size:16}));
    if(opt){ body.push(H("Отбор загружений для ЛИРА",3));
      body.push(note(`Порядок: 1) стены — зеркальные направления симметричного здания отбрасываются; 2) кровля — правило знаков по w = cpe − cpi: по каждой зоне остаются комбинации с наибольшим прижимом и отсосом; 3) стены — добор, если не дана наибольшая величина какой-то зоны; 4) контроль каркаса: если без отброшенной комбинации усилие в раме или нагрузка на элемент меньше больше чем на ${f2(opt.lim*100,0)} %, она возвращается. Оставлено ${opt.keep.length} из ${opt.n}.`));
      body.push(table(["Отброшена","Причина","Наибольшее изменение усилий"],opt.drop.map(x=>["№"+x.cb.n+" "+x.cb.name+", "+x.cb.sc+" "+x.cb.cpi,x.why||"",x.worst>1e-4?f2(x.worst*100,1)+" % ("+(x.ww||"")+")":"0 %"]),[3800,7000,3800],{size:16})); }

    // ---- 4. снег
    say("Снег…"); body.push(new Paragraph({children:[new PageBreak()]})); body.push(H("4. Снег"));
    body.push(P("s = μi·Ce·Ct·sk (ф. 5.1) для основных схем; чрезвычайный снегопад — s = μ·Ce·Ct·sAd (ф. 5.2); чрезвычайные наносы — s = μ·sk (прил. В, ф. 5.3). Аварийные схемы — особая расчётная ситуация (EN 1990, ф. 6.11b, γ = 1). Нагрузка на элемент q = s·b, b — ширина грузовой полосы в плане.",{run:{size:19}}));
    body.push(table(["Схема","Описание","s макс., кПа","q макс., кН/м","Ситуация"],A.schemes.map(x=>[x.tag,x.name,f3(x.smax),f3(x.qmax),snowAv(x)?"аварийная":"основная"]),[900,6500,1500,1500,1800],{size:17,fills:(r,i)=>r[4]==="аварийная"?"FDECEC":undefined}));
    for(let i=0;i<A.schemes.length;i++){ const sc=A.schemes[i]; body.push(new Paragraph({children:[new PageBreak()]}));
      body.push(H(`4.${i+1}. ${sc.tag} — ${sc.name}${snowAv(sc)?" (АВАРИЙНАЯ)":""}`,2));
      try{ S.mode="snow"; S.snowSc=i; S.view="plan"; const im=await svgPng(snowPlanSVG(),1100); if(im){ body.push(image(im,900,380)); body.push(cap(`Рис. 4.${i+1}. ${sc.name}: s, кПа`)); } }catch(err){ console.warn(err); }
      body.push(table(["Элемент","Кровля","Пролёт","b в плане, м","s, кПа","q, кН/м"],sc.q.map(({o,s,q,var:vr})=>[o.e.el,String(o.e.surf).replace("Кровля: ",""),o.e.span||"",f3(o.Bp),f3(s)+(vr?"*":""),f3(q)]),[2600,2600,1300,1600,1500,1500],{size:16,numFrom:3}));
      if(sc.q.some(x=>x.var)) body.push(P("* — s меняется по пролёту (мешок), принято наибольшее.",{run:{size:17,color:"555555"}})); }

    Object.assign(S,UI); render();
    say("Собираю документ…");
    const doc=new Document({features:{updateFields:true},creator:"Зоны ветрового давления",title:"Расчёт нагрузок: "+(projName()||""),
      styles:{default:{document:{run:{font:F,size:20}}},paragraphStyles:[
        {id:"Title",name:"Title",basedOn:"Normal",run:{font:F,size:40,bold:true},paragraph:{spacing:{before:0,after:240},keepNext:true}},
        {id:"Heading1",name:"Heading 1",basedOn:"Normal",next:"Normal",quickFormat:true,run:{font:F,size:30,bold:true,color:"1F2A37"},paragraph:{spacing:{before:120,after:120},keepNext:true,outlineLevel:0}},
        {id:"Heading2",name:"Heading 2",basedOn:"Normal",next:"Normal",quickFormat:true,run:{font:F,size:24,bold:true,color:"1F2A37"},paragraph:{spacing:{before:200,after:80},keepNext:true,outlineLevel:1}},
        {id:"Heading3",name:"Heading 3",basedOn:"Normal",next:"Normal",quickFormat:true,run:{font:F,size:21,bold:true,color:"2F6FED"},paragraph:{spacing:{before:140,after:60},keepNext:true,outlineLevel:2}}]},
      sections:[{properties:{page:{size:{width:11906,height:16838,orientation:PageOrientation.LANDSCAPE},margin:{top:850,bottom:850,left:850,right:850}}},
        headers:{default:new Header({children:[P([run("Расчёт нагрузок: "+(projName()||""),{size:16,color:"888888"})],{alignment:AlignmentType.RIGHT})]})},
        footers:{default:new Footer({children:[new Paragraph({alignment:AlignmentType.CENTER,children:[run("Стр. ",{size:16,color:"888888"}),new TextRun({children:[PageNumber.CURRENT],font:F,size:16,color:"888888"}),run(" из ",{size:16,color:"888888"}),new TextRun({children:[PageNumber.TOTAL_PAGES],font:F,size:16,color:"888888"})]})]})},
        children:body}]});
    return await Packer.toBlob(doc); };
  document.addEventListener("click",async e=>{ const b=e.target.closest("[data-act=projDocx]"); if(!b) return; e.stopImmediatePropagation(); if(b.disabled) return; b.disabled=true;
    try{ const blob=await projDocx(t=>toast(t)); const nm=String(projName()||"здание").replace(/[\\/:*?"<>|«»]/g,"").replace(/\s+/g,"_").slice(0,60); await doDownload("Расчёт_нагрузок_"+nm+".docx",blob,"Готово. "); }
    catch(err){ console.error(err); toast("Word не собрался: "+(err.message||err),true); } finally{ b.disabled=false; } },true);
})();
