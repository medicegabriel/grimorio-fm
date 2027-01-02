/**
 * ============================================================
 * SESSÃO DE JOGO — o estado que só existe com a ficha aberta na mesa
 * ============================================================
 * ⚠ A SESSÃO NÃO MORA NA FICHA. O `createBlankAfty` diz, na primeira linha, o
 * que a ficha é: "só ESCOLHAS, os stats são derivados". PV corrente não é
 * escolha, é runtime.
 *
 * O motivo prático é maior que o filosófico: o criador tem rascunho automático
 * que RESTAURA SOZINHO e um Salvar que grava a ficha inteira. Com a sessão
 * dentro da criatura, abrir o criador com um rascunho de ontem e salvar
 * **apagaria o PV da luta de agora**, calado. Em chave própria, a classe inteira
 * de bug deixa de existir, e de quebra o export da criatura não carrega PV de
 * meio combate.
 *
 * ⚠ O `combatState` do `createBlankAfty` é herança da 2.5.2 e nunca foi lido
 * pelo Afty. Isto o substitui. Ver a pergunta D2 em docs/afty-ficha-final.md.
 *
 * ⚠ O `combate` daqui é IRMÃO e não o mesmo do `creature.combate`. O da ficha é
 * a BANCADA DE BALANCEAMENTO do criador (o autor liga Brutalidade para ver o
 * pico ao montar uma criatura), e o daqui é o que está ligado na mesa AGORA. Se
 * os dois escrevessem no mesmo campo, toda sessão de jogo destruiria o cenário
 * de balanceamento. A Ficha deriva com `{ ...creature, combate: sessao.combate }`.
 * ============================================================
 */

import { normalizaConcedido, comConcessao, semConcessao } from "../afty-concessao";
import { condicoesSemAplicacaoAutomatica, saldoParaUso, usandoEmMesa } from "./ficha-modo-mesa";
import { CHAVE_INDOMAVEL, custoManutencaoFuria, encerrarCenaLutador, encerrarFuriaLutador, podeEvitarMorteIndomavel,
  preferenciasLutador, registrarGatilhoFuria, virarRodadaLutador } from "../../eclesiastes/lutador/combate";
import { encerraPreparoCombatente, iniciaPreparoCombatente, passarTurnoCombatente, temPoderCombatente } from "../../eclesiastes/combatente/combate";
import { iniciaDiscursoMotivador } from "../../eclesiastes/combatente/estrategista";
import { idCj } from "../../eclesiastes/conjurador/catalogo";
import { camposDaConjuracaoEcl } from "../../eclesiastes/feiticos/classe";
import { definirAcaoAddon, consumirAcoesAddon, encerrarAcoesAddon } from "../afty-acoes-addon";
import { CHAVE_SURTO_ECL } from "../../eclesiastes/pacotes-nativos";
import { maximosRecursosNaSessao } from "../afty-addons";
import { ajustarAlmaAtual } from "../afty-alma-regime";
import {
  regrasDoTipoValor, ESTADOS_INVOCACAO, ESTADOS_TERMINAIS, ESTADOS_EM_CAMPO, estadoDaLinha,
  FONTE_PV_MECHA, entradaDeMesaDaHorda,
} from "../afty-invocacoes-tipos";
import { AFTY_TAMANHOS, AFTY_RESISTENCIAS } from "../afty-schema";
import { normalizaAdaptacoes, avancarAdaptacoesNaRodada, girarAdaptacao, resetarAdaptacao } from "../afty-adaptacao";
import { FORCAR_GIRO, normalizaEstagiosMahoraga, pvMaxEstagioMahoraga, resolverEstagioMahoraga } from "../../eclesiastes/mahoraga";
import { avancaArmasTransformaveis } from "../afty-armas-transformaveis";
import { ESTADO_APICE, RODADAS_APICE } from "../afty-talisma-apice";
import { ESTADO_ESTILO_ATIVO, ESTADO_TECNICA_ATIVA, tecnicasNoAr } from "../afty-estilo-sombras";
import {
  PROPRIEDADES_GOLPE, vezesDaPropriedade, marcasDoGolpe, custoDoGolpe, normalizaGolpeEspecial,
} from "../afty-golpe-especial";

import { rolarDano } from "./ficha-rolagem";
import { limitaExaustao, condicoesDaExaustao, falhasAoCairPorExaustao } from "../afty-exaustao";
import { preparaRolagemCura } from "../afty-cura";
import { normalizaPropriedadesArmas, iniciaTurnoArmas } from "../afty-propriedades-armas";
import { normalizaBloodfeast, pagaVidaBloodfeast, rodadaBloodfeast } from "../afty-bloodfeast";
import { valorContadorSessao, normalizaContadoresSessao } from "../afty-recursos-addon";
import { normalizaDharma, avancarRodadaDharma } from "../afty-dharma";
import { normalizaGungnir, avancarGungnir } from "../afty-gungnir";
// As fases da Expansão no ar (2026-10-08). Módulo FOLHA, sem ciclo.
import { FASES_DOMINIO } from "../afty-dominios";
import { registrarQuedaEspecializacao, iniciarTurnoEspecializacao, encerrarTurnoEspecializacao,
  novaRodadaEspecializacao, recursosDeEspecializacao } from "./ficha-especializacoes";
// O estado vital (CL2): saldo negativo, Portas da Morte e Ferimentos Complexos. FOLHA, como o estado de uso logo abaixo.
import {
  vitalEmBranco, normalizaVital, registraDano, abreTesteDeMorte, curaNaSessao, conciliaVital, vitalNoDescanso, semReacoesAcabou,
} from "./ficha-vital";
// O estado do motor de uso e combate (CL1). FOLHA: as operações dele importam esta sessão, e nunca o contrário.
import {
  usoEmBranco, normalizaUso, avancaUsoNaRodada, iniciaTurnoNoUso, encerraTurnoNoUso, fechaCombateNoUso,
  zeraUsoNoDescanso, abreConcentracaoNaSessao, fechaConcentracaoNaSessao, usoDe, encerraAtivoNaSessao,
  desceUsoDe, APLICADOR_PROPRIO, aplicadorDe, semMarcaDoTurno,
} from "./ficha-uso-estado";
// As barreiras erguidas (CL3): paredes e cortinas. FOLHA, como o estado de uso acima.
import { barreirasEmBranco, normalizaBarreiras } from "./ficha-barreiras-estado";
// O nome da parte que expira de uma instância de pacote (PA-I3) e a reserva de PV e PE que o pacote entrega. Os três são FOLHA, sem ciclo.
import { ganhosDe, rotuloDoBeneficio, semReservaOrfa } from "./pacotes-aliados";
import { AFTY_PERICIAS } from "../afty-pericias-catalogo";
// A metade do PV máximo como teto do PV Temporário dado à mão: a mesma conta do Grimório 2.5.2. FOLHA, zero imports.
import { limiteDePvTemporario } from "../../../fm-pv-temporario";

const CHAVE_BASE = "fm_ficha_sessao_afty_v1";
const LOG_MAX = 50;

const chaveDe = (id) => `${CHAVE_BASE}:${id || "sem-id"}`;
/* A mesma chave, para a loja viva da sessão (`sessao-loja.js`) não copiar a regra do "sem-id". */
export const chaveDaSessao = chaveDe;

const inteiro = (v, padrao = 0) => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? n : padrao;
};

const entre = (v, min, max) => Math.min(max, Math.max(min, v));

/**
 * Sessão nova: recursos cheios. `derived` entra para os máximos, e sem ele a
 * sessão nasce zerada em vez de quebrar (a Ficha sempre passa).
 */
export function sessaoEmBranco(derived = null) {
  return {
    /* ⚠ PISO ZERO, como no `aparaSessao` e no `descansar`. Esta era a única das
       três que não aparava, e a diferença não tinha como aparecer até
       2026-09-09: nada podia derivar negativo. A Passiva da Ficha de Jogador
       pode (ela tira o dobro do nível dela do PE Máximo, sem piso, por decisão
       do autor), e sem isto um combatente novo num Encontro nascia com o PE
       corrente negativo e só se corrigia no primeiro `aparaSessao`.

       O MÁXIMO continua podendo ser negativo. Quem apara é a pilha CORRENTE,
       que é o que se gasta na mesa. */
    bloodfeastRegras: derived?.bloodfeast?.tem ? derived.bloodfeast.ids : [],
    energiaEmVida: derived?.bloodfeast?.tem ? 3 : 0,
    bloodfeast: normalizaBloodfeast(),
    hpAtual: Math.max(0, derived?.hp ?? 0),
    peAtual: Math.max(0, derived?.pe ?? 0),
    /* PV temporário POR FONTE, igual ao de PE logo abaixo. Era um número só até
       2026-08-26, quando a Guarda Inabalável passou a entregar PV temporário e
       a regra dela exigiu saber QUAL parte do pote é a da Guarda: "a perda dos
       PVs temporários recebidos por essa característica" quebra a Guarda, e um
       número só não distingue o que se perdeu.

       ⚠ As fontes ACUMULAM entre si (autor, 2026-08-26: "mesmo pote, porém se
       acumula com outros PVs Temporários"), então o total é a SOMA. O que topa
       em vez de somar é a mesma fonte contra ela mesma, e é o que faz a Guarda
       voltar cheia a cada rodada sem virar pilha. */
    pvTempFontes: {},
    /* PE temporário POR FONTE: { [nome da fonte]: valor }. O total é a soma.
       ⚠ Por fonte e não um número só, porque a regra da mesma fonte é "TOPA,
       não acumula": o Completo do Treino de Controle de Energia entrega metade
       do Bônus de Treinamento no começo de TODA rodada, e somar viraria pilha
       infinita na rodada 10. O que a rodada faz é devolver ao teto da fonte o
       que foi gasto. Desenho copiado do `applyRoundStartResources` da 2.5.2. */
    peTempFontes: {},
    almaAtual: derived?.almaMax ?? 100,
    /* O MÁXIMO DE ALMA QUE ESTA SESSÃO JÁ VIU (2026-09-18). Existe por uma frase
       do livro que nunca tinha sido implementada: *"Sempre que seu máximo de
       Pontos de Vida aumentar, sua Integridade deve ser atualizada."*

       Sem ele, comprar a Consciência Absoluta da Alma subia o MÁXIMO de 162 para
       187 e deixava a corrente em 162, calada: a barra abria em 162 de 187 e o
       efeito parecia não ter funcionado. No jogador isso ficou pior ainda depois
       que o PV máximo passou a seguir a Alma corrente, porque os +25 de Alma
       deixavam de virar +25 de Vida.

       O que o `aparaSessao` faz com ele é somar a SUBIDA na corrente, e não
       encher: alma ferida continua ferida do mesmo tanto (autor, 2026-09-18). */
    almaMaxVisto: derived?.almaMax ?? 100,
    rodada: 0,
    propriedadesArmas: normalizaPropriedadesArmas(),
    ataqueBasicoId: null, // Herda a escolha da ficha até ser trocada na mesa.
    /* A arma de cada Técnica Marcial de Ataque (2026-10-27): `{ [feiticoId]: linhaId }`.
       É escolha de mesa, e não de ficha: o derive entrega as linhas de TODAS as armas, e
       quem sabe com qual se ataca agora é o jogador. */
    armasDaTecnica: {},
    /* GUARDA INABALÁVEL: quantos golpes já desgastaram o bônus nesta rodada, e
       se ela foi encerrada antes da hora (Raio Negro ou uma das oito condições).
       O bônus corrente e a Vida não moram aqui: o bônus SAI dos golpes e a Vida
       está no `pvTempFontes`, com a chave da Guarda. Ver `resolveGuarda`. */
    guardaGolpes: 0,
    guardaEncerrada: false,
    /* NÍVEL DE EXAUSTÃO (2026-09-09). Nasceu com o Vislumbre Celeste, cuja
       Fadiga Mental vira Exaustão ao encher, mas NÃO é dele: seis Habilidades
       Lendárias dizem "você recebe um ponto de exaustão" desde sempre, e a
       ficha não tinha onde marcar. Por isso ele fica aqui, na sessão de todo
       mundo, e não atrás de primitiva nenhuma.

       ⚠ NÃO É A EXAUSTÃO DE TÉCNICA da Expansão de Domínio (E-16, 2026-10-08).
       Aquela é rodadas de técnica inutilizável, e mora em `exaustaoTecnica`.

       O QUE UM NÍVEL FAZ (2026-11-09, Livro p.324) mora em `afty-exaustao.js`: as
       penalidades dos Níveis 1 a 5, as Condições impostas e o teto de 6
       (`limitaExaustao`). O derive lê o Nível por `opcoes.exaustao`. O resto da
       página (morte no 6, descanso longo, gatilhos de dia) é do mestre. */
    exaustao: 0,
    // A Exaustão de Técnica da Expansão (DA-16). Ver `encerraExpansao`.
    exaustaoTecnica: null,
    combate: {},
    condicoes: [],
    buffs: [],
    /* AS INVOCAÇÕES NA MESA (2026-08-31): `{ [invId]: { emCampo, pvAtual,
       pvTempFontes, almaAtual, auxilios } }`.

       ⚠ ELAS ENTRARAM NA SESSÃO, e até aqui não estavam. O comentário da aba
       dizia o porquê: *"o PV da Invocação NÃO entra na sessão. Ele é o MÁXIMO, e
       não um recurso gasto"*. O que faltava era o descanso saber o que fazer com
       elas, e agora sabe (ver `descansar`). Sem isto o Controlador jogava a peça
       central do personagem dele anotando PV num papel ao lado.

       ⚠ MAPA POR ID, e não lista paralela à da ficha. A ordem das invocações
       muda no criador (elas sobem e descem), e uma lista por índice trocaria o
       PV de duas invocações de lugar sem ninguém ver. */
    invocacoes: {},
    /* O TITÃ NA MESA (2026-09-22): `{ cabeca, membros: [] }`. `null` quer dizer
       CHEIO, mesma convenção do PV de Invocação: a barra nasce cheia sem
       precisar de uma sessão que já saiba o máximo. Ver `afty-tita.js` para o
       máximo de cada parte. */
    tita: { cabeca: null, membros: [] },
    /* PONTOS DE PREPARO correntes (Combatente, Artes do Combate), desde
       2026-09-23. `null` quer dizer CHEIO, a convenção do PV de Invocação e do
       Titã: quem não é Combatente nunca escreve aqui, e quem é nasce cheio sem
       a sessão precisar saber o máximo. Ver `alteraPreparo`. */
    preparoAtual: null,
    // O corrente do recurso próprio da ficha (as Calorias da Dehya). `null` é cheio. Ver `recursoProprioDe`.
    proprioAtual: null,
    // A casca de Preparo temporário (Postura do Céu), topada a cada rodada.
    preparoTemp: 0,
    /* As marcas do Golpe Especial que não viram número (Amplo, Impactante,
       Preciso, Sanguinário, Lento, Sacrifício), desde 2026-09-24. As que viram
       número são estados de bancada e moram no `combate`. Ver
       afty-golpe-especial.js. */
    golpeEspecial: {},
    // A Reserva para Invocação (Controlador 10°, 2026-09-30). Ver `ativaReservaInvocacao`.
    reservaInvocacao: { usada: false, modo: null, restantes: 0 },
    /* A cena dos compostos (2026-10-01, Etapa 9): a Quimera que já entrou nesta
       cena ("só pode manter 1 Quimera ativa por cena") e os líderes de Horda
       dissipada no combate ("se utilizar o líder da antiga horda em outra horda,
       ela tem seus pontos de vida máximos reduzidos pela metade"). */
    quimeraDaCena: null,
    lideresDeHordaDissolvida: [],
    // O que o mestre CONCEDEU nesta sessão (Addons 8.3). Estado de sessão e
    // nunca ficha, por decisão do autor (2026-08-20): vale para tudo, não gasta
    // vaga nenhuma e morre junto com a sessão. Ver `afty-concessao.js`.
    concedido: [],
    adaptacoes: {},
    ...(derived?.mahoraga ? { estagiosMahoraga: normalizaEstagiosMahoraga() } : {}),
    dharma: normalizaDharma(),
    slime: null,
    slimeAparenciaAlterada: null,
    gungnir: normalizaGungnir(),
    // Interruptores manuais de efeitos condicionais abertos por Treinamentos.
    treinosAtivos: {},
    usos: {},
    /* O motor de uso e combate (CL1, 2026-10-29): o anel das operações aplicadas, os usos com duração ou manutenção, o que
       está armado para o próximo ataque, a sequência de ataques recebidos, as ações do turno e a concentração. Ver
       `ficha-uso-estado.js` e docs/afty-motor-uso-combate.md. */
    uso: usoEmBranco(),
    // As paredes e cortinas erguidas (CL3, 2026-11-01). Ver ficha-barreiras-estado.js e docs/afty-dominio-confronto.md.
    barreiras: barreirasEmBranco(),
    /* O ESTADO VITAL (CL2, 2026-10-30): o saldo de PV negativos, os sucessos e as falhas das Portas da Morte, o teste
       pendente do turno e os Ferimentos Complexos. Generaliza o que só o Restringido guardava em `especializacaoSessao`.
       Ver `ficha-vital.js` e docs/afty-vital.md. */
    vital: vitalEmBranco(),
    /* A pilha de Dados de Vida GASTOS por Especialização (p.20 e 335): `{ gastos: { [classeId]: n } }`. O total vem do
       derive e a sessão guarda só o que se gastou, como os usos das habilidades. Ver `ficha-dados-vida.js`.
       ⚠ O Eclesiastes não tem Dados de Vida (autor, 2026-11-29): no lugar deles a sessão da edição leva a Fadiga. */
    ...(derived?.eclesiastes ? { fadigaEcl: 0, conjuradorEcl: normalizaConjuradorEcl() } : { dadosVida: { gastos: {} } }),
    // A recarga das Técnicas Máximas, por id do Feitiço (2026-10-08).
    recargas: {},
    // Os contadores de MESA dos pacotes (`contadoresSessao`, 2026-10-15).
    contadoresSessao: {},
    ultimoFeiticoDanoId: null,
    rituais: {},
    ritualAtual: null,
    favoritos: [],
    log: [],
    atualizadoEm: null,
  };
}

/**
 * A Alma corrente e o máximo já visto, na leitura do armazenamento.
 *
 * ⚠ MIGRAÇÃO ÚNICA (autor, 2026-09-18). Sessão gravada antes desta data não tem
 * `almaMaxVisto`, e a de JOGADOR abre com a Alma CHEIA. O motivo é que até aqui o
 * máximo da Alma subia sem levar a corrente junto, e o número gravado não
 * distingue uma alma ferida de uma alma que só ficou para trás. Com o PV máximo
 * passando a seguir a Alma corrente, preservar o número travado deixaria toda
 * ficha existente com menos Vida máxima do que ela tem direito, que é o oposto do
 * conserto. Entre isso e curar alguma ferida real, o autor escolheu encher.
 *
 * ⚠ A CRIATURA NÃO É TOCADA. Lá a Alma sempre foi porcentagem e sempre multiplicou
 * o PV, então o número gravado é ferida de verdade e encher seria apagá-la.
 */
function almaLida(bruta, base, derived) {
  const almaMax = Math.max(0, derived?.almaMax ?? 100);
  const gravada = Math.max(0, inteiro(bruta.almaAtual, base.almaAtual));
  // Sessão nova em folha já nasce com o campo, então a ausência dele é sempre
  // sessão velha. O `almaMaxVisto` é gravado para os dois sistemas: quando a
  // regra da criatura for decidida, o número já estará lá e será verdadeiro.
  if (bruta.almaMaxVisto == null) {
    return { almaAtual: almaEhPilha(derived) ? almaMax : gravada, almaMaxVisto: almaMax };
  }
  return {
    almaAtual: gravada,
    almaMaxVisto: Math.max(0, inteiro(bruta.almaMaxVisto, almaMax)),
  };
}

/**
 * Sanea o que veio do armazenamento. Chave ausente, JSON corrompido e
 * `localStorage` indisponível (modo privado, cota estourada) viram sessão nova,
 * em silêncio: nada disso pode derrubar a Ficha.
 */
export function normalizaSessao(bruta, derived = null) {
  const base = sessaoEmBranco(derived);
  if (!bruta || typeof bruta !== "object") return base;
  const lista = (v) => (Array.isArray(v) ? v : []);
  const lida = {
    ...base,
    ...bruta,
    bloodfeastRegras: base.bloodfeastRegras,
    energiaEmVida: base.energiaEmVida,
    bloodfeast: normalizaBloodfeast(bruta.bloodfeast),
    hpAtual: inteiro(bruta.hpAtual, base.hpAtual),
    peAtual: inteiro(bruta.peAtual, base.peAtual),
    /* ⚠ MIGRAÇÃO: sessão gravada antes de 2026-08-26 tem `pvTempAtual`, um
       número. Ele vira uma fonte com nome, e não é descartado: quem estava no
       meio de uma luta com casca de PV não a perde ao recarregar a página. */
    pvTempFontes: normalizaPvTemp(bruta.pvTempFontes, bruta.pvTempAtual),
    // Sessão gravada antes de 2026-09-09 não tem o campo, e zero é o certo.
    exaustao: limitaExaustao(bruta.exaustao),
    exaustaoTecnica: normalizaExaustaoTecnica(bruta.exaustaoTecnica),
    peTempFontes: normalizaPeTemp(bruta.peTempFontes),
    ...almaLida(bruta, base, derived),
    rodada: Math.max(0, inteiro(bruta.rodada, 0)),
    ...(bruta.lutadorEcl && typeof bruta.lutadorEcl === "object" && !Array.isArray(bruta.lutadorEcl)
      ? { lutadorEcl: bruta.lutadorEcl } : {}),
    ...(bruta.combatenteEcl && typeof bruta.combatenteEcl === "object" && !Array.isArray(bruta.combatenteEcl)
      ? { combatenteEcl: bruta.combatenteEcl } : {}),
    propriedadesArmas: normalizaPropriedadesArmas(bruta.propriedadesArmas),
    ataqueBasicoId: ["corpo", "amaldicoado"].includes(bruta.ataqueBasicoId) ? bruta.ataqueBasicoId : null,
    armasDaTecnica: bruta.armasDaTecnica && typeof bruta.armasDaTecnica === "object" && !Array.isArray(bruta.armasDaTecnica)
      ? bruta.armasDaTecnica : {},
    guardaGolpes: Math.max(0, inteiro(bruta.guardaGolpes, 0)),
    guardaEncerrada: !!bruta.guardaEncerrada,
    combate: bruta.combate && typeof bruta.combate === "object" ? bruta.combate : {},
    usos: bruta.usos && typeof bruta.usos === "object" ? bruta.usos : {},
    uso: normalizaUso(bruta.uso),
    barreiras: normalizaBarreiras(bruta.barreiras),
    /* A sessão gravada antes de 2026-10-30 guardava o saldo e as falhas do Restringido em `especializacaoSessao`
       (`pvNegativos` e `falhasMorte`). O valor MIGRA para o estado vital, e os dois campos saem de lá: um corpo, um contador. */
    vital: normalizaVital(bruta.vital, bruta.especializacaoSessao),
    ...(bruta.especializacaoSessao && typeof bruta.especializacaoSessao === "object" && !Array.isArray(bruta.especializacaoSessao)
      ? { especializacaoSessao: semCamposDoSaldoLegado(bruta.especializacaoSessao) } : {}),
    dadosVida: normalizaDadosVida(bruta.dadosVida),
    ...(derived?.eclesiastes || bruta.fadigaEcl != null ? { fadigaEcl: Math.max(0, inteiro(bruta.fadigaEcl, 0)) } : {}),
    ...(derived?.eclesiastes || bruta.conjuradorEcl != null ? { conjuradorEcl: normalizaConjuradorEcl(bruta.conjuradorEcl) } : {}),
    recargas: normalizaRecargas(bruta.recargas),
    contadoresSessao: normalizaContadoresSessao(bruta.contadoresSessao),
    ultimoFeiticoDanoId: typeof bruta.ultimoFeiticoDanoId === "string"
      ? bruta.ultimoFeiticoDanoId
      : null,
    rituais: bruta.rituais && typeof bruta.rituais === "object" ? bruta.rituais : {},
    ritualAtual: normalizaRitualAtual(bruta.ritualAtual),
    condicoes: lista(bruta.condicoes),
    buffs: lista(bruta.buffs),
    // ⚠ Passa pelo normalizador PRÓPRIO, e não pelo `lista` genérico: ele é
    // quem descarta família desconhecida e devolve o uid a quem perdeu o dele.
    // Id órfão SOBREVIVE de propósito, e vira linha morta na tela.
    concedido: normalizaConcedido(bruta.concedido),
    adaptacoes: normalizaAdaptacoes(bruta.adaptacoes),
    ...(bruta.estagiosMahoraga ? { estagiosMahoraga: normalizaEstagiosMahoraga(bruta.estagiosMahoraga) } : {}),
    dharma: normalizaDharma(bruta.dharma),
    slime: bruta.slime ?? null,
    slimeAparenciaAlterada: typeof bruta.slimeAparenciaAlterada === "boolean" ? bruta.slimeAparenciaAlterada : null,
    gungnir: normalizaGungnir(bruta.gungnir),
    treinosAtivos: bruta.treinosAtivos && typeof bruta.treinosAtivos === "object"
      ? Object.fromEntries(Object.entries(bruta.treinosAtivos).map(([id, ativo]) => [id, !!ativo]))
      : {},
    invocacoes: normalizaInvocacoesSessao(bruta.invocacoes),
    tita: normalizaTitaSessao(bruta.tita, derived?.titaColosso?.membros),
    // Sessão gravada antes de 2026-09-23 não tem o campo, e cheio é o certo.
    preparoAtual: bruta.preparoAtual == null ? null : Math.max(0, inteiro(bruta.preparoAtual, 0)),
    preparoTemp: Math.max(0, inteiro(bruta.preparoTemp, 0)),
    // O recurso próprio da ficha (`recursoProprioDe`). `null` é cheio.
    proprioAtual: bruta.proprioAtual == null ? null : Math.max(0, inteiro(bruta.proprioAtual, 0)),
    golpeEspecial: normalizaGolpeEspecial(bruta.golpeEspecial),
    reservaInvocacao: normalizaReserva(bruta.reservaInvocacao),
    quimeraDaCena: typeof bruta.quimeraDaCena === "string" ? bruta.quimeraDaCena : null,
    lideresDeHordaDissolvida: lista(bruta.lideresDeHordaDissolvida).filter((x) => typeof x === "string"),
    favoritos: lista(bruta.favoritos),
    log: lista(bruta.log).slice(0, LOG_MAX),
  };
  // A ficha do Eclesiastes não tem Dados de Vida: o que uma sessão anterior gravou sai na leitura.
  if (derived?.eclesiastes) delete lida.dadosVida;
  else if (derived) delete lida.conjuradorEcl;
  if (derived && !derived.mahoraga) delete lida.estagiosMahoraga;
  return encerraUsoDePosturaDesligada(encerraPosturasPorCondicao(lida));
}

/** O `especializacaoSessao` sem os dois campos que migraram para o estado vital. */
function semCamposDoSaldoLegado(e) {
  const { pvNegativos: _saldo, falhasMorte: _falhas, ...resto } = e;
  return resto;
}

/** Os Dados de Vida gastos, por Especialização. Valor inválido ou zero some, e a sessão antiga abre sem nada gasto. */
export function normalizaDadosVida(bruto) {
  const gastos = {};
  const origem = bruto && typeof bruto === "object" && bruto.gastos && typeof bruto.gastos === "object" ? bruto.gastos : {};
  for (const [id, n] of Object.entries(origem)) {
    const q = Math.max(0, inteiro(n, 0));
    if (id && q > 0) gastos[id] = q;
  }
  return { gastos };
}

/* ============================================================ */
/* AS INVOCAÇÕES NA MESA                                         */
/* ============================================================ */
/**
 * ⚠ ENTRADA ÓRFÃ SOBREVIVE, e é a mesma escolha da concessão logo acima: a
 * invocação some da ficha por um instante enquanto alguém edita o criador com a
 * Ficha aberta noutra aba, e apagar o PV dela por causa disso seria perder a
 * luta. O que não existe simplesmente não é desenhado.
 */
/* ============================================================
   OS ESTADOS DE UMA INVOCAÇÃO NA MESA (2026-09-30, Etapa 3)
   ============================================================
   Eram três booleanos (`emCampo`, `abatida`, `exorcizada`), e com eles a mesa
   só sabia dizer "em campo", "caiu" e "morreu". Os tipos do Mecânicas caem de
   jeitos diferentes, então o estado virou um nome só, e a transição sai das
   regras do tipo (`regras.aZero` e `regras.terminal`, em afty-invocacoes-tipos.js).

   ⚠ NENHUM ESTADO APAGA A FICHA (decisão do autor, 2026-09-30). Morte permanente
   é estado, e remover a invocação é ação manual no criador.

   ⚠ OS TRÊS BOOLEANOS CONTINUAM ESCRITOS, derivados do estado, em toda linha.
   O `resolveInvocacao` lê `emCampo` do mapa cru, e sessão e Encontro salvos antes
   desta etapa só têm os booleanos. Ver `comBooleanos` e `estadoLegado`. */
/* Os conjuntos de estado moram na folha de tipos (afty-invocacoes-tipos.js), que
   o derive também lê, e saem daqui de novo para quem sempre os importou. */
export { ESTADOS_INVOCACAO, ESTADOS_TERMINAIS, ESTADOS_EM_CAMPO };
const ESTADO_VALIDO = new Set(ESTADOS_INVOCACAO);

/** O rótulo de tela de cada estado. */
export const ROTULO_ESTADO_INVOCACAO = {
  fora: "Fora de Campo", guardada: "Guardada", ativa: "Em Campo", dissipada: "Dissipada",
  desativada: "Desativada", quebrada: "Quebrada", recolhida: "Recolhida",
  exorcizada: "Exorcizada", destruida: "Destruída", morta: "Morta",
};

/** O estado de uma linha gravada no formato antigo. ⚠ Nada é convertido pelo
    tipo: uma Maldição que estava "abatida" (a regra de antes) continua
    dissipada, e a regra nova do tipo vale do próximo golpe em diante. */
const estadoLegado = (e) => estadoDaLinha({ ...e, estado: undefined });

/** A fração do PV com que ela volta: `null`, ou um número em (0, 1]. */
function fracaoDeRetorno(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n <= 1 ? n : null;
}

/** Os três booleanos antigos, derivados do estado. `abatida` é "volta com uma
    fração da vida", que é o que ela sempre quis dizer. */
function comBooleanos(linha) {
  return {
    ...linha,
    emCampo: linha.estado === "ativa",
    abatida: linha.retorno != null,
    exorcizada: ESTADOS_TERMINAIS.has(linha.estado),
  };
}

function normalizaEntrada(e) {
  if (!e || typeof e !== "object") return null;
  return { via: String(e.via || "invocar"), rodada: inteiro(e.rodada, 0), custo: Math.max(0, inteiro(e.custo, 0)) };
}

function normalizaInvocacoesSessao(bruto) {
  if (!bruto || typeof bruto !== "object") return {};
  const out = {};
  for (const [id, e] of Object.entries(bruto)) {
    if (!id || !e || typeof e !== "object") continue;
    out[id] = comBooleanos({
      estado: ESTADO_VALIDO.has(e.estado) ? e.estado : estadoLegado(e),
      /* ⚠ `null` quer dizer CHEIO, e não zero. A invocação nasce sem linha na
         sessão, e a primeira vez que a Ficha a desenha ela tem de aparecer com
         a vida inteira. Um zero aqui a mataria só por ter sido olhada.
         ⚠ PODE SER NEGATIVO: o Corpo desativado desce até −PV máximo. Quem
         apara pelo tipo é o `aparaInvocacoes`, que conhece o máximo. */
      pvAtual: e.pvAtual == null ? null : inteiro(e.pvAtual, 0),
      almaAtual: e.almaAtual == null ? null : Math.max(0, inteiro(e.almaAtual, 0)),
      pvTempFontes: normalizaPvTemp(e.pvTempFontes, null),
      auxilios: (e.auxilios && typeof e.auxilios === "object") ? { ...e.auxilios } : {},
      /* Linha antiga sem `estado`: a `abatida` de antes era a volta pela metade. */
      retorno: fracaoDeRetorno(e.retorno) ?? (e.estado == null && e.abatida ? 0.5 : null),
      quedas: Math.max(0, inteiro(e.quedas, 0)),
      exorcismos: Math.max(0, inteiro(e.exorcismos, 0)),
      bloqueadaAteFimDaCena: !!e.bloqueadaAteFimDaCena,
      ultimaEntrada: normalizaEntrada(e.ultimaEntrada),
      ...camposDeIntrinseca(e),
    });
  }
  return out;
}

