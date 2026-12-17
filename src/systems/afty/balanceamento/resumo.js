// O ponto de entrada do motor carrega as famílias na ordem usada pelo criador.
import { deriveAfty } from "../afty-derive.js";
import { catalogoBasicoDaFamilia, comEscopoDaFicha, pacotesDaFicha } from "../afty-addons.js";
import { AFTY_ATTRS, AFTY_RESISTENCIAS } from "../afty-schema.js";
import { AFTY_PERICIAS } from "../afty-pericias-catalogo.js";
import { ATTR_METODOS } from "../afty-atributos.js";
import { APTIDAO_TRILHAS, abasAptidao, avaliarRequisitoAptidao, getAptidao, getCategoriaAptidao } from "../afty-aptidoes.js";
import { FEITICO_ACOES, FEITICO_NIVEIS, NIVEL_LABEL, TIPOS_FEITICO } from "../afty-feiticos.js";
import { HABILIDADES_GERAIS } from "../afty-gerais.js";
import { resolveEspecializacoes } from "../afty-especializacoes.js";
import { avaliarAcessoHabilidade, getHabilidade } from "../afty-habilidades.js";
import { avaliarAcessoTalento, getTalento } from "../afty-talentos.js";
import {
  HABILIDADES_APICE, HABILIDADES_LENDARIAS, MELHORIAS_SUPERIORES, avaliarAcessoAltoNivel, getHabilidadeLendaria,
} from "../afty-alto-nivel.js";
import {
  AFTY_GRAUS, ARMA_CATEGORIAS, ARMA_GRUPOS, ARMA_PROPRIEDADES, ARMAS, ENCANTAMENTOS_ARMA, ENCANTAMENTOS_ESCUDO,
  ENCANTAMENTOS_UNIFORME, ESCUDOS, ITENS_ESPECIAIS, KITS_FERRAMENTAS, TIPOS_DANO, UNIFORME_MODIFICACOES,
} from "../afty-equipamentos.js";
import { CLASSIFICACOES_ARMA } from "../afty-criacao-armas.js";
import { FORJA_TIPOS } from "../afty-forja.js";
import { DOMINIO_VERSOES } from "../afty-dominios.js";
import { AFTY_INV_GRAUS } from "../afty-invocacoes.js";
import { CATARSE_FAMILIAS } from "../afty-catarse.js";
import { habilidadeValeNaFicha } from "../../eclesiastes/regras.js";

/* O RESUMO DE BALANCEAMENTO, versão 2 (2026-12-16). Este arquivo é a fronteira de dados: só as chaves e os valores
   construídos aqui viajam, e o servidor valida com as mesmas funções. Todo id é conferido contra o catálogo BÁSICO
   (sem Addon), e toda string de Criados vem de lista fechada, então nome, descrição e conteúdo de Addon nunca passam.
   A versão 1 continua aceita, porque aba antiga aberta segue enviando a 1. Plano em PLANO-BALANCEAMENTO-2-20261216.md. */
export const VERSAO_RESUMO = 2;
export const VERSOES_RESUMO = [1, 2];
// O aceite do lote acompanha a versão do resumo: a aba antiga manda 1 com o resumo 1.
export const VERSAO_ACEITE_LOTE = 2;
export const ACEITE_POR_VERSAO = { 1: 1, 2: 2 };
export const PERIODOS = [7, 30, 90];
export const MAX_NIVEL = 10000;
export const MAX_NUMERO = 1000000;

const opcoes = (lista) => Object.fromEntries(lista.map((o) => [o.id ?? o.key ?? o.value, o.nome ?? o.label]));
const livro = (familia) => catalogoBasicoDaFamilia(familia);
const FICHA_JOGADOR = Object.freeze({ rulesVersion: "player" });
const canonico = (id) => String(id ?? "").replace(/^.*__/, "");
const feiticos = Object.fromEntries(TIPOS_FEITICO.flatMap(({ value, label }) =>
  [...FEITICO_NIVEIS, "max"].map((nivel) => [`${value}/${nivel}`, `${label} · ${NIVEL_LABEL[nivel] ?? "Técnica Máxima"}`])));

/* ---------- Versão 1, congelada: só valida o que aba antiga ainda manda ---------- */
const CATEGORIAS_V1 = {
  origens: opcoes(livro("origens")),
  clas: opcoes(livro("clas")),
  especializacoes: opcoes(livro("especializacoes")),
  metodos: opcoes(ATTR_METODOS),
  pericias: opcoes(AFTY_PERICIAS),
  talentos: opcoes(livro("talentos")),
  habilidades: opcoes([...livro("habilidades").filter((h) => h.tipo !== "base"), ...HABILIDADES_GERAIS]),
  aptidoes: opcoes(livro("aptidoes")),
  trilhas: opcoes(APTIDAO_TRILHAS),
  treinamentos: opcoes(livro("treinamentos")),
  treinosEspeciais: opcoes(livro("treinosEspeciais")),
  feiticos,
};

/* ---------- Catálogos da versão 2 ---------- */
const automatica = (h) => h.tipo === "base" || !!h.automatica;
const habilidadesDoJogador = livro("habilidades").filter((h) => habilidadeValeNaFicha(h, FICHA_JOGADOR));
const lendariasDoJogador = HABILIDADES_LENDARIAS.filter((l) => !l.foraDoJogador);
const ITENS_POR_TIPO = { arma: ARMAS, escudo: ESCUDOS, uniforme: UNIFORME_MODIFICACOES, item: ITENS_ESPECIAIS, kit: KITS_FERRAMENTAS };
const TIPOS_FERRAMENTA = ["arma", "escudo", "uniforme"];
const ROTULO_TIPO_ITEM = { arma: "Arma", escudo: "Escudo", uniforme: "Uniforme", item: "Item", kit: "Kit" };
const ENCANTAMENTOS = [...ENCANTAMENTOS_ARMA, ...ENCANTAMENTOS_ESCUDO, ...ENCANTAMENTOS_UNIFORME];
const TIPO_DO_ENCANTAMENTO = Object.fromEntries([
  ...ENCANTAMENTOS_ARMA.map((e) => [e.id, "arma"]),
  ...ENCANTAMENTOS_ESCUDO.map((e) => [e.id, "escudo"]),
  ...ENCANTAMENTOS_UNIFORME.map((e) => [e.id, "uniforme"]),
]);
const ATRIBUTO_ROTULO = opcoes(AFTY_ATTRS);
const PERICIA_ROTULO = opcoes(AFTY_PERICIAS);

