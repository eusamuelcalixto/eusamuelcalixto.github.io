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

let conversas = lerLista("conversas");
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
  t = t.replace(/\u0000/g, "").replace(/`([^`]+)`/g, (_, c) => reter(`<code>${escapar(c)}</code>`));
  t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, r, u) =>
    reter(`<a href="${escapar(u)}" target="_blank" rel="noopener noreferrer">${escapar(r)}</a>`));
  t = escapar(t)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\w)/g, "$1<em>$2</em>");
  const devolver = (s) => s.replace(/\u0000(\d+)\u0000/g, (_, i) => devolver(guardados[i] || ""));
  return devolver(t);
}
function formatar(texto) {
  const L = texto.replace(/\r/g, "").split("\n");
  const especial = /^\s*(```|#{1,6} |[-*+] |\d+[.)] |> ?|\|)|^\s*(-{3,}|\*{3,})\s*$/;
  let html = "", i = 0;
  while (i < L.length) {
    const l = L[i];
    let m;
    if (!l.trim()) { i++; continue; }
    if ((m = l.match(/^\s*```(.*)/))) {
      const codigo = [];
      for (i++; i < L.length && !/^\s*```\s*$/.test(L[i]); i++) codigo.push(L[i]);
      i++;
      html += `<div class="codigo"><div><span>${escapar(m[1].trim() || "texto")}</span><button type="button" data-copiar>Copiar</button></div><pre><code>${escapar(codigo.join("\n"))}</code></pre></div>`;
    } else if ((m = l.match(/^\s*(#{1,6}) (.*)/))) {
      const h = m[1].length < 3 ? "h3" : "h4";
      html += `<${h}>${linha(m[2])}</${h}>`; i++;
    } else if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { html += "<hr>"; i++;
    } else if (/^\s*\|/.test(l) && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(L[i + 1] || "")) {
      const celulas = (s) => s.trim().replace(/^\||\|$/g, "").split("|").map((c) => linha(c.trim()));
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
          if (topo.tipo !== tipo) { html += `</${topo.tipo}><${tipo}>`; topo.tipo = tipo; }
        } else {
          pilha.push({ recuo, tipo });
          html += tipo === "ol" ? `<ol start="${parseInt(li[2])}">` : "<ul>";
        }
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

/* ---------- Tela ---------- */
const salvar = () => {
  if (!guardar("conversas", JSON.stringify(conversas)))
    $("nota").textContent = "O navegador ficou sem espaço para salvar. Apague conversas antigas.";
};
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
        if (c === atual) { controle?.abort(); atual = null; }
        conversas = conversas.filter((x) => x !== c);
        salvar(); desenhar();
      } else {
        apagar.dataset.certeza = 1; apagar.textContent = "Apagar?"; apagar.style.fontSize = "14px";
        setTimeout(desenharLista, 3000);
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
    if (m.role === "user") return caixa.append(el("div", "eu", m.content));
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
        refazer.onclick = () => { if (!controle) { atual.mensagens.pop(); responder(); } };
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
  $("enviar").disabled = !controle && !$("texto").value.trim();
}
function desenhar() { desenharLista(); desenharMensagens(); desenharBotao(); }
const descer = () => { $("rolagem").scrollTop = $("rolagem").scrollHeight; };
function abrirConversa(c) {
  controle?.abort();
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

/* ---------- Conversa com a IA ---------- */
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

async function responder() {
  const conversa = atual;
  const historico = conversa.mensagens.filter((m) => m.content).map(({ role, content }) => ({ role, content }));
  const msg = { role: "assistant", content: "", modelo };
  conversa.mensagens.push(msg);
  const meu = (controle = new AbortController());
  desenhar(); descer();
  let agendado = false;
  const pintar = () => {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(() => {
      agendado = false;
      if (atual !== conversa || controle !== meu) return;
      const r = $("rolagem"), noFim = r.scrollHeight - r.scrollTop - r.clientHeight < 80;
      const corpo = $("mensagens").lastElementChild?.querySelector(".corpo");
      if (corpo && msg.content) corpo.innerHTML = formatar(msg.content);
      if (noFim) descer();
    });
  };
  try {
    let fim = await receber(historico, msg, meu.signal, pintar);
    // Se o modelo bater no tamanho máximo dele, continua sozinho de onde parou.
    while (fim === "length" && msg.content) {
      const antes = msg.content.length;
      fim = await receber([...historico, { role: "assistant", content: msg.content },
        { role: "user", content: "Continue exatamente de onde parou, sem repetir nada e sem comentar." }], msg, meu.signal, pintar);
      if (msg.content.length === antes) break;
    }
    if (!msg.content) msg.erro = "O modelo não devolveu texto. Tente de novo ou troque de modelo.";
  } catch (e) {
    if (meu.signal.aborted) { if (!msg.content) msg.erro = "Resposta interrompida."; }
    else msg.erro = e instanceof TypeError ? "Sem conexão com o NanoGPT. Tente de novo." : e.message;
  }
  if (controle === meu) controle = null;
  salvar();
  if (atual === conversa) {
    const r = $("rolagem"), noFim = r.scrollHeight - r.scrollTop - r.clientHeight < 80;
    desenhar();
    if (noFim) descer();
  }
}

/* ---------- Modelos ---------- */
const ESTRELA = '<svg viewBox="0 0 24 24"><path d="M12 4l2.5 5.1 5.5.8-4 3.9 1 5.6-5-2.7-5 2.7 1-5.6-4-3.9 5.5-.8z"/></svg>';
const nomeDe = (id) => modelos.find((m) => m.id === id)?.name || id;
function escolher(id) {
  modelo = id; guardar("modelo", id);
  $("nomeModelo").textContent = id ? nomeDe(id) : "Escolher modelo";
}
function precoDe(m) {
  const { prompt: e, completion: s } = m.pricing || {};
  if (typeof e !== "number" || typeof s !== "number") return "";
  const f = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  return `US$ ${f(e)} / ${f(s)} por milhão`;
}
function desenharModelos() {
  const palavras = $("busca").value.toLowerCase().split(/\s+/).filter(Boolean);
  const achados = modelos.filter((m) => { const t = `${m.name} ${m.id}`.toLowerCase(); return palavras.every((p) => t.includes(p)); });
  const opcao = (m) => {
    const d = el("div", "op" + (m.id === modelo ? " ativa" : ""));
    const b = el("button", "escolher", m.name || m.id);
    b.append(el("small", "", [m.id, precoDe(m)].filter(Boolean).join(" · ")));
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
$("modelo").onclick = async () => {
  $("busca").value = "";
  $("modelos").showModal();
  if (!modelos.length) { $("listaModelos").replaceChildren(el("p", "grupo", "Carregando…")); await carregarModelos(); }
  desenharModelos();
  $("listaModelos").scrollTop = 0;
};
$("busca").oninput = () => { desenharModelos(); $("listaModelos").scrollTop = 0; };
$("fecharModelos").onclick = () => $("modelos").close();
$("modelos").onclick = (e) => { if (e.target === $("modelos")) $("modelos").close(); };

$("form").onsubmit = (e) => {
  e.preventDefault();
  if (controle) return controle.abort();
  const t = $("texto").value.trim();
  if (!t) return;
  if (!chave) return pedirChave();
  if (!modelo) return $("modelo").click();
  if (!atual) {
    atual = { titulo: t.replace(/\s+/g, " ").slice(0, 48), mensagens: [] };
    conversas.unshift(atual);
  }
  atual.mensagens.push({ role: "user", content: t });
  $("texto").value = ""; ajustar(); salvar(); responder();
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
  const b = e.target.closest("[data-copiar]");
  if (b) copiarTexto(b.closest(".codigo").querySelector("code").textContent, b);
});
$("nova").onclick = () => abrirConversa(null);
$("menu").onclick = () => document.body.classList.toggle("fechada");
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
desenhar();
carregarModelos();
if (!chave) pedirChave();
