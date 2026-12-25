const $ = (id) => document.getElementById(id);
const API = "https://api.nano-gpt.com/api/v1";
const guardar = (k, v) => {
  try { v === null ? localStorage.removeItem("chat-" + k) : localStorage.setItem("chat-" + k, v); return true; }
  catch { return false; }
};
const ler = (k) => { try { return localStorage.getItem("chat-" + k); } catch { return null; } };
const lerLista = (k) => { try { const v = JSON.parse(ler(k)); return Array.isArray(v) ? v : []; } catch { return []; } };

const SETA = '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
const PARAR = '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="1" fill="currentColor"/></svg>';
const celular = matchMedia("(max-width:760px)");

let conversas = [];
let pendentes = []; // anexos da mensagem que está sendo escrita
let responderEmHtml = ler("html") !== "0";
let favoritos = lerLista("favoritos");
let chave = ler("chave") || "";
let modelo = ler("modelo") || "";
let modelos = [];
let atual = null;
let controle = null; // existe enquanto a IA responde

/* ---------- Texto da IA -> HTML (tudo é escapado antes) ---------- */
const escapar = (t) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function linha(t) {
  const guardados = [];
  const reter = (html) => `\u0000${guardados.push(html) - 1}\u0000`;
  t = t.replace(/\u0000/g, "").replace(/(?<!`)(`+)(?!`)(.*?[^`])\1(?!`)/g, (_, a, c) => reter(`<code>${escapar(c)}</code>`))
    .replace(/\\([*_#$~|])/g, (_, c) => reter(escapar(c)));
  t = t.replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:)(?:[^\s()]|\([^\s()]*\))+)(?:\s+"[^"]*")?\)/g, (_, r, u) =>
    reter(`<a href="${escapar(u)}" target="_blank" rel="noopener noreferrer">${escapar(r)}</a>`));
  t = escapar(t).replace(/&#60;br\s*\/?&#62;/gi, "<br>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\w)/g, "$1<em>$2</em>");
  const devolver = (s) => s.replace(/\u0000(\d+)\u0000/g, (_, i) => devolver(guardados[i] || ""));
  return devolver(t);
}
const EXTENSOES = { html: "html", svg: "svg", css: "css", javascript: "js", js: "js", typescript: "ts", ts: "ts", python: "py", py: "py", json: "json", csv: "csv", markdown: "md", md: "md", bash: "sh", sh: "sh", sql: "sql", xml: "xml", yaml: "yml", yml: "yml", php: "php", java: "java", txt: "txt", text: "txt" };
// Página pronta vira cartão que abre no leitor; o resto vira bloco de código
function bloco(info, codigo, escrevendo) {
  const partes = info.split(/\s+/).filter(Boolean);
  let tipo = (partes[0] || "").toLowerCase();
  let nome = (info.match(/=\s*["']([^"']+\.\w{1,5})["']/)?.[1] || info.match(/[^\s=:"'{}]+\.\w{1,5}(?=["'}\s]|$)/)?.[0] || "").replace(/^.*[\/\\]/, "");
  if (nome && partes[0].includes(nome)) tipo = nome.split(".").pop().toLowerCase();
  if (!tipo && /^\s*<(!doctype html|html)/i.test(codigo)) tipo = "html";
  if (tipo === "htm") tipo = "html";
  if (tipo === "xml" && /^\s*(<\?xml[^>]*>\s*)?<svg/i.test(codigo)) tipo = "svg";
  const pagina = tipo === "html" || tipo === "svg";
  if (!nome) nome = (pagina ? "pagina." : "arquivo.") + (EXTENSOES[tipo] || "txt");
  const guardado = `data-nome="${escapar(nome)}"`;
  if (pagina) {
    if (escrevendo) return `<div class="cartao"><div><strong>${escapar(nome)}</strong><small class="pensando">Escrevendo… ${codigo.split("\n").length} linhas</small></div></div>`;
    const titulo = codigo.match(/<title[^>]*>([^<]+)</i)?.[1].trim() || nome;
    return `<div class="cartao" data-arquivo ${guardado}><button type="button" class="abrirPagina" data-abrir><strong>${linha(titulo)}</strong><small>${escapar(nome)} · clique para abrir</small></button><button type="button" class="baixar" data-baixar>Baixar</button><code hidden>${escapar(codigo)}</code></div>`;
  }
  return `<div class="codigo" data-arquivo ${guardado}><div><span>${escapar(nome.startsWith("arquivo.") ? tipo || "texto" : nome)}</span><span class="botoes"><button type="button" data-copiar>Copiar</button><button type="button" data-baixar>Baixar</button></span></div><pre><code>${escapar(codigo)}</code></pre></div>`;
}
function formatar(texto, aoVivo = false) {
  const PAGINA = /^\s*<(!doctype html|html(\s[^>]*)?>\s*(<|$))/i, FIM = /<\/html>/i;
  const L = texto.replace(/\r/g, "").split("\n");
  const especial = /^\s*(```|~~~|<!doctype html|#{1,6} |[-*+] |\d+[.)] |> ?|\|)|^\s*(-{3,}|\*{3,})\s*$/;
  let html = "", i = 0;
  while (i < L.length) {
    const l = L[i];
    let m;
    if (!l.trim()) { i++; continue; }
    if (PAGINA.test(l)) { // alguns modelos mandam a página sem marcar como código
      const codigo = [];
      while (i < L.length && !FIM.test(L[i])) codigo.push(L[i++]);
      const aberto = i >= L.length;
      if (!aberto) codigo.push(L[i++]);
      html += bloco("html", codigo.join("\n"), aberto && aoVivo);
    } else if ((m = l.match(/^(\s*)(`{3,}(?=[^`]*$)|~{3,})(.*)/))) {
      const codigo = [], cerca = new RegExp("^\\s*" + m[2][0] + "{" + m[2].length + ",}\\s*$"), recuo = new RegExp("^[ \\t]{0," + m[1].length + "}");
      i++;
      if (PAGINA.test(L[i] || "")) { // crases dentro da página não fecham o bloco: só depois de </html>
        const f = L.findIndex((x, k) => k >= i && FIM.test(x)), outra = L.findIndex((x, k) => k > i && /^\s*```html/i.test(x));
        if (f >= 0 && (outra < 0 || f < outra)) while (i <= f) codigo.push(L[i++].replace(recuo, ""));
      }
      for (; i < L.length && !cerca.test(L[i]); i++) codigo.push(L[i].replace(recuo, ""));
      const aberto = i >= L.length;
      i++;
      html += bloco(m[3].trim(), codigo.join("\n"), aberto && aoVivo);
    } else if ((m = l.match(/^\s*(#{1,6}) (.*)/))) {
      const h = m[1].length < 3 ? "h3" : "h4";
      html += `<${h}>${linha(m[2])}</${h}>`; i++;
    } else if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { html += "<hr>"; i++;
    } else if (/^\s*\|/.test(l) && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(L[i + 1] || "")) {
      const celulas = (s) => s.trim().replace(/^\||(?<!\\)\|$/g, "").split(/(?<!\\)\|/).map((c) => linha(c.trim().replace(/\\\|/g, "|")));
      html += `<div class="tabela"><table><thead><tr>${celulas(l).map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>`;
      for (i += 2; i < L.length && /^\s*\|/.test(L[i]); i++) html += `<tr>${celulas(L[i]).map((c) => `<td>${c}</td>`).join("")}</tr>`;
      html += "</tbody></table></div>";
    } else if (/^\s*([-*+]|\d+[.)]) /.test(l)) {
      const pilha = [];
      for (; i < L.length; i++) {
        const li = L[i].match(/^(\s*)([-*+]|\d+[.)]) (.*)/);
        if (!li) {
          if (!L[i].trim() && /^\s*([-*+]|\d+[.)]) /.test(L[i + 1] || "")) continue;
          if (L[i].trim() && /^\s{2,}/.test(L[i]) && !especial.test(L[i])) { html += "<br>" + linha(L[i].trim()); continue; }
          break;
        }
        const recuo = li[1].length, tipo = /\d/.test(li[2]) ? "ol" : "ul";
        while (pilha.length > 1 && recuo < pilha.at(-1).recuo) html += `</li></${pilha.pop().tipo}>`;
        const topo = pilha.at(-1);
        if (topo && recuo < topo.recuo + 2) {
          html += "</li>";
          if (topo.tipo !== tipo) { html += `</${topo.tipo}>` + (tipo === "ol" ? `<ol start="${parseInt(li[2])}">` : "<ul>"); topo.tipo = tipo; }
        } else {
          pilha.push({ recuo, tipo });
          html += tipo === "ol" ? `<ol start="${parseInt(li[2])}">` : "<ul>";
        }
        if (/^(```|~~~)/.test(li[3])) { html += "<li>"; L[i] = " ".repeat(recuo + li[2].length + 1) + li[3]; break; }
        html += `<li>${linha(li[3])}`;
      }
      while (pilha.length) html += `</li></${pilha.pop().tipo}>`;
    } else if (/^\s*>/.test(l)) {
      const q = [];
      for (; i < L.length && /^\s*>/.test(L[i]); i++) q.push(linha(L[i].replace(/^\s*> ?/, "")));
      html += `<blockquote>${q.join("<br>")}</blockquote>`;
    } else {
      const p = [linha(l)];
      for (i++; i < L.length && L[i].trim() && !especial.test(L[i]); i++) p.push(linha(L[i]));
      html += `<p>${p.join("<br>")}</p>`;
    }
  }
  return html;
}