// As opções de uma escolha aninhada, que no catálogo vêm como `{ id }` ou como string.
const idsDeOpcoes = (lista) => (Array.isArray(lista) ? lista : [])
  .map((o) => (typeof o === "string" ? [o, o] : [o?.id, o?.nome ?? o?.label ?? o?.id])).filter(([id]) => typeof id === "string");
function internasDe(itens, opcoesDe) {
  return Object.fromEntries(itens.flatMap((item) => opcoesDe(item).map(([id, nome]) =>
    [`${item.id}>${id}`, `${item.nome ?? item.label ?? item.id} · ${nome}`])));
}
/* As escolhas das características de Origem e Clã, achadas por varredura do catálogo. `donos` diz que Origens e Clãs
   têm cada escolha: o prefixo da escolha interna é o id da ESCOLHA, e o painel precisa do dono para achar a base. */
const DONOS_DE_ESCOLHA = {};
function escolhasDeOrigem() {
  const saida = {};
  const visitar = (no, dono) => {
    if (!no || typeof no !== "object") return;
    if (Array.isArray(no)) return no.forEach((x) => visitar(x, dono));
    for (const esc of [no.escolha, ...(Array.isArray(no.escolhas) ? no.escolhas : [])]) {
      if (!esc?.id || !Array.isArray(esc.opcoes)) continue;
      (DONOS_DE_ESCOLHA[esc.id] ??= new Set()).add(dono.id);
      for (const [id, nome] of idsDeOpcoes(esc.opcoes)) saida[`${esc.id}>${id}`] = `${dono.nome} · ${esc.label ?? esc.id} · ${nome}`;
    }
    for (const valor of Object.values(no)) if (valor && typeof valor === "object") visitar(valor, dono);
  };
  for (const o of livro("origens")) visitar(o.caracteristicas, { id: `origens:${o.id}`, nome: o.nome ?? o.id });
  for (const o of livro("clas")) visitar(o.caracteristicas, { id: `clas:${o.id}`, nome: o.nome ?? o.id });
  return saida;
}
const tiposDanoElementais = Object.entries(TIPOS_DANO).map(([id, label]) => [id, label]);
const opcoesDeAptidao = (a) => (a.opcoes?.dinamicas === "tiposDano" ? tiposDanoElementais : idsDeOpcoes(a.opcoes?.valores));
const ALVOS_TREINO = { atributo: ATRIBUTO_ROTULO, pericia: PERICIA_ROTULO, arma: { ...opcoes(ARMAS), arma_criada: "Arma Criada" } };

export const CATEGORIAS = {
  origens: opcoes(livro("origens")),
  clas: opcoes(livro("clas")),
  especializacoes: opcoes(livro("especializacoes")),
  metodos: opcoes(ATTR_METODOS),
  pericias: opcoes(AFTY_PERICIAS),
  resistencias: opcoes(AFTY_RESISTENCIAS),
  talentos: opcoes(livro("talentos")),
  habilidades: opcoes(habilidadesDoJogador.filter((h) => !automatica(h))),
  gerais: opcoes(HABILIDADES_GERAIS),
  aptidoes: opcoes(livro("aptidoes")),
  trilhas: opcoes(APTIDAO_TRILHAS),
  treinamentos: opcoes(livro("treinamentos")),
  alvosTreinamento: Object.fromEntries(livro("treinamentos").filter((t) => ALVOS_TREINO[t.alvoTipo])
    .flatMap((t) => Object.entries(ALVOS_TREINO[t.alvoTipo]).map(([id, nome]) => [`${t.id}>${id}`, `${t.nome ?? t.id} · ${nome}`]))),
  treinosEspeciais: opcoes(livro("treinosEspeciais")),
  feiticos,
  internasHabilidades: internasDe(habilidadesDoJogador.filter((h) => h.escolha), (h) => idsDeOpcoes(h.escolha.opcoes)),
  internasTalentos: internasDe(livro("talentos").filter((t) => t.escolha), (t) => idsDeOpcoes(t.escolha.opcoes)),
  internasAptidoes: internasDe(livro("aptidoes").filter((a) => a.opcoes), opcoesDeAptidao),
  internasOrigem: escolhasDeOrigem(),
  internasAltoNivel: internasDe([...MELHORIAS_SUPERIORES, ...lendariasDoJogador].filter((x) => x.escolha),
    (x) => idsDeOpcoes(x.escolha.opcoes)),
  melhorias: opcoes(MELHORIAS_SUPERIORES),
  lendarias: opcoes(lendariasDoJogador),
  apice: opcoes(HABILIDADES_APICE),
  catarse: opcoes(CATARSE_FAMILIAS),
  itens: Object.fromEntries(Object.entries(ITENS_POR_TIPO).flatMap(([tipo, lista]) =>
    lista.map((x) => [`${tipo}:${x.id}`, `${x.nome} (${ROTULO_TIPO_ITEM[tipo]})`]))),
  grausFerramenta: Object.fromEntries(TIPOS_FERRAMENTA.flatMap((tipo) =>
    AFTY_GRAUS.map((g) => [`${tipo}:${g.value}`, `${ROTULO_TIPO_ITEM[tipo]} · ${g.label}`]))),
  encantamentos: opcoes(ENCANTAMENTOS),
};
/* Os rótulos das categorias, para o painel e para as mensagens. */
export const ROTULOS_CATEGORIAS = {
  origens: "Origens", clas: "Clãs", especializacoes: "Especializações", metodos: "Métodos de Atributos", pericias: "Perícias",
  resistencias: "Resistências", talentos: "Talentos", habilidades: "Habilidades", gerais: "Habilidades Gerais",
  aptidoes: "Aptidões Amaldiçoadas", trilhas: "Trilhas de Aptidão", treinamentos: "Treinamentos",
  alvosTreinamento: "Alvos de Treinamento", treinosEspeciais: "Treinos Especiais", feiticos: "Feitiços",
  internasHabilidades: "Escolhas de Habilidade", internasTalentos: "Escolhas de Talento", internasAptidoes: "Escolhas de Aptidão",
  internasOrigem: "Escolhas de Origem", internasAltoNivel: "Escolhas de Alto Nível", melhorias: "Melhorias Superiores",
  lendarias: "Habilidades Lendárias", apice: "Ápice", catarse: "Loja de Catarse", itens: "Equipamentos",
  grausFerramenta: "Ferramentas Amaldiçoadas", encantamentos: "Encantamentos",
};
// As automáticas (Bases de classe e `automatica`) não têm adesão: o painel mostra só quantas fichas recebem.
export const AUTOMATICAS = opcoes(habilidadesDoJogador.filter(automatica));
export const ATRIBUTOS = opcoes(AFTY_ATTRS);
export const CAMPOS_ATRIBUTOS = ["base", "nivel", "origem"];
export const CAMPOS_ATRIBUTOS_V2 = ["base", "nivel", "origem", "final", "permanente"];
export const TIPO_DO_ENCANTAMENTO_ID = TIPO_DO_ENCANTAMENTO;
/* Para o painel, sem que ele importe o motor por outra porta. A Especialização e o nível NELA que cada Habilidade pede
   (a adesão por nível na Especialização), e os donos de cada escolha de Origem e Clã, como `categoria:id`. */
