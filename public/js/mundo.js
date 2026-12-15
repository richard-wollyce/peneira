/* Peneira: o mundo em camadas. Uma só fonte de progresso (o scroll), lida num
   requestAnimationFrame. O scroll vertical vira uma câmera que anda para a direita
   por uma faixa de cenários: longe a 0,2, meio e bichos juntos, interface presa à tela.
   Sem biblioteca. Com movimento reduzido, as zonas ficam empilhadas e paradas. */
(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const suave = (t) => t * t * (3 - 2 * t);
  const sai = (t) => 1 - Math.pow(1 - t, 3);
  const cai = (t) => t * t;

  const SOBREPOSICAO = 0.1; // quanto um cenário do meio cobre o seguinte, com borda esfumada
  /* Cada zona: onde a câmera mira no começo e no fim da parada (fração da largura do meio),
     quantas telas de scroll a parada dura e de que lado fica a interface na tela larga. */
  const ZONAS = [
    { foco: [0.18, 0.86], parada: 2.2, lado: "esquerda" },
    { foco: [0.3, 0.74], parada: 1.3, lado: "direita" },
    { foco: [0.36, 0.72], parada: 1.4, lado: "esquerda" },
    { foco: [0.52, 0.54], parada: 3.0, lado: "direita" },
    { foco: [0.5, 0.5], parada: 1.8, lado: "centro" },
  ];
  const PASSAGEM = 0.6;
  // Onde a peneira fica no meio da zona 4 e da 5, e onde ficam as zonas sem movimento.
  const RIG_Z5 = 0.5;
  const rigZ4 = () => (st.W >= 900 ? 0.62 : 0.58);

  const st = {
    secao: null, tela: null, zonas: [], longes: [], meios: [], uis: [],
    W: 0, H: 0, Lw: 0, Fw: 0, S: 0, topo: 0, total: 0, segs: [],
    parado: false, pedido: 0, rodada: null, ideias: [], abrir: null,
    poses: {}, carimbou: -1, prontos: false, progresso: 0,
  };

  /* ---------- medidas ---------- */

  function medir() {
    st.W = document.documentElement.clientWidth;
    st.H = (st.parado ? st.zonas[0]?.clientHeight : st.tela.clientHeight) || window.innerHeight;
    const largo = st.W >= 900;
    st.Lw = Math.max(st.H * 16 / 9, st.W * 1.06);
    st.Fw = Math.max(st.Lw, st.W * 1.3);
    st.S = st.Lw * (1 - SOBREPOSICAO);
    const r = st.tela.style;
    r.setProperty("--lw", `${st.Lw}px`);
    r.setProperty("--lh", `${st.Lw * 9 / 16}px`);
    r.setProperty("--fw", `${st.Fw}px`);
    r.setProperty("--fh", `${st.Fw * 9 / 16}px`);
    // Tamanhos dos bichos e da peneira: no celular cabem lado a lado em 375.
    const u = largo ? st.H / 900 : Math.min(st.H / 812, st.W / 375);
    r.setProperty("--bicho", `${Math.round((largo ? 330 : 250) * u)}px`);
    r.setProperty("--taturana", `${Math.round((largo ? 250 : 168) * u)}px`);
    r.setProperty("--peneira", `${Math.round((largo ? 360 : 214) * u)}px`);
    st.segs = [];
    let t = 0;
    ZONAS.forEach((z, i) => {
      st.segs.push({ tipo: "parada", i, de: t, ate: t + z.parada }); t += z.parada;
      if (i < ZONAS.length - 1) { st.segs.push({ tipo: "passagem", i, de: t, ate: t + PASSAGEM }); t += PASSAGEM; }
    });
    st.total = t;
    if (!st.parado) st.secao.style.height = `${(st.total + 1) * st.H}px`;
    st.topo = st.secao.getBoundingClientRect().top + window.scrollY;
  }

  /* Centro da janela da câmera, em coordenadas da faixa, para a zona i num ponto p da parada. */
  function centroDaParada(i, p) {
    const z = ZONAS[i];
    const frac = lerp(z.foco[0], z.foco[1], p);
    const minimo = st.W / 2, maximo = st.Lw - st.W / 2;
    return i * st.S + (minimo > maximo ? st.Lw / 2 : clamp(frac * st.Lw, minimo, maximo));
  }

  /* ---------- o quadro ---------- */

  function estadoDoScroll() {
    const s = clamp((window.scrollY - st.topo) / st.H, 0, st.total);
    let seg = st.segs[st.segs.length - 1];
    for (const g of st.segs) if (s < g.ate) { seg = g; break; }
    const t = clamp((s - seg.de) / (seg.ate - seg.de), 0, 1);
    let cx, zf, p = [0, 0, 0, 0, 0], t45 = 0;
    if (seg.tipo === "parada") {
      cx = centroDaParada(seg.i, t); zf = seg.i;
      for (let k = 0; k < ZONAS.length; k++) p[k] = k < seg.i ? 1 : k === seg.i ? t : 0;
      t45 = seg.i >= 4 ? 1 : 0;
    } else {
      const e = suave(t);
      cx = lerp(centroDaParada(seg.i, 1), centroDaParada(seg.i + 1, 0), e); zf = seg.i + e;
      for (let k = 0; k < ZONAS.length; k++) p[k] = k <= seg.i ? 1 : 0;
      t45 = seg.i === 3 ? e : seg.i > 3 ? 1 : 0;
    }
    return { s, cx, zf, p, t45 };
  }

  function quadro() {
    st.pedido = 0;
    const { s, cx, zf, p, t45 } = estadoDoScroll();
    st.progresso = s / st.total;
    document.documentElement.style.setProperty("--avanco", st.progresso.toFixed(4));
    const camX = cx - st.W / 2;

    st.meios.forEach((m, i) => {
      const x = i * st.S - camX;
      const visivel = x < st.W + 40 && x + st.Lw > -40;
      m.style.visibility = visivel ? "visible" : "hidden";
      if (visivel) m.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
    });

    st.longes.forEach((f) => {
      const zonas = f.dataset.zonas.split(",").map(Number);
      const peso = Math.max(...zonas.map((i) => 1 - Math.abs(zf - i)), 0);
      f.style.opacity = clamp(peso * 1.4, 0, 1).toFixed(3);
      f.style.visibility = peso > 0 ? "visible" : "hidden";
      // Longe anda a 0,2 da câmera, centrado no meio do seu grupo de zonas.
      const centro = zonas.reduce((a, i) => a + i * st.S + st.Lw / 2, 0) / zonas.length;
      const folga = (st.Fw - st.W) / 2;
      const x = -folga - clamp((cx - centro) * 0.2, -folga, folga);
      f.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
    });

    st.uis.forEach((u, i) => {
      const d = zf - i;
      const a = clamp(1 - Math.abs(d) * 2.4, 0, 1);
      u.style.opacity = a.toFixed(3);
      u.style.visibility = a > 0.01 ? "visible" : "hidden";
      u.style.transform = `translate3d(${(-d * st.W * 0.35).toFixed(1)}px,0,0)`;
      u.inert = a < 0.5;
    });

    // A peneira anda da zona 4 para a 5 junto com a câmera, e o cesto chega com ela.
    const rigX = lerp(3 * st.S + rigZ4() * st.Lw, 4 * st.S + RIG_Z5 * st.Lw, t45) - camX;
    st.rig.style.transform = `translate3d(${rigX.toFixed(1)}px,0,0)`;
    st.rig.style.visibility = rigX > -st.W && rigX < st.W * 2 ? "visible" : "hidden";
    st.rig.style.setProperty("--cesto", t45.toFixed(3));

    animarBichos(p);
    animarPeneira(p, t45);
    const dentro = window.scrollY >= st.topo - st.H * 0.5 && window.scrollY <= st.topo + st.total * st.H + st.H * 0.5;
    $("#hud-zona").textContent = dentro ? NOMES[Math.round(clamp(zf, 0, 4))] : "";
  }
  const NOMES = ["1 · Pesquisa", "2 · Modelagem", "3 · Marketing", "4 · Taturana", "Resultado"];

  function pedir() { if (!st.pedido) st.pedido = requestAnimationFrame(quadro); }

  /* ---------- bichos e poses ---------- */

  function pose(nome, qual) {
    if (st.poses[nome] === qual) return;
    st.poses[nome] = qual;
    $$(`[data-bicho="${nome}"] img`).forEach((im) => im.classList.toggle("ativa", im.dataset.pose === qual));
  }

  function animarBichos(p) {
    pose("capivara", Math.floor(p[0] * 4) % 2 ? "radio" : "luneta");
    pose("tatu", p[1] < 0.5 ? "abaco" : "balanca");
    pose("tucano", p[2] < 0.5 ? "megafone" : "tv");

    // Zona 1: as dores descem uma por vez.
    const dores = $$("#z1-dores .dor");
    if (dores.length) {
      const n = dores.length;
      const pos = clamp(p[0] * 1.08, 0, 1) * n;
      const k = clamp(Math.floor(pos), 0, n - 1);
      const q = clamp(pos - k, 0, 1);
      dores.forEach((d, j) => {
        let y, a;
        const e = sai(clamp(q / 0.3, 0, 1));
        if (j === k - 1) { y = e * 28; a = 1 - e; }
        else if (j < k) { y = 28; a = 0; }
        else if (j === k) { y = k === 0 ? 0 : lerp(-36, 0, e); a = k === 0 ? 1 : e; }
        else { y = -36; a = 0; }
        d.style.transform = `translate3d(0,${y}px,0)`;
        d.style.opacity = a;
        d.style.zIndex = String(j);
        d.setAttribute("aria-hidden", String(j !== k));
      });
      $("#z1-contador").textContent = `${k + 1} de ${n}`;
    }

    // Zona 2: as quatro linhas da modelagem entram em ordem.
    $$("#z2-linhas > div").forEach((li, j) => li.classList.toggle("dentro", p[1] >= 0.08 + j * 0.18));

    // Zona 4: cada ideia cai, é inspecionada e carimbada.
    const n = st.ideias.length;
    if (!n) { pose("taturana", "idle"); return; }
    const pos = clamp(p[3] * 1.04, 0, 0.9999) * n;
    const k = Math.floor(pos);
    const q = pos - k;
    const fase = p[3] <= 0 ? "idle" : p[3] >= 1 ? "idle" : q < 0.32 ? "idle" : q < 0.74 ? "inspeciona" : "carimba";
    pose("taturana", fase);
    const carimbada = p[3] >= 1 ? n - 1 : q >= 0.74 ? k : k - 1;
    mostrarIdeia(p[3] <= 0 ? 0 : k, carimbada >= k || p[3] >= 1);
    if (fase === "carimba" && st.carimbou !== k) {
      st.carimbou = k;
      const camada = $("#z4-tremor");
      camada.classList.remove("treme"); void camada.offsetWidth; camada.classList.add("treme");
    }
    if (fase !== "carimba" && st.carimbou === k && q < 0.74) st.carimbou = -1;
  }

  let ideiaMostrada = -1, carimboMostrado = null;
  function mostrarIdeia(k, comCarimbo) {
    const ideia = st.ideias[k];
    if (!ideia) return;
    if (k !== ideiaMostrada) {
      ideiaMostrada = k;
      carimboMostrado = null;
      $("#z4-n").textContent = `Ideia ${k + 1} de ${st.ideias.length}`;
      $("#z4-titulo").textContent = ideia.titulo || "Ideia sem título";
      const rod = (ideia.taturana?.rodadas || []).at(-1);
      $("#z4-conta").textContent = contaEmLinha(rod);
      $("#z4-livro").textContent = rod && typeof rod.chance === "number" ? `${Math.round(rod.chance * 100)}%` : "";
      $("#z4-placa").textContent = `${k + 1}/${st.ideias.length}`;
      const passos = rod?.passos || [];
      $("#z4-passos").replaceChildren(...passos.map((ps) => window.PeneiraMarca(ps.marca, "p")));
    }
    if (carimboMostrado !== comCarimbo) {
      carimboMostrado = comCarimbo;
      const lugar = $("#z4-carimbo");
      lugar.replaceChildren();
      if (comCarimbo) {
        const m = window.PeneiraMarca(marcaDaIdeia(ideia), "g");
        m.classList.add("entra");
        lugar.append(m);
      }
    }
  }

  const marcaDaIdeia = (i) => (i.status === "aprovada" ? "✓" : i.status === "descartada" ? "⚠" : "?");

  function contaEmLinha(rod) {
    if (!rod) return "";
    const fatores = (rod.conta || []).map((l) => {
      const s = String(l); const c = s.lastIndexOf(":");
      return (c > 0 ? s.slice(c + 1) : s).trim().replace(".", ",");
    }).filter(Boolean);
    const chance = typeof rod.chance === "number" ? `${Math.round(rod.chance * 100)}%` : "";
    const palavra = rod.palavra ? ` · chance ${rod.palavra}` : "";
    if (!fatores.length) return chance ? `${chance}${palavra}` : "";
    return `${fatores.join(" × ")} = ${chance}${palavra}`;
  }

  /* ---------- a peneira, as orbes e o cesto ---------- */

  // Lugares sobre a malha (x e y da base da orbe, em % da caixa da peneira) e dentro do cesto.
  const MALHA = [[50, 27], [37, 24], [63, 24], [44, 31], [57, 31], [31, 29], [69, 29], [50, 20], [38, 34], [62, 34], [26, 24], [74, 24]];
  const CESTO = [[50, 27], [38, 26], [62, 26], [44, 29], [56, 29], [32, 25], [68, 25], [50, 24], [41, 27], [59, 27], [35, 28], [65, 28]];
  const noCesto = ([x, y]) => [20 + 0.6 * x, 50 + 0.479 * y];

  function animarPeneira(p, t45) {
    const orbes = $$(".orbe", st.rig);
    const n = orbes.length;
    const p4 = p[3], p5 = p[4];
    // A balançada: golpes curtos no começo da zona 5.
    const env = p5 > 0.04 && p5 < 0.62 ? Math.sin(((p5 - 0.04) / 0.58) * Math.PI) : 0;
    const giro = Math.sin(p5 * 70) * 1.6 * env;
    $(".rig__peneira", st.rig).style.transform = `rotate(${giro.toFixed(2)}deg) translateX(${(giro * 2).toFixed(1)}px)`;

    let aprovadaN = 0;
    orbes.forEach((o, j) => {
      const passa = o.dataset.passa === "1";
      const slot = MALHA[j % MALHA.length];
      // Queda até a malha na zona 4.
      const chega = clamp((p4 * 1.04 * n - j) / 0.32, 0, 1);
      let x = slot[0], y = slot[1] - (1 - cai(chega)) * 160, brilho = 0, atras = false;
      let vis = chega > 0 || p4 >= 1 || t45 > 0;
      if (p4 >= 1 || t45 > 0) { y = slot[1]; vis = true; }
      if (passa) {
        const ordem = aprovadaN++;
        const ini = 0.14 + ordem * 0.09, fim = ini + 0.2;
        const q = clamp((p5 - ini) / (fim - ini), 0, 1);
        if (q > 0) {
          const destino = noCesto(CESTO[ordem % CESTO.length]);
          x = lerp(slot[0], destino[0], suave(q));
          y = lerp(slot[1], destino[1], cai(q));
          atras = true;
          brilho = clamp((q - 0.75) / 0.25, 0, 1) * 12;
        }
      }
      o.style.left = `${x}%`;
      o.style.top = `${y}%`;
      o.style.transform = atras ? "" : `translateX(${(giro * 2.6).toFixed(1)}px)`;
      o.style.opacity = vis ? "1" : "0";
      o.style.zIndex = atras ? "2" : String(10 + Math.round(slot[1]));
      o.style.filter = brilho > 0 ? `drop-shadow(0 0 ${brilho.toFixed(1)}px #F2B634)` : "";
      o.classList.toggle("caiu-etiqueta", !passa && p5 >= 0.66);
    });
  }

  /* ---------- montagem com o dado ---------- */

  function h(tag, props, ...filhos) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = String(v);
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, String(v));
    }
    for (const f of filhos.flat()) if (f != null && f !== false) el.append(f instanceof Node ? f : document.createTextNode(String(f)));
    return el;
  }
  const lista = (v) => (Array.isArray(v) ? v : []);
  const numero = (n) => (Number.isFinite(+n) ? (+n).toLocaleString("pt-BR") : "0");
  const primeiraFrase = (s) => { const t = String(s || "").trim(); const m = t.match(/^.+?[.!?](\s|$)/); return (m ? m[0] : t).trim(); };
  function host(u) { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.hostname.replace(/^www\./, "") : ""; } catch { return ""; } }

  function definir(rodada, abrir) {
    st.rodada = rodada;
    st.abrir = abrir;
    const c = rodada?.contagem || {};
    const ideias = lista(rodada?.ideias);
    st.ideias = ideias;
    ideiaMostrada = -1;

    // Zona 1
    const agentes = lista(rodada?.pesquisa);
    const dores = lista(rodada?.dores);
    $("#z1-texto").textContent = rodada
      ? `Hoje ${agentes.length || "os"} agentes de IA leram ${numero(c.sinais)} notícias e acharam ${dores.length} problemas que alguém pagaria para resolver.`
      : "Todo dia às 6h, agentes de IA leem notícias do Brasil e do mundo.";
    $("#z1-mapa").replaceChildren(
      h("span", null, `${numero(c.sinais)} notícias`),
      h("span", null, `${numero(c.pautas)} temas`),
      h("span", null, `${agentes.length} agentes`),
    );
    $("#z1-dores").replaceChildren(...dores.map((d, j) => {
      const fonte = lista(d.pautas).flatMap((pa) => lista(pa.fontes)).map((f) => host(f.url)).find(Boolean);
      return h("article", { class: "dor" },
        h("p", { class: "dor__texto" }, String(d.dor || "")),
        fonte ? h("p", { class: "dor__fonte mono" }, `fonte: ${fonte}`) : null);
    }));
    if (!dores.length) $("#z1-dores").append(h("article", { class: "dor" }, h("p", { class: "dor__texto" }, "Os problemas aparecem quando a pesquisa termina.")));

    // Destaque: a aprovada com maior chance.
    const chance = (i) => (lista(i.taturana?.rodadas).at(-1)?.chance ?? -1);
    const aprovadas = ideias.filter((i) => i.status === "aprovada").sort((a, b) => chance(b) - chance(a));
    const destaque = aprovadas[0] || ideias[0] || null;

    // Zona 2
    $("#z2-texto").textContent = ideias.length
      ? `Cada problema vira uma ideia de negócio, com dinheiro, processo, teste e lucro. Hoje: ${ideias.length} ideias.`
      : "Cada problema vira uma ideia de negócio, com dinheiro, processo, teste e lucro.";
    $("#z2-ideia").textContent = destaque ? destaque.titulo : "As ideias aparecem quando esta etapa termina.";
    const mod = destaque?.modelagem || {};
    $("#z2-linhas").replaceChildren(...[["Dinheiro", mod.financas], ["Processo", mod.processos], ["Teste", mod.teste], ["Lucro", mod.lucro]]
      .filter(([, v]) => v).map(([k, v]) => h("div", null, h("dt", { class: "mono" }, k), h("dd", null, primeiraFrase(v)))));

    // Zona 3
    const canais = { redes: 0, midia: 0, presencial: 0 };
    let frase = 0;
    ideias.forEach((i) => { const k = i.marketing?.canal_inicial; if (k in canais) canais[k]++; if (i.marketing?.comunicavel) frase++; });
    $("#z3-canais").replaceChildren(
      ...[["Redes", canais.redes], ["TV e rádio", canais.midia], ["Rua", canais.presencial]].map(([k, v]) =>
        h("div", null, h("dt", null, k), h("dd", { class: "mono" }, numero(v)))),
    );
    $("#z3-frase").textContent = ideias.length ? `${frase} de ${ideias.length} ideias se explicam em 1 frase.` : "";
    const nomesCanal = { redes: "nas redes sociais", midia: "na TV e no rádio", presencial: "na rua" };
    $("#z3-outdoor").replaceChildren(
      h("strong", null, destaque ? destaque.titulo : "Peneira"),
      destaque?.marketing?.canal_inicial ? h("span", { class: "mono" }, `começa ${nomesCanal[destaque.marketing.canal_inicial] || destaque.marketing.canal_inicial}`) : null,
    );
    $("#z3-quiosque").textContent = `rua ${canais.presencial}`;
    $("#z3-tv").textContent = `${canais.redes}`;

    // Zonas 4 e 5: uma orbe por ideia.
    const rig = $(".rig__orbes", st.rig);
    let a = 0, d = 0;
    rig.replaceChildren(...ideias.map((i, j) => {
      const passa = i.status === "aprovada";
      const variante = passa ? `aprovada-${(a++ % 3) + 1}` : `descartada-${(d++ % 3) + 1}`;
      const b = h("button", { type: "button", class: `orbe orbe--${passa ? "passa" : "fica"}`, "data-passa": passa ? "1" : "0", "aria-label": `Ver os detalhes de ${i.titulo || "ideia"}`, onclick: () => st.abrir?.(i) },
        h("img", { src: `media/game/orbe-${variante}.webp`, alt: "", width: 174, height: 250, decoding: "async" }));
      if (!passa) b.append(h("span", { class: "orbe__etiqueta mono", "aria-hidden": "true" }, String(d)));
      return b;
    }));
    const ap = ideias.filter((i) => i.status === "aprovada").length;
    const de = ideias.filter((i) => i.status === "descartada").length;
    $("#z5-titulo").textContent = ideias.length ? `${ap} ${ap === 1 ? "aprovada" : "aprovadas"}. ${de} de fora.` : "A Peneira ainda está trabalhando.";
    $("#z5-texto").textContent = ideias.length
      ? "As aprovadas caem no cesto. As outras mostram por que saíram. Toque numa para ver."
      : "As ideias aparecem quando a etapa 4 termina.";
    let n = 0;
    $("#z5-etiquetas").replaceChildren(...ideias.filter((i) => i.status !== "aprovada").map((i) =>
      h("button", { type: "button", class: "etiqueta", onclick: () => st.abrir?.(i) },
        h("span", { class: "etiqueta__furo", "aria-hidden": "true" }),
        h("span", { class: "etiqueta__n mono" }, String(++n)),
        h("strong", null, i.titulo || "Ideia sem título"),
        h("span", { class: "etiqueta__motivo" }, i.motivo || ""))));

    st.carimbou = -1;
    if (st.parado) posicionarParado(); else pedir();
  }

  /* ---------- modo parado (movimento reduzido) ---------- */

  function posicionarParado() {
    const W = st.W;
    st.zonas.forEach((z, i) => {
      const cx = clamp(lerp(ZONAS[i].foco[0], ZONAS[i].foco[1], 0.5) * st.Lw, W / 2, Math.max(W / 2, st.Lw - W / 2));
      st.meios[i].style.transform = `translate3d(${(-(cx - W / 2)).toFixed(1)}px,0,0)`;
      const f = $(".camada--longe", z);
      if (f) f.style.transform = `translate3d(${(-(st.Fw - W) / 2).toFixed(1)}px,0,0)`;
    });
    // A peneira vai para a zona 5, já com o resultado.
    const zona5 = st.zonas[4];
    const cx5 = clamp(0.5 * st.Lw, W / 2, Math.max(W / 2, st.Lw - W / 2));
    st.rig.style.transform = `translate3d(${(RIG_Z5 * st.Lw - (cx5 - W / 2)).toFixed(1)}px,0,0)`;
    if (st.rig.parentElement !== zona5) zona5.append(st.rig);
    st.rig.style.setProperty("--cesto", "1");
    animarBichos([1, 1, 1, 0.999, 1]);
    pose("capivara", "luneta"); pose("tatu", "balanca"); pose("tucano", "tv"); pose("taturana", "carimba");
    animarPeneira([1, 1, 1, 1, 1], 1);
    $$(".dor", st.zonas[0]).forEach((d, j) => { d.style.opacity = j === 0 ? "1" : "0"; });
    mostrarIdeia(0, true);
  }

  /* ---------- início ---------- */

  function carregarImagens(lazy) {
    $$("img[data-src]", st.secao).forEach((im) => {
      if (lazy) im.loading = "lazy";
      im.src = im.dataset.src;
      im.removeAttribute("data-src");
    });
  }

  function iniciar() {
    st.secao = $("#mundo");
    if (!st.secao) return;
    st.tela = $(".mundo__tela", st.secao);
    st.zonas = $$(".zona", st.secao);
    st.longes = $$(".camada--longe", st.secao);
    st.meios = st.zonas.map((z) => $(".meio", z));
    st.uis = st.zonas.map((z) => $(".zona__ui", z));
    st.rig = $(".rig", st.secao);

    // ?parado força a versão parada, para conferir sem mudar o sistema.
    const menos = matchMedia("(prefers-reduced-motion: reduce)").matches || new URLSearchParams(location.search).has("parado");
    st.parado = menos;
    document.documentElement.classList.toggle("mundo-parado", st.parado);
    document.documentElement.classList.toggle("mundo-vivo", !st.parado);

    if (st.parado) {
      carregarImagens(true);
      medir();
      posicionarParado();
      let largura = st.W;
      addEventListener("resize", () => { if (document.documentElement.clientWidth !== largura) { largura = document.documentElement.clientWidth; medir(); posicionarParado(); } });
      return;
    }

    st.tela.append(st.rig);
    medir();
    quadro();
    // Os cenários chegam depois da primeira tela, sem disputar com a abertura.
    const carregar = () => (window.requestIdleCallback ? requestIdleCallback(() => carregarImagens(false), { timeout: 1200 }) : setTimeout(() => carregarImagens(false), 300));
    if (document.readyState === "complete") carregar(); else addEventListener("load", carregar, { once: true });

    addEventListener("scroll", pedir, { passive: true });
    let largura = st.W, altura = st.H;
    addEventListener("resize", () => {
      const w = document.documentElement.clientWidth, hh = st.tela.clientHeight;
      // A barra do Safari mexe na altura: só remede quando a largura muda ou a altura muda muito.
      if (w === largura && Math.abs(hh - altura) < 120) { st.topo = st.secao.getBoundingClientRect().top + window.scrollY; pedir(); return; }
      largura = w; altura = hh; medir(); pedir();
    });
    new ResizeObserver(() => { st.topo = st.secao.getBoundingClientRect().top + window.scrollY; pedir(); }).observe(document.body);
    window.__mundo = st; // para inspeção no navegador
  }

  window.PeneiraMundo = { iniciar, definir, irPara: (zona) => {
    const g = st.segs.find((x) => x.tipo === "parada" && x.i === zona);
    if (!g || st.parado) return st.zonas[zona]?.scrollIntoView();
    window.scrollTo({ top: st.topo + g.de * st.H + 2, behavior: "smooth" });
  } };
})();

/* Dica de "role para baixo": aparece no herói e na história, some quando a história acaba,
   quando um diálogo está aberto ou depois que a pessoa já rolou para além do mundo. */
(function () {
  const dica = document.getElementById("dica-rolar");
  const mundo = document.getElementById("mundo");
  if (!dica || !mundo) return;
  let pedido = false;
  function atualizar() {
    pedido = false;
    const fimMundo = mundo.offsetTop + mundo.offsetHeight - window.innerHeight * 1.2;
    const dialogoAberto = !!document.querySelector("dialog[open]");
    const mostrar = window.scrollY < fimMundo && !dialogoAberto;
    dica.classList.toggle("visivel", mostrar);
  }
  const agendar = () => { if (!pedido) { pedido = true; requestAnimationFrame(atualizar); } };
  window.addEventListener("scroll", agendar, { passive: true });
  window.addEventListener("resize", agendar);
  new MutationObserver(agendar).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
  setTimeout(atualizar, 1800);
})();
