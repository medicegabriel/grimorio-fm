/**
 * ============================================================
 * CRIAR HOMEBREW: o formulário que vira pacote (2026-11-24)
 * ============================================================
 * A seção "Criar Homebrew" da aba Addons deixa quem não escreve JSON montar um
 * addon por formulário. Este módulo é a parte sem tela: ele sabe a forma de
 * cada tipo de item, monta o pacote a partir do RASCUNHO do formulário
 * (`paraPacote`) e faz o caminho de volta (`doPacote`), para "Editar Homebrew"
 * reabrir um pacote no mesmo formulário.
 *
 * ⚠ O PACOTE É O MESMO DA COLAGEM. Nada aqui inventa campo: cada entrada sai no
 * formato que a família já aceita por JSON (`docs/afty-addons.md`), e quem
 * confere é o mesmo `validarPacote`. O formulário é só outra porta de entrada.
 *
 * ⚠ A VOLTA É ESTRITA. `doPacote` devolve `null` para qualquer pacote que tenha
 * um campo que o formulário não sabe escrever. É isso que impede o formulário de
 * apagar calado o `permite` ou a fórmula de um pacote escrito à mão: ele só
 * reabre o que consegue devolver inteiro.
 *
 * ⚠ IMPORTA SÓ FOLHA (`afty-schema`, zero imports). Os catálogos que mudam com
 * addon (armas, tipos de dano, origens) chegam pela tela, vindos do criador.
 *
 * O RASCUNHO
 *   { v, id, nome, autor, resumo, categoria, versao, descricao, itens: [item] }
 *   `id` vazio é pacote novo (o id sai do nome). `categoria` vazia é automática.
 *   Todo item tem `{ chave, id, tipo, nome }`. A `chave` é a identidade dentro do
 *   formulário e é o que as referências entre itens guardam ("item:<chave>"). O
 *   `id` é o do pacote, vazio até o primeiro salvar, e nunca muda depois: a ficha
 *   que usa o item guarda esse id.
 * ============================================================
 */

import { AFTY_ATTRS } from "../afty-schema";

export const RASCUNHO_VERSAO = 1;
/* Termina em `_aparelho_v1` de propósito (S-37): o rascunho fica no aparelho e
   não sobe para a nuvem. */
export const CHAVE_RASCUNHO = "fm_homebrew_rascunho_aparelho_v1";

const ATRIBUTOS = AFTY_ATTRS.map((a) => a.key);

/** Os tipos que o formulário escreve, na ordem do menu Adicionar. */
export const TIPOS_DE_ITEM = Object.freeze([
  { id: "talento", rotulo: "Talento", prefixo: "tal" },
  { id: "aptidao", rotulo: "Aptidão", prefixo: "apt" },
  { id: "arma", rotulo: "Arma", prefixo: "arma" },
  { id: "escudo", rotulo: "Escudo", prefixo: "esc" },
  { id: "uniforme", rotulo: "Uniforme", prefixo: "uni" },
  { id: "apice", rotulo: "Ápice", prefixo: "api" },
  { id: "melhoria", rotulo: "Melhoria Superior", prefixo: "mel" },
  { id: "estado", rotulo: "Estado de Combate", prefixo: "est" },
  { id: "tipoDano", rotulo: "Tipo de Dano", prefixo: "dano" },
  { id: "condicao", rotulo: "Condição", prefixo: "cnd" },
  { id: "treinamento", rotulo: "Treinamento", prefixo: "tre" },
  { id: "origem", rotulo: "Origem", prefixo: "orig" },
  { id: "cla", rotulo: "Clã", prefixo: "cla" },
]);
const TIPO_BY_ID = Object.fromEntries(TIPOS_DE_ITEM.map((t) => [t.id, t]));
export const rotuloDoTipo = (tipo) => TIPO_BY_ID[tipo]?.rotulo ?? tipo;

/**
 * Os canais do Bônus simples. É um recorte do `EFEITO_CANAIS` (o assert confere
 * que cada id existe lá). `alvo` diz qual seletor de destino a linha abre.
 */
export const BONUS_SIMPLES = Object.freeze([
  { canal: "hp", rotulo: "PV" },
  { canal: "pe", rotulo: "PE" },
  { canal: "defesa", rotulo: "Defesa" },
  { canal: "cd", rotulo: "CD" },
  { canal: "cdFeitico", rotulo: "CD de Feitiço" },
  { canal: "rdGeral", rotulo: "RD Geral" },
  { canal: "rdFisico", rotulo: "RD Física" },
  { canal: "movimento", rotulo: "Movimento" },
  { canal: "iniciativa", rotulo: "Iniciativa" },
  { canal: "atencao", rotulo: "Atenção" },
  { canal: "bonusAcerto", rotulo: "Acerto" },
  { canal: "danoBonus", rotulo: "Dano" },
  { canal: "bonusTR", rotulo: "Testes de Resistência" },
  { canal: "atributo", rotulo: "Atributo", alvo: "atributo" },
  { canal: "bonusPericia", rotulo: "Perícia", alvo: "pericia" },
]);
const BONUS_BY_CANAL = Object.fromEntries(BONUS_SIMPLES.map((b) => [b.canal, b]));

/**
 * O "Quando" do Bônus simples. Cada um é uma variável que o Motor já tem.
 *
 * Vale em TODO tipo, inclusive Origem, Clã e Treinamento, que entram no estágio
 * MONTANTE: o efeito que lê a bancada de combate desce ao estágio principal
 * (`separarEfeitosDeBancada`, afty-efeitos.js). O "Desarmado" também desce desde
 * 2026-11-24, quando o Criar Homebrew achou que ele valia zero no montante.
 */