export const HABILIDADE_ESPECIALIZACAO = Object.fromEntries(habilidadesDoJogador
  .filter((h) => h.especializacaoId).map((h) => [h.id, { especializacao: h.especializacaoId, nivel: Number(h.nivel) || 1 }]));
export const DONOS_ESCOLHA_ORIGEM = Object.fromEntries(Object.entries(DONOS_DE_ESCOLHA).map(([id, donos]) => [id, [...donos]]));
export const CONCEDIDAS = ["habilidades", "talentos", "aptidoes", "pericias", "resistencias", "trilhas"];
export const ELEGIVEIS = ["habilidades", "talentos", "aptidoes", "gerais", "melhorias", "lendarias", "apice"];
export const NUMEROS = ["pv", "pe", "defesa", "cd", "rdGeral", "rdEspecifico", "rdFisica", "rdAlma", "deslocamento", "voo",
  "atencao", "iniciativa", "bt", "acerto", "danoMedio", "margemCritico", "periciaMaior", "preparo", "focos"];
export const ROTULOS_NUMEROS = {
  pv: "Pontos de Vida", pe: "Pontos de Energia", defesa: "Defesa", cd: "CD", rdGeral: "RD Geral", rdEspecifico: "RD Específica",
  rdFisica: "RD Física", rdAlma: "RD da Alma", deslocamento: "Deslocamento", voo: "Voo", atencao: "Atenção",
  iniciativa: "Iniciativa", bt: "Bônus de Treinamento", acerto: "Melhor Acerto", danoMedio: "Dano Médio do Melhor Ataque",
  margemCritico: "Margem de Crítico", periciaMaior: "Maior Perícia", preparo: "Pontos de Preparo", focos: "Focos",
};
const TRS = AFTY_RESISTENCIAS.map((r) => r.value);
// Os números que a aba Cálculos aceita ajustar à mão (`OVERRIDABLE` do derive), com o nome usado aqui.
const AJUSTAVEIS = { hp: "pv", pe: "pe", defesa: "defesa", cd: "cd", rdGeral: "rdGeral", rdEspecifico: "rdEspecifico",
  rdAlma: "rdAlma", movimento: "deslocamento", atencao: "atencao", iniciativa: "iniciativa" };
const ORCAMENTOS = ["habilidades", "aptidoes", "melhorias", "lendarias"];
const ENUM = {
  tipoFeitico: TIPOS_FEITICO.map((t) => t.value),
  nivelFeitico: [...FEITICO_NIVEIS, "max"],
  acao: FEITICO_ACOES.map((a) => a.value),
  classeArma: CLASSIFICACOES_ARMA.map((c) => c.value),
  categoriaArma: ARMA_CATEGORIAS.map((c) => c.value),
  grupoArma: ARMA_GRUPOS.map((g) => g.value),
  propriedade: ARMA_PROPRIEDADES.map((p) => p.id),
  tipoForja: FORJA_TIPOS.map((t) => t.id),
  versaoDominio: DOMINIO_VERSOES.map((v) => v.key),
  grauInvocacao: AFTY_INV_GRAUS.map((g) => g.value),
};
export const LISTAS_FECHADAS = ENUM;
// Os rótulos das listas fechadas, para o painel escrever "Ação Comum" e não "comum".
export const ROTULOS_LISTAS = {
  tipoFeitico: opcoes(TIPOS_FEITICO), nivelFeitico: { ...NIVEL_LABEL, max: NIVEL_LABEL.max ?? "Técnica Máxima" },
  acao: opcoes(FEITICO_ACOES), classeArma: opcoes(CLASSIFICACOES_ARMA), categoriaArma: opcoes(ARMA_CATEGORIAS),
  versaoDominio: opcoes(DOMINIO_VERSOES), grauInvocacao: opcoes(AFTY_INV_GRAUS),
};
// Teto por lista de Criados. É o único bloco sem teto natural, e o que sai primeiro se o resumo crescer demais.
const TETO_CRIADOS = { feiticos: 60, armas: 30, forjas: 20, dominios: 10, invocacoes: 30 };
const TROCAS = ["dados", "acerto", "cd", "alcance", "area"];

