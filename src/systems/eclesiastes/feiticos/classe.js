/**
 * ============================================================
 * A CAMADA DE CLASSE NOS FEITIÇOS DE ECLESIASTES (P4 do Conjurador, 2026-11-29)
 * ============================================================
 * Os poderes do Conjurador do Eclesiastes (e qualquer Addon) mexem no Feitiço por
 * pontos por NOVE canais do Motor, todos só da edição (`CANAIS_SO_ECLESIASTES`):
 *
 *   distribuicaoFeitico    pontos de distribuição a mais, com `destino`
 *   custoPEFeiticoEcl      desconto no PE (piso 1, custo adicional zero fica zero)
 *   danoFixoFeiticoEcl     Dano Fixo do impacto inicial
 *   dadosFeiticoEcl        dados de dano a mais, antes da divisão
 *   danoPorDadoFeiticoEcl  dano a mais por dado rolado, também nos pulsos
 *   penetracaoFeiticoEcl   RD redutível ignorada no impacto
 *   cdFeiticoEcl           CD daquele Feitiço
 *   explosaoFeiticoEcl     maior que 0, cada dado no máximo rola mais um (P6)
 *   explosaoFixoFeiticoEcl Dano Fixo por dado gerado pela explosão (P6)
 *
 * AS VARIÁVEIS DE MESA (P6) respondem às automações de dano e só valem com sessão:
 * `feitico_ciclagem`, `feitico_ofensiva`, `feitico_pv_atual`, `feitico_pv_max` e
 * `feitico_pv_original`. Ver `situacaoDoFeiticoEcl`.
 *
 * ⚠ A LINHA É AVALIADA POR FEITIÇO, e não no agregado. A conta de um depende do
 * Feitiço (`feitico_nd`, `feitico_tecnica_maxima`), e um "não acumula" vale dentro
 * de cada Feitiço. O derive entrega as linhas cruas do Motor e um `avaliar`
 * (o `evalNumber` com o contexto da ficha), e este módulo decide quem vale.
 *
 * O ALVO É A MARCA. Sem alvo, vale em todo Feitiço próprio. Com alvo, o Feitiço precisa
 * ter TODAS as marcas escritas, juntas por "+" ("dano+elemento"). Marcas de escopo:
 *   liberacao   só na Liberação Máxima (no orçamento e no custo, só na camada dela)
 *   manutencao  só no custo de manutenção do Sustentado
 *   preparacao  só no custo da primeira conjuração preparada (Preparação de Técnicas)
 * `escolhido` é o Feitiço apontado na escolha da própria habilidade, e
 * `escolhido:<id>` o da escolha de outra (a Dominância aponta o do Especialista).
 *
 * "NÃO ACUMULA" é o `grupoNaoAcumula` do efeito: no mesmo grupo vale a maior. O grupo
 * especial `NAO_ACUMULA_COM_OUTROS` disputa sozinho contra a soma de todo o resto
 * ("não acumula com outro desconto de custo-base"). O resto SOMA (decisão 6 do plano).
 *
 * ⚠ FOLHA, ZERO IMPORTS. O criador e a aba dos Feitiços importam daqui.
 * ============================================================
 */

export const CANAIS_FEITICO_ECL = Object.freeze([
  "distribuicaoFeitico", "custoPEFeiticoEcl", "danoFixoFeiticoEcl", "dadosFeiticoEcl",
  "danoPorDadoFeiticoEcl", "penetracaoFeiticoEcl", "cdFeiticoEcl",
  "explosaoFeiticoEcl", "explosaoFixoFeiticoEcl",
]);
const CANAIS = new Set(CANAIS_FEITICO_ECL);
export const ehCanalFeiticoEcl = (canal) => CANAIS.has(canal);

/** As marcas que o alvo de um canal do Feitiço aceita, na ordem do seletor do editor. */
export const MARCAS_FEITICO_ECL = Object.freeze([
  { value: "ativo", label: "Feitiço Ativo" },
  { value: "passivo", label: "Feitiço Passivo" },
  { value: "dano", label: "Feitiço de Dano" },
  { value: "psiquico", label: "Psíquico" },
  { value: "corporal", label: "Corporal" },
  { value: "protecao", label: "Proteção" },
  { value: "elemento", label: "Elemento da Afinidade" },
  { value: "alvoUnico", label: "Alvo Único" },
  { value: "tecnicaMaxima", label: "Técnica Máxima" },
  { value: "liberacao", label: "Liberação Máxima" },
  { value: "ritual", label: "Ritual" },
  { value: "escolhido", label: "Feitiço Escolhido" },
  { value: "manutencao", label: "Manutenção" },
  { value: "preparacao", label: "Primeira Conjuração Preparada" },
]);

