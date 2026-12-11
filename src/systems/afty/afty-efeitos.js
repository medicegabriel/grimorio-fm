/**
 * ============================================================
 * MOTOR DE AUTOMAÇÃO — lado da CRIATURA
 * ============================================================
 * Aplica na PRÓPRIA ficha os efeitos que vêm das Habilidades de Especialização,
 * Talentos, Melhorias Superiores, Lendárias, Ápices e Treinamentos.
 *
 * É o irmão do canal Controlador → Invocação (`CONTROLADOR_EFEITOS_INVOCACAO`
 * em afty-habilidades.js + `efeitosHabilidade` em afty-invocacoes.js), com as
 * mesmas três garantias: canal desconhecido é ignorado sem quebrar, erro de
 * expressão cai no fallback, e todo efeito aplicado entra em `detalhes` para a
 * UI mostrar de onde veio o número.
 *
 * DIRETRIZ DO AUTOR (2026-07-27): **usar o Motor SEMPRE**, mesmo quando o efeito
 * não couber ainda. O que não cabe vira EXTENSÃO do motor (canal novo, variável
 * nova, tipo de efeito novo), não um texto solto que a UI só exibe. A ideia é
 * que o motor fique robusto para o autor escrever habilidades próprias depois.
 *
 * ⚠ A TRAVA DO 2.5.2 CAIU EM 2026-08-20. Até aqui o avaliador vinha de
 * `src/components/fm-dsl.js`, que é do grimório 2.5.2 e somente-leitura, então
 * variável nova era livre e tipo de efeito novo era livre, mas FUNÇÃO ou
 * OPERADOR novo exigia parar e perguntar. Perguntei ao desenhar os Addons e o
 * autor liberou a CÓPIA do avaliador: ela é `./afty-dsl.js`, e a linguagem
 * cresce deste lado agora. A 2.5.2 segue intacta com a cópia dela.
 *
 * ------------------------------------------------------------
 * FORMA DE UM EFEITO
 * ------------------------------------------------------------
 *   { canal, expr, quando?, alvo?, duracao? }
 *
 *   • canal   — para onde o número vai (ver EFEITO_CANAIS).
 *   • expr    — expressão DSL, sempre resulta num número.
 *   • quando  — condição opcional em DSL. Sem ela o efeito sempre entra, com
 *               ela só entra se avaliar diferente de zero.
 *   • alvo    — só nos canais que pedem destino (atributo, perícia, TR, ataque,
 *               trilha). ALVO AUSENTE num canal com destino = vale para TODOS
 *               ("+2 em todas as perícias").
 *   • duracao — "permanente" (padrão) ou "temporaria". Só o PERMANENTE conta
 *               para pré-requisito (autor, 2026-07-27): "Se o Modificador de
 *               Força for temporário, não! Se for permanente, sim!". Os dois
 *               contam para os stats, porque a ficha mostra o estado atual.
 *
 * `grupoNaoAcumula` reúne cópias do mesmo benefício em uma disputa própria,
 * por canal, alvo e sinal. Vale o maior bônus ou a pior penalidade, e esse
 * grupo continua somando com os pools de Feitiços, Itens e Invocações.
 *
 * A coleta carimba `origem` (o id da habilidade) e `nome` (para a UI).
 *
 * ------------------------------------------------------------
 * ORDEM DE APLICAÇÃO: TRÊS ESTÁGIOS (autor, 2026-07-27)
 * ------------------------------------------------------------
 * O efeito de ATRIBUTO entra PRIMEIRO, e todo o resto lê o atributo já somado.
 * Palavras do autor:
 *
 *   "Tenho força 14. Recebo +6 de Força fico com Força 20.
 *    Depois eu recebo +5 de Defesa (Mod. Força)"
 *
 * Ou seja, os +5 saem da Força 20, não da 14. E o atributo se divide em dois,
 * porque só o permanente conta para pré-requisito:
 *
 *   "Se o Modificador de Força for temporário, não!
 *    Se for permanente, sim!"
 *
 * Daí os três estágios, com o contexto remontado entre eles:
 *
 *   1a. `atributo` com `duracao: "permanente"` (o padrão), lendo o BASE.
 *       → produz o atributo que os PRÉ-REQUISITOS enxergam.
 *   1b. `atributo` com `duracao: "temporaria"`, lendo o permanente.
 *       → produz o atributo FINAL, o que a ficha mostra.
 *   2.  Todos os outros canais, lendo o atributo final.
 *
 * Os resultados são somados com `mesclarEfeitos`.
 *
 * ⚠ DIVERGE do que `docs/automacao-dsl.md` diz ("as expressões leem os valores
 * base, sem os próprios buffs"). Aquele texto espelha o fm-dsl da 2.5.2 e vale
 * para o motor de invocação; o Afty do lado da criatura funciona assim porque o
 * autor confirmou que é assim que a regra funciona no sistema dele.
 *
 * ⚠ O que ainda lê o BASE: as expressões DENTRO do estágio 1a, então um efeito
 * de atributo permanente não vê o irmão do mesmo estágio (evita o laço A→B→A).
 *
 * ⚠ ASSUMIDO, a confirmar: efeito temporário fica SEMPRE ligado na ficha. Ligar
 * e desligar depende de um estado de combate que ainda não existe.
 * ============================================================
 */

import { evalNumber, CHAVE_MARCAS, normalizarMarca, normalizarVariavel } from "./afty-dsl";
import { combateDslVars, COMBATE_VARS } from "./afty-combate";
// afty-origens.js só importa folhas de propósito, então a seta aponta para cá:
// é este arquivo que junta os efeitos de origem, não aquele. Ver coletarEfeitosOrigem.
import { inovarEfeitoDeHabilidade } from "./afty-talentos-estilo";
import {
  getOrigem, getCla, resolveEscolhasOrigem, ORIGEM_ESCOLHA_EFEITOS, OPCAO_ORIGEM_NOME,
  opcoesEscolhidasDaOrigem, anatomiasEscolhidas,
} from "./afty-origens";
/* O Nível efetivo, que pode vir do XP da Carteira. O afty-addons só importa
   folhas (afty-dsl, afty-sistema e afty-carteira), entao a seta e segura. */
import { nivelDaFicha, registrarCanaisDoMotor } from "./afty-addons";
import { resolverFundamentoGuia } from "./afty-fundamentos-guia";
// Folha: as divergências das Melhorias Superiores e do Raio Negro no jogador.
import { regraDo, sistemaDaFicha } from "./afty-sistema";
import { getAnatomia } from "./afty-anatomias";
import { AFTY_PERICIAS } from "./afty-pericias-catalogo";
import { CUSTO_PE_MINIMO } from "./afty-dominio-simples";
// afty-aptidoes só importa afty-origens, que já é dependência daqui: sem ciclo.
import { getAptidao } from "./afty-aptidoes";
// afty-caracteristicas-amaldicoadas só importa afty-addons e afty-aptidoes
// (que, pelo comentário acima, já é seguro): sem ciclo, mesma razão.
import { efeitosDasCaracteristicasAmaldicoadas } from "./afty-caracteristicas-amaldicoadas";
import { funcionamentosDaFicha } from "./afty-schema";
import { RECURSOS_BUFF_NATIVOS } from "./afty-extras-nativos";
import { ehHabilidadeCombatenteEcl, idCombatenteEcl } from "../eclesiastes/combatente/catalogo";
import {
  HABILIDADE_EFEITOS, ESCOLHA_EFEITOS, TALENTO_EFEITOS,
  MELHORIA_EFEITOS, MELHORIA_EFEITOS_JOGADOR, MELHORIA_EFEITOS_ALVO, LENDARIA_EFEITOS, LENDARIA_EFEITOS_ALVO,
  APICE_EFEITOS, GERAL_EFEITOS,
  // Os três de origem entram no ESCOPO LOCAL (o `export ... from` mais abaixo
  // só reexporta, não declara), porque o coletarEfeitosOrigem daqui os usa.
  ORIGEM_EFEITOS, CLA_EFEITOS, ANATOMIA_EFEITOS,
  // Aptidão entra no escopo local pelo mesmo motivo: o coletor mora aqui.
  APTIDAO_EFEITOS, APTIDAO_EFEITOS_JOGADOR, RAIO_NEGRO_GERAL_EFEITOS,
} from "./afty-efeitos-conteudo";

/* ============================================================ */
/* CANAIS                                                        */
/* ============================================================ */
/* `alvo` diz que o canal precisa nomear um destino, e qual é o vocabulário
   dele. `furaTeto` marca o canal de atributo, que tem um teto duro de 30 no
   deriveAfty e algumas Lendárias dizem explicitamente que o passam. */

