import {
  calcularFeitico, defaultAcaoMult, resolverAcaoAux, VETOS_TECNICA_MARCIAL,
} from "./afty-feiticos";

/**
 * ============================================================
 * TÉCNICAS DE COMBATE: SÃO DUAS HABILIDADES, NÃO UMA
 * ============================================================
 * ⚠ CORRIGIDO EM 2026-09-02, e a falha era total: a habilidade do CONTROLADOR
 * existia no catálogo desde sempre e NÃO FAZIA NADA. O resolvedor conhecia só o
 * id do Conjurador, então pegar `ctr_tecnicas_de_combate` num Controlador dava
 * exatamente o mesmo resultado de não pegar nada (medido: `ativa: false`,
 * `armas: []`). O seletor de armas nem aparecia na tela, porque o `extra` do
 * card comparava com o id do Conjurador. E junto morria a `ctr_combate_em_alcateia`
 * (6°), que exige esta como pré-requisito: um galho inteiro inalcançável.
 *
 * ⚠ E O ATRIBUTO NÃO É O MESMO. O texto de cada uma manda um par diferente:
 *
 *   Conjurador  "utilizar Inteligência ou Sabedoria nas jogadas de ataque e dano"
 *   Controlador "utilizar Presença ou Sabedoria nas jogadas de ataque e dano"
 *   Suporte     "utilizar Presença ou Sabedoria nas jogadas de ataque e dano"
 *
 * Quem tem as duas (multiclasse) soma os pares, e é por isso que a lista sai
 * calculada em vez de constante: cravar três atributos daria Inteligência a um
 * Controlador puro, e cravar dois daria Presença a um Conjurador puro.
 *
 * ⚠ O SUPORTE ENTROU EM 2026-09-29, e pelo mesmo buraco do Controlador: a
 * `sup_tecnicas_de_combate` estava no catálogo, no nível certo e com o texto
 * certo, e não ligava em nada. Registrar o id aqui é tudo que ela precisava,
 * porque o resolvedor, o seletor de armas e a troca de atributo por arma já
 * eram genéricos.
 *
 * ⚠ E ENTROU COM O PAR ERRADO (corrigido em 2026-10-02). Foi registrada com
 * Inteligência ou Sabedoria, que é o texto do Conjurador, e o livro dá ao
 * Suporte Presença ou Sabedoria (Livro de Regras, p. 105, o mesmo texto do
 * catálogo). O sintoma, relatado pelo autor: a Inteligência gravada pela do
 * Conjurador continuava valendo depois de trocar para a do Suporte, porque
 * cabia no par errado e não caía no primeiro do texto.
 */
export const TECNICAS_COMBATE_ID = "cnj_tecnicas_de_combate";
export const TECNICAS_COMBATE_ID_CTR = "ctr_tecnicas_de_combate";
export const TECNICAS_COMBATE_ID_SUP = "sup_tecnicas_de_combate";
/* As Técnicas de Combate do Conjurador do Eclesiastes (CJ085, 2026-11-29, autor: "Ligo agora"): as
   mesmas duas armas, com o atributo-chave da TÉCNICA no lugar do par do livro. */
export const TECNICAS_COMBATE_ID_ECL = "ecl_cnj_cj085";
export const TECNICAS_COMBATE_IDS = [
  TECNICAS_COMBATE_ID, TECNICAS_COMBATE_ID_CTR, TECNICAS_COMBATE_ID_SUP, TECNICAS_COMBATE_ID_ECL,
];

/* O par de atributos que CADA habilidade libera, na ordem do texto. */
const TECNICAS_ATRIBUTOS = {
  [TECNICAS_COMBATE_ID]: ["inteligencia", "sabedoria"],
  [TECNICAS_COMBATE_ID_CTR]: ["presenca", "sabedoria"],
  [TECNICAS_COMBATE_ID_SUP]: ["presenca", "sabedoria"],
  // O do Eclesiastes não tem par fixo: é o atributo da Técnica da ficha (`tecnicaAttr` abaixo).
  [TECNICAS_COMBATE_ID_ECL]: [],
};

/* Os atributos que um conjunto de Técnicas de Combate libera, somados sem
   repetir. Ordem estável: a do texto de cada habilidade, na ordem em que elas
   aparecem em TECNICAS_COMBATE_IDS. O card de uma habilidade que não foi
   escolhida pede só o par dela por aqui, para a tela não montar a lista de novo. */
export function atributosDasTecnicas(ids = [], tecnicaAttr = "inteligencia") {
  const permitidos = [];
  for (const id of TECNICAS_COMBATE_IDS) {
    if (!lista(ids).includes(id)) continue;
    for (const attr of id === TECNICAS_COMBATE_ID_ECL ? [tecnicaAttr] : TECNICAS_ATRIBUTOS[id]) {
      if (!permitidos.includes(attr)) permitidos.push(attr);
    }
  }
  return permitidos;
}
export const COMBATE_AMALDICOADO_ID = "cnj_combate_amaldicoado";
/* O Combate Amaldiçoado do Eclesiastes (CJ086): o mesmo +1 Nível de Dano por 2 PE, e Dano Fixo de METADE
   do BT nas armas escolhidas, no lugar do BT inteiro do livro. */
