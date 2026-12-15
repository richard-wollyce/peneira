# Peneira: direção visual

Uma direção, decidida. Substitui a página de jornal (Fraunces, papel creme, réguas, SVG do ciclo e a
peneira desenhada em canvas). O que fica da página atual é o dado: a API, o placar, o dossiê e o
arquivo.

Legenda de verificação usada neste documento: **[rodei]** executado nesta máquina, **[li a fonte]**
lido no código do projeto, **[li a documentação]** conferido em busca na web hoje, **[de memória]**
não conferido, conferir antes de depender disso.

---

## 1. Conceito

1. A página é uma peneira de verdade: aro de madeira curvada, malha de arame de latão, filmada no
   escuro com uma única luz quente de cima, como um objeto de estúdio e não uma ilustração.
2. As ideias são grãos: os do mundo chegam misturados (sementes, casca, pedrinhas, contas de vidro
   âmbar), caem na malha, a peneira balança, e só os grãos âmbar pequenos atravessam e acendem na luz.
3. O scroll é o tempo do filme: descer a página despeja os sinais, enche a malha, balança, deixa
   passar poucos e para com os que ficaram em cima, cada um com o motivo escrito.

O grão que passa brilha porque a luz atravessa vidro âmbar. O que fica é fosco porque é casca e
pedra. A diferença entre aprovada e descartada é material e luz, não um selo colorido.

---

## 2. Sistema visual

### Paleta (5 cores)

| Nome | Hex | Uso |
|---|---|---|
| Fuligem | `#0E0C0A` | fundo da página inteira, cor do escuro do vídeo |
| Palha | `#ECE3D0` | texto, números grandes, linhas finas a 18% |
| Latão | `#A98142` | o aro e a malha; fios, bordas de cartão, botão secundário |
| Brilho | `#F2B950` | só o que passou: grão aprovado, contador "aprovadas", marca ✓, botão principal |
| Ferrugem | `#B5523A` | só o que ficou: "descartada", marca ⚠ |

Derivados, não cores novas: superfície de cartão = Palha a 5% sobre Fuligem (≈ `#191613`); texto
secundário = Palha a 62%; marca `?` = Palha a 62%.

Por que funciona: o vídeo vai ser quase todo Fuligem, Latão e Brilho, então a interface usa as
mesmas cores que a câmera vê, e o cartão parece feito do mesmo material da cena. Brilho aparece pouco
e por isso o olho vai direto ao que passou. Ferrugem contra Fuligem dá cerca de 3,8:1 **[de
memória, calcular no build]**: serve para ícone e palavra em corpo grande, nunca para parágrafo.

Fora, por regra: violeta, azul elétrico, gradiente de "IA", verde e vermelho de semáforo.

### Tipografia

- **Familjen Grotesk** (variável, 400 a 700), títulos e texto. Licença OFL, está no Google Fonts e
  no Fontsource, dá para servir do próprio domínio **[li a documentação]**. Grotesca sueca com
  terminais cortados e um desenho quente nas curvas: em 44 px num celular, branca sobre o escuro,
  lembra cartela de título de documentário e não template de startup. Não é Inter, não é Geist, não
  é serifa editorial, que era o problema do jornal.
- **IBM Plex Mono** (400 e 600), só para números e dado: contadores, a conta da Taturana
  (`0,99 × 0,94 × 0,80 = 74%`), horários das etapas, marcas ✓ ? ⚠. Algarismos de largura fixa fazem
  o contador rolar sem tremer. Os arquivos já estão em `public/fonts/` **[li a fonte]**.
- Fraunces sai do projeto.

Escala no celular (375): h1 44/46 px peso 600, espaçamento −0,02em; h2 32/36; corpo 17/26 peso 400;
número de contador 56 px Plex Mono 400; rótulo 12 px Plex Mono caixa alta +0,08em.

### Grão e textura

- O grão vem do filme. Os prompts pedem "fine 35mm film grain"; nada de ruído gerado por cima do
  vídeo.
- Nas seções sem vídeo, uma textura de ruído estática, PNG 256×256 em tons de cinza, repetida, a 5%
  de opacidade com `mix-blend-mode: overlay`. Não anima: ruído animado em tela inteira custa bateria
  e grita "efeito".