export const EFEITO_CANAIS = [
  // Stats de combate
  { id: "hp",            label: "PV",                    nota: "entra ANTES do multiplicador de Integridade da Alma (autor, 2026-07-27)" },
  /* ⚠ CANAL DE ADDON (primitiva `pvEPassivas`), irmão do `movimentoMult`: o valor
     é o multiplicador, e vale 2 para "dobra o PV". Multiplica o PV FINAL, depois
     da Alma e do Patamar, e por isso o Integridade da Alma do jogador (que é o
     PV) acompanha. Como o `movimentoMult`, as fontes somam entre si e o total
     tem piso de 1. */
  { id: "hpMult",        label: "Multiplicador de PV",   nota: "multiplica o PV final, já com Alma e Patamar. 2 dobra. Como no multiplicador de movimento, as fontes somam entre si" },
  /* ⚠ SINALIZADOR de Addon (primitiva `pvEPassivas`). Qualquer valor acima de zero
     isenta TODA Passiva do PE Máximo, que é onde a regra do jogador
     (`passivaCustaPeMaximo`) cobra o dobro do nível dela. */
  { id: "passivaSemCusto", label: "Passivas sem custo de PE", nota: "sinalizador: as Passivas deixam de tirar o dobro do nível do PE Máximo" },
  { id: "pvTemporario",  label: "PV Temporário",         nota: "não é PV máximo: é a casca que some no fim do efeito. Quase sempre vem da simulação de combate" },
  // ⚠ IRMÃO do de cima, e ele faltava desde julho (o topo de afty-status.md o
  // nomeava como "o PE temporário exclusivo de Aptidão"). O ALVO aqui é o
  // GATILHO, e não um destino: `combate` entrega uma vez quando a cena começa,
  // `rodada` reenche no começo de toda rodada. Sem alvo vale como `combate`.
  //
  // ⚠ A MESMA FONTE NÃO ACUMULA, ela TOPA. Copiado do `applyRoundStartResources`
  // da 2.5.2 (src/components/fm-automation-entities.js), que resolveu isto antes:
  // sem a regra, "no começo de toda rodada você ganha metade do BT" viraria uma
  // pilha infinita na rodada 10. O que a rodada faz é devolver ao teto da fonte
  // o que foi gasto, e não somar de novo.
  { id: "peTemporario",  label: "PE Temporário",         alvo: "gatilho", alvoObrigatorio: true, nota: "casca de PE, gasta ANTES do PE normal. O alvo é o gatilho: combate entrega uma vez na cena, rodada reenche a cada rodada. A mesma fonte topa, não acumula" },
  { id: "peMult",        label: "Multiplicador de PE Máximo", nota: "multiplica o PE Máximo depois de todas as fontes, junto do multiplicador dos Votos. 0,6 tira 40%, 1,4 soma 40%. Ao contrário do de PV, as fontes MULTIPLICAM entre si, porque um multiplicador abaixo de 1 é a regra que pediu o canal (o Voto O Covarde)" },
  { id: "pe",            label: "PE",                    nota: "pilha ÚNICA: Ponto de Energia e Ponto de Estamina (o nome do Restringido) são o mesmo recurso" },
  { id: "defesa",        label: "Defesa" },
  { id: "cd",            label: "CD" },
  /* ⚠ SÓ A CD DOS FEITIÇOS (2026-10-08, DA-13). A CD Amaldiçoada é uma só para
     Feitiço e Aptidão, e o `cd` sobe as duas. A Amplificação de Técnica da
     Expansão de Domínio fala dos Feitiços, então ela escreve aqui. */
  { id: "cdFeitico",     label: "CD de Feitiço",       nota: "soma só na CD dos Feitiços. A CD de Aptidão e de Habilidade não muda" },
  { id: "rdGeral",       label: "RD Geral" },
  { id: "rdEspecifico",  label: "RD Específica" },
  { id: "rdFisico",      label: "RD Física" },
  { id: "rdEscudo",      label: "RD do Escudo", nota: "soma na RD do escudo equipado, que é RD Geral na criatura e RD Física no jogador. Sem escudo equipado não vale" },
  { id: "rdAlma",        label: "RD a Alma",             nota: "a RD Geral vale para todo tipo EXCETO alma, então o Dano na Alma tem canal próprio. Entra antes do teste de Integridade (autor, 2026-07-29)" },
  /* Os quatro POR TIPO DE DANO (2026-09-02). O alvo é o id do tipo (`ct`,
     `queimante`, `alma`...), da tabela TIPOS_DANO. Nasceram com a aba de
     Defesas, e destravam os três encantamentos que estavam sem `efeitos`
     desde julho por falta desta peça. */
  { id: "rdTipo",        label: "RD por Tipo",           alvo: "tipoDano", nota: "RD contra UM tipo de dano. Soma com a RD Geral, que já cobre todo tipo menos alma" },
  { id: "imunidadeDano", label: "Imunidade a Dano",      alvo: "tipoDano", nota: "sinalizador. O desempate contra Vulnerabilidade não existe ainda: a ficha avisa em vez de escolher" },
  { id: "resistenciaDano", label: "Resistência a Dano",  alvo: "tipoDano", nota: "sinalizador" },
  { id: "vulnerabilidadeDano", label: "Vulnerabilidade a Dano", alvo: "tipoDano", nota: "sinalizador" },
  { id: "imunidadeMovimentoForcado", label: "Imunidade a Movimento Forçado", nota: "sinalizador positivo impede deslocamento involuntário" },
  /* A marca que zera o PRIMEIRO dano da cena (P7, 2026-11-28, Inspiração Invencível). Sinalizador: quem consome é o `aplicaDano`
     (ficha/ficha-sessao.js), que grava o gasto em `sessao.usos` com o prefixo `cena:`. */
  { id: "ignoraPrimeiroDano", label: "Protege do Primeiro Acerto da Cena", nota: "Sinalizador. Zera o dano na Vida do primeiro golpe que acerta. O acerto consome a proteção mesmo com dano final zero" },
  /* Os três do LADO DE QUEM RECEBE (P7, 2026-11-28, Mente Disciplinada). Somam este valor a cada bônus numérico recebido de
     habilidade de um aliado, e quem aplica é o `ficha/ficha-recebidos.js`. O próprio bônus não conta. */
  { id: "bonusAliadoPericia", label: "Bônus Recebido de Aliado: Perícia", nota: "soma este valor em cada bônus de perícia recebido de habilidade de um aliado. Não vale nos bônus da própria ficha" },
  { id: "bonusAliadoDano",    label: "Bônus Recebido de Aliado: Dano",    nota: "soma este valor em cada bônus de dano recebido de habilidade de um aliado. Não vale nos bônus da própria ficha" },
  { id: "bonusAliadoDefesa",  label: "Bônus Recebido de Aliado: Defesa",  nota: "soma este valor em cada bônus de Defesa recebido de habilidade de um aliado. Não vale nos bônus da própria ficha" },
  { id: "movimento",     label: "Movimento",             nota: "em metros, aceita 1,5" },
  { id: "voo",           label: "Deslocamento de Voo",   nota: "em metros, aceita 1,5. Zero é não voar. As condições e o multiplicador de movimento valem nele, e Caído o zera" },
  { id: "movimentoMult", label: "Multiplicador de Movimento", nota: "multiplica o movimento final. A Expansão de Domínio usa 2" },
  { id: "atencao",       label: "Atenção" },
  { id: "periciaAtencao", label: "Perícia de Atenção", alvo: "pericia", nota: "troca a perícia da Atenção e transfere os efeitos direcionados de Percepção somente para esse cálculo" },
  { id: "iniciativa",    label: "Iniciativa" },
  // ⚠ Conta DEGRAUS de categoria, e não metros: +1 leva Médio a Grande. A
  // criatura parte sempre de Médio, e este canal é o ÚNICO jeito de tirá-la de
  // lá (autor, 2026-08-08): tamanho não é escolha de ficha, é consequência de
  // uma Aptidão ou poder que diga que o corpo mudou. Apara nas pontas da lista.
  { id: "tamanho",       label: "Categoria de Tamanho",  nota: "em DEGRAUS a partir de Médio, e não em metros: +1 = Grande, +2 = Enorme, −1 = Pequeno. Apara em Minúsculo e Colossal. Cada degrau mexe em Atletismo e Furtividade" },
  // ⚠ Os três de Regeneração e os nove de Cura moram no grupo "Cura e
  // Regeneração", e não aqui. Ver GRUPOS_DE_CANAL.
  { id: "almaMax",       label: "Integridade da Alma" },
  { id: "empolgacaoMaxima",  label: "Empolgação Máxima",  nota: "sinalizador: troca a tabela de dados de Empolgação inteira, não soma" },
  { id: "empolgacaoInicial", label: "Empolgação Inicial", nota: "quantos níveis acima do 1 o combate começa" },

  // Com destino
  { id: "atributo",      label: "Atributo",              alvo: "atributo", aceitaFuraTeto: true, nota: "o valor é aparado no LIMITE do atributo (20 padrão). Quem sobe o limite usa o canal limiteAtributo, e as duas coisas andam juntas nas regras que dizem \"o valor e o limite\"" },
  { id: "limiteAtributo", label: "Limite de Atributo",   alvo: "atributo", aceitaFuraTeto: true, nota: "sobe o teto daquele atributo por cima do 20 padrão, até o máximo de 30 (32 com furaTeto). Não soma valor: quem soma é o canal atributo" },
  // ⚠ SUBSTITUI, não soma. É o único canal com esta semântica, e ele existe
  // porque a alternativa era o truque da DIFERENÇA (`max(0, mod_forca -
  // mod_destreza)`), que chega no mesmo número mas MENTE no detalhamento: o
  // hover mostrava "Destreza +3" e "Músculos Desenvolvidos +2" lado a lado, e o
  // autor leu como soma dos dois (2026-08-08). Aqui a linha da Destreza some e
  // dá lugar à da Força.
  { id: "defesaAtributo", label: "Atributo da Defesa",   alvo: "atributo", nota: "TROCA a Destreza no cálculo da Defesa, e não soma nada. Com mais de um concedido vale o de maior modificador, porque a regra é sempre \"você pode optar\"" },
  // Irmão do de cima, para o PV (Addons fase 0, 8.2 do docs/afty-addons.md). O
  // caso que o pediu: *"uma habilidade que me permitiria mudar o Atributo do
  // Cálculo de vida de uma pessoa para um a minha escolha"*. A regra de
  // desempate é a MESMA da Defesa, e pelo mesmo motivo.
  { id: "hpAtributo",     label: "Atributo do PV",       alvo: "atributo", nota: "TROCA a Constituição no cálculo do PV, e não soma nada. Com mais de um concedido vale o de maior modificador, porque a regra é sempre \"você pode optar\"" },
  // O terceiro irmão (2026-09-28, Restrição Congênita Intelectual: "Inteligência
  // em vez de Força ou Destreza para realizar ações de ataque"). Acerto E dano,
  // por decisão do autor, e só no corpo a corpo e na distância. Canal de Addon,
  // escondido no seletor atrás da primitiva `ataqueAtributo`.
  { id: "ataqueAtributo", label: "Atributo do Ataque",   alvo: "atributo", nota: "TROCA a Força ou a Destreza no acerto e no dano dos ataques corpo a corpo e à distância, e não soma nada. Vale o de maior modificador. Com `escopoLinha` vale só nas armas que respondem ao escopo (`empunho:uma_mao|prop:leve`)" },
  { id: "bonusPericia",  label: "Perícia",               alvo: "pericia", nota: "aceita `atr:destreza` para atingir toda perícia daquele atributo (Dádivas do Céu) e `oficio:todos` para atingir toda linha de Ofício" },
  /* Irmão do `defesaAtributo` do lado da Perícia: ele SUBSTITUI o bônus inteiro
     da linha por um número, em vez de somar nele. Nasceu com o Treino Cônjuge
     do Flugel, cuja 1ª etapa diz *"pode usar o bônus do seu cônjuge pra fazer um
     teste de perícia"*: o número vem de OUTRA ficha e é digitado, do mesmo jeito
     que a Iniciativa do irmão nos Gêmeos.

     ⚠ SUBSTITUIR NÃO É SOMAR, e por isso ele é canal próprio e não um delta.
     Um delta daria o número certo com o detalhamento errado, e o hover de
     fontes passaria a mentir sobre de onde a perícia veio.

     ⚠ Desempate igual ao do `defesaAtributo`: vale o MAIOR, porque a regra é
     sempre *"você PODE usar"*. Quem oferece uma troca opcional nunca piora. */
  { id: "periciaFixa",   label: "Perícia com Valor Fixo", alvo: "pericia", nota: "TROCA o bônus inteiro da perícia por este número quando ele é maior que o da própria ficha, e não soma nada. Com mais de um vale o maior, porque a regra é sempre \"você pode usar\"" },
  /* ⚠ O TOTAL PARA EM ZERO (autor, 2026-09-11). Soma na penalidade do uniforme e
     do escudo, que só pesa nas perícias de Destreza: positivo alivia, negativo
     aumenta, e um aumento vale mesmo sem nada equipado. Quem apara é o derive,
     no bloco da Penalidade de Armadura. */
  { id: "penalidadeArmadura", label: "Penalidade de Armadura", nota: "soma na penalidade de armadura das perícias de Destreza. Positivo alivia, negativo aumenta, e o total nunca passa de zero. Vale mesmo sem uniforme ou escudo" },
  { id: "proficienciaPericia", label: "Treino em Perícia", alvo: "pericia", aceitaSemCredito: true, nota: "1 = Treinado, 2 = Mestre. Concede a faixa, não soma número, e nunca REBAIXA o que a ficha já escolheu. CREDITA no orçamento: subir de uma faixa concedida custa só a diferença. Ver `semCredito`" },
  { id: "bonusTR",       label: "Teste de Resistência",  alvo: "tr", nota: "aceita `atr:constituicao` para atingir todo TR daquele atributo" },
  /* O irmão do `bonusTR` para o que a regra escreve como DADO ("adicionar 2d3 ao
     resultado"). Mesma razão do `dadosNomeados` no dano: a média dá um número
     certo e uma rolagem errada. O alvo é o DADO, então ele vale em todo Teste de
     Resistência — que é o que o único caso de hoje diz, "vale em qualquer TR". */
  { id: "dadosTR",       label: "Dados em Resistência",  alvo: "dadoNomeado", alvoObrigatorio: true, nota: "dado somado ao resultado do TR. O alvo é o dado e o valor é quantos. Vale em todo TR, porque o alvo já é o dado" },
  /* O irmão do `dadosTR` para a PERÍCIA (2026-09-23): o Corpo Especializado diz
     "você recebe um bônus de 1d4" numa perícia à escolha, e como no TR e no
     ataque a média (+2 ou +3) daria um número certo com a rolagem errada.

     ⚠ O ALVO CARREGA DUAS COISAS, a perícia E o dado, no formato
     `<pericia>:d<faces>` (`percepcao:d4`). No `dadosTR` o dado sozinho bastava,
     porque o efeito vale em todo TR; aqui ele vale em UMA perícia, e um segundo
     campo no efeito seria um campo novo para o motor, a validação e o editor
     aprenderem. O sufixo de `escolha:pericia:d4` (afty-caracteristicas-
     amaldicoadas.js) é o que monta esta string a partir da perícia escolhida. */
  { id: "dadosPericia",  label: "Dados em Perícia",      alvo: "periciaDado", alvoObrigatorio: true, nota: "dado somado ao resultado de UMA perícia. O alvo é a perícia e o dado, no formato pericia:dN (percepcao:d4), e o valor é quantos" },
  { id: "margemCriticoTR", label: "Crítico em Resistência", alvo: "tr", nota: "quanto a margem DIMINUI, com piso de 2. Irmão do margemCritico do ataque" },
  { id: "proficienciaTR", label: "Treino em Resistência", alvo: "tr", aceitaSemCredito: true, nota: "irmão de proficienciaPericia, mesmas regras (1 Treinado, 2 Mestre, nunca rebaixa, e credita no orçamento)" },
  /* O "CASO JÁ SEJA" DO TR (2026-09-26, Treino de Testes de Resistência): "Você
     se torna treinado no TR escolhido. Caso já fosse treinado, recebe +1".
     Cada efeito é lido SOZINHO pelo `resolveTestes` (afty-pericias.js), e não
     pela soma do canal: ele concede a faixa, ou, quando OUTRA fonte já dá essa
     faixa (a Classe, um Talento, a marcação da criatura), vira o mesmo número
     no teste. Nunca credita no orçamento, pela mesma razão do `semCredito`. */
  { id: "proficienciaTRCasoJa", label: "Treino em Resistência (Caso Já Seja)", alvo: "tr", nota: "concede a faixa no TR (1 Treinado, 2 Mestre). Quando outra fonte já dá essa faixa, soma o mesmo número no teste (+1 no Treinado, +2 no Mestre). Cada efeito vale sozinho e não credita no orçamento" },
  { id: "bonusAcerto",   label: "Acerto",                alvo: "ataque" },
  { id: "ataquesExtras", label: "Ataques Extras",        nota: "quantidade adicional de Ataques Extras permitida por rodada" },
  { id: "alcanceArmaMult", label: "Multiplicador de Alcance", alvo: "fonteDano", nota: "multiplica o alcance da arma após os bônus em metros. Fontes ativas multiplicam entre si" },
  // Irmão do `bonusAcerto` para quando o bônus é de UMA arma, e não da jogada
  // de ataque inteira ("+1 em jogadas de ataque com a arma escolhida", Treino
  // de Manejo de Arma). `bonusAcerto` mira a categoria (Corpo a Corpo, A
  // Distância), e usá-lo faria o bônus vazar para as outras armas da mesma
  // categoria. Este soma na LINHA DE DANO, que é onde cada arma fecha o Acerto
  // dela. Mesmo nome do pseudo-canal dos encantamentos em afty-equipamentos.js,
  // que resolve antes do Motor e chega como `acertoGrau`: a semântica é a
  // mesma, só o caminho é outro.
  { id: "acertoArma",    label: "Acerto (nesta Arma)",   alvo: "fonteDano", nota: "só quando manejando aquela fonte. Alvo `basico` ou o id da arma, e aceita os escopos (`arma`, `grupo:espada`, `prop:pesada`). Sem alvo vale para todas as linhas" },
  { id: "treinoArmaCasoJa", label: "Treino na Arma (Caso Já Seja)", alvo: "fonteDano", nota: "a arma alvo passa a somar o Bônus de Treinamento. Se ela já somava, o valor da expressão entra no Acerto e no Dano dela. Alvo é o id de uma arma" },
  /* ⚠ O ALVO CRESCEU EM 2026-09-15: além das quatro Manobras (Agarrar,
     Derrubar, Desarmar e Empurrar), o canal aceita os outros testes nomeados do
     livro que ganham bônus próprio (Concentração, Fintar, Provocar e o Teste de
     Morte). Ver AFTY_MANOBRAS em afty-pericias.js, que é de onde a lista sai.
     Por isso o sem alvo pega os oito, e o texto que diz "manobras" mira
     `manobra:todas` (2026-09-29), o escopo que só as quatro atendem. */
  { id: "bonusManobra",  label: "Manobra ou Teste",      alvo: "manobra", nota: "as quatro Manobras e os testes nomeados (Concentração, Fintar, Provocar, Teste de Morte). Sem alvo vale para todos, e `manobra:todas` só para as quatro Manobras" },
  { id: "resistirManobra", label: "Resistir a Manobra",  alvo: "manobra", nota: "só as quatro Manobras têm o lado de resistir" },
  { id: "distanciaEmpurrao", label: "Empurrão",          nota: "em metros, por cima do 1,5 padrão" },
  { id: "danoBonus",     label: "Dano",                  alvo: "fonteDano", nota: "soma no Dano TOTAL da linha, e daí escorre para o dano fixo. Alvo `basico` ou o id da arma, e sem alvo vale para todas" },
  /* ⚠ O MESMO CANAL, DUAS RÉGUAS. Na criatura cada nível soma 1 no ND, e só no
     cálculo de dano (autor, 2026-07-27). Na ficha de jogador ele é um DEGRAU da
     escada de dados, 1d4 > 1d6 > 1d8 > 1d10 > 1d12 > 1d12 + 1d4 (autor,
     2026-08-31). Ver `danoPorArma` em afty-sistema.js e a escada em
     afty-niveis-dano.js. Os 22 emissores são os mesmos nos dois. */
  { id: "nivelDano",     label: "Nível de Dano",         alvo: "fonteDano", nota: "na criatura soma 1 no ND só para dano, e no jogador sobe um degrau da escada de dados" },
  { id: "dadosDano",     label: "Dados de Dano",         alvo: "fonteDano", nota: "dado ADICIONAL, somado depois do dano fixo. Não confundir com nivelDano" },
  /* ⚠ O IRMÃO DO `dadosDano` PARA DADO COM TAMANHO PRÓPRIO (2026-08-31). Autor:
     *"Execução Silenciosa está aparecendo como +6 ao invés de 1d6."*

     Os dois se dividem pelo que o TEXTO da regra diz:
       • "1 dado de dano adicional", "+1d"  → `dadosDano`. É um dado da LINHA, e
         o tamanho acompanha o dado dela.
       • "1d6 de dano", "2d10"              → `dadosNomeados`. O tamanho é do
         texto e não muda nunca, então ele não pode ser dado da linha.

     Até hoje o segundo caso virava a MÉDIA do dado no canal `danoBonus` (1d6 =
     3), o que dava um número certo na conta e uma rolagem errada na tela. O
     `alvo` é o próprio dado (`d4` a `d12`) e o valor é QUANTOS, então duas
     fontes de tamanhos diferentes somam cada uma no seu grupo em vez de
     colidirem.

     ⚠ Ele NÃO aceita escopo de fonte de dano, porque o `alvo` já é o dado. As
     regras que o usam dizem "ao realizar um ataque", sem recorte de arma. */
  { id: "dadosNomeados", label: "Dados de Dano (tamanho próprio)", alvo: "dadoNomeado", alvoObrigatorio: true, nota: "dado ADICIONAL com o tamanho escrito na regra (1d6, 2d10). O alvo é o dado e o valor é quantos. Para dado que acompanha o da linha, use Dados de Dano" },
  /* ⚠ O DADO QUE SÓ EXISTE NO CRÍTICO (2026-09-15, Crítico Potente: "Ao acertar
     um ataque crítico, ele causa 1 dado de dano adicional"). Não cabe no
     `dadosDano`, que vale em toda rolagem. O tamanho é o maior dado da linha,
     igual ao `dadosDano`, e ele DOBRA no crítico em que aparece (autor): o valor
     1 rola 2 dados. */
  { id: "dadosCritico",  label: "Dados de Dano no Crítico", alvo: "fonteDano", nota: "dado ADICIONAL que só entra em acerto crítico, do tamanho do maior dado da linha. Dobra no crítico, como os outros dados" },
  /* ⚠ NÃO SOMA (2026-10-02, Estilo Massivo: "Quando rolar um 1 ou 2 em um dado
     na rolagem de dano [...] você pode rolar novamente esse dado, ficando com o
     novo resultado"). O valor é o MAIOR resultado que rola de novo, e entre
     fontes vale o maior: duas regras de "1 ou 2" não viram "até 4". Não mexe em
     número nenhum da linha. Quem rola é o `rolarDano` da Ficha, automático por
     decisão do autor, uma vez por dado e em todos os dados da linha. */
  { id: "rerrolaDano",   label: "Rolar de Novo no Dano", alvo: "fonteDano", nota: "o maior resultado de dado que rola de novo, uma vez, ficando o novo (2 = rola de novo 1 e 2). Vale em todo dado da rolagem da linha. Não soma: entre fontes vale o maior" },
  /* ⚠ O IRMÃO DO `dadosTR` PARA A JOGADA DE ATAQUE (2026-09-15, Manobra de
     Ajuste: "você pode adicionar seu dado de empolgação na rolagem de acerto e
     no dano"). Somar a média no `bonusAcerto` dava número certo e rolagem
     errada, que é o mesmo bug que o `dadosNomeados` consertou no dano. */
  { id: "dadosAtaque",   label: "Dados em Jogada de Ataque", alvo: "dadoNomeado", alvoObrigatorio: true, nota: "dado somado ao resultado do ataque. O alvo é o dado e o valor é quantos. Vale em toda jogada de ataque, porque o alvo já é o dado" },
  /* ⚠ VANTAGEM E DESVANTAGEM NA JOGADA DE ATAQUE (2026-10-07, achado CMB-02).
     Sinalizador por LINHA, com os escopos do dano (arma, Ataque Básico, categoria,
     propriedade): positivo dá vantagem, negativo dá desvantagem. Não acumulam, e
     uma de cada se anulam (Livro, página 282). Quem combina o sinal com o modo
     escolhido à mão e com a desvantagem da arma é `modoCombinado`, na hora de
     rolar. O Preciso do Golpe Especial é o primeiro cliente. */
  { id: "vantagemAtaque", label: "Vantagem no Ataque", alvo: "fonteDano", nota: "sinalizador. Positivo dá vantagem na jogada de ataque da linha e negativo dá desvantagem. Não acumulam, e uma vantagem e uma desvantagem se anulam" },
  { id: "peMaxFixo", label: "PE Máximo Fixo", nota: "substitui o máximo calculado de PE" },
  { id: "danoFinalMult", label: "Multiplicador de Dano Final", nota: "multiplica dados e fixo, incluindo Após Ataque" },
  { id: "criticoMultBonus", label: "Aumento do Multiplicador de Crítico", nota: "soma ao multiplicador dos dados critáveis" },
  { id: "acoesMovimento", label: "Ações de Movimento Adicionais", nota: "ações adicionais por rodada" },
  { id: "acoesComuns",    label: "Ações Comuns Adicionais",       nota: "ações comuns adicionais no turno. Recebida de um aliado num registro de próximo turno (Inspirar Glória), vale só no próximo turno de quem recebe" },
  { id: "alcanceHabilidadeMult", label: "Multiplicador de Alcance de Habilidades", nota: "multiplica o alcance das habilidades" },
  { id: "margemCritico", label: "Margem de Crítico",     alvo: "fonteDano", nota: "quanto a margem DIMINUI, com piso de 2" },
  { id: "ignoraRD",      label: "Ignora RD",             alvo: "fonteDano" },
  { id: "ignoraTodaRD", label: "Ignora Toda RD", alvo: "fonteDano" },
  { id: "ignoraImunidade", label: "Ignora Imunidade", alvo: "fonteDano" },
  { id: "removeResistencia", label: "Remove Resistência", alvo: "fonteDano", nota: "sinalizador para golpes ou Feitiços que retiram a resistência do alvo" },
  { id: "propMarcial",   label: "Marcial",               alvo: "fonteDano", nota: "concede a propriedade Marcial à arma, que é o gatilho de vários poderes de Lutador" },
  { id: "finezaAtaque",  label: "Fineza",                alvo: "fonteDano", nota: "libera o atributo alternativo do ataque (Destreza no Corpo a Corpo). Vale o maior dos dois, no acerto E no dano daquela linha. Alvo `basico` ou o id da arma, e aceita os escopos (`prop:marcial`, `grupo:espada`)" },
  /* ⚠ SÓ NA FICHA DE JOGADOR (2026-09-23), e de propósito. Nasceu na Postura da
     Lua: "todos seus ataques [...] não recebem seu bônus de atributo no dano". No
     jogador o atributo é uma parcela da linha (dado + modificador), e tirá-la é
     exatamente o que o texto diz. Na criatura o atributo decide também QUANTOS
     dados a linha rola, e zerá-lo mudaria a rolagem inteira, não só o bônus:
     lá o canal é ignorado e a leitura é pergunta ao autor (docs/a-fazer.md). */
  { id: "semAtributoDano", label: "Sem Atributo no Dano", alvo: "fonteDano", nota: "sinalizador: a linha de dano deixa de somar o modificador de atributo. Só na ficha de jogador, onde o atributo é parcela própria da linha. Na criatura é ignorado" },
  /* O ALCANCE DA LINHA em metros (2026-09-23). Extensão do Corpo, Sincronia
     Perfeita e o Longo do Golpe Especial dizem "o alcance aumenta em X metros", e
     não havia onde somar: o `alcanceDe` do resolveDano já sabia somar o
     Estendida e multiplicar pela Postura do Céu, faltava a porta do Motor. */
  { id: "alcanceArma", label: "Alcance da Arma", alvo: "fonteDano", nota: "metros a mais no alcance da linha. Na arma corpo a corpo soma ao alcance dela, na de distância soma aos dois alcances. Entra antes do dobro da Postura do Céu" },
  { id: "nivelAptidao",  label: "Nível de Aptidão",      alvo: "trilha", nota: "com alvo é concessão direcionada e grátis. Apara no teto da trilha (5 por padrão). Quem sobe o teto é o canal Limite de Aptidão" },
  { id: "limiteAptidao", label: "Limite de Aptidão",     alvo: "trilha", nota: "sobe o teto daquela trilha por cima do 5 padrão. Não concede nível: quem concede é o canal Nível de Aptidão, e as regras que quebram o teto emitem os dois juntos" },
  // ⚠ NÃO É `nivelAptidao`. Este canal dá VAGA DE IMBUIÇÃO no Domínio Simples e
  // mais nada; o Nível de Aptidão em Domínio alimenta uma dúzia de outras
  // fórmulas e subi-lo para ganhar imbuição mexeria em todas elas. A régua base
  // continua sendo o DOM, e o canal é o "esse valor pode ser aumentado por
  // outras fontes" que o texto do Domínio Simples escreve.
  { id: "imbuicoesEstilo", label: "Imbuições de Estilo",  nota: "quantas Técnicas de Estilo cabem no Domínio Simples ALÉM do Nível de Aptidão em Domínio" },

  /* ---------- BARREIRA E EXPANSÃO DE DOMÍNIO ----------
     Os seis nasceram em 2026-08-26, quando o autor mandou a Expansão de Domínio
     LER O MOTOR. Até ali `areaDominio`, `maxEfeitos` e `pvDaParede`
     (afty-dominios.js) eram funções puras de DOM, BAR, ND e BT, e o Treino de
     Domínios inteiro não tinha onde escrever: era a única Linha de Treinamento
     com zero efeitos ligados.

     ⚠ `pvParede` mexe no DOMO junto, e é de propósito: o domo vale
     `PAREDES_NO_DOMO × pvDaParede`, então melhorar a parede melhora o domo. */
  { id: "pvParede",      label: "PV da Parede",          nota: "PV de CADA parede de Técnica de Barreira. O domo da Expansão vale 12 paredes, então ele sobe junto" },
  { id: "rdParede",      label: "RD da Parede",          nota: "RD de cada parede de Técnica de Barreira. Não existia RD de parede antes de 2026-08-26" },
  { id: "maxParedes",    label: "Máximo de Paredes",     nota: "quantas paredes de Técnica de Barreira cabem de uma vez, por cima das 6 da aptidão" },
  { id: "areaDominio",   label: "Área da Expansão",      nota: "em metros, somado ao raio da Expansão de Domínio depois da conta de versão e Bônus de Treinamento" },
  { id: "efeitosDominio", label: "Efeitos da Expansão",  nota: "quantas vagas de efeito a Expansão comporta, por cima do que o Nível de Aptidão em Domínio dá" },
  { id: "conflitoDominio", label: "Conflito de Domínio", nota: "bônus na rolagem de confronto e contestação de expansões, que é 1d10 + Nível de Domínio + metade do ND + este canal" },

  /* ---------- DOMÍNIO SIMPLES ----------
     Os quatro nasceram em 2026-08-28, com as três etapas do Treino de Novo
     Estilo das Sombras que mexiam neles. Até ali o Domínio Simples era uma
     entrada de catálogo com `descricao` e mais nada, e por isso as etapas
     ficaram dois meses valendo só como texto no card.

     ⚠ Nomeados na convenção "Família: Parte", igual aos de Regeneração e Cura:
     o prefixo agrupa e o sufixo diz QUAL pedaço do custo o canal escreve. Sem
     isso, "Erguer" e "Sustentar" soltos não diriam de que coisa são.

     ⚠ Os três de custo REDUZEM: valor positivo abaixa a conta, igual ao
     `custoPE`, e o piso de 1 PE continua valendo. `custoSustentarDominio` nasce
     sem cliente de propósito, pelo mesmo motivo dos dois da Guarda: é a metade
     simétrica do que a 4ª etapa do Treino já reduz, e a falta de destino é
     justamente o que deixa uma regra nova sem onde escrever. */
  { id: "areaDominioSimples", label: "Domínio Simples: Área", nota: "em metros, somado ao raio do Domínio Simples depois do Nível de Aptidão em Domínio" },
  { id: "custoErguerDominio", label: "Domínio Simples: Erguer", nota: "redução do custo em PE para erguer o Domínio Simples, o piso de 1 PE continua valendo" },
  { id: "custoSustentarDominio", label: "Domínio Simples: Sustentar", nota: "redução do custo em PE por rodada do Domínio Simples. Só existe com um Addon que dê sustentação a ele" },
  { id: "custoSustentarEstilo", label: "Estilo das Sombras: Sustentar", nota: "redução do custo em PE por rodada das Técnicas de Estilo imbuídas, que é 1 PE a cada duas" },

  // Orçamentos
  { id: "vagasPericia",   label: "Vagas de Treino" },
  { id: "vagasHabilidade", label: "Vagas de Habilidade" },
  /* A vaga a mais numa escolha ANINHADA (2026-10-12). O `concedeEscolha` só vai
     de habilidade para habilidade, e o Treino de Potencial Físico 4ª ("uma
     Dádiva do Céu adicional") não tinha como dizê-la. O alvo é a habilidade
     DONA da escolha, e a herdeira responde também pelo id da mãe. */
  { id: "vagasEscolha",   label: "Vagas de Escolha de Habilidade", alvo: "escolhaHabilidade", alvoObrigatorio: true, nota: "uma opção a mais no pool de escolha de uma Habilidade de Especialização (Dádiva do Céu, Postura, Estilo). Só rende se a ficha tiver a habilidade dona" },
  /* A VAGA DE TALENTO DE UM GRUPO (V4). O alvo é o grupo de Talento que o Addon
     declarou, e a vaga só serve a Talento daquele grupo. Ela é gasta ANTES da
     vaga comum: o que sobra do grupo cai no comum, salvo no grupo que declara
     `vagaComum: false`, onde o excedente fica sem pagamento e o contador acusa.
     Escondido no seletor atrás da primitiva `gruposTalento`, pela lição do
     `hpAtributo`: canal novo por causa de Addon nasce com o portão. */
  { id: "vagasTalentoGrupo", label: "Vagas de Talento de um Grupo", alvo: "grupoTalento", alvoObrigatorio: true, nota: "vaga que só serve a Talento do grupo escolhido, gasta antes da vaga comum de Talento. Não pode ler contar() nem tem_*: seria circular, a contagem depende de a vaga já estar gasta" },
  { id: "vagasFeitico",   label: "Vagas de Feitiço",     nota: "vaga EXCLUSIVA de Feitiço (= Habilidade de Técnica, Técnica Marcial ou Estilo das Sombras). Não serve para Habilidade Geral (autor, 2026-07-28)" },
  // ⚠ MAIS ESTREITO que o `vagasFeitico` (autor, 2026-10-26): só a Técnica Marcial
  // do Restringido usa esta vaga. Desenvolver Ideias ("duas técnicas marciais
  // adicionais") a concede, e um Feitiço não pode gastá-la.
  { id: "vagasMarcial",   label: "Vagas de Técnica Marcial", nota: "vaga EXCLUSIVA de Técnica Marcial. Não serve para Feitiço, Técnica de Estilo nem Habilidade Geral" },
  { id: "vagasTalento",   label: "Vagas de Talento",     nota: "vaga EXCLUSIVA de Talento. Não serve para Habilidade de Especialização (autor, 2026-08-03)" },
  // ⚠ MAIS ESTREITO que o `vagasFeitico`, e é essa a razão de ele existir. O
  // autor decidiu em 2026-08-22, sobre a 1ª Etapa do Treino de Novo Estilo das
  // Sombras: um Feitiço não pode gastar esta vaga, só Técnica de Estilo pode.
  // Bate com o que ele já dissera em 2026-08-07 ("só aumentam o contador de
  // habilidades para Estilos").
  { id: "vagasEstilo",    label: "Vagas de Estilo",      nota: "vaga EXCLUSIVA de Técnica de Estilo. Não serve para Feitiço nem para Habilidade Geral" },
  /* ⚠ A MAIS ESTREITA DE TODAS (autor, 2026-10-08). Só a Técnica Máxima OFICIAL
     ocupa esta vaga, e ela não gasta vaga de Feitiço nem o contador comum. É a
     concessão EXPLÍCITA que a decisão DA-02 pede: um Addon novo não ganha
     Técnica Máxima só por usar `nivel: "max"`, ele escreve neste canal. */
  // A recarga da Técnica Máxima, em rodadas, por cima de `6 − piso(BT / 2)`.
  // NEGATIVO reduz (Manual de Técnica, 2026-10-08). O piso é 0.
  { id: "recargaTecnicaMaxima", label: "Recarga da Técnica Máxima", nota: "rodadas somadas à recarga da Técnica Máxima, que é 6 menos metade do Bônus de Treinamento. Negativo reduz, e a recarga nunca passa abaixo de 0" },
  /* Os dois do Feitiço (2026-10-15, pacote Golem de Sangue: "tem seus efeitos
     aumentados em 1 nível", e o nível pode passar do acesso). O alvo é o id do
     Feitiço ou `vinculo:<id>` (o Feitiço que a ficha ligou ao vínculo do
     pacote), e sem alvo vale para todos. São lidos no MONTANTE (Voto, origem,
     treino), porque o cálculo do Feitiço vem antes do Motor principal. Hoje só a
     Transformação os lê. */
  { id: "nivelFeitico",  label: "Nível dos Efeitos do Feitiço", alvo: "feitico", nota: "níveis somados aos EFEITOS do Feitiço, podendo passar do acesso. O custo, a duração e a Exaustão seguem o nível escrito. Hoje só a Transformação lê" },
  { id: "rodadasFeitico", label: "Rodadas do Feitiço", alvo: "feitico", nota: "rodadas somadas à duração do Feitiço Duradouro, sem mudar a Exaustão. Hoje só a Transformação lê" },
  { id: "vagasTecnicaMaxima", label: "Vagas de Técnica Máxima", nota: "quantas Técnicas Máximas oficiais a ficha pode ter. A Aptidão Técnica Máxima dá 1. Não serve para Feitiço comum" },
  // "Vagas de" no rótulo para o canal cair junto dos irmãos numa busca por
  // "vaga". O que ele dá é QUANTAS Aptidões Amaldiçoadas a criatura pode ter.
  { id: "vagasAptidao",   label: "Vagas de Aptidão",     nota: "quantas Aptidões Amaldiçoadas a ficha pode ter. Sem fonte nenhuma o orçamento é ZERO: o ND não concede" },
  // Mesmo espírito do `vagasAptidao`, para o pool de Características
  // Amaldiçoadas (Anatomia Amaldiçoada, addon Maldição - Era de Ouro, 2026-09-22).
  { id: "vagasCaracteristicaAmaldicoada", label: "Vagas de Característica Amaldiçoada", nota: "quantas Características Amaldiçoadas a ficha pode ter. Sem fonte nenhuma o orçamento é ZERO" },
  /* ⚠ ESTE NÃO DÁ VAGA, ele ABAIXA O PORTÃO. Nasceu em 2026-09-07 para a
     Adiantar a Evolução do Especialista em Estilo (*"você reduz em 2 os
     pré-requisitos de nível das aptidões amaldiçoadas"*), e por isso mora ao
     lado do `vagasAptidao` e não junto dele: um diz QUANTAS a criatura pode ter,
     o outro diz A PARTIR DE QUE NÍVEL cada uma abre.

     ⚠ SÓ O REQUISITO DE NÍVEL, e nunca o de trilha (autor, 2026-09-07). O texto
     diz "pré-requisitos de nível", e uma Aptidão que pede AU 3 continua pedindo
     AU 3. O piso é Nível 1: nada abre antes de a criatura existir.

     ⚠ Aparece no seletor só de quem instalou um addon com `permite:
     ["requisitoAptidao"]`, pela lição do `hpAtributo`. */
  { id: "ignoraRequisitoTrilha", label: "Dispensa Requisito de Trilha", alvo: "trilha", nota: "acima de zero, o requisito de Nível de Aptidão daquela trilha deixa de travar as Aptidões de OUTRAS trilhas (a Energia Reversa que pede CL 3, por exemplo). As Aptidões da própria trilha continuam pedindo o nível" },
  { id: "reduzNivelAptidao", label: "Requisito de Nível de Aptidão", nota: "quanto o pré-requisito de NÍVEL de toda Aptidão Amaldiçoada DIMINUI, com piso de Nível 1. Não encosta no requisito de trilha" },
  /* ⚠ OS DOIS DE ALTO NÍVEL NASCERAM EM 2026-09-04, com a Loja de Catarse. O
     orçamento de Melhoria Superior e de Habilidade Lendária vinha SÓ do ND
     (`totalMelhoriasSuperiores` e `totalHabilidadesLendarias`), sem canal
     nenhum somando por cima: era a única dupla de orçamento do sistema fechada
     para o Motor, e por isso nem Addon nem Habilidade conseguiam dar uma vaga
     delas.

     ⚠ Eles NÃO destravam o Alto Nível. O portão continua sendo a Habilidade
     Geral mais o ND 21 e 22 (`destravado` em afty-alto-nivel.js): sem ele o
     total é zero e a vaga comprada não vira nada. Vaga é quantidade, e o portão
     é outra pergunta. */
  { id: "vagasVariacao", label: "Vagas de Variação de Feitiço", nota: "somente Feitiços marcados como variação" },
  { id: "vagasMelhoria",  label: "Vagas de Melhoria Superior", nota: "por cima do que o ND concede. Só rende com o Alto Nível já destravado" },
  { id: "vagasLendaria",  label: "Vagas de Habilidade Lendária", nota: "por cima do que o ND concede. Só rende com o Alto Nível já destravado" },
  // ⚠ O nome "Pontos de Aptidão" foi TROCADO em 2026-07-29: o autor perguntou o
  // que era, e a pergunta em si já era a resposta. "Ponto de Aptidão" não existe
  // no sistema (o que existe é NÍVEL de aptidão), e o rótulo velho parecia um
  // recurso gastável, tipo PE. O que este canal faz é dar ORÇAMENTO de nível,
  // gasto na trilha que o jogador quiser. É o par livre do `nivelAptidao`, que
  // nomeia a trilha e é concessão direta.
  { id: "pontosAptidao",  label: "Nível de Aptidão (à escolha)", nota: "orçamento LIVRE de níveis: cada ponto sobe 1 nível na trilha que o jogador quiser. O irmão direcionado é o canal Nível de Aptidão, que nomeia a trilha" },
  { id: "focos",          label: "Focos de Interlúdio" },
  /* ⚠ NASCEU EM 2026-09-30, com o Addon Espinho ("Recebe 1 Ponto de Atributo
     adicional"). É ORÇAMENTO, irmão dos pontos de nível da aba de Atributos: cada
     ponto é distribuído pelo jogador ali, e respeita o limite do atributo. O
     irmão direcionado é o canal `atributo`, que nomeia o atributo. Escondido no
     seletor atrás da primitiva `espinho`. */
  { id: "pontosAtributo", label: "Pontos de Atributo",   nota: "orçamento LIVRE: cada ponto sobe 1 no atributo que o jogador escolher na aba de Atributos, dentro do limite. O irmão direcionado é o canal Atributo" },
  { id: "pontosPreparo",  label: "Pontos de Preparo",    nota: "recurso do Combatente (Artes do Combate). Zero sem a habilidade, então o Preview só mostra quem tem" },
  /* A casca de Preparo (2026-09-23). A Postura do Céu dá "2 pontos de preparo
     temporários no começo de todo turno", e isso somava 2 no MÁXIMO, que é outra
     coisa: o máximo não volta sozinho a cada turno. A sessão topa a casca neste
     valor a cada rodada (autor: topa, não acumula), gasta ela antes do Preparo e
     a zera quando o canal cai (fora da postura). */
  { id: "preparoTemporario", label: "Preparo Temporário", nota: "Pontos de Preparo temporários que voltam a este valor no começo de cada rodada, sem acumular. Gastos antes do Preparo, e somem quando a fonte acaba" },
  { id: "espacosCarga",   label: "Espaços de Item",      nota: "sobe o LIMITE de carga, não o usado. Entra antes da conta de sobrecarga" },

  /* ---------- GUARDA INABALÁVEL (Calamidade e Beyond) ----------
     Os dois lados da mesma característica, e por isso são dois canais e não um:
     o bônus é o que o golpe desgasta (2 por golpe) e a Vida é o que o dano
     consome. Quem não é Calamidade nem Beyond não tem Guarda, e canal nenhum a
     cria: os dois SOMAM sobre uma base que é zero fora dos dois patamares.

     ⚠ Nascem sem cliente, de propósito. Foi a falta de destino que deixou o
     Treino de Domínios sem automação nenhuma até 2026-08-26 (a linha estava
     certa e não havia onde escrever), e a Guarda é exatamente o tipo de número
     que um Addon vai querer mexer. */
  { id: "guardaBonus",    label: "Guarda: Bônus",        nota: "o +5 (Calamidade) ou +10 (Beyond) de CA e TR no início da rodada. Continua caindo 2 por golpe sofrido" },
  { id: "guardaVida",     label: "Guarda: Vida Temporária", nota: "os 5 × ND (Calamidade) ou 10 × ND (Beyond) de PV Temporário que a Guarda entrega no início de cada rodada" },

  // Feitiços
  /* ⚠ ELE GANHOU ALVO EM 2026-09-09, e antes disso era lido num lugar só: o
     custo do Feitiço. "Sempre que gastar PE" (Vislumbre Celeste) é o gasto
     INTEIRO, então o canal passou a ser lido em todo custo que a ficha calcula,
     e o alvo é quem separa uma redução ampla de uma dirigida.

     ⚠ SEM ALVO ELE VALE PARA TODOS OS GASTOS. Foi por isso que a Expansão de
     Domínio precisou nomear o dela: o texto dela é *"O custo dos seus FEITIÇOS
     dentro da expansão"*, e sem o alvo ela passaria a baratear Domínio Simples,
     Estilo e Invocação de lambuja. Ver `efeitosDoDominio`. */
  { id: "custoPE",        label: "Custo em PE",          alvo: "custo", nota: "redução de custo em PE, e o piso de 1 PE continua valendo em CADA gasto. Sem alvo vale para todo gasto que a ficha calcula. Com alvo, só naquele. Valor negativo AUMENTA o custo, depois do piso (condição Condenado)" },

  /* ---------- REGENERAÇÃO: cura automática no INÍCIO DO TURNO ----------
     Os três escrevem uma parte diferente da MESMA rolagem (`3d8+5`), e é por
     isso que o nome de cada um diz qual parte é. Os rótulos velhos eram
     "Regeneração", "Dados de Regeneração" e "Dado da Regeneração": duas
     variações da mesma palavra e nenhuma dizendo o que escrevia. ⚠ Os IDS
     também mudaram (2026-08-03), e o CANAL_LEGADO abaixo traduz os antigos. */
  { id: "regeneracaoDados", label: "Regeneração: Dados",  nota: "QUANTOS dados de cura por turno. As faces são o canal Regeneração: Faces do Dado, e a parte fixa é Regeneração: Valor Fixo" },
  { id: "regeneracaoFaces", label: "Regeneração: Faces do Dado", nota: "as FACES do dado (6, 8, 10...). Vale o MAIOR entre as fontes, e não a soma: duas regenerações de dados diferentes viram uma só" },
  { id: "regeneracaoFixa",  label: "Regeneração: Valor Fixo", nota: "o que soma no TOTAL da cura por turno, uma vez, por fora dos dados" },

  /* ---------- CURA: a que a criatura realiza, por ação ----------
     Irmãos exatos dos três de Regeneração, com a mesma anatomia de rolagem.
     A diferença é que Regeneração acontece sozinha no início do turno e Cura
     é gasto de ação, então ela tem custo, usos e alvo. TODO efeito de cura
     nomeia a LINHA em que entra (`alvo`), senão o bônus de uma fonte vazaria
     para as outras: ver FONTES_CURA em afty-cura.js. Sem alvo vale para todas,
     que é o que "em toda cura que realizar" pede. */
  { id: "curaDados",       label: "Cura: Dados",          alvo: "fonteCura", nota: "QUANTOS dados naquela linha de cura. Nas fontes por ponto gasto (Energia Reversa, Regeneração Corporal) é o que UM ponto compra" },
  { id: "curaFaces",       label: "Cura: Faces do Dado",  alvo: "fonteCura", nota: "as FACES do dado de cura. Vale o MAIOR entre as fontes daquela linha, e não a soma" },
  { id: "curaFixa",        label: "Cura: Valor Fixo",     alvo: "fonteCura", nota: "soma no TOTAL da cura, uma vez, mesmo quando os dados escalam por ponto gasto. Sem alvo vale para toda cura que a ficha realizar" },
  { id: "curaPorDado",     label: "Cura: Bônus por Dado", alvo: "fonteCura", nota: "soma este valor uma vez POR DADO rolado. O teto do que ele acrescenta é o canal Cura: Teto do Bônus por Dado" },
  { id: "curaPorDadoTeto", label: "Cura: Teto do Bônus por Dado", alvo: "fonteCura", nota: "quanto o Bônus por Dado pode acrescentar no máximo. Sem ele o bônus não tem teto" },
  /* O irmão do `curaPorDado` para o FEITIÇO de Cura (P7, 2026-11-28, Feiticeiro Branco). Canal próprio, e não o `curaPorDado` sem
     alvo, porque aquele já é lido pelas linhas de cura (Apanhador de Saúde) e passaria a somar nos Feitiços calado. */
  { id: "curaFeiticoPorDado", label: "Cura de Feitiço: Bônus por Dado", nota: "soma este valor uma vez por dado rolado nos Feitiços Curativos. Não vale nas linhas de cura" },
  /* A CAMADA DE CLASSE NO FEITIÇO POR PONTOS (P4 e P6 do Conjurador do Eclesiastes, 2026-11-29). Os nove são lidos POR
     FEITIÇO em `eclesiastes/feiticos/classe.js`, com `feitico_nd`, `feitico_tecnica_maxima`, `feitico_liberacao` e as
     variáveis de mesa (`feitico_ciclagem`, `feitico_ofensiva`, `feitico_pv_atual`, `feitico_pv_max`,
     `feitico_pv_original`). O alvo é a marca do Feitiço (várias juntas por "+"), e sem alvo vale em todo Feitiço próprio.
     Só aparecem no Eclesiastes. */
  { id: "distribuicaoFeitico", label: "Feitiço: Pontos de Distribuição", alvo: "marcaFeiticoEcl", nota: "pontos a mais no orçamento do Feitiço. O campo destino limita o que eles compram (danoDados, debuff, protecaoAliado). Com a marca Liberação Máxima, só na camada dela" },
  { id: "custoPEFeiticoEcl", label: "Feitiço: Desconto de PE", alvo: "marcaFeiticoEcl", nota: "desconto no custo do Feitiço, com o piso de 1 PE. Liberação Máxima desconta só o adicional, e o adicional zero fica zero. Manutenção desconta a do Sustentado" },
  { id: "danoFixoFeiticoEcl", label: "Feitiço: Dano Fixo do Impacto", alvo: "marcaFeiticoEcl", nota: "soma no impacto inicial, uma vez por criatura. Não vale nos pulsos de Dano Contínuo" },
  { id: "dadosFeiticoEcl", label: "Feitiço: Dados de Dano", alvo: "marcaFeiticoEcl", nota: "dados a mais, sem custo, antes da divisão entre alvos, disparos e áreas" },
  { id: "danoPorDadoFeiticoEcl", label: "Feitiço: Dano por Dado", alvo: "marcaFeiticoEcl", nota: "soma este valor uma vez por dado rolado, também nos pulsos de Dano Contínuo" },
  { id: "penetracaoFeiticoEcl", label: "Feitiço: RD Ignorada", alvo: "marcaFeiticoEcl", nota: "RD redutível que o impacto ignora. Nunca a Irredutível" },
  { id: "cdFeiticoEcl", label: "Feitiço: CD", alvo: "marcaFeiticoEcl", nota: "soma na CD daquele Feitiço" },
  { id: "explosaoFeiticoEcl", label: "Feitiço: Explosão dos Dados", alvo: "marcaFeiticoEcl", nota: "maior que 0, cada dado de dano no máximo rola mais um dado do mesmo tamanho, que não explode de novo" },
  { id: "explosaoFixoFeiticoEcl", label: "Feitiço: Dano Fixo por Explosão", alvo: "marcaFeiticoEcl", nota: "Dano Fixo por dado gerado pela explosão dos dados" },
  { id: "rerrolaCura", label: "Cura: Rolar de Novo", alvo: "fonteCura", nota: "rola novamente cada dado até este resultado, uma vez, mantendo o melhor. Sem alvo vale para todas as curas do usuário. Entre fontes vale o maior limite, sem somar" },
  { id: "rerrolaCuraContinua", label: "Cura: Rerrolagem Contínua", alvo: "fonteCura", nota: "valor positivo repete a rerrolagem de cura até superar o limite de Rolar de Novo. Não concede um limite sozinho. O limite precisa ser menor que as faces do dado" },
  { id: "curaUsos",        label: "Cura: Usos por Descanso", alvo: "fonteCura", nota: "quantas vezes aquela cura pode ser usada por descanso. A linha sem usos é a que só depende de pagar o custo" },
  { id: "curaPontos",      label: "Cura: Pontos por Uso", alvo: "fonteCura", nota: "o TETO de pontos (PER ou PE) que podem ser gastos de uma vez. Os dados são multiplicados por ele" },
];

