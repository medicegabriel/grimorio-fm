/**
 * ============================================================
 * PERÍCIAS E TESTES — GRIMÓRIO AFTY
 * ============================================================
 * Conteúdo é DADO (ver roadmap). Transcrição VERBATIM da seção "LISTA DE
 * PERÍCIAS" (tabela Perícia / Atributo Chave / Requer Treinamento? /
 * Complementar) e das descrições individuais, mandadas pelo autor em
 * 2026-07-27.
 *
 * Colunas do livro → campos:
 *   • atributo: chave do Atributo Chave (Força→forca, Presença→presenca, etc.).
 *   • requerTreinamento: a perícia só pode ser usada se a criatura for treinada
 *     nela (coluna "Requer Treinamento?" = Sim).
 *   • complementar: perícia que NÃO entra por padrão no jogo, opcional por
 *     campanha (coluna "Complementar" = Sim). Também é possível remover perícias
 *     padrão (ex.: Tecnologia numa campanha de época), a critério do Mestre.
 *   • descricao / exemplos / nota: os três parágrafos de cada verbete.
 *
 * Ordem = a da tabela do livro (alfabética). Ids estáveis, snake_case sem acento.
 *
 * ⚠ VERBATIM, com os deslizes do livro preservados: "quebrar amarras o
 * segurando" (Atletismo) e "mudar os fatos enquanto contra o que aconteceu"
 * (Enganação). O travessão em Tecnologia também é do original.
 *
 * ============================================================
 * OS TRÊS TIPOS DE TESTE (autor, 2026-07-27)
 * ============================================================
 * Perícias, Jogadas de Ataque e Testes de Resistência compartilham a MESMA
 * forma: `d20 + mod do atributo + metade do nível + bônus de treinamento
 * (se treinado) + outros bônus`. O que este arquivo devolve é a parte fixa
 * (tudo menos o d20). Ver `resolveTestes`.
 *
 * Os Testes de Resistência (os 5 nomeados) moram em AFTY_RESISTENCIAS, em
 * ./afty-schema.js, porque outros sistemas já os liam de lá.
 * ============================================================
 */

// As duas listas cruas vêm de um módulo FOLHA para não fechar ciclo com
// afty-origens.js, que as lê durante a própria inicialização. Ver o cabeçalho de lá.
import {
  AFTY_PERICIAS, AFTY_ATAQUES, PERICIA_GUERRA, ehPericiaOficio, ALVO_TODOS_OFICIOS, ALVO_QUATRO_MANOBRAS,
} from "./afty-pericias-catalogo";
export { AFTY_PERICIAS, AFTY_ATAQUES };
import { AFTY_ATTRS } from "./afty-schema";
import {
  DANO_CRIATURA_POR_PATAMAR, ehFichaEclesiastes, periciasDaFicha, resistenciasDaFicha,
} from "../eclesiastes/regras";
import {
  valorCanal, detalhesDoCanal, valorCanalEscopos, detalhesDoCanalEscopos, escoposDaArma,
  resolverEfeitosDanoFinal, casaEscopoDaLinha, atributosDeAtaqueDoMotor, atributosDeAtaqueDaLinha,
} from "./afty-efeitos";
// Quem separa a régua da criatura da do jogador nos três testes.
import { regraDo } from "./afty-sistema";
import { fonteParticipaDoConcentrado } from "./afty-ataque-concentrado";
/* A escada de dados da ficha de jogador. Na criatura nada disto roda: lá o dano
   é fórmula fechada e o dado da tabela da arma não entra. */
import {
  moverNivel, maiorDadoDe, maximoDe, lerDado, ESCADAS_DESARMADO_NO_MOTOR, DESARMADO_PADRAO,
} from "./afty-niveis-dano";
// O pacote de perícias e TR que a Classe inicial concede, na ficha de jogador.
/* `vagasDoPacote` e não o `totalPericiasDoJogador`: o total do jogador agora sai
   da SOMA das parcelas do hover, e o pacote é uma delas. As duas contas têm de
   dar no mesmo número, e há assert comparando. */
import { vagasDoPacote, pacoteInicialDaFicha } from "./afty-especializacoes";

/* AFTY_PERICIAS mora em ./afty-pericias-catalogo.js e é reexportado no topo. */

const BY_ID = Object.fromEntries([...AFTY_PERICIAS, PERICIA_GUERRA].map((p) => [p.id, p]));
export const getPericia = (id) => BY_ID[id] || null;

/* ============================================================ */
/* CATÁLOGO DA FICHA                                             */
/* ============================================================ */
/*
 * O catálogo do livro continua imutável em afty-pericias-catalogo.js. A ficha
 * pode acrescentar perícias de homebrew e escolher a ORDEM, porque duas mesas
 * organizam o mesmo catálogo de formas diferentes.
 *
 * ⚠ AS PERÍCIAS DO LIVRO ESTÃO TODAS NA FICHA, SEMPRE (autor, 2026-08-30).
 * `periciasOrdem` diz só a ORDEM, e não quem entra: a lista salva de uma ficha
 * antiga recebe de volta as que faltam, cada uma na posição que ocupa no
 * catálogo. Antes entravam só as padrão e as três complementares ficavam num
 * painel de sugestões, que saiu junto com esta regra.
 *
 * ⚠ E POR ISSO NÃO EXISTE MAIS REMOVER PERÍCIA DO LIVRO: sem o painel de
 * sugestões não haveria como trazê-la de volta. Só as personalizadas saem, e o
 * botão Nova perícia as refaz.
 *
 * Qual é o catálogo "do livro" depende da edição: `periciasDaFicha`
 * (eclesiastes/regras.js) acrescenta a Guerra nas fichas do Eclesiastes.
 */

const ATTR_KEYS = new Set(AFTY_ATTRS.map((a) => a.key));
const CUSTOM_PREFIX = "custom_";

const textoSeguro = (valor, max = 80) => String(valor ?? "").trim().slice(0, max);