export const QUANDO_SIMPLES = Object.freeze([
  { id: "sempre", rotulo: "Sempre", expr: null },
  { id: "combate", rotulo: "Em Combate", expr: "em_combate" },
  { id: "escudo", rotulo: "Com Escudo", expr: "escudo_equipado" },
  { id: "desarmado", rotulo: "Desarmado", expr: "desarmado" },
]);
const QUANDO_BY_ID = Object.fromEntries(QUANDO_SIMPLES.map((q) => [q.id, q]));

export const QUANDO_IDS = Object.freeze(QUANDO_SIMPLES.map((q) => q.id));

/** Os requisitos que cada tipo aceita no formulário, no formato que a família lê. */
export const REQUISITOS_DO_TIPO = Object.freeze({
  talento: ["nd", "atributo", "pericia", "nota"],
  aptidao: ["nd", "trilha"],
  apice: ["nd", "nota"],
});
export const ROTULO_REQUISITO = Object.freeze({
  nd: "Nível Mínimo", atributo: "Atributo Mínimo", pericia: "Treino em Perícia",
  nota: "Outro Requisito", trilha: "Nível de Aptidão",
});

/* ============================================================ */
/* IDS                                                           */
/* ============================================================ */
const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** O id do pacote a partir do nome: `^[a-z0-9][a-z0-9-]{1,39}$`. */
export function idDoPacote(nome) {
  let id = semAcento(nome).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/g, "");
  if (!id) return "";
  if (id.length < 2) id = `${id}-homebrew`;
  return id;
}

/** Um id de entrada novo e único no pacote: `^[a-z0-9][a-z0-9_]{0,63}$`. */
export function idDoNome(nome, usados, prefixo = "hb") {
  const base = `${prefixo}_${semAcento(nome).replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "item"}`.slice(0, 58)
    .replace(/_+$/g, "");
  let id = base;
  for (let n = 2; usados.has(id); n += 1) id = `${base}_${n}`;
  usados.add(id);
  return id;
}

/** A variável de DSL de um Estado de Combate do pacote: é o `normalizarVariavel` de `pacote:id`. */
export const variavelDoEstado = (pacoteId, estadoId) => `${pacoteId}_${estadoId}`.replace(/[^a-z0-9_]/g, "_");

/** A versão seguinte, para a ficha que já usa o pacote ver "Atualizar Pela Biblioteca". */
export function proximaVersao(versao) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(versao ?? "").trim());
  return m ? `${m[1]}.${m[2]}.${Number(m[3]) + 1}` : "1.0.0";
}

/* ============================================================ */
/* RASCUNHO                                                      */
/* ============================================================ */
let contador = 0;
export const novaChave = () => `k${Date.now().toString(36)}${(contador += 1).toString(36)}`;

export const bonusVazio = () => ({ avancado: false, linhas: [], efeitos: [] });
export const novaLinhaDeBonus = () => ({ canal: "defesa", valor: 1, alvo: "", quando: "sempre" });

const ETAPA_FOCOS_PADRAO = [1, 1, 1, 2];   // autor, 2026-11-24

/** Um item novo do tipo, com os padrões que o autor escolheu. */
export function novoItem(tipo, chave = novaChave()) {
  const base = { chave, id: "", tipo, nome: "" };
  switch (tipo) {
    case "talento": return { ...base, grupo: "geral", origem: "", descricao: "", requisitos: [], bonus: bonusVazio() };
    case "aptidao": return { ...base, categoria: "aura", descricao: "", requisitos: [], bonus: bonusVazio() };
    case "arma": return {
      ...base, classe: "simples", categoria: "corpo", grupo: "espada", dado: "1d6", tipoDano: "ct",
      critico: 20, espacos: 1, custo: 1, props: {}, descricao: "",
    };
    case "escudo": return { ...base, rdEscudo: 2, penalidade: 0, custo: 1, espacos: 1, ocupaMao: true, descricao: "" };
    case "uniforme": return { ...base, defesa: 1, penalidade: 0, custo: 1, espacos: 1, descricao: "" };
    case "apice": return { ...base, descricao: "", requisitos: [], bonus: bonusVazio() };
    case "melhoria": return { ...base, descricao: "", maxVezes: 1, bonus: bonusVazio() };
    case "estado": return base;
    case "tipoDano": return { ...base, categoria: "" };
    case "condicao": return { ...base, forca: "fraca" };
    case "treinamento": return {
      ...base,
      etapas: ETAPA_FOCOS_PADRAO.map((focos) => ({ focos, beneficio: "", bonus: bonusVazio() })),
      completo: { beneficio: "", bonus: bonusVazio() },
    };
    // A Origem nova já vem com +2 fixo e 1 Ponto Livre (autor, 2026-11-24).
    case "origem": return {
      ...base, lore: "", fixos: [{ attr: "forca", valor: 2 }],
      livres: { quantidade: 1, maximo: 1, entre: [...ATRIBUTOS] },
      caracteristicas: [], bonus: bonusVazio(),
    };
    case "cla": return { ...base, lore: "", dono: "herdado", caracteristicas: [novaCaracteristica()], bonus: bonusVazio() };
    default: return base;
  }
}
export const novaCaracteristica = () => ({ chave: novaChave(), id: "", nome: "", descricao: "", bonus: bonusVazio() });