/**
 * Canais que mudaram de ID e ainda podem estar gravados numa ficha, no
 * Funcionamento Básico da técnica (`core.tecnicaEfeitos`), que é o único lugar
 * onde o JOGADOR escreve o canal à mão. A troca é na LEITURA, sem reescrever a
 * ficha: quem abrir e salvar de novo já grava o id novo. Mesmo desenho do
 * `CANAL_UNICA_LEGADO` da Habilidade Única, em afty-equipamentos.js.
 */
export const CANAL_LEGADO = {
  regeneracao: "regeneracaoFixa",
  dadosRegeneracao: "regeneracaoDados",
  regeneracaoDado: "regeneracaoFaces",
};

const CANAL_BY_ID = Object.fromEntries(EFEITO_CANAIS.map((c) => [c.id, c]));
// O portão de instalação de Addon confere o canal contra esta lista. Ver `registrarCanaisDoMotor`.
registrarCanaisDoMotor(EFEITO_CANAIS.map((c) => c.id));
export const getCanal = (id) => CANAL_BY_ID[id] ?? null;

/**
 * Alvo vazio é o valor canônico de "todos" no Motor.
 *
 * Fichas que passaram por versões anteriores do editor podem carregar a
 * palavra literal `todos`. Ela nunca foi id de atributo, ataque, perícia,
 * fonte de dano ou fonte de cura, mas sem esta compatibilidade era tratada
 * como um alvo real. O efeito então entrava em `porAlvo[canal].todos` e nenhum
 * consumidor o encontrava. Normalizar na fronteira do Motor recupera tanto o
 * Funcionamento Básico quanto a Habilidade Única e qualquer outra fonte livre.
 */
export function normalizarAlvoEfeito(alvo) {
  const valor = String(alvo ?? "").trim();
  return !valor || valor.toLowerCase() === "todos" ? null : valor;
}

/* ============================================================ */
/* GRUPO EXCLUSIVO — as fontes que NÃO acumulam entre si         */
/* ============================================================ */
/**
 * Cinco fontes de bônus numérico que o autor fechou num POOL ÚNICO
 * (2026-07-30), por balanceamento. Palavras dele:
 *
 *   "Essas 5 fontes de bônus numéricos e etc, não acumulam entre si, sempre
 *    ficando com o maior valor. Por exemplo, se o Efeito Único da minha arma me
 *    fornece +8 de Acerto, meu Feitiço Passivo me fornece +4 e um Shikigami está
 *    me fornecendo +5, eu só fico com o +8 de Acerto da arma. Caso eu perca a
 *    arma ou ela seja desativada de alguma forma, eu fico somente com o +5 do
 *    Shikigami."
 *
 * As três decisões que fecham o modelo (autor, 2026-07-30):
 *
 *  1. A disputa é POR STAT, não por fonte. Arma com +8 Acerto e +2 Defesa contra
 *     Shikigami com +5 Acerto e +6 Defesa rende +8 de Acerto E +6 de Defesa: as
 *     fontes se misturam, cada canal decide o seu vencedor sozinho.
 *  2. Vale DENTRO da família também. Dois Shikigami, ou dois Feitiços Auxiliares
 *     ativos, não somam entre si. Por isso o pool é PLANO: a família serve para a
 *     UI dizer de onde veio o número, e não para agrupar a disputa.
 *  3. Pega TODO bônus numérico que essas fontes produzem (Acerto, Defesa, CD, RD,
 *     Dano, Movimento, Atributo, PV e PE máximos), canal por canal.
 *
 * Tudo que NÃO é uma destas cinco (habilidade, talento, origem, treino,
 * encantamento, grau de item) segue somando normal, e soma POR CIMA do vencedor.
 *
 * ⚠ A disputa é por `(canal, alvo)`, e um efeito SEM alvo não briga com um
 * direcionado do mesmo canal. Hoje isso não vaza, porque as cinco fontes só
 * direcionam no canal `atributo` (onde todas nomeiam o atributo) e são globais em
 * todo o resto. Se um dia uma delas der "+N de Acerto só com espadas", esta conta
 * precisa passar a comparar o global contra cada alvo.
 *
 * `modo` diz onde a fonte fica ligada (autor, 2026-07-30): passiva entra na ficha
 * em repouso, ativa só na bancada de Simulação de Combate. A Habilidade Única é
 * "ambos" porque depende do item, então quem decide é o efeito, não a família.
 *
 * ⚠ NA FICHA DE JOGADOR O POOL SE PARTE EM GRUPOS (autor, 2026-09-11, divergência
 * `poolExclusivo`). `grupoJogador` diz em qual cada família disputa, e a disputa
 * só acontece DENTRO do grupo: dois grupos diferentes somam. O pool plano acima
 * continua sendo a regra da criatura, onde toda família cai no mesmo grupo.
 *
 *   feiticos         Feitiços, Estilo, Funcionamento Básico e a Segunda
 *                    Habilidade Única do Addon
 *   habilidadeUnica  a primeira de cada item, que só disputa com a de outro item
 *   shikigami*       ASSUNÇÃO: cada família no seu. Nenhuma emite ainda
 */
export const FAMILIAS_EXCLUSIVAS = [
  { id: "habilidadeUnica",         label: "Habilidade Única",            modo: "ambos",   grupoJogador: "habilidadeUnica" },
  { id: "feiticoAuxiliarPassivo",  label: "Feitiço Auxiliar Passivo",    modo: "passiva", grupoJogador: "feiticos" },
  { id: "shikigamiCaracteristica", label: "Característica de Shikigami", modo: "passiva", grupoJogador: "shikigamiCaracteristica" },
  { id: "feiticoAuxiliarAtivo",    label: "Feitiço Auxiliar Ativo",      modo: "ativa",   grupoJogador: "feiticos" },
  { id: "shikigamiAcao",           label: "Ação Ativa de Shikigami",     modo: "ativa",   grupoJogador: "shikigamiAcao" },
  // ⚠ A SEXTA (autor, 2026-08-07). O Novo Estilo da Sombra é o Feitiço Auxiliar
  // do Sem Técnica: sem entrar no pool, ele seria a única origem cujo bônus
  // escrito à mão soma por cima de tudo. "ambos" porque o modo é declarado por
  // linha, como na Habilidade Única, e a Modificação de Domínio Simples é
  // sempre ativa (só vale com o Domínio no ar).
  { id: "estiloSombra",            label: "Estilo da Sombra",            modo: "ambos",   grupoJogador: "feiticos" },
  // ⚠ A SÉTIMA (autor, 2026-08-12): *"Funcionamento Básico não acumula com
  // Feitiços Ativos, Feitiços Passivos, Ações Shikigamis, Caracteristica
  // Shikigamis, Técnicas Marciais, Novo Estilo das Sombras e etc"*. Ela cobre o
  // Funcionamento Básico da técnica E os adicionais, e como o pool é PLANO isso
  // já resolve a outra metade da regra do mesmo dia, *"Efeitos de dois
  // funcionamentos básicos não funcionam"*: dois deles com o mesmo canal
  // disputam entre si e vale o maior.
  //
  // "ambos" porque a linha decide: o Funcionamento Básico é passivo por
  // natureza, mas o Motor dele aceita `duracao` e `quando`.
  //
  // ⚠ A Técnica Marcial é a nona família (2026-10-27, abaixo), e o Funcionamento
  // Básico já não acumula com ela. O Fundamento Marcial do Restringido usa o
  // Funcionamento Básico, então os dois disputam entre si como sempre.
  //
  // ⚠ No jogador ele fica com os Feitiços (autor, 2026-09-11, por pergunta: ele
  // não estava em nenhuma das duas listas do pool do jogador).
  { id: "funcionamentoBasico",     label: "Funcionamento Básico",        modo: "ambos",   grupoJogador: "feiticos" },
  // ⚠ A OITAVA (Addon Benção do Grão Mestre da Forja, 2026-09-11). É a segunda
  // Habilidade Única de um item de Grau Especial ou de um Acessório Único, e a
  // regra dela é a do autor: *"A primeira Habilidade Única se acumula com
  // Feitiços e etc. A segunda Habilidade Única não se acumula com Feitiços e
  // etc."*. No jogador isso é o grupo dos Feitiços. Na criatura o pool é um só,
  // e ela disputa com tudo, inclusive com a primeira (autor, mesma data).
  { id: "segundaHabilidadeUnica",  label: "Segunda Habilidade Única",    modo: "ambos",   grupoJogador: "feiticos" },
  // ⚠ A NONA (autor, 2026-10-26): a Técnica Marcial do Restringido. Livro: *"Técnicas
  // Marciais não se acumulam"* com Feitiços Passivos, Auxiliares e o Novo Estilo das
  // Sombras, e no jogador cai no grupo dos Feitiços. "ambos" porque a Passiva é
  // sempre ligada e o Auxiliar marcial liga e desliga como o do Feitiço.
  { id: "tecnicaMarcial",          label: "Técnica Marcial",             modo: "ambos",   grupoJogador: "feiticos" },
];

const FAMILIA_EXCLUSIVA_BY_ID = Object.fromEntries(FAMILIAS_EXCLUSIVAS.map((f) => [f.id, f]));
export const getFamiliaExclusiva = (id) => FAMILIA_EXCLUSIVA_BY_ID[id] ?? null;

/** O grupo do pool plano, que é o único na ficha de criatura. */
export const GRUPO_POOL_UNICO = "pool";

/**
 * Em que grupo de disputa uma família cai. `emGrupos` é a resposta da divergência
 * `poolExclusivo` para ESTA ficha, e quem a lê é o derive: este módulo não sabe
 * de sistema, e não deve passar a saber por causa de uma pergunta.
 *
 * ⚠ Família sem `grupoJogador` disputa só consigo mesma no jogador. O assert
 * `t-bencao-forja.mjs` exige o campo em todas, para uma família nova não nascer
 * somando por cima de tudo sem ninguém decidir.
 */
export const grupoExclusivo = (familia, emGrupos = false) =>
  (emGrupos ? (FAMILIA_EXCLUSIVA_BY_ID[familia]?.grupoJogador ?? familia) : GRUPO_POOL_UNICO);

/**
 * Regra de Addon `atencaoSoPercepcao`: a fonte que soma em Percepção E em Atenção
 * fica só com a Percepção, já que a Atenção é 10 + o bônus de Percepção. Descarta
 * a linha de `atencao` das origens que também miram a perícia Percepção. Fonte
 * que dá só Atenção passa intacta.
 */
export function atencaoSoPelaPercepcao(efeitos) {
  if (!Array.isArray(efeitos)) return efeitos;
  const comPercepcao = new Set(efeitos
    .filter((e) => e?.origem != null && e.canal === "bonusPericia" && e.alvo === "percepcao")
    .map((e) => e.origem));
  if (!comPercepcao.size) return efeitos;
  return efeitos.filter((e) => !(e?.canal === "atencao" && comPercepcao.has(e.origem)));
}

/**
 * Carimba o grupo de disputa em cada efeito do pool, antes do `aplicarEfeitos`.
 *
 * ⚠ É CARIMBO NO EFEITO, e não parâmetro da disputa, porque o efeito viaja: a
 * lista da linha de dano sai do derive crua e é resolvida lá no calculador de
 * Feitiços, que não conhece a ficha. O grupo vai junto e chega certo.
 *
 * Na criatura não carimba nada: sem carimbo o efeito cai no `GRUPO_POOL_UNICO`,
 * que é o comportamento de antes, byte a byte.
 */
export function carimbarGrupoExclusivo(efeitos, emGrupos = false) {
  if (!emGrupos || !Array.isArray(efeitos)) return efeitos;
  return efeitos.map((e) => (e?.exclusivo ? { ...e, grupoExclusivo: grupoExclusivo(e.exclusivo, true) } : e));
}