/* ---------- Ferramentas ---------- */
const objeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const inteiro = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const mapa = (v) => (objeto(v) ? v : {});
const lista = (v) => (Array.isArray(v) ? v : []);
const catalogado = (catalogo, id) => typeof id === "string" && Object.hasOwn(catalogo, id);
const numero = (v) => (Number.isFinite(Number(v)) ? Math.max(-MAX_NUMERO, Math.min(MAX_NUMERO, Math.floor(Number(v)))) : 0);
const fechado = (valor, enumeracao) => (enumeracao.includes(valor) ? valor : null);
const grau = (g) => (g === "mestre" ? 2 : g === "treinado" ? 1 : 0);
const limites = {
  origens: 1, clas: 1, especializacoes: MAX_NIVEL, metodos: 1, pericias: 2, resistencias: 2, talentos: 100, habilidades: 100,
  gerais: 100, aptidoes: 100, trilhas: 32, treinamentos: 4, alvosTreinamento: 4, treinosEspeciais: 100, feiticos: MAX_NIVEL,
  internasHabilidades: 100, internasTalentos: 100, internasAptidoes: 100, internasOrigem: 100, internasAltoNivel: 100,
  melhorias: 100, lendarias: 1, apice: 1, catarse: MAX_NIVEL, itens: MAX_NIVEL, grausFerramenta: MAX_NIVEL, encantamentos: MAX_NIVEL,
};
const LIMITES_V1 = {
  origens: 1, clas: 1, especializacoes: MAX_NIVEL, metodos: 1, pericias: 2, talentos: 1, habilidades: 1, aptidoes: 1,
  trilhas: 32, treinamentos: 4, treinosEspeciais: 1, feiticos: MAX_NIVEL,
};

function escolhas(categoria, entradas, catalogos = CATEGORIAS, tetos = limites) {
  const saida = {};
  for (const [id, valor] of entradas) {
    if (!catalogado(catalogos[categoria], id)) continue;
    const total = Math.min(tetos[categoria], (saida[id] ?? 0) + valor);
    if (inteiro(total, 1, tetos[categoria])) saida[id] = total;
  }
  return saida;
}
const marcadas = (ids) => lista(ids).map((id) => [id, 1]);
const unicos = (categoria, ids) => [...new Set(lista(ids).filter((id) => catalogado(CATEGORIAS[categoria], id)))];

function contarFeiticos(criados) {
  const totais = {};
  for (const f of lista(criados)) {
    if (!f || !catalogado(feiticos, `${f.tipo}/${f.nivel}`)) continue;
    const chave = `${f.tipo}/${f.nivel}`;
    totais[chave] = Math.min(MAX_NIVEL, (totais[chave] ?? 0) + 1);
  }
  return Object.entries(totais);
}

function valoresAtributos(valores, preencher) {
  return Object.fromEntries(Object.keys(ATRIBUTOS).flatMap((key) => {
    const valor = valores?.[key];
    if (inteiro(valor, 0, MAX_NIVEL)) return [[key, valor]];
    return preencher ? [[key, 0]] : [];
  }));
}

export function ehJogadorDoBalanceamento(ficha) {
  return ficha?.rulesVersion === "player" && ficha.edicaoDeRegras == null && ficha.mesa == null && !ficha.isBuiltIn;
}

/* A cópia em repouso: a bancada de combate desligada e sem Condições. Quem salvou com Brutalidade ou Postura ligada
   mandaria números de simulação, e as curvas misturariam ficha de base com ficha buffada. */
const emRepouso = (ficha) => ({ ...ficha, combate: { ...mapa(ficha.combate), ativo: false, condicoes: [] } });

/* ---------- Elegibilidade: o que a ficha PODIA pegar, com a régua do criador ---------- */
function elegiveis(ficha, d) {
  const ctx = d.contextoRequisitos ?? {};
  const efetivas = new Set(lista(d.habilidades?.efetivas).map(canonico));
  const vetadas = new Set(lista(d.habilidades?.vetadas).map(canonico));
  const talentos = lista(d.talentos?.escolhidas);
  const fora = (ids) => (id) => !ids.has(id);
  const habilidades = Object.keys(CATEGORIAS.habilidades).filter((id) => !efetivas.has(id) && !vetadas.has(id)
    && avaliarAcessoHabilidade(getHabilidade(id) ?? { id }, ctx).ok);
  const talentosElegiveis = Object.keys(CATEGORIAS.talentos).filter((id) => !talentos.includes(id)
    && getTalento(id) && avaliarAcessoTalento(getTalento(id), { ...ctx, talentos }).ok);

  const abas = abasAptidao(ficha);
  const vetadasApt = new Set(lista(d.aptidoesVetadas));
  const tem = new Set(lista(d.aptidoesEscolhidas));
  const ctxApt = {
    niveis: d.aptidao?.efetivo, nd: d.nd, attrEff: d.attrEff, escolhidas: [...tem], origemId: ctx.origemId,
    origensQualificadas: ctx.origensQualificadas, periciaProf: d.periciaProf, resistenciaProf: d.resistenciaProf,
    periciaOficios: d.periciaOficios, reduzNivelAptidao: d.reduzNivelAptidao, requisitoTrilhaDispensado: d.requisitoTrilhaDispensado,
    nivelFeiticoMax: d.feiticos?.nivelMax ?? null,
  };
  const aptidoes = Object.keys(CATEGORIAS.aptidoes).filter((id) => {
    const a = getAptidao(id);
    const aba = a && abas.find((c) => c.id === a.categoria);
    if (!aba || tem.has(id) || vetadasApt.has(id) || (aba.aptidoesPermitidas && !aba.aptidoesPermitidas.includes(id))) return false;
    const ctxDaAptidao = { ...ctxApt, trilhaDaAptidao: getCategoriaAptidao(a.categoria)?.trilha ?? null };
    return (a.requisitos ?? []).every((r) => { const x = avaliarRequisitoAptidao(r, ctxDaAptidao); return x.ok || !x.verificavel; });
  });

  const gerais = Object.keys(CATEGORIAS.gerais).filter(fora(new Set(lista(ficha.habilidadesGerais))))
    .filter((id) => d.gerais?.acesso?.[id]?.ok);
  const alto = d.altoNivel ?? {};
  const melhoriasTem = new Set(lista(alto.melhorias?.escolhidas).map((m) => m?.id ?? m));
  const melhorias = alto.melhorias?.total > 0 ? Object.keys(CATEGORIAS.melhorias).filter(fora(melhoriasTem)) : [];
  const lendariasTem = lista(alto.lendarias?.escolhidas);
  const ctxAlto = { nd: d.nd, niveisPorEspec: d.habilidades?.niveisPorEspec, habilidades: [...efetivas], lendarias: lendariasTem,
    edicao: null };
  const lendarias = alto.lendarias?.total > 0 ? Object.keys(CATEGORIAS.lendarias).filter((id) => !lendariasTem.includes(id)
    && getHabilidadeLendaria(id, ficha) && avaliarAcessoAltoNivel(getHabilidadeLendaria(id, ficha), ctxAlto).ok) : [];
  const apice = lendariasTem.includes("len_atingir_apice") ? HABILIDADES_APICE
    .filter((a) => a.id !== alto.apiceId && avaliarAcessoAltoNivel(a, ctxAlto).ok).map((a) => a.id) : [];
  return {
    habilidades, talentos: talentosElegiveis, aptidoes, gerais, melhorias, lendarias,
    apice: unicos("apice", apice),
  };
}