- Nada de papel, réguas, colunas de jornal ou bordas tracejadas.

### Luz

Uma luz só, quente (tungstênio, uns 3200 K), de cima e um pouco à esquerda, caindo rápido para o
preto. Contraluz leve que acende a poeira no ar. Sombras pretas de verdade, sem preencher. É a luz
de Chef's Table e de foto de produto de relojoaria, não a luz de banco de imagens.

### Materiais

- Peneira: aro de madeira de freixo curvada, clara e gasta, com costura de cobre; malha de arame de
  latão trançado à mão, quadrados de uns 3 mm, um pouco irregular. Diâmetro de uns 40 cm.
- Grãos que passam: contas pequenas de vidro âmbar e sementes douradas translúcidas, 2 mm.
- Grãos que ficam: casca de café, pedrinhas cinza, sementes grandes foscas, lascas de madeira,
  4 a 8 mm.
- Chão embaixo: pedra ardósia escura, levemente úmida, para os grãos âmbar refletirem.

### Como a interface fica em cima do vídeo sem parecer barata

1. **Sobre vídeo em movimento só vai texto.** Nunca cartão, nunca vidro fosco, nunca caixa com
   blur. Abaixo do texto, uma faixa de escurecimento: gradiente de Fuligem 0% para 85% nos 45% de
   baixo da tela. O texto fica sempre no terço de baixo, onde o vídeo já é escuro por composição.
2. **Cartões só aparecem quando o vídeo acaba.** O palco do filme solta a tela, o fundo continua
   Fuligem, e aí entram os cartões: superfície derivada, borda de 1 px Latão a 22%, um realce de
   1 px Palha a 6% no topo (a luz de cima batendo na quina), raio de 6 px, sem sombra projetada.
3. **O cartão carrega um pedaço da foto.** Cada ideia do placar leva um recorte de 72×72 da still
   "aprovadas" ou "descartadas", então o placar é visualmente a continuação do filme.
4. **Um botão principal só:** fundo Brilho, texto Fuligem, peso 600, 52 px de altura. O secundário é
   texto Palha com sublinhado Latão que se desenha no hover.

---

## 3. Roteiro do scroll (celular primeiro, 375 de largura)

Topo fixo em todas as telas: "Peneira" à esquerda (Familjen 600, 17 px), à direita um rótulo vivo em
Plex Mono, vindo de `etapas`: `RODADA DE HOJE · 6/9` quando há rodada em andamento, `PUBLICADA 09:00`
quando está pronta. Fundo transparente sobre o vídeo, Fuligem a 90% depois dele.

### Batida 0 a 4: o palco do filme (hero, preso, 500 svh de scroll)

Um `<section>` alto com um palco `position: sticky` de 100 svh dentro. O canvas desenha o quadro que
corresponde à posição do scroll. Scroll nativo, nada captura a roda nem o dedo. Os números vêm de
`/api/hoje` (`contagem`); os do exemplo são da rodada de 13/12.

| Batida | Scroll | O que o vídeo mostra | Texto (terço de baixo) | Movimento do texto |
|---|---|---|---|---|
| 0. Abertura | 0 a 8% | Peneira vazia no escuro, luz de cima, poeira parada. Os primeiros grãos entram pelo alto do quadro. | Rótulo `13 DE DEZEMBRO · 06H`. h1 **Todo dia, ideias na peneira. Algumas passam.** Linha de fato: *Hoje os agentes leram 1.284 sinais em 18 fontes.* Botão **Ver o placar de hoje** (vai para `#placar`). | Entra uma vez no carregamento: sobe 12 px e aparece em 700 ms. Esta tela é um hero completo parado; quem não rolar já entendeu. |
| 1. O mundo | 8 a 30% | Chuva de grãos misturados caindo na malha, cada vez mais densa. | Contador grande `1.284` + *sinais lidos hoje*. Abaixo: *Dez agentes leem o Brasil, as Américas, a Europa, a África, a Ásia, a Oceania, o mar e a internet.* | O texto da batida anterior sai para cima em 300 ms; este entra no lugar. O contador rola de 0 ao número ligado ao scroll, não ao relógio. |
| 2. A malha cheia | 30 a 52% | A chuva para. Monte de grãos sobre a malha, a luz rasante mostrando a textura. | `11` *dores de quem pagaria por uma solução*. `4` *ideias de negócio, com cliente, preço e custo*. | Dois números empilhados, o segundo aparece quando o primeiro termina de contar. |
| 3. A balançada | 52 a 78% | A peneira balança em golpes curtos. Os grãos âmbar caem pela malha como riscos de luz. | **O método Taturana decide quem passa.** *Cada passo da ideia leva uma marca: ✓ segue, ? falta saber, ⚠ alto risco. O código multiplica a chance à vista.* | Texto fixo durante a balançada inteira; as três marcas acendem uma por vez, cada uma num terço deste trecho. |
| 4. O resultado | 78 a 100% | A peneira para. Embaixo, na ardósia, poucos grãos âmbar acesos. Em cima, a casca e as pedras paradas. | `2` em Brilho *passaram*. `2` em Ferrugem *ficaram, com o motivo escrito*. Link **Abrir o placar**. | Os dois números chegam juntos. Nos últimos 8% nada muda: o quadro final fica parado antes de o palco soltar. |