export const COMBATE_AMALDICOADO_ID_ECL = "ecl_cnj_cj086";
const COMBATE_AMALDICOADO_IDS = [COMBATE_AMALDICOADO_ID, COMBATE_AMALDICOADO_ID_ECL];
export const IMBUIR_TECNICA_ID = "cnj_imbuir_com_tecnica";
export const ESGRIMISTA_JUJUTSU_ID = "cnj_esgrimista_jujutsu";
/* ⚠ SUSTENTAR NÃO É SÓ DO CONJURADOR. O Suporte tem as duas com o MESMO texto,
   palavra por palavra (livro, Conjurador nas linhas 2846 e 2891, Suporte nas
   3561 e 3615), e até 2026-09-29 só os ids do Conjurador eram consultados: um
   Suporte de nível 8 ficava com uma vaga em vez de duas, e no 16 com uma em vez
   de três, sem aviso nenhum na tela. As duas habilidades existiam no catálogo e
   não ligavam em coisa alguma.

   A lista é por DEGRAU, e não por especialização, e é isso que impede o
   acúmulo indevido: quem tem as duas versões numa multiclasse continua no teto
   do degrau (3), porque a conta escolhe o degrau e não soma as fontes. */
export const SUSTENTACAO_AVANCADA_IDS = ["cnj_sustentacao_avancada", "sup_sustentacao_avancada"];
export const SUSTENTACAO_MESTRE_IDS = ["cnj_sustentacao_mestre", "sup_sustentacao_mestre"];

const ESTADO_COMBATE = "combateAmaldicoado";
const ESTADO_ESGRIMISTA = "esgrimistaJujutsu";
const ESTADO_IMBUIR = "imbuirTecnica";

const lista = (v) => (Array.isArray(v) ? v : []);
const tem = (habilidades, id) => lista(habilidades).includes(id);
/* Qualquer uma da lista serve: o mesmo degrau chega por mais de uma
   especialização, e ter as duas não sobe o teto. */
const temAlguma = (habilidades, ids) => ids.some((id) => tem(habilidades, id));

export function resolveTecnicasCombate(creature, armasCatalogo = [], habilidades = []) {
  const fontes = TECNICAS_COMBATE_IDS.filter((id) => tem(habilidades, id));
  const ativa = fontes.length > 0;
  const validas = new Set(lista(armasCatalogo).map((a) => a?.id).filter(Boolean));
  const brutas = lista(creature?.tecnicasCombate?.armas);
  const armas = [];
  for (const id of brutas) {
    if (!validas.has(id) || armas.includes(id)) continue;
    armas.push(id);
    if (armas.length === 2) break;
  }
  const permitidos = atributosDasTecnicas(fontes, creature?.core?.tecnicaAttr || "inteligencia");
  const escolhido = creature?.tecnicasCombate?.atributo;
  return {
    ativa,
    fontes,
    armas: ativa ? armas : [],
    /* ⚠ A LISTA SAI DAQUI, e a tela NÃO a monta de novo. Ela depende de quais
       habilidades a ficha tem, e um segundo lugar montando o mesmo par
       divergiria na primeira errata, que é a lição do `fontes.jsx`. */
    atributosOk: permitidos,
    /* Guardado fora da lista permitida cai no primeiro do texto: é o caso de
       quem tinha a do Conjurador com Inteligência e trocou para a do Suporte ou
       a do Controlador. */
    atributo: permitidos.includes(escolhido) ? escolhido : (permitidos[0] ?? "inteligencia"),
    max: 2,
  };
}

export function feiticoPodeSerImbuido(feitico) {
  if (feitico?.tipo !== "dano") return false;
  // A Técnica Marcial não se imbui na arma: ela já é o golpe (Livro, p. 250).
  if (feitico?.marcial === true) return false;
  if (feitico?.alvo === "area") return false;
  if (!["nenhum", "vampirico"].includes(feitico?.subtipo ?? "nenhum")) return false;
  return ["bonus", "comum"].includes(feitico?.acao ?? "comum");
}

function acaoPadraoAuxiliar(feitico) {
  if (feitico?.tipo !== "auxiliar") return null;
  if (feitico.multiplosAtivo) {
    return defaultAcaoMult(feitico.efeitosMult, feitico.duracaoMult || "imediata");
  }
  return resolverAcaoAux(
    feitico.efeitoAux || "defesa",
    feitico.duracaoAux || "imediata",
    "padrao",
  );
}

const auxiliarBonus = (f) => f?.tipo === "auxiliar" && acaoPadraoAuxiliar(f) === "bonus";
const auxiliarSustentado = (f) => f?.tipo === "auxiliar"
  && (f.multiplosAtivo ? f.duracaoMult : f.duracaoAux) === "sustentada";

/* A Transformação concede "efeitos auxiliares", e por isso liga pelos mesmos
   caminhos do Auxiliar. A duração que ela não reconhece cai em Sustentada, que é
   o padrão do `calcularFeiticoTransformacao`, e a leitura aqui segue a mesma. */
const ehTransformacao = (f) => f?.tipo === "especial" && f?.especialSubtipo === "transformacao";
const transformacaoSustentada = (f) => ehTransformacao(f) && !["duradoura", "cena"].includes(f.transfDuracao);

/* ============================================================
   O INTERRUPTOR POR FEITIÇO (2026-09-10)
   ============================================================
   Autor, com o retorno dos jogadores: o Feitiço Auxiliar "não está aparecendo"
   na aba Buffs, e a Transformação "nunca apareceu". Não era regressão: desde o
   commit que criou a ativação (18/08) só dois caminhos existiam, a Sustentação
   (só o Sustentado) e o Esgrimista Jujutsu (só o de ação bônus). O Imediato e o
   Duradouro, que são os buffs comuns, e a Transformação não tinham onde ligar.

   Decisão do autor: "Interruptor por Feitiço". Cada Auxiliar Imediato ou
   Duradouro, e cada Transformação Duradoura ou de Cena, vira um estado de
   liga e desliga. O Sustentado continua preso às vagas de Sustentação.

   ⚠ O DONO põe estes estados numa sub-aba própria da aba Buffs. Sem dono eles
   caem no balde, e quem tem estado de habilidade abre a aba em outra sub-aba e
   não os vê, que era a outra metade do "não está aparecendo".

   ⚠ A SUB-ABA É "TÉCNICA" desde 2026-09-17, e era "Feitiços". O autor definiu a
   divisão da aba por PAPEL e não por catálogo: *"Técnica, se refere a
   transformações, habilidades auxiliares coisas que se ativa"*. O Auxiliar
   ligado e a Transformação são exatamente isso, e ficavam numa sub-aba ao lado
   do Estilo e do Domínio, que fazem a mesma coisa. O id acompanha o rótulo
   porque ele não é gravado em ficha nenhuma. */