/* ---------- Criados: só categoria, grau e números ---------- */
function criados(ficha) {
  const teto = (chave, itens) => itens.slice(0, TETO_CRIADOS[chave]);
  const trocas = (t) => Object.fromEntries(TROCAS.map((k) => [k, numero(mapa(t)[k])]));
  const contarPor = (itens, enumeracao) => {
    const saida = {};
    for (const x of itens) if (enumeracao.includes(x)) saida[x] = Math.min(MAX_NIVEL, (saida[x] ?? 0) + 1);
    return saida;
  };
  const ferramentas = lista(ficha.equipamentos?.itens).filter((e) => objeto(e?.fa));
  return {
    feiticos: teto("feiticos", lista(ficha.feiticos).filter((f) => ENUM.tipoFeitico.includes(f?.tipo)).map((f) => ({
      tipo: f.tipo, nivel: fechado(f.nivel, ENUM.nivelFeitico) ?? 0, acao: fechado(f.acao, ENUM.acao), trocas: trocas(f.trocas),
    }))),
    armas: teto("armas", lista(ficha.armasCustom).filter(objeto).map((a) => ({
      classe: fechado(a.classe, ENUM.classeArma), categoria: fechado(a.categoria, ENUM.categoriaArma),
      grupo: fechado(a.grupo, ENUM.grupoArma), custo: numero(a.custo), critico: numero(a.critico), espacos: numero(a.espacos),
      propriedades: Object.keys(mapa(a.props)).filter((p) => ENUM.propriedade.includes(p)).sort(),
    }))),
    habilidadesUnicas: Math.min(MAX_NIVEL, ferramentas.filter((e) => e.fa.habilidadeUnica || lista(e.fa.habilidadeEfeitos).length).length),
    forjas: teto("forjas", lista(ficha.forjas).filter(objeto).map((x) => ({
      focos: numero(x.focos), itens: contarPor(lista(x.itens).map((i) => i?.tipo), ENUM.tipoForja),
    }))),
    dominios: teto("dominios", lista(ficha.dominios).filter(objeto).map((x) => ({
      versao: fechado(x.versao, ENUM.versaoDominio), efeitos: Math.min(MAX_NIVEL, lista(x.efeitos).length),
    }))),
    votos: {
      contratuais: Math.min(MAX_NIVEL, lista(ficha.votos?.contratuais).length),
      mecanicos: Math.min(MAX_NIVEL, lista(ficha.votos?.mecanicos).length),
    },
    invocacoes: teto("invocacoes", lista(ficha.invocacoes).filter(objeto).map((x) => ({
      grau: fechado(x.grau, ENUM.grauInvocacao), nivel: numero(x.nivel),
    }))),
    outros: {
      pacto: lista(ficha.pacto?.beneficios).length + lista(ficha.pacto?.maleficios).length > 0 ? 1 : 0,
      modificacoes: Math.min(MAX_NIVEL, lista(ficha.modificacoesCorporais?.enxertos).length),
      tita: ficha.tita?.ativo ? 1 : 0,
      oficios: Math.min(MAX_NIVEL, Object.values(mapa(ficha.periciaOficios)).reduce((s, v) => s + lista(v).length, 0)),
    },
  };
}

function numeros(d) {
  const calc = mapa(d.calc);
  const melhor = lista(d.dano?.entradas).reduce((a, b) => ((b?.total ?? -Infinity) > (a?.total ?? -Infinity) ? b : a), null);
  const resistencias = Object.fromEntries(lista(d.testes?.resistencias).map((r) => [r.value, numero(r.bonus)]));
  const maior = (itens) => numero(Math.max(0, ...lista(itens).map((x) => Number(x?.bonus) || 0)));
  return {
    pv: numero(calc.hp), pe: numero(calc.pe), defesa: numero(calc.defesa), cd: numero(calc.cd), rdGeral: numero(calc.rdGeral),
    rdEspecifico: numero(calc.rdEspecifico), rdFisica: numero(d.rdFisico), rdAlma: numero(calc.rdAlma),
    deslocamento: numero(calc.movimento), voo: numero(d.voo), atencao: numero(calc.atencao), iniciativa: numero(calc.iniciativa),
    bt: numero(d.maestria), acerto: maior(d.testes?.ataques), danoMedio: numero(melhor?.total),
    margemCritico: numero(melhor?.margemCritico ?? 20), periciaMaior: maior(d.testes?.pericias),
    preparo: numero(d.pontosPreparo), focos: numero(d.focosTotais),
    tr: Object.fromEntries(TRS.map((k) => [k, resistencias[k] ?? 0])),
  };
}