Regras do palco: cada troca de texto leva metade do trecho e segura a outra metade; nada pisca,
nada quica; o texto final de cada batida está no HTML na posição certa, legível sem script.

Em telas largas (≥ 900 px) o mesmo palco usa o vídeo 16:9, a peneira fica à direita do quadro, e o
texto sobe para a coluna esquerda, alinhado à margem do `.wrap`.

### Seção 5: Leitura do dia (1 tela)

- Fundo: Fuligem com a textura estática.
- Rótulo `O QUE O MUNDO DISSE HOJE`. A `leitura` do head de pesquisa em corpo 22/32, Palha, sem aspas
  decorativas. Abaixo, as `dores` como lista: a dor em 17 px peso 600, o `por_que_hoje` em Palha 62%.
- Link **Ver as 11 pautas e as fontes** abre a lista de `pesquisa` por agente (o `desenharPesquisa`
  atual, restilizado como acordeão).
- Sem movimento por scroll.

### Seção 6: Os quatro times (2 telas no celular)

- Quatro blocos empilhados. Cada bloco: still 3:4 na largura toda (343 px), embaixo o nome do time em
  h3 e uma frase. A still é a foto do bloco, sem legenda.
  - **Pesquisa** (still 1): *Dez agentes leem o planeta e trazem pautas com fonte.*
  - **Modelagem** (still 2): *Cada dor vira negócio com cliente, preço, custo e um teste curto.*
  - **Marketing** (still 3): *Decide por onde a ideia chega às pessoas. Ideia que ninguém explica em
    uma frase leva anotação.*
  - **Processos e Taturana** (still 4): *Cada ideia vira uma trilha de passos com marca. Método de
    Felipe Fontes, taturana.me.*
- Hover e toque: a foto aproxima 1,03 dentro da moldura. Nada entra animado com o scroll.

### Seção 7: Quando a Taturana acha problema (1 tela)

- Fundo: still 5 (macro da malha) em tela cheia, escurecida a 60% nos dois terços de baixo.
- Substitui o diagrama SVG do ciclo. Três linhas numeradas em Plex Mono, texto em Familjen:
  1. *Tudo segue: a ideia entra no placar como aprovada.*
  2. *Dúvida ou risco: volta ao time, que debate e propõe uma saída.*
  3. *A saída passa de novo pela Taturana. Sem saída, a ideia sai com o motivo por extenso.*
- Um exemplo real puxado da rodada: a `conta` de uma ideia aprovada, escrita como multiplicação em
  Plex Mono (`0,99 × 0,94 × 0,80 = 74% · chance média`).
- Uma linha pequena, obrigatória enquanto vale o modo demonstração: *Os estados dos recursos são
  estimativas da IA.*

### Seção 8: Placar do dia (1 a 2 telas, cresce com o número de ideias)

- Filtro em três botões: `Todas` · `Passaram` · `Ficaram`.
- Cada ideia é um cartão (regras da seção 2): recorte 72×72 da still 6 ou 7 à esquerda, título em
  17/22 peso 600, `uma_linha` em Palha 62%, a palavra da chance (`média`, `alta`) e a porcentagem em
  Plex Mono. Descartadas mostram as duas primeiras linhas do `motivo` direto no cartão.