/**
 * Tudo que a mesa opera como invocação: as da ficha e as QUIMERAS válidas.
 *
 * ⚠ A QUIMERA ENTRA COM A RESOLVIDA DELA (2026-09-23), sob o id `quimera:<id>`
 * que o `resolveQuimera` dá à cópia sintética. É o mesmo formato de invocação, com
 * PV, Integridade, Ações e auxílios, então a sessão a guarda na mesma tabela e os
 * escritores daqui servem para ela sem uma linha nova. Quem procurava o
 * máximo só em `derived.invocacoes.lista` achava zero para a Quimera, e zero de
 * máximo mata no primeiro clique.
 */
export function invocacoesDaMesa(derived) {
  const quimeras = (derived?.quimeras?.lista ?? [])
    .filter((q) => q.valido && q.resolvida)
    .map((q) => q.resolvida);
  /* As Hordas, os Corpos de Múltiplos Núcleos e o Mecha (2026-10-01, Etapa 9),
     pelo mesmo motivo da Quimera: a sessão procura o máximo de PV aqui. */
  const hordas = (derived?.hordas?.lista ?? []).map(entradaDeMesaDaHorda).filter(Boolean);
  const nucleos = (derived?.multiplosNucleos?.lista ?? [])
    .filter((g) => g.valido && g.resolvida)
    .map((g) => g.resolvida);
  return [
    ...(derived?.invocacoes?.lista ?? []), ...quimeras, ...hordas, ...nucleos,
    ...(derived?.mecha ? [derived.mecha] : []),
  ];
}

/** A invocação (ou Quimera) resolvida daquele id, ou `null`. */
export function invocacaoDaMesa(derived, invId) {
  if (!invId) return null;
  return invocacoesDaMesa(derived).find((i) => i.id === invId) ?? null;
}

/**
 * A linha daquela invocação, com o padrão de quem nunca foi tocada, mais três
 * campos de TELA que nunca são gravados: o rótulo do estado, se é morte
 * permanente e se ocupa vaga em campo. Eles saem daqui para a aba não importar a
 * sessão, que puxaria meio sistema para dentro de um componente de tela.
 */
export function estadoDaInvocacao(sessao, invId) {
  const linha = linhaDaInvocacao(sessao, invId);
  return {
    ...linha,
    rotulo: ROTULO_ESTADO_INVOCACAO[linha.estado],
    terminal: ESTADOS_TERMINAIS.has(linha.estado),
    // A rodada da sessão, para a tela contar as entradas da ação Invocar (CX6). Nunca é gravada.
    rodadaDaSessao: Math.max(0, inteiro(sessao?.rodada, 0)),
    /* A Bem Treinada em tarefa fora do combate "não é considerada como uma
       Invocação em Campo" (Adicionais). */
    contaNoCampo: ESTADOS_EM_CAMPO.has(linha.estado) && !linha.emTarefa,
    // Dentro de um composto ativo (2026-10-01, Etapa 9): o id dele e o rótulo.
    emComposto: compostoAtivoDe(sessao, invId),
    rotuloComposto: rotuloDoComposto(compostoAtivoDe(sessao, invId)),
  };
}

/** A linha GRAVÁVEL: só o que a sessão guarda. */
function linhaDaInvocacao(sessao, invId) {
  const e = sessao?.invocacoes?.[invId];
  const estado = ESTADO_VALIDO.has(e?.estado) ? e.estado : estadoLegado(e);
  const retorno = fracaoDeRetorno(e?.retorno) ?? (e && e.estado == null && e.abatida ? 0.5 : null);
  return comBooleanos({
    estado,
    pvAtual: e?.pvAtual ?? null,
    almaAtual: e?.almaAtual ?? null,
    pvTempFontes: e?.pvTempFontes ?? {},
    auxilios: e?.auxilios ?? {},
    retorno,
    quedas: Math.max(0, inteiro(e?.quedas, 0)),
    exorcismos: Math.max(0, inteiro(e?.exorcismos, 0)),
    bloqueadaAteFimDaCena: !!e?.bloqueadaAteFimDaCena,
    ultimaEntrada: e?.ultimaEntrada ?? null,
    ...camposDeIntrinseca(e),
  });
}

/**
 * O estado de mesa das Intrínsecas e Auras (2026-09-30, Etapa 6):
 *   auras     { [caracId]: true }, as Auras desta invocação em que o dono está
 *   emTarefa  a Bem Treinada cumprindo um comando fora do combate (sai da contagem)
 *   forma     "arma" | "armadura" | null, a Forma ligada. Ela segue EM CAMPO
 */
function camposDeIntrinseca(e) {
  const auras = {};
  for (const [id, v] of Object.entries((e?.auras && typeof e.auras === "object") ? e.auras : {})) if (v) auras[id] = true;
  const opcoes = {};
  for (const [id, v] of Object.entries((e?.opcoesDeEntrada && typeof e.opcoesDeEntrada === "object") ? e.opcoesDeEntrada : {})) if (v) opcoes[id] = true;
  return {
    auras,
    emTarefa: !!e?.emTarefa,
    forma: e?.forma === "arma" || e?.forma === "armadura" ? e.forma : null,
    /* As opções do Controlador (2026-09-30, Etapa 7): o que a mesa marcou para a
       PRÓXIMA entrada (Autonomia, Resistência Sobrecarregada), o que a entrada
       deixou valendo enquanto ela está em campo, e quantas vezes ela entrou desde
       o descanso (o Fantoche Supremo entra uma vez só). */
    opcoesDeEntrada: opcoes,
    autonomia: !!e?.autonomia,
    sobrecargaPv: Math.max(0, inteiro(e?.sobrecargaPv, 0)),
    entradasDesdeDescanso: Math.max(0, inteiro(e?.entradasDesdeDescanso, 0)),
    /* A espera do retorno (CX6, p.257): o turno do dono (`uso.acoes.turno`) em que a invocação dissipada por dano volta a poder entrar. `null` é livre. */
    aguardaAteTurno: e?.aguardaAteTurno == null ? null : Math.max(0, inteiro(e.aguardaAteTurno, 0)),
    /* O Frenesi da Invocação (CX6, p.97): -5 de Defesa e -5 em testes de resistência por uma rodada. A virada da rodada o apaga. */
    frenesi: !!e?.frenesi,
    /* A duração do Corpo Amaldiçoado (2026-09-30, Etapa 8): as rodadas de combate
       desde que ele entrou (ou desde que o combate começou com ele em campo), e a
       manutenção da rodada que ainda não foi paga. Ver `avancaInvocacoesNaRodada`. */
    rodadasAtiva: Math.max(0, inteiro(e?.rodadasAtiva, 0)),
    manutencaoPendente: !!e?.manutencaoPendente,
    /* Os compostos (2026-10-01, Etapa 9). Na linha do COMPOSTO: quem está dentro
       (`componentes`), os membros ativos da Horda (`null` é todos), a metade do PV
       máximo do líder reaproveitado, a perda de metade já aplicada, o núcleo ativo
       do Corpo de Múltiplos Núcleos e as duas Marionetes do Mecha. */
    componentes: Array.isArray(e?.componentes) ? e.componentes.filter((x) => typeof x === "string") : [],
    membrosAtivos: Array.isArray(e?.membrosAtivos) ? e.membrosAtivos.filter((x) => typeof x === "string") : null,
    pvMaxMetade: !!e?.pvMaxMetade,
    metadePerdida: !!e?.metadePerdida,
    nucleoAtivo: typeof e?.nucleoAtivo === "string" ? e.nucleoAtivo : null,
    maiorId: typeof e?.maiorId === "string" ? e.maiorId : null,
    menorId: typeof e?.menorId === "string" ? e.menorId : null,
    menorQuebrada: !!e?.menorQuebrada,
  };
}

/** A linha de um composto que acabou: fora de campo, sem nada dentro. */
const COMPOSTO_DESFEITO = {
  estado: "fora", pvAtual: null, pvTempFontes: {}, auxilios: {}, auras: {}, forma: null,
  autonomia: false, sobrecargaPv: 0, retorno: null, quedas: 0, exorcismos: 0,
  componentes: [], membrosAtivos: null, pvMaxMetade: false, metadePerdida: false,
  maiorId: null, menorId: null, menorQuebrada: false, rodadasAtiva: 0, manutencaoPendente: false,
  aguardaAteTurno: null, frenesi: false,
};

/** As linhas que são de composto que se DESFAZ (Horda, Quimera, Mecha). O Corpo
    de Múltiplos Núcleos é um Corpo de verdade, e segue as regras dele. */
const ehCompostoQueSeDesfaz = (id) => /^(horda|quimera):/.test(id) || id === "mecha";

/**
 * O composto ATIVO que tem esta invocação dentro (o id da linha dele), ou null.
 * Quem está numa Horda, numa Quimera, num Mecha ou num grupo de núcleos não entra
 * em campo sozinho, e o Mecha não se desfaz por um componente sair.
 */
export function compostoAtivoDe(sessao, invId) {
  if (!invId) return null;
  for (const [id, e] of Object.entries(sessao?.invocacoes || {})) {
    if (id === invId || estadoDaLinha(e) !== "ativa") continue;
    if (Array.isArray(e?.componentes) && e.componentes.includes(invId)) return id;
  }
  return null;
}

/** O rótulo de quem está dentro de um composto. */
export function rotuloDoComposto(id) {
  if (!id) return null;
  if (id === "mecha") return "No Mecha";
  if (id.startsWith("horda:")) return "Na Horda";
  if (id.startsWith("quimera:")) return "Na Quimera";
  if (id.startsWith("nucleos:")) return "Nos Núcleos";
  return "Em Composto";
}

/** A Reserva para Invocação, saneada. */
function normalizaReserva(r) {
  const modo = r?.modo === "metade" || r?.modo === "gratis" ? r.modo : null;
  return { usada: !!r?.usada, modo, restantes: modo ? Math.max(0, inteiro(r?.restantes, 0)) : 0 };
}

/** Escreve na linha daquela invocação, e refaz os booleanos. Devolve sessão nova. */
function comInvocacao(sessao, invId, partial) {
  if (!invId) return sessao;
  const atual = linhaDaInvocacao(sessao, invId);
  return {
    ...sessao,
    invocacoes: { ...(sessao.invocacoes || {}), [invId]: comBooleanos({ ...atual, ...partial }) },
  };
}

/** As regras de quem não as recebeu: o Shikigami, que é a regra de antes. */
const regrasOuPadrao = (regras) => regras || regrasDoTipoValor("shikigami");

/**
 * Para onde vai uma invocação cujo PV acabou de chegar a `pvDepois` (zero ou
 * menos, e o que passa de zero é o excedente). Devolve só o que muda.
 *
 * `jaCaida` diz que ela já estava a 0 ou menos antes do golpe: ela não "cai de
 * novo" (a Marionete não conta outra queda), e só o excedente decide.
 *
 * | Tipo (aZero)            | A 0 PV                          | Excedente acima do máximo |
 * |---|---|---|
 * | Shikigami (dissipada)   | dissipada, volta com ½          | exorcizada                |
 * | Técnica (dissipada)     | dissipada, volta com ½          | 1º: dissipada com ½. 2º antes do descanso: morta |
 * | Maldição (exorcizada)   | exorcizada                      | exorcizada                |
 * | Marionete (quebrada)    | quebrada (1ª volta com ½, 2ª com ¼), a 3ª queda destrói | destruída |
 * | Corpo (desativada)      | desativado, PV negativo         | a −PV máximo, destruído (núcleo quebrado) |
 */
export function transicaoDeQueda(regras, atual, pvDepois, max, jaCaida = false) {
  const r = regrasOuPadrao(regras);
  const maximo = Math.max(0, inteiro(max, 0));
  if (pvDepois > 0) return null;
  const passou = -pvDepois > maximo;   // "dano excedente SUPERIOR ao seu máximo de vida"
  const sai = { auxilios: {}, pvTempFontes: {}, auras: {}, forma: null, autonomia: false, sobrecargaPv: 0, frenesi: false };
  switch (r.aZero) {
    case "desativada": {
      if (pvDepois <= -maximo) return { ...sai, estado: "destruida", pvAtual: -maximo };
      return { ...sai, estado: "desativada", pvAtual: pvDepois };
    }
    case "quebrada": {
      if (passou) return { ...sai, estado: "destruida", pvAtual: 0 };
      if (jaCaida) return { ...sai, pvAtual: 0 };
      const quedas = (atual?.quedas || 0) + 1;
      if (quedas >= 3) return { ...sai, estado: "destruida", pvAtual: 0, quedas };
      return { ...sai, estado: "quebrada", pvAtual: 0, quedas, retorno: quedas === 1 ? 0.5 : 0.25 };
    }
    case "exorcizada":
      return { ...sai, estado: "exorcizada", pvAtual: 0 };
    case "dissipada":
    default: {
      if (!passou) return { ...sai, estado: "dissipada", pvAtual: 0, retorno: 0.5 };
      if (r.terminal === "morta") {
        const exorcismos = (atual?.exorcismos || 0) + 1;
        if (exorcismos >= 2) return { ...sai, estado: "morta", pvAtual: 0, exorcismos };
        return { ...sai, estado: "dissipada", pvAtual: 0, retorno: 0.5, exorcismos };
      }
      return { ...sai, estado: r.terminal, pvAtual: 0 };
    }
  }
}

/** O PV com que ela entra em campo agora. Guardada por vontade volta com o PV que
    tinha (Livro: "retornará com os mesmos pontos de vida que possuía quando
    dissipada"). Quem caiu volta com a fração. O resto, com o corrente. */
function pvInicialDe(atual, pvMax) {
  const max = Math.max(0, inteiro(pvMax, 0));
  if (atual.estado === "guardada") return atual.pvAtual;
  if (atual.retorno != null) return Math.floor(max * atual.retorno);
  return atual.pvAtual;
}

/**
 * A invocação dissipada por dano ainda espera o próximo turno do dono (Livro p.257)? Vale só no combate, e só para a queda que gravou a
 * espera. O retorno voluntário (`guardada`) nunca espera, e Marionete, Corpo e Maldição seguem as regras do tipo delas.
 */
export function aguardandoProximoTurno(sessao, linha) {
  return linha?.estado === "dissipada" && linha.aguardaAteTurno != null && emCombateNaSessao(sessao)
    && usoDe(sessao).acoes.turno < linha.aguardaAteTurno;
}

/**
 * A ENTRADA EM CAMPO (decisão do autor, 2026-09-30): uma função só para invocar e
 * ativar, porque "Ativar uma Invocação também conta como Invocá-la para todos os
 * efeitos" (Mecânicas). Quem quer saber se ela "acabou de ser invocada" lê
 * `contaComoInvocar`, e nunca compara a via.
 *
 * Pura: calcula, e não grava. Devolve `{ permitida, motivo, verbo, via,
 * contaComoInvocar, custo: { partes, total }, pvInicial }`.
 *
 * ⚠ O CUSTO SAI DO PE DO DONO na mesa (Ficha e Encontro), e a entrada recusa o
 * gasto que o PE não cobre. O Criador não chama esta função.
 */
export function entradaDaInvocacao(sessao, inv, { via = "invocar" } = {}) {
  const atual = estadoDaInvocacao(sessao, inv?.id);
  const regras = inv?.regras ?? regrasDoTipoValor(inv?.tipoMecanico);
  const verbo = regras.verbo === "ativar" ? "Ativar" : "Invocar";
  const nega = (motivo, custo = { partes: [], total: 0 }) => ({
    permitida: false, motivo, verbo, via, contaComoInvocar: false, custo, pvInicial: null,
  });
  if (!inv) return nega("Invocação Inexistente");
  if (ESTADOS_TERMINAIS.has(atual.estado)) return nega(ROTULO_ESTADO_INVOCACAO[atual.estado]);
  if (atual.estado === "ativa") return nega("Já Em Campo");
  if (atual.bloqueadaAteFimDaCena) return nega("Bloqueada Até o Fim da Cena");
  if (atual.estado === "quebrada" || atual.estado === "recolhida") return nega("Precisa Ser Reconstruída");
  if (atual.estado === "desativada") return nega("Núcleo Desativado");
  if (aguardandoProximoTurno(sessao, atual)) return nega("Aguarda o Próximo Turno");
  /* OS COMPOSTOS (2026-10-01, Etapa 9). Quem está dentro de um composto ativo não
     entra sozinho, e o composto só entra com todas as componentes livres (nem em
     campo, nem caídas, nem em outro composto, nem perdidas). */
  if (atual.emComposto) return nega(atual.rotuloComposto);
  // "Um Controlador só pode manter 1 Quimera ativa por cena" (Mecânicas).
  const ehQuimera = String(inv.id).startsWith("quimera:");
  if (ehQuimera && sessao?.quimeraDaCena && sessao.quimeraDaCena !== inv.id) return nega("Uma Quimera por Cena");
  for (const cid of Array.isArray(inv.componentesIds) ? inv.componentesIds : []) {
    const c = estadoDaInvocacao(sessao, cid);
    if (c.terminal || c.bloqueadaAteFimDaCena || c.emComposto
      || ["ativa", "quebrada", "recolhida", "desativada"].includes(c.estado)) {
      return nega("Componente Indisponível");
    }
  }
  /* Fantoche Supremo: "você só pode Invocar o seu fantoche supremo uma vez por
     descanso longo" (o botão de descanso é um só, e vale como longo). */
  if ((inv.marcadores ?? []).some((m) => m?.id === "fantoche_supremo") && atual.entradasDesdeDescanso >= 1) {
    return nega("Fantoche Supremo: Uma Vez por Descanso");
  }
  /* "Caso a Invocação seja dissipada voluntariamente, você pode optar por a
     retornar sem pagar o seu custo novamente" (Livro). */
  const voluntaria = atual.estado === "guardada";
  const base = voluntaria ? 0 : Math.max(0, inteiro(inv.custo, 0));
  const partes = voluntaria
    ? [{ label: "Retorno Sem Custo", valor: 0 }]
    : (Array.isArray(inv.fontes?.custo) && inv.fontes.custo.length ? [...inv.fontes.custo] : [{ label: "Custo", valor: base }]);
  /* RESERVA PARA INVOCAÇÃO (E-01, 2026-09-30): "trazer duas invocações com o custo
     reduzido pela metade ou uma invocação sem custo". Reduz o custo DA INVOCAÇÃO,
     e não o que se paga a mais (Autonomia, Sobrecarga). Arredonda para baixo. */
  const reserva = normalizaReserva(sessao?.reservaInvocacao);
  let custoDaInvocacao = base;
  let usaReserva = null;
  if (reserva.modo && reserva.restantes > 0 && base > 0) {
    const reducao = reserva.modo === "gratis" ? base : base - Math.floor(base / 2);
    custoDaInvocacao = base - reducao;
    partes.push({ label: "Reserva para Invocação", valor: -reducao });
    usaReserva = reserva.modo;
  }
  /* As opções marcadas para esta entrada: Autonomia (paga na entrada) e
     Resistência Sobrecarregada (PE a mais, PV máximo a mais em campo).

     ⚠ A AUTONOMIA DA MALDIÇÃO é paga "no início do combate" (Mecânicas), e é o
     `iniciaInvocacoesNoCombate` quem a cobra. Ativada com o combate JÁ correndo,
     a entrada dela é a entrada apropriada (decisão do autor, PV-10), e a
     Autonomia vem junto. */
  const emCombate = inteiro(sessao?.rodada, 0) > 0 || !!sessao?.combate?.ativo;
  let extras = 0;
  let autonomia = false;
  let sobrecargaPv = 0;
  for (const o of inv.opcoesDeUso ?? []) {
    const cobraAgora = o.quando === "entrada" || (o.quando === "inicioCombate" && emCombate);
    if (!atual.opcoesDeEntrada?.[o.id] || !cobraAgora || !Number.isFinite(o.custo)) continue;
    extras += o.custo;
    partes.push({ label: o.nome, valor: o.custo });
    if (o.id === "autonomia") autonomia = true;
    if (o.id === "sobrecarga") sobrecargaPv = Math.max(0, inteiro(o.pv, 0));
  }
  const total = custoDaInvocacao + extras;
  const custo = { partes, total };
  const disponivel = Math.max(0, inteiro(sessao?.peAtual, 0)) + peTempTotal(sessao);
  if (total > disponivel) return nega("PE Insuficiente", custo);
  return {
    permitida: true, motivo: null, verbo,
    via: voluntaria ? "retornoVoluntario" : usaReserva ? "reserva" : via,
    contaComoInvocar: true, custo, pvInicial: pvInicialDe(atual, inv.pv),
    usaReserva, autonomia, sobrecargaPv,
    /* O Corpo com CL 0 "dura" zero rodadas: ativado com o combate correndo, a
       manutenção já vale para esta rodada. */
    manutencaoImediata: !!inv.duracao && emCombate && inteiro(inv.duracao.rodadas, 0) <= 0,
    /* Os compostos: quem vai dentro, a Quimera da cena e a Horda de um líder que
       liderou outra dissipada neste combate (metade do PV máximo). */
    componentes: Array.isArray(inv.componentesIds) ? [...inv.componentesIds] : [],
    quimeraDaCena: ehQuimera ? inv.id : null,
    pvMaxMetade: !!inv.horda && (sessao?.lideresDeHordaDissolvida ?? []).includes(inv.liderId),
  };
}

/** Grava a entrada já calculada: gasta o PE (casca primeiro) e põe em campo. */
export function entraEmCampo(sessao, invId, entrada) {
  if (!invId || !entrada?.permitida) return sessao;
  let pago = gastaPe(sessao, entrada.custo?.total ?? 0);
  // A Reserva gasta uma entrada: a "Sem Custo" acaba nela, e a "pela Metade" vale para duas.
  if (entrada.usaReserva) {
    const r = normalizaReserva(pago.reservaInvocacao);
    const restantes = Math.max(0, r.restantes - 1);
    pago = { ...pago, reservaInvocacao: { ...r, restantes, modo: restantes ? r.modo : null } };
  }
  const atual = linhaDaInvocacao(sessao, invId);
  if (entrada.quimeraDaCena) pago = { ...pago, quimeraDaCena: entrada.quimeraDaCena };
  return comInvocacao(pago, invId, {
    estado: "ativa",
    aguardaAteTurno: null,
    // A Horda com metade do PV máximo nasce CHEIA dele: o `null` é o máximo novo.
    pvAtual: entrada.pvMaxMetade ? null : entrada.pvInicial,
    componentes: Array.isArray(entrada.componentes) ? entrada.componentes : [],
    membrosAtivos: null,
    pvMaxMetade: !!entrada.pvMaxMetade,
    metadePerdida: false,
    ultimaEntrada: { via: entrada.via, rodada: inteiro(sessao.rodada, 0), custo: entrada.custo?.total ?? 0 },
    autonomia: !!entrada.autonomia,
    sobrecargaPv: Math.max(0, inteiro(entrada.sobrecargaPv, 0)),
    opcoesDeEntrada: {},
    entradasDesdeDescanso: atual.entradasDesdeDescanso + 1,
    rodadasAtiva: 0,
    manutencaoPendente: !!entrada.manutencaoImediata,
  });
}

/** Marca ou desmarca uma opção do Controlador para a PRÓXIMA entrada desta
    invocação (Autonomia, Resistência Sobrecarregada). Quem cobra é a entrada. */
export function alternaOpcaoDeEntrada(sessao, invId, opcaoId, ligado) {
  if (!opcaoId) return sessao;
  const atual = linhaDaInvocacao(sessao, invId);
  const opcoesDeEntrada = { ...atual.opcoesDeEntrada };
  if (ligado) opcoesDeEntrada[opcaoId] = true;
  else delete opcoesDeEntrada[opcaoId];
  return comInvocacao(sessao, invId, { opcoesDeEntrada });
}

/**
 * Usa a Reserva para Invocação (Controlador 10°): "Uma vez por descanso curto,
 * você pode optar por usar a ação Invocar para trazer duas invocações com o custo
 * reduzido pela metade ou uma invocação sem custo". `modo` é "metade" (vale para
 * as duas próximas entradas) ou "gratis" (vale para a próxima). Uma vez por
 * descanso: depois de usada, só o descanso a devolve.
 */
export function ativaReservaInvocacao(sessao, modo) {
  const r = normalizaReserva(sessao?.reservaInvocacao);
  if (r.usada || (modo !== "metade" && modo !== "gratis")) return sessao;
  return { ...sessao, reservaInvocacao: { usada: true, modo, restantes: modo === "metade" ? 2 : 1 } };
}

/** Invoca ou ativa pela mesa, com o custo e as regras da resolvida. */
export function invocaNaMesa(sessao, derived, invId, opcoes = {}) {
  const inv = invocacaoDaMesa(derived, invId);
  return entraEmCampo(sessao, invId, entradaDaInvocacao(sessao, inv, opcoes));
}

/**
 * Tira de campo por vontade. Fica GUARDADA, com o PV que tinha: dissipar não
 * zera nada, e quem não dissipa (Marionete, Corpo, Maldição) fica fora de
 * combate do mesmo jeito. Os auxílios e a casca de PV caem: bônus que sobrevive
 * à fonte é bug com cara de número.
 */
export function saiDeCampo(sessao, invId) {
  const atual = estadoDaInvocacao(sessao, invId);
  if (atual.estado !== "ativa") return sessao;
  // O componente de um Mecha não sai sozinho: quem desfaz é o Separar.
  if (atual.emComposto === "mecha") return sessao;
  if (invId === "mecha") return separaMecha(sessao);
  /* "Uma Horda só pode ser dissipada voluntariamente no final do combate"
     (Livro). Com o combate correndo, o botão é recusado, e a Horda sai pela queda. */
  if (String(invId).startsWith("horda:")) {
    if (emCombateNaSessao(sessao)) return sessao;
    return comInvocacao(sessao, invId, COMPOSTO_DESFEITO);
  }
  // O Shikigami de Técnica Máxima dissipado solta a recarga dela (2026-10-08).
  return soltaRecargasDaInvocacao(comInvocacao(sessao, invId, {
    estado: "guardada", auxilios: {}, pvTempFontes: {}, auras: {}, forma: null, autonomia: false, sobrecargaPv: 0, frenesi: false,
    rodadasAtiva: 0, manutencaoPendente: false,
    // A Quimera (e o grupo de núcleos) guardados soltam as componentes.
    componentes: [],
  }), invId);
}

/** O combate está correndo: a rodada saiu do zero ou o Encontro o abriu. */
export const emCombateNaSessao = (sessao) => usandoEmMesa(sessao) || inteiro(sessao?.rodada, 0) > 0 || !!sessao?.combate?.ativo;

/* ============================================================ */
/* OS COMPOSTOS NA MESA (2026-10-01, Etapa 9)                    */
/* ============================================================ */

/** Uma componente cai (dissipada pela regra do tipo dela) ou é exorcizada (o
    excedente acima do máximo, que também segue o tipo: a Técnica conta o
    exorcismo, a Marionete é destruída). */
function quedaDoComponente(sessao, m, exorciza = false) {
  if (!m?.id) return sessao;
  const atual = linhaDaInvocacao(sessao, m.id);
  if (ESTADOS_TERMINAIS.has(atual.estado)) return sessao;
  const max = Math.max(0, inteiro(m.pv, 0));
  const queda = transicaoDeQueda(m.regras, atual, exorciza ? -(max + 1) : 0, max, false);
  return queda ? comInvocacao(sessao, m.id, queda) : sessao;
}

/**
 * Dano numa HORDA (Livro, "Criando Hordas"):
 *   "Quando uma horda chega a metade dos seus pontos de vida máximos, ela perde
 *    metade dos seus membros, iniciando pelos de grau menor" (os que saem são
 *    dissipados pela regra do tipo de cada um);
 *   "Caso o dano que ela receba seja metade da vida máxima da horda, ultrapassando
 *    o limiar de metade da vida, toda Invocação que fosse ser dissipada é
 *    exorcizada".
 * A 0 PV a Horda acaba: o líder e os membros que sobraram caem pelo tipo (e são
 * exorcizados com o excedente acima do máximo), e o líder fica marcado, porque a
 * Horda foi dissipada durante o combate.
 */
function aplicaDanoHorda(sessao, h, bruto) {
  const dano = Math.max(0, inteiro(bruto, 0));
  if (!dano) return sessao;
  const atual = estadoDaInvocacao(sessao, h.id);
  if (atual.estado !== "ativa") return sessao;
  const max = Math.max(0, inteiro(h.pv, 0));
  const pv = atual.pvAtual ?? max;
  const { fontes, sobrou } = drenaPvTemp(atual.pvTempFontes, dano);
  const restante = pv - sobrou;
  const metade = Math.floor(max / 2);
  const membros = Array.isArray(h.membrosDetalhe) ? h.membrosDetalhe : [];
  let ativos = atual.membrosAtivos ?? membros.map((m) => m.id);
  let out = sessao;
  const parcial = { pvTempFontes: fontes, pvAtual: restante };
  if (!atual.metadePerdida && pv > metade && restante <= metade) {
    const exorciza = sobrou >= metade;
    const saem = membrosQueSaemDaMesa(membros.filter((m) => ativos.includes(m.id)));
    for (const id of saem) out = quedaDoComponente(out, membros.find((m) => m.id === id), exorciza);
    ativos = ativos.filter((id) => !saem.includes(id));
    Object.assign(parcial, { membrosAtivos: ativos, metadePerdida: true });
  }
  if (restante > 0) return comInvocacao(out, h.id, parcial);
  const passou = -restante > max;
  out = quedaDoComponente(out, { id: h.liderId, regras: h.regras, pv: h.liderPv }, passou);
  for (const id of ativos) out = quedaDoComponente(out, membros.find((m) => m.id === id), passou);
  out = { ...out, lideresDeHordaDissolvida: [...new Set([...(out.lideresDeHordaDissolvida ?? []), h.liderId])] };
  return comInvocacao(out, h.id, COMPOSTO_DESFEITO);
}

/** Os membros que saem na metade da vida: metade, para baixo, do menor grau para
    o maior, e no mesmo grau o último que entrou. Mesma conta do
    `membrosQueSaem` do resolvedor, que a sessão não pode importar. */
function membrosQueSaemDaMesa(ativos) {
  const n = Math.floor(ativos.length / 2);
  return ativos
    .map((m, i) => ({ id: m.id, rank: m.rank ?? 0, i }))
    .sort((a, b) => a.rank - b.rank || b.i - a.i)
    .slice(0, n)
    .map((m) => m.id);
}

/**
 * Dano na QUIMERA: segue a do Shikigami, e a queda chega às componentes
 * (Mecânicas): "Caso ela seja exorcizada, os Shikigamis que são seus componentes
 * não são exorcizados, mas não poderão ser invocados novamente durante a mesma
 * cena. Se ela for dissipada, as regras comuns se aplicam a todos os seus
 * componentes."
 */
function aplicaDanoQuimera(sessao, q, bruto) {
  const antes = linhaDaInvocacao(sessao, q.id);
  /* A Quimera de Maldições (addon, 2026-10-14) cai pela regra da Maldição: a 0 PV
     ela é exorcizada, e as componentes ficam presas até o fim da cena ("Caso ela
     seja exorcizada [...]"). A de Shikigamis segue dissipando. */
  const regras = regrasDoTipoValor(q.familia === "maldicao" ? "maldicao" : "shikigami");
  let out = aplicaDanoInvocacao(sessao, q.id, bruto, q.pv, regras);
  const depois = linhaDaInvocacao(out, q.id);
  if (antes.estado !== "ativa" || depois.estado === "ativa") return out;
  const componentes = antes.componentes.length ? antes.componentes : (q.componentesIds ?? []);
  for (const cid of componentes) {
    const c = linhaDaInvocacao(out, cid);
    if (ESTADOS_TERMINAIS.has(c.estado)) continue;
    out = ESTADOS_TERMINAIS.has(depois.estado)
      ? comInvocacao(out, cid, { bloqueadaAteFimDaCena: true })
      : comInvocacao(out, cid, { estado: "dissipada", pvAtual: 0, retorno: 0.5 });
  }
  return comInvocacao(out, q.id, { componentes: [] });
}

