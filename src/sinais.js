// Coleta pública de sinais do dia. Só fontes abertas, sem chave: RSS do Google Trends e do
// Google News, notícias da ONU, Hacker News e as páginas mais lidas da Wikipédia.
// Instagram, TikTok, X e YouTube não têm fonte aberta de tendências; ficam de fora até alguém
// pôr uma chave de API, e a página diz isso.

const GN = (q, lang = "en-US", gl = "US", ceid = "US:en") =>
	`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=${lang}&gl=${gl}&ceid=${ceid}`;
const GN_BR = (q) => GN(q, "pt-BR", "BR", "BR:pt-419");

export const FONTES = {
	"trends-br": "https://trends.google.com/trending/rss?geo=BR",
	"trends-us": "https://trends.google.com/trending/rss?geo=US",
	"news-br": "https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=pt-BR&gl=BR&ceid=BR:pt-419",
	"news-br-crise": GN_BR("recuperação judicial OR falência OR fecha lojas when:7d"),
	"news-us": "https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-US&gl=US&ceid=US:en",
	"news-latam": GN("Latin America economy OR Mexico OR Argentina business when:7d"),
	"news-europa": GN("Europe economy OR EU regulation OR industry when:7d"),
	"news-africa": GN("Africa economy OR startup OR agriculture when:7d"),
	"news-asia": GN("Asia economy OR China OR India business when:7d"),
	"news-oceania": GN("Australia OR New Zealand OR Pacific islands economy when:7d"),
	"news-mar": GN("shipping OR ports OR fisheries OR ocean OR maritime when:7d"),
	"news-mundo": "https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-US&gl=US&ceid=US:en",
	"news-falencias": GN("bankruptcy OR shuts down OR layoffs company when:7d"),
	"news-startups": GN("startup raises OR launches new business when:7d"),
	onu: "https://news.un.org/feed/subscribe/en/news/all/rss.xml",
	hn: "https://hnrss.org/frontpage",
};

const ent = (s) =>
	s
		.replace(/<!\[CDATA\[|\]\]>/g, "")
		.replace(/&amp;/g, "&")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/<[^>]+>/g, "")
		.trim();

function lerRSS(xml, fonte, max = 15) {
	const itens = [];
	const re = /<item>([\s\S]*?)<\/item>/g;
	let m;
	while ((m = re.exec(xml)) && itens.length < max) {
		const bloco = m[1];
		const pega = (tag) => {
			const r = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`).exec(bloco);
			return r ? ent(r[1]) : "";
		};
		const titulo = pega("title");
		if (!titulo) continue;
		const trafego = pega("ht:approx_traffic");
		const d = pega("pubDate");
		itens.push({
			fonte,
			titulo: trafego ? `${titulo} (${trafego} buscas)` : titulo,
			url: pega("link"),
			data: d ? new Date(d).toISOString().slice(0, 10) : "",
		});
	}
	return itens;
}

async function wikiTop(lang) {
	const ontem = new Date(Date.now() - 36 * 3600 * 1000);
	const [a, m, d] = [ontem.getUTCFullYear(), String(ontem.getUTCMonth() + 1).padStart(2, "0"), String(ontem.getUTCDate()).padStart(2, "0")];
	const res = await fetch(
		`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/${lang}.wikipedia/all-access/${a}/${m}/${d}`,
		{ headers: { "user-agent": "peneira-bot/0.1 (daily trend reader)" } },
	);
	if (!res.ok) return [];
	const j = await res.json();
	return (j.items?.[0]?.articles || [])
		.filter((x) => !/^(Main_Page|Especial:|Special:|Wikipédia:|Wikipedia:|Página_principal)/.test(x.article))
		.slice(0, 12)
		.map((x) => ({
			fonte: `wiki-${lang}`,
			titulo: `${x.article.replace(/_/g, " ")} (${x.views} visitas ontem)`,
			url: `https://${lang}.wikipedia.org/wiki/${x.article}`,
			data: `${a}-${m}-${d}`,
		}));
}

export async function coletarSinais() {
	const tarefas = Object.entries(FONTES).map(async ([fonte, url]) => {
		try {
			const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (peneira daily reader)" } });
			if (!res.ok) return [];
			return lerRSS(await res.text(), fonte);
		} catch {
			return [];
		}
	});
	tarefas.push(wikiTop("pt").catch(() => []), wikiTop("en").catch(() => []));
	return (await Promise.all(tarefas)).flat();
}
