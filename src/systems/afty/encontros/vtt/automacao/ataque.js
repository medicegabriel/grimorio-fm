/* VTT dos Encontros, AUTOMAÇÃO: ataque, crítico, TR, dano por tipo, RD, cura, custos e buffs em aliados (seção 2.9).
   Tarefa T-40, 2026-12-09. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 1.6, 2.9 e 4.4 (C-19), e DR-18.

   Registra sete itens do catálogo (./catalogo.js): ataqueContraDefesa, critico, trDoAlvo, danoPorTipo, danoECura,
   custosDePe e buffsEmAliados. Nenhum número de regra mora aqui: cada item chama o motor dono dele. O tipo do dano entre as
   edições (DR-18) é traduzido sempre, dentro do dano: não é item nem tem modo (autor, 2026-12-22).
   - Acerto, desastre, cobertura, flanco e camuflagem: `resolveAtaque` do CL1 (`ficha/ficha-ataque.js`), com a Defesa lida do
     derivado do alvo (o `defesa` do Afty, o `stats.defesa` ao vivo da 2.5.2). As duas edições seguem o mesmo Livro 2.5.2
     (p.279, p.294, p.295 e p.307), e é a mesma conta.
   - TR: `resolveTR` do CL1, com a rolagem do alvo.
   - Crítico e Raio Negro: DENTRO da rolagem de dano (`rolarDano` de `ficha/ficha-rolagem.js`, dados critáveis vezes o
     multiplicador do grupo, Raio Negro com mais 50% à parte). O item só lê as marcas da rolagem e confere que ela bate com o
     ataque. Na 2.5.2, o crítico rola os dados de dano duas vezes e soma os modificadores uma vez (Livro p.307, fonte de SHA-256
     1d0713d52c818a9ab9f47b883d9887a0d227d174d30ffcce358874669a7a733a), que é o `rolarDano` com os grupos da notação.
   - Dano por tipo no alvo do Afty: `preparaDanoRecebido` do CL1 (Imunidade, metade do TR, Resistência, Vulnerabilidade e RD
     do tipo, na ordem da p.309 e da p.365). A operação sai com o valor JÁ reduzido e SEM `tipoDano`, para o `aplicarDano` do
     Afty não abater a RD do Eclesiastes de novo.
   - Dano no alvo da 2.5.2: as Resistências, Imunidades e Vulnerabilidades da ficha (`snapshot.defenses`) pela mesma conta do
     CL1 (`calculaDanoRecebido`), ANTES da RD (autor, 2026-12-09: Resistência é metade, Imunidade anula, Vulnerabilidade é 1,5x,
     o nível da entrada não muda a conta). Depois a RD Geral e a Guarda pelo próprio verbo `aplicarDano` do `m252` (o
     `setVital` do painel). A operação sai com o valor ANTES da RD, e `rdAplicada` só informa (`motor252.rdAntesDoDano`). Uma RD
     por alvo, num lugar só. A Imunidade a Condições (`condicoesImunes`) só vale para condição, nunca para o dano.
   - Dano sem tipo: só a RD Geral, com o aviso Sem Tipo de Dano (autor, 2026-12-09).
   - Raio Negro, nas duas edições a conta do Afty (autor, 2026-12-09): o gatilho de ficha-conteudo-combate.js:245-247 (corpo a
     corpo, a Aptidão, o natural 20, ou 19 com Abençoado pelas Faíscas Negras), os dados critáveis com mais a metade
     (`rolarDano` no modo "raio_negro") e, no alvo, sem Resistência e sem RD (:255-260, Livro p.192). Na 2.5.2 a RD Irredutível
     fica: o Raio Negro não a atravessa (autor, 2026-12-09).
   - Condições do uso: entram na FALHA do TR do alvo, como o veneno do Afty (ficha-itens-especiais.js:166, `aoFalhar`), pelo
     item TR do Alvo (autor, 2026-12-09: "mesma coisa que Afty e Player"). Uso com condição e sem TR fica com o aviso Condição
     Sem TR. O nome cruza as edições pela tabela explícita `CONDICAO_252_PARA_AFTY`, e a Imunidade a Condições do alvo da
     2.5.2 barra a condição com aviso. A condição leva `aplicadorId` de quem atacou: a duração desce no fim do turno dele
     (autor, 2026-12-22). A da Ação da 2.5.2 num alvo do Afty segue a regra da 2.5.2: 1 rodada, menos as permanentes, que
     entram sem duração (autor, 2026-12-22).
   - Custos de PE: pelo verbo `gastarPe` do motor do atacante (cobrança manual do CL1 por padrão, por isso o item nasce Manual).

   O ITEM NÃO SORTEIA (contrato de ./registro.js). As rolagens chegam prontas em `contexto.rolagens`, e as funções `rolar*`
   abaixo são para a TELA: na 2.5.2 elas usam `ui/rolagem-252.js` (`rolarPedido252`), o mesmo rolador da ficha da criatura.

   UM PASSO POR ALVO. `entrada.alvos` traz um id, e `contexto.alvo` o combatente dele. Área em Vários Alvos (T-39) abre um
   passo por alvo.

   O CONTEXTO, que a tela monta e o registro repassa:
     atacante  { id, motor, derivado, estado }
     alvo      { id, motor, derivado, estado }
     uso       a forma de `usoDaAcao252` (Ação da 2.5.2) ou a mesma forma vinda da linha da Ficha do Afty:
               { motor, rotulo, ataque: { bonus, margem, categoria } | null, tr: { cd, tipo, efeito } | null,
                 dano: { notacao? | grupos?, fixo?, tipo, cura?, externa?, modo? } | null, custoPe: número | null,
                 efeitosAlvo?: [efeitos JSON de ficha/efeito-em-aliado.js], raioNegro?: { limiar } | null,
                 condicoes?: [{ nome, forca?, rodadas?, sangramento? }] }
               `ataque.categoria` é "corpo", "distancia" ou null (desconhecida)
     rolagens  { ataque, dano, tr, camuflagemD10 }: o ataque e o dano do atacante, o TR do alvo
     posicao   { cobertura, camuflagem, flanqueado, ajusteDefesa } (T-41 sugere, a mesa confirma). `ajusteDefesa` é só o
               ajuste à mão da mesa: o bônus da cobertura e o -2 do flanco entram UMA vez, pelo `resolveAtaque`, e quem
               monta a posição (./ataque-no-mapa.js) nunca soma esses bônus no ajuste.
     desempate a escolha da mesa para defesas em conflito ("imune", "resistente", "vulneravel", "nenhum")
     acertou   true ou false quando Rolar Contra a Defesa está Manual e a mesa disse o resultado
     trResultado "sucesso" ou "falha" quando o TR do Alvo está Manual e a mesa disse o resultado
     valorFinal o dano final digitado (Dano por Tipo Manual ou Assumir), que Dano e Cura Aplicados usa como está

   As operações do resultado são INTENÇÕES (`{ tipo, alvo, entrada }`): o delta é medido na hora de aplicar, por
   `operarPassoDeAutomacao` de encontros/operacoes.js, contra o estado daquela hora.

   COBERTURA NO TR E COBERTURA TOTAL (T-41, autor 2026-12-21). A cobertura soma +2 (Meia) ou +4 (Três Quartos) ao TR de
   Reflexos do alvo (Livro p.294), dentro de `resolverOTR`, sobre o total que a rolagem do alvo trouxe. Com Cobertura Total o
   alvo "não pode ser alvo direto de ataques ou efeitos" (p.294): todo item que age sobre o alvo de um uso de alvo único devolve
   o aviso Cobertura Total Impede o Ataque SEM operação (não é Manual: não há o que a mesa aplicar à mão). Uso em área
   (`uso.area`) segue a DR-17 e não bloqueia aqui.

   DANO NO ALVO DO AFTY PELA ENTRADA COMPLETA (T-46, autor 2026-12-21). A operação `dano` leva `entrada.recebido`, a entrada
   crua do CL1 (`aplicaDanoRecebido`: Concentração, Fúria, primeiro acerto, Durão, Sequência), e `entrada.valor` é só a prévia.
   Com Raio Negro, `recebido.removeResistencia` diz ao motor para tirar o estado Resistente do tipo antes da conta, como a
   Ficha faz (ficha-conteudo-combate.js, `estados` sem "resistente"). Perda de Vida é a operação `perdaDeVida`.

   ⚠ A C-19 não tem campo para acerto ou erro, nem para o sucesso do TR: eles saem em `avisos` (Acertou, Errou, Desastre,
   Sucesso no TR, Falha no TR). Ver docs/a-fazer.md. */