/** Para onde vão os pontos do `distribuicaoFeitico`. Sem `destino`, vale o geral. */
export const DESTINOS_DISTRIBUICAO_ECL = Object.freeze([
  { value: "geral", label: "Qualquer Compra" },
  { value: "danoDados", label: "Dados de Dano" },
  { value: "debuff", label: "Debuffs e Condições" },
  { value: "protecaoAliado", label: "Defesa, RD ou TR de Outras Criaturas" },
]);
const DESTINOS = new Set(DESTINOS_DISTRIBUICAO_ECL.map((d) => d.value));

export const NAO_ACUMULA_COM_OUTROS = "comOutros";
const ESCOPOS = new Set(["liberacao", "manutencao", "preparacao"]);

/* Os Efeitos Auxiliares de proteção a outras criaturas (destino `protecaoAliado`). */
const AUX_PROTECAO = new Set(["defesa", "rdGeral", "rdGrupo", "rdTipo", "tr"]);

/** Uma compra de Efeito Auxiliar ou de Condição aceita os pontos deste destino? */
export function destinoAceita(destino, { tipo, efeito = null, sentido = null, alvo = null }) {
  if (destino === "danoDados") return tipo === "danoDados";
  if (destino === "debuff") return tipo === "condicao" || (tipo === "aux" && sentido === "debuff");
  if (destino === "protecaoAliado") return tipo === "aux" && sentido === "bonus" && alvo !== "proprio" && AUX_PROTECAO.has(efeito);
  return false;
}

/**
 * As marcas de um Feitiço normalizado. `elemento` é o tipo de dano da Afinidade
 * Elemental, e `emLiberacao` liga a marca da Liberação Máxima.
 */
export function marcasDoFeiticoEcl(f, { elemento = null, emLiberacao = false } = {}) {
  const m = new Set();
  const passivo = f.natureza === "passivo";
  m.add(passivo ? "passivo" : "ativo");
  if (f.marcas?.psiquico) m.add("psiquico");
  if (f.marcas?.corporal) m.add("corporal");
  if (f.marcas?.protecao) m.add("protecao");
  if (passivo) return m;
  const ritual = f.tipo === "destrutivo" || f.tipo === "cataclismico";
  const dano = f.acao !== "reacao" && (f.dano.dados > 0 || ritual);
  if (dano) m.add("dano");
  // "Exclusivamente dano do elemento escolhido": o tipo comprado é o da Afinidade.
  if (dano && elemento && f.dano.tipo === elemento) m.add("elemento");
  // "Alvo único (sem Área nem Múltiplos Alvos)". O Destrutivo e o Cataclísmico são sempre em área.
  if (dano && !ritual && !f.area.ativa && !f.multiplos.ativo) m.add("alvoUnico");
  if (f.tecnicaMaxima) m.add("tecnicaMaxima");
  if (ritual) m.add("ritual");
  if (emLiberacao) m.add("liberacao");
  return m;
}

const tokensDe = (alvo) => String(alvo ?? "").split("+").map((t) => t.trim()).filter(Boolean);

/** As marcas de escopo que a linha escreve (liberacao, manutencao, preparacao). */
export const escoposDaLinha = (linha) => tokensDe(linha?.alvo).filter((t) => ESCOPOS.has(t));

/**
 * A linha casa com este Feitiço? `marcas` é o conjunto já com o escopo pedido, e
 * `escolhas` o mapa `{ [habId]: [feiticoId] }` das escolhas aninhadas.
 */
function casa(linha, f, marcas, escolhas) {
  for (const t of tokensDe(linha.alvo)) {
    if (t === "escolhido" || t.startsWith("escolhido:")) {
      const dona = t === "escolhido" ? linha.origem : t.slice("escolhido:".length);
      if (!(escolhas?.[dona] ?? []).includes(f.id)) return false;
      continue;
    }
    if (!marcas.has(t)) return false;
  }
  return true;
}

/**
 * As linhas de um canal que valem para o Feitiço, já com o valor. `classe` é o que o
 * derive entrega: `{ linhas, avaliar, escolhas, elemento }`. `escopo` pede as linhas de
 * um escopo só ("liberacao", "manutencao" ou "preparacao"), ou as de fora dele (null).
 * `comEscopoTambem` deixa passar as de fora junto (a primeira conjuração preparada
 * disputa com os descontos de sempre).
 */