/**
 * A chave da disputa. Um canal sem alvo usa `*`, e não briga com os alvos dele.
 *
 * O SINAL entra na chave porque bônus e penalidade disputam separado (autor,
 * 2026-07-30): "Penalidade você pode sempre deixar a PIOR. Como por exemplo
 * entre -14 e -8. Ficaria o -14." Então o positivo fica com o MAIOR, o negativo
 * fica com o MENOR, e os dois vencedores somam. Um canal com +8 e -14 resulta
 * em -6: o melhor bônus e a pior penalidade valem ao mesmo tempo, e é só entre
 * iguais que a disputa acontece.
 *
 * O GRUPO entra na frente só quando não é o pool único, e é isso que deixa a
 * chave da criatura igual à de antes de o jogador ganhar grupos. Dois grupos com
 * o mesmo canal viram duas chaves, e as duas somam.
 */
export const chaveExclusiva = (canal, alvo, valor = 1, grupo = GRUPO_POOL_UNICO) => {
  const base = `${canal}|${alvo ?? "*"}|${valor < 0 ? "-" : "+"}`;
  return !grupo || grupo === GRUPO_POOL_UNICO ? base : `${grupo}#${base}`;
};

/**
 * Os canais agrupados por assunto, para o `<optgroup>` do editor de efeitos.
 * Espelha o `MODIFIER_TARGET_GROUPS` da 2.5.2, que resolve o mesmo problema:
 * uma lista chapada de 56 itens é impossível de varrer com o olho.
 *
 * ⚠ DERIVADO da lista, não uma segunda cópia dela. Aqui embaixo ficam só os
 * IDS por grupo, e o `EFEITO_CANAL_GRUPOS` resolve os objetos. Canal que não
 * apareça em grupo nenhum cai automaticamente em "Outros", então adicionar canal
 * novo nunca o faz desaparecer do editor por esquecimento (o teste de catálogo
 * confere que "Outros" está vazio).
 */
const GRUPOS_DE_CANAL = [
  ["Vitalidade e Recursos", [
    "hp", "hpMult", "pvTemporario", "pe", "peMaxFixo", "peMult", "passivaSemCusto", "peTemporario", "almaMax", "pontosPreparo", "preparoTemporario", "custoPE",
    "recargaTecnicaMaxima",
  ]],
  // ⚠ Grupo PRÓPRIO desde 2026-08-03. Os três de Regeneração viviam soltos em
  // "Vitalidade e Recursos", entre PV e Pontos de Preparo, e lá o leitor não
  // tinha como perceber que os três são partes da MESMA rolagem. Juntos, e ao
  // lado dos nove canais de Cura, a anatomia (dados, faces, fixo) se lê sozinha.
  ["Cura e Regeneração", [
    "regeneracaoDados", "regeneracaoFaces", "regeneracaoFixa",
    "curaDados", "curaFaces", "curaFixa",
    "curaPorDado", "curaPorDadoTeto", "curaFeiticoPorDado", "rerrolaCura", "rerrolaCuraContinua", "curaUsos", "curaPontos",
  ]],
  ["Defesa", [
    "defesa", "rdGeral", "rdEspecifico", "rdFisico", "rdEscudo", "rdAlma",
    "rdTipo", "imunidadeDano", "resistenciaDano", "vulnerabilidadeDano",
    "guardaBonus", "guardaVida", "imunidadeMovimentoForcado", "ignoraPrimeiroDano",
  ]],
  ["Ataque e Dano", [
    "cd", "cdFeitico", "bonusAcerto", "acertoArma", "treinoArmaCasoJa", "ataquesExtras", "danoBonus", "nivelDano", "dadosDano", "dadosNomeados",
    "dadosCritico", "rerrolaDano", "dadosAtaque", "vantagemAtaque", "margemCritico", "ignoraRD", "ignoraTodaRD", "ignoraImunidade", "removeResistencia", "propMarcial", "finezaAtaque",
    "semAtributoDano", "alcanceArma", "alcanceArmaMult", "alcanceHabilidadeMult", "danoFinalMult", "criticoMultBonus",
  ]],
  // Atributo, limite e nível de trilha: o que a criatura É, em número próprio.
  // `nivelAptidao` entra aqui, e não num grupo de Aptidões, porque ele é
  // concessão DIRETA de nível (a regra nomeia a trilha). O orçamento livre é
  // outro canal e está em Orçamentos.
  ["Atributos e Aptidões", ["atributo", "limiteAtributo", "defesaAtributo", "hpAtributo", "ataqueAtributo", "nivelAptidao", "limiteAptidao", "imbuicoesEstilo"]],
  ["Perícias e Resistências", [
    "bonusPericia", "periciaAtencao", "periciaFixa", "proficienciaPericia", "penalidadeArmadura", "dadosPericia", "bonusTR", "dadosTR", "proficienciaTR",
    "proficienciaTRCasoJa", "margemCriticoTR",
  ]],
  ["Manobras", ["bonusManobra", "resistirManobra", "distanciaEmpurrao"]],
  ["Movimento e Percepção", ["acoesMovimento", "acoesComuns", "movimento","voo", "movimentoMult", "iniciativa", "atencao", "tamanho"]],
  // Tudo que é "quantos X você pode ter". ⚠ `espacosCarga` estava em Movimento
  // (2026-07-29) porque sobrecarga derruba o deslocamento. Era consequência, não
  // categoria, e o autor pegou: o canal sobe o LIMITE de espaços de item, então
  // ele é orçamento, irmão das vagas. `pontosAptidao` veio junto pelo mesmo
  // motivo, ele é orçamento de nível de aptidão.
  ["Orçamentos", [
    "vagasPericia", "vagasHabilidade", "vagasEscolha", "vagasFeitico", "vagasMarcial", "vagasEstilo", "vagasTecnicaMaxima", "vagasTalento", "vagasTalentoGrupo", "vagasAptidao",
    "vagasCaracteristicaAmaldicoada",
    "reduzNivelAptidao", "ignoraRequisitoTrilha",
    "vagasVariacao", "vagasMelhoria", "vagasLendaria",
    "pontosAptidao", "pontosAtributo", "focos", "espacosCarga",
  ]],
  ["Empolgação", ["empolgacaoMaxima", "empolgacaoInicial"]],
  // ⚠ Grupo próprio desde 2026-08-26. Os seis mexem em coisas que só existem
  // com uma Expansão ou uma Técnica de Barreira no ar, e espalhá-los por
  // Defesa e Orçamentos esconderia que eles são um assunto só.
  ["Barreira e Domínio", [
    "pvParede", "rdParede", "maxParedes", "areaDominio", "efeitosDominio", "conflitoDominio",
    "areaDominioSimples", "custoErguerDominio", "custoSustentarDominio", "custoSustentarEstilo",
  ]],
  // No fim, para não mudar o índice dos grupos de antes (2026-10-15).
  ["Feitiços", ["nivelFeitico", "rodadasFeitico"]],
  ["Recebido de Aliados", ["bonusAliadoPericia", "bonusAliadoDano", "bonusAliadoDefesa"]],
  ["Feitiços por Pontos", ["distribuicaoFeitico", "custoPEFeiticoEcl", "danoFixoFeiticoEcl", "dadosFeiticoEcl", "danoPorDadoFeiticoEcl", "penetracaoFeiticoEcl", "cdFeiticoEcl",
    "explosaoFeiticoEcl", "explosaoFixoFeiticoEcl"]],
];

export const EFEITO_CANAL_GRUPOS = (() => {
  const usados = new Set();
  const grupos = GRUPOS_DE_CANAL.map(([label, ids]) => {
    const itens = [];
    for (const id of ids) {
      const c = CANAL_BY_ID[id];
      if (!c || usados.has(id)) continue;   // id inexistente ou repetido: ignora
      usados.add(id);
      itens.push(c);
    }
    return { label, itens };
  }).filter((g) => g.itens.length);
  const sobrando = EFEITO_CANAIS.filter((c) => !usados.has(c.id));
  if (sobrando.length) grupos.push({ label: "Outros", itens: sobrando });
  return grupos;
})();

/** Canais que ficaram fora dos grupos nomeados. Vazio = catálogo em ordem. */
export const canaisSemGrupo = () =>
  (EFEITO_CANAL_GRUPOS.find((g) => g.label === "Outros")?.itens ?? []).map((c) => c.id);

/* O MOTOR DO EFEITO ESPECIAL DE UMA EXPANSÃO (DA-20, 2026-10-08): só canal
   conhecido, e fora de três famílias.
     • Orçamentos: vaga não se ganha por ter uma Expansão no ar;
     • Barreira e Domínio: a Expansão não reescreve a si mesma;
     • nível e limite de Aptidão: o DOM é quem decide os números da Expansão, e
       ela não pode subir o próprio DOM. */
const CANAIS_FORA_DA_EXPANSAO = new Set([
  ...GRUPOS_DE_CANAL.filter(([label]) => label === "Orçamentos" || label === "Barreira e Domínio").flatMap(([, ids]) => ids),
  "nivelAptidao", "limiteAptidao",
]);
export const canalPermitidoEmExpansao = (id) => !!CANAL_BY_ID[id] && !CANAIS_FORA_DA_EXPANSAO.has(id);

/* ============================================================ */
/* CONTEXTO DE VARIÁVEIS                                         */
/* ============================================================ */

/**
 * Namespace da criatura para o DSL. Recebe os valores BASE já calculados pelo
 * deriveAfty e devolve o objeto plano que `evalNumber` consome.
 *
 * ⚠ Além das variáveis de `docs/automacao-dsl.md` (que espelha só o fm-dsl da
 * 2.5.2), o Afty adiciona aqui: `patamar_*`, `tipo_*`, `grau`, `maestria`,
 * `mod_int_ou_sab` e o nível por especialização (real e de escalonamento). Toda
 * variável nova do sistema entra NESTE arquivo, nunca na 2.5.2.
 *
 * ⚠ O QUE NÃO ESTÁ AQUI: os stats derivados (`hp_max`, `defesa`, `cd`,
 * `atencao`, `rd_geral`, `deslocamento`) e os recursos de combate. Motivo: os
 * efeitos são aplicados ANTES de os stats serem calculados, senão um efeito de
 * atributo não conseguiria propagar para HP e Defesa. Ler stat aqui exigiria
 * uma SEGUNDA passada (calcular tudo, montar contexto, aplicar, recalcular), e
 * nenhuma habilidade do catálogo precisou disso ainda. Quando precisar, é essa
 * a extensão a fazer, e `VARS_ADIADAS` + `validarMapaEfeitos` avisam antes de
 * a expressão virar zero calado.
 */

/** Variáveis que o contexto da criatura ainda NÃO expõe (ver acima). */
export const VARS_ADIADAS = [
  "hp_max", "pe_max", "defesa", "cd", "atencao", "rd_geral", "rd_irredutivel",
  "deslocamento", "iniciativa", "acerto", "guarda_max", "guarda_atual",
  "hp_atual", "pe_atual", "hp_temp", "hp_pct", "pe_pct",
];

/** Variáveis de LINHA, disponíveis somente depois que o Feitiço fecha. */
export const VAR_DADOS_DANO_FINAL = "dados_dano_final";
export const VAR_NIVEL_FEITICO = "nivel_feitico";
const RE_VARIAVEL_LINHA_DANO = /\b(?:dados_dano_final|nivel_feitico)\b/i;

// O nome histórico permanece porque o editor dos Passivos já o importa. Hoje
// ele identifica qualquer variável tardia da linha de dano, não só os dados.
export const efeitoUsaDadosDanoFinal = (efeito) =>
  RE_VARIAVEL_LINHA_DANO.test(String(efeito?.expr ?? ""))
  || RE_VARIAVEL_LINHA_DANO.test(String(efeito?.quando ?? ""));

/**
 * MARCAS da ficha: quantas entradas a criatura tem de cada marca. É o que
 * `contar("adaptacao")` lê (ver `afty-dsl.js`).
 *
 * Nasceu em 2026-08-20, na fase 0 dos Addons (`docs/afty-addons.md`, 8.1). O
 * caso que a pediu: *"uma delas fornece 2 de RD Geral, e +1 de RD Geral a cada
 * outro poder do mesmo arquétipo que eu possuir na ficha"*. O DSL já tinha a
 * booleana `tem_*` por habilidade, e faltava a irmã dela, que CONTA em vez de
 * perguntar.
 *
 * Cada entrada rende:
 *   • as marcas ESCRITAS nela (`tags`), que é por onde o Addon marca as dele.
 *   • as marcas AUTOMÁTICAS, que hoje são a família (`habilidade`, `talento`,
 *     `aptidao`) e a especialização dona.
 *
 * ⚠ AS AUTOMÁTICAS SÃO DECISÃO MINHA, não do autor (2026-08-20). Sem elas a
 * função nasceria morta, porque nenhuma entrada do catálogo raw tem `tags` e só
 * o Addon (fase 1) traria a primeira. Com elas, `contar("lutador")` já responde
 * hoje. Marca escrita com o mesmo nome de uma automática apenas SOMA, e é
 * inofensivo, porque as duas querem dizer "conte estas coisas". Se o autor não
 * quiser, apagar o bloco das automáticas é uma linha.
 */
export function marcasDeEntradas(entradas = []) {
  const out = {};
  const add = (m) => {
    const k = normalizarMarca(m);
    if (k) out[k] = (out[k] ?? 0) + 1;
  };
  for (const e of entradas) {
    if (!e) continue;
    for (const t of Array.isArray(e.tags) ? e.tags : []) add(t);
    if (e.familia) add(e.familia);
    if (e.especializacaoId) add(e.especializacaoId);
  }
  return out;
}

/* A régua da Maestria até o 26, a do `maestria` do afty-derive.js (que este módulo não pode importar,
   porque o derive o importa). Só o `bt_conjurador` lê, e ele para no 26. */
const btDoNivel = (n) => (n >= 26 ? 8 : n >= 21 ? 7 : n >= 17 ? 6 : n >= 13 ? 5 : n >= 9 ? 4 : n >= 5 ? 3 : 2);

export function buildCriaturaDslContext(base = {}) {
  const at = base.attrEff || {};
  const md = base.mods || {};
  const apt = base.aptidao || {};
  const nivelEspec = base.nivelEspec || {};          // { [espId]: { real, escalonamento } }

  const ctx = {
    /* As duas CONSTANTES da linguagem, e elas existem por um engano real do
       autor (2026-08-31): *"O Motor de Automação enquanto: 'sempre' não funciona,
       só funciona se estiver vazio."* Ele escreveu a palavra que a própria UI usa
       para descrever a condição vazia, e a expressão caiu no fallback 0, que é
       exatamente o valor que DESLIGA o efeito. Escrever a condição óbvia era a
       única forma de apagá-la.

       Elas não são valor de ficha nenhum, são vocabulário: `sempre` liga e
       `nunca` desliga, e as duas aparecem no seletor { } como qualquer variável,
       porque o vocabulário classifica o contexto real. */
    sempre: 1,
    nunca: 0,
    // Núcleo
    nd: base.nd ?? 1,
    bt: base.bt ?? 0,
    maestria: base.bt ?? 0,                          // alias, o texto do livro usa os dois nomes
    /* A parcela de NÍVEL da Jogada de Ataque, que muda de régua com o sistema
       (divergência `escalaDosTestes`): INT(Nível ÷ 1,5) na criatura e metade do
       Nível no jogador. Nasceu em 2026-09-23 para o Espírito Incansável, cujo "o
       seu bônus de ataque" era montado com a régua da criatura também no jogador.
       O padrão é a da criatura, que é o que o contexto sempre supôs. */
    escala_ataque: base.escalaAtaque ?? Math.floor((base.nd ?? 1) / 1.5),
    /* O maior Nível de Feitiço que a ficha acessa (`nivelMaxFeitico`, 0 a 5).
       Nasceu em 2026-10-08 para o Manual de Técnica ("Caso você já possua
       acesso a Feitiços de Nível 5, o tempo de recarga da sua Técnica Máxima é
       reduzido em 1 rodada"). Vem do derive, porque este módulo não lê Feitiço. */
    nivel_feitico_max: base.nivelFeiticoMax ?? 0,
    // Qual repetição está sendo avaliada, para as entradas repetíveis cujo
    // valor muda por pega ("aumenta em 20. Você pode pegar mais duas vezes,
    // aumentando em 15 ao invés de 20"). O `aplicarEfeitos` sobrescreve com o
    // `vez` do efeito; 1 é o default de quem não repete.
    vez: 1,
    grau: base.grauRank ?? 1,                        // Quarto 1 ... Semi-Grau Especial 5, e para aí
    alma_atual: base.almaAtual ?? 100,
    /* Quantas invocações do dono estão em campo agora (2026-09-30). Só a mesa
       sabe, e no criador vale 0. Quem lê é o Controle Sintonizado ("para cada
       invocação que possua em campo, você recebe +1 em acerto e dano"). */
    invocacoes_em_campo: base.invocacoesEmCampo ?? 0,
    // Contadores de Origem (afty-contadores-origem.js): sempre presentes,
    // nunca gated por combate.ativo — mesmo espírito do alma_atual acima.
    ...(base.origemContadoresVars || {}),
    // RD base do escudo equipado, SEM a parcela da Ferramenta Amaldiçoada. É o
    // "aumento base em RD do seu escudo" do Especialista em Escudo. Único valor
    // de equipamento no contexto, e entra porque o equipamento é resolvido antes
    // dos efeitos (ao contrário dos stats, que vêm depois: ver VARS_ADIADAS).
    rd_escudo: base.rdEscudoBase ?? 0,
    // Um escudo equipado, de qualquer RD (2026-10-11, Treino de Escudo do pacote
    // Stark: "enquanto estiver empunhando um escudo"). 1 ou 0.
    escudo_equipado: base.escudoEquipado ? 1 : 0,
    /* O revestimento do uniforme vestido, em degraus (P7, 2026-11-28): 0 nenhum (ou uniforme comum, ou outro), 1 leve, 2 médio
       e 3 robusto. "Médio ou robusto" é `uniforme_revestimento >= 2`. Quem lê o equipamento é o derive. */
    uniforme_revestimento: base.uniformeRevestimento ?? 0,
    // Uma fonte vem de qualquer Especialização treinada em escudo, e cada
    // Talento de escudo escolhido soma outra. O Mestre Defensivo lê a segunda.
    fontes_treino_escudo: base.fontesTreinoEscudo ?? 0,
    /* O QUE A CRIATURA ESTÁ MANEJANDO AGORA, em duas booleanas.
       Nasceram em 2026-09-01 para a frase *"Enquanto estiver desarmado ou
       empunhando uma arma marcial"*, que abre a Complementação Marcial e a Defesa
       Marcial do Lutador e valia SEMPRE até aqui.

       ⚠ NÃO DAVA PARA RESOLVER POR ESCOPO DE ARMA, que é como o recorte de
       "marcial" foi resolvido nas linhas de dano no mesmo dia. Lá o efeito cai
       numa LINHA, e a linha sabe qual arma é. Estes dois mordem a **Defesa** e as
       **Manobras**, que são números da criatura: não existe "a arma desta
       Defesa", então a pergunta tem de virar CONDIÇÃO, e condição mora no
       vocabulário.

       ⚠ ITEM DE PUGILATO CONTA COMO DESARMADO. Faixas e Manoplas não viram linha
       de arma, elas SÃO o Ataque Básico (ver `armasParaDano` no deriveAfty), e
       quem luta com elas está desarmado para toda regra do livro.

       ⚠ E `arma_marcial` INCLUI A ARMA DEDICADA, porque a Dedicação em Arma diz
       "passam a ser contadas como marciais". Ela vem da ficha e não do canal
       `propMarcial`, que só existe depois da passada de efeitos, e este contexto
       é montado antes dela. */
    desarmado: base.desarmado ? 1 : 0,
    arma_marcial: base.armaMarcial ? 1 : 0,
    /* Um item de Pugilato pode contar como desarmado. A variável geral inclui
       Faixas; a específica exclui Faixas para a condição do Adepto de Briga. */
    arma_pugilato: base.armaPugilato ? 1 : 0,
    outro_pugilato: base.outroPugilato ? 1 : 0,
    /* ⚠ Só os GÊMEOS. A morte do irmão é o segundo estágio da Restrição
       Celestial e inverte quase tudo dela, então ela precisa ser LEGÍVEL numa
       expressão: quase todo efeito da origem é escrito como
       `pre_morte * (1 - irmao_morto) + pos_morte * irmao_morto`. Vale 0 para
       todo mundo que não é Gêmeo. */
    irmao_morto: base.irmaoMorto ? 1 : 0,
    /* Só os Gêmeos. O bônus de Iniciativa do OUTRO gêmeo, digitado pelo jogador:
       a Dupla Empenhada soma os dois e o irmão é outra ficha. */
    iniciativa_irmao: Math.trunc(Number(base.iniciativaIrmao) || 0),

    /* Qual dos seis atributos é o da TÉCNICA desta criatura, como seis bandeiras
       0/1. `mod_tecnica` já entrega o modificador, mas ele não serve para uma
       regra que precisa MEXER no atributo escolhido: um canal `atributo` tem de
       nomear um `alvo` fixo, então a única forma de escrever "o atributo da
       Técnica" é emitir os seis efeitos e deixar cinco valerem zero.
       Ver a Restrição Celestial dos Gêmeos Feiticeiros. */
    ...Object.fromEntries(
      ["forca", "destreza", "constituicao", "inteligencia", "sabedoria", "presenca"]
        .map((k) => [`tecnica_${k}`, base.tecnicaAttr === k ? 1 : 0]),
    ),

    // Atributos (valor e modificador)
    forca: at.forca ?? 10, destreza: at.destreza ?? 10, constituicao: at.constituicao ?? 10,
    inteligencia: at.inteligencia ?? 10, sabedoria: at.sabedoria ?? 10, presenca: at.presenca ?? 10,
    mod_forca: md.forca ?? 0, mod_destreza: md.destreza ?? 0, mod_constituicao: md.constituicao ?? 0,
    mod_inteligencia: md.inteligencia ?? 0, mod_sabedoria: md.sabedoria ?? 0, mod_presenca: md.presenca ?? 0,
    mod_tecnica: base.modTecnica ?? 0,
    /* O BT DE CONJURADOR (Conjurador do Eclesiastes, 2026-11-29): o Bônus de Treinamento do nível de
       Conjurador, de 2 no nível 1 a 8 no 26, e o do nível 1 sem níveis. O nível é o de escalonamento,
       o mesmo do `esc_conjurador`, na Criatura e no Personagem (autor, "Escalonamento nos dois"). Sem
       `nivelEspec` (o contexto do montante) vale o do nível 1. */
    bt_conjurador: btDoNivel(Math.min(26, Math.max(1, nivelEspec.conjurador?.escalonamento ?? nivelEspec.conjurador?.real ?? 0))),

    // "Modificador de Int OU Sab": o autor decidiu (2026-07-27) que é sempre o
    // MAIOR dos dois, não uma escolha gravada na ficha. Fecha o item C3.
    mod_int_ou_sab: Math.max(md.inteligencia ?? 0, md.sabedoria ?? 0),
    mod_pre_ou_sab: Math.max(md.presenca ?? 0, md.sabedoria ?? 0),
    /* O atributo do SUPORTE (2026-11-14). As habilidades da classe leem estas
       duas e não o `mod_pre_ou_sab`, que o Talento Adepto de Medicina e a
       Aptidão também leem e que seguem como o livro escreveu. Sem origem que
       troque o atributo (`atributoSuporte`), valem Presença ou Sabedoria e só
       Presença, que é o que cada habilidade dizia. Com ela, a Inteligência
       substitui os dois. */
    mod_suporte: base.atributoSuporte ? (md[base.atributoSuporte] ?? 0) : Math.max(md.presenca ?? 0, md.sabedoria ?? 0),
    mod_suporte_presenca: base.atributoSuporte ? (md[base.atributoSuporte] ?? 0) : (md.presenca ?? 0),

    // Níveis de aptidão por trilha (efetivo = alocado + concedido)
    dom: apt.dom ?? 0, au: apt.au ?? 0, cl: apt.cl ?? 0, bar: apt.bar ?? 0, er: apt.er ?? 0,

    // Simulação de combate: `em_combate`, `empolgacao`, `brutalidade`... É o que
    // as habilidades com `quando` leem para ligar e desligar. Ver afty-combate.js.
    ...combateDslVars(base.combate),

    /* Mapa de marcas, para o `contar()`. A chave começa com `#`, que o
       tokenizer nunca aceita num identificador, então nenhuma expressão
       consegue lê-la como variável e o `vocabularioDsl` a descarta pelo mesmo
       sinal. Ver `marcasDeEntradas` logo acima. */
    [CHAVE_MARCAS]: base.marcas || {},
  };

  /* ⚠ TODA variável de família tem de estar SEMPRE declarada, mesmo que zero.
     O `evalNumber` da 2.5.2 não trata identificador desconhecido: a expressão
     INTEIRA cai no fallback, calada. Então `2 + (esc_combatente >= 8)` numa
     criatura sem Combatente não daria 2, daria 0. `base.vocabulario` traz as
     listas completas dos catálogos (o deriveAfty é quem as tem) e elas entram
     antes dos valores de verdade, que sobrescrevem por cima. */
  /* ⚠ O NOME DA VARIÁVEL PASSA PELO `normalizarVariavel` desde 2026-09-07, e
     isso vale para os DOIS lados (a declaração aqui e o valor lá embaixo).
     Motivo: id de Addon nasce com o namespace do pacote, e o tokenizer do DSL
     para no `-` e no `:`. Sem isto, `esc_meu-pacote:esp_x` era uma chave que
     NENHUMA expressão conseguia escrever, e a Especialização de Addon (família
     ligada desde 2026-08-20) não tinha como escalar com o próprio nível.

     Nos ids do raw a função é a IDENTIDADE, porque todos eles já são
     `[a-z0-9_]`: nada muda para quem não tem addon, e o assert mede isso. */
  const voc = base.vocabulario || {};
  for (const id of voc.pericias || []) ctx[`prof_${id}`] = 0;
  for (const id of voc.resistencias || []) ctx[`prof_tr_${id}`] = 0;
  for (const id of voc.habilidades || []) ctx[`tem_${normalizarVariavel(id)}`] = 0;
  for (const id of voc.especializacoes || []) {
    ctx[`nivel_${normalizarVariavel(id)}`] = 0;
    ctx[`esc_${normalizarVariavel(id)}`] = 0;
  }

  // Proficiência ESCOLHIDA NA FICHA por perícia: `prof_furtividade` = 0, 1
  // (Treinado) ou 2 (Mestre). Existe para o "Caso já seja" do Treino de
  // Perícia ("você se torna treinado nela. Caso já seja, adicione +1"). É a
  // escolha do jogador, e NÃO inclui o que o próprio efeito concede, senão a
  // condição enxergaria a si mesma e sempre daria o bônus.
  const profFicha = base.periciasProf || {};
  for (const [id, p] of Object.entries(profFicha)) {
    ctx[`prof_${id}`] = p === "mestre" ? 2 : p === "treinado" ? 1 : 0;
  }
  // O mesmo para Teste de Resistência, com prefixo próprio para não colidir com
  // uma perícia homônima. Existe para a Força Imparável (Restringido 8°), que
  // concede "treinado em um TR e mestre em outro NO QUAL JÁ SEJA TREINADO": a
  // opção olha o que a ficha marcou e decide entre conceder 1 ou 2.
  for (const [id, p] of Object.entries(base.resistenciasProf || {})) {
    ctx[`prof_tr_${id}`] = p === "mestre" ? 2 : p === "treinado" ? 1 : 0;
  }
  /* ⚠ NO JOGADOR O TR TAMBÉM VEM DA CLASSE (autor, 2026-10-03), e isso não é
     marcação: o pacote da Classe inicial dá a faixa sem a pessoa marcar nada.
     Sem esta soma, um Restringido 8 que escolhia a Força Imparável na Fortitude
     (treinada pela Classe) ficava Treinado, e o livro dá Mestre. O mesmo valia
     para a Resiliência Melhorada.

     Vale a MAIOR entre a marcação e a faixa da Classe, a mesma regra do TR
     resolvido. Não fecha laço com o "Caso já seja": a faixa da Classe não sai
     de efeito nenhum, então a condição continua sem enxergar a si mesma. Na
     criatura o campo nem chega (não há pacote de Classe), e nada muda lá. */
  for (const [id, faixa] of Object.entries(base.faixasTrDaClasse || {})) {
    const daClasse = Math.min(2, Math.max(0, Math.trunc(Number(faixa) || 0)));
    ctx[`prof_tr_${id}`] = Math.max(ctx[`prof_tr_${id}`] ?? 0, daClasse);
  }

  // Escolha de uma APTIDÃO, como booleana: `opt_<aptidao>_<valor>`. Hoje só a
  // Superioridade Física tem ("atletismo OU acrobacia"), e a alternativa seria
  // uma escolha aninhada inteira só para ela. Declarados a zero pelo
  // vocabulário, pelo mesmo motivo dos `tem_*`: expressão que cita variável
  // inexistente cai no fallback calada.
  for (const nome of voc.opcoesAptidao || []) ctx[nome] = 0;
  /* Variáveis que precisam EXISTIR mesmo sem valor, sem apagar a que a bancada
     já acendeu (2026-10-11): as `estilo_tecnica_<id>` das Técnicas da Expansão,
     que um Voto cita mesmo com a Técnica desmarcada (o Instinto Corrompido do
     pacote Stark). Sem isto a condição inteira caía no fallback, calada. */
  for (const nome of voc.zeros || []) if (!(nome in ctx)) ctx[nome] = 0;
  /* A OPÇÃO ESCOLHIDA NUMA ESCOLHA DE ORIGEM, como booleana: `opcao_<id>`
     (2026-10-12). Toda opção que a origem oferece nasce em zero, pela mesma razão
     dos `tem_*`, e a escolhida vale 1. É o que deixa um efeito da origem ser
     DESLIGADO por outra escolha: a Fraqueza que a Patente Experiente do Vampiro
     ignora. */
  for (const id of base.opcoesOrigem?.todas || []) ctx[`opcao_${normalizarVariavel(id)}`] = 0;
  for (const id of base.opcoesOrigem?.escolhidas || []) ctx[`opcao_${normalizarVariavel(id)}`] = 1;
  /* O Feitiço VINCULADO a um pacote está ligado agora? `<pacote>_<id>_ligado`,
     1 com o Feitiço no ar em combate (2026-10-15, o Frenesi Sanguinário do
     Golem de Sangue). Todo vínculo declarado nasce em zero. */
  for (const [nome, valor] of Object.entries(base.vinculosLigados || {})) ctx[nome] = valor ? 1 : 0;
  for (const [aptId, valor] of Object.entries(base.aptidaoOpcoes || {})) {
    /* Normalizado dos dois lados (achado M01-VAR-01, 2026-10-07): a Aptidão de
       Addon tem `:` no id, e `opt_mesa:foco_eco` não é nome que a DSL leia. O
       id do livro já é snake_case e sai igual. */
    if (valor) ctx[`opt_${normalizarVariavel(aptId)}_${normalizarVariavel(valor)}`] = 1;
  }

  // "Esta habilidade está escolhida?", como booleana: `tem_cmb_armas_perfeitas`.
  // Existe para o caso de DUAS habilidades dividirem a mesma escolha aninhada:
  // Armas Escolhidas (4°) e Armas Perfeitas (10°) miram o mesmo grupo de arma,
  // então os dois efeitos moram na opção e o da segunda se protege com isto.
  // ⚠ É a habilidade ESCOLHIDA, não a acessível: quem não pegou não recebe.
  for (const id of base.habilidadesEscolhidas || []) ctx[`tem_${normalizarVariavel(id)}`] = 1;

  // Patamar e Tipo como booleanos nomeados: `patamar_calamidade`, `tipo_conjurador`.
  for (const p of ["comum", "desafio", "calamidade", "beyond"]) ctx[`patamar_${p}`] = base.patamar === p ? 1 : 0;
  for (const t of ["combatente", "misto", "conjurador", "restringido"]) ctx[`tipo_${t}`] = base.tipo === t ? 1 : 0;

  // Nível por especialização. `nivel_lutador` é o REAL (o que trava
  // pré-requisito) e `esc_lutador` é o de ESCALONAMENTO (real + metade da
  // outra classe), que é o que os efeitos que escalam devem usar.
  Object.assign(ctx, varsDeEspecializacao(nivelEspec));

  return ctx;
}