/**
 * Dano no MECHA (Mecânicas): a casca é o PV da Marionete menor, e "Se o PV
 * Temporário acabar, a Marionete com menor PV é quebrada e suas Ações e
 * Características são desativadas". "Todas as regras de Marionete são aplicadas
 * normalmente": a 0 PV a maior quebra também, e o Mecha se desfaz.
 */
function aplicaDanoMecha(sessao, derived, mecha, bruto) {
  const antes = linhaDaInvocacao(sessao, "mecha");
  if (antes.estado !== "ativa") return sessao;
  const cascaAntes = antes.pvTempFontes?.[FONTE_PV_MECHA] ?? 0;
  let out = aplicaDanoInvocacao(sessao, "mecha", bruto, mecha.pv, regrasDoTipoValor("marionete"));
  const depois = linhaDaInvocacao(out, "mecha");
  const comp = (id) => {
    const r = invocacaoDaMesa(derived, id);
    return r ? { id, regras: r.regras, pv: r.pv } : null;
  };
  if (!antes.menorQuebrada && cascaAntes > 0 && (depois.pvTempFontes?.[FONTE_PV_MECHA] ?? 0) <= 0) {
    out = quedaDoComponente(out, comp(antes.menorId), false);
    out = comInvocacao(out, "mecha", { menorQuebrada: true });
  }
  if (depois.estado === "ativa") return out;
  const destruido = ESTADOS_TERMINAIS.has(depois.estado);
  out = quedaDoComponente(out, comp(antes.maiorId), destruido);
  return comInvocacao(out, "mecha", COMPOSTO_DESFEITO);
}

/**
 * O DANO NA MESA, por quem leva: a Horda, a Quimera e o Mecha têm regra própria
 * de queda, e o resto é a invocação comum pela regra do tipo. É o escritor que a
 * Ficha e o Encontro chamam.
 */
export function aplicaDanoNaMesa(sessao, derived, invId, bruto) {
  const inv = invocacaoDaMesa(derived, invId);
  if (!inv) return sessao;
  if (inv.horda) return aplicaDanoHorda(sessao, inv, bruto);
  if (inv.mecha) return aplicaDanoMecha(sessao, derived, inv, bruto);
  if (String(invId).startsWith("quimera:")) return aplicaDanoQuimera(sessao, inv, bruto);
  return aplicaDanoInvocacao(sessao, invId, bruto, inv.pv, inv.regras);
}

/**
 * Pode formar o Mecha com estas duas? (Mecânicas, "Criando Mechas"): 5 níveis em
 * Controlador (o real, DA-13), duas Marionetes ativas, do mesmo tamanho e maiores
 * que o Controlador (o tamanho que a ficha já deriva, PV-19), e nenhum Mecha
 * ativo. A adjacência é de mesa. Devolve `{ permitido, motivo, maiorId, menorId }`.
 */
export function mechaPermitido(sessao, derived, idA, idB) {
  const nega = (motivo) => ({ permitido: false, motivo, maiorId: null, menorId: null });
  if ((derived?.invocacoes?.nivelControladorReal ?? 0) < 5) return nega("Pede 5 Níveis de Controlador");
  if (linhaDaInvocacao(sessao, "mecha").estado === "ativa") return nega("Já Há um Mecha");
  if (!idA || !idB || idA === idB) return nega("Escolha Duas Marionetes");
  const a = invocacaoDaMesa(derived, idA);
  const b = invocacaoDaMesa(derived, idB);
  if (!a || !b || a.regras?.familia !== "marionete" || b.regras?.familia !== "marionete") return nega("Só Marionetes");
  for (const id of [idA, idB]) {
    const e = estadoDaInvocacao(sessao, id);
    if (e.estado !== "ativa" || e.emComposto) return nega("As Duas Precisam Estar Ativas");
  }
  if (a.tamanho !== b.tamanho) return nega("Tamanhos Diferentes");
  const ordem = (v) => AFTY_TAMANHOS.findIndex((x) => x.value === v);
  if (ordem(a.tamanho) <= ordem(derived?.tamanho ?? "medio")) return nega("Precisam Ser Maiores que o Controlador");
  const [maior, menor] = (b.pv > a.pv) ? [b, a] : [a, b];
  return { permitido: true, motivo: null, maiorId: maior.id, menorId: menor.id };
}

/**
 * Forma o Mecha (Ação Bônus): "O PV de um Mecha é igual a maior PV de seus
 * componentes com o menor PV sendo utilizada como PV Temporário". O PV atual de
 * cada uma vai junto: a maior dá o PV do Mecha, e a menor, a casca. As duas
 * seguem ativas, e é assim que o Mecha "conta como duas Invocações em campo".
 */
export function formaMecha(sessao, derived, idA, idB) {
  const p = mechaPermitido(sessao, derived, idA, idB);
  if (!p.permitido) return sessao;
  const maior = invocacaoDaMesa(derived, p.maiorId);
  const menor = invocacaoDaMesa(derived, p.menorId);
  const casca = Math.max(0, inteiro(linhaDaInvocacao(sessao, p.menorId).pvAtual ?? menor.pv, 0));
  return comInvocacao(sessao, "mecha", {
    ...COMPOSTO_DESFEITO,
    estado: "ativa",
    pvAtual: linhaDaInvocacao(sessao, p.maiorId).pvAtual ?? maior.pv,
    pvTempFontes: { [FONTE_PV_MECHA]: casca },
    componentes: [p.maiorId, p.menorId],
    maiorId: p.maiorId,
    menorId: p.menorId,
    ultimaEntrada: { via: "mecha", rodada: inteiro(sessao.rodada, 0), custo: 0 },
  });
}

/** Separa o Mecha (Ação Bônus): "A Marionete com maior PV tem sua vida igualizada
    aos do Mecha, enquanto a com menor PV fica com sua vida igualizada aos PVs
    Temporários". A menor que já quebrou continua quebrada. */
export function separaMecha(sessao) {
  const m = linhaDaInvocacao(sessao, "mecha");
  if (m.estado !== "ativa" || !m.maiorId) return sessao;
  let out = comInvocacao(sessao, m.maiorId, { pvAtual: m.pvAtual });
  if (!m.menorQuebrada && m.menorId) {
    out = comInvocacao(out, m.menorId, { pvAtual: Math.max(0, inteiro(m.pvTempFontes?.[FONTE_PV_MECHA], 0)) });
  }
  return comInvocacao(out, "mecha", COMPOSTO_DESFEITO);
}

/** Troca o núcleo ativo de um Corpo de Múltiplos Núcleos (Ação Simples): "a
    Invocação muda sua ficha para o núcleo desativado, porém mantém o PV atual". */
export function trocaNucleo(sessao, derived, mesaId) {
  const g = invocacaoDaMesa(derived, mesaId);
  if (!Array.isArray(g?.nucleos) || g.nucleos.length < 2) return sessao;
  const atual = linhaDaInvocacao(sessao, mesaId).nucleoAtivo ?? g.nucleoAtivo;
  const outro = g.nucleos.find((n) => n.id !== atual)?.id;
  return outro ? comInvocacao(sessao, mesaId, { nucleoAtivo: outro }) : sessao;
}

/**
 * Paga a manutenção do Corpo Amaldiçoado nesta rodada: "Você pode mantê-los
 * ativos após isso gastando 1 de PE, caso eles sejam de Quarto a Segundo Grau,
 * ou 2 de PE, caso eles sejam de Primeiro a Grau Especial por rodada"
 * (Mecânicas). `custo` vem da resolvida (`duracao.manutencao`). Sem PE, nada
 * muda, e a próxima rodada o tira de campo.
 */
export function pagaManutencaoCorpo(sessao, invId, custo) {
  const atual = linhaDaInvocacao(sessao, invId);
  const pe = Math.max(0, inteiro(custo, 0));
  if (atual.estado !== "ativa" || !atual.manutencaoPendente) return sessao;
  if (pe > Math.max(0, inteiro(sessao?.peAtual, 0)) + peTempTotal(sessao)) return sessao;
  return comInvocacao(gastaPe(sessao, pe), invId, { manutencaoPendente: false });
}

/** O Corpo que acabou a duração sem manutenção sai de campo com o PV que tinha.
    Ele não dissipa (o tipo não deixa): só deixa de estar ativo. */
const corpoSemManutencao = {
  estado: "fora", auxilios: {}, pvTempFontes: {}, auras: {}, forma: null, autonomia: false, sobrecargaPv: 0,
  rodadasAtiva: 0, manutencaoPendente: false,
};

/**
 * A virada de rodada das invocações (2026-09-30, Etapa 8). Só o Corpo
 * Amaldiçoado conta rodadas: com a duração (CL rodadas) vencida, a rodada nova
 * pede a manutenção, e a que passou sem ela o tira de campo. Pura.
 */
function avancaInvocacoesNaRodada(sessao, derived) {
  let out = sessao;
  for (const inv of invocacoesDaMesa(derived)) {
    if (!inv?.duracao) continue;
    const atual = linhaDaInvocacao(out, inv.id);
    if (atual.estado !== "ativa") continue;
    if (atual.manutencaoPendente) {
      out = comInvocacao(out, inv.id, corpoSemManutencao);
      continue;
    }
    const rodadasAtiva = atual.rodadasAtiva + 1;
    out = comInvocacao(out, inv.id, {
      rodadasAtiva, manutencaoPendente: rodadasAtiva >= Math.max(0, inteiro(inv.duracao.rodadas, 0)),
    });
  }
  return out;
}

/**
 * O combate começou com invocações em campo (2026-09-30, Etapa 8). "Uma Invocação
 * que comece o combate já ativada ou invocada é considerada como se tivesse
 * acabado de ser invocada ou ativada para Habilidades de Especialização como
 * 'Autonomia'" (Mecânicas). Então:
 *   - a Autonomia marcada e ainda não paga é cobrada agora (é a hora da
 *     Maldição: "devem ser pagos no início do combate"), se o PE cobrir;
 *   - a contagem de rodadas do Corpo começa do zero.
 */
function iniciaInvocacoesNoCombate(sessao, derived, registro = null) {
  /* A CENA NOVA (2026-10-01, Etapa 9): a Quimera da cena e os líderes de Horda
     dissipada zeram, as componentes bloqueadas "durante a mesma cena" voltam, e a
     Quimera ou a Horda que acabaram na cena anterior podem ser formadas de novo. */
  const linhas = {};
  for (const [id, e] of Object.entries(sessao?.invocacoes || {})) {
    linhas[id] = ehCompostoQueSeDesfaz(id) && ESTADOS_TERMINAIS.has(estadoDaLinha(e))
      ? comBooleanos({ ...e, ...COMPOSTO_DESFEITO, bloqueadaAteFimDaCena: false })
      : (e?.bloqueadaAteFimDaCena ? { ...e, bloqueadaAteFimDaCena: false } : e);
  }
  let out = { ...sessao, invocacoes: linhas, quimeraDaCena: null, lideresDeHordaDissolvida: [] };
  for (const inv of invocacoesDaMesa(derived)) {
    const atual = linhaDaInvocacao(out, inv.id);
    if (atual.estado !== "ativa") continue;
    // Com CL 0, o Corpo já pede a manutenção na primeira rodada.
    const parcial = {
      rodadasAtiva: 0,
      manutencaoPendente: !!inv.duracao && inteiro(inv.duracao.rodadas, 0) <= 0,
    };
    const auto = (inv.opcoesDeUso ?? []).find((o) => o.id === "autonomia" && Number.isFinite(o.custo));
    const disponivel = Math.max(0, inteiro(out?.peAtual, 0)) + peTempTotal(out);
    if (auto && atual.opcoesDeEntrada?.autonomia && !atual.autonomia && auto.custo <= disponivel) {
      const antesDePagar = out;
      out = gastaPe(out, auto.custo);
      registro?.pagou.push({ id: `autonomia:${inv.id}`, nome: `Autonomia${inv.nome ? ` · ${inv.nome}` : ""}`, valor: auto.custo, ...divisaoDoPagamento(antesDePagar, out) });
      const opcoesDeEntrada = { ...atual.opcoesDeEntrada };
      delete opcoesDeEntrada.autonomia;
      Object.assign(parcial, {
        autonomia: true, opcoesDeEntrada,
        ultimaEntrada: { via: "inicioCombate", rodada: inteiro(out.rodada, 0), custo: auto.custo },
      });
    }
    out = comInvocacao(out, inv.id, parcial);
  }
  return out;
}

/** Marionete quebrada recolhida (Ação Bônus): deixa de ocupar vaga em campo. */
export function recolheInvocacao(sessao, invId) {
  const atual = estadoDaInvocacao(sessao, invId);
  if (atual.estado !== "quebrada") return sessao;
  return comInvocacao(sessao, invId, { estado: "recolhida" });
}

/** Marionete reconstruída (Ação Comum e teste de Ofício, rolados na mesa): volta
    a poder ser ativada, com a fração da queda (½ na 1ª, ¼ na 2ª). */
export function reconstroiInvocacao(sessao, invId, pvMax) {
  const atual = estadoDaInvocacao(sessao, invId);
  if (atual.estado !== "quebrada" && atual.estado !== "recolhida") return sessao;
  const max = Math.max(0, inteiro(pvMax, 0));
  return comInvocacao(sessao, invId, {
    estado: "fora", pvAtual: Math.floor(max * (atual.retorno ?? 0.5)), retorno: null,
  });
}

/**
 * COMPATIBILIDADE: o verbo de antes, que liga e desliga sem cobrar PE. A mesa usa
 * `invocaNaMesa` e `saiDeCampo`. Fica para quem ainda chama o antigo.
 */
export function poeInvocacaoEmCampo(sessao, invId, emCampo, pvMax = 0) {
  if (!emCampo) return saiDeCampo(sessao, invId);
  const atual = estadoDaInvocacao(sessao, invId);
  if (ESTADOS_TERMINAIS.has(atual.estado) || atual.estado === "ativa") return sessao;
  return comInvocacao(sessao, invId, { estado: "ativa", pvAtual: pvInicialDe(atual, pvMax) });
}

/** Liga ou desliga UM auxílio daquela invocação. */
export function alternaAuxilioInvocacao(sessao, invId, acaoId, ligado) {
  if (!acaoId) return sessao;
  const atual = estadoDaInvocacao(sessao, invId);
  const auxilios = { ...atual.auxilios };
  if (ligado) auxilios[acaoId] = true;
  else delete auxilios[acaoId];
  /* Ligar um auxílio de quem está fora de campo TRAZ a invocação ao campo, sem
     cobrar (é o atalho de mesa de antes). Só vale para quem pode voltar: morta,
     quebrada ou desativada não liga nada. */
  const podeVoltar = !ESTADOS_TERMINAIS.has(atual.estado)
    && !["quebrada", "recolhida", "desativada"].includes(atual.estado);
  if (ligado && atual.estado !== "ativa" && !podeVoltar) return sessao;
  // O atalho de mesa também respeita a espera do retorno (p.257).
  if (ligado && aguardandoProximoTurno(sessao, atual)) return sessao;
  return comInvocacao(sessao, invId, ligado && atual.estado !== "ativa"
    ? { auxilios, estado: "ativa", aguardaAteTurno: null }
    : { auxilios });
}

/** Liga ou desliga o dono numa Aura desta invocação (2026-09-30). O app não tem
    posição: é a mesa que diz que o dono está a 4,5 m. Ver `aurasLigadasDa`. */
export function alternaAuraInvocacao(sessao, invId, caracId, ligado) {
  if (!caracId) return sessao;
  const atual = linhaDaInvocacao(sessao, invId);
  const auras = { ...atual.auras };
  if (ligado) auras[caracId] = true;
  else delete auras[caracId];
  return comInvocacao(sessao, invId, { auras });
}

/** O Frenesi da Invocação ligado ou desligado (CX6). Só quem está em campo entra em frenesi. A regra de uso é de `ficha-controlador.js`. */
export function defineFrenesiInvocacao(sessao, invId, ligado) {
  const atual = linhaDaInvocacao(sessao, invId);
  if (ligado && atual.estado !== "ativa") return sessao;
  return comInvocacao(sessao, invId, { frenesi: !!ligado });
}

/** A virada da rodada apaga o Frenesi de toda invocação ("por uma rodada"). */
function semFrenesiDaRodada(sessao) {
  const linhas = sessao?.invocacoes || {};
  if (!Object.values(linhas).some((e) => e?.frenesi)) return sessao;
  return { ...sessao, invocacoes: Object.fromEntries(Object.entries(linhas).map(([id, e]) => [id, e?.frenesi ? comBooleanos({ ...e, frenesi: false }) : e])) };
}

/** A Bem Treinada em tarefa (ou não). */
export function defineEmTarefa(sessao, invId, emTarefa) {
  return comInvocacao(sessao, invId, { emTarefa: !!emTarefa });
}

/**
 * Liga ou desliga a Forma de Arma ou de Armadura (Ação Simples). ⚠ A invocação
 * NÃO SAI DE CAMPO: "Enquanto em Forma de Arma, ela ainda conta como uma Invocação
 * em Campo e pode ser alvo de ataques" (Adicionais). Só quem está em campo muda
 * de forma.
 */
export function defineFormaInvocacao(sessao, invId, forma) {
  const atual = linhaDaInvocacao(sessao, invId);
  if (atual.estado !== "ativa") return sessao;
  return comInvocacao(sessao, invId, { forma: forma === "arma" || forma === "armadura" ? forma : null });
}

/**
 * O dano que o dono recebe vestindo a Forma de Armadura (2026-09-30): "caso você
 * receba o dano de um ataque sua armadura recebe a metade do dano. Caso receba um
 * ataque crítico, ambos recebem o dano completo". Pura: devolve quanto vai para
 * cada um, e quem aplica é a mesa.
 */
export function divideDanoComArmadura(dano, critico = false) {
  const total = Math.max(0, inteiro(dano, 0));
  if (critico) return { dono: total, armadura: total };
  const armadura = Math.floor(total / 2);
  return { dono: total - armadura, armadura };
}

/**
 * Dano numa invocação. A casca dela come primeiro, igual à do dono, e o que
 * chega a zero segue a regra do TIPO (`transicaoDeQueda`).
 *
 * ⚠ A LISTA NÃO É MEXIDA AQUI (decisão do autor, 2026-09-30): morte permanente é
 * estado, e remover a ficha é ação manual no criador.
 */
export function aplicaDanoInvocacao(sessao, invId, bruto, pvMax, regras = null) {
  const dano = Math.max(0, inteiro(bruto, 0));
  if (!dano) return sessao;
  const max = Math.max(0, inteiro(pvMax, 0));
  const atual = estadoDaInvocacao(sessao, invId);
  if (ESTADOS_TERMINAIS.has(atual.estado)) return sessao;
  const pv = atual.pvAtual ?? max;
  const { fontes, sobrou } = drenaPvTemp(atual.pvTempFontes, dano);
  const restante = pv - sobrou;
  if (restante > 0) return comInvocacao(sessao, invId, { pvTempFontes: fontes, pvAtual: restante });
  const queda = transicaoDeQueda(regras, atual, restante, max, pv <= 0);
  /* "Quando um shikigami é dissipado, ele pode ser invocado novamente no seu próximo turno" (Livro p.257). Só a queda de quem estava em
     campo e só dentro do combate: fora dele não há turno para esperar. Ver `aguardandoProximoTurno`. */
  const aguarda = atual.estado === "ativa" && queda.estado === "dissipada" && emCombateNaSessao(sessao)
    ? { aguardaAteTurno: usoDe(sessao).acoes.turno + 1 } : {};
  return comInvocacao(sessao, invId, { pvTempFontes: fontes, ...queda, ...aguarda });
}

/**
 * A cura que o tipo aceita, pela fonte: "comum" ou "er" (Energia Reversa). A
 * Marionete não se cura de forma nenhuma ("Marionetes não podem ser curadas de
 * nenhuma forma"), e a Maldição não se cura por ER (Mecânicas). Pura, para a tela
 * desenhar o botão travado com o mesmo critério do escritor.
 */
export function curaPermitida(regras, fonte = "comum") {
  const cura = regrasOuPadrao(regras).cura ?? { comum: true, er: true };
  return fonte === "er" ? !!cura.er : !!cura.comum;
}

/** Cura numa invocação. Nunca passa do máximo. O Corpo desativado curado acima
    de 0 volta a funcionar (Mecânicas: "só podendo ser reativado ao ser curado
    acima de 0"). Morte permanente não se cura, e a fonte que o tipo recusa
    (`curaPermitida`) não cura nada. */
export function aplicaCuraInvocacao(sessao, invId, bruto, pvMax, regras = null, fonte = "comum") {
  const cura = Math.max(0, inteiro(bruto, 0));
  if (!cura) return sessao;
  if (!curaPermitida(regras, fonte)) return sessao;
  const max = Math.max(0, inteiro(pvMax, 0));
  const atual = estadoDaInvocacao(sessao, invId);
  if (ESTADOS_TERMINAIS.has(atual.estado)) return sessao;
  const pvAtual = entre((atual.pvAtual ?? max) + cura, -max, max);
  const reativa = atual.estado === "desativada" && pvAtual > 0 && regrasOuPadrao(regras).aZero === "desativada";
  return comInvocacao(sessao, invId, reativa ? { pvAtual, estado: "ativa" } : { pvAtual });
}

/**
 * Escreve o PV ou a Integridade da invocação direto, pelo campo da barra.
 *
 * ⚠ ESCREVER ZERO NO PV FAZ ELA CAIR IGUAL, pela regra do tipo: o campo da barra e
 * os botões de passo são duas portas para o mesmo fato. O que NÃO acontece por
 * aqui é o excedente: um valor absoluto não tem excedente nenhum.
 */
export function defineVitalInvocacao(sessao, invId, qual, valor, max, regras = null) {
  const teto = Math.max(0, inteiro(max, 0));
  const atual = estadoDaInvocacao(sessao, invId);
  if (qual === "alma") {
    // A Marionete é imune a dano na alma, e não tem Integridade para escrever.
    if (regrasOuPadrao(regras).alma === "nenhuma") return sessao;
    return comInvocacao(sessao, invId, { almaAtual: entre(inteiro(valor, 0), 0, teto) });
  }
  if (ESTADOS_TERMINAIS.has(atual.estado)) return sessao;
  const r = regrasOuPadrao(regras);
  const piso = r.aZero === "desativada" ? -teto : 0;
  const pv = entre(inteiro(valor, 0), piso, teto);
  if (pv > 0) {
    const reativa = atual.estado === "desativada";
    return comInvocacao(sessao, invId, reativa ? { pvAtual: pv, estado: "ativa" } : { pvAtual: pv });
  }
  const jaCaida = (atual.pvAtual ?? teto) <= 0;
  return comInvocacao(sessao, invId, transicaoDeQueda(r, atual, pv, teto, jaCaida) ?? { pvAtual: pv });
}

/** Marionetes danificadas que podem receber o reparo completo do descanso. */
export function marionetesParaReparo(sessao, derived) {
  const mesa = separaMecha(sessao);
  return (derived?.invocacoes?.lista ?? []).filter((inv) => {
    if ((inv.regras?.familia ?? inv.familia) !== "marionete") return false;
    const e = estadoDaInvocacao(mesa, inv.id);
    return !e.terminal && (e.quedas > 0 || e.pvAtual != null && e.pvAtual < inv.pv
      || e.estado === "quebrada" || e.estado === "recolhida");
  });
}

/**
 * O descanso devolve os recursos do dono e das outras invocações.
 * A Marionete escolhida é reparada completamente, com as quedas zeradas
 * (autor, 2026-10-03). As demais conservam PV, quedas, retorno e estado.
 * Quem estava em campo continua em campo. Morte permanente não volta.
 */
function descansaInvocacoes(invocacoes, derived, marioneteId) {
  const marionetes = new Set((derived?.invocacoes?.lista ?? [])
    .filter((inv) => (inv.regras?.familia ?? inv.familia) === "marionete").map((inv) => inv.id));
  const out = {};
  for (const [id, e] of Object.entries(invocacoes || {})) {
    /* A Horda, a Quimera e o Mecha se DESFAZEM no descanso (2026-10-01, Etapa
       9): a cena acabou, e quem estava dentro volta a ser uma invocação comum. */
    if (ehCompostoQueSeDesfaz(id)) {
      out[id] = comBooleanos({ ...e, ...COMPOSTO_DESFEITO, almaAtual: null, bloqueadaAteFimDaCena: false, opcoesDeEntrada: {}, entradasDesdeDescanso: 0 });
      continue;
    }
    const estado = ESTADO_VALIDO.has(e?.estado) ? e.estado : estadoLegado(e);
    const terminal = ESTADOS_TERMINAIS.has(estado);
    const preservar = marionetes.has(id) && (terminal || id !== marioneteId);
    const linha = linhaDaInvocacao({ invocacoes }, id);
    out[id] = comBooleanos({
      ...e,
      estado: preservar || terminal || estado === "ativa" ? estado : "fora",
      pvAtual: preservar ? linha.pvAtual : null, almaAtual: null, pvTempFontes: {}, auxilios: {},
      retorno: preservar ? linha.retorno : null, quedas: preservar ? linha.quedas : 0,
      exorcismos: 0, bloqueadaAteFimDaCena: false,
      auras: {}, forma: null, emTarefa: false,
      opcoesDeEntrada: {}, entradasDesdeDescanso: 0,
      rodadasAtiva: 0, manutencaoPendente: false, aguardaAteTurno: null, frenesi: false,
    });
  }
  return out;
}

/* ============================================================ */
/* O TITÃ NA MESA                                                 */
/* ============================================================ */
/**
 * `null` numa parte quer dizer CHEIA (mesma convenção do PV de Invocação, ver
 * `normalizaInvocacoesSessao`). `membros` é aparado para o tamanho de HOJE
 * (`titaMembros`, de `derived.titaColosso.membros`): mudar a contagem no
 * criador não deixa lixo de um membro que já não existe, e um membro NOVO
 * nasce cheio.
 */
function normalizaTitaSessao(bruto, titaMembros) {
  const cabeca = bruto?.cabeca == null ? null : Math.max(0, inteiro(bruto.cabeca, 0));
  const brutos = Array.isArray(bruto?.membros) ? bruto.membros : [];
  const n = Math.max(0, Math.trunc(Number(titaMembros) || 0));
  const membros = Array.from({ length: n }, (_, i) => (
    brutos[i] == null ? null : Math.max(0, inteiro(brutos[i], 0))
  ));
  return { cabeca, membros };
}

/** O estado do Titã, com o padrão de quem nunca foi tocado. */
export function estadoTita(sessao) {
  const t = sessao?.tita;
  return { cabeca: t?.cabeca ?? null, membros: Array.isArray(t?.membros) ? t.membros : [] };
}

function comTita(sessao, partial) {
  return { ...sessao, tita: { ...estadoTita(sessao), ...partial } };
}

/** Dano na CABEÇA. Chegar a 0 é a morte do Titã (regra de mesa, ver a nota do
    painel na Ficha). */
export function aplicaDanoTitaCabeca(sessao, bruto, max) {
  const dano = Math.max(0, inteiro(bruto, 0));
  if (!dano) return sessao;
  const teto = Math.max(0, inteiro(max, 0));
  const atual = estadoTita(sessao).cabeca ?? teto;
  return comTita(sessao, { cabeca: entre(atual - dano, 0, teto) });
}

/** Cura na CABEÇA. Nunca passa do máximo. */
export function aplicaCuraTitaCabeca(sessao, bruto, max) {
  const cura = Math.max(0, inteiro(bruto, 0));
  if (!cura) return sessao;
  const teto = Math.max(0, inteiro(max, 0));
  const atual = estadoTita(sessao).cabeca ?? teto;
  return comTita(sessao, { cabeca: entre(atual + cura, 0, teto) });
}

/** Escreve a vida da CABEÇA direto, pelo campo da barra. */
export function defineVitalTitaCabeca(sessao, valor, max) {
  const teto = Math.max(0, inteiro(max, 0));
  return comTita(sessao, { cabeca: entre(inteiro(valor, 0), 0, teto) });
}

const comMembros = (sessao, i, valor) => {
  const membros = [...estadoTita(sessao).membros];
  membros[i] = valor;
  return comTita(sessao, { membros });
};

/** Dano num MEMBRO. Chegar a 0 desabilita a parte (penalidade de membro
    perdido, de mesa: a barra fica marcada, e a regra fica no painel). */
export function aplicaDanoTitaMembro(sessao, i, bruto, max) {
  const dano = Math.max(0, inteiro(bruto, 0));
  if (!dano || i == null) return sessao;
  const teto = Math.max(0, inteiro(max, 0));
  const atual = estadoTita(sessao).membros[i] ?? teto;
  return comMembros(sessao, i, entre(atual - dano, 0, teto));
}

/**
 * Cura num MEMBRO. "Só pode ser curada caso o inimigo possa regenerar membros
 * com seu custo duplicado": o botão não sabe se a criatura regenera, então a
 * regra é lembrete no painel, e não trava aqui (mesma divisão do resto do
 * sistema: o Motor calcula, a mesa decide a condição narrativa).
 */
export function aplicaCuraTitaMembro(sessao, i, bruto, max) {
  const cura = Math.max(0, inteiro(bruto, 0));
  if (!cura || i == null) return sessao;
  const teto = Math.max(0, inteiro(max, 0));
  const atual = estadoTita(sessao).membros[i] ?? teto;
  return comMembros(sessao, i, entre(atual + cura, 0, teto));
}

/** Escreve a vida de UM MEMBRO direto, pelo campo da barra. */
export function defineVitalTitaMembro(sessao, i, valor, max) {
  if (i == null) return sessao;
  const teto = Math.max(0, inteiro(max, 0));
  return comMembros(sessao, i, entre(inteiro(valor, 0), 0, teto));
}

export function carregarSessao(id, derived = null) {
  try {
    const cru = localStorage.getItem(chaveDe(id));
    if (!cru) return sessaoEmBranco(derived);
    return normalizaSessao(JSON.parse(cru), derived);
  } catch {
    return sessaoEmBranco(derived);
  }
}

export function salvarSessao(id, sessao) {
  try {
    localStorage.setItem(chaveDe(id), JSON.stringify({ ...sessao, atualizadoEm: Date.now() }));
    return true;
  } catch {
    // Cota estourada ou armazenamento bloqueado. A Ficha continua funcionando
    // na memória, e o que se perde é a sobrevivência ao recarregar.
    return false;
  }
}

export function limparSessao(id) {
  try {
    localStorage.removeItem(chaveDe(id));
  } catch { /* nada a fazer, e nada a quebrar */ }
}

/* ============================================================ */
/* PV TEMPORÁRIO                                                 */
/* ============================================================ */
/* A casca de PV, gasta ANTES do PV. Era um NÚMERO até 2026-08-26, e virou mapa
   por fonte quando a Guarda Inabalável passou a entregar PV temporário: a regra
   dela diz que a Guarda se quebra com "a perda dos PVs temporários recebidos por
   essa característica", e um número só não sabe de quem era o que se perdeu.

   ⚠ As fontes ACUMULAM, e o total é a SOMA (autor, 2026-08-26). É a diferença
   para o de PE, cujas fontes também somam entre si mas cuja regra de reposição
   ("a mesma fonte topa") é o que mais aparece no dia a dia.

   O canal `pvTemporario` calcula valores para a bancada. Cada efeito com
   concessão na sessão tem seu próprio gatilho, como a virada para o Fluxo. */

/** Sanea o mapa de fontes. Aceita o `pvTempAtual` velho, que era um número. */
function normalizaPvTemp(bruto, legado) {
  const out = {};
  if (bruto && typeof bruto === "object" && !Array.isArray(bruto)) {
    for (const [nome, v] of Object.entries(bruto)) {
      const n = Math.max(0, inteiro(v, 0));
      if (nome && n > 0) out[String(nome)] = n;
    }
  }
  const velho = Math.max(0, inteiro(legado, 0));
  if (velho > 0 && !Object.keys(out).length) out[FONTE_PV_TEMP_LEGADO] = velho;
  return out;
}

/** O total de PV temporário disponível agora. */
export const pvTempTotal = (sessao) =>
  Object.values(sessao?.pvTempFontes ?? {}).reduce((soma, n) => soma + n, 0);

/* Fluxo (Livro p.55): concede no começo de cada rodada. A mesma fonte
   conserva o maior valor entre a concessão nova e o saldo restante. */
function renovaFluxo(sessao, derived) {
  const fluxo = derived?.efeitos?.detalhes?.find((e) =>
    e.origem === "lut_fluxo" && e.canal === "pvTemporario" && !e.suplantado);
  const valor = fluxo?.valor ?? 0;
  if (valor <= (sessao.pvTempFontes?.Fluxo ?? 0)) return sessao;
  return { ...sessao, pvTempFontes: { ...sessao.pvTempFontes, Fluxo: valor } };
}

