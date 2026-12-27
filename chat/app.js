const $ = (id) => document.getElementById(id);
const API = "https://api.nano-gpt.com/api/v1";
const guardar = (k, v) => {
  try { v === null ? localStorage.removeItem("chat-" + k) : localStorage.setItem("chat-" + k, v); return true; }
  catch { return false; }
};
const ler = (k) => { try { return localStorage.getItem("chat-" + k); } catch { return null; } };
const lerLista = (k) => { try { const v = JSON.parse(ler(k)); return Array.isArray(v) ? v : []; } catch { return []; } };

// Ícones do design, todos com o mesmo traço
const DESENHOS = {
  stop: "M6 6h12v12H6z",
  close: "M6 6l12 12M18 6 6 18",
  copy: "M9 9h12v12H9zM15 5V3H3v12h2",
  again: "M20 8a9 9 0 1 0 .3 7M20 3v6h-6",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
  out: "M6 18 18 6M7 6h11v11",
  file: "M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4",
  star: "m12 2 3 6.4 7 1-5 5 1.2 7L12 18l-6.2 3.4 1.2-7-5-5 7-1z",
  check: "m4 13 5 5L20 6",
  image: "M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M15 9h.2",
  video: "M2 6h13v12H2zM15 10l7-4v12l-7-4",
  chat: "M4 4h16v13H9l-5 4z",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  error: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v6m0 3v.2",
  table: "M3 4h18v16H3zM3 9h18M3 14h18M10 9v11",
  zip: "M5 3h14v18H5zM11 3v2h2v2h-2v2h2v2h-2m0 3h2v3h-2z",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  shrink: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5",
  code: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
  page: "M3 5h18v14H3zM3 9h18",
  search: "M17 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM16 16l5 5",
  mic: "M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3",
  sol: "M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4",
  lua: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z",
  layers: "m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5",
};
const icone = (n) => `<svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="${DESENHOS[n]}"/></svg>`;
const MARCA = document.querySelector(".sign").outerHTML, ARTE = $("desenho").innerHTML;
const celular = matchMedia("(max-width:850px)");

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
    if (escrevendo) return `<div class="cartao escrevendo"><div><strong>${escapar(nome)}</strong><small class="pensando">Escrevendo… ${codigo.split("\n").length} linhas</small></div></div>`;
    const titulo = codigo.match(/<title[^>]*>([^<]+)</i)?.[1].trim() || nome;
    return `<div class="cartao" data-arquivo ${guardado}><button type="button" class="abrirPagina" data-abrir><span class="capa">${ARTE}</span><span class="rotulo"><strong>${linha(titulo)}</strong><small>${escapar(nome)}</small><span class="clique">Abrir página ${icone("out")}</span></span></button><button type="button" class="baixar" data-baixar>${icone("download")}Baixar</button><code hidden>${escapar(codigo)}</code></div>`;
  }
  return `<div class="codigo" data-arquivo ${guardado}><div><span>${escapar(nome.startsWith("arquivo.") ? tipo || "texto" : nome)}</span><span class="botoes"><button type="button" data-copiar>${icone("copy")}<span>Copiar</span></button><button type="button" data-baixar>${icone("download")}Baixar</button></span></div><pre><code>${escapar(codigo)}</code></pre></div>`;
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
      const topo = celulas(l), linhas = [];
      for (i += 2; i < L.length && /^\s*\|/.test(L[i]); i++) linhas.push(celulas(L[i]));
      // Coluna só de números fica alinhada à direita
      const numero = topo.map((_, k) => {
        const v = linhas.map((r) => (r[k] || "").replace(/<[^>]*>/g, "").trim()).filter((x) => x && !/^[-–—]$/.test(x));
        return v.length > 0 && v.every((x) => /^(R\$|US\$|\$|€|£)?\s*[-+−]?\s*(R\$|US\$|\$|€|£)?\s*\d[\d.,\s]*(%|x|mil|mi|bi|k|h|min|s|kg|g|km|m|cm|mm|MB|GB)?$/i.test(x));
      });
      const cel = (t, c, k) => `<${t}${numero[k] ? ' class="num"' : ""}>${c}</${t}>`;
      html += `<div class="tabela"><table><thead><tr>${topo.map((c, k) => cel("th", c, k)).join("")}</tr></thead><tbody>${linhas.map((r) => `<tr>${r.map((c, k) => cel("td", c, k)).join("")}</tr>`).join("")}`;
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
    const imagens = [], teto = Math.max((18 * MB) / ver.length, 180 * 1024);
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
const grupo = (t) => new Set(t.split(" "));
const PACOTES = grupo("zip rar 7z tar gz tgz bz2 tbz xz txz zst cbz cbr jar");
const AUDIOS = grupo("mp3 wav m4a ogg opus aac flac wma amr"), FOTOS = grupo("heic heif png jpg jpeg gif webp bmp avif tif tiff ico");
const OFFICE = { docx: "docx", docm: "docx", dotx: "docx", xlsx: "xlsx", xlsm: "xlsx", xltx: "xlsx", pptx: "pptx", pptm: "pptx", ppsx: "pptx" };
const ANTIGOS = { doc: "doc", dot: "doc", xls: "planilha", xlt: "planilha", xlsb: "planilha", ods: "planilha", ppt: "slides", pps: "slides" };
const abrirZip = (dados, filtro) => new Promise((ok, falha) => fflate.unzip(dados, { filter: filtro }, (e, r) => (e ? falha(e) : ok(r))));

