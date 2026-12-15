// Primeira passada do Taturana sobre as ideias da frota: a regra calcula, nada de IA aqui.
// uso: node scripts/taturana-passada.mjs <ideias.json> <saida.json>
import { readFileSync, writeFileSync } from "node:fs";
import { avaliar } from "../src/taturana.js";
const [, , entrada, saida] = process.argv;
const d = JSON.parse(readFileSync(entrada, "utf8"));
for (const x of d.ideias) {
	const r = avaliar(x.taturana_entrada);
	x.taturana = { rodadas: [{ n: 1, ...r }] };
	console.log(`${x.titulo}: chance ${r.chance} (${r.palavra}) | travado ${r.travado_por.join(",") || "-"} | marcas ${r.passos.map((p) => p.marca).join("")}`);
	for (const p of r.problemas) console.log("   problema:", p);
}
writeFileSync(saida, JSON.stringify(d, null, 1));