- Tocar abre o **dossiê** como folha que sobe de baixo (`<dialog>` atual, 92 svh, cantos de cima com
  12 px), com a trilha da Taturana: cada passo numa linha com sua marca, os recursos, a conta, as
  lacunas e o debate.

### Seção 9: Arquivo e rodapé (1 tela)

- Lista das edições de `/api/rodadas`: data, `2 de 4 passaram`, e uma barra fina com a proporção
  (Brilho sobre Latão a 22%).
- Rodapé: motor da rodada, aviso sobre o Taturana (uso com permissão de Felipe Fontes), link para
  taturana.me. Uma linha.

---

## 4. Prompts de geração

Fluxo: gerar primeiro a still-mãe (prompt S0) com Gemini/Imagen, aprovar, e usar essa imagem como
primeiro quadro dos vídeos no Veo (imagem para vídeo). Assim peneira, luz e grãos são os mesmos em
tudo. O Veo 3 e 3.1 fazem 8 s em 16:9 e 9:16, aceitam imagem inicial, e o 3.1 aceita também quadro
final **[de memória, conferir na documentação da API antes de rodar]**. O Veo gera áudio: descartar
com `-an` na extração.

Campo de prompt negativo para todos (Veo tem `negativePrompt`; Imagen idem **[de memória]**):

```
text, letters, numbers, watermark, logo, hands, people, faces, cartoon, illustration, 3D render look, CGI plastic, blue light, purple light, neon, lens flare streaks, cuts, scene change, camera shake, fast motion, slow motion speed ramp, blurry subject
```

Bloco de estilo comum (já embutido em cada prompt abaixo):
*shot on medium-format digital, single warm tungsten key light from above and slightly left, deep
black background, fast falloff into darkness, faint dust in the air catching the light, fine 35mm
film grain, palette of soot black, aged brass, amber and straw, photorealistic, no text*.

### S0. Still-mãe (9:16 e 16:9)

```
A traditional round hand sieve suspended in darkness, seen from a low three-quarter angle slightly below the rim. Pale bent ash-wood rim, worn, stitched with thin copper wire. The mesh is hand-woven brass wire, small square holes about 3 mm, slightly irregular, catching the light as fine gold lines. The sieve is empty. Below it, a dark wet slate surface fades into black. Shot on medium-format digital with a 90mm lens at f/5.6, single warm tungsten key light from above and slightly left, deep black background, fast falloff into darkness, faint dust in the air catching the light, fine 35mm film grain, palette of soot black, aged brass, amber and straw, photorealistic, quiet and premium like a luxury watch product photograph. No text, no people, no hands.
```

Gerar em 9:16 (celular) e em 16:9 (tela larga; no 16:9 a peneira fica no terço direito, com espaço
escuro vazio à esquerda).

### V1. A peneirada: vídeo principal para scrub, 9:16, 8 s

Imagem inicial: S0 9:16.

```
Locked-off camera, no camera movement at all, 90mm lens, low three-quarter angle on a round hand sieve with a bent ash-wood rim and hand-woven brass wire mesh, suspended in darkness above a dark wet slate surface. Single warm tungsten key light from above-left, deep black background, faint dust glowing in the beam, fine 35mm film grain, photorealistic.
0 to 2 seconds: the sieve hangs still, then the first grains start falling into frame from above.
2 to 4 seconds: a steady rain of mixed grains lands on the mesh and piles up: coffee husks, small grey pebbles, large matte seeds, wood chips, and tiny translucent amber glass beads that glow when the light passes through them.
4 to 6.5 seconds: the rain stops and the sieve shakes side to side in short, firm, rhythmic motions. Only the tiny amber beads fall through the mesh, as thin glowing streaks dropping into the dark, and land scattered on the slate below, glowing softly.
6.5 to 8 seconds: the sieve comes to rest. The dust settles in the light. A few amber beads glow on the slate below; the husks, pebbles and large seeds stay on the mesh, matte and still.
Real-world physics, natural speed, one continuous shot, no cuts, no text.
```