function lerAntigo(dados, tipo, sinal) {
  return new Promise((ok, falha) => {
    const w = new Worker("lib/antigos.js"), fim = (f, v) => { w.terminate(); f(v); };
    w.onmessage = ({ data }) => (data.erro ? fim(falha, new Aviso("Não consegui abrir este arquivo. Ele pode estar corrompido ou ter senha.")) : fim(ok, { texto: data.texto, imagens: [] }));
    w.onerror = () => fim(falha, new Aviso("Não consegui abrir este arquivo. Tente de novo."));
    sinal?.addEventListener("abort", () => fim(falha, new Aviso("Cancelado.")));
    w.postMessage({ tipo, dados });
  });
}
function lerRtf(t) {
  const pula = grupo("fonttbl colortbl stylesheet info pict object themedata colorschememapping latentstyles datastore listtable listoverridetable rsidtbl generator xmlnstbl fldinst");
  const cp = new TextDecoder("windows-" + ({ 1250: 1250, 1251: 1251, 1253: 1253, 1254: 1254, 1255: 1255, 1256: 1256 }[t.match(/\\ansicpg(\d+)/)?.[1]] || 1252));
  const pilha = [];
  let fora = false, uc = 1, falta = 0, saida = "", m;
  const re = /\\([a-z]+)(-?\d+)? ?|\\'([0-9a-f]{2})|\\([^a-z])|([{}])|[\r\n]+|([^\\{}\r\n]+)/gi;
  const bin = (x) => { if (falta) falta--; else if (!fora) saida += x; };
  while ((m = re.exec(t))) {
    if (m[5] === "{") pilha.push([fora, uc]);
    else if (m[5] === "}") { [fora, uc] = pilha.pop() || [false, 1]; falta = 0; }
    else if (m[1]) {
      const c = m[1], n = +m[2];
      if (pula.has(c)) fora = true;
      else if (c === "bin") re.lastIndex += n || 0;
      else if (c === "uc") uc = n;
      else if (c === "u") { if (!fora) saida += String.fromCharCode(n < 0 ? n + 65536 : n); falta = uc; }
      else if (!fora) saida += { par: "\n", line: "\n", sect: "\n", page: "\n", row: "\n", tab: "\t", cell: "\t", emdash: "—", endash: "–", bullet: "•", lquote: "‘", rquote: "’", ldblquote: "“", rdblquote: "”" }[c] || "";
    } else if (m[3]) bin(cp.decode(new Uint8Array([parseInt(m[3], 16)])));
    else if (m[4]) { if (m[4] === "*") fora = true; else if (!fora) saida += { "~": " ", "_": "-", "-": "" }[m[4]] ?? (/[\r\n]/.test(m[4]) ? "\n" : m[4]); }
    else if (m[6]) { const x = m[6].slice(falta); falta = Math.max(0, falta - m[6].length); if (!fora) saida += x; }
  }
  return saida.trim();
}
async function lerAberto(dados, ext) { // .odt, .odp e .epub: ZIP com texto dentro
  const z = await abrirZip(dados, (f) => /\.(xml|x?html?|opf|png|jpe?g|webp|gif)$/i.test(f.name)).catch(() => { throw new Aviso("Este arquivo parece corrompido ou protegido por senha."); });
  let texto = "";
  if (ext === "epub") {
    const opf = z["META-INF/container.xml"] && tags(xml(z["META-INF/container.xml"]), "rootfile")[0]?.getAttribute("full-path");
    if (!z[opf]) throw new Aviso("Não consegui abrir este livro.");
    const o = xml(z[opf]), itens = {}, base = opf.includes("/") ? opf.replace(/[^/]*$/, "") : "";
    tags(o, "item").forEach((i) => (itens[i.getAttribute("id")] = decodeURIComponent(i.getAttribute("href"))));
    for (const r of tags(o, "itemref")) {
      const p = z[new URL(base + itens[r.getAttribute("idref")], "http://x/").pathname.slice(1)] || z[base + itens[r.getAttribute("idref")]];
      if (!p) continue;
      const d = new DOMParser().parseFromString(new TextDecoder().decode(p), "text/html");
      d.querySelectorAll("script,style").forEach((x) => x.remove());
      d.querySelectorAll("p,div,h1,h2,h3,h4,h5,h6,li,tr,br").forEach((x) => x.after("\n"));
      texto += d.body.textContent.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim() + "\n\n";
    }
  } else {
    if (!z["content.xml"]) throw new Aviso("Não consegui abrir este arquivo.");
    const dentro = (no) => [...no.childNodes].map((n) => n.nodeType === 3 ? n.data : { tab: "\t", "line-break": "\n", s: " ".repeat(+atributo(n, "c") || 1), annotation: "" }[n.localName] ?? dentro(n)).join("");
    let slide = 0;
    const andar = (no) => {
      for (const n of no.children) {
        if (n.localName === "p" || n.localName === "h") texto += dentro(n) + "\n";
        else if (n.localName === "table-row") texto += "| " + [...n.children].map((c) => dentro(c).trim()).join(" | ") + " |\n";
        else { if (n.localName === "page") texto += `\n[Slide ${++slide}]\n`; andar(n); }
      }
    };
    andar(tags(xml(z["content.xml"]), "body")[0]);
  }
  const imagens = [];
  for (const n of Object.keys(z).filter((n) => /\.(png|jpe?g|webp|gif)$/i.test(n) && !/thumbnail/i.test(n)).slice(0, 20)) {
    const b = await reduzirImagem(new Blob([z[n]]), 80).catch(() => null);
    if (b) imagens.push(b);
  }
  return { texto: texto.trim(), imagens };
}

/* ZIP, RAR, 7z e pastas: cada arquivo de dentro é lido como se tivesse sido enviado sozinho */
const LIXO = /(^|\/)(__MACOSX|node_modules|\.git|\.svn|__pycache__|\.venv)(\/|$)|(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini|\._[^/]*)$/i;
const MAX_TEXTO = 60e6; // letras por anexo: mais que isso trava o navegador
const CP850 = "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\u00ad±‗¾¶§÷¸°¨·¹³²■\u00a0";
function nomeCerto(n) { // ZIP feito no Windows ou sem aviso de UTF-8 embaralha os acentos
  if (!/[\x80-\xff]/.test(n) || /[^\x00-\xff]/.test(n)) return n;
  const b = Uint8Array.from(n, (c) => c.charCodeAt(0));
  try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { return Array.from(b, (c) => (c < 128 ? String.fromCharCode(c) : CP850[c - 128])).join(""); }
}
async function abrirPacote(f, ext) {
  const erro = (e) => new Aviso(/pass|encrypt/i.test(String(e?.message || e)) ? "Este pacote tem senha. Extraia os arquivos e envie sem senha." : "Não consegui abrir este pacote. Ele pode estar corrompido ou ter senha.");
  if (["zip", "cbz", "jar"].includes(ext) && f.size < 1024 * MB) {
    try {
      const z = await abrirZip(new Uint8Array(await f.arrayBuffer()), (e) => !e.name.endsWith("/") && !LIXO.test(e.name));
      return Object.entries(z).map(([n, d]) => [nomeCerto(n), d]).map(([caminho, d]) => ({ caminho, arquivo: new File([d], caminho.split("/").pop()) }));
    } catch {} // compactação incomum: tenta com o leitor geral
  }
  if (["gz", "tgz"].includes(ext)) { // .gz de um arquivo só, ou .tar.gz
    const d = await new Response(f.stream().pipeThrough(new DecompressionStream("gzip"))).blob().catch(() => { throw erro(); });
    if ((await d.slice(257, 262).text()) !== "ustar") { const n = f.name.replace(/\.gz$/i, "").split("/").pop(); return [{ caminho: n, arquivo: new File([d], n) }]; }
    f = new File([d], "pacote.tar");
  }
  const { Archive } = await import("./lib/pacotes/libarchive.js").catch(() => { throw new Aviso("Não consegui carregar o leitor de pacotes. Tente de novo."); });
  Archive.init({ workerUrl: new URL("lib/pacotes/worker-bundle.js", document.baseURI).href });
  let a;
  try {
    a = await Archive.open(f);
    if (await a.hasEncryptedData()) throw new Error("encrypted");
    await a.extractFiles();
    return (await a.getFilesArray()).filter((x) => x.file instanceof File).map((x) => ({ caminho: x.path + x.file.name, arquivo: x.file }));
  } catch (e) { throw erro(e); }
  finally { a?.close?.(); }
}
async function lerPacote(itens, progresso, sinal, nivel) {
  const uteis = itens.filter((i) => !LIXO.test(i.caminho)).sort((a, b) => a.caminho.localeCompare(b.caminho, undefined, { numeric: true }));
  if (!uteis.length) throw new Aviso("Não achei nenhum arquivo aí dentro.");
  const lista = [], textos = [], imagens = [], rotulos = [];
  let tamanho = 0, lidos = 0, soImagem = true;
  for (const [k, { caminho, arquivo }] of uteis.entries()) {
    const passo = `${k + 1} de ${uteis.length}`;
    progresso(passo);
    if (sinal?.aborted) throw new Aviso("Cancelado.");
    try {
      if (tamanho > MAX_TEXTO) throw new Aviso("não coube, o pacote é grande demais");
      const r = await lerArquivo(arquivo, (t) => progresso(`${passo}, ${t}`), sinal, nivel + 1);
      if (r.texto) { textos.push(`=== ${caminho} ===\n${r.texto}`); tamanho += r.texto.length; soImagem &&= !!r.soImagem; }
      (r.tipo === "imagem" ? r.partes || [r.blob] : r.imagens || []).forEach((b, i) => { imagens.push(b); rotulos.push(r.rotulos ? `${caminho}/${r.rotulos[i]}` : caminho); });
      lista.push(caminho); lidos++;
    } catch (e) {
      if (sinal?.aborted || e.repetir) throw e;
      if (!(e instanceof Aviso)) console.error(e);
      lista.push(`${caminho} (não lido: ${e instanceof Aviso ? e.message : "erro ao abrir"})`);
    }
    if (k % 20 === 19) await new Promise((ok) => setTimeout(ok)); // deixa a tela respirar
  }
  if (!lidos) throw new Aviso("Não consegui ler nenhum arquivo aí de dentro.");
  return { tipo: "texto", texto: `Arquivos:\n${lista.join("\n")}\n\n${textos.join("\n\n")}`, imagens, rotulos, soImagem: soImagem && imagens.length > 0, resumo: lidos === uteis.length ? `${lidos} ${lidos === 1 ? "arquivo" : "arquivos"}` : `${lidos} de ${uteis.length} arquivos lidos` };
}

