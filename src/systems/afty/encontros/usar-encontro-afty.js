import { useEffect, useMemo, useCallback } from "react";

import { deriveAfty } from "../afty-derive";
import { encerraTurnoArmas } from "../afty-propriedades-armas";
import { encerraMobilidadeNoTurnoEmCurso, encerraCortesNoInicioDoTurno } from "../ficha/ficha-conteudo-manobras";
import { encerraProvocacoesDaFonte } from "../ficha/ficha-conteudo-provocar";
import { ativacaoDevastacao } from "../ficha/ficha-conteudo-devastacao";
import { encerraCurasMedicinaDoTurno } from "../ficha/ficha-conteudo-medicina";
import { encerraCobrirSe } from "../ficha/ficha-conteudo-reacoes";
import { iniciaTurnoFicha, encerraTurnoFicha } from "../ficha/ficha-sessao";
import { calcularRecebidos } from "../ficha/ficha-recebidos";
import { aplicarAddons, unirAddons, epocaAddons } from "../afty-addons";
import {
  aparaSessao, proximaRodada, descansar, sessaoEmBranco, iniciaCombate, entradaDaGuarda,
  aplicaPatchCombate,
} from "../ficha/ficha-sessao";
import {
  ENCONTRO_STATUS, LADO, criarCombatente, criarJogador, renumerarCopias,
  ordenarPorIniciativa, rolarTodasIniciativas, definirIniciativa, rolarIniciativa,
  proximoTurno, validarInicio, podeTransicionar, entradaDeLog, LOG_TIPOS, LOG_MAX,
} from "./afty-encontro";
import { juntarFundamentosPerdidos, sincronizarFundamentosNaBiblioteca } from "./fundamento-biblioteca";
import { executarLiturgia, sincronizarLiturgia, manterLiturgia } from "./liturgia-encontro";
import { opcoesSlimeDaSessao } from "../ficha/ficha-opcoes-derive";

/**
 * ============================================================
 * UM ENCONTRO EM ANDAMENTO
 * ============================================================
 * Redutor puro (dicionário de handlers) mais autossalvamento pelo gerenciador,
 * na mesma arquitetura do `useEncounter` da 2.5.2.
 *
 * ⚠ O QUE NÃO VEIO JUNTO, e por quê: a 2.5.2 dispara `applyTriggeredEffects` e
 * `applyRoundStartResources` a cada `turn_start` / `round_end`, que é o motor de
 * automação DELA. O Afty tem outro (`afty-efeitos.js`), e nele um efeito de
 * rodada já é resolvido pelo `quando` a cada `deriveAfty` — não existe pilha de
 * gatilhos para disparar. Copiar aqueles ganchos criaria um segundo motor
 * fantasma. O que a virada de rodada faz no Afty é o que a Ficha já faz:
 * `proximaRodada`, que desce a duração de buffs e condições.
 *
 * ⚠ O `deriveAfty` roda UMA VEZ POR COMBATENTE COM FICHA, dentro de um `useMemo`
 * amarrado ao encontro. Um encontro de oito criaturas de ND alto custa uns 14ms,
 * e o alternativa (derivar dentro de cada linha da lista) recalcularia tudo a
 * cada tecla digitada num campo de PV.
 * ============================================================
 */

/* Deriva um combatente do jeito que a Ficha Final deriva: a bancada de combate e
   os buffs da SESSÃO entram, e a Alma corrente multiplica o PV.
   Jogador (sem ficha) devolve `null`, e todo consumidor trata esse caso. */
/* AS OPÇÕES DO DERIVE DE UM COMBATENTE, num lugar só (2026-09-22). O derive do
   combatente e os de comparação do painel (o delta de cada estado e o saldo da
   faixa "Agora") têm de receber a MESMA lista: com opções diferentes, a
   diferença entre elas sai carimbada como bônus do estado medido. O painel
   passava só a Alma, e toda linha ligada de um Calamidade mostrava a Guarda. */