/* O motor entra PRIMEIRO, pela mesma porta do modelo e das operações (o afty-derive resolve o ciclo). */
import { motorDe, motor252 } from "../../motores/index";
import { PERMANENT_CONDITIONS } from "../../motores/m252-vital";
import { resolveAtaque, resolveTR, COBERTURA } from "../../../ficha/ficha-ataque";
import { preparaDanoRecebido, calculaDanoRecebido } from "../../../ficha/ficha-dano-recebido";
import { rolarTeste, rolarDano } from "../../../ficha/ficha-rolagem";
import { rolarPedido252, gruposDaNotacao } from "../../../ui/rolagem-252";
import { registrarItem } from "./registro.js";

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const ehInteiro = (v) => Number.isInteger(v);
const inteiroPositivo = (v) => Math.max(0, Math.trunc(Number(v) || 0));

/* ============================================================ */
/* DR-18: A TABELA DE EQUIVALÊNCIA DOS TIPOS DE DANO             */
/* ============================================================ */

/* As chaves do Afty são as de `TIPOS_DANO` (afty-equipamentos.js:280), as do livro (sumário p.315). As da 2.5.2 são as de
   `DAMAGE_TYPE_LABELS` (components/fm-action-calc.js:64-75), com acento, mais as antigas que ela ainda aceita. A tabela é
   explícita de propósito (DR-18, autor 2026-12-08): par que falta não é deduzido, vira Manual com o aviso Tipo Sem Equivalente. */
export const TIPO_AFTY_PARA_252 = Object.freeze({
  ct: "cortante", im: "impacto", pf: "perfurante",
  acido: "ácido", congelante: "congelante", chocante: "chocante", queimante: "queimante", sonico: "sônico",
  alma: "alma", energia_reversa: "energia reversa", energetico: "energético", psiquico: "psíquico", radiante: "radiante",
  necrotico: "necrótico", venenoso: "venenoso",
});
export const TIPO_252_PARA_AFTY = Object.freeze({
  ...Object.fromEntries(Object.entries(TIPO_AFTY_PARA_252).map(([a, b]) => [b, a])),
  // As chaves antigas que a 2.5.2 ainda lê (fm-action-calc.js:73-74).
  psiquico: "psiquico", sonoro: "sonico", corrosivo: "acido", necrotico: "necrotico", energia_amaldicoada: "energia_reversa",
});
export const AVISO_TIPO_SEM_PAR = "Tipo Sem Equivalente";

/**
 * O tipo de dano na chave do motor do alvo. `{ tipo }` (null sem tipo) ou `{ semPar: true }`. No mesmo motor o tipo passa
 * como está. A 2.5.2 grava o tipo como texto livre, então a chave dela é lida em minúsculas e sem espaços nas pontas.
 */
export function tipoNoMotorDoAlvo(tipo, motorDoAtacante, motorDoAlvo) {
  if (tipo == null || tipo === "") return { tipo: null };
  if (typeof tipo !== "string") return { semPar: true };
  if (motorDoAtacante === motorDoAlvo) return { tipo };
  if (motorDoAtacante === "252" && motorDoAlvo === "afty") {
    const par = TIPO_252_PARA_AFTY[tipo.trim().toLowerCase()];
    return Object.hasOwn(TIPO_252_PARA_AFTY, tipo.trim().toLowerCase()) ? { tipo: par } : { semPar: true };
  }
  if (motorDoAtacante === "afty" && motorDoAlvo === "252") {
    return Object.hasOwn(TIPO_AFTY_PARA_252, tipo) ? { tipo: TIPO_AFTY_PARA_252[tipo] } : { semPar: true };
  }
  return { semPar: true };
}

/* ============================================================ */
/* AS CONDIÇÕES ENTRE AS EDIÇÕES                                 */
/* ============================================================ */