const DONO_FEITICOS = { id: "tecnica", label: "Técnica" };
const ESTADO_LIGADO = "feiticoLigado_";
export const estadoLigadoDoFeitico = (id) => `${ESTADO_LIGADO}${id}`;

/* ⚠ OS ESPAÇOS DE ATRIBUTO E TR DA TRANSFORMAÇÃO FICAM FORA DO NÚMERO. O
   Auxiliar escolhe o alvo (`alvoAuxAtributo`, `alvoAuxTR`), e o editor da
   Transformação escolhe só o EFEITO de cada espaço. O tradutor cairia sozinho em
   Força e Reflexos, e isso seria inventar regra. Anotado em docs/a-fazer.md. */
const TRANSF_SEM_ALVO = new Set(["atributo", "tr"]);

/**
 * O que um Feitiço entrega quando ligado, EFEITO POR EFEITO, no formato que o
 * `efeitosDeAuxiliarResolvido` lê. O Auxiliar devolve o efeito dele (ou a lista
 * do Múltiplos Efeitos), e a Transformação devolve os espaços dela.
 */
function efeitosDoFeiticoLigado(f, ctxBruto = {}) {
  /* ⚠ O AUXILIAR DA TÉCNICA MARCIAL LIGA COM OS VETOS DO LIVRO (p. 249). Quem
     chama (os estados, o tradutor e o pacote de aliados) manda o `ctx` do
     Feitiço, e o veto precisa valer aqui dentro: sem ele um Aumento de Atributo
     marcial migrado apareceria como utilizável e entraria no Motor. */
  const ctx = f?.marcial === true ? { ...ctxBruto, ...VETOS_TECNICA_MARCIAL } : ctxBruto;
  if (ehTransformacao(f)) {
    // Pela porta única (2026-10-08): a Técnica Máxima sai na escala dela.
    const calc = calcularFeitico(f, ctx);
    const subs = (calc.efeitos || []).map((e) => ({
      efeito: e.efeito,
      disponivel: !!e.disponivel && !TRANSF_SEM_ALVO.has(e.efeito),
      // A tabela guarda número, dado `[quantidade, faces]` ou texto especial.
      valor: typeof e.valor === "number" ? e.valor : null,
      dado: Array.isArray(e.valor) ? e.valor : null,
      especial: typeof e.valor === "string" ? e.valor : null,
    }));
    return { calc, subs, configDe: () => f };
  }
  const calc = calcularFeitico(f, ctx);
  return {
    calc,
    subs: calc.multiplos ? calc.efeitos : [calc],
    configDe: (sub) => (calc.multiplos ? lista(f.efeitosMult).find((e) => e.id === sub.id) : f),
  };
}

/* ⚠ "ESCONDER E ANOTAR" (autor, 2026-09-10). Um Feitiço cujo efeito não existe
   naquele nível e duração (Aumento de Defesa no Nível 1 Sustentado, por exemplo)
   aparecia para escolher, entrava como ativo e não mudava número nenhum. Quem
   não tem nenhum efeito utilizável some da escolha. O criador já avisa o erro
   no card do Feitiço. */
const feiticoUtilizavel = (f, ctx) => efeitosDoFeiticoLigado(f, ctx).subs.some((s) => s?.disponivel);

/* ============================================================ */
/* FEITIÇOS PERMUTATIVOS NA FICHA                                */
/* ============================================================ */
/**
 * As trocas de um Feitiço ligável, uma por efeito que de fato perde algo. Saem
 * do MESMO cálculo que o tradutor lê, então a trava e o número não discordam.
 * Regras e decisões em docs/afty-feiticos-permutativos.md.
 */
export function trocasDoFeitico(f, ctx = {}) {
  if (f?.tipo !== "auxiliar") return [];
  return efeitosDoFeiticoLigado(f, ctx).subs
    .map((s) => (s?.disponivel && s.permuta?.reducao > 0 && s.permuta?.ganho > 0 ? s.permuta : null))
    .filter(Boolean);
}

// Quanto da margem de uma arma ainda pode ser perdido: o crítico dela abaixo de 20.
const margemAPerder = (entrada) => 20 - (Number(entrada?.margemCritico) || 20);

/**
 * "O Feitiço não pode ser usado" (texto), lido do derive. Devolve o motivo, ou
 * null quando pode.
 *
 * ⚠ TRAVA AO LIGAR (autor, 2026-10-02). Desligado, a conta PREVÊ o desconto da
 * troca sobre o número de agora. Ligado, o número já traz o desconto, e o motivo
 * vira aviso: o Feitiço segue ligado quando o número caiu depois, por uma
 * condição.
 *   Defesa  não fica abaixo da base (10 + o atributo da Defesa)
 *   RD      a RD Geral não fica abaixo de zero ("RD Geral a perder")
 *   Margem  alguma arma tem margem a perder, porque a troca vale só nelas
 */