Por que está escrito assim: câmera travada e uma ação só por trecho, porque scrub para trás precisa
parecer o mesmo filme rodando ao contrário; a ação em quatro tempos casa com as batidas 1 a 4 do
roteiro; os grãos que passam são os menores e os únicos translúcidos, então a física e a metáfora
dizem a mesma coisa.

Se o Veo não segurar a física nos 8 s (provável na primeira tentativa **[palpite]**), dividir em
dois vídeos: V1a (0 a 4 s, a chuva, estendida para 8 s) e V1b (a balançada e o resultado, 8 s), com
o último quadro de V1a como imagem inicial de V1b. Concatenar com ffmpeg. O scrub fica com 16 s de
material e mais quadros por batida.

### V2. A peneirada, 16:9, 8 s

Imagem inicial: S0 16:9. Mesmo texto de V1, trocando a primeira frase por:

```
Locked-off camera, no camera movement at all, 50mm lens, wide horizontal frame, the sieve placed in the right third of the frame with empty black space on the left, low three-quarter angle on a round hand sieve...
```

### V3. Brasa: vídeo em loop para o fundo do placar e do arquivo, 16:9 e 9:16, 8 s

Imagem inicial e final iguais (still 6, "aprovadas"), para o loop fechar sem emenda.

```
Extreme macro, 100mm macro lens at f/4, very slow push-in of a few millimetres over eight seconds, a handful of tiny translucent amber glass beads resting on dark wet slate, each one glowing from a single warm tungsten light above, soft caustic light patterns on the stone around them, a few specks of dust drifting slowly through the beam, deep black surroundings, fine 35mm film grain, photorealistic. Calm, nearly still, no new objects enter, the last frame matches the first frame. No text, no people.
```

Uso: atrás do topo da seção do placar, 40% de opacidade, em loop, pausado fora da tela, com botão de
pausa (passa de 5 s).

### Stills (Gemini image / Imagen)

Formatos que o Imagen aceita: 1:1, 3:4, 4:3, 9:16, 16:9 **[de memória]**. Os cartões dos times
usam 3:4.

**S1. Pesquisa, 3:4**
```
A heap of mixed grains from many places poured onto dark wet slate: coffee husks, rice, black beans, small grey pebbles, wood chips, dried leaves, tiny translucent amber glass beads among them. Some grains still falling from above, frozen mid-air. Shot from 45 degrees above with a 100mm macro lens at f/8, single warm tungsten key light from above-left, deep black background, fast falloff, faint dust in the beam, fine 35mm film grain, palette of soot black, aged brass, amber and straw, photorealistic, no text, no people.
```

**S2. Modelagem, 3:4**
```
An old brass balance scale on dark wet slate. One pan holds a small pile of tiny translucent amber glass beads glowing in the light; the other pan holds three small brass counterweights. The beam sits level. Shot at eye level with a 100mm macro lens at f/5.6, single warm tungsten key light from above-left, deep black background, fast falloff, fine 35mm film grain, palette of soot black, aged brass, amber and straw, photorealistic, no text, no numbers engraved, no people.
```

**S3. Marketing, 3:4**
```
A single tiny amber glass bead resting on dark wet slate, lit by one narrow warm beam from above. The light passes through the bead and throws a long golden caustic streak across the stone, reaching far into the dark. Shot low, almost at surface level, with a 100mm macro lens at f/2.8, shallow depth of field, deep black background, fine 35mm film grain, palette of soot black, amber and straw, photorealistic, no text, no people.
```

**S4. Processos e Taturana, 3:4**
```
Extreme macro of hand-woven brass wire mesh, the wires crossing in small irregular squares, worn and slightly bent. One tiny amber glass bead sits half through a single hole, caught at the moment of passing; a larger matte coffee husk rests on the mesh beside it. Shot from above at a slight angle with a 100mm macro lens at f/8, single warm tungsten key light raking from the left so every wire throws a shadow, deep black below the mesh, fine 35mm film grain, palette of soot black, aged brass, amber and straw, photorealistic, no text.
```