/* As da 2.5.2 são as de `CONDITIONS` (components/fm-tables.js:511-516), em minúsculas e sem acento. As do Afty são as de
   `CONDICOES_CATALOGO` (afty-feiticos.js:921-926) mais as especiais (afty-condicoes.js:74). Explícita como a DR-18: o que
   falta (Desarmar e Empurrar da 2.5.2, Indefeso do Afty) vira Manual com o aviso Condição Sem Equivalente. O Sangramento
   muda de forma: a 2.5.2 grava a faixa no nome ("sangramento forte"), o Afty grava `{ nome: "Sangramento", sangramento }`. */
export const CONDICAO_252_PARA_AFTY = Object.freeze({
  abalado: "Abalado", caido: "Caído", desorientado: "Desorientado", desprevenido: "Desprevenido", sofrendo: "Sofrendo",
  agarrado: "Agarrado", amedrontado: "Amedrontado", condenado: "Condenado", confuso: "Confuso", enfeiticado: "Enfeitiçado",
  engasgando: "Engasgando", enjoado: "Enjoado", enredado: "Enredado", envenenado: "Envenenado", lento: "Lento", surdo: "Surdo",
  aterrorizado: "Aterrorizado", cego: "Cego", exposto: "Exposto", fragilizado: "Fragilizado", imovel: "Imóvel",
  invisivel: "Invisível", surpreso: "Surpreso",
  atordoado: "Atordoado", inconsciente: "Inconsciente", paralisado: "Paralisado", desmembramento: "Desmembramento",
});
const FAIXAS_DE_SANGRAMENTO = ["fraco", "medio", "forte", "extremo"];
const FORCAS = ["fraca", "media", "forte", "extrema"];
export const AVISO_CONDICAO_SEM_PAR = "Condição Sem Equivalente";

/**
 * Uma condição do uso (`{ nome, forca?, rodadas?, sangramento? }`) na forma do verbo `condicao` do motor do alvo:
 * `{ name, level }` na 2.5.2 (m252.js, `novaCondicao`), `{ nome, forca?, rodadas?, sangramento? }` no Afty
 * (afty-condicoes.js, `normalizaCondicoes`). Devolve `{ condicao }` ou `{ semPar: true }`.
 */
export function condicaoNoMotorDoAlvo(c, motorDoAtacante, motorDoAlvo) {
  if (!ehObjeto(c) || typeof c.nome !== "string" || !c.nome.trim()) return { semPar: true };
  const nome = c.nome.trim();
  const chave = chaveSolta(nome);
  const forca = FORCAS.includes(c.forca) ? c.forca : null;
  if (motorDoAlvo === "252") {
    if (motorDoAtacante === "252") return { condicao: { name: chave, level: forca } };
    if (motorDoAtacante !== "afty") return { semPar: true };
    if (chave === "sangramento") {
      return FAIXAS_DE_SANGRAMENTO.includes(c.sangramento) ? { condicao: { name: `sangramento ${c.sangramento}`, level: forca } } : { semPar: true };
    }
    const par = Object.keys(CONDICAO_252_PARA_AFTY).find((k) => chaveSolta(CONDICAO_252_PARA_AFTY[k]) === chave);
    return par ? { condicao: { name: par, level: forca } } : { semPar: true };
  }
  if (motorDoAlvo === "afty") {
    const extras = { ...(forca ? { forca } : {}), ...(ehInteiro(c.rodadas) && c.rodadas > 0 ? { rodadas: c.rodadas } : {}) };
    if (motorDoAtacante === "afty") {
      return { condicao: { nome, ...extras, ...(FAIXAS_DE_SANGRAMENTO.includes(c.sangramento) ? { sangramento: c.sangramento } : {}) } };
    }
    if (motorDoAtacante !== "252") return { semPar: true };
    // A duração do painel da 2.5.2 (`novaCondicao`): 1 rodada, e nenhuma nas permanentes.
    const dura = extras.rodadas || PERMANENT_CONDITIONS.has(chave) ? extras : { ...extras, rodadas: 1 };
    const faixa = /^sangramento (fraco|medio|forte|extremo)$/.exec(chave)?.[1];
    if (faixa) return { condicao: { nome: "Sangramento", ...dura, sangramento: faixa } };
    return Object.hasOwn(CONDICAO_252_PARA_AFTY, chave) ? { condicao: { nome: CONDICAO_252_PARA_AFTY[chave], ...dura } } : { semPar: true };
  }
  return { semPar: true };
}

/* ============================================================ */
/* O USO DE UMA AÇÃO DA 2.5.2                                    */
/* ============================================================ */

/* O que o sucesso no TR faz numa Ação da 2.5.2 com dano: "sucesso reduz à metade" (fm-action-calc.js:601 e :609). */
const EFEITO_DO_TR_252 = "metade";

/* O alcance da Ação: `rangeType` "cac" é corpo a corpo (fm-action-calc.js:683). Sem o campo a categoria fica desconhecida. */
const CATEGORIA_DO_ALCANCE_252 = Object.freeze({ cac: "corpo", distancia: "distancia" });

/* O Raio Negro da criatura: a Aptidão Especial `raio_negro` e, com `abencoado_faiscas_negras`, o gatilho no 19
   (components/fm-aptidoes.js:152 e :160, Livro p.192). `null` sem a Aptidão. */
function raioNegroNa252(derivado) {
  const chaves = new Set((derivado?.snapshot?.aptidoesEspeciais ?? []).map((a) => a?.key));
  if (!chaves.has("raio_negro")) return null;
  return { limiar: chaves.has("abencoado_faiscas_negras") ? 19 : 20 };
}

/**
 * Uma Ação da 2.5.2 (como `motor252.acoesAoVivo` a devolve) na forma do `uso`. O que a Ação não tem fica null, e o item que
 * precisa dele cai para Manual. `custoPe` é o `cost` da Ação (o campo de PE do esquema, creature-schema.js:128).
 */