/* Vídeo grande, ou modelo que não vê vídeo: vira uma sequência de imagens com a transcrição da fala */
async function lerQuadros(blob, progresso, sinal) {
  const v = document.createElement("video");
  v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = URL.createObjectURL(blob);
  const espera = (ev, ms) => new Promise((ok, falha) => {
    const t = setTimeout(falha, ms);
    v.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true });
    v.addEventListener("error", () => { clearTimeout(t); falha(); }, { once: true });
  });
  try {
    try {
      await espera("loadeddata", 30000);
      if (!v.videoWidth) throw 0;
      if (v.duration === Infinity) { const p = espera("durationchange", 15000); v.currentTime = 1e9; await p; } // gravação sem duração salva
    } catch { throw new Aviso("O navegador não abre este vídeo. Converta para MP4 comum (H.264) e envie de novo."); }
    const dur = v.duration, n = Math.min(60, Math.max(6, Math.ceil(dur / 2))), imagens = [], rotulos = [];
    const e = Math.min(1, 1000 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement("canvas");
    c.width = Math.round(v.videoWidth * e); c.height = Math.round(v.videoHeight * e);
    const hora = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
    for (let i = 0; i < n; i++) {
      if (sinal?.aborted) throw new Aviso("Cancelado.");
      progresso(`cena ${i + 1} de ${n}`);
      const t = (dur * (i + 0.5)) / n, p = espera("seeked", 15000);
      v.currentTime = t;
      try { await p; } catch { continue; }
      c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
      imagens.push(await paraJpeg(c, 0.75)); rotulos.push(`cena em ${hora(t)}`);
    }
    if (!imagens.length) throw new Aviso("Não consegui tirar imagens deste vídeo. Converta para MP4 comum (H.264) e envie de novo.");
    let fala = "";
    if (dur > 75 * 60 || blob.size > 1024 * MB) fala = "[A fala não foi transcrita: vídeo longo demais.]";
    else try { const t = await transcrever(blob, (t) => progresso(`fala, ${t}`), sinal); fala = t ? `[Transcrição da fala]\n${t}` : "[Vídeo sem fala.]"; }
    catch (x) { if (sinal?.aborted || x.repetir) throw x; fala = "[Vídeo sem áudio que dê para transcrever.]"; }
    return { texto: `Vídeo de ${hora(dur)}, visto em ${imagens.length} cenas na ordem.\n${fala}`, imagens, rotulos };
  } finally { URL.revokeObjectURL(v.src); v.removeAttribute("src"); v.load(); }
}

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
  if (t.startsWith("Rar!")) return "rar";
  if (t.startsWith("7z\xbc\xaf")) return "7z";
  if (t.startsWith("\x1f\x8b")) return "gz";
  if (t.startsWith("{\\rtf")) return "rtf";
  if (!t.startsWith("PK")) return "";
  const z = new TextDecoder("latin1").decode(await f.arrayBuffer());
  return z.includes("word/document.xml") ? "docx" : z.includes("xl/workbook.xml") ? "xlsx" : z.includes("ppt/presentation.xml") ? "pptx" : z.includes("application/epub+zip") ? "epub" : z.includes("opendocument.text") ? "odt" : z.includes("opendocument.spreadsheet") ? "ods" : z.includes("opendocument.presentation") ? "odp" : "zip";
}

// Devolve { tipo, texto?, imagens?, blob? } já pronto para mandar à IA
async function lerArquivo(f, progresso, sinal, nivel = 0) {
  if (f.pasta) return lerPacote(f.pasta, progresso, sinal, nivel);
  let ext = extensao(f.name);
  if (!/^[a-z]|^3gp$|^7z$/.test(ext)) ext = await adivinhar(f) || ext;
  if (!f.size) throw new Aviso("O arquivo está vazio.");
  const video = (f.type.startsWith("video/") && !["ts", "mts", "cts"].includes(ext)) || (VIDEOS[ext] && !f.type.startsWith("audio/")), som = video && (await soAudio(f));
  if (video && !som) {
    const blob = f.slice(0, f.size, f.type.startsWith("video/") ? f.type.split(";")[0] : VIDEOS[ext]);
    if (f.size <= 20 * MB && !nivel) return { tipo: "video", blob: new Blob([await blob.arrayBuffer()], { type: blob.type }) };
    return { tipo: "texto", ...(await lerQuadros(blob, progresso, sinal)), soImagem: true, resumo: "Vídeo" };
  }
  if (som || f.type.startsWith("audio/") || AUDIOS.has(ext)) {
    const t = await transcrever(f, progresso, sinal);
    if (!t) throw new Aviso("Não ouvi nenhuma fala neste áudio.");
    return { tipo: "texto", texto: `[Transcrição do áudio]\n${t}` };
  }
  if (!["svg", "psd", "dwg", "dxf"].includes(ext) && (f.type.startsWith("image/") || FOTOS.has(ext))) {
    let foto = f;
    if (["heic", "heif"].includes(ext) || /hei[cf]/.test(f.type)) {
      const h = await import("./lib/heic.js").catch(() => { throw new Aviso("Não consegui carregar o leitor de foto HEIC. Tente de novo."); });
      foto = await h.heicTo({ blob: f, type: "image/jpeg", quality: 0.9 }).catch(() => f);
    }
    return { tipo: "imagem", blob: await reduzirImagem(foto), partes: await fatiar(foto) };
  }
  if (PACOTES.has(ext)) {
    if (nivel > 3) throw new Aviso("pacote dentro de pacote demais");
    progresso("abrindo o pacote");
    return lerPacote(await abrirPacote(f, ext), progresso, sinal, nivel);
  }
  let r;
  if (f.type === "application/pdf" || ext === "pdf") r = await lerPdf(f, progresso);
  else if (OFFICE[ext]) r = await lerOffice(f, OFFICE[ext]);
  else {
    const dados = new Uint8Array(await f.arrayBuffer()), ole = dados[0] === 0xd0 && dados[1] === 0xcf, ePk = dados[0] === 0x50 && dados[1] === 0x4b;
    if (["odt", "ott", "odp", "epub"].includes(ext) && ePk) r = await lerAberto(dados, ext);
    else if (ANTIGOS[ext] && (ole || (ePk && ["ods", "xlsb"].includes(ext)))) r = await lerAntigo(dados, ANTIGOS[ext], sinal);
    else {
      let t;
      if (dados[0] === 0xff && dados[1] === 0xfe) t = new TextDecoder("utf-16le").decode(dados);
      else if (dados[0] === 0xfe && dados[1] === 0xff) t = new TextDecoder("utf-16be").decode(dados);
      else {
        const real = await adivinhar(f); // extensão errada ou desconhecida: vale o conteúdo
        if (real && real !== ext && real !== "rtf") return lerArquivo(new File([f], `${f.name}.${real}`), progresso, sinal, nivel);
        if (dados.subarray(0, 8000).includes(0)) throw new Aviso("Este tipo de arquivo não tem conteúdo que a IA consiga ler.");
        try { t = new TextDecoder("utf-8", { fatal: true }).decode(dados); } catch { t = new TextDecoder("windows-1252").decode(dados); }
        if (real === "rtf") t = lerRtf(t);
      }
      return { tipo: "texto", texto: t };
    }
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
const TRANSCRITORES = ["gpt-4o-mini-transcribe", "Whisper-Large-V3"];
async function transcrever(blob, progresso = () => {}, sinal) {
  if (!chave) { pedirChave(); throw repetivel("Coloque a chave da API primeiro."); }
  let audio;
  try { audio = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await blob.arrayBuffer()); }
  catch { throw new Aviso("Não consegui ler este áudio."); }
  const N = audio.length, som = new Float32Array(N);
  for (let c = 0; c < audio.numberOfChannels; c++) { const d = audio.getChannelData(c); for (let i = 0; i < N; i++) som[i] += d[i] / audio.numberOfChannels; }
  // Voz baixa: aumenta o volume antes de enviar
  let forte = 0;
  for (let p = 0; p < N; p += 1600) {
    let e = 0;
    for (let i = p; i < p + 1600 && i < N; i++) e += som[i] * som[i];
    forte = Math.max(forte, Math.sqrt(e / 1600));
  }
  if (forte < 0.0004) return ""; // só silêncio: não gasta transcrição
  const ganho = Math.min(30, 0.12 / forte);
  if (ganho > 1) for (let i = 0; i < N; i++) som[i] *= ganho;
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
    const parte = wav(som.subarray(cortes[k], cortes[k + 1] ?? N));
    let texto = "";
    for (const m of TRANSCRITORES) { // se um falhar ou não entender, tenta o outro
      const ultimo = m === TRANSCRITORES.at(-1), f = new FormData();
      f.append("file", parte, "audio.wav");
      f.append("model", m);
      let r;
      try { r = await fetch(`${API}/audio/transcriptions`, { method: "POST", headers: { authorization: `Bearer ${chave}` }, body: f, signal: sinal }); }
      catch { throw repetivel("Sem conexão com o NanoGPT. Tente de novo."); }
      if (r.status === 401) { pedirChave("O NanoGPT não aceitou esta chave."); throw repetivel("Confira a chave e tente de novo."); }
      if (!r.ok) {
        if (ultimo || r.status === 402 || r.status === 429) throw repetivel(await lerErro(r));
        continue;
      }
      texto = ((await r.json().catch(() => ({}))).text || "").trim();
      if (texto) break;
    }
    textos.push(texto);
  }
  return textos.filter(Boolean).join(" ");
}

