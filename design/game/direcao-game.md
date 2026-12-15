# Peneira: direção de game 2D

Substitui `design/direcao.md` (o filme escuro da peneira de latão). O que fica de lá: o dado (API,
placar, dossiê, arquivo), a conta da Taturana e a regra de que a diferença entre aprovada e
descartada é material e luz, não selo colorido.

Legenda: **[rodei]** executado nesta máquina, **[li a fonte]** lido no projeto, **[de memória]**
não conferido, conferir antes de depender disso.

---

## 1. Conceito

A página é uma fase de jogo de rolagem lateral. O leitor desce e o mundo anda para a esquerda: a
manhã de um dia de trabalho da Peneira, contada por bichos brasileiros, até a hora em que a
Taturana passa as ideias na peneira.

- As ideias são sementes de vidro âmbar com um broto. A que passa acende. A que fica é barro seco
  rachado, sem luz.
- Cada time é um bicho do Brasil, porque a Taturana já é um bicho e o elenco precisa ser de um só
  mundo: **capivara** na pesquisa, **tatu** na modelagem, **tucano** no marketing.
- O cenário é interior do Brasil de manhã: ipê amarelo, telha de barro, parede caiada, azulejo,
  chita, estrada de terra vermelha.

## 2. Estilo, nome exato

**Guache e nanquim de livro ilustrado, em diorama 2D de camadas, luz de manhã tropical.**