**S5. A malha, fundo da seção da Taturana, 9:16**
```
Abstract macro of hand-woven brass wire mesh filling the whole frame, seen from above, wires crossing in small slightly irregular squares, raking warm tungsten light from the upper left, the lower two thirds falling into deep shadow, faint dust on the wires, fine 35mm film grain, palette of soot black and aged brass, photorealistic, no objects on the mesh, no text.
```

**S6. Aprovadas, 1:1**
```
Below a sieve, on dark wet slate, a few tiny translucent amber glass beads lie scattered and glowing warmly, each with a small golden reflection on the wet stone. Out of focus at the top edge of the frame, the underside of a brass wire mesh. Shot with a 100mm macro lens at f/4, single warm tungsten light from above, deep black surroundings, fine 35mm film grain, palette of soot black, amber and straw, photorealistic, calm, no text.
```

**S7. Descartadas, 1:1**
```
Top-down macro of what stays on a brass wire sieve after sifting: matte coffee husks, small grey pebbles, large dull seeds and wood chips resting on the woven brass mesh, a light dusting of fine powder on them. Cooler, dimmer side light than the rest of the series, but still a single warm tungsten source from the left, deep black gaps between the wires, fine 35mm film grain, palette of soot black, aged brass and straw, photorealistic, quiet and honest, not sad, no text.
```

**S8. Imagem de compartilhamento (OG), 16:9, recortada para 1200×630**
```
A round hand sieve with a pale bent ash-wood rim and hand-woven brass wire mesh, suspended in darkness in the right third of a wide frame, mid-shake. Tiny amber glass beads fall through the mesh as thin glowing streaks onto dark wet slate below, while matte husks and pebbles stay on top. Large empty black space on the left. Shot with a 50mm lens at f/5.6, single warm tungsten key light from above-left, faint dust glowing in the beam, fine 35mm film grain, palette of soot black, aged brass, amber and straw, photorealistic, cinematic, no text, no logo.
```

O nome "Peneira" entra na OG depois, em Familjen Grotesk, composto no build sobre o espaço preto da
esquerda (gerador de imagem escreve texto mal; aqui o texto é nosso).

---

## 5. Plano técnico do build

### Arquivos

```
public/media/hero/m/0001.webp … 0096.webp     9:16, 540×960   (celular)
public/media/hero/d/0001.webp … 0120.webp     16:9, 1280×720  (≥ 900 px)
public/media/hero/m-poster.avif, d-poster.avif primeiro quadro, LCP
public/media/hero/batida-1..4.avif             quadro final de cada batida (movimento reduzido)
public/media/stills/*.avif + *.webp            S1 a S7, 750 px de largura (2x do celular)
public/media/brasa-9x16.mp4, brasa-16x9.mp4   V3, H.264, sem áudio
public/og.jpg                                  1200×630
```

### Extração (ffmpeg e cwebp estão instalados **[rodei]**; o ffmpeg daqui não tem libwebp, tem libsvtav1 **[rodei]**)

```bash
# 1. Normalizar o vídeo do Veo: sem áudio, quadros fixos, cor travada
ffmpeg -i v1-9x16.mp4 -an -vf "fps=12,scale=540:960:flags=lanczos" -q:v 2 /tmp/m/%04d.png
ffmpeg -i v2-16x9.mp4 -an -vf "fps=15,scale=1280:720:flags=lanczos" -q:v 2 /tmp/d/%04d.png

# 2. WebP com cwebp (decodifica rápido no Safari do iPhone, que é onde vai ser mostrado)
for f in /tmp/m/*.png; do cwebp -q 62 -m 6 -sharp_yuv "$f" -o "public/media/hero/m/$(basename "${f%.png}").webp"; done
for f in /tmp/d/*.png; do cwebp -q 66 -m 6 -sharp_yuv "$f" -o "public/media/hero/d/$(basename "${f%.png}").webp"; done

# 3. Pôster e stills em AVIF pelo próprio ffmpeg
ffmpeg -i /tmp/m/0001.png -c:v libsvtav1 -crf 34 -frames:v 1 public/media/hero/m-poster.avif

# 4. Loop da brasa
ffmpeg -i v3-9x16.mp4 -an -c:v libx264 -crf 26 -preset slow -pix_fmt yuv420p -movflags +faststart -vf scale=540:960 public/media/brasa-9x16.mp4
```

