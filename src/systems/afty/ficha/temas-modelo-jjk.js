/**
 * ============================================================
 * MODELOS DE TEMA: JUJUTSU KAISEN (2026-12-04, pedido do autor)
 * ============================================================
 * Oito modelos prontos para a Ficha G2, cada um inspirado nas cores e no
 * desenho de um personagem principal. Por enquanto só aparecem nas fichas da
 * Guilda (autor: "apenas no da guilda temporariamente"). Quem decide é o
 * `AftyFichaG2`, que só entrega a lista ao painel quando `ficha.mesa` é a
 * Era de Ouro.
 *
 * ⚠ UM MODELO NÃO É UM PRESET. O preset é só um mapa de cores, e vive em
 * `PRESETS` (`ficha-tema.js`). O modelo PREENCHE as camadas que o tema já tem:
 * as cores vão para `vars` (o formulário mostra cada uma e deixa trocar), a
 * fonte vai para `fonte` e os efeitos vão para o CSS livre. Assim nada muda no
 * motor do tema, o resultado viaja no export como qualquer tema, e quem
 * aplicou pode editar tudo depois. Tirar a restrição da Guilda é tirar a
 * condição no `AftyFichaG2`.
 *
 * Os efeitos seguem as regras 12 a 17 do Prompt IA: só `opacity` e `transform`
 * animam, nada pisca em menos de 2,5 segundos, a camada `.afty-camada-efeito`
 * leva os efeitos de tela, e cada modelo fecha com o bloco de menos movimento.
 * Nenhuma imagem: tudo é gradiente, então nada depende de URL de fora.
 *
 * As paletas partem das cores de cada personagem (referência de cor:
 * schemecolor.com, páginas de cada um), ajustadas para contraste de leitura.
 *
 * Puro e sem import.
 * ============================================================
 */

const R = ":is(:scope#afty-ficha, #afty-ficha#afty-ficha)";

/* As fontes saem da lista fechada do G2 (`FONTES_WEB` em `ficha-tema.js`), com o mesmo texto do `id` de lá. */
const FONTE = {
  chakra: "\"Chakra Petch\", ui-sans-serif, sans-serif",
  shippori: "\"Shippori Mincho\", Georgia, serif",
  oswald: "\"Oswald\", \"Arial Narrow\", sans-serif",
  barlow: "\"Barlow Condensed\", \"Arial Narrow\", sans-serif",
  playfair: "\"Playfair Display\", Georgia, serif",
  lora: "\"Lora\", Georgia, serif",
  cormorant: "\"Cormorant Garamond\", Georgia, serif",
  inter: "\"Inter\", ui-sans-serif, system-ui, sans-serif",
};

/* O fundo com gradiente pede o véu das barras que grudam (regra 14). */
const VEU_GRUDADO = {
  "--afty-fundo-grudado": "color-mix(in srgb, var(--afty-fundo) 85%, transparent)",
  "--afty-peca-grudada": "var(--afty-card)",
};

/* A base de toda camada de efeito: os dois pseudos cobrem a tela e começam apagados. */
const CAMADA = `
${R} > .afty-camada-efeito { overflow: hidden; }
${R} > .afty-camada-efeito::before,
${R} > .afty-camada-efeito::after {
  content: "";
  position: absolute;
  inset: 0;
  opacity: 0;
  transition: opacity 1.2s ease;
}`;

/* As animações da camada o `ficha.css` já para sozinho. Falta a virada, que aqui vira troca seca: o seletor tem o mesmo peso
   do que anima e vem depois, então vence sem `!important`. */
const MENOS_MOVIMENTO = `
@media (prefers-reduced-motion: reduce) {
  ${R}[data-afty-virando] > .afty-virada { animation: none; opacity: 0; }
  ${R} > .afty-camada-efeito::before,
  ${R} > .afty-camada-efeito::after { transition: none; }
}`;

const css = (nome, corpo) => `/* Modelo ${nome} */${CAMADA}\n${corpo.trim()}\n${MENOS_MOVIMENTO}\n`;