/* O PV TEMPORÁRIO DADO À MÃO (2026-11-27), pelo controle de Vida Temporária do jogador e da criatura. É uma fonte própria
   do pote, e por isso SOMA com a Guarda, os itens e as habilidades, como todas. Contra ela mesma fica o MAIOR (decisão do
   autor, "Soma, maior e teto"), e o valor dado para na metade do PV máximo (Livro p.366, o mesmo limite do Grimório
   2.5.2). O teto vale para o que é dado: uma reserva antiga não encolhe quando o máximo cai. */
export const FONTE_PV_TEMP_MANUAL = "Ajuste Manual";

export const pvTempManual = (sessao) => Math.max(0, inteiro(sessao?.pvTempFontes?.[FONTE_PV_TEMP_MANUAL], 0));

/** Dá `valor` de PV Temporário à mão. Devolve a MESMA sessão quando nada muda. */
export function darPvTemporarioManual(sessao, valor, hpMax) {
  const novo = Math.min(Math.max(0, inteiro(valor, 0)), limiteDePvTemporario(hpMax));
  if (novo <= pvTempManual(sessao)) return sessao;
  return { ...sessao, pvTempFontes: { ...(sessao.pvTempFontes ?? {}), [FONTE_PV_TEMP_MANUAL]: novo } };
}

/** O aviso de um `darPvTemporarioManual` que não entregou o valor pedido, ou `null`. */
export function avisoDePvTemporarioManual(sessao, valor, hpMax) {
  const pedido = Math.max(0, inteiro(valor, 0));
  if (!pedido) return null;
  const limite = limiteDePvTemporario(hpMax);
  const atual = pvTempManual(sessao);
  if (atual > 0 && Math.min(pedido, limite) <= atual) return `Mantido o Maior: ${atual}`;
  return pedido > limite ? `Limite de Vida Temporária: ${limite}` : null;
}

/** Tira só o que foi dado à mão: as outras fontes ficam. Devolve a MESMA sessão quando não há. */
export function removePvTemporarioManual(sessao) {
  if (sessao?.pvTempFontes?.[FONTE_PV_TEMP_MANUAL] == null) return sessao;
  const { [FONTE_PV_TEMP_MANUAL]: _fora, ...fontes } = sessao.pvTempFontes;
  return { ...sessao, pvTempFontes: fontes };
}

/**
 * Gasta `quanto` da casca de PV. Devolve `{ fontes, sobrou }`.
 *
 * ⚠ A GUARDA VAI PRIMEIRO, e isso é ASSUNÇÃO minha, não regra escrita: o autor
 * disse que a Vida da Guarda soma com as outras cascas e não disse em que ordem
 * o dano as come. A Guarda é a camada de FORA (a criatura a reergue toda rodada,
 * e as outras cascas não voltam), e ela precisa ser alcançável para a
 * característica funcionar como está escrita: se uma casca comprada absorvesse
 * antes, a Guarda ficaria praticamente inquebrável. Hoje a ordem não muda número
 * nenhum, porque a Guarda é a ÚNICA fonte deste pote. Anotado em a-fazer.md.
 */
export function drenaPvTemp(fontes, quanto) {
  const out = { ...(fontes ?? {}) };
  let resta = Math.max(0, Math.trunc(Number(quanto)) || 0);
  const ordem = [
    ...(out[FONTE_GUARDA] != null ? [FONTE_GUARDA] : []),
    ...Object.keys(out).filter((k) => k !== FONTE_GUARDA),
  ];
  for (const nome of ordem) {
    if (resta <= 0) break;
    const tira = Math.min(out[nome], resta);
    out[nome] -= tira;
    resta -= tira;
    if (out[nome] <= 0) delete out[nome];
  }
  return { fontes: out, sobrou: resta };
}

/* ============================================================ */
/* PE TEMPORÁRIO                                                 */
/* ============================================================ */
/* A casca de PE, gasta ANTES do PE normal. O autor pediu em 2026-08-26 que ela
   funcionasse "igual o da 2.5.2: usar a mesma barra de PE, e ir sobrescrevendo
   ela com outra cor".

   ⚠ UMA DIVERGÊNCIA DELIBERADA da 2.5.2, e é de forma, não de comportamento. Lá
   o PE temporário é PE ACIMA DO MÁXIMO (`peCurrent > peMax`), e aqui é um
   BUFFER separado, como o `pvTempAtual` que a Ficha já tinha. Os dois desenham
   a mesma barra e gastam na mesma ordem, e o buffer é melhor deste lado por dois
   motivos: o `aparaSessao` continua podendo aparar o `peAtual` no máximo sem
   apagar a casca, e o PV e o PE ficam com a MESMA forma na Ficha, em vez de uma
   casca de cada jeito. */

/** Sanea o mapa de fontes: nome vazio, valor não numérico e zero saem. */
function normalizaPeTemp(bruto) {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return {};
  const out = {};
  for (const [nome, v] of Object.entries(bruto)) {
    const n = Math.max(0, inteiro(v, 0));
    if (nome && n > 0) out[String(nome)] = n;
  }
  return out;
}

/** O total de PE temporário disponível agora. */
export const peTempTotal = (sessao) =>
  sessao?.energiaEmVida ? 0 : Object.values(sessao?.peTempFontes ?? {}).reduce((soma, n) => soma + n, 0);

export const PE_TEMP_CONJURADOR_ECL = Object.freeze({ zelo: idCj(9), soberania: idCj(28), ultimaReserva: idCj(61) });

export function temPoderConjuradorEcl(derived, id) {
  if (!derived?.eclesiastes) return false;
  const lista = id.startsWith("tal_") ? derived.talentos?.escolhidas : derived.habilidades?.efetivas;
  const fora = id.startsWith("tal_") ? derived.talentos?.inacessiveis : derived.habilidades?.inacessiveis;
  return !!lista?.some((h) => String(h).replace(/^.*__/, "") === id && !fora?.includes(h));
}

export const limiteDeConcentracoes = (derived) => temPoderConjuradorEcl(derived, idCj(21)) ? 2 : 1;

export function normalizaConjuradorEcl(bruto) {
  const texto = (v) => typeof v === "string" && v.trim() ? v.trim() : null;
  const qtd = (v) => Math.max(0, inteiro(v, 0));
  const objeto = (v) => v && typeof v === "object" && !Array.isArray(v);
  const inscricoes = Array.isArray(bruto?.inscricoes) ? bruto.inscricoes.filter((i) => texto(i?.id) && texto(i.objeto)
    && texto(i.feiticoId) && objeto(i.versao) && objeto(i.parametros?.linha) && Array.isArray(i.parametros.linha.propriedades)
    && ["comum", "bonus", "completa", "reacao"].includes(i.parametros.acao)) : [];
  return {
    reservaEnergia: qtd(bruto?.reservaEnergia),
    familiarPresente: bruto?.familiarPresente === true,
    ultimoFeiticoDanoId: texto(bruto?.ultimoFeiticoDanoId),
    pvSacrificados: qtd(bruto?.pvSacrificados),
    peTempAteTurno: Object.fromEntries(Object.entries(bruto?.peTempAteTurno ?? {})
      .filter(([id]) => id === PE_TEMP_CONJURADOR_ECL.zelo || id === PE_TEMP_CONJURADOR_ECL.ultimaReserva)
      .map(([id, turno]) => [id, qtd(turno)])),
    inscricoes,
    preparacaoDisponivel: bruto?.preparacaoDisponivel === true,
    feiticosPreparados: Array.isArray(bruto?.feiticosPreparados) ? [...new Set(bruto.feiticosPreparados.map(texto).filter(Boolean))].slice(0, 2) : [],
    // As automações de dano (P6): a vez da Ciclagem, a Ofensiva Irrestrita armada e a conjuração em curso.
    ciclagemRodada: rodadaOuNada(bruto?.ciclagemRodada),
    ofensivaRodada: rodadaOuNada(bruto?.ofensivaRodada),
    conjuracaoDano: objeto(bruto?.conjuracaoDano) && texto(bruto.conjuracaoDano.feiticoId) ? bruto.conjuracaoDano : null,
    ciclagemNosPulsos: Array.isArray(bruto?.ciclagemNosPulsos) ? [...new Set(bruto.ciclagemNosPulsos.map(texto).filter(Boolean))] : [],
  };
}

function rodadaOuNada(v) { return Number.isInteger(v) && v >= 0 ? v : null; }

function expiraPeConjuradorEcl(sessao, { cena = false, conjurou = false } = {}) {
  const estado = sessao.conjuradorEcl;
  if (!estado) return sessao;
  const prazos = estado.peTempAteTurno;
  const turno = sessao.propriedadesArmas?.turno ?? 0;
  const fontes = Object.values(PE_TEMP_CONJURADOR_ECL).filter((id) => cena
    || (id !== PE_TEMP_CONJURADOR_ECL.soberania && (conjurou || prazos?.[id] <= turno)));
  if (!fontes.some((id) => sessao.peTempFontes?.[id] || prazos?.[id] != null)) return sessao;
  const semExpiradas = (mapa) => Object.fromEntries(Object.entries(mapa ?? {}).filter(([id]) => !fontes.includes(id)));
  return { ...sessao, peTempFontes: semExpiradas(sessao.peTempFontes), conjuradorEcl: { ...estado, peTempAteTurno: semExpiradas(prazos) } };
}

/** Energia da casca que pode financiar este pagamento. Os três poderes só financiam conjurações elegíveis. */
export function fontesPeElegiveis(sessao, { feiticoEcl = false, elemental = false } = {}) {
  const fontes = sessao?.peTempFontes ?? {};
  if (!sessao?.conjuradorEcl) return fontes;
  return Object.fromEntries(Object.entries(fontes).filter(([id]) => {
    if (id === PE_TEMP_CONJURADOR_ECL.soberania) return feiticoEcl && elemental;
    return feiticoEcl || (id !== PE_TEMP_CONJURADOR_ECL.zelo && id !== PE_TEMP_CONJURADOR_ECL.ultimaReserva);
  }));
}

/** O chamador resolve a conjuração antes de consumir os benefícios de próximo Feitiço. */
export function registraConjuracaoEcl(sessao, feiticoId) {
  if (!sessao.conjuradorEcl) return sessao;
  const s = expiraPeConjuradorEcl(sessao, { conjurou: true });
  const preparados = s.conjuradorEcl.feiticosPreparados ?? [];
  if (!preparados.includes(feiticoId)) return s;
  return { ...s, conjuradorEcl: { ...s.conjuradorEcl, feiticosPreparados: preparados.filter((id) => id !== feiticoId) } };
}

/**
 * Gasta `quanto` da casca, na ordem em que as fontes estão. Devolve
 * `{ fontes, sobrou }`: `sobrou` é o que a casca não cobriu e tem de sair do PE
 * normal. Fonte zerada SAI do mapa, e é isso que faz a rodada seguinte reenchê-la.
 */
export function drenaPeTemp(fontes, quanto) {
  const out = { ...(fontes ?? {}) };
  let resta = Math.max(0, Math.trunc(Number(quanto)) || 0);
  for (const nome of Object.keys(out)) {
    if (resta <= 0) break;
    const tira = Math.min(out[nome], resta);
    out[nome] -= tira;
    resta -= tira;
    if (out[nome] <= 0) delete out[nome];
  }
  return { fontes: out, sobrou: resta };
}

/**
 * Entrega a casca de um GATILHO. `entradas` é `derived.peTemporario.combate` ou
 * `.rodada`, no formato `[{ nome, valor }]`.
 *
 * ⚠ A MESMA FONTE TOPA, não soma: quem já está com o valor cheio não ganha nada,
 * e quem gastou recebe de volta só a diferença. É o que separa "ganha metade do
 * BT toda rodada" de "acumula metade do BT toda rodada".
 */
/**
 * DE ONDE SAIU UM PAGAMENTO DE PE: a casca (por fonte, na ordem em que o `gastaPe` a drena) e a reserva. Compara o ANTES e o DEPOIS
 * de UM pagamento, e é por isso que é exato: o registro da virada o chama em volta do passo que paga, e nunca sobre a rodada inteira
 * (onde renovar 4 PE de casca e gastar 4 deixa saldo líquido zero e pareceria que nada foi cobrado).
 */
export function divisaoDoPagamento(antes, depois) {
  const casca = {};
  for (const [nome, v] of Object.entries(antes?.peTempFontes ?? {})) {
    const d = v - (depois?.peTempFontes?.[nome] ?? 0);
    if (d > 0) casca[nome] = d;
  }
  return { casca, reserva: Math.max(0, inteiro(antes?.peAtual, 0) - inteiro(depois?.peAtual, 0)) };
}

/** As fontes de PE temporário que UMA entrega subiu: `[{ chave, de, para }]`. A mesma fonte topa, então só sobe quem estava abaixo do teto. */
function renovacoesDePe(antes, depois) {
  const out = [];
  for (const [chave, para] of Object.entries(depois?.peTempFontes ?? {})) {
    const de = antes?.peTempFontes?.[chave] ?? 0;
    if (para > de) out.push({ chave, de, para });
  }
  return out;
}

export function aplicaPeTemporario(sessao, entradas = []) {
  if (!entradas.length) return sessao;
  const fontes = { ...(sessao.peTempFontes ?? {}) };
  let mudou = false;
  for (const entrada of entradas) {
    /* ⚠ A CHAVE é quem identifica a fonte, e ela leva o gatilho junto (ver
       `peTemporario` no afty-derive.js). O `nome` sozinho não serve, porque uma
       Linha de Treinamento pode emitir nos dois gatilhos com o mesmo nome. */
    const chave = String(entrada.chave ?? entrada.nome ?? "");
    const teto = Math.max(0, Math.trunc(Number(entrada.valor)) || 0);
    if (!chave || !teto) continue;
    if ((fontes[chave] ?? 0) >= teto) continue;
    fontes[chave] = teto;
    mudou = true;
  }
  if (mudou && sessao.energiaEmVida) {
    const ganho = Object.entries(fontes).reduce((n, [id, valor]) => n + Math.max(0, valor - (sessao.peTempFontes?.[id] ?? 0)), 0);
    /* Corpo morto não ganha vida de regeneração automática (CL2): o PV só volta por escrita da mesa. */
    return { ...sessao, hpAtual: sessao.vital?.estado === "morto" ? sessao.hpAtual : sessao.hpAtual + ganho * sessao.energiaEmVida, peTempFontes: fontes };
  }
  return mudou ? { ...sessao, peTempFontes: fontes } : sessao;
}

/* ---------------- a reserva de um Pacote para Aliados ---------------- */
/**
 * O que uma instância de pacote põe na reserva: `[{ canal, pote, fonte, pedido, valor, limite }]`. O PV temporário para na metade do PV máximo, o mesmo
 * teto do PV temporário dado à mão (`darPvTemporarioManual`), e cada fonte tem o seu. O PE temporário não tem teto (`limite` null).
 */
export function ganhosDaReserva(instancia, derived) {
  if (!instancia?.reserva) return [];
  return ganhosDe(instancia).map((g) => {
    const limite = g.pote === "pv" ? limiteDePvTemporario(derived?.hp) : null;
    return { ...g, fonte: instancia.reserva, pedido: g.valor, valor: limite == null ? g.valor : Math.min(g.valor, limite), limite };
  });
}

/**
 * Registra na reserva, por fonte, o PV e o PE temporários de uma instância de pacote (autor, 2026-11-28). A MESMA fonte não acumula: renova até o valor, e
 * uma reserva maior que já esteja lá não encolhe. Chame na mesma escrita que grava a instância em `buffs`: quem sai de `buffs` leva a reserva junto
 * (`semReservaOrfa`). Devolve a MESMA sessão quando nada muda.
 */
export function registraReservaDoPacote(sessao, instancia, derived) {
  let out = sessao;
  for (const g of ganhosDaReserva(instancia, derived)) {
    if (g.pote === "pe") out = aplicaPeTemporario(out, [{ chave: g.fonte, valor: g.valor }]);
    else if (g.valor > (out.pvTempFontes?.[g.fonte] ?? 0)) out = { ...out, pvTempFontes: { ...(out.pvTempFontes ?? {}), [g.fonte]: g.valor } };
  }
  return out;
}

/**
 * Gasto de PE: a casca vai primeiro, e só o que sobra desce no `peAtual`.
 * `quanto` é positivo. Ganho de PE não passa por aqui, ele é `peAtual` puro.
 */
export function gastaPe(sessao, quanto, contexto) {
  if (!contexto?.manual && usandoEmMesa(sessao)) return sessao;
  const custo = Math.max(0, Math.trunc(Number(quanto)) || 0);
  if (!custo) return sessao;
  if (sessao.energiaEmVida) return pagaVidaBloodfeast(sessao, custo * sessao.energiaEmVida).sessao;
  const elegiveis = fontesPeElegiveis(sessao, contexto);
  const { fontes, sobrou } = drenaPeTemp(elegiveis, custo);
  const preservadas = sessao.conjuradorEcl ? Object.fromEntries(Object.entries(sessao.peTempFontes ?? {}).filter(([id]) => !Object.hasOwn(elegiveis, id))) : {};
  return { ...sessao, peTempFontes: { ...preservadas, ...fontes }, peAtual: Math.max(0, sessao.peAtual - sobrou) };
}

/**
 * Apara os correntes nos máximos DA VEZ.


 *
 * ⚠ Existe por causa de duas coisas que mexem no teto sem passar por aqui: o
 * criador (uma Melhoria de Alma nova sobe o PV máximo) e a própria Alma, que
 * MULTIPLICA o PV. Uma criatura que perde Alma tem o PV máximo caindo junto, e
 * sem o clamp o corrente ficaria acima do máximo, calado.
 *
 * O PV temporário NÃO é aparado: ele é casca por fora do máximo, por definição.
 */
export function aparaSessao(sessao, derived) {
  /* A reserva de um pacote cuja instância saiu sai junto, qualquer que tenha sido o caminho (Encerrar, prazo, remover à mão). */
  sessao = semReservaOrfa(encerraUsoDePosturaDesligada(sessao));
  if (derived && sessao.uso?.concentracaoExtra && limiteDeConcentracoes(derived) === 1) {
    const id = sessao.uso.concentracaoExtra.id;
    sessao = fechaConcentracaoNaSessao(encerraAtivoNaSessao(sessao, id, "limite-de-concentracao"), id);
  }
  const energiaEmVida = derived?.bloodfeast?.tem ? 3 : 0;
  const bloodfeastRegras = derived?.bloodfeast?.tem ? derived.bloodfeast.ids : [];
  const maximos = maximosRecursosNaSessao(derived, sessao.combate);
  const estagios = derived?.mahoraga ? normalizaEstagiosMahoraga(sessao.estagiosMahoraga) : null;
  if (!estagios && derived && sessao.estagiosMahoraga) {
    const { estagiosMahoraga: _semEstagios, ...semMahoraga } = sessao;
    sessao = semMahoraga;
  }
  const hpMax = estagios
    ? pvMaxEstagioMahoraga(derived.recursosAmpliados ? maximos.hp : derived.mahoraga.pvBase, estagios.estagio)
    : Math.max(0, maximos.hp);
  const peMax = Math.max(0, maximos.pe);
  const almaMax = Math.max(0, derived?.almaMax ?? 100);
  // Só a Alma em pilha ganha a diferença do máximo, pela mesma conta usada no derive.
  const visto = Math.max(0, inteiro(sessao.almaMaxVisto, almaMax));
  const hpAtual = estagios?.aguardaTurno || estagios?.destruido ? 0 : entre(sessao.hpAtual, 0, hpMax);
  const peAtual = entre(sessao.peAtual, 0, peMax);
  const almaAtual = ajustarAlmaAtual(sessao.almaAtual, almaMax, almaEhPilha(derived) ? visto : almaMax);
  /* O TETO DE 6 DA EXAUSTÃO (Livro p.324) fecha AQUI, na rede de todo verbo: o Vislumbre, o Bloodfeast, os itens e o
     campo de digitar somam Níveis por caminhos que não se conhecem, e um módulo FOLHA (ficha-uso-estado) não pode
     importar o limite. Sessão montada à mão, sem o campo, continua sem ele. */
  const exaustao = sessao.exaustao == null ? sessao.exaustao : limitaExaustao(sessao.exaustao);
  /* O PV pode ter sido escrito à mão (o campo de digitar), pelo Bloodfeast ou por uma ampliação de recurso, sem passar
     pelos verbos de dano e cura. A conciliação tira da morte e das Portas o corpo que voltou a ter vida, e devolve o
     MESMO objeto quando nada muda. Sessão montada à mão, sem o campo, continua sem ele. */
  const vital = sessao.vital ? conciliaVital(sessao.vital, hpAtual) : sessao.vital;
  /* As invocações apararam pelo mesmo caminho. Sem isto, tirar uma Característica
     de Vida do shikigami deixava o PV corrente ACIMA do máximo e a barra passava
     de 100%. É o mesmo motivo de o dono ser aparado aqui. A Quimera entra junto,
     porque o PV dela desce quando uma das fundidas perde vida no criador. */
  const invocacoes = aparaInvocacoes(sessao.invocacoes, invocacoesDaMesa(derived));
  const tita = apararTita(sessao.tita, derived?.titaColosso);
  // O Preparo cai junto do máximo, e `null` continua cheio: ele acompanha o
  // máximo sozinho.
  const preparoAtual = sessao.preparoAtual == null
    ? null
    : entre(inteiro(sessao.preparoAtual, 0), 0, Math.max(0, derived?.pontosPreparo ?? 0));
  /* A casca da Postura do Céu some quando a fonte some ("sai da postura"), e
     nunca passa do valor da fonte, que é o teto dela (topa, não acumula). */
  const preparoTemp = entre(inteiro(sessao.preparoTemp, 0), 0, Math.max(0, derived?.preparoTemporario ?? 0));
  if (JSON.stringify(bloodfeastRegras) === JSON.stringify(sessao.bloodfeastRegras ?? []) && energiaEmVida === (sessao.energiaEmVida ?? 0) && hpAtual === sessao.hpAtual && peAtual === sessao.peAtual && almaAtual === sessao.almaAtual
    && visto === almaMax && invocacoes === sessao.invocacoes && tita === sessao.tita && vital === sessao.vital
    && preparoAtual === (sessao.preparoAtual ?? null) && preparoTemp === inteiro(sessao.preparoTemp, 0)
    && exaustao === sessao.exaustao) {
    return sessao;
  }
  return {
    ...sessao, energiaEmVida, bloodfeastRegras, hpAtual, peAtual, almaAtual, almaMaxVisto: almaMax, invocacoes, tita, preparoAtual, preparoTemp,
    ...(exaustao != null ? { exaustao } : {}),
    ...(vital ? { vital } : {}),
  };
}

/* ============================================================ */
/* PONTOS DE PREPARO (Combatente, Artes do Combate)              */
/* ============================================================ */
/**
 * O Preparo corrente, com `null` lido como cheio.
 *
 * Livro: *"Você recebe uma quantidade de Pontos de Preparo igual ao seu nível de
 * Especialista em Combate + Modificador de Sabedoria"*. O máximo vem do Motor
 * (`derived.pontosPreparo`), e a sessão só guarda o corrente.
 */
export function preparoDe(sessao, max) {
  const teto = Math.max(0, inteiro(max, 0));
  return sessao?.preparoAtual == null ? teto : entre(inteiro(sessao.preparoAtual, 0), 0, teto);
}

/**
 * Gasta (delta negativo) ou recupera (positivo) Pontos de Preparo. Nunca passa
 * do máximo nem desce de zero: *"os quais são usados para realizar artes de
 * combate"*, e não se gasta o que não se tem.
 *
 * As recuperações do livro são todas por clique, porque nascem de um fato de
 * mesa: *"Sempre que eliminar um inimigo, você recupera um Ponto de Preparo;
 * você pode usar sua ação comum para analisar o campo de batalha, recuperando
 * dois Pontos de Preparo."* O descanso enche (ver `descansar`).
 */
export function alteraPreparo(sessao, delta, max) {
  const teto = Math.max(0, inteiro(max, 0));
  const d = inteiro(delta, 0);
  /* O GASTO COME A CASCA PRIMEIRO, a regra de toda casca temporária do sistema
     (PV e PE temporários): ela existe para ser gasta antes. A recuperação vai
     só para o Preparo, porque a casca não se recupera por clique. */
  if (d < 0) {
    const fluxo = Math.max(0, inteiro(sessao?.combatenteEcl?.fluxoTemp, 0));
    const doFluxo = Math.min(fluxo, -d);
    const casca = Math.max(0, inteiro(sessao?.preparoTemp, 0));
    const daCasca = Math.min(casca, -d - doFluxo);
    const resto = -d - doFluxo - daCasca;
    return {
      ...sessao,
      preparoTemp: casca - daCasca,
      ...(doFluxo ? { combatenteEcl: { ...sessao.combatenteEcl, fluxoTemp: fluxo - doFluxo } } : {}),
      preparoAtual: entre(preparoDe(sessao, teto) - resto, 0, teto),
    };
  }
  return { ...sessao, preparoAtual: entre(preparoDe(sessao, teto) + d, 0, teto) };
}

/** A casca de Preparo temporário corrente (Postura do Céu). */
export const preparoTempDe = (sessao) => Math.max(0, inteiro(sessao?.preparoTemp, 0))
  + Math.max(0, inteiro(sessao?.combatenteEcl?.fluxoTemp, 0));

/**
 * Topa a casca no valor da fonte: *"você recebe 2 pontos de preparo temporários
 * no começo de todo turno"*. TOPA e não acumula (autor, 2026-09-23), a mesma
 * regra do PE temporário de mesma fonte. Sem fonte, a casca vai a zero.
 */
function topaPreparoTemp(sessao, derived) {
  if (!derived) return sessao;
  return { ...sessao, preparoTemp: Math.max(0, inteiro(derived.preparoTemporario, 0)) };
}

/** Escreve o Preparo direto, pelo campo da barra. */
export function definePreparo(sessao, valor, max) {
  const teto = Math.max(0, inteiro(max, 0));
  return { ...sessao, preparoAtual: entre(inteiro(valor, 0), 0, teto) };
}

/* ============================================================ */
/* O RECURSO PRÓPRIO (autor, 2026-11-16)                         */
/* ============================================================ */
/* Uma barra a mais no cabeçalho, com o nome e o máximo que a mesa quiser (as Calorias da Dehya). A definição mora NA CRIATURA
   (`creature.recursoProprio = { nome, max }`), para viajar no export, e a sessão só guarda o corrente em `proprioAtual`, com `null` lido como
   cheio, igual ao Preparo. O máximo é número digitado, sem fórmula. Nenhum descanso mexe nele: gasta e recupera só pelo painel da barra
   (decisões do autor). Vale para `/Afty` e `/Player`, só na Ficha G2. */

/** A definição saneada do recurso próprio da ficha, ou `null` para quem não tem. `id` é o nome sem acento e em minúsculas, o gancho de tema. */
export function recursoProprioDe(ficha) {
  const r = ficha?.recursoProprio;
  if (!r || typeof r !== "object") return null;
  const nome = String(r.nome ?? "").trim().slice(0, 24);
  const max = Math.max(0, inteiro(r.max, 0));
  if (!nome || max <= 0) return null;
  const id = nome.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "proprio";
  return { nome, max, id };
}

/** O corrente do recurso próprio, com `null` lido como cheio. */
export function proprioDe(sessao, max) {
  const teto = Math.max(0, inteiro(max, 0));
  return sessao?.proprioAtual == null ? teto : entre(inteiro(sessao.proprioAtual, 0), 0, teto);
}

/** Gasta (delta negativo) ou recupera (positivo). Nunca passa do máximo nem desce de zero. */
export function alteraProprio(sessao, delta, max) {
  const teto = Math.max(0, inteiro(max, 0));
  return { ...sessao, proprioAtual: entre(proprioDe(sessao, teto) + inteiro(delta, 0), 0, teto) };
}

/** Escreve o recurso próprio direto, pelo campo da barra. */
export function defineProprio(sessao, valor, max) {
  const teto = Math.max(0, inteiro(max, 0));
  return { ...sessao, proprioAtual: entre(inteiro(valor, 0), 0, teto) };
}

/** Apara a Cabeça e cada Membro do Titã contra o máximo resolvido de hoje, e
    encolhe/estica o array de membros se a contagem mudou no criador. */
function apararTita(t, titaColosso) {
  if (!titaColosso?.ativo) return t;
  const cabecaMax = Math.max(0, titaColosso.cabecaMax ?? 0);
  const membroMax = Math.max(0, titaColosso.membroMax ?? 0);
  const n = Math.max(0, Math.trunc(Number(titaColosso.membros) || 0));
  const cabeca = t?.cabeca == null ? null : entre(t.cabeca, 0, cabecaMax);
  const membrosAntigos = Array.isArray(t?.membros) ? t.membros : [];
  const membros = Array.from({ length: n }, (_, i) => (
    (membrosAntigos[i] ?? null) == null ? null : entre(membrosAntigos[i], 0, membroMax)
  ));
  const mudouMembros = membros.length !== membrosAntigos.length
    || membros.some((v, i) => v !== membrosAntigos[i]);
  if (cabeca === (t?.cabeca ?? null) && !mudouMembros) return t;
  return { cabeca, membros };
}

/** Apara PV e Integridade de cada invocação contra o máximo resolvido dela. */
function aparaInvocacoes(mapa, lista) {
  if (!mapa || !Array.isArray(lista) || !lista.length) return mapa;
  let mudou = false;
  const out = {};
  for (const [id, e] of Object.entries(mapa)) {
    const r = lista.find((x) => x.id === id);
    // Invocação que sumiu da ficha fica intacta: ver `normalizaInvocacoesSessao`.
    if (!r) { out[id] = e; continue; }
    /* O Corpo desativado desce até −PV máximo (Mecânicas). Os outros tipos param
       em zero, como sempre. */
    const max = Math.max(0, r.pv ?? 0);
    const piso = r.regras?.aZero === "desativada" ? -max : 0;
    const pv = e.pvAtual == null ? null : entre(e.pvAtual, piso, max);
    const alma = e.almaAtual == null ? null : entre(e.almaAtual, 0, Math.max(0, r.almaMax ?? 0));
    if (pv !== e.pvAtual || alma !== e.almaAtual) mudou = true;
    out[id] = { ...e, pvAtual: pv, almaAtual: alma };
  }
  return mudou ? out : mapa;
}

/* ============================================================ */
/* CONCESSÃO DO MESTRE (Addons 8.3)                              */
/* ============================================================ */
/* O mestre dá alguma coisa à criatura no meio da luta, e ela passa a valer na
   hora, já calculada. As duas funções são escritoras como as outras daqui:
   recebem a sessão, devolvem outra, e nunca tocam na ficha. */

/** Concede uma entrada de catálogo. Devolve sessão nova. */
export function concedeNaSessao(sessao, familia, id, alvo = null) {
  const concedido = comConcessao(sessao.concedido, familia, id, alvo);
  if (concedido.length === (sessao.concedido?.length ?? 0)) return sessao;
  return { ...sessao, concedido };
}

/** Tira UMA pega concedida, pelo uid. */
export function removeConcessao(sessao, uid) {
  const concedido = semConcessao(sessao.concedido, uid);
  if (concedido.length === (sessao.concedido?.length ?? 0)) return sessao;
  return { ...sessao, concedido };
}

/* ---------------- o primeiro dano da cena (P7, 2026-11-28, Inspiração Invencível) ----------------
   O primeiro acerto de cada destinatário consome a proteção da Inspiração Invencível, mesmo com dano final zero. O canal
   `ignoraPrimeiroDano` chega pelo derive de quem apanha (o registro recebido, ou uma linha da própria ficha), e o gasto mora em
   `usos` com o prefixo `cena:`: o começo do combate e o Descanso o devolvem, que é o "na cena". Vale uma vez por cena, mesmo que
   a marca saia e volte. Só o dano na Vida: Dano na Alma e perda de vida passam e não gastam (autor, 2026-11-28, "Só dano na
   Vida"). Um ataque de vários tipos de dano é UM dano: as outras instâncias do mesmo
   `ataqueId` zeram junto, como já contam uma falha de morte e um Ferimento só. */
export const CHAVE_PRIMEIRO_DANO = "cena:ignora_primeiro_dano";
const chaveDoAtaqueIgnorado = (ataqueId) => `${CHAVE_PRIMEIRO_DANO}:${ataqueId}`;