function itensDoEquipamento(ficha) {
  const itens = [], graus = [], encantamentos = [];
  for (const e of lista(ficha.equipamentos?.itens)) {
    if (!objeto(e) || !ITENS_POR_TIPO[e.tipo]) continue;
    const qtd = inteiro(e.qtd, 1, MAX_NIVEL) ? e.qtd : 1;
    itens.push([`${e.tipo}:${e.refId}`, qtd]);
    if (objeto(e.fa) && TIPOS_FERRAMENTA.includes(e.tipo)) {
      graus.push([`${e.tipo}:${e.fa.grau}`, 1]);
      for (const enc of lista(e.fa.encantamentos)) encantamentos.push([typeof enc === "string" ? enc : enc?.id, 1]);
    }
  }
  return { itens, graus, encantamentos };
}

function alvosDeTreinamento(ficha) {
  const saida = [];
  for (const [linha, valor] of Object.entries(mapa(ficha.treinamentos))) {
    for (const it of lista(valor)) {
      const alvo = String(it?.alvo ?? "").startsWith("armc_") ? "arma_criada" : it?.alvo;
      saida.push([`${linha}>${alvo}`, Math.max(0, Math.min(4, Math.floor(Number(it?.progresso) || 0)))]);
    }
  }
  return saida;
}

function etapasDeTreinamento(ficha) {
  return Object.entries(mapa(ficha.treinamentos)).map(([linha, valor]) => [linha, Array.isArray(valor)
    ? Math.max(0, ...valor.map((it) => Math.floor(Number(it?.progresso) || 0)))
    : Math.floor(Number(valor) || 0)]).map(([linha, n]) => [linha, Math.min(4, n)]);
}

const internas = (fonte) => Object.entries(mapa(fonte)).flatMap(([pai, ops]) =>
  (Array.isArray(ops) ? ops : [ops]).filter((o) => typeof o === "string").map((o) => [`${pai}>${o}`, 1]));

/** Fronteira de dados. Somente as chaves e os valores construídos aqui viajam. `derivar` existe para o assert. */
export function resumirFicha(ficha, { derivar = deriveAfty } = {}) {
  if (!ehJogadorDoBalanceamento(ficha) || !inteiro(ficha.core?.nd, 1, MAX_NIVEL)) return null;
  return comEscopoDaFicha(ficha, () => {
    const origem = ficha.core.origem;
    const classes = resolveEspecializacoes(ficha).escolhidas;
    const especializacoes = escolhas("especializacoes", classes.map(({ id, nivel }) => [id, nivel]));
    if (!Object.keys(especializacoes).length) return null;
    const d = derivar(emRepouso(ficha), { condicoes: [], exaustao: 0 });

    const habilidades = d.habilidades ?? {};
    const concedidasHab = lista(habilidades.concedidas).map(canonico);
    const automaticas = concedidasHab.filter((id) => catalogado(AUTOMATICAS, id));
    const selecionadas = lista(habilidades.selecionadas ?? ficha.habilidades).map(canonico);
    const periciasFicha = mapa(ficha.pericias);
    const resistenciasFicha = mapa(ficha.resistenciasProf);
    const equipamento = itensDoEquipamento(ficha);
    const aptidaoConcedida = mapa(d.aptidao?.concedido);
    const alto = d.altoNivel ?? {};
    const ajustes = Object.entries(mapa(ficha.statOverrides)).filter(([k, v]) => AJUSTAVEIS[k] && v != null && v !== "")
      .map(([k]) => AJUSTAVEIS[k]);
    const estourados = [
      habilidades.excedeu && "habilidades", d.aptidao?.excedeu && "aptidoes",
      alto.melhorias?.excedeu && "melhorias", alto.lendarias?.excedeu && "lendarias",
    ].filter(Boolean);

    return {
      nivel: ficha.core.nd,
      // Booleano como no resumo 1: o relatório antigo do SQL converte o campo para `boolean` até a limpeza.
      addons: pacotesDaFicha(ficha).size > 0,
      escolhas: {
        origens: escolhas("origens", [[origem?.id, 1]]),
        clas: escolhas("clas", [[origem?.cla, 1]]),
        especializacoes,
        metodos: escolhas("metodos", [[ficha.attrMethod, 1]]),
        pericias: escolhas("pericias", Object.entries(periciasFicha).map(([id, g]) => [id, grau(g)])),
        resistencias: escolhas("resistencias", Object.entries(resistenciasFicha).map(([id, g]) => [id, grau(g)])),
        talentos: escolhas("talentos", marcadas(ficha.talentos)),
        habilidades: escolhas("habilidades", marcadas(selecionadas)),
        gerais: escolhas("gerais", marcadas(ficha.habilidadesGerais)),
        aptidoes: escolhas("aptidoes", marcadas(ficha.aptidoesAmaldicoadas)),
        trilhas: escolhas("trilhas", Object.entries(mapa(ficha.aptidoes))),
        treinamentos: escolhas("treinamentos", etapasDeTreinamento(ficha)),
        alvosTreinamento: escolhas("alvosTreinamento", alvosDeTreinamento(ficha)),
        treinosEspeciais: escolhas("treinosEspeciais", lista(ficha.treinosEspeciais)
          .map((item) => [typeof item === "string" ? item : item?.id, 1])),
        feiticos: escolhas("feiticos", contarFeiticos(ficha.feiticos)),
        internasHabilidades: escolhas("internasHabilidades", internas(habilidades.escolhas?.mapa ?? ficha.escolhasHabilidade)),
        internasTalentos: escolhas("internasTalentos", internas(ficha.escolhasTalento)),
        internasAptidoes: escolhas("internasAptidoes", [...internas(ficha.aptidaoOpcoes), ...internas(ficha.aptidaoOpcoesRepetidas)]),
        internasOrigem: escolhas("internasOrigem", internas(d.origem?.mapa)),
        internasAltoNivel: escolhas("internasAltoNivel", internas(ficha.escolhasAltoNivel)),
        melhorias: escolhas("melhorias", lista(alto.melhorias?.escolhidas).map((m) => [m?.id ?? m, m?.vezes ?? 1])),
        lendarias: escolhas("lendarias", marcadas(alto.lendarias?.escolhidas)),
        apice: escolhas("apice", [[alto.apiceId, 1]]),
        catarse: escolhas("catarse", lista(ficha.catarse?.compras).map((c) => [c?.familia, 1])),
        itens: escolhas("itens", equipamento.itens),
        grausFerramenta: escolhas("grausFerramenta", equipamento.graus),
        encantamentos: escolhas("encantamentos", equipamento.encantamentos),
      },
      concedidas: {
        habilidades: escolhas("habilidades", marcadas(concedidasHab.filter((id) => !automaticas.includes(id)))),
        talentos: escolhas("talentos", marcadas(d.talentos?.concedidos)),
        aptidoes: escolhas("aptidoes", marcadas(d.aptidoesConcedidas)),
        pericias: escolhas("pericias", Object.entries(mapa(d.periciaProf)).filter(([id]) => !id.includes("__"))
          .filter(([id, g]) => grau(g) > grau(periciasFicha[id])).map(([id, g]) => [id, grau(g)])),
        resistencias: escolhas("resistencias", Object.entries(mapa(d.resistenciaProf))
          .filter(([id, g]) => grau(g) > grau(resistenciasFicha[id])).map(([id, g]) => [id, grau(g)])),
        trilhas: escolhas("trilhas", Object.entries(aptidaoConcedida)),
      },
      automaticas: { habilidades: Object.fromEntries(automaticas.map((id) => [id, 1])) },
      elegiveis: elegiveis(ficha, d),
      criados: criados(ficha),
      numeros: numeros(d),
      marcas: { ajusteManual: [...new Set(ajustes)].sort(), orcamentoEstourado: estourados },
      atributos: {
        base: valoresAtributos(ficha.attributes, false),
        nivel: valoresAtributos(ficha.attrNivel, true),
        origem: valoresAtributos(origem?.bonusAtributos, true),
        final: valoresAtributos(d.attrEff, true),
        permanente: valoresAtributos(d.attrPermanente, true),
      },
    };
  });
}