export function usoDaAcao252(acao, derivado = null) {
  if (!ehObjeto(acao)) return null;
  const temDano = acao.attackType !== "suporte" && typeof acao.damage?.roll === "string" && !!gruposDaNotacao(acao.damage.roll);
  return {
    motor: "252",
    id: typeof acao.id === "string" ? acao.id : null,
    rotulo: acao.name ?? "Ação",
    ataque: acao.attackType === "acerto" && Number.isFinite(acao.toHit)
      ? { bonus: acao.toHit, margem: derivado ? motor252.margemDeAtaque(derivado) ?? 20 : 20, categoria: CATEGORIA_DO_ALCANCE_252[acao.rangeType] ?? null } : null,
    tr: acao.attackType?.startsWith("tr_") && Number.isFinite(acao.cd)
      ? { cd: acao.cd, tipo: acao.trType ?? null, efeito: temDano ? EFEITO_DO_TR_252 : "nenhum" } : null,
    dano: temDano ? { notacao: acao.damage.roll, tipo: acao.damage.type ?? null } : null,
    custoPe: Number.isFinite(acao.cost) ? acao.cost : null,
    raioNegro: raioNegroNa252(derivado),
    // As condições da Ação (creature-schema.js:140, `[{ name, level }]`).
    condicoes: (Array.isArray(acao.conditions) ? acao.conditions : [])
      .filter((c) => ehObjeto(c) && typeof c.name === "string" && c.name.trim())
      .map((c) => ({ nome: c.name.trim(), forca: typeof c.level === "string" ? c.level : null })),
  };
}

/* ============================================================ */
/* AS ROLAGENS, PARA A TELA (o item não sorteia)                 */
/* ============================================================ */

/** A jogada de ataque do uso. Na 2.5.2, pelo `rolarPedido252`. No Afty, o `rolarTeste` de ataque da Ficha. */
export function rolarAtaqueDoUso(uso, { modo = "normal" } = {}, rng = Math.random) {
  if (!uso?.ataque) return null;
  const rotulo = `${uso.rotulo} · Acerto`;
  if (uso.motor === "252") return rolarPedido252({ tipo: "teste", rotulo, bonus: uso.ataque.bonus, margem: uso.ataque.margem }, { modo }, rng);
  // Os dados extras de acerto da linha da Ficha (`acertoDados`), como o pedido de Acerto da Ficha (rolagens-acoes.js).
  const dados = Array.isArray(uso.ataque.dados) && uso.ataque.dados.length ? { dados: uso.ataque.dados } : {};
  return rolarTeste({ rotulo, bonus: uso.ataque.bonus, ...dados, margem: uso.ataque.margem ?? 20, modo, tipoTeste: "ataque" }, rng);
}

/**
 * O dano do uso. Na 2.5.2 sem crítico é o `rolarPedido252`. Com crítico é o `rolarDano` com os grupos da notação (todos
 * critáveis, multiplicador 2, o fixo uma vez), a regra da p.307. No Afty, os grupos da linha da Ficha, no modo pedido
 * ("normal", "critico" ou "raio_negro").
 */
export function rolarDanoDoUso(uso, { critico = false, modoDano = null } = {}, rng = Math.random) {
  if (!uso?.dano) return null;
  const rotulo = `${uso.rotulo} · Dano`;
  const tom = uso.dano.cura ? "cura" : "dano";
  const modo = modoDano ?? (critico ? "critico" : "normal");
  if (uso.motor === "252") {
    if (modo === "normal") return rolarPedido252({ tipo: "dano", rotulo, notacao: uso.dano.notacao }, {}, rng);
    // Crítico e Raio Negro (o mesmo modo "raio_negro" do Afty, autor 2026-12-09): todo grupo da notação é critável.
    const lido = gruposDaNotacao(uso.dano.notacao);
    if (!lido) return null;
    return {
      ...rolarDano({ rotulo, grupos: lido.grupos, fixo: lido.fixo, modoDano: modo, detalhe: uso.dano.notacao, tom, detalharDados: true }, rng),
      formula: String(uso.dano.notacao).replace(/\s+/g, ""),
    };
  }
  if (uso.feitico && uso.pedido) return rolarDano({ ...uso.pedido, modoDano: modo, detalharDados: true }, rng);
  if (!Array.isArray(uso.dano.grupos) || !uso.dano.grupos.length) return null;
  return rolarDano({ rotulo, grupos: uso.dano.grupos, fixo: uso.dano.fixo ?? 0, modoDano: modo, tom, detalharDados: true }, rng);
}

/** O TR de um alvo da 2.5.2, pelo bônus e pela margem do painel. `null` quando a ficha não tem aquele teste. */
export function rolarTRDoAlvo252(derivadoAlvo, tipo, { modo = "normal" } = {}, rng = Math.random) {
  const teste = motor252.testeDeResistencia(derivadoAlvo, tipo);
  if (!teste) return null;
  return rolarPedido252({ tipo: "teste", rotulo: teste.rotulo, bonus: teste.bonus, margem: teste.margem }, { modo }, rng);
}

/* A rolagem na forma da C-19 (`{ formula, dados: [{ lados, valor }], total }`), para a `entrada.rolagem` do passo. */
export function rolagemParaPasso(r) {
  if (!ehObjeto(r)) return null;
  return { formula: typeof r.formula === "string" ? r.formula : null, dados: dadosDaRolagem(r), total: ehInteiro(r.total) ? r.total : null };
}

function dadosDaRolagem(r) {
  if (!ehObjeto(r)) return [];
  if (r.tipo === "teste") return (Array.isArray(r.d20) ? r.d20 : []).map((valor) => ({ lados: 20, valor }));
  const valores = Array.isArray(r.dados) ? r.dados : [];
  const grupos = Array.isArray(r.gruposRolados) ? r.gruposRolados : [];
  if (grupos.length && grupos.every((g) => ehInteiro(g.quantidade) && ehInteiro(g.faces))) {
    const lados = grupos.flatMap((g) => Array(g.quantidade).fill(g.faces));
    if (lados.length === valores.length) return valores.map((valor, i) => ({ lados: lados[i], valor }));
  }
  const faces = [...new Set([...String(r.formula ?? "").matchAll(/d(\d+)/g)].map((m) => Number(m[1])))];
  return faces.length === 1 ? valores.map((valor) => ({ lados: faces[0], valor })) : [];
}