const opcoesDoCombatente = (sessao) => (!sessao ? {} : {
  ...opcoesSlimeDaSessao(sessao),
  propriedadesArmas: sessao.propriedadesArmas,
  ataqueBasicoId: sessao.ataqueBasicoId,
  bloodfeast: sessao.bloodfeast,
  vidaAtual: sessao.hpAtual,
  almaAtual: sessao.almaAtual,
  almaMaxVisto: sessao.almaMaxVisto,
  concedido: sessao.concedido,
  adaptacoes: sessao.adaptacoes,
  dharma: sessao.dharma,
  gungnir: sessao.gungnir,
  dominioInato: sessao.dominioInato ?? {},
  // A Guarda Inabalável corrente, igual à Ficha: o bônus dela soma na
  // Defesa e nos cinco TRs desta mesma derivação.
  guarda: entradaDaGuarda(sessao),
  /* ⚠ O ESTADO DAS INVOCAÇÕES tem de vir junto, e pelo mesmo motivo da
     Guarda: um Shikigami em campo com um auxílio ligado dá Defesa, Acerto
     ou RD ao dono, e isso é número DESTA derivação. Sem esta linha, o
     mestre ligava o bônus no painel de Encontros e o número não mexia,
     enquanto na Ficha Final mexia. Ver `efeitosDeInvocacao`. */
  invocacoes: sessao.invocacoes,
  /* ⚠ E os interruptores de Treinamento, pelo MESMO motivo das duas
     linhas acima. Sem isto o Cônjuge do Flugel dava +2 de Defesa, +2 de
     Acerto e a Iniciativa da Dupla Empenhada na Ficha Final e nada aqui,
     que é exatamente o sintoma descrito para as invocações. */
  treinosAtivos: sessao.treinosAtivos,
  /* As CONDIÇÕES da sessão (2026-09-21): Paralisado, Envenenado e as
     outras mexem em Defesa, TR e acerto desta mesma derivação. */
  condicoes: sessao.condicoes,
  // A Exaustão de Técnica da Expansão (DA-16), a mesma trava da Ficha.
  exaustaoTecnica: sessao.exaustaoTecnica,
  // O Nível de Exaustão (Livro p.324): penalidades, Condições impostas e perda de PV máximo.
  exaustao: sessao.exaustao,
});

const derivarCombatente = (c) => {
  if (!c.ficha || !c.sessao) return null;
  try {
    /* ⚠ OS ADDONS NÃO SÃO APLICADOS AQUI. Quem os aplica é o memo `derivados`,
       UMA vez para o encontro inteiro, com a UNIÃO de todas as fichas. Ver o
       comentário lá: aplicar por combatente deixava o mundo com o addon do
       ÚLTIMO derivado depois do laço, e qualquer leitura de catálogo no render
       (um `getHabilidade` no painel) via um mundo arbitrário. */
    /* ⚠ A FONTE EXTERNA PELA MESMA INTERPRETAÇÃO DA FICHA (G2-I1, 2026-10-19). Um registro `rec` em `sessao.buffs` só conta se for traduzido
       (ficha-recebidos.js), e o derive do Encontro era outro consumidor que o ignoraria. Sem registro nenhum é exatamente o derive de antes, com as
       opções do combatente e SEM aplicar addons por combatente (a função de derive é esta, e não a da camada dos Efeitos, que os aplicaria). */
    return calcularRecebidos(
      c.ficha,
      c.sessao,
      (f, s) => {
        // O Encontro resolve a pilha pelo alvo. A entrada manual continua na ficha avulsa.
        const combate = ativacaoDevastacao(s) ? { ...s.combate, devastacaoPilha: 0 } : s.combate;
        return deriveAfty({ ...f, combate, buffsSessao: s.buffs }, opcoesDoCombatente(s));
      },
    ).derived;
  } catch {
    // Ficha de uma versão antiga que o derive não engole. O encontro continua
    // rodando com aquele combatente sem números, em vez de a tela toda cair.
    return null;
  }
};

/**
 * O mesmo derive, memorizado.
 *
 * ⚠ Sem isto, TODO combatente era re-derivado a cada patch (2026-08-10), porque
 * qualquer alteração devolve um objeto de encontro novo e o `useMemo` lá embaixo
 * depende dele inteiro. Uma tecla no campo de PV, um clique de +/-, uma rolagem
 * registrada ou uma entrada de log custavam os ~14ms por criatura VEZES N.
 *
 * A chave é o objeto `ficha`, que entra CLONADO uma vez em `criarCombatente` e
 * nunca mais muda de identidade (os patches fazem `{ ...c, sessao }`). Dois
 * combatentes da mesma criatura têm fichas clonadas separadas, e a cópia de um
 * encontro também, então não há colisão.
 *
 * ⚠ WeakMap de MÓDULO, e não `useRef`: ref lido durante o render é proibido
 * pelas regras do React (e o eslint pega). Como isto é cache de função PURA,
 * viver fora do componente é correto, e o WeakMap deixa o combatente removido
 * ser coletado sozinho, sem precisar de limpeza.
 */
const CACHE_DERIVE = new WeakMap();

