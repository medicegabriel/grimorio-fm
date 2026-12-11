# T-08: relatório do benchmark (2026-12-08)

## Veredito

- **No computador de referência, os dois passam** em todos os números da seção 4.1, com folga.
- **No Android intermediário, nenhum dos dois foi medido.** Não há aparelho nem `adb` nesta máquina.
  O que há é um celular emulado (tela de celular e CPU 4 vezes mais lenta, com a GPU do computador),
  que serve de indício e não aprova nada.
- **Repasse provisório para T-11**, até a corrida no aparelho: entregar os dois, Automático (PixiJS
  com aceleração, Canvas 2D sem ela) e escolha manual nas configurações avançadas.
- **Ponto de atenção do celular: a memória** (abaixo).

## Máquina e método

Ryzen 5 5600X, Radeon RX 6600, 16 GB, Windows 10, Chrome 158, monitor a 60 Hz. Build de produção,
janela visível, 3 repetições por perfil alternando a ordem, 6 s por operação, mediana das repetições.
Dados brutos em [resultados/](resultados/).

## Computador de referência

| Medida (limite) | 1920 x 1080 Canvas 2D | 1920 x 1080 PixiJS | 2560 x 1300 Canvas 2D | 2560 x 1300 PixiJS |
|---|---|---|---|---|
| Arrastar e dar zoom (55 ou mais) | 59,95 | 59,95 | 59,95 | 59,78 |
| Mover e seguir token (55 ou mais) | 59,62 | 59,95 | 59,78 | 59,95 |
| Pior corrida isolada | 59,62 | 59,95 | 58,85 | 59,47 |
| Visão de 1 token no Worker, p95 (8 ms) | 1,21 ms | 1,21 ms | 1,20 ms | 1,20 ms |
| Primeira pintura com mídia em cache (2 s) | 228 ms | 295 ms | 278 ms | 405 ms |
| Memória da aba (sem teto) | 268 MB | 356 MB | 270 MB | 364 MB |
| Projetar 8 vistas, p95 (30 ms) | 11,9 ms | 11,9 ms | 9,3 ms | 9,3 ms |

- Cada linha de quadros é a menor mediana das duas operações. Visão e projeção não dependem do desenhista.
- Visão no pior caso (os mesmos 2.000 segmentos num mapa sem salas, polígono de uns 300 vértices):
  p95 de 1,7 ms, máximo de 3,1 ms.
- Sem o limite de 60 Hz, o Canvas 2D desenha de 1.360 a 1.880 quadros por segundo e o PixiJS de 880 a
  1.000. O custo na thread da tela por quadro (p95) é de 0,4 a 0,6 ms no Canvas 2D e de 0,7 a 1,4 ms
  no PixiJS. Nesta cena e nesta placa, o PixiJS não ganha do Canvas 2D.
- A primeira pintura conta da navegação até a mesa com mídia lida do IndexedDB, luzes calculadas,
  visão do token, blocos da tela e quatro quadros. Não conta o JavaScript do resto do site.

## Android: celular emulado (indício, não aprovação)

412 x 915, DPR 2,625 (os desenhistas limitam a 2), CPU freada 4 vezes.

| Medida (limite no aparelho) | Jogadores, Canvas 2D | Jogadores, PixiJS | Inteira, Canvas 2D | Inteira, PixiJS |
|---|---|---|---|---|
| Arrastar, zoom, mover e seguir (30 ou mais) | 59,95 | 59,95 | 59,61 | 58,95 |
| Primeira pintura (4 s) | 277 ms | 610 ms | 376 ms | 561 ms |
| Aba (400 MB) | 235 MB | 294 MB | 289 MB | 342 MB |
| Aba mais o que a mesa põe na GPU | 533 MB | 484 MB | 661 MB | 684 MB |

"Jogadores" é a Versão para Jogadores (até 4096 px, seção 4.1). Visão e projeção no Worker não foram
medidas aqui: a redução de CPU do DevTools não alcança o Worker.

**Uma ocorrência sem explicação provada.** Na 3ª repetição do PixiJS (Jogadores), Mover Token caiu a
32,9 e Seguir Token a 1 quadro por segundo, com intervalos de 1.000,9 ms cravados, 6 ms de custo de
desenho e 1 ms no Worker. É a forma de o navegador limitar uma janela, não de um desenho pesado. A
[repetição](resultados/2026-12-08-repeticao-android-emulado.json) com 5 rodadas de cada desenhista (40
operações) deu 59,95 em todas, sem a página ficar oculta nem sem foco.

## Memória

O navegador não conta imagem decodificada nem textura na memória que informa (24 a 147 MB), então a
leitura é dos processos do Windows: a aba, e a aba mais o crescimento do processo da GPU sobre uma aba
vazia (99 MB de aba e 139 MB de GPU). No computador a soma dá 732 e 708 MB em 1920 x 1080 e 842 e
814 MB em 2560 x 1300.

**O teto de 400 MB do Android não está garantido.** A aba sozinha cabe. A soma com a GPU, no Chrome do
Windows, não cabe nem na Versão para Jogadores. O Android reserva memória de GPU de outro jeito, então
só o aparelho decide.

**Abrir o JPEG original custa caro.** Recortar na hora, em vez de guardar os blocos prontos, leva a
primeira pintura ao dobro no computador (481 e 545 ms) e ao triplo no emulado (1,1 e 1,5 s), e deixa o
bitmap de 256 MB na aba: a primeira versão do roteiro mediu 594 MB de aba logo depois de abrir assim.