/**
 * ⚠ O BÔNUS DA CARACTERÍSTICA MORA NA ORIGEM (ou no Clã). O motor não lê efeito
 * dentro de característica, só o `efeitos` da raiz da Origem e do Clã
 * (`coletarEfeitosOrigem`). Então a linha sai na raiz com o `nome` da
 * característica, que o `coletarEfeitos` respeita e que é o que o hover mostra.
 * Na volta, o efeito cujo `nome` é o de uma característica volta para ela.
 */
const efeitosDasCaracteristicas = (lista, ctx) => (lista ?? []).flatMap((c) => efeitosDoBonus(c.bonus, ctx)
  .map((e) => ({ ...e, nome: texto(c.nome) })));

export function novoRascunho() {
  return { v: RASCUNHO_VERSAO, id: "", nome: "", autor: "", resumo: "", categoria: "", versao: "1.0.0", descricao: "", itens: [] };
}

const texto = (x) => (typeof x === "string" ? x : x == null ? "" : String(x));
const numero = (x, padrao = 0) => (Number.isFinite(Number(x)) && String(x).trim() !== "" ? Number(x) : padrao);

/* ============================================================ */
/* BÔNUS: linha simples <-> efeito do Motor                      */
/* ============================================================ */
const NUMERO_OK = /^-?\d+(\.\d+)?$/;

function efeitoDaLinha(linha, ctx) {
  const def = BONUS_BY_CANAL[linha.canal];
  const valor = Number(linha.valor);
  const ef = { canal: linha.canal, expr: Number.isFinite(valor) && String(linha.valor).trim() !== "" ? String(valor) : "" };
  if (def?.alvo && texto(linha.alvo)) ef.alvo = texto(linha.alvo);
  const q = texto(linha.quando) || "sempre";
  if (q.startsWith("estado:")) {
    const id = ctx.ids[q.slice(7)];
    if (id) ef.quando = variavelDoEstado(ctx.varPacote, id);
  } else if (QUANDO_BY_ID[q]?.expr) ef.quando = QUANDO_BY_ID[q].expr;
  return ef;
}

/** A linha simples que escreve este efeito, ou `null` se o simples não sabe. */
function linhaDoEfeito(ef, volta) {
  if (!ef || typeof ef !== "object") return null;
  const def = BONUS_BY_CANAL[ef.canal];
  if (!def || !NUMERO_OK.test(texto(ef.expr).trim())) return null;
  const permitidas = new Set(["canal", "expr", "alvo", "quando"]);
  if (Object.keys(ef).some((k) => !permitidas.has(k))) return null;
  if (def.alvo ? !texto(ef.alvo) : ef.alvo !== undefined) return null;
  let quando = "sempre";
  if (ef.quando !== undefined) {
    const q = QUANDO_SIMPLES.find((x) => x.expr === ef.quando);
    const estado = volta.estadoDaVariavel(ef.quando);
    if (q) quando = q.id;
    else if (estado) quando = `estado:${estado}`;
    else return null;
  }
  return { canal: ef.canal, valor: Number(ef.expr), alvo: def.alvo ? ef.alvo : "", quando };
}

function efeitosDoBonus(bonus, ctx) {
  if (!bonus) return [];
  if (bonus.avancado) return (Array.isArray(bonus.efeitos) ? bonus.efeitos : []).map((e) => JSON.parse(JSON.stringify(e)));
  return (Array.isArray(bonus.linhas) ? bonus.linhas : []).map((l) => efeitoDaLinha(l, ctx));
}

function bonusDosEfeitos(efeitos, volta) {
  const lista = Array.isArray(efeitos) ? efeitos : [];
  const linhas = lista.map((e) => linhaDoEfeito(e, volta));
  if (linhas.every(Boolean)) return { avancado: false, linhas, efeitos: [] };
  return { avancado: true, linhas: [], efeitos: JSON.parse(JSON.stringify(lista)) };
}

/**
 * As duas trocas do botão Avançado, para a tela. `ids` e `varPacote` vêm do
 * `paraPacote` do rascunho atual, e `chaveDoEstado(variavel)` devolve a chave do
 * Estado de Combate que aquela variável nomeia. A volta devolve `null` quando o
 * simples não sabe escrever algum efeito.
 */
export const efeitosDasLinhas = (linhas, ctx) => (linhas ?? []).map((l) => efeitoDaLinha(l, ctx));
export function linhasDosEfeitos(efeitos, chaveDoEstado) {
  const linhas = (efeitos ?? []).map((e) => linhaDoEfeito(e, { estadoDaVariavel: chaveDoEstado }));
  return linhas.every(Boolean) ? linhas : null;
}

const comEfeitos = (entrada, efeitos) => (efeitos.length ? { ...entrada, efeitos } : entrada);
const comTexto = (entrada, campo, valor) => (texto(valor).trim() ? { ...entrada, [campo]: texto(valor) } : entrada);

/* ============================================================ */
/* CATEGORIA                                                     */
/* ============================================================ */
/** A categoria da lista de addons que o conteúdo sugere. */
export function categoriaSugerida(rascunho) {
  const tipos = new Set((rascunho?.itens ?? []).map((i) => i.tipo));
  if (tipos.has("origem") || tipos.has("cla")) return "origens";
  if (tipos.has("treinamento")) return "treinos";
  if (["talento", "aptidao", "apice", "melhoria"].some((t) => tipos.has(t))) return "talentos";
  if (["arma", "escudo", "uniforme"].some((t) => tipos.has(t))) return "equipamentos";
  return "regras";
}

