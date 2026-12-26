/* VTT dos Encontros, o PACOTE NATIVO `.grimorio-cena`: exportar e reimportar cenas (C-10 com os tetos de C-20).
   Tarefa T-25, 2026-12-13. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.9, 4.5 e 4.6.

   O ENVELOPE é o de contrato-pacote.js, em JSON comprimido com o gzip do navegador. Quem cobra os tetos é a guarda
   de T-59 (importar/limites.js): nada aqui decodifica, faz parse ou grava antes dela.

   EXPORTAR (`exportarPacote`). Recusa o que o importador recusaria. A mídia vai dentro, em base64, os originais byte a
   byte. A MINIATURA não vai e a cena sai com `miniatura: null`: ela é um WEBP derivado em cada aparelho, com outro
   SHA-256 em cada navegador, e nasce de novo na importação. Os tokens saem com `versao: 0` e a chave sem trilha nem
   remoções, que são da luta de origem. O Encontro vai SEM FICHA: todo combatente sai como marcador (nome, iniciativa,
   lado, visão e a Vida que o marcador já tinha), sem ficha, referência, sessão, snapshot nem conta.
   Sem Conteúdo do Mestre (`incluirMestre: false`) saem as notas e desenhos que não são para todos, as regiões ocultas,
   os tokens em Esconder no Mapa e os combatentes Ocultos, a porta secreta vira parede e todo campo desconhecido fica
   de fora.

   IMPORTAR tem três passos, para um lote de vários arquivos só gravar quando todos passaram:
     1. `inspecionarPacote(arquivo)`, o `inspecionar` do `conferirLote` de T-59. Não decodifica nem grava.
     2. `prepararImportacao(item, opcoes)`: recalcula o SHA-256 de cada mídia e monta o plano. Não grava.
     3. `gravarImportacao(plano, opcoes)`: mídia primeiro e cenas depois (`gravarLote`), o Encontro por último. Falha no
        meio desfaz.
   `importarPacote(arquivo, opcoes)` faz os três. Mesmo id e mesmo conteúdo, pula. Mesmo id e conteúdo diferente volta
   `{ ok: false, perguntar: true, conflitos }`, e a tela chama de novo com `decisoes` ("substituir" ou "copia").
   Substituir o Encontro nunca tira combatente nem ficha que só o aparelho tem.

   AS PORTAS. `loja` é a de cena-loja.js e `deposito` o de midia.js. `encontros` é de quem chama (a lista do app):
   `{ ler(id), lerVtt(id), gravar(encontro), gravarVtt(id, chave), apagar(id) }`, e `gravarVtt` é o
   `gravarVttDoEncontro(id, () => chave)`. Este módulo NUNCA escreve `afty_cena_v1:` nem `afty_vtt_v1:` direto (C-22).
   Sem `encontros`, as cenas entram e o Encontro volta preparado em `encontroPendente`.

   CENA APAGADA NA NUVEM. Gravar de novo um id que já tem lápide vira Cópia de Conflito na sincronia. Por isso o id
   apagado (lido de `nuvem_vtt_estado_v1`) entra como `<id>-r1`, sempre o mesmo, e a segunda importação não duplica.

   Não é FOLHA. O modelo do Encontro só é alcançado por `import()`, ao Importar Como Cópia. */

import { FORMATO_PACOTE, VERSAO_PACOTE, lerPacote } from "./contrato-pacote.js";
import {
  BLOQUEIO_PADRAO, GRUPOS, ID_MAX, AVISOS_CENA, chaveDaCena, medirCena, normalizarCena, versaoFutura,
} from "./contrato-cena.js";
import {
  chaveDoVtt, medirChaveVtt, normalizarChaveVtt, versaoFutura as chaveFutura,
} from "./contrato-chave.js";
import { AVISOS_IMPORTACAO } from "./contrato-limites.js";
import {
  abrirImagemBase64, abrirJson, conferirArquivos, conferirDadosCriticos, conferirExportacao, conferirLote,
  descomprimirPacote, elementosDasCenas, gravarLote, inspecionarBase64, inspecionarImagem,
} from "./importar/limites.js";
import { sha256De } from "./midia.js";
import { hashDoTexto, novoIdDeCena } from "./cena-loja.js";
import { vttLigado } from "./telas/preferencia.js";

export const EXTENSAO_PACOTE = ".grimorio-cena";
/** Cópia de CHAVE_ESTADO_VTT de src/nuvem/nuvem-sync.js (o assert confere). Só é lida. */
const CHAVE_ESTADO_VTT = "nuvem_vtt_estado_v1";

export const AVISOS_DO_PACOTE_VTT = Object.freeze({
  IMAGEM_AUSENTE: "Imagem Ausente",
  SEM_CENA: "Pacote sem Cena",
  MAPA_NO_LIMITE: "Mapa no Limite",
  DESLIGADO: "VTT Desligado",
  NAO_GRAVOU: "Encontro Não Gravado",
});
const P = AVISOS_DO_PACOTE_VTT;
const A = AVISOS_IMPORTACAO;

/* Cópias de encontros/modelo.js e afty-encontro.js (o assert confere). */
const VISOES = ["oculta", "nome", "barra", "aberta"];
const LADOS = ["inimigo", "jogador", "aliado"];
const VERSAO_ENCONTRO = 2;

const recusa = (aviso, extra) => ({ ok: false, aviso, ...extra });