/** O resumo 1, como a aba antiga monta. Só o assert e a conferência de compatibilidade usam. */
export function resumirFichaV1(ficha) {
  if (!ehJogadorDoBalanceamento(ficha) || !inteiro(ficha.core?.nd, 1, MAX_NIVEL)) return null;
  const origem = ficha.core.origem;
  const classes = comEscopoDaFicha(ficha, () => resolveEspecializacoes(ficha).escolhidas);
  const v1 = (categoria, entradas) => escolhas(categoria, entradas, CATEGORIAS_V1, LIMITES_V1);
  const especializacoes = v1("especializacoes", classes.map(({ id, nivel }) => [id, nivel]));
  if (!Object.keys(especializacoes).length) return null;
  return {
    nivel: ficha.core.nd,
    addons: pacotesDaFicha(ficha).size > 0,
    escolhas: {
      origens: v1("origens", [[origem?.id, 1]]), clas: v1("clas", [[origem?.cla, 1]]), especializacoes,
      metodos: v1("metodos", [[ficha.attrMethod, 1]]),
      pericias: v1("pericias", Object.entries(mapa(ficha.pericias)).map(([id, g]) => [id, grau(g)])),
      talentos: v1("talentos", marcadas(ficha.talentos)),
      habilidades: v1("habilidades", [...marcadas(ficha.habilidades), ...marcadas(ficha.habilidadesGerais)]),
      aptidoes: v1("aptidoes", marcadas(ficha.aptidoesAmaldicoadas)),
      trilhas: v1("trilhas", Object.entries(mapa(ficha.aptidoes))),
      treinamentos: v1("treinamentos", Object.entries(mapa(ficha.treinamentos))),
      treinosEspeciais: v1("treinosEspeciais", lista(ficha.treinosEspeciais).map((item) => [typeof item === "string" ? item : item?.id, 1])),
      feiticos: v1("feiticos", contarFeiticos(ficha.feiticos)),
    },
    atributos: {
      base: valoresAtributos(ficha.attributes, false),
      nivel: valoresAtributos(ficha.attrNivel, true),
      origem: valoresAtributos(origem?.bonusAtributos, true),
    },
  };
}

/* ---------- Validação (o servidor chama estas) ---------- */
const chavesExatas = (v, chaves) =>
  objeto(v) && Object.keys(v).length === chaves.length && chaves.every((k) => Object.hasOwn(v, k));
const mapaDeCatalogo = (valores, catalogo, teto) => objeto(valores)
  && Object.entries(valores).every(([id, valor]) => catalogado(catalogo, id) && inteiro(valor, 1, teto));
const valoresDeAtributo = (valores) => objeto(valores)
  && Object.entries(valores).every(([id, valor]) => catalogado(ATRIBUTOS, id) && inteiro(valor, 0, MAX_NIVEL));
const listaDeCatalogo = (valores, catalogo) => Array.isArray(valores) && valores.length <= Object.keys(catalogo).length
  && new Set(valores).size === valores.length && valores.every((id) => catalogado(catalogo, id));
const num = (v) => inteiro(v, -MAX_NUMERO, MAX_NUMERO);
const naLista = (v, enumeracao) => v === null || enumeracao.includes(v);

function resumoValidoV1(resumo) {
  if (!chavesExatas(resumo, ["nivel", "addons", "escolhas", "atributos"])
      || !inteiro(resumo.nivel, 1, MAX_NIVEL) || typeof resumo.addons !== "boolean"
      || !chavesExatas(resumo.escolhas, Object.keys(CATEGORIAS_V1))
      || !chavesExatas(resumo.atributos, CAMPOS_ATRIBUTOS)) return false;
  for (const [grupo, valores] of Object.entries(resumo.escolhas)) {
    if (!mapaDeCatalogo(valores, CATEGORIAS_V1[grupo], LIMITES_V1[grupo])) return false;
  }
  for (const grupo of ["origens", "clas", "metodos"]) {
    if (Object.keys(resumo.escolhas[grupo]).length > 1) return false;
  }
  if (Object.keys(resumo.escolhas.especializacoes).length === 0) return false;
  return Object.values(resumo.atributos).every(valoresDeAtributo);
}

