// Lê formatos antigos (.doc, .xls, .ppt, .ods, .xlsb) num processo separado da página
importScripts("xlsx.js", "word.js");
function planilha(dados) {
  const w = XLSX.read(dados, { type: "array", cellDates: false, dense: true });
  return w.SheetNames.map((n) => `[Planilha: ${n}]\n` + XLSX.utils.sheet_to_csv(w.Sheets[n], { FS: "\t", blankrows: false, strip: true })).join("\n\n");
}
function slides(dados) {
  const c = XLSX.CFB.read(dados, { type: "array" }), f = XLSX.CFB.find(c, "PowerPoint Document");
  if (!f) throw new Error("sem slides");
  const b = Uint8Array.from(f.content), v = new DataView(b.buffer), textos = [], lista = [];
  let n = 0, soltos = 0;
  const por = (i, t) => { t = t.replace(/[\r\v]/g, "\n").trim(); if (t && t !== "*") (textos[i] ??= []).push(t); };
  const andar = (p, fim, onde) => {
    while (p + 8 <= fim) {
      const vi = v.getUint16(p, true), tipo = v.getUint16(p + 2, true), tam = v.getUint32(p + 4, true), ini = p + 8, ate = Math.min(fim, ini + tam);
      if (tipo === 0x0fa0) por(onde(), new TextDecoder("utf-16le").decode(b.subarray(ini, ate)));
      else if (tipo === 0x0fa8) por(onde(), new TextDecoder("windows-1252").decode(b.subarray(ini, ate)));
      else if (tipo === 0x03f3) { if (vi >> 4 === 0) n++; }
      else if (tipo === 0x0ff0) { if (vi >> 4 === 0) { n = 0; andar(ini, ate, () => n); } } // textos na ordem da apresentação
      else if (tipo === 0x03ee) { const k = ++soltos; andar(ini, ate, () => k); }
      else if (tipo === 0x03f0) andar(ini, ate, () => "notas");
      else if (tipo === 0x03f8) {} // modelo do slide: só "clique para editar"
      else if ((vi & 15) === 15) andar(ini, ate, onde);
      p = ini + tam;
    }
  };
  andar(0, b.length, () => 0);
  const saida = [];
  for (let i = 0; i < textos.length; i++) if (textos[i]) saida.push(`${i ? `[Slide ${i}]\n` : ""}${[...new Set(textos[i])].join("\n")}`);
  if (textos.notas) saida.push(`[Anotações]\n${[...new Set(textos.notas)].join("\n")}`);
  return saida.join("\n\n");
}
onmessage = async ({ data: { tipo, dados } }) => {
  try { postMessage({ texto: (await { planilha, slides, doc: lerDoc }[tipo](dados)).trim() }); }
  catch (e) { postMessage({ erro: String(e?.message || e) }); }
};