export function linhasDoCanalEcl(classe, canal, f, marcas, { escopo = null, comEscopoTambem = false, vars = {} } = {}) {
  if (!classe?.linhas?.length) return [];
  const comEscopo = escopo ? new Set([...marcas, escopo]) : marcas;
  const out = [];
  for (const linha of classe.linhas) {
    if (linha?.canal !== canal) continue;
    const escoposL = escoposDaLinha(linha);
    if (escopo) {
      if (!escoposL.includes(escopo) && !(comEscopoTambem && escoposL.length === 0)) continue;
    } else if (escoposL.some((e) => e !== "liberacao" || !marcas.has("liberacao"))) {
      continue;
    }
    if (!casa(linha, f, comEscopo, classe.escolhas)) continue;
    const valor = Math.trunc(Number(classe.avaliar ? classe.avaliar(linha, vars) : 0) || 0);
    if (!valor) continue;
    out.push({
      valor,
      nome: linha.nome || linha.origem || "Efeito",
      origem: linha.origem ?? null,
      grupo: linha.grupoNaoAcumula || null,
      destino: DESTINOS.has(linha.destino) ? linha.destino : "geral",
    });
  }
  return out;
}

/**
 * Soma as linhas respeitando o "não acumula" de cada uma. Devolve `{ total, partes }`,
 * com os perdedores em `partes` marcados `suplantado` (o hover os mostra riscados).
 */
export function somarLinhasEcl(linhas) {
  const normais = [];
  const grupos = new Map();
  const sozinhas = [];
  for (const l of linhas) {
    if (l.grupo === NAO_ACUMULA_COM_OUTROS) sozinhas.push(l);
    else if (l.grupo) {
      if (!grupos.has(l.grupo)) grupos.set(l.grupo, []);
      grupos.get(l.grupo).push(l);
    } else normais.push(l);
  }
  const vencem = [...normais];
  const perdem = [];
  for (const itens of grupos.values()) {
    const melhor = itens.reduce((a, b) => (Math.abs(b.valor) > Math.abs(a.valor) ? b : a));
    vencem.push(melhor);
    perdem.push(...itens.filter((x) => x !== melhor));
  }
  let total = vencem.reduce((s, l) => s + l.valor, 0);
  const sozinha = sozinhas.length ? sozinhas.reduce((a, b) => (b.valor > a.valor ? b : a)) : null;
  let finais = vencem;
  if (sozinha && sozinha.valor > total) {
    perdem.push(...vencem, ...sozinhas.filter((x) => x !== sozinha));
    finais = [sozinha];
    total = sozinha.valor;
  } else if (sozinha) {
    perdem.push(...sozinhas);
  }
  return {
    total,
    partes: [
      ...finais.map((l) => ({ label: l.nome, valor: l.valor })),
      ...perdem.map((l) => ({ label: l.nome, valor: l.valor, suplantado: true })),
    ],
  };
}

/** As variáveis de linha que o `avaliar` recebe por Feitiço. */
export function varsDoFeiticoEcl(f, { emLiberacao = false } = {}) {
  return {
    feitico_nd: f.natureza === "passivo" ? 0 : f.nd,
    feitico_tecnica_maxima: f.natureza !== "passivo" && f.tecnicaMaxima ? 1 : 0,
    feitico_liberacao: emLiberacao ? 1 : 0,
  };
}
export const VARS_FEITICO_ECL = Object.freeze([
  "feitico_nd", "feitico_tecnica_maxima", "feitico_liberacao",
  "feitico_ciclagem", "feitico_ofensiva", "feitico_pv_atual", "feitico_pv_max", "feitico_pv_original",
]);

/* ============================================================
   AS AUTOMAÇÕES DE DANO DA MESA (P6 do Conjurador, 2026-11-29)
   ============================================================
   `mesa` é o que o derive entrega quando a ficha tem sessão: `{ rodada, pvAtual, pvMax,
   pvOriginal, ultimoFeiticoDanoId, ciclagemRodada, ofensivaRodada, conjuracao,
   ciclagemNosPulsos }`. A `parte` é "impacto", "liberacao" ou "pulso".

   UMA CONJURAÇÃO pode ser várias rolagens: o Feitiço dividido rola uma parte por clique.
   Enquanto a conjuração em curso (mesmo Feitiço, mesma parte, mesma rodada, partes por rolar)
   não fecha, ela guarda o que valia quando começou: a Ciclagem e a Ofensiva não somem na
   segunda parte. */

/** Em quantas rolagens o impacto se divide (a Liberação Máxima rola uma vez). */
export const partesDoFeiticoEcl = (f) => (f.natureza !== "passivo" && f.multiplos?.ativo
  ? Math.max(1, (f.multiplos.alvos || 0) + (f.multiplos.disparos || 0) + (f.multiplos.areas || 0)) : 1);

export const conjuracaoEmCursoEcl = (conjuracao, { feiticoId, parte, rodada }) => !!conjuracao
  && conjuracao.feiticoId === feiticoId && conjuracao.parte === parte && conjuracao.rodada === rodada
  && conjuracao.feitas < conjuracao.partes;

