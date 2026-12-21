// =====================================================================================
//  База норм программы «Зоны ветрового давления»
//  Все таблицы, коэффициенты и оцифрованные графики, которыми пользуется программа,
//  лежат в файлах norms/*.js и берутся только отсюда: NORMS.get(id).
//
//  Запись:  NORMS.add(id, {
//     doc:   ключ документа (NORMS.docs),          ref:   пункт / таблица / рисунок нормы,
//     title: что это,                              page:  страница PDF нормы,
//     kind:  "table" | "curve" | "const" | "formula" | "list",
//     cols:  подписи столбцов (для таблиц),        rows:  строки таблицы,
//     curves:{имя:[[x,y],…]} (кусочно-линейные графики, между точками — линейно),
//     value: число или объект (константы),         fig:   картинка рисунка/таблицы в norms/fig/,
//     note:  как пользоваться, допущения оцифровки })
//  Порядок загрузки: core.js → wind.js → snow.js → sortament.js → index.html.
// =====================================================================================
(function(g){
  const N = g.NORMS = g.NORMS || {};
  N.docs = {
    W:   "СП РК EN 1991-1-4:2005/2011 «Воздействия на несущие конструкции. Ветровые воздействия» (изм. от 30.12.2021 № 216-НҚ)",
    WNP: "НП к СП РК EN 1991-1-4:2005/2011 (Национальное приложение)",
    S:   "СП РК EN 1991-1-3:2003/2011 «Воздействия на несущие конструкции. Снеговые нагрузки» (изм. от 30.12.2021 № 216-НҚ)",
    SNP: "НП к СП РК EN 1991-1-3:2003/2017 (Национальное приложение)",
    GOST:"Сортамент проката (ГОСТ Р 57837-2017, ГОСТ 8240-97)"
  };
  N.items = N.items || {};
  N.order = N.order || [];
  N.add = function(id, o){ if(N.items[id]) throw new Error("NORMS: повтор записи " + id); o.id = id; N.items[id] = o; N.order.push(id); return o; };
  N.get = function(id){ const o = N.items[id]; if(!o) throw new Error("NORMS: нет записи " + id + " — проверьте файлы norms/*.js"); return o; };
  N.rows = id => N.get(id).rows;
  N.val  = id => N.get(id).value;
  N.cur  = (id, name) => { const c = N.get(id).curves[name]; if(!c) throw new Error("NORMS: нет кривой " + name + " в " + id); return c; };
  // кусочно-линейная интерполяция по точкам [[x,y],…]; за пределами — крайние значения (как на графиках норм)
  N.lin = function(pts, x){ const n = pts.length; if(x <= pts[0][0]) return pts[0][1]; if(x >= pts[n-1][0]) return pts[n-1][1];
    let i = 0; while(i < n-2 && x > pts[i+1][0]) i++; const [x0,y0] = pts[i], [x1,y1] = pts[i+1]; return x1 === x0 ? y1 : y0 + (y1-y0)*(x-x0)/(x1-x0); };
  // то же по логарифмической оси x
  N.logLin = function(pts, x){ return N.lin(pts.map(([a,b]) => [Math.log10(a), b]), Math.log10(x)); };
  // подпись источника: «СП РК EN 1991-1-4, табл. 7.1»
  N.src = function(id){ const o = N.get(id); const d = {W:"СП РК EN 1991-1-4",WNP:"НП к СП РК EN 1991-1-4",S:"СП РК EN 1991-1-3",SNP:"НП к СП РК EN 1991-1-3",GOST:"сортамент"}[o.doc] || o.doc; return d + ", " + o.ref; };
})(typeof window !== "undefined" ? window : globalThis);