/** A fonte que ainda zera este dano (`{ nome }`), ou null: sem a marca, ou já gasta nesta cena em outro ataque. */
export function marcaDoPrimeiroDano(sessao, derived, ataqueId = null) {
  const fonte = (derived?.efeitos?.detalhes ?? []).find((d) => d.canal === "ignoraPrimeiroDano" && d.valor > 0 && !d.suplantado);
  if (!fonte) return null;
  const livre = !usosGastosDe(sessao, CHAVE_PRIMEIRO_DANO)
    || (!!ataqueId && !!usosGastosDe(sessao, chaveDoAtaqueIgnorado(ataqueId)));
  return livre ? { nome: fonte.nome } : null;
}

/** Gasta a marca e anota no histórico quanto dano ela zerou. */
function gastaPrimeiroDano(sessao, marca, dano, ataqueId = null) {
  const gastos = { [CHAVE_PRIMEIRO_DANO]: 1, ...(ataqueId ? { [chaveDoAtaqueIgnorado(ataqueId)]: 1 } : {}) };
  return registraRolagem({ ...sessao, usos: { ...(sessao.usos ?? {}), ...gastos } }, {
    id: `primeiro-dano:${Date.now().toString(36)}:${Math.random().toString(36).slice(2, 8)}`, ts: Date.now(), tipo: "info",
    rotulo: dano ? "Primeiro Dano Ignorado" : "Primeiro Acerto Protegido",
    detalhe: `${dano} de Dano`, fontes: [{ label: marca.nome, valor: -dano || 0 }],
  });
}

/** Registra o acerto quando ele não chegou a aplicar dano na Vida. */
export function registraPrimeiroAcertoProtegido(sessao, derived, ataqueId = null) {
  if (sessao.vital?.estado === "morto" || usosGastosDe(sessao, CHAVE_PRIMEIRO_DANO)) return sessao;
  const marca = marcaDoPrimeiroDano(sessao, derived);
  return marca ? gastaPrimeiroDano(sessao, marca, 0, ataqueId) : sessao;
}

/**
 * Aplica dano.
 *
 * ⚠ A RD NÃO é abatida aqui, de propósito (decisão a confirmar, D9 em
 * docs/afty-ficha-final.md). O Afty tem RD Geral, Específica, Física e a da
 * Alma, e qual delas vale depende do TIPO do dano que chegou, que a Ficha não
 * tem como saber. Abater a errada é pior que não abater nenhuma, então o número
 * entra cru e as RDs ficam à vista no cabeçalho.
 *
 * O PV TEMPORÁRIO come primeiro, e o que sobra desce no PV. É a regra da casca:
 * ela existe para ser gasta antes da vida.
 */
export function aplicaDano(sessao, bruto, derived = null, { ataqueId = null, hostil = true, fenomenoAdaptado = false, morteDireta = false } = {}) {
  const dano = Math.max(0, inteiro(bruto, 0));
  if (!dano && !(derived?.mahoraga && morteDireta)) return sessao;
  /* Corpo morto não leva mais dano: a casca e o PV ficam como estavam (CL2). */
  if (sessao.vital?.estado === "morto") return sessao;
  if (derived?.mahoraga && sessao.estagiosMahoraga?.aguardaTurno) return sessao;
  if (hostil) sessao = registrarGatilhoFuria(sessao, derived);
  // A marca zera o dano inteiro antes de qualquer casca: nem a Guarda nem o PV Temporário gastam.
  const marca = hostil ? marcaDoPrimeiroDano(sessao, derived, ataqueId) : null;
  if (marca) return gastaPrimeiroDano(sessao, marca, dano, ataqueId);
  /* A casca vai primeiro, e a Guarda é a primeira dela (ver `drenaPvTemp`). É
     aqui que a Guarda se quebra sozinha: zerando a fonte dela, o `resolveGuarda`
     passa a devolver `noAr: false` e o bônus some, sem flag nenhuma para manter
     em dia. */
  const { fontes, sobrou } = drenaPvTemp(sessao.pvTempFontes, dano);
  const estagio = derived?.mahoraga && resolverEstagioMahoraga(sessao.estagiosMahoraga, {
    pvBase: derived.mahoraga.pvBase, pvAntes: sessao.hpAtual, dano: sobrou,
    nd: derived.nd, bt: derived.maestria, constituicao: derived.attrEff.constituicao,
    adaptado: fenomenoAdaptado === true, morteDireta: morteDireta === true,
  });
  if (estagio) {
    const vital = vitalDosEstagios(sessao, estagio.resultado === "destruido" ? "morto" : estagio.pv > 0 ? "vivo" : "estavel");
    const proxima = { ...sessao, hpAtual: estagio.pv, pvTempFontes: fontes, estagiosMahoraga: estagio.estado, vital };
    const resolvida = estagio.resultado === "giro" ? girarAdaptacao(proxima, derived, derived.mahoraga.chave) : proxima;
    return registraRolagem(resolvida, {
      id: `estagio-mahoraga:${Date.now()}:${Math.random()}`, ts: Date.now(), tipo: "info",
      rotulo: estagio.resultado === "destruido" ? "General Divino Destruído" : `Estágio de Vida ${estagio.estado.estagio}`,
      detalhe: estagio.resultado === "avanco" ? "Aguarda o Próximo Turno" : estagio.resultado === "giro" ? `Giro e ${estagio.pv} PV` : "0 PV",
    });
  }
  const depois = { ...sessao, pvTempFontes: fontes, hpAtual: Math.max(0, sessao.hpAtual - sobrou) };
  /* O saldo negativo, a falha por dano nas Portas, o dano massivo e o gatilho do Ferimento Complexo (p.313): o estado vital
     registra a queda, e SÓ DEPOIS o Restringido põe os modos próprios dele em cima. `ataqueId` agrupa os tipos de dano de
     um mesmo ataque, para uma falha e um Ferimento por golpe. */
  const queda = comQueda(depois, sessao, derived, { sobrou, dano, ataqueId });
  if (hostil && (queda.vital?.causa === "massivo" || queda.vital?.massivoPendente)
    && podeEvitarMorteIndomavel(sessao, derived)
    && saldoParaUso(sessao, sessao.peAtual + peTempTotal({ peTempFontes: fontesPeElegiveis(sessao) })) >= 3) {
    const paga = gastaPe(queda, 3);
    return {
      ...paga,
      hpAtual: 1,
      usos: { ...paga.usos, [CHAVE_INDOMAVEL]: 1 },
      vital: { ...queda.vital, estado: "vivo", saldo: 0, sucessos: 0, causa: null, testePendente: false, massivoPendente: false },
    };
  }
  return registrarQuedaEspecializacao(queda, derived);
}

/**
 * Registra no estado vital o que um verbo de perda de PV acabou de fazer. `antes` e `depois` são a sessão antes e depois do verbo
 * (o PV já aparado em 0). Só faz algo quando o corpo está em 0, e devolve `depois` intacto nos outros casos.
 * `sobrou` é a perda que chegou à vida (passa de 0 e vira PV negativo), `dano` o dano inteiro do ataque e `tipo` "dano" ou "perda"
 * (perda de vida entra nas Portas mas não é ataque: sem falha por si e sem Ferimento).
 */
function comQueda(depois, antes, derived, { sobrou = 0, dano = 0, ataqueId = null, tipo = "dano" } = {}) {
  const hpDepois = Math.max(0, inteiro(depois.hpAtual, 0));
  const vital = antes.vital ?? depois.vital ?? vitalEmBranco();
  const hpMax = Math.max(0, inteiro(derived?.hp, 0));
  /* O Ainda de Pé do Restringido adia a morte massiva para a escolha dele ("você apenas resiste e fica com 1 de vida"). */
  const massivoAdiado = hpDepois === 0 && !!derived && recursosDeEspecializacao(depois, derived).ainda;
  const r = registraDano(vital, {
    hpAntes: Math.max(0, inteiro(antes.hpAtual, 0)), hpDepois, sobrou, dano, hpMax, ataqueId, tipo, massivoAdiado,
    // Exaustão 4 em diante: quem cai entra nas Portas "como se já tivesse duas falhas" (Livro p.324).
    falhasAoCair: falhasAoCairPorExaustao(antes.exaustao),
  });
  return r.vital === (depois.vital ?? undefined) ? depois : { ...depois, vital: r.vital };
}

/**
 * Perda de vida: a do Sangramento, no início do turno (2026-09-21).
 *
 * ⚠ NÃO É DANO, e por isso não passa pelo `aplicaDano`: a casca de PV
 * Temporário não protege e a Guarda Inabalável não se quebra. É a leitura de
 * "perda de vida" dos sistemas de onde o Afty veio, e está em docs/a-fazer.md
 * para o autor confirmar.
 */
export function aplicaPerdaDeVida(sessao, bruto, derived = null) {
  const perda = Math.max(0, inteiro(bruto, 0));
  if (!perda) return sessao;
  if (sessao.vital?.estado === "morto") return sessao;
  return comQueda({ ...sessao, hpAtual: Math.max(0, sessao.hpAtual - perda) }, sessao, derived, { sobrou: perda, tipo: "perda" });
}

/** Aplica cura. Nunca passa do máximo, e nunca ressuscita PV temporário. */
/* ============================================================ */
/* CONTADORES DE SESSÃO DOS PACOTES (2026-10-15)                */
/* ============================================================ */
/* Os números de mesa que um pacote declara (`contadoresSessao`, ver
   afty-recursos-addon.js): Pontos de Sangue, Sangue Guardado e Fome do Golem de
   Sangue. O valor mora em `sessao.contadoresSessao[<pacote>:<id>]`. */

function zeraContadoresNoDescanso(mapa, contadores = []) {
  const out = normalizaContadoresSessao(mapa);
  for (const c of Array.isArray(contadores) ? contadores : []) {
    if (c.zeraNoDescanso) out[c.id] = c.inicio;
  }
  return out;
}

/** Escreve um contador, aparado na faixa dele. */
export function defineContadorSessao(sessao, contador, valor) {
  const v = Math.min(contador.max ?? Infinity, Math.max(contador.min, inteiro(valor, contador.min)));
  return { ...sessao, contadoresSessao: { ...normalizaContadoresSessao(sessao.contadoresSessao), [contador.id]: v } };
}

/**
 * Por que a ação não pode agora, ou `null`. O contador não sai da faixa (nem o
 * irmão citado em `outros`), e o PV não paga o que não tem.
 */
export function bloqueioAcaoContador(sessao, contadores, contador, acao) {
  const v = valorContadorSessao(sessao, contador);
  const novo = v + (acao.delta ?? 0);
  if (novo < contador.min || (contador.max != null && novo > contador.max)) return `${contador.label} Insuficiente`;
  for (const [id, d] of Object.entries(acao.outros ?? {})) {
    const irmao = (contadores ?? []).find((c) => c.id === id);
    if (!irmao) continue;
    const n = valorContadorSessao(sessao, irmao) + d;
    if (n < irmao.min || (irmao.max != null && n > irmao.max)) return `${irmao.label} no Limite`;
  }
  if ((acao.pv ?? 0) < 0 && Math.max(0, inteiro(sessao.hpAtual, 0)) < -acao.pv) return "PV Insuficiente";
  if (acao.pvPeloValor && v <= 0) return "Nada a Recuperar";
  return null;
}

/**
 * Faz a ação: o PV pago ou curado, o próprio contador, os irmãos, e por fim o
 * `zera`. O `pvPercentual` ESCREVE o PV atual (a Fome: "Inicia a sessão com 75%
 * dos PV máximos"), e é por isso que ele vem antes da cura e do pagamento.
 */
export function aplicaAcaoContador(sessao, contadores, contador, acao, hpMax) {
  if (bloqueioAcaoContador(sessao, contadores, contador, acao)) return sessao;
  const v = valorContadorSessao(sessao, contador);
  const max = Math.max(0, inteiro(hpMax, 0));
  let out = sessao;
  if (Array.isArray(acao.pvPercentual) && acao.pvPercentual.length) {
    const pct = acao.pvPercentual[Math.min(acao.pvPercentual.length - 1, Math.max(0, v - contador.min))];
    out = { ...out, hpAtual: Math.floor(max * pct / 100) };
  }
  if ((acao.pv ?? 0) < 0) out = comQueda({ ...out, hpAtual: Math.max(0, inteiro(out.hpAtual, 0) + acao.pv) }, out, null, { sobrou: -acao.pv, tipo: "perda" });
  if ((acao.pv ?? 0) > 0) out = aplicaCura(out, acao.pv, max);
  if (acao.pvPeloValor) out = aplicaCura(out, v, max);
  out = defineContadorSessao(out, contador, v + (acao.delta ?? 0));
  for (const [id, d] of Object.entries(acao.outros ?? {})) {
    const irmao = (contadores ?? []).find((c) => c.id === id);
    if (irmao) out = defineContadorSessao(out, irmao, valorContadorSessao(out, irmao) + d);
  }
  if (acao.zera) out = defineContadorSessao(out, contador, contador.min);
  return out;
}

export function aplicaCura(sessao, bruto, hpMax, { externa = false } = {}) {
  if (sessao.estagiosMahoraga?.aguardaTurno || sessao.estagiosMahoraga?.destruido) return sessao;
  if (externa && sessao.energiaEmVida) return sessao;
  const cura = Math.max(0, inteiro(bruto, 0));
  if (!cura) return sessao;
  /* A cura QUITA O SALDO NEGATIVO ANTES de subir o PV (p.313: "é necessário curar todo o valor negativo de vida, até
     retornar ao 0"), e não o apaga. Quitar tudo estabiliza, e o que sobrar sobe o PV. Corpo morto não recebe cura. A regra mora
     em `curaNaSessao` (ficha-vital.js), que o Corpo de Aço do Restringido também usa. */
  return curaNaSessao(sessao, cura, tetoDeCuraEcl(sessao, hpMax));
}

const tetoDeCuraEcl = (sessao, hpMax) => sessao.conjuradorEcl?.pvSacrificados
  ? Math.max(sessao.hpAtual, hpMax - sessao.conjuradorEcl.pvSacrificados) : hpMax;

/* ============================================================ */
/* A ALMA COMO RECURSO (2026-09-18)                              */
/* ============================================================ */
/* ⚠ OS TRÊS VERBOS MORAM AQUI, e não nas telas, porque a barra de Alma existe em
   DUAS: a da Ficha Final e a do Painel de Combatente do Encontro. Cada uma
   escrevia `almaAtual` na mão, e é por isso que o Dano na Alma nunca encostou no
   PV: a regra não tinha um dono, tinha duas cópias.

   ⚠ E ELES PRECISAM DO `derived`, não do máximo solto, porque a regra DIVERGE
   entre os sistemas e a barra é a mesma para os dois:

     jogador   a Alma é uma pilha do tamanho do PV, e o dano desce nas duas
     criatura  a Alma é PORCENTAGEM, e o PV máximo já cai sozinho pelo `almaMult`

   Descontar o PV corrente na criatura cobraria a mesma perda duas vezes, uma no
   multiplicador e outra aqui. */

/* ⚠ QUEM RESPONDE É O REGIME DA ALMA, e não o sistema (2026-10-12). O jogador
   com o verbo `almaComoAfty` tem a Alma da criatura, e perguntar
   `sistema === "player"` descontaria a Vida duas vezes nele. O `?? sistema`
   cobre derivado montado à mão, sem o campo. */
function almaEhPilha(derived) {
  return derived?.almaPilha ?? derived?.sistema === "player";
}

/**
 * Dano na Alma: no jogador, encolhe a Alma e a Vida juntas.
 *
 * Verbatim do autor (2026-09-18): *"Dano na Alma também é Dano na Vida"*, com o
 * exemplo *"estou com 250 de 500 de HP Máximo. Tomo 100 de Dano na Alma, eu fico
 * com 150 de 400 de HP máximo."* O TETO quem baixa é o `deriveAfty`, que faz o PV
 * máximo do jogador seguir a Alma corrente. O que sobra para a sessão é o PV
 * CORRENTE: sem esta linha o exemplo daria 250 de 400, e não 150.
 *
 * ⚠ O PV TEMPORÁRIO NÃO PROTEGE (autor, 2026-09-18), e é a diferença para o
 * `aplicaDano`. A casca é vida emprestada por fora e a alma encolhe por dentro,
 * então o `pvTempFontes` sai intacto e a Guarda não se quebra com Dano na Alma.
 */
export function aplicaDanoNaAlma(sessao, bruto, derived) {
  const dano = Math.max(0, inteiro(bruto, 0));
  if (!dano) return sessao;
  if (sessao.vital?.estado === "morto") return sessao;
  const almaAtual = Math.max(0, sessao.almaAtual - dano);
  if (!almaEhPilha(derived)) return { ...sessao, almaAtual };
  /* É perda de vida (p.311): leva o corpo a 0 se for o caso, e então às Portas da Morte. */
  return comQueda({ ...sessao, almaAtual, hpAtual: Math.max(0, sessao.hpAtual - dano) }, sessao, derived, { sobrou: dano, tipo: "perda" });
}

/**
 * Cura na Alma: devolve o TETO, e não a Vida corrente (autor, 2026-09-18).
 *
 * Quem está em 150 de 400 e recupera 100 de Alma fica em 150 de 500: o máximo
 * volta e o PV que faltava se cura pelos meios normais. É por isso que ela não é
 * o `aplicaDanoNaAlma` com o sinal trocado, e por isso que ela não precisa saber
 * o sistema: subir a Alma nunca mexeu no PV corrente de ninguém.
 */
export function curaAlma(sessao, bruto, derived) {
  const cura = Math.max(0, inteiro(bruto, 0));
  if (!cura) return sessao;
  const almaMax = Math.max(0, derived?.almaMax ?? 100);
  return { ...sessao, almaAtual: entre(sessao.almaAtual + cura, 0, almaMax) };
}

/**
 * Escreve um valor ABSOLUTO na Alma, roteando pelo verbo certo.
 *
 * ⚠ Existe porque a barra tem DOIS caminhos, o botão de passo e o campo de
 * digitar, e eles têm de concordar: escrever 400 numa Alma de 500 é o mesmo que
 * clicar em -100. Sem isto o campo mexeria só na Alma enquanto o botão mexe nas
 * duas, e o jogador teria como fugir do dano digitando.
 */
export function defineAlma(sessao, valor, derived) {
  const almaMax = Math.max(0, derived?.almaMax ?? 100);
  const alvo = entre(inteiro(valor, 0), 0, almaMax);
  const delta = alvo - sessao.almaAtual;
  if (!delta) return sessao;
  return delta < 0
    ? aplicaDanoNaAlma(sessao, -delta, derived)
    : curaAlma(sessao, delta, derived);
}

/* ============================================================ */
/* GUARDA INABALÁVEL (Calamidade e Beyond)                       */
/* ============================================================ */
/* "Inimigos poderosos precisam ser enfraquecidos para realmente sofrerem danos
   significativos." A característica tem DUAS metades e elas se quebram por
   caminhos diferentes:

     • o BÔNUS  — +5 (Calamidade) ou +10 (Beyond) em CA e nos cinco TRs, no
                  início da rodada, caindo 2 a cada ataque ou habilidade
                  sofrida, "independentemente de ser atingido, falhar ou ter
                  sucesso no TR". Zerar por golpes é o desgaste normal.
     • a VIDA   — 5 × ND (Calamidade) ou 10 × ND (Beyond) de PV temporário.
                  Chegando a zero, "a guarda é quebrada perdendo seus efeitos".

   As três respostas do autor (2026-08-26) que fecharam o comportamento:

   1. AS DUAS VOLTAM CHEIAS A CADA RODADA. A Vida não é durabilidade do combate
      inteiro: quebrar vale até o fim daquela rodada. É o mesmo desenho do
      `applyNewRoundEffects` da 2.5.2, que reseta a Guarda no vira-rodada.
   2. A Vida entra no MESMO POTE do PV temporário e ACUMULA com as outras
      fontes dele. Por isso ela mora no `pvTempFontes` e não num vital próprio:
      na tela é uma casca só, por cima da barra de PV.
   3. As condições e o Raio Negro derrubam AS DUAS METADES, e "enquanto durar a
      condição" nada volta. Saída a condição, a rodada seguinte reergue tudo.

   ⚠ "Incapacitado" está na lista do livro e NÃO entra aqui: o autor a retirou
   do sistema em 2026-08-26, e ela nunca existiu no CONDICOES_CATALOGO. */

/** A chave da Guarda dentro do `pvTempFontes`. É o nome que a tela mostra. */
export const FONTE_GUARDA = "Guarda Inabalável";

/** O nome que a casca de PV anônima recebe ao migrar do `pvTempAtual` velho. */
const FONTE_PV_TEMP_LEGADO = "PV Temporário";

const semAcento = (v) => String(v ?? "")
  .normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

/* As oito do livro. ⚠ São NOMES e não ids, porque é assim que a condição é
   gravada na sessão e no Feitiço (ver CONDICOES_CATALOGO em afty-feiticos.js), e
   porque uma condição de Addon entra pelo nome limpo. */
export const CONDICOES_QUEBRAM_GUARDA = [
  "Desprevenido", "Desorientado", "Confuso", "Exposto",
  "Fragilizado", "Atordoado", "Paralisado", "Inconsciente",
];

const QUEBRAM = new Set(CONDICOES_QUEBRAM_GUARDA.map(semAcento));

/** A primeira condição ativa que derruba a Guarda, ou null. */
export function condicaoQueQuebraGuarda(sessao) {
  const lista = Array.isArray(sessao?.condicoes) ? sessao.condicoes : [];
  // As Condições que o Nível de Exaustão impõe (Desprevenido, Exposto, Desorientado) também derrubam a Guarda.
  return lista.find((c) => QUEBRAM.has(semAcento(c?.nome)))?.nome
    ?? condicoesDaExaustao(sessao?.exaustao).find((c) => QUEBRAM.has(semAcento(c.nome)))?.nome ?? null;
}

/**
 * O que a sessão tem a dizer sobre a Guarda, no formato que o `deriveAfty`
 * espera em `opcoes.guarda`.
 *
 * ⚠ QUEM RESOLVE A GUARDA É O DERIVE, e não este arquivo, e a razão não é
 * arrumação: o bônus SOMA na Defesa e nos cinco TRs, e esses números saem de
 * dentro do derive. Resolver aqui obrigaria a derivar duas vezes (uma para
 * saber o bônus, outra para aplicá-lo), e o painel de Encontros faz esse
 * cálculo por combatente. O resultado sai em `derived.guarda`.
 */
export function entradaDaGuarda(sessao) {
  return {
    golpes: Math.max(0, inteiro(sessao?.guardaGolpes, 0)),
    vida: Math.max(0, inteiro(sessao?.pvTempFontes?.[FONTE_GUARDA], 0)),
    encerrada: !!sessao?.guardaEncerrada,
    condicao: condicaoQueQuebraGuarda(sessao),
  };
}

/**
 * Reergue a Guarda: Vida cheia e contador de golpes zerado. Chamado pelo
 * vira-rodada e pelo começo da cena.
 *
 * ⚠ NÃO REERGUE debaixo de uma das oito condições ("enquanto durar a condição,
 * perde o Bônus e os PVs Temporários"), e nesse caso ela sai zerada em vez de
 * ficar com o que sobrou: a condição destrói, não suspende.
 *
 * ⚠ A fonte TOPA em vez de somar, igual à casca de PE. Sem isso a rodada 10 de
 * um Beyond ND 30 teria 3000 de casca.
 */
export function renovaGuarda(sessao, derived) {
  const base = derived?.guarda;
  const fontes = { ...(sessao?.pvTempFontes ?? {}) };
  if (!base?.ativa) {
    if (fontes[FONTE_GUARDA] == null) return sessao;
    delete fontes[FONTE_GUARDA];
    return { ...sessao, pvTempFontes: fontes };
  }
  const travada = condicaoQueQuebraGuarda(sessao) != null;
  const alvo = travada ? 0 : Math.max(0, base.vidaMax);
  if (alvo > 0) fontes[FONTE_GUARDA] = alvo; else delete fontes[FONTE_GUARDA];
  return { ...sessao, pvTempFontes: fontes, guardaGolpes: 0, guardaEncerrada: travada };
}

/**
 * Um ataque ou habilidade sofrida: o bônus cai 2, tenha atingido ou não.
 *
 * ⚠ O GOLPE QUE ZERA O BÔNUS QUEBRA A GUARDA, e a quebra leva o PV Temporário
 * junto (autor, 2026-08-26). São 3 golpes no Calamidade e 5 no Beyond. É o
 * caminho normal de derrubar a Guarda, e é o que faz a característica pedir
 * trabalho em equipe: uma criatura sozinha não tira três ataques numa rodada.
 *
 * Precisa do `derived` por causa do teto, que é de onde sai o número de golpes
 * que zera. Sem ele o contador sobe e nada mais acontece, que é o mesmo cuidado
 * do `descansar`: quem não conseguiu calcular a ficha não sabe o teto.
 */
export function sofreGolpeNaGuarda(sessao, derived = null) {
  const golpes = Math.max(0, inteiro(sessao?.guardaGolpes, 0)) + 1;
  const proxima = { ...sessao, guardaGolpes: golpes };
  const base = derived?.guarda;
  if (!base?.ativa) return proxima;
  if (base.passoPorGolpe * golpes < base.bonusMax) return proxima;
  const fontes = { ...(proxima.pvTempFontes ?? {}) };
  delete fontes[FONTE_GUARDA];
  return { ...proxima, pvTempFontes: fontes };
}

/**
 * Desfaz um golpe contado a mais. O contador não passa de zero.
 *
 * ⚠ NÃO RESSUSCITA O PV TEMPORÁRIO. Depois que a Guarda quebra, a casca dela foi
 * perdida e nada neste arquivo sabe quanto ela valia (o dano pode ter comido
 * parte antes). Por isso as telas desabilitam o desfazer com a Guarda quebrada:
 * ele serve para o golpe contado a mais ANTES da quebra, e prometer mais do que
 * isso seria devolver um número inventado. A rodada seguinte reergue tudo.
 */
export function desfazGolpeNaGuarda(sessao) {
  const golpes = Math.max(0, inteiro(sessao?.guardaGolpes, 0));
  if (!golpes) return sessao;
  return { ...sessao, guardaGolpes: golpes - 1 };
}

/**
 * Encerra a Guarda antes da hora: o Raio Negro. Derruba as duas metades, e a
 * rodada seguinte reergue tudo, porque o Raio Negro é EVENTO e não condição.
 */
export function encerraGuarda(sessao) {
  const fontes = { ...(sessao?.pvTempFontes ?? {}) };
  delete fontes[FONTE_GUARDA];
  return { ...sessao, pvTempFontes: fontes, guardaEncerrada: true };
}

function encerraUsoDePosturaDesligada(sessao) {
  return !sessao.combate?.postura && !sessao.combate?.postura2 && sessao.uso?.ativos?.cmb_assumir_postura
    ? encerraAtivoNaSessao(sessao, "cmb_assumir_postura", "desligadoAMao") : sessao;
}

// Livro p.76. A postura termina, e remover a condição depois não a devolve.
function encerraPosturasPorCondicao(sessao) {
  const combate = sessao.combate;
  if (!combate?.postura && !combate?.postura2 && !sessao.uso?.ativos?.cmb_assumir_postura) return sessao;
  const encerra = new Set(["caido", "atordoado", "inconsciente", "paralisado", "indefeso"]);
  if (!sessao.condicoes.some((c) => encerra.has(semAcento(typeof c === "string" ? c : c?.nome)))) return sessao;
  return encerraAtivoNaSessao({ ...sessao, combate: { ...combate, postura: null, postura2: null } }, "cmb_assumir_postura", "condicao");
}

/**
 * Grava a lista de condições e aplica o efeito delas sobre a Guarda. As duas
 * telas escrevem condição por aqui, e não direto no campo: se uma escrevesse
 * cru, a Guarda daquela tela ficaria de pé debaixo de um Atordoado.
 *
 * ⚠ A Vida é DESTRUÍDA ao entrar a condição, e não suspensa. Tirar a condição no
 * meio da rodada não a devolve: "depois, volta no início da rodada normalmente"
 * (autor, 2026-08-26).
 */
export function defineCondicoes(sessao, condicoes, { manual = false } = {}) {
  const regras = sessao.bloodfeastRegras ?? [];
  const solicitadas = usandoEmMesa(sessao) && !manual ? condicoesSemAplicacaoAutomatica(sessao.condicoes, condicoes) : condicoes;
  const lista = (Array.isArray(solicitadas) ? solicitadas : [])
    .filter((c) => !(regras.includes("pureza") && (typeof c === "string" ? c : c.nome) === "Envenenado"))
    .map((c) => regras.includes("pureza_refinada") && typeof c === "object" ? { ...c, rodadas: Math.min(c.rodadas ?? 1, 1) } : c);
  const proxima = encerraPosturasPorCondicao({ ...sessao, condicoes: lista });
  if (condicaoQueQuebraGuarda(proxima) == null) return proxima;
  const fontes = { ...(proxima.pvTempFontes ?? {}) };
  delete fontes[FONTE_GUARDA];
  return { ...proxima, pvTempFontes: fontes };
}

/* O GOLPE ESPECIAL na sessão (2026-09-24). O Preciso guarda a RODADA em que foi
   pago, igual ao `chaveUsoEstado`, e a virada de rodada o libera sozinha. A
   troca do Autossuficiente por 6 guarda só que foi usada, e quem a devolve é a
   cena nova (a saída da rodada 0 e o `iniciaCombate`) e o descanso. Os verbos
   estão depois do `marcaUso`. */
const CHAVE_GOLPE_PRECISO = "golpe:preciso:rodada";
const CHAVE_GOLPE_SEIS = "golpe:autossuficiente6";

/** Os usos gastos sem as chaves que o teste manda devolver, ou a mesma sessão. */
function devolveUsos(sessao, devolve) {
  const chaves = Object.keys(sessao?.usos ?? {}).filter(devolve);
  if (!chaves.length) return sessao;
  const usos = { ...sessao.usos };
  for (const k of chaves) delete usos[k];
  return { ...sessao, usos };
}

/**
 * A cena nova devolve a troca por 6 do Autossuficiente ("Uma vez por cena") e,
 * desde 2026-09-28, todo contador de mesa com recarga `cena`, que o derive
 * grava com o prefixo `cena:` na chave (ver `mesa` em afty-derive.js). O nome
 * ficou por ser o de quem nasceu primeiro.
 */
function cenaNovaDoGolpe(sessao) {
  return encerraCenaConjuradorEcl(devolveUsos(sessao, (k) => k === CHAVE_GOLPE_SEIS || k.startsWith("cena:")));
}

function encerraCenaConjuradorEcl(sessao) {
  let s = expiraPeConjuradorEcl(sessao, { cena: true });
  if (s.condicoes?.some((c) => c.id === idCj(34))) s = { ...s, condicoes: s.condicoes.filter((c) => c.id !== idCj(34)) };
  const e = s.conjuradorEcl;
  return e?.ultimoFeiticoDanoId || e?.conjuracaoDano || e?.ofensivaRodada != null || e?.ciclagemRodada != null || e?.ciclagemNosPulsos?.length
    ? { ...s, conjuradorEcl: { ...e, ...SEM_CONJURACAO_ECL } } : s;
}

/* Nada de uma Cena passa para a outra: nem a Ciclagem nem a conjuração em curso. */
const SEM_CONJURACAO_ECL = Object.freeze({
  ultimoFeiticoDanoId: null, ciclagemRodada: null, ofensivaRodada: null, conjuracaoDano: null, ciclagemNosPulsos: [],
});

