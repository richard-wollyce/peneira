// A conta do método Taturana v1.26 (Felipe Ferreira Fontes, taturana.me), §18.2 e §21.
// Portada linha a linha do código publicado na skill do método. No método, a conta é da regra:
// a IA estima os estados dos recursos, este arquivo calcula. Nada aqui chama IA.
//
// O que é nosso e não do método: a regra de veredito em `veredito()`, que decide quando uma
// ideia volta para o time. Está separada para que fique claro onde termina o Taturana.

export const VERSAO = "Taturana v1.26";

// Chance de faltar, por estado (convenção do método, §4, ainda não calibrada com dados reais).
export const P = { tem: 0.01, desconhecido: 0.06, fraco: 0.2, falta: 0.5 };

export const TIPOS = [
	"insumo", "utensílio", "infraestrutura", "conhecimento", "habilidade", "tempo", "atenção",
	"motivação", "dinheiro", "acesso", "relação", "informação", "condição", "papel",
];

const trava = (r) => r.importancia === "essencial" && !r.troca_vale;

/** Chance de nenhum recurso essencial faltar (§18.2). */
export function caminho(recursos) {
	const presos = recursos
		.filter((r) => trava(r) && r.estado === "falta" && r.chega_a_tempo === false)
		.map((r) => r.nome);
	if (presos.length) return { travado_por: presos };

	const eventos = new Map();
	for (const r of recursos) {
		const chave = r.grupo || `so:${r.nome}`;
		if (!eventos.has(chave)) eventos.set(chave, []);
		eventos.get(chave).push(r);
	}
	let chance = 1;
	const conta = [];
	for (const rs of eventos.values()) {
		if (rs.some(trava)) {
			const p = Math.max(...rs.map((r) => P[r.estado] ?? P.desconhecido));
			chance *= 1 - p;
			conta.push(`${rs.map((r) => r.nome).join(" + ")}: ${(1 - p).toFixed(2)}`);
		}
	}
	return { nenhum_essencial_faltar: Math.round(chance * 1000) / 1000, conta };
}

/** §21.3 (proposta): a palavra da chance, escolhida pela regra. */
export function palavra(chance) {
	if (chance >= 0.95) return "quase certa";
	if (chance >= 0.8) return "alta";
	if (chance >= 0.5) return "média";
	if (chance >= 0.2) return "baixa";
	return "muito baixa";
}

/** Marca do passo pela pior marca dos recursos que ele usa (§23.2). */
export function marcaDoPasso(passo, recursos) {
	const usados = recursos.filter((r) => (passo.recursos || []).includes(r.nome));
	const altoRisco = usados.some(
		(r) => trava(r) && (r.estado === "falta" || r.estado === "fraco") && r.chega_a_tempo === false,
	);
	if (altoRisco || passo.trava) return "⚠";
	const duvida = usados.some((r) => r.estado === "desconhecido") || passo.duvida;
	return duvida ? "?" : "✓";
}

/** Normaliza o que a IA estimou: só entram estados e importâncias que o método conhece. */
export function limpar(recursos) {
	const estados = Object.keys(P);
	const imps = ["essencial", "importante", "substituível", "opcional"];
	return (recursos || [])
		.filter((r) => r && r.nome)
		.map((r) => ({
			nome: String(r.nome).slice(0, 80),
			tipo: TIPOS.includes(r.tipo) ? r.tipo : "informação",
			importancia: imps.includes(r.importancia) ? r.importancia : "importante",
			estado: estados.includes(r.estado) ? r.estado : "desconhecido",
			troca_vale: Boolean(r.troca_vale),
			chega_a_tempo: r.chega_a_tempo === false ? false : r.chega_a_tempo === true ? true : null,
			grupo: r.grupo ? String(r.grupo).slice(0, 40) : null,
			nota: r.nota ? String(r.nota).slice(0, 240) : "",
		}));
}

/**
 * Avalia uma rodada. Devolve a trilha marcada, a conta aberta e os problemas que mandam a ideia
 * de volta ao time. A regra dos problemas é nossa (ver topo do arquivo).
 */
export function avaliar({ recursos, passos, lacunas }) {
	const rs = limpar(recursos);
	const ps = (passos || []).slice(0, 8).map((p, i) => ({
		n: i + 1,
		passo: String(p.passo || "").slice(0, 200),
		recursos: Array.isArray(p.recursos) ? p.recursos : [],
		marca: marcaDoPasso(p, rs),
		nota: p.nota ? String(p.nota).slice(0, 240) : "",
	}));
	const c = caminho(rs);
	const problemas = [];
	if (c.travado_por) {
		for (const nome of c.travado_por)
			problemas.push(`Recurso essencial em falta, sem troca e sem chegar a tempo: ${nome}.`);
	} else if (c.nenhum_essencial_faltar < 0.5) {
		problemas.push(
			`Chance ${palavra(c.nenhum_essencial_faltar)} de nenhum recurso essencial faltar (${Math.round(
				c.nenhum_essencial_faltar * 100,
			)}% pela conta do método).`,
		);
	}
	for (const p of ps)
		if (p.marca === "⚠") problemas.push(`Passo ${p.n} de alto risco: ${p.passo.replace(/[.\s]*$/, "")}.`);
	return {
		metodo: VERSAO,
		recursos: rs,
		passos: ps,
		chance: c.nenhum_essencial_faltar ?? null,
		palavra: c.nenhum_essencial_faltar != null ? palavra(c.nenhum_essencial_faltar) : null,
		conta: c.conta || [],
		travado_por: c.travado_por || [],
		lacunas: (lacunas || []).slice(0, 6),
		problemas,
		aviso: "Estados estimados pelos agentes, não confirmados por uma pessoa. Modelo pra pensar, não previsão.",
	};
}