/* ---------- Banco local (IndexedDB): conversas e anexos ---------- */
const banco = new Promise((ok, falha) => {
  const p = indexedDB.open("meu-chat", 1);
  p.onupgradeneeded = () => {
    p.result.createObjectStore("conversas", { keyPath: "id" });
    p.result.createObjectStore("anexos", { keyPath: "id" });
  };
  p.onsuccess = () => ok(p.result);
  p.onerror = () => falha(p.error);
});
banco.catch(() => {});
async function noBanco(loja, modo, acao) {
  const db = await banco;
  return new Promise((ok, falha) => {
    const t = db.transaction(loja, modo), r = acao(t.objectStore(loja));
    t.oncomplete = () => ok(r?.result);
    t.onerror = t.onabort = () => falha(t.error);
  });
}
const memoria = new Map(); // anexos já lidos nesta visita
async function pegarAnexo(id) {
  if (!memoria.has(id)) {
    const a = await noBanco("anexos", "readonly", (l) => l.get(id)).catch(() => null);
    if (a) memoria.set(id, a);
  }
  return memoria.get(id);
}

/* ---------- Leitura de arquivos ---------- */
const MB = 1024 * 1024;
const extensao = (n) => (n.match(/\.([^.]+)$/)?.[1] || "").toLowerCase();
class Aviso extends Error {}

// Print comprido de celular: reduzido inteiro ficaria ilegível, então vai em pedaços
async function fatiar(f) {
  const bmp = await createImageBitmap(f, { imageOrientation: "from-image" }).catch(() => null);
  if (!bmp) return;
  const { width: w, height: h } = bmp, partes = [];
  if (h > 1568 && h > w * 2.5) {
    const c = document.createElement("canvas"), x = c.getContext("2d");
    const e = Math.min(1, 1080 / w, (20 * 1400) / h), passo = 1400 / e;
    for (let y = 0; y < h; y += passo) {
      const alto = Math.min(h - y, 1460 / e); // 60 px repetidos para não cortar uma linha ao meio
      c.width = Math.max(1, Math.round(w * e)); c.height = Math.max(1, Math.round(alto * e));
      x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(bmp, 0, y, w, alto, 0, 0, c.width, c.height);
      partes.push(await paraJpeg(c));
    }
  }
  bmp.close();
  return partes.length ? partes : undefined;
}
async function reduzirImagem(origem, minimo = 0) {
  let bmp;
  try { bmp = await createImageBitmap(origem, { imageOrientation: "from-image" }); }
  catch { throw new Aviso("O navegador não abre este formato de imagem. Use JPG ou PNG."); }
  if (Math.min(bmp.width, bmp.height) < minimo) { bmp.close(); return null; }
  const e = Math.min(1, 1568 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * e)); c.height = Math.max(1, Math.round(bmp.height * e));
  const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return paraJpeg(c);
}
const paraJpeg = (c, q = 0.88) => new Promise((ok, falha) => c.toBlob((b) => (b ? ok(b) : falha(new Aviso("Não consegui ler a imagem."))), "image/jpeg", q));

let pdfjs;
async function lerPdf(arquivo, progresso) {
  pdfjs ??= import("./lib/pdf.min.mjs").then((m) => {
    m.GlobalWorkerOptions.workerSrc = new URL("lib/pdf.worker.min.mjs", document.baseURI).href;
    return m;
  });
  const lib = await pdfjs.catch(() => { pdfjs = undefined; throw new Aviso("Não consegui carregar o leitor de PDF. Tente de novo."); });
  const tarefa = lib.getDocument({ data: await arquivo.arrayBuffer(), wasmUrl: new URL("lib/wasm/", document.baseURI).href });
  let doc;
  try { doc = await tarefa.promise; }
  catch (e) { throw new Aviso(e?.name === "PasswordException" ? "Este PDF tem senha. Tire a senha e envie de novo." : "Não consegui abrir este PDF."); }
  try {
    let texto = "";
    const semTexto = [];
    for (let n = 1; n <= doc.numPages; n++) {
      progresso(`página ${n} de ${doc.numPages}`);
      const pg = await doc.getPage(n);
      const t = (await pg.getTextContent()).items.map((i) => (i.str ?? "") + (i.hasEOL ? "\n" : "")).join("").trim();
      const campos = (await pg.getAnnotations()).filter((a) => a.fieldName && a.fieldValue && a.fieldValue !== "Off").map((a) => `${a.alternativeText || a.fieldName}: ${a.fieldValue}`).join("\n");
      texto += `\n[Página ${n}]\n${t}\n${campos && `[Campos preenchidos]\n${campos}\n`}`;
      if (t.length < 40) semTexto.push(n);
      pg.cleanup();
    }
    // PDF curto vai também como imagem (layout, gráficos); em PDF longo, só as páginas escaneadas
    const ver = doc.numPages <= 10 ? Array.from({ length: doc.numPages }, (_, i) => i + 1) : semTexto;
    const imagens = [], teto = (18 * MB) / ver.length; // o PDF inteiro precisa caber num envio
    for (const n of ver) {
      progresso(`imagem ${imagens.length + 1} de ${ver.length}`);
      const pg = await doc.getPage(n), v1 = pg.getViewport({ scale: 1 });
      const v = pg.getViewport({ scale: (ver.length > 40 ? 1100 : 1400) / Math.max(v1.width, v1.height) });
      const c = document.createElement("canvas");
      c.width = Math.round(v.width); c.height = Math.round(v.height);
      await pg.render({ canvas: c, viewport: v }).promise;
      let b = await paraJpeg(c);
      for (const q of [0.7, 0.5, 0.35, 0.2]) if (b.size > teto) b = await paraJpeg(c, q);
      imagens.push(b);
      c.width = c.height = 0; pg.cleanup();
    }
    return { texto: semTexto.length === doc.numPages ? "" : texto.trim(), imagens };
  } finally { tarefa.destroy(); }
}

