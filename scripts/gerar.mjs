// Gera imagem ou vídeo pela Interactions API da Google.
// uso: node scripts/gerar.mjs <imagem|video> <saida> <aspecto> <arquivo-prompt> [imagem-referencia...]
import { readFileSync, writeFileSync } from "node:fs";
const [, , tipo, saida, aspecto, arqPrompt, ...refs] = process.argv;
const key = process.env.GEMINI_API_KEY;
const prompt = readFileSync(arqPrompt, "utf8").trim();
const modelo = tipo === "video" ? (process.env.VIDEO_MODEL || "gemini-omni-1.2-flash") : (process.env.IMG_MODEL || "gemini-nano-banana-3");
const input = refs.length
	? [...refs.map((r) => ({ type: "image", data: readFileSync(r).toString("base64"), mime_type: r.endsWith(".png") ? "image/png" : "image/jpeg" })), { type: "text", text: prompt }]
	: prompt;
const response_format = tipo === "video"
	? { type: "video", aspect_ratio: aspecto, resolution: process.env.RES || "1080p", duration: process.env.DUR || "10s" }
	: process.env.BG === "transparent"
		? { type: "image", mime_type: "image/png", background: "transparent", aspect_ratio: aspecto, image_size: process.env.SIZE || "2K" }
		: { type: "image", mime_type: "image/jpeg", aspect_ratio: aspecto, image_size: process.env.SIZE || "2K" };
const t0 = Date.now();
const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
	method: "POST",
	headers: { "content-type": "application/json", "x-goog-api-key": key, "Api-Revision": "2026-05-20" },
	body: JSON.stringify({ model: modelo, input, response_format, store: false }),
});
const txt = await res.text();
if (!res.ok) { console.error(`HTTP ${res.status}: ${txt.slice(0, 400)}`); process.exit(1); }
const j = JSON.parse(txt);
const partes = (j.steps || []).filter((s) => s.type === "model_output").flatMap((s) => s.content || []);
const midia = partes.find((c) => c.type === tipo || c.data);
if (!midia?.data) { console.error("sem mídia:", JSON.stringify(j).slice(0, 600)); process.exit(1); }
writeFileSync(saida, Buffer.from(midia.data, "base64"));
console.log(`${saida} ${modelo} ${((Date.now() - t0) / 1000).toFixed(0)}s ${midia.mime_type || ""}`);
