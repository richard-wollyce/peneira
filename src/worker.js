import { avancar, novaRodada } from "./pipeline.js";
import { coletarSinais } from "./sinais.js";
import { confirmar, criarPedido, LIMITE_FOCO, pagamentoLigado, situacao } from "./direcionada.js";

// A rodada automática começa às 09:00 UTC (06:00 em Brasília). O cron roda a cada minuto e avança
// uma etapa de cada rodada em andamento: a diária e as pesquisas direcionadas.
const HORA_INICIO_UTC = 9;
const motor = (env) => `Gemini (${env.GEMINI_MODEL || "gemini-4-hydrogen"}) com busca no Google`;

const json = (dados, status = 200, extra = {}) =>
	new Response(JSON.stringify(dados), {
		status,
		headers: {
			"content-type": "application/json; charset=utf-8",
			"cache-control": "public, max-age=60",
			"x-robots-tag": "noindex",
			...extra,
		},
	});
const privado = (dados, status = 200, extra = {}) =>
	json(dados, status, { "cache-control": "no-store", ...extra });

async function ler(env, id) {
	const row = await env.DB.prepare("SELECT data, tipo, token FROM runs WHERE id = ?").bind(id).first();
	return row ? { run: JSON.parse(row.data), tipo: row.tipo, token: row.token } : null;
}

async function gravar(env, run, { tipo, token } = {}) {
	await env.DB.prepare(
		`INSERT INTO runs (id, data_dia, status, etapa, motor, data, atualizado, tipo, token)
		 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
		 ON CONFLICT(id) DO UPDATE SET status = ?3, etapa = ?4, data = ?6, atualizado = ?7`,
	)
		.bind(run.id, run.data, run.status, run.etapa, run.motor, JSON.stringify(run), new Date().toISOString(), tipo || "diaria", token || null)
		.run();
}

/** O que a página recebe: a rodada sem os sinais brutos. */
function paraPagina(run) {
	if (!run) return null;
	const { sinais, consumo, ...resto } = run;
	return resto;
}

// Trava de 10 minutos por rodada: com cron a cada minuto e etapas que levam mais de um minuto,
// duas execuções na mesma rodada gravariam uma por cima da outra.
async function travar(env, id) {
	const agora = new Date();
	const limite = new Date(agora.getTime() - 10 * 60 * 1000).toISOString();
	const r = await env.DB.prepare("UPDATE runs SET trava = ? WHERE id = ? AND (trava IS NULL OR trava < ?)")
		.bind(agora.toISOString(), id, limite)
		.run();
	return r.meta?.changes === 1;
}
const destravar = (env, id) => env.DB.prepare("UPDATE runs SET trava = NULL WHERE id = ?").bind(id).run();

async function avancarComTrava(env, id) {
	if (!(await travar(env, id))) return "travada";
	try {
		const reg = await ler(env, id);
		if (!reg || reg.run.status !== "rodando") return reg?.run.status;
		await avancar(env, reg.run);
		await gravar(env, reg.run);
		return `${reg.run.etapa}:${reg.run.status}`;
	} finally {
		await destravar(env, id);
	}
}

async function tique(env) {
	const agora = new Date();
	const hoje = agora.toISOString().slice(0, 10);
	const feitos = [];
	if (!(await ler(env, hoje)) && agora.getUTCHours() >= HORA_INICIO_UTC && env.GEMINI_API_KEY) {
		await gravar(env, novaRodada(hoje, hoje, motor(env)));
	}
	const { results } = await env.DB.prepare(
		"SELECT id FROM runs WHERE status = 'rodando' AND (tipo = 'direcionada' OR id = ?) ORDER BY tipo = 'direcionada' DESC LIMIT 4",
	)
		.bind(hoje)
		.all();
	await Promise.all(results.map(async (r) => feitos.push(`${r.id}=${await avancarComTrava(env, r.id)}`)));
	return feitos.join(" ") || "nada";
}

const DIARIA = "tipo = 'diaria'";