export function travaDaPermuta(trocas, derived, { ligado = false, feiticoId = null } = {}) {
  for (const p of lista(trocas)) {
    if (p.perde === "defesa") {
      const defesa = Number(derived?.defesa);
      const base = Number(derived?.defesaBase);
      if (Number.isFinite(defesa) && Number.isFinite(base) && (ligado ? defesa : defesa - p.reducao) < base) {
        return "Defesa Abaixo da Base";
      }
    }
    if (p.perde === "rd") {
      const rd = Number(derived?.rdGeral);
      if (Number.isFinite(rd) && (ligado ? rd : rd - p.reducao) < 0) return "Sem RD Geral a Perder";
    }
    if (p.perde === "margem") {
      const entradas = lista(derived?.dano?.entradas);
      const serve = ligado
        ? entradas.some((e) => lista(e.permutasMargem).some((m) => m.feiticoId === feiticoId))
        : entradas.some((e) => margemAPerder(e) >= p.reducao);
      if (!serve) return "Sem Margem a Perder";
    }
  }
  return null;
}

/* O controle que liga o Feitiço pergunta à trava, no padrão do `max(derived)` que
   a `LinhaEstado` já lê. Feitiço sem troca não ganha a função. */
const comTrava = (f, ctx, alvo) => {
  const trocas = trocasDoFeitico(f, ctx);
  return trocas.length
    ? { ...alvo, bloqueio: (derived, ligado) => travaDaPermuta(trocas, derived, { ligado, feiticoId: f.id }) }
    : alvo;
};

/* ============================================================
   O AUXILIAR NAS INVOCAÇÕES (2026-12-23)
   ============================================================
   Cada Auxiliar ligado ganha um filho com o Alvo dele: a própria ficha e as
   invocações, até o número de alvos do Feitiço. Sem escolha vale na própria
   ficha, como sempre valeu. Ficam de fora o Próprio, o Permutativo (a trava dele
   lê os números da ficha) e o preso a uma arma. */
export const ALVO_PROPRIO = "proprio";
/* Na vaga de Sustentação o filho é de cada Feitiço que cabe nela (`feiticoId`), porque o tipo e o limite são dele. */
export const estadoAlvoDoFeitico = (estadoId, feiticoId = null) => `alvoFeitico_${estadoId}${feiticoId ? `_${feiticoId}` : ""}`;

/* Cada canal do Auxiliar no canal da invocação. O que ela não calcula (Margem de
   Crítico, Alcance e Negação de RD) não tem par, e não cai nela. O Atributo passa
   do máximo do grau, até 30 (Livro, p.219: "pode ultrapassar o seu limite natural,
   mas nunca passar de 30"), e a marca `passaDoLimite` diz isso ao motor dela. */
const CANAL_NA_INVOCACAO = {
  defesa: "defesa", rdGeral: "rd", atributo: "atributo", bonusTR: "bonusTR", bonusPericia: "bonusPericia",
  bonusAcerto: "acerto", movimento: "deslocamento", cd: "cd", danoBonus: "danoBonus", nivelDano: "danoNivel",
};

/** As linhas de UM efeito já resolvido, no espaço de canais da invocação. */
function linhasNaInvocacao({ efeitos, dados }, nome) {
  // Toda Rolagem sai em três canais na ficha, e na invocação é um só: Em Testes.
  const todaRolagem = efeitos.find((e) => e.canal === "bonusPericia" && !e.alvo);
  const linhas = todaRolagem
    ? [{ ...todaRolagem, canal: "bonusTeste" }]
    : efeitos.filter((e) => CANAL_NA_INVOCACAO[e.canal]).map((e) => ({
      ...e, canal: CANAL_NA_INVOCACAO[e.canal], ...(e.canal === "atributo" ? { passaDoLimite: true } : {}),
    }));
  // O Dado Extra da invocação viaja como o máximo do dado (`dadoDoMaximo`).
  for (const d of dados) {
    if (d.momento !== "durante") continue;
    linhas.push({ canal: "ataqueDanoAdicional", expr: String(d.dados * d.faces), origem: `feiticoAuxiliar:${nome}`, nome });
  }
  return linhas;
}

/** Quantos alvos o Feitiço tem quando pode cair numa invocação, ou 0. */
function alvosNaInvocacao(f, ctx) {
  if (f?.tipo !== "auxiliar" || f.liturgia || f.armaAuxId || f.alcancePropria) return 0;
  if (trocasDoFeitico(f, ctx).length) return 0;
  const { calc, subs, configDe } = efeitosDoFeiticoLigado(f, ctx);
  // O prejuízo é para inimigo.
  const cai = subs.some((s) => s.efeito !== "prejuizoRolagem" && linhasNaInvocacao(efeitosDeAuxiliarResolvido(s, configDe(s), ""), "").length);
  return cai ? Math.max(1, Math.trunc(Number(calc.alvos) || 1)) : 0;
}

/* Feitiços não somam entre si, e na invocação também não: por alvo e canal fica o
   maior. O prejuízo e o dado extra passam inteiros, como na ficha. */
function semSomaEntreFeiticos(linhas) {
  const maior = new Map();
  const chave = (e) => [e.invocacaoAlvo, e.exclusivo, e.canal, e.alvo ?? ""].join("|");
  for (const e of linhas) {
    if (!e.exclusivo || !(Number(e.expr) > 0)) continue;
    const atual = maior.get(chave(e));
    if (!atual || Number(e.expr) > Number(atual.expr)) maior.set(chave(e), e);
  }
  return linhas.filter((e) => !e.exclusivo || !(Number(e.expr) > 0) || maior.get(chave(e)) === e);
}

