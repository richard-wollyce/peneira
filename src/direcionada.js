// Pesquisa direcionada: alguém informa um nicho ou ideia (até 140 caracteres) e o time inteiro da
// Peneira trabalha só nesse foco. O resultado é privado: só abre com o token do pedido.
//
// Nesta versão não há pagamento nem e-mail. O pedido nasce pela rota de operação
// (POST /api/op/direcionada com ADMIN_TOKEN). Para cobrar, ligue aqui o seu gateway: crie o pedido
// com status "aguardando" e chame confirmar() quando o pagamento for confirmado.

import { novaRodada } from "./pipeline.js";

export const LIMITE_FOCO = 140;
const agora = () => new Date().toISOString();
const aleatorio = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");

export function limparFoco(texto) {
	return String(texto || "")
		.replace(/[\u0000-\u001f<>]/g, " ")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, LIMITE_FOCO);
}

// Sem gateway nesta versão: a página mostra o formulário como desligado.
export const pagamentoLigado = () => false;

async function lerPedido(env, id) {
	return env.DB.prepare("SELECT * FROM pedidos WHERE id = ?").bind(id).first();
}

/** Libera o pedido: cria a rodada privada. Idempotente. */
export async function confirmar(env, pedido, gravarRodada, status = "cortesia") {
	if (pedido.run_id) return pedido;
	const runId = `d-${pedido.id}`;
	const run = novaRodada(runId, agora().slice(0, 10), `Gemini (${env.GEMINI_MODEL || "gemini-4-hydrogen"}) com busca no Google`, pedido.foco);
	run.tipo = "direcionada";
	await gravarRodada(env, run, { tipo: "direcionada", token: pedido.token });
	await env.DB.prepare("UPDATE pedidos SET status = ?, run_id = ?, pago_em = ? WHERE id = ? AND run_id IS NULL")
		.bind(status, runId, agora(), pedido.id)
		.run();
	return { ...pedido, status, run_id: runId };
}

export async function criarPedido(env, { foco }) {
	foco = limparFoco(foco);
	if (foco.length < 8) return { erro: "Escreva o nicho ou a ideia com pelo menos 8 caracteres." };
	const pedido = { id: aleatorio(8), token: aleatorio(16), foco, email: null, status: "cortesia", valor: 0, criado: agora() };
	await env.DB.prepare("INSERT INTO pedidos (id, token, foco, email, status, valor, criado) VALUES (?, ?, ?, ?, ?, ?, ?)")
		.bind(pedido.id, pedido.token, pedido.foco, null, pedido.status, 0, pedido.criado)
		.run();
	return { pedido };
}

/** Situação do pedido, conferindo o token. */
export async function situacao(env, id, token) {
	const p = await lerPedido(env, id);
	if (!p || p.token !== token) return null;
	return p;
}