async function api(req, env, url, ctx) {
	const p = url.pathname;
	if (p === "/api/hoje") {
		const row = await env.DB.prepare(
			// No mesmo dia, a edição feita pela frota (com pesquisa na web) vem antes da automática.
			`SELECT data FROM runs WHERE ${DIARIA} AND status = 'pronta' ORDER BY data_dia DESC, (id LIKE '%-frota') DESC, atualizado DESC LIMIT 1`,
		).first();
		const andamento = await env.DB.prepare(
			`SELECT data FROM runs WHERE ${DIARIA} AND status = 'rodando' ORDER BY atualizado DESC LIMIT 1`,
		).first();
		return json({
			pronta: row ? paraPagina(JSON.parse(row.data)) : null,
			rodando: andamento ? paraPagina(JSON.parse(andamento.data)) : null,
			direcionada: { ligada: pagamentoLigado(env), cartao: false, preco: 0, limite: LIMITE_FOCO },
		});
	}
	if (p === "/api/rodadas") {
		const { results } = await env.DB.prepare(
			`SELECT id, data_dia, status, motor, json_extract(data, '$.contagem') AS contagem FROM runs WHERE ${DIARIA} AND status NOT IN ('teste', 'falhou') ORDER BY data_dia DESC, atualizado DESC LIMIT 60`,
		).all();
		return json(results.map((r) => ({ ...r, contagem: JSON.parse(r.contagem || "{}") })));
	}
	const m = p.match(/^\/api\/rodadas\/([\w-]+)$/);
	if (m) {
		const reg = await ler(env, m[1]);
		if (!reg || reg.tipo !== "diaria") return json({ erro: "não achei" }, 404);
		return json(paraPagina(reg.run));
	}

	// ---------------------------------------------------- pesquisa direcionada
	// Sem pagamento nesta versão: o pedido nasce em /api/op/direcionada. A página abre o resultado
	// com o id e o token do pedido.
	const d = p.match(/^\/api\/direcionada\/([a-f0-9]{16})$/);
	if (d) {
		let token = url.searchParams.get("t");
		if (!token) {
			const c = (req.headers.get("cookie") || "").match(/peneira_pedido=([a-f0-9]{16})\.([a-f0-9]{32})/);
			if (c && c[1] === d[1]) token = c[2];
		}
		const ped = await situacao(env, d[1], token);
		if (!ped) return privado({ erro: "não achei" }, 404);
		const reg = ped.run_id ? await ler(env, ped.run_id) : null;
		return privado({
			id: ped.id,
			foco: ped.foco,
			status: ped.status,
			valor: ped.valor,
			rodada: reg && reg.token === ped.token ? paraPagina(reg.run) : null,
		});
	}
	// ---------------------------------------------------- operação (ADMIN_TOKEN)
	if (p.startsWith("/api/op/")) {
		const token = req.headers.get("authorization")?.replace("Bearer ", "");
		if (!env.ADMIN_TOKEN || token !== env.ADMIN_TOKEN) return json({ erro: "sem acesso" }, 401);
		if (p === "/api/op/tique") return privado({ resultado: await tique(env) });
		if (p === "/api/op/sinais") {
			const s = await coletarSinais();
			const porFonte = {};
			for (const x of s) porFonte[x.fonte] = (porFonte[x.fonte] || 0) + 1;
			return privado({ total: s.length, porFonte, exemplo: s.slice(0, 5) });
		}
		// Pesquisa direcionada: { "foco": "..." }. Devolve o link privado do resultado.
		if (p === "/api/op/direcionada" && req.method === "POST") {
			const corpo = await req.json().catch(() => ({}));
			const r = await criarPedido(env, corpo);
			if (r.erro) return privado({ erro: r.erro }, 400);
			const ped = await confirmar(env, { ...r.pedido, run_id: null }, gravar);
			return privado({ id: ped.id, token: ped.token, run: ped.run_id, link: `${url.origin}/?pedido=${ped.id}&t=${ped.token}` });
		}
		if (p === "/api/op/nova" && req.method === "POST") {
			const id = url.searchParams.get("id");
			if (!id) return json({ erro: "id" }, 400);
			await gravar(env, novaRodada(id, new Date().toISOString().slice(0, 10), motor(env)));
			return privado({ ok: id });
		}
		if (p === "/api/op/avancar" && req.method === "POST") {
			return privado({ resultado: await avancarComTrava(env, url.searchParams.get("id")) });
		}
		if (p === "/api/op/importar" && req.method === "POST") {
			const run = await req.json();
			if (!run.id || !run.data) return json({ erro: "id e data" }, 400);
			if (run.tipo !== "direcionada") {
				await gravar(env, run);
				return privado({ ok: run.id });
			}
			// Pesquisa direcionada feita pela frota (sem API da Google): fica privada, com pedido e token.
			const pid = run.id.replace(/^d-/, "");
			const token = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
			await gravar(env, run, { tipo: "direcionada", token });
			await env.DB.prepare(
				"INSERT INTO pedidos (id, token, foco, email, status, valor, run_id, criado, pago_em, aviso_resultado) VALUES (?, ?, ?, NULL, 'cortesia', 0, ?, ?, ?, 'importada')",
			)
				.bind(pid, token, run.foco || "", run.id, new Date().toISOString(), new Date().toISOString())
				.run();
			return privado({ ok: run.id, link: `${url.origin}/?pedido=${pid}&t=${token}` });
		}
	}
	return json({ erro: "rota desconhecida" }, 404);
}

export default {
	async fetch(req, env, ctx) {
		const url = new URL(req.url);
		if (url.pathname.startsWith("/api/")) {
			try {
				return await api(req, env, url, ctx);
			} catch (e) {
				return privado({ erro: String(e.message) }, 500);
			}
		}
		return env.ASSETS.fetch(req);
	},
	async scheduled(evento, env, ctx) {
		ctx.waitUntil(tique(env).catch((e) => console.error("tique", e)));
	},
};