/* ============================================================ */
/* AS CONTAS, CADA UMA PELO MOTOR DONO                           */
/* ============================================================ */

const semDado = (aviso, avisos = []) => ({ faltaDado: aviso, avisos });
const alvoDe = (ctx) => (ehObjeto(ctx.contexto?.alvo) ? ctx.contexto.alvo : {});
const atacanteDe = (ctx) => (ehObjeto(ctx.contexto?.atacante) ? ctx.contexto.atacante : {});
const usoDe = (ctx) => (ehObjeto(ctx.contexto?.uso) ? ctx.contexto.uso : null);
const rolagensDe = (ctx) => (ehObjeto(ctx.contexto?.rolagens) ? ctx.contexto.rolagens : {});
const idDoAlvo = (ctx) => alvoDe(ctx).id ?? (Array.isArray(ctx.entrada?.alvos) ? ctx.entrada.alvos[0] : null) ?? null;

/** A Defesa do alvo, lida do derivado do motor dele. */
function defesaDoAlvo(alvo) {
  if (alvo.motor === "252") return Number.isFinite(alvo.derivado?.stats?.defesa) ? alvo.derivado.stats.defesa : null;
  if (alvo.motor === "afty") return Number.isFinite(alvo.derivado?.defesa) ? alvo.derivado.defesa : null;
  return null;
}

/* As listas de `snapshot.defenses` (creature-schema.js:101-110) guardam o tipo como texto, nem sempre a chave do dano
   ("veneno" para "venenoso", "energia_reversa" para "energia reversa"). Os dois lados viram a chave do Afty pela tabela da
   DR-18, sem acento e com "_" lido como espaço, mais o apelido `veneno`. A comparação é exata: tipo que não casa não conta. */
const chaveSolta = (v) => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/_/g, " ").trim().toLowerCase();
const APELIDOS_DE_DEFESA_252 = Object.freeze({ veneno: "venenoso" });
const CHAVE_DO_TIPO = Object.freeze(Object.fromEntries([
  ...Object.keys(TIPO_AFTY_PARA_252).map((k) => [chaveSolta(k), k]),
  ...Object.entries(TIPO_252_PARA_AFTY).map(([k, v]) => [chaveSolta(k), v]),
  ...Object.entries(APELIDOS_DE_DEFESA_252),
]));
const chaveDoTipo = (t) => { const k = chaveSolta(t); return CHAVE_DO_TIPO[k] ?? k; };
const ESTADO_DA_LISTA_252 = Object.freeze({ imunidades: "imune", resistencias: "resistente", vulnerabilidades: "vulneravel" });

/** Os estados do tipo na ficha da 2.5.2, na forma do CL1 (`{ estados, conflito, rd: 0 }`). O nível da entrada não conta. */
function defesaDaFicha252(derivado, tipo) {
  const alvo = tipo ? chaveDoTipo(tipo) : "";
  const defesas = derivado?.snapshot?.defenses ?? {};
  const estados = !alvo ? [] : Object.entries(ESTADO_DA_LISTA_252)
    .filter(([lista]) => (Array.isArray(defesas[lista]) ? defesas[lista] : []).some((d) => chaveDoTipo(d?.tipo) === alvo))
    .map(([, estado]) => estado);
  return { estados, conflito: estados.length > 1, rd: 0 };
}

/* O Raio Negro "ignora qualquer tipo de resistência ou redução de danos" (Livro p.192). No Afty é ficha-conteudo-combate.js:255-260:
   tira o estado Resistente do tipo (Imunidade e Vulnerabilidade ficam) e ignora toda a RD. */
const RD_TODA = Number.MAX_SAFE_INTEGER;
const ajustarDefesa = (defesa, remove, ignora) => {
  if (!defesa) return defesa;
  const estados = (defesa.estados ?? []).filter((e) => !(remove && e === "resistente") && !(ignora && e === "imune"));
  return { ...defesa, estados, conflito: estados.length > 1 };
};
function derivadoAjustado(derivado, tipo, remove, ignora) {
  const defesa = derivado?.defesasDano?.porTipo?.[tipo];
  if (!defesa) return derivado;
  return { ...derivado, defesasDano: { ...derivado.defesasDano, porTipo: { ...derivado.defesasDano.porTipo, [tipo]: ajustarDefesa(defesa, remove, ignora) } } };
}

export const AVISO_SEM_TIPO = "Sem Tipo de Dano";

/** O ataque resolvido pelo CL1: `{ resultado }` ou `{ falta }` com o aviso. */
function resolverOAtaque(ctx) {
  const uso = usoDe(ctx);
  if (!uso?.ataque) return { falta: "Uso Sem Jogada de Ataque" };
  const rolagem = rolagensDe(ctx).ataque;
  if (!ehObjeto(rolagem)) return { falta: "Falta a Rolagem do Ataque" };
  const pos = ehObjeto(ctx.contexto?.posicao) ? ctx.contexto.posicao : {};
  const alvo = alvoDe(ctx);
  const defesa = defesaDoAlvo(alvo);
  const r = resolveAtaque({
    rolagem,
    alvo: { id: alvo.id ?? null, defesa, cobertura: pos.cobertura ?? null, camuflagem: pos.camuflagem ?? null, chanceFalha: pos.chanceFalha, flanqueado: !!pos.flanqueado },
    categoria: uso.ataque.categoria ?? null,
    margem: uso.ataque.margem ?? null,
    criticoPorDefesa: uso.ataque.criticoPorDefesa === true,
    camuflagemD10: rolagensDe(ctx).camuflagemD10 ?? null,
    ajusteDefesa: pos.ajusteDefesa ?? 0,
    atacante: { id: atacanteDe(ctx).id ?? null },
  });
  if (!r.ok) return { falta: r.erro };
  if (r.acertou === null) return { falta: r.pendente === "camuflagem" ? "Falta o d10 da Camuflagem" : "Sem Defesa no Alvo" };
  return { resultado: r };
}

const avisosDoAtaque = (r) => [r.acertou ? "Acertou" : "Errou", ...(r.desastre ? ["Desastre"] : [])];

