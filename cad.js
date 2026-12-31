// =====================================================================================
//  Интерфейс «САПР» (вариант 3): лента по типу объекта, навигатор проекта, свойства,
//  четыре вида (3D · план · разрез · развёртка), таблицы, «Нормы объекта» и журнал расчёта.
//  Расчётное ядро не меняется: окно собирается из тех же функций, что и прежний интерфейс
//  (sideBuilding, planSVG, view3d, sectionSVG, wallElevations, viewLoads, snowPlanSVG …).
//  Прежний интерфейс остаётся: «Вид → Прежний интерфейс» (S.ui = "classic").
// =====================================================================================
(function(){
const TYO=NORMS.val("o.types"), TYPES=TYO.TYPES, CATS=TYO.CATS, ITEMS=NORMS.val("o.items");
const TY=Object.fromEntries(TYPES.map(t=>[t.k,t]));
const CAD=window.CAD={dlg:null,dlgK:null,dlgSub:null,pz:{},pzs:{}};
const isCad=()=>S.ui!=="classic";
const renderClassic=window.render, initPZClassic=window.initPZ, savePZClassic=window.savePZ;
const STRUCT=new Set(TYPES.filter(t=>t.cat!=="bld").map(t=>t.k));

// ---------- тип объекта: выбранный в диалоге или определённый по модели ----------
function guessType(){
  if(S.mode==="posts"){ const p=(S.posts||[])[0]||{};
    if(p.kind==="canopy") return p.ctype==="mono"?"canMono":"canDuo";
    if(p.kind) return TY[p.kind]?p.kind:"fwall";
    return p.sec==="pipe"?"pipe":p.sec==="lat"?"lat":"post"; }
  const B=S.blocks||[]; if(!B.length) return "flat";
  if(B.length>1){ const hs=new Set(B.map(b=>+b.h)), rs=new Set(B.map(b=>b.roof));
    if(hs.size===1&&rs.size===1&&/^gable/.test(B[0].roof)) return "msGable";
    if(hs.size===1&&rs.size===1&&B[0].roof==="mono") return "msMono";
    return B.some(b=>b.roof!==B[0].roof)?"annex":"step"; }
  const b=B[0], r=b.roof;
  if(r==="flat") return b.eave==="parapet"?"flatPar":"flat";
  if(r==="mono") return "mono"; if(/^gable/.test(r)) return "gable"; if(r==="hip") return "hip"; if(/^vault/.test(r)) return "vault"; return "flat"; }
function objType(){ const g=guessType(); if(S.otype&&TY[S.otype]&&STRUCT.has(S.otype)&&STRUCT.has(g)) return TY[S.otype]; return TY[g]; }
window.objType=objType;

// ---------- признаки модели → какие пункты норм применяются ----------
function objTags(){ const T=new Set(["site"]);
  if(S.mode==="posts"){ (S.posts||[]).forEach(p=>{ if(p.kind==="canopy") T.add("canopy"); else if(p.kind==="fwall"||p.kind==="sign") T.add("fwall"); else if(p.kind) T.add(p.kind);
      else { T.add(p.sec==="pipe"?"pipe":p.sec==="lat"?"lat":"post"); if(p.sec==="pipe"||p.sec==="poly") T.add("post"); } }); }
  else { T.add("bld"); const B=S.blocks||[];
    B.forEach(b=>{ const a=Math.abs(+b.alpha||0), r=b.roof;
      if(r==="flat"||((r==="mono"||r==="hip")&&a<5)){ T.add("flat"); if(b.eave==="parapet") T.add("parapet"); }
      else if(r==="mono") T.add("mono"); else if(/^gable/.test(r)) T.add("gable"); else if(r==="hip") T.add("hip"); else if(/^vault/.test(r)) T.add("vault"); });
    try{ if(S.cases.some(c=>computeCase(c).some(G=>G.zones.some(z=>z.ms&&z.ms.on)))) T.add("mspan"); }catch(_){}
    if((S.site||{}).layer&&(S.site||{}).layer!=="one") T.add("layers");
    try{ const A=snowAll(), sn=snowSt(); T.add("snow");
      A.schemes.forEach(sc=>{ if(sc.acc) T.add("sAcc"); else if(sc.ad) T.add("sAd");
        const k=sc.kind; if(k==="g") T.add("sGable"); if(k==="v") T.add("sValley"); if(k==="cyl") T.add("sCyl"); if(k==="d") T.add("sStep"); if(k==="p"||k==="o") T.add("sDrift"); });
      if(B.some(b=>b.roof==="mono")) T.add("sMono"); if(B.some(b=>/^gable|hip/.test(b.roof))) T.add("sGable"); if(B.some(b=>/^vault/.test(b.roof))) T.add("sCyl");
      if(sn.over==="yes") T.add("sOver"); if(sn.guard==="yes") T.add("sGuard"); if((+sn.period||50)!==50) T.add("sPer"); }catch(_){} }
  if((S.site||{}).oro&&(S.site||{}).oro!=="no") T.add("oro");
  return T; }
// признаки для превью в диалоге (до создания объекта)
function typeTags(k){ const t=TY[k], T=new Set(["site"]); if(!t) return T;
  if(t.cat==="bld"){ ["bld","snow"].forEach(x=>T.add(x));
    const m={flat:["flat"],flatPar:["flat","parapet","sDrift"],mono:["mono","sMono"],gable:["gable","sGable"],hip:["hip","sGable"],vault:["vault","sCyl"],msGable:["gable","mspan","sGable","sValley"],msMono:["mono","mspan","sMono","sValley"],annex:["mono","gable","sStep","sAcc","sMono","sGable"],step:["flat","sStep","sAcc"]}[k]||[];
    m.forEach(x=>T.add(x)); T.add("sAd"); }
  else { const m={canMono:"canopy",canDuo:"canopy",fwall:"fwall",sign:"fwall",post:"post",pipe:"pipe",lat:"lat",sphere:"sphere",flag:"flag",bridge:"bridge"}[k]; T.add(m); if(k==="pipe") T.add("post"); }
  return T; }

// ---------- значки типов: аксонометрия по геометрии ----------
function iso(x,y,z){ return [(x-y)*0.866,(x+y)*0.5-z]; }
function poly(pts,fill,st){ return `<polygon points="${pts.map(p=>iso(...p).map(v=>v.toFixed(2)).join(",")).join(" ")}" fill="${fill}" stroke="${st||"#33475f"}" stroke-width="0.06" stroke-linejoin="round"/>`; }
const CW="#dfe6ee", CS="#c3ceda", CR="#f1d27a", CR2="#e7bd58", CK="#9db6d3";
function boxF(x0,y0,x1,y1,z0,z1,top){ return poly([[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1]],CS)+poly([[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]],CW)+(top===false?"":poly([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],top||CR)); }
function gableF(x0,y0,x1,y1,h,r){ const ym=(y0+y1)/2; return poly([[x0,y0,h],[x1,y0,h],[x1,ym,h+r],[x0,ym,h+r]],CR2)+poly([[x1,y0,0],[x1,y1,0],[x1,y1,h],[x1,ym,h+r],[x1,y0,h]],CS)+poly([[x0,y1,0],[x1,y1,0],[x1,y1,h],[x0,y1,h]],CW)+poly([[x0,ym,h+r],[x1,ym,h+r],[x1,y1,h],[x0,y1,h]],CR); }
function monoF(x0,y0,x1,y1,h,r){ return poly([[x1,y0,0],[x1,y1,0],[x1,y1,h],[x1,y0,h+r]],CS)+poly([[x0,y1,0],[x1,y1,0],[x1,y1,h],[x0,y1,h]],CW)+poly([[x0,y0,h+r],[x1,y0,h+r],[x1,y1,h],[x0,y1,h]],CR); }
function tyIcon(k,W){ W=W||64; let s="";
  const L=5,D=3,H=1.8;
  switch(k){
    case "flat": s=boxF(0,0,L,D,0,H); break;
    case "flatPar": s=boxF(0,0,L,D,0,H)+poly([[0.25,0.25,H],[L-0.25,0.25,H],[L-0.25,D-0.25,H],[0.25,D-0.25,H]],CR2)+poly([[0.25,0.25,H],[L-0.25,0.25,H],[L-0.25,0.25,H+0.25],[0.25,0.25,H+0.25]],CS); break;
    case "mono": s=monoF(0,0,L,D,H,0.9); break;
    case "gable": s=gableF(0,0,L,D,H,0.9); break;
    case "hip": { const r=0.9, ym=D/2; s=poly([[1,ym,H+r],[L-1,ym,H+r],[L,0,H],[0,0,H]],CR2)+poly([[L,0,0],[L,D,0],[L,D,H],[L,0,H]],CS)+poly([[0,D,0],[L,D,0],[L,D,H],[0,D,H]],CW)+poly([[L-1,ym,H+r],[L,0,H],[L,D,H]],CR2)+poly([[0,D,H],[L,D,H],[L-1,ym,H+r],[1,ym,H+r]],CR); break; }
    case "vault": { const n=8, f=1.1; s=poly([[L,0,0],[L,D,0],...Array.from({length:n+1},(_,i)=>[L,D-D*i/n,H+f*Math.sin(Math.PI*(1-i/n))])],CS)+poly([[0,D,0],[L,D,0],[L,D,H],[0,D,H]],CW);
      for(let i=0;i<n;i++){ const y0=D*i/n,y1=D*(i+1)/n,z0=H+f*Math.sin(Math.PI*y0/D),z1=H+f*Math.sin(Math.PI*y1/D); s+=poly([[0,y0,z0],[L,y0,z0],[L,y1,z1],[0,y1,z1]],i<n/2?CR2:CR); } break; }
    case "msGable": for(let i=0;i<3;i++) s+=gableF(0,i*1.4,L,(i+1)*1.4,H,0.55); break;
    case "msMono": for(let i=0;i<3;i++) s+=monoF(0,i*1.4,L,(i+1)*1.4,H,0.6); break;
    case "annex": s=boxF(0,0,L,2,0,2.6,false)+gableF(0,0,L,2,2.6,0.5)+monoF(0,2,L,3.4,1.4,0.4); break;
    case "step": s=boxF(0,0,L,1.8,0,2.8)+boxF(0,1.8,L,3.4,0,1.3); break;
    case "canMono": s=[[0.4,0.4],[L-0.4,0.4],[0.4,D-0.4],[L-0.4,D-0.4]].map(([x,y])=>poly([[x,y,0],[x+0.12,y,0],[x+0.12,y,H],[x,y,H]],"#8a9bb0")).join("")+poly([[0,0,H+0.5],[L,0,H+0.5],[L,D,H-0.1],[0,D,H-0.1]],CR); break;
    case "canDuo": s=[[0.4,0.4],[L-0.4,0.4],[0.4,D-0.4],[L-0.4,D-0.4]].map(([x,y])=>poly([[x,y,0],[x+0.12,y,0],[x+0.12,y,H],[x,y,H]],"#8a9bb0")).join("")+poly([[0,0,H],[L,0,H],[L,D/2,H+0.6],[0,D/2,H+0.6]],CR2)+poly([[0,D/2,H+0.6],[L,D/2,H+0.6],[L,D,H],[0,D,H]],CR); break;
    case "fwall": s=boxF(0,1.3,L,1.55,0,1.4,CS); break;
    case "sign": s=boxF(2.2,1.4,2.45,1.65,0,1.6,CS)+boxF(0.6,1.6,4.2,1.75,1.6,3,CS); break;
    case "post": s=boxF(2.2,1.2,2.4,1.9,0,3.4,CS)+boxF(1.9,1.4,2.7,1.5,0,3.4,CS); break;
    case "pipe": { const n=12,r=0.55,cx=2.3,cy=1.5; for(let i=0;i<n;i++){ const a0=Math.PI*(-0.25+i/n), a1=Math.PI*(-0.25+(i+1)/n); s+=poly([[cx+r*Math.cos(a0),cy+r*Math.sin(a0),0],[cx+r*Math.cos(a1),cy+r*Math.sin(a1),0],[cx+r*Math.cos(a1),cy+r*Math.sin(a1),3.6],[cx+r*Math.cos(a0),cy+r*Math.sin(a0),3.6]],i%2?CS:CW,"#7f93aa"); } break; }
    case "lat": { const b=1.2; [[1.6,0.9],[1.6+b,0.9],[1.6,0.9+b],[1.6+b,0.9+b]].forEach(([x,y])=>s+=boxF(x,y,x+0.08,y+0.08,0,3.6,CS)); for(let z=0;z<3.6;z+=0.9) s+=`<line x1="${iso(1.6,0.9+b,z)[0]}" y1="${iso(1.6,0.9+b,z)[1]}" x2="${iso(1.6+b,0.9+b,z+0.9)[0]}" y2="${iso(1.6+b,0.9+b,z+0.9)[1]}" stroke="#33475f" stroke-width="0.06"/>`; break; }
    case "sphere": { const c=iso(2.5,1.5,2.2); s=boxF(2.42,1.42,2.58,1.58,0,1.4,CS)+`<circle cx="${c[0]}" cy="${c[1]}" r="1.05" fill="${CK}" stroke="#33475f" stroke-width="0.06"/><ellipse cx="${c[0]-0.3}" cy="${c[1]-0.35}" rx="0.3" ry="0.2" fill="#fff" opacity=".6"/>`; break; }
    case "flag": s=boxF(1.5,1.5,1.62,1.62,0,4,CS)+poly([[1.56,1.56,3.9],[4.3,1.56,3.7],[4.3,1.56,2.6],[1.56,1.56,2.8]],"#e4705f"); break;
    case "bridge": s=boxF(0.6,1.1,0.9,2.1,0,1.4,CS)+boxF(4.1,1.1,4.4,2.1,0,1.4,CS)+boxF(-0.3,1,L+0.3,2.2,1.4,1.9,CR); break;
    default: s=boxF(0,0,L,D,0,H);
  }
  const m=s.match(/-?\d+(\.\d+)?,-?\d+(\.\d+)?/g)||["0,0"], P=m.map(t=>t.split(",").map(Number)), xs=P.map(p=>p[0]), ys=P.map(p=>p[1]);
  const x0=Math.min(...xs)-0.3, x1=Math.max(...xs)+0.3, y0=Math.min(...ys)-1.3, y1=Math.max(...ys)+0.3;
  return `<svg viewBox="${x0} ${y0} ${x1-x0} ${y1-y0}" width="${W}" height="${W*0.8}" aria-hidden="true">${s}</svg>`; }
window.tyIcon=tyIcon;

// ---------- мелкие значки ленты ----------
const RI={
  new:`<rect x="6" y="3" width="17" height="22" fill="#fff" stroke="currentColor"/><path d="M17 3v6h6" fill="none" stroke="currentColor"/><path d="M11 16h8M15 12v8" stroke="#e8951c" stroke-width="2"/>`,
  open:`<path d="M3 8h9l2 2h11v14H3z" fill="#fde8b5" stroke="currentColor"/>`,
  save:`<rect x="5" y="4" width="20" height="21" fill="#dbe7f5" stroke="currentColor"/><rect x="9" y="4" width="11" height="7" fill="#fff" stroke="currentColor"/><rect x="9" y="16" width="12" height="9" fill="#fff" stroke="currentColor"/>`,
  undo:`<path d="M9 9H19a5 5 0 0 1 0 10H11" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 4 5 9l5 5" fill="none" stroke="currentColor" stroke-width="2"/>`,
  redo:`<path d="M21 9H11a5 5 0 0 0 0 10h8" fill="none" stroke="currentColor" stroke-width="2"/><path d="m20 4 5 5-5 5" fill="none" stroke="currentColor" stroke-width="2"/>`,
  site:`<circle cx="15" cy="11" r="6.5" fill="#dbe7f5" stroke="currentColor"/><circle cx="15" cy="11" r="2" fill="#d9574a"/><path d="M15 17.5V25M9 25h12" stroke="currentColor"/>`,
  type:`<path d="M4 20 15 26 26 20V11L15 5 4 11Z" fill="#dbe7f5" stroke="currentColor"/><path d="M4 11 15 17 26 11M15 17v9" fill="none" stroke="currentColor"/>`,
  block:`<rect x="4" y="9" width="14" height="15" fill="#dbe7f5" stroke="currentColor"/><rect x="18" y="14" width="8" height="10" fill="#fff" stroke="currentColor"/><path d="M22 3v8M18 7h8" stroke="#e8951c" stroke-width="2"/>`,
  dxfin:`<rect x="5" y="4" width="20" height="22" fill="#fff4e0" stroke="#c26b0a"/><path d="M15 9v10M10 14l5 5 5-5" fill="none" stroke="#c26b0a" stroke-width="2"/>`,
  dir:`<circle cx="15" cy="14" r="10" fill="none" stroke="currentColor"/><path d="M15 4 19 14 15 12 11 14Z" fill="#d9574a"/>`,
  cpi:`<rect x="5" y="7" width="20" height="16" fill="#fff" stroke="currentColor"/><path d="M10 15h10M15 10v10" stroke="#d9574a" stroke-width="2"/>`,
  zones:`<rect x="4" y="6" width="22" height="17" fill="#f6d77f" stroke="currentColor"/><rect x="4" y="6" width="6" height="5" fill="#e45d7a"/><rect x="10" y="6" width="10" height="5" fill="#f0a04b"/><rect x="20" y="6" width="6" height="5" fill="#e45d7a"/>`,
  wq:`<path d="M5 25V4M5 25h20" stroke="currentColor"/><path d="M7 22c5-1 9-5 11-16" fill="none" stroke="#2f6fd0" stroke-width="2"/>`,
  elem:`<path d="M5 24V8M25 24V8M5 8l20-3" stroke="currentColor" stroke-width="2.4"/><path d="M8 8v4M12 7v4M16 6.5v4M20 6v4" stroke="#e8951c" stroke-width="1.5"/>`,
  heat:`<rect x="4" y="5" width="22" height="18" fill="#fff" stroke="currentColor"/><path d="M7 20V9M12 20V11M17 20V7M22 20V13" stroke="#d9574a" stroke-width="2.5"/>`,
  sec:`<path d="M4 24V12l22-4v16" fill="none" stroke="currentColor" stroke-width="2"/><path d="M2 6h26" stroke="#d9574a" stroke-dasharray="3 2"/>`,
  snow:`<path d="M15 3v22M5 9l20 10M25 9 5 19" stroke="currentColor" stroke-width="2"/>`,
  mu:`<path d="M4 24h22M4 24V4" stroke="#6b7280"/><path d="M5 10h10l9 13" fill="none" stroke="currentColor" stroke-width="2"/>`,
  drift:`<path d="M3 24h24" stroke="#6b7280"/><path d="M3 24V16Q15 18 27 10V24Z" fill="#dbe7f5" stroke="currentColor"/>`,
  calc:`<rect x="6" y="3" width="18" height="23" rx="2" fill="#dbe7f5" stroke="currentColor"/><rect x="9" y="6" width="12" height="5" fill="#fff" stroke="currentColor"/><path d="M10 15h2M14 15h2M18 15h2M10 19h2M14 19h2M18 19h2M10 23h2M14 23h2M18 23h2" stroke="currentColor" stroke-width="1.6"/>`,
  xls:`<rect x="5" y="4" width="20" height="22" fill="#e7f5ec" stroke="#15803d"/><path d="M10 10l10 10M20 10 10 20" stroke="#15803d" stroke-width="2"/>`,
  xchk:`<rect x="5" y="4" width="20" height="22" fill="#e7f5ec" stroke="#15803d"/><path d="m9 15 4 4 8-9" fill="none" stroke="#15803d" stroke-width="2"/>`,
  dxf:`<rect x="5" y="4" width="20" height="22" fill="#fff4e0" stroke="#c26b0a"/><text x="15" y="19" font-size="8" font-weight="700" text-anchor="middle" fill="#c26b0a" font-family="sans-serif">DXF</text>`,
  lira:`<path d="M5 25V8l10-4 10 4v17" fill="#fff" stroke="currentColor"/><path d="M5 14h20M15 4v21" stroke="currentColor"/>`,
  book:`<path d="M4 6c4-2 8-2 11 1 3-3 7-3 11-1v18c-4-2-8-2-11 1-3-3-7-3-11-1Z" fill="#fff" stroke="currentColor"/><path d="M15 7v18" stroke="currentColor"/>`,
  help:`<circle cx="15" cy="14" r="10" fill="#dbe7f5" stroke="currentColor"/><text x="15" y="19" font-size="13" font-weight="700" text-anchor="middle" fill="currentColor" font-family="sans-serif">?</text>`,
  grid4:`<rect x="4" y="4" width="10" height="9" fill="#fff" stroke="currentColor"/><rect x="16" y="4" width="10" height="9" fill="#fff" stroke="currentColor"/><rect x="4" y="15" width="10" height="9" fill="#fff" stroke="currentColor"/><rect x="16" y="15" width="10" height="9" fill="#fff" stroke="currentColor"/>`,
  grid1:`<rect x="4" y="4" width="22" height="20" fill="#fff" stroke="currentColor"/><path d="M4 9h22" stroke="currentColor"/>`,
  table:`<rect x="4" y="5" width="22" height="19" fill="#fff" stroke="currentColor"/><path d="M4 10h22M4 15h22M4 20h22M11 5v19" stroke="currentColor"/>`,
  norms:`<rect x="6" y="3" width="18" height="23" fill="#fff" stroke="currentColor"/><path d="m9 9 2 2 3-4M9 16l2 2 3-4M16 9h5M16 16h5" fill="none" stroke="#15803d" stroke-width="1.6"/>`,
  classic:`<rect x="4" y="5" width="22" height="19" fill="#fff" stroke="currentColor"/><rect x="4" y="5" width="6" height="19" fill="#dbe7f5" stroke="currentColor"/>`,
  theme:`<circle cx="15" cy="14" r="9" fill="#fff" stroke="currentColor"/><path d="M15 5a9 9 0 0 1 0 18Z" fill="currentColor"/>`,
  posts:`<path d="M9 25V5M21 25V5" stroke="currentColor" stroke-width="3"/><path d="M5 25h20" stroke="currentColor"/>`,
  anim:`<path d="M4 9h13a3 3 0 1 0-3-3M4 15h18a3 3 0 1 1-3 3M4 21h9" fill="none" stroke="#2f6fd0" stroke-width="2"/>`
};
const ri=k=>`<svg class="ri" viewBox="0 0 30 28" aria-hidden="true">${RI[k]||""}</svg>`;
const rb=(k,t,act,o={})=>`<button class="rb ${o.on?"on":""} ${o.cls||""}" data-act="${act}"${o.v!=null?` data-v="${esc(String(o.v))}"`:""}${o.m!=null?` data-m="${esc(String(o.m))}"`:""}${o.k!=null?` data-k="${esc(String(o.k))}"`:""} title="${esc(o.title||t.replace(/­|<[^>]+>/g," "))}"${o.dis?" disabled":""}>${ri(k)}<span>${t}</span></button>`;
const rg=(lbl,bts)=>`<div class="rg"><div class="bt">${bts}</div><div class="gl">${lbl}</div></div>`;

// ---------- вкладки ленты ----------
function tabsOf(){ const st=S.mode==="posts"||STRUCT.has(objType().k);
  return [["home","Главная"],["proj","Проекты"],["site","Площадка"],...(st?[["posts","Сооружения"]]:[["building","Геометрия"],["wind","Ветер"],["snow","Снег"],["res","Результаты"]]),["out","Выгрузка"],["view","Вид"]]; }
function curTab(){ const T=tabsOf().map(t=>t[0]); if(S.rtab&&T.includes(S.rtab)) return S.rtab; const k=secOf(); return T.includes(k)?k:T.includes("site")?"site":T[1]; }
function goTab(k){ S.rtab=k; S.selZone=null; S.selEl=null; const st=S.mode==="posts";
  if(["site","building","wind","snow","posts","out"].includes(k)){ goSec(k); S.pop=true; if(st){ S.mode="posts"; S.side=k==="site"?"site":"posts"; } }
  else if(k==="res"){ if(S.mode==="snow"){} else goSec("wind"); S.pop=true; S.tblFull=true; }
  if(k!=="res") S.tblFull=false; }
function ribbon(){ const k=curTab(), t=objType(), c=curCase(), snow=S.mode==="snow";
  const tyB=rb("type",`Тип объекта<br><b>${esc(shortT(t))}</b>`,"cadNew",{title:"Тип объекта: "+t.n+" — выбрать другой",cls:"wide"});
  const io=rg("Проект",rb("new","Новый объект","cadNew")+rb("open","Открыть","openJson")+rb("save","Сохранить","saveJson"));
  const ed=rg("Правка",rb("undo","Отменить","undo",{dis:!HIST.u.length,title:"Отменить (Ctrl+Z)"})+rb("redo","Вернуть","redo",{dis:!HIST.r.length,title:"Вернуть (Ctrl+Y)"}));
  const ref=rg("Справка",rb("book","Методо­логия","sec",{v:"method"})+rb("xls","Расчёт здания Word","projDocx",{title:"Расчёт нагрузок только для текущего здания в Word: исходные данные, qp с подстановкой, зоны и w по направлениям, комбинации и отбор для ЛИРА, нагрузки на элементы, снег"})+rb("xls","Методология Word","methDocx",{title:"Скачать всю методологию в Word (.docx): примеры по пунктам норм, формулы, ссылки, таблицы, рисунки, сверка с программой"})+rb("help","Инструк­ция","sec",{v:"help"}));
  const xl=rg("Расчёт",rb("xls","Excel","dlBook",{title:"Скачать расчёт Excel с формулами"})+rb("xchk","Сверка Excel","pickRes",{title:"Сверить с пересчитанным Excel"})+rb("lira","Сверка ЛИРА","liraIn",{title:"Сверить с ЛИРА-САПР (.txt)"})+(LIRA?rb("table","Итог ЛИРА","view",{v:"lira",on:S.view==="lira",title:"Результат сверки с ЛИРА"}):""));
  let R="";
  const opB=S.mode==="posts"?"":rg("Загружения ветра",rb("norms",S.opt&&S.opt.on?`Сокращено: ${optAnalyze().keep.length} из ${calcAll().combos.length}`:"Сократить загру­жения","cadOpt",{on:!!(S.opt&&S.opt.on),title:"Оставить только комбинации, которые дают крайние усилия в элементах и рамах (с допуском)"})+rb("table","Набор для ЛИРА","cadTT",{v:"opt",on:S.tt==="opt"}));
  if(k==="proj") R=rg("Проект",rb("new","Новый объект","cadNew")+rb("open","Открыть файл…","openJson")+rb("save","Сохранить в файл","saveJson"))+rg("База проектов",rb("save","Сохранить в базу","libSave",{title:"Сохранить текущий проект с настройками в базу проектов (на сайте — общая база)"})+rb("table","Обновить список","libList",{title:"Заново загрузить список проектов"}));
  else if(k==="home") R=io+rg("Файлы",rb("dxfin","План DXF","dxfIn")+rb("xls","Excel","dlBook"))+ed+rg("Объект",tyB)+ref+rg("Поиск",rb("help","Найти команду","pal",{title:"Ctrl+K"}));
  else if(k==="site") R=rg("Объект",tyB)+rg("Площадка",rb("site","Ветровой район","cadGo",{v:"site",k:"site.zone",title:"Ветровой район и местность"})+rb("snow","Снеговой район","cadGo",{v:"site",k:"snow.region"}))+rg("Внутреннее давление",rb("cpi","cpi","cadGo",{v:"wind",k:"site.cpi",title:"Коэффициент внутреннего давления cpi (п. 7.2.9)"}));
  else if(k==="building") R=rg("Объект",tyB)+rg("Геометрия",rb("block","Корпус +","bAdd",{title:"Добавить корпус"})+rb("dxfin","План DXF","dxfIn",{title:"Загрузить план из DXF"}))+rg("Вид",rb("sec","Разрез","cadMax",{v:S.vpMax==="sec"?"":"sec",on:S.vpMax==="sec",title:"Разрез на весь центр (ещё раз — четыре вида)"})+rb("zones","План","cadMax",{v:S.vpMax==="plan"?"":"plan",on:S.vpMax==="plan",title:"План на весь центр (ещё раз — четыре вида)"})+rb("grid1","3D","cadMax",{v:S.vpMax==="3d"?"":"3d",on:S.vpMax==="3d"}));
  else if(k==="wind") R=rg("Объект",tyB)+rg("Ветер",rb("dir","Направ­ления ▾","cadMenu",{v:"dirs",on:CAD.menu==="dirs",title:"Включить или выключить направления ветра"})+rb("cpi","cpi","cadGo",{v:"wind",k:"site.cpi",title:"Коэффициент внутреннего давления cpi (п. 7.2.9)"})+rb("zones","Зоны","cmode",{v:"zone",on:(S.cmode||"zone")==="zone",title:"Цвет зон по буквам"})+rb("wq","Цвет по w","cmode",{v:"w",on:S.cmode==="w",title:"Цвет зон по давлению w"}))
    +rg("Подписи на плане",[["letter","Буквы","zones"],["cpe","cpe","cpi"],["w","w, кПа","wq"],["q","q, кН/м","elem"]].map(([v,t,ic])=>rb(ic,t,"lbl",{v,on:(S.lbl||"letter")===v,title:"Подписи на плане: "+t})).join(""))+rg("Элементы",rb("heat","Карта q","heat",{on:!!S.heat,title:"Цвет колонн и прогонов по max |q|"})+rb("sec","Эпюра w","epure",{on:S.epure!==false,title:"Эпюра w на разрезе"})+rb("wq","Стрелки 3D","arr3",{on:S.arr3!==false,title:"Стрелки давления в 3D"}))+rg("Вид",rb("anim",S.anim?"Стоп":"Обтекание","anim",{on:!!S.anim}))+xl;
  else if(k==="snow") R=rg("Объект",tyB)+rg("Снег",rb("snow","Район sk","cadGo",{v:"site",k:"snow.region",title:"Снеговой район и sk — на вкладке «Площадка»"})+rb("mu","Схемы ▾","cadMenu",{v:"snowsc",on:CAD.menu==="snowsc",title:"Выбрать схему снега"})+rb("drift","q на прогонах","lbl",{v:S.lbl==="q"?"letter":"q",on:S.lbl==="q"}))+rg("Выгрузка",rb("dxf","DXF снега","dxfOut",{m:"snow"})+rb("xls","Excel","dlBook"));
  else if(k==="res") R=rg("Объект",tyB)+opB+rg("Таблицы",rb("table","Зоны","cadTT",{v:"zones",on:S.tt==="zones"||!S.tt})+rb("elem","Комбинации и элементы","cadTT",{v:"loads",on:S.tt==="loads"})+rb("snow","Снег","cadTT",{v:"snow",on:S.tt==="snow"})+rb("norms","Проверки","cadTT",{v:"chk",on:S.tt==="chk"}))+xl;
  else if(k==="posts") R=rg("Объект",tyB)+rg("Добавить",rb("posts","Стойка","pAdd")+rb("type","Навес","pAdd",{k:"canopy"})+Object.entries(OBJ_KINDS).map(([kk,tt])=>rb("block",tt.split(/[ ,]/)[0],"pAdd",{k:kk,title:tt})).join(""))+rg("Выгрузка",rb("dxf","DXF","dxfOut")+rb("xls","Excel","dlBook"));
  if(k==="out") R=rg("Объект",tyB)+opB+rg("DXF для ЛИРА-САПР",(S.mode==="posts"?rb("dxf","DXF соору­жений","dxfOut"):rb("dxf","DXF ветра","dxfOut",{m:"wind"})+rb("dxf","DXF снега","dxfOut",{m:"snow"})))+xl+(S.mode==="posts"?"":rg("Отчёт",rb("xls","Расчёт здания Word","projDocx",{title:"Расчёт нагрузок только для текущего здания в Word"})))+io;
  else if(k==="view") R=rg("Окно",rb("grid4","4 вида","cadMax",{v:"",on:!S.vpMax})+rb("grid1","Один вид","cadMax",{v:S.vpAct||"3d",on:!!S.vpMax})+rb("table","Таблицы","cadTbl",{on:S.tblOn!==false})+rb("norms","Нормы и журнал","cadRd",{on:S.rdOn!==false}))
    +rg("Справка",rb("book","Методо­логия","sec",{v:"method"})+rb("xls","Методология Word","methDocx")+rb("help","Инструк­ция","sec",{v:"help"}))+rg("Оформление",rb("theme","Тема","cadTheme")+rb("classic","Прежний интерфейс","cadClassic",{title:"Вернуться к прежнему интерфейсу (лента шагов слева)"}));
  return `<div class="rtabs" role="tablist"><button class="rt file" data-act="cadNew" title="Новый объект">Файл</button>${tabsOf().map(([kk,tt])=>`<button class="rt ${kk===k?"on":""}" data-act="cadTab" data-v="${kk}" role="tab" aria-selected="${kk===k}">${tt}</button>`).join("")}<span class="rsp"></span><button class="rt srch" data-act="pal" title="Найти команду (Ctrl+K)">Поиск команды · Ctrl K</button></div><div class="ribbon">${R}</div>`; }
const shortT=t=>t.n.replace("Многопролётная ","многопрол. ").replace("Плоская ","плоская ").replace("Пролётное строение моста","мост").toLowerCase();

// ---------- навигатор проекта ----------
function tn(lvl,txt,o={}){ return `<div class="tn ${o.sel?"sel":""} ${o.dim?"dim":""}" style="padding-left:${6+lvl*14}px" ${o.attr||""} title="${esc(o.title||"")}"><span class="ex">${o.ex||""}</span>${o.sw?`<span class="sw" style="background:${o.sw}"></span>`:""}${o.ico||""}<span class="tt">${txt}</span>${o.sm?`<small>${o.sm}</small>`:""}</div>`; }
function navTree(){ const t=objType(), k=curTab(), B=allBlocks(), st=S.site||{}; let h="";
  h+=tn(0,`<b>${esc(projName())}</b>`,{ex:"▾",sw:"#24364b",attr:`data-act="cadTab" data-v="home"`});
  h+=tn(1,"Площадка",{ex:"",sw:"#9aa8b6",sm:`${esc(st.zone||"")} · местн. ${["0","I","II","III","IV"][+(st.terr??2)]||""}`,sel:k==="site",attr:`data-act="cadTab" data-v="site"`});
  h+=tn(1,`<b>${esc(t.n)}</b>`,{ex:"▾",sw:"#e8951c",sm:esc(t.ref),attr:`data-act="cadNew"`,title:"Тип объекта — выбрать другой"});
  if(S.mode==="posts"){ const P=postsSt(); h+=tn(2,"Сооружения",{ex:"▾",sw:"#c3ceda",sm:P.length+" шт.",sel:k==="posts",attr:`data-act="cadTab" data-v="posts"`});
    P.forEach(p=>h+=tn(3,esc(p.name),{sw:"#dfe6ee",sel:p.id===S.pSel,attr:`data-act="pSel" data-id="${p.id}"`}));
    h+=tn(2,"Выгрузки",{sw:"#c26b0a",sm:"DXF, Excel",sel:k==="out",attr:`data-act="cadTab" data-v="out"`}); return h; }
  const g=geomOf(B);
  h+=tn(2,"Геометрия",{ex:"▾",sw:"#c3ceda",sm:`${fb(g.x1-g.x0)} × ${fb(g.y1-g.y0)} м`,sel:k==="building",attr:`data-act="cadTab" data-v="building"`});
  B.forEach(b=>h+=tn(3,esc(b.name),{sw:"#dfe6ee",sm:`h ${fb(b.h)} · ${esc({flat:"плоская",gableX:"двускатная",gableY:"двускатная",mono:"односкатная",hip:"вальмовая",vaultX:"свод",vaultY:"свод"}[b.roof]||"")}${b.alpha&&!/^vault|flat/.test(b.roof)?" "+fb(b.alpha)+"°":""}`,sel:k==="building"&&S.bSel===b.id,attr:`data-act="bSel" data-id="${b.id}"`}));
  const R=calcAll(); h+=tn(2,"Ветер",{ex:"▾",sw:"#2f6fd0",sm:`${S.cases.length} напр. × ${R.combos.length} комб.`,sel:k==="wind",attr:`data-act="cadTab" data-v="wind"`});
  const c=curCase();
  S.cases.forEach(cc=>{ const on=c&&cc.id===c.id&&S.mode!=="snow";
    const mir=(()=>{ try{ const SI=symInfo(); return SI.on&&SI.mirror[cc.id]; }catch(_){ return false; } })();
    h+=tn(3,`${caseTag(cc)} · на ось ${esc(String(wallLabel(B,cc.dir)))}`,{ex:on?"▾":"▸",sm:mir?"зеркально":"",sel:on&&!S.selZone,attr:`data-act="cadCase" data-id="${cc.id}"`});
    if(on){ try{ const groups=computeCase(cc), seen=new Set();
      groups.flatMap(G=>G.zones).forEach(z=>{ const key=z.letter+(z.surf==="wall"?"w":"r")+(z.where||""); if(seen.has(z.id)) return; seen.add(z.id); const w=zoneW(z,cc);
        h+=tn(4,`Зона ${esc(z.letter)} <span class="wh">${esc(z.surf==="wall"?"стена":"кровля")}</span>`,{sw:zoneColor(z.letter),sm:w==null?"":fmt(w)+" кПа",sel:S.selZone===z.id,attr:`data-zid="${z.id}"`}); }); }catch(_){} } });
  try{ const A=snowAll(); h+=tn(2,"Снег",{ex:"▾",sw:"#7cc4d8",sm:`${A.schemes.length} схем · sk ${fmt(A.sk)}`,sel:k==="snow",attr:`data-act="cadTab" data-v="snow"`});
    if(S.mode==="snow") A.schemes.forEach((x,i)=>h+=tn(3,`${esc(x.tag)} · ${esc(x.short||x.name)}${snowAv(x)?' <span class="pill av">авар.</span>':""}`,{sm:fmt(x.smax)+" кПа",sel:(S.snowSc|0)===i,attr:`data-act="snowSc" data-v="${i}"`,title:(snowAv(x)?"Аварийная (особая) ситуация: ":"")+x.name})); }catch(_){}
  h+=tn(2,"Нагрузки на элементы",{sw:"#e8951c",sm:R.elems.length?`${new Set(R.elems.map(e=>e.id)).size} эл.`:"",sel:k==="res",attr:`data-act="cadTab" data-v="res"`});
  h+=tn(2,"Выгрузки",{sw:"#c26b0a",sm:"Excel, DXF",sel:k==="out",attr:`data-act="cadTab" data-v="out"`});
  return h; }

// ---------- свойства (панель слева внизу): выбранное + параметры раздела ----------
function propsPanel(){ const k=curTab(); let sel="", body="", title="";
  try{ if(S.mode!=="posts"&&S.mode!=="snow"&&(S.selZone||S.selEl)){ const c=curCase(); if(c){ const groups=computeCase(c); sel=S.selEl?elemCard(c):zoneCard(c,groups); title=S.selEl?"элемент":"зона"; } }
    if(S.mode==="snow"&&S.snowPt){ sel=snowCard(); title="точка"; } }catch(_){}
  const T={home:"Проект",proj:"Проекты",site:"Площадка",building:"Геометрия",wind:"Ветер",snow:"Снег",posts:"Сооружения",out:"Выгрузка",res:"Результаты",view:"Вид"}[k]||"";
  if(k==="site") body=sideSite(); else if(k==="building") body=sideBuilding(); else if(k==="wind") body=sideWind(); else if(k==="snow") body=sideSnow();
  else if(k==="posts") body=sidePosts(); else if(k==="out") body=sideOut();
  else if(k==="home") body=homeBody(); else if(k==="proj") body=projBody(); else if(k==="res") body=S.mode==="snow"?sideSnow():sideWind(); else body=homeBody();
  return {title:T+(title?" · "+title:""),html:(sel?`<div class="psel">${sel}</div>`:"")+`<div class="sbody pbody">${body}</div>`}; }
function homeBody(){ const t=objType();
  return `<div class="sec"><label class="f">Название проекта<input data-path="title" value="${esc(projName())}"></label>
   <div class="row"><button class="b" data-act="saveJson">${IC("download")}Сохранить в файл</button><button class="b" data-act="openJson">${IC("folder_open")}Открыть…</button><button class="b" data-act="dxfIn">${IC("upload_file")}План DXF…</button></div>
   <div class="fhint">Проект сохраняется в браузере сам после каждой правки. Перетащите в окно: .dxf — план, .json — проект, .xlsx — сверка с Excel, .txt — сверка с ЛИРА-САПР.</div><div class="hcard"><div class="hic">${tyIcon(t.k,92)}</div><div><b>${esc(t.n)}</b><div class="fhint">${esc(t.ref)}</div><button class="b" data-act="cadNew">Другой тип объекта…</button></div></div>
   <h3>Недавние проекты</h3><div class="plist2">${projMenu().replace(/<label class="f"[\s\S]*?<\/label>/,"")||`<div class="fhint">Других проектов нет</div>`}</div></div>`; }

// ---------- виды ----------
function vpList(){ if(S.mode==="snow") return [["3d","3D · снег"],["plan","План кровли · s"],["sec","Разрез поперёк"],allBlocks().length>1?["secX","Разрез вдоль"]:["mu","μ(α) · табл. 5.2"]];
  return [["3d","3D · ветер"],["plan","План · зоны"],["sec","Разрез · эпюра w"],["walls","Развёртка стен"]]; }
function vpBody(key,c,groups){ const snow=S.mode==="snow";
  if(snow){ if(key==="3d") return view3d(null,null); if(key==="plan") return snowPlanSVG(); if(key==="mu") return muChart(); return sectionSVG(null,mainCut(key==="secX")); }
  if(!c) return `<div class="msg" style="margin:12px">Нет направлений ветра: вкладка «Ветер» → «Направления».</div>`;
  if(key==="3d") return view3d(groups,c); if(key==="plan") return planSVG(groups);
  if(key==="sec") return sectionSVG(groups,mainCut(c.dir==="W"||c.dir==="E"));
  return `<div class="walls">${wallElevations(groups,c)}</div>`; }
function viewports(){
  if(S.view==="help"||S.view==="method"||S.view==="lira"||IMP) return `<div class="vfull">${stageSafe()}</div>`;
  if(S.mode==="posts") return objGrid();
  if(inputErr()&&GOOD){ const real=S.blocks; S.blocks=GOOD; try{ return `<div class="inerr">${IC("error")}Ошибка ввода в корпусах — показан последний верный расчёт.</div>`+vpGrid(); } finally{ S.blocks=real; } }
  return vpGrid(); }
function vpGrid(){ const snow=S.mode==="snow", c=snow?null:curCase(), groups=c?computeCase(c):null, L=vpList();
  let leg=""; try{ if(c) leg=(S.cmode||"zone")==="w"?wLegendHtml(c):zoneLegendHtml(groups.flatMap(G=>G.zones.map(z=>z.letter))); }catch(_){}
  const act=L.some(x=>x[0]===S.vpAct)?S.vpAct:"3d", mx=S.vpMax&&L.some(x=>x[0]===S.vpMax)?S.vpMax:null;
  const right=k=>{ if(snow){ const sc=curSnow(); return k==="3d"?`${snowAv(sc)?'<span class="pill av">аварийная</span> ':""}s = ${fmt(sc.smin)}…${fmt(sc.smax)} кПа`:k==="plan"?esc(sc.tag)+(snowAv(sc)?" · аварийная":""):""; }
    if(!c) return ""; const I=wInfo(c), cb=I.R.combos.find(x=>x.tag===I.tag&&x.col===I.col); return k==="3d"?`${caseTag(c)} · ${SIDE_ARROW[c.dir]} ось ${esc(String(wallLabel(allBlocks(),c.dir)))}`:k==="plan"&&cb?`комб. ${cb.n}`:""; };
  const pane=([k,t])=>{ if(mx&&k!==mx) return ""; let body; try{ body=vpBody(k,c,groups); }catch(e){ console.error(e); body=`<div class="msg err" style="margin:12px">Вид не построен: ${esc(e.message)}</div>`; }
    return `<section class="vp ${k===act?"act":""}" data-vp="${k}"><header class="vh" data-act="cadVp" data-v="${k}"><b>${t}</b><span>${right(k)}</span><button class="vb" data-act="cadMax" data-v="${mx?"":k}" title="${mx?"Четыре вида":"Развернуть"}">${mx?"⧉":"⤢"}</button></header>
      <div class="vc canvas" ${k==="3d"?'id="cv"':""} data-vc="${k}">${body}${k==="plan"&&leg?`<div class="vleg">${leg}</div>`:""}<div class="zoom"><button data-act="cadZ" data-v="in" data-k="${k}" title="Крупнее">+</button><button data-act="cadZ" data-v="out" data-k="${k}" title="Мельче">−</button><button data-act="cadZ" data-v="fit" data-k="${k}" title="Вписать">⤢</button></div></div></section>`; };
  return `<div class="vps ${mx?"one":""}">${L.map(pane).join("")}</div>`; }

// ---------- μ(α) по табл. 5.2 с отметкой уклонов здания ----------
function muChart(){ const M1=NORMS.cur("s.T5.2","mu1"), M2=NORMS.cur("s.T5.2","mu2"), B=allBlocks(), W=520, H=330, x0=52, y0=290, sx=(W-80)/60, sy=(H-70)/2;
  const X=a=>x0+a*sx, Y=m=>y0-m*sy, path=C=>{ const pts=[]; for(let a=0;a<=60;a+=0.5) pts.push(X(a).toFixed(1)+","+Y(NORMS.lin(C,a)).toFixed(1)); return pts.join(" "); };
  const val=B.some(b=>/^gable/.test(b.roof))&&B.length>1; let g="";
  for(let a=0;a<=60;a+=15) g+=`<line x1="${X(a)}" y1="${y0}" x2="${X(a)}" y2="${Y(2)}" stroke="var(--line)"/><text x="${X(a)}" y="${y0+15}" text-anchor="middle">${a}°</text>`;
  for(let m=0;m<=2;m+=0.4) g+=`<line x1="${x0}" y1="${Y(m)}" x2="${X(60)}" y2="${Y(m)}" stroke="var(--line)"/><text x="${x0-6}" y="${Y(m)+4}" text-anchor="end">${fmt(m,1)}</text>`;
  g+=`<polyline points="${path(M1)}" fill="none" stroke="var(--accent)" stroke-width="2.2"/><text x="${X(32)}" y="${Y(NORMS.lin(M1,32))-8}" fill="var(--accent)">μ1</text>`;
  if(val) g+=`<polyline points="${path(M2)}" fill="none" stroke="#c2410c" stroke-width="2" stroke-dasharray="6 3"/><text x="${X(22)}" y="${Y(NORMS.lin(M2,22))-8}" fill="#c2410c">μ2 (ендова)</text>`;
  const seen=new Set(); B.filter(b=>!/^vault/.test(b.roof)).forEach(b=>{ const a=b.roof==="flat"?0:Math.abs(+b.alpha||0); const k=a.toFixed(2); if(seen.has(k)) return; seen.add(k);
    const m=snowSt().guard==="yes"?Math.max(M1[0][1],NORMS.lin(M1,a)):NORMS.lin(M1,a); g+=`<circle cx="${X(Math.min(60,a))}" cy="${Y(m)}" r="5" fill="#d9574a" stroke="#fff"/><text x="${X(Math.min(60,a))+8}" y="${Y(m)-8}" fill="#d9574a" font-weight="600">${esc(b.name)}: α = ${fmt(a,1)}° → μ1 = ${fmt(m,2)}</text>`; });
  const vt=B.filter(b=>/^vault/.test(b.roof)); const note=vt.length?`<text x="${x0}" y="${H-6}" fill="var(--muted)">Свод: μ3 по п. 5.3.5 (рис. 5.5) — см. план и разрез</text>`:"";
  return `<svg class="plan" viewBox="0 0 ${W} ${H}" font-size="11" font-family="var(--f-mono)" fill="var(--ink)"><text x="${x0}" y="16" font-weight="600">Табл. 5.2 / рис. 5.1: коэффициент формы μ по уклону α</text><line x1="${x0}" y1="${y0}" x2="${X(60)}" y2="${y0}" stroke="var(--muted)"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="${Y(2)}" stroke="var(--muted)"/>${g}${note}</svg>`; }

// ---------- сооружения: 3D, эпюра/план, профиль qp(z), схема норм ----------
CAD.o3={az:-35,el:24,zoom:1};
function objOf(){ const P=postsSt(); return P.find(x=>x.id===S.pSel)||P[0]; }
function objKindName(p){ return p.kind==="canopy"?(p.ctype==="mono"?"навес односкатный":p.ctype==="multi"?"навес шедовый":"навес двускатный"):p.kind?OBJ_KINDS[p.kind].toLowerCase():postSecLabel(p).toLowerCase(); }
function objTop(p){ const n=v=>+v||0; if(p.kind==="canopy") return n(p.ch); if(p.kind==="fwall") return n(p.h); if(p.kind==="sign") return n(p.zg)+n(p.h); if(p.kind==="sphere") return n(p.zg)+n(p.b); if(p.kind==="flag") return n(p.zt); if(p.kind==="bridge") return n(p.ze)+n(p.d)/2; return n(p.z0)+n(p.H); }
// грани сооружения в координатах: x — по ветру, y — поперёк, z — вверх
function objFaces(p){ const F=[], n=v=>+v||0, box=(x0,y0,z0,x1,y1,z1,f,tag)=>{ const P=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
    [[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]].forEach((q,i)=>F.push({p:q.map(k=>P[k]),f:Array.isArray(f)?f[i]:f,tag})); };
  const STL="#c3ceda", ROOF="#f1d27a", ZC=L=>(ZCOL[L]||["#ccc"])[0];
  if(p.kind==="canopy"){ const b=n(p.cb), d=n(p.cd), h=n(p.ch), a=(+p.alpha||0)*Math.PI/180, t=Math.min(b,d)/40;
    [[0,0],[d,0],[0,b],[d,b]].forEach(([x,y])=>box(x-t,y-t,0,x+t,y+t,p.ctype==="mono"?h+(d/2-x)*Math.tan(a):h,STL));
    if(p.ctype==="mono"){ const z=x=>h+(d/2-x)*Math.tan(a); F.push({p:[[0,0,z(0)],[d,0,z(d)],[d,b,z(d)],[0,b,z(0)]],f:ROOF,tag:"roof"}); }
    else { const r=h+d/2*Math.tan(Math.abs(a))*(a<0?-1:1); F.push({p:[[0,0,h],[d/2,0,r],[d/2,b,r],[0,b,h]],f:ROOF,tag:"roof"},{p:[[d/2,0,r],[d,0,h],[d,b,h],[d/2,b,r]],f:"#e7bd58",tag:"roof"}); }
    return {F,X:d,Y:b,Z:h}; }
  if(p.kind==="fwall"){ let R; try{ R=objCalc(p); }catch(_){ R={}; } const h=n(p.h), l=n(p.l), t=Math.max(0.15,h/30);
    if(R&&R.zones) R.zones.forEach(z=>box(0,z.x0,0,t,z.x1,h,ZC(z.L))); else box(0,0,0,t,l,h,STL); return {F,X:t,Y:l,Z:h}; }
  if(p.kind==="sign"){ const b=n(p.b), h=n(p.h), zg=n(p.zg), t=Math.max(0.12,h/25);
    [b*0.25,b*0.75].forEach(y=>box(-t,y-t,0,t,y+t,zg,STL)); box(-t,0,zg,t,b,zg+h,"#9db6d3"); return {F,X:2*t,Y:b,Z:zg+h}; }
  if(p.kind==="sphere"){ const b=n(p.b), zg=n(p.zg); box(-b/12,-b/12,0,b/12,b/12,zg,STL); return {F,X:b,Y:b,Z:zg+b,sph:{c:[0,0,zg+b/2],r:b/2}}; }
  if(p.kind==="flag"){ const h=n(p.h), l=n(p.l), zt=n(p.zt), t=Math.max(0.08,zt/80); box(-t,-t,0,t,t,zt,STL); F.push({p:[[0,t,zt],[l,t,zt],[l,t,zt-h],[0,t,zt-h]],f:"#e4705f"}); return {F,X:l,Y:t,Z:zt}; }
  if(p.kind==="bridge"){ const b=n(p.b), d=n(p.d), L=n(p.L), ze=n(p.ze), zt=ze-d/2;
    [0.04*L,0.96*L].forEach(y=>box(-b*0.3,y-b*0.12,0,b*0.3,y+b*0.12,zt,STL)); box(-b/2,0,zt,b/2,L,zt+d,[ROOF,ROOF,"#dfe6ee","#c3ceda","#dfe6ee","#c3ceda"]); return {F,X:b,Y:L,Z:zt+d}; }
  // стойка
  const D=postDims(p), H=n(p.H), z0=n(p.z0), bx=Math.max(D.X.d||D.X.b,H/40), by=Math.max(D.X.b,H/40);
  if(p.sec==="lat"){ const t=Math.max(bx,by)/14; [[0,0],[bx,0],[0,by],[bx,by]].forEach(([x,y])=>box(x-t,y-t,z0,x+t,y+t,z0+H,STL)); for(let z=z0;z<z0+H-1e-6;z+=Math.max(bx,by)) F.push({p:[[0,by,z],[bx,by,z+Math.max(bx,by)],[bx,by,z+Math.max(bx,by)+0.02],[0,by,z+0.02]],f:"#33475f"}); return {F,X:bx,Y:by,Z:z0+H}; }
  if(p.sec==="pipe"||p.sec==="poly"){ const r=bx/2, m=p.sec==="poly"?8:16; for(let i=0;i<m;i++){ const a0=2*Math.PI*i/m, a1=2*Math.PI*(i+1)/m; F.push({p:[[r*Math.cos(a0),r*Math.sin(a0),z0],[r*Math.cos(a1),r*Math.sin(a1),z0],[r*Math.cos(a1),r*Math.sin(a1),z0+H],[r*Math.cos(a0),r*Math.sin(a0),z0+H]],f:STL}); }
    F.push({p:Array.from({length:m},(_,i)=>[r*Math.cos(2*Math.PI*i/m),r*Math.sin(2*Math.PI*i/m),z0+H]),f:"#dfe6ee"}); return {F,X:bx,Y:bx,Z:z0+H}; }
  if(p.sec==="I"||p.sec==="C"){ const tf=Math.max(bx,by)/10; box(-bx/2,-by/2,z0,bx/2,-by/2+tf,z0+H,STL); box(-bx/2,by/2-tf,z0,bx/2,by/2,z0+H,STL); box(-tf/2,-by/2,z0,tf/2,by/2,z0+H,"#dfe6ee"); return {F,X:bx,Y:by,Z:z0+H}; }
  box(-bx/2,-by/2,z0,bx/2,by/2,z0+H,STL); return {F,X:bx,Y:by,Z:z0+H}; }
function obj3d(p){ const O=objFaces(p), V=CAD.o3, a=V.az*Math.PI/180, e=V.el*Math.PI/180, ca=Math.cos(a), sa=Math.sin(a), ce=Math.cos(e), se=Math.sin(e);
  const cx=O.X/2, cy=O.Y/2, pr=([x,y,z])=>{ const X=x-cx, Y=y-cy, xr=X*ca-Y*sa, yr=X*sa+Y*ca; return [xr, yr*se-z*ce, yr*ce+z*se]; };
  const M=Math.max(O.X,O.Y,O.Z,1), wl=M*0.18;
  // ветер — стрелки к наветренной стороне (−x → +x)
  const arr=[]; const zs=[0.25,0.55,0.85].map(k=>k*O.Z); const x0=-M*0.35;
  zs.forEach(z=>arr.push([[x0-wl,cy,z],[x0,cy,z]]));
  const all=O.F.flatMap(f=>f.p.map(pr)).concat(arr.flat().map(pr)); if(O.sph){ const [a,b,c]=O.sph.c, r=O.sph.r; [[a-r,b,c],[a+r,b,c],[a,b,c+r],[a,b-r,c],[a,b+r,c]].forEach(q=>all.push(pr(q))); } const g=[[-M*0.6,-M*0.3,0],[O.X+M*0.3,-M*0.3,0],[O.X+M*0.3,O.Y+M*0.3,0],[-M*0.6,O.Y+M*0.3,0]].map(pr); all.push(...g);
  const xs=all.map(q=>q[0]), ys=all.map(q=>q[1]), mx0=Math.min(...xs), mx1=Math.max(...xs), my0=Math.min(...ys), my1=Math.max(...ys), m=(mx1-mx0)*0.06;
  const W=(mx1-mx0+2*m)/V.zoom, Hh=(my1-my0+2*m)/V.zoom, cxx=(mx0+mx1)/2, cyy=(my0+my1)/2;
  const P2=pts=>pts.map(q=>{ const r=pr(q); return r[0].toFixed(3)+","+r[1].toFixed(3); }).join(" ");
  const fs=M*0.035, sw=M*0.003, faces=O.F.map(f=>({f,d:f.p.reduce((s,q)=>s+pr(q)[2],0)/f.p.length})).sort((u,v)=>u.d-v.d);
  let s=`<polygon points="${g.map(q=>q[0].toFixed(3)+","+q[1].toFixed(3)).join(" ")}" fill="var(--ground)" stroke="var(--line)" stroke-width="${sw}"/>`;
  s+=faces.map(({f})=>`<polygon points="${P2(f.p)}" fill="${f.f}" stroke="#33475f" stroke-width="${sw}" stroke-linejoin="round"/>`).join("");
  if(O.sph){ const c=pr(O.sph.c); s+=`<circle cx="${c[0]}" cy="${c[1]}" r="${O.sph.r}" fill="#9db6d3" stroke="#33475f" stroke-width="${sw}"/>`; }
  s+=arr.map(([u,v])=>{ const A=pr(u), B=pr(v); return `<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="var(--accent)" stroke-width="${sw*4}" marker-end="url(#oa)"/>`; }).join("");
  const lab=pr([x0-wl,cy,O.Z*0.98]); s+=`<text x="${lab[0]}" y="${lab[1]}" font-size="${fs}" fill="var(--accent)">ветер</text>`;
  const top=pr([O.sph?O.sph.c[0]:O.X/2,O.sph?O.sph.c[1]:O.Y/2,O.Z]); s+=`<text x="${top[0]+fs}" y="${top[1]-fs*0.6}" font-size="${fs}" fill="var(--ink)" font-family="var(--f-mono)">+${fmt(O.Z,2)}</text>`;
  return `<svg id="o3" class="plan" viewBox="${cxx-W/2} ${cyy-Hh/2} ${W} ${Hh}" style="cursor:grab;touch-action:none"><defs><marker id="oa" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0L10,5L0,10z" fill="var(--accent)"/></marker></defs>${s}</svg>`; }
function objZe(p){ try{ if(p.kind==="canopy") return +p.ch||0; if(p.kind){ const R=objCalc(p); if(R.ze!=null) return R.ze; } }catch(_){} return objTop(p); }
function qpChart(p){ const K=siteConsts(), top=objZe(p), zm=Math.max(10,top*1.35), W=420, H=340, x0=54, y0=300, qs=[]; for(let i=0;i<=60;i++){ const z=zm*i/60; qs.push([z,qpAt(K,Math.max(z,1e-3))]); }
  const qmax=Math.max(...qs.map(q=>q[1]))*1.1, X=q=>x0+q/qmax*(W-80), Y=z=>y0-z/zm*(H-60); let g="";
  for(let k=0;k<=4;k++){ const z=zm*k/4; g+=`<line x1="${x0}" y1="${Y(z)}" x2="${W-20}" y2="${Y(z)}" stroke="var(--line)"/><text x="${x0-6}" y="${Y(z)+4}" text-anchor="end">${fmt(z,1)}</text>`; }
  for(let k=0;k<=4;k++){ const q=qmax*k/4; g+=`<line x1="${X(q)}" y1="${y0}" x2="${X(q)}" y2="${Y(zm)}" stroke="var(--line)"/><text x="${X(q)}" y="${y0+15}" text-anchor="middle">${fmt(q,2)}</text>`; }
  g+=`<polyline points="${qs.map(([z,q])=>X(q).toFixed(1)+","+Y(z).toFixed(1)).join(" ")}" fill="none" stroke="var(--accent)" stroke-width="2.2"/>`;
  const q=qpAt(K,top); g+=`<line x1="${x0}" y1="${Y(top)}" x2="${X(q)}" y2="${Y(top)}" stroke="#d9574a" stroke-dasharray="4 3"/><circle cx="${X(q)}" cy="${Y(top)}" r="4.5" fill="#d9574a"/><text x="${X(q)+8}" y="${Y(top)-6}" fill="#d9574a" font-weight="600">ze = ${fmt(top,2)} м → qp = ${fmt(q,3)} кПа</text>`;
  g+=`<line x1="${x0}" y1="${Y(K.zmin)}" x2="${W-20}" y2="${Y(K.zmin)}" stroke="var(--muted)" stroke-dasharray="2 3"/><text x="${W-22}" y="${Y(K.zmin)-4}" text-anchor="end" fill="var(--muted)">zmin = ${fmt(K.zmin,0)} м</text>`;
  return `<svg class="plan" viewBox="0 0 ${W} ${H}" font-size="11" font-family="var(--f-mono)" fill="var(--ink)"><text x="${x0}" y="16" font-weight="600">qp(z), кПа — п. 4.5, ф. (4.8)</text><text x="14" y="${Y(zm/2)}" transform="rotate(-90 14 ${Y(zm/2)})" text-anchor="middle">z, м</text><line x1="${x0}" y1="${y0}" x2="${W-20}" y2="${y0}" stroke="var(--muted)"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="${Y(zm)}" stroke="var(--muted)"/>${g}</svg>`; }
function objFig(p){ const m=p.kind==="canopy"?(p.ctype==="mono"?["w_tab_7.6","табл. 7.6"]:["w_tab_7.7","табл. 7.7"]):p.kind==="fwall"?["w_fig_7.19","рис. 7.19"]:p.kind==="sign"?["w_fig_7.21","рис. 7.21"]:p.kind==="sphere"?["w_fig_7.30","рис. 7.30"]:p.kind==="flag"?["w_tab_7.15","табл. 7.15"]:p.kind==="bridge"?["w_fig_8.3","рис. 8.3"]
    :p.sec==="rect"?["w_fig_7.23","рис. 7.23"]:p.sec==="pipe"?["w_fig_7.28","рис. 7.28"]:p.sec==="poly"?["w_tab_7.11","табл. 7.11"]:p.sec==="lat"?["w_fig_7.33","рис. 7.33"]:p.sec==="cust"?["w_fig_7.36","рис. 7.36"]:["w_fig_7.25","рис. 7.25"];
  return {t:"Схема норм · "+m[1],h:`<div class="nfig"><img src="norms/fig/${m[0]}.png" alt="${m[1]}"></div>`}; }
function objElev(p){ const R=objCalc(p); if(R.err) return `<div class="msg err" style="margin:12px">${esc(R.err)}</div>`;
  const n=v=>+v||0, top=objTop(p), W=420, H=340, m=40, sc=(H-2*m)/Math.max(top,1), gx=W/2, gy=H-m, Y=z=>gy-z*sc;
  let g=`<line x1="20" y1="${gy}" x2="${W-20}" y2="${gy}" stroke="var(--ink)"/>`, F="";
  const dim=(z0,z1,x,t)=>`<line x1="${x}" y1="${Y(z0)}" x2="${x}" y2="${Y(z1)}" stroke="var(--muted)" marker-start="url(#da)" marker-end="url(#da)"/><text x="${x+5}" y="${(Y(z0)+Y(z1))/2+4}" fill="var(--muted)">${t}</text>`;
  const arrow=(x,y,dx,dy,t,c)=>`<line x1="${x}" y1="${y}" x2="${x+dx}" y2="${y+dy}" stroke="${c||"#d9574a"}" stroke-width="2.5" marker-end="url(#fa)"/><text x="${dx?x:x+8}" y="${dx?y-8:y+dy}" fill="${c||"#d9574a"}" font-weight="600" text-anchor="start">${t}</text>`;
  if(p.kind==="sign"){ const b=n(p.b), h=n(p.h), zg=n(p.zg), w=b*sc; g+=`<rect x="${gx-w*0.3}" y="${Y(zg)}" width="6" height="${zg*sc}" fill="#8a9bb0"/><rect x="${gx+w*0.3-6}" y="${Y(zg)}" width="6" height="${zg*sc}" fill="#8a9bb0"/><rect x="${gx-w/2}" y="${Y(zg+h)}" width="${w}" height="${h*sc}" fill="#9db6d3" stroke="#33475f"/>`;
    g+=dim(0,zg,gx+w/2+14,"zg = "+fmt(zg,2))+dim(zg,zg+h,gx+w/2+14,"h = "+fmt(h,2));
    F=arrow(gx-w/2-60,Y(R.zc),50,0,`F = ${fmt(R.F,2)} кН`)+`<line x1="${gx+R.e*sc}" y1="${Y(zg+h)-6}" x2="${gx+R.e*sc}" y2="${Y(zg)+6}" stroke="#d9574a" stroke-dasharray="4 3"/><text x="${gx+R.e*sc+4}" y="${Y(zg+h)-10}" fill="#d9574a">e = ±${fmt(R.e,2)} м</text>`; }
  if(p.kind==="sphere"){ const b=n(p.b), zg=n(p.zg), r=b/2*sc; g+=`<rect x="${gx-3}" y="${Y(zg)}" width="6" height="${zg*sc}" fill="#8a9bb0"/><circle cx="${gx}" cy="${Y(zg)-r}" r="${r}" fill="#9db6d3" stroke="#33475f"/>`;
    g+=dim(0,zg,gx+r+16,"zg = "+fmt(zg,2))+dim(zg,zg+b,gx+r+16,"b = "+fmt(b,2));
    F=arrow(gx-r-60,Y(zg)-r,50,0,`Fx = ${fmt(R.Fx,2)} кН`)+(Math.abs(R.Fz)>1e-9?arrow(gx,Y(zg)-r,0,-45,`Fz = ${fmt(R.Fz,2)} кН`,"#2f6fd0"):""); }
  if(p.kind==="flag"){ const h=n(p.h), l=n(p.l), zt=n(p.zt); g+=`<rect x="${gx-60}" y="${Y(zt)}" width="5" height="${zt*sc}" fill="#8a9bb0"/><rect x="${gx-55}" y="${Y(zt)}" width="${l*sc}" height="${h*sc}" fill="#e4705f" fill-opacity=".8" stroke="#33475f"/>`;
    g+=dim(0,zt,gx-75,"zt = "+fmt(zt,2))+dim(zt-h,zt,gx-55+l*sc+14,"h = "+fmt(h,2));
    F=R.cases.map((c,i)=>`<text x="24" y="${24+i*16}" fill="#d9574a" font-weight="600">${esc(c.t)}: F = ${fmt(c.F,2)} кН</text>`).join(""); }
  g+=`<text x="24" y="${H-12}" fill="var(--muted)">ze = ${fmt(R.ze,2)} м · qp(ze) = ${fmt(R.qp,3)} кПа</text>`;
  return `<svg class="plan" viewBox="0 0 ${W} ${H}" font-size="11" font-family="var(--f-mono)" fill="var(--ink)"><defs><marker id="fa" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0L10,5L0,10z" fill="context-stroke"/></marker><marker id="da" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="var(--muted)"/></marker></defs>${g}${F}</svg>`; }
function objDraw(p){ try{ if(p.kind==="canopy"){ const R=canCalc(p); return {t:"План навеса · зоны",h:R.err?`<div class="msg err">${esc(R.err)}</div>`:canSVG(R)}; }
    if(p.kind==="sign"||p.kind==="sphere"||p.kind==="flag") return {t:"Фасад · отметки и силы",h:objElev(p)};
    if(p.kind){ const html=objBody(p), m=html.match(/<svg[\s\S]*?<\/svg>/); return {t:p.kind==="fwall"?"Развёртка стены · зоны":"Схема",h:m?m[0]:`<div class="fhint" style="margin:12px">Схема — в таблице расчёта ниже.</div>`}; }
    const R=postCalc(p); return {t:"Эпюра q(z) · ветер по X и Y",h:R.err?`<div class="msg err">${esc(R.err)}</div>`:postSVG(R)}; }catch(e){ return {t:"Схема",h:`<div class="msg err">${esc(e.message)}</div>`}; } }
function objGrid(){ if(S.view==="help"||S.view==="method"||IMP) return `<div class="vfull">${stageSafe()}</div>`;
  const p=objOf(), dr=objDraw(p), fg=objFig(p), L=[["o3d","3D · "+objKindName(p),obj3d(p)],["odraw",dr.t,dr.h],["oqp","Профиль qp(z)",qpChart(p)],["ofig",fg.t,fg.h]];
  const act=L.some(x=>x[0]===S.vpAct)?S.vpAct:"o3d", mx=S.vpMax&&L.some(x=>x[0]===S.vpMax)?S.vpMax:null;
  return `<div class="vps ${mx?"one":""}">${L.map(([k,t,h])=>mx&&k!==mx?"":`<section class="vp ${k===act?"act":""}" data-vp="${k}"><header class="vh" data-act="cadVp" data-v="${k}"><b>${esc(t)}</b><span>${k==="o3d"?esc(p.name):""}</span><button class="vb" data-act="cadMax" data-v="${mx?"":k}" title="${mx?"Четыре вида":"Развернуть"}">${mx?"⧉":"⤢"}</button></header><div class="vc canvas ${k==="ofig"?"vfig":""}" data-vc="${k}">${h}${k==="o3d"?`<div class="zoom"><button data-act="cadZ" data-v="in" data-k="o3d">+</button><button data-act="cadZ" data-v="out" data-k="o3d">−</button><button data-act="cadZ" data-v="fit" data-k="o3d">⤢</button></div>`:""}</div></section>`).join("")}</div>`; }
function objSummary(){ const P=postsSt();
  const res=p=>{ try{ if(p.kind==="canopy"){ const R=canCalc(p); return R.err?esc(R.err):`Fw вниз ${fmt(R.Fmax,1)} / вверх ${fmt(R.Fmin,1)} кН`; }
      if(p.kind){ const R=objCalc(p); if(R.err) return esc(R.err); if(R.F!=null) return `F = ${fmt(R.F,2)} кН`; if(R.Fx!=null) return `Fx = ${fmt(R.Fx,2)} кН`; if(R.cases) return R.cases.map(c=>`F = ${fmt(c.F,2)} кН`).join(" / "); if(R.gen) return `Fx = ${fmt(R.gen.F,1)} кН`; return ""; }
      const R=postCalc(p); return R.err?esc(R.err):`q max X ${fmt(Math.max(...R.dirs[0].segs.map(g=>g.q)),3)} / Y ${fmt(Math.max(...R.dirs[1].segs.map(g=>g.q)),3)} кН/м · F ${fmt(R.dirs[0].F,2)} / ${fmt(R.dirs[1].F,2)} кН`; }catch(e){ return esc(e.message); } };
  return `<table class="ct"><thead><tr><th>Сооружение</th><th>Тип</th><th>Верх, м</th><th>qp(верх), кПа</th><th>Результат</th></tr></thead><tbody>${P.map(p=>`<tr class="click ${p.id===S.pSel?"sel":""}" data-act="pSel" data-id="${p.id}"><td class="l"><b>${esc(p.name)}</b></td><td class="l">${esc(objKindName(p))}</td><td>${fmt(objTop(p),2)}</td><td>${fmt(qpAt(siteConsts(),Math.max(objTop(p),1e-3)),3)}</td><td class="l">${res(p)}</td></tr>`).join("")}</tbody></table>`; }
function objCalcHtml(){ const p=objOf(); let h; try{ if(p.kind==="canopy") h=canBody(p); else if(p.kind) h=objBody(p); else { const st=viewPostsStage(""); const m=st.match(/<div class="sarea">([\s\S]*)<\/div>(<div class="foot">[\s\S]*)?<\/section>$/); h=m?m[1]:st; } }catch(e){ h=`<div class="msg err">${esc(e.message)}</div>`; }
  return `<div class="tpost">${h}</div>`; }

// ---------- таблицы внизу ----------
function zonesTable(){ const c=curCase(); if(!c) return `<div class="msg">Нет направлений ветра.</div>`;
  const R=calcAll(), tag=caseTag(c), col=curCol(c), b0=col&~1, rows=R.zones.filter(z=>z.tag===tag);
  const groups=computeCase(c), Z=new Map(groups.flatMap(G=>G.zones).map(z=>[z.id,z]));
  const tr=rows.map(r=>{ const z=Z.get(r.zid)||{}, w=r.w[col];
    return `<tr class="click ${S.selZone===r.zid?"sel":""}" data-zid="${r.zid}"><td class="l"><span class="sw" style="background:${zoneColor(r.letter)}"></span><b>${esc(r.letter)}</b></td><td class="l">${esc(String(r.surf).replace(/^Кровля: /,"кровля "))}</td><td class="l">${esc(z.tname||(z.surf==="wall"?"7.2.2 · табл. 7.1":""))}</td><td class="l mono">${esc(String(r.bounds||""))}</td><td>${fmt(r.ze)}</td><td>${fmt(r.qp,3)}</td><td>${fmt(r.cpe[col])}</td><td>${fmt(r.k,3)}</td><td class="${w<0?"neg":"pos"}"><b>${fmt(w)}</b></td><td>${fmt(r.w[b0])}</td><td>${fmt(r.w[b0+1])}</td></tr>`; }).join("");
  return `<table class="ct"><thead><tr><th>Зона</th><th>Поверхность</th><th>Пункт / таблица</th><th>Границы, м</th><th>ze, м</th><th>qp(ze), кПа</th><th>cpe</th><th>k</th><th>w, кПа</th><th>w (cpi+)</th><th>w (cpi−)</th></tr></thead><tbody>${tr}</tbody></table>`; }
function checksTable(){ const L=validateBlocks().concat(siteIssues()); if(!L.length) return `<div class="msg ok">Ошибок и предупреждений нет.</div>`;
  return `<table class="ct"><thead><tr><th>Тип</th><th>Сообщение</th></tr></thead><tbody>${L.map(([e,t])=>`<tr><td class="l" style="color:${e?"var(--err)":"var(--warn)"}">${e?"ошибка":"внимание"}</td><td class="l">${esc(t)}</td></tr>`).join("")}</tbody></table>`; }
function tables(){ if(S.tblOn===false&&!S.tblFull) return "";
  if(S.view==="help"||S.view==="method"||IMP) return "";
  if(S.mode==="posts"){ const tt=S.tt==="oall"?"oall":"ocalc"; const p=objOf();
    return `<div class="tbl2 ${S.tblFull?"full":""}"><div class="ttabs">${[["ocalc","Расчёт · "+esc(p.name)],["oall","Все сооружения ("+postsSt().length+")"]].map(([k,t])=>`<button class="${k===tt?"on":""}" data-act="cadTT" data-v="${k}">${t}</button>`).join("")}<span class="rsp"></span><button class="tb" data-act="cadTblFull" title="${S.tblFull?"Свернуть":"Развернуть"} таблицы">${S.tblFull?"▾":"▴"}</button><button class="tb" data-act="cadTbl" title="Скрыть таблицы">✕</button></div><div class="tbody">${tt==="oall"?objSummary():objCalcHtml()}</div></div>`; }
  const snow=S.mode==="snow", tt=snow?(S.tt==="chk"?"chk":"snow"):(["loads","chk","opt"].includes(S.tt)?S.tt:"zones");
  const tabs=snow?[["snow","Нагрузки от снега"],["chk","Проверки"]]:[["zones","Зоны и давления "+(curCase()?caseTag(curCase()):"")],["loads","Комбинации и элементы"],["opt","Набор для ЛИРА"],["chk","Проверки"]];
  let body=""; try{ body=tt==="zones"?zonesTable():tt==="loads"?viewLoads():tt==="opt"?`<div class="tpost" style="padding:6px 10px;max-width:900px">${optPanel()}</div>`:tt==="snow"?viewSnowLoads():checksTable(); }catch(e){ console.error(e); body=`<div class="msg err">${esc(e.message)}</div>`; }
  const ic=issueCount();
  return `<div class="tbl2 ${S.tblFull?"full":""}"><div class="ttabs">${tabs.map(([k,t])=>`<button class="${k===tt?"on":""}" data-act="cadTT" data-v="${k}">${t}${k==="chk"&&(ic.e||ic.w)?` <span class="cnt ${ic.e?"e":""}">${ic.e||ic.w}</span>`:""}</button>`).join("")}<span class="rsp"></span><button class="tb" data-act="cadTblFull" title="${S.tblFull?"Свернуть":"Развернуть"} таблицы">${S.tblFull?"▾":"▴"}</button><button class="tb" data-act="cadTbl" title="Скрыть таблицы">✕</button></div><div class="tbody">${body}</div></div>`; }

// ---------- нормы объекта и журнал ----------
function normVal(ref){ try{ const K=siteConsts(), B=allBlocks();
  if(S.mode==="posts"&&/^(7\.2|НП\.2\.3)/.test(ref)) return "";
  const h=B.length?Math.max(...B.map(b=>b.ridge)):10;
  switch(ref){
    case "НП.2.1": return `район ${esc((S.site||{}).zone||"")}, vb,0 = ${fmt(K.vb0,0)} м/с`;
    case "4.2": return `vb = ${fmt(K.vb,1)} м/с`;
    case "4.3.2": return `z0 = ${fmt(K.z0,3)} м, zmin = ${fmt(K.zmin,0)} м`;
    case "4.5": if(S.mode==="posts") return ""; return `qp(${fmt(h,2)}) = ${fmt(qpAt(K,h),3)} кПа`;
    case "6.2": return `cs·cd = ${fmt(K.cscd,2)}`;
    case "7.2.9": return `cpi = ${fmt(K.cpiP,2).replace(/^(?!−)/,"+")} / ${fmt(K.cpiN,2)}`;
    case "7.2.2": { const c=curCase(); if(!c) return ""; const G=computeCase(c)[0]; return G?`e = ${fmt(G.e,2)} м, h/d = ${fmt(G.hd,2)}`:""; }
    case "НП.2.3.1.1": return S.kCorr==="no"?"не учитывается":"k = 0,85…1 по h/d";
    case "НП.2.4.1": return `sk = ${fmt(snowAll().sk50,2)} кПа`;
    case "5.2(3)a": { const A=snowAll(); return `s = ${fmt(A.schemes[0]?A.schemes[0].smax:0)} кПа (S1)`; }
    case "табл. 5.1": return `Ce = ${fmt(snowAll().Ce,1)}`;
    case "5.2(8)": return `Ct = ${fmt(snowAll().Ct,1)}`;
    case "4.3, ф. 5.2": return `sAd = ${fmt(snowAll().sAd,2)} кПа`;
  } }catch(_){} return ""; }
function normsPanel(){ const T=objTags(), all=!!S.nrAll, by=x=>T.has(x.tag);
  const on=ITEMS.filter(by), off=ITEMS.filter(x=>!by(x));
  const row=(x,ok)=>`<div class="nr ${ok?"":"na"}"><span class="st">${ok?"✔":"–"}</span><code>${esc(x.ref)}</code><span>${esc(x.t)}${ok&&normVal(x.ref)?`<i>${normVal(x.ref)}</i>`:""}</span></div>`;
  const part=(p,t)=>{ const L=on.filter(x=>x.part===p||(p==="w"&&x.part==="o")); return L.length?`<div class="nh">${t}</div>`+L.map(x=>row(x,true)).join(""):""; };
  const W=part("w","Ветер · СП РК EN 1991-1-4 + НП"), Sn=part("s","Снег · СП РК EN 1991-1-3 + НП");
  return (S.mode==="snow"?Sn+W:W+Sn)
   +`<button class="nh nx" data-act="cadNrAll">${all?"▾":"▸"} Не применимо к объекту (скрыто ${off.length})</button>${all?off.map(x=>row(x,false)).join(""):""}`; }
function journal(){ const L=[], t=new Date(), hm=`${String(t.getHours()).padStart(2,"0")}:${String(t.getMinutes()).padStart(2,"0")}`, add=s=>L.push(`<div><span>${hm}</span> ${s}</div>`);
  try{ const ty=objType(); add(`Тип: ${esc(ty.n.toLowerCase())} (${esc(ty.ref)})`);
    const K=siteConsts(); add(`Район ${esc((S.site||{}).zone||"")}: vb = ${fmt(K.vb,1)} м/с, местность ${["0","I","II","III","IV"][+((S.site||{}).terr??2)]}`);
    if(S.mode==="posts"){ const P=postsSt(); add(`Сооружений: ${P.length}`); P.forEach(p=>{ try{ add(`${esc(p.name)}: верх ${fmt(objTop(p),2)} м, qp = ${fmt(qpAt(K,Math.max(objTop(p),1e-3)),3)} кПа`); }catch(_){} }); }
    else { const B=allBlocks(), h=Math.max(...B.map(b=>b.ridge)); add(`qp(${fmt(h,2)} м) = ${fmt(qpAt(K,h),3)} кПа`);
      const R=calcAll(); S.cases.forEach(c=>{ const G=computeCase(c)[0]; if(G) add(`${caseTag(c)}: e = ${fmt(G.e,2)} м, h/d = ${fmt(G.hd,2)}${G.e>=G.d?" → зоны C нет":""}`); });
      add(`Комбинаций ветра: ${R.combos.length} ✓`);
      const isC=e=>e.type==="Колонна"; let mc=0,mp=0; const byTag={}; R.elems.forEach(e=>(byTag[e.tag]=byTag[e.tag]||[]).push(e));
      R.combos.forEach(x=>(byTag[x.tag]||[]).forEach(e=>{ const v=Math.abs(e.q[x.col]||0); if(isC(e)) mc=Math.max(mc,v); else mp=Math.max(mp,v); }));
      if(R.elems.length) add(`Колонны: max |q| = ${fmt(mc)} кН/м · прогоны ${fmt(mp)} кН/м`);
      const A=snowAll(); add(`Снег: sk = ${fmt(A.sk,2)} кПа, схем ${A.schemes.length}, max s = ${fmt(A.smaxAll)} кПа`); }
    const ic=issueCount(); add(ic.e?`<b class="e">Ошибок в данных: ${ic.e}</b>`:ic.w?`Предупреждений: ${ic.w}`:"Проверки пройдены ✓"); }catch(e){ add(`<b class="e">${esc(e.message)}</b>`); }
  return L.join(""); }
function statusBar(){ const t=objType(); let s=`<span>Объект: <b>${esc(t.n)}</b></span><span>Нормы: СП РК EN 1991-1-4/1-3 + НП РК</span>`;
  try{ if(S.mode!=="posts"){ const K=siteConsts(), B=allBlocks(), h=Math.max(...B.map(b=>b.ridge)); s+=`<span>qp(${fmt(h,1)}) = ${fmt(qpAt(K,h),2)} кПа</span>`;
      if(S.mode==="snow"){ const sc=curSnow(); s+=`<span>${esc(sc.tag)}: s ≤ ${fmt(sc.smax)} кПа${snowAv(sc)?" · <b>аварийное загружение</b>":""}</span>`; } else { const c=curCase(); if(c) s+=`<span>${caseTag(c)} · ${SIDE_ARROW[c.dir]} ось ${esc(String(wallLabel(B,c.dir)))}</span>`; } } }catch(_){}
  const k=stateKey(), chk=S.check&&S.check.key===k?S.check:null; if(chk) s+=`<span>${chk.ok?"совпадает с Excel ✓":"расхождение с Excel: "+chk.bad}</span>`;
  try{ if(S.mode!=="posts"&&S.opt&&S.opt.on){ const A=optAnalyze(); s+=`<span>В ЛИРА: <b>${A.keep.length} из ${A.n}</b> загружений ветра</span>`; } }catch(_){}
  if(S.exportKey) s+=`<span>Excel: ${S.exportKey===k?"актуален":"<b>устарел</b>"}</span>`;
  try{ const ic=issueCount(); if(ic.e) s+=`<span><b>ошибок в данных: ${ic.e}</b></span>`; else if(ic.w) s+=`<span>предупреждений: ${ic.w}</span>`; }catch(_){}
  return s+`<span class="rsp"></span><span>ед.: кН, м, кПа</span>`; }

// ---------- диалог «Новый объект» ----------
function ribbonMenu(){ if(!CAD.menu||!CAD.mrect) return ""; const r=CAD.mrect; let items="";
  if(CAD.menu==="dirs"){ const B=allBlocks(); items=["N","S","W","E"].map(d=>{ const on=S.cases.some(c=>c.dir===d); return `<button class="mi" data-act="toggleDir" data-v="${d}"><i>${on?"✓":""}</i>Ветер на ось ${esc(String(wallLabel(B,d)))} ${SIDE_ARROW[d]}</button>`; }).join(""); }
  if(CAD.menu==="snowsc"){ const A=snowAll(), it=(x,i)=>`<button class="mi ${(S.snowSc|0)===i?"on":""} ${snowAv(x)?"av":""}" data-act="snowSc" data-v="${i}" title="${esc(x.name)}"><i>${(S.snowSc|0)===i?"●":""}</i><b>${esc(x.tag)}</b> ${esc(x.short||x.name)}${snowAv(x)?' <span class="pill av">аварийная</span>':""}<small>${fmt(x.smax)} кПа</small></button>`;
    const L=A.schemes.map((x,i)=>[x,i]), base=L.filter(([x])=>!snowAv(x)), av=L.filter(([x])=>snowAv(x));
    items=`<div class="mh">Основные (постоянная / переходная ситуация)</div>`+base.map(([x,i])=>it(x,i)).join("")+(av.length?`<div class="mh av">Аварийные (особая ситуация, EN 1990 ф. 6.11b, γ = 1)</div>`+av.map(([x,i])=>it(x,i)).join(""):""); }
  return `<div class="mshade" data-act="cadMenuX"></div><div class="rmenu" style="left:${Math.round(r.left)}px;top:${Math.round(r.bottom+2)}px">${items}</div>`; }
function dialog(){ if(!CAD.dlg) return "";
  const cur=objType().k, sel=CAD.dlgK||cur, t=TY[sel], sub=CAD.dlgSub||t.sub;
  const tree=CATS.map(([c,cn])=>{ const subs=[...new Set(TYPES.filter(x=>x.cat===c).map(x=>x.sub))];
    return `<div class="dt0">▾ ${cn}</div>`+subs.map(s=>`<button class="dt1 ${s===sub?"on":""}" data-act="cadDlgSub" data-v="${esc(s)}">${esc(s)} <small>${TYPES.filter(x=>x.sub===s).length}</small></button>`).join(""); }).join("");
  const tiles=TYPES.filter(x=>x.sub===sub).map(x=>`<button class="lvi ${x.k===sel?"sel":""}" data-act="cadDlgK" data-v="${x.k}" title="${esc(x.n)}">${tyIcon(x.k,96)}<span>${esc(x.n)}</span><small>${esc(x.ref)}</small></button>`).join("");
  const T=typeTags(sel), on=ITEMS.filter(x=>T.has(x.tag)&&x.tag!=="site");
  return `<div class="shade" data-act="cadDlgX"></div><div class="dlg" role="dialog" aria-label="Новый объект — выбор типа"><div class="dtt">Новый объект — выбор типа<button data-act="cadDlgX" title="Закрыть (Esc)">✕</button></div>
   <div class="dbd"><nav class="box dtree">${tree}</nav>
    <div class="box dmid"><div class="dh">${esc(sub)} (${TYPES.filter(x=>x.sub===sub).length})</div><div class="lv">${tiles}</div>
     <div class="dh">Параметры, которые будут запрошены</div><table class="ct par">${t.par.map(p=>`<tr><td class="l">${esc(p.n)}</td><td class="l">${esc(p.t)}</td></tr>`).join("")}</table></div>
    <div class="box dprev"><b>${esc(t.n)}</b><div class="fhint">${esc(t.ref)}</div><div class="pv">${tyIcon(sel,250)}</div>
     <div class="dh">Будут подключены разделы норм</div><div class="cbl">${on.map(x=>`<div class="cb"><i class="on">✓</i><code>${esc(x.ref)}</code> ${esc(x.t)}</div>`).join("")}</div></div></div>
   <div class="dft"><span class="fhint">Площадка, район и настройки сохранятся. Ctrl+Z — вернуть прежний объект.</span><span class="rsp"></span><button class="b p" data-act="cadDlgOk">Создать</button><button class="b" data-act="cadDlgX">Отмена</button></div></div>`; }
function applyType(k){ const t=TY[k]; if(!t) return;
  HIST.silent=true; S.pid=nid("p"); S.title=""; S.otype=k; S.ov={}; S.check=null; S.exportKey=null; S.selZone=null; S.selEl=null; S.snowPt=null; IMP=null;
  if(t.cat==="bld"){ if(t.tpl.ex){ const e=exampleState(); S.blocks=e.blocks; S.cases=e.cases; }
    else { S.blocks=t.tpl.b.map(b=>({nx0:1,ly0:"А",lxc:"",lyc:"",...b,id:nid("b")}));
      S.cases=[]; for(const d of ["S","N","W","E"]) S.cases.push(newCase(S,d)); const ord={N:0,S:1,W:2,E:3}; S.cases.sort((p,q)=>ord[p.dir]-ord[q.dir]); }
    S.bSel=S.blocks[0].id; S.curCase=S.cases[0].id; S.mode="wind"; S.src=t.n; S.view="plan"; S.rtab="building"; goSec("building"); }
  else { S.posts=t.tpl.p.map((o,i)=>{ const base=o.kind==="canopy"?canNew(i+1):o.kind?objNew(o.kind,i+1):postNew(i+1); return {...base,...o,id:base.id,name:o.kind==="canopy"?(o.ctype==="mono"?"Навес односкатный":"Навес двускатный"):base.name}; });
    S.pSel=S.posts[0].id; S.mode="posts"; S.src=t.n; S.rtab="posts"; goSec("posts"); }
  S.pop=true; }

// ---------- сборка окна ----------
function renderCad(){
  track(); if(!inputErr()) diffAfterEdit();
  document.body.classList.add("cad"); document.body.classList.remove("mn","haspop","hassel");
  document.body.classList.toggle("anim",!!S.anim); document.body.classList.toggle("heat",!!S.heat);
  S.side=S.side||"building"; S.view=S.view==="tpl"?"plan":(S.view||"plan"); secOf();
  const a=document.activeElement, fid=a&&a.id, sel0=a&&a.selectionStart;
  const pb=$(".pbody"), pTop=pb?pb.scrollTop:0, tb=$(".tbody"), tTop=tb?tb.scrollTop:0, nv=$(".tree"), nTop=nv?nv.scrollTop:0;
  savePZ();
  const P=propsPanel(), t=objType(), rd=S.rdOn!==false;
  $("#app").innerHTML=`<div class="cadw ${S.tblFull?"tfull":""}">
   <div class="ctitle"><i class="lg"></i><b>Нагрузки РК</b><span class="qa"><button data-act="saveJson" title="Сохранить проект в файл (Ctrl+S)">${IC("download")}</button><button data-act="undo" title="Отменить (Ctrl+Z)" ${HIST.u.length?"":"disabled"}>${IC("undo")}</button><button data-act="redo" title="Вернуть (Ctrl+Y)" ${HIST.r.length?"":"disabled"}>${IC("redo")}</button></span><span>— ${esc(projName())}</span><span class="ty">[${esc(t.n)}]</span><span class="rsp"></span><span class="tl2">СП РК EN 1991-1-4 · 1991-1-3 · НП</span></div>
   ${ribbon()}
   <div class="cmain">
    <aside class="dock"><div class="dh">Навигатор проекта</div><div class="tree">${navTree()}</div><div class="dh">Свойства <span>${esc(P.title)}</span></div><div class="pg">${P.html}</div></aside>
    <main class="center">${S.tblFull?"":`<div class="vwrap">${viewports()}</div>`}${tables()}</main>
    ${rd?`<aside class="rdock"><div class="dh">Нормы объекта <span>только применимые</span></div><div class="norms">${normsPanel()}</div><div class="dh">Журнал расчёта</div><div class="log">${journal()}</div></aside>`:""}
   </div>
   <footer class="cstatus">${statusBar()}</footer></div>${viewPal()}${ribbonMenu()}${dialog()}`;
  if(S.palOpen){ const q=$("#palq"); if(q) q.focus(); }
  if($(".pbody")) $(".pbody").scrollTop=pTop; if($(".tbody")) $(".tbody").scrollTop=tTop; if($(".tree")) $(".tree").scrollTop=nTop;
  if(fid){ const el=document.getElementById(fid); if(el){ el.focus(); try{ if(sel0!=null) el.setSelectionRange(sel0,sel0); }catch(_){} } }
  if(CAD.focus){ const el=document.getElementById(CAD.focus.replace(/[^\w]/g,"_")); CAD.focus=null; if(el){ for(let d=el.closest("details");d;d=d.parentElement&&d.parentElement.closest("details")) d.open=true; el.scrollIntoView({block:"center"}); el.focus(); const f=el.closest("label")||el; f.classList.add("flash"); setTimeout(()=>f.classList.remove("flash"),1600); } }
  initPZ(); save(); if(V3.tw!=null&&$("#v3")){ const tw=V3.tw; V3.tw=null; tween3d(tw); } }

// масштаб и сдвиг — у каждого плоского вида свой
function savePZCad(){ for(const [k,pz] of Object.entries(CAD.pz)){ try{ CAD.pzs[pz._k||k]={z:pz.getZoom(),p:pz.getPan(),w:pz._w}; pz.destroy(); }catch(_){} } CAD.pz={}; PZ=null; }
function initPZCad(){ if(!window.svgPanZoom) return;
  document.querySelectorAll(".vp .vc > svg").forEach(svg=>{ if(svg.id==="v3"||svg.id==="o3") return; const vk=svg.parentNode.dataset.vc;
    const k=vk+"|"+(S.mode||"")+"|"+svg.getAttribute("viewBox");
    try{ const pz=svgPanZoom(svg,{zoomScaleSensitivity:0.25,minZoom:0.5,maxZoom:30,dblClickZoomEnabled:false,fit:true,center:true}); pz._w=svg.clientWidth; pz._k=k;
      const o=CAD.pzs[k]; if(o&&Math.abs(o.w-pz._w)<2){ pz.zoom(o.z); pz.pan(o.p); } CAD.pz[vk]=pz; }catch(_){} });
  PZ=CAD.pz[S.vpAct]||null; }

window.render=function(){ return isCad()?renderCad():(document.body.classList.remove("cad"),renderClassic()); };
window.savePZ=function(){ return isCad()?savePZCad():savePZClassic(); };
window.initPZ=function(){ return isCad()?initPZCad():initPZClassic(); };

// ---------- команды окна (перехват до общего обработчика) ----------
document.addEventListener("click",e=>{ if(!isCad()) return;
  const b=e.target.closest("[data-act]"); if(!b) return; const a=b.dataset.act, v=b.dataset.v;
  const done=()=>{ e.stopImmediatePropagation(); e.preventDefault(); render(); };
  if(e.target.closest(".rmenu")){ CAD.menu=null; return; } // пункт меню выполнит общий обработчик
  if(a==="cadMenuX"){ CAD.menu=null; return done(); }
  if(a==="cadMenu"){ CAD.menu=CAD.menu===v?null:v; CAD.mrect=b.getBoundingClientRect(); return done(); }
  if(a==="cadGo"){ goTab(v); CAD.focus=b.dataset.k; return done(); }
  if(a==="cadTab"){ goTab(v); return done(); }
  if(a==="view"&&v==="tpl"){ CAD.dlg=true; CAD.dlgK=objType().k; CAD.dlgSub=null; return done(); }
  if(a==="view"&&["plan","sec","3d","walls"].includes(v)&&S.view!=="help"&&S.view!=="method"&&S.view!=="lira"&&!IMP){ S.vpAct=v; return done(); }
  if(a==="view"&&v==="loads"){ S.view="plan"; S.tt="loads"; S.tblOn=true; IMP=null; return done(); }
  if(a==="cadNew"){ CAD.dlg=true; CAD.dlgK=objType().k; CAD.dlgSub=null; return done(); }
  if(a==="cadDlgX"){ CAD.dlg=false; return done(); }
  if(a==="cadDlgSub"){ CAD.dlgSub=v; const f=TYPES.find(x=>x.sub===v); if(f&&TY[CAD.dlgK].sub!==v) CAD.dlgK=f.k; return done(); }
  if(a==="cadDlgK"){ CAD.dlgK=v; if(e.detail===2){ applyType(v); CAD.dlg=false; toast("Создан объект «"+TY[v].n+"». Ctrl+Z — вернуть прежний."); } return done(); }
  if(a==="cadDlgOk"){ applyType(CAD.dlgK); CAD.dlg=false; toast("Создан объект «"+TY[CAD.dlgK].n+"». Ctrl+Z — вернуть прежний."); return done(); }
  if(a==="cadVp"){ if(e.target.closest(".vb")) return; S.vpAct=v; PZ=CAD.pz[v]||null; if(v==="sec"||v==="plan"){ /* только активный вид */ } return done(); }
  if(a==="cadMax"){ S.vpMax=v||null; if(v) S.vpAct=v; return done(); }
  if(a==="cadZ"){ const k=b.dataset.k; e.stopImmediatePropagation(); e.preventDefault();
    if(k==="o3d"){ const O=CAD.o3; if(v==="in") O.zoom=Math.min(8,O.zoom*1.25); if(v==="out") O.zoom=Math.max(0.4,O.zoom/1.25); if(v==="fit"){ O.zoom=1; O.az=-35; O.el=24; } drawO3(); return; }
    if(k==="3d"){ if(v==="in") V3.zoom=Math.min(8,V3.zoom*1.25); if(v==="out") V3.zoom=Math.max(0.5,V3.zoom/1.25); if(v==="fit"){ V3.zoom=1; V3.az=35; V3.el=28; } draw3d(); return; }
    const pz=CAD.pz[k]; if(!pz) return; if(v==="in") pz.zoomIn(); else if(v==="out") pz.zoomOut(); else { pz.resize(); pz.fit(); pz.center(); } return; }
  if(a==="cadTT"){ S.tt=v; S.tblOn=true; if(v==="ocalc"||v==="oall"){} else if(v==="snow"&&S.mode!=="snow"){ goSec("snow"); S.rtab="snow"; } else if((v==="zones"||v==="loads")&&S.mode==="snow"){ goSec("wind"); } return done(); }
  if(a==="cadTbl"){ S.tblOn=S.tblOn===false; S.tblFull=false; return done(); }
  if(a==="cadTblFull"){ S.tblFull=!S.tblFull; S.tblOn=true; return done(); }
  if(a==="cadRd"){ S.rdOn=S.rdOn===false; return done(); }
  if(a==="cadNrAll"){ S.nrAll=!S.nrAll; return done(); }
  if(a==="cadCase"){ if(S.mode==="snow"){ goSec("wind"); S.rtab="wind"; } S.curCase=b.dataset.id; S.selZone=null; S.selEl=null; return done(); }
  if(a==="cadOpt"){ optSt().on=!optSt().on; return done(); }
  if(a==="cadDirs"){ S.rtab="wind"; goSec("wind"); S.pop=true; return done(); }
  if(a==="cadTheme"){ const r=document.documentElement, cur=r.dataset.theme||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"); r.dataset.theme=cur==="dark"?"light":"dark"; try{ localStorage.setItem("windzones.theme",r.dataset.theme); }catch(_){} return done(); }
  if(a==="cadClassic"){ S.ui="classic"; CAD.dlg=false; e.stopImmediatePropagation(); e.preventDefault(); document.body.classList.remove("cad"); render(); toast("Прежний интерфейс. Вернуть новый — кнопка «Новый интерфейс» вверху."); return; }
},true);
// 3D сооружения: поворот мышью, масштаб колесом
function drawO3(){ const o=$("#o3"); if(!o) return; const t=document.createElement("div"); t.innerHTML=obj3d(objOf()); o.replaceWith(t.firstChild); }
let DRO=null;
document.addEventListener("pointerdown",e=>{ if(!e.target.closest("#o3")) return; DRO={x:e.clientX,y:e.clientY,az:CAD.o3.az,el:CAD.o3.el}; });
document.addEventListener("pointermove",e=>{ if(!DRO) return; CAD.o3.az=DRO.az-(e.clientX-DRO.x)*0.4; CAD.o3.el=Math.max(5,Math.min(85,DRO.el+(e.clientY-DRO.y)*0.3)); if(!DRO.raf) DRO.raf=requestAnimationFrame(()=>{ if(DRO) DRO.raf=0; drawO3(); }); });
document.addEventListener("pointerup",()=>{ DRO=null; });
document.addEventListener("wheel",e=>{ if(!e.target.closest("#o3")) return; e.preventDefault(); CAD.o3.zoom=Math.max(0.4,Math.min(8,CAD.o3.zoom*(e.deltaY<0?1.15:1/1.15))); drawO3(); },{passive:false});
// в прежнем интерфейсе — кнопка возврата
document.addEventListener("click",e=>{ const b=e.target.closest("[data-act=cadUi]"); if(!b) return; e.stopImmediatePropagation(); S.ui="cad"; render(); },true);
document.addEventListener("keydown",e=>{ if(!isCad()||CAD.dlg) return; if(e.target.closest&&e.target.closest("input,textarea,select,[contenteditable]")) return;
  if(/^[1-4]$/.test(e.key)&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&S.view!=="help"&&S.view!=="method"){ const L=S.mode==="posts"?["o3d","odraw","oqp","ofig"]:vpList().map(x=>x[0]); S.vpAct=L[+e.key-1]; if(S.vpMax) S.vpMax=S.vpAct; e.stopImmediatePropagation(); e.preventDefault(); render(); } },true);
document.addEventListener("dblclick",e=>{ if(!isCad()) return; const h=e.target.closest(".vh"); if(!h) return; const k=h.dataset.v; S.vpMax=S.vpMax?null:k; S.vpAct=k; render(); });
document.addEventListener("keydown",e=>{ if(!isCad()) return; if(e.key==="Escape"&&CAD.dlg){ CAD.dlg=false; e.stopImmediatePropagation(); render(); }
  if(CAD.dlg&&e.key==="Enter"&&!e.target.closest("input,textarea,select")){ applyType(CAD.dlgK); CAD.dlg=false; e.stopImmediatePropagation(); render(); } },true);
window.addEventListener("resize",()=>{ if(isCad()) for(const pz of Object.values(CAD.pz)){ try{ pz.resize(); pz.fit(); pz.center(); }catch(_){} } });
try{ const th=localStorage.getItem("windzones.theme"); if(th) document.documentElement.dataset.theme=th; }catch(_){}
})();
// ---------- инструкция: окно программы ----------
if(typeof HELP!=="undefined"&&!HELP.some(h=>h[0]==="cad")) HELP.unshift(["cad","grid_view","Окно программы",()=>`<p class="lead">Окно устроено как в инженерных программах: сверху лента с вкладками, слева навигатор проекта и свойства, в центре четыре вида и таблицы, справа нормы объекта и журнал расчёта.</p>
 <h3>1. Тип объекта</h3><p>«Файл» или кнопка «Тип объекта» открывают диалог «Новый объект»: слева категории (здания однопролётные, многопролётные, с перепадами; навесы; стены и щиты; стойки, трубы, решётки; сферы и флаги; мосты), в центре значки типов, справа — превью и список разделов норм, которые будут применены. «Создать» строит объект с типовыми размерами; площадка и район сохраняются, Ctrl+Z возвращает прежний объект.</p>
 <h3>2. Лента</h3><ul><li><b>Главная</b> — проект: новый, открыть, сохранить, отмена; методология и инструкция.</li><li><b>Площадка</b> — район, местность, орография, cpi, cs·cd (общие для ветра и снега).</li><li><b>Геометрия</b> — корпуса, оси, высоты, кровли, прогоны, колонны; план из DXF.</li><li><b>Ветер</b> — направления, cpi, цвет зон, подписи на плане (буквы / cpe / w / q), карта q, эпюра, стрелки 3D, обтекание; Excel и сверки.</li><li><b>Снег</b> — район sk, схемы, q на прогонах, DXF снега.</li><li><b>Результаты</b> — таблицы во весь центр: зоны, комбинации и элементы, снег, проверки.</li><li><b>Сооружения</b> (для навесов, стоек, стен, щитов, сфер, флагов, мостов) — добавление элементов.</li><li><b>Выгрузка</b> — DXF для ЛИРА-САПР, Excel с формулами, сверка с Excel и ЛИРА.</li><li><b>Вид</b> — четыре вида или один, таблицы, панель норм, тема, прежний интерфейс.</li></ul>
 <h3>3. Навигатор и свойства</h3><p>В навигаторе — площадка, объект, корпуса, направления W1…W4 с зонами (у каждой зоны — w текущей комбинации), схемы снега, нагрузки, выгрузки. Клик по строке открывает её параметры в «Свойствах»; клик по зоне — карточку зоны (границы, qp, cpe, формула w, статус «принята / пересмотреть»).</p>
 <h3>4. Виды</h3><p>Ветер: 3D · план зон · разрез с эпюрой w · развёртка стен. Снег: 3D · план кровли с s · разрез · график μ(α) по табл. 5.2 (для нескольких корпусов — второй разрез). Сооружения: 3D · эпюра q(z), план навеса или фасад с силами · профиль qp(z) с отметкой ze · рисунок или таблица норм. Активный вид обведён; клавиши 1–4 выбирают вид, двойной клик по заголовку или ⤢ разворачивает его. Колесо — масштаб, перетаскивание — сдвиг (в 3D — поворот).</p>
 <h3>5. Таблицы</h3><p>«Зоны и давления» — для текущего направления: пункт норм, границы, ze, qp, cpe, k, w при cpi+ и cpi−; клик по строке выделяет зону на всех видах. «Комбинации и элементы» — нагрузки на колонны и прогоны. «Проверки» — ошибки и предупреждения ввода. ▴ разворачивает таблицы, ✕ скрывает.</p>
 <h3>6. Нормы объекта и журнал</h3><p>Справа — только пункты норм, которые применяются к этой модели, со значениями (vb, qp, e, h/d, cpi, sk…). Список строится по модели: добавили парапет или пролёт — пункт включается сам. Свёрнутая группа «Не применимо» показывает остальные. Журнал — ход расчёта по шагам.</p>`]);
if(typeof HELP!=="undefined") S.helpSec=S.helpSec||"cad";
if(typeof HELP!=="undefined"){ const st=HELP.find(h=>h[0]==="start"); if(st&&!st._cad){ const o=st[3]; st[3]=()=>S.ui!=="classic"?o().replace(/<figure[\s\S]*?<\/figure>/,""):o(); st._cad=1; } }

// ---------- оформление окна ----------
(function(){ const css=`
body.cad{overflow:hidden;background:#d9dde3}
body.cad #app{height:100vh}
.cadw{display:grid;grid-template-rows:28px auto auto 1fr 22px;height:100vh;font:12.5px var(--f-body);color:var(--ink)}
.ctitle{display:flex;align-items:center;gap:10px;padding:0 10px;background:#24364b;color:#e6edf5}
.ctitle .lg{width:15px;height:15px;background:#f5a524;border-radius:3px;display:inline-block}
.ctitle .ty{color:#f5c26b}
.mshade{position:fixed;inset:0;z-index:40}
.rmenu{position:fixed;z-index:41;min-width:240px;max-height:60vh;overflow:auto;background:var(--panel);border:1px solid var(--line-strong);box-shadow:0 10px 30px rgb(0 0 0/.2);padding:4px 0}
.rmenu .mi{display:flex;align-items:baseline;gap:6px;width:100%;border:0;background:none;text-align:left;padding:5px 12px;font:12.5px var(--f-body);color:var(--ink);cursor:pointer}
.rmenu .mi:hover{background:var(--soft)}
.rmenu .mh{padding:6px 12px 3px;font-size:11px;font-weight:600;color:var(--muted);border-top:1px solid var(--line)}
.rmenu .mh:first-child{border-top:0}
.rmenu .mh.av{color:#c0392b}
.rmenu .mi.av b{color:#c0392b}
.tn .pill.av{font-size:9.5px;padding:0 4px;margin-left:4px}.rmenu .mi.on{background:var(--accent-soft)}
.rmenu .mi i{width:12px;font-style:normal;color:var(--accent)}.rmenu .mi small{margin-left:auto;padding-left:12px;color:var(--faint);font-family:var(--f-mono)}
.pg .flash{animation:cadflash 1.6s ease-out}
@keyframes cadflash{0%,40%{box-shadow:0 0 0 3px #f5a524;border-radius:4px}100%{box-shadow:0 0 0 0 transparent}}
.ctitle .qa{display:flex;gap:2px}
.ctitle .qa button{border:0;background:none;color:#cdd8e4;width:24px;height:22px;display:grid;place-items:center;border-radius:3px;cursor:pointer}
.ctitle .qa button:hover{background:#3b5675}
.ctitle .qa button:disabled{opacity:.35}
.ctitle .qa .ic{width:16px;height:16px;fill:currentColor}.ctitle .tl2{color:#9fb2c7;font-size:11.5px}
.rsp{flex:1}
.rtabs{display:flex;align-items:flex-end;gap:2px;padding:3px 8px 0;background:#2f4660}
.rt{border:0;background:none;color:#d5e0eb;font:500 12.5px var(--f-body);padding:5px 14px;border-radius:3px 3px 0 0;cursor:pointer}
.rt:hover{background:#3b5675}
.rt.on{background:var(--panel);color:var(--ink);font-weight:600}
.rt.file{background:#f5a524;color:#1b1b1b;font-weight:600}
.rt.srch{color:#9fb2c7;font-size:11.5px}
.ribbon{display:flex;gap:0;min-height:84px;padding:4px 6px 0;background:var(--panel);border-bottom:1px solid var(--line-strong);overflow-x:auto}
.rg{display:flex;flex-direction:column;border-right:1px solid var(--line);padding:0 6px}
.rg .bt{display:flex;gap:2px;flex:1}
.rg .gl{font-size:10.5px;color:var(--faint);text-align:center;padding:2px 0 3px;white-space:nowrap}
.rb{width:70px;display:flex;flex-direction:column;align-items:center;gap:3px;padding:4px 2px 2px;font:11px/1.15 var(--f-body);text-align:center;color:var(--ink);border:1px solid transparent;border-radius:3px;background:none;cursor:pointer;hyphens:manual}
.rb:hover{background:var(--soft);border-color:var(--line)}
.rb.on{background:var(--accent-soft);border-color:color-mix(in srgb,var(--accent) 50%,transparent)}
.rb:disabled{opacity:.4}
.rb .ri{width:30px;height:28px;color:#2f6fb5;flex:none}
.cmain{display:grid;grid-template-columns:330px minmax(0,1fr) 290px;min-height:0;background:var(--line-strong);gap:1px}
.cadw .cmain:has(> :nth-child(2):last-child){grid-template-columns:330px minmax(0,1fr)}
.dock,.rdock{display:flex;flex-direction:column;min-height:0;background:var(--sunken)}
.dh{display:flex;justify-content:space-between;gap:8px;padding:4px 8px;background:var(--soft);border-bottom:1px solid var(--line);font-weight:600;color:var(--ink);flex:none}
.dh span{font-weight:400;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tree{flex:0 1 38%;min-height:90px;overflow:auto;padding:3px 0;border-bottom:1px solid var(--line)}
.tn{display:flex;align-items:center;gap:5px;padding:2px 6px;white-space:nowrap;cursor:pointer;line-height:1.5}
.tn:hover{background:var(--soft)}
.tn.sel{background:var(--accent-soft);box-shadow:inset 2px 0 0 var(--accent)}
.tn .ex{width:10px;color:var(--faint);font-size:9px;flex:none}
.tn .sw{width:12px;height:12px;border-radius:2px;flex:none;border:1px solid rgb(0 0 0/.15)}
.tn .tt{overflow:hidden;text-overflow:ellipsis;flex:0 0 auto;max-width:62%}
.tn .wh{color:var(--faint);font-size:11px}
.tn small{margin-left:auto;padding-left:8px;color:var(--faint);font:11px var(--f-mono);min-width:0;overflow:hidden;text-overflow:ellipsis}
.pg{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.pg .psel{flex:none;max-height:48%;overflow:auto;border-bottom:1px solid var(--line)}
.pg .psel .zcard{width:auto;position:static;border:0;border-radius:0;box-shadow:none;padding:10px 12px;background:var(--panel)}
.pg .psel .zx{display:none}
.pg .pbody{padding:10px;gap:12px;background:var(--panel);font-size:12.5px}
.pg input,.pg select,.pg textarea{font-size:13px;min-height:28px;padding:3px 7px}
.pg button.b{min-height:28px;font-size:12.5px;padding:0 9px}
.pg label.f{font-size:11.5px}
.pg .sec>h3{font-size:12px}
.rb.wide{width:auto;min-width:70px;max-width:120px}
.pg .fields{grid-template-columns:1fr 1fr}
.pg .hcard{display:flex;gap:10px;align-items:center;border:1px solid var(--line);border-radius:var(--r);padding:8px}
.pg .plist2{display:grid;gap:4px}
.center{display:flex;flex-direction:column;min-width:0;min-height:0;background:var(--line-strong);gap:1px}
.vwrap{flex:1;min-height:0;position:relative;display:flex;flex-direction:column}
.vps{flex:1;min-height:0;display:grid;grid-template-columns:1.35fr 1fr;grid-template-rows:1fr 1fr;gap:3px;padding:3px;background:#b9c0ca}
.vps.one{grid-template-columns:1fr;grid-template-rows:1fr}
.vp{position:relative;display:flex;flex-direction:column;min-width:0;min-height:0;background:var(--panel);border:1px solid #9aa3ae}
.vp.act{outline:2px solid #f5a524;outline-offset:-2px}
.vh{display:flex;align-items:center;gap:8px;height:22px;padding:0 6px;background:var(--soft);border-bottom:1px solid var(--line);font-size:11.5px;color:var(--ink);cursor:default;flex:none}
.vh span{margin-left:auto;color:var(--muted);font:11px var(--f-mono)}
.vh .vb{border:0;background:none;cursor:pointer;color:var(--muted);font-size:13px;padding:0 2px}
.vh .vb:hover{color:var(--ink)}
.cadw .vc.canvas{flex:1;min-height:0;border:0;border-radius:0;position:relative;overflow:hidden}
.cadw .vc > svg{display:block;width:100%!important;height:100%!important;min-height:0!important;background:var(--sunken)}
.cadw .vc .walls{position:absolute;inset:0;overflow:auto;padding:8px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px}
.cadw .vc .zoom{top:auto;bottom:6px;right:6px}
.cadw .vc .zoom button{width:26px;height:24px;font-size:13px}
.vleg{position:absolute;left:6px;bottom:6px;z-index:3;background:color-mix(in srgb,var(--panel) 92%,transparent);border:1px solid var(--line);border-radius:6px;padding:3px 8px;font-size:11.5px;max-width:60%}
.vleg .legend{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center}
.tpost svg:not(.ic){display:none!important}
.tpost .card{border:0;box-shadow:none;padding:6px 4px;margin:0}
.vfig{overflow:auto!important;background:#fff}
.nfig{padding:8px;display:grid;place-items:center}
.nfig img{max-width:100%;height:auto;display:block}
.vfull{flex:1;min-height:0;display:flex;flex-direction:column;background:var(--panel);overflow:auto}
.vfull > .stage{flex:1;min-height:0}
.cadw .inerr{background:var(--err-bg);color:var(--err);padding:4px 10px;display:flex;gap:6px;align-items:center}
.tbl2{flex:0 0 min(228px,34%);display:flex;flex-direction:column;min-height:0;background:var(--panel)}
.tbl2.full{flex:1}
.ttabs{display:flex;align-items:stretch;background:var(--soft);border-bottom:1px solid var(--line);flex:none}
.ttabs button{border:0;border-right:1px solid var(--line);background:none;padding:4px 12px;font:12px var(--f-body);color:var(--muted);cursor:pointer}
.ttabs button.on{background:var(--panel);color:var(--ink);font-weight:600}
.ttabs .tb{border-left:1px solid var(--line);border-right:0;padding:4px 9px}
.ttabs .cnt{display:inline-block;min-width:16px;padding:0 4px;border-radius:8px;background:var(--warn);color:#fff;font:600 10.5px/15px var(--f-mono)}
.ttabs .cnt.e{background:var(--err)}
.tbody{flex:1;min-height:0;overflow:auto;padding:0}
.tbody > .tbl,.tbody > div{margin:6px}
.tbody > .tbl.scroll{max-height:none}
table.ct{border-collapse:collapse;width:100%;font-size:12px;font-variant-numeric:tabular-nums}
table.ct th{position:sticky;top:0;background:var(--soft);border:1px solid var(--line);padding:3px 6px;font-weight:600;color:var(--ink);text-align:center;z-index:1}
table.ct td{border:1px solid var(--line);padding:2px 6px;text-align:right;font-family:var(--f-mono)}
table.ct td.l{text-align:left;font-family:var(--f-body)}
table.ct tr.click{cursor:pointer} table.ct tr.click:hover td{background:var(--soft)}
table.ct tr.sel td{background:color-mix(in srgb,#f5a524 18%,var(--panel))}
table.ct .sw{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;vertical-align:-1px;border:1px solid rgb(0 0 0/.15)}
table.ct .neg{color:var(--suct)} table.ct .pos{color:var(--press)}
.norms{flex:1;min-height:0;overflow:auto}
.nh{display:block;width:100%;text-align:left;padding:5px 8px 3px;font-size:11px;font-weight:600;color:var(--muted);background:none;border:0;border-bottom:1px solid var(--line)}
.nh.nx{cursor:pointer;color:var(--faint);margin-top:6px}
.nr{display:grid;grid-template-columns:14px 74px 1fr;gap:4px;padding:3px 8px;border-bottom:1px solid color-mix(in srgb,var(--line) 60%,transparent);align-items:start;font-size:12px}
.nr .st{font-weight:700;color:var(--ok)} .nr.na .st{color:var(--faint)}
.nr code{font:600 11.5px var(--f-mono);color:var(--accent)}
.nr i{display:block;font-style:normal;color:var(--muted);font:11px var(--f-mono)}
.nr.na code,.nr.na span{color:var(--faint)}
.log{flex:0 0 32%;overflow:auto;padding:6px 8px;font:11px/1.6 var(--f-mono);color:var(--muted);background:var(--panel)}
.log span{color:var(--faint)} .log .e{color:var(--err)}
.cstatus{display:flex;align-items:center;gap:20px;padding:0 10px;background:#24364b;color:#cdd8e4;font-size:11px;white-space:nowrap;overflow:hidden}
.cstatus b{color:#f5a524;font-weight:600}
.shade{position:fixed;inset:0;background:rgb(20 30 45/.45);z-index:50}
.dlg{position:fixed;z-index:51;left:50%;top:50%;transform:translate(-50%,-50%);width:min(1120px,96vw);height:min(660px,92vh);display:flex;flex-direction:column;background:var(--soft);border:1px solid #5b6b7e;box-shadow:0 18px 50px rgb(0 0 0/.4)}
.dtt{display:flex;align-items:center;height:30px;padding:0 10px;background:#2f4660;color:#fff;font-weight:600}
.dtt button{margin-left:auto;border:0;background:none;color:#cdd8e4;font-size:15px;cursor:pointer}
.dbd{flex:1;min-height:0;display:grid;grid-template-columns:200px 1fr 330px;gap:8px;padding:10px}
.box{background:var(--panel);border:1px solid var(--line-strong);min-height:0;overflow:auto}
.dtree{padding:6px 0}
.dt0{padding:4px 10px;font-weight:600}
.dt1{display:flex;justify-content:space-between;width:100%;border:0;background:none;text-align:left;padding:3px 10px 3px 24px;font:12.5px var(--f-body);color:var(--ink);cursor:pointer}
.dt1 small{color:var(--faint)} .dt1:hover{background:var(--soft)} .dt1.on{background:var(--accent-soft)}
.dmid{display:flex;flex-direction:column}
.dmid .lv{flex:1}
.lv{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:4px;padding:8px;align-content:start}
.lvi{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px;border:1px solid transparent;background:none;font:12px var(--f-body);color:var(--ink);text-align:center;cursor:pointer;border-radius:3px}
.lvi:hover{background:var(--soft)} .lvi.sel{background:var(--accent-soft);border-color:var(--accent)}
.lvi small{color:var(--faint);font-size:10.5px}
.ct.par td{font-size:12px}
.dprev{padding:10px;display:flex;flex-direction:column;gap:4px}
.dprev .pv{display:grid;place-items:center;background:var(--sunken);border:1px solid var(--line);padding:6px}
.cbl{display:grid;gap:2px;font-size:12px;overflow:auto}
.cb{display:flex;gap:6px;align-items:baseline}
.cb i{flex:none;width:13px;height:13px;border:1px solid var(--accent);background:var(--accent);color:#fff;font:700 9px/12px var(--f-body);text-align:center;font-style:normal}
.cb code{font:600 11px var(--f-mono);color:var(--accent);flex:none;min-width:58px}
.dft{display:flex;align-items:center;gap:8px;padding:8px 10px;border-top:1px solid var(--line)}
.vleg .row{font-size:10.5px!important;gap:2px 6px!important;margin:0!important}
.vleg .row i{width:9px!important;height:9px!important}
.vleg .legend{font-size:10.5px;gap:2px 6px}
.vleg{max-width:calc(100% - 50px)}
@media (max-width:1500px){.cmain{grid-template-columns:290px minmax(0,1fr) 250px}.nr{grid-template-columns:12px 64px 1fr}}
@media (max-width:1100px){.cmain{grid-template-columns:290px minmax(0,1fr)}.rdock{display:none}}
@media (max-width:760px){body.cad{overflow:auto}body.cad #app{height:auto}.cadw{height:auto;min-height:100vh;grid-template-rows:auto auto auto auto auto;overflow-x:hidden}
.ctitle{flex-wrap:wrap;padding:4px 8px;min-height:28px}.ctitle .tl2,.ctitle .ty{display:none}.ctitle > span:not(.qa):not(.rsp){overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:46vw}
.rtabs{overflow-x:auto;flex-wrap:nowrap}.rt{flex:none}.rt.srch,.rtabs .rsp{display:none}.ribbon{min-height:0}
.cmain{display:flex;flex-direction:column;min-width:0}.dock,.center,.rdock{min-width:0}
.tree{max-height:190px;flex:none}.pg{overflow:visible}.pg .psel{max-height:none}.pg .pbody{overflow:visible}.pg .fields{grid-template-columns:1fr}
.center{min-height:0}.vwrap{flex:none}.vps{grid-template-columns:1fr;grid-template-rows:repeat(4,300px)}.vps.one{grid-template-rows:420px}
.tbl2,.tbl2.full{flex:none;height:340px}.rdock{display:flex}.norms{max-height:320px}.log{flex:none;max-height:220px}
.cstatus{flex-wrap:wrap;white-space:normal;gap:4px 14px;padding:4px 10px}
.dlg{width:100vw;height:100vh;transform:none;left:0;top:0}.dbd{grid-template-columns:1fr;overflow:auto}.box{overflow:visible}}
`; const st=document.createElement("style"); st.textContent=css; document.head.appendChild(st); })();
try{ const q=new URLSearchParams(location.search).get("ui"); if(q==="classic"||q==="cad") S.ui=q; }catch(_){}
render();
// ---------- библиотека проектов: общая база на сервере (/api/projects, Cloudflare KV), готовые проекты (projects/index.json), база этого браузера ----------
var PLIB=window.PLIB||{st:"idle",list:[],err:"",srv:false};
const LKEY="wz.lib";
const libLocal=()=>{ try{ return JSON.parse(localStorage.getItem(LKEY)||"[]"); }catch(_){ return []; } };
const libLocalPut=L=>{ try{ localStorage.setItem(LKEY,JSON.stringify(L)); return true; }catch(_){ return false; } };
function libList(force){ if(typeof PLIB==="undefined"||!PLIB) PLIB={st:"idle",list:[],err:"",srv:false}; if(PLIB.st==="load"||(PLIB.st==="ok"&&!force)) return; PLIB={...PLIB,st:"load"};
  const get=u=>fetch(u,{cache:"no-store"}).then(r=>r.ok?r.json():Promise.reject(new Error("HTTP "+r.status)));
  Promise.allSettled([get("api/projects"),get("projects/index.json")]).then(([a,b])=>{
    const srv=a.status==="fulfilled"&&Array.isArray(a.value), L=[];
    if(srv) a.value.forEach(x=>L.push({...x,src:"srv"}));
    if(b.status==="fulfilled"&&Array.isArray(b.value)) b.value.forEach(x=>{ if(!L.some(y=>y.id===x.id)) L.push({...x,src:"lib"}); });
    libLocal().forEach(x=>L.push({id:x.id,name:x.name,desc:x.desc,date:x.date,src:"loc"}));
    PLIB={st:"ok",list:L,srv,err:!srv&&b.status!=="fulfilled"&&location.protocol==="file:"?"Готовые проекты доступны, когда программа открыта с сайта; сейчас — только база этого браузера.":""}; render(); }); }
function libApply(d,label){ if(!d||!Array.isArray(d.blocks)||!Array.isArray(d.cases)) throw new Error("файл проекта повреждён"); if(d.v!==S.v) throw new Error("проект из другой версии программы");
  try{ keepBak(); }catch(_){} const old=S; S=d; try{ allBlocks(); allModels(); }catch(err){ S=old; throw err; }
  S.check=null; S.pid=nid("p"); S.ui="cad"; S.rtab="proj"; HIST.silent=true; render(); toast("Открыт проект: "+(S.title||label)+". Прежний проект — в «Недавних» и в копии."); }
function libOpen(id,src){ if(!/^[\w-]+$/.test(id)) return Promise.resolve();
  if(src==="loc"){ try{ const x=libLocal().find(x=>x.id===id); if(!x) throw new Error("нет проекта"); libApply(JSON.parse(JSON.stringify(x.state)),x.name); }catch(err){ toast("Проект не открыт: "+(err.message||err),true); } return Promise.resolve(); }
  const url=src==="srv"?"api/projects/"+id:"projects/"+id+".json";
  return fetch(url,{cache:"no-store"}).then(r=>r.ok?r.json():(src?Promise.reject(new Error("нет проекта «"+id+"»")):fetch("api/projects/"+id,{cache:"no-store"}).then(r=>r.ok?r.json():Promise.reject(new Error("нет проекта «"+id+"»")))))
    .then(d=>{ libApply(d,id); if(src==="srv"||src==="loc") S.libId=id; }).catch(err=>toast("Проект не открыт: "+(err.message||err),true)); }
const slug=t=>{ const tr={а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"e",ж:"zh",з:"z",и:"i",й:"y",к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"h",ц:"c",ч:"ch",ш:"sh",щ:"sch",ъ:"",ы:"y",ь:"",э:"e",ю:"yu",я:"ya"};
  return String(t||"").toLowerCase().split("").map(c=>tr[c]??c).join("").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40)||"proekt"; };
