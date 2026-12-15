// O dia da Peneira, em etapas. Cada chamada do cron avança uma etapa (ou um pedaço dela) e grava
// o estado no D1, para que nenhuma execução estoure o limite de tempo de um Worker e para que a
// página mostre o dia andando.

import { avaliar } from "./taturana.js";
import { coletarSinais } from "./sinais.js";

export const ETAPAS = [
	{ key: "coleta", label: "Coleta de sinais" },
	{ key: "pesquisa", label: "Time de pesquisa" },
	{ key: "sintese", label: "Head de pesquisa" },
	{ key: "ideias", label: "Modelagem: ideias" },
	{ key: "modelagem", label: "Modelagem: finanças, processos, lucro" },
	{ key: "marketing", label: "Time de marketing" },
	{ key: "taturana", label: "Validação Taturana" },
	{ key: "debate", label: "Debate e segunda passada" },
	{ key: "fim", label: "Publicado" },
];

export const PESQUISADORES = [
	{ nome: "Brasil", fontes: ["trends-br", "news-br", "news-br-crise", "wiki-pt"] },
	{ nome: "Américas", fontes: ["trends-us", "news-us", "news-latam"] },
	{ nome: "Europa", fontes: ["news-europa"] },
	{ nome: "África", fontes: ["news-africa"] },
	{ nome: "Ásia", fontes: ["news-asia"] },
	{ nome: "Oceania", fontes: ["news-oceania"] },
	{ nome: "Mar", fontes: ["news-mar"] },
	{ nome: "Global e ONU 2030", fontes: ["onu", "news-mundo"] },
	{ nome: "Redes e internet", fontes: ["trends-br", "trends-us", "hn", "wiki-pt", "wiki-en"] },
	{ nome: "Empresas: quem sobe e quem cai", fontes: ["news-falencias", "news-startups", "news-br-crise"] },
];

// Quem executa as ideias. O Taturana estima os recursos para esta pessoa, e a página mostra o perfil.
// Antes era "uma pessoa comum começando do zero", e a regra descartava quase tudo (13/12/2026).
// Pesquisa direcionada: oito ângulos, do mundo ao bolso de quem segue o cliente. A primeira versão
// tinha cinco ângulos só dentro do nicho e devolveu serviços para outros criadores, em vez do que o
// próprio cliente pode vender (decisão de 13/12/2026: "a peneira tem que ser ampla").
export const DIRECIONADOS = [
	{ nome: "Mercado global", angulo: "o que gente com o mesmo perfil e nicho fatura fora do Brasil (EUA, Europa, América Latina): modelos, produtos, números" },
	{ nome: "Mercado no Brasil", angulo: "quanto o mercado brasileiro gasta nisso, quem já fatura e com o quê, o que cresceu nos últimos 12 meses" },
	{ nome: "Quem é o público", angulo: "quem segue esse tipo de perfil (idade, renda, região, profissão) e o que essas pessoas compram além do tema: marcas, hábitos, hobbies, causas" },
	{ nome: "Produtos físicos e marca", angulo: "produtos físicos com a marca da pessoa que vendem nesse público (vestuário, café, bebida, livro impresso, papelaria, acessórios, colecionáveis), fornecedores, margem e logística no Brasil" },
	{ nome: "Plataformas que pagam", angulo: "programas que pagam por audiência e as regras de 2026: YouTube (Partner, Shorts, lives, membros), Facebook (Content Monetization, Creator Fast Track, Stars), Instagram (presentes, assinaturas), TikTok, Kwai, X, Spotify, Pix em live" },
	{ nome: "Marcas, afiliados e B2B", angulo: "patrocínio, publi, afiliados, licenciamento, palestras, consultoria, treinamento para empresas e governo, eventos pagos: quem paga, quanto e como fechar" },
	{ nome: "Casos e concorrentes", angulo: "três a cinco casos reais de quem tem perfil parecido e diversificou a receita: o que vendem, preço, números públicos, o que deu errado" },
	{ nome: "Regras e riscos", angulo: "leis, regras de plataforma, tributos, Código de Defesa do Consumidor, regras sanitárias e eleitorais que afetam esses produtos" },
];