/** O acerto que vale para o dano: o que a mesa disse (item Manual), senão o do CL1. Uso sem ataque acerta. */
function acertoDoContexto(ctx) {
  if (typeof ctx.contexto?.acertou === "boolean") return { acertou: ctx.contexto.acertou };
  if (!usoDe(ctx)?.ataque) return { acertou: true };
  const a = resolverOAtaque(ctx);
  return a.falta ? { falta: a.falta } : { acertou: a.resultado.acertou, ataque: a.resultado };
}

/** O TR resolvido pelo CL1: `{ resultado }` ou `{ falta }`. */
function resolverOTR(ctx) {
  const uso = usoDe(ctx);
  if (!uso?.tr) return { falta: "Uso Sem TR" };
  const rolagem = rolagensDe(ctx).tr;
  if (!ehObjeto(rolagem)) return { falta: "Falta a Rolagem do TR" };
  const bonus = bonusDeCoberturaNoTR(ctx);
  const r = resolveTR({ cd: uso.tr.cd, rolagem: bonus && ehInteiro(rolagem.total) ? { ...rolagem, total: rolagem.total + bonus } : rolagem });
  return r.ok ? { resultado: bonus ? { ...r, bonusCobertura: bonus } : r } : { falta: r.erro };
}

/* A cobertura confirmada pela mesa no TR de Reflexos (Livro p.294): +2 na Meia, +4 na Três Quartos. Outro TR não muda. */
function bonusDeCoberturaNoTR(ctx) {
  if (usoDe(ctx)?.tr?.tipo !== "reflexos") return 0;
  const cobertura = ehObjeto(ctx.contexto?.posicao) ? ctx.contexto.posicao.cobertura : null;
  return Object.hasOwn(COBERTURA, cobertura ?? "") ? COBERTURA[cobertura] : 0;
}

export const AVISO_COBERTURA_TOTAL = "Cobertura Total Impede o Ataque";

/* Alvo único sob Cobertura Total (p.294): o item devolve o aviso e nenhuma operação. A área fica com a DR-17. */
function bloqueadoPelaCobertura(ctx) {
  const pos = ehObjeto(ctx.contexto?.posicao) ? ctx.contexto.posicao : {};
  return pos.cobertura === "total" && !usoDe(ctx)?.area;
}
const bloqueio = () => ({ resultado: { operacoes: [] }, avisos: [AVISO_COBERTURA_TOTAL] });

/** O TR que vale para o dano, na forma do CL1 (`{ resultado, efeito }`), ou null sem TR. */
function trDoContexto(ctx) {
  const uso = usoDe(ctx);
  if (!uso?.tr) return { tr: null };
  const efeito = uso.tr.efeito ?? "nenhum";
  const dito = ctx.contexto?.trResultado;
  if (dito === "sucesso" || dito === "falha") return { tr: { resultado: dito, efeito } };
  const r = resolverOTR(ctx);
  return r.falta ? { falta: r.falta } : { tr: { resultado: r.resultado.resultado, efeito } };
}

/**
 * O Raio Negro da rolagem de dano, com o gatilho conferido como no Afty (ficha-conteudo-combate.js:245-247): o ataque acertou,
 * é corpo a corpo, o atacante tem a Aptidão e o natural chegou ao limiar. `{ raio }` ou `{ falta }`. Rolagem sem Raio Negro
 * devolve `{ raio: false }`.
 */
function raioNegroDoContexto(ctx, acerto) {
  const dano = rolagensDe(ctx).dano;
  if (!ehObjeto(dano) || dano.raioNegro !== true || !acerto.acertou) return { raio: false };
  const uso = usoDe(ctx);
  if (!uso?.ataque) return { falta: "Raio Negro Sem Ataque" };
  if (!ehInteiro(uso.raioNegro?.limiar)) return { falta: "Raio Negro Sem a Aptidão" };
  if (uso.ataque.categoria == null) return { falta: "Falta o Alcance do Ataque" };
  if (uso.ataque.categoria !== "corpo") return { falta: "Raio Negro Só Corpo a Corpo" };
  const natural = rolagensDe(ctx).ataque?.natural;
  if (!ehInteiro(natural)) return { falta: "Falta a Rolagem do Ataque" };
  if (natural < uso.raioNegro.limiar) return { falta: "Raio Negro Sem o Natural" };
  return { raio: true };
}

const temCondicoes = (uso) => Array.isArray(uso?.condicoes) && uso.condicoes.some(ehObjeto);

/**
 * As condições do uso como operações no alvo. A Imunidade a Condições do alvo da 2.5.2 barra a condição com o aviso Imune a
 * Condição. Condição sem par na outra edição deixa o item Manual. `{ operacoes, avisos }` ou `{ falta }`.
 */
function condicoesNoAlvo(ctx) {
  const uso = usoDe(ctx);
  const alvo = alvoDe(ctx);
  const alvoId = idDoAlvo(ctx);
  if (!temCondicoes(uso)) return { operacoes: [], avisos: [] };
  if (!alvoId) return { falta: "Sem Alvo" };
  const operacoes = [];
  const avisos = [];
  const aplicadorId = atacanteDe(ctx).id;
  for (const c of uso.condicoes.filter(ehObjeto)) {
    const par = condicaoNoMotorDoAlvo(c, uso.motor ?? atacanteDe(ctx).motor, alvo.motor);
    if (par.semPar) return { falta: AVISO_CONDICAO_SEM_PAR };
    if (alvo.motor === "252") {
      if (!alvo.derivado) return { falta: "Ficha sem Cálculo" };
      if (motor252.condicaoImune(alvo.derivado, alvo.estado ?? {}, par.condicao.name)) { avisos.push("Imune a Condição"); continue; }
    }
    operacoes.push({ tipo: "condicao", alvo: alvoId, entrada: { modo: "adicionar", condicao: par.condicao, ...(aplicadorId ? { aplicadorId } : {}) } });
  }
  return { operacoes, avisos: [...new Set(avisos)] };
}

/**
 * O dano que chega ao alvo, pelo motor dele. Devolve `{ tipo, rdAplicada, operacoes, avisos }` ou `{ falta }`.
 * Alvo do Afty: a conta inteira do CL1 e a operação com o valor final. Alvo da 2.5.2: as defesas da ficha e a metade do TR
 * pela mesma conta do CL1, e a operação com o valor antes da RD, que o verbo abate.
 */