O AVIF por ffmpeg com libsvtav1 **não foi testado aqui [palpite que funciona com ffmpeg 6 ou mais]**;
se falhar, os pôsteres saem em WebP e não muda nada no desenho.

Contagem: 96 quadros no celular (8 s a 12 qps; com V1a + V1b, 16 s a 6 qps, também 96). Com 500 svh
de scroll, dá um quadro a cada ~42 px de dedo, suave o bastante porque o canvas interpola (abaixo).
Material escuro comprime bem: alvo de 28 KB por quadro no celular e 45 KB no desktop **[palpite,
medir após gerar]**.

### Orçamento de peso no celular

| Parte | Peso alvo | Quando carrega |
|---|---|---|
| HTML + CSS + JS + 3 fontes WOFF2 | ≤ 220 KB | na hora |
| Pôster do hero (LCP) | ≤ 70 KB | na hora, `fetchpriority="high"` |
| 96 quadros | ≤ 2,7 MB | depois do primeiro paint, em duas passadas |
| Stills S1 a S7 | ≤ 650 KB | `loading="lazy"` |
| Brasa 9:16 | ≤ 900 KB | só quando o placar chega perto da tela |
| **Total** | **≤ 4,5 MB** | primeira tela usável com ~290 KB |

### O scrub no canvas

- Estrutura: `<section class="palco" style="height:500svh">` com `<div class="palco__tela">` em
  `position: sticky; top: 0; height: 100svh`. `svh` evita o pulo quando a barra do Safari some.
- Carregamento em duas passadas: primeiro um a cada oito quadros (12 imagens), já dá para rolar com
  saltos; depois o resto, em ordem, 6 pedidos por vez. Cada quadro vira `ImageBitmap` com
  `createImageBitmap`, então o desenho não decodifica na hora do scroll.
- Desenho: um laço `requestAnimationFrame` que só roda com o palco visível (`IntersectionObserver`).
  O alvo é `progresso × (total − 1)`; o quadro mostrado anda 25% da distância até o alvo a cada
  frame, o que transforma 96 quadros num movimento contínuo. Se o quadro pedido ainda não chegou,
  desenha o carregado mais próximo.
- Canvas no tamanho da tela vezes `devicePixelRatio`, limitado a 2; desenho com a conta de
  `object-fit: cover`. Redimensiona só quando a largura muda, não quando a barra do navegador mexe na
  altura.
- As batidas de texto leem o mesmo `progresso` e trocam uma classe; a transição é CSS
  (`opacity` e `transform`, 300 ms, `cubic-bezier(.22,1,.36,1)`).
- Escolha de série por `matchMedia("(min-width: 900px)")`: celular usa `m/`, tela larga usa `d/`.
- Biblioteca: nenhuma. O laço tem umas 80 linhas; GSAP não paga o peso aqui.

### Movimento reduzido e conexão lenta

- `prefers-reduced-motion: reduce`: o palco não prende. As cinco batidas viram cinco blocos
  normais, cada um com sua imagem `batida-N.avif` (o quadro final daquela batida) e o texto embaixo.
  Contadores mostram o número final. A brasa mostra só o pôster.
- `navigator.connection.saveData` ligado ou `effectiveType` `2g`/`3g`: mesma versão parada, sem
  baixar os 96 quadros. Se a primeira passada (12 quadros) não terminar em 3 s, a página também cai
  para a versão parada e para de baixar.
- Sem JavaScript: o pôster com o h1 e o botão, depois as seções normais. Placar mostra a mensagem que
  já existe hoje no HTML.

### Onde entram os dados de `/api/hoje`

| Lugar | Campo |
|---|---|
| Rótulo do topo | `etapas` (quantas `feita`), `status`, horário da `fim` |
| Batida 0 | data da rodada, `contagem.sinais` |
| Batida 1 | `contagem.sinais`, nomes dos agentes de `pesquisa[].agente` |
| Batida 2 | `contagem.pautas`, `contagem.ideias` |
| Batida 4 | `contagem.aprovadas`, `contagem.descartadas` |
| Seção 5 | `leitura`, `dores[]`, `pesquisa[]` |
| Seção 7 | `ideias[].taturana.rodadas[].conta`, `chance`, `palavra` da primeira aprovada |
| Seção 8 | `ideias[]` inteiro, dossiê com `taturana`, `debate`, `modelagem`, `marketing` |
| Seção 9 | `/api/rodadas` |