/**
 * As variáveis `nivel_<esp>` e `esc_<esp>` de um mapa `{ [espId]: { real,
 * escalonamento } }`. Exportada (2026-10-04) porque o Novo Estilo das Sombras
 * avalia o canal `vagasEstilo` antes de o contexto principal existir, e o
 * Especialista em Estilo o escreve com `esc_conjurador`. Um dono só para a
 * regra de nome, em vez de uma cópia do laço.
 */
export function varsDeEspecializacao(nivelEspec = {}) {
  const out = {};
  for (const [espId, n] of Object.entries(nivelEspec || {})) {
    out[`nivel_${normalizarVariavel(espId)}`] = n?.real ?? 0;
    out[`esc_${normalizarVariavel(espId)}`] = n?.escalonamento ?? n?.real ?? 0;
  }
  return out;
}

/* ============================================================ */
/* CATÁLOGOS DE EFEITO (conteúdo)                                */
/* ============================================================ */
/* O conteúdo mora em ./afty-efeitos-conteudo.js e é REEXPORTADO daqui: o
   vocabulário de canal e o validador continuam com um dono só, e o arquivo do
   motor continua sendo motor. Quem consome importa daqui, como sempre. */

export {
  HABILIDADE_EFEITOS, ESCOLHA_EFEITOS, TALENTO_EFEITOS,
  MELHORIA_EFEITOS, MELHORIA_EFEITOS_JOGADOR, MELHORIA_EFEITOS_ALVO, LENDARIA_EFEITOS, LENDARIA_EFEITOS_ALVO,
  APICE_EFEITOS, GERAL_EFEITOS, APTIDAO_EFEITOS,
  ORIGEM_EFEITOS, CLA_EFEITOS, ANATOMIA_EFEITOS,
} from "./afty-efeitos-conteudo";

/**
 * Os campos "+ OUTROS" que a ficha tem para o Mestre somar à mão. Entram pelo
 * Motor como qualquer outra fonte, para o detalhamento da UI não ter buraco.
 */
export function efeitosManuaisDaFicha(creature) {
  const campos = [
    ["periciasBonus", "vagasPericia"],
    ["focosBonus", "focos"],
  ];
  const out = [];
  for (const [campo, canal] of campos) {
    const v = Math.trunc(Number(creature?.[campo]) || 0);
    if (v) out.push({ canal, expr: String(v), origem: campo, nome: "Outros" });
  }
  return out;
}

/**
 * Efeitos dos FUNCIONAMENTOS BÁSICOS, escritos pelo jogador na ficha: o da
 * própria técnica (`core.tecnicaEfeitos`) e os adicionais
 * (`core.funcionamentosAdicionais`), que o `funcionamentosDaFicha` entrega numa
 * lista só.
 *
 * É uma das fontes em que o efeito é ESCRITO e não escolhido de um catálogo. A
 * outra é o Passivo / Característica criado pelo jogador. O jogador tem o DSL
 * inteiro à disposição, os canais, alvo, `quando` e `duracao`.
 *
 * Sai daqui como qualquer outra fonte (`{ canal, expr, origem, nome }`), então os
 * filtros de estágio do deriveAfty roteiam pelo canal sozinhos: um efeito de
 * `atributo` cai no estágio 1, um de `nivelAptidao` no pré-contexto, o resto no 2.
 *
 * ⚠ TODA linha do jogador (principal, adicionais e addon) leva
 * `exclusivo: "funcionamentoBasico"` desde 2026-08-12, sem interruptor por
 * linha. É a regra do autor, e ela é dupla: dois Funcionamentos Básicos não
 * somam entre si (o pool é plano, então eles disputam dentro da própria
 * família) e nenhum deles soma com Feitiço, Shikigami, Técnica Marcial ou
 * Estilo da Sombra. Habilidade, talento, origem e treino seguem somando por
 * cima do vencedor, como sempre.
 *
 * Os recursos nativos de Buffs são coletados separadamente e somam
 * sem entrar no pool exclusivo dos Funcionamentos Básicos.
 *
 * ⚠ O `origem` do principal continua sendo `"tecnica"`, e não o id novo: ele já
 * aparece assim no hover de fontes das fichas existentes, e renomear trocaria o
 * rótulo de todo mundo para ganhar simetria com uma lista que o jogador nem vê.
 *
 * Entrada inválida é DESCARTADA em silêncio de propósito: a validação e a
 * mensagem de erro são da UI, que mostra a expressão quebrada em vermelho na
 * hora de escrever. O motor não é o lugar de reclamar de digitação.
 */
function efeitosDeLinhas(linhas, tipo, nomePrincipal = "Técnica") {
  const out = [];
  for (const linha of linhas) {
    for (const e of linha.efeitos) {
      // A linha mirada na INVOCAÇÃO sai daqui: ela é colhida por
      // `efeitosInvocacaoEscritos` (afty-invocacoes.js) e vale no espaço de
      // canais do shikigami. Sem este descarte, um `pv` de invocação
      // engordaria o PV do personagem calado. Ver o aviso naquele arquivo.
      if (e?.escopo === "invocacao") continue;
      const canal = CANAL_LEGADO[e?.canal] ?? e?.canal;
      if (!canal || !CANAL_BY_ID[canal]) continue;
      const expr = String(e.expr ?? "").trim();
      if (!expr) continue;
      const buff = tipo === "buff";
      const ef = {
        canal,
        expr,
        origem: buff ? "buff:" + linha.id : linha.principal ? "tecnica" : "funcionamento:" + linha.id,
        nome: linha.principal ? nomePrincipal : linha.nome,
      };
      /* ⚠ `acumula` SÓ EXISTE NO FUNCIONAMENTO DE ADDON (2026-10-12): regra de
         mesa sempre ativa (Morador da Cidade, Ascendendo Além dos Céus) não é
         Funcionamento Básico de Técnica, e dois desses pacotes se riscavam no
         pool exclusivo em vez de somar. O jogador não escreve o campo. */
      if (!buff && !linha.acumula) ef.exclusivo = "funcionamentoBasico";
      const alvo = normalizarAlvoEfeito(e.alvo);
      if (alvo) ef.alvo = alvo;
      if (e.quando) ef.quando = String(e.quando).trim();
      if (e.duracao === "temporaria") ef.duracao = "temporaria";
      if (e.semCredito) ef.semCredito = true;
      // Ver `casaEscopoDaLinha`: o dado só entra na linha que responde ao escopo.
      if (e.escopoLinha) ef.escopoLinha = String(e.escopoLinha).trim();
      out.push(ef);
    }
  }
  return out;
}

/**
 * `nomePrincipal` é o rótulo do Funcionamento principal no hover de fontes. O
 * Fundamento Marcial do Restringido usa o mesmo Funcionamento e o mesmo
 * armazenamento (autor, 2026-10-26), então só o NOME muda: o derive manda
 * "Fundamento Marcial" na ficha sem energia.
 */
export function efeitosDaTecnica(creature, { nomePrincipal = "Técnica" } = {}) {
  const guia = resolverFundamentoGuia(creature?.core?.fundamentoGuia, nivelDaFicha(creature));
  const linhas = funcionamentosDaFicha(creature).map((linha) => linha.principal
    ? { ...linha, efeitos: [...linha.efeitos, ...guia.efeitos] } : linha);
  return efeitosDeLinhas(linhas, "funcionamento", nomePrincipal);
}

export function efeitosDosBuffsNativos() {
  return efeitosDeLinhas(RECURSOS_BUFF_NATIVOS, "buff");
}

/**
 * Efeitos dos Feitiços Passivos / Características escritos pelo jogador.
 *
 * Eles usam o mesmo formato livre do Funcionamento Básico, mas pertencem à
 * família exclusiva dos Feitiços Passivos. Assim, participam do pool que não
 * acumula com Habilidade Única, Shikigami e Feitiço Auxiliar, conforme a regra
 * já modelada pelo Motor.
 */
/* Os canais que a Passiva da Técnica Marcial NÃO escreve (p. 249: "não é possível
   criar uma passiva que envolva Aumento de Atributo"). O Motor livre aceita
   qualquer canal, então o veto mora aqui, e o editor esconde os dois. */
export const CANAIS_VETADOS_NA_PASSIVA_MARCIAL = Object.freeze(["atributo", "limiteAtributo"]);

export function efeitosDosPassivos(creature) {
  const feiticos = Array.isArray(creature?.feiticos) ? creature.feiticos : [];
  const out = [];
  for (const feitico of feiticos) {
    if (feitico?.tipo !== "passivo") continue;
    const lista = Array.isArray(feitico.efeitosPassivo) ? feitico.efeitosPassivo : [];
    /* ⚠ A TÉCNICA MARCIAL TEM ORIGEM E FAMÍLIA PRÓPRIAS (2026-10-27). O prefixo
       `feitico:` é o que a Técnica Inata bloqueada e a Exaustão de Técnica
       suprimem, e a Técnica Marcial não depende de técnica amaldiçoada, então ela
       sai como `tecnicaMarcial:<id>` e fica fora dos dois. */
    const marcial = feitico.marcial === true;
    for (const e of lista) {
      // Mirada na invocação: ver o descarte gêmeo em `efeitosDeLinhas`.
      if (e?.escopo === "invocacao") continue;
      const canal = CANAL_LEGADO[e?.canal] ?? e?.canal;
      if (!canal || !CANAL_BY_ID[canal]) continue;
      if (marcial && CANAIS_VETADOS_NA_PASSIVA_MARCIAL.includes(canal)) continue;
      const expr = String(e.expr ?? "").trim();
      if (!expr) continue;
      const ef = {
        canal,
        expr,
        origem: marcial ? `tecnicaMarcial:${feitico.id}` : `feitico:${feitico.id}`,
        nome: String(feitico.nome ?? "").trim() || "Passivo",
        exclusivo: marcial ? "tecnicaMarcial" : "feiticoAuxiliarPassivo",
      };
      if (e.alvo) ef.alvo = e.alvo;
      if (e.quando) ef.quando = String(e.quando).trim();
      if (e.duracao === "temporaria") ef.duracao = "temporaria";
      /* ⚠ SÓ NO PASSIVO GERADO de um Feitiço recebido (`ficha-recebidos.js`, P7): a parcela do lado de quem recebe leva o
         próprio nome e a própria origem, e o `blocoExclusivo` a faz somar com a linha dele e disputar como um candidato só.
         Feitiço escrito na ficha nunca escolhe nome, origem nem bloco. */
      if (feitico.variacaoDe === "recebido-externo" && e.blocoExclusivo) {
        ef.blocoExclusivo = String(e.blocoExclusivo);
        if (e.nome) ef.nome = String(e.nome);
        if (e.origem) ef.origem = String(e.origem);
      }
      out.push(ef);
    }
  }
  return out;
}

/**
 * Os BUFFS DE MESA, escritos na Ficha Final durante o jogo ("o mestre deu +2 de
 * Defesa por 3 rodadas"). Mesmo shape do Funcionamento Básico, e de propósito:
 * o seletor de canal, o validador de expressão e o painel de fontes já existem,
 * e um formato novo só daria trabalho.
 *
 * ⚠ `duracao: "temporaria"` é FORÇADA aqui, e não é escolha do jogador. Um buff
 * de mesa nunca conta para pré-requisito, que é exatamente a regra do autor
 * (2026-07-28): *"se o aumento de Força for temporário, não! Se for permanente,
 * sim!"*. Sem isso, um +4 de Força emprestado pelo aliado destravaria uma
 * Habilidade que pede Força 18.
 *
 * A lista chega em `creature.buffsSessao`, que a Ficha injeta na hora de
 * derivar. Ela NÃO existe no `createBlankAfty`: buff de mesa é runtime, e a
 * ficha guarda só escolhas.
 */
export function efeitosDaSessao(creature) {
  const lista = creature?.buffsSessao;
  if (!Array.isArray(lista)) return [];
  const out = [];
  for (const e of lista) {
    // Mirada na invocação: ver o descarte gêmeo em `efeitosDeLinhas`.
    if (e?.escopo === "invocacao") continue;
    const canal = CANAL_LEGADO[e?.canal] ?? e?.canal;
    if (!canal || !CANAL_BY_ID[canal]) continue;
    const expr = String(e.expr ?? "").trim();
    if (!expr) continue;
    const ef = {
      canal, expr, duracao: "temporaria",
      origem: "sessao",
      nome: String(e.nome ?? "").trim() || "Buff",
      ...(e.liturgia ? { exclusivo: "feiticoAuxiliarPassivo" } : {}),
    };
    if (e.alvo) ef.alvo = e.alvo;
    if (e.quando) ef.quando = String(e.quando).trim();
    if (typeof e.grupoNaoAcumula === "string" && e.grupoNaoAcumula.trim()) ef.grupoNaoAcumula = e.grupoNaoAcumula.trim();
    out.push(ef);
  }
  return out;
}

/* ============================================================ */
/* COLETA                                                        */
/* ============================================================ */

/**
 * Junta os efeitos das entradas escolhidas, carimbando origem e nome.
 * `mapa` = { [id]: [efeito, ...] }. `catalogo` serve só para o NOME que a UI
 * mostra como fonte, e aceita as duas formas: o mapa `{ [id]: { nome } }` ou o
 * getter do catálogo (`getHabilidade`, `getTalento`...), que é o que os
 * catálogos grandes exportam. `vezesPorId` multiplica os repetíveis.
 */
export function coletarEfeitos(ids, mapa, catalogo = {}, vezesPorId = null) {
  const entradaDe = typeof catalogo === "function"
    ? (id) => catalogo(id)
    : (id) => catalogo?.[id];
  const nomeDe = (id) => entradaDe(id)?.nome;
  const out = [];
  for (const id of Array.isArray(ids) ? ids : []) {
    /* ⚠ O efeito de uma entrada de ADDON vem DENTRO dela, e não do mapa.
       O raw separa catálogo de efeito (`HABILIDADE_EFEITOS` mora em
       afty-efeitos-conteudo.js) porque o texto do livro e a automação têm donos
       diferentes e mudam em ritmos diferentes. Num addon isso não existe: quem
       escreve a habilidade escreve o efeito dela, no mesmo JSON, e separar os
       dois só criaria uma segunda chave para a pessoa manter em sincronia.
       Por isso o mapa vem primeiro e a entrada é o fallback: nenhuma entrada do
       raw tem `efeitos` inline, então nada muda para elas. */
    const entrada = entradaDe(id);
    /* ⚠ E O REMENDO GANHA DOS DOIS (2026-08-22). Uma entrada REMENDADA por
       Addon que declara `efeitos` manda no mapa do raw, e não o contrário. Sem
       esta linha o remendo trocava o texto da regra e o número continuava o
       antigo, calado, porque a chave do mapa é o id e o id não muda: era
       exatamente o caso do Noção e Preparação, que sobe nos níveis 9, 14 e 19
       pelo Addon e continuaria subindo em 8, 12 e 16 no motor. */
    const efs = (entrada?.remendadoPor && entrada.efeitos)
      ? entrada.efeitos
      : (mapa?.[id] ?? entrada?.efeitos);
    if (!efs) continue;
    const vezes = vezesPorId ? Math.max(1, vezesPorId[id] ?? 1) : 1;
    for (let v = 1; v <= vezes; v++) {
      // ⚠ O `nome` do PRÓPRIO efeito vence o do catálogo. Ele é o rótulo que
      // aparece no hover de fontes, e uma origem com várias características
      // mandava a mesma palavra em todas as linhas: um Gêmeo Restringido via
      // "Gêmeos +1" e "Gêmeos −2" e não tinha como saber qual era qual
      // (autor, 2026-08-07). Quem não declara `nome` continua herdando o do
      // catálogo, que é o caso de quase todo efeito.
      for (const e of efs) out.push({ ...e, origem: id, nome: e.nome ?? (nomeDe(id) || id), vez: v });
    }
  }
  return out;
}

/**
 * Junta os efeitos de TUDO que a criatura escolheu, na ordem dos catálogos.
 * Recebe os resolves já prontos do deriveAfty (nada de ler a ficha crua aqui).
 *
 * Melhorias Superiores são repetíveis, então entram `vezes` vezes: uma Melhoria
 * de Vida pega duas vezes soma duas vezes.
 */
/**
 * Escolhas aninhadas cujas OPÇÕES são habilidades de verdade, e não opções
 * próprias. Roubo de Habilidade (Restringido 2°) tem por pool as 127 habilidades
 * de nível de Combatente e Lutador: o id da opção É o id da habilidade, então o
 * efeito dela sai do HABILIDADE_EFEITOS e não do ESCOLHA_EFEITOS.
 */
export const ESCOLHAS_DE_HABILIDADE = ["res_roubo_de_habilidade"];

