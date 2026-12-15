# Gastos de geração: arte do game

Teto do projeto: 30 chamadas de imagem a 2K (US$ 0,05 cada), nenhuma de vídeo. Modelo
`gemini-nano-banana-3` via `scripts/gerar.mjs`. Cada chamada fica registrada aqui, inclusive as que
falharam (contadas como gastas, por segurança). Prompt = `prompts/_estilo.txt` + `prompts/<id>.txt`.

| Hora | Arquivo | Prompt | Aspecto | Fundo | Referências | Status | US$ |
|---|---|---|---|---|---|---|---|
| 13:12 | design/game/gerado/K0.jpg | K0 | 16:9 | opaque |  | ok | 0.05 |
| 13:13 | design/game/gerado/T.png | T | 16:9 | transparent | design/game/gerado/K0.jpg | ok | 0.05 |
| 13:13 | design/game/gerado/M.png | M | 16:9 | transparent | design/game/gerado/K0.jpg design/game/gerado/T.png | erro local antes da API (refs mal passadas), não chamou | 0.00 |
| 13:13 | design/game/gerado/K.png | K | 16:9 | transparent | design/game/gerado/K0.jpg design/game/gerado/T.png | erro local antes da API (refs mal passadas), não chamou | 0.00 |
| 13:13 | design/game/gerado/P.png | P | 16:9 | transparent | design/game/gerado/K0.jpg design/game/gerado/T.png | erro local antes da API (refs mal passadas), não chamou | 0.00 |
| 13:14 | design/game/gerado/P.png | P | 16:9 | transparent | design/game/gerado/K0.jpg design/game/gerado/T.png | ok | 0.05 |
| 13:14 | design/game/gerado/K.png | K | 16:9 | transparent | design/game/gerado/K0.jpg design/game/gerado/T.png | ok | 0.05 |
| 13:14 | design/game/gerado/M.png | M | 16:9 | transparent | design/game/gerado/K0.jpg design/game/gerado/T.png | ok | 0.05 |
| 13:15 | design/game/gerado/F2.jpg | F2 | 16:9 | opaque | design/game/gerado/K0.jpg | ok | 0.05 |
| 13:15 | design/game/gerado/F3.jpg | F3 | 16:9 | opaque | design/game/gerado/K0.jpg | ok | 0.05 |
| 13:15 | design/game/gerado/S.png | S | 16:9 | transparent | design/game/gerado/K0.jpg | ok | 0.05 |
| 13:15 | design/game/gerado/F1.jpg | F1 | 16:9 | opaque | design/game/gerado/K0.jpg | ok | 0.05 |
| 13:15 | design/game/gerado/F4.jpg | F4 | 16:9 | opaque | design/game/gerado/K0.jpg | ok | 0.05 |
| 13:16 | design/game/gerado/M1.png | M1 | 16:9 | transparent | design/game/gerado/K0.jpg design/game/gerado/F1.jpg | ok | 0.05 |
| 13:16 | design/game/gerado/M4.png | M4 | 16:9 | transparent | design/game/gerado/K0.jpg design/game/gerado/F4.jpg | ok | 0.05 |
| 13:16 | design/game/gerado/M5.png | M5 | 16:9 | transparent | design/game/gerado/K0.jpg design/game/gerado/F4.jpg | ok | 0.05 |
| 13:16 | design/game/gerado/M2.png | M2 | 16:9 | transparent | design/game/gerado/K0.jpg design/game/gerado/F2.jpg | ok | 0.05 |
| 13:16 | design/game/gerado/M3.png | M3 | 16:9 | transparent | design/game/gerado/K0.jpg design/game/gerado/F3.jpg | ok | 0.05 |
| 13:17 | design/game/gerado/H9.jpg | H9 | 9:16 | opaque | design/game/gerado/K0.jpg design/game/gerado/T.png design/game/gerado/S.png | ok | 0.05 |
| 13:17 | design/game/gerado/OG.jpg | OG | 16:9 | opaque | design/game/gerado/K0.jpg design/game/gerado/T.png design/game/gerado/S.png | ok | 0.05 |

**Total: 17 chamadas à API, todas ok, 17 × US$ 0,05 = US$ 0,85.** As três linhas "erro local" foram
um erro meu de shell (as referências chegaram como um caminho só); o script parou ao ler o arquivo,
antes do `fetch`, então não houve chamada nem custo. Sobraram 3 das 20 chamadas do teto; nenhuma
foi usada para refazer imagem.

Recortes e cópias web feitos sem chamada: ImageMagick (componentes conexos no alfa) e `cwebp`.