/* ============================================================ */
/* IDA: rascunho -> pacote                                       */
/* ============================================================ */
function textoDosPontosLivres(livres) {
  const n = livres.quantidade;
  const nomes = AFTY_ATTRS.filter((a) => livres.entre.includes(a.key)).map((a) => a.label);
  const lista = nomes.length > 1 ? `${nomes.slice(0, -1).join(", ")} ou ${nomes[nomes.length - 1]}` : nomes[0] ?? "";
  return `Você recebe ${n} ${n === 1 ? "ponto" : "pontos"} para distribuir entre ${lista}, até ${livres.maximo} em cada.`;
}
const NOME_PONTOS_LIVRES = "Bônus em Atributo";

/**
 * O pacote que o rascunho descreve. Devolve `{ pacote, ids }`, e `ids` é o
 * mapa `chave -> id` (com os ids novos que este salvar criou), que a tela grava
 * de volta no rascunho para eles nunca mais mudarem.
 */
export function paraPacote(r) {
  const rasc = r ?? novoRascunho();
  const itens = Array.isArray(rasc.itens) ? rasc.itens : [];
  const pacoteId = texto(rasc.id) || idDoPacote(rasc.nome);
  const usados = new Set(itens.map((i) => i.id).filter(Boolean));
  for (const i of itens) for (const c of i.caracteristicas ?? []) if (c.id) usados.add(c.id);
  const ids = {};
  for (const i of itens) ids[i.chave] = i.id || idDoNome(i.nome, usados, TIPO_BY_ID[i.tipo]?.prefixo);
  for (const i of itens) for (const c of i.caracteristicas ?? []) ids[c.chave] = c.id || idDoNome(c.nome, usados, `${ids[i.chave]}`);
  const ctx = { pacoteId, ids, varPacote: pacoteId.replace(/-/g, "_") };
  const ref = (valor) => {
    const v = texto(valor);
    return v.startsWith("item:") ? ids[v.slice(5)] ?? "" : v.startsWith("livro:") ? v.slice(6) : v;
  };

  const acrescenta = {};
  const empurra = (familia, entrada) => (acrescenta[familia] ||= []).push(entrada);
  const estadosCombate = [];
  const origensPorChave = {};
  const clasPendentes = [];

  for (const i of itens) {
    const id = ids[i.chave];
    const nome = texto(i.nome);
    const efeitos = efeitosDoBonus(i.bonus, ctx);
    switch (i.tipo) {
      case "talento": {
        const requisitos = [
          ...(i.grupo === "origem" && ref(i.origem) ? [{ tipo: "origem", id: ref(i.origem) }] : []),
          ...(i.requisitos ?? []),
        ];
        const e = { id, nome, grupo: i.grupo === "origem" ? "origem" : "geral", descricao: texto(i.descricao) };
        if (requisitos.length) e.requisitos = requisitos;
        empurra("talentos", comEfeitos(e, efeitos));
        break;
      }
      case "aptidao": {
        const e = { id, nome, categoria: texto(i.categoria), descricao: texto(i.descricao) };
        if ((i.requisitos ?? []).length) e.requisitos = i.requisitos;
        empurra("aptidoes", comEfeitos(e, efeitos));
        break;
      }
      case "apice": {
        const e = { id, nome, descricao: texto(i.descricao) };
        if ((i.requisitos ?? []).length) e.requisitos = i.requisitos;
        empurra("apices", comEfeitos(e, efeitos));
        break;
      }
      case "melhoria":
        empurra("melhoriasSuperiores", comEfeitos(
          { id, nome, descricao: texto(i.descricao), maxVezes: Math.max(1, Math.trunc(numero(i.maxVezes, 1))) }, efeitos));
        break;
      case "arma": {
        const tipo = texto(i.tipoDano).startsWith("item:") ? `${pacoteId}:${ref(i.tipoDano)}` : texto(i.tipoDano);
        const e = {
          id, nome, classe: i.classe, categoria: i.categoria, grupo: i.grupo,
          dano: { dado: i.dado, tipo }, critico: numero(i.critico, 20),
          espacos: numero(i.espacos, 1), custo: numero(i.custo, 0),
        };
        const props = Object.fromEntries(Object.entries(i.props ?? {}).filter(([, v]) => v !== false && v != null && v !== ""));
        if (Object.keys(props).length) e.props = props;
        empurra("armas", comTexto(e, "descricao", i.descricao));
        break;
      }
      case "escudo":
        empurra("escudos", comTexto({
          id, nome, rdEscudo: numero(i.rdEscudo), penalidade: numero(i.penalidade),
          custo: numero(i.custo), espacos: numero(i.espacos, 1), ocupaMao: !!i.ocupaMao,
        }, "descricao", i.descricao));
        break;
      case "uniforme":
        empurra("uniformes", comTexto({
          id, nome, defesa: numero(i.defesa), penalidade: numero(i.penalidade),
          custo: numero(i.custo), espacos: numero(i.espacos, 1),
        }, "descricao", i.descricao));
        break;
      case "estado":
        estadosCombate.push({ id, label: nome, tipo: "bool" });
        break;
      case "tipoDano":
        empurra("tiposDano", texto(i.categoria) ? { value: id, label: nome, categoria: i.categoria } : { value: id, label: nome });
        break;
      case "condicao":
        empurra("condicoes", { id, nome, forca: i.forca });
        break;
      case "treinamento": {
        const etapas = (i.etapas ?? []).map((et, n) => comEfeitos({
          n: n + 1, focos: Math.max(0, Math.trunc(numero(et.focos, 1))), requisito: null, beneficio: texto(et.beneficio),
        }, efeitosDoBonus(et.bonus, ctx)));
        const efCompleto = efeitosDoBonus(i.completo?.bonus, ctx);
        const e = { id, nome, etapas };
        if (texto(i.completo?.beneficio).trim() || efCompleto.length) {
          e.completo = comEfeitos({ beneficio: texto(i.completo?.beneficio) }, efCompleto);
        }
        empurra("treinamentos", e);
        break;
      }
      case "origem": {
        const bonusAtributos = {};
        for (const f of i.fixos ?? []) {
          const v = Math.trunc(numero(f.valor));
          if (ATRIBUTOS.includes(f.attr) && v) bonusAtributos[f.attr] = (bonusAtributos[f.attr] ?? 0) + v;
        }
        const caracteristicas = [];
        const livres = i.livres ?? {};
        if (numero(livres.quantidade) > 0) {
          const l = { quantidade: Math.trunc(numero(livres.quantidade)), maximo: Math.max(1, Math.trunc(numero(livres.maximo, 1))),
            entre: ATRIBUTOS.filter((a) => (livres.entre ?? []).includes(a)) };
          caracteristicas.push({
            id: `${id}_pontos_livres`, nome: NOME_PONTOS_LIVRES, descricao: textoDosPontosLivres(l),
            bonus: { distribuir: l.quantidade, maxPorAtributo: l.maximo, entre: l.entre },
          });
        }
        for (const c of i.caracteristicas ?? []) {
          caracteristicas.push({ id: ids[c.chave], nome: texto(c.nome), descricao: texto(c.descricao) });
        }
        let e = comTexto({ id, nome }, "lore", i.lore);
        e = { ...e, bonusAtributos, caracteristicas };
        e = comEfeitos(e, [...efeitos, ...efeitosDasCaracteristicas(i.caracteristicas, ctx)]);
        origensPorChave[i.chave] = e;
        empurra("origens", e);
        break;
      }
      case "cla": {
        let e = comTexto({ id, nome }, "lore", i.lore);
        e = { ...e, caracteristicas: (i.caracteristicas ?? []).map((c) => ({ id: ids[c.chave], nome: texto(c.nome), descricao: texto(c.descricao) })) };
        clasPendentes.push({ dono: texto(i.dono), entrada: comEfeitos(e, [...efeitos, ...efeitosDasCaracteristicas(i.caracteristicas, ctx)]) });
        break;
      }
      default:
        break;
    }
  }
  /* ⚠ O CLÃ MORA SEMPRE EM `acrescenta.clas`, e a Origem do pacote que se divide
     guarda só a referência `{ id, nome }`. É o formato do `maldicao-era-de-ouro.json`:
     o id do clã precisa ser local ao pacote para ganhar o prefixo, e o
     `clasDaOrigem("herdado")` tira da lista do Herdado o clã que outra Origem chama. */
  for (const { dono, entrada } of clasPendentes) {
    const origem = dono.startsWith("item:") ? origensPorChave[dono.slice(5)] : null;
    if (origem) (origem.clas ||= []).push({ id: entrada.id, nome: entrada.nome });
    empurra("clas", entrada);
  }

  let pacote = { id: pacoteId, nome: texto(rasc.nome), versao: texto(rasc.versao) || "1.0.0", paraRaw: "afty" };
  pacote = comTexto(pacote, "autor", rasc.autor);
  pacote = comTexto(pacote, "resumo", rasc.resumo);
  pacote = comTexto(pacote, "descricao", rasc.descricao);
  pacote.categoria = texto(rasc.categoria) || categoriaSugerida(rasc);
  if (Object.keys(acrescenta).length) pacote.acrescenta = acrescenta;
  if (estadosCombate.length) pacote.estadosCombate = estadosCombate;
  return { pacote, ids };
}