export function coletarEfeitosCriatura({
  habilidades, talentos, altoNivel, catalogos, sistema = null,
  caracteristicasAmaldicoadas, caracteristicasAmaldicoadasAlvos,
} = {}) {
  /* As quatro Melhorias que o livro do jogador escreve diferente trocam as
     linhas do mesmo id. Ver `MELHORIA_EFEITOS_JOGADOR`. */
  const efeitosMelhoria = regraDo(sistema, "melhoriasSuperioresDoJogador") === "player"
    ? { ...MELHORIA_EFEITOS, ...MELHORIA_EFEITOS_JOGADOR }
    : MELHORIA_EFEITOS;
  const vezesMel = Object.fromEntries(
    (altoNivel?.melhorias?.escolhidas || []).map((m) => [m.id, m.vezes]),
  );
  const apiceId = altoNivel?.apiceId ? [altoNivel.apiceId] : [];
  /* O `roubadas` do resolvedor primeiro: ele já acha o Roubo de Habilidade da
     herdeira do Restringido, que mora sob o id clonado (2026-09-28). O mapa cru
     fica para quem chama com um `habilidades` parcial. */
  const roubadas = habilidades?.roubadas
    ?? ESCOLHAS_DE_HABILIDADE.flatMap((id) => habilidades?.escolhas?.mapa?.[id] || []);
  const inovar = (e) => inovarEfeitoDeHabilidade(e, habilidades?.inovacoesEstilo?.[e.origemPai ?? e.origem]);
  const ativa = (id) => !(id.startsWith("ecl_lut_") || ehHabilidadeCombatenteEcl(id)) || habilidades?.efetivas?.includes(id);
  const escolhas = Object.fromEntries(Object.entries(habilidades?.escolhas?.mapa ?? {}).filter(([id]) => ativa(id)));
  const efeitosDaHabilidade = (e) => {
    if (e.origem === habilidades?.almaLivre?.habilidadeId && e.origem?.startsWith("ecl_lut_")) {
      return inovar({ ...e, contextoDsl: { ...e.contextoDsl, ecl_lut_alma: 1, nivel_lutador: 0 } });
    }
    return inovar(e);
  };
  return [
    /* `habilidades.vezes` multiplica a Habilidade de Especialização pega mais de
       uma vez (o Elevar Aptidão do Conjurador é a primeira). Sem isso a 2ª pega
       aparecia na conta de vagas e não rendia efeito nenhum, que é o mesmo
       buraco que o Talento repetível teve até agosto. */
    ...coletarEfeitos(habilidades?.escolhidas?.filter(ativa), HABILIDADE_EFEITOS, catalogos?.habilidades, habilidades?.vezes).map(efeitosDaHabilidade),
    ...(habilidades?.efetivas?.includes(idCombatenteEcl("c008"))
      ? HABILIDADE_EFEITOS.cmb_golpe_especial.map((e) => ({
        ...e, origem: idCombatenteEcl("c008"), nome: e.nome ?? "Golpe Especial",
        ...(e.canal === "ignoraRD" ? { expr: "piso(nivel_combatente / 2)" } : {}),
      })) : []),
    ...coletarEfeitos(roubadas.filter((id) => ativa(id) && !habilidades?.escolhidas?.includes(id)), HABILIDADE_EFEITOS, catalogos?.habilidades)
      .map((e) => inovar({ ...e, contextoDsl: { ...e.contextoDsl, ...habilidades?.contextosPorHabilidade?.[e.origem] } })),
    ...coletarEfeitosDeEscolha(escolhas, catalogos?.opcoes, catalogos?.habilidades)
      .map((e) => inovar({ ...e, contextoDsl: { ...e.contextoDsl, ...habilidades?.contextosPorHabilidade?.[e.origem] } })),
    // `talentos.vezes` multiplica o Talento pego mais de uma vez (o Estudo
    // Amaldiçoado remendado por Addon é o primeiro). Sem isso a 2ª pega
    // aparecia na conta de vagas e não rendia efeito nenhum.
    ...coletarEfeitos(talentos?.escolhidas, TALENTO_EFEITOS, catalogos?.talentos, talentos?.vezes),
    // Talento também tem escolha aninhada (o atributo do Incremento, a trilha
    // da Aptidão Desenvolvida), e cai no mesmo ESCOLHA_EFEITOS.
    ...coletarEfeitosDeEscolha(talentos?.escolhas?.mapa, catalogos?.opcoes, catalogos?.talentos),
    /* Características Amaldiçoadas (Anatomia Amaldiçoada, addon Maldição - Era
       de Ouro): SEM mapa do raw, porque o catálogo inteiro é de Addon, e o
       efeito mora DENTRO da entrada.

       ⚠ NÃO PASSA MAIS PELO `coletarEfeitos` (2026-09-23). A entrada pode pedir
       uma escolha (o atributo do Desenvolvimento Físico, o tipo de dano da
       Carapaça Mutante) e o `alvo: "escolha:<id>"` do efeito precisa ser trocado
       pela resposta da ficha ANTES de o Motor ver a linha. Quem sabe fazer isso é
       o módulo da família, e o `coletarEfeitos` também preferiria o `efeitos`
       cru de uma entrada remendada, que ainda traz o `escolha:` sem resolver. */
    ...efeitosDasCaracteristicasAmaldicoadas(caracteristicasAmaldicoadas, caracteristicasAmaldicoadasAlvos),
    ...coletarEfeitos(Object.keys(vezesMel), efeitosMelhoria, catalogos?.altoNivel, vezesMel),
    ...coletarEfeitosComAlvo(
      Object.keys(vezesMel), altoNivel?.escolhas?.mapa, MELHORIA_EFEITOS_ALVO,
      catalogos?.altoNivel, vezesMel,
    ),
    ...coletarEfeitos(altoNivel?.lendarias?.escolhidas, LENDARIA_EFEITOS, catalogos?.altoNivel),
    // A Ápice tem coleta própria abaixo. Suas opções não emitem uma segunda cópia.
    ...coletarEfeitosDeEscolha(Object.fromEntries(
      Object.entries(altoNivel?.escolhas?.mapa || {}).filter(([id]) => id !== "len_atingir_apice"),
    ), {}, catalogos?.altoNivel),
    ...coletarEfeitosComAlvo(
      altoNivel?.lendarias?.escolhidas, altoNivel?.escolhas?.mapa, LENDARIA_EFEITOS_ALVO,
      catalogos?.altoNivel,
    ),
    ...coletarEfeitos(apiceId, APICE_EFEITOS, catalogos?.altoNivel),
  ].filter((e) => e.canal !== "imunidadeMovimentoForcado"
    || !habilidades?.inacessiveis?.includes(e.origemPai ?? e.origem))
    .map((e) => e.canal === "imunidadeMovimentoForcado" && e.origem === "cmb_postura_da_terra"
      ? { ...e, contextoDsl: { ...e.contextoDsl, tem_cmb_mestre_da_postura: Number(
        (habilidades?.efetivas ?? habilidades?.escolhidas ?? []).some((id) => id.replace(/^.*__/, "") === "cmb_mestre_da_postura"
          && !habilidades?.inacessiveis?.includes(id)),
      ) } } : e);
}

/**
 * Efeitos cujo ALVO vem de uma escolha aninhada, e não do catálogo.
 *
 * É o caso da Melhoria de Perícia ("uma perícia a sua escolha") e da Melhoria
 * de Resistência ("escolha um Teste de Resistência"): o canal e a expressão são
 * fixos, e só o destino é escolhido. Por isso `mapaEfeitos` traz os efeitos SEM
 * alvo, e `mapaAlvos` (`{ [id]: [alvoId] }`) diz para onde cada um vai.
 *
 * Difere do `coletarEfeitosDeEscolha`, onde é a OPÇÃO que carrega o efeito.
 */
export function coletarEfeitosComAlvo(ids, mapaAlvos, mapaEfeitos, catalogo = {}, vezesPorId = null) {
  const entradaDe = typeof catalogo === "function" ? catalogo : (id) => catalogo?.[id];
  const nomeDe = (id) => entradaDe(id)?.nome;
  const out = [];
  for (const id of Array.isArray(ids) ? ids : []) {
    const entrada = entradaDe(id);
    const efs = entrada?.efeitosAlvo ?? mapaEfeitos?.[id];
    if (!efs) continue;
    const vezes = vezesPorId ? Math.max(1, vezesPorId[id] ?? 1) : 1;
    for (const alvo of mapaAlvos?.[id] || []) {
      for (let v = 1; v <= vezes; v++) {
        for (const e of efs) out.push({ ...e, alvo, origem: id, nome: nomeDe(id) || id, vez: v });
      }
    }
  }
  return out;
}

/**
 * Efeitos das OPÇÕES escolhidas dentro de uma habilidade (Estilo de Combate,
 * Manobra de Empolgação, a trilha de Aptidões de Luta).
 *
 * `mapa` é o `habilidades.escolhas.mapa` do resolveHabilidades:
 * `{ [habId]: [opcaoId] }`. A chave do efeito é a OPÇÃO, então quem pegou a
 * habilidade e escolheu outra coisa não recebe nada.
 *
 * O `nome` sai do catálogo de opções, e é o que aparece no hover de fontes.
 */
export function coletarEfeitosDeEscolha(mapa, nomesPorOpcao = {}, catalogoPai = null) {
  const entradaDoPai = typeof catalogoPai === "function"
    ? (id) => catalogoPai(id)
    : (id) => catalogoPai?.[id];
  const out = [];
  for (const [paiId, opcoes] of Object.entries(mapa || {})) {
    // ⚠ O nome da fonte é "Pai (Opção)", e não só a opção (2026-07-29). Uma
    // escolha de atributo se chama "Destreza", então o hover do atributo Destreza
    // mostrava a linha "Destreza +4", que não diz de onde vem nada. Com o pai
    // vira "Pináculo Físico (Destreza)". Sem catálogo de pai, volta ao antigo.
    const entrada = catalogoPai ? entradaDoPai(paiId) : null;
    const pai = entrada?.nome ?? null;
    for (const opcaoId of Array.isArray(opcoes) ? opcoes : []) {
      const opcaoCat = entrada?.escolha?.opcoes?.find((o) => o?.id === opcaoId) ?? null;
      // O nome da opção de Addon não está no índice do livro (`nomesPorOpcao` é
      // montado do raw), então ele sai da própria entrada antes de cair no id.
      const opcao = nomesPorOpcao[opcaoId] || opcaoCat?.nome || opcaoId;
      // ⚠ A EXCEÇÃO É A OPÇÃO QUE SE NOMEIA SOZINHA (autor, 2026-09-12): os
      // Estilos de Combate saem como "Estilo do Duelista", sem o "Repertório do
      // Especialista" na frente. Quem decide é a marca `nomeProprio` na própria
      // opção, lida pelo pai, e por isso o Adepto de Combate, que empresta o
      // mesmo pool, lê igual.
      const nomeProprio = !!opcaoCat?.nomeProprio;
      const nomeDaFonte = pai && !nomeProprio ? `${pai} (${opcao})` : opcao;
      /* ⚠ O EFEITO ESCRITO NA OPÇÃO (2026-09-28). As Dádivas Intelectuais da
         Fórmula de Combate Entrópica são opções de Addon com número, e este
         caminho só lia o mapa do livro: a opção era escolhida, o texto
         aparecia, e o número nunca entrava, calado. O mapa do livro vence,
         porque o raw nunca escreve `efeitos` na opção. Só no efeito ESCRITO na
         opção o `nome` dele vence o da opção (a regra do `coletarEfeitosOrigem`),
         para o rótulo das opções do livro não mudar. */
      const doLivro = ESCOLHA_EFEITOS[opcaoId];
      const escritos = !doLivro && Array.isArray(opcaoCat?.efeitos) ? opcaoCat.efeitos : [];
      /* A opção que NÃO ACUMULA ENTRE FONTES (2026-10-07): a mesma opção pega por
         dois pais (o Estilo pelo Repertório e pelo Adepto) disputa num grupo só
         dela, e vale o maior. Quem já traz um grupo próprio conserva o dele. */
      const grupo = opcaoCat?.naoAcumulaEntreFontes ? { grupoNaoAcumula: `opcao:${opcaoId}` } : null;
      for (const e of doLivro ?? []) {
        out.push({ ...(grupo && !e.grupoNaoAcumula ? grupo : {}), ...e, origem: opcaoId, origemPai: paiId, nome: nomeDaFonte });
      }
      for (const e of escritos) {
        out.push({ ...(grupo && !e.grupoNaoAcumula ? grupo : {}), ...e, origem: opcaoId, origemPai: paiId, nome: e.nome ?? nomeDaFonte });
      }
    }
  }
  return out;
}

/**
 * Fontes que ficam A MONTANTE do contexto principal: elas concedem atributo,
 * nível de aptidão e vagas de orçamento, e essas coisas são lidas antes de os
 * stats existirem. Rodam no estágio 0 do deriveAfty.
 *
 * `gerais` é o resolve de Habilidades Gerais, e `catalogoGerais` só serve para
 * o nome que aparece no detalhamento.
 */
export function coletarEfeitosMontante(creature, gerais, catalogoGerais = {}) {
  const vezes = Object.fromEntries((gerais?.escolhidas || []).map((g) => [g.id, g.vezes]));
  return [
    ...coletarEfeitos(Object.keys(vezes), GERAL_EFEITOS, catalogoGerais, vezes),
    ...efeitosManuaisDaFicha(creature),
  ];
}

/**
 * Todos os efeitos que a ORIGEM produz: os dela, os do clã, os das Anatomias
 * escolhidas e os das escolhas aninhadas.
 *
 * ⚠ Mora AQUI, e não em afty-origens.js, por ordem de inicialização: aquele
 * arquivo só pode importar módulos folha (meio mundo lê `getOrigem` dele, e um
 * import pesado lá fecharia ciclo com o motor). A seta aponta para cá.
 *
 * ⚠ Entra no estágio 0 (MONTANTE) do deriveAfty, junto dos Treinamentos e das
 * Habilidades Gerais, porque origem concede VAGA (de habilidade, de perícia, de
 * feitiço, de aptidão) e vaga é lida antes de os stats existirem. O `efMontante`
 * é mesclado inteiro no agregado final, então os canais comuns (`hp`, `pe`,
 * `movimento`) também chegam.
 *
 * `gatilhosAtivos` é o `sessao.treinosAtivos`: efeito com `gatilhoSessao`
 * desligado sai aqui, antes do Motor, igual ao `efeitosDeTreino`. Desligado é
 * o padrão. Ver `gatilhosDeOrigem` em afty-origens.js.
 */
export function coletarEfeitosOrigem(creature, escolhas = null, gatilhosAtivos = null, pericias = AFTY_PERICIAS) {
  const origemId = creature?.core?.origem?.id;
  if (!origemId) return [];
  const claId = creature?.core?.origem?.cla;
  const anatomias = anatomiasEscolhidas(creature);
  const periciaCorpo = creature?.core?.origem?.anatomiasConfig?.corpo_especializado?.pericia;
  const resistenciaCarapaca = creature?.core?.origem?.anatomiasConfig?.carapaca_mutante?.tipoDano;
  const mapa = escolhas?.mapa || resolveEscolhasOrigem(creature, nivelDaFicha(creature)).mapa;
  const opcoesEscolhidas = Object.values(mapa).flat();
  const opcoesInteiras = opcoesEscolhidasDaOrigem(creature, { mapa });
  /* ⚠ O CATÁLOGO AQUI É A ENTRADA INTEIRA, e não `{ nome }`. Era um objeto
     sintético só com o nome até 2026-08-31, e isso furava o fallback do
     `coletarEfeitos`: uma origem ou um clã vindos de Addon declaram os efeitos
     DENTRO da entrada, e `entrada?.efeitos` era sempre `undefined` porque a
     entrada nunca chegava. O efeito sumia calado, que é o defeito que o
     projeto já nomeou. O `nomeDe` continua funcionando: ele lê `.nome`, e a
     entrada tem. */
  return [
    ...coletarEfeitos([origemId], ORIGEM_EFEITOS, (id) => getOrigem(id)),
    ...coletarEfeitos(claId ? [claId] : [], CLA_EFEITOS, (id) => getCla(id)),
    ...coletarEfeitos(anatomias, ANATOMIA_EFEITOS, (id) => getAnatomia(id)),
    ...(anatomias.includes("carapaca_mutante") && nivelDaFicha(creature) >= 10 && ["ct", "im", "pf"].includes(resistenciaCarapaca) ? [{
      canal: "resistenciaDano", alvo: resistenciaCarapaca, expr: "1",
      origem: "carapaca_mutante", nome: "Carapaça Mutante",
    }] : []),
    ...(anatomias.includes("corpo_especializado") && pericias.some((p) => p.id === periciaCorpo) ? [{
      canal: "dadosPericia", alvo: `${periciaCorpo}:d4`, expr: "1",
      origem: "corpo_especializado", nome: "Corpo Especializado",
    }] : []),
    ...coletarEfeitos(opcoesEscolhidas, ORIGEM_ESCOLHA_EFEITOS, (id) => ({ nome: OPCAO_ORIGEM_NOME[id] })),
    /* O `nome` do próprio efeito vence o da opção (2026-09-21), a mesma regra
       do `efeitos` da raiz. É o que deixa o pacote escrever "Pai (Opção)" no
       hover sem trocar o rótulo do botão da escolha. */
    /* ⚠ A OPÇÃO DA ORIGEM QUE É UMA OPÇÃO DO LIVRO (2026-11-14): a Restrição
       Intelectual oferece as Dádivas do Céu do Restringido ao lado das dela, com o
       mesmo id. O efeito mora no mapa do livro (`ESCOLHA_EFEITOS`, por id de
       opção) e não se copia para o pacote, que envelheceria calado. O efeito
       ESCRITO na opção vence, como na escolha de Habilidade. */
    ...opcoesInteiras.flatMap((opcao) => (Array.isArray(opcao.efeitos) ? opcao.efeitos : (ESCOLHA_EFEITOS[opcao.id] ?? [])).map((efeito) => ({
      ...efeito,
      origem: opcao.id,
      nome: efeito.nome ?? opcao.nome ?? opcao.id,
    }))),
  ].filter((e) => !e.gatilhoSessao || !!gatilhosAtivos?.[e.gatilhoSessao])
    /* A ARMA ESCOLHIDA PELA ORIGEM (2026-10-09): o alvo `@<id>` vira a arma que
       a ficha marcou em `armasDaOrigem` (a Arma Masterizada do Não-Feiticeiro).
       Sem arma marcada a linha sai: não há em quem cair. */
    .flatMap((e) => {
      if (typeof e.alvo !== "string" || !e.alvo.startsWith("@")) return [e];
      const arma = creature?.armasDaOrigem?.[e.alvo.slice(1)];
      return typeof arma === "string" && arma ? [{ ...e, alvo: arma }] : [];
    });
}

/**
 * Os efeitos que uma entrada de catálogo manda para as INVOCAÇÕES do dono.
 *
 * ⚠ CAMPO PRÓPRIO (`efeitosInvocacao`), e não o `efeitos` de sempre, porque os
 * dois espaços de canal têm nomes iguais e sentidos diferentes: `pv` no
 * `efeitos` é o PV do dono, e `pv` aqui é o PV do shikigami. Misturar os dois
 * numa lista só faria uma Origem que quisesse engordar a invocação engordar o
 * personagem, calada.
 *
 * ⚠ NASCEU EM 2026-08-31 para a Estrela dos Zenin. Até então os canais de
 * invocação só aceitavam efeito de HABILIDADE (`efeitosInvocacaoControlador`),
 * e por isso um clã ou um talento não tinham como tocar num shikigami, nem no
 * raw nem por Addon.
 *
 * Recebe as ENTRADAS já resolvidas, e não ids, para não precisar importar mais
 * um catálogo aqui: quem chama (o `deriveAfty`) já tem todos eles à mão.
 */
export function efeitosInvocacaoDeEntradas(entradas) {
  const out = [];
  for (const entrada of Array.isArray(entradas) ? entradas : []) {
    const efs = entrada?.efeitosInvocacao;
    if (!Array.isArray(efs)) continue;
    for (const e of efs) {
      out.push({ ...e, origem: entrada.id, nome: e.nome ?? (entrada.nome || entrada.id) });
    }
  }
  return out;
}

/**
 * Efeitos das Aptidões Amaldiçoadas escolhidas.
 *
 * ⚠ `semEnergia` zera tudo. O Restringido não tem energia amaldiçoada, então
 * não tem Aptidão nenhuma: o orçamento dele já é zero, mas uma ficha que trocou
 * de origem depois de escolher aptidões ainda carrega a lista, e sem esta trava
 * ela continuaria valendo calada.
 */
export function coletarEfeitosAptidao(creature, semEnergia = false) {
  if (semEnergia) return [];
  const ids = Array.isArray(creature?.aptidoesAmaldicoadas) ? creature.aptidoesAmaldicoadas : [];
  const jogador = regraDo(sistemaDaFicha(creature), "raioNegroPeloKokusen") === "player";
  // A lista pode repetir uma Aptidão para representar aquisições adicionais.
  // O efeito-base continua entrando uma só vez (Crescimento Corporal não
  // repete os PV); efeitos próprios de cada aquisição são resolvidos no derive.
  const efeitos = coletarEfeitos([...new Set(ids)],
    jogador ? { ...APTIDAO_EFEITOS, ...APTIDAO_EFEITOS_JOGADOR } : APTIDAO_EFEITOS,
    (id) => getAptidao(id));
  if (!jogador) return efeitos;
  // No jogador, os benefícios do Raio Negro esperam o primeiro Kokusen.
  if (!creature?.primeiroKokusen) return efeitos.filter((e) => e.origem !== "raio_negro");
  return ids.includes("raio_negro") ? efeitos : [...efeitos, ...RAIO_NEGRO_GERAL_EFEITOS];
}

/* ============================================================ */
/* APLICAÇÃO                                                     */
/* ============================================================ */

/**
 * O efeito como o EDITOR o grava de volta na ficha: só os campos de DADO, nunca
 * os resolvidos (`valor`, `ativo`, `alvoTipo`, `nota`), que são derivados e
 * deixariam a ficha mentindo no próximo render.
 *
 * ⚠ UM LUGAR SÓ (achado M01-PERSIST-01, 2026-10-07). Os editores do criador
 * reconstruíam o objeto campo a campo, cada um com a sua lista, e campo que não
 * entrava na lista se perdia na primeira edição de QUALQUER linha, calado: o do
 * Funcionamento esquecia o `semCredito` (o comentário dele até o citava), e o da
 * Habilidade Única de item esquecia também `quando` e `duracao`. Uma concessão
 * "sem crédito" virava concessão que abate o orçamento.
 *
 * `modo`: "explicito" grava sempre `ativa` ou `passiva` (as fontes que decidem por
 * linha), "soAtiva" grava só o `ativa`, e ausente não grava. `canaisPorAcao` é o
 * conjunto de canais que uma Ação de Invocação lê (afty-invocacoes.js): a mira em
 * Ação só sobrevive com invocação escolhida e num desses canais.
 */
export function efeitoGravavel(e, { modo = null, canaisPorAcao = null } = {}) {
  const invocacao = e?.escopo === "invocacao";
  return {
    canal: e?.canal, ...(e?.alvo ? { alvo: e.alvo } : {}), expr: e?.expr,
    ...(e?.quando ? { quando: e.quando } : {}),
    ...(e?.duracao === "temporaria" ? { duracao: "temporaria" } : {}),
    ...(modo === "explicito" ? { modo: e?.modo === "ativa" ? "ativa" : "passiva" } : {}),
    ...(modo === "soAtiva" && e?.modo === "ativa" ? { modo: "ativa" } : {}),
    ...(e?.semCredito ? { semCredito: true } : {}),
    ...(invocacao ? { escopo: "invocacao" } : {}),
    ...(invocacao && e.invocacaoAlvo ? { invocacaoAlvo: e.invocacaoAlvo } : {}),
    ...(invocacao && e.invocacaoAlvo && e.acaoAlvo && canaisPorAcao?.has(e.canal) ? { acaoAlvo: e.acaoAlvo } : {}),
  };
}

/**
 * Avalia e soma os efeitos, canal a canal.
 *
 * Devolve:
 *   • porCanal — { [canal]: número }, os efeitos SEM alvo (nos canais com
 *     destino, valem para todos os alvos).
 *   • porAlvo  — { [canal]: { [alvo]: número } }, os direcionados.
 *   • detalhes — um item por efeito aplicado, para a UI mostrar a origem.
 *   • avisos   — canal inexistente, alvo em canal que não aceita, etc.
 *   • exclusivos — os do pool que NÃO acumula (ver FAMILIAS_EXCLUSIVAS). Saem
 *     avaliados mas AINDA NÃO somados: quem decide o vencedor de cada canal é o
 *     `resolverExclusivos`, que precisa ver a lista inteira de uma vez.
 */