const SEM_MESA = Object.freeze({
  feitico_ciclagem: 0, feitico_ofensiva: 0, feitico_pv_atual: 1, feitico_pv_max: 0, feitico_pv_original: 0,
});

/** As variáveis de mesa de um Feitiço. Sem mesa (criador e Inscrição) nada liga. */
export function situacaoDoFeiticoEcl(f, mesa, { parte = "impacto" } = {}) {
  if (!mesa) return SEM_MESA;
  const comPv = mesa.pvAtual != null;
  const pv = {
    feitico_pv_atual: comPv ? mesa.pvAtual : SEM_MESA.feitico_pv_atual,
    feitico_pv_max: comPv ? mesa.pvMax ?? 0 : 0,
    feitico_pv_original: comPv ? mesa.pvOriginal ?? 0 : 0,
  };
  // O pulso do Dano Contínuo segue os dados da conjuração que o criou, e nunca ignora RD.
  if (parte === "pulso") return { ...pv, feitico_ciclagem: mesa.ciclagemNosPulsos?.includes(f.id) ? 1 : 0, feitico_ofensiva: 0 };
  const emCurso = conjuracaoEmCursoEcl(mesa.conjuracao, { feiticoId: f.id, parte, rodada: mesa.rodada });
  const ultimo = mesa.ultimoFeiticoDanoId;
  // "Exige uma conjuração anterior efetivamente resolvida", e a variação é o mesmo Feitiço.
  const ciclagem = emCurso ? mesa.conjuracao.ciclagem : !!ultimo && ultimo !== f.id && mesa.ciclagemRodada !== mesa.rodada;
  const ofensiva = emCurso ? mesa.conjuracao.ofensiva : mesa.ofensivaRodada != null && mesa.ofensivaRodada === mesa.rodada;
  return { ...pv, feitico_ciclagem: ciclagem ? 1 : 0, feitico_ofensiva: ofensiva ? 1 : 0 };
}

/**
 * O que o estado `conjuradorEcl` guarda depois de rolar o impacto (ou a Liberação) de um
 * Feitiço de dano. `registro` é o `feiticoEcl` da rolagem. Devolve só os campos que mudam.
 * O pulso não conjura nada.
 */
export function camposDaConjuracaoEcl(estado, registro, rodada) {
  if (!registro?.feiticoId || registro.parte === "pulso") return null;
  const { feiticoId, parte } = registro;
  const atual = estado?.conjuracaoDano;
  if (conjuracaoEmCursoEcl(atual, { feiticoId, parte, rodada })) {
    return { conjuracaoDano: { ...atual, feitas: atual.feitas + 1 } };
  }
  const ciclagem = !!registro.ciclagem;
  const pulsos = (estado?.ciclagemNosPulsos ?? []).filter((id) => id !== feiticoId);
  return {
    conjuracaoDano: { feiticoId, parte, rodada, partes: Math.max(1, registro.partes || 1), feitas: 1, ciclagem, ofensiva: !!registro.ofensiva },
    ...(ciclagem ? { ciclagemRodada: rodada } : {}),
    // A Ofensiva Irrestrita vale para uma conjuração.
    ofensivaRodada: null,
    ciclagemNosPulsos: ciclagem ? [...pulsos, feiticoId] : pulsos,
  };
}

/**
 * A escolha aninhada que aponta Feitiços da ficha (Especialista em Feitiço, Manifestação
 * Permanente, Conjuração Perfeita, Manipulação Perfeita). A habilidade declara
 * `escolhaFeiticoEcl: { label, natureza, quantidade }` e as opções saem do
 * `creature.feiticosEcl`, com o id do próprio Feitiço. `quantidade` é um número ou
 * "bt_conjurador".
 */
export function escolhaDeFeiticosEcl(hab, feiticos, { btConjurador = 2 } = {}) {
  const spec = hab?.escolhaFeiticoEcl;
  if (!spec) return null;
  const n = spec.quantidade === "bt_conjurador" ? Math.max(1, Math.trunc(Number(btConjurador) || 1)) : Math.max(1, Math.trunc(Number(spec.quantidade) || 1));
  const lista = (Array.isArray(feiticos) ? feiticos : [])
    .filter((f) => f && typeof f.id === "string" && (!spec.natureza || (f.natureza ?? "ativo") === spec.natureza));
  return {
    id: `${hab.id}_feiticos`,
    label: spec.label ?? "Feitiço",
    niveis: Array.from({ length: n }, () => 1),
    opcoes: lista.map((f) => ({ id: f.id, nome: String(f.nome ?? "").trim() || "Feitiço Sem Nome" })),
  };
}
