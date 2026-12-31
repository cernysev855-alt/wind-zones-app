// ===== Расчёт нагрузок для ТЕКУЩЕГО здания в Word (.docx): исходные данные, qp, зоны и w, комбинации, нагрузки на элементы, снег =====
(function(){
  window.projDocx=async function(prog){ const say=t=>{ try{ prog&&prog(t); }catch(_){ } };
    if(!window.__WDOC) throw new Error("не загружен meth_docx.js"); const {loadDocx,svgPng}=window.__WDOC;
    if(!S.blocks.length||S.mode==="posts") throw new Error("отчёт пока делается для зданий (вкладки «Ветер» и «Снег»)");
    say("Загружаю библиотеку Word…"); await loadDocx();
    const {Document,Packer,Paragraph,TextRun,Table,TableRow,TableCell,WidthType,ShadingType,AlignmentType,HeadingLevel,ImageRun,PageBreak,Footer,Header,PageNumber,TableOfContents,BorderStyle,PageOrientation}=window.docx;
    const F="Arial"; let W=10206; const f2=(v,d=2)=>v==null||!isFinite(v)?"—":fmt(v,d), f3=v=>f2(v,3);
    const run=(t,o={})=>new TextRun({text:String(t??""),font:F,...o});
    const P=(t,o={})=>new Paragraph({spacing:{after:80,line:276},...o,children:Array.isArray(t)?t:[run(t,o.run||{})]});
    const H=(t,l=1)=>new Paragraph({heading:[0,HeadingLevel.HEADING_1,HeadingLevel.HEADING_2,HeadingLevel.HEADING_3][l],children:[run(t)]});
    const bd={style:BorderStyle.SINGLE,size:4,color:"B7BEC8"}, borders={top:bd,bottom:bd,left:bd,right:bd};
    const cell=(t,w,o={})=>new TableCell({borders,width:{size:w,type:WidthType.DXA},margins:{top:40,bottom:40,left:70,right:70},shading:o.fill?{type:ShadingType.CLEAR,color:"auto",fill:o.fill}:undefined,
      children:String(t??"").split("\n").map(l=>new Paragraph({spacing:{after:0},alignment:o.align,children:[run(l,{size:o.size||17,bold:o.bold,color:o.color})]}))});
    const table=(head,rows,ws,o={})=>{ const sz=o.size||17, sum=ws.reduce((a,b)=>a+b,0), k=W/sum, w=ws.map(x=>Math.floor(x*k)); w[w.length-1]+=W-w.reduce((a,b)=>a+b,0);
      return new Table({width:{size:W,type:WidthType.DXA},columnWidths:w,rows:[new TableRow({tableHeader:true,children:head.map((h,i)=>cell(h,w[i],{fill:"E8EDF3",bold:true,size:sz}))}),
        ...rows.map(r=>new TableRow({cantSplit:true,children:r.map((c,i)=>cell(c,w[i],{size:sz,align:i>=(o.numFrom??99)?AlignmentType.RIGHT:undefined,fill:o.fills&&o.fills(r,i)}))}))]}); };
    const image=(im,maxW=900,maxH=520)=>{ if(!im) return null; maxW=Math.min(maxW,Math.round(W/15)); const k=Math.min(maxW/im.w,maxH/im.h,1); return new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:60,after:40},keepNext:true,children:[new ImageRun({type:"png",data:im.b,transformation:{width:Math.round(im.w*k),height:Math.round(im.h*k)}})]}); };
    const cap=t=>P([run(t,{size:17,italics:true,color:"444444"})],{alignment:AlignmentType.CENTER,spacing:{after:140}});
    const note=t=>new Paragraph({spacing:{before:80,after:100,line:264},shading:{type:ShadingType.CLEAR,color:"auto",fill:"F1F4F7"},border:{left:{style:BorderStyle.SINGLE,size:18,color:"2F6FED",space:6}},indent:{left:120},children:[run(t,{size:18})]});
    const formula=(name,expr,sub,res,ref)=>[P([run(name+": ",{bold:true,size:19}),run(expr,{size:19}),run("   ["+ref+"]",{size:17,color:"666666"})],{spacing:{after:20}}),P([run("= "+sub+" = ",{size:19}),run(res,{size:19,bold:true})],{indent:{left:360},spacing:{after:80}})];

    const snowWhy=sc=>{ const A0=snowAll(), pre="s = μ·Ce·Ct·sk = μ·"+f2(A0.Ce)+"·"+f2(A0.Ct)+"·"+f2(A0.sk)+" кПа (ф. 5.1). ";
      switch(sc.kind){
        case "u": return sc.ad?"Чрезвычайный снегопад: s = μ1·Ce·Ct·sAd (ф. 5.2), sAd = "+f2(A0.sAd)+" кПа (п. 4.3(1), ф. (4.1): sAd = Cesl·sk, Cesl = 2,0; аварийное — НП.2.2.1); μ1 по табл. 5.2 (0,8 при α ≤ 30°). Аварийная схема.":pre+"μ1 по табл. 5.2: 0,8 при 0° ≤ α ≤ 30°, 0,8·(60 − α)/30 при 30° < α < 60°, 0 при α ≥ 60°. Снег равномерный по всей кровле.";
        case "g": return pre+"Рис. 5.3, случай (ii): на одном скате μ1, на другом 0,5·μ1 (снег сдут) — рассматриваются оба ската по очереди.";
        case "v": return pre+"Ендова многопролётной кровли: рис. 5.4, μ2 по табл. 5.2 для среднего уклона скатов, п. 5.3.4.";
        case "cyl": return pre+"Цилиндрическая кровля: рис. 5.5–5.6, μ3 по f/b, случаи (i) равномерный и (ii) неравномерный.";
        case "d": { const st=(sc.steps||[])[0]; return pre+"Мешок у перепада высот, п. 5.3.6, рис. 5.7: μ = μs + μw; μw = (b1 + b2)/(2h) ≤ γ·h/sk, в пределах 0,8…4; длина мешка ls = 2h в пределах 5…15 м."+(st?` Для этого здания: h = ${f2(st.h)} м, b1 = ${f2(st.b1)} м, b2 = ${f2(st.b2)} м → μw = ${f3(st.muw)}, μs = ${f3(st.mus)}, ls = ${f2(st.ls)} м.`:""); }
        case "p": return pre+"Снег у парапетов: п. 6.2, рис. 6.1 — μ2 = γ·h/sk (0,8…2), ls = 2h (5…15 м).";
        case "o": return pre+"Снег у надстроек на кровле: п. 6.2, рис. 6.1 — μ2 = γ·h/sk (0,8…2), ls = 2h (5…15 м).";
        default: return sc.acc?"Чрезвычайный нанос по прил. В (НП.2.2.2, НП.2.1.3, НП.2.7.1): s = μ·sk без Ce и Ct (ф. 5.3), μ и ls по прил. В (рис. В.1–В.3); вне наноса снега на кровле нет (В.1(2)). Аварийная схема.":pre; } };
    const cscdTxt=()=>{ const hb=Math.max(...allBlocks().map(b=>b.ridge)); let C=null; try{ C=cscdCalc(); }catch(_){ }
      const calc=C&&!C.err?` Проверка по прил. В (п. 6.3.1): cs·cd = ${f3(C.v)} (cs = ${f3(Math.max(...C.dirs.map(d=>d.cs)))}, cd = ${f3(Math.max(...C.dirs.map(d=>d.cd)))}; n1 = ${f3(C.n1)} Гц, me = ${fmt(C.me,0)} кг/м, δs = ${f3(C.dS)})`:"";
      return `${f2(K.cscd)}. h = ${f2(hb)} м${hb<15?" < 15 м — cs·cd = 1 по п. 6.2(1)а":" ≥ 15 м — п. 6.2(1)а не применим; 1 допускается по п. 6.2(1)с для каркасных зданий с несущими стенами при h < 100 м и h ≤ 4b, иначе — по п. 6.3.1 и прил. В"}.${calc}${C&&!C.err&&C.v<1?" < 1; снижение нагрузки не принимается — cs·cd = 1":""}.`; };
    const R=calcAll(), K=siteConsts(), site=S.site, B=allBlocks(), TODAY=new Date().toLocaleDateString("ru-RU");
    const UI={mode:S.mode,view:S.view,curCase:S.curCase,snowSc:S.snowSc,cmode:S.cmode,lbl:S.lbl};
    const body1=[], body2=[]; let body=body1;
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
    body.push(P([run("ЧАСТЬ I. НАГРУЗКИ ПО ЗОНАМ",{size:20,bold:true,color:"777777"})],{spacing:{after:40}}));
    body.push(P("Часть I — исходные данные, формулы, пункты норм и значения давления ветра и снега по зонам. Часть II (раздел 5) — разложение этих нагрузок на прогоны и колонны.",{run:{size:19,italics:true,color:"555555"}}));
    body.push(H("1. Исходные данные"));
    body.push(H("1.1. Площадка (ветер)",2));
    const terr=["0","I","II","III","IV"][+(site.terr??2)];
    body.push(table(["Параметр","Значение","Пункт норм"],[
      ["Ветровой район / основная базовая скорость vb,0","район "+site.zone+", vb,0 = "+f2(K.vb0,0)+" м/с","п. 4.2(1)Р, прим. 2 → НП.2.2.2.1 (карта 10 «Районирование территории РК по базовой скорости ветра»)"],
      ["Коэффициент направления cdir","1,0","п. 4.2(2)Р, прим. 2 → НП.2.2.2.3"],
      ["Сезонный коэффициент cseason","1,0","п. 4.2(2)Р, прим. 3 → НП.2.2.2.4"],
      ["Высота над уровнем моря","не учитывается","п. 4.2(2)Р, прим. 1 → НП.2.2.2.2"],
      ["Вероятностный коэффициент cprob (период повторяемости)",(+site.period||50)===50?"1 — 50 лет (годовая вероятность p = 0,02, п. 4.2(1)Р)":f3(K.cprob)+" — "+site.period+" лет, по ф. (4.2): K = 0,2, n = 0,5","п. 4.2(2)Р, прим. 4, ф. (4.2); K, n — прим. 5 → НП.2.2.2.5"],
      ["Базовая скорость vb = cdir·cseason·vb,0 (·cprob)",f2(K.vb)+" м/с","п. 4.2(2)Р, ф. (4.1); cprob — прим. 4, ф. (4.2)"],
      ["Тип местности, z0, zmin",terr+"; z0 = "+f3(K.z0)+" м; zmin = "+f2(K.zmin,0)+" м","п. 4.3.2, табл. 4.1; НП.2.2.3.3"],
      ["Коэффициент местности kr = 0,19·(z0/z0,II)^0,07, z0,II = 0,05 м",fmt(K.kr,4),"п. 4.3.2(1), ф. (4.5)"],
      ["Орографический коэффициент c0(z)",K.oro?"холм/откос, прил. А.3":"не учитывается, c0 = 1 (допускается по п. 4.3.3(2) при среднем уклоне местности с наветренной стороны менее 3°)","п. 4.3.3(1), (2); НП.2.2.3.1, НП.2.2.3.5 (c0 — по прил. А.3)"],
      ["Плотность воздуха ρ",f2(K.rho)+" кг/м³","п. 4.5(1), прим. 2 → НП.2.2.5.2"],
      ["Коэффициент турбулентности ki",f2(K.kI,1),"п. 4.4(1), прим. 2 → НП.2.2.4.1"],
      ["Пиковое скоростное давление qp(z)","по ф. (4.8)","п. 4.5(1), прим. 1 → НП.2.2.5.1"],
      ["Внутреннее давление cpi",site.cpi==="undef"?"+"+f2(K.cpiP,1)+" и "+f2(K.cpiN,1)+" (проёмы не известны, менее благоприятное из двух)":"по п. 7.2.9 ("+site.cpi+")","п. 7.2.9(6), прим. 2; НП.2.6.4.1 (к п. 7.2.9(2): дополнительной информации нет)"],
      ["Конструкционный коэффициент cs·cd",cscdTxt(),"п. 6.2(1); п. 6.3.1(1), ф. (6.1)–(6.3), прил. В; НП.2.4.1.1 (к п. 6.1(1)), НП.2.4.1.2 (к п. 6.3.1(1), прим. 3)"],
      ["Коэффициент корреляции k (стены D, E)","только стены D и E: 0,85 при h/d ≤ 1, 1 при h/d ≥ 5, между — линейно; кровли и стены A–C — 1","п. 5.3(5), прим. → НП.2.3.1.1 (только для стен); значения — п. 7.2.2(3), прим."]],[5200,4600,3200]));
    body.push(H("1.2. Здания",2));
    body.push(table(["Здание","Положение x; y, м","Размеры Lx × Ly, м","h (карниз), м","Верх, м","Кровля","Уклон α","Прогоны (от грани), м"],
      B.map(b=>[b.name,f2(b.x)+"; "+f2(b.y),f2(b.Lx)+" × "+f2(b.Ly),f2(b.h),f2(b.ridge),ROOF_RU[b.roof]||b.roof,b.roof==="flat"?"—":f2(+b.alpha)+"°",String(b.purl||"—").replace(/\./g,",")]),[1700,1500,1700,1100,900,1600,900,4000]));
    body.push(P("Шаг рам / колонн: "+B.map(b=>b.name+": по x "+(b.sx||[]).map(v=>f2(v)).join("+")+" м; по y "+(b.sy||[]).map(v=>f2(v)).join("+")+" м").join("; ")+".",{run:{size:18}}));
    const sn=snowSt(), A=snowAll();
    body.push(H("1.3. Снег",2));
    body.push(table(["Параметр","Значение","Пункт норм"],[["Снеговой район, sk (на грунт)",sn.region+", sk = "+f2(A.sk)+" кПа","п. 4.1(1), прим. 1 → НП.2.4.1 (карта 4)"],
      ["Коэффициент окружающей среды Ce",(A.Ce===0.8?"0,8 — не защищённые от ветра (плоские, открытые со всех сторон территории; высокие здания)":A.Ce===1.2?"1,2 — закрытые (сооружение значительно ниже окружающей местности, окружено высокими деревьями или сооружениями)":f2(A.Ce)+" — обычные (нет существенного перемещения снега по покрытию ветром и с соседних зданий, деревьев)"),"п. 5.2(7), табл. 5.1 → НП.2.7.4"],
      ["Температурный коэффициент Ct",f2(A.Ct),"п. 5.2(8) → НП.2.7.5 (Ct = 1,0)"],
      ["Чрезвычайный снегопад sAd",A.sAd?(snowSt().adReg==="2sk"?"sAd = Cesl·sk = 2,0·"+f2(snowSk50())+" = "+f2(A.sAd)+" кПа":f2(A.sAd)+" кПа (карта 5)")+"; аварийная схема, только равномерный снег — случай В3, табл. А.1":"не рассматривается",(snowSt().adReg==="2sk"?"п. 4.3(1), ф. (4.1), прим. (Cesl = 2,0); значения карты 5 (НП.2.6.1) равны 2·sk":"п. 4.3(1) → НП.2.6.1 (карта 5)")+"; аварийное воздействие — п. 2(3) → НП.2.2.1; ф. (5.2)"],
      ["Чрезвычайные наносы","аварийные схемы по прил. В","п. 2(4) → НП.2.2.2; п. 1.1(4) → НП.2.1.3; п. 5.2(2) → НП.2.7.1; ф. (5.3)"]],[5200,4600,3200]));

    // ---- 2. схема
    say("Рисую схемы…"); body.push(new Paragraph({children:[new PageBreak()]})); body.push(H("2. Схема здания"));
    try{ S.mode="wind"; S.curCase=S.cases[0].id; S.cmode="zone"; S.lbl="cpe"; const g=computeCase(S.cases[0]);
      const im1=await svgPng(planSVG(g),1100); if(im1){ body.push(image(im1)); body.push(cap("Рис. 2.1. План с осями и зонами ветра ("+caseName(S.cases[0])+"), подписи — cpe")); }
      S.view="3d"; const im2=await svgPng(view3d(g,S.cases[0]),1000); if(im2){ body.push(image(im2,800,440)); body.push(cap("Рис. 2.2. 3D-вид")); } }catch(err){ console.warn(err); }

    // ---- 3. ветер: qp
    body.push(new Paragraph({children:[new PageBreak()]})); body.push(H("3. Ветер"));
    body.push(H("3.1. Пиковое скоростное давление qp(ze)",2));
    body.push(P("Опорные высоты ze — по рис. 7.4 (стены) и п. 7.2.3–7.2.8 (кровли: ze = верх здания). Формулы: cr(z) = kr·ln(max(z; zmin)/z0) — п. 4.3.2(1), ф. (4.4); vm(z) = cr(z)·c0(z)·vb — п. 4.3.1(1), ф. (4.3), НП.2.2.3.2; Iv(z) = ki/(c0(z)·ln(max(z; zmin)/z0)) — п. 4.4(1), ф. (4.7); qp(z) = [1 + 7·Iv(z)]·½·ρ·vm²(z) — п. 4.5(1), ф. (4.8), НП.2.2.5.1.",{run:{size:19}}));
    const zes=[...new Set(R.zones.map(z=>Math.round(z.ze*1000)/1000))].sort((a,b)=>a-b);
    zes.forEach(z=>{ const zz=Math.max(z,K.zmin), c0=K.oro?null:1, cr=K.kr*Math.log(zz/K.z0), vm=cr*(c0||1)*K.vb, Iv=K.kI/((c0||1)*Math.log(zz/K.z0)), qp=(1+K.peak*Iv)*0.5*K.rho*vm*vm/1000, qpP=qpAt(K,z);
      body.push(P([run("ze = "+f3(z)+" м",{bold:true,size:20,color:"1F2A37"})],{spacing:{before:120,after:40},keepNext:true}));
      body.push(...formula("cr","kr·ln(max(z; zmin)/z0)",`${fmt(K.kr,4)}·ln(${f3(zz)}/${f3(K.z0)})`,fmt(cr,4),"п. 4.3.2(1), ф. (4.4)"));
      if(c0) { body.push(...formula("vm","cr·c0·vb",`${fmt(cr,4)}·1·${f2(K.vb)}`,f3(vm)+" м/с","п. 4.3.1(1), ф. (4.3)"));
        body.push(...formula("Iv","ki/(c0·ln(max(z; zmin)/z0))",`${f2(K.kI,1)}/(1·ln(${f3(zz)}/${f3(K.z0)}))`,fmt(Iv,4),"п. 4.4(1), ф. (4.7)"));
        body.push(...formula("qp","[1 + 7·Iv]·½·ρ·vm²",`[1 + 7·${fmt(Iv,4)}]·0,5·${f2(K.rho)}·${f3(vm)}²/1000`,fmt(qp,4)+" кПа"+(Math.abs(qp-qpP)>1e-4?"  (программа: "+fmt(qpP,4)+")":"  ✓ совпадает с программой"),"п. 4.5(1), ф. (4.8)")); }
      else body.push(P("Орография учтена по прил. А.3: qp = "+fmt(qpP,4)+" кПа (значение программы).",{run:{size:19}})); });

    // ---- 3.2… по направлениям
    body.push(H("3.2. Как получаются зоны и давления (пункты норм)",2));
    [["Размеры b, d, h и параметр e.","b — размер здания поперёк ветра, d — вдоль ветра, h — высота (п. 7.2.2, рис. 7.4). Параметр e = min(b; 2h) задаёт размеры зон: на боковых стенах зона A — шириной e/5, B — до e, C — остальное (рис. 7.5); если e ≥ d, зоны только A и B. Наветренная стена — зона D, подветренная — E. Зоны кровли F, G, H, I, J (K, L, M, N у вальмовых) — по рис. 7.6–7.10 в долях e."],
     ["Опорная высота ze.","Стены — по рис. 7.4: при h ≤ b ze = h на всю высоту; при b < h ≤ 2b — две полосы (ze = b внизу, ze = h вверху); при h > 2b — несколько полос. Кровли — ze = h (верх здания), п. 7.2.3–7.2.8; у пристройки — своя высота."],
     ["Коэффициенты внешнего давления cpe.","Стены — табл. 7.1 по h/d (линейно между h/d = 0,25; 1; 5). Кровли: плоские — табл. 7.2, односкатные — табл. 7.3a/7.3b, двускатные — табл. 7.4a/7.4b, вальмовые — табл. 7.5, по углу ветра θ и уклону α с линейной интерполяцией. cpe,10 — для площадей ≥ 10 м², cpe,1 — для 1 м² (рис. 7.2, п. 7.2.1); для каркаса и прогонов принято cpe,10."],
     ["Сочетания знаков на кровле.","Если для зоны в таблице два значения (давление и отсос), рассматриваются оба. Для двускатной кровли при θ = 0° — четыре случая: F, G, H — вариант 1 или 2, I, J — вариант 1 или 2 (табл. 7.4a, прим. 1). Обозначение «1/2»: первая цифра — вариант для F, G, H, вторая — для I, J."],
     ["Коэффициент корреляции k.","Отсутствие корреляции давлений наветренной и подветренной сторон учитывается только для стен — НП.2.3.1.1 (к п. 5.3(5)): для стен D и E по п. 7.2.2(3), прим., k = 0,85 при h/d ≤ 1, k = 1 при h/d ≥ 5, между — линейно. Кровли и боковые стены — k = 1."],
     ["Внутреннее давление cpi.","Проёмы заранее не известны — рассматриваются оба значения +0,2 и −0,3 (п. 7.2.9(6), прим. 2), поэтому у каждого направления комбинации с cpi+ и cpi−; zi = ze (п. 7.2.9(7))."],
     ["Давление на поверхность.","w = cs·cd · qp(ze) · k · cpe − qp(zi) · cpi (ф. 5.1, 5.2); «+» — к поверхности, «−» — отсос; cs·cd = 1 (разд. 6)."]].forEach(([h,t])=>body.push(P([run(h+" ",{bold:true,size:19}),run(t,{size:19})],{spacing:{after:90}})));
    { const z=R.zones.find(z=>z.letter==="D"&&z.k&&z.k!==1)||R.zones[0]; if(z) body.push(note(`Пример: ${z.surf}, зона ${z.letter}, комбинация №1 (cpi = ${f2(K.cpiP,1)}): w = 1 · ${f3(z.qp)} · ${f2(z.k||1)} · ${f2(z.cpe[0])} − ${f3(z.qpzi||z.qp)} · ${f2(K.cpiP,1)} = ${f3(z.w[0])} кПа.`)); }
    body.push(H("3.3. Давление по зонам для каждого направления ветра",2));
    body.push(P("Для каждого направления: размеры b, d, h, e, план с зонами и таблица — ze, qp, cpe с источником, k и w по каждой комбинации.",{run:{size:19}}));
    let ci=0;
    for(const Pp of R.per){ ci++; const c=S.cases.find(x=>x.id===Pp.M.c.id)||Pp.M.c, G0=Pp.M.Gs[0], tag=Pp.M.tag, cb=R.combos.filter(x=>x.tag===tag);
      say(`Ветер: направление ${ci} из ${R.per.length}`); body.push(new Paragraph({children:[new PageBreak()]}));
      body.push(H(`3.3.${ci}. ${caseName(c)} (${tag})`,3));
      body.push(table(["b — поперёк ветра","d — вдоль ветра","h (опорная)","h/d","e = min(b; 2h)","Случай рис. 7.4"],[[f2(G0.b)+" м",f2(G0.d)+" м",f2(G0.hW)+" м",f3(G0.hd),f2(G0.e)+" м",G0.hW<=G0.b?"h ≤ b: ze = h":G0.hW<=2*G0.b?"b < h ≤ 2b":"h > 2b"]],[2000,2000,2000,1500,2000,3500]));
      try{ S.curCase=c.id; S.mode="wind"; S.view="plan"; S.cmode="zone"; S.lbl="w"; const im=await svgPng(planSVG(computeCase(c)),1100); if(im){ body.push(image(im,900,420)); body.push(cap(`Рис. 3.${ci}. ${caseName(c)}: зоны, подписи — w, кПа`)); } }catch(err){ console.warn(err); }
      const roofs=Pp.M.Gs.flatMap(g=>g.roofs||[]);
      const src=z=>{ if(/^Кровля/.test(z.surf)){ const r=roofs.find(r=>z.surf.includes(r.name)); return r?(r.tname||"")+(r.theta!=null&&!/θ/.test(r.tname||"")?", θ = "+r.theta+"°":"")+(r.alpha!=null&&r.kind!=="flat"?", α = "+f2(r.alpha,1)+"°":""):"кровля"; } return "табл. 7.1, h/d = "+f3(z.hd); };
      const head=["Поверхность","Зона","ze, м","qp, кПа","cpe","Источник cpe","k",...cb.map(x=>`№${x.n}\n${x.sc} ${x.cpi.replace("cpi","cpi ")}`)];
      const rows=R.zones.filter(z=>z.tag===tag).map(z=>{ const cv=[...new Set(cb.map(x=>f2(z.cpe[x.col])))].join(" / ");
        return [z.surf,z.letter,f2(z.ze),f3(z.qp),cv,src(z),z.k&&z.k!==1?f2(z.k):"1",...cb.map(x=>f3(z.w[x.col]))]; });
      body.push(P([run("Давление w, кПа, по зонам (столбцы — комбинации; cpi+ = "+f2(K.cpiP,1)+", cpi− = "+f2(K.cpiN,1)+"):",{size:18,italics:true,color:"555555"})],{keepNext:true,spacing:{before:120}}));
      body.push(table(head,rows,[1650,500,850,850,1000,1750,600,...cb.map(()=>850)],{size:cb.length>6?14:16,numFrom:7}));
    }

    // ---- 3.3 комбинации
    body.push(new Paragraph({children:[new PageBreak()]})); body.push(H("3.4. Комбинации (загружения) ветра",2));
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
      body.push(P([run("Как получено: ",{bold:true,size:19}),run(snowWhy(sc),{size:19})],{spacing:{after:80}}));
      body.push(table(["s наибольшая, кПа","s наименьшая, кПа"],[[f3(sc.smax),f3(sc.smin)]],[3000,3000],{size:17}));
      try{ S.mode="snow"; S.snowSc=i; S.view="plan"; const im=await svgPng(snowPlanSVG(),1100); if(im){ body.push(image(im,900,380)); body.push(cap(`Рис. 4.${i+1}. ${sc.name}: s, кПа`)); } }catch(err){ console.warn(err); }
    }

    // ===== ЧАСТЬ II: разложение на прогоны и колонны
    say("Нагрузки на элементы…"); body=body2; W=15138;
    body.push(P([run("ЧАСТЬ II",{size:20,bold:true,color:"777777"})],{spacing:{after:40}}));
    body.push(H("5. Разложение нагрузок на прогоны и колонны"));
    body.push(P([run("Грузовая полоса. ",{bold:true,size:19}),run("Колонна стены собирает нагрузку с полосы шириной B = половина шага слева + половина шага справа (у угла — половина шага). Прогон собирает нагрузку с полосы B = половина расстояния до соседнего прогона с каждой стороны (у карниза и конька — до края ската). Участок прогона — пролёт между рамами; у колонн — отметки низа и верха нагружаемой части стены.",{size:19})],{spacing:{after:90}}));
    body.push(P([run("Ветер. ",{bold:true,size:19}),run("q = Σ wi·Bi, кН/м: если полоса элемента попадает в несколько зон, давление каждой зоны умножается на ширину своей части полосы и складывается (в таблице — итоговая q и зоны, из которых она собрана). Прогоны — нагрузка по нормали к скату («+» — к кровле), колонны — горизонтально («+» — к зданию).",{size:19})],{spacing:{after:90}}));
    body.push(P([run("Снег. ",{bold:true,size:19}),run("q = s·b, кН/м, вниз; b — ширина грузовой полосы в плане. Где s меняется по пролёту (мешок), принято наибольшее значение на участке (отмечено *).",{size:19})],{spacing:{after:90}}));
    { const e1=(R.elems||[]).find(e=>e.type==="Колонна"), e2=(R.elems||[]).find(e=>e.type!=="Колонна");
      const ex=e=>e?`${e.type} ${e.el} (${String(e.surf).replace("Кровля: ","")}, комбинация №1): w = ${f3(e.w[0])} кПа, B = ${f3(e.B)} м → q = ${f3(e.w[0])} · ${f3(e.B)} = ${f3(e.q[0])} кН/м.`:"";
      body.push(note("Пример. "+ex(e1)+" "+ex(e2))); }
    let ei=0;
    for(const Pp of R.per){ ei++; const c=S.cases.find(x=>x.id===Pp.M.c.id)||Pp.M.c, tag=Pp.M.tag, cb=R.combos.filter(x=>x.tag===tag), els=(R.elems||[]).filter(e=>e.tag===tag);
      if(!els.length) continue; body.push(new Paragraph({children:[new PageBreak()]})); body.push(H(`5.${ei}. Ветер: ${caseName(c)} (${tag})`,2));
      body.push(table(["Элемент","Тип","Поверхность","Пролёт / отметки","B, м","Зоны",...cb.map(x=>`№${x.n}\n${x.sc} ${x.cpi.replace("cpi","cpi ")}`)],els.map(e=>[e.el,e.type,String(e.surf).replace("Кровля: ",""),e.span||(e.from!=null?f2(e.from)+"…"+f2(e.to)+" м":""),f3(e.B),String(e.zones||"").split(tag+".").join(""),...cb.map(x=>f3(e.q[x.col]))]),[1400,800,2000,1300,600,1500,...cb.map(()=>850)],{size:cb.length>6?14:15,numFrom:6})); }
    for(let i=0;i<A.schemes.length;i++){ const sc=A.schemes[i]; body.push(new Paragraph({children:[new PageBreak()]}));
      body.push(H(`5.${ei+i+1}. Снег: ${sc.tag} — ${sc.name}${snowAv(sc)?" (АВАРИЙНАЯ)":""}`,2));
      body.push(table(["Элемент","Кровля","Пролёт","b в плане, м","s, кПа","q, кН/м"],sc.q.map(({o,s,q,var:vr})=>[o.e.el,String(o.e.surf).replace("Кровля: ",""),o.e.span||"",f3(o.Bp),f3(s)+(vr?"*":""),f3(q)]),[2600,2600,1300,1600,1500,1500],{size:16,numFrom:3}));
      if(sc.q.some(x=>x.var)) body.push(P("* — s меняется по пролёту (мешок), принято наибольшее.",{run:{size:17,color:"555555"}}));
    }

    Object.assign(S,UI); render();
    say("Собираю документ…");
    const doc=new Document({features:{updateFields:true},creator:"Зоны ветрового давления",title:"Расчёт нагрузок: "+(projName()||""),
      styles:{default:{document:{run:{font:F,size:20}}},paragraphStyles:[
        {id:"Title",name:"Title",basedOn:"Normal",run:{font:F,size:40,bold:true},paragraph:{spacing:{before:0,after:240},keepNext:true}},
        {id:"Heading1",name:"Heading 1",basedOn:"Normal",next:"Normal",quickFormat:true,run:{font:F,size:30,bold:true,color:"1F2A37"},paragraph:{spacing:{before:120,after:120},keepNext:true,outlineLevel:0}},
        {id:"Heading2",name:"Heading 2",basedOn:"Normal",next:"Normal",quickFormat:true,run:{font:F,size:24,bold:true,color:"1F2A37"},paragraph:{spacing:{before:200,after:80},keepNext:true,outlineLevel:1}},
        {id:"Heading3",name:"Heading 3",basedOn:"Normal",next:"Normal",quickFormat:true,run:{font:F,size:21,bold:true,color:"2F6FED"},paragraph:{spacing:{before:140,after:60},keepNext:true,outlineLevel:2}}]},
      sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:850,bottom:850,left:850,right:850}}},headers:{default:new Header({children:[P([run("Расчёт нагрузок: "+(projName()||""),{size:16,color:"888888"})],{alignment:AlignmentType.RIGHT})]})},
        footers:{default:new Footer({children:[new Paragraph({alignment:AlignmentType.CENTER,children:[run("Стр. ",{size:16,color:"888888"}),new TextRun({children:[PageNumber.CURRENT],font:F,size:16,color:"888888"}),run(" из ",{size:16,color:"888888"}),new TextRun({children:[PageNumber.TOTAL_PAGES],font:F,size:16,color:"888888"})]})]})},
        children:body1},
        {properties:{page:{size:{width:11906,height:16838,orientation:PageOrientation.LANDSCAPE},margin:{top:850,bottom:850,left:850,right:850}}},headers:{default:new Header({children:[P([run("Расчёт нагрузок: "+(projName()||""),{size:16,color:"888888"})],{alignment:AlignmentType.RIGHT})]})},
        footers:{default:new Footer({children:[new Paragraph({alignment:AlignmentType.CENTER,children:[run("Стр. ",{size:16,color:"888888"}),new TextRun({children:[PageNumber.CURRENT],font:F,size:16,color:"888888"}),run(" из ",{size:16,color:"888888"}),new TextRun({children:[PageNumber.TOTAL_PAGES],font:F,size:16,color:"888888"})]})]})},
        children:body2}]});
    return await Packer.toBlob(doc); };
  document.addEventListener("click",async e=>{ const b=e.target.closest("[data-act=projDocx]"); if(!b) return; e.stopImmediatePropagation(); if(b.disabled) return; b.disabled=true;
    try{ const blob=await projDocx(t=>toast(t)); const nm=String(projName()||"здание").replace(/[\\/:*?"<>|«»]/g,"").replace(/\s+/g,"_").slice(0,60); await doDownload("Расчёт_нагрузок_"+nm+".docx",blob,"Готово. "); }
    catch(err){ console.error(err); toast("Word не собрался: "+(err.message||err),true); } finally{ b.disabled=false; } },true);
})();