/* ---------- Leitor de HTML ----------
   A página roda isolada (sandbox sem allow-same-origin): não enxerga a chave nem as conversas. */
let aberto = null, origem = null, lateralAntes = false;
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
  if (!aberto && !celular.matches) { // o leitor precisa do espaço: a lista volta quando ele fecha
    lateralAntes = !document.body.classList.contains("fechada");
    document.body.classList.add("fechada");
  }
  aberto = { nome, codigo }; origem = document.activeElement;
  $("nomeLeitor").innerHTML = `${icone("page")}<span>${escapar(nome)}</span>`; $("nomeLeitor").title = nome;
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
  document.body.classList.remove("lendo", "cheia"); verFormatos(false);
  if (lateralAntes && !celular.matches) document.body.classList.remove("fechada");
  lateralAntes = false;
  $("pagina").removeAttribute("srcdoc"); aberto = null;
  rotuloCheia(false);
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
const rotuloCheia = (sim) => {
  const b = $("telaCheia");
  b.title = sim ? "Sair da tela cheia" : "Tela cheia"; b.setAttribute("aria-label", b.title); b.innerHTML = icone(sim ? "shrink" : "expand");
};
$("telaCheia").onclick = () => rotuloCheia(document.body.classList.toggle("cheia"));
function verFormatos(sim) { $("formatos").hidden = !sim; $("exportar").setAttribute("aria-expanded", sim); }
$("exportar").onclick = () => verFormatos($("formatos").hidden);
addEventListener("click", (e) => { if (!e.target.closest(".formatos") || e.target.closest("#formatos")) verFormatos(false); });
addEventListener("blur", () => verFormatos(false)); // clique dentro da página aberta
$("baixarHtml").onclick = () => baixarArquivo(aberto.nome, aberto.codigo);
$("baixarPdf").onclick = () => { verCodigo(false); $("pagina").contentWindow.postMessage("imprimir", "*"); };
$("baixarWord").onclick = () => {
  const d = new DOMParser().parseFromString(aberto.codigo, "text/html");
  d.querySelectorAll("script,iframe,svg").forEach((x) => x.remove());
  if (!d.querySelector("meta[charset]")) d.head.prepend(Object.assign(d.createElement("meta"), { httpEquiv: "Content-Type", content: "text/html; charset=utf-8" }));
  baixar(aberto.nome.replace(/\.\w+$/, "") + ".doc", "\ufeff" + d.documentElement.outerHTML, "application/msword");
};
addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
  if (!$("formatos").hidden) { verFormatos(false); $("exportar").focus(); }
  else if (document.body.classList.contains("cheia")) $("telaCheia").click();
  else if (aberto) fecharLeitor();
  else if (celular.matches) document.body.classList.add("fechada");
});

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
function comIcone(classe, desenho, texto) {
  const b = el("button", classe);
  b.innerHTML = icone(desenho); b.append(el("span", "", texto));
  return b;
}
function desenharLista() {
  const hoje = new Date().setHours(0, 0, 0, 0), dia = 864e5;
  const periodo = (q) => (q >= hoje ? "Hoje" : q >= hoje - dia ? "Ontem" : q >= hoje - 7 * dia ? "Últimos 7 dias" : "Mais antigas");
  const itens = [];
  let ultimo = "";
  for (const c of conversas) {
    if (periodo(c.quando) !== ultimo) itens.push(el("p", "periodo", (ultimo = periodo(c.quando))));
    const d = el("div", "item" + (c === atual ? " ativa" : ""));
    const abrir = comIcone("abrir", "chat", c.titulo);
    abrir.onclick = () => abrirConversa(c);
    const apagar = el("button", "apagar");
    apagar.innerHTML = icone("trash");
    apagar.setAttribute("aria-label", `Apagar conversa ${c.titulo}`); apagar.title = "Apagar";
    apagar.onclick = () => {
      if (apagar.dataset.certeza) {
        if (c === atual) { controle?.abort(); controle = atual = null; if (aberto) fecharLeitor(); }
        conversas = conversas.filter((x) => x !== c);
        apagarConversa(c); desenhar();
      } else {
        apagar.dataset.certeza = 1; apagar.textContent = "Apagar?";
        setTimeout(() => { delete apagar.dataset.certeza; apagar.innerHTML = icone("trash"); }, 3000);
      }
    };
    d.append(abrir, apagar);
    itens.push(d);
  }
  $("lista").replaceChildren(...itens);
}
function desenharMensagens() {
  const caixa = $("mensagens");
  caixa.replaceChildren();
  document.body.classList.toggle("inicial", !atual);
  $("assunto").textContent = atual?.titulo || ""; $("assunto").title = atual?.titulo || "";
  if (!atual) {
    const v = el("div", "vazio");
    v.innerHTML = `${ARTE}<h1>O que você quer <em>saber?</em></h1>`;
    return caixa.append(v);
  }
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
    else if (controle && ultima) corpo.append(el("p", "pensando", m.passo || "Pensando…"));
    if (m.modelo) { const q = el("p", "qual"); q.innerHTML = MARCA; q.append(el("span", "", nomeDe(m.modelo))); d.append(q); }
    d.append(corpo);
    if (m.erro) { const f = el("p", "falha"); f.innerHTML = icone("error"); f.append(el("span", "", m.erro)); d.append(f); }
    if (!(controle && ultima)) {
      const acoes = el("div", "acoes");
      if (m.content) {
        const copiar = comIcone("", "copy", "Copiar");
        copiar.onclick = () => copiarTexto(m.content, copiar);
        acoes.append(copiar);
      }
      if (ultima) {
        const refazer = comIcone("", "again", m.erro ? "Tentar de novo" : "Responder de novo");
        refazer.onclick = () => { if (!controle && podeEnviar(atual.mensagens.at(-2)?.anexos || [])) { limparAviso(); responder(atual.mensagens.pop()); } };
        acoes.append(refazer);
      }
      d.append(acoes);
    }
    caixa.append(d);
  });
}
function desenharBotao() {
  document.body.classList.toggle("ocupado", !!controle);
  $("enviar").innerHTML = controle ? icone("stop") + "Parar" : icone("arrow");
  $("enviar").setAttribute("aria-label", controle ? "Parar resposta" : "Enviar");
  $("enviar").disabled = !controle && (pendentes.some((p) => p.lendo) || (!$("texto").value.trim() && !pendentes.some((p) => !p.erro)));
}
function desenhar() { desenharLista(); desenharMensagens(); desenharBotao(); }
const descer = () => { $("rolagem").scrollTop = $("rolagem").scrollHeight; };
function abrirConversa(c) {
  if (c && c === atual) { if (celular.matches) document.body.classList.add("fechada"); return; }
  controle?.abort(); controle = null;
  if (aberto) fecharLeitor();
  atual = c;
  if (celular.matches) document.body.classList.add("fechada");
  desenhar(); descer();
  if (!celular.matches) $("texto").focus();
}
async function copiarTexto(t, botao) {
  const r = botao.querySelector("span") || botao;
  try { await navigator.clipboard.writeText(t); r.textContent = "Copiado"; }
  catch { r.textContent = "Não copiou"; }
  setTimeout(() => (r.textContent = "Copiar"), 1500);
}