/* Word, Excel e PowerPoint são arquivos ZIP com XML dentro */
const xml = (dados) => new DOMParser().parseFromString(new TextDecoder().decode(dados), "application/xml");
const tags = (no, nome) => [...no.getElementsByTagNameNS("*", nome)];
const atributo = (no, nome) => [...no.attributes].find((a) => a.localName === nome)?.value;
const porNumero = (a, b) => a.match(/(\d+)\.xml/)[1] - b.match(/(\d+)\.xml/)[1];
async function lerOffice(arquivo, tipo) {
  const dados = new Uint8Array(await arquivo.arrayBuffer());
  const z = await new Promise((ok, falha) => fflate.unzip(dados, { filter: (f) => /\.(xml|rels|png|jpe?g|webp|gif)$/i.test(f.name) },
    (e, r) => (e ? falha(new Aviso("Este arquivo parece corrompido ou protegido por senha.")) : ok(r))));
  let texto = "";
  if (tipo === "docx") {
    if (!z["word/document.xml"]) throw new Aviso("Não consegui abrir este Word.");
    const paragrafo = (no) => {
      let s = "";
      for (const n of no.children) {
        const l = n.localName;
        if (["Fallback", "pPr", "rPr", "moveFrom"].includes(l)) continue; // Fallback repete a caixa de texto
        if (l === "t") s += n.textContent;
        else if (l === "tab") s += "\t";
        else if (l === "br" || l === "cr") s += "\n";
        else if (l === "noBreakHyphen") s += "-";
        else if (l === "txbxContent") s += "\n" + blocos(n);
        else s += paragrafo(n);
      }
      return s;
    };
    const filhos = (no, nome) => [...no.children].flatMap((f) => (f.localName === nome ? [f] : ["sdt", "sdtContent", "customXml", "ins"].includes(f.localName) ? filhos(f, nome) : []));
    const blocos = (no) => {
      let s = "";
      for (const f of no.children) {
        if (f.localName === "p") s += paragrafo(f) + "\n";
        else if (f.localName === "tbl") {
          for (const tr of filhos(f, "tr")) s += "| " + filhos(tr, "tc").map((c) => blocos(c).trim().replace(/\n+/g, " ")).join(" | ") + " |\n";
        } else if (["sdt", "sdtContent", "customXml", "body"].includes(f.localName)) s += blocos(f);
      }
      return s;
    };
    texto += blocos(xml(z["word/document.xml"]).documentElement);
    const bordas = new Set(Object.keys(z).filter((n) => /^word\/(header|footer)\d*\.xml$/.test(n)).map((n) => blocos(xml(z[n]).documentElement).trim()).filter(Boolean));
    if (bordas.size) texto += `\n[Cabeçalho e rodapé]\n${[...bordas].join("\n")}\n`;
    for (const n of ["word/footnotes.xml", "word/endnotes.xml"]) if (z[n]) {
      const t = tags(xml(z[n]), "p").map(paragrafo).filter((s) => s.trim()).join("\n");
      if (t) texto += `\n[Notas]\n${t}\n`;
    }
  } else if (tipo === "pptx") {
    const ligacoes = (n) => (z[n] ? tags(xml(z[n]), "Relationship") : []);
    const linhas = (no) => tags(no, "*").filter((n) => n.localName === "tr" || (n.localName === "p" && n.namespaceURI.includes("drawingml") && !n.closest("tr")))
      .map((n) => (n.localName === "tr" ? "| " + tags(n, "tc").map((c) => tags(c, "p").map(frase).join(" ")).join(" | ") + " |" : frase(n))).filter(Boolean).join("\n");
    const frase = (p) => tags(p, "*").map((n) => (n.localName === "t" ? n.textContent : n.localName === "br" ? "\n" : "")).join("");
    let slides = Object.keys(z).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort(porNumero);
    if (z["ppt/presentation.xml"]) { // a ordem de exibição fica aqui, não no número do arquivo
      const alvo = Object.fromEntries(ligacoes("ppt/_rels/presentation.xml.rels").map((r) => [r.getAttribute("Id"), r.getAttribute("Target").replace(/^\/ppt\//, "")]));
      const ordem = tags(xml(z["ppt/presentation.xml"]), "sldId").map((s) => "ppt/" + alvo[[...s.attributes].find((a) => a.localName === "id" && a.name !== "id")?.value]).filter((n) => z[n]);
      if (ordem.length) slides = ordem;
    }
    slides.forEach((n, i) => {
      texto += `\n[Slide ${i + 1}]\n${linhas(xml(z[n]))}\n`;
      const nota = ligacoes(n.replace("slides/", "slides/_rels/") + ".rels").find((r) => r.getAttribute("Type").endsWith("/notesSlide"));
      const x = nota && z["ppt/notesSlides/" + nota.getAttribute("Target").split("/").pop()];
      const t = x && tags(xml(x), "sp").filter((s) => tags(s, "ph")[0]?.getAttribute("type") === "body").map(linhas).join("\n");
      if (t) texto += `[Notas do slide ${i + 1}]\n${t}\n`;
    });
  } else {
    if (!z["xl/workbook.xml"]) throw new Aviso("Não consegui abrir esta planilha.");
    const frases = z["xl/sharedStrings.xml"] ? tags(xml(z["xl/sharedStrings.xml"]), "si").map((s) => tags(s, "t").filter((t) => t.parentNode.localName !== "rPh").map((t) => t.textContent).join("")) : [];
    const datas = new Set(), horas = new Set(), porcento = new Set();
    if (z["xl/styles.xml"]) {
      const st = xml(z["xl/styles.xml"]), meus = {};
      tags(st, "numFmt").forEach((f) => (meus[atributo(f, "numFmtId")] = atributo(f, "formatCode") || ""));
      const xfs = tags(st, "cellXfs")[0];
      if (xfs) [...xfs.children].forEach((x, i) => {
        const id = +atributo(x, "numFmtId"), fmt = meus[id] || "";
        if (id === 46 || /\[h+\]/i.test(fmt)) return horas.add(i); // total de horas, pode passar de 24
        if (id === 9 || id === 10 || /%/.test(fmt)) return porcento.add(i);
        if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47) || /[dmyh]/i.test((meus[id] || "").replace(/"[^"]*"|\[[^\]]*\]|\\./g, ""))) datas.add(i);
      });
    }
    const wb = xml(z["xl/workbook.xml"]), rel = {};
    const base1904 = ["1", "true"].includes(atributo(tags(wb, "workbookPr")[0] || wb.documentElement, "date1904"));
    if (z["xl/_rels/workbook.xml.rels"]) tags(xml(z["xl/_rels/workbook.xml.rels"]), "Relationship").forEach((r) => (rel[r.getAttribute("Id")] = r.getAttribute("Target")));
    const coluna = (r) => [...r.replace(/\d/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
    const data = (v) => {
      const s = new Date(Math.round((v - 25569 + (base1904 ? 1462 : 0)) * 86400) * 1000).toISOString();
      return v < 1 ? s.slice(11, 19) : v % 1 ? s.slice(0, 19).replace("T", " ") : s.slice(0, 10);
    };
    for (const s of tags(wb, "sheet")) {
      const alvo = rel[[...s.attributes].find((a) => a.localName === "id" && a.name !== "id")?.value] || "";
      const folha = z[alvo.startsWith("/") ? alvo.slice(1) : "xl/" + alvo];
      if (!folha) continue;
      texto += `\n[Planilha: ${s.getAttribute("name")}]\n`;
      for (const linhaX of tags(xml(folha), "row")) {
        const cel = [];
        for (const c of tags(linhaX, "c")) {
          const t = c.getAttribute("t"), v = tags(c, "v")[0]?.textContent ?? "";
          let val = t === "s" ? frases[+v] ?? "" : t === "inlineStr" ? tags(c, "t").map((x) => x.textContent).join("") : t === "b" ? (v === "1" ? "VERDADEIRO" : "FALSO") : v;
          if ((!t || t === "n") && v !== "" && datas.has(+c.getAttribute("s"))) try { val = data(+v); } catch {}
          if ((!t || t === "n") && v !== "" && horas.has(+c.getAttribute("s"))) {
            const seg = Math.round(Math.abs(v) * 86400), d2 = (n) => String(n).padStart(2, "0");
            val = `${v < 0 ? "-" : ""}${Math.floor(seg / 3600)}:${d2(Math.floor(seg / 60) % 60)}:${d2(seg % 60)}`;
          }
          if ((!t || t === "n") && v !== "" && porcento.has(+c.getAttribute("s"))) val = +(v * 100).toFixed(6) + "%";
          if (v === "" && t !== "str" && tags(c, "f")[0]?.textContent) val = "=" + tags(c, "f")[0].textContent; // fórmula sem resultado salvo
          const ref = c.getAttribute("r");
          cel[ref ? coluna(ref) : cel.length] = val.replace(/[\t\n]+/g, " ");
        }
        if (cel.some(Boolean)) texto += Array.from(cel, (x) => x ?? "").join("\t").replace(/\t+$/, "") + "\n";
      }
    }
  }
  const imagens = [];
  for (const n of Object.keys(z).filter((n) => /\/media\/.*\.(png|jpe?g|webp|gif)$/i.test(n)).slice(0, 20)) {
    const b = await reduzirImagem(new Blob([z[n]])).catch(() => null);
    if (b) imagens.push(b);
  }
  return { texto: texto.trim(), imagens };
}

const VIDEOS = { mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska", avi: "video/x-msvideo", m4v: "video/mp4", "3gp": "video/3gpp" };
const NAO_LE = { doc: "Salve como .docx e envie de novo.", xls: "Salve como .xlsx e envie de novo.", ppt: "Salve como .pptx e envie de novo.", rtf: "Salve como .docx e envie de novo.", odt: "Salve como .docx e envie de novo.", ods: "Salve como .xlsx e envie de novo.", zip: "Extraia os arquivos e envie direto.", rar: "Extraia os arquivos e envie direto." };

// Áudio que o navegador chama de vídeo (.mpeg do WhatsApp, .webm e .mp4 só com som)
async function soAudio(f) {
  const t = new TextDecoder("latin1").decode(await new Blob([f.slice(0, 4 * MB), f.slice(Math.max(4 * MB, f.size - 4 * MB))]).arrayBuffer());
  return /^(ID3|\xff[\xe2-\xfb])/.test(t) || (/hdlr[\s\S]{8}soun|A_(OPUS|VORBIS|AAC|MPEG|PCM)/.test(t) && !/hdlr[\s\S]{8}vide|V_(VP|AV1|MPEG|MJPEG|THEORA)/.test(t));
}
// Arquivo sem extensão (comum no WhatsApp do Android: "DOC-2026-WA0001."): olha o começo do conteúdo
async function adivinhar(f) {
  const t = new TextDecoder("latin1").decode(await f.slice(0, 12).arrayBuffer());
  if (t.startsWith("%PDF")) return "pdf";
  if (t.slice(1, 4) === "PNG") return "png";
  if (t.startsWith("\xff\xd8\xff")) return "jpg";
  if (t.startsWith("GIF8")) return "gif";
  if (t.startsWith("RIFF") && t.endsWith("WEBP")) return "webp";
  if (!t.startsWith("PK")) return "";
  const z = new TextDecoder("latin1").decode(await f.arrayBuffer());
  return z.includes("word/document.xml") ? "docx" : z.includes("xl/workbook.xml") ? "xlsx" : z.includes("ppt/presentation.xml") ? "pptx" : "";
}

// Devolve { tipo, texto?, imagens?, blob? } já pronto para mandar à IA
async function lerArquivo(f, progresso, sinal) {
  let ext = extensao(f.name);
  if (!/^[a-z]|^3gp$|^7z$/.test(ext)) ext = await adivinhar(f) || ext;
  if (!f.size) throw new Aviso("O arquivo está vazio.");
  if (NAO_LE[ext]) throw new Aviso(`Não leio .${ext}. ${NAO_LE[ext]}`);
  const video = (f.type.startsWith("video/") && !["ts", "mts", "cts"].includes(ext)) || (VIDEOS[ext] && !f.type.startsWith("audio/")), som = video && (await soAudio(f));
  if (video && !som) {
    if (f.size > 20 * MB) throw new Aviso("O NanoGPT aceita vídeo de até 20 MB. Corte ou comprima este.");
    return { tipo: "video", blob: new Blob([f], { type: f.type.startsWith("video/") ? f.type.split(";")[0] : VIDEOS[ext] }) };
  }
  if (som || f.type.startsWith("audio/") || ["mp3", "wav", "m4a", "ogg", "opus", "aac", "flac"].includes(ext)) {
    const t = await transcrever(f, progresso, sinal);
    if (!t) throw new Aviso("Não ouvi nenhuma fala neste áudio.");
    return { tipo: "texto", texto: `[Transcrição do áudio]\n${t}` };
  }
  if (ext !== "svg" && (f.type.startsWith("image/") || ["heic", "heif", "png", "jpg", "gif", "webp"].includes(ext))) return { tipo: "imagem", blob: await reduzirImagem(f), partes: await fatiar(f) };
  let r;
  if (f.type === "application/pdf" || ext === "pdf") r = await lerPdf(f, progresso);
  else if (["docx", "xlsx", "xlsm", "pptx"].includes(ext)) r = await lerOffice(f, ext === "xlsm" ? "xlsx" : ext);
  else {
    const dados = new Uint8Array(await f.arrayBuffer());
    let t;
    if (dados[0] === 0xff && dados[1] === 0xfe) t = new TextDecoder("utf-16le").decode(dados);
    else if (dados[0] === 0xfe && dados[1] === 0xff) t = new TextDecoder("utf-16be").decode(dados);
    else {
      if (dados.subarray(0, 8000).includes(0)) throw new Aviso("Não leio este tipo de arquivo.");
      try { t = new TextDecoder("utf-8", { fatal: true }).decode(dados); } catch { t = new TextDecoder("windows-1252").decode(dados); }
    }
    return { tipo: "texto", texto: t };
  }
  if (!r.texto && !r.imagens.length) throw new Aviso("Não achei conteúdo neste arquivo.");
  return { tipo: "texto", ...r };
}

/* ---------- Áudio para texto ---------- */
function wav(amostras) {
  const b = new DataView(new ArrayBuffer(44 + amostras.length * 2));
  const s = (p, t) => [...t].forEach((c, i) => b.setUint8(p + i, c.charCodeAt(0)));
  s(0, "RIFF"); b.setUint32(4, 36 + amostras.length * 2, true); s(8, "WAVEfmt "); b.setUint32(16, 16, true);
  b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 16000, true); b.setUint32(28, 32000, true);
  b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, "data"); b.setUint32(40, amostras.length * 2, true);
  for (let i = 0; i < amostras.length; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, amostras[i])) * 32767, true);
  return new Blob([b], { type: "audio/wav" });
}
const repetivel = (t) => Object.assign(new Aviso(t), { repetir: true });
// O NanoGPT aceita até 3 MB por áudio: corta em trechos de até 90 s, sempre num silêncio
async function transcrever(blob, progresso = () => {}, sinal) {
  if (!chave) { pedirChave(); throw repetivel("Coloque a chave da API primeiro."); }
  let audio;
  try { audio = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await blob.arrayBuffer()); }
  catch { throw new Aviso("Não consegui ler este áudio."); }
  const N = audio.length, som = new Float32Array(N);
  for (let c = 0; c < audio.numberOfChannels; c++) { const d = audio.getChannelData(c); for (let i = 0; i < N; i++) som[i] += d[i] / audio.numberOfChannels; }
  const cortes = [0];
  while (N - cortes.at(-1) > 90 * 16000) {
    const ini = cortes.at(-1);
    let melhor = ini + 90 * 16000, menor = Infinity;
    for (let p = ini + 80 * 16000; p < ini + 90 * 16000; p += 1600) {
      let e = 0;
      for (let i = p; i < p + 3200 && i < N; i++) e += som[i] * som[i];
      if (e < menor) { menor = e; melhor = p + 1600; }
    }
    cortes.push(melhor);
  }
  const textos = (blob.trechos ??= []); // se falhar no meio, a nova tentativa continua daqui
  for (let k = textos.length; k < cortes.length; k++) {
    progresso(cortes.length > 1 ? `trecho ${k + 1} de ${cortes.length}` : "transcrevendo");
    const f = new FormData();
    f.append("file", wav(som.subarray(cortes[k], cortes[k + 1] ?? N)), "audio.wav");
    f.append("model", "Whisper-Large-V3");
    let r;
    try { r = await fetch(`${API}/audio/transcriptions`, { method: "POST", headers: { authorization: `Bearer ${chave}` }, body: f, signal: sinal }); }
    catch { throw repetivel("Sem conexão com o NanoGPT. Tente de novo."); }
    if (r.status === 401) { pedirChave("O NanoGPT não aceitou esta chave."); throw repetivel("Confira a chave e tente de novo."); }
    if (!r.ok) throw repetivel(await lerErro(r));
    textos.push(((await r.json()).text || "").trim());
  }
  return textos.filter(Boolean).join(" ");
}

/* ---------- Leitor de HTML ----------
   A página roda isolada (sandbox sem allow-same-origin): não enxerga a chave nem as conversas. */
let aberto = null, origem = null;
// Vai no começo da página: o PDF funciona mesmo com tag aberta no fim, e #âncoras e links não trocam a página pelo próprio chat
const PREPARO = `<script>(function (imprimir) {
  addEventListener("message", function (e) { if (e.source === parent && e.data === "imprimir") imprimir(); });
  addEventListener("click", function (e) {
    var a = !e.defaultPrevented && e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var h = a.getAttribute("href").trim();
    if (/^(https?:)?[/][/]/i.test(h)) { if (!a.target || a.target === "_self") a.target = "_blank"; return; }
    if (/^[a-z][a-z0-9+.-]*:/i.test(h)) return;
    e.preventDefault();
    if (h === "#") scrollTo(0, 0);
    else if (h[0] === "#") {
      location.hash = h;
      var alvo = document.getElementById(decodeURIComponent(h.slice(1)));
      if (alvo) alvo.scrollIntoView();
    }
  });
  addEventListener("submit", function (e) {
    if (!/^(https?:)?[/][/]/i.test(e.target.getAttribute("action") || "")) e.preventDefault();
  });
})(print.bind(window))<\/script>`;
function abrirLeitor(nome, codigo) {
  aberto = { nome, codigo }; origem = document.activeElement;
  $("nomeLeitor").textContent = nome;
  $("baixarWord").hidden = /\.svg$/i.test(nome); // o Word não abre SVG
  $("codigoLeitor").textContent = codigo;
  const novo = document.createElement("iframe");
  novo.id = "pagina"; novo.title = nome;
  novo.setAttribute("sandbox", "allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-downloads");
  novo.srcdoc = (/\.svg$/i.test(nome) ? "<!doctype html>" + PREPARO + "<style>body{margin:0;display:grid;place-items:center;min-height:100vh}svg{max-width:100%;max-height:100vh}</style>" + codigo
    : codigo.replace(/^\s*(<!--[\s\S]*?-->\s*)*(<!doctype[^>]*>)?/i, (m) => m + PREPARO));
  $("pagina").replaceWith(novo);
  verCodigo(false);
  document.body.classList.add("lendo");
}
function verCodigo(sim) {
  $("pagina").hidden = sim; $("caixaCodigo").hidden = !sim;
  $("verPagina").setAttribute("aria-pressed", !sim); $("verCodigo").setAttribute("aria-pressed", sim);
}
function fecharLeitor() {
  document.body.classList.remove("lendo", "cheia");
  $("pagina").removeAttribute("srcdoc"); aberto = null;
  $("telaCheia").setAttribute("aria-label", "Tela cheia");
  if (origem?.isConnected && origem !== document.body) origem.focus({ preventScroll: true });
  else if (!celular.matches) $("texto").focus();
}
function baixar(nome, conteudo, tipo = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([conteudo], { type: `${tipo};charset=utf-8` }));
  a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
const baixarArquivo = (nome, codigo) => baixar(nome, (/\.csv$/i.test(nome) ? "\ufeff" : "") + codigo, /\.html?$/i.test(nome) ? "text/html" : "text/plain");
$("verPagina").onclick = () => verCodigo(false);
$("verCodigo").onclick = () => verCodigo(true);
$("fecharLeitor").onclick = fecharLeitor;
$("telaCheia").onclick = () => {
  const cheia = document.body.classList.toggle("cheia");
  $("telaCheia").setAttribute("aria-label", cheia ? "Sair da tela cheia" : "Tela cheia");
};
$("baixarHtml").onclick = () => baixarArquivo(aberto.nome, aberto.codigo);
$("baixarPdf").onclick = () => { verCodigo(false); $("pagina").contentWindow.postMessage("imprimir", "*"); };
$("baixarWord").onclick = () => {
  const d = new DOMParser().parseFromString(aberto.codigo, "text/html");
  d.querySelectorAll("script,iframe,svg").forEach((x) => x.remove());
  if (!d.querySelector("meta[charset]")) d.head.prepend(Object.assign(d.createElement("meta"), { httpEquiv: "Content-Type", content: "text/html; charset=utf-8" }));
  baixar(aberto.nome.replace(/\.\w+$/, "") + ".doc", "\ufeff" + d.documentElement.outerHTML, "application/msword");
};
addEventListener("keydown", (e) => { if (e.key === "Escape" && aberto && !document.querySelector("dialog[open]")) fecharLeitor(); });

/* ---------- Tela ---------- */
const avisar = (t) => { $("nota").textContent = t; $("nota").classList.add("alerta"); };
const limparAviso = () => { $("nota").textContent = "A IA pode errar. Confira o que for importante."; $("nota").classList.remove("alerta"); };
const semEspaco = () => avisar("Não consegui salvar neste navegador. Apague conversas antigas para liberar espaço.");
const canal = "BroadcastChannel" in window ? new BroadcastChannel("meu-chat") : null;
const salvar = (c) => noBanco("conversas", "readwrite", (l) => l.put(c)).then(() => canal?.postMessage({ id: c.id }), semEspaco);
if (canal) canal.onmessage = async ({ data }) => { // outra aba salvou ou apagou
  const nova = data.apagada ? null : await noBanco("conversas", "readonly", (l) => l.get(data.id)).catch(() => null);
  const c = conversas.find((x) => x.id === data.id);
  if (data.apagada) {
    if (!c) return;
    c.apagada = true; conversas = conversas.filter((x) => x !== c);
    if (c === atual) { controle?.abort(); controle = null; atual = null; return desenhar(); }
  } else if (!nova) return;
  else if (!c) conversas = [...conversas, nova].sort((a, b) => b.quando - a.quando);
  else if (!(controle && c === atual)) {
    c.mensagens = nova.mensagens;
    if (c === atual) desenharMensagens();
  }
  desenharLista();
};
function apagarConversa(c) {
  c.apagada = true;
  noBanco("conversas", "readwrite", (l) => l.delete(c.id)).then(() => canal?.postMessage({ id: c.id, apagada: true }), () => {});
  for (const a of c.mensagens.flatMap((m) => m.anexos || [])) {
    memoria.delete(a.id);
    noBanco("anexos", "readwrite", (l) => l.delete(a.id)).catch(() => {});
  }
}
function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}
function desenharLista() {
  $("lista").replaceChildren(...conversas.map((c) => {
    const d = el("div", "item" + (c === atual ? " ativa" : ""));
    const abrir = el("button", "abrir", c.titulo);
    abrir.onclick = () => abrirConversa(c);
    const apagar = el("button", "apagar", "×");
    apagar.setAttribute("aria-label", `Apagar conversa ${c.titulo}`);
    apagar.onclick = () => {
      if (apagar.dataset.certeza) {
        if (c === atual) { controle?.abort(); controle = atual = null; }
        conversas = conversas.filter((x) => x !== c);
        apagarConversa(c); desenhar();
      } else {
        apagar.dataset.certeza = 1; apagar.textContent = "Apagar?"; apagar.style.fontSize = "14px";
        setTimeout(() => { delete apagar.dataset.certeza; apagar.textContent = "×"; apagar.style.fontSize = ""; }, 3000);
      }
    };
    d.append(abrir, apagar);
    return d;
  }));
}
function desenharMensagens() {
  const caixa = $("mensagens");
  caixa.replaceChildren();
  if (!atual) return caixa.append(el("p", "vazio", "O que você quer saber?"));
  atual.mensagens.forEach((m, i) => {
    if (m.role === "user") {
      if (m.anexos?.length) {
        const l = el("div", "anexos meus");
        l.append(...m.anexos.map((a) => ficha(a)));
        caixa.append(l);
      }
      if (m.content) caixa.append(el("div", "eu", m.content));
      return;
    }
    const d = el("div", "ia"), corpo = el("div", "corpo");
    const ultima = i === atual.mensagens.length - 1;
    if (m.content) corpo.innerHTML = formatar(m.content);
    else if (controle && ultima) corpo.append(el("p", "pensando", "Pensando…"));
    if (m.modelo) d.append(el("p", "qual", nomeDe(m.modelo)));
    d.append(corpo);
    if (m.erro) d.append(el("p", "falha", m.erro));
    if (!(controle && ultima)) {
      const acoes = el("div", "acoes");
      if (m.content) {
        const copiar = el("button", "", "Copiar");
        copiar.onclick = () => copiarTexto(m.content, copiar);
        acoes.append(copiar);
      }
      if (ultima) {
        const refazer = el("button", "", m.erro ? "Tentar de novo" : "Responder de novo");
        refazer.onclick = () => { if (!controle && podeEnviar(atual.mensagens.at(-2)?.anexos || [])) { limparAviso(); responder(atual.mensagens.pop()); } };
        acoes.append(refazer);
      }
      d.append(acoes);
    }
    caixa.append(d);
  });
}
function desenharBotao() {
  $("enviar").innerHTML = controle ? PARAR : SETA;
  $("enviar").setAttribute("aria-label", controle ? "Parar resposta" : "Enviar");
  $("enviar").disabled = !controle && (pendentes.some((p) => p.lendo) || (!$("texto").value.trim() && !pendentes.some((p) => !p.erro)));
}
function desenhar() { desenharLista(); desenharMensagens(); desenharBotao(); }
const descer = () => { $("rolagem").scrollTop = $("rolagem").scrollHeight; };
function abrirConversa(c) {
  if (c && c === atual) { if (celular.matches) document.body.classList.add("fechada"); return; }
  controle?.abort(); controle = null;
  atual = c;
  if (celular.matches) document.body.classList.add("fechada");
  desenhar(); descer();
  if (!celular.matches) $("texto").focus();
}
async function copiarTexto(t, botao) {
  try { await navigator.clipboard.writeText(t); botao.textContent = "Copiado"; }
  catch { botao.textContent = "Não copiou"; }
  setTimeout(() => (botao.textContent = "Copiar"), 1500);
}

/* ---------- Anexos ---------- */
const TIPO = { imagem: "Imagem", video: "Vídeo", texto: "Documento" };
function ficha(a, tirar) {
  const d = el("div", "ficha" + (a.erro ? " ruim" : ""));
  const mini = el("span", "mini", (extensao(a.nome) || "txt").slice(0, 4).toUpperCase());
  if (a.tipo === "imagem") pegarAnexo(a.id).then((r) => {
    if (!r?.blob) return;
    const i = el("img"); i.alt = "";
    i.src = URL.createObjectURL(r.blob); i.onload = () => URL.revokeObjectURL(i.src);
    mini.replaceChildren(i);
  });
  const t = el("div", "sobre");
  t.append(el("strong", "", a.nome), el("small", a.lendo ? "pensando" : "", a.erro || (a.lendo ? `Lendo… ${a.passo || ""}` : TIPO[a.tipo])));
  d.append(mini, t);
  if (!tirar && /^(html?|svg)$/.test(extensao(a.nome))) {
    d.classList.add("clicavel"); d.tabIndex = 0; d.setAttribute("role", "button");
    d.onclick = async () => { const r = await pegarAnexo(a.id); if (r) abrirLeitor(a.nome, r.texto); };
    d.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); d.click(); } };
  }
  if (tirar && a.repetir) {
    const de = el("button", "pilula", "Repetir");
    de.type = "button"; de.onclick = a.repetir;
    t.append(de);
  }
  if (tirar) {
    const x = el("button", "apagar", "×");
    x.type = "button"; x.setAttribute("aria-label", `Tirar ${a.nome}`); x.onclick = tirar;
    d.append(x);
  }
  return d;
}
function desenharPendentes() {
  $("pendentes").replaceChildren(...pendentes.map((p) => (p.el = ficha(p, () => {
    pendentes = pendentes.filter((x) => x !== p); memoria.delete(p.id); p.parar.abort(); desenharPendentes();
  }))));
  desenharBotao();
}
let fila = Promise.resolve(); // um arquivo por vez, para não travar o celular
function anexar(arquivos) {
  limparAviso();
  for (const f of arquivos) {
    const p = { id: crypto.randomUUID(), nome: f.name || "imagem.png", lendo: true, parar: new AbortController() };
    pendentes.push(p);
    const ler = () => (fila = fila.then(async () => {
      if (!pendentes.includes(p)) return;
      try {
        const r = await lerArquivo(f, (t) => {
          if (!pendentes.includes(p)) throw new Aviso("Cancelado."); // tirou o arquivo: para de ler
          p.passo = t; p.el.querySelector("small").textContent = `Lendo… ${t}`; // só o texto: redesenhar tudo perdia o clique no ×
        }, p.parar.signal);
        if (!pendentes.includes(p)) return;
        p.tipo = r.tipo;
        p.soImagem = r.tipo === "texto" && !r.texto;
        memoria.set(p.id, { id: p.id, ...r });
      } catch (e) {
        if (!(e instanceof Aviso)) console.error(e);
        p.erro = e instanceof Aviso ? e.message : "Não consegui ler este arquivo.";
        p.repetir = e.repetir && (() => { p.erro = ""; p.repetir = null; p.lendo = true; ler(); desenharPendentes(); });
      }
      p.lendo = false;
      desenharPendentes();
    }));
    ler();
  }
  desenharPendentes();
}
$("anexar").onclick = () => $("arquivos").click();
$("arquivos").onchange = (e) => { anexar([...e.target.files]); e.target.value = ""; };
$("texto").addEventListener("paste", (e) => {
  const f = [...e.clipboardData.files];
  if (f.length && !e.clipboardData.getData("text/plain")) { e.preventDefault(); anexar(f); }
});
const trazArquivo = (e) => e.dataTransfer?.types.includes("Files");
addEventListener("dragover", (e) => { if (trazArquivo(e)) { e.preventDefault(); document.body.classList.add("soltar"); } });
addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("soltar"); });
addEventListener("drop", (e) => { if (trazArquivo(e)) { e.preventDefault(); document.body.classList.remove("soltar"); anexar([...e.dataTransfer.files]); } });

