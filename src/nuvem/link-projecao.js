/* Fichas por Link, a PROJEÇÃO (etapa 0, 2026-12-02). Guia: docs/fichas-por-link.md.

   FOLHA, zero imports: a página do visitante e o assert a leem sem puxar o motor.
   Por ser folha, os códigos de recusa e a versão do contrato estão escritos aqui
   como texto, e o asserts/t-link-projecao.mjs prende cada cópia ao link-contrato.js.

   ⚠ REGRA ESCRITA DUAS VEZES. Quem manda é o BANCO: `ler_ficha_por_link` (etapa 1,
   supabase/migrations/<data>_fichas_por_link.sql) corta a ficha antes de ela sair.
   Este arquivo é o espelho, para o assert e para a tela do dono saber o que o
   visitante recebe. Os casos de asserts/link-projecao-casos.json provam os dois:
   este pelo t-link-projecao.mjs, o SQL pela prova PGlite (supabase/prova-links-pglite.mjs).
   Mudou CAMPOS_SAEM aqui, muda a lista no SQL, e o contrário.

   A projeção é REMOÇÃO de chaves de topo: tudo que não está em CAMPOS_SAEM viaja.
   Por isso todo campo de topo conhecido tem classe, e o assert falha quando surge
   um novo sem classe (o portão de classificação). */

const VERSAO = 1; // = VERSAO_CONTRATO de link-contrato.js
const TIPO_NAO_SUPORTADO = "link_tipo_nao_suportado"; // = ERROS.TIPO_NAO_SUPORTADO
const FICHA_AUSENTE = "link_ficha_ausente"; // = ERROS.FICHA_AUSENTE
const TOKEN = /^[A-Za-z0-9_-]{43}$/; // = REGEX_TOKEN

/* O rulesVersion de cada inventário elegível quando a ficha não grava o seu (D1).
   Espelha o INVENTARIOS de src/home/comunidade/comunidade-conteudo.js e o
   `defaultRulesVersion` que o src/App.jsx passa ao useCreatureStorage. */
export const PADRAO_DO_INVENTARIO = Object.freeze({
  fm_creatures_player_v1: "player",
  fm_creatures_afty_v1: "afty",
  fm_creatures_eradeouro_v1: "afty",
  fm_creatures_eclesiastes_v1: "afty",
});

const VERSOES = Object.freeze(["player", "afty"]); // = VERSOES_ACEITAS

/* O que SAI do link. Motivo e prova de cada um na tabela do guia.
   Os dez primeiros foram fechados antes da etapa 0. Os três últimos:
   `buffsSessao` e `imitacaoAtivarAoSalvar` nunca são gravados de propósito (o
   primeiro é a sessão que a Ficha injeta na hora de derivar, D2, o segundo o
   criador apaga antes de gravar), e saem se uma ficha antiga os trouxer.
   `pacotesRecebidos` é PROVISÓRIO (pergunta 1 ao autor, 2026-12-02): traz o nome
   dos personagens de outros jogadores, o derive não o lê e, sem a sessão, nada
   dele está ativo. Sai até o autor decidir. */
export const CAMPOS_SAEM = Object.freeze([
  "id",
  "folderId",
  "createdAt",
  "updatedAt",
  "editLog",
  "isBuiltIn",
  "isTemplate",
  "narratorNotes",
  "combatState",
  "combate",
  "buffsSessao",
  "imitacaoAtivarAoSalvar",
  "pacotesRecebidos",
]);

/* O que VAI, para o portão do assert. Não é lista branca: a projeção não a lê. */
export const CAMPOS_VAO = Object.freeze([
  // identidade e regra
  "system", "rulesVersion", "name", "mesa", "edicaoDeRegras", "regimeAlma",
  // retrato e tema (D3)
  "portraitUrl", "portraitFocus", "aparencia", "preferenciasFicha",
  // núcleo e atributos
  "core", "alma", "qntPE", "attrMethod", "attrLimite", "attributes", "attrNivel",
  // perícias e testes
  "pericias", "periciasOrdem", "periciasPersonalizadas", "periciaOficio", "periciaOficios", "periciasOficiosExtras",
  "periciaAtributoManual", "periciasBonus", "periciaAtributo", "resistenciasProf", "trDaClasse", "trSegundo", "trAtributoManual",
  // ataque e defesa
  "ataquesProf", "ataqueFineza", "ataqueBasicoId", "ataqueAtributoManual", "armasDedicadas", "defesasDano",
  "tecnicasCombate", "talentosConfig",
  // economia e progresso do personagem
  "catarse", "carteira", "espinho", "forjas", "producoes", "vestigios",
  // equipamento
  "equipamentos", "armasCustom", "itensCustoCriados", "revestimentosCriados", "escudosCriados", "acessoriosUnicos",
  // classes, habilidades e feitiços
  "especializacoes", "especializacaoConfig", "feiticos", "feiticosEcl", "reducoesCustoFeitico", "estilosSombra",
  "estiloFuncionamento", "estilosDoPacote", "habilidadesGerais", "focosLivres", "habilidades", "escolhasHabilidade",
  "escolhasTalento", "talentos", "imitacaoAprendidas", "feiticosVinculados",
  // invocações
  "invocacoes", "origemContadores", "hordas", "quimeras", "multiplosNucleos", "servosGuerra",
  // origem, aptidões e treinos
  "fundamentosPerdidos", "aptidoes", "aptidoesAmaldicoadas", "aptidaoOpcoes", "aptidaoOpcoesRepetidas", "aptidoesExcedentes",
  "armasDaOrigem", "dominios", "dominioAtivoId", "treinamentos", "treinamentoAlvos", "treinamentoEscolhas",
  "treinoEscolhaFeiticos", "votos", "pacto", "modificacoesCorporais", "tita", "caracteristicasAmaldicoadas",
  "caracteristicasAmaldicoadasAlvos", "treinosEspeciais", "treinoEspecialProgresso", "focosBonus", "bloodfeast",
  // números escolhidos e alto nível
  "statOverrides", "formulaOverrides", "melhoriasSuperiores", "habilidadesLendarias", "escolhasAltoNivel",
  // recurso próprio, marcas e addons (D4)
  "recursoProprio", "primeiroKokusen", "addons", "addonAjustes", "pacotesAliados",
  // cofre trancado: o blob cifrado viaja intacto
  "cofre",
  // retrato dos derivados para listas, sem dado novo
  "stats",
]);