/* ============================================================ */
/* A DURAÇÃO POR QUEM APLICOU (Encontro Unificado, etapa 5)      */
/* ============================================================ */
/*
 * ⚠ REGRA NOVA (autor, 2026-11-17), que REVOGA "a duração desce para todos na virada da rodada". No Encontro, só as
 * DURAÇÕES descem, e no FIM DO TURNO DE QUEM APLICOU (`desceDuracoesDe`). O que é POR RODADA segue na virada
 * (`proximaRodada` com `descerDuracoes: false`). A classificação, com as quatro respostas do autor do mesmo dia:
 *
 *   DURAÇÃO (desce no fim do turno do aplicador)       POR RODADA (segue na virada)
 *   buffs[].rodadas, e beneficios[].rodadas (PA-I3)    Guarda, cascas de PV e PE temporário (`rodada`, `combate`)
 *   condicoes[].rodadas                                contadores `rodada:` e `estado:X:rodada`, estados `expiraNaRodada`
 *   uso.ativos[] com duracao rodadas (Postura, ...)    a Expansão (`dominioRodadas`), recargas da Técnica Máxima
 *   exaustaoTecnica (autor: "Duração")                 invocações (Corpo, Autonomia), Dharma, Bloodfeast, Gungnir
 *   Invencível sob o Sol e Talismã do Ápice, com a     manutenção devida e pendências "até a rodada virar"
 *   cobrança que acompanha (autor: "Duração")          adaptações, armas transformáveis, Preparo, Frenesi, Surto
 *
 * Quem aplicou mora na entrada (`aplicadorId`, ver ficha-uso-estado.js), e a ausência lê como `"proprio"`. Os três últimos
 * da coluna da esquerda são sempre da própria ficha, e a marca do turno deles fica em `sessao.aguardaFimDoTurno` (lista de
 * chaves), porque não são entradas de lista.
 *
 * NA FICHA SOZINHA NADA MUDA: o botão (agora Encerrar Meu Turno) chama `proximaRodada`, que desce tudo, de todos os
 * aplicadores, nos mesmos pontos de sempre. A única diferença é que a marca do turno some nessa descida.
 */
export { APLICADOR_PROPRIO, aplicadorDe };

const CHAVES_DE_TURNO = ["exaustaoTecnica", "invencivelSobOSol", ESTADO_APICE];

const nomeDoAlvoDaParte = (tipo, id) => (tipo === "pericia" ? AFTY_PERICIAS.find((p) => p.id === id)?.nome
  : tipo === "tr" ? AFTY_RESISTENCIAS.find((r) => r.value === id)?.label : null) ?? null;
/* O registro recebido (`rec`) não tem `nome` no topo: o aviso usa o da opção, e não "undefined". */
const comNome = (item) => (item.rec && !item.nome ? { ...item, nome: item.origemNome } : item);

/** `null` (todos), um id, uma lista de ids ou uma função `(aplicadorId) => boolean`. */
function seletorDeAplicador(quem) {
  if (quem == null) return null;
  if (typeof quem === "function") return quem;
  const ids = new Set(Array.isArray(quem) ? quem : [quem]);
  return (a) => ids.has(a);
}

/**
 * As duas descidas de lista, a `desce` e a `desceBuff` de sempre. Com `vale` nulo (a Ficha) descem tudo, como antes. Com
 * `vale`, só as entradas daquele aplicador, e a que tem a marca do turno só a perde.
 */
function descidasDe(expirou, vale) {
  const toca = (item) => !vale || vale(aplicadorDe(item));
  const desce = (item) => {
    if (item.rodadas == null) return item;              // sem duração, fica
    if (!toca(item)) return item;
    if (vale && item.aguardaFimDoTurno) return semMarcaDoTurno(item);
    const base = semMarcaDoTurno(item);
    const restam = base.rodadas - 1;
    if (restam <= 0) { expirou.push(comNome(base)); return null; }
    return { ...base, rodadas: restam };
  };
  /* ⚠ PRAZO POR BENEFÍCIO (PA-I3, 2026-10-20, autor: "cada benefício termina no próprio prazo"). A instância de um pacote cujo benefício tem
     `rodadas` próprias: cada um desce sozinho e sai quando zera, sem levar os outros (o de um ataque fica até o jogador encerrar). A instância sai
     quando não sobra benefício. A parte que sai vai para `expirou` com o nome do benefício, para o aviso dizer o que acabou. */
  const desceBuff = (bruto) => {
    const bens0 = Array.isArray(bruto?.beneficios) ? bruto.beneficios : [];
    if (!bruto?.rec || !bens0.some((b) => b?.rodadas != null)) return desce(bruto);
    if (!toca(bruto)) return bruto;
    if (vale && bruto.aguardaFimDoTurno) return semMarcaDoTurno(bruto);
    const item = semMarcaDoTurno(bruto);
    const bens = item.beneficios;
    const ficam = [];
    const saem = [];
    for (const b of bens) {
      if (b?.rodadas == null) { ficam.push(b); continue; }
      if (b.rodadas - 1 <= 0) saem.push(b);
      else ficam.push({ ...b, rodadas: b.rodadas - 1 });
    }
    if (!ficam.length) { expirou.push(comNome(item)); return null; }
    if (saem.length) expirou.push({ ...item, nome: `${item.origemNome} (${saem.map((b) => rotuloDoBeneficio(b, nomeDoAlvoDaParte)).join(", ")})`, beneficios: saem });
    return desce({ ...item, beneficios: ficam });
  };
  return { desce, desceBuff };
}

/** A lista com cada entrada passada por `fn` (que devolve `null` para tirar). Sem mudança nenhuma, a MESMA lista. */
function listaDescida(lista, fn) {
  const fonte = Array.isArray(lista) ? lista : [];
  const nova = fonte.map(fn);
  return nova.every((x, i) => x === fonte[i]) ? lista : nova.filter(Boolean);
}

/** A marca do turno de uma das três chaves da própria ficha: está posta? */
const marcadaNoTurno = (sessao, chave) => Array.isArray(sessao?.aguardaFimDoTurno) && sessao.aguardaFimDoTurno.includes(chave);

function semMarcaDeSessao(sessao, chave = null) {
  if (!Array.isArray(sessao?.aguardaFimDoTurno)) return sessao;
  const resta = chave ? sessao.aguardaFimDoTurno.filter((k) => k !== chave) : [];
  if (resta.length) return { ...sessao, aguardaFimDoTurno: resta };
  const { aguardaFimDoTurno: _marca, ...semMarca } = sessao;
  return semMarca;
}

/** A Exaustão de Técnica que já corria desce um, e a que chega a zero sai. O mesmo passo do `avancaExpansaoNaRodada`. */
function desceExaustaoTecnica(sessao) {
  const exaustao = exaustaoTecnicaDe(sessao);
  if (!exaustao) return sessao;
  return { ...sessao, exaustaoTecnica: exaustao.restantes > 1 ? { ...exaustao, restantes: exaustao.restantes - 1 } : null };
}

/**
 * O FIM DO TURNO DE QUEM APLICOU (etapa 5): desce as durações em rodadas cujo aplicador `quem` aceita (um id, uma lista ou
 * uma função, ver `seletorDeAplicador`). O Encontro chama isto em TODO combatente a cada fim de turno, com o id de quem
 * encerrou, e na própria ficha dele também com `"proprio"`. As três chaves da própria ficha (Exaustão de Técnica,
 * Invencível sob o Sol e Talismã do Ápice) só descem quando `"proprio"` entra.
 *
 * Devolve `{ sessao, expirou, registro }`, a mesma forma da `proximaRodada`. Sem nada a descer, `sessao` é a MESMA.
 */
export function desceDuracoesDe(sessao, quem = APLICADOR_PROPRIO, { derived = null } = {}) {
  const vale = seletorDeAplicador(quem) ?? (() => true);
  const expirou = [];
  const registro = { renovou: [], pagou: [], encerrou: [], exaustaoGanha: 0 };
  const { desce, desceBuff } = descidasDe(expirou, vale);
  let s = sessao;
  const buffs = listaDescida(s.buffs, desceBuff);
  const condicoes = listaDescida(s.condicoes, desce);
  if (buffs !== s.buffs || condicoes !== s.condicoes) s = { ...s, buffs, condicoes };
  if (vale(APLICADOR_PROPRIO)) {
    // A Exaustão de Técnica, o Invencível sob o Sol e o Talismã do Ápice: o mesmo passo da virada, agora no fim do turno.
    s = marcadaNoTurno(s, "exaustaoTecnica") ? semMarcaDeSessao(s, "exaustaoTecnica") : desceExaustaoTecnica(s);
    s = marcadaNoTurno(s, "invencivelSobOSol") ? semMarcaDeSessao(s, "invencivelSobOSol") : avancaInvencivelSobOSol(s, derived, registro);
    s = marcadaNoTurno(s, ESTADO_APICE) ? semMarcaDeSessao(s, ESTADO_APICE) : avancaTalismaApice(s);
  }
  s = desceUsoDe(s, registro, vale);
  // O Encontro não apara depois desta descida: a reserva da instância que expirou aqui sai na hora.
  return { sessao: semReservaOrfa(s), expirou, registro };
}

/**
 * Carimba quem aplicou nas entradas com rodadas que NASCERAM entre `antes` e `depois` (a operação do Encontro mede as duas
 * versões). `aplicadorId` é o combatente que aplicou (`"proprio"` quando é a própria ficha), e `noTurno` diz que entrou
 * durante o turno dele: a entrada ganha a marca, e o fim desse turno não a desce. Entrada que já existia não muda.
 * Sem aplicador de fora e fora do turno, devolve `depois` como está.
 */
export function marcaAplicador(antes, depois, { aplicadorId = APLICADOR_PROPRIO, noTurno = false } = {}) {
  const proprio = !aplicadorId || aplicadorId === APLICADOR_PROPRIO;
  if (!depois || typeof depois !== "object" || (proprio && !noTurno)) return depois;
  const carimba = (item) => ({ ...item, ...(proprio ? {} : { aplicadorId }), ...(noTurno ? { aguardaFimDoTurno: true } : {}) });
  const chave = (c) => (c && typeof c === "object" ? (c.id != null ? `id:${c.id}` : JSON.stringify(c)) : null);
  let out = depois;
  const idsBuffs = new Set((antes?.buffs ?? []).map((b) => b?.id));
  const temRodadas = (b) => b?.rodadas != null || (Array.isArray(b?.beneficios) && b.beneficios.some((x) => x?.rodadas != null));
  const buffs = listaDescida(out.buffs, (b) => (b && typeof b === "object" && !idsBuffs.has(b.id) && temRodadas(b) ? carimba(b) : b));
  const chavesCond = new Set((antes?.condicoes ?? []).map(chave));
  const condicoes = listaDescida(out.condicoes, (c) => (c && typeof c === "object" && c.rodadas != null && !chavesCond.has(chave(c)) ? carimba(c) : c));
  if (buffs !== out.buffs || condicoes !== out.condicoes) out = { ...out, buffs, condicoes };
  const ativosAntes = usoDe(antes).ativos;
  const ativos = usoDe(out).ativos;
  const novos = Object.values(ativos).filter((a) => a.duracao.tipo === "rodadas"
    && (!ativosAntes[a.id] || ativosAntes[a.id].duracao.tipo !== "rodadas" || a.duracao.restantes > ativosAntes[a.id].duracao.restantes));
  if (novos.length) out = { ...out, uso: { ...usoDe(out), ativos: { ...ativos, ...Object.fromEntries(novos.map((a) => [a.id, carimba(a)])) } } };
  if (proprio && noTurno) {
    const ex0 = exaustaoTecnicaDe(antes)?.restantes ?? 0;
    const marcas = [
      (exaustaoTecnicaDe(out)?.restantes ?? 0) > ex0 ? "exaustaoTecnica" : null,
      out.combate?.invencivelSobOSol && !antes?.combate?.invencivelSobOSol ? "invencivelSobOSol" : null,
      out.combate?.[ESTADO_APICE] && !antes?.combate?.[ESTADO_APICE] ? ESTADO_APICE : null,
    ].filter((k) => k && !marcadaNoTurno(out, k));
    if (marcas.length) out = { ...out, aguardaFimDoTurno: [...(out.aguardaFimDoTurno ?? []), ...marcas].filter((k) => CHAVES_DE_TURNO.includes(k)) };
  }
  return out;
}

/**
 * Quem saiu da luta (etapa 5): as entradas que `deId` aplicou passam a ser da própria ficha que as carrega, e descem no
 * turno dela. A marca do turno sai junto (o turno dela era do aplicador que saiu). Sem nada a repassar, a MESMA sessão.
 */
export function repassaAplicador(sessao, deId) {
  if (!deId || !sessao) return sessao;
  const repassa = (item) => {
    if (aplicadorDe(item) !== deId) return item;
    const { aplicadorId: _id, ...resto } = item;
    return semMarcaDoTurno(resto);
  };
  let s = sessao;
  const buffs = listaDescida(s.buffs, repassa);
  const condicoes = listaDescida(s.condicoes, repassa);
  if (buffs !== s.buffs || condicoes !== s.condicoes) s = { ...s, buffs, condicoes };
  const ativos = usoDe(s).ativos;
  const deles = Object.values(ativos).filter((a) => aplicadorDe(a) === deId);
  if (deles.length) s = { ...s, uso: { ...usoDe(s), ativos: { ...ativos, ...Object.fromEntries(deles.map((a) => [a.id, repassa(a)])) } } };
  return s;
}

/**
 * Fecha a rodada: o contador sobe e toda duração desce um.
 * O que zerou SAI, e volta na lista `expirou` para a Ficha poder avisar (buff
 * que some sem aviso é buff que o jogador continua contando na cabeça).
 *
 * `descerDuracoes` (etapa 5, 2026-11-17): ligado por padrão, que é a Ficha sozinha (Encerrar Meu Turno), e tudo desce como
 * sempre. O Encontro desliga: a virada faz só o que é por rodada, e as durações descem no fim do turno de quem aplicou
 * (`desceDuracoesDe`). Ver a tabela acima de `desceDuracoesDe`.
 */
export function proximaRodada(sessao, derived = null, { preservarTurnoArmas = false, descerDuracoes = true } = {}) {
  if (usandoEmMesa(sessao)) return { sessao: renovaGuarda(sessao, derived), expirou: [], registro: { renovou: [], pagou: [], encerrou: [], exaustaoGanha: 0 } };
  // Na ficha individual, avançar a rodada encerra o turno e inicia o próximo.
  // No encontro, cada turno é encaminhado pelo controlador de iniciativa.
  if (!preservarTurnoArmas) {
    sessao = encerraPreparoCombatente(encerrarTurnoEspecializacao(saiDoTurnoRecebido(sessao), derived), derived);
  }
  const expirou = [];
  /* ⚠ O REGISTRO DA VIRADA (2026-10-17). A renovação da casca de PE e o pagamento da manutenção são FATOS SEPARADOS, e quem
     os infere comparando o saldo de antes com o de depois erra justamente no caso comum: renovar 4 PE temporários e pagar 4 de
     manutenção deixa saldo líquido ZERO, e a nota diria "nada cobrado". Aqui cada um é anotado NO PONTO EM QUE ACONTECE, com o
     antes e o depois do próprio passo. É observabilidade pura: nenhum valor, ordem ou cobrança mudou, e o retorno só ganhou o
     campo `registro`.
       renovou        `[{ chave, de, para }]`  a casca que a virada entregou (a mesma fonte topa, e não soma)
       pagou          `[{ id, nome, valor, casca, reserva }]`  o que a virada cobrou de PE (a manutenção do Invencível sob o Sol, e a
                      Autonomia ao começar a cena), e de onde saiu
       encerrou       `[{ id, nome, motivo }]`  o estado que a virada desligou (foraDeCombate, quartaRodada, semEnergia, desligadoAMao)
       exaustaoGanha  a Exaustão que a virada entregou (a pendente do Invencível) */
  const registro = { renovou: [], pagou: [], encerrou: [], exaustaoGanha: 0 };
  // O fim do turno do motor de uso (CL1) cai aqui, com o registro já aberto, para o histórico dizer o que ele encerrou.
  if (!preservarTurnoArmas) sessao = expiraPeConjuradorEcl(encerraTurnoNoUso(sessao, registro));
  const renova = (s, entradas) => {
    const depois = aplicaPeTemporario(s, entradas);
    registro.renovou.push(...renovacoesDePe(s, depois));
    return depois;
  };
  // As duas descidas moram fora (`descidasDe`), para o fim do turno do aplicador usar as mesmas. Aqui elas descem TUDO.
  const { desce, desceBuff } = descidasDe(expirou, null);
  /* ⚠ A casca de PE do gatilho `rodada` volta ao teto AQUI, e não soma: ver
     `aplicaPeTemporario`. Sem `derived` nada acontece, que é o mesmo cuidado do
     `descansar`: quem não conseguiu calcular a ficha não sabe quanto entregar. */
  /* Os contadores "uma vez por rodada" voltam na virada (prefixo `rodada:` na
     chave, 2026-09-28). Ver `mesa` em afty-derive.js. */
  /* A Exaustão de Técnica desce, e a Expansão no ar perde uma rodada da duração
     (Etapa 9). Ver `avancaExpansaoNaRodada`. */
  const manutencaoFuria = custoManutencaoFuria(sessao, derived);
  const mantevePorRaiva = manutencaoFuria > 0
    && sessao.peAtual + peTempTotal({ peTempFontes: fontesPeElegiveis(sessao) }) >= manutencaoFuria;
  if (mantevePorRaiva) {
    const paga = gastaPe(sessao, manutencaoFuria);
    registro.pagou.push({ id: "ecl_lut_furia_raivosa", nome: "Fúria Raivosa", valor: manutencaoFuria, ...divisaoDoPagamento(sessao, paga) });
    sessao = paga;
  }
  const lutadorEcl = sessao.lutadorEcl ? virarRodadaLutador(sessao, derived, mantevePorRaiva) : null;
  const fontesDoLutador = lutadorEcl && !lutadorEcl.furia && sessao.lutadorEcl.furia
    ? encerrarFuriaLutador(sessao).pvTempFontes : null;
  const base = avancaExpansaoNaRodada({
    ...iniciaTurnoArmas(devolveUsos(sessao, (k) => k.startsWith("rodada:")), { novaRodada: true, preservarTurno: preservarTurnoArmas }),
    // A recarga da Técnica Máxima desce uma rodada (DA-08). Ver `avancaRecargas`.
    recargas: avancaRecargas(sessao),
    rodada: sessao.rodada + 1,
    ...(lutadorEcl ? { lutadorEcl } : {}),
    ...(fontesDoLutador ? { pvTempFontes: fontesDoLutador } : {}),
    ...(sessao.combatenteEcl ? { combatenteEcl: passarTurnoCombatente(sessao) } : {}),
    servosMovimentosUsados: 0,
    gungnir: sessao.rodada === 0 ? normalizaGungnir() : avancarGungnir(sessao.gungnir),
    combate: expirarEstadosDaRodada(sessao.combate, derived),
    // No Encontro (etapa 5) as durações não descem aqui: descem no fim do turno de quem aplicou.
    buffs: descerDuracoes ? sessao.buffs.map(desceBuff).filter(Boolean) : sessao.buffs,
    condicoes: descerDuracoes ? sessao.condicoes.map(desce).filter(Boolean) : sessao.condicoes,
  }, { descerExaustao: descerDuracoes });
  /* ⚠ SAIR DA RODADA 0 É COMEÇAR A CENA, e por isso a casca de `combate` entra
     junto aqui. A Ficha não tem botão de "iniciar combate": o que ela tem é o
     contador de rodada, que o Descansar zera. Sem esta linha, os 4 PE do Treino
     de Controle de Energia 2ª ("quando uma cena de combate iniciar") nunca
     chegariam a quem joga pela Ficha, só a quem joga pela aba de Encontros. */
  const comCena = sessao.rodada === 0
    ? renova(semSurpresaDoFamiliar(cenaNovaDoGolpe(base), derived), derived?.peTemporario?.combate ?? [])
    : base;
  /* ⚠ A GUARDA VOLTA CHEIA AQUI, as duas metades (autor, 2026-08-26). E a
     renovação vem DEPOIS do `desce` das condições: a condição que expirou nesta
     virada já saiu da lista, então a Guarda dela volta agora, e não só na
     rodada seguinte. */
  const comGuarda = renovaGuarda(
    renova(comCena, derived?.peTemporario?.rodada ?? []),
    derived,
  );
  const comFluxo = renovaFluxo(comGuarda, derived);
  const comDharma = sessao.rodada > 0 ? avancarRodadaDharma(comFluxo, derived) : comFluxo;
  const comAdaptacao = avancarAdaptacoesNaRodada(comDharma, derived, comDharma.rodada);
  const comArmas = avancaArmasTransformaveis(comAdaptacao, sessao.rodada === 0);
  // A casca de Preparo da Postura do Céu topa no começo de cada rodada.
  const comPreparo = topaPreparoTemp(comArmas, derived);
  /* As invocações (2026-09-30, Etapa 8): sair da rodada 0 é o combate começar
     (a Autonomia de quem já estava em campo, a contagem do Corpo do zero), e as
     outras viradas contam a duração do Corpo. */
  const comInvocacoes = sessao.rodada === 0
    ? iniciaInvocacoesNoCombate(comPreparo, derived, registro)
    : avancaInvocacoesNaRodada(comPreparo, derived);
  /* O Invencível sob o Sol e o Talismã do Ápice são DURAÇÃO (autor, 2026-11-17): no Encontro o contador e a cobrança vão
     para o fim do turno da própria ficha (`desceDuracoesDe`). */
  const semFrenesi = semFrenesiDaRodada(comInvocacoes);
  let proxima = rodadaBloodfeast(descerDuracoes ? avancaTalismaApice(avancaInvencivelSobOSol(semFrenesi, derived, registro)) : semFrenesi, derived);
  if (derived?.bloodfeast?.tem && derived.bloodfeast.ids.includes("regeneracao") && sessao.hpAtual < derived.hp / 2) {
    const r = rolarDano(preparaRolagemCura({ tipo: "dano", rotulo: "Regeneração Constante", dados: 2, faces: 8, fixo: derived.bloodfeast.modCon, tom: "cura" }, derived.efeitos));
    proxima = aplicaCura(registraRolagem(proxima, r), r.total, derived.hp);
  }
  proxima = consumirAcoesAddon(proxima, (derived?.acoesAddon ?? [])
    .filter((a) => a.tipo === "disparo").map((a) => a.estado));
  proxima = novaRodadaEspecializacao(proxima, { expirarSurto: sessao.rodada > 0 });
  /* O motor de uso (CL1): a duração dos usos desce e a manutenção passa a ser DEVIDA, sem débito (`registro.encerrou` e
     `registro.manutencaoDevida` dizem o que mudou). Na ficha individual o turno também vira aqui, como o das Especializações. */
  proxima = avancaUsoNaRodada(proxima, registro, { descerDuracoes });
  if (!preservarTurnoArmas) {
    proxima = despertaMahoraga(proxima, derived);
    proxima = iniciaPreparoCombatente(iniciaTurnoNoUso(iniciarTurnoEspecializacao(entraNoTurnoRecebido(proxima), derived), registro));
  }
  // A descida de todos consome a marca do turno das três chaves da própria ficha (ver `desceDuracoesDe`).
  if (descerDuracoes) proxima = semMarcaDeSessao(proxima);
  return { sessao: proxima, expirou, registro };
}

export function iniciaTurnoFicha(sessao, derived, rng = Math.random) {
  sessao = despertaMahoraga(sessao, derived);
  return iniciaPreparoCombatente(comTurnoVital(iniciaTurnoNoUso(iniciarTurnoEspecializacao(iniciaTurnoArmas(entraNoTurnoRecebido(sessao)), derived, rng))));
}

function vitalDosEstagios(sessao, estado) {
  return { ...vitalEmBranco(), ferimentos: sessao.vital?.ferimentos ?? [], estado };
}

function despertaMahoraga(sessao, derived) {
  const estado = sessao.estagiosMahoraga;
  if (!derived?.mahoraga || !estado?.aguardaTurno) return sessao;
  return {
    ...sessao, estagiosMahoraga: { ...estado, aguardaTurno: false }, vital: vitalDosEstagios(sessao, "vivo"),
    hpAtual: pvMaxEstagioMahoraga(derived.mahoraga.pvBase, estado.estagio),
  };
}

function novaCenaMahoraga(sessao, derived) {
  if (!derived?.mahoraga || sessao.estagiosMahoraga?.destruido || sessao.vital?.estado === "morto") return sessao;
  const proxima = resetarAdaptacao(despertaMahoraga(sessao, derived), derived.mahoraga.chave);
  const recargas = { ...proxima.recargas };
  delete recargas[FORCAR_GIRO.id];
  return { ...proxima, estagiosMahoraga: normalizaEstagiosMahoraga(), recargas };
}

/* ---------------- o que vale no próximo turno (P7, 2026-11-28) ----------------
   "No próximo turno do aliado, ele ganha uma ação de movimento" (Estrategista) e "uma ação comum adicional no próximo turno dele"
   (Inspirar Glória). O registro recebido com `proximoTurno` não conta rodadas de ninguém: o começo do turno de QUEM RECEBEU o
   marca (`noTurno`), e o fim desse turno o tira. Assim vale um turno só, em qualquer ordem de iniciativa, e quem o ganhou no
   meio do próprio turno o recebe no seguinte. */
function entraNoTurnoRecebido(sessao) {
  const buffs = listaDescida(sessao.buffs, (b) => (b?.rec && b.proximoTurno && !b.noTurno ? { ...b, noTurno: true } : b));
  return buffs === sessao.buffs ? sessao : { ...sessao, buffs };
}

function saiDoTurnoRecebido(sessao) {
  const buffs = listaDescida(sessao.buffs, (b) => (b?.rec && b.proximoTurno && b.noTurno ? null : b));
  return buffs === sessao.buffs ? sessao : { ...sessao, buffs };
}

/**
 * O que o ESTADO VITAL faz no início do turno de quem o vive (p.313): quem está nas Portas da Morte ganha o teste de morte
 * PENDENTE, que a pessoa rola por `rolaTesteDeMorte` (`ficha-morte.js`). NADA É ROLADO AQUI. Quem está de pé por Mesmo Morto
 * (Restringido) não está nas Portas e não ganha o teste. A perda das reações da ferida interna (p.314) acaba aqui também.
 */
function comTurnoVital(sessao) {
  const v = sessao.vital;
  if (!v) return sessao;
  const proximo = semReacoesAcabou(abreTesteDeMorte(v, { suprime: sessao.especializacaoSessao?.modoMorte === "mesmo_morto" }));
  return proximo === v ? sessao : { ...sessao, vital: proximo };
}

export function encerraTurnoFicha(sessao, derived, rng = Math.random) {
  return encerraPreparoCombatente(expiraPeConjuradorEcl(
    encerraTurnoNoUso(encerrarTurnoEspecializacao(saiDoTurnoRecebido(sessao), derived, rng)),
  ), derived);
}

/* O Talismã do Ápice desligado, com o contador zerado. */
const semApice = (combate) => ({ ...combate, [ESTADO_APICE]: null, talismaApiceRodadas: 0 });

/**
 * Fecha a rodada do Talismã do Ápice: "10 rodadas dentro de um combate", e o
 * autor decidiu em 2026-09-14 que ele desliga sozinho. Mesma contagem do
 * Invencível sob o Sol: ligar é a rodada 1, e a virada da décima desliga.
 */
function avancaTalismaApice(sessao) {
  const combate = sessao.combate ?? {};
  if (!combate[ESTADO_APICE]) return sessao;
  const rodadas = Math.max(1, inteiro(combate.talismaApiceRodadas, 1));
  if (!combate.ativo || rodadas >= RODADAS_APICE) return { ...sessao, combate: semApice(combate) };
  return { ...sessao, combate: { ...combate, talismaApiceRodadas: rodadas + 1 } };
}

/** Fecha a rodada do Ápice, entrega a Exaustão e paga a próxima se continuar. */
function avancaInvencivelSobOSol(sessao, derived, registro = null) {
  const combate = sessao.combate ?? {};
  const exaustao = limitaExaustao(Math.max(0, inteiro(sessao.exaustao, 0))
    + (combate.invencivelPendenteExaustao ? 1 : 0));
  const encerrar = () => ({
    ...sessao, exaustao,
    combate: { ...combate, invencivelSobOSol: false,
      invencivelRodadas: 0, invencivelPendenteExaustao: false },
  });
  /* O registro da virada (ver `proximaRodada`): a Exaustão que este passo entrega e o porquê de ele desligar o estado. */
  if (registro && combate.invencivelPendenteExaustao) registro.exaustaoGanha += 1;
  if (!combate.ativo || !combate.invencivelSobOSol
    || inteiro(combate.invencivelRodadas, 0) >= 4
    || Math.max(0, inteiro(sessao.peAtual, 0)) + peTempTotal(sessao) < 4) {
    const desliga = combate.invencivelPendenteExaustao || combate.invencivelSobOSol;
    if (registro && desliga) {
      registro.encerrou.push({
        id: "invencivelSobOSol", nome: "Invencível sob o Sol",
        motivo: !combate.invencivelSobOSol ? "desligadoAMao" : !combate.ativo ? "foraDeCombate" : inteiro(combate.invencivelRodadas, 0) >= 4 ? "quartaRodada" : "semEnergia",
      });
    }
    return desliga ? encerrar() : sessao;
  }
  const pago = gastaPe(sessao, 4);
  registro?.pagou.push({ id: "invencivelSobOSol", nome: "Invencível sob o Sol", valor: 4, ...divisaoDoPagamento(sessao, pago) });
  const pvTerra = Math.max(0, inteiro(derived?.nd, 0));
  const fonteTerra = "Invencível sob o Sol · Postura da Terra";
  return {
    ...pago, exaustao,
    pvTempFontes: pvTerra > 0
      ? { ...(pago.pvTempFontes ?? {}),
        [fonteTerra]: Math.max(pago.pvTempFontes?.[fonteTerra] ?? 0, pvTerra) }
      : pago.pvTempFontes,
    combate: { ...combate, invencivelSobOSol: true,
      invencivelRodadas: Math.max(1, inteiro(combate.invencivelRodadas, 1)) + 1,
      invencivelPendenteExaustao: true },
  };
}

/**
 * A cena de combate COMEÇOU: entrega as duas cascas de uma vez. A de `combate`
 * vale a cena inteira e a de `rodada` já vale a primeira rodada, senão o Completo
 * do Treino de Controle de Energia só valeria a partir da segunda.
 */
export function iniciaCombate(sessao, derived = null) {
  sessao = novaCenaMahoraga(sessao, derived);
  // O "próximo turno" de uma luta que acabou não atravessa para a seguinte.
  const sobrou = listaDescida(sessao.buffs, (b) => (b?.rec && b.proximoTurno ? null : b));
  if (sobrou !== sessao.buffs) sessao = { ...sessao, buffs: sobrou };
  sessao = cenaNovaDoGolpe(
    iniciaTurnoArmas(avancaArmasTransformaveis(aplicaPatchCombate(sessao, { ativo: true }, derived), true), { novaRodada: true }),
  );
  if (!derived) return sessao;
  sessao = semSurpresaDoFamiliar(sessao, derived);
  const comCena = aplicaPeTemporario(sessao, derived.peTemporario?.combate ?? []);
  const comFluxo = renovaFluxo(comCena, derived);
  // A Guarda entra junto: a primeira rodada já é rodada, e sem isto o mestre
  // abriria o combate com o chefe sem casca nenhuma até virar a rodada 2. A casca
  // de Preparo da Postura do Céu também, pelo mesmo motivo.
  return iniciaInvocacoesNoCombate(topaPreparoTemp(
    renovaGuarda(aplicaPeTemporario(comFluxo, derived.peTemporario?.rodada ?? []), derived),
    derived,
  ), derived);
}

function semSurpresaDoFamiliar(sessao, derived) {
  if (!sessao.conjuradorEcl?.familiarPresente || derived?.familiarEcl?.forma !== "falcao" || !derived.familiarEcl.presente) return sessao;
  const condicoes = listaDescida(sessao.condicoes, (c) => (typeof c === "string" ? c : c?.nome) === "Surpreso" ? null : c);
  return condicoes === sessao.condicoes ? sessao : defineCondicoes(sessao, condicoes);
}

/* ============================================================ */
/* FADIGA DO ECLESIASTES (P3 do Conjurador, 2026-11-29)          */
/* ============================================================ */
/* Rework de Feitiços (docs/eclesiastes-feiticos.md): "A Fadiga se acumula até alcançar a metade do seu BT, arredondada para
   baixo. Quando atingir esse valor, volte a 0 pontos de Fadiga e receba 1 ponto de Exaustão. Caso receba vários pontos de Fadiga
   de uma vez, aplique um de cada vez." Cada Descanso, Curto ou Longo, tira 1 (ver `descansar`). O contador é `sessao.fadigaEcl`,
   só das fichas da edição, e NÃO é a Fadiga Mental do Vislumbre Celeste, que mora no estado de combate. */

/** Quantos pontos de Fadiga viram 1 Exaustão: metade do BT, para baixo. 0 quer dizer que nada converte. */
export const limiteFadigaEcl = (bt) => Math.max(0, Math.floor(inteiro(bt, 0) / 2));