export function estadosCombateConjurador({ habilidades, tecnicas, armas = [], feiticos = [], nd, bonusFeitico = null, invocacoes = [] } = {}) {
  const estados = [];
  /* O filho com o Alvo de UM Feitiço. Na vaga (`naVaga`) ele só vale com aquele Feitiço nela. */
  const comAlvo = (pai, f, naVaga = false) => {
    const alvos = lista(invocacoes).length ? alvosNaInvocacao(f, ctxBase) : 0;
    if (!alvos) return;
    estados.push({
      id: estadoAlvoDoFeitico(pai.id, naVaga ? f.id : null),
      label: alvos > 1 ? "Alvos" : "Alvo",
      tipo: alvos > 1 ? "multi" : "opcao",
      // Sem escolha o alvo é a própria ficha, e o controle mostra isso em vez de "Nenhuma".
      ...(alvos > 1 ? { maxSelecionados: alvos, cheioTitulo: "Todos os Alvos Escolhidos" } : { opcaoPadrao: ALVO_PROPRIO }),
      opcoes: [
        { id: ALVO_PROPRIO, label: "Você" },
        ...lista(invocacoes).map((i) => ({ id: i.id, label: i.nome || "Invocação Sem Nome" })),
      ],
      requerEstado: pai.id,
      ...(naVaga ? { requerOpcao: f.id } : {}),
      // O alvo escolhido fica guardado com o Feitiço desligado, e sozinho não é um efeito ligado.
      soComPai: true,
      dono: pai.dono,
    });
  };
  // O bônus por Feitiço (`nivelFeitico`) entra também aqui: o efeito que só existe
  // no nível de cima não pode esconder o Feitiço da escolha.
  const ctxBase = { nd, habilidades, bonusFeitico };
  const utilizavel = (f) => feiticoUtilizavel(f, ctxBase);
  const opcaoDoFeitico = (f) => comTrava(f, ctxBase, { id: f.id, label: f.nome || "Feitiço Sem Nome" });
  const armasTecnicas = new Set(tecnicas?.armas ?? []);
  const opcoesArma = lista(armas)
    .filter((a) => armasTecnicas.has(a.id))
    .map((a) => ({ id: a.id, label: a.nome }));
  if (temAlguma(habilidades, COMBATE_AMALDICOADO_IDS) && opcoesArma.length > 0) {
    estados.push({
      id: ESTADO_COMBATE,
      label: "Combate Amaldiçoado",
      tipo: "opcao",
      opcoes: opcoesArma,
      custoPE: 2,
    });
  }

  const opcoesAuxBonus = lista(feiticos)
    .filter((f) => auxiliarBonus(f) && utilizavel(f))
    .map(opcaoDoFeitico);
  if (tem(habilidades, ESGRIMISTA_JUJUTSU_ID) && opcoesAuxBonus.length > 0) {
    estados.push({
      id: ESTADO_ESGRIMISTA,
      label: "Esgrimista Jujutsu",
      tipo: "opcao",
      opcoes: opcoesAuxBonus,
      requerEstado: ESTADO_COMBATE,
    });
  }

  // A Transformação Sustentada disputa as mesmas vagas: sustentar é sustentar.
  const opcoesSustentadas = lista(feiticos)
    .filter((f) => (auxiliarSustentado(f) || transformacaoSustentada(f)) && utilizavel(f))
    .map(opcaoDoFeitico);
  const maxSustentados = temAlguma(habilidades, SUSTENTACAO_MESTRE_IDS)
    ? 3
    : temAlguma(habilidades, SUSTENTACAO_AVANCADA_IDS) ? 2 : 1;
  if (opcoesSustentadas.length > 0) {
    const sustentaveis = lista(feiticos).filter((f) => opcoesSustentadas.some((o) => o.id === f.id));
    for (let i = 1; i <= maxSustentados; i += 1) {
      const vaga = {
        id: `sustentacaoFeitico${i}`,
        label: `Sustentação ${i}`,
        tipo: "opcao",
        opcoes: opcoesSustentadas,
        dono: DONO_FEITICOS,
      };
      estados.push(vaga);
      for (const f of sustentaveis) comAlvo(vaga, f, true);
    }
  }

  // O interruptor por Feitiço: o que não é Sustentado, e por isso não tem vaga.
  for (const f of lista(feiticos)) {
    const ligavel = (f?.tipo === "auxiliar" && !auxiliarSustentado(f))
      || (ehTransformacao(f) && !transformacaoSustentada(f));
    if (!ligavel || !f.id || !utilizavel(f) || f.liturgia) continue;
    const liga = comTrava(f, ctxBase, {
      id: estadoLigadoDoFeitico(f.id),
      label: f.nome || "Feitiço Sem Nome",
      tipo: "bool",
      feiticoId: f.id,
      dono: DONO_FEITICOS,
    });
    estados.push(liga);
    comAlvo(liga, f);
  }
  return estados;
}

export function efeitosCombateAmaldicoado(tecnicas, combate, habilidades = [], bt = 0) {
  if (!temAlguma(habilidades, COMBATE_AMALDICOADO_IDS)) return [];
  const doEclesiastes = !tem(habilidades, COMBATE_AMALDICOADO_ID);
  const origem = doEclesiastes ? COMBATE_AMALDICOADO_ID_ECL : COMBATE_AMALDICOADO_ID;
  const fixo = Math.max(0, Math.trunc(Number(bt) || 0));
  const efeitos = lista(tecnicas?.armas).map((id) => ({
    canal: "danoBonus",
    alvo: id,
    expr: String(doEclesiastes ? Math.floor(fixo / 2) : fixo),
    origem,
    nome: "Combate Amaldiçoado",
  }));
  if (combate?.ativo && lista(tecnicas?.armas).includes(combate?.[ESTADO_COMBATE])) {
    efeitos.push({
      canal: "nivelDano",
      alvo: combate[ESTADO_COMBATE],
      expr: "1",
      origem,
      nome: "Combate Amaldiçoado",
      duracao: "temporaria",
    });
  }
  return efeitos;
}