export function aplicarEfeitos(efeitos, ctx = {}) {
  const porCanal = {};
  const porAlvo = {};
  const furaTetoPor = {};
  const detalhes = [];
  const avisos = [];
  const exclusivos = [];

  for (const e of Array.isArray(efeitos) ? efeitos : []) {
    const canal = CANAL_BY_ID[e?.canal];
    if (!canal) {
      if (e?.canal) avisos.push(`Canal inexistente "${e.canal}" em ${e.nome || e.origem || "efeito"}.`);
      continue;   // ignora sem quebrar
    }
    if (e.alvo && !canal.alvo) {
      avisos.push(`Canal "${e.canal}" não aceita alvo (veio "${e.alvo}").`);
    }
    // `vez` é do EFEITO, não do contexto: uma entrada repetível é coletada
    // várias vezes, e cada cópia precisa saber qual pega ela é.
    const temContextoExtra = e.contextoDsl && typeof e.contextoDsl === "object";
    const temVezPropria = e.vez != null && e.vez !== ctx.vez;
    const ctxE = temContextoExtra || temVezPropria
      ? { ...ctx, ...(temContextoExtra ? e.contextoDsl : {}), ...(temVezPropria ? { vez: e.vez } : {}) }
      : ctx;
    // Condição: sem `quando`, sempre aplica.
    if (e.quando && evalNumber(e.quando, ctxE, 0) === 0) continue;

    const valor = evalNumber(e.expr, ctxE, 0);
    if (!valor) continue;

    const alvo = canal.alvo ? normalizarAlvoEfeito(e.alvo) : null;

    // Pool exclusivo: sai da soma e vai para a disputa. O `detalhes` também
    // espera, porque só depois de conhecer o vencedor dá para dizer quem entrou
    // e quem foi suplantado.
    // Mesmo benefício de fontes diferentes pode disputar em um grupo próprio,
    // sem competir com os pools de Feitiços, Itens e Invocações.
    if (e.exclusivo || e.grupoNaoAcumula) {
      if (e.exclusivo && !FAMILIA_EXCLUSIVA_BY_ID[e.exclusivo]) {
        avisos.push(`Família exclusiva desconhecida "${e.exclusivo}" em ${e.nome || e.origem || "efeito"}.`);
      }
      exclusivos.push({
        canal: e.canal, alvo, valor, exclusivo: e.exclusivo,
        // O grupo do benefício é independente do pool em ambos os sistemas.
        grupo: e.grupoNaoAcumula
          ? `beneficio:${e.grupoNaoAcumula}`
          : (e.grupoExclusivo || GRUPO_POOL_UNICO),
        // Linhas do mesmo bloco SOMAM entre si antes da disputa. Ver
        // `resolverExclusivos`.
        bloco: typeof e.blocoExclusivo === "string" && e.blocoExclusivo ? e.blocoExclusivo : null,
        origem: e.origem || null, nome: e.nome || e.origem || "Efeito",
        duracao: e.duracao || "permanente",
        semCredito: !!e.semCredito && !!canal.aceitaSemCredito,
      });
      continue;
    }

    if (alvo) {
      if (!porAlvo[e.canal]) porAlvo[e.canal] = {};
      porAlvo[e.canal][alvo] = (porAlvo[e.canal][alvo] || 0) + valor;
    } else {
      porCanal[e.canal] = (porCanal[e.canal] || 0) + valor;
    }
    // `furaTeto` é do EFEITO, não do canal: só as poucas que dizem em texto
    // ("podendo superar o máximo de 30", Aperfeiçoamento de Atributo) passam.
    const furaTeto = !!e.furaTeto && !!canal.aceitaFuraTeto;
    if (furaTeto) furaTetoPor[alvo || "todos"] = true;
    /* ⚠ `semCredito` é do EFEITO, e não do canal, exatamente como o `furaTeto`
       logo acima. Ele diz que aquela concessão NÃO abate o custo da faixa no
       orçamento, e só as pouquíssimas entradas de "Caso já seja" a usam: nelas
       a ficha PRECISA pagar a faixa para o benefício existir, então creditar
       tiraria com uma mão o que a regra cobra com a outra. O padrão é creditar.
       Ver `faixaCreditada` em afty-pericias.js. */
    const semCredito = !!e.semCredito && !!canal.aceitaSemCredito;
    detalhes.push({
      canal: e.canal, alvo, valor,
      ...(e.naoAcumulaReducaoGeral ? { naoAcumulaReducaoGeral: true } : {}),
      ...(e.escopoLinha ? { escopoLinha: e.escopoLinha } : {}),
      ...(e.faixaCombatente ? { faixaCombatente: e.faixaCombatente } : {}),
      origem: e.origem || null, nome: e.nome || e.origem || "Efeito",
      furaTeto, semCredito,
      // A duração viaja junto porque a aba Buffs LISTA os temporários: sem ela
      // o efeito com duração some dentro da soma e o jogador não tem como saber
      // que aquele +4 não é dele para sempre.
      duracao: e.duracao || "permanente",
    });
  }

  return { porCanal, porAlvo, furaTeto: furaTetoPor, detalhes, avisos, exclusivos };
}

/**
 * Fecha a disputa do pool exclusivo e devolve o resultado com os vencedores JÁ
 * somados em `porCanal` / `porAlvo`. Depois disto o resto do motor não precisa
 * saber que a regra existe: `valorCanal`, `valorCanalEscopos` e `detalhesDoCanal`
 * seguem funcionando iguais.
 *
 * `jaAplicado` é o mapa `{ [chaveExclusiva]: valor que já entrou }` de uma
 * chamada anterior, e existe por causa do canal `atributo`, que é o único que o
 * deriveAfty resolve em DOIS estágios (permanente e temporário). Sem ele, um
 * Feitiço Auxiliar temporário de +4 de Força somaria por cima de uma Habilidade
 * Única permanente de +6, e o total daria 10 em vez dos 6 que a regra manda. Com
 * ele, o segundo estágio só acrescenta o que passa do que já valia.
 *
 * Todo efeito do pool entra em `detalhes`, inclusive quem perdeu, marcado com
 * `suplantado: true`. É o que deixa o hover de fontes mostrar por que o +5 do
 * Shikigami sumiu da conta, em vez de ele simplesmente não aparecer.
 */
export function resolverExclusivos(res, jaAplicado = {}) {
  const porAlvo = {};
  for (const [c, alvos] of Object.entries(res?.porAlvo || {})) porAlvo[c] = { ...alvos };
  const out = {
    porCanal: { ...(res?.porCanal || {}) },
    porAlvo,
    furaTeto: { ...(res?.furaTeto || {}) },
    detalhes: [...(res?.detalhes || [])],
    avisos: [...(res?.avisos || [])],
    exclusivos: [],
  };
  const aplicado = { ...jaAplicado };
  const lista = res?.exclusivos ?? [];
  if (!lista.length) return { ...out, aplicado };

  // Um grupo por (grupo de família, canal, alvo, sinal): a disputa é por STAT,
  // então cada canal escolhe o seu vencedor sem olhar o que os outros canais
  // fizeram, e o bônus não briga com a penalidade. No jogador o grupo de família
  // parte a disputa (`poolExclusivo`), e na criatura ele é sempre o mesmo.
  const grupos = new Map();
  for (const e of lista) {
    const k = chaveExclusiva(e.canal, e.alvo, e.valor, e.grupo);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(e);
  }

  for (const [k, itens] of grupos) {
    // Bônus fica com o MAIOR, penalidade fica com a PIOR (a mais negativa).
    const negativo = k.endsWith("|-");
    const melhor = (a, b) => ((negativo ? b.valor < a.valor : b.valor > a.valor) ? b : a);
    /* ⚠ O BLOCO (2026-10-11, autor: as Técnicas de Estilo da Expansão ativas ao
       mesmo tempo SOMAM entre si, e continuam sem somar com o Feitiço Auxiliar e
       o resto do pool). As linhas com o mesmo `bloco` viram UM candidato: a
       melhor de cada `origem` dentro dele (a disputa interna de uma fonte segue
       a de sempre) e a soma dessas. Quem não tem bloco é candidato sozinho, como
       sempre foi, e sem bloco nenhum a conta é a de antes. */
    const candidatos = [];
    const blocos = new Map();
    for (const e of itens) {
      if (!e.bloco) {
        candidatos.push({ valor: e.valor, canal: e.canal, alvo: e.alvo, membros: [e] });
        continue;
      }
      if (!blocos.has(e.bloco)) blocos.set(e.bloco, new Map());
      const porOrigem = blocos.get(e.bloco);
      const o = e.origem ?? "";
      if (!porOrigem.has(o)) porOrigem.set(o, []);
      porOrigem.get(o).push(e);
    }
    for (const porOrigem of blocos.values()) {
      const membros = [...porOrigem.values()].map((lista) => lista.reduce(melhor));
      candidatos.push({
        valor: membros.reduce((s, m) => s + m.valor, 0),
        canal: membros[0].canal,
        alvo: membros[0].alvo,
        membros,
      });
    }
    const vencedor = candidatos.reduce(melhor);
    const delta = vencedor.valor - (aplicado[k] || 0);
    // O `delta` também respeita o sinal: numa penalidade só entra o que PIORA o
    // que um estágio anterior já tinha aplicado. Sem isto, um -8 depois de um
    // -14 somaria +6 e apagaria parte da penalidade.
    const entra = negativo ? delta < 0 : delta > 0;
    if (entra) {
      if (vencedor.alvo) {
        if (!out.porAlvo[vencedor.canal]) out.porAlvo[vencedor.canal] = {};
        out.porAlvo[vencedor.canal][vencedor.alvo] = (out.porAlvo[vencedor.canal][vencedor.alvo] || 0) + delta;
      } else {
        out.porCanal[vencedor.canal] = (out.porCanal[vencedor.canal] || 0) + delta;
      }
      aplicado[k] = vencedor.valor;
    }
    // Reparte somente o ganho deste estágio entre as linhas do bloco vencedor.
    const rendimentos = new Map();
    let restante = entra ? Math.abs(delta) : 0;
    for (const e of vencedor.membros) {
      const parcela = Math.min(Math.abs(e.valor), restante);
      rendimentos.set(e, negativo ? -parcela : parcela);
      restante -= parcela;
    }
    for (const e of itens) {
      /* ⚠ O VENCEDOR DE UM SEGUNDO ESTÁGIO RENDE SÓ O QUE PASSA DO PRIMEIRO
         (achado M02-A02, 2026-10-07). O `atributo` resolve em dois estágios: um
         Funcionamento permanente de +2 de Força e um temporário de +5 no mesmo
         pool dão Força 15 (vale o maior), e o detalhe gravava +2 e +5, então o
         hover somava 17 para um número grande de 15. Agora a parcela é o +3 que
         entrou, e o `declarado` guarda o +5 da fonte. */
      const rendeu = entra && rendimentos.has(e) ? rendimentos.get(e) : e.valor;
      out.detalhes.push({
        canal: e.canal, alvo: e.alvo, valor: rendeu,
        ...(rendeu !== e.valor ? { declarado: e.valor } : {}),
        origem: e.origem, nome: e.nome, furaTeto: false,
        exclusivo: e.exclusivo, duracao: e.duracao || "permanente",
        // ⚠ Terceiro lugar que reconstrói o detalhe campo a campo, e o terceiro
        // que precisaria copiar a marca. Ver a nota no push do `aplicarEfeitos`.
        semCredito: !!e.semCredito,
        // Perdeu para um irmão, ou empatou com o que um estágio anterior já
        // tinha aplicado. Nos dois casos o número não entrou nesta conta.
        suplantado: !vencedor.membros.includes(e) || !entra,
      });
    }
  }
  return { ...out, aplicado };
}

/**
 * Resolve a parcela do Motor que depende da quantidade final de dados de UMA
 * linha. Esses efeitos ficam deliberadamente fora do estágio geral, evitando
 * que `dados_dano_final + 2` aplique apenas o 2 antes de a linha existir e volte
 * a aplicar a expressão inteira depois.
 *
 * No canal `dadosDano`, a variável lê o valor fechado ANTES dos efeitos que
 * também dependem dela. A passagem tardia acontece uma vez só: uma linha de 3
 * dados com `dados_dano_final` recebe +3 e termina em 6, sem reavaliar sobre os
 * 6 e criar recursão.
 */
export function resolverEfeitosDanoFinal(
  efeitos, ctx = {}, dados = 0, jaAplicado = {}, { nivelFeitico = 0 } = {},
) {
  const dependentes = (Array.isArray(efeitos) ? efeitos : []).filter(efeitoUsaDadosDanoFinal);
  const canaisSuportados = new Set(["danoBonus", "dadosDano"]);
  const suportados = dependentes.filter((e) => canaisSuportados.has(e?.canal));
  const res = resolverExclusivos(
    aplicarEfeitos(suportados, {
      ...ctx,
      [VAR_DADOS_DANO_FINAL]: Math.max(0, Math.trunc(Number(dados) || 0)),
      [VAR_NIVEL_FEITICO]: Math.max(0, Math.trunc(Number(nivelFeitico) || 0)),
    }),
    jaAplicado,
  );
  const ignorados = dependentes.filter((e) => !canaisSuportados.has(e?.canal));
  if (ignorados.length) {
    res.avisos.push(...ignorados.map((e) =>
      `Variável de linha de dano só pode ser usada nos canais danoBonus e dadosDano em ${e.nome || e.origem || "efeito"}.`));
  }
  return res;
}

/** O alvo recebeu algum efeito autorizado a passar do teto duro de 30? */
export const furaTetoEm = (res, alvo) =>
  !!(res?.furaTeto?.[alvo] || res?.furaTeto?.todos);

/**
 * Canais resolvidos ANTES de todos os outros. Hoje só o de atributo: o autor
 * confirmou (2026-07-27) que um efeito que soma atributo entra antes, e os
 * efeitos seguintes já leem o modificador novo.
 */
export const CANAIS_ESTAGIO_1 = ["atributo"];

/**
 * Canais que ALIMENTAM o contexto principal, e por isso saem antes dele.
 *
 * `nivelAptidao` é variável do DSL (`dom`, `au`, `cl`, `bar`, `er`): se ele
 * fosse resolvido junto do resto, uma habilidade que concede nível de trilha
 * (Aptidões de Luta, Aptidões de Combate) chegaria tarde demais, depois de o
 * contexto já estar montado. Vale aqui a mesma regra do estágio de atributo:
 * DENTRO deste estágio um efeito não enxerga o irmão, o que evita o laço.
 *
 * `empolgacaoMaxima` entrou pelo mesmo motivo: ele troca a TABELA de dados de
 * Empolgação, e a média do dado (`dado_empolgacao`) é o que as Manobras de
 * Empolgação somam. Sem sair antes, a média seria calculada com a tabela velha.
 *
 * `limiteAtributo` entrou em 2026-07-29 pelo motivo mais direto de todos: ele É
 * o teto contra o qual o estágio 1 apara o canal `atributo`. Se ele saísse junto
 * do resto, a aparagem aconteceria contra o limite velho e a regra que diz "o
 * valor E o limite aumentam" (Incremento de Atributo, Quebra de Limites) perderia
 * metade do efeito.
 *
 * `limiteAptidao` entrou junto do `nivelAptidao` e pela mesma razão que o
 * `limiteAtributo`: ele é o teto contra o qual a concessão de trilha apara.
 *
 * ⚠ Rodam com o contexto reduzido (sem os níveis de aptidão), então a
 * expressão de um efeito destes tem de ser constante ou depender só de ND,
 * Maestria e atributo base. Na prática são todas "1".
 */
export const CANAIS_PRE_CONTEXTO = ["nivelAptidao", "limiteAptidao", "empolgacaoMaxima", "limiteAtributo"];

/**
 * O canal das vagas de imbuição do Estilo, que roda num PASSE PRÓPRIO, entre o
 * pré-contexto e o estágio principal.
 *
 * ⚠ ELE NÃO CABE EM NENHUM DOS DOIS, e foi por isso que ganhou um passe. No
 * pré-contexto a variável `dom` ainda não existe, e a fonte mais provável deste
 * canal é justamente uma expressão que a use (o Completo do Treino de Novo
 * Estilo das Sombras é `dom`, para dobrar a régua). No estágio principal o
 * `resolveEstilos` já rodou, e a vaga extra chegaria tarde. Ver `deriveAfty`.
 */
/**
 * ⚠ Os SEIS da Barreira e do Domínio entraram no mesmo passe em 2026-08-26,
 * quando a Expansão passou a ler o Motor. Eles têm exatamente o mesmo encaixe do
 * `imbuicoesEstilo`: precisam das variáveis `dom` e `bar`, que o pré-contexto
 * ainda não tem, e precisam estar prontos antes do `resumoDominios`, que o
 * estágio principal não alcança.
 *
 * A fonte mais provável dos seis é uma Linha de Treinamento, e é por isso que o
 * passe lê AS DUAS LISTAS de efeito: o montante e o `efeitosTodos`. Filtrar só o
 * segundo deixaria o Treino de Barreiras e o de Domínios mudos, calados, que foi
 * o bug que este passe já pegou uma vez com o Estilo das Sombras.
 */
export const CANAIS_POS_APTIDAO = [
  "imbuicoesEstilo",
  "pvParede", "rdParede", "maxParedes", "areaDominio", "efeitosDominio", "conflitoDominio",
  /* Os quatro do Domínio Simples entram aqui pelo MESMO encaixe do
     `imbuicoesEstilo`: a área sai do Nível de Aptidão em Domínio, e o custo sai
     das imbuições, que o `resolveEstilos` só sabe depois do `dom` existir. */
  "areaDominioSimples", "custoErguerDominio", "custoSustentarDominio", "custoSustentarEstilo",
  /* ⚠ O `custoPE` ENTROU EM 2026-09-09, quando ganhou alcance. Ele já era lido
     no Feitiço, que roda no fim e enxerga o agregado inteiro, e passou a ser
     lido também pelo Domínio Simples, que roda NESTE passe. Sem esta linha a
     redução ampla chegava no Feitiço e não chegava no Domínio, calada: o canal
     existia, a expressão era avaliada, e o passe do Domínio simplesmente não a
     continha. */
  "custoPE",
];
/**
 * Canais que o deriveAfty lê DIRETO do montante, antes de os stats existirem: as
 * vagas de orçamento, os pontos de Aptidão e os quatro do pré-contexto. Um
 * efeito destes canais fica no montante mesmo que leia a bancada, porque fora
 * dele chegaria com o orçamento já fechado. Ver `separarEfeitosDeBancada`.
 */
export const CANAIS_LIDOS_NO_MONTANTE = [
  "pontosAptidao", "vagasHabilidade", "vagasEscolha", "vagasTalento", "vagasTalentoGrupo", "vagasMelhoria", "vagasLendaria",
  ...CANAIS_PRE_CONTEXTO,
];

/* Os nomes que uma expressão lê, normalizados como o tokenizer do DSL os
   normaliza. Texto entre aspas sai antes (é argumento de `contar`, e não
   variável), e o nome seguido de parêntese é função. */
const PALAVRAS_DSL = new Set(["e", "ou", "nao", "verdadeiro", "falso"]);
/* ⚠ PREGUIÇOSO, e não no topo do módulo: `afty-combate` e este arquivo se
   importam em ciclo, e conforme a ordem de entrada o `COMBATE_VARS` ainda não
   existe quando este módulo avalia. O `t-dsl` pegou com um ReferenceError. */