/**
 * A CHAVE DO CACHE: tudo da sessão que o `derivarCombatente` lê, e nada mais.
 * Mudou uma peça, deriva de novo. Não mudou nenhuma, o número é o mesmo por
 * definição. A comparação é por IDENTIDADE (os escritores da sessão sempre
 * devolvem objeto novo), e a Guarda vai por VALOR, porque `entradaDaGuarda` monta
 * um objeto novo a cada chamada.
 *
 * ⚠ A ÉPOCA DOS ADDONS entra na chave junto (2026-08-20). Hoje ela quase nunca
 * muda o número, porque addon só ACRESCENTA e todo id é prefixado, então uma
 * união maior não mexe em quem já estava. Mas essa é uma invariante da FASE 1,
 * e a fase 3 (remendar e desligar o raw) a quebra: lá, um addon que entra no
 * encontro pode mudar o número de quem já estava. Deixar a época fora da chave
 * hoje seria plantar um bug para aquele dia, e o custo é zero.
 *
 * ⚠ O CONCEDIDO ENTRA NA CHAVE, senão conceder no meio da luta não mudaria
 * número nenhum: o cache devolveria o derivado de antes da concessão.
 *
 * ⚠ E AS QUATRO DE `opcoesDoCombatente` QUE FALTAVAM (2026-10-01): as
 * invocações, os treinos ligados, as condições e a Guarda. Elas entraram nas
 * opções do derive (2026-09-21 e 2026-09-22) e não na chave, então o cache
 * devolvia o derivado de antes: o mestre punha um Shikigami em campo no Encontro,
 * ligava um auxílio, uma Aura ou uma condição, e o número do combatente não
 * mexia até outra peça da chave mudar. A morte do Fundamento (DA-07) depende
 * disso para bloquear a Técnica Inata na mesma hora.
 */
const chaveDoDerive = (sessao, epoca) => ({
  ...opcoesSlimeDaSessao(sessao),
  propriedadesArmas: sessao.propriedadesArmas,
  ataqueBasicoId: sessao.ataqueBasicoId,
  combate: sessao.combate,
  ativacaoDevastacao: ativacaoDevastacao(sessao),
  buffs: sessao.buffs,
  alma: sessao.almaAtual,
  almaMaxVisto: sessao.almaMaxVisto,
  concedido: sessao.concedido,
  adaptacoes: sessao.adaptacoes,
  dharma: sessao.dharma,
  gungnir: sessao.gungnir,
  dominioInato: sessao.dominioInato,
  invocacoes: sessao.invocacoes,
  treinosAtivos: sessao.treinosAtivos,
  condicoes: sessao.condicoes,
  exaustao: sessao.exaustao,
  guarda: JSON.stringify(entradaDaGuarda(sessao)),
  epoca,
});
const mesmaChave = (a, b) => !!a && Object.keys(b).every((k) => a[k] === b[k]);

const derivarComCache = (c, epoca) => {
  if (!c.ficha || !c.sessao) return null;
  const anterior = CACHE_DERIVE.get(c.ficha);
  const chave = chaveDoDerive(c.sessao, epoca);
  if (anterior && mesmaChave(anterior.chave, chave)) return anterior.derived;
  const derived = derivarCombatente(c);
  CACHE_DERIVE.set(c.ficha, { chave, derived });
  return derived;
};

const encerraEfeitosDoTurno = (combatentes, turno) =>
  encerraCurasMedicinaDoTurno(encerraMobilidadeNoTurnoEmCurso(encerraCobrirSe(combatentes, turno.id), turno), turno);

const encerraEfeitosDaFonte = (combatentes, id, motivo) =>
  encerraProvocacoesDaFonte(encerraCortesNoInicioDoTurno(combatentes, id, motivo), id, motivo);

const comLog = (state, entradas) => ({
  ...state,
  log: [...entradas, ...state.log].slice(0, LOG_MAX),
});