function danoNoAlvo(ctx) {
  const uso = usoDe(ctx);
  const alvo = alvoDe(ctx);
  const alvoId = idDoAlvo(ctx);
  if (!uso?.dano) return { falta: "Uso Sem Dano" };
  if (!alvoId) return { falta: "Sem Alvo" };
  const rolagem = rolagensDe(ctx).dano;
  if (!ehObjeto(rolagem) || !ehInteiro(rolagem.total)) return { falta: "Falta a Rolagem do Dano" };
  const acerto = acertoDoContexto(ctx);
  if (acerto.falta) return { falta: acerto.falta };
  if (!acerto.acertou) return { tipo: null, rdAplicada: null, operacoes: [], avisos: ["Errou"] };
  const total = inteiroPositivo(rolagem.total);

  if (uso.dano.cura) {
    return { tipo: null, rdAplicada: null, operacoes: [{ tipo: "cura", alvo: alvoId, entrada: { valor: total, externa: !!uso.dano.externa } }], avisos: [] };
  }
  // Perda de Vida não passa por tipo, TR nem RD: a operação própria (T-46).
  if (uso.dano.modo === "perdaDeVida") return { tipo: null, rdAplicada: null, operacoes: [{ tipo: "perdaDeVida", alvo: alvoId, entrada: { valor: total } }], avisos: [] };

  const tr = trDoContexto(ctx);
  if (tr.falta) return { falta: tr.falta };
  const raio = raioNegroDoContexto(ctx, acerto);
  if (raio.falta) return { falta: raio.falta };
  const remove = raio.raio || uso.feitico?.usoMapa?.removeResistencia;
  const ignora = uso.feitico?.usoMapa?.ignoraImunidade;
  const rdIgnorada = raio.raio ? RD_TODA : uso.feitico?.usoMapa?.ignoraRD ?? 0;
  const par = tipoNoMotorDoAlvo(uso.dano.tipo ?? null, uso.motor ?? atacanteDe(ctx).motor, alvo.motor);
  if (par.semPar) return { falta: AVISO_TIPO_SEM_PAR };
  if (!alvo.derivado) return { falta: "Ficha sem Cálculo" };
  const desempate = ctx.contexto?.desempate ?? null;
  const avisos = par.tipo ? [] : [AVISO_SEM_TIPO];
  const rdDoPasso = (calculo) => { const p = calculo.passos.find((x) => x.id === "reducao"); return p ? p.de - p.para : 0; };

  if (alvo.motor === "afty") {
    if (!par.tipo) {
      // Sem tipo: só a RD Geral (autor, 2026-12-09), pela mesma conta, com a metade do TR antes.
      const calc = calculaDanoRecebido({ total, defesa: { estados: [], rd: inteiroPositivo(alvo.derivado.rdGeral) }, tr: tr.tr, rdIgnorada });
      if (!calc.ok) return { falta: calc.erro };
      return { tipo: null, rdAplicada: rdDoPasso(calc), operacoes: [{ tipo: "dano", alvo: alvoId, entrada: { valor: calc.final } }], avisos };
    }
    const derivado = remove || ignora ? derivadoAjustado(alvo.derivado, par.tipo, remove, ignora) : alvo.derivado;
    const prep = preparaDanoRecebido(derivado, { total, tipo: par.tipo, tr: tr.tr, desempate, rdIgnorada });
    if (!prep.ok) return { falta: prep.erro };
    // A entrada crua do CL1, que o motor do alvo passa ao `aplicaDanoRecebido` (T-46). `valor` é a prévia.
    const ataqueId = uso.ataque ? uso.ataque.id ?? uso.id ?? null : null;
    const recebido = {
      total, tipo: par.tipo, tr: tr.tr, desempate, rdIgnorada, ataqueId, acertou: acerto.acertou,
      ...(remove ? { removeResistencia: true } : {}), ...(ignora ? { ignoraImunidade: true } : {}),
      ...(uso.ataque ? { ataque: { acertou: acerto.acertou, categoria: uso.ataque.categoria ?? null } } : {}),
    };
    const op = prep.modo === "alma"
      ? { tipo: "alma", alvo: alvoId, entrada: { modo: "dano", valor: prep.calculo.final } }
      : { tipo: "dano", alvo: alvoId, entrada: { valor: prep.calculo.final, recebido } };
    return { tipo: par.tipo, rdAplicada: rdDoPasso(prep.calculo), operacoes: [op], avisos };
  }
  if (alvo.motor === "252") {
    // As defesas da ficha ANTES da RD, pela conta do CL1 com RD zero. A RD Geral fica com o verbo.
    const ficha = defesaDaFicha252(alvo.derivado, par.tipo);
    const calc = calculaDanoRecebido({ total, defesa: ajustarDefesa(ficha, remove, ignora), tr: tr.tr, desempate });
    if (!calc.ok) return { falta: calc.erro };
    const valor = calc.final;
    if (par.tipo === "alma") {
      return { tipo: "alma", rdAplicada: 0, operacoes: [{ tipo: "alma", alvo: alvoId, entrada: { modo: "dano", valor } }], avisos };
    }
    const rd = Math.min(valor, motor252.rdAntesDoDano(alvo.estado ?? {}, alvo.derivado, { ignoraRD: rdIgnorada }));
    const entrada = rdIgnorada ? { valor, ignoraRD: rdIgnorada } : { valor };
    return { tipo: par.tipo, rdAplicada: rd, operacoes: [{ tipo: "dano", alvo: alvoId, entrada }], avisos };
  }
  return { falta: "Motor Desconhecido" };
}

/* ============================================================ */
/* OS ITENS                                                      */
/* ============================================================ */