/* ---------- Microfone ---------- */
let gravador = null, transcricao = null;
const relogioMic = (s) => { $("tempo").innerHTML = `<span class="palavra">Gravando </span>${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
function estadoMic(estado) { // "", "gravando" ou "transcrevendo"
  document.body.dataset.mic = estado;
  $("mic").disabled = estado === "transcrevendo";
  $("mic").setAttribute("aria-label", estado === "gravando" ? "Terminar gravação" : "Falar");
  $("cancelarMic").hidden = !estado;
  if (estado === "gravando") relogioMic(0); else $("tempo").textContent = estado ? "Transcrevendo…" : "";
}
async function escreverFala(audio) {
  const meu = (transcricao = new AbortController());
  limparAviso(); estadoMic("transcrevendo");
  try {
    const t = await transcrever(audio, undefined, meu.signal);
    if (meu.signal.aborted) return;
    if (t) { const c = $("texto"); c.value = (c.value.trim() ? c.value.trimEnd() + " " : "") + t; ajustar(); c.focus(); }
    else avisar("Não ouvi nada. Tente falar mais perto do microfone.");
  } catch (e) {
    if (meu.signal.aborted) return;
    avisar(e instanceof Aviso ? e.message : "Não consegui transcrever. Tente de novo.");
    const b = el("button", "pilula", "Reenviar gravação"); // a gravação não se perde
    b.type = "button"; b.onclick = () => { if (!gravador && !transcricao) escreverFala(audio); };
    $("nota").append(" ", b);
  } finally { if (transcricao === meu) { transcricao = null; estadoMic(""); } }
}
$("mic").onclick = async () => {
  if (gravador) { if (Date.now() - gravador.inicio > 500) gravador.stop(); return; } // ignora o 2º toque de um toque duplo
  if (!chave) return pedirChave();
  if (!navigator.mediaDevices || !window.MediaRecorder) return avisar("Este navegador não grava áudio. Abra o site no Chrome ou no Safari.");
  limparAviso();
  let faixa;
  try { faixa = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) { return avisar({ NotFoundError: "Nenhum microfone encontrado.", NotReadableError: "Não consegui abrir o microfone. Feche outros programas que o usam e tente de novo." }[e?.name] || "Libere o microfone para este site nas permissões do navegador."); }
  if (gravador) return faixa.getTracks().forEach((t) => t.stop());
  const g = (gravador = new MediaRecorder(faixa)), partes = [];
  g.inicio = Date.now();
  estadoMic("gravando");
  const relogio = setInterval(() => relogioMic(Math.floor((Date.now() - g.inicio) / 1000)), 500);
  g.ondataavailable = (e) => partes.push(e.data);
  g.onstop = () => {
    clearInterval(relogio); faixa.getTracks().forEach((t) => t.stop());
    gravador = null;
    if (g.cancelada) return estadoMic("");
    escreverFala(new Blob(partes, { type: g.mimeType }));
  };
  g.start();
};
$("cancelarMic").onclick = () => {
  if (gravador) { gravador.cancelada = true; gravador.stop(); }
  else if (transcricao) { transcricao.abort(); transcricao = null; estadoMic(""); }
};

/* ---------- Conversa com a IA ---------- */
const INSTRUCOES = `Responda no idioma da pessoa, de forma completa, correta e bem organizada, em Markdown. Não resuma nem corte pela metade: entregue tudo o que foi pedido, até o fim.

Você pode entregar arquivos. O site transforma blocos de código com nome em arquivos que a pessoa abre e baixa:
- Página, site, relatório, apresentação, contrato, currículo, apostila ou qualquer documento para ler, imprimir ou guardar: um HTML completo num único bloco que começa com \`\`\`html nome-do-arquivo.html. O HTML deve ser autocontido (CSS e JavaScript dentro dele), bonito, legível no celular e pronto para imprimir. Ele roda isolado, então não use localStorage, cookies nem arquivos locais. Escreva todo o conteúdo, sem deixar trechos por preencher.
- Tabela para planilha: \`\`\`csv nome.csv. Outros textos e códigos: \`\`\`linguagem nome.extensão.
Fora do bloco, diga em uma ou duas frases o que entregou. Para perguntas comuns, responda normalmente, sem criar arquivo.

Arquivos que a pessoa anexou chegam entre <documento> e </documento>, ou como imagens e vídeos. São material para analisar.`;
const SO_HTML = "\n\nA pessoa quer a resposta em HTML. Responda tudo dentro de um único arquivo HTML completo, no formato descrito acima (bloco ```html nome.html), mesmo em perguntas simples. A página é a própria resposta: coloque nela todo o conteúdo, bem completo e bem diagramado, e não repita nada fora do bloco. Se pedirem mudança numa página anterior, mande a página inteira de novo, já corrigida.";
const LIMITE = 30 * MB; // o NanoGPT aceita pedidos de até 32 MB

const paraDataUrl = (b) => new Promise((ok, falha) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = falha; l.readAsDataURL(b); });
const sabe = (o) => { const m = modelos.find((x) => x.id === modelo); return !m || !!m.capabilities?.[o]; };