// Os tipos de negócio que a Peneira olha numa pesquisa direcionada, para não ficar só no digital.
export const CATEGORIAS = [
	"produto físico com a marca", "produto digital", "plataforma que paga por audiência", "patrocínio, publi ou afiliado",
	"serviço ou consultoria", "evento ou experiência", "software ou IA", "B2B, empresa ou governo", "licenciamento ou parceria",
];

export const PERFIL =
	"Um empreendedor no Brasil com R$ 10 mil para começar, notebook e celular, 20 horas por semana, " +
	"que sabe vender pela internet e pode contratar por serviço um contador, um advogado, um designer ou um programador.";

const quemExecuta = (run) => (run.foco && run.briefing?.quem_executa) || PERFIL;

const ESTILO =
	"Escreva em português do Brasil, frases curtas, sem travessão, sem adjetivo inflado, sem 'não é X, é Y'. " +
	"Nunca invente número, empresa ou fato que não esteja no material. Responda só com JSON válido, sem texto fora dele.";

// ---------------------------------------------------------------- motor de IA

const MODELOS = ["@cf/openai/gpt-oss-120b", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"];

function textoDa(res) {
	if (!res) return "";
	if (typeof res === "string") return res;
	if (typeof res.response === "string") return res.response;
	if (res.response && typeof res.response === "object") return JSON.stringify(res.response);
	if (res.choices?.[0]?.message?.content) return res.choices[0].message.content;
	if (typeof res.output_text === "string") return res.output_text;
	if (Array.isArray(res.output)) {
		const partes = [];
		for (const item of res.output)
			if (item.type === "message")
				for (const c of item.content || []) if (c.text) partes.push(c.text);
		return partes.join("\n");
	}
	return "";
}

export function extrairJSON(texto) {
	if (!texto) return null;
	const limpo = texto.replace(/```json|```/g, "");
	const ini = Math.min(...["{", "["].map((c) => limpo.indexOf(c)).filter((i) => i >= 0));
	if (!Number.isFinite(ini)) return null;
	const fim = Math.max(limpo.lastIndexOf("}"), limpo.lastIndexOf("]"));
	try {
		return JSON.parse(limpo.slice(ini, fim + 1));
	} catch {
		return null;
	}
}

// Gemini pela API da Google. A chave é o segredo GEMINI_API_KEY; o modelo é a variável
// GEMINI_MODEL. Com `buscar`, o modelo pesquisa na web pelo Google Search antes de responder.
// Interactions API (a Google fechou o generateContent para contas novas em 2026).
export async function pensarGemini(env, papel, tarefa, { buscar = false } = {}) {
	const modelo = env.GEMINI_MODEL || "gemini-4-hydrogen";
	const corpo = {
		model: modelo,
		system_instruction: `${papel}\n\n${ESTILO}`,
		input: tarefa,
		store: false,
		...(buscar ? { tools: [{ type: "google_search" }] } : { response_format: { type: "text", mime_type: "application/json" } }),
	};
	const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			"x-goog-api-key": env.GEMINI_API_KEY,
			"Api-Revision": "2026-05-20",
		},
		body: JSON.stringify(corpo),
	});
	if (!res.ok) throw new Error(`${modelo}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
	const j = await res.json();
	const c = globalThis.__consumo;
	if (c) {
		const u = j.usage || {};
		const m = (c.modelos[modelo] ||= { entrada: 0, saida: 0 });
		m.entrada += (u.total_input_tokens || 0) + (u.total_tool_use_tokens || 0);
		m.saida += (u.total_output_tokens || 0) + (u.total_thought_tokens || 0);
		c.buscas += (j.steps || []).filter((x) => x.type === "google_search_call").length;
		c.chamadas += 1;
	}
	const saidas = (j.steps || []).filter((s) => s.type === "model_output").flatMap((s) => s.content || []);
	const texto = saidas.map((c) => c.text || "").join("");
	const json = extrairJSON(texto);
	if (!json) throw new Error(`${modelo}: resposta sem JSON (${j.status || "?"})`);
	// Fontes que o Google Search usou, para a página mostrar de onde veio.
	const vistas = new Set();
	const fontes = saidas
		.flatMap((c) => c.annotations || [])
		.filter((a) => a.type === "url_citation" && a.url && !vistas.has(a.url) && vistas.add(a.url))
		.map((a) => ({ titulo: a.title || a.url, url: a.url }));
	return { json, modelo, fontes };
}

export async function pensar(env, papel, tarefa, opcoes) {
	if (env.GEMINI_API_KEY) {
		// Modelo principal e reserva: em 429 ou 503 (alta demanda) tenta o próximo.
		const modelos = [env.GEMINI_MODEL || "gemini-4-hydrogen", env.GEMINI_MODEL_RESERVA || "gemini-3.8-flash"];
		const erros = [];
		for (const m of modelos) {
			try {
				return await pensarGemini({ ...env, GEMINI_MODEL: m }, papel, tarefa, opcoes);
			} catch (e) {
				erros.push(e.message);
				if (!/HTTP (429|500|503)|sem JSON/.test(e.message)) break;
			}
		}
		throw new Error(erros.join(" | "));
	}
	// Sem chave, a rodada não roda: o Workers AI foi recusado por qualidade (13/12/2026).
	if (!env.PERMITIR_WORKERS_AI) throw new Error("sem GEMINI_API_KEY: a rodada espera a chave");
	const erros = [];
	for (const modelo of MODELOS) {
		try {
			const res = await env.AI.run(modelo, {
				messages: [
					{ role: "system", content: `${papel}\n\n${ESTILO}` },
					{ role: "user", content: tarefa },
				],
				max_tokens: 5000,
				temperature: 0.6,
				...(modelo.includes("gpt-oss") ? { reasoning: { effort: "low" } } : {}),
			});
			const texto = textoDa(res);
			const json = extrairJSON(texto);
			if (json) return { json, modelo };
			erros.push(`${modelo}: resposta sem JSON (${texto.length} car.: ${texto.slice(0, 80)} ... ${texto.slice(-80)})`);
		} catch (e) {
			erros.push(`${modelo}: ${e.message}`);
		}
	}
	throw new Error(erros.join(" | "));
}

// ---------------------------------------------------------------- etapas

const resumoSinais = (sinais, fontes) =>
	sinais
		.filter((s) => fontes.includes(s.fonte))
		.slice(0, 40)
		.map((s) => `- [${s.fonte}] ${s.titulo}${s.data ? ` (${s.data})` : ""}${s.url ? ` <${s.url}>` : ""}`)
		.join("\n");

async function etapaColeta(env, run) {
	if (run.foco) {
		// Briefing: quem está pedindo e o que quer. Se a pessoa descreve a si mesma ("sou influencer de
		// política"), as ideias são negócios dela, nunca serviços para outros iguais a ela.
		const { json } = await pensar(
			env,
			"Você é o head da Peneira. Antes de pesquisar, você entende quem pediu e o que essa pessoa quer.",
			`Pedido do cliente (até 140 caracteres): "${run.foco}"\n` +
				`Responda: quem pediu (o próprio perfil ou negócio, se ele se descreveu), o que ele quer descobrir, quem vai executar as ideias ` +
				`(o próprio cliente com os recursos que alguém assim costuma ter; se ele não disse quase nada, use: ${PERFIL}), ` +
				`quem é o público ou mercado dele, e o que ele provavelmente já faz e não precisa ouvir de novo. ` +
				`Formato: {"quem_pediu":"","o_que_quer":"","quem_executa":"","publico":"","obvio_que_ja_faz":""}`,
		);
		run.briefing = json;
		run.perfil = `Quem executa: ${json.quem_executa || PERFIL}`;
		run.sinais = [];
		run.contagem.sinais = 0;
		return true;
	}
	run.sinais = await coletarSinais();
	run.contagem.sinais = run.sinais.length;
	return true;
}

async function etapaPesquisa(env, run) {
	run.pesquisa ||= [];
	const feitos = new Set(run.pesquisa.map((p) => p.agente));
	const time = run.foco ? DIRECIONADOS : PESQUISADORES;
	const fila = time.filter((p) => !feitos.has(p.nome)).slice(0, 3);
	// Os pesquisadores da leva trabalham em paralelo: em série, uma leva passava de 4 minutos.
	await Promise.all(fila.map(async (p) => {
		if (run.foco) {
			const { json, fontes } = await pensar(
				env,
				`Você é o pesquisador "${p.nome}" do time de pesquisa da Peneira, contratado para uma pesquisa direcionada.`,
				`Pedido do cliente: "${run.foco}"\nQuem pediu: ${run.briefing?.quem_pediu || "não informado"}. ` +
					`O que quer: ${run.briefing?.o_que_quer || "não informado"}. Público dele: ${run.briefing?.publico || "não informado"}.\n` +
					`Seu ângulo: ${p.angulo}.\n` +
					`Busque na web, nos últimos 12 meses. Olhe amplo: oportunidades que o cliente ainda não viu valem mais do que o óbvio ` +
					`(o óbvio aqui: ${run.briefing?.obvio_que_ja_faz || "não informado"}). Traga até 4 pautas: fatos com número ou nome que provam, ` +
					`a oportunidade ou a dor que isso mostra e quem pagaria. Copie a URL da fonte e nunca invente uma.\n` +
					`Formato: {"pautas":[{"titulo":"","resumo":"","sinal":"","dor":"","quem_paga":"","fontes":[{"titulo":"","url":""}]}]}`,
				{ buscar: true },
			);
			const pautas = (json.pautas || []).slice(0, 4);
			if (fontes?.length) for (const x of pautas) if (!x.fontes?.length) x.fontes = fontes.slice(0, 3);
			run.pesquisa.push({ agente: p.nome, pautas });
			return;
		}
		const material = resumoSinais(run.sinais, p.fontes);
		let pautas = [];
		if (material) {
			const { json, fontes } = await pensar(
				env,
				`Você é o pesquisador "${p.nome}" do time de pesquisa da Peneira, uma empresa que gera ideias de negócio todo dia. ` +
					`Quando puder buscar na web, confirme e aprofunde os sinais com fontes dos últimos 7 dias da sua fatia.`,
				`Sinais coletados hoje (${run.data}) na sua fatia:\n${material}\n\n` +
					`Escolha até 4 pautas que importam para negócios. Para cada uma: o fato, o sinal (subindo, caindo, nasceu, morreu, regra nova, crise), ` +
					`a dor que isso cria para alguém e quem pagaria para resolver. Use o material acima e o que a busca confirmar; copie a URL da fonte e nunca invente uma.\n` +
					`Formato: {"pautas":[{"titulo":"","resumo":"","sinal":"","dor":"","quem_paga":"","fontes":[{"titulo":"","url":""}]}]}`,
				{ buscar: !!env.GEMINI_API_KEY },
			);
			pautas = (json.pautas || []).slice(0, 4);
			if (fontes?.length) for (const x of pautas) if (!x.fontes?.length) x.fontes = fontes.slice(0, 3);
		}
		run.pesquisa.push({ agente: p.nome, pautas, vazio: !material });
	}));
	return run.pesquisa.length >= (run.foco ? DIRECIONADOS : PESQUISADORES).length;
}

async function etapaSintese(env, run) {
	const todas = run.pesquisa.flatMap((p) => p.pautas.map((x) => ({ ...x, agente: p.agente })));
	run.contagem.pautas = todas.length;
	const lista = todas
		.map((x, i) => `${i + 1}. [${x.agente}] ${x.titulo}. Dor: ${x.dor}. Quem paga: ${x.quem_paga}`)
		.join("\n");
	const { json } = await pensar(
		env,
		"Você é o head do time de pesquisa da Peneira. Seu trabalho é dizer ao time de modelagem quais dores do mercado valem uma ideia hoje.",
		`${run.foco ? `Foco pedido pelo cliente: "${run.foco}"\n` : ""}Pautas trazidas pelo time hoje:\n${lista}\n\n${run.foco ? `Escolha as 8 oportunidades mais fortes PARA ESTE CLIENTE vender ou fazer, espalhadas por tipos diferentes de negócio (${CATEGORIAS.join(", ")}). Nada de serviço para outras pessoas iguais a ele, a menos que ele tenha pedido isso.` : "Escolha as 6 dores mais fortes, das que alguém já paga para resolver ou pagaria. Prefira dores de regiões diferentes."} ` +
			`Formato: {"dores":[{"dor":"","por_que_hoje":"","pautas":[numeros]}],"leitura_do_dia":"${run.foco ? "três frases respondendo ao cliente: os gargalos, o que o público dele quer e onde está o dinheiro" : "duas frases sobre o que o time achou"}"}`,
	);
	run.dores = (json.dores || []).slice(0, run.foco ? 8 : 6).map((d) => ({
		...d,
		pautas: (d.pautas || []).map((n) => todas[n - 1]).filter(Boolean).map((x) => ({ titulo: x.titulo, agente: x.agente, fontes: x.fontes })),
	}));
	run.leitura = json.leitura_do_dia || "";
	return true;
}

async function etapaIdeias(env, run) {
	const lista = run.dores.map((d, i) => `${i + 1}. ${d.dor} (por que hoje: ${d.por_que_hoje})`).join("\n");
	const { json } = await pensar(
		env,
		"Você é o head do time de modelagem de negócio da Peneira.",
		`${run.foco ? `Pedido do cliente: "${run.foco}". Quem pediu: ${run.briefing?.quem_pediu || ""}. Cada ideia é um negócio que ESTE CLIENTE vende ou faz para o público ou mercado dele, nunca um serviço para outros iguais a ele (a menos que ele peça). Use pelo menos 5 tipos diferentes (${CATEGORIAS.join(", ")}), no máximo 2 do mesmo tipo, e pelo menos 3 ideias que ele provavelmente não pensou sozinho. Evite o óbvio que ele já faz: ${run.briefing?.obvio_que_ja_faz || "não informado"}.\n` : ""}Oportunidades escolhidas pelo time de pesquisa:\n${lista}\n\nPara cada uma, uma ideia de negócio que esta pessoa consiga testar em até 30 dias: ${quemExecuta(run)} Prefira clientes no Brasil. ` +
			`Formato: {"ideias":[{"dor_n":1,"titulo":"nome curto do negócio","categoria":"um dos tipos","uma_linha":"o que é, para quem e como cobra","cliente":"quem paga"}]}`,
	);
	run.ideias = (json.ideias || []).slice(0, run.foco ? 8 : 6).map((x, i) => ({
		id: `${run.id}-${i + 1}`,
		titulo: x.titulo,
		categoria: x.categoria || null,
		uma_linha: x.uma_linha,
		cliente: x.cliente,
		dor: run.dores[(x.dor_n || i + 1) - 1]?.dor || "",
		origem: run.dores[(x.dor_n || i + 1) - 1]?.pautas || [],
		status: "em_modelagem",
	}));
	run.contagem.ideias = run.ideias.length;
	return true;
}

async function porIdeia(run, campo, max, fn) {
	const fila = run.ideias.filter((x) => !x[campo]).slice(0, max);
	await Promise.all(fila.map(async (ideia) => (ideia[campo] = await fn(ideia))));
	return run.ideias.every((x) => x[campo]);
}

const fichaIdeia = (x) =>
	`Ideia: ${x.titulo}${x.categoria ? ` (${x.categoria})` : ""}\nO que é: ${x.uma_linha}\nCliente: ${x.cliente}\nDor de origem: ${x.dor}` +
	(x.modelagem ? `\nModelagem: ${JSON.stringify(x.modelagem)}` : "") +
	(x.marketing ? `\nMarketing: ${JSON.stringify(x.marketing)}` : "");

async function etapaModelagem(env, run) {
	return porIdeia(run, "modelagem", 3, async (ideia) => {
		const { json } = await pensar(
			env,
			"Você é o time de modelagem de negócio da Peneira, falando em quatro vozes: finanças (como o dinheiro entra e sai), processos (o melhor jeito de operar), teste (o processo mais barato para validar a ideia) e lucro (como fica lucrativo).",
			`${fichaIdeia(ideia)}\n\nCada voz escreve de 2 a 3 frases concretas. Teste: um experimento de até 14 dias com o sinal que confirma ou derruba. ` +
				`Formato: {"financas":"","processos":"","teste":"","lucro":"","investimento_inicial":"faixa em reais, dita como estimativa"}`,
		);
		return json;
	});
}

async function etapaMarketing(env, run) {
	return porIdeia(run, "marketing", 3, async (ideia) => {
		const { json } = await pensar(
			env,
			"Você é o time de marketing da Peneira: um agente de redes sociais, um de veículos de mídia (TV, rádio, jornal, podcast), um de marketing presencial (outdoor, flyer, banner, fachada, evento, boca a boca) e o head, que escolhe o canal.",
			`${fichaIdeia(ideia)}\n\nCada agente propõe uma ação concreta no seu canal, em 2 frases. O head diz qual canal começa, por quê, e se a ideia é comunicável. ` +
				`Formato: {"redes":"","midia":"","presencial":"","head":"","canal_inicial":"redes|midia|presencial","comunicavel":true}`,
		);
		return json;
	});
}

const pedidoTaturana = (perfil) =>
	`Monte a trilha ideal da ideia pelo método Taturana: até 6 passos com verbo, na ordem, como se tudo desse certo, cada passo com os nomes dos recursos que usa. ` +
	`Liste os recursos essenciais e importantes, cada um com tipo (insumo, utensílio, infraestrutura, conhecimento, habilidade, tempo, atenção, motivação, dinheiro, acesso, relação, informação, condição, papel), ` +
	`importancia (essencial, importante, substituível, opcional), estado para quem executa (tem, desconhecido, fraco, falta). Quem executa: ${perfil} Um profissional que se contrata por serviço em até 30 dias conta como fraco com chega_a_tempo true, nunca como falta. Fornecedor, parceiro, patrocinador ou comprador ainda não contatado é desconhecido ou fraco, nunca tem. Tudo sem o que a ideia não acontece em 30 dias é essencial. Só marque falta com chega_a_tempo false o que essa pessoa não consegue de jeito nenhum em 30 dias, como uma licença que demora meses ou um capital muito acima de R$ 10 mil. ` +
	`troca_vale (true só se a nota nomeia um substituto que a pessoa já tem ou consegue com quase certeza em 30 dias e que não depende da mesma pessoa, dinheiro, fornecedor ou aprovação do principal; na dúvida, false), chega_a_tempo (false se está em falta e não dá para conseguir em 30 dias), e uma nota curta. ` +
	`Não esqueça papel, acesso, informação, atenção e condição. Liste também as lacunas: o que ninguém provou e o dado que fecha cada uma.\n` +
	`Formato: {"passos":[{"passo":"","recursos":["nome"]}],"recursos":[{"nome":"","tipo":"","importancia":"","estado":"","troca_vale":false,"chega_a_tempo":true,"nota":""}],"lacunas":[{"lacuna":"","dado_que_fecha":""}]}`;

async function etapaTaturana(env, run) {
	const feito = await porIdeia(run, "taturana", 3, async (ideia) => {
		const { json } = await pensar(
			env,
			"Você é o time de processos da Peneira. Você aplica o método Taturana (taturana.me, de Felipe Fontes): você estima, a regra calcula.",
			`${fichaIdeia(ideia)}\n\n${pedidoTaturana(quemExecuta(run))}`,
		);
		const rodada = avaliar(json);
		return { rodadas: [{ n: 1, ...rodada }] };
	});
	if (feito)
		for (const x of run.ideias) {
			const r = x.taturana.rodadas[0];
			x.status = r.problemas.length ? "em_debate" : "aprovada";
			if (!r.problemas.length) x.motivo = motivoAprovacao(r);
		}
	return feito;
}

function motivoAprovacao(r) {
	const pass = r.passos.filter((p) => p.marca === "?").length;
	return `Nenhum passo de alto risco. Chance ${r.palavra} de nenhum recurso essencial faltar (${Math.round(
		r.chance * 100,
	)}% pela conta do método)${pass ? `, com ${pass} passo(s) que ainda falta saber` : ""}.`;
}

async function etapaDebate(env, run) {
	const fila = run.ideias.filter((x) => x.status === "em_debate" && !x.debate).slice(0, 2);
	for (const ideia of fila) {
		const r1 = ideia.taturana.rodadas[0];
		const { json } = await pensar(
			env,
			"Você reúne o time da Peneira (modelagem, marketing e processos) para debater os problemas que o método Taturana apontou numa ideia.",
			`${fichaIdeia(ideia)}\n\nProblemas apontados pelo Taturana:\n${r1.problemas.map((p) => `- ${p}`).join("\n")}\n\n` +
				`Recursos da primeira passada: ${JSON.stringify(r1.recursos)}\n\n` +
				`Quem executa: ${quemExecuta(run)}\n` +
				`Cada time fala uma vez. Se existe saída real (um substituto que não falta junto, um jeito de conseguir o recurso em 30 dias, um passo trocado), refaça os recursos e os passos com a saída. ` +
				`Se não existe, diga que não há e por quê. Não finja solução.\n` +
				`Formato: {"falas":[{"time":"modelagem|marketing|processos","fala":""}],"tem_saida":true,"saida":"","passos":[...],"recursos":[...],"lacunas":[...]}`,
		);
		ideia.debate = (json.falas || []).slice(0, 4);
		if (json.tem_saida && Array.isArray(json.recursos) && json.recursos.length) {
			const r2 = avaliar(json);
			ideia.taturana.rodadas.push({ n: 2, saida: json.saida || "", ...r2 });
			if (!r2.problemas.length) {
				ideia.status = "aprovada";
				ideia.motivo = `Aprovada na segunda passada. ${json.saida || ""} ${motivoAprovacao(r2)}`.trim();
			} else {
				ideia.status = "descartada";
				ideia.motivo = `Descartada. O time propôs: ${(json.saida || "uma saída").replace(/[.\s]*$/, "")}. O Taturana ainda apontou: ${r2.problemas.join(" ")}`;
			}
		} else {
			ideia.status = "descartada";
			ideia.motivo = `Descartada. O Taturana apontou: ${r1.problemas.join(" ")} O time não achou saída. ${json.saida || ""}`.trim();
		}
	}
	return run.ideias.every((x) => x.status !== "em_debate");
}

const EXECUTORES = {
	coleta: etapaColeta,
	pesquisa: etapaPesquisa,
	sintese: etapaSintese,
	ideias: etapaIdeias,
	modelagem: etapaModelagem,
	marketing: etapaMarketing,
	taturana: etapaTaturana,
	debate: etapaDebate,
};

export function novaRodada(id, data, motor, foco = null) {
	return {
		id,
		data,
		motor,
		status: "rodando",
		etapa: "coleta",
		etapas: ETAPAS.map((e) => ({ ...e, status: e.key === "coleta" ? "rodando" : "pendente", em: null })),
		perfil: `Quem executa: ${PERFIL}`,
		foco,
		contagem: { sinais: 0, pautas: 0, ideias: 0, aprovadas: 0, descartadas: 0 },
		inicio: new Date().toISOString(),
		fim: null,
		erros: [],
	};
}

/** Avança a rodada uma vez. Devolve true se mudou algo. */
// Preço por milhão de tokens (ai.google.dev/gemini-api/docs/pricing, lido em 13/12/2026).
// Buscas no Google: 5 mil grátis por mês, depois US$ 14 por mil; a conta abaixo não desconta a franquia.
const PRECO = {
	"gemini-4-hydrogen": { entrada: 1.5, saida: 7.5 },
	"gemini-3.8-flash": { entrada: 0.75, saida: 3.75 },
};

function somarConsumo(run, c) {
	const t = (run.consumo ||= { chamadas: 0, buscas: 0, modelos: {} });
	t.chamadas += c.chamadas;
	t.buscas += c.buscas;
	for (const [m, v] of Object.entries(c.modelos)) {
		const a = (t.modelos[m] ||= { entrada: 0, saida: 0 });
		a.entrada += v.entrada;
		a.saida += v.saida;
	}
	let usd = 0, entrada = 0, saida = 0;
	for (const [m, v] of Object.entries(t.modelos)) {
		const p = PRECO[m] || PRECO["gemini-4-hydrogen"];
		usd += (v.entrada * p.entrada + v.saida * p.saida) / 1e6;
		entrada += v.entrada;
		saida += v.saida;
	}
	const usdBuscas = (t.buscas * 14) / 1000;
	run.custo = {
		usd: Math.round(usd * 1000) / 1000,
		usd_buscas_se_passar_da_franquia: Math.round(usdBuscas * 1000) / 1000,
		tokens_entrada: entrada,
		tokens_saida: saida,
		chamadas: t.chamadas,
		buscas: t.buscas,
	};
}

export async function avancar(env, run) {
	if (run.status !== "rodando") return false;
	const exec = EXECUTORES[run.etapa];
	let terminou = false;
	globalThis.__consumo = { chamadas: 0, buscas: 0, modelos: {} };
	try {
		terminou = await exec(env, run);
	} catch (e) {
		somarConsumo(run, globalThis.__consumo);
		run.erros.push({ etapa: run.etapa, em: new Date().toISOString(), erro: String(e.message).slice(0, 400) });
		if (run.erros.filter((x) => x.etapa === run.etapa).length >= 3) {
			run.status = "falhou";
		}
		return true;
	}
	somarConsumo(run, globalThis.__consumo);
	if (terminou) {
		const i = ETAPAS.findIndex((e) => e.key === run.etapa);
		run.etapas[i].status = "feita";
		run.etapas[i].em = new Date().toISOString();
		const prox = ETAPAS[i + 1];
		run.etapa = prox.key;
		if (prox.key === "fim") {
			run.etapas[i + 1].status = "feita";
			run.etapas[i + 1].em = new Date().toISOString();
			run.status = "pronta";
			run.fim = new Date().toISOString();
			delete run.sinais_brutos;
		} else {
			run.etapas[i + 1].status = "rodando";
		}
	}
	run.contagem.aprovadas = (run.ideias || []).filter((x) => x.status === "aprovada").length;
	run.contagem.descartadas = (run.ideias || []).filter((x) => x.status === "descartada").length;
	return true;
}