export const fadigaEclDe = (sessao) => Math.max(0, inteiro(sessao?.fadigaEcl, 0));

/**
 * A conversão, pura: de um total acumulado de Fadiga, quanto sobra no contador e quantos Níveis de Exaustão saem dele.
 * Aplicar um ponto de cada vez dá o mesmo resultado que o resto e o quociente pelo limite.
 */
export function converteFadigaEcl(fadiga, bt) {
  const total = Math.max(0, inteiro(fadiga, 0));
  const limite = limiteFadigaEcl(bt);
  if (!limite) return { fadiga: total, exaustao: 0 };
  return { fadiga: total % limite, exaustao: Math.floor(total / limite) };
}

/**
 * Soma pontos de Fadiga à sessão (negativo remove, sem passar de 0 e sem converter) e já converte o que encher em Exaustão. É o
 * verbo da Liberação Máxima e dos poderes. Fora do Eclesiastes devolve a mesma sessão.
 */
export function somaFadigaEcl(sessao, derived, pontos) {
  if (!derived?.eclesiastes) return sessao;
  const delta = inteiro(pontos, 0);
  if (!delta) return sessao;
  const atual = fadigaEclDe(sessao);
  if (delta < 0) {
    const fadigaEcl = Math.max(0, atual + delta);
    return fadigaEcl === atual ? sessao : { ...sessao, fadigaEcl };
  }
  const r = converteFadigaEcl(atual + delta, derived.maestria);
  return {
    ...sessao, fadigaEcl: r.fadiga,
    ...(r.exaustao ? { exaustao: limitaExaustao(inteiro(sessao.exaustao, 0) + r.exaustao) } : {}),
  };
}

export function somaExaustaoEcl(sessao, derived, pontos) {
  if (!derived?.eclesiastes) return sessao;
  return { ...sessao, exaustao: limitaExaustao(inteiro(sessao.exaustao, 0) + inteiro(pontos, 0)) };
}

/* ============================================================ */
/* A RECARGA DOS USOS NOS DOIS DESCANSOS DO ECLESIASTES          */
/* ============================================================ */
/* O Descanso Longo zera todos os contadores. O Curto mantém os de recarga SÓ LONGA, e zera os demais ("por descanso", "curto ou
   longo", cena, rodada e turno). A chave da sessão não diz a recarga, então quem diz é o derive (Habilidades, Talentos, origem) e,
   para o contador que só nasce no uso, a lista abaixo, auditada pelo texto em 2026-11-29. ⚠ Uso novo que só volta no Longo: dê a
   ele a chave com o prefixo `longo:`, e o Curto o mantém sem mexer aqui. */
const PREFIXOS_DE_RECARGA_LONGA = [
  "longo:",
  "cargas:",   // cargas de encantamento: "descanso longo"
  "criacao:",  // item consumível criado por Feitiço: "uma vez por descanso longo"
];
const USOS_LONGOS_AVULSOS = new Set([
  CHAVE_SURTO_ECL,
  "aptidao:anular_tecnica",  // "por descanso longo"
  "aptidao:aura_anuladora",  // "Você recupera esses usos em um descanso longo"
]);
/* O catálogo marca Adepto de Medicina como `longo`, mas o texto manda usar o Suporte em Combate ("descanso curto ou longo"). */
const USOS_DE_CURTO_NO_ECLESIASTES = new Set(["talento:tal_adepto_de_medicina"]);

function chavesLongasDoDerivado(derived) {
  const contadores = [
    ...Object.values(derived?.usosHabilidades ?? {}),
    ...Object.values(derived?.mesa ?? {}).map((m) => m?.usos),
    ...["vigor", "energia", "resiliencia", "inumaki"].map((k) => derived?.origensUso?.[k]?.usos),
  ];
  return new Set(contadores.filter((u) => u?.recarga === "longo" && u.chave).map((u) => u.chave));
}

/** Este contador de `sessao.usos` só volta no Descanso Longo do Eclesiastes? */
export function usoSoVoltaNoDescansoLongo(chave, derived, longas = chavesLongasDoDerivado(derived)) {
  if (USOS_DE_CURTO_NO_ECLESIASTES.has(chave)) return false;
  return longas.has(chave) || USOS_LONGOS_AVULSOS.has(chave) || chave === CHAVE_USO_RITUALISTA
    || PREFIXOS_DE_RECARGA_LONGA.some((p) => chave.startsWith(p))
    /* O item "uma vez por dia" volta só no Longo (autor, 2026-11-29). */
    || (chave.startsWith("item:") && chave.endsWith(":dia"));
}

/**
 * O que o Eclesiastes muda sobre o descanso inteiro (autor, 2026-11-29). `cheio` é o resultado do descanso de sempre e `antes` a
 * sessão de onde ele partiu. O Curto faz tudo o que o descanso faz (encerra a cena, repara Invocações, zera os contadores
 * especiais), menos isto:
 *   PV e PE     metade do PV base e do PE máximo (o Longo, os dois inteiros), até o máximo. A cura quita o saldo negativo antes
 *   Morte       o Curto mantém as Falhas de Morte, que só caem no Longo (p.313)
 *   Usos        o Curto mantém os de recarga só longa
 *   Preparo     o Curto recupera metade do máximo (texto das Artes do Combate)
 *   Fadiga      os dois tiram 1
 *   Exaustão    o Longo tira 1
 *   Dados de Vida não existem na edição
 */
function descansoDoEclesiastes(antes, cheio, derived, curto) {
  const parte = (v) => {
    const total = Math.max(0, inteiro(v, 0));
    return curto ? Math.floor(total / 2) : total;
  };
  const tetoCura = curto ? tetoDeCuraEcl(antes, derived.hp) : derived.hp;
  const curado = curaNaSessao({ hpAtual: antes.hpAtual, vital: antes.vital ?? vitalEmBranco() }, parte(derived.hpBase), tetoCura);
  const tetoPe = Math.max(0, inteiro(derived.pe, 0));
  const longas = chavesLongasDoDerivado(derived);
  const preparoMax = Math.max(0, inteiro(derived.pontosPreparo, 0));
  const preparo = Math.min(preparoMax, preparoDe(antes, preparoMax) + Math.floor(preparoMax / 2));
  const { dadosVida: _semDadosDeVida, ...resto } = cheio;
  const estado = normalizaConjuradorEcl(antes.conjuradorEcl);
  const avancada = temPoderConjuradorEcl(derived, idCj(107));
  const bt = Math.max(1, inteiro(derived.bt ?? derived.maestria, 1));
  const reservaEnergia = temPoderConjuradorEcl(derived, idCj(101))
    ? (avancada ? (curto ? bt : 2 * bt) : (curto ? Math.max(1, Math.floor(bt / 2)) : bt)) : 0;
  return {
    ...resto,
    conjuradorEcl: {
      ...estado, ...SEM_CONJURACAO_ECL, reservaEnergia, peTempAteTurno: {},
      ...(curto ? {} : {
        pvSacrificados: 0, feiticosPreparados: [], preparacaoDisponivel: temPoderConjuradorEcl(derived, idCj(104)),
      }),
    },
    hpAtual: curado.hpAtual,
    peAtual: Math.max(0, Math.min(tetoPe, inteiro(antes.peAtual, 0) + parte(derived.pe))),
    ...(antes.vital ? { vital: { ...curado.vital, ...(curto ? {} : { falhas: 0, massivoPendente: false }), ataque: null, semReacoes: false } } : {}),
    fadigaEcl: Math.max(0, fadigaEclDe(antes) - 1),
    ...(curto
      ? {
        usos: { ...cheio.usos, ...Object.fromEntries(Object.entries(antes.usos ?? {})
          .filter(([chave]) => usoSoVoltaNoDescansoLongo(chave, derived, longas))) },
        preparoAtual: preparo >= preparoMax ? null : preparo,
      }
      : { exaustao: limitaExaustao(Math.max(0, inteiro(cheio.exaustao, 0) - 1)) }),
  };
}

/**
 * Descanso. Zera os usos gastos e os buffs com duração, e devolve os recursos.
 *
 * ⚠ FORA DO ECLESIASTES O BOTÃO É UM SÓ E DEVOLVE TUDO, por decisão do autor (a D3, respondida em
 * 2026-09-23 como "Manter um botão só"), e o `tipo` é ignorado.
 *
 * Na ficha do Eclesiastes (`derived.eclesiastes`) há dois descansos (autor, 2026-11-29): `tipo` "curto" ou "longo", e sem ele
 * vale o Longo. Ver `descansoDoEclesiastes`.
 *
 * ⚠ SEM `derived` a sessão volta INTACTA (2026-08-09). O `?? 0` abaixo fazia um
 * descanso sem os derivados ZERAR o PV e o PE em vez de reenchê-los, que é o
 * oposto do que o botão promete e não tem desfazer. Quem chama sem derivados é
 * quem não conseguiu calcular a ficha, e nesse caso não mexer é a única resposta
 * honesta: não dá para reencher até um máximo que ninguém sabe qual é.
 */
export function descansar(sessao, derived, { marioneteId = null, tipo = "longo" } = {}) {
  if (!derived) return sessao;
  /* Quem morreu não se levanta descansando (CL2): devolver a vida a um corpo morto é a mesa escrevendo o PV à mão. */
  if (sessao.vital?.estado === "morto") return sessao;
  sessao = novaCenaMahoraga(sessao, derived);
  sessao = encerrarAcoesAddon(sessao);
  // O Mecha devolve o PV atual às componentes antes de reparar só a escolhida.
  const mesa = separaMecha(sessao);
  // O descanso encerra os usos com duração e a concentração (CL1), e devolve o estado de uso ao branco. O anel de ids fica.
  const cheio = zeraUsoNoDescanso({
    ...sessao,
    especializacaoSessao: {},
    // O descanso desmancha as paredes e cortinas erguidas (CL3).
    barreiras: barreirasEmBranco(),
    /* O descanso longo derruba as falhas de morte (p.313) e tira o corpo das Portas porque o PV volta cheio. Os Ferimentos
       Complexos NÃO saem (p.314). Os Dados de Vida gastos voltam (p.335, "recupera todos os seus dados de vida gastos"): o
       botão da Ficha é um só e devolve tudo (a D3 de 2026-09-23). */
    ...(sessao.vital ? { vital: vitalNoDescanso(sessao.vital) } : {}),
    dadosVida: { gastos: {} },
    dharma: normalizaDharma(),
    slime: null,
    gungnir: normalizaGungnir(),
    energiaEmVida: derived?.bloodfeast?.tem ? 3 : 0,
    bloodfeast: { ...normalizaBloodfeast(), sanidade: normalizaBloodfeast(sessao.bloodfeast).sanidade, bleed: normalizaBloodfeast(sessao.bloodfeast).bleed },
    hpAtual: Math.max(0, derived?.hp ?? 0),
    peAtual: Math.max(0, derived?.pe ?? 0),
    pvTempFontes: {},
    // A casca de PE morre com a cena, então o descanso a zera junto com a de PV.
    peTempFontes: {},
    exaustao: limitaExaustao(Math.max(0, inteiro(sessao.exaustao, 0))
      + (sessao.combate?.invencivelPendenteExaustao ? 1 : 0)),
    // A Expansão no ar fecha sem Exaustão: o descanso devolve tudo.
    combate: expirarEstadosDaRodada(semAmpliacoesRecursos(semApice({
      ...(encerraExpansao(sessao, "descanso").combate ?? {}), invencivelSobOSol: false,
      invencivelRodadas: 0, invencivelPendenteExaustao: false,
    }), derived), derived, { descanso: true }),
    exaustaoTecnica: null,
    rodada: 0,
    propriedadesArmas: iniciaTurnoArmas(sessao, { novaRodada: true }).propriedadesArmas,
    ...(sessao.lutadorEcl ? { lutadorEcl: preferenciasLutador(sessao) } : {}),
    ...(sessao.combatenteEcl ? { combatenteEcl: {
      golpePessoal: sessao.combatenteEcl.golpePessoal,
      ambienteAtual: sessao.combatenteEcl.ambienteAtual,
      planejamento: sessao.combatenteEcl.planejamento,
      pistasExplorador: sessao.combatenteEcl.pistasExplorador,
      armadilhas: sessao.combatenteEcl.armadilhas,
      instalacoesArmadilha: sessao.combatenteEcl.instalacoesArmadilha,
    } } : {}),
    // A Guarda volta a zero com a rodada: fora de combate não há guarda erguida,
    // e o próximo `iniciaCombate` (ou a saída da rodada 0) a reergue cheia.
    guardaGolpes: 0,
    guardaEncerrada: false,
    /* Todo contador volta cheio, MENOS o de recarga `manual` (2026-10-12): as
       Doses de sangue do Vampiro só enchem quando ele se alimenta, e quem anota é
       o jogador pelo mais do contador. */
    usos: Object.fromEntries(Object.entries(sessao.usos ?? {}).filter(([k]) => k.startsWith("manual:"))),
    // A recarga da Técnica Máxima zera no descanso (DA-08).
    recargas: {},
    /* O contador de sessão que pede (`zeraNoDescanso`) volta ao início: os
       Pontos de Sangue da Briar começam em 0 a cada sessão. Os outros ficam. */
    contadoresSessao: zeraContadoresNoDescanso(sessao.contadoresSessao, derived?.contadoresSessao),
    // Só a Marionete escolhida recebe o reparo completo. As outras não enchem.
    invocacoes: descansaInvocacoes(mesa.invocacoes, derived, marioneteId),
    // A Reserva para Invocação volta com o descanso (2026-09-30).
    reservaInvocacao: { usada: false, modo: null, restantes: 0 },
    // A cena acaba no descanso: a Quimera da cena e os líderes de Horda dissipada.
    quimeraDaCena: null,
    lideresDeHordaDissolvida: [],
    // O Titã enche junto: a regra de membro perdido some com um descanso, do
    // mesmo espírito da Invocação abatida (`descansaInvocacoes` acima).
    tita: { cabeca: null, membros: [] },
    /* O Preparo enche. O livro separa os dois descansos (*"Em um descanso curto,
       você recupera metade do seu máximo, enquanto em um descanso longo os
       recupera por completo"*), e o botão da Ficha é um só e devolve tudo, por
       decisão do autor (2026-09-23, a D3 respondida como "manter um botão").
       A casca da Postura do Céu morre com a cena, como as de PV e PE. */
    preparoAtual: null,
    preparoTemp: 0,
    /* O descanso fecha a cena: sai o buff com rodadas e a instância de um Pacote para Aliados que não é permanente (`terminaNoDescanso`,
       ficha/pacotes-aliados.js). A opção continua na biblioteca do personagem, e nada volta ligado sozinho. */
    buffs: sessao.buffs.filter((b) => b.rodadas == null && !b.terminaNoDescanso),
    condicoes: sessao.condicoes
      .filter((c) => c.rodadas == null)
      .filter((c) => c.id !== CHAVE_CONDICAO_RITUAL_ESTENDIDO),
    ritualAtual: null,
  });
  return derived.eclesiastes ? descansoDoEclesiastes(sessao, cheio, derived, tipo === "curto") : cheio;
}

/**
 * O contador de usos das habilidades (`derived.usosHabilidades`, só o
 * Combatente por enquanto). A sessão guarda os GASTOS, e não os restantes, sob a
 * chave `hab:<id>`: subir de nível aumenta o máximo e os usos novos já nascem
 * livres. O `descansar` zera os contadores de uma vez, e só o Descanso Curto do
 * Eclesiastes mantém os de recarga longa (ver `usoSoVoltaNoDescansoLongo`).
 */
export function usosGastosDe(sessao, chave) {
  if (usandoEmMesa(sessao)) return 0;
  return Math.max(0, inteiro(sessao?.usos?.[chave], 0));
}

/** Gasta (`delta` positivo) ou devolve (negativo) usos, sempre entre 0 e o máximo. */
export function marcaUso(sessao, usos, delta) {
  if (!usos?.chave || usandoEmMesa(sessao)) return sessao;
  const max = Math.max(0, inteiro(usos.max, 0));
  const antes = usosGastosDe(sessao, usos.chave);
  const depois = Math.max(0, Math.min(max, Math.min(max, antes) + inteiro(delta, 0)));
  if (depois === antes) return sessao;
  return { ...sessao, usos: { ...(sessao.usos || {}), [usos.chave]: depois } };
}

/* ============================================================ */
/* RECARGA DA TÉCNICA MÁXIMA (autor, 2026-10-08)                 */
/* ============================================================ */
/* "após ser usada, você deve esperar uma quantidade de rodadas igual a 6 –
   metade do seu Bônus de Treinamento para poder utilizá-la novamente."

   A sessão guarda, por id do Feitiço, quantas rodadas FALTAM. O total vem da
   linha pronta do derive (`tecnicaMaxima.recarga`), que é o único lugar que
   conhece o BT e o Manual de Técnica.

   ⚠ O SHIKIGAMI ESPERA A DISSIPAÇÃO (DA-03, regra de identidade): "O tempo de
   recarga da sua Técnica Máxima, caso seja de Criação de Shikigami, passa a ser
   contabilizado após ele ser dissipado." A recarga fica `aguardando: "dissipar"`
   e só começa quando a invocação ligada sai de campo depois de ter estado nele
   (`vistoEmCampo`). Sem isso, usar a Técnica antes de pôr o shikigami em campo
   soltaria a recarga na virada seguinte. Há também o botão manual.

   ⚠ O FIM DO COMBATE NÃO ZERA (DA-08): ela desce pelas rodadas da sessão, aceita
   ajuste à mão e zera no descanso. */
function normalizaRecargas(bruto) {
  const out = {};
  if (!bruto || typeof bruto !== "object") return out;
  for (const [id, r] of Object.entries(bruto)) {
    if (!r || typeof r !== "object") continue;
    const restantes = Math.max(0, inteiro(r.restantes, 0));
    const aguardando = r.aguardando === "dissipar" ? "dissipar" : null;
    if (!restantes && !aguardando) continue;
    out[id] = {
      restantes,
      aguardando,
      invocacaoId: typeof r.invocacaoId === "string" ? r.invocacaoId : null,
      vistoEmCampo: !!r.vistoEmCampo,
      total: Math.max(restantes, inteiro(r.total, restantes)),
    };
  }
  return out;
}

/** A recarga corrente de uma Técnica Máxima, ou `null` quando ela está livre. */
export const recargaDe = (sessao, id) => usandoEmMesa(sessao) ? null : normalizaRecargas(sessao?.recargas)[id] ?? null;

/**
 * O que a Ficha precisa saber para o botão Usar: se dá, e por que não dá.
 * `linha` é a linha pronta do Feitiço (`derived.feiticos.lista`). A ordem dos
 * motivos é a ordem em que a mesa os resolveria: a regra, a trava, a recarga e
 * por último o PE.
 */
export function situacaoDaTecnicaMaxima(sessao, linha) {
  const tm = linha?.tecnicaMaxima;
  if (!tm) return null;
  const recarga = recargaDe(sessao, linha.id);
  const custo = Math.max(0, inteiro(linha.custoPE, 0));
  const peDisponivel = saldoParaUso(sessao, Math.max(0, inteiro(sessao?.peAtual, 0)) + peTempTotal(sessao));
  let motivo = null;
  if (tm.valida === false) motivo = "Indisponível";
  else if (linha.bloqueado) motivo = linha.bloqueado;
  else if (recarga?.aguardando) motivo = "Aguarda Dissipar";
  else if (recarga?.restantes > 0) motivo = `Recarga ${recarga.restantes}`;
  else if (peDisponivel < custo) motivo = "PE Insuficiente";
  return { disponivel: !motivo, motivo, recarga, custo, total: Math.max(0, inteiro(tm.recarga, 0)) };
}

/**
 * Usar a Técnica Máxima (DA-08): confere a disponibilidade, o requisito e o PE,
 * gasta o custo final pelo `gastaPe` (casca primeiro, como todo gasto) e abre a
 * recarga. A rolagem continua sendo a da linha, que a Ficha oferece como sempre.
 * Sem condição de uso, nada muda.
 */
export function usaTecnicaMaxima(sessao, linha) {
  const s = situacaoDaTecnicaMaxima(sessao, linha);
  if (!s?.disponivel) return sessao;
  const pago = s.custo > 0 ? gastaPe(sessao, s.custo) : sessao;
  if (usandoEmMesa(sessao)) return { ...pago };
  if (!s.total) return pago;
  const invocacaoId = linha.tecnicaMaxima.invocacaoId ?? null;
  const aguarda = linha.tecnicaMaxima.inicioRecarga === "aoDissipar";
  const entrada = aguarda
    ? {
      restantes: 0, aguardando: "dissipar", invocacaoId, total: s.total,
      vistoEmCampo: !!invocacaoId && estadoDaInvocacao(pago, invocacaoId).estado === "ativa",
    }
    : { restantes: s.total, aguardando: null, invocacaoId: null, total: s.total, vistoEmCampo: false };
  return { ...pago, recargas: { ...normalizaRecargas(pago.recargas), [linha.id]: entrada } };
}

/** O botão manual do Shikigami: a invocação se foi, a recarga começa agora. */
export function iniciaRecargaPendente(sessao, id) {
  const r = recargaDe(sessao, id);
  if (!r?.aguardando) return sessao;
  return {
    ...sessao,
    recargas: { ...normalizaRecargas(sessao.recargas), [id]: { ...r, aguardando: null, restantes: r.total } },
  };
}

/** Ajuste à mão das rodadas que faltam (nunca abaixo de zero). */
export function ajustaRecarga(sessao, id, delta) {
  const recargas = normalizaRecargas(sessao?.recargas);
  const atual = recargas[id] ?? { restantes: 0, aguardando: null, invocacaoId: null, total: 0, vistoEmCampo: false };
  const restantes = Math.max(0, atual.restantes + inteiro(delta, 0));
  const proximo = { ...recargas, [id]: { ...atual, restantes, total: Math.max(atual.total, restantes) } };
  return { ...sessao, recargas: normalizaRecargas(proximo) };
}

/* A invocação saiu de campo: toda recarga que esperava por ela começa. */
function soltaRecargasDaInvocacao(sessao, invId) {
  const recargas = normalizaRecargas(sessao?.recargas);
  let mudou = false;
  for (const [id, r] of Object.entries(recargas)) {
    if (r.aguardando && r.invocacaoId === invId) {
      recargas[id] = { ...r, aguardando: null, restantes: r.total };
      mudou = true;
    }
  }
  return mudou ? { ...sessao, recargas } : sessao;
}

/* A virada da rodada: a pendente vê se o shikigami esteve e saiu de campo, e a
   corrente desce um. A que zera some. */
function avancaRecargas(sessao) {
  const out = {};
  for (const [id, r] of Object.entries(normalizaRecargas(sessao?.recargas))) {
    let atual = r;
    if (atual.aguardando && atual.invocacaoId) {
      const emCampo = estadoDaInvocacao(sessao, atual.invocacaoId).estado === "ativa";
      if (emCampo) atual = { ...atual, vistoEmCampo: true };
      else if (atual.vistoEmCampo) atual = { ...atual, aguardando: null, restantes: atual.total };
    }
    if (atual.aguardando) { out[id] = atual; continue; }
    const restantes = atual.restantes - 1;
    if (restantes > 0) out[id] = { ...atual, restantes };
  }
  return out;
}

/* ============================================================ */
/* A EXPANSÃO DE DOMÍNIO NA SESSÃO (Etapa 9, 2026-10-08)          */
/* ============================================================ */
/**
 * A Expansão aberta mora no `combate` da sessão, que é o que o derive lê:
 *   • `dominioAtivo`: o id (o booleano antigo continua valendo, ver
 *     `resolveCombate`);
 *   • `dominioFase`: `ativa`, `confronto`, `estendido` ou `contestando`
 *     (DA-15). Sem fase, vale `ativa`;
 *   • `dominioRodadas`: as rodadas que faltam da duração;
 *   • `dominioPvDomo` e `dominioPvDomoMax`: o domo, quando a versão tem;
 *   • `dominioExaustao`: a Exaustão de Técnica que o fechamento vai cobrar,
 *     fixada na abertura (a versão e o Acerto Garantido daquela hora);
 *   • `dominioNome`: o nome, para o registro do fechamento.
 *
 * A EXAUSTÃO DE TÉCNICA (DA-16) é outro contador, `sessao.exaustaoTecnica`
 * `{ restantes, total, fonte }`, e NÃO é o Nível de Exaustão (`sessao.exaustao`).
 * Livro: 1 rodada na Incompleta, 2 na Completa, 4 na Completa com Acerto
 * Garantido e 5 na Sem Barreiras, "só aplicada após o domínio ser desmanchado".
 * Ela desce na virada da rodada, aceita ajuste à mão e zera no descanso.
 */
const CHAVES_DA_EXPANSAO = [
  "dominioFase", "dominioRodadas", "dominioPvDomo", "dominioPvDomoMax", "dominioExaustao", "dominioNome",
  // CL3: o vínculo do Confronto e da Contestação com o outro participante morre junto com a Expansão.
  "dominioConfronto", "dominioContestando",
];

export function normalizaExaustaoTecnica(bruto) {
  const restantes = Math.max(0, inteiro(bruto?.restantes, 0));
  if (!restantes) return null;
  return {
    restantes,
    total: Math.max(restantes, inteiro(bruto?.total, restantes)),
    fonte: typeof bruto?.fonte === "string" ? bruto.fonte : "",
  };
}
export const exaustaoTecnicaDe = (sessao) => normalizaExaustaoTecnica(sessao?.exaustaoTecnica);

/** A Expansão aberta na sessão, lida, ou `null`. */
export function expansaoNaSessao(sessao) {
  const c = sessao?.combate ?? {};
  if (!c.dominioAtivo) return null;
  const opcional = (v) => (v == null ? null : Math.max(0, inteiro(v, 0)));
  return {
    id: typeof c.dominioAtivo === "string" ? c.dominioAtivo : null,
    fase: FASES_DOMINIO.includes(c.dominioFase) ? c.dominioFase : "ativa",
    rodadas: opcional(c.dominioRodadas),
    pvDomo: opcional(c.dominioPvDomo),
    pvDomoMax: opcional(c.dominioPvDomoMax),
    exaustao: Math.max(0, inteiro(c.dominioExaustao, 0)),
    nome: typeof c.dominioNome === "string" ? c.dominioNome : "",
  };
}

/**
 * Se a Expansão desta linha pode abrir agora, e por que não. `linha` é a linha
 * pronta do derive (`derived.dominios.lista`). Ordem dos motivos: o que já está
 * no ar, a mesa, a regra e por último o PE.
 *
 * ⚠ A EXAUSTÃO DE TÉCNICA NÃO TRAVA A ABERTURA. A DA-16 diz que ela não bloqueia
 * Aptidões, e a Expansão é uma. A leitura é NOVA DECISÃO NECESSÁRIA
 * (`a-fazer.md`).
 */
export function situacaoDaExpansao(sessao, linha) {
  if (!linha) return null;
  const aberta = expansaoNaSessao(sessao);
  const custo = Math.max(0, inteiro(linha.custo, 0));
  const pe = saldoParaUso(sessao, Math.max(0, inteiro(sessao?.peAtual, 0)) + peTempTotal(sessao));
  let motivo = null;
  if (aberta) motivo = aberta.id === linha.id ? "Expansão Aberta" : "Outra Expansão Aberta";
  else if (!usandoEmMesa(sessao) && !sessao?.combate?.ativo) motivo = "Fora de Combate";
  else if (linha.valida === false) motivo = "Expansão Inválida";
  else if (pe < custo) motivo = "PE Insuficiente";
  return { podeAbrir: !motivo, motivo, custo, aberta: aberta && aberta.id === linha.id ? aberta : null };
}

/**
 * ABRIR (Ação Comum, DA-10): paga o PE pelo `gastaPe`, entra na fase `ativa` e
 * guarda a duração, o domo e a Exaustão que o fechamento vai cobrar. Sem
 * condição de abrir, nada muda (DA-17: ERRO não abre).
 */
export function abreExpansao(sessao, linha) {
  const s = situacaoDaExpansao(sessao, linha);
  if (!s?.podeAbrir) return sessao;
  const pago = s.custo > 0 ? gastaPe(sessao, s.custo) : sessao;
  const pvDomo = linha.temDomo ? Math.max(0, inteiro(linha.pvBarreira, 0)) : null;
  return {
    ...pago,
    combate: {
      ...(pago.combate ?? {}),
      dominioAtivo: linha.id,
      dominioFase: "ativa",
      dominioRodadas: Math.max(1, inteiro(linha.duracao, 1)),
      dominioPvDomo: pvDomo,
      dominioPvDomoMax: pvDomo,
      dominioExaustao: Math.max(0, inteiro(linha.exaustaoTecnica, 0)),
      dominioNome: linha.nome || "Expansão de Domínio",
    },
  };
}

/** Troca de fase (Confronto, Estendido, Contestando, ou de volta a Ativa). */
export function defineFaseDaExpansao(sessao, fase) {
  if (!expansaoNaSessao(sessao) || !FASES_DOMINIO.includes(fase)) return sessao;
  return { ...sessao, combate: { ...sessao.combate, dominioFase: fase } };
}

/**
 * FECHAR. `motivo` decide a Exaustão de Técnica:
 *   • `interrompida`: o Golpe de Oportunidade derrubou a abertura (DA-15). O PE
 *     fica gasto e não há Exaustão, porque a Expansão nem chegou a abrir;
 *   • `descanso`: o descanso devolve tudo, a Exaustão junto;
 *   • os outros (`encerrada`, `duracao`, `domo`, `perdeu`, `fimDoCombate`):
 *     o domínio foi desmanchado, e a Exaustão começa agora.
 * A Exaustão nova não soma com a que já corre: fica a maior.
 */
export function encerraExpansao(sessao, motivo = "encerrada", linha = null) {
  const aberta = expansaoNaSessao(sessao);
  if (!aberta) return sessao;
  const combate = { ...(sessao.combate ?? {}), dominioAtivo: null };
  for (const k of CHAVES_DA_EXPANSAO) delete combate[k];
  const cobra = motivo !== "interrompida" && motivo !== "descanso";
  const pontos = cobra ? (aberta.exaustao || Math.max(0, inteiro(linha?.exaustaoTecnica, 0))) : 0;
  combate.dominioUltimoFechamento = { rodada: sessao.rodada ?? 0, motivo, exaustao: pontos, nome: aberta.nome };
  const atual = exaustaoTecnicaDe(sessao);
  const exaustaoTecnica = pontos > (atual?.restantes ?? 0)
    ? { restantes: pontos, total: pontos, fonte: aberta.nome || "Expansão de Domínio" }
    : atual;
  return { ...sessao, combate, exaustaoTecnica };
}

/** O domo perde (ou recupera, com negativo) PV. A zero, ele cai e a Expansão fecha. */
export function danoNoDomo(sessao, bruto) {
  const aberta = expansaoNaSessao(sessao);
  if (aberta?.pvDomo == null) return sessao;
  return defineDomo(sessao, aberta.pvDomo - inteiro(bruto, 0));
}

/** O PV do domo à mão, entre 0 e o máximo da abertura. */
export function defineDomo(sessao, valor) {
  const aberta = expansaoNaSessao(sessao);
  if (aberta?.pvDomo == null) return sessao;
  const teto = aberta.pvDomoMax ?? aberta.pvDomo;
  const pv = Math.max(0, Math.min(teto, inteiro(valor, aberta.pvDomo)));
  const com = { ...sessao, combate: { ...sessao.combate, dominioPvDomo: pv } };
  return pv === 0 ? encerraExpansao(com, "domo") : com;
}

/** Ajuste à mão das rodadas que faltam da Expansão. A zero, ela fecha. */
export function ajustaRodadasDaExpansao(sessao, delta) {
  const aberta = expansaoNaSessao(sessao);
  if (!aberta || aberta.rodadas == null) return sessao;
  const rodadas = Math.max(0, aberta.rodadas + inteiro(delta, 0));
  const com = { ...sessao, combate: { ...sessao.combate, dominioRodadas: rodadas } };
  return rodadas === 0 ? encerraExpansao(com, "duracao") : com;
}

/** Ajuste à mão da Exaustão de Técnica. "Curar" (a Lendária de Energia Reversa) é zerar. */
export function ajustaExaustaoTecnica(sessao, delta) {
  const atual = exaustaoTecnicaDe(sessao) ?? { restantes: 0, total: 0, fonte: "" };
  const restantes = Math.max(0, atual.restantes + inteiro(delta, 0));
  return { ...sessao, exaustaoTecnica: normalizaExaustaoTecnica({ ...atual, restantes, total: Math.max(atual.total, restantes) }) };
}
export const curaExaustaoTecnica = (sessao) => ({ ...sessao, exaustaoTecnica: null });