const HANDLERS = {
  RENOMEAR: (s, { nome }) => ({ ...s, nome }),

  ADICIONAR: (s, { creature, derived, lado, iniciativa }) => {
    const novo = criarCombatente(creature, { lado: lado ?? LADO.INIMIGO, derived });
    // Reforço no meio da luta chega com a iniciativa já definida: sem isso ele
    // entraria com 0 e só jogaria na rodada seguinte.
    const pronto = iniciativa != null ? definirIniciativa(novo, iniciativa) : novo;
    return { ...s, combatentes: renumerarCopias([...s.combatentes, pronto]) };
  },

  ADICIONAR_JOGADOR: (s, { nome, mod, iniciativa }) => {
    const pc = criarJogador({ nome, mod });
    const pronto = iniciativa != null ? definirIniciativa(pc, iniciativa) : pc;
    return { ...s, combatentes: [...s.combatentes, pronto] };
  },

  REMOVER: (s, { id }) => ({
    ...s,
    combatentes: renumerarCopias(encerraEfeitosDaFonte(s.ativoId === id
      ? encerraEfeitosDoTurno(s.combatentes, { id, rodada: s.rodada, turno: s.combatentes.find((c) => c.id === id)?.sessao?.uso?.acoes?.turno ?? 0 })
      : s.combatentes, id, "fonteRemovida").filter((c) => c.id !== id)),
    ativoId: s.ativoId === id ? null : s.ativoId,
  }),

  DEFINIR_INICIATIVA: (s, { id, total }) => ({
    ...s,
    combatentes: s.combatentes.map((c) => (c.id === id ? definirIniciativa(c, total) : c)),
  }),

  DEFINIR_MOD: (s, { id, mod }) => ({
    ...s,
    combatentes: s.combatentes.map((c) => (
      c.id === id ? { ...c, iniciativa: { ...c.iniciativa, mod } } : c
    )),
  }),

  ROLAR_UMA: (s, { id }) => ({
    ...s,
    combatentes: s.combatentes.map((c) => {
      if (c.id !== id) return c;
      const { rolagem, total } = rolarIniciativa(c.iniciativa.mod);
      return { ...c, iniciativa: { ...c.iniciativa, rolagem, total, manual: false } };
    }),
  }),

  ROLAR_TODAS: (s, { soVazias }) => ({
    ...s,
    combatentes: rolarTodasIniciativas(s.combatentes, { soVazias }),
  }),

  DEFINIR_LADO: (s, { id, lado }) => ({
    ...s,
    combatentes: s.combatentes.map((c) => (
      c.id === id ? { ...c, flags: { ...c.flags, lado } } : c
    )),
  }),

  DEFINIR_FLAG: (s, { id, chave, valor }) => ({
    ...s,
    combatentes: s.combatentes.map((c) => (
      c.id === id ? { ...c, flags: { ...c.flags, [chave]: valor } } : c
    )),
  }),

  /* A sessão chega JÁ APARADA por quem chamou (a tela tem o `derived` daquele
     combatente na mão). Aparar de novo aqui exigiria derivar dentro do redutor,
     e redutor que deriva vira redutor caro. */
  PATCH_SESSAO: (s, { id, sessao }) => ({
    ...s,
    combatentes: s.combatentes.map((c) => (c.id === id ? { ...c, sessao } : c)),
  }),
  PATCH_SESSOES: (s, { sessoes, esperadas }) => {
    if (Object.entries(esperadas).some(([id, antes]) => s.combatentes.find((c) => c.id === id)?.sessao !== antes)) return s;
    return { ...s, combatentes: s.combatentes.map((c) => sessoes[c.id] ? { ...c, sessao: sessoes[c.id] } : c) };
  },

  /* A MORTE DO FUNDAMENTO (DA-07, 2026-09-30): a perda da Técnica Inata é gravada
     na ficha DESTE combatente, que é a cópia que o Encontro guarda. A criatura da
     biblioteca recebe a perda pelo efeito de sincronização abaixo. A ficha
     nova troca a chave do cache, e o próximo derive já lê o registro. */
  REGISTRAR_FUNDAMENTO_PERDIDO: (s, { id, registro }) => ({
    ...s,
    combatentes: s.combatentes.map((c) => {
      if (c.id !== id || !c.ficha || typeof registro?.invocacaoId !== "string" || !registro.invocacaoId) return c;
      const antes = c.ficha.fundamentosPerdidos;
      const fundamentosPerdidos = juntarFundamentosPerdidos(antes, [registro]);
      if (fundamentosPerdidos === antes) return c;
      return { ...c, ficha: { ...c.ficha, fundamentosPerdidos } };
    }),
  }),

  RESULTADO_FUNDAMENTOS_BIBLIOTECA: (s, { falhas }) => (
    JSON.stringify(s.fundamentosSemGravar ?? []) === JSON.stringify(falhas)
      ? s : { ...s, fundamentosSemGravar: falhas }
  ),

  COMECAR: (s, { derivados = {} } = {}) => {
    if (!podeTransicionar(s.status, ENCONTRO_STATUS.ATIVO)) return s;
    const primeiro = ordenarPorIniciativa(s.combatentes)
      .find((c) => !c.flags.abatido && !c.flags.oculto) ?? null;
    return comLog({
      ...s,
      status: ENCONTRO_STATUS.ATIVO,
      rodada: 1,
      ativoId: primeiro?.id ?? null,
      // A rodada da sessão de cada um zera junto: ela contava a luta anterior.
      // ⚠ E a CENA começa aqui, então a casca de PE entra junto: o `iniciaCombate`
      // entrega a do gatilho `combate` (4 PE do Treino de Controle de Energia 2ª)
      // e já a da primeira rodada, senão o Completo só valeria da segunda em diante.
      combatentes: encerraEfeitosDaFonte(s.combatentes, primeiro?.id).map((c) => {
        if (!c.sessao) return c;
        const d = derivados[c.id] ?? null, sessao = iniciaCombate({ ...c.sessao, rodada: 1 }, d);
        return { ...c, sessao: c.id === primeiro?.id ? iniciaTurnoFicha(sessao, d) : sessao };
      }),
    }, [
      entradaDeLog({ rodada: 1, tipo: LOG_TIPOS.RODADA, mensagem: "Combate iniciado. Rodada 1." }),
      ...(primeiro
        ? [entradaDeLog({ rodada: 1, tipo: LOG_TIPOS.TURNO, mensagem: `Turno de ${primeiro.nome}.`, combatenteId: primeiro.id })]
        : []),
    ]);
  },

  PROXIMO_TURNO: (s, { derivados = {} } = {}) => {
    if (s.status !== ENCONTRO_STATUS.ATIVO) return s;
    const { proximoId, rodada, novaRodada } = proximoTurno(s);
    const entradas = [];
    let combatentes = s.combatentes.map((c) => c.id === s.ativoId && c.sessao
      ? { ...c, sessao: encerraTurnoArmas(encerraTurnoFicha(c.sessao, derivados[c.id] ?? null)) } : c);
    combatentes = encerraEfeitosDoTurno(combatentes, { id: s.ativoId, rodada: s.rodada,
      turno: s.combatentes.find((c) => c.id === s.ativoId)?.sessao?.uso?.acoes?.turno ?? 0 });

    if (novaRodada) {
      // ⚠ REGRA REVOGADA EM 2026-11-17 (Encontro Unificado, etapa 5): o redutor novo (`redutor.js`) desce cada
      // duração no fim do turno de quem a aplicou. Este redutor é o da tela de hoje e segue com a regra antiga até
      // a etapa 6 trocar as telas, por isso nada mudou aqui.
      // ⚠ A duração desce para TODOS na virada, e não no turno de cada um. É o
      // que a Ficha Final já faz em `proximaRodada`, e as duas telas precisam
      // contar as mesmas rodadas: um buff de 3 rodadas não pode durar mais na
      // mesa do mestre do que na ficha do jogador.
      combatentes = combatentes.map((c) => {
        if (!c.sessao) return c;
        // ⚠ O `derived` entra para a casca de PE do gatilho `rodada` voltar ao
        // teto. Sem ele o Completo do Treino de Controle de Energia valeria na
        // Ficha e não valeria na mesa do mestre, e as duas telas têm de contar
        // a mesma rodada.
        const { sessao, expirou } = proximaRodada(c.sessao, derivados[c.id] ?? null, { preservarTurnoArmas: true });
        for (const item of expirou) {
          entradas.push(entradaDeLog({
            rodada, tipo: LOG_TIPOS.CONDICAO, combatenteId: c.id,
            mensagem: `${item.nome} de ${c.nome} chegou ao fim.`,
          }));
        }
        return { ...c, sessao };
      });
      entradas.push(entradaDeLog({ rodada, tipo: LOG_TIPOS.RODADA, mensagem: `Rodada ${rodada} iniciada.` }));
    }

    if (proximoId) {
      combatentes = encerraEfeitosDaFonte(combatentes, proximoId);
      combatentes = combatentes.map((c) => c.id === proximoId && c.sessao
        ? { ...c, sessao: iniciaTurnoFicha(c.sessao, derivados[c.id] ?? null) } : c);
      const alvo = combatentes.find((c) => c.id === proximoId);
      entradas.push(entradaDeLog({
        rodada, tipo: LOG_TIPOS.TURNO, combatenteId: proximoId,
        mensagem: `Turno de ${alvo?.nome ?? "—"}.`,
      }));
    }
    return comLog({ ...s, combatentes, rodada, ativoId: proximoId }, entradas);
  },

  NOVA_RODADA: (s, { derivados = {} } = {}) => {
    if (s.status !== ENCONTRO_STATUS.ATIVO) return s;
    const rodada = s.rodada + 1;
    const entradas = [];
    const turno = { id: s.ativoId, rodada: s.rodada, turno: s.combatentes.find((c) => c.id === s.ativoId)?.sessao?.uso?.acoes?.turno ?? 0 };
    const combatentes = encerraCurasMedicinaDoTurno(encerraCobrirSe(s.combatentes, turno.id), turno).map((c) => {
      if (!c.sessao) return c;
      const { sessao, expirou } = proximaRodada(c.sessao, derivados[c.id] ?? null, { preservarTurnoArmas: true });
      for (const item of expirou) {
        entradas.push(entradaDeLog({
          rodada, tipo: LOG_TIPOS.CONDICAO, combatenteId: c.id,
          mensagem: `${item.nome} de ${c.nome} chegou ao fim.`,
        }));
      }
      return { ...c, sessao };
    });
    entradas.push(entradaDeLog({ rodada, tipo: LOG_TIPOS.RODADA, mensagem: `Rodada ${rodada} forçada.` }));
    return comLog({ ...s, combatentes, rodada }, entradas);
  },

  ENCERRAR: (s) => {
    if (!podeTransicionar(s.status, ENCONTRO_STATUS.FINALIZADO)) return s;
    return comLog(
      { ...s, status: ENCONTRO_STATUS.FINALIZADO, ativoId: null,
        combatentes: encerraCobrirSe(s.combatentes).map((c) => (c.sessao
          ? { ...c, sessao: aplicaPatchCombate(c.sessao, { ativo: false }) } : c)) },
      [entradaDeLog({ rodada: s.rodada, tipo: LOG_TIPOS.RODADA, mensagem: "Combate encerrado." })],
    );
  },

  REABRIR: (s) => (
    podeTransicionar(s.status, ENCONTRO_STATUS.PLANEJANDO)
      ? { ...s, status: ENCONTRO_STATUS.PLANEJANDO, ativoId: null }
      : s
  ),

  /* Descanso de TODOS: recursos cheios e durações limpas. É o botão que prepara
     o encontro para rodar de novo sem duplicá-lo. Na ficha do Eclesiastes o
     `descanso` escolhe entre o Curto e o Longo, e as outras o ignoram. */
  // ⚠ Combatente SEM derivados fica de fora (2026-08-09). `descansar` precisa do
  // máximo para reencher, e com `derived` null ele devolve `Math.max(0, null ?? 0)`,
  // ou seja, ZERA o PV e o PE. Uma ficha que o `derivarCombatente` não conseguiu
  // calcular já mostra "não pôde ser calculada" no painel, e o Descansar Todos
  // passava por cima disso apagando os recursos dela, sem desfazer.
  DESCANSAR_TODOS: (s, { derivados, marionetes = {}, descanso }) => ({
    ...s,
    combatentes: s.combatentes.map((c) => (
      (c.sessao && derivados[c.id]) ? { ...c, sessao: descansar(c.sessao, derivados[c.id], { marioneteId: marionetes[c.id], tipo: descanso }) } : c
    )),
  }),

  LEVANTAR_TODOS: (s) => ({
    ...s,
    combatentes: s.combatentes.map((c) => ({ ...c, flags: { ...c.flags, abatido: false } })),
  }),

  REGISTRAR: (s, { tipoLog, mensagem, combatenteId }) => comLog(s, [
    entradaDeLog({ rodada: s.rodada, tipo: tipoLog, mensagem, combatenteId }),
  ]),
};

