/* VTT dos Encontros, o MENU DO TOKEN: os itens, quem vê cada um e o ENCAIXE dos itens de fora.
   Tarefa T-13, 2026-12-09. Plano: PLANO-VTT-GRIMORIO-v1.2, seção 2.4 (toque longo ou botão direito) e norma D-70.

   FOLHA, zero imports: o assert lê a lista sem o React nem o motor, e a Sala (T-34) registra os itens dela sem
   puxar a tela. Quem desenha é ./MenuDoToken.jsx, e a moldura o recebe por `renderMenuDoToken(id, fechar)`.

   O menu mostra só o que o papel pode fazer. O que depende de outra coisa (a tela não ligou o painel, o personagem
   não tem visão) fica Indisponível, sem sumir do lugar. Na vez do token, Ações vem em primeiro.

   ENCAIXE (seção 6.3: o menu é de T-13, depois T-34). Item de fora entra por `registrarItemDoMenu`, num arquivo
   próprio importado por ./itens.js (uma linha por tarefa):
     { id, rotulo, icone, ordem, papeis, visivel?(ctx), indisponivel?(ctx), campos?(ctx), rotuloDoEnvio?, aoAcionar(ctx, valores?) }
   `ctx` é `{ id, papel, ehDono, naVez, combatente, token, contexto }`, com `contexto` o que a tela mandou ao menu
   (a Sala manda o dela). `indisponivel` devolve o motivo em Title Case, ou null. `ordem` 75 fica junto de Dono
   (Dono e Delegar), entre Dono (70) e Esconder no Mapa (80). `papeis` ausente é só o Mestre.
   `campos` (T-34) abre um submenu com escolhas antes de agir: `[{ id, rotulo, padrao, opcoes: [{ valor, rotulo }] }]`, e o
   `aoAcionar` recebe `{ [id]: valor }` quando todos têm valor.

   DELEGADO (T-34): o que é do dono (`doDono`) também vale para quem recebeu a delegação, conforme a permissão que o item pede em
   `escopo`. Quem diz é `contexto.delegacao.escopoMeu(id)` da Sala, que volta null durante a Intervenção. */

export const PAPEIS_DO_MENU = Object.freeze(["mestre", "jogador", "espectador"]);
const SO_MESTRE = Object.freeze(["mestre"]);

export const MOTIVOS_DO_MENU = Object.freeze({
  INDISPONIVEL: "Indisponível",
  PERSONAGEM_SEM_VISAO: "Personagem Sem Visão",
  SEM_PEGADA: "Sem Pegada Definida",
});

/* `precisa`: o item só funciona se a tela mandou o que ele chama. `doDono`: o jogador só vê no que é dele ou, com o `escopo`
   que o item pede ("mover" ou "moverEAgir"), no que lhe delegaram.
   `submenu`: abre uma lista dentro do menu. `noMapa`: pede o token na cena. */
export const ITENS_DO_MENU = Object.freeze([
  { id: "abrirFicha", rotulo: "Abrir Ficha", ordem: 10, papeis: ["mestre", "jogador", "espectador"], precisa: "aoAbrirFicha" },
  { id: "marcarAlvo", rotulo: "Marcar Como Alvo", ordem: 20, papeis: ["mestre", "jogador"], precisa: "aoMarcarAlvo" },
  { id: "acoes", rotulo: "Ações", ordem: 30, papeis: ["mestre", "jogador"], doDono: true, escopo: "moverEAgir", precisa: "aoAbrirAcoes" },
  { id: "danoECura", rotulo: "Dano e Cura", ordem: 40, papeis: ["mestre", "jogador"], precisa: "aoDanoECura" },
  { id: "condicoes", rotulo: "Condições", ordem: 50, papeis: ["mestre", "jogador"], doDono: true, escopo: "moverEAgir", precisa: "aoCondicoes" },
  { id: "visao", rotulo: "Visão", ordem: 60, papeis: ["mestre"], submenu: true },
  { id: "dono", rotulo: "Dono", ordem: 70, papeis: ["mestre"], submenu: true, precisa: "opcoesDeDono" },
  { id: "esconder", rotulo: "Esconder no Mapa", ordem: 80, papeis: ["mestre"], noMapa: true },
  { id: "elevacao", rotulo: "Elevação", ordem: 90, papeis: ["mestre", "jogador"], doDono: true, escopo: "mover", submenu: true, noMapa: true },
  { id: "tamanho", rotulo: "Tamanho Manual", ordem: 100, papeis: ["mestre"], submenu: true, noMapa: true },
  { id: "tirar", rotulo: "Tirar da Cena", ordem: 110, papeis: ["mestre"], noMapa: true },
].map((i) => Object.freeze(i)));

export const ROTULO_MOSTRAR = "Mostrar no Mapa";
export const ROTULO_AUTOMATICO = "Automático";
export const ROTULO_VOLTAR = "Voltar";
export const ROTULO_APLICAR = "Aplicar";
export const ROTULO_METROS = "Metros";
export const ROTULO_DO_MENU = "Menu do Token";
export const ROTULOS_DE_TAMANHO = Object.freeze({
  minusculo: "Minúsculo", pequeno: "Pequeno", medio: "Médio", grande: "Grande", enorme: "Enorme", colossal: "Colossal",
});