/* A virada da rodada: a Exaustão que já corria desce um, e DEPOIS a Expansão no
   ar perde uma rodada. A que zera fecha, e a Exaustão dela começa cheia, sem
   perder a primeira rodada na mesma virada. */
function avancaExpansaoNaRodada(sessao, { descerExaustao = true } = {}) {
  /* A Exaustão de Técnica é DURAÇÃO (autor, 2026-11-17): no Encontro ela desce no fim do turno da própria ficha
     (`desceDuracoesDe`), e a virada só mexe na Expansão. */
  const exaustao = exaustaoTecnicaDe(sessao);
  const desceu = !descerExaustao ? exaustao : exaustao && exaustao.restantes > 1 ? { ...exaustao, restantes: exaustao.restantes - 1 } : null;
  const s = { ...sessao, exaustaoTecnica: desceu };
  const aberta = expansaoNaSessao(s);
  if (!aberta || aberta.rodadas == null) return s;
  return ajustaRodadasDaExpansao(s, -1);
}

/**
 * Marca ou desmarca uma propriedade do Golpe Especial, na casa dela (ver o
 * cabeçalho de afty-golpe-especial.js). As de contagem ficam entre 0 e o máximo.
 */
export function marcaPropriedadeGolpe(sessao, id, valor) {
  const p = PROPRIEDADES_GOLPE.find((x) => x.id === id);
  if (!p) return sessao;
  const vezes = vezesDaPropriedade(p, valor);
  const guardado = p.max ? vezes : vezes > 0;
  if (p.estado) {
    return { ...sessao, combate: { ...(sessao.combate ?? {}), [p.estado]: guardado } };
  }
  const proprias = { ...(sessao.golpeEspecial ?? {}) };
  if (vezes) proprias[p.id] = guardado;
  else delete proprias[p.id];
  return { ...sessao, golpeEspecial: proprias };
}

/** O Preciso já foi pago nesta rodada? Daí em diante ele custa 2. */
export const precisoPagoNaRodada = (sessao) => (
  sessao?.usos?.[CHAVE_GOLPE_PRECISO] === sessao?.rodada
);

/** A troca do Autossuficiente por 6 PE já foi usada nesta cena? */
export const seisDoAutossuficienteUsado = (sessao) => !!sessao?.usos?.[CHAVE_GOLPE_SEIS];

/**
 * O custo do golpe marcado na sessão. `seis` é a escolha da vez: sem o
 * Autossuficiente ela não vale nada, e depois de usada na cena o abate volta a 3.
 */
export function custoDoGolpeDaSessao(sessao, derived, { seis = false } = {}) {
  const auto = !!derived?.golpeEspecial?.autossuficiente;
  const abate = !auto ? 0 : (seis && !seisDoAutossuficienteUsado(sessao) ? 6 : 3);
  return custoDoGolpe(marcasDoGolpe(sessao), {
    precisoRepetido: precisoPagoNaRodada(sessao), abate, minimoProprio: derived?.golpeEspecial?.minimoProprio,
  });
}

/**
 * Paga o golpe montado, e é o único lugar que cobra:
 *   • o custo sai do PE pelo `gastaPe`, casca primeiro, como todo gasto;
 *   • o Sacrifício cobra os 15 de dano pelo `aplicaDano`: é dano, e não custo,
 *     então a casca de PV come primeiro;
 *   • o Preciso pago grava a rodada, e o próximo da mesma rodada custa 2;
 *   • a troca por 6 do Autossuficiente fica gasta até a cena acabar.
 * As marcas ficam onde estão. Fora de combate, sem golpe montado ou sem PE para
 * pagar, nada muda, e o botão da Ficha já vem desligado nesses casos.
 */
export function pagaGolpeEspecial(sessao, derived, { seis = false } = {}) {
  const emMesa = usandoEmMesa(sessao);
  if (!derived?.golpeEspecial?.disponivel || (!emMesa && !sessao?.combate?.ativo)) return sessao;
  const custo = custoDoGolpeDaSessao(sessao, derived, { seis });
  if (!custo.montado) return sessao;
  if (saldoParaUso(sessao, Math.max(0, inteiro(sessao.peAtual, 0)) + peTempTotal(sessao)) < custo.aPagar) return sessao;
  const marcas = marcasDoGolpe(sessao);
  let proxima = gastaPe(sessao, custo.aPagar);
  if (marcas.sacrificio) {
    proxima = aplicaDano(proxima, PROPRIEDADES_GOLPE.find((p) => p.id === "sacrificio").dano, null, { hostil: false });
  }
  if (emMesa) return { ...proxima };
  const usos = { ...(proxima.usos || {}) };
  if (marcas.preciso) usos[CHAVE_GOLPE_PRECISO] = proxima.rodada;
  if (seis && derived.golpeEspecial.autossuficiente && !seisDoAutossuficienteUsado(sessao)) {
    usos[CHAVE_GOLPE_SEIS] = true;
  }
  return { ...proxima, usos };
}

const chaveUsoEstado = (id) => `estado:${id}:rodada`;

/** Estados de addon com duração até a próxima rodada também expiram no descanso. */
function expirarEstadosDaRodada(combate, derived, { descanso = false } = {}) {
  const out = { ...combate };
  for (const e of derived?.combate?.estadosExtras ?? []) {
    // `zeraNoDescanso`: os usos do Feitiço vinculado à Habilidade Única, que
    // voltam cheios no descanso (Criação de Equipamentos, fase 4). ⚠ SÓ NO
    // DESCANSO: a virada de rodada também passa por aqui, e zerava a contagem.
    if (e.expiraNaRodada || (descanso && e.zeraNoDescanso)) out[e.id] = e.tipo === "faixa" ? (e.min ?? 0) : false;
  }
  return out;
}

/** Liga ou desliga um efeito condicional de Treinamento nesta sessão. */
export function alteraTreinoAtivo(sessao, id, valor) {
  if (!id) return sessao;
  return {
    ...sessao,
    treinosAtivos: { ...(sessao.treinosAtivos || {}), [id]: !!valor },
  };
}

/**
 * Paga um custo direto em Vida. Custo não é dano e por isso não consome PV
 * temporário. Devolve o valor realmente pago para a ativação nunca somar Vida
 * que a criatura já não possuía.
 */
export function pagaCustoVida(sessao, bruto) {
  if (sessao.energiaEmVida) return pagaVidaBloodfeast(sessao, bruto);
  const atual = Math.max(0, inteiro(sessao?.hpAtual, 0));
  const pedido = Math.max(0, inteiro(bruto, 0));
  const pago = Math.min(atual, pedido);
  return {
    sessao: pago > 0 ? comQueda({ ...sessao, hpAtual: atual - pago }, sessao, null, { sobrou: pago, tipo: "perda" }) : sessao,
    pago,
  };
}

/** Um estado limitado já foi ativado na rodada atual? */
export function estadoUsadoNestaRodada(sessao, id) {
  return !usandoEmMesa(sessao) && sessao?.usos?.[chaveUsoEstado(id)] === sessao?.rodada;
}

/**
 * Altera um estado catalogado e registra a ativação dos que só podem ser usados
 * uma vez por rodada. Desligar continua permitido, mas não libera uma segunda
 * ativação na mesma rodada.
 */
export function alteraEstadoCombate(sessao, estado, valor, derived = null) {
  if (!estado?.id) return sessao;
  if (estado.id === "ataqueFurtivo" && valor && sessao.usos?.["turno:res_ataque_furtivo"]) return sessao;
  /* O SELETOR DA EXPANSÃO NA ABA BUFFS passa pelas mesmas funções da linha da
     Expansão (Etapa 9): abrir paga o PE, fechar cobra a Exaustão de Técnica.
     Sem o derive (quem chama sem ele não sabe o custo), fica o comportamento
     antigo de só gravar o id. */
  if (estado.id === "dominioAtivo" && derived?.dominios?.lista) {
    const linhaDe = (id) => derived.dominios.lista.find((d) => d.id === id) ?? null;
    const aberta = expansaoNaSessao(sessao);
    if (!valor) return aberta ? encerraExpansao(sessao, "encerrada", linhaDe(aberta.id)) : sessao;
    if (aberta?.id === valor) return sessao;
    const fechada = aberta ? encerraExpansao(sessao, "encerrada", linhaDe(aberta.id)) : sessao;
    return abreExpansao(fechada, linhaDe(valor));
  }
  const combate = sessao?.combate && typeof sessao.combate === "object" ? sessao.combate : {};
  const ativando = !!valor && !combate[estado.id];
  if (ativando && ["espiritoDeLuta", "espiritoIncansavel"].includes(estado.id) && derived) {
    const ctx = derived.contextoDsl ?? {};
    const incansavel = estado.id === "espiritoIncansavel" || combate.espiritoIncansavel;
    const pv = incansavel ? (ctx.escala_ataque ?? 0) + (derived.maestria ?? 0)
      + Math.max(derived.mods?.forca ?? 0, derived.mods?.destreza ?? 0) + 5 : derived.nd;
    return { ...sessao, combate: { ...combate, [estado.id]: valor },
      pvTempFontes: { ...sessao.pvTempFontes, "Espírito de Luta": Math.max(sessao.pvTempFontes?.["Espírito de Luta"] ?? 0, pv) } };
  }
  if (estado.id === "invencivelSobOSol") {
    if (ativando) {
      if ((!usandoEmMesa(sessao) && !combate.ativo) || saldoParaUso(sessao, Math.max(0, inteiro(sessao.peAtual, 0)) + peTempTotal(sessao)) < 4) {
        return sessao;
      }
      const pago = gastaPe(sessao, 4);
      return { ...pago, combate: { ...combate, invencivelSobOSol: true,
        invencivelRodadas: 1, invencivelPendenteExaustao: true } };
    }
    return { ...sessao, combate: { ...combate, invencivelSobOSol: false,
      invencivelRodadas: 0 } };
  }
  // O Talismã do Ápice: ligar começa a contar, trocar o atributo com ele ligado
  // mantém a contagem, e desligar zera. Ver `avancaTalismaApice`.
  if (estado.id === ESTADO_APICE) {
    if (!valor) return { ...sessao, combate: semApice(combate) };
    return { ...sessao, combate: { ...combate, [ESTADO_APICE]: valor,
      talismaApiceRodadas: combate[ESTADO_APICE] ? Math.max(1, inteiro(combate.talismaApiceRodadas, 1)) : 1 } };
  }
  // O Domínio Simples do Novo Estilo e a Técnica imbuída nele (DA-04, DA-08).
  if (estado.id === ESTADO_ESTILO_ATIVO || estado.id === ESTADO_TECNICA_ATIVA) {
    return alteraDominioDoEstilo(sessao, combate, estado, valor);
  }
  if (ativando && estado.umaVezPorRodada && estadoUsadoNestaRodada(sessao, estado.id)) {
    return sessao;
  }
  /* `exclusivoCom`: ligar este desliga os listados (os dois Canalizar, autor
     2026-09-15). Desligar não mexe nos outros. */
  const desligados = ativando && Array.isArray(estado.exclusivoCom)
    ? Object.fromEntries(estado.exclusivoCom.map((id) => [id, false]))
    : {};
  if (estado.ampliaRecursos) {
    const estados = derived?.recursosAmpliados?.estados ?? [];
    if (ativando && (!combate.ativo || !estados.some((e) => e.id === estado.id))) return sessao;
    if (!!valor === !!combate[estado.id]) return sessao;
    const proximo = { ...combate, ...desligados, [estado.id]: !!valor };
    // Guarda apenas os ids para encerrar junto do combate, inclusive depois
    // de salvar e recarregar a sessão, sem depender do catálogo daquele momento.
    proximo.ampliacoesRecursosAtivas = [...new Set([
      ...(Array.isArray(combate.ampliacoesRecursosAtivas) ? combate.ampliacoesRecursosAtivas : []),
      estado.id,
    ])].filter((id) => proximo[id]);
    const antes = maximosRecursosNaSessao(derived, combate);
    const depois = maximosRecursosNaSessao(derived, proximo);
    return {
      ...sessao,
      combate: proximo,
      /* Corpo morto não ganha o PV da ampliação (CL2): o aumento do máximo não é cura nem ressuscita. */
      hpAtual: entre(sessao.hpAtual + (ativando && sessao.vital?.estado !== "morto" ? Math.max(0, depois.hp - antes.hp) : 0), 0, Math.max(0, depois.hp)),
      peAtual: entre(sessao.peAtual + (ativando ? Math.max(0, depois.pe - antes.pe) : 0), 0, Math.max(0, depois.pe)),
      usos: ativando && estado.umaVezPorRodada
        && !usandoEmMesa(sessao) ? { ...(sessao.usos || {}), [chaveUsoEstado(estado.id)]: sessao.rodada }
        : sessao.usos,
    };
  }
  return {
    ...sessao,
    combate: { ...combate, ...desligados, [estado.id]: valor },
    usos: ativando && estado.umaVezPorRodada
      && !usandoEmMesa(sessao) ? { ...(sessao.usos || {}), [chaveUsoEstado(estado.id)]: sessao.rodada }
      : sessao.usos,
  };
}

/**
 * O Domínio Simples do Novo Estilo das Sombras na sessão (Expansão, 2026-10-04).
 *
 *   • Técnicas ligadas: quantas a ficha conhecer, ao mesmo tempo (2026-10-11,
 *     revoga a DA-04, que era uma por vez). Ligar e desligar é manual (a sessão
 *     não sabe quando o turno do usuário começa). O valor é a LISTA de ids, e o
 *     texto que a sessão de antes gravou é lido como lista de um
 *     (`tecnicasNoAr`).
 *   • DA-08: a Exaustão entra quando o Domínio FECHA, uma vez por fechamento.
 *     Nunca ao ligar nem ao trocar. O interruptor traz `exaustaoPorTecnica`
 *     (montado pelo `resolveEstilos`), então a sessão não precisa do derive.
 *
 * ⚠ O QUE SOMA AO FECHAR são as Técnicas usadas naquela ativação, cada uma uma
 * vez (`estiloUsadas`). Somar só a ativa no fechamento deixaria trocar para uma
 * Técnica sem Exaustão antes de fechar. A leitura é NOVA DECISÃO NECESSÁRIA
 * (`a-fazer.md`): o texto fala em "a Técnica" no singular.
 *
 * O registro do último fechamento fica dentro do `combate`, que atravessa a
 * normalização da sessão intacto. O fim do combate não fecha o Domínio sozinho:
 * quem fecha é o interruptor, e o contador de Exaustão aceita ajuste à mão.
 */
function alteraDominioDoEstilo(sessao, combate, estado, valor) {
  const usadas = Array.isArray(combate.estiloUsadas) ? combate.estiloUsadas : [];
  if (estado.id === ESTADO_TECNICA_ATIVA) {
    const tecnicas = tecnicasNoAr({ [ESTADO_TECNICA_ATIVA]: valor });
    const noAr = !!combate[ESTADO_ESTILO_ATIVO];
    return {
      ...sessao,
      combate: {
        ...combate,
        [ESTADO_TECNICA_ATIVA]: tecnicas,
        estiloUsadas: noAr ? [...new Set([...usadas, ...tecnicas])] : usadas,
      },
    };
  }
  const ligando = !!valor && !combate[ESTADO_ESTILO_ATIVO];
  const fechando = !valor && !!combate[ESTADO_ESTILO_ATIVO];
  if (ligando) {
    return {
      ...sessao,
      combate: { ...combate, [ESTADO_ESTILO_ATIVO]: true, estiloUsadas: tecnicasNoAr(combate) },
    };
  }
  if (fechando) {
    const ids = [...new Set([...usadas, ...tecnicasNoAr(combate)])];
    const mapa = estado.exaustaoPorTecnica && typeof estado.exaustaoPorTecnica === "object"
      ? estado.exaustaoPorTecnica : {};
    const pontos = ids.reduce((s, id) => s + Math.max(0, inteiro(mapa[id], 0)), 0);
    return {
      ...sessao,
      exaustao: limitaExaustao(Math.max(0, inteiro(sessao.exaustao, 0)) + pontos),
      combate: {
        ...combate,
        [ESTADO_ESTILO_ATIVO]: false,
        estiloUsadas: [],
        estiloUltimoFechamento: { rodada: sessao.rodada ?? 0, tecnicas: ids, exaustao: pontos },
      },
    };
  }
  // Ligar o que já está ligado, ou desligar o que já está desligado: nada muda,
  // e a Exaustão não entra de novo.
  return sessao;
}

function semAmpliacoesRecursos(combate, derived = null) {
  const ids = [...new Set([
    ...(Array.isArray(combate?.ampliacoesRecursosAtivas) ? combate.ampliacoesRecursosAtivas : []),
    ...(derived?.recursosAmpliados?.estados ?? []).map((e) => e.id),
  ])];
  if (!ids.length) return combate;
  return { ...combate, ...Object.fromEntries(ids.map((id) => [id, false])), ampliacoesRecursosAtivas: [] };
}

/** A mudança de combate encerra o Ápice e cobra a Exaustão da rodada aberta. */
export function aplicaPatchCombate(sessao, parcial, derived = null) {
  if (parcial?.ativo === true && !sessao.combate?.ativo) {
    sessao = novaCenaMahoraga(sessao, derived);
    if (temPoderCombatente(derived, "c184")) {
      sessao = iniciaDiscursoMotivador(sessao, derived);
    }
  }
  if (parcial?.ativo === false) {
    const fontes = { ...(sessao.pvTempFontes ?? {}) };
    delete fontes["slime:vigor"];
    sessao = { ...sessao, slime: null, pvTempFontes: fontes, servosMovimentosUsados: 0, gungnir: normalizaGungnir() };
  }
  if (parcial?.ativo === false) sessao = encerraCenaConjuradorEcl(encerrarAcoesAddon(fechaCombateNoUso(sessao)));
  if (parcial?.ativo === false && sessao.lutadorEcl) sessao = encerrarCenaLutador(sessao);
  if (parcial?.ativo === false && sessao.combatenteEcl) {
    sessao = { ...sessao, combatenteEcl: { ...sessao.combatenteEcl, acaoAtacar: null, duelo: null,
      fluxoTemp: 0, fluxoPendente: 0, ataques: 0, acertosConfirmados: 0, renovacaoRodada: null,
      duelosPendentes: {}, duelosDeMesa: 0, golpeNaRodada: null, golpeEmCurso: null, autossuficienteUsado: false,
      ataqueEspecial: null, fioDoVazio: null, disparoUnico: false, surtoRodada: null,
      acoesEstrategista: [], cargasPistoleiro: {}, mirasPorArma: {}, devastacao: null, arremessosPotentes: null,
      percursoEscaramuca: null, sucessoAtraiSucesso: null, remotoArmadilhaRodada: null,
      discursoEntrada: null, retiradaRecebida: null, ultimoAtaqueArsenal: null, trocaArsenal: null } };
  }
  /* O fim do combate desmancha a Expansão no ar, com a Exaustão de Técnica de
     sempre (Etapa 9): fora de combate a bancada zera o estado, e deixá-la
     "aberta" esconderia a Exaustão que ela deve. */
  if (parcial?.ativo === false && expansaoNaSessao(sessao)) sessao = encerraExpansao(sessao, "fimDoCombate");
  const combate = { ...(sessao?.combate ?? {}), ...parcial };
  if (parcial?.ativo !== false) return { ...sessao, combate };
  return {
    ...sessao,
    exaustao: limitaExaustao(Math.max(0, inteiro(sessao.exaustao, 0))
      + (combate.invencivelPendenteExaustao ? 1 : 0)),
    combate: semAmpliacoesRecursos(semApice({ ...combate, invencivelSobOSol: false,
      invencivelRodadas: 0, invencivelPendenteExaustao: false })),
  };
}

/** Consome um estado de próximo uso sem apagar o registro da rodada. */
export function consomeEstadoCombate(sessao, id) {
  if (!id || !sessao?.combate?.[id]) return sessao;
  return { ...sessao, combate: { ...sessao.combate, [id]: false } };
}

/**
 * O dano de um Feitiço do Eclesiastes foi rolado (P6, 2026-11-29). `registro` é o `feiticoEcl` da rolagem: o impacto e a
 * Liberação Máxima contam a conjuração (a vez da Ciclagem, a Ofensiva Irrestrita, o último Feitiço de dano), e o pulso
 * não muda nada. A conta mora em `camposDaConjuracaoEcl` (`eclesiastes/feiticos/classe.js`).
 */
export function registraDanoEcl(sessao, registro) {
  if (!sessao?.conjuradorEcl) return sessao;
  const campos = camposDaConjuracaoEcl(sessao.conjuradorEcl, registro, sessao.rodada);
  if (!campos) return sessao;
  return registraFeiticoDano({ ...sessao, conjuradorEcl: { ...sessao.conjuradorEcl, ...campos } }, registro.feiticoId);
}

/** Guarda o Feitiço de dano cuja primeira rolagem foi usada por último. */
export function registraFeiticoDano(sessao, id, { conjuracao = true } = {}) {
  if (sessao?.conjuradorEcl) {
    if (!id) return sessao;
    const s = conjuracao ? registraConjuracaoEcl(sessao, id) : sessao;
    return s.conjuradorEcl.ultimoFeiticoDanoId === id ? s
      : { ...s, conjuradorEcl: { ...s.conjuradorEcl, ultimoFeiticoDanoId: id } };
  }
  if (!id || sessao?.ultimoFeiticoDanoId === id) return sessao;
  return { ...sessao, ultimoFeiticoDanoId: id };
}

/** Atualiza a preparação de Ritual de um Feitiço sem tocar nas outras linhas. */
export function configuraRitual(sessao, feiticoId, proxima) {
  if (!feiticoId) return sessao;
  const rituais = sessao?.rituais && typeof sessao.rituais === "object" ? sessao.rituais : {};
  const atual = rituais[feiticoId] && typeof rituais[feiticoId] === "object"
    ? rituais[feiticoId]
    : {};
  const valor = typeof proxima === "function" ? proxima(atual) : proxima;
  if (!valor || typeof valor !== "object") return sessao;
  return { ...sessao, rituais: { ...rituais, [feiticoId]: valor } };
}

const CHAVE_USO_RITUALISTA = "cnj_ritualista";
const CHAVE_CONDICAO_RITUAL_ESTENDIDO = "ritual:desprevenido";

const ETAPAS_RITUAL = new Set(["pronto", "falhou", "preparando", "resolvido"]);

function normalizaRitualAtual(valor) {
  if (!valor || typeof valor !== "object" || typeof valor.feiticoId !== "string") return null;
  const etapa = valor.etapa === "adiado" ? "pronto" : valor.etapa;
  if (!ETAPAS_RITUAL.has(etapa)) return null;
  return {
    feiticoId: valor.feiticoId,
    tipo: valor.tipo === "estendido" ? "estendido" : "comum",
    etapa,
    usaRitualista: !!valor.usaRitualista,
  };
}

export function ritualEmAndamento(sessao) {
  return normalizaRitualAtual(sessao?.ritualAtual);
}

export function usosRitualista(sessao) {
  return Math.max(0, inteiro(sessao?.usos?.[CHAVE_USO_RITUALISTA], 0));
}

/** Consome uma aplicação da melhoria adicional de Ritualista. */
export function consomeRitualista(sessao) {
  return {
    ...sessao,
    usos: { ...(sessao.usos || {}), [CHAVE_USO_RITUALISTA]: usosRitualista(sessao) + 1 },
  };
}

const comRitualistaConsumido = (sessao, usaRitualista) => (
  usaRitualista ? consomeRitualista(sessao) : sessao
);

const removeCondicaoRitualEstendido = (sessao) => ({
  ...sessao,
  condicoes: (sessao.condicoes ?? []).filter((c) => c.id !== CHAVE_CONDICAO_RITUAL_ESTENDIDO),
});

/* O Ritual Estendido exige manter a concentração entre o primeiro e o segundo turno (p.322). A concentração é um só
   espaço por ficha (p.320): se ele já está ocupado por outro efeito, o ritual segue como sempre seguiu, sem registro,
   e quem quiser recusar o início consulta `bloqueioRitualEstendido` em ficha-concentracao.js. */
const abreConcentracaoDoRitual = (sessao, feiticoId) => (usoDe(sessao).concentracao
  ? sessao
  : abreConcentracaoNaSessao(sessao, { id: `ritual:${feiticoId}`, nome: "Ritual Estendido", ritualFeiticoId: feiticoId }));
const fechaConcentracaoDoRitual = (sessao, feiticoId) => {
  const u = usoDe(sessao);
  const c = [u.concentracao, u.concentracaoExtra].find((conc) => conc?.ritualFeiticoId === feiticoId);
  return c ? fechaConcentracaoNaSessao(sessao, c.id) : sessao;
};

const desarmaRitualistaDoFeitico = (sessao, feiticoId) => configuraRitual(
  sessao,
  feiticoId,
  (ritual) => ({ ...ritual, extraRitualista: false }),
);

/** Registra o resultado do teste do Ritual comum. */
export function iniciaRitualComum(sessao, feiticoId, sucesso, usaRitualista = false) {
  if (!feiticoId || ritualEmAndamento(sessao)) return sessao;
  const consumido = comRitualistaConsumido(sessao, usaRitualista);
  return {
    ...consumido,
    ritualAtual: {
      feiticoId,
      tipo: "comum",
      etapa: sucesso ? "pronto" : "falhou",
      usaRitualista: !!usaRitualista,
    },
  };
}

/** Inicia um Ritual comum cuja fonte dispensa o teste de Prestidigitação. */
export function iniciaRitualSemTeste(sessao, feiticoId, usaRitualista = false) {
  return iniciaRitualComum(sessao, feiticoId, true, usaRitualista);
}

/** Começa o primeiro turno do Ritual Estendido e aplica Desprevenido. */
export function iniciaRitualEstendido(sessao, feiticoId, usaRitualista = false) {
  if (!feiticoId || ritualEmAndamento(sessao)) return sessao;
  const consumido = comRitualistaConsumido(sessao, usaRitualista);
  const semMarcadorAnterior = (consumido.condicoes ?? [])
    .filter((c) => c.id !== CHAVE_CONDICAO_RITUAL_ESTENDIDO);
  return abreConcentracaoDoRitual({
    ...consumido,
    condicoes: [
      ...semMarcadorAnterior,
      {
        id: CHAVE_CONDICAO_RITUAL_ESTENDIDO,
        nome: "Desprevenido",
        forca: "fraca",
        rodadas: null,
      },
    ],
    ritualAtual: {
      feiticoId,
      tipo: "estendido",
      etapa: "preparando",
      usaRitualista: !!usaRitualista,
    },
  }, feiticoId);
}

/** O botão conclui a preparação estendida ou a continuação escolhida após a falha. */
export function concluiPreparacaoRitual(sessao, feiticoId) {
  const atual = ritualEmAndamento(sessao);
  if (!atual || atual.feiticoId !== feiticoId) return sessao;
  if (!["falhou", "preparando"].includes(atual.etapa)) return sessao;
  return {
    ...sessao,
    ritualAtual: {
      ...atual,
      etapa: "pronto",
    },
  };
}

/** Cancela ou interrompe o Ritual sem devolver Ritualista já gasto. */
export function cancelaRitual(sessao, feiticoId) {
  const atual = ritualEmAndamento(sessao);
  if (!atual || atual.feiticoId !== feiticoId) return sessao;
  const limpo = fechaConcentracaoDoRitual(removeCondicaoRitualEstendido({ ...sessao, ritualAtual: null }), feiticoId);
  return atual.usaRitualista ? desarmaRitualistaDoFeitico(limpo, feiticoId) : limpo;
}

/** O Feitiço pode ser resolvido agora, depois do teste ou da preparação. */
export function ritualProntoParaResolver(sessao, feiticoId) {
  const atual = ritualEmAndamento(sessao);
  return !!atual && atual.feiticoId === feiticoId && atual.etapa === "pronto";
}

/** Marca o Feitiço como resolvido e conserva o estado até o botão Encerrar. */
export function finalizaRitual(sessao, feiticoId) {
  const atual = ritualEmAndamento(sessao);
  if (!atual || atual.feiticoId !== feiticoId || !ritualProntoParaResolver(sessao, feiticoId)) {
    return sessao;
  }
  return fechaConcentracaoDoRitual(removeCondicaoRitualEstendido({
    ...sessao,
    ritualAtual: { ...atual, etapa: "resolvido" },
  }), feiticoId);
}

/** Encerra o Ritual resolvido e libera o botão para outro uso. */
export function encerraRitual(sessao, feiticoId) {
  const atual = ritualEmAndamento(sessao);
  if (!atual || atual.feiticoId !== feiticoId || atual.etapa !== "resolvido") return sessao;
  const limpo = { ...sessao, ritualAtual: null };
  return atual.usaRitualista ? desarmaRitualistaDoFeitico(limpo, feiticoId) : limpo;
}

/**
 * Desliga o Ritual daquele Feitiço e libera imediatamente outro uso.
 * As melhorias permanecem salvas para uma ativação futura. Ritualista já
 * consumido não é devolvido, seguindo o mesmo caminho de Cancelar e Encerrar.
 */
export function desativaRitual(sessao, feiticoId) {
  if (!feiticoId) return sessao;
  const atual = ritualEmAndamento(sessao);
  let proxima = sessao;
  if (atual?.feiticoId === feiticoId) {
    proxima = atual.etapa === "resolvido"
      ? encerraRitual(sessao, feiticoId)
      : cancelaRitual(sessao, feiticoId);
  }
  return configuraRitual(proxima, feiticoId, (ritual) => ({ ...ritual, ativo: false }));
}

/** Empilha uma rolagem no log, com teto. O mais novo fica em cima. */
export function registraRolagem(sessao, rolagem) {
  return { ...sessao, log: [rolagem, ...sessao.log].slice(0, LOG_MAX) };
}

/** Ação do pacote: custos passam pelos mesmos pagadores da ficha. */
export function bloqueioAcaoAddon(sessao, acao, derived) {
  if (!derived?.acoesAddon?.some((a) => a.estado === acao.estado)) return "Addon indisponível";
  if (!sessao.combate?.ativo) return "Fora de combate";
  if (acao.armaId && !derived.dano?.entradas?.some((e) => e.id === acao.armaId)) return "Arma não equipada";
  if (acao.consomeUso) {
    const max = derived.usosHabilidades?.[acao.consomeUso]?.max ?? 0;
    if (usosGastosDe(sessao, "hab:" + acao.consomeUso) >= max) return "Sem usos da habilidade";
  }
  if (acao.feiticoId) {
    const linha = derived.feiticos?.lista?.find((f) => f.id === acao.feiticoId);
    const situacao = situacaoDaTecnicaMaxima(sessao, linha);
    if (!situacao?.disponivel) return situacao?.motivo || "Técnica Máxima indisponível";
  } else if (acao.custoPE > 0 && saldoParaUso(sessao, sessao.peAtual + peTempTotal(sessao)) < acao.custoPE) {
    return "PE insuficiente";
  }
  return null;
}

export function usarAcaoAddon(sessao, acao, derived) {
  if (acao.tipo === "manobra") return sessao;
  if (bloqueioAcaoAddon(sessao, acao, derived) || sessao.combate?.[acao.estado]) return sessao;
  let proxima = sessao;
  if (acao.feiticoId) {
    const linha = derived.feiticos?.lista?.find((f) => f.id === acao.feiticoId);
    proxima = usaTecnicaMaxima(sessao, linha);
  } else if (acao.custoPE > 0) {
    proxima = gastaPe(sessao, acao.custoPE);
  }
  if (acao.consomeUso) {
    proxima = marcaUso(proxima, { chave: "hab:" + acao.consomeUso,
      max: derived.usosHabilidades[acao.consomeUso].max }, 1);
  }
  return definirAcaoAddon(proxima, acao, 1);
}

export function sustentarAcaoAddon(sessao, acao) {
  if (!sessao.combate?.[acao.estado] || !(acao.sustentacaoPV > 0)) return sessao;
  if (sessao.hpAtual < acao.sustentacaoPV) return definirAcaoAddon(sessao, acao, 0);
  const paga = pagaCustoVida(sessao, acao.sustentacaoPV).sessao;
  return paga.hpAtual > 0 ? paga : definirAcaoAddon(paga, acao, 0);
}

export { LOG_MAX };