const SAEM = new Set(CAMPOS_SAEM);
const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/** O rulesVersion que vale: o gravado ou, ausente ou null, o padrão do inventário. Qualquer outro valor vale como está. */
export function versaoResolvida(chave, ficha) {
  const gravada = ehObjeto(ficha) ? ficha.rulesVersion : undefined;
  if (gravada != null) return gravada;
  return Object.hasOwn(PADRAO_DO_INVENTARIO, chave) ? PADRAO_DO_INVENTARIO[chave] : null;
}

/* Só `false`, `null` ou a ausência deixam passar. `true`, "true" e 1 barram:
   na dúvida, a ficha não sai. */
const marcaLivre = (v) => v === undefined || v === null || v === false;

/** Esta ficha pode ter link? `{ ok: true }` ou `{ ok: false, motivo }`, com `motivo` em ERROS. */
export function fichaCompartilhavel(chave, ficha) {
  if (!ehObjeto(ficha)) return { ok: false, motivo: FICHA_AUSENTE };
  if (!Object.hasOwn(PADRAO_DO_INVENTARIO, chave)) return { ok: false, motivo: TIPO_NAO_SUPORTADO };
  if (!marcaLivre(ficha.isTemplate) || !marcaLivre(ficha.isBuiltIn)) return { ok: false, motivo: TIPO_NAO_SUPORTADO };
  if (!VERSOES.includes(versaoResolvida(chave, ficha))) return { ok: false, motivo: TIPO_NAO_SUPORTADO };
  return { ok: true };
}

/** A cópia rasa que o visitante recebe: sem CAMPOS_SAEM e com o rulesVersion resolvido quando falta. Nunca muta a entrada. */
export function projetarFicha(chave, dados) {
  if (!ehObjeto(dados)) return null;
  const copia = {};
  for (const k of Object.keys(dados)) if (!SAEM.has(k)) copia[k] = dados[k];
  if (dados.rulesVersion == null) {
    const padrao = versaoResolvida(chave, dados);
    if (padrao != null) copia.rulesVersion = padrao;
  }
  return copia;
}

/* A hora no formato único do contrato: ISO 8601 em UTC, milissegundos e "Z"
   ("2026-12-01T12:00:00.000Z"). O SQL produz o mesmo com
   to_char(atualizado_em at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"').
   Os dois CORTAM os microssegundos, nenhum arredonda. */
export function horaDoContrato(valor) {
  const ms = typeof valor === "string" || typeof valor === "number" ? Date.parse(valor) : NaN;
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

/**
 * O que `ler_ficha_por_link(pedido)` devolve, dado o estado do link e a linha de
 * `public.fichas` para onde ele aponta. `null` em QUALQUER recusa (D9).
 *   pedido: o token da URL.
 *   link:   `{ estado: "ativo" | "revogado" | "ausente", token }` ou null.
 *   linha:  `{ chave, id, dados, apagado, atualizado_em }` ou null.
 */
export function respostaDeLeitura({ pedido, link, linha } = {}) {
  if (typeof pedido !== "string" || !TOKEN.test(pedido)) return null;
  if (!ehObjeto(link) || link.estado !== "ativo" || link.token !== pedido) return null;
  if (!ehObjeto(linha) || linha.apagado === true || !ehObjeto(linha.dados)) return null;
  if (!fichaCompartilhavel(linha.chave, linha.dados).ok) return null;
  const atualizadoEm = horaDoContrato(linha.atualizado_em);
  if (atualizadoEm == null) return null;
  return { versao: VERSAO, atualizadoEm, ficha: projetarFicha(linha.chave, linha.dados) };
}
