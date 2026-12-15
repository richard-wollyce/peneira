/* Peneira: lê /api/hoje, desenha o placar e mostra a rodada ao vivo.
   Todo texto que vem da API é escrito com textContent; links só http e https. */
(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const menosMovimento = matchMedia("(prefers-reduced-motion: reduce)");
  const params = new URLSearchParams(location.search);
  const ehLocal = location.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  let modoDev = params.has("dev");
  const devRodando = params.get("dev") === "rodando";

  const estado = {
    hoje: null,          // { pronta, rodando }
    aberta: null,        // rodada do arquivo aberta no lugar da de hoje
    filtro: "todas",
    timer: null,
    mundoChave: null,
    direcionada: null,   // { ligada, preco, limite } de /api/hoje
  };

  /* ---------- utilidades ---------- */

  function h(tag, props, ...filhos) {
    const el = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === "class") el.className = v;
        else if (k === "text") el.textContent = String(v);
        else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? "" : String(v));
      }
    }
    for (const f of filhos.flat(Infinity)) {
      if (f == null || f === false) continue;
      el.append(f instanceof Node ? f : document.createTextNode(String(f)));
    }
    return el;
  }
  const txt = (v) => (v == null ? "" : String(v));
  const lista = (v) => (Array.isArray(v) ? v : []);

  function urlSegura(u) {
    try {
      const url = new URL(String(u), location.href);
      return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
    } catch { return null; }
  }
  function link(titulo, url) {
    const href = urlSegura(url);
    const rotulo = txt(titulo) || (href ? new URL(href).hostname : "fonte");
    return href ? h("a", { href, rel: "noopener noreferrer nofollow", target: "_blank" }, rotulo) : h("span", null, rotulo);
  }

  const numero = (n) => (Number.isFinite(+n) ? (+n).toLocaleString("pt-BR") : "0");
  const pct = (c) => `${Math.round(c * 100)}%`;
  const decimal = (s) => String(s).replace(".", ",");

  function diaPorExtenso(iso, comSemana = true) {
    if (!iso) return "";
    const d = new Date(`${String(iso).slice(0, 10)}T12:00:00Z`);
    if (isNaN(d)) return txt(iso);
    return d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: comSemana ? "long" : undefined, day: "numeric", month: "long", year: "numeric" });
  }
  function diaCurto(iso) {
    const d = new Date(`${String(iso).slice(0, 10)}T12:00:00Z`);
    return isNaN(d) ? txt(iso) : d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "long" });
  }
  function hora(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d)) return "";
    const p = d.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
    return p.replace(":", "h");
  }

  /* As três marcas da Taturana: carimbos quadrados, desenhados. A cor do fundo vem do CSS. */
  const SVG_MARCA = {
    "✓": ['<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.6l4 4L18.2 7.6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="square" stroke-linejoin="miter"/></svg>', "segue", "ok"],
    "?": ['<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 9.2a3.4 3.4 0 1 1 4.7 3.1c-.9.4-1.3 1-1.3 2v.9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="square"/><rect x="10.6" y="17.2" width="2.8" height="2.8" fill="currentColor"/></svg>', "falta", "falta saber"],
    "⚠": ['<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.2L21 19.6H3z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="miter"/><path d="M12 9.6v5" stroke="currentColor" stroke-width="2.4"/><rect x="10.8" y="16" width="2.4" height="2.4" fill="currentColor"/></svg>', "risco", "alto risco"],
  };
  function normalizaMarca(m) {
    const s = txt(m).trim();
    if (s.startsWith("✓") || s === "✔") return "✓";
    if (s.startsWith("⚠")) return "⚠";
    return "?";
  }
  /* tam: "p" pequeno (20 px), "g" carimbo grande (32 px). */
  function marca(m, tam) {
    const k = normalizaMarca(m);
    const el = h("span", { class: `marca marca--${SVG_MARCA[k][1]}${tam === "g" ? " marca--g" : ""}`, role: "img", "aria-label": SVG_MARCA[k][2], title: SVG_MARCA[k][2] });
    el.innerHTML = SVG_MARCA[k][0]; // markup fixo, nunca dado da API
    return el;
  }
  window.PeneiraMarca = marca;
  function pintaMarcasEstaticas() {
    $$(".marca[data-marca]").forEach((el) => {
      const k = normalizaMarca(el.dataset.marca);
      el.classList.add(`marca--${SVG_MARCA[k][1]}`);
      el.innerHTML = SVG_MARCA[k][0];
      el.setAttribute("aria-hidden", "true");
    });
  }

  /* ---------- dados ---------- */

  async function pegarJSON(url) {
    const r = await fetch(url, { headers: { accept: "application/json" }, cache: "no-store" });
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return r.json();
  }

  let simulacao = null; // só em ?dev=rodando
  async function carregarHoje() {
    if (!modoDev) {
      try { return await pegarJSON("/api/hoje"); }
      catch (e) {
        if (!ehLocal) throw e;
        modoDev = true;
      }
    }
    const base = await pegarJSON("dev/hoje.json");
    // A fixture do dia não traz a pesquisa direcionada; em ?dev=desligado o Pix aparece desligado.
    const direcionada = base.direcionada || { ligada: params.get("dev") !== "desligado", preco: 50, limite: 140 };
    if (!devRodando) return { ...base, direcionada };
    return { ...(await simularRodada(base)), direcionada };
  }

  /* Em ?dev=rodando a fixture de hoje vira uma rodada em andamento que avança a cada consulta. */
  async function simularRodada(base) {
    if (!simulacao) {
      const ontem = await pegarJSON("dev/rodada-2026-12-12.json").catch(() => null);
      simulacao = { passo: 4, ontem, final: base.pronta };
    } else simulacao.passo++;
    const f = simulacao.final;
    const total = f.etapas.length;
    if (simulacao.passo >= total) return { pronta: f, rodando: null };
    const r = JSON.parse(JSON.stringify(f));
    r.status = "rodando";
    r.fim = null;
    r.etapa = r.etapas[simulacao.passo].key;
    r.etapas.forEach((e, i) => {
      e.status = i < simulacao.passo ? "feita" : i === simulacao.passo ? "rodando" : "pendente";
      if (i >= simulacao.passo) e.em = null;
    });
    r.contagem = {
      sinais: f.contagem.sinais, pautas: f.contagem.pautas,
      ideias: simulacao.passo >= 4 ? f.contagem.ideias : 0,
      aprovadas: simulacao.passo >= 7 ? 1 : 0, descartadas: simulacao.passo >= 7 ? 1 : 0,
    };
    return { pronta: simulacao.ontem, rodando: r };
  }

  async function carregarRodadas() {
    if (modoDev) return pegarJSON("dev/rodadas.json");
    try { return await pegarJSON("/api/rodadas"); }
    catch (e) { if (ehLocal) return pegarJSON("dev/rodadas.json"); throw e; }
  }
  async function carregarRodada(id) {
    if (modoDev) {
      if (estado.hoje?.pronta?.id === id) return estado.hoje.pronta;
      if (simulacao?.final?.id === id) return simulacao.final;
      return pegarJSON(`dev/rodada-${encodeURIComponent(id)}.json`);
    }
    return pegarJSON(`/api/rodadas/${encodeURIComponent(id)}`);
  }

  /* ---------- contadores ---------- */

  const valoresAtuais = {};
  function contar(contagem, duracao) {
    const alvo = contagem || {};
    $$("[data-conta]").forEach((dd) => {
      const k = dd.dataset.conta;
      const fim = Math.max(0, Math.round(+alvo[k] || 0));
      const ini = valoresAtuais[k] ?? 0;
      valoresAtuais[k] = fim;
      if (menosMovimento.matches || !duracao || ini === fim) { dd.textContent = numero(fim); return; }
      const t0 = performance.now();
      const passo = (t) => {
        const p = Math.min(1, (t - t0) / duracao);
        const e = 1 - Math.pow(1 - p, 4);
        dd.textContent = numero(Math.round(ini + (fim - ini) * e));
        if (p < 1) requestAnimationFrame(passo);
      };
      requestAnimationFrame(passo);
    });
  }

  /* ---------- cabeçalho, progresso e etapas ---------- */

  function progresso(rodada) {
    const etapas = lista(rodada?.etapas);
    if (!etapas.length) return 0;
    const feitas = etapas.filter((e) => e.status === "feita").length;
    const rodando = etapas.some((e) => e.status === "rodando") ? 0.5 : 0;
    return Math.min(1, (feitas + rodando) / etapas.length);
  }

  /* O HUD do topo: estado da rodada à esquerda do placar, placar do dia em Plex Mono. */
  function desenharTopo(rodadaPrincipal, rodando) {
    const texto = $("#hud-placar");
    texto.replaceChildren();
    $("#topo").dataset.estado = rodando ? "rodando" : (rodadaPrincipal?.status || "");
    if (!rodadaPrincipal) { texto.append("nenhum dia ainda"); return; }
    if (rodando) {
      const etapas = lista(rodando.etapas);
      const i = etapas.findIndex((e) => e.status === "rodando");
      texto.append(h("span", { class: "hud__vivo", "aria-hidden": "true" }), `trabalhando ${i >= 0 ? i + 1 : "?"}/${etapas.length || 9}`);
      return;
    }
    if (rodadaPrincipal.status === "falhou") { texto.append("hoje deu erro"); return; }
    const c = rodadaPrincipal.contagem || {};
    texto.append(
      `${numero(c.ideias)} ideias `,
      h("span", { class: "hud__sep", "aria-hidden": "true" }, "·"), ` ${numero(c.aprovadas)} `, marca("✓"),
      " ", h("span", { class: "hud__sep", "aria-hidden": "true" }, "·"), ` ${numero(c.descartadas)} `, marca("⚠"),
    );
  }

  function preencherEtapas(ol, etapas, rodando) {
    ol.replaceChildren(...etapas.map((e) => {
      const st = ["feita", "rodando", "pendente"].includes(e.status) ? e.status : "pendente";
      const quando = st === "feita" ? hora(e.em) : st === "rodando" ? "agora" : "a seguir";
      return h("li", { class: "etapa", "data-status": st },
        h("span", { class: "etapa__ponto", "aria-hidden": "true" }),
        h("span", { class: "etapa__nome" }, txt(e.label || e.key)),
        h("span", { class: "etapa__quando mono" }, quando),
      );
    }));
    // A linha cresce até o ponto da etapa atual.
    const feitas = etapas.filter((e) => e.status === "feita").length;
    const n = etapas.length;
    const p = n <= 1 ? 0 : Math.min(1, (rodando ? feitas : Math.max(0, feitas - 1)) / (n - 1));
    requestAnimationFrame(() => ol.style.setProperty("--p", p.toFixed(3)));
  }

  function desenharEtapas(rodada, rodando) {
    const ol = $("#etapas");
    const etapas = lista(rodada?.etapas);
    ol.dataset.estado = rodando ? "rodando" : "";
    $("#etapas-caixa").hidden = !(rodando || lista(rodada?.erros).length);
    preencherEtapas(ol, etapas, rodando);

    $("#etapas-rotulo").textContent = rodando ? "Hoje, ao vivo, passo a passo" : "O trabalho do dia, passo a passo";
    const nota = $("#etapas-nota");
    const partes = [];
    if (rodando) partes.push("A página atualiza a cada 30 segundos.");
    if (rodada?.inicio) partes.push(`Começou às ${hora(rodada.inicio)}${rodada.fim ? `, terminou às ${hora(rodada.fim)}` : ""}.`);
    const erros = lista(rodada?.erros);
    if (erros.length) partes.push(`${erros.length} ${erros.length === 1 ? "erro" : "erros"}: ${erros.map((e) => `${txt(e.etapa)}: ${txt(e.erro)}`).join("; ")}.`);
    nota.textContent = partes.join(" ");
  }

  function desenharLeitura(rodada) {
    $("#leitura").textContent = txt(rodada?.leitura) || "O resumo do dia aparece quando a pesquisa termina.";
    const dores = lista(rodada?.dores);
    const caixa = $("#dores");
    caixa.replaceChildren();
    if (!dores.length) return;
    caixa.append(...listaDores(dores));
  }

  function listaDores(dores) {
    return [
      h("h3", { class: "dores__titulo" }, `${dores.length} ${dores.length === 1 ? "problema" : "problemas"} que alguém pagaria para resolver`),
      h("ol", { class: "dores" }, dores.map((d, i) => h("li", null,
        h("span", { class: "dores__n mono", "aria-hidden": "true" }, String(i + 1).padStart(2, "0")),
        h("span", { class: "dores__dor" }, txt(d.dor)),
        d.por_que_hoje ? h("span", { class: "dores__porque" }, `Por que hoje: ${txt(d.por_que_hoje)}`) : null,
      ))),
    ];
  }

  /* ---------- placar ---------- */

  const STATUS = {
    aprovada: { selo: "Aprovada", classe: "aprovada", motivo: "Por que foi aprovada" },
    descartada: { selo: "De fora", classe: "descartada", motivo: "Por que saiu" },
    em_debate: { selo: "Voltou ao time", classe: "andamento", motivo: "Situação" },
    em_modelagem: { selo: "Na etapa 2", classe: "andamento", motivo: "Situação" },
  };
  const infoStatus = (s) => STATUS[s] || { selo: txt(s) || "Sem status", classe: "andamento", motivo: "Situação" };

  function ultimaRodadaTaturana(ideia) {
    return lista(ideia?.taturana?.rodadas).at(-1) || null;
  }

  function desenharPlacar(rodada, titulo, lead) {
    const ideias = lista(rodada?.ideias);
    const ol = $("#ideias");
    $("#placar-titulo").textContent = titulo;
    $("#placar-lead").textContent = lead;
    const n = { todas: ideias.length, aprovada: 0, descartada: 0 };
    ideias.forEach((i) => { if (i.status in n) n[i.status]++; });
    $$("[data-n]").forEach((s) => { s.textContent = String(n[s.dataset.n] ?? 0); });

    if (!ideias.length) {
      ol.replaceChildren(h("li", { class: "vazio mono" }, rodada?.status === "rodando"
        ? "As ideias aparecem aqui quando a etapa 2 termina."
        : "Nenhuma ideia neste dia."));
      return;
    }
    // Quem passou primeiro, depois quem saiu, depois o que está em andamento.
    const ordem = { aprovada: 0, descartada: 1 };
    const ordenadas = ideias.slice().sort((a, b) => (ordem[a.status] ?? 2) - (ordem[b.status] ?? 2));
    ol.replaceChildren(...ordenadas.map((ideia, idx) => cartao(ideia, idx)));
    aplicarFiltro();
  }

  /* privado: cartão de uma pesquisa direcionada. Abre o dossiê sem mexer no endereço. */
  function cartao(ideia, idx, privado) {
    const st = infoStatus(ideia.status);
    const ult = ultimaRodadaTaturana(ideia);
    const abrir = () => abrirDossie(ideia, privado);
    const idTitulo = `${privado ? "pedido-ideia" : "ideia"}-t-${idx}`;
    const k = ideia.status === "aprovada" ? "✓" : ideia.status === "descartada" ? "⚠" : "?";
    const fatores = lista(ult?.conta).map((l) => { const s = txt(l); const c = s.lastIndexOf(":"); return decimal((c > 0 ? s.slice(c + 1) : s).trim()); }).filter(Boolean);
    const conta = ult && typeof ult.chance === "number"
      ? `${fatores.length ? `${fatores.join(" × ")} = ` : ""}${pct(ult.chance)}${ult.palavra ? ` · ${txt(ult.palavra)}` : ""}`
      : "";
    return h("li", { class: `ideia ideia--${st.classe}`, "data-status": ideia.status },
      h("article", { class: "ideia__cartao painel", "aria-labelledby": idTitulo },
        marca(k, "g"),
        h("div", { class: "ideia__texto" },
          h("p", { class: "ideia__estado mono" }, st.selo),
          h("h3", { id: idTitulo }, h("button", { type: "button", class: "ideia__abrir", onclick: abrir }, txt(ideia.titulo) || "Ideia sem título")),
          ideia.categoria ? h("p", { class: "mono ideia__tipo" }, txt(ideia.categoria)) : null,
          ideia.uma_linha ? h("p", { class: "ideia__linha" }, txt(ideia.uma_linha)) : null,
          conta ? h("p", { class: "conta-linha mono" }, conta) : null,
          ideia.status !== "aprovada" && ideia.motivo ? h("p", { class: "ideia__motivo" }, txt(ideia.motivo)) : null,
        ),
      ),
    );
  }

  function aplicarFiltro() {
    $$(".filtro button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filtro === estado.filtro)));
    $$("#ideias .ideia").forEach((li) => { li.hidden = estado.filtro !== "todas" && li.dataset.status !== estado.filtro; });
    const visiveis = $$("#ideias .ideia:not([hidden])").length;
    let vazio = $("#ideias .vazio-filtro");
    if (!visiveis && $$("#ideias .ideia").length) {
      if (!vazio) $("#ideias").append(h("li", { class: "vazio mono vazio-filtro" }, "Nenhuma ideia aqui neste dia."));
    } else if (vazio) vazio.remove();
  }

  /* ---------- dossiê ---------- */

  const dialogo = () => $("#dossie");

  function campos(pares, classe) {
    const itens = pares.filter(([, v]) => v != null && v !== "");
    if (!itens.length) return null;
    return h("dl", { class: `campos ${classe || ""}` }, itens.map(([k, v]) => h("div", null, h("dt", null, k), h("dd", null, txt(v)))));
  }

  function fontes(lst) {
    const f = lista(lst);
    if (!f.length) return null;
    return h("div", { class: "fontes" }, f.map((x) => link(x.titulo, x.url)));
  }

  function blocoTaturana(rod) {
    const passos = lista(rod.passos);
    const recursos = lista(rod.recursos);
    const conta = lista(rod.conta);
    const lacunas = lista(rod.lacunas);
    const problemas = lista(rod.problemas);
    const travado = lista(rod.travado_por);
    const chance = typeof rod.chance === "number" ? rod.chance : null;
    const palavra = txt(rod.palavra);
    const classeChance = /quase|alta/.test(palavra) ? "alta" : /baixa/.test(palavra) ? "baixa" : "media";

    return h("section", { class: "rodada", "aria-label": `Taturana, análise ${txt(rod.n)}` },
      h("header", { class: "rodada__cabeca" },
        h("h4", null, `Taturana, análise ${txt(rod.n || 1)}`),
        h("span", { class: "mono" }, txt(rod.metodo) || "Taturana"),
      ),
      h("div", { class: "rodada__dentro" },
        rod.saida ? h("div", { class: "rodada__saida" }, h("p", { class: "sub" }, "A correção que o time propôs"), h("p", null, txt(rod.saida))) : null,

        passos.length ? h("div", null,
          h("p", { class: "sub" }, "Os passos"),
          h("ol", { class: "passos" }, passos.map((p) => h("li", { class: "passo" },
            marca(p.marca),
            h("div", { class: "passo__texto" },
              h("p", { class: "passo__titulo" }, h("span", { class: "mono" }, `${txt(p.n)}.`), txt(p.passo)),
              lista(p.recursos).length ? h("p", { class: "passo__recursos mono" }, lista(p.recursos).map(txt).join(" · ")) : null,
              p.nota ? h("p", { class: "passo__nota" }, txt(p.nota)) : null,
            ),
          ))),
        ) : null,

        recursos.length ? h("div", null,
          h("p", { class: "sub" }, "O que a ideia precisa ter"),
          h("ul", { class: "recursos" }, recursos.map((r) => {
            const est = ["tem", "fraco", "falta", "desconhecido"].includes(r.estado) ? r.estado : "desconhecido";
            return h("li", { class: "recurso" },
              h("span", { class: "recurso__nome" }, txt(r.nome)),
              h("span", { class: `estado estado--${est} mono` }, h("span", { class: "estado__q", "aria-hidden": "true" }), ({ tem: "tem", fraco: "fraco", falta: "falta", desconhecido: "não se sabe" })[est]),
              h("span", { class: "recurso__meta mono" },
                txt(r.tipo), r.tipo ? " · " : "",
                h("span", { class: r.importancia === "essencial" ? "essencial" : null }, txt(r.importancia)),
              ),
              r.nota ? h("span", { class: "recurso__nota" }, txt(r.nota)) : null,
            );
          })),
        ) : null,

        h("div", null,
          h("p", { class: "sub" }, "A conta"),
          conta.length || chance != null ? h("div", { class: "conta", role: "group", "aria-label": "Multiplicação dos recursos essenciais" },
            conta.map((linha, i) => {
              const s = txt(linha);
              const corte = s.lastIndexOf(":");
              const nome = corte > 0 ? s.slice(0, corte).trim() : s;
              const val = corte > 0 ? s.slice(corte + 1).trim() : "";
              return h("div", { class: "conta__linha" }, h("span", { "aria-hidden": "true" }, i === 0 ? "" : "×"), h("span", null, nome), h("span", null, decimal(val)));
            }),
            chance != null ? h("div", { class: "conta__linha conta__total" }, h("span", { "aria-hidden": "true" }, "="), h("span", null, "chance"), h("span", null, `${decimal(chance.toFixed(3))} · ${pct(chance)}`)) : null,
          ) : h("p", { class: "mono" }, "Sem conta nesta análise."),
          chance != null ? h("p", { class: `chance chance--${classeChance}`, style: "margin-top:.9rem" },
            "Chance ", h("strong", null, palavra || pct(chance)), " de não faltar nada essencial.") : null,
          travado.length ? h("p", { class: "travado", style: "margin-top:.5rem" }, `Travou em: ${travado.map(txt).join(", ")}`) : null,
        ),

        problemas.length ? h("div", null, h("p", { class: "sub" }, "Problemas"),
          h("ul", { class: "lista-simples" }, problemas.map((p) => h("li", null, txt(p))))) : null,

        lacunas.length ? h("div", null, h("p", { class: "sub" }, "O que falta saber e como descobrir"),
          h("ul", { class: "lista-simples" }, lacunas.map((l) => h("li", null,
            h("span", null, txt(l.lacuna)),
            l.dado_que_fecha ? h("span", { class: "mono" }, `Descobre com: ${txt(l.dado_que_fecha)}`) : null,
          )))) : null,

        h("p", { class: "aviso-metodo" }, txt(rod.aviso) || "Estimativa da IA, sem conferência de uma pessoa. Serve para pensar, não para prever."),
      ),
    );
  }

  function blocoDebate(debate) {
    return h("section", { class: "bloco" },
      h("h3", null, "A ideia voltou ao time"),
      h("p", { class: "secao__lead", style: "margin:0" }, "A Taturana achou um problema e o time discutiu uma correção."),
      h("div", { class: "debate" }, debate.map((d) => {
        const time = ["modelagem", "marketing", "processos"].includes(d.time) ? d.time : "processos";
        return h("div", { class: `fala fala--${time}` }, h("span", { class: "mono" }, `Time de ${txt(d.time)}`), h("p", null, txt(d.fala)));
      })),
    );
  }

  function abrirDossie(ideia, semHistorico) {
    const st = infoStatus(ideia.status);
    const corpo = $("#dossie-corpo");
    $("#dossie-selo").textContent = `Detalhes · ${st.selo}`;
    corpo.replaceChildren(...blocosDossie(ideia, "dossie-titulo"));
    corpo.scrollTop = 0;
    const d = dialogo();
    if (!d.open) {
      if (typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", "");
    }
    d.scrollTop = 0;
    if (!semHistorico && ideia.id) history.replaceState(null, "", `#ideia-${encodeURIComponent(ideia.id)}`);
  }

  /* Os blocos do dossiê de uma ideia. Servem ao diálogo e à versão para imprimir. */
  function blocosDossie(ideia, idTitulo) {
    const st = infoStatus(ideia.status);
    const mod = ideia.modelagem || {};
    const mkt = ideia.marketing || {};
    const rodadas = lista(ideia?.taturana?.rodadas);
    const debate = lista(ideia.debate);
    const canais = { redes: "redes sociais", midia: "TV, rádio e jornal", presencial: "rua" };

    const blocos = [];
    const kMarca = ideia.status === "aprovada" ? "✓" : ideia.status === "descartada" ? "⚠" : "?";
    blocos.push(h("header", { class: "dossie__cabeca" },
      h("div", { class: "dossie__titulo-linha" }, marca(kMarca, "g"), h("h2", { id: idTitulo || null }, txt(ideia.titulo))),
      ideia.categoria ? h("p", { class: "mono ideia__tipo" }, `Tipo: ${txt(ideia.categoria)}`) : null,
      ideia.uma_linha ? h("p", { class: "dossie__uma" }, txt(ideia.uma_linha)) : null,
      ideia.cliente ? h("p", { class: "mono" }, `Para: ${txt(ideia.cliente)}`) : null,
      ideia.motivo ? h("div", { class: `dossie__motivo dossie__motivo--${st.classe}` }, h("p", { class: "mono rotulo" }, st.motivo), h("p", null, txt(ideia.motivo))) : null,
    ));

    const origem = lista(ideia.origem);
    if (ideia.dor || origem.length) {
      blocos.push(h("section", { class: "bloco" },
        h("h3", null, "O problema e de onde veio"),
        ideia.dor ? h("p", { style: "font-size:1.15rem" }, txt(ideia.dor)) : null,
        origem.length ? h("ul", { class: "origem" }, origem.map((o) => h("li", null,
          h("span", { class: "mono" }, `Pesquisa: ${txt(o.agente)}`),
          h("span", null, txt(o.titulo)),
          fontes(o.fontes),
        ))) : null,
      ));
    }

    const cMod = campos([["Dinheiro", mod.financas], ["Processo", mod.processos], ["Teste", mod.teste], ["Lucro", mod.lucro], ["Investimento inicial", mod.investimento_inicial]]);
    if (cMod) blocos.push(h("section", { class: "bloco" }, h("h3", null, "2. Modelagem de negócio"), cMod));

    const cMkt = campos([
      ["Redes sociais", mkt.redes], ["TV, rádio e jornal", mkt.midia], ["Rua", mkt.presencial], ["Resumo", mkt.head],
      ["Começa por", mkt.canal_inicial ? (canais[mkt.canal_inicial] || txt(mkt.canal_inicial)) : null],
      ["Cabe em 1 frase?", typeof mkt.comunicavel === "boolean" ? (mkt.comunicavel ? "Sim" : "Não") : null],
    ]);
    if (cMkt) blocos.push(h("section", { class: "bloco" }, h("h3", null, "3. Marketing"), cMkt));

    if (rodadas.length || debate.length) {
      const sec = h("section", { class: "bloco" }, h("h3", null, "4. Aprovação Taturana"));
      rodadas.forEach((rod, i) => {
        sec.append(blocoTaturana(rod));
        if (i === 0 && debate.length) sec.append(blocoDebate(debate));
      });
      if (!rodadas.length && debate.length) sec.append(blocoDebate(debate));
      if (debate.length && rodadas.length === 1 && ideia.status === "descartada") {
        sec.append(h("p", { class: "mono nota-terra" }, "O time não achou correção. A ideia saiu."));
      }
      blocos.push(sec);
    }
    return blocos;
  }

  function fecharDossie() {
    const d = dialogo();
    if (d.open) { if (typeof d.close === "function") d.close(); else d.removeAttribute("open"); }
  }

  /* ---------- pesquisa ---------- */

  function desenharPesquisa(rodada) {
    const caixa = $("#agentes");
    const agentes = lista(rodada?.pesquisa);
    if (!agentes.length) {
      caixa.replaceChildren(h("p", { class: "vazio mono" }, rodada?.status === "rodando" ? "Os temas aparecem quando a pesquisa termina." : "Este dia não guardou os temas."));
      return;
    }
    caixa.replaceChildren(...agentes.map((a, i) => {
      const pautas = lista(a.pautas);
      return h("details", { class: "agente", open: i === 0 },
        h("summary", null, h("span", { class: "agente__nome" }, txt(a.agente)), h("span", { class: "mono" }, `${pautas.length} ${pautas.length === 1 ? "tema" : "temas"}`)),
        h("div", { class: "pautas" }, pautas.map((p) => h("article", { class: "pauta" },
          h("h4", null, txt(p.titulo)),
          p.resumo ? h("p", null, txt(p.resumo)) : null,
          h("dl", null,
            p.sinal ? h("div", null, h("dt", null, "o que mudou"), h("dd", null, txt(p.sinal))) : null,
            p.dor ? h("div", null, h("dt", null, "problema"), h("dd", null, txt(p.dor))) : null,
            p.quem_paga ? h("div", null, h("dt", null, "quem paga"), h("dd", null, txt(p.quem_paga))) : null,
          ),
          fontes(p.fontes),
        ))),
      );
    }));
  }

  /* ---------- arquivo ---------- */

  async function desenharArquivo() {
    const ol = $("#edicoes");
    let rodadas;
    try { rodadas = lista(await carregarRodadas()); }
    catch { ol.replaceChildren(h("li", { class: "vazio mono" }, "Os dias anteriores não carregaram. Tente de novo em alguns minutos.")); return; }
    if (!rodadas.length) { ol.replaceChildren(h("li", { class: "vazio mono" }, "O primeiro dia aparece aqui.")); return; }
    const estados = { pronta: "pronto", rodando: "em andamento", falhou: "deu erro" };
    ol.replaceChildren(...rodadas.map((r) => {
      const c = r.contagem || {};
      const ideias = +c.ideias || 0, ap = +c.aprovadas || 0;
      const barra = h("span", { class: "edicao__barra", "aria-hidden": "true" }, h("span"));
      barra.firstChild.style.width = `${ideias ? Math.round((ap / ideias) * 100) : 0}%`;
      return h("li", { class: "edicao", "data-status": txt(r.status), "data-id": txt(r.id) },
        h("button", { type: "button", class: "painel", onclick: () => abrirEdicao(r.id) },
          h("span", { class: "edicao__dia" }, diaPorExtenso(r.data_dia || r.id)),
          h("span", { class: "edicao__estado mono" }, estados[r.status] || txt(r.status)),
          h("span", { class: "edicao__conta mono" }, ideias ? `${numero(ap)} de ${numero(ideias)} aprovadas · ${numero(c.sinais)} notícias` : `${numero(c.sinais)} notícias`),
          barra,
        ),
      );
    }));
    marcarEdicaoAberta();
  }

  function marcarEdicaoAberta() {
    const id = estado.aberta?.id || principal()?.id;
    $$("#edicoes .edicao").forEach((li) => li.setAttribute("aria-current", String(li.dataset.id === id)));
  }

  async function abrirEdicao(id) {
    const hojeId = principal()?.id;
    if (id === hojeId || id === estado.hoje?.pronta?.id && !estado.hoje?.rodando) { voltarParaHoje(); return; }
    let r;
    try { r = await carregarRodada(id); }
    catch {
      const li = $(`#edicoes .edicao[data-id="${CSS.escape(String(id))}"] .edicao__conta`);
      if (li) li.textContent = "Este dia não abriu. Tente de novo em alguns minutos.";
      return;
    }
    estado.aberta = r;
    desenharTudo(false);
    $("#hoje").scrollIntoView({ behavior: menosMovimento.matches ? "auto" : "smooth" });
  }

  function voltarParaHoje() {
    estado.aberta = null;
    desenharTudo(false);
    $("#hoje").scrollIntoView({ behavior: menosMovimento.matches ? "auto" : "smooth" });
  }

  /* ---------- composição ---------- */

  const principal = () => estado.hoje?.rodando || estado.hoje?.pronta || null;

  function desenharTudo(comAnimacao) {
    const { pronta, rodando } = estado.hoje || {};
    const aberta = estado.aberta;
    const atual = aberta || rodando || pronta;
    const doPlacar = aberta || pronta || rodando;

    desenharTopo(rodando || pronta, rodando);
    // Os números da abertura são da edição publicada de hoje; a rodada em andamento aparece no HUD.
    const deHoje = pronta || rodando;
    contar(deHoje?.contagem, comAnimacao ? 1600 : 900);
    $("#placar-dia-rotulo").textContent = deHoje ? `Hoje, ${diaCurto(deHoje.data || deHoje.id)}${deHoje.fim ? ` · ${hora(deHoje.fim)}` : ""}` : "Hoje";

    // Aviso quando o leitor está no arquivo.
    const aviso = $("#aviso-arquivo");
    if (aberta) {
      aviso.hidden = false;
      $("#aviso-arquivo-texto").textContent = `Você está vendo o dia ${diaPorExtenso(aberta.data || aberta.id)}.`;
    } else aviso.hidden = true;

    $("#hoje-titulo").textContent = aberta ? `1. O que a pesquisa achou em ${diaPorExtenso(aberta.data || aberta.id, false)}` : "1. O que a pesquisa achou hoje";
    desenharLeitura(aberta || (pronta?.leitura ? pronta : atual));
    desenharEtapas(atual, !aberta && !!rodando);

    const diaPlacar = doPlacar ? diaPorExtenso(doPlacar.data || doPlacar.id, false) : "";
    let titulo = "Resultado do dia";
    let lead = "Depois da etapa 4: as ideias aprovadas e as que ficaram de fora, com o motivo. Toque numa para ver os detalhes.";
    if (aberta) titulo = `Resultado de ${diaPlacar}`;
    else if (rodando && pronta) {
      titulo = "Resultado do último dia";
      lead = `A Peneira ainda trabalha nas ideias de hoje. Aqui está o resultado de ${diaPlacar}. Toque numa ideia para ver os detalhes.`;
    } else if (rodando && !pronta) lead = "A Peneira ainda trabalha nas ideias de hoje. Elas aparecem aqui ao fim de cada etapa.";
    desenharPlacar(doPlacar, titulo, lead);

    const nPautas = lista(atual?.pesquisa).reduce((n, a) => n + lista(a.pautas).length, 0);
    $("#pesquisa-titulo").textContent = nPautas ? `Ver os ${numero(nPautas)} temas e as fontes` : "Ver os temas e as fontes";
    desenharPesquisa(atual);

    // Quem executa as ideias e o exemplo da conta, quando a rodada traz.
    const perfil = txt(doPlacar?.perfil).trim();
    $("#perfil").hidden = !perfil;
    const semRotulo = perfil.replace(/^quem executa:\s*/i, "");
    $("#perfil-texto").textContent = semRotulo.charAt(0).toUpperCase() + semRotulo.slice(1);
    const exemplo = lista(doPlacar?.ideias).find((i) => i.status === "aprovada" && lista(ultimaRodadaTaturana(i)?.conta).length);
    $("#ciclo-exemplo").hidden = !exemplo;
    if (exemplo) {
      const ult = ultimaRodadaTaturana(exemplo);
      const fatores = lista(ult.conta).map((l) => { const s = txt(l); const c = s.lastIndexOf(":"); return decimal((c > 0 ? s.slice(c + 1) : s).trim()); });
      $("#ciclo-exemplo-nome").textContent = `Exemplo de hoje: ${txt(exemplo.titulo)}`;
      $("#ciclo-exemplo-conta").textContent = `${fatores.join(" × ")}${typeof ult.chance === "number" ? ` = ${pct(ult.chance)}` : ""}${ult.palavra ? ` · chance ${txt(ult.palavra)}` : ""}`;
    }

    const motor = txt(atual?.motor);
    $("#motor").textContent = motor ? `Motor: ${motor}` : "Motor: não informado";
    const custo = atual?.custo;
    const usd = custo && Number.isFinite(+custo.usd) ? +custo.usd : null;
    $("#custo").hidden = usd == null;
    if (usd != null) {
      const tok = (+custo.tokens_entrada || 0) + (+custo.tokens_saida || 0);
      $("#custo").textContent = `Custo deste dia: US$ ${usd.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${tok ? ` · ${numero(tok)} tokens` : ""}`;
    }
    marcarEdicaoAberta();

    // O mundo conta sempre a rodada de hoje (a fechada, ou a que roda se ainda não há fechada).
    const doMundo = pronta || rodando;
    const chave = `${doMundo?.id}|${doMundo?.status}|${lista(doMundo?.ideias).length}|${lista(doMundo?.dores).length}`;
    if (chave !== estado.mundoChave) {
      estado.mundoChave = chave;
      window.PeneiraMundo?.definir(doMundo, (ideia) => abrirDossie(ideia));
    }
  }

  function erroGeral() {
    $("#hud-placar").textContent = "não carregou";
    $("#leitura").textContent = "O resumo do dia não carregou. Tente de novo em alguns minutos.";
    $("#ideias").replaceChildren(h("li", { class: "vazio mono" }, "As ideias não carregaram. Recarregue a página em alguns minutos."));
    $("#agentes").replaceChildren();
    window.PeneiraMundo?.definir(null, null);
  }

  /* ---------- ao vivo ---------- */

  function agendar() {
    clearTimeout(estado.timer);
    if (!estado.hoje?.rodando) return;
    const intervalo = devRodando ? 6000 : 30000;
    estado.timer = setTimeout(atualizar, intervalo);
  }
  async function atualizar() {
    if (document.hidden) { agendar(); return; }
    try {
      const antesPronta = estado.hoje?.pronta?.id;
      const antesRodando = !!estado.hoje?.rodando;
      estado.hoje = await carregarHoje();
      if (estado.hoje?.direcionada) estado.direcionada = estado.hoje.direcionada;
      const mudouPlacar = antesPronta !== estado.hoje?.pronta?.id || antesRodando !== !!estado.hoje?.rodando;
      if (mudouPlacar || !dialogo().open) desenharTudo(null);
      else {
        // Com o dossiê aberto, só o que está acima dele muda.
        const r = estado.hoje.rodando || estado.hoje.pronta;
        desenharTopo(r, estado.hoje.rodando);
        contar((estado.hoje.pronta || r)?.contagem, 900);
        if (!estado.aberta) desenharEtapas(r, !!estado.hoje.rodando);
      }
      if (mudouPlacar) desenharArquivo();
    } catch { /* mantém o que está na tela e tenta de novo */ }
    agendar();
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && estado.hoje?.rodando) atualizar(); });


  /* ---------- pesquisa direcionada ----------
     A pessoa escreve um foco, paga um Pix e o time trabalha só nele. O resultado é privado:
     o token do pedido só vai na URL da API e no localStorage. */

  const CHAVE_PEDIDO = "peneira_pedido";
  const CHAVE_PIX = "peneira_pix";
  const ID_OK = /^[a-f0-9]{16}$/;
  const TOKEN_OK = /^[a-f0-9]{32}$/;
  const LIMITE = 140;
  const pedido = { salvo: null, ultimo: null, pix: null, timer: null, enviando: false };
  const dialogoPedido = () => $("#pedido");

  const reais = (v) => (Number.isFinite(+v) ? (+v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "");

  function lerArmazem(chave) {
    try { return JSON.parse(localStorage.getItem(chave) || "null"); } catch { return null; }
  }
  function gravarArmazem(chave, valor) {
    try { if (valor == null) localStorage.removeItem(chave); else localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* modo privado */ }
  }
  function pedidoValido(p) {
    return p && ID_OK.test(String(p.id)) && TOKEN_OK.test(String(p.token)) ? { id: p.id, token: p.token, visto: !!p.visto } : null;
  }
  function salvarPedido(p) {
    pedido.salvo = p ? { id: p.id, token: p.token, visto: !!p.visto } : null;
    gravarArmazem(CHAVE_PEDIDO, pedido.salvo);
    desenharHudPedido();
  }
  function esquecerPedido() {
    clearTimeout(pedido.timer);
    salvarPedido(null);
    gravarArmazem(CHAVE_PIX, null);
    pedido.ultimo = null;
    pedido.pix = null;
  }

  function desenharHudPedido() {
    const b = $("#hud-minha");
    b.hidden = !pedido.salvo;
    const u = pedido.ultimo;
    let st = "";
    if (u?.status === "aguardando") st = "aguardando";
    else if (u?.rodada?.status === "pronta") st = "pronta";
    else if (u && ["pago", "cortesia"].includes(u.status)) st = "rodando";
    b.dataset.estado = st;
    b.setAttribute("aria-label", st === "pronta" ? "Minha pesquisa, pronta" : "Minha pesquisa");
  }

  /* --- dados: API de verdade ou a simulação de ?dev --- */

  const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const DEV_SIM = "peneira_dev_sim";
  const devRitmo = { espera: 8000, passo: 2500 };

  async function criarPedido(foco, email, metodo) {
    if (modoDev) {
      const fx = await pegarJSON("dev/direcionada.json");
      const id = hex(8), token = hex(16);
      try { sessionStorage.setItem(DEV_SIM, JSON.stringify({ id, foco, criado: Date.now() })); } catch { /* sem sessão */ }
      return { id, token, valor: fx.valor, foco, pix: { ...fx.pix, expira: new Date(Date.now() + 30 * 60000).toISOString() } };
    }
    let r;
    try {
      r = await fetch("/api/direcionada", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ foco, email, metodo }),
      });
    } catch { return { erro: "Sem conexão agora. Tente de novo em alguns segundos." }; }
    const corpo = await r.json().catch(() => null);
    if (!corpo) return { erro: "O pedido não foi criado. Tente de novo em alguns minutos." };
    if (!r.ok && !corpo.erro) return { erro: "O pedido não foi criado. Tente de novo em alguns minutos." };
    return corpo;
  }

  /* Devolve a situação, { naoAchou: true } ou lança erro de rede. */
  async function consultarPedido(p) {
    if (modoDev) return simularPedido(p.id);
    const r = await fetch(`/api/direcionada/${encodeURIComponent(p.id)}?t=${encodeURIComponent(p.token)}`, { headers: { accept: "application/json" }, cache: "no-store", credentials: "same-origin" });
    if (r.status === 404) return { naoAchou: true };
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  }

  /* ?dev: aguardando por 8 s, depois uma etapa a cada 2,5 s, depois pronta com a edição da fixture.
     Pedido que a sessão não conhece (link direto) já vem pronto. ?dev=expirado expira o Pix. */
  async function simularPedido(id) {
    const fx = await pegarJSON("dev/direcionada.json");
    let sim = null;
    try { sim = JSON.parse(sessionStorage.getItem(DEV_SIM) || "null"); } catch { /* nada */ }
    const conhecido = sim?.id === id;
    const foco = conhecido ? sim.foco : fx.foco;
    const passou = conhecido ? Date.now() - sim.criado : Infinity;
    const base = { id, foco, valor: fx.valor, rodada: null };
    if (passou < devRitmo.espera) return { ...base, status: "aguardando" };
    if (params.get("dev") === "expirado") return { ...base, status: "expirado" };
    const final = { ...(await pegarJSON("dev/hoje.json")).pronta, id: `d-${id}`, foco, tipo: "direcionada" };
    const passo = Math.floor((passou - devRitmo.espera) / devRitmo.passo) - 1;
    if (passo < 0) return { ...base, status: "pago" };
    if (passo >= final.etapas.length) return { ...base, status: "pago", rodada: final };
    const r = JSON.parse(JSON.stringify(final));
    r.status = "rodando"; r.fim = null; r.etapa = r.etapas[passo].key;
    r.etapas.forEach((e, i) => { e.status = i < passo ? "feita" : i === passo ? "rodando" : "pendente"; if (i >= passo) e.em = null; });
    r.ideias = []; r.dores = passo > 2 ? r.dores : []; r.leitura = passo > 2 ? r.leitura : "";
    return { ...base, status: "pago", rodada: r };
  }

  /* --- vistas --- */

  function mostrarForm(focoInicial) {
    $("#pedido-form").hidden = false;
    $("#pedido-estado").hidden = true;
    $("#pedido-selo").textContent = "Pesquisa direcionada";
    $("#pedido-ver-salvo").hidden = !pedido.salvo;
    if (focoInicial != null) $("#pedido-foco").value = String(focoInicial).slice(0, LIMITE);
    contarFoco();
    $("#pedido-erro").hidden = true;
    desenharPreco();
  }

  function mostrarEstado() {
    $("#pedido-form").hidden = true;
    $("#pedido-estado").hidden = false;
    desenharPedido();
  }

  function abrirPedido(opcoes = {}) {
    const d = dialogoPedido();
    if (pedido.salvo && !opcoes.novo) {
      mostrarEstado();
      if (!pedido.ultimo) consultar();
    } else mostrarForm();
    if (!d.open) { if (typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", ""); }
    d.scrollTop = 0;
    if (!$("#pedido-form").hidden && !opcoes.semFoco && matchMedia("(min-width: 900px)").matches) $("#pedido-foco").focus();
  }
  function fecharPedido() {
    const d = dialogoPedido();
    if (d.open) { if (typeof d.close === "function") d.close(); else d.removeAttribute("open"); }
  }

  function contarFoco() {
    const n = $("#pedido-foco").value.length;
    const c = $("#pedido-conta");
    c.textContent = `${n}/${LIMITE}`;
    c.classList.toggle("perto", n >= LIMITE - 10);
  }

  function desenharPreco() {
    const dir = estado.direcionada;
    const preco = dir && Number.isFinite(+dir.preco) ? reais(dir.preco) : "";
    $("#pedido-valor").textContent = preco ? `${preco} por pesquisa` : "O valor aparece no Pix.";
    $$("[data-preco]").forEach((el) => { el.textContent = preco || "o valor"; });
  }

  function erroForm(msg) {
    const e = $("#pedido-erro");
    e.textContent = msg;
    e.hidden = !msg;
  }

  async function enviarPedido(ev, metodo = "pix") {
    ev.preventDefault();
    if (pedido.enviando) return;
    const foco = $("#pedido-foco").value.replace(/\s+/g, " ").trim().slice(0, LIMITE);
    const email = $("#pedido-email").value.trim();
    if (foco.length < 8) { erroForm("Escreva o nicho ou a ideia com pelo menos 8 caracteres."); $("#pedido-foco").focus(); return; }
    if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email)) { erroForm("Informe um e-mail válido para receber o resultado."); $("#pedido-email").focus(); return; }
    if (estado.direcionada && estado.direcionada.ligada === false) { erroForm("O pagamento está sendo ligado. Volte em breve."); return; }
    erroForm("");
    pedido.enviando = true;
    const botao = $("#pedido-enviar");
    botao.disabled = true;
    botao.textContent = metodo === "cartao" ? "Abrindo o pagamento" : "Criando o Pix";
    let r;
    try { r = await criarPedido(foco, email, metodo); }
    catch { r = { erro: "O pedido não foi criado. Tente de novo em alguns minutos." }; }
    pedido.enviando = false;
    botao.disabled = false;
    botao.textContent = "Peneirar com Pix";
    if (!r || r.erro || !pedidoValido(r)) { erroForm(txt(r?.erro) || "O pedido não foi criado. Tente de novo em alguns minutos."); return; }

    clearTimeout(pedido.timer);
    salvarPedido({ id: r.id, token: r.token });
    // Cartão: o pagamento acontece no checkout do Mercado Pago, que volta para cá com o pedido no link.
    if (metodo === "cartao") {
      let destino = null;
      try { const u = new URL(String(r.cartao)); if (u.protocol === "https:" && /(^|\.)mercadopago\.com(\.br)?$/.test(u.hostname)) destino = u.toString(); } catch { /* link inválido */ }
      if (!destino) { erroForm("O pagamento com cartão não abriu. Tente o Pix."); return; }
      window.location.assign(destino);
      return;
    }
    pedido.pix = { id: r.id, valor: r.valor, foco: txt(r.foco), pix: r.pix || null };
    gravarArmazem(CHAVE_PIX, pedido.pix);
    pedido.ultimo = { id: r.id, foco: r.foco, status: "aguardando", valor: r.valor, rodada: null };
    $("#pedido-foco").value = "";
    mostrarEstado();
    dialogoPedido().scrollTop = 0;
    agendarPedido();
  }

  async function consultar() {
    clearTimeout(pedido.timer);
    const p = pedido.salvo;
    if (!p) return;
    let sit;
    try { sit = await consultarPedido(p); }
    catch { agendarPedido(true); return; } // rede: tenta de novo
    if (pedido.salvo?.id !== p.id) return;
    if (sit?.naoAchou) {
      esquecerPedido();
      pedido.ultimo = { naoAchou: true };
      if (dialogoPedido().open && $("#pedido-form").hidden) desenharPedido();
      return;
    }
    const antes = pedido.ultimo;
    pedido.ultimo = sit;
    desenharHudPedido();
    const mudou = !antes || antes.status !== sit.status || antes.rodada?.status !== sit.rodada?.status
      || JSON.stringify(lista(antes.rodada?.etapas).map((e) => e.status)) !== JSON.stringify(lista(sit.rodada?.etapas).map((e) => e.status));
    if (dialogoPedido().open && $("#pedido-form").hidden && mudou) desenharPedido();
    agendarPedido();
  }

  function agendarPedido(deNovo) {
    clearTimeout(pedido.timer);
    const u = pedido.ultimo;
    if (!pedido.salvo) return;
    let ms = null;
    if (deNovo || !u) ms = 10000;
    else if (u.status === "aguardando") ms = 5000;
    else if (["pago", "cortesia"].includes(u.status) && !["pronta", "falhou"].includes(u.rodada?.status)) ms = 20000;
    if (ms == null) return;
    if (modoDev) ms = Math.min(ms, 2000);
    pedido.timer = setTimeout(() => { if (document.hidden) agendarPedido(true); else consultar(); }, ms);
  }

  function cabecaFoco(foco, rotulo) {
    return h("div", { class: "pedido__foco" },
      h("p", { class: "mono" }, rotulo || "Seu foco"),
      h("p", { class: "pedido__foco-texto" }, txt(foco)),
    );
  }

  function desenharPedido() {
    const caixa = $("#pedido-estado");
    const u = pedido.ultimo;
    const sel = $("#pedido-selo");
    const filhos = [];

    if (!u) {
      sel.textContent = "Pesquisa direcionada";
      filhos.push(h("p", { class: "pedido__status mono" }, h("span", { class: "pedido__vivo", "aria-hidden": "true" }), "Abrindo o seu pedido"));
    } else if (u.naoAchou) {
      sel.textContent = "Pesquisa direcionada";
      filhos.push(
        h("h2", null, "Não achei esse pedido"),
        h("p", null, "Confira o link do e-mail. Se o link está certo, escreva para a gente."),
        h("button", { type: "button", class: "botao botao--ipe", onclick: () => mostrarForm() }, "Peneirar uma ideia"),
      );
    } else if (u.status === "aguardando") {
      filhos.push(...vistaPix(u));
    } else if (u.status === "expirado") {
      sel.textContent = "Pix expirado";
      marcarVisto();
      filhos.push(
        cabecaFoco(u.foco),
        h("h2", null, "O Pix expirou"),
        h("p", null, "O pagamento não chegou a tempo, então nada foi cobrado. Você pode tentar de novo com a mesma ideia."),
        h("button", { type: "button", class: "botao botao--ipe", onclick: () => { const f = u.foco; esquecerPedido(); mostrarForm(f); } }, "Tentar de novo"),
      );
    } else if (u.rodada?.status === "pronta") {
      filhos.push(...vistaResultado(u));
    } else if (u.rodada?.status === "falhou") {
      sel.textContent = "Pesquisa parada";
      const erros = lista(u.rodada.erros);
      filhos.push(
        cabecaFoco(u.foco),
        h("h2", null, "A pesquisa parou"),
        h("p", null, "O time encontrou um erro antes de terminar. Guarde o link do e-mail: ele abre este pedido."),
        erros.length ? h("ul", { class: "lista-simples" }, erros.map((e) => h("li", null, `${txt(e.etapa)}: ${txt(e.erro)}`))) : null,
      );
    } else {
      filhos.push(...vistaAndamento(u));
    }
    caixa.replaceChildren(...filhos.filter(Boolean));
  }

  function marcarVisto() {
    if (pedido.salvo && !pedido.salvo.visto) salvarPedido({ ...pedido.salvo, visto: true });
  }

  function vistaPix(u) {
    $("#pedido-selo").textContent = "Pagamento por Pix";
    const guardado = pedido.pix?.id === u.id ? pedido.pix : null;
    const pix = guardado?.pix || null;
    const qr = pix && /^[A-Za-z0-9+/=]+$/.test(String(pix.qr_base64 || "")) ? String(pix.qr_base64) : "";
    const codigo = txt(pix?.copia_cola);
    const valor = reais(u.valor ?? guardado?.valor);
    const outra = h("button", { type: "button", class: "pedido__link", onclick: () => mostrarForm(u.foco) }, "Escrever outra ideia");
    const status = h("p", { class: "pedido__status mono", role: "status" }, h("span", { class: "pedido__vivo", "aria-hidden": "true" }), "Esperando o pagamento");

    if (!pix) {
      return [
        cabecaFoco(u.foco),
        h("h2", null, "Pague o Pix"),
        status,
        h("p", null, "Se você já pagou, esta tela atualiza sozinha. O resultado também chega no seu e-mail."),
        outra,
      ];
    }
    const campo = h("textarea", { class: "pix__codigo mono", readonly: true, rows: 3, id: "pix-codigo", "aria-label": "Código Pix copia e cola" });
    campo.value = codigo;
    const copiar = h("button", { type: "button", class: "botao botao--creme botao--pequeno" }, "Copiar código");
    copiar.addEventListener("click", async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(codigo); ok = true; }
      catch { campo.select(); try { ok = document.execCommand("copy"); } catch { ok = false; } }
      copiar.textContent = ok ? "Copiado" : "Selecione e copie";
      setTimeout(() => { copiar.textContent = "Copiar código"; }, 2400);
    });
    const expira = hora(pix.expira);
    return [
      cabecaFoco(u.foco),
      h("div", { class: "pix" },
        h("div", { class: "pix__topo" },
          h("h2", null, "Pague o Pix"),
          h("p", { class: "pix__valor mono" }, valor),
        ),
        status,
        qr ? h("div", { class: "pix__qr" }, h("img", { src: `data:image/png;base64,${qr}`, alt: "QR code do Pix", width: "220", height: "220" })) : null,
        h("p", { class: "pix__passo" }, "Abra o app do banco, escolha Pix e leia o QR code. Ou copie o código abaixo."),
        codigo ? h("div", { class: "pix__copia" },
          h("label", { class: "mono", for: "pix-codigo" }, "Pix copia e cola"),
          campo,
          copiar,
        ) : null,
        expira ? h("p", { class: "pix__expira mono" }, `O Pix vale até ${expira}.`) : null,
        h("p", { class: "painel__nota" }, "Depois que você paga, esta tela muda sozinha. Pode fechar: o resultado também chega no seu e-mail."),
      ),
      outra,
    ];
  }

  function vistaAndamento(u) {
    const cortesia = u.status === "cortesia";
    $("#pedido-selo").textContent = "Peneirando";
    const etapas = lista(u.rodada?.etapas);
    const feitas = etapas.filter((e) => e.status === "feita").length;
    const ol = h("ol", { class: "etapas", "data-estado": "rodando" });
    if (etapas.length) preencherEtapas(ol, etapas, true);
    return [
      cabecaFoco(u.foco),
      h("h2", null, cortesia ? "Pesquisa liberada." : "Pagamento confirmado."),
      h("p", null, "O time já está peneirando a sua ideia. Leva cerca de 30 minutos. Você também recebe o resultado por e-mail."),
      h("div", { class: "painel" },
        h("p", { class: "painel__faixa painel__faixa--mata mono" }, h("span", null, "O trabalho, passo a passo"), etapas.length ? h("span", null, `${feitas}/${etapas.length}`) : null),
        h("div", { class: "painel__corpo" },
          etapas.length ? ol : h("p", { class: "pedido__status mono" }, h("span", { class: "pedido__vivo", "aria-hidden": "true" }), "O time está começando"),
          h("p", { class: "mono etapas__nota" }, `Esta tela atualiza a cada 20 segundos.${u.rodada?.inicio ? ` Começou às ${hora(u.rodada.inicio)}.` : ""} Pode fechar e voltar depois.`),
        ),
      ),
    ];
  }

  function ordenarIdeias(ideias) {
    const ordem = { aprovada: 0, descartada: 1 };
    return lista(ideias).slice().sort((a, b) => (ordem[a.status] ?? 2) - (ordem[b.status] ?? 2));
  }

  function vistaResultado(u) {
    const r = u.rodada;
    $("#pedido-selo").textContent = "Resultado";
    marcarVisto();
    const c = r.contagem || {};
    const ideias = ordenarIdeias(r.ideias);
    const quando = r.fim ? `Pronta em ${diaPorExtenso(r.fim.slice(0, 10), false)}, ${hora(r.fim)}` : "Pronta";
    const dores = lista(r.dores);
    return [
      h("header", { class: "pedido__cabeca" },
        cabecaFoco(r.foco || u.foco, "Sua pesquisa"),
        h("p", { class: "pedido__meta mono" }, `${quando} · ${numero(c.ideias ?? ideias.length)} ideias · ${numero(c.aprovadas)} aprovadas · ${numero(c.descartadas)} de fora`),
        h("div", { class: "pedido__acoes" },
          h("button", { type: "button", class: "botao botao--ipe", onclick: () => imprimir(r, u) }, "Baixar PDF"),
          h("button", { type: "button", class: "botao botao--creme", onclick: fecharPedido }, "Ver a página do dia"),
        ),
      ),
      r.leitura ? h("section", { class: "bloco" }, h("h3", null, "1. O que a pesquisa achou"), h("p", { class: "pedido__leitura" }, txt(r.leitura))) : null,
      dores.length ? h("section", { class: "bloco pedido__dores" }, ...listaDores(dores)) : null,
      h("section", { class: "bloco" },
        h("h3", null, "As ideias, depois da etapa 4"),
        h("p", { class: "painel__nota", style: "margin:0" }, "Toque numa ideia para ver modelagem, marketing e a conta da Taturana."),
        ideias.length
          ? h("ol", { class: "ideias pedido__ideias" }, ideias.map((ideia, i) => cartao(ideia, i, true)))
          : h("p", { class: "vazio mono" }, "Nenhuma ideia saiu desta pesquisa."),
      ),
      h("button", { type: "button", class: "pedido__link", onclick: () => mostrarForm() }, "Peneirar outra ideia"),
    ];
  }

  /* --- PDF: uma versão para imprimir, com todas as ideias abertas --- */

  function imprimir(r, u) {
    const box = $("#impressao");
    const c = r.contagem || {};
    const ideias = ordenarIdeias(r.ideias);
    const dores = lista(r.dores);
    box.replaceChildren(
      h("header", { class: "impressao__capa" },
        h("div", { class: "impressao__arte" },
          h("img", { src: "/media/game/og-arte.webp", alt: "" }),
          h("div", { class: "impressao__selo" }, h("strong", null, "Peneira"), h("span", { class: "mono" }, "Pesquisa direcionada"))),
        h("p", { class: "mono impressao__marca" }, "O nicho ou a ideia"),
        h("h1", null, txt(r.foco || u.foco)),
        h("p", { class: "mono" }, `${r.fim ? `Pronta em ${diaPorExtenso(r.fim.slice(0, 10))}, ${hora(r.fim)}` : ""} · ${numero(c.ideias ?? ideias.length)} ideias · ${numero(c.aprovadas)} aprovadas · ${numero(c.descartadas)} de fora`),
        r.leitura ? h("section", { class: "bloco" }, h("h3", null, "1. O que a pesquisa achou"), h("p", null, txt(r.leitura))) : null,
        dores.length ? h("section", { class: "bloco" }, ...listaDores(dores)) : null,
        ideias.length ? h("section", { class: "bloco" }, h("h3", null, "As ideias"),
          h("ol", { class: "impressao__indice" }, ideias.map((i) => h("li", null, marca(i.status === "aprovada" ? "✓" : i.status === "descartada" ? "⚠" : "?"), h("span", null, txt(i.titulo)), h("span", { class: "mono" }, infoStatus(i.status).selo))))) : null,
      ),
      ...ideias.map((ideia) => {
        const ok = ideia.status === "aprovada";
        return h("article", { class: `impressao__ideia dossie__corpo ${ok ? "is-aprovada" : "is-fora"}` },
          h("div", { class: "impressao__faixa" },
            h("span", { class: "mono" }, ok ? "Aprovada pela Taturana" : "Ficou de fora"),
            h("img", { src: ok ? "/media/game/taturana-carimba.webp" : "/media/game/taturana-inspeciona.webp", alt: "" })),
          ...blocosDossie(ideia, null));
      }),
      h("footer", { class: "impressao__rodape mono" }, `Motor: ${txt(r.motor) || "não informado"}. Aprovação pelo método Taturana, de Felipe Fontes. Estimativa da IA, sem conferência de uma pessoa.`),
    );
    document.documentElement.classList.add("imprimindo");
    const limpar = () => { document.documentElement.classList.remove("imprimindo"); window.removeEventListener("afterprint", limpar); };
    window.addEventListener("afterprint", limpar);
    window.print();
  }

  function iniciarPedido() {
    $$("[data-abre-pedido]").forEach((b) => b.addEventListener("click", () => abrirPedido()));
    $("#hud-minha").addEventListener("click", () => abrirPedido());
    $("#pedido-fechar").addEventListener("click", fecharPedido);
    dialogoPedido().addEventListener("click", (e) => { if (e.target === dialogoPedido()) fecharPedido(); });
    $("#pedido-foco").addEventListener("input", () => { contarFoco(); if (!$("#pedido-erro").hidden) erroForm(""); });
    $("#pedido-email").addEventListener("input", () => { if (!$("#pedido-erro").hidden) erroForm(""); });
    $("#pedido-form").addEventListener("submit", (ev) => enviarPedido(ev, "pix"));
    $("#pedido-cartao").addEventListener("click", (ev) => enviarPedido(ev, "cartao"));
    $("#pedido-ver-salvo").addEventListener("click", () => mostrarEstado());
  }

  /* Depois de saber se a página está em modo dev: retoma o pedido do link ou do aparelho. */
  function retomarPedido() {
    // Link do e-mail: /?pedido=<id>&t=<token>. O token sai do endereço assim que é lido.
    const doLink = pedidoValido({ id: params.get("pedido"), token: params.get("t") });
    if (params.has("pedido") || params.has("t")) {
      const limpo = new URLSearchParams(location.search);
      limpo.delete("pedido"); limpo.delete("t");
      const q = limpo.toString();
      history.replaceState(null, "", `${location.pathname}${q ? `?${q}` : ""}${location.hash}`);
    }
    const guardado = pedidoValido(lerArmazem(CHAVE_PEDIDO));
    const pix = lerArmazem(CHAVE_PIX);
    if (doLink) {
      const mesmo = guardado?.id === doLink.id;
      salvarPedido({ ...doLink, visto: false });
      if (!mesmo) gravarArmazem(CHAVE_PIX, null);
      else if (pix?.id === doLink.id) pedido.pix = pix;
    } else if (guardado) {
      pedido.salvo = guardado;
      if (pix?.id === guardado.id) pedido.pix = pix;
    }
    desenharHudPedido();
    if (pedido.salvo) {
      // Abre sozinho pelo link do e-mail, ou quando o resultado ainda não foi visto.
      if (doLink || !pedido.salvo.visto) abrirPedido({ semFoco: true });
      consultar();
    }
  }

  /* ---------- início ---------- */

  async function iniciar() {
    pintaMarcasEstaticas();
    window.PeneiraMundo?.iniciar();

    $$(".filtro button").forEach((b) => b.addEventListener("click", () => { estado.filtro = b.dataset.filtro; aplicarFiltro(); }));
    $("#dossie-fechar").addEventListener("click", fecharDossie);
    dialogo().addEventListener("close", () => {
      if (location.hash.startsWith("#ideia-")) history.replaceState(null, "", location.pathname + location.search);
    });
    dialogo().addEventListener("click", (e) => { if (e.target === dialogo()) fecharDossie(); });
    $("#voltar-hoje").addEventListener("click", voltarParaHoje);
    iniciarPedido();

    try {
      estado.hoje = await carregarHoje();
      estado.direcionada = estado.hoje?.direcionada || null;
      desenharPreco();
      retomarPedido();
    } catch {
      retomarPedido();
      desenharPreco();
      erroGeral();
      desenharArquivo();
      return;
    }
    if (document.fonts?.ready) await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]);
    desenharTudo(true);
    desenharArquivo();
    agendar();

    // Um link direto para uma ideia abre o dossiê.
    const m = location.hash.match(/^#ideia-(.+)$/);
    if (m) {
      const id = decodeURIComponent(m[1]);
      const r = estado.hoje?.pronta || estado.hoje?.rodando;
      const ideia = lista(r?.ideias).find((i) => i.id === id);
      if (ideia) abrirDossie(ideia, true);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