function criadosValidos(c) {
  if (!chavesExatas(c, ["feiticos", "armas", "habilidadesUnicas", "forjas", "dominios", "votos", "invocacoes", "outros"])) return false;
  const listaDe = (itens, chave, chaves, ok) => Array.isArray(itens) && itens.length <= TETO_CRIADOS[chave]
    && itens.every((x) => chavesExatas(x, chaves) && ok(x));
  const contagem = (v, enumeracao) => objeto(v) && Object.entries(v).every(([k, n]) => enumeracao.includes(k) && inteiro(n, 1, MAX_NIVEL));
  return listaDe(c.feiticos, "feiticos", ["tipo", "nivel", "acao", "trocas"], (f) => ENUM.tipoFeitico.includes(f.tipo)
      && ENUM.nivelFeitico.includes(f.nivel) && naLista(f.acao, ENUM.acao)
      && chavesExatas(f.trocas, TROCAS) && Object.values(f.trocas).every(num))
    && listaDe(c.armas, "armas", ["classe", "categoria", "grupo", "custo", "critico", "espacos", "propriedades"], (a) =>
      naLista(a.classe, ENUM.classeArma) && naLista(a.categoria, ENUM.categoriaArma) && naLista(a.grupo, ENUM.grupoArma)
      && num(a.custo) && num(a.critico) && num(a.espacos) && Array.isArray(a.propriedades)
      && a.propriedades.length <= ENUM.propriedade.length && a.propriedades.every((p) => ENUM.propriedade.includes(p)))
    && inteiro(c.habilidadesUnicas, 0, MAX_NIVEL)
    && listaDe(c.forjas, "forjas", ["focos", "itens"], (f) => num(f.focos) && contagem(f.itens, ENUM.tipoForja))
    && listaDe(c.dominios, "dominios", ["versao", "efeitos"], (x) => naLista(x.versao, ENUM.versaoDominio)
      && inteiro(x.efeitos, 0, MAX_NIVEL))
    && chavesExatas(c.votos, ["contratuais", "mecanicos"]) && Object.values(c.votos).every((n) => inteiro(n, 0, MAX_NIVEL))
    && listaDe(c.invocacoes, "invocacoes", ["grau", "nivel"], (x) => naLista(x.grau, ENUM.grauInvocacao) && num(x.nivel))
    && chavesExatas(c.outros, ["pacto", "modificacoes", "tita", "oficios"])
    && Object.values(c.outros).every((n) => inteiro(n, 0, MAX_NIVEL));
}

function resumoValidoV2(resumo) {
  if (!chavesExatas(resumo, ["nivel", "addons", "escolhas", "concedidas", "automaticas", "elegiveis", "criados", "numeros",
    "marcas", "atributos"])
      || !inteiro(resumo.nivel, 1, MAX_NIVEL) || typeof resumo.addons !== "boolean"
      || !chavesExatas(resumo.escolhas, Object.keys(CATEGORIAS))
      || !chavesExatas(resumo.concedidas, CONCEDIDAS)
      || !chavesExatas(resumo.automaticas, ["habilidades"])
      || !chavesExatas(resumo.elegiveis, ELEGIVEIS)
      || !chavesExatas(resumo.numeros, [...NUMEROS, "tr"])
      || !chavesExatas(resumo.marcas, ["ajusteManual", "orcamentoEstourado"])
      || !chavesExatas(resumo.atributos, CAMPOS_ATRIBUTOS_V2)) return false;
  for (const [grupo, valores] of Object.entries(resumo.escolhas)) {
    if (!mapaDeCatalogo(valores, CATEGORIAS[grupo], limites[grupo])) return false;
  }
  for (const grupo of ["origens", "clas", "metodos", "apice"]) {
    if (Object.keys(resumo.escolhas[grupo]).length > 1) return false;
  }
  if (Object.keys(resumo.escolhas.especializacoes).length === 0) return false;
  if (!CONCEDIDAS.every((g) => mapaDeCatalogo(resumo.concedidas[g], CATEGORIAS[g], limites[g]))) return false;
  if (!mapaDeCatalogo(resumo.automaticas.habilidades, AUTOMATICAS, 1)) return false;
  if (!ELEGIVEIS.every((g) => listaDeCatalogo(resumo.elegiveis[g], CATEGORIAS[g]))) return false;
  if (!NUMEROS.every((k) => num(resumo.numeros[k])) || !chavesExatas(resumo.numeros.tr, TRS)
      || !Object.values(resumo.numeros.tr).every(num)) return false;
  const nomesAjuste = Object.values(AJUSTAVEIS);
  if (!Array.isArray(resumo.marcas.ajusteManual) || !resumo.marcas.ajusteManual.every((k) => nomesAjuste.includes(k))
      || new Set(resumo.marcas.ajusteManual).size !== resumo.marcas.ajusteManual.length
      || !Array.isArray(resumo.marcas.orcamentoEstourado) || !resumo.marcas.orcamentoEstourado.every((k) => ORCAMENTOS.includes(k))
      || new Set(resumo.marcas.orcamentoEstourado).size !== resumo.marcas.orcamentoEstourado.length) return false;
  return Object.values(resumo.atributos).every(valoresDeAtributo) && criadosValidos(resumo.criados);
}

/** Valida um resumo da versão dada. Sem versão, é a atual. */
export function resumoValido(resumo, versao = VERSAO_RESUMO) {
  if (versao === 1) return resumoValidoV1(resumo);
  if (versao === 2) return resumoValidoV2(resumo);
  return false;
}