## Sem aceleração gráfica

Canvas 2D em 1920 x 1080 com a GPU desligada: arrastar 31, zoom 33, mover token 38, seguir 32 quadros
por segundo, com 14 a 21 ms de desenho (p95). É a alternativa funcionando, **abaixo dos 55** do
computador. Um celular sem GPU deve ficar pior.

## Escolha do desenhista

| Caso | Sonda | Usado |
|---|---|---|
| Automático, GPU normal | RX 6600 | PixiJS |
| Automático, `--disable-gpu` | SwiftShader, com ressalva | Canvas 2D |
| Automático, `--disable-3d-apis` | sem WebGL | Canvas 2D |
| Automático, WebGL em CPU | SwiftShader, sem ressalva | Canvas 2D (pelo nome) |
| Manual Canvas 2D | RX 6600 | Canvas 2D |
| Manual PixiJS | RX 6600 | PixiJS |
| Manual PixiJS sem WebGL | sem WebGL | Canvas 2D, com Aceleração Gráfica Indisponível |
| Contexto WebGL perdido no meio | RX 6600 | cai para Canvas 2D, mesma câmera, 59,95 depois |

O caso do WebGL em CPU mostra que `failIfMajorPerformanceCaveat` sozinho não basta: é preciso olhar o
nome. Os dois desenhistas cumprem C-21 (`faltasDoDesenhista` vazio) e desenham a mesma mesa: diferença
média de 0,23 em 255 entre as capturas, e 0,13% de pixels muito diferentes no mapa inteiro.

## Peso

Tudo o que a página carrega, comprimido: 21 KB com o Canvas 2D e 167,7 KB com o PixiJS 8.23.0 (MIT).
São uns 147 KB a mais, só para quem usa o PixiJS.

## Repasse para T-11

**Forma que o protótipo deu a C-21** (o contrato fixa os nomes, não os dados):

| Chamada | Dado |
|---|---|
| `montar(elemento, opcoes)` | devolve Promise (o PixiJS inicia assíncrono) |
| `desenharCena({ cena, piso, blocos })` | `cena` de C-02, `piso` é o id, `blocos` é uma fonte: `{ manifesto, nivelMinimo, obter(chave), reter(emUso), assinar({ aoChegar, aoDescartar }) }`. A câmera mora no desenhista, então é ele quem pede |
| `desenharTokens(lista)` | `{ id, x, y, lado, nome, cor, vida, personagem }` |
| `desenharVisao({ area, memoria })` | `area`: `{ poligono, luzes: [{ x, y, claro, penumbra, cor, intensidade, poligono }], visaoNoEscuro: { x, y, raio } }`. `memoria` na forma de C-16 |
| `desenharInterface` | `{ regua: { de, ate, texto }, selecao: [ids], pings: [{ x, y, inicio }] }` |
| `camera` | `zoom(fator)` multiplica, `centrar` solta o `seguir`, e `estado` expõe `{ x, y, z, seguindo }` |
| `medir()` | `memoriaMb` é só a imagem que o desenhista segura, não a memória do processo |

**O que o protótipo não faz e T-11 precisa fazer:**

- A área de C-16 é uma **lista de anéis** pela regra par e ímpar (Visão Compartilhada, espectador,
  buracos). O protótipo desenha **um anel só**. No Canvas 2D são subcaminhos com `fill("evenodd")`, e
  no PixiJS os buracos precisam de `cut()`. O custo disso não foi medido.
- Só um piso, sem rotação de mapa, sem vários mapas por piso, sem desenhos, notas ou gabaritos.
- Token é sprite sintético, sem retrato de verdade. Não há toque, pinça nem arrasto com o dedo.
- O recorte da Sala em blocos de 512 px (D-16) não foi medido: tudo aqui usa os blocos locais de
  2048 px, inclusive no celular.
- O contexto perdido fica no Canvas 2D até recarregar. Voltar ao PixiJS é decisão de T-11.

**O que levar:**

- Celular e Sala pedem `nivelMinimo` 1 (Versão para Jogadores). Decodificadas, as imagens caem de 142
  para 94 MB na tela do celular.
- Blocos de 2048 px e níveis reduzidos gerados **na importação** e guardados (T-09, T-20), nunca na
  abertura.
- Névoa e luz em camadas do tamanho da tela, em meia resolução, e desenho só quando algo muda.
- PixiJS só por `import()`, nunca na abertura de rota. Pôr no `package.json` é dependência nova do site.
- A escolha é preferência do aparelho, fora da chave do VTT. `src/selecao.js` pode ser copiado.

## O que é substituto

- A projeção é um laço do protótipo (visão, memória, paredes, tokens, blocos e texto do lote), não o
  `projetarVista` de T-54. Medir de novo quando ele existir.
- A visão não é o `visao-worker.js` de T-17: sem alcance por sentido e sem as regras de escuridão.
  A técnica (raio nas pontas e grade de baldes) confere com a força bruta em 4.000 raios.
- A imagem é sintética, com ruído. Os blocos WEBP (qualidade 0,85, 21 arquivos) somam 12,7 MB para um
  JPEG de 5,8 MB. Isso não vale como medida para a cota de 40 MB: T-60 mede com mapas de verdade.
