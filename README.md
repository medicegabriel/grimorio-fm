# Grimório F&M

Fichas, encontros e mesa virtual para o RPG de mesa Feiticeiros & Maldições, direto no navegador.

**Acesse em [fichafm.com.br](https://fichafm.com.br)**

![Mesa virtual na tela do Mestre, com o mapa iluminado só onde o personagem Akira Mori enxerga e a ordem de combate ao lado](docs/imagens/mesa-virtual.webp)

*O Mestre confere o que um personagem enxerga no mapa. O contorno claro é a planta, que só o Mestre vê.*

O jogador monta a ficha e joga com ela. O Mestre prepara criaturas, encontros e mapas. Na hora da sessão, todos entram na mesma Sala por um código, e cada um vê o que o seu personagem veria.

## O Que Dá para Fazer

- Criar personagens e criaturas, com vida, defesa, testes e dano calculados a partir das escolhas da ficha.
- Conduzir o combate com iniciativa, turnos, condições e desfazer.
- Jogar em um mapa com paredes, portas, luz e névoa, desenhado na hora ou importado do Universal VTT e do Foundry.
- Abrir uma Sala online e jogar com o grupo em tempo real.
- Acrescentar conteúdo próprio da mesa com Addons, sem mexer no código.

## Como Funciona por Dentro

### Todo número mostra de onde veio

![Ficha de personagem com o painel da Defesa aberto, listando cada parcela que soma 72](docs/imagens/ficha-com-fontes.webp)

A ficha guarda só as escolhas do jogador. Os números saem de uma função pura, `deriveAfty(creature)`, que devolve cada valor junto das parcelas que o formam. O painel da imagem lê essas mesmas parcelas, sem refazer a conta na tela.

O código fica em [`afty-derive.js`](src/systems/afty/afty-derive.js).

### Regra de jogo é dado

Habilidades, talentos, itens e feitiços descrevem o que fazem em uma linguagem de fórmulas criada para o projeto. O motor lê a fórmula, aplica no valor certo e resolve o que acumula e o que não acumula. Um Addon é um arquivo JSON com essas mesmas fórmulas. Instalar o Addon de outra mesa não roda código de terceiros no navegador.

A linguagem está documentada em [`automacao-dsl.md`](docs/automacao-dsl.md) e os Addons em [`afty-addons.md`](docs/afty-addons.md).

### O navegador é o banco principal

As fichas ficam no IndexedDB do aparelho, e dá para usar ficha, encontro e mapa sem criar conta. Quem entra com Google ou Discord ganha a cópia na nuvem e as Salas online, que rodam no Supabase.

O funcionamento está em [`nuvem-supabase.md`](docs/nuvem-supabase.md).

### O segredo do Mestre fica no servidor

Esconder um inimigo só na tela não basta, porque o jogador pode abrir as ferramentas do navegador. Na Sala, um Web Worker no aparelho do Mestre calcula o que cada personagem enxerga, e funções do Postgres decidem o que cada conta recebe. O aparelho do jogador baixa só os trechos do mapa e as paredes que ele vê ou já viu, e um inimigo escondido nunca é enviado.

## Tecnologias

| Parte | Ferramentas |
|---|---|
| Interface | React 18, Vite 8, Tailwind CSS 4 |
| Mapa | PixiJS 8 e Web Workers |
| Dados no aparelho | IndexedDB |
| Contas, Salas e tempo real | Supabase (Postgres com RLS, Auth e Realtime) |
| Imagens das Salas | Cloudflare Workers e R2 |
| Hospedagem | Vercel |

## Rodar no Seu Computador

É preciso ter o Node 20.19, ou o 22.12 em diante.

```bash
git clone --depth 1 https://github.com/medicegabriel/grimorio-fm.git
cd grimorio-fm
npm install
npm run dev
```

O site abre em `http://localhost:5173`. Sem as variáveis do Supabase ele roda só no aparelho, com tudo menos contas e Salas.

| Comando | O que faz |
|---|---|
| `npm run dev` | sobe o site para desenvolvimento |
| `npm run build` | gera a versão de produção |
| `npm run asserts` | roda os testes da lógica |
| `npm run lint` | confere o estilo do código |

## Testes

São mais de 460 arquivos de teste em [`asserts/`](asserts), cada um rodando em um processo próprio. Eles conferem as contas da ficha contra o livro de regras, os Addons, os encontros e o mapa. As permissões do banco têm provas à parte, em [`supabase/`](supabase), que rodam o Postgres de verdade dentro do Node com o PGlite.

## Onde Fica Cada Coisa

| Pasta | Conteúdo |
|---|---|
| [`src/systems/afty/`](src/systems/afty) | motor de regras, ficha, criador, encontros e mapa |
| [`src/nuvem/`](src/nuvem) | contas, sincronização e Salas |
| [`src/home/`](src/home) | página inicial |
| [`src/components/`](src/components) | tela do Grimório 2.5.2 |
| [`supabase/`](supabase) | esquema do banco, migrações e provas |
| [`addons/`](addons) | Addons prontos para instalar |
| [`docs/`](docs) | guias de cada área |

## Equipe

Criado e mantido por [Gabriel Medice](https://github.com/medicegabriel), com [Arthur Kyldare](https://github.com/templaspreguissa) e [Marcus Paulo](https://github.com/MarcusPDL).

Quem for contribuir começa pelo [AGENTS.md](AGENTS.md), que reúne as regras do projeto, e pela fila de trabalho em [a-fazer.md](docs/a-fazer.md).

## Créditos

Feiticeiros & Maldições foi desenvolvido por Setsugiri e Parker, de fãs para fãs. O universo de Jujutsu Kaisen é de Gege Akutami.