/* ---------- o encaixe ---------- */

const registrados = new Map();
let prontos = [];
const ouvintes = new Set();
const texto = (v) => typeof v === "string" && v.trim() !== "";

function refazer() {
  prontos = [...registrados.values()].sort((a, b) => a.ordem - b.ordem || a.id.localeCompare(b.id));
  for (const f of ouvintes) f();
}

/** Registra um item de fora. O mesmo id troca o anterior. Devolve quem o tira. */
export function registrarItemDoMenu(item) {
  if (!texto(item?.id) || !texto(item.rotulo) || !item.icone || typeof item.aoAcionar !== "function"
    || (item.campos !== undefined && (typeof item.campos !== "function" || !texto(item.rotuloDoEnvio)))
    || ITENS_DO_MENU.some((i) => i.id === item.id)) {
    throw new Error(`Item Inválido: ${item?.id ?? "sem id"}`);
  }
  const pronto = Object.freeze({
    ordem: 75,
    ...item,
    papeis: Array.isArray(item.papeis) ? item.papeis.filter((p) => PAPEIS_DO_MENU.includes(p)) : SO_MESTRE,
  });
  registrados.set(pronto.id, pronto);
  refazer();
  return () => {
    if (registrados.get(pronto.id) !== pronto) return;
    registrados.delete(pronto.id);
    refazer();
  };
}

/** A lista de agora: a MESMA até alguém registrar, para o `useSyncExternalStore`. */
export const itensDoEncaixe = () => prontos;
export function assinarItensDoMenu(f) {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
}

/* ---------- a lista do menu ---------- */

const chamar = (f, ctx, padrao) => {
  try {
    return f(ctx);
  } catch {
    return padrao;
  }
};

/** Os campos do submenu de um item de fora, ou lista vazia. */
export const camposDoItem = (item, ctx) => {
  const lista = item?.campos ? chamar(item.campos, ctx, []) : [];
  return Array.isArray(lista) ? lista : [];
};

/** O valor de cada campo: o escolhido enquanto ainda está entre as opções, senão o padrão, senão null. */
export function valoresDosCampos(campos, escolhidos = {}) {
  return Object.fromEntries(campos.map((c) => {
    const tem = (v) => v != null && c.opcoes.some((o) => o.valor === v);
    return [c.id, tem(escolhidos[c.id]) ? escolhidos[c.id] : tem(c.padrao) ? c.padrao : null];
  }));
}

/**
 * Os itens do menu, na ordem, para um papel e um token. Cada um: `{ id, rotulo, motivo, submenu, doEncaixe }`, com
 * `motivo` null quando está livre e o item de fora em `doEncaixe`.
 *
 * `ctx`: `{ id, papel, ehDono, naVez, combatente: { tipo }, token: { escondido }, ligados: { aoAbrirFicha: true, ... },
 * contexto }`. `ligados` diz o que a tela mandou (as chaves de `precisa`).
 */
export function montarMenu(ctx = {}, extras = itensDoEncaixe()) {
  const papel = PAPEIS_DO_MENU.includes(ctx.papel) ? ctx.papel : "espectador";
  const ligados = ctx.ligados ?? {};
  const delegado = papel === "jogador" && ctx.contexto?.delegacao ? chamar((c) => c.contexto.delegacao.escopoMeu(c.id), ctx, null) : null;
  const controla = (i) => ctx.ehDono || delegado === "moverEAgir" || (delegado === "mover" && i.escopo === "mover");
  const doPapel = (i) => i.papeis.includes(papel) && !(i.doDono && papel === "jogador" && !controla(i));
  const lista = [];
  for (const i of ITENS_DO_MENU) {
    if (!doPapel(i)) continue;
    let motivo = null;
    if ((i.precisa && !ligados[i.precisa]) || (i.noMapa && !ctx.token)) motivo = MOTIVOS_DO_MENU.INDISPONIVEL;
    if (i.id === "visao" && ctx.combatente?.tipo === "personagem") motivo = MOTIVOS_DO_MENU.PERSONAGEM_SEM_VISAO;
    const rotulo = i.id === "esconder" && ctx.token?.escondido ? ROTULO_MOSTRAR : i.rotulo;
    const ordem = i.id === "acoes" && ctx.naVez ? 0 : i.ordem;
    lista.push({ id: i.id, rotulo, motivo, submenu: !!i.submenu, ordem, doEncaixe: null });
  }
  for (const e of extras) {
    if (!e.papeis.includes(papel)) continue;
    if (e.visivel && !chamar(e.visivel, ctx, false)) continue;
    const motivo = e.indisponivel ? chamar(e.indisponivel, ctx, MOTIVOS_DO_MENU.INDISPONIVEL) ?? null : null;
    lista.push({ id: e.id, rotulo: e.rotulo, motivo, submenu: !!e.campos, ordem: e.ordem, doEncaixe: e });
  }
  return lista.sort((a, b) => a.ordem - b.ordem || a.id.localeCompare(b.id));
}