/* ============================================================ */
/* VOLTA: pacote -> rascunho (ou null)                           */
/* ============================================================ */
/* Um campo "vazio" não impede a volta: o `normalizarPacote` da biblioteca grava
   toda lista de topo, mesmo vazia. */
const vazio = (v) => v == null || v === false || v === ""
  || (Array.isArray(v) && v.length === 0)
  || (typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 0);
const TOPO_ACEITO = new Set(["id", "nome", "versao", "autor", "resumo", "categoria", "paraRaw", "descricao", "acrescenta", "estadosCombate"]);
const FAMILIA_DO_TIPO = {
  talentos: "talento", aptidoes: "aptidao", armas: "arma", escudos: "escudo", uniformes: "uniforme",
  apices: "apice", melhoriasSuperiores: "melhoria", tiposDano: "tipoDano", condicoes: "condicao",
  treinamentos: "treinamento", origens: "origem", clas: "cla",
};
const soChaves = (obj, aceitas) => obj && typeof obj === "object" && !Array.isArray(obj)
  && Object.keys(obj).every((k) => aceitas.includes(k));
const REQUISITO_OK = {
  nd: (r) => soChaves(r, ["tipo", "valor"]) && Number.isFinite(r.valor),
  atributo: (r) => soChaves(r, ["tipo", "attr", "valor"]) && ATRIBUTOS.includes(r.attr) && Number.isFinite(r.valor),
  pericia: (r) => soChaves(r, ["tipo", "pericia", "nivel"]) && !!texto(r.pericia),
  nota: (r) => soChaves(r, ["tipo", "texto"]),
  trilha: (r) => soChaves(r, ["tipo", "trilha", "valor"]) && !!texto(r.trilha) && Number.isFinite(r.valor),
};
const requisitosOk = (lista, tipo) => lista.every((r) => (REQUISITOS_DO_TIPO[tipo] ?? []).includes(r?.tipo) && REQUISITO_OK[r.tipo]?.(r));

/**
 * O rascunho que reabre este pacote no formulário, ou `null` quando ele tem algo
 * que o formulário não sabe escrever (ver o cabeçalho).
 */