let varsDaBancada = null;
const ehVarDaBancada = (nome) => (varsDaBancada ??= new Set(COMBATE_VARS)).has(nome);
function nomesLidosPor(src) {
  const semTexto = String(src ?? "").replace(/"[^"]*"|'[^']*'/g, " ");
  const out = [];
  for (const m of semTexto.matchAll(/([a-zA-Z_À-ſ][a-zA-Z0-9_À-ſ]*)\s*(\()?/g)) {
    if (m[2]) continue;
    const nome = normalizarMarca(m[1]);
    if (!PALAVRAS_DSL.has(nome)) out.push(nome);
  }
  return out;
}

/**
 * O efeito lê ESTADO DA BANCADA (a Simulação de Combate) no `quando` ou na
 * `expr`?
 *
 * Bancada é o que o `combateDslVars` produz: o catálogo (`COMBATE_VARS`, de
 * `em_combate` aos estados das Habilidades) e os estados que nascem da ficha
 * (Habilidade Única, Estilo, Addon), que o contexto reduzido nem declara. Por
 * isso a segunda pergunta é "o contexto reduzido conhece o nome?": o que ele não
 * conhece só existe no estágio principal.
 *
 * ⚠ AS VARIÁVEIS DA ARMA EMPUNHADA TAMBÉM DESCEM (2026-11-24, achado do Criar
 * Homebrew). O contexto reduzido DECLARA `desarmado`, `arma_marcial` e
 * `arma_pugilato`, mas com zero, porque as armas da linha de dano só fecham no
 * estágio principal. Um bônus de Origem ou de Treinamento com `quando:
 * "desarmado"` ficava no montante e nunca somava, calado. Nenhum conteúdo do
 * livro nem dos addons do repositório lia essas variáveis num estágio de cima.
 */
const VARS_DO_ESTAGIO_PRINCIPAL = new Set(["desarmado", "arma_marcial", "arma_pugilato"]);
export function efeitoLeBancada(e, ctxReduzido = {}) {
  const extra = e?.contextoDsl && typeof e.contextoDsl === "object" ? e.contextoDsl : {};
  for (const texto of [e?.quando, e?.expr]) {
    if (leContagemDaFicha(texto)) return true;
    for (const nome of nomesLidosPor(texto)) {
      if (ehVarDaBancada(nome) || VARS_DO_ESTAGIO_PRINCIPAL.has(nome)) return true;
      if (!(nome in ctxReduzido) && !(nome in extra)) return true;
    }
  }
  return false;
}

/**
 * A expressão lê o que a ficha TEM, e isso só existe depois de Habilidades,
 * Talentos e Aptidões serem resolvidos: `contar("marca")` e a booleana `tem_*`.
 *
 * ⚠ No montante as duas valem ZERO, calado, e é por isso que elas ficavam de
 * fora do teste acima: `contar` é função (o `nomesLidosPor` pula função) e
 * `tem_*` está declarado no contexto reduzido justamente para valer zero. O
 * efeito de Origem, de Clã ou de Funcionamento que escalava com a contagem de
 * uma família marcada por tag nunca somava nada. A regra é a mesma de ler a
 * bancada: quem lê o que a ficha tem desce ao estágio principal.
 *
 * Os canais lidos cedo (`CANAIS_LIDOS_NO_MONTANTE`) seguem presos no montante,
 * e por isso uma VAGA que escale com a contagem continua valendo zero: seria
 * circular, a contagem depende de a vaga já ter sido gasta.
 */
const LE_CONTAGEM = /(^|[^a-zA-Z0-9_À-ſ])contar\s*\(/i;
function leContagemDaFicha(src) {
  const semTexto = String(src ?? "").replace(/"[^"]*"|'[^']*'/g, " ");
  if (LE_CONTAGEM.test(semTexto)) return true;
  return nomesLidosPor(src).some((nome) => nome.startsWith("tem_"));
}

/**
 * Separa a lista do MONTANTE em duas: o que fica nele e o que desce ao estágio
 * principal.
 *
 * ⚠ O MONTANTE NÃO TEM BANCADA (autor, 2026-10-03). Ele roda com o contexto
 * reduzido, antes de o `resolveCombate` existir, e ali `em_combate` vale zero com
 * "Em Combate" ligado ou não. A Atenção do Instinto Sanguinário (*"enquanto em
 * uma cena de combate, você também adiciona seu bônus de treinamento na sua
 * Atenção"*) caía calada desde sempre, e com ela qualquer
 * efeito de origem, clã, Anatomia, Treino, Voto, Modificação Corporal, Catarse ou
 * Espinho cujo `quando` ou `expr` lesse a bancada. O autor escolheu a regra para
 * o montante inteiro, e não só para a origem.
 *
 * Quem lê a bancada desce ao `efeitosTodos`, onde o contexto inteiro existe e os
 * filtros de estágio roteiam pelo canal. Quem não lê fica: origem concede VAGA, e
 * vaga fecha antes dos stats. Cada efeito vai para UMA lista só, então nada é
 * aplicado duas vezes (o `efMontante` é mesclado inteiro no agregado final).
 *
 * Os canais lidos cedo (`CANAIS_LIDOS_NO_MONTANTE`) nunca descem, mesmo lendo a
 * bancada: fora do montante eles chegariam com o orçamento já fechado.
 *
 * ⚠ SALVO O `limiteAtributo` (2026-10-12, Zodíaco da H Corp). Limite que lê a
 * bancada é limite de COMBATE, e o estágio principal já tem quem o leia: o
 * `limiteAtivoPor` do deriveAfty, o mesmo caminho do Feitiço Auxiliar de
 * Atributo. Preso no montante ele valia zero sempre, e o atributo parava no 20
 * com o interruptor ligado, calado. O limite permanente continua no montante,
 * porque ele não lê a bancada e não desce.
 */
const CANAIS_DESCEM_COM_BANCADA = ["limiteAtributo"];
export function separarEfeitosDeBancada(efeitos, ctxReduzido = {}) {
  const montante = [];
  const bancada = [];
  for (const e of Array.isArray(efeitos) ? efeitos : []) {
    const presoNoMontante = CANAIS_LIDOS_NO_MONTANTE.includes(e?.canal)
      && !CANAIS_DESCEM_COM_BANCADA.includes(e?.canal);
    const desce = !presoNoMontante && efeitoLeBancada(e, ctxReduzido);
    (desce ? bancada : montante).push(e);
  }
  return { montante, bancada };
}

export const ehPreContexto = (e) =>
  CANAIS_PRE_CONTEXTO.includes(e?.canal) && !efeitoUsaDadosDanoFinal(e);
export const ehPosAptidao = (e) =>
  CANAIS_POS_APTIDAO.includes(e?.canal) && !efeitoUsaDadosDanoFinal(e);

/**
 * A ÚNICA entrada do sistema autorizada a passar do teto de 30 de atributo
 * (autor, 2026-07-27): "Não é para furar além de 30 de nenhuma forma. Com
 * exceção da Habilidade Lendária que te permite, nada no sistema além dela
 * permite passar." O validador recusa `furaTeto` em qualquer outro id.
 *
 * ⚠ Passar do 30 não é passar do infinito (autor, 2026-07-29): o Aperfeiçoamento
 * leva ao ATRIBUTO 32, e nada leva além. Quem apara é o `ATTR_LIMITE_ABSOLUTO`
 * de afty-atributos.js.
 */
export const FURA_TETO_PERMITIDO = ["len_aperfeicoamento_de_atributo"];

/** Duração de um efeito. Sem `duracao` declarada, é permanente. */
export const ehTemporario = (e) => e?.duracao === "temporaria";
export const ehPermanente = (e) => !ehTemporario(e);

/** Os estágios, na ordem em que o deriveAfty aplica. */
export const ehAtributoPermanente = (e) =>
  CANAIS_ESTAGIO_1.includes(e?.canal) && ehPermanente(e) && !efeitoUsaDadosDanoFinal(e);
export const ehAtributoTemporario = (e) =>
  CANAIS_ESTAGIO_1.includes(e?.canal) && ehTemporario(e) && !efeitoUsaDadosDanoFinal(e);
export const ehEstagio2 = (e) =>
  !CANAIS_ESTAGIO_1.includes(e?.canal)
  && !ehPreContexto(e)
  // Os canais do passe próprio ficam fora. Custo em PE também precisa do
  // contexto final para os gastos de Feitiços, Aptidões e Invocações.
  && (!ehPosAptidao(e) || e?.canal === "custoPE")
  && !efeitoUsaDadosDanoFinal(e);

/**
 * Soma resultados de `aplicarEfeitos` (os dois estágios) num só.
 *
 * ⚠ Os `exclusivos` são CONCATENADOS, nunca somados: a disputa do maior valor só
 * pode ser fechada quando a lista inteira estiver junta, e quem fecha é o
 * `resolverExclusivos`. Mesclar um resultado já resolvido é seguro, porque ele
 * volta de lá com a lista vazia e os vencedores já em `porCanal` / `porAlvo`.
 */
export function mesclarEfeitos(...resultados) {
  const out = { porCanal: {}, porAlvo: {}, furaTeto: {}, detalhes: [], avisos: [], exclusivos: [], aplicado: {} };
  for (const r of resultados) {
    out.exclusivos.push(...(r?.exclusivos || []));
    // ⚠ `aplicado` PRECISA sobreviver à mescla (2026-08-09). Ele é o placar do
    // pool exclusivo (quanto de cada canal um estágio anterior já entregou), e
    // quem o produz é o `resolverExclusivos`. O `out` era montado sem o campo,
    // então mesclar um resultado JÁ resolvido com outro apagava o placar.
    //
    // Isso mordia de verdade: `deriveAfty` mescla a régua de TAMANHO depois do
    // `resolverExclusivos`, então toda criatura que saísse de Médio perdia o
    // `aplicado`, e o `resolverEfeitosDanoFinal` dos Feitiços voltava a somar o
    // efeito exclusivo INTEIRO em vez do delta. Dano maior por ser Grande.
    Object.assign(out.aplicado, r?.aplicado || {});
    for (const [c, v] of Object.entries(r?.porCanal || {})) {
      out.porCanal[c] = (out.porCanal[c] || 0) + v;
    }
    for (const [c, alvos] of Object.entries(r?.porAlvo || {})) {
      out.porAlvo[c] = { ...(out.porAlvo[c] || {}) };
      for (const [a, v] of Object.entries(alvos)) out.porAlvo[c][a] = (out.porAlvo[c][a] || 0) + v;
    }
    Object.assign(out.furaTeto, r?.furaTeto || {});
    out.detalhes.push(...(r?.detalhes || []));
    out.avisos.push(...(r?.avisos || []));
  }
  return out;
}

/**
 * Valor de um canal para um alvo: o que vale para TODOS mais o direcionado.
 * Em canal sem destino, `alvo` é ignorado.
 */
export function valorCanal(res, canal, alvo = null) {
  const geral = res?.porCanal?.[canal] || 0;
  if (!alvo) return geral;
  return geral + (res?.porAlvo?.[canal]?.[alvo] || 0);
}

/** Todos os alvos tocados num canal, para a UI iterar sem varrer o catálogo. */
export const alvosDoCanal = (res, canal) => Object.keys(res?.porAlvo?.[canal] || {});

/* ------------------------------------------------------------ */
/* ESCOPO DE ARMA                                                */
/* ------------------------------------------------------------ */
/**
 * Uma linha de dano responde a VÁRIOS alvos ao mesmo tempo, e não a um só. Uma
 * Katana atende pelo próprio id, por ser arma, pela categoria (`cat:corpo`), pelo
 * grupo (`grupo:espada`) e por cada propriedade (`prop:duas_maos`).
 *
 * O Combatente é quem forçou isto: a especialização inteira é escrita em cima de
 * classes de arma ("ataques com armas de arremesso", "armas do grupo escolhido",
 * "arma que possua a propriedade pesada"), e mirar pelo id de cada arma não daria
 * conta. O Lutador não precisou porque fala de desarmado e de armas dedicadas,
 * que já são alvos concretos.
 *
 * Vocabulário dos prefixos, para o conteúdo não inventar:
 *   `arma`         — qualquer linha vinda de arma (exclui o Ataque Básico)
 *   `cat:<id>`     — corpo, distancia, arremesso
 *   `grupo:<id>`   — espada, arco, tiro... (ver ARMA_GRUPOS)
 *   `prop:<id>`    — duas_maos, pesada, estendida... (ver ARMA_PROPRIEDADES)
 *   `tipo:<id>`: ct, im, pf, queimante (ver TIPOS_DANO)
 *   `atq:<id>`: corpo, distancia ou amaldicoado
 *   `atq_tipo:<ataque>:<tipo>` - interseção usada quando a regra exige os dois
 *   `treinada`: a ficha é treinada nesta arma (jogador: Classe inicial ou
 *                  Mestre das Armas; criatura: o catálogo das classes dela)
 *   `empunho:duas_maos`: a arma está nas duas mãos AGORA. É a propriedade Duas
 *                  Mãos, ou a Versátil com o interruptor de duas mãos ligado.
 *                  Nasceu em 2026-09-23 para o "arma que esteja usando em duas
 *                  mãos" do Estilo Massivo, que `prop:duas_maos` não cobria na
 *                  Versátil.
 *   `empunho:uma_mao`: o contrário, a arma que não está nas duas mãos (P7,
 *                  2026-11-28, o "armas leves ou de uma mão" da Esgrima
 *                  Amaldiçoada). Só linha de arma: o Ataque Básico não é arma.
 *
 * ⚠ O ALVO ACEITA "OU" (2026-09-23): `empunho:duas_maos|prop:pesada` vale para a
 * linha que responde a QUALQUER uma das partes, e entra UMA vez só. Nasceu no
 * Estilo Massivo: "+1 em rolagens de dano com a arma", numa arma "que esteja
 * usando em duas mãos ou que possua a propriedade pesada". Eram duas linhas, uma
 * por escopo, e as dez armas que são Pesadas E de Duas Mãos (Espada Grande,
 * Machado Grande...) recebiam o bônus duas vezes. Vale nos leitores por escopo
 * (`valorCanalEscopos` e `detalhesDoCanalEscopos`), que são os das linhas de
 * dano, de acerto, de Perícia e de TR.
 *
 * O mesmo mecanismo serve PERÍCIA e TR pelo atributo, `atr:<id>`: as Dádivas do
 * Céu do Restringido dizem "bônus em teste de perícia ou resistência usando
 * destreza", e listar as perícias uma a uma no conteúdo seria lista à mão que
 * envelhece. Ver `escoposDe` em resolveTestes.
 */
export const ESCOPO_PREFIXOS = ["cat:", "grupo:", "prop:", "atr:", "tipo:", "atq:", "atq_tipo:", "empunho:"];

/** A arma está nas duas mãos agora: Duas Mãos sempre, Versátil só com o interruptor. */
const emDuasMaos = (arma) => {
  const props = (arma?.propriedades ?? []).map((p) => p.id);
  return props.includes("duas_maos") || (props.includes("versatil") && !!arma?.duasMaos);
};

/** Os alvos a que uma linha de dano responde. Sem arma, é só o Ataque Básico. */
export function escoposDaArma(arma) {
  if (!arma) return ["basico"];
  return [
    arma.id, "arma",
    ...(arma.mundanaEclesiastes ? ["arma:mundana"] : []),
    ...(arma.categoria ? [`cat:${arma.categoria}`] : []),
    ...(arma.grupo ? [`grupo:${arma.grupo}`] : []),
    ...(arma.tipoDano ? [`tipo:${arma.tipoDano}`] : []),
    ...(arma.propriedades ?? []).map((p) => `prop:${p.id}`),
    emDuasMaos(arma) ? "empunho:duas_maos" : "empunho:uma_mao",
    /* A ficha é TREINADA nesta arma (2026-09-23). No jogador é o treino da Classe
       inicial ou o Mestre das Armas; na criatura, o catálogo das classes dela. É
       o "arma com a qual você seja treinado" do Golpes Potentes. */
    ...(arma.treinada ? ["treinada"] : []),
    /* O TIPO DE ATAQUE da linha (`atq:corpo`, `atq:distancia`, `atq:amaldicoado`),
       que é a jogada que a arma usa, e não a categoria dela: uma arma corpo a corpo
       pode rolar como Ataque Amaldiçoado. Nasceu em 2026-09-14 com o Dano do Item
       de Custo, que o autor decidiu que mira um tipo de ataque. */
    ...(arma.ataqueId ? [`atq:${arma.ataqueId}`] : []),
    ...(arma.ataqueId && arma.tipoDano ? [`atq_tipo:${arma.ataqueId}:${arma.tipoDano}`] : []),
  ];
}

/**
 * Como `valorCanal`, mas para uma fonte que responde a vários alvos. O valor
 * SEM alvo (que vale para todos) entra uma vez só, e os direcionados somam.
 */
export function valorCanalEscopos(res, canal, escopos = []) {
  const dir = res?.porAlvo?.[canal] || {};
  const direto = escopos.reduce((s, e) => s + (dir[e] || 0), res?.porCanal?.[canal] || 0);
  // O alvo com "ou" entra UMA vez, por mais partes que a linha tenha.
  let comOu = 0;
  for (const [alvo, valor] of Object.entries(dir)) {
    if (!escopos.includes(alvo) && casaAlvoComOu(alvo, escopos)) comOu += valor || 0;
  }
  return direto + comOu;
}

/**
 * O `escopoLinha` de um efeito casa com a LINHA de dano que responde a `escopos`?
 * Hoje só o `dadosNomeados` o usa: o total do canal soma todos os dados do
 * tamanho, e quem monta a linha tira o que não casa (ver `monta` em
 * afty-pericias.js). Efeito sem escopo vale em toda linha. Aceita `a|b` como o
 * alvo dos leitores por escopo.
 */
export function casaEscopoDaLinha(escopoLinha, escopos = []) {
  if (!escopoLinha) return true;
  return String(escopoLinha).split("|").some((parte) => escopos.includes(parte.trim()));
}

/* ------------------------------------------------------------ */
/* A TROCA DO ATRIBUTO DO ATAQUE (canal `ataqueAtributo`)       */
/* ------------------------------------------------------------ */
/**
 * Os atributos que o canal libera SEM recorte de arma: valem no Corpo a Corpo, na Distância e em toda linha de dano. O efeito
 * com `escopoLinha` fica de fora daqui.
 */
export function atributosDeAtaqueDoMotor(res, chaves = []) {
  return chaves.filter((k) => {
    const presos = detalhesDoCanal(res, "ataqueAtributo", k).filter((d) => d.alvo === k && d.escopoLinha)
      .reduce((s, d) => s + d.valor, 0);
    return (res ? valorCanal(res, "ataqueAtributo", k) : 0) - presos > 0;
  });
}

/**
 * Os atributos que o canal libera SÓ numa linha de arma que responde ao `escopoLinha` do efeito (P7, Esgrima Amaldiçoada):
 * `[{ attr, fonte }]`. Quem chama escolhe o de maior modificador, porque a regra é "você pode".
 */
export function atributosDeAtaqueDaLinha(res, chaves = [], escopos = []) {
  return chaves.flatMap((k) => detalhesDoCanal(res, "ataqueAtributo", k)
    .filter((d) => d.alvo === k && d.escopoLinha && d.valor > 0 && casaEscopoDaLinha(d.escopoLinha, escopos))
    .slice(0, 1)
    .map((d) => ({ attr: k, fonte: d.nome })));
}

/** O alvo `a|b` casa com a linha que responde a qualquer uma das partes. */
function casaAlvoComOu(alvo, escopos) {
  return typeof alvo === "string" && alvo.includes("|")
    && alvo.split("|").some((parte) => escopos.includes(parte.trim()));
}

/**
 * O perdedor do pool exclusivo fica em `detalhes` para o hover poder mostrá-lo,
 * mas ele NÃO entrou em `porCanal`. Por isso os dois leitores abaixo o escondem
 * por padrão: quem só quer exibir a fonte pede `incluirSuplantados`, e quem SOMA
 * o que leu (as faces do dado de regeneração, os dados de dano) fica protegido
 * de contar um número que a regra já descartou.
 */
const contaNoTotal = (d, incluirSuplantados) => incluirSuplantados || !d.suplantado;

/** Irmão do `detalhesDoCanal` para vários alvos, sem repetir o mesmo efeito. */
/* ============================================================ */
/* O CUSTO EM PE DE UM GASTO                                     */
/* ============================================================ */
/**
 * Os cinco gastos em PE que a ficha calcula, e que o canal `custoPE` sabe
 * mirar. Uma redução SEM alvo vale para os cinco.
 *
 * ⚠ Lista fechada de propósito: gasto novo entra aqui e obriga quem o criou a
 * dizer se a redução ampla o alcança. O contrário (aceitar qualquer palavra)
 * deixaria um alvo escrito errado virar redução que nunca acontece, calada.
 */
export const CUSTOS_PE = [
  { value: "feitico",   label: "Feitiço" },
  { value: "dominio",   label: "Domínio" },
  { value: "estilo",    label: "Estilo das Sombras" },
  { value: "invocacao", label: "Invocação" },
  { value: "aptidao",   label: "Aptidão" },
];

/* Um RECORTE do gasto de Feitiço, e não um sexto gasto (P7, 2026-11-28, Feiticeiro Branco: "Seus Feitiços de cura custam 1 PE a
   menos"). O Feitiço Curativo lê este alvo E o `feitico`, e a redução sem alvo entra uma vez só. Fora dos cinco, o seletor do
   criador não o lista: hoje quem o escreve é o catálogo ou o JSON de um Addon. */
export const CUSTO_PE_FEITICO_DE_CURA = "feiticoCura";

const CUSTO_PE_OK = new Set([...CUSTOS_PE.map((c) => c.value), CUSTO_PE_FEITICO_DE_CURA]);

/** O alvo de custo é conhecido? O validador de conteúdo usa. */
export const custoPeValido = (alvo) => alvo == null || CUSTO_PE_OK.has(alvo);

/** Reduções gerais que não acumulam disputam com as demais reduções gerais. */
export function detalhesDeCustoPe(efeitos, escopo = null) {
  // `escopo` é um alvo, ou uma lista deles (o Feitiço de Cura responde por dois).
  const fontes = detalhesDoCanalEscopos(efeitos, "custoPE", [escopo].flat().filter(Boolean));
  const especiais = fontes.filter((f) => f.naoAcumulaReducaoGeral && f.valor > 0);
  if (!especiais.length) return fontes;
  const melhor = especiais.reduce((a, b) => a.valor >= b.valor ? a : b);
  const gerais = fontes.filter((f) => !f.alvo && !f.naoAcumulaReducaoGeral && f.valor > 0);
  const valorGeral = gerais.reduce((s, f) => s + f.valor, 0);
  return fontes.filter((f) => {
    if (f.naoAcumulaReducaoGeral && f.valor > 0) return valorGeral < melhor.valor && f === melhor;
    if (!f.alvo && f.valor > 0) return valorGeral >= melhor.valor;
    return true;
  });
}

/**
 * O custo em PE de UM gasto, já com as reduções do canal `custoPE`.
 *
 * `escopo` diz QUAL gasto é este, e uma redução sem alvo vale para todos.
 * Devolve o valor final, a base e as parcelas, no formato que o hover de fontes
 * come.
 *
 * ⚠ O PISO DE 1 PE VALE POR GASTO, e não no fim de uma soma. Dois gastos de 1 PE
 * com redução 5 custam 1 cada, e não zero. É o que a nota do canal promete e o
 * que o Feitiço já fazia antes de o canal ter alcance.
 *
 * ⚠ BASE ZERO CONTINUA ZERO. O que não custa PE não passa a custar 1 por causa
 * do piso: quem não gasta não gasta.
 *
 * ⚠ VALOR NEGATIVO É AUMENTO (2026-09-21, condição Condenado: "o custo em PE de
 * todas as suas habilidades aumentado em 1"). Ele entra DEPOIS do piso, e não na
 * mesma soma das reduções: um gasto de 3 com redução 5 fica em 1 pelo piso, e o
 * Condenado leva a 2. Somado antes, o piso comeria o aumento calado. Nas
 * `partes` ele vem com o sinal do canal (negativo), igual às reduções.
 */
export function custoEmPe(base, efeitos, escopo = null) {
  const bruto = Math.max(0, Math.trunc(Number(base) || 0));
  const partes = detalhesDeCustoPe(efeitos, escopo)
    .map((d) => ({ label: d.nome, valor: Math.trunc(Number(d.valor) || 0) }))
    .filter((p) => p.valor !== 0);
  const reducao = partes.filter((p) => p.valor > 0).reduce((soma, p) => soma + p.valor, 0);
  const aumento = partes.filter((p) => p.valor < 0).reduce((soma, p) => soma - p.valor, 0);
  return {
    base: bruto,
    reducao,
    aumento,
    partes,
    valor: bruto > 0 ? Math.max(CUSTO_PE_MINIMO, bruto - reducao) + aumento : 0,
  };
}

export function detalhesDoCanalEscopos(res, canal, escopos = [], incluirSuplantados = false) {
  const alvo = new Set(escopos);
  return (res?.detalhes || []).filter(
    (d) => d.canal === canal
      && (d.alvo == null || alvo.has(d.alvo) || casaAlvoComOu(d.alvo, escopos))
      && contaNoTotal(d, incluirSuplantados),
  );
}

/**
 * Os efeitos que caíram num canal (e opcionalmente num alvo), um por FONTE.
 * É o que alimenta o hover que mostra de onde vem cada parcela de um valor.
 * Inclui os sem alvo, que valem para todos os alvos daquele canal.
 */
export function detalhesDoCanal(res, canal, alvo = null, incluirSuplantados = false) {
  return (res?.detalhes || []).filter(
    (d) => d.canal === canal && (d.alvo == null || d.alvo === alvo) && contaNoTotal(d, incluirSuplantados),
  );
}

/* ============================================================ */
/* VALIDADOR                                                     */
/* ============================================================ */

/**
 * Confere um mapa de efeitos contra o catálogo de canais. Rodar a cada leva de
 * conteúdo: erro de canal só apareceria em runtime, e calado.
 */
export function validarMapaEfeitos(mapa, nomeDoMapa = "efeitos") {
  const problemas = [];
  for (const [id, efs] of Object.entries(mapa || {})) {
    if (!Array.isArray(efs) || !efs.length) {
      problemas.push(`${nomeDoMapa}: ${id} sem efeitos`);
      continue;
    }
    for (const e of efs) {
      const canal = CANAL_BY_ID[e?.canal];
      if (!canal) { problemas.push(`${nomeDoMapa}: ${id} usa canal inexistente "${e?.canal}"`); continue; }
      if (!e.expr) problemas.push(`${nomeDoMapa}: ${id} sem expr no canal ${e.canal}`);
      if (e.alvo && !canal.alvo) problemas.push(`${nomeDoMapa}: ${id} passa alvo num canal sem destino (${e.canal})`);
      if (e.furaTeto && !canal.aceitaFuraTeto) {
        problemas.push(`${nomeDoMapa}: ${id} marca furaTeto num canal que não aceita (${e.canal})`);
      }
      if (e.furaTeto && !FURA_TETO_PERMITIDO.includes(id)) {
        problemas.push(`${nomeDoMapa}: ${id} marca furaTeto, e só ${FURA_TETO_PERMITIDO.join(", ")} pode passar de 30`);
      }
      if (e.semCredito && !canal.aceitaSemCredito) {
        problemas.push(`${nomeDoMapa}: ${id} marca semCredito num canal que não aceita (${e.canal})`);
      }
      /* ⚠ O PORTÃO DO UPGRADE GRÁTIS. Uma concessão de faixa cuja expressão lê a
         faixa da PRÓPRIA ficha (`prof_x`, `prof_tr_x`) é a família do "Caso já
         seja": ela só cresce porque o jogador pagou, e creditá-la devolveria a
         vaga que a fez crescer. Quem escreve uma dessas TEM de dizer se credita,
         porque esquecer dá mestre de graça e sem sintoma nenhum na tela. */
      if (canal.aceitaSemCredito && !e.semCredito && /(^|[^a-z_])prof_(tr_)?[a-z]/.test(e.expr || "")) {
        problemas.push(
          `${nomeDoMapa}: ${id} concede faixa lendo a faixa da própria ficha e não diz se credita. `
          + `Ponha semCredito: true (é o caso do "Caso já seja") ou tire o prof_ da expressão`,
        );
      }
      if (e.duracao && e.duracao !== "permanente" && e.duracao !== "temporaria") {
        problemas.push(`${nomeDoMapa}: ${id} tem duracao inválida "${e.duracao}"`);
      }
      // Família errada faria o efeito cair no pool sem disputar com ninguém, o
      // que é pior que não marcar nada: ele sairia da soma e não voltaria.
      if (e.exclusivo && !FAMILIA_EXCLUSIVA_BY_ID[e.exclusivo]) {
        problemas.push(`${nomeDoMapa}: ${id} marca a família exclusiva "${e.exclusivo}", que não existe`);
      }
      // Variável adiada vira ZERO calado dentro da expressão, então é erro de
      // conteúdo, não de runtime. Pegar aqui.
      for (const v of VARS_ADIADAS) {
        const re = new RegExp(`\\b${v}\\b`);
        if (re.test(e.expr || "") || re.test(e.quando || "")) {
          problemas.push(`${nomeDoMapa}: ${id} usa "${v}", que o contexto da criatura ainda não expõe`);
        }
      }
      // Estado de combate escrito errado também vira ZERO calado, e aí a
      // habilidade simplesmente nunca liga. O risco mora nos nomes DERIVADOS
      // das opções (`armas_absolutas_defesa`), que ninguém escreve à mão duas
      // vezes igual: qualquer identificador que comece por um estado conhecido
      // tem de ser um estado conhecido inteiro.
      for (const texto of [e.expr, e.quando]) {
        for (const ident of String(texto || "").match(/\b[a-z][a-z0-9_]*\b/g) || []) {
          if (COMBATE_VARS.includes(ident)) continue;
          if (COMBATE_VARS.some((v) => ident.startsWith(`${v}_`))) {
            problemas.push(`${nomeDoMapa}: ${id} usa "${ident}", que não é um estado de combate`);
          }
        }
      }
    }
  }
  return problemas;
}