export function normalizarPericiasPersonalizadas(creature) {
  const lista = Array.isArray(creature?.periciasPersonalizadas) ? creature.periciasPersonalizadas : [];
  const ids = new Set(AFTY_PERICIAS.map((p) => p.id));
  const out = [];
  for (const item of lista) {
    const id = textoSeguro(item?.id, 100);
    const nome = textoSeguro(item?.nome) || "Nova perícia";
    const atributo = ATTR_KEYS.has(item?.atributo) ? item.atributo : "inteligencia";
    if (!id.startsWith(CUSTOM_PREFIX) || ids.has(id)) continue;
    ids.add(id);
    out.push({ id, nome, atributo, personalizada: true });
  }
  /* AS DO PACOTE (2026-11-09): vêm de `pericias` dos addons que a ficha carrega. Não são
     `personalizada` de propósito: a pessoa não renomeia nem remove, quem manda é o pacote. O id leva o
     pacote na frente e o prefixo `custom_`, que é o que o saneamento do resto do código já aceita. */
  const addons = Array.isArray(creature?.addons) ? creature.addons : [];
  for (const pacote of addons) {
    const dono = String(pacote?.id ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");
    if (!dono || !Array.isArray(pacote?.pericias)) continue;
    for (const item of pacote.pericias) {
      const local = String(item?.id ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");
      const nome = textoSeguro(item?.nome);
      if (!local || !nome) continue;
      const id = `${CUSTOM_PREFIX}${dono}_${local}`;
      if (ids.has(id)) continue;
      ids.add(id);
      const permitidos = Array.isArray(item.atributos) ? item.atributos.filter((a) => ATTR_KEYS.has(a)) : [];
      const atributo = ATTR_KEYS.has(item.atributo) ? item.atributo : (permitidos[0] ?? "inteligencia");
      out.push({ id, nome, atributo, doPacote: dono, ...(permitidos.length > 1 ? { atributosPermitidos: permitidos } : {}) });
    }
  }
  return out;
}

/**
 * A troca MANUAL de atributo de perícia, saneada: `{ [periciaId]: chave }`.
 *
 * Pedido do autor em 2026-09-05: *"coloque a opção de mudar os Atributos da
 * Perícia de forma manual, muita gente precisa disso por N fontes diferentes
 * como Treinos Próprios e etc, que o sistema não comporta sem Addon e eu não vou
 * fazer addon pra todo mundo"*.
 *
 * ⚠ ELA É O ESCAPE HATCH, e não mais um caminho de catálogo. As outras três
 * trocas (livro, origem, Treinamento) descrevem regras que o Afty conhece. Esta
 * existe justamente para a regra que ele NÃO conhece, e por isso não pede nem
 * pré-requisito nem justificativa: quem responde por ela é a mesa.
 *
 * ⚠ O SANEAMENTO É POR ATRIBUTO, e não por perícia. Uma chave de atributo que
 * não existe é descartada, e a linha volta ao padrão do livro. Já um ID DE
 * PERÍCIA desconhecido passa de propósito: perícia personalizada tem id gerado,
 * e um Addon pode trazer perícia nova. Guardar a escolha de uma linha que hoje
 * não está na ficha é o mesmo que o `periciaOficios` faz, e é o que faz
 * desligar e religar um Addon não apagar a escolha de ninguém.
 */
export function atributosDePericiaManuais(creature) {
  const bruto = creature?.periciaAtributoManual;
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return {};
  const out = {};
  for (const [id, chave] of Object.entries(bruto)) {
    if (typeof id === "string" && id && ATTR_KEYS.has(chave)) out[id] = chave;
  }
  return out;
}

/* O MESMO ESCAPE HATCH NO TESTE DE RESISTÊNCIA E NA JOGADA DE ATAQUE (autor,
   2026-10-02: *"Assim como em Pericias, faça que Testes de Resistência e Testes
   de Ataque eu possa clicar no atributo e mudar ele"*). Campos
   `trAtributoManual` e `ataqueAtributoManual`, no formato do das perícias.

   ⚠ AQUI O ID DESCONHECIDO CAI, ao contrário do das perícias. As cinco linhas de
   TR e as três de ataque são fixas no livro: não existe TR personalizado nem
   Addon que traga ataque novo, então não há escolha de linha ausente a guardar. */
const atributosManuaisFechados = (bruto, ids) => {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return {};
  const out = {};
  for (const id of ids) {
    if (ATTR_KEYS.has(bruto[id])) out[id] = bruto[id];
  }
  return out;
};
export const atributosDeTRManuais = (creature) =>
  atributosManuaisFechados(creature?.trAtributoManual, resistenciasDaFicha(creature).map((r) => r.value));
export const atributosDeAtaqueManuais = (creature) =>
  atributosManuaisFechados(creature?.ataqueAtributoManual, AFTY_ATAQUES.map((a) => a.id));

export function novaPericiaPersonalizada() {
  const token = globalThis.crypto?.randomUUID?.().replaceAll("-", "_")
    ?? `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  return { id: `${CUSTOM_PREFIX}${token}`, nome: "Nova perícia", atributo: "inteligencia" };
}

export function idsPericiasAtivas(creature) {
  const personalizadas = normalizarPericiasPersonalizadas(creature);
  const doLivro = periciasDaFicha(creature);
  const disponiveis = new Set([
    ...doLivro.map((p) => p.id),
    ...personalizadas.map((p) => p.id),
  ]);
  const ordemBruta = Array.isArray(creature?.periciasOrdem) ? creature.periciasOrdem : [];
  const vistos = new Set();
  const ordem = [];
  for (const id of ordemBruta) {
    if (!disponiveis.has(id) || vistos.has(id)) continue;
    vistos.add(id);
    ordem.push(id);
  }
  /* Toda perícia do livro que a ordem salva não citar entra aqui, LOGO DEPOIS
     da vizinha de catálogo mais próxima que já está na lista. Empilhá-las no
     fim jogaria Direção, Sobrevivência e Teologia para baixo de tudo em toda
     ficha feita antes de 2026-08-30, que é quando elas passaram a entrar. */
  for (let i = 0; i < doLivro.length; i++) {
    const id = doLivro[i].id;
    if (vistos.has(id)) continue;
    vistos.add(id);
    let pos = 0;
    for (let j = i - 1; j >= 0; j--) {
      const anterior = ordem.indexOf(doLivro[j].id);
      if (anterior >= 0) { pos = anterior + 1; break; }
    }
    ordem.splice(pos, 0, id);
  }
  // Uma perícia personalizada de uma ficha importada não pode desaparecer só
  // porque uma versão antiga ainda não gravava a ordem explicitamente.
  for (const p of personalizadas) {
    if (!vistos.has(p.id)) ordem.push(p.id);
  }
  return ordem;
}

/* ============================================================ */
/* OFÍCIO REPETIDO                                               */
/* ============================================================ */
/*
 * ⚠ CONTAGEM ÍMPAR GANHA UM OFÍCIO A MAIS (autor, 2026-08-30). A tela mostra
 * as perícias em duas colunas, e um número ímpar deixa uma delas mais curta.
 * O desempate é um Ofício, e não uma linha vazia, porque Ofício é a única
 * perícia que o personagem pode ter mais de uma vez: são vinte no livro (par),
 * então o extra aparece quando a ficha cria uma perícia personalizada ou uma
 * linha pelo botão Novo Ofício, que desde 2026-09-16 também entra na conta. No
 * Eclesiastes são vinte e uma com a Guerra, e a mesma conta dá o desempate.
 *
 * ⚠ E ELE É UM OFÍCIO DE VERDADE (autor, 2026-08-30): tem proficiência
 * própria e Ofícios escolhidos próprios, então dá para ser Treinado num e
 * Mestre em outro. Por isso ele NÃO some quando a contagem volta a ser par: uma
 * linha treinada que evapora levaria a vaga gasta junto, calada.
 */

const OFICIO_ID = "oficio";
const OFICIO_EXTRA_ID = /^oficio__(\d+)$/;
// Chaves reservadas das duas linhas de Ofício concedidas por Talento. Ficam
// locais para este módulo folha não importar o catálogo de Talentos e fechar um
// ciclo com Habilidades e Combate durante a inicialização.
const OFICIO_TALENTO_ARTESAO = "oficio__9001";
const OFICIO_TALENTO_TEMPESTADE = "oficio__9002";
const oficioDeTalento = (id) => id === OFICIO_TALENTO_ARTESAO || id === OFICIO_TALENTO_TEMPESTADE;

/* ⚠ O `ehPericiaOficio` MUDOU DE CASA em 2026-09-01, e quem importava daqui
   continua importando daqui. Ele desceu para o afty-pericias-catalogo.js, que é
   FOLHA, porque o requisito de treino (`avaliarRequisitoDeTreino`) precisa dele e
   é lido por Habilidades, Talentos e Aptidões: importar ESTE arquivo em qualquer
   um dos três fecharia o ciclo que a separação do catálogo existe para evitar. */
export { ehPericiaOficio, ALVO_TODOS_OFICIOS, ALVO_QUATRO_MANOBRAS };

/**
 * Os Ofícios escolhidos numa linha de Ofício.
 *
 * `periciaOficios` é um objeto id para lista de nomes. O formato ANTIGO era uma
 * lista solta, que valia para o Ofício do livro, e antes dele um `periciaOficio`
 * de nome único. Os três são lidos aqui para nenhuma ficha salva perder o que
 * escolheu, e a normalização do schema converte na abertura.
 */
export function oficiosDaFicha(creature, id = OFICIO_ID) {
  const bruto = creature?.periciaOficios;
  let lista = [];
  if (Array.isArray(bruto)) lista = id === OFICIO_ID ? bruto : [];
  else if (bruto && typeof bruto === "object") lista = bruto[id] ?? [];
  else if (id === OFICIO_ID && creature?.periciaOficio) lista = [creature.periciaOficio];
  const config = creature?.talentosConfig ?? {};
  const talentoAtivo = (talentoId) => (creature?.talentos ?? []).includes(talentoId);
  if (id === OFICIO_TALENTO_ARTESAO && talentoAtivo("tal_artesao_amaldicoado")) {
    const nome = config.tal_artesao_amaldicoado?.ferramenta;
    if (["Ferreiro", "Canalizador"].includes(nome)) lista = [...lista, nome];
  }
  if (id === OFICIO_TALENTO_TEMPESTADE && talentoAtivo("tal_tempestade_de_ideias")) {
    const nome = textoSeguro(config.tal_tempestade_de_ideias?.ferramenta);
    if (nome) lista = [...lista, nome];
  }
  return [...new Set((Array.isArray(lista) ? lista : []).map((n) => textoSeguro(n)).filter(Boolean))];
}

/** Linhas de Ofício que a pessoa acrescentou manualmente pelo criador. */
export function oficiosExtrasDaFicha(creature) {
  const bruto = Array.isArray(creature?.periciasOficiosExtras)
    ? creature.periciasOficiosExtras
    : [];
  const ids = new Map();
  for (const id of bruto) {
    if (oficioDeTalento(id)) continue;
    const match = OFICIO_EXTRA_ID.exec(String(id ?? ""));
    const numero = Number(match?.[1]);
    if (Number.isInteger(numero) && numero >= 2) ids.set(`oficio__${numero}`, numero);
  }
  return [...ids].sort((a, b) => a[1] - b[1]).map(([id]) => id);
}

/** O Ofício repetido guarda alguma coisa? É o que o mantém na ficha. */
export const oficioExtraOcupado = (creature, id) => {
  const prof = creature?.pericias?.[id];
  return prof === "treinado" || prof === "mestre" || oficiosDaFicha(creature, id).length > 0;
};

const numeroDoOficio = (id) => Number(OFICIO_EXTRA_ID.exec(String(id ?? ""))?.[1]);

/* Todo `oficio__N` que a ficha guarda (faixa ou Ofícios escolhidos), olhando as
   DUAS chaves. Não para no primeiro buraco: um Ofício preenchido depois de uma
   linha removida continuava gravado e sumia da tela. */
const numerosGuardados = (creature) => {
  const ids = new Set([
    ...Object.keys(creature?.pericias ?? {}),
    ...(creature?.periciaOficios && !Array.isArray(creature.periciaOficios)
      ? Object.keys(creature.periciaOficios) : []),
  ]);
  return [...ids]
    .filter((id) => !oficioDeTalento(id))
    .filter((id) => oficioExtraOcupado(creature, id))
    .map(numeroDoOficio)
    .filter((n) => Number.isInteger(n) && n >= 2);
};

export function catalogoPericiasDaFicha(creature) {
  const personalizadas = normalizarPericiasPersonalizadas(creature);
  const porId = new Map([
    ...periciasDaFicha(creature).map((p) => [p.id, p]),
    ...personalizadas.map((p) => [p.id, p]),
  ]);
  const lista = idsPericiasAtivas(creature).map((id) => porId.get(id)).filter(Boolean);

  const base = porId.get(OFICIO_ID);
  if (!base) return lista;
  const oficioExtra = (n) => ({ ...base, id: `oficio__${n}`, oficioExtra: true });
  const talentos = new Set(Array.isArray(creature?.talentos) ? creature.talentos : []);
  const config = creature?.talentosConfig ?? {};
  const oficiosTalento = [
    talentos.has("tal_artesao_amaldicoado")
      && ["Ferreiro", "Canalizador"].includes(config.tal_artesao_amaldicoado?.ferramenta)
      ? { ...base, id: OFICIO_TALENTO_ARTESAO, oficioExtra: true, oficioTalento: true }
      : null,
    talentos.has("tal_tempestade_de_ideias")
      && textoSeguro(config.tal_tempestade_de_ideias?.ferramenta)
      ? { ...base, id: OFICIO_TALENTO_TEMPESTADE, oficioExtra: true, oficioTalento: true }
      : null,
  ].filter(Boolean);
  /* ⚠ A CLASSE PODE EXIGIR MAIS DE UMA LINHA DE OFÍCIO (2026-08-31). O
     Combatente e o Conjurador treinam DOIS Ofícios, e a linha repetida só
     nascia depois de alguém escrever algo nela: a segunda concessão da Classe
     não teria onde pousar, e a ficha mostraria uma perícia concedida a menos
     sem dizer nada. O mínimo vem do próprio pacote, que é onde o número mora. */
  const minimo = pacoteInicialDaFicha(creature?.especializacoes)?.periciasOficios ?? 0;
  // Os do mínimo, os que carregam escolha e os criados pelo botão ficam todos.
  const numeros = new Set([
    ...Array.from({ length: Math.max(0, minimo - 1) }, (_, i) => i + 2),
    ...numerosGuardados(creature),
    ...oficiosExtrasDaFicha(creature).map(numeroDoOficio),
  ]);
  /* ⚠ E O DESEMPATE CONTA TODAS AS LINHAS, AS MANUAIS INCLUSIVE (autor,
     2026-09-16: *"isso quebrou o código que deixava as perícias sempre PAR"*).
     Quando o botão Novo Ofício nasceu, a linha manual ficou fora da conta para
     cada clique somar exatamente uma, e a lista passou a ficar ímpar. Com a
     lista sempre par, o clique soma DUAS: ver `adicionarOficioExtra`. O
     desempate é o número seguinte ao maior, para nascer no fim dos Ofícios. */
  let desempate = null;
  if ((lista.length + numeros.size + oficiosTalento.length) % 2 === 1) {
    desempate = Math.max(1, ...numeros) + 1;
    numeros.add(desempate);
  }
  const extras = [...numeros]
    .filter((n) => Number.isInteger(n) && n >= 2)
    .sort((a, b) => a - b)
    .map((n) => (n === desempate ? { ...oficioExtra(n), desempate: true } : oficioExtra(n)));
  if (extras.length === 0 && oficiosTalento.length === 0) return lista;
  /* ⚠ O EXTRA ENTRA LOGO ABAIXO DO OFÍCIO DO LIVRO (autor, 2026-08-30), e não no
     fim da lista: os dois são a mesma perícia, e separá-los faria o segundo
     parecer outra coisa. Se o Ofício do livro tiver sido arrastado, os extras
     vão junto com ele. */
  const at = lista.findIndex((x) => x.id === OFICIO_ID);
  const corte = at >= 0 ? at + 1 : lista.length;
  return [...lista.slice(0, corte), ...extras, ...oficiosTalento, ...lista.slice(corte)];
}

/**
 * O botão Novo Ofício. Devolve a lista nova de `periciasOficiosExtras` e o id da
 * linha que abre.
 *
 * ⚠ SOMA SEMPRE DUAS LINHAS, porque a lista é sempre par. Sem desempate na tela,
 * a linha nova deixa a conta ímpar e o desempate nasce atrás dela. Com desempate
 * na tela, ele vira manual JUNTO: gravar só a linha nova tiraria o desempate, e
 * o clique trocaria uma linha vazia por outra sem a lista crescer.
 */
export function adicionarOficioExtra(creature) {
  const linhas = catalogoPericiasDaFicha(creature).filter((p) => ehPericiaOficio(p.id) && !p.oficioTalento);
  const maior = linhas.reduce((m, p) => Math.max(m, numeroDoOficio(p.id) || 1), 1);
  const desempate = linhas.find((p) => p.desempate)?.id;
  const novoId = `oficio__${maior + 1}`;
  return {
    periciasOficiosExtras: [...oficiosExtrasDaFicha(creature), ...(desempate ? [desempate] : []), novoId],
    novoId,
  };
}

/**
 * Remover uma linha manual. Devolve a lista nova e TODOS os ids que saem, para
 * quem chama limpar faixa, Ofícios e atributo de cada um.
 *
 * ⚠ Tirar uma linha deixa a conta ímpar quando não havia desempate. Aí sai junto
 * a ÚLTIMA linha manual VAZIA, e a lista encolhe duas. Sem nenhuma vazia, um
 * desempate vazio ocupa o lugar: uma linha preenchida nunca é apagada por tabela.
 */
export function removerOficioExtra(creature, id) {
  const manuais = oficiosExtrasDaFicha(creature);
  if (!manuais.includes(id)) return { periciasOficiosExtras: manuais, idsRemovidos: [] };
  const tinhaDesempate = catalogoPericiasDaFicha(creature).some((p) => p.desempate);
  const restantes = manuais.filter((item) => item !== id);
  const idsRemovidos = [id];
  if (!tinhaDesempate) {
    const vazia = [...restantes].reverse().find((item) => !oficioExtraOcupado(creature, item));
    if (vazia) idsRemovidos.push(vazia);
  }
  return {
    periciasOficiosExtras: restantes.filter((item) => !idsRemovidos.includes(item)),
    idsRemovidos,
  };
}

/* ============================================================ */
/* PROFICIÊNCIA                                                  */
/* ============================================================ */
/* Duas faixas: Treinado soma o Bônus de Treinamento (== Maestria) cheio,
   Mestre soma ele mais metade. Mora aqui porque vale para os três tipos de
   teste e para as Invocações, que re-exportam daqui. */

export const PROFICIENCIAS = [
  { value: "treinado", label: "Treinado" },
  { value: "mestre",   label: "Mestre" },
];

export const bonusProficiencia = (bt, prof) =>
  prof === "mestre" ? bt + Math.floor(bt / 2) : (prof === "treinado" ? bt : 0);

/** Custo em vagas: Mestre vale 2, Treinado vale 1, destreinado 0. */
export const custoProficiencia = (prof) => (prof === "mestre" ? 2 : prof === "treinado" ? 1 : 0);

/** Vagas gastas por um mapa { [id]: "treinado" | "mestre" }. */
export const usoPericias = (periciasProf = {}) =>
  Object.values(periciasProf || {}).reduce((s, p) => s + custoProficiencia(p), 0);

/* `periciasPadrao` saiu em 2026-08-30: as complementares deixaram de ficar de
   fora da ficha, então "as que entram por default" virou o catálogo inteiro. */
/** Perícias complementares (opcionais por campanha). */
export const periciasComplementares = () => AFTY_PERICIAS.filter((p) => p.complementar);

/**
 * Perícias que uma INVOCAÇÃO pode ser treinada: as comuns (padrão), exceto
 * Ofício (o livro proíbe treinar Invocação em Ofício). Complementares ficam de
 * fora por serem opcionais de campanha.
 */
export const periciasParaInvocacao = () =>
  AFTY_PERICIAS.filter((p) => !p.complementar && p.id !== "oficio");

/* ============================================================ */
/* OS TRÊS TIPOS DE TESTE                                        */
/* ============================================================ */

/* AFTY_ATAQUES mora em ./afty-pericias-catalogo.js e é reexportado no topo. */

/* ============================================================ */
/* MANOBRAS                                                      */
/* ============================================================ */
/* "Manobras são as ações: Agarrar, Derrubar, Desarmar e Empurrar. Todas
   envolvendo Testes de Atletismo e Acrobacia." (autor, 2026-07-28)

   Texto verbatim de cada uma, na Lista de Ações Comuns:

   • AGARRAR  — "teste de Atletismo contra um teste de Atletismo ou Acrobacia
     do alvo [...] a criatura alvo recebe a condição Agarrado, podendo repetir
     o teste no começo do turno dela para escapar."
   • DERRUBAR — "teste de Atletismo contra o Atletismo ou Acrobacia do alvo
     [...] o alvo é derrubado, recebendo a condição Caído."
   • DESARMAR — "rolagem de Atletismo ou Acrobacia, forçando o alvo a realizar
     também uma rolagem com a mesma perícia."
   • EMPURRAR — "teste de Atletismo contra um teste de Atletismo ou Acrobacia
     do alvo [...] empurra a criatura em uma distância de 1,5 metros,
     aumentando em +1,5m para cada 5 pontos que seu resultado seja maior do
     que o do alvo."

   Quem EXECUTA usa Atletismo, menos o Desarmar, que deixa escolher. Quem
   RESISTE sempre escolhe entre as duas. Onde há escolha, vale o MAIOR: é a
   mesma leitura que o autor deu para "Int ou Sabedoria" e para o traço Fineza. */

export const EMPURRAO_BASE = 1.5;

/**
 * As quatro Manobras do livro MAIS os outros testes nomeados que ganham bônus
 * próprio (autor, 2026-09-15). O card chama-se "Outros" desde então, porque
 * Concentração e Teste de Morte não são manobra nenhuma.
 *
 * `resistir` é o que separa os dois grupos: manobra tem dois lados (executar e
 * resistir, sempre pela melhor entre Atletismo e Acrobacia), e os outros testes
 * têm um lado só.
 *
 * A base de cada um:
 *   • `pericia` — o bônus daquela perícia. `"melhor"` é a maior entre Atletismo
 *     e Acrobacia, que é como o Desarmar do livro resolve.
 *   • `tr` — o Teste de Resistência inteiro. Concentração usa Fortitude (autor,
 *     2026-09-15).
 *   • nenhum dos dois — o d20 puro, que é o Teste de Morte.
 *
 * ⚠ O canal `bonusManobra` aceita TODOS eles como alvo, e é por ele que o item
 * ("+2 em testes para manter a concentração") e a habilidade chegam no número.
 * Sem alvo ele vale para os oito. O que fala em "manobras" mira
 * `ALVO_QUATRO_MANOBRAS`, que só as linhas com `resistir` atendem.
 */
export const AFTY_MANOBRAS = [
  { id: "agarrar",  nome: "Agarrar",  pericia: "atletismo", resistir: true },
  { id: "derrubar", nome: "Derrubar", pericia: "atletismo", resistir: true },
  { id: "desarmar", nome: "Desarmar", pericia: "melhor", resistir: true,
    nota: "o alvo resiste com a MESMA perícia que você escolher" },
  { id: "empurrar", nome: "Empurrar", pericia: "atletismo", resistir: true, empurrao: true },
  // "Quando realizar um teste para manter concentração" (Mente Plácida) e "+2 em
  // testes para manter a concentração" (Faixa de Foco).
  { id: "concentracao", nome: "Concentração", tr: "fortitude" },
  // "+2 em testes para fintar" (Reluzente) e "+2 em testes de Enganação para
  // Fintar" (Leque). Duas habilidades trocam o atributo dele, e isso segue na
  // perícia: aqui entra o número dela.
  { id: "fintar", nome: "Fintar", pericia: "enganacao" },
  // A ação de Provocar, que o livro resolve por Intimidação.
  { id: "provocar", nome: "Provocar", pericia: "intimidacao" },
  // "testes de morte": d20 puro. As fontes do livro ignoram falha ou dão
  // vantagem, e nenhuma soma número, mas o canal existe para quando somar.
  { id: "morte", nome: "Teste de Morte" },
];

/* ============================================================ */
/* DANO DO ATAQUE BÁSICO                                         */
/* ============================================================ */
/* Fórmulas da planilha do autor (2026-07-27). A lógica é ao contrário do
   habitual: primeiro se calcula o DANO TOTAL alvo, depois a quantidade de dados
   e o tipo de dado, e o DANO FIXO é o resto que falta para a média da rolagem
   bater no total. Por isso "4d10+7" e não "dado + modificador".

   Células da planilha, já resolvidas com o autor:
     A55 → atributo-chave do ataque (escolha da ficha). I55 é o modificador dele
     A57 → o dado, que sai do PATAMAR (Comum d8, Desafio d10, os dois de cima d12)
     A59 → grau da arma, que dá o dano adicional
   "Lacaio" e "Grau Zero" saíram do sistema, e "Maldição" é o Beyond. */

/** Média de cada dado, usada para converter o total em dano fixo. */
export const MEDIA_DADO = { d6: 3.5, d8: 4.5, d10: 5.5, d12: 6.5 };

/** O dado do ataque sai do Patamar. */
export const DADO_POR_PATAMAR = { comum: "d8", desafio: "d10", calamidade: "d12", beyond: "d12" };

/**
 * Coeficientes do Dano Total por Patamar: `nd × ND + escala × (mod + Aptidão CL)`.
 * O modificador e o Nível de Aptidão em Controle e Leitura andam sempre juntos.
 */
export const COEF_DANO_PATAMAR = {
  comum:      { nd: 2, escala: 1 },
  desafio:    { nd: 3, escala: 2 },
  calamidade: { nd: 4, escala: 2 },
  beyond:     { nd: 4, escala: 3 },
};

/**
 * Dano adicional pelo Grau da Ferramenta Amaldiçoada da arma.
 *
 * "Desarmado" é o caso sem Ferramenta nenhuma, e soma ZERO (autor,
 * 2026-07-27): arma comum, sem Ferramenta, não ganha nada aqui.
 * O Grau Especial é 20, não 40, depois que o Grau Zero saiu do sistema.
 */
/* O rank de cada grau de Ferramenta, e o rótulo dele. Repetidos aqui em vez de
   importados de afty-equipamentos.js porque este arquivo é lido pelo resolvedor
   de dano e aquele importa deste: a seta aponta para cá. O assert compara as
   duas listas, então uma divergir falha. */
export const RANK_DO_GRAU = { quarto: 1, terceiro: 2, segundo: 3, primeiro: 4, especial: 5 };
const GRAU_LABEL = { 1: "Quarto Grau", 2: "Terceiro Grau", 3: "Segundo Grau", 4: "Primeiro Grau", 5: "Grau Especial" };

/** Os tamanhos de dado que uma regra pode nomear ("1d6 de dano", "2d10"). */
export const FACES_NOMEADAS = [12, 10, 8, 6, 4, 3];

export const DANO_ADICIONAL_ARMA = [
  { value: "desarmado", label: "Desarmado",     valor: 0 },
  { value: "quarto",    label: "Quarto Grau",   valor: 4 },
  { value: "terceiro",  label: "Terceiro Grau", valor: 8 },
  { value: "segundo",   label: "Segundo Grau",  valor: 12 },
  { value: "primeiro",  label: "Primeiro Grau", valor: 16 },
  { value: "especial",  label: "Grau Especial", valor: 20 },
];
const ARMA_BY_VALUE = Object.fromEntries(DANO_ADICIONAL_ARMA.map((a) => [a.value, a]));

/** Texto de exibição do dano: "4d10+7", "4d10-2" ou "4d10" quando o fixo é zero. */
export const textoDeDano = (dados, dado, fixo) =>
  `${dados}${dado}${fixo > 0 ? `+${fixo}` : fixo < 0 ? `−${Math.abs(fixo)}` : ""}`;

// O canal informa a redução, enquanto o hover mostra a variação da margem.
function partesDaMargem(base, fontes, total, label = "Margem Base") {
  const partes = [
    { label, valor: base, texto: String(base) },
    ...fontes.map((p) => ({ ...p, valor: -p.valor })),
  ];
  const bruto = base - fontes.filter((p) => !p.suplantado).reduce((s, p) => s + p.valor, 0);
  const arredondado = base - Math.trunc(base - bruto);
  if (arredondado !== bruto) partes.push({ label: "Arredondamento", valor: arredondado - bruto });
  if (total !== arredondado) partes.push({ label: "Margem Mínima", valor: total - arredondado });
  return partes;
}

/**
 * Uma linha de dano. Todas as fontes usam ESTA conta: o dano listado na tabela
 * da arma e o "1d8" do Corpo Treinado não entram (autor, 2026-07-27). Da arma
 * vêm só o Alcance, as Propriedades e o grau da Ferramenta Amaldiçoada.
 *
 * `niveisDano` soma no ND, e SÓ para dano: "um ND 17 com 3 Níveis de Dano,
 * para unicamente DANO, seria considerado um ND 20" (autor, 2026-07-27).
 *
 * ⚠ A quantidade de dados é `modificador + 1`, então um atributo-chave com
 * modificador negativo zeraria a rolagem. Fica no piso de 1 dado (assumido, a
 * planilha não trata o caso).
 *
 * ⚠ DADO DE DANO ADICIONAL entra DEPOIS do dano fixo, e não antes. É a única
 * ordem em que ele aumenta o dano: o fixo é justamente o resto que falta para a
 * média bater no total, então um dado a mais dentro da conta só trocaria dano
 * fixo por variância, com a média intacta. Somando por fora, cada dado extra
 * acrescenta a média dele. Por isso "1 dado de dano adicional" (Lutador
 * Superior) e "Nível de Dano" (Corpo Treinado) são coisas DIFERENTES.
 */
function linhaDeDano({
  nd, regraDano, modChave, atributo, cl, grauArma, niveisDano, bonus,
  dadosExtras = 0, margemBase = 20, reducaoMargem = 0, ignoraRD = 0,
  removeResistencia = false, fontes = [], fonteDoAtributo = null,
}) {
  const { nd: coefND, escala, escalaCL = escala, dado } = regraDano;
  const arma = ARMA_BY_VALUE[grauArma] ?? ARMA_BY_VALUE.desarmado;
  const ndDano = nd + niveisDano;

  const total = coefND * ndDano + escala * modChave + escalaCL * cl + arma.valor + bonus;
  const dadosBase = Math.max(1, modChave + 1);
  const fixo = Math.ceil(total - dadosBase * MEDIA_DADO[dado]);
  const dados = dadosBase + Math.max(0, dadosExtras);

  const rotuloAttr = (k) => AFTY_ATTRS.find((a) => a.key === k)?.label ?? k;
  return {
    atributo, dado, dados, dadosBase, dadosExtras, fixo, total, niveisDano,
    grauArma: arma.value,
    // Margem de crítico: o piso é 2 (crítico só em 20 natural seria margem 20,
    // e reduzir sem limite chegaria a acertar crítico em qualquer rolagem).
    margemCritico: Math.max(2, margemBase - reducaoMargem),
    ignoraRD, removeResistencia,
    texto: textoDeDano(dados, dado, fixo),
    partes: [
      { label: niveisDano ? `Nível ${nd} + ${niveisDano} × ${coefND}` : `Nível × ${coefND}`,
        valor: coefND * ndDano },
      { label: `${rotuloAttr(atributo)}${fonteDoAtributo ? ` (${fonteDoAtributo})` : ""} × ${escala}`, valor: escala * modChave },
      ...(cl && escalaCL ? [{ label: `Controle e Leitura × ${escalaCL}`, valor: escalaCL * cl }] : []),
      ...(arma.valor ? [{ label: arma.label, valor: arma.valor }] : []),
      ...fontes,
    ],
  };
}

/**
 * Texto de uma linha, montado a partir dos grupos de dados mais o fixo.
 * Serve às duas fórmulas: na criatura `dadosGrupos` tem um grupo só.
 */
const textoDaLinha = (grupos, fixo) => {
  const partes = grupos.filter((g) => g.qtd > 0).map((g) => `${g.qtd}d${g.faces}`);
  const corpo = partes.join(" + ");
  if (!corpo) return String(fixo);
  if (fixo > 0) return `${corpo} + ${fixo}`;
  if (fixo < 0) return `${corpo} − ${Math.abs(fixo)}`;
  return corpo;
};

/**
 * Uma linha de dano da FICHA DE JOGADOR (autor, 2026-08-31): *"Eles seguem o
 * DANO DA ARMA, assim como está em equipamentos + Modificador de Atributo fixo
 * no final."*
 *
 * Nada da fórmula da criatura sobrevive aqui. Some o `coefND × ND`, some o
 * `escala × mod`, some a Aptidão Controle e Leitura (autor: "sai do jogador"), e
 * some o dano adicional por Grau da Ferramenta (autor: *"Grau da Arma não
 * fornece +Acerto ou +Dano para Jogador. Só fornece os Bônus de Encantamentos
 * como Potente"*). O que sobra é o dado impresso, movido pelos Níveis de Dano,
 * mais o modificador e os bônus fixos.
 *
 * ⚠ O MODIFICADOR ENTRA UMA VEZ SÓ, e não uma por dado. Uma Espada Colossal
 * (2d8) com Força +4 é `2d8 + 4`, e não `2d8 + 8`.
 *
 * ⚠ OS BÔNUS FIXOS SOMAM COM O MODIFICADOR (autor), então o canal `danoBonus` e
 * os 45 emissores dele continuam valendo, no mesmo lugar da conta.
 *
 * ⚠ O DADO EXTRA USA O MAIOR DADO DO NÍVEL, verbatim do livro: "ao receber +1
 * dado com uma arma que causa 1d12 + 1d6, você receberia 1d12 de dano
 * adicional". Por isso ele entra no grupo do maior dado, e não num grupo novo.
 */
function linhaDeDanoJogador({
  dadoBase, niveis, modChave, atributo, bonus, fonteDado, grauRank = 0,
  dadosExtras = 0, margemBase = 20, reducaoMargem = 0, ignoraRD = 0,
  removeResistencia = false, fontes = [], fonteSemAtributo = null, fonteDoAtributo = null,
}) {
  const movido = moverNivel(dadoBase, niveis) ?? moverNivel("1d3", 0);
  const maiorDado = maiorDadoDe(movido) || 3;
  const extras = Math.max(0, Math.trunc(dadosExtras));
  // O extra cai no grupo do maior dado. Se por algum motivo não houver grupo
  // nenhum (o degrau "1", que é dano fixo), ele abre um.
  const grupos = movido.dados.map((d) => ({ ...d }));
  const alvoExtra = grupos.find((g) => g.faces === maiorDado);
  if (extras) {
    if (alvoExtra) alvoExtra.qtd += extras;
    else grupos.push({ qtd: extras, faces: maiorDado });
  }
  /* O `fixo` do degrau só existe no pé da escada ("1 de dano"), e soma junto.

     ⚠ O GRAU DA FERRAMENTA SOMA AQUI, e é escada própria (autor, 2026-09-01):
     *"Arma de Jogador recebe +1 de Dano Fixo por Grau. Grau Especial = +5 Dano
     Fixo. Quarto Grau = +1 Dano Fixo."* É o RANK, e não a tabela da criatura
     (4, 8, 12, 16, 20). Ver a divergência `danoFixoPorGrau`. */
  const grau = Math.max(0, Math.trunc(grauRank));
  const fixo = modChave + bonus + grau + (movido.fixo ?? 0);
  const dadosTotais = grupos.reduce((s, g) => s + g.qtd, 0);
  const rotuloAttr = (k) => AFTY_ATTRS.find((a) => a.key === k)?.label ?? k;
  return {
    atributo,
    // `dado` e `dados` seguem existindo para quem já os lia (o chip de delta da
    // aba Buffs, e o `dados_dano_final` do Motor). Valem o MAIOR dado do nível e
    // a contagem total, que é o que aquelas duas leituras querem dizer.
    dado: `d${maiorDado}`,
    dados: dadosTotais,
    dadosBase: dadosTotais - extras,
    dadosExtras: extras,
    dadosGrupos: grupos,
    fixo,
    /* O `total` do jogador é a MÉDIA esperada, e não um alvo: aqui não existe
       número-alvo, o dado é a regra. Quem o lê é o chip de delta da aba Buffs,
       que compara duas versões da mesma linha. Piso para baixo, regra da casa. */
    total: Math.floor(grupos.reduce((s, g) => s + g.qtd * (g.faces + 1) / 2, 0) + fixo),
    niveisDano: niveis,
    grauArma: "desarmado",
    maximo: maximoDe({ dados: grupos, fixo }),
    margemCritico: Math.max(2, margemBase - reducaoMargem),
    ignoraRD, removeResistencia,
    texto: textoDaLinha(grupos, fixo),
    /* ⚠ O RODAPÉ DO HOVER É A EXPRESSÃO, e não o `total`. O painel de fontes
       fecha com uma linha "Total", e na criatura o número ali é a conta que as
       parcelas somam. No jogador as parcelas são `1d8` e `+4`, e um "Total 8"
       embaixo delas leria como se a soma desse 8. Quem soma parcela de dado é o
       dado, então o rodapé mostra a rolagem. */
    totalFontes: textoDaLinha(grupos, fixo),
    /* ⚠ A PRIMEIRA LINHA É O DADO IMPRESSO, e não o resultado. As duas mostravam
       o resultado, e aí o hover dizia "Dano da Arma 1d12 + 1d4" numa espada de
       1d8: o número certo com a fonte errada, que é o bug do `defesaAtributo`.
       O degrau só aparece quando existe, e é ele que carrega o resultado. */
    partes: [
      { label: fonteDado ?? "Dano da Arma", texto: textoDaLinha(lerDado(dadoBase)?.dados ?? [], 0) },
      ...(niveis
        ? [{ label: `Níveis de Dano (${niveis > 0 ? "+" : ""}${niveis})`, texto: movido.texto }]
        : []),
      /* Com o atributo tirado (Postura da Lua), a parcela fica em 0 e diz quem
         tirou, para o hover não mostrar "Força 0" sem explicação. */
      { label: fonteSemAtributo || fonteDoAtributo ? `${rotuloAttr(atributo)} (${fonteSemAtributo || fonteDoAtributo})` : rotuloAttr(atributo), valor: modChave },
      ...(grau ? [{ label: `${GRAU_LABEL[grau] ?? "Grau"} da Ferramenta`, valor: grau }] : []),
      ...fontes,
    ],
  };
}

/**
 * Resolve UMA linha de dano por fonte (autor, 2026-07-27): o Ataque Básico
 * (que engloba Desarmado, Faixas, Manoplas e o Corpo Treinado) e mais uma para
 * cada arma equipada.
 *
 * ⚠ Nem o GRAU nem o ATRIBUTO são escolha da ficha (autor, 2026-07-27). O grau
 * é o da Ferramenta Amaldiçoada DAQUELA arma, e o Ataque Básico só sobe de grau
 * com Manoplas ou Faixas equipadas. O atributo vem da arma: Força no corpo a
 * corpo, Destreza a distância, e com o traço Fineza vale o maior dos dois.
 *
 * ctx = { nd, patamar, mods, aptidaoCL, efeitos, efeitosLinhaDano,
 *         contextoDsl, armas, grauBasico, acertoGrauBasico, fontesAcertoBasico,
 *         escoposBasicoExtra, finezaBasico, ataqueIdBasico, ataques }.
 * `armas` = [{ id, nome, grauArma, acertoGrau, alcance, propriedades, fineza,
 * distancia }], montado pelo deriveAfty a partir dos equipamentos.
 *
 * Os cinco campos do golpe básico descrevem o item de pugilato equipado que o
 * define (ver o deriveAfty): o grau dele, o Acerto dele, as fontes de Acerto que não
 * são o grau, o id para os efeitos de item alcançarem a linha, e a Fineza.
 *
 * `nivelDano` e `danoBonus` aceitam alvo: sem alvo valem para todas as fontes,
 * com alvo (`basico` ou o id da arma) valem só naquela linha.
 *
 * ⚠ O ACERTO fecha AQUI, e não na aba de Testes (autor, 2026-08-01). O grau da
 * Ferramenta dá +1 de Acerto por degrau, e esse bônus é DAQUELA arma: somá-lo no
 * Ataque da categoria faria duas armas de graus diferentes disputarem o mesmo
 * número. Então a linha mostra o ataque da categoria (Corpo a Corpo ou A
 * Distância, já resolvido em resolveTestes) mais o grau da própria arma.
 */
export function resolveDano(creature, ctx = {}) {
  const nd = Math.max(1, Math.trunc(Number(ctx.nd) || 1));
  const patamar = Object.hasOwn(COEF_DANO_PATAMAR, ctx.patamar) ? ctx.patamar : "comum";
  const regraDano = ehFichaEclesiastes(creature)
    ? DANO_CRIATURA_POR_PATAMAR[patamar]
    : { ...COEF_DANO_PATAMAR[patamar], dado: DADO_POR_PATAMAR[patamar] };
  const mods = ctx.mods || {};
  const ef = ctx.efeitos || null;
  const cl = Math.max(0, Math.trunc(Number(ctx.aptidaoCL) || 0));
  const modDe = (k) => Math.trunc(Number(mods[k]) || 0);
  const rotuloAttr = (k) => AFTY_ATTRS.find((a) => a.key === k)?.label ?? k;
  const tecnicas = ctx.tecnicasCombate ?? {};
  const armasTecnicas = new Set(Array.isArray(tecnicas.armas) ? tecnicas.armas : []);
  /* ⚠ O ATRIBUTO VEM PRONTO do `resolveTecnicasCombate`, e esta linha NÃO o
     renormaliza. Ela fazia `=== "sabedoria" ? "sabedoria" : "inteligencia"`, o
     que apagava Presença para "inteligencia" e teria sabotado a habilidade do
     Controlador mesmo depois de ligá-la (2026-09-02). */
  const atributoTecnicas = tecnicas.atributo || "inteligencia";
  const btTecnicas = Math.max(0, Math.trunc(Number(tecnicas.bt) || 0));
  /* Na ficha de jogador a proficiência de ataque vem da ARMA, e não da marca
     por tipo. Ver `proficienciaPorArma` em afty-sistema.js. */
  const armaDecide = regraDo(ctx.sistema, "proficienciaPorArma") === "player";
  /* ⚠ NA FICHA DE JOGADOR O DANO É O DA ARMA, e não a fórmula da criatura
     (autor, 2026-08-31). Ver `danoPorArma` em afty-sistema.js e a escada em
     afty-niveis-dano.js. */

  // `alvo` aqui é sempre a LISTA de escopos da fonte (ver escoposDaArma): uma
  // arma responde pelo id, por "arma", pela categoria, pelo grupo e por cada
  // propriedade. O Ataque Básico responde só por "basico".
  const canal = (c, escopos) => (ef ? valorCanalEscopos(ef, c, escopos) : 0);
  /* Canal com alvo próprio dentro do resolvedor de dano. O `canal` acima é
     escopado por FONTE de dano; estes dois miram um alvo nomeado, que hoje é o
     tamanho do dado (`d6`) do canal `dadosNomeados`. */
  const bonusDeEfeitoDano = (c, alvo) => (ef ? valorCanal(ef, c, alvo) : 0);
  /* O dado nomeado com `escopoLinha` (o golpe do Combatente do Aliado) só vale na
     linha que responde ao escopo dele. O total do canal soma todos, então o que
     NÃO casa com esta linha sai daqui, e o hover não o lista. */
  const foraDaLinha = (d, escopos) => !casaEscopoDaLinha(d.escopoLinha, escopos);
  const fontesDeDano = (c, alvo, escopos = []) =>
    (ef ? detalhesDoCanal(ef, c, alvo) : []).filter((d) => !foraDaLinha(d, escopos))
      .map((d) => ({ label: d.nome, valor: d.valor }));
  const dadosNomeadosDaLinha = (faces, escopos) => Math.trunc(
    bonusDeEfeitoDano("dadosNomeados", `d${faces}`)
    - (ef ? detalhesDoCanal(ef, "dadosNomeados", `d${faces}`) : [])
      .filter((d) => foraDaLinha(d, escopos))
      .reduce((s, d) => s + (Number(d.valor) || 0), 0),
  );
  // `true` no fim pede os SUPLANTADOS junto: são os perdedores do pool
  // exclusivo, que o hover mostra riscados. Só o hover os quer, e é por isso que
  // o `canal` logo acima segue sem eles: quem soma não pode contá-los.
  const fontesDe = (c, escopos) =>
    (ef ? detalhesDoCanalEscopos(ef, c, escopos, true) : []).map((dd) => ({
      label: dd.nome, valor: dd.valor, ...(dd.suplantado ? { suplantado: true } : {}),
    }));

  // Força por padrão, Destreza a distância, e o maior dos dois quando a arma
  // tem Fineza (ou quando uma habilidade concede a mesma permissão, como o
  // Corpo Treinado: "você pode escolher usar tanto Força quanto Destreza").
  /* O canal `ataqueAtributo` vale no DANO também (autor, 2026-09-28: "Acerto e
     dano"). O acerto já chega trocado da linha de Ataque do `resolveTestes`, e
     aqui é o outro lado, com a mesma regra: o maior modificador vence. As
     Técnicas de Combate não passam por aqui, porque trocam por conta própria. */
  const trocasDeAtaque = atributosDeAtaqueDoMotor(ef, AFTY_ATTRS.map((x) => x.key));
  /* A troca presa à LINHA (`escopoLinha`, P7, Esgrima Amaldiçoada: "armas leves ou de uma mão"): o atributo de maior
     modificador entre os que a arma libera, ou null. */
  const trocaDaLinha = (escopos) => atributosDeAtaqueDaLinha(ef, AFTY_ATTRS.map((x) => x.key), escopos)
    .reduce((melhor, t) => (!melhor || modDe(t.attr) > modDe(melhor.attr) ? t : melhor), null);
  /* ⚠ A TROCA MANUAL DO ATAQUE VALE NO DANO (autor, 2026-10-02, "Acerto e
     Dano"), e vence a Fineza e o canal, como no acerto. Quem a decide é a linha
     de Ataque do `resolveTestes`, que já chega pronta no `ctx.ataques`. As armas
     com atributo próprio e as Técnicas de Combate não passam por aqui. */
  const trocaManualDoAtaque = (id) => {
    const atq = (Array.isArray(ctx.ataques) ? ctx.ataques : []).find((x) => x.id === id);
    return atq?.atributoManual ? atq.atributo : null;
  };
  const atributoDe = ({ distancia, fineza }) => {
    const manual = trocaManualDoAtaque(distancia ? "distancia" : "corpo");
    if (manual) return manual;
    const base = distancia
      ? "destreza"
      : (fineza && modDe("destreza") > modDe("forca") ? "destreza" : "forca");
    return trocasDeAtaque.reduce((m, k) => (modDe(k) > modDe(m) ? k : m), base);
  };

  /* O canal `alcanceArma` da linha (2026-09-23) traz os metros a mais que uma
     regra dá ("Seu alcance em ataques com armas corpo a corpo aumenta em 1,5
     metros"). Na arma corpo a corpo ele soma ao alcance dela; na de distância,
     aos dois alcances. Entra ANTES do multiplicador, porque a Postura do Céu
     dobra "o alcance dos seus ataques", e o bônus já faz parte desse alcance. */
  const alcanceDe = (alcance, bonusCorpo = 0, escopos = []) => {
    const multBase = Math.max(1, Number(ctx.alcanceMult) || 1);
    const fatores = fontesDe("alcanceArmaMult", escopos).filter((p) => !p.suplantado && p.valor > 0);
    const mult = fatores.reduce((v, p) => v * p.valor, multBase);
    const mais = Math.max(0, canal("alcanceArma", escopos));
    const br = (n) => String(n).replace(".", ",");
    const baseCorpo = Math.max(0, Number(ctx.alcanceCorpo) || 0);
    const bonus = Math.max(0, Number(bonusCorpo) || 0);
    const partes = [
      { label: alcance ? "Alcance da Arma" : "Tamanho",
        texto: alcance ? `${br(alcance.curto)}m / ${br(alcance.longo)}m` : `${br(baseCorpo)}m` },
      ...(bonus ? [{ label: "Estendida", valor: bonus, texto: `+${br(bonus)}m` }] : []),
      ...fontesDe("alcanceArma", escopos).map((p) => ({
        ...p, texto: `${p.valor >= 0 ? "+" : ""}${br(p.valor)}m`,
      })),
      ...fatores.map((p) => ({ ...p, texto: `×${br(p.valor)}` })),
      ...(multBase > 1 ? [{
        label: ctx.contextoDsl?.invencivel_sob_osol ? "Invencível sob o Sol" : "Postura do Céu",
        texto: `×${br(multBase)}`,
      }] : []),
    ];
    if (alcance) {
      const curto = (alcance.curto + mais) * mult;
      const longo = (alcance.longo + mais) * mult;
      return { curto, longo, texto: `${br(curto)}m / ${br(longo)}m`, partes };
    }
    const metros = (baseCorpo + bonus + mais) * mult;
    return metros ? { curto: metros, longo: metros, texto: `${br(metros)}m`, partes } : null;
  };

  const facesDaPropriedade = (propriedades, id) => {
    const valor = propriedades.find((p) => p.id === id)?.valor;
    const faces = Number(String(valor ?? "").match(/^(?:1d|d)?(\d+)$/i)?.[1]);
    return faces > 1 ? faces : 0;
  };

  /* ⚠ O DADO QUE SÓ EXISTE NO CRÍTICO TAMBÉM DOBRA (autor, 2026-09-15): *"Crítico
     Potente também é critável. Logo o 1 Dado de Dano em Acertos Críticos, por ser
     um Crítico vira 2 Dados."* Destruidora, Mortal e o dado extra do Fatal usam a
     mesma frase ("um dado de dano adicional" no crítico) e seguem a mesma regra,
     confirmado na mesma conversa. Por isso os três são `multiplica: true`, e
     entram no Raio Negro junto. */
  const aplicaCriticoDaArma = (linha, propriedades, extras = 0) => {
    const base = linha.gruposDano?.[0];
    if (!base) return linha;
    const fatal = facesDaPropriedade(propriedades, "fatal");
    const mortal = facesDaPropriedade(propriedades, "mortal");
    /* ⚠ MAIOR **OU IGUAL** GANHA O DADO EXTRA (autor, 2026-09-18). O livro diz
       *"caso o dado da arma se torne maior que o dado listado"*, e o empate ficava
       de fora dos dois ramos: subir o dado para um tamanho que ele já tem é um
       nada, e a arma não era "maior", então a Fatal não fazia coisa alguma. O
       autor fechou a lacuna: *"se o Dano for maior ou igual ao Dano do Fatal, você
       recebe 1 Dado Extra igual em Mortal ou Crítico Potente"*.

       Custava caro e calado: o dado do golpe empaca no d12 (o topo da escada) e a
       bancada cobra 3 Níveis pela Fatal d12, então TODA Fatal d12 de personagem
       crescido era um pagamento por nada. As contas do autor, que os asserts
       medem: 1d12 com Fatal 1d8 crita em 2d12 + 2d8, e 1d12 com Fatal 1d12 crita
       em 4d12 (o dado extra dobra no crítico, como a Mortal). */
    if (fatal) {
      // Dado menor que o listado: ele SOBE para o tamanho da Fatal no crítico.
      if (base.faces < fatal) base.facesCritico = fatal;
      // Igual ou maior: 1 dado extra do tamanho listado, critável como a Mortal.
      else linha.gruposDano.push({
        nome: "Fatal", dados: 1, faces: fatal, fixo: 0,
        momento: "durante", multiplica: true, apenasCritico: true,
      });
    }
    if (mortal) linha.gruposDano.push({
      nome: "Mortal", dados: 1, faces: mortal, fixo: 0,
      momento: "durante", multiplica: true, apenasCritico: true,
    });
    if (extras > 0) linha.gruposDano.push({
      nome: "Destruidora", dados: extras, faces: base.faces, fixo: 0,
      momento: "durante", multiplica: true, apenasCritico: true,
    });
    return linha;
  };

  const monta = (escopos, atributo, grauArma, margemBase, dadoBase = null, fonteDado = null, usarDadoArma = false, fonteDoAtributo = null) => {
    const danoPorArma = usarDadoArma || regraDo(ctx.sistema, "danoPorArma") === "player";
    const dadosExtras = Math.max(0, Math.trunc(canal("dadosDano", escopos)));
    const detalhesDados = ef ? detalhesDoCanalEscopos(ef, "dadosDano", escopos) : [];
    const dadosForaConcentrado = detalhesDados
      .filter((d) => !fonteParticipaDoConcentrado(d, ctx.origensDaFonte))
      .reduce((s, d) => s + Math.max(0, Math.trunc(Number(d.valor) || 0)), 0);
    const dadosAtroz = detalhesDados
      .filter((d) => d.origem === "cmb_golpe_especial")
      .reduce((s, d) => s + Math.max(0, Math.trunc(Number(d.valor) || 0)), 0);
    /* ⚠ NO JOGADOR O NÍVEL DE DANO PODE SER NEGATIVO, e na criatura não. Lá ele
       soma no ND e um valor negativo tiraria dano de uma fórmula que não o
       prevê. Aqui ele é degrau de escada, e o livro descreve explicitamente a
       descida ("habilidades, normalmente de inimigos, que podem diminuir o nível
       de dano de uma arma"), com piso em 1 de dano. */
    const reducoesIgnoradas = ctx.imuneReducaoNiveisDano
      ? (ef ? detalhesDoCanalEscopos(ef, "nivelDano", escopos) : []).filter((d) => d.valor < 0).reduce((n, d) => n + d.valor, 0)
      : 0;
    const niveisCrus = Math.trunc(canal("nivelDano", escopos) - reducoesIgnoradas);
    /* ⚠ AS ESCADAS DO DESARMADO SÃO DESCONTADAS AQUI. Na criatura elas viram
       degrau de ND porque não há dado base nenhum; no jogador o dado base sai do
       texto da própria habilidade, então contá-las de novo somaria o mesmo ganho
       duas vezes. Ver ESCADAS_DESARMADO_NO_MOTOR em afty-niveis-dano.js. */
    const descontoEscada = !danoPorArma ? 0 : (ef ? detalhesDoCanalEscopos(ef, "nivelDano", escopos) : [])
      .filter((d) => ESCADAS_DESARMADO_NO_MOTOR
        .some((x) => x.origem === d.origem && x.nome === d.nome))
      .reduce((s, d) => s + Math.trunc(Number(d.valor) || 0), 0);
    /* "Não recebem seu bônus de atributo no dano" (Postura da Lua), pelo canal
       `semAtributoDano`. Só no jogador: ver a nota do canal em afty-efeitos.js. */
    const semAtributo = danoPorArma
      ? (ef ? detalhesDoCanalEscopos(ef, "semAtributoDano", escopos) : []).filter((d) => d.valor > 0)
      : [];
    const linha = danoPorArma ? linhaDeDanoJogador({
      dadoBase: dadoBase ?? "1d3",
      fonteDado,
      grauRank: RANK_DO_GRAU[grauArma] ?? 0,
      atributo, modChave: semAtributo.length ? 0 : modDe(atributo),
      /* A fonte vem como "Assumir Postura (Postura da Lua)", a regra "Pai
         (Opção)" do hover. Dentro do rótulo do atributo vale só a opção, senão o
         hover lê "Força (Assumir Postura (Postura da Lua))". */
      fonteSemAtributo: semAtributo.length
        ? (String(semAtributo[0].nome ?? "").match(/\(([^()]+)\)\s*$/)?.[1] ?? semAtributo[0].nome ?? null)
        : null,
      fonteDoAtributo,
      niveis: niveisCrus - descontoEscada,
      bonus: canal("danoBonus", escopos),
      dadosExtras,
      margemBase,
      reducaoMargem: Math.trunc(canal("margemCritico", escopos)),
      ignoraRD: Math.max(0, Math.trunc(canal("ignoraRD", escopos))),
      removeResistencia: canal("removeResistencia", escopos) > 0,
      fontes: fontesDe("danoBonus", escopos),
    }) : linhaDeDano({
      nd, regraDano, atributo, modChave: modDe(atributo), cl, grauArma, fonteDoAtributo,
      niveisDano: Math.max(0, niveisCrus),
      bonus: canal("danoBonus", escopos),
      dadosExtras,
      margemBase,
      reducaoMargem: Math.trunc(canal("margemCritico", escopos)),
      ignoraRD: Math.max(0, Math.trunc(canal("ignoraRD", escopos))),
      removeResistencia: canal("removeResistencia", escopos) > 0,
      fontes: fontesDe("danoBonus", escopos),
    });
    if (ef && detalhesDoCanalEscopos(ef, "nivelDano", escopos).some((d) => d.origem === "arma_natural")) {
      const parteNivel = linha.partes.find((p) => p.label.startsWith("Níveis de Dano") || p.label.startsWith("Nível "));
      if (parteNivel) parteNivel.label += " (Arma Natural)";
    }
    if (reducoesIgnoradas) linha.partes.push({ label: "Ataque Infalível", texto: "Redução de Níveis de Dano Ignorada" });
    linha.partesMargemCritico = partesDaMargem(margemBase, fontesDe("margemCritico", escopos), linha.margemCritico,
      fonteDado === "Dano da Arma" ? "Margem da Arma" : "Margem Base");
    linha.escoposDano = escopos;
    linha.ignoraTodaRD = canal("ignoraTodaRD", escopos) > 0;
    linha.ignoraImunidade = canal("ignoraImunidade", escopos) > 0;
    /* Vantagem e desvantagem do Motor na jogada de ataque desta linha (2026-10-07).
       Cada SINAL é uma pergunta de sim ou não, porque elas não acumulam: duas
       fontes de vantagem ainda são uma vantagem. Quem combina com o modo à mão é
       `modoCombinado`, na hora de rolar. */
    {
      const fontes = (ef ? detalhesDoCanalEscopos(ef, "vantagemAtaque", escopos) : [])
        .filter((d) => d.valor);
      const vantagem = fontes.some((d) => d.valor > 0);
      const desvantagem = fontes.some((d) => d.valor < 0);
      if (vantagem || desvantagem) {
        linha.vantagemAtaque = {
          vantagem, desvantagem,
          fontes: fontes.map((d) => ({ label: d.nome, texto: d.valor > 0 ? "Vantagem" : "Desvantagem" })),
        };
      }
    }
    /* O ROLAR DE NOVO (canal `rerrolaDano`, 2026-10-02, Estilo Massivo). Lido
       pelos detalhes e não pelo `canal`, porque entre fontes vale o MAIOR e não
       a soma. A linha só leva a marca, com o nome de quem a deu: quem rola é o
       `rolarDano` da Ficha. */
    const rerrolagem = (ef ? detalhesDoCanalEscopos(ef, "rerrolaDano", escopos) : [])
      .map((d) => ({ ate: Math.trunc(Number(d.valor) || 0), fonte: d.nome ?? null }))
      .filter((d) => d.ate > 0)
      .reduce((m, d) => (!m || d.ate > m.ate ? d : m), null);
    linha.rerrola = rerrolagem;
    // Dado extra não é número, então entra no detalhamento como texto.
    for (const d of detalhesDados) {
      linha.partes.push({ label: d.nome, texto: `+${d.valor}${linha.dado}` });
    }

    // `dados_dano_final` só existe depois que ESTA linha física fechou. A
    // passagem tardia recebe a quantidade anterior ao próprio efeito, então
    // `dadosDano = dados_dano_final` dobra os dados uma única vez, sem recursão.
    const tardios = resolverEfeitosDanoFinal(
      ctx.efeitosLinhaDano,
      ctx.contextoDsl,
      linha.dados,
      ef?.aplicado,
    );
    const dadosTardios = Math.max(0, Math.trunc(valorCanalEscopos(tardios, "dadosDano", escopos)));
    const bonusTardio = Math.trunc(valorCanalEscopos(tardios, "danoBonus", escopos));
    linha.dados += dadosTardios;
    linha.dadosExtras += dadosTardios;
    linha.fixo += bonusTardio;
    linha.total += bonusTardio;
    if (danoPorArma) {
      /* O dado tardio também vale o MAIOR dado do nível, então ele engorda o
         grupo do maior dado em vez de abrir grupo novo. */
      const maior = Number(String(linha.dado).replace(/^d/i, ""));
      const alvo = linha.dadosGrupos.find((g) => g.faces === maior);
      if (dadosTardios) {
        if (alvo) alvo.qtd += dadosTardios;
        else linha.dadosGrupos.push({ qtd: dadosTardios, faces: maior });
      }
      linha.total += Math.floor(dadosTardios * (maior + 1) / 2);
      linha.texto = textoDaLinha(linha.dadosGrupos, linha.fixo);
      linha.totalFontes = linha.texto;
    } else {
      linha.texto = textoDeDano(linha.dados, linha.dado, linha.fixo);
    }
    for (const d of detalhesDoCanalEscopos(tardios, "dadosDano", escopos, true)) {
      linha.partes.push({
        label: d.nome,
        texto: `${d.valor >= 0 ? "+" : ""}${d.valor}${linha.dado}`,
        ...(d.suplantado ? { suplantado: true } : {}),
      });
    }
    for (const d of detalhesDoCanalEscopos(tardios, "danoBonus", escopos, true)) {
      linha.partes.push({
        label: d.nome,
        valor: d.valor,
        ...(d.suplantado ? { suplantado: true } : {}),
      });
    }
    /* DADOS COM TAMANHO PRÓPRIO (canal `dadosNomeados`): "1d6 de dano", "2d10".
       Eles entram como GRUPO, e não como média no dano fixo, porque o tamanho é
       do texto da regra e nunca muda. Um grupo por tamanho, na ordem do maior
       para o menor, e cada um nomeado pela fonte quando ela é única — é o que
       faz a linha ler "1d8 + 1d6 + 4" em vez de "1d8 + 7".

       ⚠ ELES MULTIPLICAM NO CRÍTICO. A regra do autor é "só os dados, o fixo não
       dobra", e um d6 é dado. Enquanto eles eram média no `danoBonus`, viravam
       fixo e não dobravam: trocar o canal conserta a rolagem E o crítico. */
    const gruposNomeados = FACES_NOMEADAS
      .map((faces) => ({ faces, qtd: dadosNomeadosDaLinha(faces, escopos) }))
      .filter((g) => g.qtd > 0)
      .map((g) => {
        const fontes = fontesDeDano("dadosNomeados", `d${g.faces}`, escopos);
        return {
          /* O nome do GRUPO só tem uma vaga, então com duas fontes do mesmo
             tamanho ele fica genérico. Quem nomeia cada uma é o hover, que
             recebe uma parcela por FONTE logo abaixo. */
          nome: fontes.length === 1 ? fontes[0].label : "Dano Adicional",
          dados: g.qtd, faces: g.faces, fixo: 0,
          dadosConcentraveis: (ef ? detalhesDoCanal(ef, "dadosNomeados", `d${g.faces}`) : [])
            .filter((d) => fonteParticipaDoConcentrado(d, ctx.origensDaFonte))
            .reduce((s, d) => s + Math.max(0, Math.trunc(Number(d.valor) || 0)), 0),
          momento: "durante", multiplica: true,
          // Já tem parcela própria logo abaixo: o hover não a repete.
          naPartes: true,
        };
      });

    /* ⚠ UM GRUPO POR TAMANHO DE DADO na ficha de jogador, porque um degrau da
       escada pode ter dois (`1d12 + 1d4`). Todos multiplicam no crítico, e o
       fixo não, que é a regra do autor: "Só os Dados, o fixo não dobra". O fixo
       viaja no primeiro grupo para não ser somado duas vezes.

       `naPartes` marca o grupo que já tem parcela em `linha.partes` (o dado da
       arma, os Níveis de Dano, os dados extras). O hover de Dano monta as pilhas
       a partir das parcelas e acrescenta só os grupos SEM essa marca.

       ⚠ Até 2026-09-16 os grupos depois do primeiro levavam `incluidoNoTexto`,
       porque a aba Ações desenhava um chip para cada grupo extra, e a segunda
       metade do degrau (o `1d4` de `1d12 + 1d4`) e o dado nomeado apareciam duas
       vezes. Os chips saíram: toda tela de Dano mostra a `formulaNormal`, que
       soma os grupos por face, e a marca deixou de ter leitor. */
    const facesDoDado = Number(String(linha.dado).replace(/^d/i, ""));
    /* CRÍTICO POTENTE e todo "1 dado de dano adicional" em acerto crítico (canal
       `dadosCritico`). Um grupo por fonte, com o nome dela, do tamanho do maior
       dado da linha ("habilidades que concedam um dado de dano adicional
       consideram o maior dado do nível"). Só aparece no crítico, e DOBRA nele
       (autor, 2026-09-15): o dado é 1 e a rolagem crítica rola 2. */
    const gruposCritico = (ef ? detalhesDoCanalEscopos(ef, "dadosCritico", escopos) : [])
      .map((d) => ({
        nome: d.nome, dados: Math.max(0, Math.trunc(Number(d.valor) || 0)), faces: facesDoDado, fixo: 0,
        momento: "durante", multiplica: d.origem !== "ecl_cmb_c020", apenasCritico: true,
      }))
      .filter((g) => g.dados > 0);
    if (ctx.eclFuriaBestial && escopos.includes("arma:natural")) {
      gruposCritico.push({ nome: "Fúria Bestial", dados: 1, faces: 8, fixo: 0, momento: "durante", multiplica: false, apenasCritico: true });
    }
    linha.gruposDano = danoPorArma
      ? linha.dadosGrupos
        .filter((g) => g.qtd > 0)
        .map((g, i) => ({
          nome: "Ataque",
          dados: g.faces === facesDoDado ? Math.max(0, g.qtd - dadosAtroz) : g.qtd,
          dadosConcentraveis: g.faces === facesDoDado
            ? Math.max(0, g.qtd - dadosAtroz - dadosForaConcentrado) : g.qtd,
          faces: g.faces,
          fixo: i === 0 ? linha.fixo : 0,
          momento: "durante", multiplica: true,
          naPartes: true,
        }))
        /* ⚠ O ATROZ É CRITÁVEL (autor, 2026-09-15: "Golpe Especial Atroz também é
           Critável"). Ele nasceu com `multiplica: false` e fora do Raio Negro no
           commit 93a186c, sem decisão citada. Segue em grupo próprio só pelo nome,
           que é o que o painel de rolagem mostra. */
        .concat(dadosAtroz ? [{
          nome: "Golpe Especial", dados: dadosAtroz, faces: facesDoDado, fixo: 0,
          momento: "durante", multiplica: true, naPartes: true,
        }] : [])
        .concat(gruposNomeados)
        .concat(gruposCritico)
      : [
        {
          nome: "Ataque", dados: Math.max(0, linha.dados - dadosAtroz),
          dadosConcentraveis: Math.max(0, linha.dados - dadosAtroz - dadosForaConcentrado),
          faces: facesDoDado, fixo: linha.fixo,
          momento: "durante", multiplica: true, naPartes: true,
        },
        ...(dadosAtroz ? [{
          nome: "Golpe Especial", dados: dadosAtroz, faces: facesDoDado, fixo: 0,
          momento: "durante", multiplica: true, naPartes: true,
        }] : []),
        ...gruposNomeados,
        ...gruposCritico,
      ];
    /* O TEXTO da linha passa a mostrar os dados nomeados, nos dois sistemas. Sem
       isso o grupo existiria na rolagem e não apareceria na linha, que é o mesmo
       silêncio de antes por outro caminho. */
    if (gruposNomeados.length) {
      const extra = gruposNomeados.map((g) => `${g.dados}d${g.faces}`).join(" + ");
      linha.texto = `${linha.texto} + ${extra}`;
      if (linha.totalFontes) linha.totalFontes = `${linha.totalFontes} + ${extra}`;
      /* ⚠ UMA PARCELA POR FONTE, e não uma por tamanho de dado. Duas fontes do
         mesmo tamanho (o Ajuste e o Desarme da Empolgação, os dois em d6) caíam
         numa linha só chamada "Dano Adicional", e o hover deixava de dizer de
         onde vinham os dados. O GRUPO segue somado, que é o que rola. */
      linha.partes = [
        ...linha.partes,
        ...gruposNomeados.flatMap((g) => {
          const fontes = fontesDeDano("dadosNomeados", `d${g.faces}`, escopos);
          return fontes.length
            ? fontes.map((f) => ({ label: f.label, texto: `${f.valor}d${g.faces}` }))
            : [{ label: g.nome, texto: `${g.dados}d${g.faces}` }];
        }),
      ];
      // A média entra no `total`, que é o número que o chip de delta da aba
      // Buffs compara. Piso para baixo, regra da casa.
      linha.total = Math.floor(
        linha.total + gruposNomeados.reduce((acc, g) => acc + g.dados * (g.faces + 1) / 2, 0),
      );
    }
    /* A PILHA de cada parcela no hover de Dano (ver `hoverDoDano`). Parcela com
       `texto` é dado, e todo dado desta conta é critável. Parcela com `valor` é
       fixo no jogador. Na criatura ela compõe o Dano TOTAL, que depois vira dados
       e fixo, então ela não é nem uma coisa nem outra. */
    linha.partes = linha.partes.map((p) => (p.categoria ? p : {
      ...p,
      categoria: p.texto != null ? "critavel" : (danoPorArma ? "fixo" : "total"),
    }));
    return linha;
  };

  // Ataque da categoria, já resolvido em resolveTestes. A linha soma o grau da
  // arma por cima disso para fechar o número que o jogador rola.
  //
  // `escopos` traz o canal `acertoArma`, que é o Acerto de UMA fonte: o
  // `bonusAcerto` mira a jogada de ataque inteira, e quem diz "com a arma
  // escolhida" (Treino de Manejo de Arma) vazaria para as outras armas da mesma
  // categoria se usasse aquele canal.
  const ataques = Array.isArray(ctx.ataques) ? ctx.ataques : [];
  /* `treinadaNaArma` só chega no jogador, e é o que devolve o Bônus de
     Treinamento à linha depois de o `resolveTestes` o ter tirado do tipo de
     ataque. `null` = decide o tipo, como sempre foi na criatura. */
  const acertoDe = (ataqueId, grauBonus, escopos, fontes = [], atributoForcado = null,
    treinadaNaArma = null, rotuloTreino = "Maestria (Treinado na Arma)", finezaDaArma = false, trocaPresa = null) => {
    const original = ataques.find((a) => a.id === ataqueId);
    if (!original) return null;
    // A marca geral de Fineza descreve o teste de categoria, não todas as armas.
    const base = !original.atributoManual && !atributoForcado
      ? (original.atributoSemFineza ?? original.atributo) : original.atributo;
    const partesDaCategoria = original.ajusteAcertoEspecializacoes
      ? original.partes.filter((p) => !p.ajusteEspecializacoes) : original.partes;
    const atq = { ...original, atributo: base,
      bonus: original.bonus - (original.ajusteAcertoEspecializacoes ?? 0) + modDe(base) - modDe(original.atributo),
      partes: base === original.atributo ? partesDaCategoria
        : [{ label: rotuloAttr(base), valor: modDe(base) }, ...partesDaCategoria.slice(1)],
    };
    /* ⚠ NÃO SOMA EM CIMA DE UM ATAQUE QUE JÁ ESTÁ TREINADO. O Amaldiçoado é
       sempre treinado e já traz o BT dentro do `atq.bonus`: somar de novo aqui
       daria BT dobrado numa arma de técnica. */
    const btDaArma = (treinadaNaArma && !atq.treinado) ? btTecnicas : 0;
    // As fontes de encantamento saem do total do grau para aparecerem com o
    // nome delas no hover: o resto é o rank, que é a Ferramenta em si.
    const doEncantamento = fontes.reduce((s, f) => s + (f.valor ?? 0), 0);
    const doGrau = grauBonus - doEncantamento;
    const doMotor = Math.trunc(canal("acertoArma", escopos));
    /* Fineza CONCEDIDA por habilidade (Corpo Treinado: "você pode escolher usar
       tanto Força quanto Destreza nos seus ataques desarmados e ataques com
       armas marciais"). Ela chega pelo ESCOPO DA LINHA, e não pelo tipo de
       ataque, porque a permissão vale para o desarmado e para a arma Marcial, e
       não para todo corpo a corpo. Sendo escolha livre e sem custo, vale o maior
       dos dois, igual à Fineza da própria arma.

       ⚠ Não vale junto do `atributoForcado`: as Técnicas de Combate já trocam o
       atributo por conta própria, e a troca da Fineza por cima daria dois donos
       para a mesma parcela. */
    const finezaConcedida = !atributoForcado
      && !atq.atributoManual
      && !!atq.atributoFineza
      && (finezaDaArma || canal("finezaAtaque", escopos) > 0)
      && modDe(atq.atributoFineza) > modDe(atq.atributo);
    const trocaFineza = finezaConcedida ? modDe(atq.atributoFineza) - modDe(atq.atributo) : 0;
    const bonusAtaque = atributoForcado
      ? atq.bonus - modDe(atq.atributo) - (atq.treinado ? btTecnicas : 0)
        + modDe(atributoForcado) + btTecnicas
      : atq.bonus;
    const partesAtaque = atributoForcado
      ? [
        { label: rotuloAttr(atributoForcado), valor: modDe(atributoForcado) },
        ...atq.partes.slice(1).filter((p) => !String(p.label).startsWith("Maestria")),
        ...(btTecnicas ? [{ label: "Maestria", valor: btTecnicas }] : []),
      ]
      : atq.partes;
    // A primeira parte do ataque é sempre a do atributo (ver resolveTestes), e é
    // ela que a Fineza concedida troca.
    const partesComFineza = finezaConcedida
      ? [{ label: rotuloAttr(atq.atributoFineza), valor: modDe(atq.atributoFineza) }, ...partesAtaque.slice(1)]
      : partesAtaque;
    /* Os dados somados à jogada (canal `dadosAtaque`, hoje a Manobra de Ajuste)
       viajam ao lado do número, como no TR: quem mostra junta os dois num texto
       e quem rola soma as duas coisas. */
    const dadosAcerto = Array.isArray(atq.dadosExtras) ? atq.dadosExtras : [];
    /* A troca presa à linha (P7) entra por cima do atributo que a jogada acabou usando, e só quando é maior. A troca manual da
       ficha vence, como vence a Fineza e o canal. A parte do atributo é sempre a primeira. */
    const atributoDaJogada = atributoForcado ?? (finezaConcedida ? atq.atributoFineza : atq.atributo);
    const usaPresa = !!trocaPresa && !atq.atributoManual && modDe(trocaPresa.attr) > modDe(atributoDaJogada);
    const ganhoPresa = usaPresa ? modDe(trocaPresa.attr) - modDe(atributoDaJogada) : 0;
    const partesFinais = usaPresa
      ? [{ label: `${rotuloAttr(trocaPresa.attr)} (${trocaPresa.fonte})`, valor: modDe(trocaPresa.attr) }, ...partesComFineza.slice(1)]
      : partesComFineza;
    const parcelasEspecializacoes = ctx.ajustarAcertoEspecializacoes ? [
      ...detalhesDoCanalEscopos(ef, "acertoArma", escopos),
      ...detalhesDoCanal(ef, "bonusAcerto", ataqueId),
    ] : [];
    const ajusteEspecializacoes = ctx.ajustarAcertoEspecializacoes?.(parcelasEspecializacoes) ?? 0;
    const duelo = ctx.acertoDueloEcl;
    const bonusDuelo = duelo && ctx.ajustarAcertoEspecializacoes
      ? duelo.valor + ctx.ajustarAcertoEspecializacoes([...parcelasEspecializacoes, duelo]) - ajusteEspecializacoes : 0;
    const acerto = bonusAtaque + trocaFineza + ganhoPresa + grauBonus + doMotor + btDaArma + ajusteEspecializacoes;
    const textoDados = dadosAcerto.map((d) => `${d.qtd}d${d.faces}`).join(" + ");
    return {
      acerto,
      ...(bonusDuelo ? { bonusDueloEcl: bonusDuelo } : {}),
      acertoDados: dadosAcerto,
      acertoTexto: textoDados ? `${acerto >= 0 ? "+" : "−"}${Math.abs(acerto)} + ${textoDados}` : null,
      acertoAtaque: atq.nome,
      partesAcerto: [
        ...partesFinais,
        ...(btDaArma ? [{ label: rotuloTreino, valor: btDaArma }] : []),
        ...(doGrau ? [{ label: "Grau da Ferramenta", valor: doGrau }] : []),
        ...fontes,
        ...fontesDe("acertoArma", escopos),
        ...(ajusteEspecializacoes ? [{ label: "Orçamento de Acerto de Especialização", valor: ajusteEspecializacoes }] : []),
      ],
    };
  };

  // ⚠ O Ataque Básico responde por "basico" MAIS o id do item de pugilato
  // equipado, quando existe um. É por esse id que o encantamento com `alvoItem`
  // (Potente, Poderosa, Penetrante) chega no golpe: sem ele o efeito era gravado
  // com o alvo do item, ninguém escutava, e o encantamento ainda descia o grau.
  const ataqueIdBasico = ctx.ataqueIdBasico === "amaldicoado" ? "amaldicoado" : "corpo";
  const escoposBasico = [
    ...escoposDaArma(null),
    ...(Array.isArray(ctx.escoposBasicoExtra) ? ctx.escoposBasicoExtra : []),
    // O golpe responde pela jogada escolhida, inclusive com item de Pugilato.
    `atq:${ataqueIdBasico}`,
    `atq_tipo:${ataqueIdBasico}:im`,
  ];
  // Fineza no golpe básico vem de duas portas: o canal (Corpo Treinado, "você
  // pode escolher usar tanto Força quanto Destreza") e a propriedade do item de
  // pugilato que define o golpe (Soco Inglês).
  // ⚠ O canal é lido pelo ESCOPO da linha desde 2026-09-01, e não mais pelo tipo
  // de ataque `corpo`: a mesma leitura serve o desarmado e cada arma.
  const finezaDesarmado = canal("finezaAtaque", escoposBasico) > 0 || !!ctx.finezaBasico;
  const atributoBasico = ataqueIdBasico === "amaldicoado"
    && regraDo(ctx.sistema, "danoDoAcertoAmaldicoado") === "afty"
    ? (ataques.find((a) => a.id === "amaldicoado")?.atributo ?? atributoDe({ fineza: finezaDesarmado }))
    : atributoDe({ fineza: finezaDesarmado });
  const entradas = [
    // Desarmado não tem margem de crítico listada em lugar nenhum: é 20.
    aplicaCriticoDaArma({ id: "basico", nome: "Ataque Básico", fonte: "basico", ataqueId: ataqueIdBasico,
      tipoDano: ctx.tipoDanoBasico ?? null,
      tipoDanoBase: ctx.tipoDanoBasico ?? null,
      alcance: alcanceDe(null, 0, escoposBasico),
      propriedades: ctx.propriedadesBasico ?? [],
      chaveArma: ctx.chaveArmaBasico ?? "basico",
      treinada: ataqueIdBasico === "amaldicoado" || (armaDecide ? !!ctx.treinadaBasico : !!ataques.find((a) => a.id === "corpo")?.treinado),
      avisosPropriedades: ctx.avisosPropriedadesBasico ?? [],
      /* ⚠ O DADO DO DESARMADO CHEGA PRONTO do deriveAfty (`ctx.dadoBasico`), e
         não é decidido aqui: ele sai do Corpo Treinado, das Armas Naturais, do
         Restringido ou do básico por nível (1d4 a 1d12), que são leituras da
         FICHA e não do canal. Ver
         `dadoDesarmado` em afty-niveis-dano.js. Na criatura ele é ignorado. */
      ...monta(escoposBasico, atributoBasico, ctx.grauBasico, 20,
        ctx.dadoBasico ?? DESARMADO_PADRAO, ctx.fonteDadoBasico ?? "Golpe Desarmado", ctx.usarDadoBriga),
      // Manoplas e Faixas são o Ataque Básico, então o grau delas entra aqui.
      // As `fontesAcertoBasico` são o que o encantamento somou por fora do grau:
      // elas saem do total do grau e aparecem com o nome próprio no hover.
      /* O Ataque Básico usa a Manopla ou Faixa equipada, e a proficiência dela é
         a que vale. Sem item de pugilato, `treinadaBasico` é falso e o golpe
         desarmado não soma BT no jogador. */
      ...acertoDe(ataqueIdBasico, Math.max(0, Math.trunc(Number(ctx.acertoGrauBasico) || 0)),
        escoposBasico, ctx.fontesAcertoBasico ?? [], null,
        armaDecide ? !!ctx.treinadaBasico : null,
        /* Ataque desarmado não é arma ("ataques desarmados não são armas"), e o
           treino dele vem da regra do livro, e não de arma nenhuma. */
        "Maestria (Ataque Desarmado)", finezaDesarmado) },
    ctx.propriedadesBasico ?? [], ctx.criticoExtraDadosBasico),
  ];

  for (const a of Array.isArray(ctx.armas) ? ctx.armas : []) {
    // Marcial concedida (Arma Dedicada) entra na lista de propriedades como
    // qualquer outra, marcada como concedida para a UI poder diferenciar.
    // ⚠ Entra ANTES dos escopos: `prop:marcial` tem de valer para a concedida
    // também, senão a Arma Dedicada não seria alvo de quem mira Marcial.
    const dedicada = valorCanal(ef, "propMarcial", a.id) > 0;
    const improvisada = ctx.eclObjetoImprovisado === (a.chaveArma ?? a.id);
    const propriedades = [...(a.propriedades ?? [])];
    if ((dedicada || improvisada) && !propriedades.some((p) => p.id === "marcial")) {
      propriedades.push({ id: "marcial", nome: "Marcial", valor: true, rotulo: "Marcial", concedida: true });
    }
    const escopos = escoposDaArma({ ...a, propriedades });
    const maoArmada = a.categoria === "corpo" && a.treinada && ctx.eclMaoArmada?.includes(a.id);
    const brigaMaior = maoArmada && maximoDe(lerDado(ctx.dadoBasico)) > maximoDe(lerDado(a.dadoArma));
    if (maoArmada) escopos.push("arma:mao_armada");
    if (improvisada) escopos.push("arma:improvisada");
    const usaTecnicas = armasTecnicas.has(a.id);
    /* A Fineza da arma e a CONCEDIDA por habilidade valem a mesma coisa aqui:
       liberar o atributo alternativo no dano desta linha. A concedida chega pelo
       escopo (o Corpo Treinado mira `prop:marcial`), então a Marcial sem a
       propriedade Fineza (Bastão, Nunchaku Pesado) para de ficar com Destreza no
       acerto e Força no dano. */
    const atributoDaArma = AFTY_ATTRS.some((x) => x.key === a.atributoAtaque) ? a.atributoAtaque : null;
    /* Na criatura, a arma no Acerto Amaldiçoado leva o Atributo de Técnica ao
       dano (divergência `danoDoAcertoAmaldicoado`, autor, 2026-10-02). Ele sai
       da linha do Ataque Amaldiçoado, que é quem já o usa no acerto, para os
       dois lados da linha terem um dono só. Fica atrás das Técnicas de Combate,
       que trocam o acerto por cima dele. */
    const atributoAmaldicoado = a.ataqueId === "amaldicoado"
      && regraDo(ctx.sistema, "danoDoAcertoAmaldicoado") === "afty"
      ? (ataques.find((x) => x.id === "amaldicoado")?.atributo ?? null)
      : null;
    const atributoDaLinha = atributoDaArma ?? (usaTecnicas
      ? atributoTecnicas
      : atributoAmaldicoado
        ?? atributoDe({ ...a, fineza: a.fineza || canal("finezaAtaque", escopos) > 0 }));
    const ataqueDaArma = a.ataqueId ?? (a.distancia ? "distancia" : "corpo");
    const trocaPresa = trocaDaLinha(escopos);
    // No dano a troca presa vale pela mesma regra do acerto: só quando é maior, e a troca manual da ficha vence.
    const usaPresa = !!trocaPresa && !ataques.find((x) => x.id === ataqueDaArma)?.atributoManual
      && modDe(trocaPresa.attr) > modDe(atributoDaLinha);
    const atributo = usaPresa ? trocaPresa.attr : atributoDaLinha;
    const fonteDoAtributo = usaPresa ? trocaPresa.fonte : null;
    const linhaArma = {
      id: a.id, nome: a.nome, fonte: "arma",
      chaveArma: a.chaveArma ?? a.id, treinada: armaDecide ? !!a.treinada : !!ataques.find((atq) => atq.id === (a.ataqueId ?? (a.distancia ? "distancia" : "corpo")))?.treinado,
      avisosPropriedades: a.avisosPropriedades ?? [],
      alcance: alcanceDe(a.alcance, a.alcanceBonusCorpo, escopos), propriedades,
      grupo: a.grupo ?? null, categoria: a.categoria ?? null, tipoDano: a.tipoDano ?? null,
      ...(maoArmada ? { maoArmada: true } : {}),
      tipoDanoBase: a.tipoDanoBase ?? a.tipoDano ?? null,
      dedicada,
      elegivelDedicada: !!a.elegivelDedicada,
      /* O dado impresso da arma, já resolvido pelo manejo escolhido na ficha
         (uma mão ou duas, nas versáteis). Só o jogador o usa. */
      /* A arma de `dano.desarmado` sem dado próprio usa o dado do golpe
         desarmado da ficha, o mesmo do Ataque Básico, com a fonte dele no hover
         (o Hemólito do Golem sai das Armas Naturais Aprimoradas). */
      ...(a.desarmado && !a.dadoArma
        ? monta(escopos, atributo, a.grauArma, a.critico ?? 20, ctx.dadoBasico ?? DESARMADO_PADRAO,
          ctx.fonteDadoBasico ?? "Golpe Desarmado", a.usarDadoArma, fonteDoAtributo)
        : monta(escopos, atributo, a.grauArma, a.critico ?? 20, brigaMaior ? ctx.dadoBasico : a.dadoArma ?? null,
          brigaMaior ? "Caminho da Mão Armada" : "Dano da Arma", a.usarDadoArma, fonteDoAtributo)),
      // A ficha escolhe entre o ataque físico da categoria e o Ataque
      // Amaldiçoado. No jogador o atributo do dano continua vindo da arma, e
      // na criatura o Amaldiçoado o troca pelo de Técnica (ver acima).
      ...acertoDe(a.ataqueId ?? (a.distancia ? "distancia" : "corpo"),
        Math.max(0, Math.trunc(Number(a.acertoGrau) || 0)), escopos, a.fontesAcerto ?? [],
        atributoDaArma ?? (usaTecnicas ? atributoTecnicas : null),
        armaDecide ? !!a.treinada : null, "Maestria (Treinado na Arma)", !!a.fineza, trocaPresa),
    };
    entradas.push(aplicaCriticoDaArma(linhaArma, propriedades, a.criticoExtraDados));
  }
  for (const entrada of entradas) {
    const escopos = entrada.escoposDano ?? [];
    if (ctx.eclFuriaElemental && (escopos.includes("basico") || escopos.includes("atq:corpo")
      || (ctx.eclFuriaArremesso && escopos.includes("cat:arremesso")))) {
      entrada.gruposDano.push({ nome: "Fúria Elemental", dados: 1, faces: 12, fixo: 0, momento: "durante", multiplica: true,
        tipoDano: ctx.eclFuriaElemental });
      entrada.texto += " + 1d12";
      entrada.partes.push({ label: "Fúria Elemental", texto: "1d12" });
      entrada.total += 6.5;
    }
    entrada.dadosPropriosArma = (entrada.gruposDano ?? [])
      .filter((g) => g.nome === "Ataque" && !g.apenasCritico)
      .reduce((n, g) => n + Math.max(0, Number(g.dados) || 0), 0);
    aplicarPermutasDeMargem(entrada, ctx.permutasDeMargem);
  }
  return { entradas };
}

/**
 * O Bônus em Ataque que perde Margem (Feitiço Permutativo), arma a arma.
 *
 * ⚠ SÓ NA ARMA COM MARGEM A PERDER (autor, 2026-10-02): "se você não possui
 * margem de crítico para perder, você não pode utilizar um Feitiço que perde
 * margem de crítico". A troca entra INTEIRA onde cabe e não entra nada onde não
 * cabe, nem o Acerto nem a Margem. Duas trocas descem uma depois da outra, e a
 * segunda só cabe no que a primeira deixou. `permutasMargem` fica na linha para a
 * trava do interruptor saber se o Feitiço pegou em alguma arma.
 */
function aplicarPermutasDeMargem(entrada, permutas) {
  for (const p of Array.isArray(permutas) ? permutas : []) {
    const margem = Math.max(0, Math.trunc(Number(p?.margem) || 0));
    const acerto = Math.trunc(Number(p?.acerto) || 0);
    if (!margem || entrada.acerto == null || !Number.isFinite(entrada.margemCritico)) continue;
    if (entrada.margemCritico + margem > 20) continue;
    entrada.margemCritico += margem;
    entrada.partesMargemCritico = [...(entrada.partesMargemCritico ?? []), { label: p.nome, valor: margem }];
    entrada.acerto += acerto;
    entrada.partesAcerto = [...(entrada.partesAcerto ?? []), { label: p.nome, valor: acerto }];
    entrada.permutasMargem = [...(entrada.permutasMargem ?? []), p];
    if (entrada.acertoTexto) {
      const dados = (entrada.acertoDados ?? []).map((d) => `${d.qtd}d${d.faces}`).join(" + ");
      entrada.acertoTexto = `${entrada.acerto >= 0 ? "+" : "−"}${Math.abs(entrada.acerto)} + ${dados}`;
    }
  }
}

/**
 * Orçamento de treinos (autor, 2026-07-27):
 * `3 + maior modificador entre Inteligência e Sabedoria + rank do Grau + outros`.
 * O rank do Grau da criatura é 1 no Quarto e PARA NO 5, no Semi-Grau Especial
 * (autor, 2026-08-19): os quatro graus acima dele não somam mais nada aqui. Sai
 * do ND (ver grauFeiticeiro em ./afty-equipamentos.js). Mestre custa 2 vagas.
 *
 * ⚠ **Perícias E Testes de Resistência gastam deste mesmo caixa** (autor,
 * 2026-07-27). Jogadas de Ataque não.
 */
export function totalPericias({ modInt = 0, modSab = 0, grauRank = 1, bonus = 0 } = {}) {
  return 3 + Math.max(modInt, modSab) + Math.max(0, Math.trunc(grauRank)) + Math.max(0, Math.trunc(bonus));
}

export function escalaNivelDoAtaque(nd, sistema) {
  return regraDo(sistema, "escalaDosTestes") === "player" ? Math.floor(nd / 2) : Math.floor(nd / 1.5);
}

/**
 * Resolve os três tipos de teste da criatura. Os três somam
 * `mod do atributo + uma escala de nível + bônus de treinamento + outros`,
 * e o que sai daqui é essa parte fixa (tudo menos o d20).
 *
 * ⚠ A ESCALA DE NÍVEL NÃO É A MESMA NOS TRÊS (planilha do autor, 2026-07-27):
 *   • **Testes de Resistência** usam a escala por TIPO, a mesma da CD e da
 *     Defesa. Ver `escala` em AFTY_RESISTENCIAS.
 *   • **Jogadas de Ataque** usam `INT(ND/1,5)`, igual para todo Tipo (a mesma
 *     escala fixa da Integridade), mais a Maestria cheia se treinado. Sem
 *     faixa de Mestre: a fórmula do autor só testa "treinado".
 *   • **Perícias** seguem em `metade do ND`, que é a fórmula do JOGADOR no
 *     livro. **PENDENTE:** as outras duas tinham fórmula própria da criatura,
 *     então esta provavelmente também tem. Perguntado, sem resposta ainda.
 *
 * ctx = { nd, bt, mods, tecnicaAttr, grauRank, escalaCD, escalaDefesa, bonusVagas,
 *         efeitos, penalidadeDestreza }.
 */
export function resolveTestes(creature, ctx = {}) {
  const nd = Math.max(1, Math.trunc(Number(ctx.nd) || 1));
  const bt = Math.max(0, Math.trunc(Number(ctx.bt) || 0));
  const mods = ctx.mods || {};
  const usaEscalaDeNivel = !ehFichaEclesiastes(creature);
  const meioNivel = usaEscalaDeNivel ? Math.floor(nd / 2) : 0;
  const modDe = (attr) => Math.trunc(Number(mods[attr]) || 0);
  const extraMestreFisico = (attr, prof) => ctx.restricaoDefinitiva && prof === "mestre"
    && ["forca", "destreza", "constituicao"].includes(attr) ? bt - Math.floor(bt / 2) : 0;
  const bonusDe = (attr, prof) => modDe(attr) + meioNivel + bonusProficiencia(bt, prof) + extraMestreFisico(attr, prof);

  // Escalas de nível. `cd` e `defesa` vêm prontas do deriveAfty (são as mesmas
  // da CD e da Defesa, não recalculo aqui), e a `fixa` é INT(ND/1,5), usada
  // pela Integridade e por TODAS as Jogadas de Ataque.
  /* ⚠ NO JOGADOR AS TRÊS ESCALAS VIRAM UMA: a metade do nível. O livro escreve
     uma fórmula por tipo de teste e as três dizem "metade do nível do
     personagem". Na criatura são três réguas diferentes, e é a planilha do autor
     de 2026-07-27 que as separa. Ver `escalaDosTestes` em afty-sistema.js. */
  const meiaEscala = regraDo(ctx.sistema, "escalaDosTestes") === "player";
  const escalaFixa = usaEscalaDeNivel ? escalaNivelDoAtaque(nd, ctx.sistema) : 0;
  const ESCALA_TR = !usaEscalaDeNivel || meiaEscala
    ? { cd: meioNivel, defesa: meioNivel, fixa: meioNivel }
    : {
      cd: Math.trunc(Number(ctx.escalaCD) || 0),
      defesa: Math.trunc(Number(ctx.escalaDefesa) || 0),
      fixa: escalaFixa,
    };
  // A fonte que a UI mostra é a DIVISÃO de verdade, não o nome da escala
  // (autor, 2026-07-27): os cinco TRs aparecem como "Nível ÷ N", e o N muda
  // com o Tipo nos quatro primeiros. Integridade é sempre ÷ 1,5.
  const divisorTexto = (d) => String(d).replace(".", ",");
  const ESCALA_ROTULO = meiaEscala
    ? { cd: "Metade do Nível", defesa: "Metade do Nível", fixa: "Metade do Nível" }
    : {
      cd: `Nível ÷ ${divisorTexto(ctx.divisorCD ?? 1.5)}`,
      defesa: `Nível ÷ ${divisorTexto(ctx.divisorDefesa ?? 1.5)}`,
      fixa: "Nível ÷ 1,5",
    };
  const partesEscalaPericia = usaEscalaDeNivel
    ? [{ label: meiaEscala ? "Metade do Nível" : "Metade do ND", valor: meioNivel }]
    : [];

  const profBruta = creature?.pericias && typeof creature.pericias === "object" ? creature.pericias : {};
  const valida = (p) => (p === "treinado" || p === "mestre" ? p : null);

  // Motor de Automação: bônus e proficiência concedidos por Treinamentos,
  // Habilidades e afins. `ef` é o resultado já aplicado, vindo do deriveAfty.
  const ef = ctx.efeitos || null;
  const bonusDeEfeito = (canal, alvo) => (ef ? valorCanal(ef, canal, alvo) : 0);
  // Uma parcela por FONTE, para o hover mostrar de onde veio cada número.
  // Com os suplantados (perdedores do pool exclusivo), que o hover risca.
  const partesDeEfeito = (canal, alvo) =>
    (ef ? detalhesDoCanal(ef, canal, alvo, true) : []).map((d) => ({
      label: d.nome, valor: d.valor, ...(d.suplantado ? { suplantado: true } : {}),
    }));

  /* Perícia e TR respondem por DOIS alvos: o próprio id e o atributo que usam
     (`atr:destreza`). As Dádivas do Céu do Restringido são escritas assim,
     "bônus em teste de perícia ou resistência usando destreza", e listar as
     perícias uma a uma no conteúdo seria lista copiada à mão que envelhece.

     Toda linha de Ofício responde também por `oficio:todos` (2026-09-17). Ofício
     é a única perícia que se repete na ficha, e o bônus "em Ofício" de uma
     Habilidade vale para todas as linhas, inclusive as que nascerem depois. */
  const escoposDe = (id, atributo) => [
    id, `atr:${atributo}`, ...(ehPericiaOficio(id) ? [ALVO_TODOS_OFICIOS] : []),
  ];
  const ajusteDePericia = (canal, escopos) => canal === "bonusPericia" && ctx.ajustarPericiaEspecializacoes
    ? ctx.ajustarPericiaEspecializacoes(detalhesDoCanalEscopos(ef, canal, escopos)) : 0;
  const bonusPorAtributo = (canal, id, atributo) => {
    const escopos = escoposDe(id, atributo);
    return (ef ? valorCanalEscopos(ef, canal, escopos) : 0) + ajusteDePericia(canal, escopos);
  };
  const partesPorAtributo = (canal, id, atributo) => {
    const escopos = escoposDe(id, atributo);
    const ajuste = ajusteDePericia(canal, escopos);
    return [
      ...(ef ? detalhesDoCanalEscopos(ef, canal, escopos, true) : [])
        .map((d) => ({ label: d.nome, valor: d.valor, ...(d.suplantado ? { suplantado: true } : {}) })),
      ...(ajuste ? [{ label: "Orçamento de Perícia de Especialização", valor: ajuste }] : []),
    ];
  };
  const rotuloAttr = (k) => AFTY_ATTRS.find((a) => a.key === k)?.label ?? k;

  /* Penalidade de armadura e escudo, cumulativa (autor, 2026-08-01). Vale só em
     "testes de perícia que utilizam Destreza", que é o que o livro escreve:
     não pega Teste de Resistência nem Jogada de Ataque. Chega como número
     negativo. */
  const penalidadeEquip = Math.min(0, Math.trunc(Number(ctx.penalidadeDestreza) || 0));
  const penalidadeDe = (atributo) => (atributo === "destreza" ? penalidadeEquip : 0);
  /* As parcelas vêm prontas do derive desde 2026-09-11: os itens juntos em
     "Armadura e Escudo" e cada efeito do canal `penalidadeArmadura` com o nome
     dele. Sem elas (chamador antigo), a linha única de sempre. */
  const partePenalidade = (atributo) => {
    if (!penalidadeDe(atributo)) return [];
    const prontas = Array.isArray(ctx.penalidadePartes) && ctx.penalidadePartes.length ? ctx.penalidadePartes : null;
    return prontas ?? [{ label: "Armadura e Escudo", valor: penalidadeEquip, penalidade: true }];
  };

  const parteProficiencia = (prof, attr) => {
    const v = bonusProficiencia(bt, prof);
    if (!prof) return [];
    return [{ label: prof === "mestre" ? "Maestria (Mestre)" : "Maestria", valor: v },
      ...(extraMestreFisico(attr, prof) ? [{ label: "Restrição Definitiva", valor: extraMestreFisico(attr, prof) }] : [])];
  };
  // Proficiência concedida NUNCA rebaixa a escolhida: fica a maior das duas.
  const FAIXA = { treinado: 1, mestre: 2 };
  const NOME_FAIXA = { 1: "treinado", 2: "mestre" };
  /* ⚠ O PACOTE DA CLASSE CONCEDE **TR**, e não perícia (autor, 2026-08-30 para o
     TR, 2026-08-31 para tirar a perícia: *"Não era para FORÇAR as perícias já
     que tem escolhas e coisa do gênero"*).

     O TR é concedido porque o livro escreve em caixa alta que eles "NÃO PODEM
     SER ESCOLHIDOS DE FORMA LIVRE". A perícia é o contrário: o pacote decide
     QUANTAS e o jogador decide QUAIS, e mesmo a parte que o livro nomeia tem
     escolha dentro (qual Ofício, qual faixa).

     Entra pela MESMA porta do treino concedido pelo Motor: a faixa resolvida
     sobe, a escolhida não, então a linha fica verde, não gasta vaga de novo e
     não pode ser desmarcada ali. */
  /* A FAIXA que o pacote concede em cada TR (2026-09-23). Era um conjunto (tudo
     treinado) e virou mapa, porque o Teste de Resistência Mestre do jogador sobe
     o TR da classe para Mestre e soma um segundo TR treinado. Quem monta é
     `resistenciasDaClasse`. Sem ele, vale o pacote de sempre. */
  const trDoPacote = ctx.trDaClasse?.faixas
    ?? Object.fromEntries((Array.isArray(ctx.pacoteInicial?.trAutomaticos)
      ? ctx.pacoteInicial.trAutomaticos : []).map((id) => [id, 1]));
  const profComEfeito = (canal, id, escolhida, faixaDoPacote = 0) => {
    const concedida = Math.trunc(bonusDeEfeito(canal, id));
    const nivel = Math.max(
      FAIXA[escolhida] ?? 0,
      Math.min(2, Math.max(0, concedida)),
      Math.min(2, Math.max(0, Math.trunc(Number(faixaDoPacote) || 0))),
    );
    return NOME_FAIXA[nivel] ?? null;
  };

  /* ⚠ A FAIXA QUE ABATE O CUSTO (autor, 2026-09-01: *"quando recebo Perícias de
     maneira garantida [...] e eu tento me tornar Mestre logo após, ele consta
     como 2 Perícias gastas ao invés de 1"*).

     Uma concessão de faixa PAGA o degrau que ela dá: subir de um Treinado
     concedido para Mestre custa a diferença, e não o preço cheio. Antes o gasto
     saía inteiro da faixa escolhida, e a concessão virava pó no instante em que
     alguém subia por cima dela.

     ⚠ NEM TODA CONCESSÃO CREDITA, e é a única exceção do sistema: as entradas de
     "Caso já seja" (Treino de Perícia, Extração de Potencial, Força Imparável)
     EXIGEM que a ficha pague a faixa para o benefício existir, porque a condição
     delas lê `prof_*`, que é a faixa ESCOLHIDA. Creditar ali devolveria a vaga
     que fez o bônus nascer. Elas se declaram com `semCredito`, e o validador de
     efeitos recusa quem lê `prof_` sem dizer de que lado está.

     O pacote da Classe não entra aqui porque ele já não cobrava nada: ele sobe a
     faixa resolvida sem tocar na escolhida. */
  const faixaCreditada = (canal, id) => {
    const soma = (ef ? detalhesDoCanal(ef, canal, id) : [])
      .filter((d) => !d.semCredito)
      .reduce((t, d) => t + (Number(d.valor) || 0), 0);
    return Math.min(2, Math.max(0, Math.trunc(soma)));
  };
  /* O que a ficha paga por aquela linha: o preço da faixa escolhida menos o do
     que foi concedido de graça, com piso em zero. */
  /* `faixaExtra` é a concessão que não passa pelo canal e também paga o degrau
     que dá: o pacote da Classe no TR, quando o Addon `trNoLimiteDePericias`
     põe o TR no caixa. Sem ele a marcação à mão em cima de um TR que a Classe
     já dá gastaria uma vaga por uma faixa que a ficha já tem. */
  const custoLiquido = (canal, id, escolhida, faixaExtra = 0) => Math.max(
    0,
    custoProficiencia(escolhida)
      - custoProficiencia(NOME_FAIXA[Math.max(faixaCreditada(canal, id), faixaExtra)] ?? null),
  );

  // `requerTreinamento` e `complementar` seguem no catálogo (são a tabela do
  // livro e o filtro das Invocações depende deles), mas NÃO viram marcação na
  // tela: o autor tirou as duas da UI em 2026-07-27. Quem precisa da regra lê
  // a `nota` verbatim dentro da descrição.
  const catalogoPericias = catalogoPericiasDaFicha(creature);
  const pericias = catalogoPericias.map((p) => {
    /* Cada linha de Ofício tem os Ofícios DELA: o do livro guarda os seus e
       cada repetido guarda os seus, senão as duas linhas mostrariam o mesmo
       nome e a segunda não serviria para nada. */
    const oficios = ehPericiaOficio(p.id) ? oficiosDaFicha(creature, p.id) : [];
    /* ⚠ OFÍCIO É INTELIGÊNCIA, E PONTO (autor, 2026-08-30). Ele era a única
       perícia com atributo variável: usava Sabedoria quando o modificador dela
       fosse maior, o que fazia o número da linha mudar sozinho ao mexer num
       atributo que não é o dela. O atributo agora vem do catálogo, como o das
       outras dezenove. */
    /* ⚠ `atributo` É O QUE VALE, `atributoPadrao` É O QUE O LIVRO DIZ, e a linha
       precisa dos dois. Sem o segundo, a aba não teria como marcar qual perícia
       fugiu do padrão, nem como saber que escolher o padrão de volta deve APAGAR
       a troca em vez de gravá-la (ver `setPericiaAtributo` no criador).

       Numa perícia personalizada o padrão é o atributo gravado na definição
       dela, que é o `p.atributo` daqui: ela não tem linha no livro. */
    const atributoPadrao = p.atributo;
    const atributo = AFTY_ATTRS.some((a) => a.key === ctx.atributosPericia?.[p.id])
      ? ctx.atributosPericia[p.id]
      : atributoPadrao;
    const nome = oficios.length > 0
      ? `${p.nome} (${oficios.join(", ")})`
      : p.nome;
    const escolhida = valida(profBruta[p.id]);
    const prof = profComEfeito("proficienciaPericia", p.id, escolhida);
    /* ⚠ `periciaFixa` SUBSTITUI a linha inteira, e não soma nela. Ver a nota do
       canal em afty-efeitos.js: o número vem de outra ficha (o bônus do
       cônjuge, no Flugel) e trocar é o que a regra escreve.

       O `partes` vira UMA linha só, com o nome da fonte. Manter as parcelas
       antigas ao lado de um total que não sai delas seria número certo com
       detalhamento errado, que é a mesma armadilha do `defesaAtributo`. */
    /* ⚠ O MAIOR, e não a soma, então ele NÃO passa pelo `valorCanal`. Duas
       fontes de valor fixo na mesma perícia são duas ofertas ("você pode usar"),
       e somá-las inventaria um número que nenhuma das duas dá. Só a vencedora
       fica no `partes`: uma parcela perdedora ao lado do total confundiria mais
       do que explicaria. */
    /* ⚠ E A OFERTA PRECISA GANHAR DO BÔNUS DO PRÓPRIO DONO (autor, 2026-09-16: *"A
       Percepção está bugando [...] e deixando ela como 8"*). O "vale o maior" só
       comparava uma oferta com a outra, e com o Cônjuge ligado uma Percepção de
       61 virava os 8 digitados, levando junto o +2 do Treino Cônjuge Pt. 2. A
       regra é "você PODE usar": ninguém escolhe rolar com um bônus menor. No
       empate fica o do dono, que tem as parcelas para mostrar no hover. */
    const ofertasFixas = partesDeEfeito("periciaFixa", p.id);
    const fixo = ofertasFixas.reduce((m, o) => Math.max(m, Number(o.valor) || 0), 0);
    const partesFixo = ofertasFixas.filter((o) => (Number(o.valor) || 0) === fixo).slice(0, 1);
    const bonusProprio = bonusDe(atributo, prof) + bonusPorAtributo("bonusPericia", p.id, atributo)
      + penalidadeDe(atributo);
    /* DADOS SOMADOS A ESTA PERÍCIA (canal `dadosPericia`, 2026-09-23), o irmão do
       `dadosTR`: o Corpo Especializado soma "1d4" numa perícia escolhida. O alvo do
       canal é `<pericia>:d<faces>`, então a pergunta é feita uma vez por dado
       possível. Os dados viajam ao lado do bônus, e não dentro dele, como no TR.

       ⚠ SÓ ENTRAM NA LINHA QUANDO EXISTEM. O TR sempre devolve `dadosExtras`,
       mas a perícia nunca devolveu, e mexer no formato de toda linha para a
       maioria das fichas, que não tem dado nenhum, seria custo sem ganho. */
    const dadosDaPericia = FACES_NOMEADAS
      .map((faces) => ({ faces, qtd: Math.trunc(bonusDeEfeito("dadosPericia", `${p.id}:d${faces}`)) }))
      .filter((g) => g.qtd > 0);
    const textoDosDados = dadosDaPericia.map((g) => `${g.qtd}d${g.faces}`).join(" + ");
    const partesDosDados = FACES_NOMEADAS.flatMap((faces) =>
      partesDeEfeito("dadosPericia", `${p.id}:d${faces}`)
        .map((x) => ({ label: x.label, texto: `${x.valor}d${faces}` })));
    // A alternativa temporária usa a mesma conta, inclusive a oferta fixa.
    // O treino e o orçamento salvos não mudam.
    const treinoTemporario = ctx.versatilidade && !prof;
    const bonusTreinado = treinoTemporario ? bonusProprio + bonusProficiencia(bt, "treinado") : 0;
    const versatilidade = treinoTemporario ? { versatilidade: {
      bonus: Math.max(bonusTreinado, fixo),
      partes: fixo > bonusTreinado ? [...partesFixo, ...partesDosDados] : [
        { label: rotuloAttr(atributo), valor: modDe(atributo) },
        ...partesEscalaPericia,
        ...parteProficiencia("treinado", atributo), ...partePenalidade(atributo),
        ...partesPorAtributo("bonusPericia", p.id, atributo), ...partesDosDados,
      ],
    } } : {};
    const comDados = (bonus) => (dadosDaPericia.length
      ? {
        dadosExtras: dadosDaPericia,
        textoBonus: `${bonus >= 0 ? "+" : "−"}${Math.abs(bonus)} + ${textoDosDados}`,
      }
      : {});
    if (fixo > bonusProprio) {
      return {
        ...p,
        nome,
        // Os Ofícios DESTA linha, crus. O `nome` já os traz entre parênteses,
        // mas ele é texto de tela: o requisito "Treinado em Ferramentas de
        // Médico" precisa da lista para comparar sem desmontar string.
        oficios,
        atributo,
        atributoPadrao,
        prof,
        profEscolhida: escolhida,
        concedida: !!prof && prof !== escolhida,
        bonus: fixo,
        partes: [...partesFixo, ...partesDosDados],
        ...versatilidade,
        ...comDados(fixo),
      };
    }
    return {
      ...p,
      nome,
      oficios,
      atributo,
      atributoPadrao,
      prof,
      ...(ctx.semblanteCativante && atributo === "presenca" ? { minimoNatural: Math.floor((ctx.valorPresenca ?? (mods.presenca * 2 + 10)) / 2) } : {}),
      // A faixa que a FICHA escolheu, separada da resolvida: é ela que gasta
      // vaga. O treino concedido de fora já foi pago (com Focos, no caso do
      // Treino de Perícia) e não pode cobrar de novo.
      profEscolhida: escolhida,
      // `concedida` marca o treino que veio de fora, para a UI poder mostrar
      // que aquela faixa não é desmarcável ali.
      concedida: !!prof && prof !== escolhida,
      bonus: bonusProprio,
      ...versatilidade,
      partes: [
        { label: rotuloAttr(atributo), valor: modDe(atributo) },
        ...partesEscalaPericia,
        ...parteProficiencia(prof, atributo),
        ...partePenalidade(atributo),
        ...partesPorAtributo("bonusPericia", p.id, atributo),
        ...partesDosDados,
      ],
      ...comDados(bonusProprio),
    };
  });

  const trBruta = creature?.resistenciasProf && typeof creature.resistenciasProf === "object"
    ? creature.resistenciasProf : {};
  /* DADOS SOMADOS AO TR (canal `dadosTR`), quando a regra escreve um dado em vez
     de um número ("adicionar 2d3 ao resultado"). O alvo do canal é o DADO, então
     eles valem em todo TR e a lista é montada uma vez só, fora do map. */
  const dadosNoTR = FACES_NOMEADAS
    .map((faces) => ({ faces, qtd: Math.trunc(bonusDeEfeito("dadosTR", `d${faces}`)) }))
    .filter((g) => g.qtd > 0);
  const textoDosDadosTR = dadosNoTR.map((g) => `${g.qtd}d${g.faces}`).join(" + ");
  const partesDosDadosTR = FACES_NOMEADAS.flatMap((faces) =>
    partesDeEfeito("dadosTR", `d${faces}`).map((x) => ({ label: x.label, texto: `${x.valor}d${faces}` })));

  const bonusDoTR = (r, prof) => modDe(r.atributo) + (ESCALA_TR[r.escala] ?? 0)
    + bonusProficiencia(bt, prof) + extraMestreFisico(r.atributo, prof) + bonusPorAtributo("bonusTR", r.value, r.atributo);

  /* No jogador o TR não gasta vaga. Ver a nota do `gastos`, no fim da função.

     ⚠ O ADDON DESFAZ ISSO (verbo `regrasAfty.trNoLimiteDePericias`, 2026-10-25):
     com ele o TR é escolhido na aba e gasta vaga como uma perícia, igual à
     criatura. O concedido de fora (Classe, Talento, Treino, Habilidade) segue
     valendo e fica verde, e entra no contador como vaga gasta que SOBE o total
     na mesma medida, por `faixasDoTR`. */
  const trNoLimite = ctx.trNoLimite === true;
  const trForaDoCaixa = regraDo(ctx.sistema, "trForaDoOrcamento") === "player" && !trNoLimite;
  // Por TR: a faixa que as fontes dão (a que vira "concedido" no contador) e a
  // parte dela que veio do pacote da Classe (a que abate a marcação à mão).
  const faixasDoTR = {};

  /* O atributo trocado à mão (2026-10-02), lido aqui e não pelo `ctx` porque o
     TR não tem outra fonte de troca para compor com ela. A troca arrasta o
     escopo `atr:` do Motor junto, como na perícia. */
  const trManual = atributosDeTRManuais(creature);
  const resistencias = resistenciasDaFicha(creature).map((doLivro) => {
    const r = { ...doLivro, atributo: trManual[doLivro.value] ?? doLivro.atributo, atributoPadrao: doLivro.atributo };
    // Mesma anatomia das perícias: a faixa ESCOLHIDA é a que gasta vaga, e a
    // resolvida ainda soma o que foi concedido de fora (Teste de Resistência
    // Mestre e afins). Sem os dois campos a UI trataria todo TR treinado como
    // concessão externa, pintava de verde e não deixava desmarcar.
    const escolhida = valida(trBruta[r.value]);
    const faixaMotor = Math.min(2, Math.max(0, Math.trunc(bonusDeEfeito("proficienciaTR", r.value))));
    const faixaPacote = Math.min(2, Math.max(0, Math.trunc(Number(trDoPacote[r.value]) || 0)));
    /* ⚠ O "CASO JÁ SEJA" DO TR (canal `proficienciaTRCasoJa`, 2026-09-26). Cada
       efeito é lido SOZINHO, e não pela soma do canal: o Treino de Testes de
       Resistência dá Treinado na 1ª etapa e Mestre na 2ª, e somados eles virariam
       outra coisa. Cada um é comparado com as OUTRAS fontes do TR: quando elas já
       dão aquela faixa, o efeito vira o mesmo número no teste (+1 no Treinado, +2
       no Mestre), e senão ele concede a faixa.

       No jogador a marcação à mão NÃO conta como fonte (a mesma divergência
       `trForaDoOrcamento`: TR "NÃO PODE SER ESCOLHIDO DE FORMA LIVRE"), senão
       marcar à mão por cima do treino daria o +1 de graça. Na criatura ela conta,
       e é paga: o efeito não credita no orçamento, como o Treino de Perícia. */
    const faixaOutras = Math.max(trForaDoCaixa ? 0 : (FAIXA[escolhida] ?? 0), faixaMotor, faixaPacote);
    const casoJa = (ef ? detalhesDoCanal(ef, "proficienciaTRCasoJa", r.value) : [])
      .map((d) => ({ faixa: Math.min(2, Math.max(0, Math.trunc(Number(d.valor) || 0))), nome: d.nome }))
      .filter((d) => d.faixa > 0);
    const casoJaNoTeste = casoJa.filter((d) => faixaOutras >= d.faixa);
    const faixaCasoJa = Math.max(0, ...casoJa.filter((d) => faixaOutras < d.faixa).map((d) => d.faixa));
    const bonusCasoJa = casoJaNoTeste.reduce((s, d) => s + d.faixa, 0);
    // A faixa concedida por fora do canal (o pacote da Classe e o "caso já seja")
    // entra pelo mesmo parâmetro: as duas sobem a resolvida sem tocar na escolhida.
    const prof = profComEfeito("proficienciaTR", r.value, escolhida, Math.max(faixaPacote, faixaCasoJa));
    /* A faixa que as FONTES dão, sem a marcação à mão: a Classe (o pacote e o
       Teste de Resistência Mestre) e o Motor (Talento, Treinamento, Addon). O
       "caso já seja" é fonte mesmo quando virou número no teste. */
    const faixaDasFontes = Math.max(faixaMotor, faixaPacote, ...casoJa.map((d) => d.faixa));
    /* ⚠ AQUI O "CASO JÁ SEJA" SÓ CONTA QUANDO VIROU FAIXA. Quando virou +1 ou
       +2 no teste, a faixa já vem de outra fonte ou da marcação paga (é por
       isso que ele virou número), e contá-lo de novo como concedido cobraria a
       mesma faixa duas vezes. */
    faixasDoTR[r.value] = { concedida: Math.max(faixaMotor, faixaPacote, faixaCasoJa), pacote: faixaPacote };
    const bonusFinal = bonusDoTR(r, prof) + bonusCasoJa;
    return {
      ...r,
      prof,
      profEscolhida: escolhida,
      concedida: !!prof && prof !== escolhida,
      /* ⚠ NO JOGADOR, A MARCAÇÃO À MÃO ACIMA DAS FONTES VIRA AVISO (autor,
         2026-09-24, "Avisar em âmbar"). O livro diz que TR "NÃO PODE SER
         ESCOLHIDO DE FORMA LIVRE", e a marcação continua possível: ela só é
         acusada, e não tirada de ninguém. Marcar o que uma fonte já dá não
         acusa nada. Na criatura o TR é escolha da aba, e o campo é sempre
         falso. */
      semFonte: trForaDoCaixa && (FAIXA[escolhida] ?? 0) > faixaDasFontes,
      // Escala por Tipo no lugar da metade do nível, ver o cabeçalho da função.
      bonus: bonusFinal,
      // `critico` preserva a marca de Mestre usada na linha. A margem do d20
      // fica disponível para o TR inteiro, inclusive quando um efeito a reduz.
      critico: prof === "mestre",
      // Margem necessária para o sucesso crítico. Parte de 20 e desce com a
      // Melhoria de Resistência e os Treinamentos Completos de Agilidade e
      // Resistência. Piso de 2, igual à margem do ataque.
      margemCritico: Math.max(2, 20 - Math.trunc(bonusDeEfeito("margemCriticoTR", r.value))),
      partesMargemCritico: partesDaMargem(20, partesDeEfeito("margemCriticoTR", r.value),
        Math.max(2, 20 - Math.trunc(bonusDeEfeito("margemCriticoTR", r.value)))),
      /* Os dados extras viajam ao lado do bônus, e não dentro dele: o bônus é o
         que soma sempre, e o dado é uma rolagem a mais. Quem mostra junta os
         dois num texto ("+7 + 2d3") e quem rola soma as duas coisas. */
      dadosExtras: dadosNoTR,
      textoBonus: textoDosDadosTR
        ? `${bonusFinal >= 0 ? "+" : "−"}${Math.abs(bonusFinal)} + ${textoDosDadosTR}`
        : null,
      partes: [
        { label: rotuloAttr(r.atributo), valor: modDe(r.atributo) },
        ...(usaEscalaDeNivel ? [{ label: ESCALA_ROTULO[r.escala] ?? "Escala de Nível", valor: ESCALA_TR[r.escala] ?? 0 }] : []),
        ...parteProficiencia(prof, r.atributo),
        ...partesPorAtributo("bonusTR", r.value, r.atributo),
        ...casoJaNoTeste.map((d) => ({ label: d.nome, valor: d.faixa })),
        ...partesDosDadosTR,
      ],
    };
  });

  // Ataque = mod do atributo + INT(ND/1,5) + Maestria se treinado. Sem faixa de
  // Mestre: a fórmula do autor só testa "treinado", e é a Maestria cheia.
  const atqBruta = creature?.ataquesProf && typeof creature.ataquesProf === "object" ? creature.ataquesProf : {};
  const fineza = !!creature?.ataqueFineza;
  /* ⚠ NO JOGADOR A MARCA POR TIPO NÃO DECIDE. Quem decide é a arma manejada,
     na linha dela (ver `acertoDe` em resolveDano). O Amaldiçoado escapa porque o
     livro escreve "você é sempre treinado" na fórmula dele, e é o `sempreTreinado`
     que já estava no catálogo. */
  const armaDecide = regraDo(ctx.sistema, "proficienciaPorArma") === "player";
  /* DADOS SOMADOS À JOGADA DE ATAQUE (canal `dadosAtaque`), irmão do `dadosTR`:
     a Manobra de Ajuste soma o Dado de Empolgação na rolagem de acerto. O alvo
     do canal é o DADO, então eles valem em toda jogada e a lista sai uma vez. */
  const dadosNoAtaque = FACES_NOMEADAS
    .map((faces) => ({ faces, qtd: Math.trunc(bonusDeEfeito("dadosAtaque", `d${faces}`)) }))
    .filter((g) => g.qtd > 0);
  const textoDosDadosAtaque = dadosNoAtaque.map((g) => `${g.qtd}d${g.faces}`).join(" + ");
  const partesDosDadosAtaque = FACES_NOMEADAS.flatMap((faces) =>
    partesDeEfeito("dadosAtaque", `d${faces}`).map((x) => ({ label: x.label, texto: `${x.valor}d${faces}` })));
  const comDados = (bonus) => (textoDosDadosAtaque
    ? `${bonus >= 0 ? "+" : "−"}${Math.abs(bonus)} + ${textoDosDadosAtaque}`
    : null);

  /* ⚠ O CANAL `ataqueAtributo` (2026-09-28, Restrição Congênita Intelectual:
     *"você pode usar Inteligência em vez de Força ou Destreza para realizar
     ações de ataque"*). Mesmo desenho do `hpAtributo`: o alvo é o atributo que
     PODE entrar, e não soma nada. Vale o maior modificador entre o do ataque e
     os concedidos, porque a regra é "você pode". Só no corpo a corpo e na
     distância: o Amaldiçoado já lê o atributo da técnica. O dano lê o mesmo
     canal no `resolveDano` (autor: "Acerto e dano"). */
  const trocasDeAtaque = atributosDeAtaqueDoMotor(ef, AFTY_ATTRS.map((x) => x.key));
  const comTrocaDeAtaque = (base) => trocasDeAtaque.reduce((m, k) => (modDe(k) > modDe(m) ? k : m), base);
  const rotuloDoAtaque = (attr, base) => {
    if (attr === base) return rotuloAttr(attr);
    // Só a troca sem recorte de arma assina a linha da categoria.
    const fonte = (ef ? detalhesDoCanal(ef, "ataqueAtributo", attr) : []).find((d) => !d.escopoLinha)?.nome;
    return fonte ? `${rotuloAttr(attr)} (${fonte})` : rotuloAttr(attr);
  };

  /* ⚠ A TROCA MANUAL VENCE A FINEZA E O CANAL `ataqueAtributo` (2026-10-02),
     pela mesma razão da perícia: é a única que alguém escolheu. E por isso o
     PADRÃO de um ataque não é o do livro, e sim o que a linha daria sem a troca.
     Com Fineza e Destreza maior, o Corpo a Corpo já é Destreza, e escolher Força
     ali tem de GRAVAR Força: comparado com o livro, a escolha seria tomada por
     volta ao padrão e apagada, e a linha seguiria em Destreza. */
  const ataqueManual = atributosDeAtaqueManuais(creature);
  const ataques = AFTY_ATAQUES.map((a) => {
    const treinado = a.sempreTreinado || (!armaDecide && !!atqBruta[a.id]);
    /* Fineza libera o atributo alternativo do ataque, e aqui ela vem SÓ da
       marcação da ficha ("estou manejando uma arma com Fineza"). Sendo escolha
       livre e sem custo, vale o MAIOR dos dois modificadores.

       ⚠ O CANAL `finezaAtaque` NÃO ENTRA NESTA LINHA desde 2026-09-01. Ele mira
       a FONTE de dano (`basico`, `prop:marcial`), porque quem concede fineza
       concede para armas nomeadas, e não para o tipo de ataque inteiro: o Corpo
       Treinado dava Destreza na Espada Grande enquanto esta linha existia. Quem
       o lê agora é o `acertoDe` do resolveDano, uma linha por arma. */
    const liberado = a.atributoFineza && fineza;
    const semTroca = liberado && modDe(a.atributoFineza) > modDe(a.atributo) ? a.atributoFineza : a.atributo;
    const atributoPadrao = a.id === "amaldicoado"
      ? (ctx.tecnicaAttr || "inteligencia")
      : comTrocaDeAtaque(semTroca);
    const attr = ataqueManual[a.id] ?? atributoPadrao;
    const ajusteAcertoEspecializacoes = ctx.ajustarAcertoEspecializacoes?.(detalhesDoCanal(ef, "bonusAcerto", a.id)) ?? 0;
    const bonus = modDe(attr) + escalaFixa + (treinado ? bt : 0) + bonusDeEfeito("bonusAcerto", a.id) + ajusteAcertoEspecializacoes;
    return {
      ...a,
      atributo: attr,
      atributoPadrao,
      atributoSemFineza: a.id === "amaldicoado" ? atributoPadrao : comTrocaDeAtaque(a.atributo),
      /* O `resolveDano` lê esta marca: com ela, o dano das armas deste tipo usa o
         mesmo atributo (autor, 2026-10-02, "Acerto e Dano") e a Fineza
         concedida por escopo não troca o acerto por cima. */
      atributoManual: !!ataqueManual[a.id],
      treinado,
      bonus,
      ...(ajusteAcertoEspecializacoes ? { ajusteAcertoEspecializacoes } : {}),
      /* Os dados extras viajam ao lado do bônus, igual ao TR: o bônus soma
         sempre e o dado é uma rolagem a mais. */
      dadosExtras: dadosNoAtaque,
      textoBonus: comDados(bonus),
      partes: [
        { label: a.id === "amaldicoado" || ataqueManual[a.id] ? rotuloAttr(attr) : rotuloDoAtaque(attr, semTroca), valor: modDe(attr) },
        ...(usaEscalaDeNivel ? [{ label: ESCALA_ROTULO.fixa, valor: escalaFixa }] : []),
        ...(treinado ? [{ label: "Maestria", valor: bt }] : []),
        ...partesDeEfeito("bonusAcerto", a.id),
        ...(ajusteAcertoEspecializacoes ? [{
          label: "Orçamento de Acerto de Especialização", valor: ajusteAcertoEspecializacoes, ajusteEspecializacoes: true,
        }] : []),
        ...partesDosDadosAtaque,
      ],
    };
  });

  // ---------- Manobras (Agarrar, Derrubar, Desarmar, Empurrar) ----------
  // São testes de perícia, então aproveitam o bônus de perícia já resolvido
  // acima (atributo + escala + treino + efeitos). O que entra por cima é o
  // canal próprio delas.
  const bonusPericiaDe = (id) => pericias.find((p) => p.id === id)?.bonus ?? 0;
  const atletismo = bonusPericiaDe("atletismo");
  const acrobacia = bonusPericiaDe("acrobacia");
  const melhorDasDuas = Math.max(atletismo, acrobacia);
  const nomePericia = (id) => catalogoPericias.find((p) => p.id === id)?.nome ?? id;

  const nomeDaMelhor = () => (acrobacia > atletismo ? nomePericia("acrobacia") : nomePericia("atletismo"));
  /* Cada linha responde pelo próprio id, e as quatro Manobras também por
     `manobra:todas` (2026-09-29). É o alvo da Balanceada e do Marcial, que
     falam em "testes de manobras" e não podiam vazar para Concentração, Fintar,
     Provocar e Teste de Morte, que é o que o efeito sem alvo faz. */
  const escoposManobra = (m) => [m.id, ...(m.resistir ? [ALVO_QUATRO_MANOBRAS] : [])];
  const bonusManobraDe = (canal, m) => (ef ? valorCanalEscopos(ef, canal, escoposManobra(m)) : 0);
  const partesBrutasManobra = (canal, m) =>
    ef ? detalhesDoCanalEscopos(ef, canal, escoposManobra(m), true) : [];
  const partesManobraDe = (canal, m) =>
    partesBrutasManobra(canal, m)
      .map((d) => ({ label: d.nome, valor: d.valor, ...(d.suplantado ? { suplantado: true } : {}) }));
  const enganacao = pericias.find((p) => p.id === "enganacao");
  const trocaFinta = ctx.fintaMelhoradaEcl && enganacao?.atributo === "presenca"
    ? Math.max(0, modDe("destreza") - modDe("presenca")) : 0;
  const manobras = AFTY_MANOBRAS.map((m) => {
    /* A base de cada linha, e o nome dela para o hover. Ver AFTY_MANOBRAS: a
       manobra sai de perícia, a Concentração sai de um Teste de Resistência e o
       Teste de Morte é o d20 puro. */
    const usaMelhor = m.pericia === "melhor";
    const tr = m.tr ? resistencias.find((r) => r.value === m.tr) : null;
    const baseExec = usaMelhor ? melhorDasDuas : m.pericia ? bonusPericiaDe(m.pericia) : (tr?.bonus ?? 0);
    const rotuloExec = usaMelhor ? nomeDaMelhor() : m.pericia ? nomePericia(m.pericia) : (tr?.label ?? null);
    const finta = m.id === "fintar" ? trocaFinta : 0;
    const fontesAcerto = partesBrutasManobra("bonusManobra", m).filter((e) => !e.suplantado);
    const ajuste = fontesAcerto.some((e) => e.origem === "ecl_lut_lutador_de_chao")
      ? ctx.ajustarAcertoEspecializacoes?.(fontesAcerto) ?? 0 : 0;
    return {
      ...m,
      // Executar a manobra, ou fazer o teste.
      executar: baseExec + bonusManobraDe("bonusManobra", m) + finta + ajuste,
      periciaUsada: rotuloExec,
      partesExecutar: [
        ...(rotuloExec ? [{ label: rotuloExec, valor: baseExec }] : []),
        ...(finta ? [{ label: "Finta Melhorada", valor: finta }] : []),
        ...partesManobraDe("bonusManobra", m),
        ...(ajuste ? [{ label: "Orçamento de Acerto de Especialização", valor: ajuste }] : []),
      ],
      /* Resistir a ela: quem resiste sempre escolhe entre as duas. Só as quatro
         Manobras têm o outro lado, e por isso as demais devolvem `null` em vez
         de um número que ninguém rola. */
      resistir: m.resistir ? melhorDasDuas + bonusManobraDe("resistirManobra", m) : null,
      partesResistir: m.resistir ? [
        { label: nomeDaMelhor(), valor: melhorDasDuas },
        ...partesManobraDe("resistirManobra", m),
      ] : null,
      // Só o Empurrar tem distância. "+1,5m para cada 5 pontos" fica na mesa:
      // depende da margem da rolagem.
      distancia: m.empurrao ? EMPURRAO_BASE + bonusDeEfeito("distanciaEmpurrao") : null,
    };
  });

  /* ⚠ O JOGADOR NÃO USA O MAIOR DOS DOIS, ele ESCOLHE um na criação: "você pode
     escolher entre os atributos Inteligência ou Sabedoria [...] Esta escolha não
     pode ser modificada nem revertida". A criatura pega `max(modInt, modSab)`,
     que é o contrário. O orçamento dela também soma 3 fixo e o rank do Grau, e
     o do jogador soma o pacote da Classe inicial. */
  /* ⚠ O TOTAL É A SOMA DAS FONTES, e não uma conta paralela (autor, 2026-08-30:
     "quando eu passar o mouse por cima da Quantidade de Perícias, me mostre a
     Fonte dela"). Número certo com detalhamento errado é bug, e a única forma de
     isso não acontecer é o número sair das parcelas. O assert compara a soma com
     a fórmula original das duas fórmulas. */
  const bonusOutros = Math.max(0, Math.trunc(Number(ctx.bonusVagas) || 0));
  const partesBonus = partesDeEfeito("vagasPericia");
  const somaBonus = partesBonus.reduce((acc, x) => acc + (Number(x.valor) || 0), 0);
  const partesOrcamento = [];
  if (ctx.pacoteInicial !== undefined) {
    /* Jogador: o pacote da Classe inicial mais o MAIOR modificador entre INT e
       SAB, que é a mesma régua da criatura.

       ⚠ ERA ESCOLHA PERMANENTE até 2026-08-31, num campo `periciaAtributo` que
       o jogador nunca conseguiu preencher: nenhuma tela do criador oferecia a
       escolha, então o padrão `"inteligencia"` do schema valia para TODA ficha
       de jogador e a Sabedoria não contava nunca. O autor corrigiu a regra:
       *"a quantidade de perícias é o maior modificador de atributo entre
       Inteligência ou Sabedoria e não só Inteligência"*.

       O campo continua no schema e deixou de ser lido. Se a escolha permanente
       voltar a valer, ela precisa de tela antes de voltar a decidir número. */
    const melhor = modDe("sabedoria") > modDe("inteligencia") ? "sabedoria" : "inteligencia";
    if (ctx.pacoteInicial) {
      partesOrcamento.push({
        label: `${ctx.pacoteInicial.classeNome} (Pacote)`,
        valor: vagasDoPacote(ctx.pacoteInicial),
      });
    }
    /* O piso em zero é do jogador e não da criatura, e fica como estava: o
       autor corrigiu QUAL atributo entra, não o que um modificador negativo
       faz com o orçamento. */
    partesOrcamento.push({
      label: rotuloAttr(melhor),
      valor: Math.max(0, modDe(melhor)),
    });
  } else {
    // Criatura: 3 + o MAIOR entre INT e SAB + o rank do Grau do Feiticeiro.
    const melhor = modDe("sabedoria") > modDe("inteligencia") ? "sabedoria" : "inteligencia";
    partesOrcamento.push({ label: "Base", valor: 3 });
    partesOrcamento.push({ label: rotuloAttr(melhor), valor: modDe(melhor) });
    partesOrcamento.push({ label: "Grau do Feiticeiro", valor: Math.max(0, Math.trunc(ctx.grauRank ?? 1)) });
  }
  /* As parcelas por fonte só entram se fecharem com o número que o `deriveAfty`
     apurou. Um canal com expressão negativa faria as duas contas divergirem, e
     aí vale mais uma linha honesta e sem nome do que um detalhamento errado. */
  if (bonusOutros > 0) {
    if (somaBonus === bonusOutros) partesOrcamento.push(...partesBonus);
    else partesOrcamento.push({ label: "Outros", valor: bonusOutros });
  }
  /* O TR CONCEDIDO SOBE O TOTAL (Addon `trNoLimiteDePericias`, autor,
     2026-10-25). Treinado vale 1 e Mestre vale 2, como numa perícia, e a mesma
     quantia entra nos gastos logo abaixo: o que sobra para escolher não muda
     por causa do que a Classe, um Talento ou um Treino já deram, e o contador
     só deixa à vista quanto do TR veio de fora. */
  const concedidoTR = trNoLimite
    ? resistencias.reduce((s, r) => s + custoProficiencia(NOME_FAIXA[faixasDoTR[r.value]?.concedida] ?? null), 0)
    : 0;
  if (concedidoTR > 0) partesOrcamento.push({ label: "Testes de Resistência Concedidos", valor: concedidoTR });
  const total = partesOrcamento.reduce((acc, x) => acc + (Number(x.valor) || 0), 0);
  // Perícias E Testes de Resistência dividem as mesmas vagas (autor,
  // 2026-07-27). Jogadas de Ataque ficam fora: elas não têm faixa de Mestre e
  // o treino delas é com a arma que a criatura maneja.
  //
  /* ⚠ NO JOGADOR O TR NÃO GASTA NADA, e o livro escreve isso em caixa alta:
     "TESTES DE RESISTÊNCIA NÃO PODEM SER ESCOLHIDOS DE FORMA LIVRE, SENDO
     RECEBIDO POR ESPECIALIZAÇÃO, TALENTOS E OUTRAS FONTES. [...] E não contam
     para o Limite de Pericias."

     O gasto continua CALCULADO no jogador, e só não entra na soma. Quem acusa a
     marcação à mão na tela é o `semFonte` de cada TR (2026-09-24). O
     `trForaDoCaixa` mora lá em cima, junto das resistências.

     ⚠ O Addon `trNoLimiteDePericias` é a exceção escolhida pela mesa: com ele
     o TR entra na soma como na criatura, e a marcação à mão deixa de ser
     acusada porque passa a ser uma escolha paga. */
  const gastoPericias = pericias.reduce(
    (s, p) => s + custoLiquido("proficienciaPericia", p.id, p.profEscolhida), 0,
  );
  const gastoResistencias = resistencias.reduce(
    (s, r) => s + custoLiquido("proficienciaTR", r.value, r.profEscolhida, trNoLimite ? (faixasDoTR[r.value]?.pacote ?? 0) : 0), 0,
  );
  const gastos = gastoPericias + (trForaDoCaixa ? 0 : gastoResistencias + concedidoTR);

  // A troca afeta somente Atenção. As linhas e os orçamentos originais ficam
  // intactos, e os efeitos já avaliados não voltam a ler o próprio resultado.
  const trocaAtencao = !ctx.semTrocaAtencao && (ef?.detalhes ?? [])
    .find((e) => e.canal === "periciaAtencao" && e.valor > 0 && !e.suplantado
      && e.alvo !== "percepcao" && pericias.some((p) => p.id === e.alvo));
  let periciaDaAtencao = pericias.find((p) => p.id === "percepcao");
  if (trocaAtencao) {
    const destino = trocaAtencao.alvo;
    const canais = new Set(["bonusPericia", "proficienciaPericia", "periciaFixa", "dadosPericia"]);
    const alvoNovo = (canal, alvo) => canais.has(canal) && typeof alvo === "string"
      && (alvo === "percepcao" || alvo.startsWith("percepcao:"))
      ? destino + alvo.slice("percepcao".length) : alvo;
    const porAlvo = {};
    for (const [canal, alvos] of Object.entries(ef.porAlvo ?? {})) {
      porAlvo[canal] = {};
      for (const [alvo, valor] of Object.entries(alvos)) {
        const novo = alvoNovo(canal, alvo);
        // Valor fixo é oferta, não soma. O resolvedor usa os detalhes abaixo.
        porAlvo[canal][novo] = canal === "proficienciaPericia"
          ? Math.max(porAlvo[canal][novo] ?? 0, valor)
          : (porAlvo[canal][novo] ?? 0) + valor;
      }
    }
    const efeitos = {
      ...ef, porAlvo,
      detalhes: (ef.detalhes ?? []).map((e) => ({ ...e, alvo: alvoNovo(e.canal, e.alvo) })),
    };
    periciaDaAtencao = resolveTestes(creature, { ...ctx, efeitos, semTrocaAtencao: true })
      .pericias.find((p) => p.id === destino);
  }

  return {
    pericias,
    resistencias,
    ataques,
    manobras,
    orcamento: {
      total, gastos, pericias: gastoPericias, resistencias: gastoResistencias,
      restante: total - gastos, excedeu: gastos > total,
      // Só com o Addon: quanto do TR veio de fora (já dentro do total e dos gastos).
      ...(trNoLimite ? { resistenciasConcedidas: concedidoTR } : {}),
      // Uma linha por fonte, para o hover do contador.
      partes: partesOrcamento,
      // A tela precisa saber se deve mostrar o TR dentro do medidor.
      trNoOrcamento: !trForaDoCaixa,
    },
    /* O TR da Classe inicial e o Teste de Resistência Mestre, para a aba de
       Perícias do jogador desenhar as duas escolhas. `null` na criatura. */
    trDaClasse: ctx.trDaClasse ?? null,
    // Atenção = 10 + o bônus de Percepção (Percepção passiva).
    atencao: 10 + (periciaDaAtencao?.bonus ?? 0),
    ...(trocaAtencao ? {
      atencaoPericia: periciaDaAtencao.id,
      atencaoPartes: periciaDaAtencao.partes.filter((p) => typeof p.valor === "number"),
    } : {}),
  };
}

/** Validador de conteúdo (mesmo papel de validarCatalogoAptidoes). */
export function validarCatalogoPericias() {
  const erros = [];
  const ids = new Set();
  const nomes = new Set();
  const attrKeys = new Set(AFTY_ATTRS.map((a) => a.key));
  for (const p of [...AFTY_PERICIAS, PERICIA_GUERRA]) {
    if (ids.has(p.id)) erros.push(`id duplicado: ${p.id}`);
    ids.add(p.id);
    if (nomes.has(p.nome)) erros.push(`nome duplicado: ${p.nome}`);
    nomes.add(p.nome);
    if (!p.nome) erros.push(`${p.id}: sem nome`);
    if (!attrKeys.has(p.atributo)) erros.push(`${p.id}: atributo inválido "${p.atributo}"`);
  }
  return erros;
}