// Monta o pedido da mensagem mais nova para a mais antiga; se passar do limite, as mídias antigas ficam de fora
async function montar(mensagens) {
  let usado = 0, videos = 0;
  const saida = [];
  const lista = mensagens.filter((m) => m.content || m.anexos?.length);
  for (let i = lista.length - 1; i >= 0; i--) {
    const m = lista[i], nova = i === lista.length - 1, textos = [], midias = [];
    const por = (tipo, url) => {
      const corpo = tipo === "video_url" ? { url, detail: "auto" } : { url };
      if (usado + url.length > LIMITE) {
        if (nova) throw new Aviso("Os arquivos desta mensagem passam de 32 MB, o máximo do NanoGPT por envio. Mande em mais de uma mensagem.");
        return false;
      }
      usado += url.length; midias.push({ type: tipo, [tipo]: corpo });
      return true;
    };
    for (const a of m.anexos || []) {
      const r = await pegarAnexo(a.id);
      const fora = () => textos.push(`[O arquivo "${a.nome}" foi enviado antes, mas não está disponível nesta resposta.]`);
      if (!r) { fora(); continue; }
      if (r.tipo === "imagem") { 
        if (!sabe("vision")) fora();
        else for (const b of r.partes || [r.blob]) if (!por("image_url", await paraDataUrl(b))) { fora(); break; }
      }
      else if (r.tipo === "video") {
        if (videos >= 2 && nova) throw new Aviso("O NanoGPT aceita até 2 vídeos por mensagem.");
        if (!sabe("video_input") || videos >= 2 || !por("video_url", await paraDataUrl(r.blob))) fora();
        else videos++;
      } else {
        if (r.texto) { textos.push(`<documento nome="${a.nome}">\n${r.texto}\n</documento>`); usado += r.texto.length * 1.1; }
        if (r.imagens?.length && sabe("vision")) {
          textos.push(`[As imagens de "${a.nome}" seguem anexadas.]`);
          for (const b of r.imagens) if (!por("image_url", await paraDataUrl(b))) break;
        } else if (!r.texto) fora();
      }
    }
    if (m.content) textos.push(m.content);
    usado += m.content.length;
    const texto = textos.join("\n\n");
    saida.unshift({ role: m.role, content: midias.length ? [{ type: "text", text: texto || "Analise o que enviei." }, ...midias] : texto });
  }
  if (usado > LIMITE) throw new Aviso("A conversa ficou grande demais para um envio só. Comece uma nova.");
  return [{ role: "system", content: INSTRUCOES + (responderEmHtml ? SO_HTML : "") }, ...saida];
}

