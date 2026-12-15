// Monta a rodada feita pela frota (agentes Claude com pesquisa na web) no formato do contrato,
// roda a segunda passada do Taturana sobre o debate e grava o JSON pronto para importar.
// uso: FOCO="..." PERFIL="..." node scripts/montar-direcionada.mjs <pasta> <id> <saida.json>
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { avaliar } from "../src/taturana.js";
import { ETAPAS } from "../src/pipeline.js";

const [, , pasta, id, saida] = process.argv;
const ler = (f) => JSON.parse(readFileSync(join(pasta, f), "utf8"));

const pesquisa = readdirSync(pasta)
	.filter((f) => /^pesquisa-.*\.json$/.test(f))
	.map((f) => ler(f));
const base = ler("ideias.json");
const debate = ler("debate.json");

const aprovacao = (r) => {
	const q = r.passos.filter((p) => p.marca === "?").length;
	return `Nenhum passo de alto risco. Chance ${r.palavra} de nenhum recurso essencial faltar (${Math.round(r.chance * 100)}% pela conta do método)${q ? `, com ${q} passo(s) que ainda falta saber` : ""}.`;
};

const ideias = base.ideias.map((x, i) => {
	const r1 = avaliar(x.taturana_entrada);
	const ideia = {
		id: `${id}-${i + 1}`,
		titulo: x.titulo,
		categoria: x.categoria || null,
		uma_linha: x.uma_linha,
		cliente: x.cliente,
		dor: x.dor,
		origem: x.origem,
		modelagem: x.modelagem,
		marketing: x.marketing,
		taturana: { rodadas: [{ n: 1, ...r1 }] },
	};
	if (!r1.problemas.length) {
		ideia.status = "aprovada";
		ideia.motivo = `Aprovada na primeira passada. ${aprovacao(r1)}`;
		return ideia;
	}
	const d = debate.find((y) => y.indice === i);
	ideia.debate = d?.falas || [];
	if (d?.tem_saida) {
		const r2 = avaliar(d);
		ideia.taturana.rodadas.push({ n: 2, saida: d.saida, ...r2 });
		if (!r2.problemas.length) {
			ideia.status = "aprovada";
			ideia.motivo = `Voltou para o time e passou na segunda passada. ${d.saida} ${aprovacao(r2)}`;
		} else {
			ideia.status = "descartada";
			ideia.motivo = `Descartada na segunda passada. O time propôs: ${d.saida} O Taturana ainda apontou: ${r2.problemas.join(" ")}`;
		}
	} else {
		ideia.status = "descartada";
		ideia.motivo = `Descartada. O Taturana apontou: ${r1.problemas.join(" ")} O time não achou saída: ${d?.saida || "sem proposta."}`;
	}
	return ideia;
});

const agora = new Date().toISOString();
const run = {
	id,
	data: id.slice(0, 10),
	motor: "Frota Ulpia: agentes Claude com pesquisa na web, conta do Taturana em código",
	tipo: "direcionada",
	foco: process.env.FOCO || null,
	perfil: process.env.PERFIL || null,
	status: "pronta",
	etapa: "fim",
	etapas: ETAPAS.map((e) => ({ ...e, status: "feita", em: agora })),
	contagem: {
		sinais: pesquisa.reduce((n, p) => n + p.pautas.reduce((m, x) => m + (x.fontes?.length || 0), 0), 0),
		pautas: pesquisa.reduce((n, p) => n + p.pautas.length, 0),
		ideias: ideias.length,
		aprovadas: ideias.filter((x) => x.status === "aprovada").length,
		descartadas: ideias.filter((x) => x.status === "descartada").length,
	},
	leitura: base.leitura,
	pesquisa: pesquisa.map((p) => ({ agente: p.agente, pautas: p.pautas })),
	dores: base.dores,
	ideias,
	inicio: agora,
	fim: agora,
	erros: [],
};
writeFileSync(saida, JSON.stringify(run));
for (const x of ideias) console.log(`${x.status.padEnd(10)} ${x.titulo}: ${x.motivo.slice(0, 160)}`);
console.log(run.contagem);