/* Exportado para os testes de fumaça poderem rodar uma luta inteira sem React:
   a ordem dos turnos e a expiração por rodada são a parte que mais dói errada, e
   testá-las pela tela seria testar o React junto. */
export const redutorDeEncontro = (state, acao) => {
  if (acao.tipo === "LITURGIA") return executarLiturgia(state, acao.pedido, derivarCombatente);
  const h = HANDLERS[acao.tipo];
  if (!h) return state;
  let proximo = h(state, acao);
  if (!proximo.combatentes.some((c) => c.ficha?.addons?.some((p) => p.permite?.includes("liturgiaRessonancia"))
    || c.sessao?.buffs?.some((b) => b.liturgia) || c.sessao?.liturgiaAura)) return proximo;
  const limpar = ["COMECAR", "ENCERRAR", "DESCANSAR_TODOS"].includes(acao.tipo);
  const inicioTurno = ["COMECAR", "PROXIMO_TURNO"].includes(acao.tipo) ? proximo.ativoId : null;
  proximo = sincronizarLiturgia(proximo, { limpar, inicioTurno });
  return proximo.rodada > state.rodada && !limpar ? manterLiturgia(proximo, derivarCombatente) : proximo;
};

export default function useEncontroAfty(encontroId, gerenciador, onAtualizarBiblioteca, namespaceDaBiblioteca) {
  const encontro = useMemo(
    () => gerenciador.encontros.find((e) => e.id === encontroId) ?? null,
    [gerenciador.encontros, encontroId],
  );

  const atualizarEncontro = gerenciador.atualizar;
  const despachar = useCallback((acao) => {
    atualizarEncontro(encontroId, (prev) => redutorDeEncontro(prev, acao));
  }, [atualizarEncontro, encontroId]);

  /* Um `deriveAfty` por combatente com ficha, e o mapa vale para a lista de
     iniciativa (PV máximo na barra), para o painel e para o resumo final.

     ⚠ CACHE POR COMBATENTE (2026-08-10). O memo depende do encontro INTEIRO,
     porque qualquer patch devolve um encontro novo, e antes disso ele re-derivava
     TODOS os combatentes a cada tecla no campo de PV, a cada clique de +/-, a
     cada rolagem e a cada entrada de log. Os ~14ms por criatura, vezes N, por
     tecla.

     O cache guarda as QUATRO coisas que o `derivarCombatente` realmente lê
     (`ficha`, `sessao.combate`, `sessao.buffs`, `sessao.almaAtual`) e compara por
     REFERÊNCIA. Nada mais do combatente entra na conta, então mexer em vida, log
     ou iniciativa reaproveita o derive de antes.

     Efeito colateral bom: o `derived` conserva a IDENTIDADE quando nada relevante
     muda, e com isso o memo de `deltaDosEstados` no PainelDeCombatente para de
     ser invalidado à toa, que era mais um `deriveAfty` por estado ligado. */
  const { mapa: derivados, divergencias: addonDivergencias } = useMemo(() => {
    /* ⚠ A UNIÃO DOS ADDONS DE TODOS OS COMBATENTES, aplicada UMA vez antes do
       laço. É o desenho da seção 3 do docs/afty-addons.md, e o autor mandou
       permitir encontro misto (2026-08-19): *"pode ser mudança mínima em uma
       única criatura"*.

       A união é segura nesta fase porque o addon só ACRESCENTA e todo id nasce
       prefixado, então dois pacotes nunca disputam a mesma entrada.

       Aplicar por COMBATENTE, que era como estava, tinha dois defeitos: o mundo
       ficava com o addon do último derivado depois do laço (e qualquer leitura
       de catálogo no render via um mundo arbitrário), e o custo era o catálogo
       inteiro reescrito N vezes em vez de uma. */
    const { pacotes, divergencias } = unirAddons(
      (encontro?.combatentes ?? []).map((c) => c.ficha).filter(Boolean),
    );
    aplicarAddons(pacotes);
    const epoca = epocaAddons();

    const mapa = {};
    for (const c of encontro?.combatentes ?? []) mapa[c.id] = derivarComCache(c, epoca);
    return { mapa, divergencias };
  }, [encontro]);

  /* A MORTE DO FUNDAMENTO (DA-07): a mesa a vê primeiro (o estado "morta"), e a
     gravação na ficha do combatente sai daqui, para todo combatente, e não só
     para o do painel aberto. O redutor ignora o registro repetido. */
  const fundamentosAGravar = useMemo(() => Object.entries(derivados)
    .filter(([, d]) => d?.tecnicaInata?.aRegistrar)
    .map(([id, d]) => [id, d.tecnicaInata.aRegistrar]), [derivados]);
  useEffect(() => {
    for (const [id, r] of fundamentosAGravar) {
      despachar({ tipo: "REGISTRAR_FUNDAMENTO_PERDIDO", id, registro: { ...r, em: new Date().toISOString() } });
    }
  }, [fundamentosAGravar, despachar]);

  // A assinatura depende só das perdas, não de PV, turnos ou log. Ao reabrir
  // um Encontro antigo, suas perdas também são levadas à biblioteca.
  const perdasDaBiblioteca = JSON.stringify((encontro?.combatentes ?? [])
    .filter((c) => c.ficha?.fundamentosPerdidos?.length)
    .map((c) => ({
      criaturaId: c.criaturaId, nome: c.nome,
      ficha: { id: c.ficha.id, name: c.ficha.name, rulesVersion: c.ficha.rulesVersion,
        fundamentosPerdidos: c.ficha.fundamentosPerdidos },
    })));
  const falhasDaBiblioteca = JSON.stringify(encontro?.fundamentosSemGravar ?? []);
  const sincronizarFundamentos = useCallback(() => {
    const resultado = sincronizarFundamentosNaBiblioteca(JSON.parse(perdasDaBiblioteca), undefined, namespaceDaBiblioteca);
    const bibliotecas = new Map(resultado.gravadas.map(({ sistema, namespace, biblioteca }) => [namespace ?? sistema, biblioteca]));
    for (const [sistema, biblioteca] of bibliotecas) onAtualizarBiblioteca?.(sistema, biblioteca);
    if (JSON.stringify(resultado.falhas) !== falhasDaBiblioteca) {
      despachar({ tipo: "RESULTADO_FUNDAMENTOS_BIBLIOTECA", falhas: resultado.falhas });
    }
  }, [perdasDaBiblioteca, falhasDaBiblioteca, onAtualizarBiblioteca, namespaceDaBiblioteca, despachar]);
  useEffect(() => { sincronizarFundamentos(); }, [sincronizarFundamentos]);

  const acoes = useMemo(() => ({
    sincronizarFundamentos,
    liturgia: (pedido) => despachar({ tipo: "LITURGIA", pedido }),
    renomear: (nome) => despachar({ tipo: "RENOMEAR", nome }),
    adicionar: (creature, opcoes = {}) => despachar({
      tipo: "ADICIONAR", creature,
      // O derive de ENTRADA roda aqui, uma vez, só para a sessão nascer cheia.
      derived: (() => { try { return deriveAfty(creature); } catch { return null; } })(),
      ...opcoes,
    }),
    adicionarJogador: (nome, mod = 0, iniciativa = null) =>
      despachar({ tipo: "ADICIONAR_JOGADOR", nome, mod, iniciativa }),
    remover: (id) => despachar({ tipo: "REMOVER", id }),
    definirIniciativa: (id, total) => despachar({ tipo: "DEFINIR_INICIATIVA", id, total }),
    definirMod: (id, mod) => despachar({ tipo: "DEFINIR_MOD", id, mod }),
    rolarUma: (id) => despachar({ tipo: "ROLAR_UMA", id }),
    rolarTodas: (soVazias = false) => despachar({ tipo: "ROLAR_TODAS", soVazias }),
    definirLado: (id, lado) => despachar({ tipo: "DEFINIR_LADO", id, lado }),
    definirFlag: (id, chave, valor) => despachar({ tipo: "DEFINIR_FLAG", id, chave, valor }),
    comecar: () => despachar({ tipo: "COMECAR", derivados }),
    proximoTurno: () => despachar({ tipo: "PROXIMO_TURNO", derivados }),
    novaRodada: () => despachar({ tipo: "NOVA_RODADA", derivados }),
    encerrar: () => despachar({ tipo: "ENCERRAR" }),
    reabrir: () => despachar({ tipo: "REABRIR" }),
    levantarTodos: () => despachar({ tipo: "LEVANTAR_TODOS" }),
    descansarTodos: (marionetes = {}, descanso) => despachar({ tipo: "DESCANSAR_TODOS", derivados, marionetes, descanso }),
    registrar: (tipoLog, mensagem, combatenteId = null) =>
      despachar({ tipo: "REGISTRAR", tipoLog, mensagem, combatenteId }),
    /* Escrita da sessão de um combatente. O `fn` recebe a sessão APARADA e o
       resultado é aparado de novo, exatamente como o `atualiza` da Ficha. */
    patchSessao: (id, fn) => {
      const alvo = encontro?.combatentes.find((c) => c.id === id);
      if (!alvo?.sessao) return;
      const d = derivados[id] ?? null;
      const antes = aparaSessao(alvo.sessao, d);
      despachar({ tipo: "PATCH_SESSAO", id, sessao: aparaSessao(fn(antes), d) });
    },
    operarComAlvo: (origemId, alvoId, fn) => {
      const origem = encontro?.combatentes.find((c) => c.id === origemId);
      const alvo = encontro?.combatentes.find((c) => c.id === alvoId);
      if (!origem?.sessao || !alvo?.sessao || origemId === alvoId) return { erro: "Alvo Indisponível" };
      const emCurso = encontro.status === ENCONTRO_STATUS.ATIVO && encontro.combatentes.find((c) => c.id === encontro.ativoId);
      const turnoEmCurso = emCurso ? { id: emCurso.id, rodada: encontro.rodada, turno: emCurso.sessao?.uso?.acoes?.turno ?? 0 } : null;
      const r = fn(origem.sessao, derivados[origemId], alvo.sessao, derivados[alvoId], { origemId, turnoEmCurso });
      if (!r.aplicado) return r;
      despachar({ tipo: "PATCH_SESSOES", esperadas: { [origemId]: origem.sessao, [alvoId]: alvo.sessao },
        sessoes: { [origemId]: aparaSessao(r.sessao, derivados[origemId]), [alvoId]: aparaSessao(r.sessaoAlvo, derivados[alvoId]) } });
      return r;
    },
    operarComGrupo: (origemId, alvoIds, fn) => {
      const combatentes = new Map(encontro?.combatentes.map((c) => [c.id, c]));
      const origem = combatentes.get(origemId);
      const alvos = alvoIds.map((id) => ({ id, sessao: combatentes.get(id)?.sessao, derived: derivados[id] }));
      if (!origem?.sessao || !derivados[origemId] || alvos.some((a) => !a.sessao || !a.derived)) return { erro: "Destinatários Indisponíveis" };
      const r = fn(origem.sessao, derivados[origemId], alvos);
      if (!r.aplicado) return r;
      const sessoes = Object.fromEntries(Object.entries(r.sessoesAlvo ?? {}).map(([id, s]) => [id, aparaSessao(s, derivados[id])]));
      sessoes[origemId] = aparaSessao(r.sessao, derivados[origemId]);
      const esperadas = Object.fromEntries(alvos.map((a) => [a.id, a.sessao]));
      esperadas[origemId] = origem.sessao;
      despachar({ tipo: "PATCH_SESSOES", esperadas, sessoes });
      return r;
    },
  }), [despachar, encontro, derivados, sincronizarFundamentos]);

  const derivado = useMemo(() => {
    if (!encontro) return null;
    const ordem = ordenarPorIniciativa(encontro.combatentes);
    return {
      ordem,
      elegiveis: ordem.filter((c) => !c.flags.abatido && !c.flags.oculto),
      ativo: encontro.combatentes.find((c) => c.id === encontro.ativoId) ?? null,
      validacao: validarInicio(encontro),
      total: encontro.combatentes.length,
      abatidos: encontro.combatentes.filter((c) => c.flags.abatido).length,
      derivados,
      /* Mesmo pacote de addon em duas fichas com versões DIFERENTES. Vale a
         primeira e a divergência é relatada, porque escolher sozinho qual versão
         vence mudaria números de uma ficha que o dono não abriu. Lista vazia é o
         caso normal. */
      addonDivergencias,
    };
  }, [encontro, derivados, addonDivergencias]);

  return { encontro, derivado, acoes };
}

// `derivarComCache` sai para o assert da chave do cache (E-13, 2026-10-01).
export { derivarCombatente, derivarComCache, opcoesDoCombatente, sessaoEmBranco };