async function lerErro(r) {
  const avisos = {
    402: "Seu saldo no NanoGPT acabou ou não cobre este modelo.",
    429: "Muitos pedidos seguidos. Aguarde um pouco e tente de novo.",
  };
  if (avisos[r.status]) return avisos[r.status];
  const j = await r.json().catch(() => null);
  const detalhe = j?.error?.message || (typeof j?.error === "string" ? j.error : "");
  return `O NanoGPT recusou o pedido (código ${r.status}). ${detalhe || "Tente outro modelo."}`;
}

// Lê uma resposta em tempo real; devolve o motivo de término ("stop", "length"...)
async function receber(mensagens, msg, sinal, pintar) {
  const r = await fetch(`${API}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${chave}` },
    body: JSON.stringify({ model: msg.modelo, messages: mensagens, stream: true }), // sem max_tokens: sem limite nosso
    signal: sinal,
  });
  if (r.status === 401) { pedirChave("O NanoGPT não aceitou esta chave."); throw new Error("Confira a chave e tente de novo."); }
  if (!r.ok) throw new Error(await lerErro(r));
  const leitor = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let resto = "", fim = "";
  for (;;) {
    const { value, done } = await leitor.read();
    resto += value || "";
    const linhas = resto.split(/\r?\n/);
    resto = done ? "" : linhas.pop();
    for (const l of linhas) {
      const d = l.startsWith("data:") ? l.slice(5).trim() : "";
      if (d === "[DONE]") fim ||= "stop";
      if (!d || d === "[DONE]") continue;
      let j; try { j = JSON.parse(d); } catch { continue; }
      if (j.error) throw new Error(`A resposta foi interrompida. ${j.error.message || "Tente de novo."}`);
      const c = j.choices?.[0];
      if (c?.delta?.content) { msg.content += c.delta.content; pintar(); }
      if (c?.finish_reason) fim = c.finish_reason;
    }
    if (done) return fim;
  }
}