async function libSave(){ const name=(document.getElementById("psName")||{}).value||projName()||"Проект", desc=(document.getElementById("psDesc")||{}).value||"";
  const id=S.libId&&PLIB.list.some(x=>x.id===S.libId&&(x.src==="srv"||x.src==="loc"))?S.libId:slug(name)+"-"+Date.now().toString(36).slice(-4);
  S.title=name; const state=JSON.parse(JSON.stringify({...S,results:null,check:null,libId:id}));
  if(PLIB.srv){ try{ const r=await fetch("api/projects/"+id,{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify({name,desc,state})}); const j=await r.json().catch(()=>({}));
      if(!r.ok) throw new Error(j.error||("HTTP "+r.status)); S.libId=id; render(); toast("Сохранено в общую базу: «"+name+"». Проект виден в списке на любом компьютере."); libList(true); return; }
    catch(err){ toast("Общая база не приняла проект ("+(err.message||err)+") — сохраняю в базу этого браузера.",true); } }
  const L=libLocal().filter(x=>x.id!==id); L.unshift({id,name,desc,date:new Date().toISOString().slice(0,10),state});
  if(!libLocalPut(L)){ toast("Не хватило места в браузере — сохраните проект в файл (.json).",true); return; }
  S.libId=id; render(); toast("Сохранено в базу этого браузера: «"+name+"»."); libList(true); }
