# Contrato de dados da Peneira (o que a página recebe)

GET /api/hoje -> { "pronta": Rodada|null, "rodando": Rodada|null }
  pronta = a rodada mais recente já publicada; rodando = a rodada em andamento agora (mostre o progresso ao vivo).
GET /api/rodadas -> [ { id, data_dia, status, motor, contagem } ]   (arquivo dos dias)
GET /api/rodadas/<id> -> Rodada

Rodada = {
  id: "2026-12-13", data: "2026-12-13", motor: "texto livre sobre quem rodou",
  status: "rodando" | "pronta" | "falhou",
  etapa: "coleta|pesquisa|sintese|ideias|modelagem|marketing|taturana|debate|fim",
  etapas: [ { key, label, status: "pendente|rodando|feita", em: ISO|null } ],   // 9 etapas, em ordem
  contagem: { sinais, pautas, ideias, aprovadas, descartadas },
  leitura: "duas frases do head de pesquisa sobre o dia no mundo",
  pesquisa: [ { agente: "Brasil", pautas: [ { titulo, resumo, sinal, dor, quem_paga, fontes: [ { titulo, url, data? } ] } ] } ],
  dores: [ { dor, por_que_hoje, pautas: [ { titulo, agente, fontes } ] } ],
  ideias: [ Ideia ],
  inicio, fim, erros: [ { etapa, em, erro } ]
}

Ideia = {
  id, titulo, uma_linha, cliente, dor,
  origem: [ { titulo, agente, fontes: [ { titulo, url } ] } ],
  status: "aprovada" | "descartada" | "em_debate" | "em_modelagem",
  motivo: "por que passou ou por que saiu, texto inteiro",
  modelagem: { financas, processos, teste, lucro, investimento_inicial },
  marketing: { redes, midia, presencial, head, canal_inicial: "redes|midia|presencial", comunicavel: bool },
  taturana: { rodadas: [ {
      n: 1|2, saida?: "o que o time propôs no debate (só na rodada 2)",
      metodo: "Taturana v1.26",
      passos: [ { n, passo, recursos: [nomes], marca: "✓"|"?"|"⚠", nota } ],
      recursos: [ { nome, tipo, importancia: "essencial|importante|substituível|opcional", estado: "tem|desconhecido|fraco|falta", troca_vale, chega_a_tempo, nota } ],
      chance: 0.744 | null, palavra: "quase certa|alta|média|baixa|muito baixa" | null,
      conta: [ "forno: 0.99", ... ],          // a multiplicação aberta
      travado_por: [nomes], lacunas: [ { lacuna, dado_que_fecha } ], problemas: [texto], aviso: texto
  } ] },
  debate: [ { time: "modelagem|marketing|processos", fala } ]
}