Rodada em andamento (`rodando`): o vídeo é o mesmo, mas a batida 4 troca o texto para *A rodada de
hoje ainda está na peneira. Etapa 6 de 9: validação Taturana.* e o placar mostra a última edição
fechada, como a página já faz.

### O que fica de `public/js/peneira.js` e o que sai

Fica, com a lógica intacta **[li a fonte]**: `h`, `urlSegura`, `link`, `diaPorExtenso`, `hora`,
`normalizaMarca`, `marca`, `pegarJSON`, `carregarHoje`, `simularRodada`, `carregarRodadas`,
`carregarRodada`, `contar`, `progresso`, `desenharPlacar`, `cartao`, `aplicarFiltro`, `campos`,
`fontes`, `blocoTaturana`, `blocoDebate`, `abrirDossie`, `fecharDossie`, `desenharPesquisa`,
`desenharArquivo`, `abrirEdicao`, `voltarParaHoje`, `desenharTudo`, `erroGeral`, `agendar`,
`atualizar`. Muda só o markup que `cartao` e `abrirDossie` montam (classes novas, recorte da still)
e onde `contar` escreve (agora também nos números das batidas).

Sai: `criarPeneira` inteira (a peneira desenhada em canvas, linhas 666 em diante), `pintaMarcasEstaticas`
se as marcas passarem a ser texto em Plex Mono, o SVG do ciclo no `index.html`, todo o
`css/peneira.css` e os arquivos Fraunces. Entra um módulo novo, `js/palco.js`, só com o scrub.

---

## 6. Referências de qualidade

1. **Página dos AirPods Pro da Apple**, o original da técnica de sequência de quadros num canvas
   preso, reconstruída passo a passo no artigo da CSS-Tricks *Let's Make One of Those Fancy Scrolling
   Animations Used on Apple Product Pages* **[li a documentação]**. Tiramos: o mecanismo (quadros
   numerados, progresso do scroll vira índice, canvas fixo), a disciplina de um objeto, fundo preto e
   uma luz, e o texto curto que entra só quando o objeto chega na posição certa.
2. **Igloo Inc (igloo.inc)**, Site do Ano e Site de Desenvolvedor do Ano no Awwwards 2024, feito
   com Abeto e Bureaux **[li a documentação]**. Tiramos: a sensação de descer por uma cena contínua
   com scroll nativo, o material com cara de matéria (gelo lá, latão e vidro aqui), e a interface
   mínima em texto fino por cima, sem caixas.
3. **Chef's Table (Netflix, 2015)**, a série de David Gelb, conhecida pelos closes de comida em
   câmera lenta com luz dura e fundo escuro **[li a documentação]**. Tiramos: a luz única que cai para
   o preto, o macro que transforma um ingrediente comum em coisa preciosa (aqui, um grão âmbar), e o
   ritmo lento que deixa o espectador olhar. É a régua das stills e do vídeo, não da interface.

Fontes das verificações: [CSS-Tricks](https://css-tricks.com/?p=308477),
[Awwwards, Site do Ano 2024](https://www.awwwards.com/annual-awards-2024/site-of-the-year),
[Awwwards, Igloo Inc](https://www.awwwards.com/sites/igloo-inc),
[Chef's Table na Wikipédia](https://en.wikipedia.org/wiki/Chef%27s_Table),
[ASC, Chef's Table](https://theasc.com/articles/chefs-table-a-tasting-menu),
[Familjen Grotesk no Fontsource](https://fontsource.org/fonts/familjen-grotesk/about).

---

## O que não foi feito ainda

- Nenhuma imagem ou vídeo foi gerado: falta a chave da API do Google.
- Pesos por quadro e contraste da Ferrugem são estimativas; medir depois de gerar.
- Os prompts não foram testados no Veo nem no Imagen. Esperar duas ou três tentativas por vídeo
  até a física da balançada ficar crível; o plano B (V1a + V1b) está na seção 4.