export function doPacote(p) {
  if (!p || typeof p !== "object" || !texto(p.id)) return null;
  if (Object.entries(p).some(([k, v]) => !TOPO_ACEITO.has(k) && !vazio(v))) return null;
  if (texto(p.paraRaw) && p.paraRaw !== "afty") return null;
  const acrescenta = p.acrescenta ?? {};
  if (typeof acrescenta !== "object" || Array.isArray(acrescenta)) return null;
  if (Object.entries(acrescenta).some(([f, lista]) => !FAMILIA_DO_TIPO[f] && !vazio(lista))) return null;
  const varPacote = texto(p.id).replace(/-/g, "_");
  const estados = Array.isArray(p.estadosCombate) ? p.estadosCombate : [];
  const volta = {
    estadoDaVariavel: (v) => estados.find((e) => variavelDoEstado(varPacote, e.id) === v)?.id ?? null,
  };
  const lista = (f) => (Array.isArray(acrescenta[f]) ? acrescenta[f] : []);
  const idsLocais = new Set(Object.values(acrescenta).flatMap((l) => (Array.isArray(l) ? l : [])).map((e) => e?.id ?? e?.value));
  const origensLocais = new Set(lista("origens").map((o) => o?.id));
  const tiposLocais = new Set(lista("tiposDano").map((t) => t?.value));
  const itens = [];
  const bonusDe = (e) => bonusDosEfeitos(e.efeitos, volta);
  const comChave = (id, tipo, nome) => ({ chave: id, id, tipo, nome: texto(nome) });
  const caracteristicaOk = (c) => soChaves(c, ["id", "nome", "descricao"]) && !!texto(c.id);
  const daCaracteristica = (c) => ({ chave: c.id, id: c.id, nome: texto(c.nome), descricao: texto(c.descricao), bonus: bonusVazio() });
  /* Reparte o `efeitos` da raiz entre a Origem (ou o Clã) e as características,
     pelo `nome`. Devolve `null` se um `nome` não for de característica nenhuma. */
  const repartir = (efeitos, caracteristicas) => {
    const lista = Array.isArray(efeitos) ? efeitos : [];
    const nomes = caracteristicas.map((c) => c.nome);
    if (new Set(nomes).size !== nomes.length) return lista.some((e) => e?.nome !== undefined) ? null : { raiz: lista, porNome: {} };
    const raiz = [];
    const porNome = {};
    for (const e of lista) {
      if (e?.nome === undefined) { raiz.push(e); continue; }
      if (!nomes.includes(e.nome)) return null;
      const { nome, ...resto } = e;
      (porNome[nome] ||= []).push(resto);
    }
    /* A ida escreve a raiz primeiro e as características depois, na ordem delas.
       Um pacote em outra ordem não volta igual, então não volta. */
    const ordem = [...raiz, ...caracteristicas.flatMap((c) => (porNome[c.nome] ?? []).map((e) => ({ ...e, nome: c.nome })))];
    if (JSON.stringify(ordem) !== JSON.stringify(lista)) return null;
    return { raiz, porNome };
  };

  for (const e of estados) {
    if (!soChaves(e, ["id", "label", "tipo"]) || (e.tipo != null && e.tipo !== "bool")) return null;
    itens.push(comChave(e.id, "estado", e.label));
  }
  for (const [familia, tipo] of Object.entries(FAMILIA_DO_TIPO)) {
    for (const e of lista(familia)) {
      if (!e || typeof e !== "object") return null;
      switch (tipo) {
        case "talento": {
          if (!soChaves(e, ["id", "nome", "grupo", "descricao", "requisitos", "efeitos"])) return null;
          if (!["geral", "origem"].includes(e.grupo)) return null;
          const reqs = Array.isArray(e.requisitos) ? e.requisitos : [];
          const origens = reqs.filter((r) => r?.tipo === "origem");
          if (e.grupo === "origem" ? origens.length !== 1 || !soChaves(origens[0], ["tipo", "id"]) : origens.length) return null;
          const resto = reqs.filter((r) => r?.tipo !== "origem");
          if (!requisitosOk(resto, "talento")) return null;
          const oid = origens[0]?.id;
          itens.push({
            ...comChave(e.id, tipo, e.nome), grupo: e.grupo,
            origem: oid ? (origensLocais.has(oid) ? `item:${oid}` : `livro:${oid}`) : "",
            descricao: texto(e.descricao), requisitos: resto, bonus: bonusDe(e),
          });
          break;
        }
        case "aptidao": {
          if (!soChaves(e, ["id", "nome", "categoria", "descricao", "requisitos", "efeitos"])) return null;
          const reqs = Array.isArray(e.requisitos) ? e.requisitos : [];
          if (!requisitosOk(reqs, "aptidao")) return null;
          itens.push({ ...comChave(e.id, tipo, e.nome), categoria: texto(e.categoria), descricao: texto(e.descricao), requisitos: reqs, bonus: bonusDe(e) });
          break;
        }
        case "apice": {
          if (!soChaves(e, ["id", "nome", "descricao", "requisitos", "efeitos"])) return null;
          const reqs = Array.isArray(e.requisitos) ? e.requisitos : [];
          if (!requisitosOk(reqs, "apice")) return null;
          itens.push({ ...comChave(e.id, tipo, e.nome), descricao: texto(e.descricao), requisitos: reqs, bonus: bonusDe(e) });
          break;
        }
        case "melhoria":
          if (!soChaves(e, ["id", "nome", "descricao", "maxVezes", "efeitos"])) return null;
          itens.push({ ...comChave(e.id, tipo, e.nome), descricao: texto(e.descricao), maxVezes: numero(e.maxVezes, 1), bonus: bonusDe(e) });
          break;
        case "arma": {
          if (!soChaves(e, ["id", "nome", "classe", "categoria", "grupo", "dano", "critico", "espacos", "custo", "props", "descricao"])) return null;
          if (!soChaves(e.dano, ["dado", "tipo"])) return null;
          const t = texto(e.dano.tipo);
          const local = t.startsWith(`${p.id}:`) && tiposLocais.has(t.slice(p.id.length + 1));
          itens.push({
            ...comChave(e.id, tipo, e.nome), classe: e.classe, categoria: e.categoria, grupo: e.grupo,
            dado: e.dano.dado, tipoDano: local ? `item:${t.slice(p.id.length + 1)}` : t,
            critico: numero(e.critico, 20), espacos: numero(e.espacos, 1), custo: numero(e.custo),
            props: { ...(e.props ?? {}) }, descricao: texto(e.descricao),
          });
          break;
        }
        case "escudo":
          if (!soChaves(e, ["id", "nome", "rdEscudo", "penalidade", "custo", "espacos", "ocupaMao", "descricao"])) return null;
          itens.push({
            ...comChave(e.id, tipo, e.nome), rdEscudo: numero(e.rdEscudo), penalidade: numero(e.penalidade),
            custo: numero(e.custo), espacos: numero(e.espacos, 1), ocupaMao: !!e.ocupaMao, descricao: texto(e.descricao),
          });
          break;
        case "uniforme":
          if (!soChaves(e, ["id", "nome", "defesa", "penalidade", "custo", "espacos", "descricao"])) return null;
          itens.push({
            ...comChave(e.id, tipo, e.nome), defesa: numero(e.defesa), penalidade: numero(e.penalidade),
            custo: numero(e.custo), espacos: numero(e.espacos, 1), descricao: texto(e.descricao),
          });
          break;
        case "tipoDano":
          if (!soChaves(e, ["value", "label", "categoria"])) return null;
          itens.push({ ...comChave(e.value, tipo, e.label), categoria: texto(e.categoria) });
          break;
        case "condicao":
          if (!soChaves(e, ["id", "nome", "forca"])) return null;
          itens.push({ ...comChave(e.id, tipo, e.nome), forca: texto(e.forca) });
          break;
        case "treinamento": {
          if (!soChaves(e, ["id", "nome", "etapas", "completo"])) return null;
          const etapas = Array.isArray(e.etapas) ? e.etapas : [];
          if (etapas.length !== 4 || etapas.some((et, n) => !soChaves(et, ["n", "focos", "requisito", "beneficio", "efeitos"])
            || et.n !== n + 1 || et.requisito != null)) return null;
          if (e.completo != null && !soChaves(e.completo, ["beneficio", "efeitos"])) return null;
          const item = {
            ...comChave(e.id, tipo, e.nome),
            etapas: etapas.map((et) => ({ focos: numero(et.focos, 1), beneficio: texto(et.beneficio), bonus: bonusDosEfeitos(et.efeitos, volta) })),
            completo: { beneficio: texto(e.completo?.beneficio), bonus: bonusDosEfeitos(e.completo?.efeitos, volta) },
          };
          itens.push(item);
          break;
        }
        case "origem": {
          if (!soChaves(e, ["id", "nome", "lore", "bonusAtributos", "caracteristicas", "efeitos", "clas"])) return null;
          if (e.bonusAtributos != null && !soChaves(e.bonusAtributos, ATRIBUTOS)) return null;
          const chars = Array.isArray(e.caracteristicas) ? e.caracteristicas : [];
          let livres = { quantidade: 0, maximo: 1, entre: [...ATRIBUTOS] };
          const normais = [];
          for (const c of chars) {
            if (c?.bonus) {
              const b = c.bonus;
              if (livres.quantidade || !soChaves(c, ["id", "nome", "descricao", "bonus"])
                || !soChaves(b, ["distribuir", "maxPorAtributo", "entre"]) || c.id !== `${e.id}_pontos_livres`) return null;
              const l = { quantidade: numero(b.distribuir), maximo: numero(b.maxPorAtributo, 1), entre: ATRIBUTOS.filter((a) => (b.entre ?? []).includes(a)) };
              if (c.nome !== NOME_PONTOS_LIVRES || c.descricao !== textoDosPontosLivres(l)) return null;
              livres = l;
            } else if (caracteristicaOk(c)) normais.push(daCaracteristica(c));
            else return null;
          }
          const partes = repartir(e.efeitos, normais);
          if (!partes) return null;
          const item = {
            ...comChave(e.id, tipo, e.nome), lore: texto(e.lore),
            fixos: Object.entries(e.bonusAtributos ?? {}).map(([attr, valor]) => ({ attr, valor: numero(valor) })),
            livres,
            caracteristicas: normais.map((c) => ({ ...c, bonus: bonusDosEfeitos(partes.porNome[c.nome], volta) })),
            bonus: bonusDosEfeitos(partes.raiz, volta),
          };
          for (const ref of Array.isArray(e.clas) ? e.clas : []) {
            if (!soChaves(ref, ["id", "nome"]) || !lista("clas").some((c) => c?.id === ref.id)) return null;
          }
          itens.push(item);
          break;
        }
        case "cla": {
          const dona = lista("origens").find((o) => (o?.clas ?? []).some((ref) => ref?.id === e.id));
          const c = claDoPacote(e, dona ? `item:${dona.id}` : "herdado", volta);
          if (!c) return null;
          itens.push(c);
          break;
        }
        default:
          return null;
      }
    }
  }
  /* Uma referência a item do pacote que não existe não volta: ela apontaria
     para um item que o formulário não mostra. */
  if (itens.some((i) => i.tipo === "talento" && i.origem.startsWith("item:") && !idsLocais.has(i.origem.slice(5)))) return null;

  const r = {
    v: RASCUNHO_VERSAO, id: texto(p.id), nome: texto(p.nome), autor: texto(p.autor), resumo: texto(p.resumo),
    categoria: "", versao: texto(p.versao) || "1.0.0", descricao: texto(p.descricao), itens,
  };
  const dita = texto(p.categoria);
  if (dita && dita !== categoriaSugerida(r)) r.categoria = dita;
  return r;

  function claDoPacote(cla, dono, v) {
    if (!soChaves(cla, ["id", "nome", "lore", "caracteristicas", "efeitos"])) return null;
    const chars = Array.isArray(cla.caracteristicas) ? cla.caracteristicas : [];
    if (!chars.every(caracteristicaOk)) return null;
    const normais = chars.map(daCaracteristica);
    const partes = repartir(cla.efeitos, normais);
    if (!partes) return null;
    return {
      ...comChave(cla.id, "cla", cla.nome), lore: texto(cla.lore), dono,
      caracteristicas: normais.map((c) => ({ ...c, bonus: bonusDosEfeitos(partes.porNome[c.nome], v) })),
      bonus: bonusDosEfeitos(partes.raiz, v),
    };
  }
}

