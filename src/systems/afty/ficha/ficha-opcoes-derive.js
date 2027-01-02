/**
 * ============================================================
 * AS OPÇÕES DO DERIVE QUE VÊM DA SESSÃO, NUM LUGAR SÓ
 * ============================================================
 * ⚠ ELAS TÊM VÁRIOS LEITORES: a ficha da tela, cada derive de comparação que o
 * `deltaDosEstados` e o `saldoDoAgora` rodam, a Linha do Tempo e os efeitos
 * recebidos da aba Efeitos. Uma lista escrita em dois lugares foi um bug real e
 * caro de enxergar (2026-08-28): o delta derivava sem `guarda`, sem `concedido` e
 * sem os três de Ritual, e a diferença entre as duas LISTAS DE OPÇÃO era
 * creditada ao estado que estava sendo medido. Numa criatura Calamidade toda
 * linha ligada exibia "Defesa +5", que é a Guarda Inabalável.
 *
 * Esta função é a lista. O `AftyFicha.jsx` a usa para o `derived`, e a camada
 * dos Efeitos (`efeitos/ponte.js`) a usa para todo derive de comparação. Nenhum
 * dos dois mantém uma lista própria, e um campo novo de sessão que o derive lê
 * entra AQUI e vale para todos.
 *
 * Puro: só lê a sessão. Sem React, e FOLHA em relação ao derive (não importa
 * `afty-derive.js`), então não mexe na ordem de módulos.
 * ============================================================
 */
import { emCombateNaSessao, entradaDaGuarda, ritualEmAndamento, usosRitualista } from "./ficha-sessao";

export function opcoesSlimeDaSessao(sessao) {
  return { slimeModo: sessao.slime?.modo, slimeAparenciaAlterada: sessao.slimeAparenciaAlterada };
}

export function opcoesDeriveDaSessao(sessao) {
  return {
    ...opcoesSlimeDaSessao(sessao),
    propriedadesArmas: sessao.propriedadesArmas,
    ataqueBasicoId: sessao.ataqueBasicoId,
    bloodfeast: sessao.bloodfeast,
    ...(sessao.dominioInato ? { dominioInato: sessao.dominioInato } : {}),
    vidaAtual: sessao.hpAtual,
    usosOrigemAtivos: sessao.uso?.ativos,
    almaAtual: sessao.almaAtual,
    almaMaxVisto: sessao.almaMaxVisto,
    ultimoFeiticoDanoId: sessao.conjuradorEcl ? sessao.conjuradorEcl.ultimoFeiticoDanoId : sessao.ultimoFeiticoDanoId,
    // A rodada vai junto: a Ciclagem e a Ofensiva Irrestrita do Eclesiastes valem por rodada (P6).
    ...(sessao.conjuradorEcl ? { conjuradorEcl: sessao.conjuradorEcl, rodadaEcl: sessao.rodada } : {}),
    rituais: sessao.rituais,
    usosRitualista: usosRitualista(sessao),
    ritualAtual: ritualEmAndamento(sessao),
    /* O que o mestre concedeu no meio da luta (Addons 8.3). Entra pelo `opcoes`, e
       não pela criatura mesclada, porque não é escolha de ficha: é ganho de
       combate, de graça, e morre com a sessão. */
    concedido: sessao.concedido,
    /* O Ciclo de Adaptação também é estado de mesa. */
    adaptacoes: sessao.adaptacoes,
    estagiosMahoraga: sessao.estagiosMahoraga,
    dharma: sessao.dharma,
    ...(sessao.lutadorEcl ? { lutadorEcl: sessao.lutadorEcl } : {}),
    ...(sessao.combatenteEcl ? { combatenteEcl: sessao.combatenteEcl, combateCombatenteEcl: emCombateNaSessao(sessao) } : {}),
    treinosAtivos: sessao.treinosAtivos,
    /* A Guarda Inabalável CORRENTE: o bônus soma na Defesa e nos cinco TRs, e
       resolver a Guarda fora do derive obrigaria a derivar duas vezes. */
    guarda: entradaDaGuarda(sessao),
    /* O estado de mesa das invocações: um Shikigami em campo pode estar dando
       Defesa, Acerto ou RD ao dono, e isso é número do derive. */
    invocacoes: sessao.invocacoes,
    /* As condições da sessão mexem em Defesa, TR, perícia, acerto, movimento e RD. */
    condicoes: sessao.condicoes,
    /* A Exaustão de Técnica (DA-16, 2026-10-08) é trava de derive. */
    exaustaoTecnica: sessao.exaustaoTecnica,
    /* O NÍVEL DE EXAUSTÃO (2026-11-09, Livro p.324): penalidades, Condições impostas e perda de PV máximo. Ver afty-exaustao.js. */
    exaustao: sessao.exaustao,
  };
}