/* ============================================================ */
/* UTILIDADES                                                    */
/* ============================================================ */

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const idValido = (v) => typeof v === "string" && v.length > 0 && v.length <= ID_MAX && v !== "__proto__";
const inteiro = (v) => (Number.isFinite(v) ? Math.trunc(v) : 0);
const instante = (v) => (Number.isInteger(v) && v >= 0 ? v : null);
const pegar = (o, campos) => Object.fromEntries(campos.filter((k) => Object.hasOwn(o, k)).map((k) => [k, o[k]]));

/** Cópia funda sem nenhuma chave `__proto__` (o `JSON.parse` a cria como campo próprio). */
function semProto(v) {
  if (Array.isArray(v)) return v.map(semProto);
  if (!ehObjeto(v)) return v;
  return Object.fromEntries(Object.entries(v).filter(([k]) => k !== "__proto__").map(([k, x]) => [k, semProto(x)]));
}

/** JSON com as chaves em ordem, para comparar conteúdo. */
export const jsonCanonico = (v) => JSON.stringify(v ?? null, (_, x) => (
  ehObjeto(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x
));

/** As cenas que uma chave do VTT cita (cena ativa, tokens e avulsos). */
export function cenasDoEncontro(vtt) {
  const ids = [vtt?.cenaAtiva, ...Object.values(vtt?.tokens ?? {}).map((t) => t?.cenaId), ...(vtt?.avulsos ?? []).map((a) => a?.cenaId)];
  return [...new Set(ids.filter(idValido))];
}

const midiasDasCenas = (cenas) => cenas.flatMap((c) => (c.pisos ?? []).flatMap((p) => (p.mapas ?? []).map((m) => m.midia)));
const midiasDosAvulsos = (vtt) => (vtt?.avulsos ?? []).map((a) => a.midia).filter(Boolean);

/* ============================================================ */
/* SEM CONTEÚDO DO MESTRE                                        */
/* ============================================================ */

const formaPublica = (f) => pegar(f, ["tipo", "pontos"]);

function pisoParaJogadores(piso, veLuz) {
  const paredes = piso.paredes.map((p) => ({ ...pegar(p, ["id", "a", "b", "tipo"]), bloqueia: pegar(p.bloqueia, ["movimento", "visao", "luz"]) }));
  /* A porta secreta é parede para quem joga (seção 3.5). Tirá-la abriria um buraco. O id é outro, e a lista se ordena,
     para o arquivo não contar onde as portas estavam. */
  const secretas = piso.portas.filter((p) => p.secreta);
  if (secretas.length) {
    const ids = new Set(paredes.map((p) => p.id));
    for (const porta of secretas) {
      let id = `parede-${hashDoTexto(porta.id)}`;
      while (ids.has(id)) id += "x";
      ids.add(id);
      paredes.push({ id, a: porta.a, b: porta.b, tipo: "parede", bloqueia: { ...BLOQUEIO_PADRAO.parede } });
    }
    paredes.sort((a, b) => (a.id < b.id ? -1 : 1));
  }
  return {
    ...pegar(piso, ["id", "nome", "ordem", "alturaM"]),
    mapas: piso.mapas.map((m) => pegar(m, ["midia", "x", "y", "largura", "altura", "rotacao"])),
    paredes,
    portas: piso.portas.filter((p) => !p.secreta).map((p) => pegar(p, ["id", "a", "b", "estado", "secreta", "solta"])),
    luzes: piso.luzes.filter(veLuz).map((l) => pegar(l, [
      "id", "x", "y", "raioClaroM", "raioPenumbraM", "cor", "intensidade", "bloqueadaPorParede", "presaA", "ligada", "visaoCompartilhada",
    ])),
    regioes: piso.regioes.filter((r) => r.visivelPara !== "mestre").map((r) => ({
      ...pegar(r, ["id", "comportamento", "visivelPara"]),
      forma: formaPublica(r.forma),
      destino: r.destino && pegar(r.destino, ["cenaId", "piso", "x", "y"]),
    })),
    nevoa: { ligada: piso.nevoa.ligada, passos: piso.nevoa.passos.map((p) => ({ modo: p.modo, forma: formaPublica(p.forma) })) },
  };
}

/**
 * A cena como um jogador pode tê-la. `visiveis` é o conjunto dos combatentes que os jogadores veem: a luz presa a um
 * token fora dele sai junto (sem o conjunto, toda luz presa sai).
 */
export function cenaParaJogadores(cena, { visiveis = null } = {}) {
  const c = normalizarCena(cena);
  const veLuz = (l) => !l.escondida && (!l.presaA || !!visiveis?.has(l.presaA));
  return normalizarCena({
    ...pegar(c, ["id", "versao", "nome", "grupo", "etiquetas", "pasta", "miniatura", "largura", "altura", "criadoEm", "atualizadoEm"]),
    grade: pegar(c.grade, ["tipo", "celulaPx", "deslocX", "deslocY", "metrosPorCelula"]),
    ambiente: pegar(c.ambiente, ["luz", "cor"]),
    pisos: c.pisos.map((p) => pisoParaJogadores(p, veLuz)),
    desenhos: c.desenhos.filter((d) => d.camada === "publica" && d.publico === "todos")
      .map((d) => ({ ...pegar(d, ["id", "camada", "forma", "cor", "pontos", "publico", "piso", "texto"]), autor: null })),
    notas: c.notas.filter((n) => n.publico === "todos")
      .map((n) => pegar(n, ["id", "x", "y", "titulo", "texto", "publico", "piso"])),
    origem: c.origem && { ...pegar(c.origem, ["formato", "versaoFormato", "produtor", "importadoEm"]), arquivo: null, sha256: null },
  });
}

/* ============================================================ */
/* O ENCONTRO SEM FICHA                                          */
/* ============================================================ */

/* Todo combatente sai como o marcador que o modelo faria dele sem a ficha. */
function marcadorDe(c) {
  const lado = LADOS.includes(c.flags?.lado) ? c.flags.lado : c.tipo === "personagem" ? "jogador" : "inimigo";
  /* O personagem não tem visão: a Sala nunca o esconde por ela, e o que vier escrito nele não vale. Sem visão
     escrita, a criatura e o inimigo nascem Ocultos. */
  const visao = c.tipo === "personagem" ? "nome"
    : VISOES.includes(c.visao) ? c.visao : c.tipo === "criatura" || lado === "inimigo" ? "oculta" : "nome";
  const pvMax = c.tipo === "marcador" ? inteiro(c.vida?.pvMax) : 0;
  const pv = c.vida?.pv == null ? pvMax : Math.min(pvMax, Math.max(0, inteiro(c.vida.pv)));
  return {
    id: c.id,
    motor: null,
    tipo: "marcador",
    nome: typeof c.nome === "string" && c.nome ? c.nome : "Combatente",
    iniciativa: { rolagem: 0, mod: inteiro(c.iniciativa?.mod), total: 0, manual: false },
    flags: { abatido: !!c.flags?.abatido, foraDaOrdem: !!c.flags?.foraDaOrdem, lado },
    visao,
    dono: {
      conta: null,
      papel: ["mestre", "jogador"].includes(c.dono?.papel) ? c.dono.papel : c.tipo === "personagem" ? "jogador" : "mestre",
    },
    ...(pvMax >= 1 ? { vida: { pv, pvMax } } : {}),
  };
}

/**
 * A estrutura do Encontro, sem ficha, sem a luta e sem histórico. `jogadores` tira quem eles não veem (`ocultar`) e a
 * Vida de quem não está Aberto. Volta null sem id. Idempotente.
 */
export function estruturaDoEncontro(encontro, { jogadores = false, ocultar = new Set() } = {}) {
  if (!ehObjeto(encontro) || !idValido(encontro.id)) return null;
  const vistos = new Set();
  const combatentes = [];
  for (const c of Array.isArray(encontro.combatentes) ? encontro.combatentes : []) {
    if (!ehObjeto(c) || !idValido(c.id) || vistos.has(c.id) || ocultar.has(c.id)) continue;
    vistos.add(c.id);
    const marcador = marcadorDe(c);
    if (jogadores && marcador.visao !== "aberta") delete marcador.vida;
    combatentes.push(marcador);
  }
  return {
    id: encontro.id,
    versao: VERSAO_ENCONTRO,
    grupo: GRUPOS.includes(encontro.grupo) ? encontro.grupo : null,
    nome: typeof encontro.nome === "string" && encontro.nome ? encontro.nome : "Encontro",
    pastaId: null,
    criadoEm: instante(encontro.criadoEm),
    atualizadoEm: instante(encontro.atualizadoEm),
    status: "planejando",
    rodada: 1,
    ativoId: null,
    combatentes,
    log: [],
    pedidos: [],
    config: { aceitarSozinho: !!encontro.config?.aceitarSozinho },
  };
}

/** A chave normalizada, sem o token que uma remoção igual ou mais nova já escondeu (C-01). */
function chaveSemRemovidos(vtt, encontroId) {
  const n = normalizarChaveVtt(ehObjeto(vtt) ? { ...vtt, encontroId } : null);
  if (!n) return null;
  const { removidos, ...chave } = n;
  const tokens = Object.fromEntries(Object.entries(chave.tokens)
    .filter(([id, t]) => !(ehObjeto(removidos?.[id]) && t.versao <= removidos[id].versao)));
  return { ...chave, tokens };
}

/** A parte da chave do VTT que vai no pacote: só os combatentes `ids` e as cenas `cenas` (Map de id para cena). */
function chaveDoPacote(chave, { ids, cenas, jogadores }) {
  const sobreIds = (mapa) => Object.fromEntries(Object.entries(mapa ?? {}).filter(([id]) => ids.has(id)));
  const temLuz = (cenaId, luzId) => cenas.get(cenaId)?.pisos.some((p) => p.luzes.some((l) => l.id === luzId));
  const tokens = Object.fromEntries(Object.entries(chave.tokens)
    .filter(([id, t]) => ids.has(id) && cenas.has(t.cenaId))
    .map(([id, t]) => [id, jogadores
      ? { ...pegar(t, ["cenaId", "piso", "x", "y", "elevacao", "escondido", "tamanhoManual"]), luzId: temLuz(t.cenaId, t.luzId) ? t.luzId : null, versao: 0 }
      : { ...t, versao: 0 }]));
  const avulsos = chave.avulsos.filter((a) => cenas.has(a.cenaId))
    .map((a) => (jogadores ? pegar(a, ["id", "cenaId", "piso", "x", "y", "midia", "nome", "escala"]) : a));
  const movimento = jogadores ? pegar(chave.movimento, ["modo", "limitar", "diagonal", "excecoes"]) : chave.movimento;
  const automacao = jogadores ? pegar(chave.automacao, ["pausada", "itens", "excecoes"]) : chave.automacao;
  const visao = jogadores ? pegar(chave.visao, ["revelarAoSerVisto", "compartilhadaEntreJogadores"]) : chave.visao;
  const base = jogadores ? { versao: chave.versao, encontroId: chave.encontroId } : chave;
  return {
    ...base,
    cenaAtiva: cenas.has(chave.cenaAtiva) ? chave.cenaAtiva : null,
    tokens,
    avulsos,
    movimento: { ...movimento, excecoes: sobreIds(movimento.excecoes) },
    automacao: { ...automacao, excecoes: sobreIds(automacao.excecoes) },
    visao,
    trilha: [],
  };
}

/* O Encontro e a chave dele como o pacote os leva. A mesma conta serve para comparar com o que já está no aparelho. */
function blocoDoEncontro(encontro, vtt, { cenas, jogadores }) {
  const chave = chaveSemRemovidos(vtt, encontro?.id);
  const ocultar = new Set();
  if (jogadores) {
    for (const c of encontro?.combatentes ?? []) {
      if (ehObjeto(c) && marcadorDe(c).visao === "oculta") ocultar.add(c.id);
    }
    for (const [id, t] of Object.entries(chave?.tokens ?? {})) if (t.escondido) ocultar.add(id);
  }
  const estrutura = estruturaDoEncontro(encontro, { jogadores, ocultar });
  if (!estrutura) return null;
  const ids = new Set(estrutura.combatentes.map((c) => c.id));
  return { estrutura, vtt: chave && chaveDoPacote(chave, { ids, cenas, jogadores }) };
}

/* ============================================================ */
/* EXPORTAR                                                      */
/* ============================================================ */

const porId = (a, b) => (a.id < b.id ? -1 : 1);
const bytesDoTexto = (texto) => new TextEncoder().encode(texto).length;
const PEDACO = 3 * 8192; // múltiplo de 3: os pedaços de base64 se emendam

async function base64EmPartes(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const partes = [];
  for (let i = 0; i < bytes.length; i += PEDACO) {
    partes.push(btoa(String.fromCharCode.apply(null, bytes.subarray(i, i + PEDACO))));
  }
  return new Blob(partes);
}

export function nomeDoArquivo(cenas) {
  const nome = String(cenas?.[0]?.nome ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "");
  return `${nome || "cena"}${EXTENSAO_PACOTE}`;
}

/**
 * Gera o `.grimorio-cena`. `cenas` são as cenas C-02 (o `lerCena` da loja), `encontro` e `vtt` são opcionais,
 * `deposito` precisa de `original(sha)`. Volta `{ ok, blob, nome, cenas, midias }` ou uma recusa
 * (`{ ok: false, aviso }`, com `calibrar` na cena sem escala e `faltando` na imagem ausente).
 */
export async function exportarPacote({
  cenas = [], encontro = null, vtt = null, incluirMestre = true, app = null, agora = Date.now, deposito,
} = {}) {
  const lidas = new Map();
  for (const bruta of cenas) {
    if (versaoFutura(bruta)) return recusa(A.VERSAO_NAO_SUPORTADA, { cenaId: bruta.id });
    const cena = normalizarCena(bruta);
    if (!cena) return recusa(A.ARQUIVO_INVALIDO);
    if (!(cena.grade.celulaPx > 0)) return recusa(null, { calibrar: true, cenaId: cena.id });
    if (medirCena(cena).estado === "limite") return recusa(AVISOS_CENA.LIMITE, { cenaId: cena.id });
    lidas.set(cena.id, cena);
  }
  if (!lidas.size) return recusa(P.SEM_CENA);

  const jogadores = !incluirMestre;
  if (encontro && vtt && chaveFutura(vtt)) return recusa(A.VERSAO_NAO_SUPORTADA);
  /* Primeiro o Encontro (ele diz quem os jogadores veem), depois as cenas, depois os tokens sobre as cenas prontas. */
  const previa = encontro ? blocoDoEncontro(encontro, null, { cenas: lidas, jogadores }) : null;
  if (encontro && !previa) return recusa(A.ARQUIVO_INVALIDO);
  let visiveis = null;
  if (previa) {
    const escondidos = jogadores
      ? Object.entries(chaveSemRemovidos(vtt, encontro.id)?.tokens ?? {}).filter(([, t]) => t.escondido).map(([id]) => id) : [];
    visiveis = new Set(previa.estrutura.combatentes.map((c) => c.id).filter((id) => !escondidos.includes(id)));
  }
  const saida = [...lidas.values()]
    .map((c) => ({ ...(jogadores ? cenaParaJogadores(c, { visiveis }) : c), miniatura: null }))
    .sort(porId);
  const bloco = encontro ? blocoDoEncontro(encontro, vtt, { cenas: new Map(saida.map((c) => [c.id, c])), jogadores }) : null;
  if (bloco?.vtt && !medirChaveVtt(bloco.vtt).cabe) return recusa(P.MAPA_NO_LIMITE);

  const midias = [];
  const faltando = [];
  for (const sha256 of [...new Set([...midiasDasCenas(saida), ...midiasDosAvulsos(bloco?.vtt)])].sort()) {
    const blob = await deposito.original(sha256);
    if (!blob) {
      faltando.push(sha256);
      continue;
    }
    const ficha = await inspecionarImagem(blob);
    if (!ficha.ok) return recusa(ficha.aviso, { midia: sha256 });
    if (await sha256De(blob) !== sha256) return recusa(A.IMAGEM_INVALIDA, { midia: sha256 });
    midias.push({ sha256, tipo: ficha.tipo, largura: ficha.largura, altura: ficha.altura, bytes: blob.size, blob });
  }
  if (faltando.length) return recusa(P.IMAGEM_AUSENTE, { faltando });

  const inicio = `{"formato":${JSON.stringify(FORMATO_PACOTE)},"versao":${VERSAO_PACOTE},"geradoEm":${JSON.stringify(agora())}`
    + `,"app":${JSON.stringify(typeof app === "string" ? app : null)},"cenas":${JSON.stringify(saida)},"midia":[`;
  const abre = midias.map((m, i) => `${i ? "," : ""}{"sha256":"${m.sha256}","tipo":"${m.tipo}","largura":${m.largura},"altura":${m.altura},"dados":"`);
  const fecha = '"}';
  const fim = `],"encontro":${JSON.stringify(bloco)},"conteudoDoMestre":${incluirMestre === true}}`;

  /* Os tamanhos saem antes de qualquer base64 existir. */
  const jsonBytes = bytesDoTexto(inicio) + abre.reduce((s, t) => s + t.length + fecha.length, 0) + bytesDoTexto(fim);
  const descomprimidoBytes = jsonBytes + midias.reduce((s, m) => s + 4 * Math.ceil(m.bytes / 3), 0);
  const cabe = conferirExportacao({ midias, cenas: saida, jsonBytes, descomprimidoBytes });
  if (!cabe.ok) return cabe;

  const partes = [inicio];
  for (let i = 0; i < midias.length; i++) partes.push(abre[i], await base64EmPartes(midias[i].blob), fecha);
  partes.push(fim);
  const comprimido = await new Response(new Blob(partes).stream().pipeThrough(new CompressionStream("gzip"))).blob();
  const blob = comprimido.slice(0, comprimido.size, "application/gzip");
  const volume = conferirArquivos([blob]);
  if (!volume.ok) return recusa(volume.aviso);
  return { ok: true, blob, nome: nomeDoArquivo(saida), cenas: saida.length, midias: midias.length };
}

/* ============================================================ */
/* IMPORTAR, 1: INSPECIONAR                                      */
/* ============================================================ */

/**
 * O `inspecionar` do `conferirLote`: abre o gzip contando o que sai, tira as imagens antes do `JSON.parse`, confere o
 * envelope e lê o cabeçalho de cada imagem. Nada é decodificado nem gravado.
 */
export async function inspecionarPacote(arquivo) {
  const aberto = await descomprimirPacote(arquivo);
  if (!aberto.ok) return aberto;
  const json = abrirJson(aberto.bytes, [["midia", "*", "dados"]]);
  if (!json.ok) return json;
  const dados = semProto(json.dados);
  const lido = lerPacote(dados, { cena: normalizarCena, chave: normalizarChaveVtt });
  if (!lido.ok) return lido;
  const { cenas, encontro: doArquivo, midia, conteudoDoMestre, geradoEm, app } = lido.pacote;

  if (!Array.isArray(dados.cenas) || !dados.cenas.length) return recusa(P.SEM_CENA);
  /* O `lerPacote` descarta calado a cena que o normalizador recusa: pacote com cena a menos não entra. */
  if (cenas.length !== dados.cenas.length || new Set(cenas.map((c) => c.id)).size !== cenas.length) return recusa(A.ARQUIVO_INVALIDO);
  if (cenas.some(versaoFutura)) return recusa(A.VERSAO_NAO_SUPORTADA);

  let encontro = null;
  if (dados.encontro != null) {
    if (!doArquivo) return recusa(A.ARQUIVO_INVALIDO);
    if (doArquivo.estrutura.versao !== VERSAO_ENCONTRO) return recusa(A.VERSAO_NAO_SUPORTADA);
    if (dados.encontro.vtt != null && !doArquivo.vtt) return recusa(A.ARQUIVO_INVALIDO);
    if (doArquivo.vtt && chaveFutura(doArquivo.vtt)) return recusa(A.VERSAO_NAO_SUPORTADA);
    /* Arquivo de terceiro: passa pela mesma limpeza, então ficha ou Addon colados nele não entram. */
    encontro = blocoDoEncontro(doArquivo.estrutura, doArquivo.vtt, { cenas: new Map(cenas.map((c) => [c.id, c])), jogadores: false });
    if (!encontro) return recusa(A.ARQUIVO_INVALIDO);
  }

  const midias = [];
  for (const m of midia) {
    const trecho = /^\d{8}$/.test(m.dados) ? json.trechos[Number(m.dados)] : null;
    if (!trecho) return recusa(A.IMAGEM_INVALIDA);
    const imagem = inspecionarBase64(trecho);
    if (!imagem.ok) return imagem;
    if (imagem.tipo !== m.tipo) return recusa(A.IMAGEM_INVALIDA);
    // A escala é de cada cena e quem a cobra é o `gravarLote`: aqui só a imagem e a dimensão declarada.
    const critico = conferirDadosCriticos({ imagem, semVersao: true, dimensaoDeclarada: { largura: m.largura, altura: m.altura }, celulaPx: 1 });
    if (!critico.ok) return critico;
    midias.push({ sha256: m.sha256, tipo: m.tipo, largura: m.largura, altura: m.altura, trecho });
  }
  return {
    ok: true,
    imagens: midias,
    elementos: elementosDasCenas(cenas),
    midias,
    pacote: { cenas, encontro, conteudoDoMestre, geradoEm, app },
  };
}

/* ============================================================ */
/* IMPORTAR, 2: PREPARAR                                         */
/* ============================================================ */

/** As chaves que a nuvem pessoal já apagou, pelo estado do caminho do VTT. */
function lapides(armazem) {
  try {
    const estado = JSON.parse(armazem.getItem(CHAVE_ESTADO_VTT) ?? "null");
    return ehObjeto(estado?.apagadas) ? estado.apagadas : {};
  } catch {
    return {};
  }
}

/** O id que este pacote usa aqui: o dele, ou o primeiro `-rN` sem lápide quando o dele foi apagado na nuvem. */
async function idSemLapide(id, existe, apagado) {
  let atual = id;
  for (let n = 1; n < 100 && apagado(atual) && !(await existe(atual)); n++) atual = `${id.slice(0, ID_MAX - 8)}-r${n}`;
  return atual;
}

/* O conteúdo de uma cena, sem o que é da biblioteca deste aparelho. */
function conteudoDaCena(cena) {
  const { criadoEm: _c, atualizadoEm: _a, miniatura: _m, grupo: _g, pasta: _p, ...resto } = cena;
  return jsonCanonico(resto);
}

function conteudoDoEncontro({ estrutura, vtt }) {
  const { criadoEm: _c, atualizadoEm: _a, grupo: _g, ...resto } = estrutura;
  return jsonCanonico({ estrutura: resto, vtt });
}

const trocar = (mapa, id) => mapa.get(id) ?? id;

function comCenasTrocadas(cena, cenas, combatentes) {
  return {
    ...cena,
    pisos: cena.pisos.map((p) => ({
      ...p,
      luzes: p.luzes.map((l) => (l.presaA ? { ...l, presaA: trocar(combatentes, l.presaA) } : l)),
      regioes: p.regioes.map((r) => (r.destino ? { ...r, destino: { ...r.destino, cenaId: trocar(cenas, r.destino.cenaId) } } : r)),
    })),
  };
}

const chaveComCenasTrocadas = (vtt, cenas) => vtt && ({
  ...vtt,
  cenaAtiva: vtt.cenaAtiva && trocar(cenas, vtt.cenaAtiva),
  tokens: Object.fromEntries(Object.entries(vtt.tokens).map(([id, t]) => [id, { ...t, cenaId: trocar(cenas, t.cenaId) }])),
  avulsos: vtt.avulsos.map((a) => ({ ...a, cenaId: trocar(cenas, a.cenaId) })),
});

/* Substituir o Encontro: o arquivo manda no mapa e nos marcadores, e o que só o aparelho tem (ficha, sessão, combatente
   e token que o arquivo não traz, a luta em andamento) fica. */
function encontroSubstituido(local, estrutura) {
  const doPacote = new Map(estrutura.combatentes.map((c) => [c.id, c]));
  const aqui = new Set(local.combatentes.map((c) => c.id));
  return {
    ...local,
    nome: estrutura.nome,
    combatentes: [
      ...local.combatentes.map((c) => (c.tipo === "marcador" && doPacote.has(c.id) ? doPacote.get(c.id) : c)),
      ...estrutura.combatentes.filter((c) => !aqui.has(c.id)),
    ],
  };
}

function chaveSubstituida(local, doPacote, cenasDoArquivo) {
  if (!doPacote) return null;
  if (!local) return doPacote;
  const novos = new Set(doPacote.avulsos.map((a) => a.id));
  return {
    ...local,
    ...doPacote,
    cenaAtiva: doPacote.cenaAtiva ?? local.cenaAtiva,
    tokens: { ...local.tokens, ...doPacote.tokens },
    avulsos: [...(local.avulsos ?? []).filter((a) => !cenasDoArquivo.has(a.cenaId) && !novos.has(a.id)), ...doPacote.avulsos],
    movimento: { ...doPacote.movimento, excecoes: { ...local.movimento?.excecoes, ...doPacote.movimento.excecoes } },
    automacao: { ...doPacote.automacao, excecoes: { ...local.automacao?.excecoes, ...doPacote.automacao.excecoes } },
    trilha: local.trilha ?? [],
  };
}

/**
 * Do item inspecionado ao plano, sem gravar. Recalcula o SHA-256 de cada mídia (uma decodificada por vez), compara com o
 * que há no aparelho e resolve os ids. `decisoes`: "substituir", "copia" ou um mapa de id do pacote para uma das duas.
 * `grupo`: a lista em que as cenas e o Encontro gravados entram. Volta `{ ok, plano }`, `{ ok: false, perguntar, conflitos }`
 * ou uma recusa.
 */
export async function prepararImportacao(item, {
  loja, deposito, encontros = null, decisoes = {}, grupo = null, armazem = globalThis.localStorage,
  gerarIdDeCena = novoIdDeCena, modelo = () => import("../modelo.js"),
} = {}) {
  if (!vttLigado(armazem, grupo ?? undefined)) return recusa(P.DESLIGADO);
  for (const m of item.midias) {
    const imagem = abrirImagemBase64(m.trecho);
    if (!imagem.ok) return imagem;
    if (await sha256De(imagem.blob) !== m.sha256) return recusa(A.IMAGEM_INVALIDA, { midia: m.sha256 });
  }

  const apagadas = lapides(armazem);
  const { conteudoDoMestre } = item.pacote;
  const doEncontro = item.pacote.encontro;
  const visiveis = doEncontro ? new Set(doEncontro.estrutura.combatentes.map((c) => c.id)) : null;
  const decisaoDe = (id) => (typeof decisoes === "string" ? decisoes : Object.hasOwn(decisoes ?? {}, id) ? decisoes[id] : null);
  const listaDe = (o) => (GRUPOS.includes(grupo) ? { ...o, grupo } : o);
  const conflitos = [];

  /* 1. Os ids que este aparelho usa (o apagado na nuvem ganha outro, sempre o mesmo). */
  const trocas = new Map();
  for (const cena of item.pacote.cenas) {
    const id = await idSemLapide(cena.id, (x) => loja.ler(x).existe, (x) => Object.hasOwn(apagadas, chaveDaCena(x)));
    if (id !== cena.id) trocas.set(cena.id, id);
  }

  /* 2. Cada cena: criar, pular, substituir ou copiar. */
  const cenas = [];
  for (const original of item.pacote.cenas) {
    const cena = { ...comCenasTrocadas(original, trocas, new Map()), id: trocar(trocas, original.id) };
    const local = loja.ler(cena.id);
    if (local.erro) return recusa(local.erro);
    let acao = "criar";
    if (local.existe) {
      const legivel = !local.futura && !local.ilegivel && !!local.cena;
      const igual = legivel && (conteudoDaCena(local.cena) === conteudoDaCena(cena)
        || (!conteudoDoMestre && conteudoDaCena(cenaParaJogadores(local.cena, { visiveis })) === conteudoDaCena(cena)));
      const decisao = decisaoDe(original.id);
      if (igual) acao = "pular";
      else if (decisao === "copia" || (decisao === "substituir" && legivel)) acao = decisao;
      else conflitos.push({ tipo: "cena", id: original.id, nome: original.nome, podeSubstituir: legivel });
    }
    cenas.push({ idDoPacote: original.id, id: cena.id, acao, cena });
  }

  /* 3. As cópias ganham id e nome antes de o Encontro as citar. */
  const paraCopia = new Map();
  for (const s of cenas) {
    if (s.acao !== "copia") continue;
    let id = gerarIdDeCena();
    while (loja.ler(id).existe) id = gerarIdDeCena();
    paraCopia.set(s.id, id);
    s.id = id;
    s.cena = { ...s.cena, id, nome: `${s.cena.nome || "Cena"} (Cópia)`, criadoEm: null, atualizadoEm: null };
  }

  /* 4. O Encontro. */
  let encontro = null;
  let combatentes = new Map();
  if (doEncontro) {
    let { estrutura, vtt } = doEncontro;
    const id = encontros ? await idSemLapide(estrutura.id, async (x) => !!(await encontros.ler(x)),
      (x) => Object.hasOwn(apagadas, chaveDoVtt(x))) : estrutura.id;
    estrutura = { ...estrutura, id };
    vtt = vtt && { ...chaveComCenasTrocadas(vtt, trocas), encontroId: id };
    const idsDasCenas = new Map(cenas.map((s) => [trocar(trocas, s.idDoPacote), s.cena]));
    const local = encontros ? await encontros.ler(id) : null;
    const localVtt = local ? (await encontros.lerVtt(id)) ?? null : null;
    let acao = encontros ? "criar" : "entregar";
    if (local) {
      const aqui = blocoDoEncontro(local, localVtt, { cenas: idsDasCenas, jogadores: !conteudoDoMestre });
      const igual = !!aqui && conteudoDoEncontro(aqui) === conteudoDoEncontro({ estrutura, vtt });
      const citaCopia = cenasDoEncontro(vtt).some((c) => paraCopia.has(c));
      const decisao = decisaoDe(doEncontro.estrutura.id);
      if (igual) acao = citaCopia ? "copia" : "pular";
      else if (decisao === "copia" || decisao === "substituir") acao = decisao;
      else conflitos.push({ tipo: "encontro", id: doEncontro.estrutura.id, nome: estrutura.nome, podeSubstituir: true });
    }
    if (conflitos.length) return { ok: false, aviso: null, perguntar: true, conflitos };
    vtt = chaveComCenasTrocadas(vtt, paraCopia);

    if (acao === "copia") {
      const { duplicarEncontro, remapearVttDaCopia } = await modelo();
      const copia = duplicarEncontro(estrutura, { comMapaIds: true });
      combatentes = copia.mapaIds;
      estrutura = copia.encontro;
      vtt = vtt && remapearVttDaCopia(vtt, estrutura.id, combatentes);
    } else if (acao === "substituir") {
      const doArquivo = new Set([...idsDasCenas.keys()].map((c) => trocar(paraCopia, c)));
      estrutura = encontroSubstituido(local, estrutura);
      vtt = chaveSubstituida(localVtt, vtt, doArquivo);
    }
    if (vtt && !medirChaveVtt(vtt).cabe) return recusa(P.MAPA_NO_LIMITE);
    encontro = {
      id: estrutura.id,
      acao,
      estrutura: acao === "substituir" ? estrutura : listaDe(estrutura),
      vtt,
      antes: local,
      vttAntes: localVtt,
    };
  }
  if (conflitos.length) return { ok: false, aviso: null, perguntar: true, conflitos };

  /* 5. As referências entre as cenas e das luzes presas, já com os ids finais. */
  for (const s of cenas) {
    if (s.acao === "pular") continue;
    s.cena = listaDe(comCenasTrocadas(s.cena, paraCopia, combatentes));
  }

  /* 6. A mídia: a das cenas e a dos avulsos, inclusive a de cena pulada que este aparelho perdeu. */
  const usadas = new Set([...midiasDasCenas(item.pacote.cenas), ...midiasDosAvulsos(doEncontro?.vtt)]);
  const noPacote = new Set(item.midias.map((m) => m.sha256));
  for (const sha256 of usadas) {
    if (!noPacote.has(sha256) && !(await deposito.tem(sha256))) return recusa(A.IMAGEM_INVALIDA, { midia: sha256 });
  }
  return { ok: true, plano: { cenas, encontro, midias: item.midias.filter((m) => usadas.has(m.sha256)) } };
}

/* ============================================================ */
/* IMPORTAR, 3: GRAVAR                                           */
/* ============================================================ */

function exigir(resposta) {
  if (resposta !== false && resposta?.ok !== false) return;
  throw Object.assign(new Error("Gravação recusada"), { aviso: resposta?.aviso ?? resposta?.erro ?? null });
}

/** Grava o plano: mídia, cenas e Encontro, nessa ordem. Falha em qualquer um desfaz o que este plano gravou. */
export async function gravarImportacao(plano, { loja, deposito, encontros = null } = {}) {
  const escritas = plano.cenas.filter((s) => s.acao !== "pular");
  const doPacote = new Set(escritas.map((s) => s.cena));
  const antes = new Map();
  for (const s of escritas) antes.set(s.id, loja.lerCena(s.id));
  const apagarMidia = (sha256) => deposito.recolher({ apenas: [sha256], carenciaMs: 0 });

  const lote = await gravarLote({ midias: plano.midias, cenas: escritas.map((s) => s.cena) }, {
    temMidia: (sha256) => deposito.tem(sha256),
    gravarMidia: (m) => {
      const imagem = abrirImagemBase64(m.trecho);
      return imagem.ok ? deposito.guardar(imagem.blob, { largura: m.largura, altura: m.altura, esperado: m.sha256 }) : imagem;
    },
    apagarMidia,
    lerCena: loja.lerCena,
    gravarCena: async (cena) => {
      // A cena que o desfazer devolve volta como estava. A do pacote ganha a miniatura deste aparelho.
      if (!doPacote.has(cena)) return loja.gravarCena(cena);
      const mapa = midiasDasCenas([cena])[0];
      const miniatura = mapa ? (await deposito.registroDe(mapa))?.miniatura ?? null : null;
      return loja.gravarCena({ ...cena, miniatura });
    },
    apagarCena: (id) => loja.apagar(id, { forcar: true }),
  });
  if (!lote.ok) return lote;

  const e = plano.encontro;
  if (e && encontros && e.acao !== "pular") {
    try {
      exigir(await encontros.gravar(e.estrutura));
      if (e.vtt) exigir(await encontros.gravarVtt(e.id, e.vtt));
    } catch (erro) {
      const sobras = [];
      const tentar = async (id, desfazer) => {
        try {
          exigir(await desfazer());
        } catch {
          sobras.push(id);
        }
      };
      if (e.antes) {
        await tentar(e.id, () => encontros.gravar(e.antes));
        if (e.vttAntes) await tentar(e.id, () => encontros.gravarVtt(e.id, e.vttAntes));
      } else await tentar(e.id, () => encontros.apagar(e.id));
      for (const s of [...escritas].reverse()) {
        const anterior = antes.get(s.id);
        await tentar(s.id, () => (anterior ? loja.gravarCena(anterior) : loja.apagar(s.id, { forcar: true })));
      }
      for (const sha256 of lote.midiasNovas) await tentar(sha256, () => apagarMidia(sha256));
      return recusa(erro?.aviso ?? P.NAO_GRAVOU, { erro, sobras });
    }
  }
  return {
    ok: true,
    cenas: plano.cenas.map(({ idDoPacote, id, acao }) => ({ idDoPacote, id, acao })),
    encontro: e && e.acao !== "entregar" ? { id: e.id, acao: e.acao } : null,
    encontroPendente: e?.acao === "entregar" ? { estrutura: e.estrutura, vtt: e.vtt } : null,
    midiasNovas: lote.midiasNovas,
  };
}

/** Os três passos para um arquivo só. */
export async function importarPacote(arquivo, opcoes = {}) {
  if (!vttLigado(opcoes.armazem, opcoes.grupo ?? undefined)) return recusa(P.DESLIGADO);
  const lote = await conferirLote([arquivo], inspecionarPacote);
  if (!lote.ok) return lote;
  const preparo = await prepararImportacao(lote.itens[0], opcoes);
  return preparo.ok ? gravarImportacao(preparo.plano, opcoes) : preparo;
}