/* ---------- Anexos ---------- */
const TIPO = { imagem: "Imagem", video: "Vídeo", texto: "Documento" };
const PLANILHAS = grupo("xls xlsx xlsm xltx xlsb ods csv tsv"), CODIGOS = grupo("html htm svg css js mjs ts tsx jsx json xml py php java c cpp cs go rb rs sh sql yml yaml");
function rosto(a) { // ícone e nome do tipo
  const e = extensao(a.nome);
  if (a.erro) return [/senha/.test(a.erro) ? "lock" : "error", ""];
  if (a.tipo === "imagem" || FOTOS.has(e)) return ["image", "Imagem"];
  if (a.tipo === "video" || VIDEOS[e]) return ["video", "Vídeo"];
  if (AUDIOS.has(e)) return ["mic", "Áudio"];
  if (PACOTES.has(e) || (!e && a.resumo)) return ["zip", "Pacote"];
  if (PLANILHAS.has(e)) return ["table", "Planilha"];
  if (e === "html" || e === "htm") return ["code", "Página HTML"];
  if (CODIGOS.has(e)) return ["code", "Código"];
  return ["file", e === "pdf" ? "PDF" : TIPO[a.tipo] || "Documento"];
}
function ficha(a, tirar) {
  const d = el("div", "ficha" + (a.erro ? " ruim" : ""));
  const mini = el("span", "mini"), [desenho, tipo] = rosto(a);
  mini.innerHTML = icone(desenho); d.title = a.nome;
  if (a.tipo === "imagem") pegarAnexo(a.id).then((r) => {
    if (!r?.blob) return;
    const i = el("img"); i.alt = "";
    i.src = URL.createObjectURL(r.blob); i.onload = () => URL.revokeObjectURL(i.src);
    mini.replaceChildren(i);
  });
  const t = el("div", "sobre");
  t.append(el("strong", "", a.nome), el("small", a.lendo ? "pensando" : "", a.erro || (a.lendo ? `Lendo… ${a.passo || ""}` : a.resumo || tipo)));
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
    const x = el("button", "apagar icone");
    x.innerHTML = icone("close"); x.type = "button"; x.setAttribute("aria-label", `Tirar ${a.nome}`); x.onclick = tirar;
    d.append(x);
  }
  return d;
}
function desenharPendentes() {
  $("pendentes").replaceChildren(...pendentes.map((p) => {
    p.el = ficha(p, () => {
      pendentes = pendentes.filter((x) => x !== p); memoria.delete(p.id); p.parar.abort(); desenharPendentes();
    });
    if (!p.visto) { p.visto = true; p.el.classList.add("entra"); }
    return p.el;
  }));
  document.body.classList.toggle("comAnexos", pendentes.length > 0);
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
        p.soImagem = r.soImagem || (r.tipo === "texto" && !r.texto); p.resumo = r.resumo;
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
addEventListener("drop", (e) => { if (trazArquivo(e)) { e.preventDefault(); document.body.classList.remove("soltar"); soltou(e.dataTransfer); } });
async function soltou(dt) {
  const soltos = [...dt.files], entradas = [...dt.items].filter((i) => i.kind === "file").map((i) => i.webkitGetAsEntry?.()); // só dá para ler antes do primeiro await
  if (!entradas.some((x) => x?.isDirectory)) return anexar(soltos);
  const ler = (f, ...a) => new Promise((ok, falha) => f(...a, ok, falha));
  const juntar = async (x, base, saida) => {
    const caminho = base + x.name;
    if (LIXO.test(caminho)) return saida;
    if (x.isFile) saida.push({ caminho, arquivo: await ler(x.file.bind(x)) });
    else for (const l = x.createReader(); ;) {
      const parte = await ler(l.readEntries.bind(l));
      if (!parte.length) break;
      for (const y of parte) await juntar(y, caminho + "/", saida);
    }
    return saida;
  };
  for (const x of entradas) {
    try {
      const itens = await juntar(x, "", []);
      anexar(x.isDirectory ? [{ name: x.name, pasta: itens }] : [itens[0].arquivo]);
    } catch { avisar(`Não consegui ler "${x?.name}".`); }
  }
}

/* ---------- Microfone ---------- */
let gravador = null, transcricao = null;
const relogioMic = (s) => { $("tempo").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
function estadoMic(estado) { // "", "gravando" ou "transcrevendo"
  if (estado) document.body.dataset.mic = estado; else delete document.body.dataset.mic;
  $("mic").innerHTML = icone(estado ? "check" : "mic");
  $("mic").disabled = estado === "transcrevendo";
  $("mic").title = estado === "gravando" ? "Concluir e transcrever" : "Falar"; $("mic").setAttribute("aria-label", $("mic").title);
  $("cancelarMic").hidden = $("onda").hidden = !estado;
  if (estado === "gravando") relogioMic(0); else $("tempo").textContent = estado ? "Transcrevendo…" : "";
}
// Ondas da voz: mostram na hora se o microfone está ouvindo
function ouvir(faixa) {
  const ac = new AudioContext(), leitor = ac.createAnalyser(), dados = new Float32Array(1024), niveis = [];
  leitor.fftSize = 1024;
  ac.createMediaStreamSource(faixa).connect(leitor); ac.resume().catch(() => {});
  const tela = $("onda"), x = tela.getContext("2d"), inicio = Date.now();
  let maior = 0, avisou = false;
  const passo = setInterval(() => {
    leitor.getFloatTimeDomainData(dados);
    const v = Math.sqrt(dados.reduce((s, d) => s + d * d, 0) / dados.length);
    maior = Math.max(maior, v); niveis.push(v);
    const d = devicePixelRatio || 1, l = tela.clientWidth * d, a = tela.clientHeight * d;
    if (tela.width !== l || tela.height !== a) { tela.width = l; tela.height = a; }
    const n = Math.floor(l / (5 * d)), vistos = niveis.slice(-n);
    x.clearRect(0, 0, l, a); x.fillStyle = getComputedStyle(tela).color;
    for (let i = 0; i < n; i++) {
      const k = vistos[i - (n - vistos.length)] ?? 0, t = Math.max(3 * d, Math.min(1, Math.sqrt(k) * 2.4) * a);
      x.globalAlpha = i < n - vistos.length ? 0.3 : 1;
      x.fillRect(i * 5 * d, (a - t) / 2, 3 * d, t);
    }
    if (niveis.length > n + 50) niveis.splice(0, 50);
    if (!avisou && maior < 0.0004 && Date.now() - inicio > 3000 && ac.state === "running") {
      avisou = true;
      avisar(`Não estou ouvindo nada em "${faixa.getAudioTracks()[0]?.label || "microfone"}". Veja se ele está mudo no Windows ou no teclado.`);
    } else if (avisou && maior >= 0.0004) { avisou = false; limparAviso(); }
  }, 60);
  return () => { clearInterval(passo); ac.close().catch(() => {}); };
}
async function escreverFala(audio) {
  const meu = (transcricao = new AbortController());
  limparAviso(); estadoMic("transcrevendo");
  try {
    const t = await transcrever(audio, undefined, meu.signal);
    if (meu.signal.aborted) return;
    if (t) { const c = $("texto"); c.value = (c.value.trim() ? c.value.trimEnd() + " " : "") + t; ajustar(); c.focus(); }
    else avisar("Não ouvi nenhuma fala. Veja se o microfone certo está escolhido no navegador e fale mais perto.");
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
  try { faixa = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch (e) { return avisar({ NotFoundError: "Nenhum microfone encontrado.", NotReadableError: "Não consegui abrir o microfone. Feche outros programas que o usam e tente de novo." }[e?.name] || "Libere o microfone para este site nas permissões do navegador."); }
  if (gravador) return faixa.getTracks().forEach((t) => t.stop());
  const g = (gravador = new MediaRecorder(faixa)), partes = [];
  g.inicio = Date.now();
  estadoMic("gravando");
  let calar = () => {};
  try { calar = ouvir(faixa); } catch {} // sem as ondas, a gravação segue
  const relogio = setInterval(() => relogioMic(Math.floor((Date.now() - g.inicio) / 1000)), 500);
  g.ondataavailable = (e) => partes.push(e.data);
  g.onstop = () => {
    clearInterval(relogio); calar(); faixa.getTracks().forEach((t) => t.stop());
    gravador = null;
    if (g.cancelada) return estadoMic("");
    escreverFala(new Blob(partes, { type: g.mimeType }));
  };
  g.start(1000); // guarda aos poucos: nada se perde numa gravação longa
};
addEventListener("keydown", (e) => { // Enter conclui, Esc cancela
  if (!gravador || e.isComposing || document.querySelector("dialog[open]") || (e.key !== "Enter" && e.key !== "Escape")) return;
  e.preventDefault(); e.stopImmediatePropagation();
  $(e.key === "Enter" ? "mic" : "cancelarMic").click();
}, true);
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
const LIMITE = 30 * MB; // o NanoGPT aceita pedidos de até 32 MB; acima disso o material é lido em partes

const paraDataUrl = (b) => new Promise((ok, falha) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = falha; l.readAsDataURL(b); });
const sabe = (o) => { const m = modelos.find((x) => x.id === modelo); return !m || !!m.capabilities?.[o]; };

const LEITURA = `Você está lendo uma parte de um material grande demais para um envio só. Outra etapa vai responder à pessoa usando apenas as suas anotações.
Anote, no idioma do material, tudo desta parte que ajude a responder ao pedido: fatos, números, nomes, datas, valores, trechos literais importantes e o que aparece nas imagens, sempre dizendo de qual arquivo, página ou cena veio. Se o pedido for sobre o material inteiro (resumir, revisar, comparar), cubra a parte toda. Não responda ao pedido, não invente e não comente a tarefa. Se nada servir, escreva só: nada relevante.`;
const tokens = (t) => Math.ceil(t.length / 3);
const bytes = (t) => t.length * 1.2; // acentos e quebras de linha ocupam mais no envio

// Tudo que há numa mensagem vira itens: texto, imagem ou vídeo
async function itensDe(m, passo, sinal) {
  const itens = [];
  for (const a of m.anexos || []) {
    let r = await pegarAnexo(a.id);
    const fora = () => itens.push({ texto: `[O arquivo "${a.nome}" foi enviado, mas não está disponível para este modelo.]` });
    if (!r) { fora(); continue; }
    if (r.tipo === "imagem") {
      if (sabe("vision")) (r.partes || [r.blob]).forEach((b) => itens.push({ img: b, rotulo: a.nome })); else fora();
      continue;
    }
    if (r.tipo === "video") {
      if (sabe("video_input")) { itens.push({ video: r.blob, rotulo: a.nome }); continue; }
      if (!sabe("vision")) { fora(); continue; }
      if (!r.quadros) {
        r.quadros = await lerQuadros(r.blob, (t) => passo(`Vendo o vídeo: ${t}`), sinal);
        noBanco("anexos", "readwrite", (l) => l.put(r)).catch(() => {});
      }
      r = r.quadros;
    }
    if (r.texto) itens.push({ texto: r.texto, nome: a.nome });
    if (r.imagens?.length && sabe("vision")) r.imagens.forEach((b, i) => itens.push({ img: b, rotulo: r.rotulos ? `${a.nome}: ${r.rotulos[i]}` : a.nome }));
    else if (!r.texto) fora();
  }
  return itens;
}
const peso = (i) => i.texto !== undefined ? { t: tokens(i.texto) + 40, b: bytes(i.texto) + 200 }
  : i.img ? { t: 1500, b: (i.img.size * 4) / 3 + 300, i: 1 } : { t: 60000, b: (i.video.size * 4) / 3 + 300, v: 1 };
const soma = (l) => l.map(peso).reduce((s, p) => ({ t: s.t + p.t, b: s.b + p.b, i: s.i + (p.i || 0), v: s.v + (p.v || 0) }), { t: 0, b: 0, i: 0, v: 0 });
const cabe = (s, teto) => s.t <= teto.t && s.b <= teto.b && s.i <= teto.i && s.v <= teto.v;

// Transforma itens no formato da API
async function conteudo(itens, fim) {
  const textos = [], midias = [], ordem = [];
  for (const i of itens) {
    if (i.texto !== undefined) textos.push(i.nome ? `<documento nome="${i.nome}">\n${i.texto}\n</documento>` : i.texto);
    else {
      const url = await paraDataUrl(i.img || i.video);
      midias.push(i.img ? { type: "image_url", image_url: { url } } : { type: "video_url", video_url: { url, detail: "auto" } });
      ordem.push(i.rotulo);
    }
  }
  if (ordem.length) textos.push(`[Imagens e vídeos anexados, nesta ordem: ${ordem.map((r, k) => `${k + 1}. ${r}`).join("; ")}]`);
  if (fim) textos.push(fim);
  const texto = textos.join("\n\n") || "Analise o que enviei.";
  return midias.length ? [{ type: "text", text: texto }, ...midias] : texto;
}

// Divide os itens em lotes que cabem num envio; documento grande é cortado em quebras de linha
function dividir(itens, teto) {
  const lotes = [[]];
  let s = soma([]);
  const por = (i) => {
    const p = peso(i), n = { t: s.t + p.t, b: s.b + p.b, i: s.i + (p.i || 0), v: s.v + (p.v || 0) };
    if (lotes.at(-1).length && !cabe(n, teto)) { lotes.push([]); s = soma([]); return por(i); }
    lotes.at(-1).push(i); s = n;
  };
  const max = Math.floor(Math.min(teto.t * 3, teto.b / 1.2) * 0.9);
  for (const i of itens) {
    if (i.texto === undefined || i.texto.length <= max) { por(i); continue; }
    for (let p = 0, k = 1; p < i.texto.length; k++) {
      let f = Math.min(i.texto.length, p + max);
      if (f < i.texto.length) { const q = i.texto.lastIndexOf("\n", f); if (q > p + max * 0.7) f = q + 1; }
      por({ texto: i.texto.slice(p, f), nome: `${i.nome || "texto"} (trecho ${k})` });
      p = f;
    }
  }
  return lotes;
}

const jaLidas = new Map(); // se uma parte falhar, a nova tentativa não paga de novo pelas outras
async function lerLotes(lotes, pedido, passo, sinal) {
  const notas = [];
  let prox = 0, prontas = 0;
  passo(`Lendo o material: parte 1 de ${lotes.length}…`);
  const parar = new AbortController(), juntos = AbortSignal.any([sinal, parar.signal]);
  const trabalhar = async () => {
    while (prox < lotes.length) {
      const k = prox++;
      const id = JSON.stringify([modelo, pedido, k, lotes.length, lotes[k].map((i) => [i.nome || i.rotulo, i.texto?.length, i.texto?.slice(0, 200), (i.img || i.video)?.size])]);
      for (let vez = 0; !jaLidas.has(id); vez++) {
        const m = { modelo, content: "" };
        try {
          await perguntar([{ role: "system", content: LEITURA },
            { role: "user", content: await conteudo(lotes[k], `Esta é a parte ${k + 1} de ${lotes.length}.\n\n<pedido>\n${pedido}\n</pedido>`) }], m, juntos, () => {}, 4);
          if (!m.content) throw new Error("O modelo não devolveu texto.");
          jaLidas.set(id, m.content);
        } catch (e) {
          if (juntos.aborted || (e.status && e.status !== 429 && e.status < 500) || vez >= 3) { parar.abort(); throw e; }
          await new Promise((ok) => setTimeout(ok, 2000 * 2 ** vez));
        }
      }
      notas[k] = jaLidas.get(id);
      passo(++prontas < lotes.length ? `Lendo o material: ${prontas} de ${lotes.length} partes prontas…` : "Material lido. Escrevendo a resposta…");
    }
  };
  await Promise.all([trabalhar(), trabalhar(), trabalhar()]);
  return notas;
}

// Monta o pedido. Se tudo couber, vai tudo de uma vez; senão, lê em partes e responde com as anotações.
async function montar(mensagens, passo, sinal, aperto) {
  const m = modelos.find((x) => x.id === modelo), contexto = m?.context_length || 128000;
  const sistema = { role: "system", content: INSTRUCOES + (responderEmHtml ? SO_HTML : "") };
  const teto = { t: Math.max(2000, contexto * 0.7 * aperto - 1500), b: LIMITE * aperto, i: Math.max(4, Math.floor(100 * aperto)), v: 2 };
  const lista = mensagens.filter((x) => x.content || x.anexos?.length), itens = [];
  for (const x of lista) itens.push(await itensDe(x, passo, sinal));
  const fala = (x) => (x.content ? [{ texto: x.content }] : []);
  if (cabe(soma(lista.flatMap((x, i) => [...itens[i], ...fala(x)])), teto)) {
    const saida = [];
    for (const [i, x] of lista.entries()) saida.push({ role: x.role, content: await conteudo(itens[i], x.content) });
    return [sistema, ...saida];
  }
  // Texto colado enorme também conta como material
  const curto = (t, n) => (t.length > n ? `${t.slice(0, n / 2)}\n[…]\n${t.slice(-n / 2)}` : t);
  const folga = Math.max(3000, Math.min(20000, teto.t * 0.3)); // letras do pedido em cada parte
  const material = lista.flatMap((x, i) => [...itens[i], ...(x.role === "user" && x.content.length > folga ? [{ texto: x.content, nome: "texto colado" }] : [])]);
  const falas = [];
  let sobra = teto.t * 3 * 0.3;
  for (let i = lista.length - 2; i >= 0 && sobra > 500; i--) { // conversa anterior, da mais nova para a mais antiga
    const t = curto(lista[i].content || "[enviou arquivos]", Math.min(sobra, lista[i].role === "user" ? folga : sobra));
    falas.unshift({ role: lista[i].role, content: t }); sobra -= t.length;
  }
  const pergunta = curto(lista.at(-1).content || "Analise o que enviei.", folga);
  if (!material.length) return [sistema, ...falas, { role: "user", content: pergunta }];
  const pedido = [...falas.slice(-4).map((f) => `${f.role === "user" ? "Pessoa" : "IA"} (antes): ${curto(f.content, 1500)}`), pergunta].join("\n\n");
  const porParte = { ...teto, t: Math.max(1000, teto.t - tokens(pedido)), b: teto.b - bytes(pedido) };
  let lotes = dividir(material, porParte);
  if (lotes.length > 20) {
    const preco = m?.pricing?.prompt, total = lotes.reduce((n, l) => n + soma(l).t, 0);
    const custo = typeof preco === "number" ? `, uns US$ ${((total / 1e6) * preco).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} só de leitura` : "";
    if (!confirm(`Este material é enorme: vai ser lido em ${lotes.length} partes${custo}. Continuar?`)) throw new Aviso("Leitura cancelada. Você pode escolher um modelo com contexto maior ou mandar menos arquivos.");
  }
  const espaco = { ...teto, t: Math.max(1000, teto.t - tokens(pergunta) - falas.reduce((n, f) => n + tokens(f.content), 0)) };
  for (let volta = 0; ; volta++) {
    const notas = (await lerLotes(lotes, pedido, passo, sinal)).map((texto, i) => ({ texto, nome: `anotações da parte ${i + 1}` }));
    if (cabe(soma(notas), espaco) || volta === 3) {
      return [sistema, ...falas, { role: "user", content: `O material enviado é grande e foi lido por inteiro em ${lotes.length} partes. Estas são as anotações da leitura. Responda com base nelas, como quem leu o material, sem falar das partes nem das anotações.\n\n${await conteudo(dividir(notas, espaco)[0], pergunta)}` }];
    }
    lotes = dividir(notas, porParte); // anotações ainda grandes: condensa mais uma vez
  }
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
  if (r.status === 401) { pedirChave("O NanoGPT não aceitou esta chave."); throw Object.assign(new Error("Confira a chave e tente de novo."), { status: 401 }); }
  if (!r.ok) throw Object.assign(new Error(await lerErro(r)), { status: r.status });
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
// Pergunta e, se o modelo bater no tamanho máximo dele, continua sozinho de onde parou
async function perguntar(historico, msg, sinal, pintar, vezes) {
  let fim = await receber(historico, msg, sinal, pintar);
  for (let n = 0; fim === "length" && msg.content && n < vezes; n++) {
    const ja = msg.content;
    try {
      fim = await receber([...historico, { role: "assistant", content: ja },
        { role: "user", content: "Continue exatamente de onde parou, sem repetir nada e sem comentar." }], msg, sinal, pintar);
    } finally { msg.content = emendar(ja, msg.content.slice(ja.length)); }
    if (msg.content === ja) break;
  }
  return fim;
}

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
    const passo = (t) => {
      msg.passo = t;
      const p = atual === conversa && $("mensagens").lastElementChild?.querySelector(".pensando");
      if (p) p.textContent = t;
    };
    let fim;
    for (const aperto of [1, 0.5, 0.2]) {
      try {
        const historico = await montar(anteriores, passo, meu.signal, aperto);
        meu.signal.throwIfAborted();
        fim = await perguntar(historico, msg, meu.signal, pintar, 25);
        break;
      } catch (e) { // o modelo aceita menos do que anuncia: divide em partes menores e tenta de novo
        const grande = e.status === 413 || (e.status === 400 && /context|token|too (long|large|many)|maximum|exceed|image|size|limit/i.test(e.message));
        if (!grande || aperto === 0.2 || msg.content || meu.signal.aborted) throw e;
        passo("Dividindo em partes menores…");
      }
    }
    if (fim === "content_filter") msg.erro = "O filtro de conteúdo do modelo parou a resposta. Tente outro modelo.";
    else if (msg.content && fim === "length") msg.erro = "A resposta ainda não terminou. Escreva “continue” para seguir.";
    else if (msg.content && !fim) msg.erro = "A conexão caiu antes do fim da resposta.";
    else if (!msg.content) msg.erro = "O modelo não devolveu texto. Tente de novo ou troque de modelo.";
  } catch (e) {
    if (meu.signal.aborted) { if (!msg.content) msg.erro = "Resposta interrompida."; }
    else msg.erro = e instanceof TypeError ? "Sem conexão com o NanoGPT. Tente de novo." : e.message;
  }
  delete msg.passo;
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
const nomeDe = (id) => modelos.find((m) => m.id === id)?.name || id;
function escolher(id) {
  modelo = id; if (id) guardar("modelo", id);
  $("nomeModelo").textContent = id ? nomeDe(id) : "Escolher modelo";
}
const dinheiro = (n) => (typeof n === "number" ? n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 3 }) : "–");
const leDe = ({ capabilities: c = {} }) => (c.vision && c.video_input ? ["video", "Lê imagem e vídeo"] : c.vision ? ["image", "Lê imagem"] : c.video_input ? ["video", "Lê vídeo"] : ["chat", "Texto"]);
function filtrar(o) {
  $("filtros").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.sabe === o));
}
function desenharModelos() {
  const saber = $("filtros").querySelector("[aria-pressed=true]").dataset.sabe;
  const palavras = $("busca").value.toLowerCase().split(/\s+/).filter(Boolean);
  const achados = modelos.filter((m) => { const t = `${m.name} ${m.id}`.toLowerCase(); return (!saber || m.capabilities?.[saber]) && palavras.every((p) => t.includes(p)); });
  const opcao = (m) => {
    const d = el("div", "op" + (m.id === modelo ? " ativa" : ""));
    const b = el("button", "escolher"), [desenho, le] = leDe(m), preco = m.pricing || {};
    b.innerHTML = `<span class="detalhes"><strong>${escapar(m.name || m.id)}${icone("check")}</strong><span class="pode">${icone(desenho)}${le}</span><small>${escapar(m.id)}</small></span>`
      + `<span class="preco"><span>Entrada </span>${dinheiro(preco.prompt)}</span><span class="preco"><span>Saída </span>${dinheiro(preco.completion)}</span>`;
    if (m.id === modelo) b.setAttribute("aria-current", "true");
    b.onclick = () => { escolher(m.id); $("modelos").close(); };
    const fav = el("button", "estrela");
    fav.innerHTML = icone("star");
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
  if (!itens.length) {
    const p = el("p", "sem");
    p.innerHTML = icone("search"); p.append(modelos.length ? "Nenhum modelo com esse nome." : "Não consegui carregar a lista. Feche e abra de novo.");
    itens.push(p);
  }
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
$("filtros").onclick = (e) => { const f = e.target.closest("[data-sabe]"); if (f) { filtrar(f.dataset.sabe); desenharModelos(); $("listaModelos").scrollTop = 0; } };
async function abrirModelos(saber = "") {
  $("busca").value = ""; filtrar(saber);
  $("modelos").showModal();
  if (!celular.matches) $("busca").focus(); // no celular o teclado taparia a lista
  if (!modelos.length) { $("listaModelos").replaceChildren(el("p", "grupo", "Carregando…")); await carregarModelos(); }
  desenharModelos();
  $("listaModelos").scrollTop = 0;
}
$("modelo").onclick = () => abrirModelos();
$("busca").oninput = () => { desenharModelos(); $("listaModelos").scrollTop = 0; };
$("fecharModelos").onclick = () => $("modelos").close();
$("modelos").onclick = (e) => { if (e.target === $("modelos")) $("modelos").close(); };

function podeEnviar(anexos) {
  if (anexos.some((a) => a.tipo === "video") && !sabe("video_input") && !sabe("vision")) {
    avisar("Este modelo não vê vídeos nem imagens. Escolha um que veja e envie de novo."); abrirModelos("vision"); return false;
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
  limparAviso();
  if (!atual) {
    atual = { id: crypto.randomUUID(), quando: Date.now(), titulo: (t || anexos[0].nome).replace(/\s+/g, " ").slice(0, 48), mensagens: [] };
    conversas.unshift(atual);
  }
  atual.mensagens.push({ role: "user", content: t, ...(anexos.length && { anexos: anexos.map(({ id, nome, tipo, soImagem, resumo }) => ({ id, nome, tipo, soImagem, resumo })) }) });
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
$("nova").onclick = $("atalho").onclick = () => abrirConversa(null);
$("menu").onclick = () => {
  if (aberto && !celular.matches && innerWidth < 1400) fecharLeitor(); // não cabem lista, conversa e leitor juntos
  document.body.classList.remove("fechada");
  if (celular.matches) $("recolher").focus();
};
$("recolher").onclick = () => { document.body.classList.add("fechada"); $("menu").focus(); };
$("fundo").onclick = () => document.body.classList.add("fechada");
celular.onchange = () => document.body.classList.toggle("fechada", celular.matches || !!aberto);

/* ---------- Claro e escuro ---------- */
function tema(modo) {
  document.documentElement.dataset.modo = modo;
  document.querySelector("meta[name=theme-color]").content = modo === "claro" ? "#ffffff" : "#212327";
  const b = $("tema");
  b.innerHTML = icone(modo === "claro" ? "lua" : "sol"); b.title = modo === "claro" ? "Usar modo escuro" : "Usar modo claro"; b.setAttribute("aria-label", b.title);
}
$("tema").onclick = () => { const m = document.documentElement.dataset.modo === "claro" ? "escuro" : "claro"; guardar("tema", m); tema(m); };
tema(ler("tema") === "claro" ? "claro" : "escuro");

/* ---------- Chave ---------- */
function pedirChave(aviso = "") {
  $("erroChave").textContent = aviso; $("chave").setAttribute("aria-invalid", !!aviso);
  if (!$("entrada").open) $("entrada").showModal();
}
$("formChave").onsubmit = (e) => {
  e.preventDefault();
  chave = $("chave").value.trim();
  if (!chave) return;
  guardar("chave", chave); $("chave").value = ""; $("entrada").close(); $("texto").focus();
};
$("sair").onclick = () => pedirChave();
$("fecharChave").onclick = () => $("entrada").close();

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