export const ITENS_DO_ATAQUE = Object.freeze({
  ataqueContraDefesa(ctx) {
    if (bloqueadoPelaCobertura(ctx) && usoDe(ctx)?.ataque) return bloqueio();
    const a = resolverOAtaque(ctx);
    if (a.falta) return semDado(a.falta);
    const r = a.resultado;
    const uso = usoDe(ctx);
    // Condição só entra na falha do TR (como o veneno do Afty): sem TR, a mesa aplica.
    const semTr = r.acertou && temCondicoes(uso) && !uso.tr ? ["Condição Sem TR"] : [];
    return {
      resultado: { dados: dadosDaRolagem(rolagensDe(ctx).ataque), critico: r.critico, operacoes: [] },
      avisos: [...avisosDoAtaque(r), ...semTr],
    };
  },

  critico(ctx) {
    if (bloqueadoPelaCobertura(ctx)) return bloqueio();
    const uso = usoDe(ctx);
    const acerto = acertoDoContexto(ctx);
    if (acerto.falta) return semDado(acerto.falta);
    const dano = rolagensDe(ctx).dano;
    if (!uso?.dano) return semDado("Uso Sem Dano");
    if (!ehObjeto(dano)) return semDado("Falta a Rolagem do Dano");
    const critico = acerto.acertou === true && (acerto.ataque ? acerto.ataque.critico : dano.critico === true);
    // O Raio Negro tem gatilho próprio (o 19 do Abençoado não é crítico): como no Afty, ele dispensa a conferência do crítico.
    const raio = raioNegroDoContexto(ctx, acerto);
    if (raio.falta) return semDado(raio.falta);
    if (!raio.raio && critico !== (dano.critico === true)) return semDado(critico ? "Dano Sem o Crítico" : "Dano Crítico Sem Crítico");
    return {
      resultado: { dados: dadosDaRolagem(dano), critico: critico || raio.raio, raioNegro: raio.raio, operacoes: [] },
    };
  },

  trDoAlvo(ctx) {
    if (bloqueadoPelaCobertura(ctx) && usoDe(ctx)?.tr) return bloqueio();
    const r = resolverOTR(ctx);
    if (r.falta) return semDado(r.falta);
    const falhou = r.resultado.resultado !== "sucesso";
    const avisos = [falhou ? "Falha no TR" : "Sucesso no TR", ...(r.resultado.bonusCobertura ? [`Cobertura +${r.resultado.bonusCobertura} no TR`] : [])];
    let operacoes = [];
    // As condições do uso entram na falha do TR (autor, 2026-12-09, como o `aoFalhar` do veneno do Afty). Uso com ataque
    // só as aplica se o ataque acertou.
    if (falhou && temCondicoes(usoDe(ctx))) {
      const acerto = acertoDoContexto(ctx);
      if (acerto.falta) return semDado(acerto.falta, avisos);
      if (acerto.acertou) {
        const c = condicoesNoAlvo(ctx);
        if (c.falta) return semDado(c.falta, avisos);
        operacoes = c.operacoes;
        avisos.push(...c.avisos);
      }
    }
    return { resultado: { dados: dadosDaRolagem(rolagensDe(ctx).tr), operacoes }, avisos };
  },

  danoPorTipo(ctx) {
    if (bloqueadoPelaCobertura(ctx) && usoDe(ctx)?.dano) return bloqueio();
    const d = danoNoAlvo(ctx);
    if (d.falta) return semDado(d.falta);
    // Só a prévia do tipo e da RD: quem aplica é Dano e Cura Aplicados, uma vez.
    return { resultado: { tipo: d.tipo, rdAplicada: d.rdAplicada, operacoes: [] }, avisos: d.avisos };
  },

  danoECura(ctx) {
    if (bloqueadoPelaCobertura(ctx) && usoDe(ctx)?.dano) return bloqueio();
    const alvoId = idDoAlvo(ctx);
    const final = ctx.contexto?.valorFinal;
    if (ehInteiro(final) && final >= 0 && alvoId && usoDe(ctx)?.dano) {
      const uso = usoDe(ctx);
      const tipo = uso.dano.cura ? "cura" : "dano";
      const ehAlma = !uso.dano.cura && tipoNoMotorDoAlvo(uso.dano.tipo ?? null, uso.motor ?? atacanteDe(ctx).motor, alvoDe(ctx).motor).tipo === "alma";
      const op = ehAlma ? { tipo: "alma", alvo: alvoId, entrada: { modo: "dano", valor: final } } : { tipo, alvo: alvoId, entrada: { valor: final } };
      return { resultado: { operacoes: [op] }, avisos: ["Valor Ajustado"] };
    }
    const d = danoNoAlvo(ctx);
    if (d.falta) return semDado(d.falta);
    return { resultado: { tipo: d.tipo, rdAplicada: d.rdAplicada, operacoes: d.operacoes }, avisos: d.avisos };
  },

  custosDePe(ctx) {
    const uso = usoDe(ctx);
    const atacante = atacanteDe(ctx);
    if (!uso) return semDado("Sem Uso");
    if (!atacante.id) return semDado("Sem Atacante");
    if (!Number.isFinite(uso.custoPe)) return semDado("Sem Custo no Uso");
    const valor = inteiroPositivo(uso.custoPe);
    return { resultado: { operacoes: valor ? [{ tipo: "gastarPe", alvo: atacante.id, entrada: { valor } }] : [] } };
  },

  buffsEmAliados(ctx) {
    const uso = usoDe(ctx);
    const alvo = alvoDe(ctx);
    const alvoId = idDoAlvo(ctx);
    const efeitos = Array.isArray(uso?.efeitosAlvo) ? uso.efeitosAlvo.filter(ehObjeto) : [];
    if (!efeitos.length) return semDado("Uso Sem Efeito em Aliado");
    if (bloqueadoPelaCobertura(ctx)) return bloqueio();
    if (alvo.motor !== "afty") return semDado("Alvo Sem Verbo");
    if (!alvoId || !atacanteDe(ctx).id) return semDado("Sem Alvo");
    return {
      resultado: {
        operacoes: [{ tipo: "sessao", alvo: alvoId, entrada: { aplicadorId: atacanteDe(ctx).id, efeitosAlvo: efeitos, rotulo: uso.rotulo ?? null } }],
      },
    };
  },
});

for (const [chave, calcular] of Object.entries(ITENS_DO_ATAQUE)) registrarItem(chave, { calcular });

/** O motor de um combatente, para a tela montar o contexto sem importar o índice dos motores. */
export const motorDoCombatente = (combatente) => motorDe(combatente)?.motor ?? null;