export const MODELOS_JJK = [
  {
    id: "jjk-gojo",
    nome: "Gojo Satoru",
    fonte: FONTE.chakra,
    vars: {
      "--afty-fundo": "#0d0f1a",
      "--afty-fundo-brilho": "radial-gradient(120% 60% at 50% -10%, #45b0d244, transparent 70%)",
      "--afty-card": "#161a2b",
      "--afty-poco": "#0b0d17",
      "--afty-borda": "#262c47",
      "--afty-borda-forte": "#3b4570",
      "--afty-texto": "#f2ecf8",
      "--afty-texto-suave": "#b4b8d6",
      "--afty-texto-fraco": "#8a90b3",
      "--afty-destaque": "#45b0d2",
      "--afty-destaque-texto": "#b9ecff",
      "--afty-destaque-fundo": "#1d4a6366",
      "--afty-pv": "#ff6b8b",
      "--afty-pe": "#6fd3ff",
      "--afty-pvtemp": "#f2ecf8",
      "--afty-alma": "#9b8ab4",
      "--afty-cura": "#6ee7c8",
      "--afty-aviso": "#fcd34d",
      ...VEU_GRUDADO,
    },
    css: css("Gojo Satoru: o Infinito e o Vazio Infinito", `
${R} .afty-nome { text-shadow: 0 0 14px #45b0d299; }
${R} .afty-placa { background: linear-gradient(115deg, #1b2442, var(--afty-card) 60%); }
${R} .afty-aba[aria-selected="true"] { box-shadow: inset 0 -2px 0 #6fd3ff; }

/* O Infinito: um anel de luz azul que respira em volta da ficha. */
${R} > .afty-camada-efeito::before {
  background: radial-gradient(ellipse at 50% 40%, transparent 58%, #45b0d21f 74%, transparent 92%);
  opacity: 0.6;
  animation: jjk-gojo-respira 14s ease-in-out infinite;
}
${R}[data-afty-combate="sim"] > .afty-camada-efeito::before { opacity: 1; }

/* Vazio Infinito: com a Expansão de Domínio no ar, o fundo vira céu de estrelas. */
${R} > .afty-camada-efeito::after {
  background-image:
    radial-gradient(1.6px 1.6px at 20% 30%, #ffffffdd, transparent),
    radial-gradient(1.2px 1.2px at 70% 80%, #b9ecffcc, transparent),
    radial-gradient(1px 1px at 45% 55%, #ffffffaa, transparent),
    radial-gradient(1.4px 1.4px at 85% 15%, #ffffffbb, transparent),
    radial-gradient(ellipse at 50% 45%, #45b0d214, transparent 55%),
    radial-gradient(ellipse at 50% 50%, transparent 40%, #050610aa 100%);
  background-size: 173px 173px, 241px 241px, 97px 97px, 131px 131px, 100% 100%, 100% 100%;
}
${R}[data-afty-dominio] > .afty-camada-efeito::after {
  opacity: 1;
  animation: jjk-gojo-estrelas 6s ease-in-out infinite;
}

@keyframes jjk-gojo-respira { 0%, 100% { opacity: 0.45; } 50% { opacity: 0.9; } }
@keyframes jjk-gojo-estrelas { 0%, 100% { opacity: 0.75; } 50% { opacity: 1; } }
`),
  },
  {
    id: "jjk-sukuna",
    nome: "Ryomen Sukuna",
    fonte: FONTE.shippori,
    vars: {
      "--afty-fundo": "#0f0a0a",
      "--afty-fundo-brilho": "radial-gradient(120% 60% at 50% -10%, #bd4f4f44, transparent 70%)",
      "--afty-card": "#1c1414",
      "--afty-poco": "#0b0707",
      "--afty-borda": "#3a2424",
      "--afty-borda-forte": "#5a3434",
      "--afty-texto": "#f2f0e2",
      "--afty-texto-suave": "#d4b8ac",
      "--afty-texto-fraco": "#a08a80",
      "--afty-destaque": "#d64545",
      "--afty-destaque-texto": "#ffb4a8",
      "--afty-destaque-fundo": "#5c1a1a66",
      "--afty-pv": "#e23b3b",
      "--afty-pe": "#ffd3b9",
      "--afty-pvtemp": "#e6b1a7",
      "--afty-alma": "#c084fc",
      "--afty-cura": "#a3c47a",
      "--afty-aviso": "#f0b35a",
      ...VEU_GRUDADO,
    },
    css: css("Ryomen Sukuna: as marcas e o Santuário Malevolente", `
${R} .afty-nome { text-shadow: 0 0 12px #d6454566; letter-spacing: 0.02em; }

/* As marcas do rosto: duas faixas pretas na borda da placa e dos cartões. */
${R} .afty-placa {
  background:
    linear-gradient(90deg, #0b0606 0 5px, transparent 5px 9px, #0b0606 9px 12px, transparent 12px),
    linear-gradient(115deg, #2a1414, var(--afty-card) 60%);
}
${R} .afty-card { border-inline-start: 3px solid #5a1f1f; }
${R} .afty-card-titulo { color: #ffb4a8; }

/* A Vida caindo acende a borda de vermelho, na medida do que falta. */
${R} > .afty-camada-efeito::before {
  background: radial-gradient(ellipse at 50% 50%, transparent 55%, #8f101099 100%);
  opacity: calc((1 - var(--afty-pv-fracao, 1)) * 0.85);
}

/* Santuário Malevolente: cortes riscando a tela enquanto a Expansão está no ar. */
${R} > .afty-camada-efeito::after {
  background:
    repeating-linear-gradient(32deg, transparent 0 46px, #d6454524 46px 48px, transparent 48px 120px),
    repeating-linear-gradient(-58deg, transparent 0 70px, #d645451a 70px 71px, transparent 71px 160px),
    radial-gradient(ellipse at 50% 100%, #5c0d0d66, transparent 60%);
}
${R}[data-afty-dominio] > .afty-camada-efeito::after {
  opacity: 1;
  animation: jjk-sukuna-cortes 3s ease-in-out infinite;
}

@keyframes jjk-sukuna-cortes { 0%, 100% { opacity: 0.7; } 50% { opacity: 1; } }
`),
  },
  {
    id: "jjk-itadori",
    nome: "Yuji Itadori",
    fonte: FONTE.oswald,
    vars: {
      "--afty-fundo": "#0c0d12",
      "--afty-fundo-brilho": "radial-gradient(120% 60% at 50% -10%, #d9483b33, transparent 70%)",
      "--afty-card": "#171922",
      "--afty-poco": "#090a0e",
      "--afty-borda": "#2a2d3a",
      "--afty-borda-forte": "#444a5e",
      "--afty-texto": "#f5f1ea",
      "--afty-texto-suave": "#b9b6c4",
      "--afty-texto-fraco": "#8d8a99",
      "--afty-destaque": "#e04a3a",
      "--afty-destaque-texto": "#ffb3a6",
      "--afty-destaque-fundo": "#6b1d1666",
      "--afty-pv": "#ef4444",
      "--afty-pe": "#fb923c",
      "--afty-pvtemp": "#fbbf24",
      "--afty-alma": "#f0abfc",
      "--afty-cura": "#4ade80",
      "--afty-aviso": "#fbbf24",
      ...VEU_GRUDADO,
    },
    css: css("Yuji Itadori: o capuz vermelho, o Kokusen e o Receptáculo", `
/* A face 2 é o Receptáculo: Sukuna tomando a frente. Ela segue a Transformação. */
${R} {
  --afty-face-virada: 1800ms;
  --afty-face-segue: transformacao;
}
${R} .afty-placa {
  border-block-start: 3px solid #e04a3a;
  background: linear-gradient(115deg, #24161a, var(--afty-card) 55%);
}
${R} .afty-nome { text-transform: uppercase; letter-spacing: 0.04em; }

/* Kokusen: em combate, faíscas pretas e vermelhas pulsam nos cantos. */
${R} > .afty-camada-efeito::before {
  background:
    radial-gradient(circle at 0% 100%, #e04a3a40, transparent 28%),
    radial-gradient(circle at 100% 0%, #e04a3a33, transparent 26%),
    radial-gradient(circle at 100% 100%, #00000099, transparent 30%);
}
${R}[data-afty-combate="sim"] > .afty-camada-efeito::before {
  animation: jjk-itadori-kokusen 4s ease-in-out infinite;
}

${R}[data-afty-face="2"] {
  --afty-fundo: #0e0707;
  --afty-card: #1b1111;
  --afty-borda: #3b2020;
  --afty-borda-forte: #5c2c2c;
  --afty-destaque: #c81e1e;
  --afty-destaque-texto: #ff9c9c;
  --afty-destaque-fundo: #5a101066;
}
${R}[data-afty-face="2"] .afty-placa {
  background:
    linear-gradient(90deg, #050202 0 5px, transparent 5px 9px, #050202 9px 12px, transparent 12px),
    linear-gradient(115deg, #2b0f0f, var(--afty-card) 60%);
}
${R}[data-afty-face="2"] .afty-nome { color: #ffd6d6; text-shadow: 0 0 12px #c81e1e88; }
${R}[data-afty-face="2"] > .afty-camada-efeito::after {
  background: radial-gradient(ellipse at 50% 50%, transparent 55%, #5a0b0b88 100%);
  opacity: 1;
}

/* A virada: a tela fecha em vermelho escuro e abre na outra face. */
${R} > .afty-virada {
  background: radial-gradient(circle at 50% 40%, #3b0a0a, #050101 75%);
  opacity: 0;
}
${R}[data-afty-virando="saindo"] > .afty-virada { animation: jjk-itadori-fecha calc(var(--afty-face-virada) / 2) ease-in both; }
${R}[data-afty-virando="chegando"] > .afty-virada { animation: jjk-itadori-abre calc(var(--afty-face-virada) / 2) ease-out both; }

@keyframes jjk-itadori-kokusen { 0%, 100% { opacity: 0.35; } 50% { opacity: 1; } }
@keyframes jjk-itadori-fecha { from { opacity: 0; } to { opacity: 1; } }
@keyframes jjk-itadori-abre { from { opacity: 1; } to { opacity: 0; } }
`),
  },
  {
    id: "jjk-megumi",
    nome: "Megumi Fushiguro",
    fonte: FONTE.barlow,
    vars: {
      "--afty-fundo": "#070b10",
      "--afty-fundo-brilho": "radial-gradient(120% 70% at 50% 110%, #1e3a4a55, transparent 70%)",
      "--afty-card": "#0f161d",
      "--afty-poco": "#060a0e",
      "--afty-borda": "#1c2a35",
      "--afty-borda-forte": "#2d4352",
      "--afty-texto": "#e6edf2",
      "--afty-texto-suave": "#9fb2bf",
      "--afty-texto-fraco": "#74889a",
      "--afty-destaque": "#5b8fb0",
      "--afty-destaque-texto": "#bcd9ec",
      "--afty-destaque-fundo": "#1c3a5066",
      "--afty-pv": "#e0607a",
      "--afty-pe": "#7aa7c7",
      "--afty-pvtemp": "#d9c58a",
      "--afty-alma": "#8fa3ff",
      "--afty-cura": "#5fc5a0",
      "--afty-aviso": "#e3b55b",
      ...VEU_GRUDADO,
    },
    css: css("Megumi Fushiguro: as Sombras e o Jardim de Quimeras", `
${R} .afty-card { box-shadow: inset 0 -14px 18px -16px #000000, var(--afty-sombra); }
${R} .afty-nome { letter-spacing: 0.03em; }

/* A sombra sobe do chão, e sobe mais com a Vida baixa. */
${R} > .afty-camada-efeito::before {
  background: linear-gradient(to top, #000000d9, #02060a66 18%, transparent 38%);
  opacity: calc(0.35 + (1 - var(--afty-pv-fracao, 1)) * 0.6);
}

/* Jardim de Quimeras: o chão inteiro vira sombra líquida, que ondula devagar. */
${R} > .afty-camada-efeito::after {
  inset: auto -10% -10% -10%;
  height: 60%;
  background: radial-gradient(ellipse at 50% 100%, #000000ee, #04101acc 40%, transparent 72%);
}
${R}[data-afty-dominio] > .afty-camada-efeito::after {
  opacity: 1;
  animation: jjk-megumi-onda 7s ease-in-out infinite;
}

@keyframes jjk-megumi-onda { 0%, 100% { transform: translateY(0) scaleX(1); } 50% { transform: translateY(-4%) scaleX(1.04); } }
`),
  },
  {
    id: "jjk-nobara",
    nome: "Nobara Kugisaki",
    fonte: FONTE.playfair,
    vars: {
      "--afty-fundo": "#140f0d",
      "--afty-fundo-brilho": "radial-gradient(120% 60% at 50% -10%, #cd915c33, transparent 70%)",
      "--afty-card": "#211915",
      "--afty-poco": "#0f0b09",
      "--afty-borda": "#3a2c24",
      "--afty-borda-forte": "#5a4436",
      "--afty-texto": "#f0e7e5",
      "--afty-texto-suave": "#cdb8ad",
      "--afty-texto-fraco": "#a08c81",
      "--afty-destaque": "#cd915c",
      "--afty-destaque-texto": "#f3d1b0",
      "--afty-destaque-fundo": "#6b442566",
      "--afty-pv": "#e0566a",
      "--afty-pe": "#9a9ce0",
      "--afty-pvtemp": "#f3dfe2",
      "--afty-alma": "#f3a5c0",
      "--afty-cura": "#9ccf8a",
      "--afty-aviso": "#e8b45a",
      ...VEU_GRUDADO,
    },
    css: css("Nobara Kugisaki: os Pregos e a Ressonância", `
${R} .afty-placa { background: linear-gradient(115deg, #2e2019, var(--afty-card) 58%); }
${R} .afty-nome { font-style: italic; }

/* Um prego antes de cada título de cartão. */
${R} .afty-card-titulo::before {
  content: "";
  display: inline-block;
  inline-size: 0.32em;
  block-size: 0.95em;
  margin-inline-end: 0.45em;
  vertical-align: -0.1em;
  background: linear-gradient(#f3d1b0 0 22%, #8a6a52 22%);
  clip-path: polygon(0 0, 100% 0, 100% 22%, 70% 22%, 50% 100%, 30% 22%, 0 22%);
}

/* Ressonância: em combate, uma pulsação cobre e rosa bate a partir do centro. */
${R} > .afty-camada-efeito::before {
  background: radial-gradient(circle at 50% 45%, #f3a5c022, #cd915c14 35%, transparent 65%);
}
${R}[data-afty-combate="sim"] > .afty-camada-efeito::before {
  animation: jjk-nobara-ressonancia 3s ease-in-out infinite;
}

/* Com Sangramento, a borda fica vermelha. */
${R} > .afty-camada-efeito::after {
  background: radial-gradient(ellipse at 50% 50%, transparent 60%, #9b1b2b77 100%);
}
${R}[data-afty-condicoes~="sangramento"] > .afty-camada-efeito::after { opacity: 1; }

@keyframes jjk-nobara-ressonancia { 0%, 100% { opacity: 0.2; transform: scale(0.96); } 50% { opacity: 1; transform: scale(1.04); } }
`),
  },
  {
    id: "jjk-nanami",
    nome: "Kento Nanami",
    fonte: FONTE.lora,
    vars: {
      "--afty-fundo": "#ece6d2",
      "--afty-fundo-brilho": "radial-gradient(120% 60% at 50% -10%, #ffffffaa, transparent 70%)",
      "--afty-card": "#f7f2e3",
      "--afty-poco": "#e4dcc4",
      "--afty-borda": "#d3c8a8",
      "--afty-borda-forte": "#b3a67f",
      "--afty-texto": "#22261c",
      "--afty-texto-suave": "#4f5540",
      "--afty-texto-fraco": "#5c614d",
      "--afty-destaque": "#30669b",
      "--afty-destaque-texto": "#1f4c78",
      "--afty-destaque-fundo": "#30669b26",
      "--afty-pv": "#b4232f",
      "--afty-pe": "#30669b",
      "--afty-pvtemp": "#8a5d00",
      "--afty-alma": "#6b4f9a",
      "--afty-cura": "#2f6b2f",
      "--afty-aviso": "#8a5a00",
      "--afty-veu": "rgb(40 38 25 / 0.45)",
      "--afty-sombra": "0 2px 10px rgb(60 55 30 / 0.16)",
      ...VEU_GRUDADO,
    },
    css: css("Kento Nanami: o terno, a gravata e a Proporção 7:3", `
${R} { color-scheme: light; }

/* A gravata: pintas discretas na ponta da placa. */
${R} .afty-placa {
  background:
    radial-gradient(circle at 92% 30%, #6b5a2a22 0 3px, transparent 4px),
    radial-gradient(circle at 96% 55%, #6b5a2a22 0 2px, transparent 3px),
    radial-gradient(circle at 89% 72%, #6b5a2a22 0 3px, transparent 4px),
    linear-gradient(115deg, #f2ead4, var(--afty-card) 60%);
}

/* A Proporção 7:3: o fio de cada título marca o ponto fraco, a sete décimos. */
${R} .afty-card-titulo {
  background: linear-gradient(90deg, #30669b55 0 70%, #b4232f 70% calc(70% + 6px), #30669b22 calc(70% + 6px)) left bottom / 100% 2px no-repeat;
  padding-block-end: 4px;
}

/* Hora Extra: em combate, a luz do fim da tarde entra pelas bordas. */
${R} > .afty-camada-efeito::before {
  background: radial-gradient(ellipse at 50% 50%, transparent 55%, #c2711f40 100%);
}
${R}[data-afty-combate="sim"] > .afty-camada-efeito::before {
  opacity: 1;
  animation: jjk-nanami-hora-extra 16s ease-in-out infinite;
}

/* A Vida crítica avermelha as bordas. */
${R} > .afty-camada-efeito::after {
  background: radial-gradient(ellipse at 50% 50%, transparent 58%, #b4232f55 100%);
}
${R}:is([data-afty-nivel-pv="critico"], [data-afty-nivel-pv="zerado"]) > .afty-camada-efeito::after { opacity: 1; }

@keyframes jjk-nanami-hora-extra { 0%, 100% { opacity: 0.6; } 50% { opacity: 1; } }
`),
  },
  {
    id: "jjk-geto",
    nome: "Suguru Geto",
    fonte: FONTE.cormorant,
    vars: {
      "--afty-fundo": "#0d0b12",
      "--afty-fundo-brilho": "radial-gradient(120% 60% at 50% -10%, #564a9444, transparent 70%)",
      "--afty-card": "#18141f",
      "--afty-poco": "#09070d",
      "--afty-borda": "#2b2436",
      "--afty-borda-forte": "#453a57",
      "--afty-texto": "#ece7f2",
      "--afty-texto-suave": "#b2a8c2",
      "--afty-texto-fraco": "#8a809b",
      "--afty-destaque": "#9b7bd4",
      "--afty-destaque-texto": "#d8c8ff",
      "--afty-destaque-fundo": "#3e2c6166",
      "--afty-pv": "#e25f7a",
      "--afty-pe": "#b39ddb",
      "--afty-pvtemp": "#d8b46a",
      "--afty-alma": "#7fd1b9",
      "--afty-cura": "#8bc98a",
      "--afty-aviso": "#d8b46a",
      ...VEU_GRUDADO,
    },
    css: css("Suguru Geto: a Kesa e as Maldições em volta", `
/* A Kesa: a faixa do manto cruzando a placa. */
${R} .afty-placa {
  background:
    linear-gradient(115deg, transparent 62%, #3a3324 62% 64%, #4a4130 64% 70%, #3a3324 70% 72%, transparent 72%),
    linear-gradient(115deg, #231b30, var(--afty-card) 58%);
}
${R} .afty-nome { font-weight: 700; letter-spacing: 0.02em; }
${R} .afty-card-titulo { color: #d8c8ff; }

/* As Maldições girando devagar em volta da ficha. */
${R} > .afty-camada-efeito::before {
  inset: -50%;
  background: conic-gradient(from 0deg at 50% 50%, transparent 0 20%, #564a9426 28%, transparent 36% 58%, #7fd1b914 66%, transparent 74%);
  opacity: 0.55;
  animation: jjk-geto-giro 90s linear infinite;
}
${R}[data-afty-combate="sim"] > .afty-camada-efeito::before { opacity: 1; }

/* Com a Alma instável, a borda escurece em roxo. */
${R} > .afty-camada-efeito::after {
  background: radial-gradient(ellipse at 50% 50%, transparent 55%, #2a134a99 100%);
}
${R}[data-afty-estado-alma] > .afty-camada-efeito::after { opacity: 1; }

@keyframes jjk-geto-giro { to { transform: rotate(1turn); } }
`),
  },
  {
    id: "jjk-yuta",
    nome: "Yuta Okkotsu",
    fonte: FONTE.inter,
    vars: {
      "--afty-fundo": "#0b0b10",
      "--afty-fundo-brilho": "radial-gradient(120% 60% at 50% -10%, #f2f2f72b, transparent 70%)",
      "--afty-card": "#17171f",
      "--afty-poco": "#08080c",
      "--afty-borda": "#2a2a36",
      "--afty-borda-forte": "#474757",
      "--afty-texto": "#f4f4f8",
      "--afty-texto-suave": "#b8b8c8",
      "--afty-texto-fraco": "#8b8b9d",
      "--afty-destaque": "#e7e7f1",
      "--afty-destaque-texto": "#ffffff",
      "--afty-destaque-fundo": "#ffffff1a",
      "--afty-pv": "#e05a8a",
      "--afty-pe": "#a5b4fc",
      "--afty-pvtemp": "#f4f4f8",
      "--afty-alma": "#f0a6ca",
      "--afty-cura": "#86efac",
      "--afty-aviso": "#fcd34d",
      ...VEU_GRUDADO,
    },
    css: css("Yuta Okkotsu: o uniforme branco e a Rika", `
/* O uniforme branco: a placa clara no topo, que some no cartão. */
${R} .afty-placa {
  border-block-start: 2px solid #f4f4f8;
  background: linear-gradient(180deg, #2a2a35, var(--afty-card) 45%);
}
${R} .afty-aba[aria-selected="true"] { box-shadow: inset 0 -2px 0 #f4f4f8; }

/* A katana: um fio de luz no topo de cada cartão em combate. */
${R}[data-afty-combate="sim"] .afty-card { border-block-start-color: #f4f4f855; }

/* Rika: com a Transformação ligada, a borda escurece em magenta e respira. */
${R} > .afty-camada-efeito::before {
  background:
    radial-gradient(ellipse at 50% 110%, #e05a8a44, transparent 55%),
    radial-gradient(ellipse at 50% 50%, transparent 55%, #2a0a1aaa 100%);
}
${R}[data-afty-transformacao="ligada"] > .afty-camada-efeito::before {
  opacity: 1;
  animation: jjk-yuta-rika 5s ease-in-out infinite;
}

/* A Vida crítica: a borda de rosa forte. */
${R} > .afty-camada-efeito::after {
  background: radial-gradient(ellipse at 50% 50%, transparent 60%, #e05a8a55 100%);
}
${R}:is([data-afty-nivel-pv="critico"], [data-afty-nivel-pv="zerado"]) > .afty-camada-efeito::after { opacity: 1; }

@keyframes jjk-yuta-rika { 0%, 100% { opacity: 0.7; } 50% { opacity: 1; } }
`),
  },
];

/**
 * O tema que um modelo deixa na ficha. Começa do tema em branco que o chamador entrega e preserva a imagem de fundo
 * que a pessoa já escolheu, que é dela e não do modelo.
 */
export function temaDoModelo(modelo, temaAtual, emBranco) {
  return {
    ...emBranco,
    presetId: "padrao",
    vars: { ...modelo.vars },
    fonte: modelo.fonte,
    css: modelo.css,
    ligado: true,
    face: "1",
    imagem: temaAtual?.imagem ?? emBranco.imagem,
    modelo: modelo.id,
  };
}