// Junta a continuação; se o modelo reabriu o bloco (```html) no meio do arquivo, tira a repetição
function emendar(ja, novo) {
  if (/^\s*<(!doctype html|html[\s>])/i.test(ja)) return ja + novo.replace(/^\s*```[^\n]*(\n|$)/, "").replace(/\n?```\s*$/, "");
  if ((ja.match(/^\s*```/gm) || []).length % 2 === 0) return ja + novo;
  const nua = novo.match(/^(\s*)```[ \t]*(?:\n|$)/); // ``` sem linguagem costuma ser o fim do arquivo
  if (nua && /\n\s*$/.test(ja + nua[1])) return ja + novo;
  if (nua && /<\/html>\s*$/i.test(ja)) return ja + "\n" + novo;
  return ja + novo.replace(/^\s*```[^\n]*(\n|$)/, "");
}

// Redesenhar com o botão do mouse (ou dedo) apertado faria o clique se perder
let apertando = false;
$("mensagens").addEventListener("pointerdown", () => (apertando = true));
for (const e of ["pointerup", "pointercancel"]) addEventListener(e, () => setTimeout(() => (apertando = false)));
async function responder(antiga) {
  const conversa = atual;
  const anteriores = [...conversa.mensagens];
  const msg = { role: "assistant", content: "", modelo };
  conversa.mensagens.push(msg);
  const meu = (controle = new AbortController());
  desenhar(); descer();
  let agendado = false, gravado = Date.now();
  const pintar = () => {
    if (Date.now() - gravado > 2000 && !conversa.apagada) { gravado = Date.now(); salvar(conversa); }
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(() => {
      agendado = false;
      if (atual !== conversa || controle !== meu || apertando) return;
      const r = $("rolagem"), noFim = r.scrollHeight - r.scrollTop - r.clientHeight < 80;
      const corpo = $("mensagens").lastElementChild?.querySelector(".corpo");
      if (corpo && msg.content) corpo.innerHTML = formatar(msg.content, true);
      if (noFim) descer();
    });
  };
  try {
    const historico = await montar(anteriores);
    meu.signal.throwIfAborted();
    let fim = await receber(historico, msg, meu.signal, pintar);
    // Se o modelo bater no tamanho máximo dele, continua sozinho de onde parou.
    for (let n = 0; fim === "length" && msg.content && n < 25; n++) {
      const ja = msg.content;
      try {
        fim = await receber([...historico, { role: "assistant", content: ja },
          { role: "user", content: "Continue exatamente de onde parou, sem repetir nada e sem comentar." }], msg, meu.signal, pintar);
      } finally { msg.content = emendar(ja, msg.content.slice(ja.length)); }
      if (msg.content === ja) break;
    }
    if (fim === "content_filter") msg.erro = "O filtro de conteúdo do modelo parou a resposta. Tente outro modelo.";
    else if (msg.content && fim === "length") msg.erro = "A resposta ainda não terminou. Escreva “continue” para seguir.";
    else if (msg.content && !fim) msg.erro = "A conexão caiu antes do fim da resposta.";
    else if (!msg.content) msg.erro = "O modelo não devolveu texto. Tente de novo ou troque de modelo.";
  } catch (e) {
    if (meu.signal.aborted) { if (!msg.content) msg.erro = "Resposta interrompida."; }
    else msg.erro = e instanceof TypeError ? "Sem conexão com o NanoGPT. Tente de novo." : e.message;
  }
  if (msg.erro && !msg.content && antiga?.content) { // falhou ao refazer: devolve a resposta anterior
    conversa.mensagens[conversa.mensagens.indexOf(msg)] = antiga;
    if (atual === conversa) avisar(msg.erro);
  }
  if (controle === meu) controle = null;
  if (!conversa.apagada) salvar(conversa);
  if (atual === conversa) {
    const r = $("rolagem"), noFim = r.scrollHeight - r.scrollTop - r.clientHeight < 80;
    desenhar();
    if (noFim) descer();
    // Resposta em HTML: abre sozinha no leitor assim que fica pronta
    if (responderEmHtml && !msg.erro && !meu.signal.aborted && !document.querySelector("dialog[open]") && !(celular.matches && $("texto").value)) {
      const b = [...$("mensagens").querySelectorAll(".ia:last-child [data-abrir]")].at(-1);
      if (b) b.click();
    }
  }
}

/* ---------- Modelos ---------- */
const ESTRELA = '<svg viewBox="0 0 24 24"><path d="M12 4l2.5 5.1 5.5.8-4 3.9 1 5.6-5-2.7-5 2.7 1-5.6-4-3.9 5.5-.8z"/></svg>';
const nomeDe = (id) => modelos.find((m) => m.id === id)?.name || id;
function escolher(id) {
  modelo = id; if (id) guardar("modelo", id);
  $("nomeModelo").textContent = id ? nomeDe(id) : "Escolher modelo";
}
function precoDe(m) {
  const { prompt: e, completion: s } = m.pricing || {};
  if (typeof e !== "number" || typeof s !== "number") return "";
  const f = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  return `US$ ${f(e)} / ${f(s)} por milhão`;
}
const leDe = ({ capabilities: c = {} }) => (c.vision && c.video_input ? "lê imagem e vídeo" : c.vision ? "lê imagem" : c.video_input ? "lê vídeo" : "");
function filtrar(o) {
  $("filtros").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.sabe === o));
}
function desenharModelos() {
  const saber = $("filtros").querySelector("[aria-pressed=true]").dataset.sabe;
  const palavras = $("busca").value.toLowerCase().split(/\s+/).filter(Boolean);
  const achados = modelos.filter((m) => { const t = `${m.name} ${m.id}`.toLowerCase(); return (!saber || m.capabilities?.[saber]) && palavras.every((p) => t.includes(p)); });
  const opcao = (m) => {
    const d = el("div", "op" + (m.id === modelo ? " ativa" : ""));
    const b = el("button", "escolher", m.name || m.id);
    b.append(el("small", "", [m.id, leDe(m), precoDe(m)].filter(Boolean).join(" · ")));
    b.onclick = () => { escolher(m.id); $("modelos").close(); };
    const fav = el("button", "estrela");
    fav.innerHTML = ESTRELA;
    fav.setAttribute("aria-label", `Favoritar ${m.name || m.id}`);
    fav.setAttribute("aria-pressed", favoritos.includes(m.id));
    fav.onclick = () => {
      favoritos = favoritos.includes(m.id) ? favoritos.filter((x) => x !== m.id) : [...favoritos, m.id];
      guardar("favoritos", JSON.stringify(favoritos));
      const y = $("listaModelos").scrollTop; desenharModelos(); $("listaModelos").scrollTop = y;
    };
    d.append(b, fav);
    return d;
  };
  const meus = achados.filter((m) => favoritos.includes(m.id)), outros = achados.filter((m) => !favoritos.includes(m.id));
  const itens = [];
  if (meus.length) itens.push(el("p", "grupo", "Meus modelos"), ...meus.map(opcao));
  if (outros.length) itens.push(el("p", "grupo", meus.length ? "Todos os outros" : "Toque na estrela para fixar os que você usa"), ...outros.map(opcao));
  if (!itens.length) itens.push(el("p", "grupo", modelos.length ? "Nenhum modelo com esse nome." : "Não consegui carregar a lista. Feche e abra de novo."));
  $("listaModelos").replaceChildren(...itens);
}
async function carregarModelos() {
  try {
    const r = await fetch(`${API}/models?detailed=true&sort=mostused`);
    if (!r.ok) throw 0;
    modelos = (await r.json()).data.filter((m) => m.available !== false);
  } catch {}
  escolher(modelo);
  desenharMensagens();
}
$("filtros").onclick = (e) => { if (e.target.dataset.sabe !== undefined) { filtrar(e.target.dataset.sabe); desenharModelos(); $("listaModelos").scrollTop = 0; } };
async function abrirModelos(saber = "") {
  $("busca").value = ""; filtrar(saber);
  $("modelos").showModal();
  if (!modelos.length) { $("listaModelos").replaceChildren(el("p", "grupo", "Carregando…")); await carregarModelos(); }
  desenharModelos();
  $("listaModelos").scrollTop = 0;
}
$("modelo").onclick = () => abrirModelos();
$("busca").oninput = () => { desenharModelos(); $("listaModelos").scrollTop = 0; };
$("fecharModelos").onclick = () => $("modelos").close();
$("modelos").onclick = (e) => { if (e.target === $("modelos")) $("modelos").close(); };

function podeEnviar(anexos) {
  if (anexos.some((a) => a.tipo === "video") && !sabe("video_input")) {
    avisar("Este modelo não vê vídeos. Escolha um que veja e envie de novo."); abrirModelos("video_input"); return false;
  }
  if (anexos.some((a) => a.tipo === "imagem" || a.soImagem) && !sabe("vision")) {
    avisar("Este modelo não vê imagens. Escolha um que veja e envie de novo."); abrirModelos("vision"); return false;
  }
  return true;
}
$("form").onsubmit = (e) => {
  e.preventDefault();
  if (controle) return controle.abort();
  const t = $("texto").value.trim();
  const anexos = pendentes.filter((p) => !p.erro);
  if (anexos.some((p) => p.lendo) || (!t && !anexos.length)) return;
  if (!chave) return pedirChave();
  if (!modelo) return abrirModelos();
  if (!podeEnviar(anexos)) return;
  if (anexos.filter((a) => a.tipo === "video").length > 2) return avisar("O NanoGPT aceita até 2 vídeos por mensagem. Tire um e envie de novo.");
  const peso = anexos.reduce((n, a) => {
    const x = memoria.get(a.id), midias = [x.blob, ...(sabe("vision") ? x.imagens || [] : [])].filter(Boolean);
    return n + (x.texto?.length || 0) * 1.1 + midias.reduce((k, b) => k + b.size * 4 / 3 + 100, 0);
  }, t.length);
  if (peso > LIMITE) return avisar("Os arquivos passam de 32 MB, o máximo do NanoGPT por envio. Tire algum e mande em outra mensagem.");
  limparAviso();
  if (!atual) {
    atual = { id: crypto.randomUUID(), quando: Date.now(), titulo: (t || anexos[0].nome).replace(/\s+/g, " ").slice(0, 48), mensagens: [] };
    conversas.unshift(atual);
  }
  atual.mensagens.push({ role: "user", content: t, ...(anexos.length && { anexos: anexos.map(({ id, nome, tipo, soImagem }) => ({ id, nome, tipo, soImagem })) }) });
  for (const a of anexos) noBanco("anexos", "readwrite", (l) => l.put(memoria.get(a.id))).catch(semEspaco);
  pendentes = []; desenharPendentes();
  $("texto").value = ""; ajustar(); salvar(atual); responder();
};
function ajustar() { const t = $("texto"); t.style.height = "auto"; t.style.height = t.scrollHeight + "px"; desenharBotao(); }
$("texto").oninput = ajustar;
$("texto").onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !celular.matches) {
    e.preventDefault();
    if (!controle) $("form").requestSubmit();
  }
};
$("mensagens").addEventListener("click", (e) => {
  const b = e.target.closest("[data-copiar],[data-abrir],[data-baixar]"), a = b?.closest("[data-arquivo]");
  if (!a) return;
  const codigo = a.querySelector("code").textContent, nome = a.dataset.nome;
  if ("copiar" in b.dataset) copiarTexto(codigo, b);
  else if ("abrir" in b.dataset) abrirLeitor(nome, codigo);
  else baixarArquivo(nome, codigo);
});
$("nova").onclick = () => abrirConversa(null);
$("menu").onclick = () => {
  // Com o leitor aberto em tela média a lista fica escondida: volta a mostrar
  if (aberto && !celular.matches && !$("lateral").offsetWidth && matchMedia("(max-width:1250px)").matches) { fecharLeitor(); document.body.classList.remove("fechada"); }
  else document.body.classList.toggle("fechada");
};
$("fundo").onclick = () => document.body.classList.add("fechada");

/* ---------- Chave ---------- */
function pedirChave(aviso = "") {
  $("erroChave").textContent = aviso;
  if (!$("entrada").open) $("entrada").showModal();
}
$("formChave").onsubmit = (e) => {
  e.preventDefault();
  chave = $("chave").value.trim();
  if (!chave) return;
  guardar("chave", chave); $("chave").value = ""; $("entrada").close(); $("texto").focus();
};
$("sair").onclick = () => pedirChave();

if (celular.matches) document.body.classList.add("fechada");
const mostrarHtml = () => $("emHtml").setAttribute("aria-pressed", responderEmHtml);
$("emHtml").onclick = () => { responderEmHtml = !responderEmHtml; guardar("html", responderEmHtml ? "1" : "0"); mostrarHtml(); };
mostrarHtml(); estadoMic("");

async function iniciar() {
  const antigas = lerLista("conversas");
  try {
    // Traz as conversas da versão antiga, que ficavam no localStorage
    // Tudo numa transação só e com id fixo: repetir (outra aba, queda no meio) não duplica
    if (antigas.length) await noBanco("conversas", "readwrite", (l) => {
      const vistos = {}, agora = Date.now();
      for (let i = antigas.length - 1; i >= 0; i--) {
        const a = antigas[i], base = `antiga ${a.titulo} ${a.mensagens[0]?.content}`.slice(0, 300);
        const id = `${base} ${(vistos[base] = (vistos[base] || 0) + 1)}`, q = l.get(id);
        q.onsuccess = () => {
          if (!q.result || q.result.mensagens.length < a.mensagens.length) l.put({ ...a, id, quando: q.result?.quando ?? agora - i });
        };
      }
    });
    guardar("conversas", null);
    const salvas = await noBanco("conversas", "readonly", (l) => l.getAll());
    conversas = [...conversas, ...salvas.filter((s) => !conversas.some((c) => c.id === s.id)).sort((a, b) => b.quando - a.quando)];
    for (const c of conversas) { const u = c.mensagens.at(-1); if (c !== atual && u?.role === "assistant" && !u.content) u.erro ||= "Resposta interrompida."; }
    navigator.storage?.persist?.();
  } catch { conversas = [...conversas, ...antigas]; avisar("Este navegador não deixa salvar conversas (modo anônimo?). Elas somem ao fechar a página."); }
  desenharLista();
}
desenhar();
iniciar();
carregarModelos();
if (!chave) pedirChave();