Traço fino de nanquim marrom quente, preenchimento em guache com pincelada visível e grão de
papel, sombra macia vinda de cima à esquerda. Mais perto de um livro infantil premium pintado à
mão do que de Ori: Ori é noite e brilho, isto é dia e calor, que lê bem num celular ao sol e numa
apresentação de negócio. O parallax vem do recorte em camadas (Alto's Odyssey), não de 3D.

A chave de estilo é `gerado/K0.jpg`. Toda imagem nova passa por ela como referência, com o
preâmbulo `prompts/_estilo.txt`.

Fora, por regra: violeta, azul neon, gradiente de "IA", vetor chapado de banco de imagem, contorno
preto grosso de desenho animado, cara de render 3D.

## 3. Paleta

| Nome | Hex | Uso |
|---|---|---|
| Céu creme | `#F6EBD3` | fundo da página, céu das camadas, base dos painéis |
| Ipê | `#F2B634` | só o que passou: orbe aprovada, contador "aprovadas", ✓, botão principal |
| Terracota | `#C8553D` | só o que ficou: "descartada", ⚠, etiqueta do motivo |
| Mata | `#2F6B4F` | botão secundário, links, cabeçalho de painel, ✓ sobre fundo claro quando o ipê não tiver contraste |
| Nanquim | `#1F2A2E` | texto, bordas de painel, sombra dura |

Derivados, não cores novas: papel do painel = `#FBF4E4` (creme a 50% para o branco); texto
secundário = nanquim a 70%; `?` = nanquim a 70%; fio de painel = nanquim a 85%.

Contraste: nanquim sobre creme passa de 12:1 e terracota sobre creme fica perto de 4:1 **[de
memória, calcular no build]**. Ipê sobre creme não serve para texto: ipê é cor de objeto e de
botão com texto nanquim por cima, nunca cor de letra.

## 4. Tipografia

- **Familjen Grotesk** 600 a 700 nos títulos, 400 no texto. Já está em `public/fonts/`, é OFL e
  variável **[li a fonte]**. Fica porque o slide 6 da referência pede tipo editorial grande sobre
  fundo limpo, e uma grotesca quente faz o contraste certo com a pintura: o desenho é macio, a letra
  é firme. Uma fonte "de jogo" arredondada deixaria tudo infantil demais para um pitch.
- **IBM Plex Mono** 400 e 600 em todo número e dado: placar, `0,99 × 0,94 × 0,80 = 74%`, horários,
  as marcas ✓ ? ⚠, rótulos de HUD em caixa alta com espaçamento 0,08em. Também já em `public/fonts/`.
- Fraunces sai (os arquivos podem ser apagados quando a página nova estiver no ar).
- Escala no celular: título de zona 40/44, texto 17/26, HUD 12/16. No desktop: 72/76, 19/30, 13/18.

## 5. Interface no jogo

Regra da frota, sem exceção: **nada de pílula nem selo com canto todo arredondado.** Raio máximo
4 px em qualquer coisa.

- **Painel (cartão de dado)**: papel `#FBF4E4`, borda 2 px nanquim, raio 4 px, sombra dura deslocada
  `4px 4px 0` em nanquim a 85%. Parece uma etiqueta de papel pregada no cenário. Cabeçalho em faixa
  de 28 px na cor do time (mata para pesquisa, terracota escurecida para marketing, ipê para
  Taturana) com rótulo em Plex Mono caixa alta.
- **Cartão de ideia**: título da ideia em Familjen 600, dor em uma linha, a conta da Taturana em
  Plex Mono. A marca fica num quadrado de 32 px com raio 2 px e borda 2 px: ✓ fundo ipê, ⚠ fundo
  terracota com marca creme, `?` fundo creme. É um carimbo quadrado, não um selo redondo.
- **Etiqueta de motivo** (descartadas): retângulo de papel com um furo e barbante desenhado em
  CSS (um círculo de 6 px vazado e uma linha), pendurado na orbe fosca. Texto do motivo em
  Familjen 400, 15 px.
- **Botões**: retângulo raio 4 px, borda 2 px nanquim, sombra dura `0 4px 0` que some ao apertar
  (o botão desce 4 px). Principal fundo ipê, texto nanquim. Secundário fundo creme.
- **HUD fixo no topo** (celular e desktop): barra creme de 44 px com borda inferior 2 px nanquim,
  "Peneira" à esquerda e o placar do dia em Plex Mono à direita (`06 dores · 02 ✓ · 04 ⚠`). Um
  traço de progresso de 3 px em ipê embaixo da barra mostra a zona atual.
- **Telas do mundo recebem dado de verdade**: o outdoor em branco e as três TVs da torre (zona 3),
  o mapa do acampamento (zona 1) e o livro aberto da mesa de inspeção (zona 4) foram pintados vazios
  de propósito. O HTML posiciona texto real por cima deles, com `transform` herdado da camada.

## 6. Storyboard

Camadas por zona: **longe** (opaca, parallax 0,2), **meio** (alfa, parallax 0,5), **atores**
(sprites e painéis, 1,0). No desktop a página é uma faixa horizontal presa (`position: sticky`)
dentro de uma seção alta; o scroll vertical vira `translateX`. No celular (375) o mesmo, mas cada
zona ocupa uma tela e a camada longe cobre a altura (cerca de 1.420 px de largura visível de 1.600)
e corre devagar.

| Zona | Celular 375 | Desktop | Assets |
|---|---|---|---|
| 0. Abertura | `hero-phone` em tela cheia, título no céu de cima: "Peneira", subtítulo em 2 linhas, placar do dia. Seta pequena "role". | `panorama` com o título à esquerda sobre o céu; o mundo inteiro visto de uma vez. | hero-phone, panorama |
| 1. Pesquisa | Capivara no palco vazio do centro, alternando luneta e rádio. As pipas do mastro se soltam e viram 6 cartões "dor do dia" que descem um a um. Fonte de cada sinal em Plex Mono. | Os 10 agentes de pesquisa como pipas no céu, uma por região; o mapa do cavalete mostra onde. | z1-far, z1-mid, capivara-* |
| 2. Modelagem | Tatu na frente da oficina. Cada dor entra pela porta como orbe neutra e sai com 4 linhas: finanças, processos, teste, lucro. | Engrenagens giram por CSS (sobrepostas ao desenho do meio, só um anel sutil); balança pende para o lado do lucro. | z2-far, z2-mid, tatu-* |
| 3. Marketing | Tucano no megafone, depois na TV. O outdoor mostra o canal escolhido para a ideia em destaque. | Outdoor, três TVs e quiosque recebem redes, mídia e presencial ao mesmo tempo. | z3-far, z3-mid, tucano-* |
| 4. Taturana | A peneira entra pela direita. Taturana em `inspeciona` diante de cada orbe; troca para `carimba` e o quadrado ✓ ? ⚠ aparece no cartão com um tranco de 2 px. A conta vem por extenso em Plex Mono. | Peneira grande ao centro, mesa de inspeção à esquerda com o livro aberto mostrando a conta. | z4-far, z4-mid, peneira, taturana-*, orbes |
| 5. Resultado | As aprovadas atravessam a malha e caem no cesto, acendendo. As descartadas ficam na malha com a etiqueta do motivo; tocar abre o dossiê. Botão "Ver o arquivo". | Cesto à direita da peneira; cerca de etiquetas lista as descartadas com o motivo. | z4-far, z5-mid, cesto, orbes |

## 7. Movimento

- **Parallax**: longe 0,2, meio 0,5, atores 1,0, sobre `translate3d`. Uma só fonte de progresso
  (`scroll` com `requestAnimationFrame`, ou `animation-timeline: scroll()` onde houver, com
  alternativa em JS) **[de memória: conferir suporte no Safari do iPhone antes de depender]**.
- **Respiração de sprite**: nenhum quadro intermediário. Cada sprite sobe e desce 2% em 2,4 s
  (`scaleY` com origem embaixo), e troca de pose a cada 3 s na zona ativa. Todas as poses de um
  bicho têm a mesma tela e a mesma linha de base, então trocar o `src` não faz pular **[rodei:
  telas normalizadas no recorte]**.
- **Orbes pela peneira**: posição ligada ao progresso da zona 4 para 5. Aprovada: desce em curva,
  passa por trás do aro (a malha é transparente) e entra no cesto entre a parede de trás e a borda
  da frente; ao entrar, `drop-shadow` ipê cresce de 0 a 12 px. Descartada: rola até parar sobre a
  malha e a etiqueta cai do barbante. O brilho da aprovada é CSS, não pintado, para ficar nítido
  sobre qualquer fundo.
- **Carimbo**: `inspeciona` por 900 ms, `carimba` por 300 ms com a camada inteira tremendo 2 px,
  volta a `idle`. O quadrado da marca entra com escala 1,3 para 1 e sem desfoque.
- **Pétalas de ipê**: 8 a 12 elementos pequenos em CSS caindo devagar nas zonas 4 e 5. Opcional.
- **`prefers-reduced-motion`**: sem parallax nem troca de pose; zonas empilhadas na vertical, orbes
  já no lugar final.

## 8. Arquivos

Originais em `gerado/` (sprite sheets: `T` Taturana, `P` capivara, `M` tatu, `K` tucano, `S`
peneira, cesto e orbes; `F1` a `F4` fundos longe; `M1` a `M5` fundos meio; `H9` abertura do
celular; `OG`; `K0` chave), recortes em `gerado/recortes/`, prompts em `prompts/`, custos em
`gastos.md`, folha de contato em `contato.jpg`. Cópias web e `manifest.json` em
`public/media/game/`.

Observações de uso:

- `tatu-balanca` foi espelhado para olhar à direita como os outros; a balança e a engrenagem
  trocaram de mão, sem prejuízo.
- `og.jpg` tem 1200x675 (16:9, como pedido). Se o cartão precisar de 1200x630, recortar a partir de
  `og-arte.webp`. O título nele saiu no peso 400 da Familjen variável, porque o ImageMagick não
  escolhe eixo de peso.
- O fundo longe da zona 4 serve às zonas 4 e 5, que são o mesmo morro.