/* ============================================================ */
/* PROBLEMAS DO FORMULÁRIO                                       */
/* ============================================================ */
/**
 * O que falta no rascunho, antes do `validarPacote`. Cada problema traz a
 * `chave` do item (ou nula, para o pacote) e o texto em âmbar.
 */
export function problemasDoRascunho(r) {
  const out = [];
  const add = (chave, t) => out.push({ chave, texto: t });
  if (!texto(r?.nome).trim()) out.push({ chave: null, campo: "nome", texto: "Falta o Nome do Homebrew" });
  const itens = Array.isArray(r?.itens) ? r.itens : [];
  if (!itens.length) out.push({ chave: null, campo: "itens", texto: "O Homebrew Ainda Não Tem Nenhum Item" });
  const chaves = new Set(itens.map((i) => i.chave));
  const doTipo = (chave, tipo) => itens.some((i) => i.chave === chave && i.tipo === tipo);
  for (const i of itens) {
    const nome = texto(i.nome).trim() || rotuloDoTipo(i.tipo);
    if (!texto(i.nome).trim()) add(i.chave, `${rotuloDoTipo(i.tipo)} sem Nome`);
    if (["talento", "aptidao", "apice", "melhoria"].includes(i.tipo) && !texto(i.descricao).trim()) add(i.chave, `${nome}: Falta a Descrição`);
    if (i.tipo === "talento" && i.grupo === "origem") {
      const o = texto(i.origem);
      if (!o || (o.startsWith("item:") && !doTipo(o.slice(5), "origem"))) add(i.chave, `${nome}: Escolha a Origem do Talento`);
    }
    if (i.tipo === "arma" && texto(i.tipoDano).startsWith("item:") && !doTipo(i.tipoDano.slice(5), "tipoDano")) add(i.chave, `${nome}: Escolha o Tipo de Dano`);
    if (i.tipo === "cla") {
      const d = texto(i.dono);
      if (d.startsWith("item:") && !doTipo(d.slice(5), "origem")) add(i.chave, `${nome}: Escolha a Origem do Clã`);
      if (!(i.caracteristicas ?? []).length) add(i.chave, `${nome}: o Clã Precisa de uma Característica`);
    }
    for (const c of i.caracteristicas ?? []) {
      if (!texto(c.nome).trim() || !texto(c.descricao).trim()) add(i.chave, `${nome}: Característica sem Nome ou Descrição`);
    }
    const nomesChar = (i.caracteristicas ?? []).map((c) => texto(c.nome).trim()).filter(Boolean);
    if (new Set(nomesChar).size !== nomesChar.length) add(i.chave, `${nome}: Duas Características com o Mesmo Nome`);
    if (i.tipo === "treinamento") {
      (i.etapas ?? []).forEach((et, n) => { if (!texto(et.beneficio).trim()) add(i.chave, `${nome}: Falta o Benefício da Etapa ${n + 1}`); });
    }
    for (const req of i.requisitos ?? []) {
      if (req.tipo === "nota" && !texto(req.texto).trim()) add(i.chave, `${nome}: Requisito sem Texto`);
      if (req.tipo === "pericia" && !texto(req.pericia)) add(i.chave, `${nome}: Escolha a Perícia do Requisito`);
    }
    const blocos = [i.bonus, ...(i.etapas ?? []).map((e) => e.bonus), i.completo?.bonus,
      ...(i.caracteristicas ?? []).map((c) => c.bonus)].filter(Boolean);
    for (const b of blocos) {
      if (b.avancado) continue;
      for (const l of b.linhas ?? []) {
        if (!Number.isFinite(Number(l.valor)) || String(l.valor).trim() === "") add(i.chave, `${nome}: Bônus sem Valor`);
        if (BONUS_BY_CANAL[l.canal]?.alvo && !texto(l.alvo)) add(i.chave, `${nome}: Escolha o Alvo do Bônus`);
        const q = texto(l.quando);
        if (q.startsWith("estado:") && !chaves.has(q.slice(7))) add(i.chave, `${nome}: o Estado do Bônus Foi Removido`);
      }
    }
  }
  return out;
}