async function libDel(id,src){ const x=PLIB.list.find(x=>x.id===id&&x.src===src); if(!x||!confirm("Удалить проект «"+x.name+"» из базы?")) return;
  if(src==="srv"){ const r=await fetch("api/projects/"+id,{method:"DELETE"}); if(!r.ok){ toast("Не удалось удалить",true); return; } }
  else libLocalPut(libLocal().filter(y=>y.id!==id));
  if(S.libId===id) S.libId=null; toast("Удалено: «"+x.name+"»"); libList(true); }
function projBody(){ libList(); const cur=S.libId||"";
  const SRC={srv:"общая база",lib:"готовый",loc:"этот браузер"};
  const card=p=>{ const on=cur&&cur===p.id; return `<div class="pcard ${on?"on":""}"><div class="pct"><b>${esc(p.name)}</b><span class="pill">${esc(SRC[p.src]||"")}${p.date?" · "+esc(p.date):""}</span></div>${p.desc?`<div class="fhint">${esc(p.desc)}</div>`:""}
     <div class="row" style="margin-top:6px"><button class="b p" data-act="libOpen" data-v="${esc(p.id)}" data-k="${p.src}">${IC("folder_open")}Открыть</button>${p.src!=="lib"?`<button class="b ghost" data-act="libDel" data-v="${esc(p.id)}" data-k="${p.src}">Удалить</button>`:""}${on?'<span class="pill ok">открыт</span>':""}</div></div>`; };
  const upd=cur&&PLIB.list.some(x=>x.id===cur&&(x.src==="srv"||x.src==="loc"));
  return `<div class="sec"><h3>Сохранить текущий проект в базу</h3>
   <div class="fhint">${PLIB.srv?"Общая база на сайте: проект с текущими настройками будет виден в этом списке на любом компьютере.":"Проект с текущими настройками сохранится в базу этого браузера (на этом компьютере). Чтобы перенести на другой компьютер — «Сохранить в файл»."}</div>
   <label class="f full"><span>Название</span><input id="psName" type="text" value="${esc(projName()||"")}"></label>
   <label class="f full"><span>Описание</span><textarea id="psDesc" rows="2" placeholder="что за здание, какие решения приняты">${esc((PLIB.list.find(x=>x.id===cur)||{}).desc||"")}</textarea></label>
   <div class="row"><button class="b p" data-act="libSave">${IC("save")}${upd?"Обновить в базе":"Сохранить в базу"}</button>${upd?`<span class="fhint">перезапишет «${esc((PLIB.list.find(x=>x.id===cur)||{}).name||"")}»</span>`:""}</div></div>
   <div class="sec"><h3>Проекты</h3>
   <div class="fhint">«Открыть» заменяет текущий проект; текущий остаётся в списке «Недавние проекты» ниже и в копии.</div>
   ${PLIB.err?`<div class="msg warn">${esc(PLIB.err)}</div>`:""}
   ${PLIB.st==="load"||PLIB.st==="idle"?`<div class="fhint">Загружаю список…</div>`:PLIB.list.length?`<div class="plib">${PLIB.list.map(card).join("")}</div>`:`<div class="fhint">Проектов нет.</div>`}
   <h3 style="margin-top:12px">Недавние проекты</h3><div class="plist2">${projMenu().replace(/<label class="f"[\s\S]*?<\/label>/,"")||`<div class="fhint">Других проектов нет</div>`}</div></div>`; }
document.addEventListener("click",e=>{ const b=e.target.closest("[data-act=libOpen],[data-act=libList],[data-act=libSave],[data-act=libDel]"); if(!b) return; e.stopImmediatePropagation();
  const a=b.dataset.act; if(a==="libList"){ libList(true); render(); } else if(a==="libSave") libSave(); else if(a==="libDel") libDel(b.dataset.v,b.dataset.k); else libOpen(b.dataset.v,b.dataset.k); },true);
(function(){ const st=document.createElement("style"); st.textContent=`.plib{display:flex;flex-direction:column;gap:8px;margin-top:6px}.pcard{border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:var(--card,transparent)}.pcard.on{border-color:var(--accent)}.pct{display:flex;gap:8px;align-items:center;justify-content:space-between}`; document.head.appendChild(st); })();
try{ const p=new URLSearchParams(location.search).get("p"); if(p) libOpen(p).then(()=>{ try{ history.replaceState(null,"",location.pathname); }catch(_){} }); }catch(_){}