function idsAuxiliaresAtivos(combate, estados, feiticos) {
  if (!combate?.ativo) return [];
  const validos = new Set(lista(feiticos).map((f) => f.id));
  const ids = [];
  for (const estado of estados) {
    // O interruptor por Feitiço: ligado é o próprio Feitiço, sem escolha.
    if (estado.feiticoId) {
      if (combate[estado.id] && validos.has(estado.feiticoId) && !ids.includes(estado.feiticoId)) {
        ids.push(estado.feiticoId);
      }
      continue;
    }
    if (estado.id !== ESTADO_ESGRIMISTA && !estado.id.startsWith("sustentacaoFeitico")) continue;
    if (estado.requerEstado && !combate[estado.requerEstado]) continue;
    const id = combate[estado.id];
    if (validos.has(id) && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

function efeitoNumerico(canal, valor, nome, alvo = null, extra = null) {
  if (!Number.isFinite(Number(valor)) || Number(valor) === 0) return [];
  return [{
    canal,
    expr: String(Number(valor)),
    ...(alvo ? { alvo } : {}),
    ...(extra || {}),
    origem: `feiticoAuxiliar:${nome}`,
    nome,
    exclusivo: "feiticoAuxiliarPassivo",
    duracao: "temporaria",
  }];
}

/**
 * O Aumento de Atributo, uma linha por atributo da divisão.
 *
 * ⚠ DUAS METADES POR ATRIBUTO, e não uma (autor, 2026-09-07): *"Feitiços de
 * Atributo ativos TRANSPASSAM o limite de 20, podendo chegar até o de 30. Logo
 * se eu tenho 18 de Força e faço um Feitiço que me fornece +12 de Força, eu fico
 * com 30 de Força."*
 *
 * O canal `atributo` sozinho APARA no limite de 20, que é a regra desde o
 * conserto de 2026-07-29, e o `18 + 12` parava em 20. Quem sobe o teto é o
 * `limiteAtributo`, e as duas andam juntas em toda regra que diz "o valor e o
 * limite" (é o mesmo par do Incremento de Atributo e da Quebra de Limites).
 *
 * ⚠ SEM `furaTeto`. Ele levaria a 32, e o texto do autor para no 30, que é
 * exatamente onde o `limiteAtributo` sozinho já para.
 *
 * ⚠ UMA LINHA POR ATRIBUTO, porque o pool exclusivo disputa por `(canal, alvo)`.
 * Somar tudo num alvo só faria a divisão sumir, e dois Feitiços em atributos
 * diferentes brigarem entre si por engano.
 */
function efeitosDeAtributo(sub, config, nome) {
  const partes = Array.isArray(sub?.atributos) && sub.atributos.length
    ? sub.atributos
    : [{ attr: config?.alvoAuxAtributo || "forca", pontos: Number(sub?.valor) || 0 }];
  return partes.flatMap((p) => [
    ...efeitoNumerico("atributo", p.pontos, nome, p.attr),
    ...efeitoNumerico("limiteAtributo", p.pontos, nome, p.attr),
  ]);
}

/**
 * A linha da troca de um Permutativo, SEM `exclusivo` (autor, 2026-10-02):
 * "Permutativo sempre soma", com bônus e com penalidade, e nunca disputa o pool
 * de Feitiços. O nome leva "(Permuta)" para o hover separar o preço do bônus.
 */
function efeitoDaPermuta(canal, valor, nome, alvo = null) {
  if (!Number.isFinite(Number(valor)) || Number(valor) === 0) return [];
  return [{
    canal,
    expr: String(Number(valor)),
    ...(alvo ? { alvo } : {}),
    origem: `feiticoAuxiliar:${nome}`,
    nome: `${nome} (Permuta)`,
    duracao: "temporaria",
  }];
}

/* O ganho no canal do efeito e o prejuízo no canal do aspecto perdido. O Bônus em
   Ataque que perde Margem não vai por canal: ele vale só nas armas com margem a
   perder (autor), então viaja por linha, como os dados do Auxiliar, e quem o
   aplica é o `resolveDano`. */
function trocaDoAuxiliar(sub, config, nome) {
  const p = sub?.permuta;
  if (!(p?.ganho > 0) || !(p?.reducao > 0)) return { efeitos: [], margem: [] };
  switch (sub.efeito) {
    case "rolagem": return {
      efeitos: [
        ...efeitoDaPermuta("bonusPericia", p.ganho, nome, config?.alvoAuxPericia),
        ...efeitoDaPermuta("bonusPericia", -p.reducao, nome, p.pericia),
      ],
      margem: [],
    };
    case "rd": return {
      efeitos: [...efeitoDaPermuta("rdGeral", p.ganho, nome), ...efeitoDaPermuta("defesa", -p.reducao, nome)],
      margem: [],
    };
    case "defesa": return {
      efeitos: [...efeitoDaPermuta("defesa", p.ganho, nome), ...efeitoDaPermuta("rdGeral", -p.reducao, nome)],
      margem: [],
    };
    case "margemCritico": return {
      efeitos: [...efeitoDaPermuta("margemCritico", p.ganho, nome), ...efeitoDaPermuta("bonusAcerto", -p.reducao, nome)],
      margem: [],
    };
    case "ataque": return {
      efeitos: [],
      margem: [{ nome: `${nome} (Permuta)`, margem: p.reducao, acerto: p.ganho }],
    };
    default: return { efeitos: [], margem: [] };
  }
}

/* ⚠ A TABELA E A TROCA SAEM SEPARADAS. O `valor` do cálculo já traz o ganho do
   Permutativo, e só a parte da tabela (`valorSemPermuta`) disputa o pool. */
function efeitosDeAuxiliarResolvido(sub, config, nome) {
  if (!sub?.disponivel || sub.especial) return { efeitos: [], dados: [], margem: [] };
  const troca = trocaDoAuxiliar(sub, config, nome);
  const valor = Number(sub.permuta?.ganho > 0 ? sub.valorSemPermuta : sub.valor) || 0;
  const tabela = efeitosDaTabelaDoAuxiliar(sub, config, nome, valor);
  return { efeitos: [...tabela.efeitos, ...troca.efeitos], dados: tabela.dados, margem: troca.margem };
}

function efeitosDaTabelaDoAuxiliar(sub, config, nome, valor) {
  const resistencia = config?.alvoAuxTR || "reflexos";
  switch (sub.efeito) {
    case "defesa": return { efeitos: efeitoNumerico("defesa", valor, nome), dados: [] };
    case "rd": return { efeitos: efeitoNumerico("rdGeral", valor, nome), dados: [] };
    case "atributo": return { efeitos: efeitosDeAtributo(sub, config, nome), dados: [] };
    case "tr": return { efeitos: efeitoNumerico("bonusTR", valor, nome, resistencia), dados: [] };
    /* Numa perícia só quando o Feitiço a escolhe (2026-10-02, pela Permuta de
       Perícia). Sem perícia segue Toda Rolagem: perícia, TR e ataque. */
    case "rolagem": return {
      efeitos: config?.alvoAuxPericia
        ? efeitoNumerico("bonusPericia", valor, nome, config.alvoAuxPericia)
        : [
          ...efeitoNumerico("bonusPericia", valor, nome),
          ...efeitoNumerico("bonusTR", valor, nome),
          ...efeitoNumerico("bonusAcerto", valor, nome),
        ],
      dados: [],
    };
    case "movimento": return { efeitos: efeitoNumerico("movimento", valor, nome), dados: [] };
    case "alcanceCaC": return {
      efeitos: efeitoNumerico("alcanceArma", valor, nome, "cat:corpo|basico"), dados: [],
    };
    case "alcanceDistancia": return {
      efeitos: efeitoNumerico("alcanceArma", valor, nome, "cat:distancia|cat:arremesso"), dados: [],
    };
    case "danoDurante":
    case "danoApos": return {
      efeitos: [],
      dados: Array.isArray(sub.dado) ? [{
        nome,
        dados: sub.dado[0],
        faces: sub.dado[1],
        momento: sub.efeito === "danoApos" ? "apos" : "durante",
        multiplica: sub.efeito !== "danoApos",
        concentra: sub.efeito === "danoDurante" && !sub.umGolpe,
      }] : [],
    };
    case "danoFixo": return { efeitos: efeitoNumerico("danoBonus", valor, nome), dados: [] };
    case "niveisDano": return { efeitos: efeitoNumerico("nivelDano", valor, nome), dados: [] };
    case "margemCritico": return { efeitos: efeitoNumerico("margemCritico", valor, nome), dados: [] };
    case "negacaoRd": return { efeitos: efeitoNumerico("ignoraRD", Math.abs(valor), nome), dados: [] };
    case "cd": return { efeitos: efeitoNumerico("cd", valor, nome), dados: [] };
    case "prejuizoRolagem": return {
      efeitos: [
        ...efeitoNumerico("bonusPericia", valor, nome),
        ...efeitoNumerico("bonusTR", valor, nome),
        ...efeitoNumerico("bonusAcerto", valor, nome),
      ],
      dados: [],
    };
    case "ataque": return { efeitos: efeitoNumerico("bonusAcerto", valor, nome), dados: [] };
    default: return { efeitos: [], dados: [] };
  }
}

/**
 * As linhas de um Auxiliar de Técnica Marcial saem com origem `tecnicaMarcial:` e
 * na família `tecnicaMarcial` do pool (2026-10-27). A origem `feiticoAuxiliar:`
 * é a que a Exaustão de Técnica suprime, e a Técnica Marcial não depende de
 * técnica amaldiçoada. A linha da Permuta não leva `exclusivo`, e segue sem.
 */
function comOrigemMarcial(efeitos, f) {
  if (f?.marcial !== true) return efeitos;
  return efeitos.map((e) => ({
    ...e,
    origem: String(e.origem ?? "").replace(/^feiticoAuxiliar:/, "tecnicaMarcial:"),
    ...(e.exclusivo ? { exclusivo: "tecnicaMarcial" } : {}),
  }));
}

/* Onde o Feitiço ligado cai: `{ proprio, invocacoes }`. Lê o filho do estado que o ligou. */
function alvosDoLigado(f, combate, estados, ctx) {
  const soVoce = { proprio: true, invocacoes: [] };
  const pai = estados.find((e) => (e.feiticoId ? e.feiticoId === f.id && combate[e.id] : e.id !== ESTADO_ESGRIMISTA && combate[e.id] === f.id));
  const filho = pai && estados.find((e) => e.id === estadoAlvoDoFeitico(pai.id, pai.feiticoId ? null : f.id));
  const limite = filho ? alvosNaInvocacao(f, ctx) : 0;
  if (!limite) return soVoce;
  const validos = new Set(filho.opcoes.map((o) => o.id));
  const ids = [combate[filho.id]].flat().filter((id) => validos.has(id)).slice(0, limite);
  if (!ids.length) return soVoce;
  return { proprio: ids.includes(ALVO_PROPRIO), invocacoes: ids.filter((id) => id !== ALVO_PROPRIO) };
}

export function resolveAuxiliaresAtivos(creature, combate, estados, ctx = {}) {
  const feiticos = lista(creature?.feiticos);
  const ids = idsAuxiliaresAtivos(combate, estados, feiticos);
  const efeitos = [];
  const dados = [];
  const ativos = [];
  // A troca do Bônus em Ataque que perde Margem, que o `resolveDano` aplica arma a
  // arma. O id do Feitiço vai junto para a trava saber se ele pegou em alguma.
  const permutasDeMargem = [];
  const efeitosInvocacao = [];
  for (const id of ids) {
    const f = feiticos.find((x) => x.id === id);
    if (!f || f.liturgia) continue;
    // Auxiliar ou Transformação: o resolvedor devolve os efeitos no mesmo formato.
    const { calc, subs, configDe } = efeitosDoFeiticoLigado(f, { ...ctx, ritual: ctx.rituais?.[id] });
    const nome = f.nome || "Feitiço Sem Nome";
    const alvos = alvosDoLigado(f, combate, estados, ctx);
    for (const sub of subs) {
      if (f.armaAuxId && !ctx.armasEquipadas?.includes(f.armaAuxId)) continue;
      const resolvido = efeitosDeAuxiliarResolvido(sub, configDe(sub), nome);
      if (f.armaAuxId) {
        resolvido.efeitos = resolvido.efeitos.map((e) => ({ ...e,
          canal: e.canal === "bonusAcerto" ? "acertoArma" : e.canal, alvo: f.armaAuxId }));
        resolvido.dados = resolvido.dados.map((d) => ({ ...d, armaAuxId: f.armaAuxId }));
      }
      for (const invocacaoAlvo of alvos.invocacoes) {
        efeitosInvocacao.push(...comOrigemMarcial(linhasNaInvocacao(resolvido, nome), f).map((e) => ({ ...e, invocacaoAlvo })));
      }
      if (!alvos.proprio) continue;
      efeitos.push(...comOrigemMarcial(resolvido.efeitos, f));
      dados.push(...resolvido.dados);
      for (const m of lista(resolvido.margem)) permutasDeMargem.push({ ...m, feiticoId: id });
    }
    // O Auxiliar chama a sustentação de `upkeepPE`, e a Transformação de `sustentacaoPE`.
    const upkeep = calc.upkeepPE ?? calc.sustentacaoPE ?? 0;
    ativos.push({
      id,
      nome,
      custoPE: calc.custoPE ?? null,
      sustentacaoPE: upkeep > 0
        ? Math.max(1, upkeep - (temAlguma(ctx.habilidades, SUSTENTACAO_MESTRE_IDS) ? 1 : 0))
        : 0,
    });
  }
  return { ativos, efeitos, dados, permutasDeMargem, efeitosInvocacao: semSomaEntreFeiticos(efeitosInvocacao) };
}

/**
 * Os efeitos de UM Feitiço, separados pelo efeito resolvido (`sub`) de onde cada linha saiu: o MESMO caminho do `resolveAuxiliaresAtivos`, sem estado
 * de combate. Só leitura. Existe para quem precisa saber o efeito de cada linha: o prazo próprio de cada benefício num Pacote para Aliados (PA-I3,
 * 2026-10-20), onde um Múltiplos Efeitos mistura um efeito de um ataque e outro de uma rodada. A união das listas, na ordem, é a lista do
 * `resolveAuxiliaresAtivos` para este Feitiço (`t-pacotes-aliados` confere).
 */
export function efeitosDoAuxiliarPorEfeito(f, ctx = {}) {
  const { subs, configDe } = efeitosDoFeiticoLigado(f, ctx);
  const nome = f?.nome || "Feitiço Sem Nome";
  return subs.map((sub) => {
    const resolvido = efeitosDeAuxiliarResolvido(sub, configDe(sub), nome);
    return { sub, ...resolvido, efeitos: comOrigemMarcial(resolvido.efeitos, f) };
  });
}

export function aplicarImbuicaoNoDano(dano, creature, combate, habilidades, feiticosResumo) {
  if (!tem(habilidades, IMBUIR_TECNICA_ID) || !combate?.ativo) return dano;
  const armaId = combate?.[ESTADO_COMBATE];
  if (!armaId) return dano;
  const brutos = lista(creature?.feiticos).filter(feiticoPodeSerImbuido);
  const resumos = new Map(lista(feiticosResumo).map((f) => [f.id, f]));
  const opcoes = brutos
    .map((f) => resumos.get(f.id))
    .filter(Boolean)
    .map((f) => ({ id: f.id, label: f.nome || "Feitiço Sem Nome" }));
  if (opcoes.length === 0) return dano;
  const imbuirId = creature?.combate?.[ESTADO_IMBUIR];
  const escolhidoId = opcoes.some((o) => o.id === imbuirId)
    ? imbuirId
    : null;
  const escolhido = escolhidoId ? resumos.get(escolhidoId) : null;
  return {
    ...dano,
    entradas: lista(dano?.entradas).map((entrada) => (entrada.id === armaId ? {
      ...entrada,
      imbuir: {
        estadoId: ESTADO_IMBUIR,
        opcoes,
        escolhido,
        custoAdicional: 2,
      },
    } : entrada)),
  };
}

export function dadosAuxiliaresNaLinha(entrada, dados = []) {
  if (!entrada || lista(dados).length === 0) return entrada;
  return { ...entrada, danoAuxiliar: lista(dados).filter((d) => !d.armaAuxId || d.armaAuxId === entrada.id) };
}
