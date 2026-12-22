/* VTT dos Encontros, EXTENSÕES: a declarativa (C-13), o código de terceiro isolado (D-09) e a extensão de referência.
   Tarefa T-47, 2026-12-22. Plano: PLANO-VTT-GRIMORIO-v1.2, seção 3.10, e as decisões da T-01 em docs/a-fazer.md.

   Só importa contratos: nem o motor, nem o React, nem a Sala. A ligação com a Sala mora em src/nuvem/sala-extensoes.js.

   ============================================================
   O PACOTE
   ============================================================
   É o C-13 (`normalizarExtensao`, contrato-macro.js) com dois campos a mais em `conteudo.mestre`:
     codigo       o JavaScript de terceiro, em texto. Só roda isolado (ver abaixo)
     soMarcados   ids das macros de evento que valem só para os combatentes que o Mestre marcou
   O id da extensão não aceita ponto, porque a macro dela roda como `<extensão>.<macro>`: assim duas extensões com uma macro de
   mesmo id e versão nunca dão a mesma execução. Nada sai calado: item inválido, permissão desconhecida ou permissão que falta
   recusam o pacote inteiro.

   O QUE O JOGADOR RECEBE. Na Sala o pacote vai em três partes (`paraASala`): o manifesto e o público, que os membros leem, e o
   do Mestre. As CENAS MODELO vão na do Mestre, embora o C-13 as ponha no público: uma cena carrega porta secreta e nota do Mestre.

   ============================================================
   OS EVENTOS
   ============================================================
   `eventosParaMacro(lance)` lê os eventos canônicos do lance. O cliente da Sala só emite os de sistema (`turno`, `rodada`), e o
   banco só aceita passo de macro cuja origem ele gravou. Então o fim e o início do turno saem do evento `turno`, com o id DELE, e
   quem saiu da vez é o `esperado.ativoId` do próprio lance. O lance que já trouxer `fimDoTurno` vale como está.

   ============================================================
   O CÓDIGO ISOLADO
   ============================================================
   iframe `sandbox="allow-scripts"` SEM `allow-same-origin` (origem opaca: não há localStorage, cookie nem IndexedDB do site) e,
   dentro dele, um Worker, onde o código roda. O Worker não tem DOM nem navega, um laço infinito nele não trava a tela, e some com o
   iframe. A CSP do documento (`default-src 'none'`) vale para o Worker de blob: não há rede. O código chega por mensagem, nunca
   dentro do HTML. A conversa é uma porta de MessageChannel, com a tabela fechada METODOS, e a permissão do manifesto é conferida AQUI
   a cada chamada. `revogar` fecha a porta e tira o iframe.
   O código só recebe o que é público: criatura Oculta não aparece nem em evento, e nenhuma posição sai (o desenho se prende ao token
   pelo id, e quem sabe onde ele está é o site). O que ele desenha fica na camada do Mestre. */

import {
  AVISO_PERMISSAO, GATILHO_MANUAL, ID_MACRO, PERMISSOES, TETO_EXTENSAO_BYTES, eventosDoLance, normalizarExtensao, permissoesFaltando,
} from "./contrato-macro.js";
import { normalizarCena, normalizarDesenho, normalizarLuz } from "./contrato-cena.js";

export const AVISOS_DA_EXTENSAO = Object.freeze({
  INVALIDA: "Extensão Inválida",
  CONTEUDO: "Conteúdo Inválido",
  PERMISSAO: AVISO_PERMISSAO,
  PERMISSAO_DESCONHECIDA: "Permissão Desconhecida",
  GRANDE: "Extensão Grande Demais",
  LIMITE: "Limite de Extensões",
  SEM_ESPACO: "Sem Espaço no Aparelho",
  INTERROMPIDA: "Extensão Interrompida",
  METODO: "Ação Desconhecida",
  AUSENTE: "Macro Ausente",
  REPETIDA: "Macro Já Executada",
  SEM_MESA: "Encontro Indisponível",
});
const A = AVISOS_DA_EXTENSAO;

export const CHAVE_DA_BIBLIOTECA = "afty_extensoes_aparelho_v1";
/** O teto da Sala (10 por Sala, seção 4.3), que a biblioteca do aparelho repete. */
export const EXTENSOES_MAX = 10;
export const BIBLIOTECA_MAX = 1_500_000;
export const CODIGO_MAX = 128 * 1024;
export const DESENHOS_MAX = 50;
const PONTOS_MAX = 200;
const ID_DA_EXTENSAO = /^[A-Za-z0-9_-]{1,40}$/;

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const lista = (v) => (Array.isArray(v) ? v : []);
const textos = (v) => [...new Set(lista(v).filter((x) => typeof x === "string"))];
const recusa = (aviso, extra = {}) => ({ ok: false, aviso, ...extra });

/** Bytes de um valor como `jsonb::text`, por cima: o banco põe espaço depois de vírgula e de dois-pontos. */
const bytesNoBanco = (v) => {
  const texto = JSON.stringify(v ?? null);
  return new TextEncoder().encode(texto).length + (texto.match(/[,:]/g)?.length ?? 0);
};

/* ============================================================ */
/* O PACOTE                                                      */
/* ============================================================ */

/** Confere um pacote (texto JSON ou objeto). Volta `{ ok, extensao }` ou `{ ok: false, aviso, faltam? }`. */
export function prepararExtensao(entrada) {
  let bruto = entrada;
  if (typeof entrada === "string") {
    if (entrada.length > 3 * TETO_EXTENSAO_BYTES) return recusa(A.GRANDE);
    try { bruto = JSON.parse(entrada); } catch { return recusa(A.INVALIDA); }
  }
  if (!ehObjeto(bruto) || !ID_DA_EXTENSAO.test(bruto.id ?? "")) return recusa(A.INVALIDA);
  const desconhecidas = lista(bruto.permissoes).filter((p) => !PERMISSOES.includes(p));
  if (desconhecidas.length) return recusa(A.PERMISSAO_DESCONHECIDA, { faltam: desconhecidas.map(String) });
  const n = normalizarExtensao(bruto, { cena: normalizarCena });
  if (!n) return recusa(A.INVALIDA);

  const { publico, mestre } = n.conteudo;
  const doPublico = ehObjeto(bruto.conteudo?.publico) ? bruto.conteudo.publico : {};
  const doMestre = ehObjeto(bruto.conteudo?.mestre) ? bruto.conteudo.mestre : {};
  // O normalizador tira o item inválido. Aqui isso recusa: uma macro que some calada é uma regra que ninguém vê faltar.
  const perdeu = ["marcadores", "gabaritos", "cenas", "tabelas"].some((k) => lista(doPublico[k]).length !== publico[k].length)
    || lista(doMestre.macros).length !== mestre.macros.length;
  const codigo = doMestre.codigo ?? null;
  const soMarcados = textos(doMestre.soMarcados);
  const deEvento = new Set(mestre.macros.filter((m) => m.gatilho !== GATILHO_MANUAL).map((m) => m.id));
  if (perdeu || (codigo !== null && typeof codigo !== "string") || soMarcados.some((id) => !deEvento.has(id))
    || mestre.macros.some((m) => !ID_MACRO.test(`${n.id}.${m.id}`))) return recusa(A.CONTEUDO);
  if (codigo && codigo.length > CODIGO_MAX) return recusa(A.GRANDE);

  const faltam = permissoesFaltando(n);
  if ((publico.marcadores.length || publico.gabaritos.length || publico.cenas.length) && !n.permissoes.includes("desenhar")) faltam.push("desenhar");
  if (faltam.length) return recusa(A.PERMISSAO, { faltam });

  const extensao = { ...n, conteudo: { publico, mestre: { ...mestre, codigo: codigo || null, soMarcados } } };
  const partes = paraASala(extensao);
  if (bytesNoBanco(partes.manifesto) + bytesNoBanco(partes.publico) > TETO_EXTENSAO_BYTES
    || bytesNoBanco(partes.mestre) > TETO_EXTENSAO_BYTES) return recusa(A.GRANDE);
  return { ok: true, extensao };
}

/** O pacote nas três partes da RPC `ativar_extensao`. `marcados` é `{ [macro]: [combatente] }`, que só os Mestres leem. */
export function paraASala(extensao, marcados = {}) {
  const { conteudo: { publico: { cenas, ...publico }, mestre }, ...manifesto } = extensao;
  return { manifesto, publico, mestre: { ...mestre, cenas, marcados } };
}

/**
 * A extensão a partir das linhas do banco. Para o Mestre (`doMestre` presente) o pacote passa de novo pela conferência: outro
 * Mestre pode tê-lo gravado por outro caminho. O jogador recebe só o manifesto e o público. Volta null quando não vale.
 */
export function extensaoDaSala(linha, doMestre = null) {
  if (!ehObjeto(linha?.manifesto)) return null;
  const publico = ehObjeto(linha.conteudo_publico) ? linha.conteudo_publico : {};
  const { cenas = [], marcados = {}, ...mestre } = ehObjeto(doMestre) ? doMestre : {};
  const bruto = { ...linha.manifesto, id: linha.extensao_id, conteudo: { publico: { ...publico, cenas }, mestre } };
  if (!doMestre) {
    const n = normalizarExtensao(bruto);
    return n && { ...n, ativa: linha.ativa === true, marcados: {} };
  }
  const r = prepararExtensao(bruto);
  if (!r.ok) return null;
  const limpos = Object.fromEntries(r.extensao.conteudo.mestre.soMarcados.map((id) => [id, textos(ehObjeto(marcados) ? marcados[id] : null)]));
  return { ...r.extensao, ativa: linha.ativa === true, marcados: limpos };
}

/** A macro como roda: com o id da extensão na frente. */
export const macroDaExtensao = (extensao, macro) => ({ ...macro, id: `${extensao.id}.${macro.id}` });

/* ============================================================ */
/* A BIBLIOTECA DO APARELHO                                      */
/* ============================================================ */

/** As extensões instaladas neste aparelho. A chave termina em `_aparelho_v1`: não sobe para a nuvem pessoal. */
export function criarBiblioteca(armazem = globalThis.localStorage ?? null) {
  const ler = () => {
    try {
      return lista(JSON.parse(armazem?.getItem(CHAVE_DA_BIBLIOTECA) ?? "[]")).map((x) => prepararExtensao(x)).filter((r) => r.ok).map((r) => r.extensao);
    } catch { return []; }
  };
  const gravar = (nova) => {
    const texto = JSON.stringify(nova);
    if (texto.length > BIBLIOTECA_MAX) return recusa(A.SEM_ESPACO);
    try { armazem.setItem(CHAVE_DA_BIBLIOTECA, texto); return { ok: true }; } catch { return recusa(A.SEM_ESPACO); }
  };
  return {
    ler,
    instalar(entrada) {
      const r = prepararExtensao(entrada);
      if (!r.ok) return r;
      const outras = ler().filter((x) => x.id !== r.extensao.id);
      if (outras.length >= EXTENSOES_MAX) return recusa(A.LIMITE);
      const g = gravar([...outras, r.extensao]);
      return g.ok ? r : g;
    },
    remover: (id) => gravar(ler().filter((x) => x.id !== id)),
  };
}

/* ============================================================ */
/* OS EVENTOS E AS MACROS DE EVENTO                              */
/* ============================================================ */

/** Os eventos de macro (C-14) de um lance gravado, cada um com o id que o banco conhece. */
export function eventosParaMacro(lance, opcoes = {}) {
  const canonicos = eventosDoLance(lance, opcoes);
  if (canonicos.some((e) => ["fimDoTurno", "inicioDoTurno", "novaRodada"].includes(e.tipo))) return canonicos;
  const antes = lance?.esperado ?? {};
  return canonicos.flatMap((e) => {
    if (e.tipo === "rodada") return [{ ...e, tipo: "novaRodada" }];
    if (e.tipo !== "turno") return [e];
    const fim = antes.status === "ativo" && antes.ativoId
      ? [{ ...e, tipo: "fimDoTurno", dados: { combatente: antes.ativoId, rodada: antes.rodada } }] : [];
    return [...fim, { ...e, tipo: "inicioDoTurno" }];
  });
}

const podeOuvir = (x) => x.ativa && x.permissoes.includes("ouvirEventos");

/** O que estes eventos disparam nas extensões ativas: `[{ macro, origem, combatente }]`, na ordem dos eventos. */
export function disparosDasExtensoes(eventos, extensoes) {
  const out = [];
  for (const evento of eventos) {
    const combatente = typeof evento.dados?.combatente === "string" ? evento.dados.combatente : null;
    for (const x of extensoes) {
      if (!podeOuvir(x) || !x.permissoes.includes("criarMacros")) continue;
      for (const m of x.conteudo.mestre.macros) {
        if (m.gatilho !== evento.tipo) continue;
        if (x.conteudo.mestre.soMarcados.includes(m.id) && !x.marcados[m.id]?.includes(combatente)) continue;
        out.push({ macro: macroDaExtensao(x, m), origem: evento.id, combatente });
      }
    }
  }
  return out;
}

/* ============================================================ */
/* O QUE A EXTENSÃO PÕE NA CENA                                  */
/* ============================================================ */

const PREFIXO = (id) => `ext:${id}:`;

/** As luzes que as cenas modelo da extensão trazem, com o nome da cena: `[{ id, nome, luz }]`. */
export const luzesDaExtensao = (extensao) => extensao.conteudo.publico.cenas
  .flatMap((c) => c.pisos.flatMap((p) => p.luzes.map((luz) => ({ id: `${c.id}:${luz.id}`, nome: c.nome || luz.id, luz }))));

/** Prende a luz da extensão ao token, ou a tira quando ela já está presa nele. */
export function alternarLuz(cena, { extensaoId, modelo, pisoId, token }) {
  const id = `${PREFIXO(extensaoId)}luz:${modelo.id}:${token}`;
  // Acesa em QUALQUER piso já é acesa: o token pode ter subido a escada depois.
  const acesa = cena.pisos.some((p) => p.luzes.some((l) => l.id === id));
  const luz = acesa ? null : normalizarLuz({ ...modelo.luz, id, presaA: token });
  return {
    ...cena,
    pisos: cena.pisos.map((p) => {
      if (acesa) return { ...p, luzes: p.luzes.filter((l) => l.id !== id) };
      return luz && p.id === pisoId ? { ...p, luzes: [...p.luzes, luz] } : p;
    }),
  };
}

/** Os desenhos do código da extensão, sempre na camada do Mestre. Troca os que ela já tinha. `formas` vazia limpa. */
export function comDesenhos(cena, { extensaoId, pisoId, formas, posicaoDe = () => null }) {
  const prefixo = `${PREFIXO(extensaoId)}desenho:`;
  const novos = lista(formas).slice(0, DESENHOS_MAX).map((f, i) => {
    const base = f?.token === undefined ? { x: 0, y: 0 } : posicaoDe(f.token);
    if (!ehObjeto(f) || !base) return null;
    const pontos = lista(f.pontos).slice(0, PONTOS_MAX).filter((p) => Array.isArray(p) && p.every(Number.isFinite)).map(([x, y]) => [x + base.x, y + base.y]);
    return normalizarDesenho({ id: `${prefixo}${i}`, camada: "mestre", forma: f.forma, cor: f.cor, pontos, piso: pisoId, texto: String(f.texto ?? "").slice(0, 200) });
  }).filter(Boolean);
  return { ...cena, desenhos: [...cena.desenhos.filter((d) => !d.id.startsWith(prefixo)), ...novos] };
}

/** A cena sem nada que a extensão pôs. O MESMO objeto quando não havia nada. */
export function semRestoDaExtensao(cena, extensaoId) {
  const dela = (e) => e.id.startsWith(PREFIXO(extensaoId));
  if (!cena.desenhos.some(dela) && !cena.pisos.some((p) => p.luzes.some(dela))) return cena;
  return { ...cena, desenhos: cena.desenhos.filter((d) => !dela(d)), pisos: cena.pisos.map((p) => ({ ...p, luzes: p.luzes.filter((l) => !dela(l)) })) };
}

const semAcento = (s) => String(s).normalize("NFD").replace(/[^A-Za-z]/g, "").toLowerCase();

/**
 * As condições de cada combatente, `{ [combatente]: [nome] }`, das duas formas que a tela tem: o resumo do derivado, no aparelho do
 * Mestre (`condicoes`), e a linha de `sala_resumos`, no de quem joga (`publico.condicoes`, só o que o banco deixou sair).
 */
export function condicoesDosResumos(resumos) {
  const pares = Object.entries(resumos ?? {}).map(([id, r]) => [id, lista(r?.publico?.condicoes ?? r?.condicoes)]);
  return Object.fromEntries(pares.filter(([, nomes]) => nomes.length));
}

/**
 * O que as extensões ativas escrevem ao lado do nome do token, somado às marcas que ele já tinha (a da delegação, T-34): a
 * Condição que a extensão tem como marcador e, para o Mestre, a macro em que ele foi marcado. `condicoes` é `{ [combatente]:
 * [nome] }`, do que ESTE aparelho recebeu. Volta `{ [combatente]: { rotulo, ... } }`.
 */
export function marcasDasExtensoes(extensoes, condicoes, marcas = {}) {
  const novas = new Map();
  const por = (id, nome) => novas.set(id, [...new Set([...(novas.get(id) ?? []), nome])]);
  for (const x of extensoes) {
    if (!x.ativa) continue;
    const nomes = new Map(x.conteudo.publico.marcadores.map((m) => [semAcento(m.nome), m.nome]));
    for (const [id, lidas] of Object.entries(condicoes)) for (const c of lista(lidas)) if (nomes.has(semAcento(c))) por(id, nomes.get(semAcento(c)));
    for (const m of x.conteudo.mestre.macros) for (const id of x.marcados[m.id] ?? []) por(id, m.nome || m.id);
  }
  if (!novas.size) return marcas;
  const out = { ...marcas };
  for (const [id, nomes] of novas) {
    const antes = marcas[id] ? [marcas[id].intervencao ? "Intervenção" : marcas[id].rotulo] : [];
    out[id] = { ...marcas[id], intervencao: false, rotulo: [...antes, ...nomes].join(", ") };
  }
  return out;
}

/* ============================================================ */
/* O QUE O CÓDIGO ISOLADO PODE LER                               */
/* ============================================================ */

/* Sem visão escrita a criatura nasce Oculta, então só passa quem é personagem ou tem visão aberta por escrito. */
const publicoDaMesa = (c) => c?.tipo === "personagem" || ["nome", "barra", "aberta"].includes(c?.visao);
const resumoPublico = (c) => ({ id: c.id, nome: c.nome, lado: c.flags?.lado ?? null });

/** A mesa como todos a veem: nada de Oculta, de Vida, de posição ou de conta. */
export function mesaPublica(encontro, cena = null) {
  const visiveis = lista(encontro?.combatentes).filter(publicoDaMesa);
  return {
    rodada: encontro?.rodada ?? 0,
    vez: visiveis.some((c) => c.id === encontro?.ativoId) ? encontro.ativoId : null,
    combatentes: visiveis.map(resumoPublico),
    cena: cena ? { largura: cena.largura, altura: cena.altura, celulaPx: cena.grade.celulaPx, metrosPorCelula: cena.grade.metrosPorCelula } : null,
  };
}

/** O evento como o código o recebe, ou null quando ele fala de quem a mesa não vê. */
export function eventoPublico(evento, encontro) {
  const { combatente = null, rodada = null } = evento.dados ?? {};
  if (combatente === null) return { tipo: evento.tipo, rodada, combatente: null };
  const c = lista(encontro?.combatentes).find((x) => x.id === combatente);
  return publicoDaMesa(c) ? { tipo: evento.tipo, rodada, combatente: resumoPublico(c) } : null;
}

/* ============================================================ */
/* O CÓDIGO ISOLADO                                              */
/* ============================================================ */

/** A tabela fechada do que o código pede, e a permissão de cada um. */
export const METODOS = Object.freeze({
  lerCena: "lerCena", desenhar: "desenhar", executarMacro: "criarMacros", ouvir: "ouvirEventos",
});
/** Mais pedidos que isto em um segundo e o código é interrompido: a fila de mensagens é da tela do Mestre. */
export const PEDIDOS_POR_SEGUNDO = 100;

/* O que o código encontra no Worker. É texto, e não função: o minificador mexeria nela. */
export const PRELUDIO = `(() => {
  let porta = null, n = 0;
  const fila = [], espera = new Map(), ouvintes = new Map();
  const pedir = (metodo, args) => new Promise((ok, erro) => {
    const m = { n: ++n, metodo, args };
    espera.set(m.n, { ok, erro });
    if (porta) porta.postMessage(m); else fila.push(m);
  });
  self.onmessage = (e) => {
    if (porta) return;
    porta = e.ports[0];
    porta.onmessage = ({ data }) => {
      if (data.evento) { for (const fn of ouvintes.get(data.evento.tipo) || []) fn(data.evento); return; }
      const p = espera.get(data.n);
      if (!p) return;
      espera.delete(data.n);
      if (data.erro) p.erro(new Error(data.erro)); else p.ok(data.valor);
    };
    for (const m of fila.splice(0)) porta.postMessage(m);
  };
  self.grimorio = Object.freeze({
    lerCena: () => pedir("lerCena"),
    desenhar: (formas) => pedir("desenhar", { formas }),
    executarMacro: (macro, opcoes = {}) => pedir("executarMacro", { macro, alvos: opcoes.alvos, evento: opcoes.evento && opcoes.evento.ref }),
    ouvir: (tipo, fn) => { ouvintes.set(tipo, [...(ouvintes.get(tipo) || []), fn]); return pedir("ouvir", { tipo }); },
  });
})();
`;

export const CSP_DO_ISOLADO = "default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'";
const DOCUMENTO = `<!doctype html><meta http-equiv="Content-Security-Policy" content="${CSP_DO_ISOLADO}"><script>
addEventListener("message", (e) => {
  if (e.source !== parent || !e.ports[0]) return;
  const w = new Worker(URL.createObjectURL(new Blob([e.data], { type: "text/javascript" })));
  w.postMessage(0, [e.ports[0]]);
}, { once: true });
</script>`;

/** Monta o iframe e entrega a ele o código e a porta. Volta a função que o tira da página. */
export function montarNoIframe(codigo, porta, doc = globalThis.document) {
  const iframe = doc.createElement("iframe");
  iframe.setAttribute("sandbox", "allow-scripts");
  iframe.setAttribute("referrerpolicy", "no-referrer");
  iframe.setAttribute("aria-hidden", "true");
  iframe.tabIndex = -1;
  iframe.style.display = "none";
  iframe.srcdoc = DOCUMENTO;
  // A origem do iframe é opaca: não há outro alvo possível além de "*". Só a janela dele recebe.
  iframe.addEventListener("load", () => iframe.contentWindow?.postMessage(codigo, "*", [porta]), { once: true });
  doc.body.append(iframe);
  return () => iframe.remove();
}

/**
 * Liga o código de uma extensão. `atender(metodo, args)` faz o que ele pediu, já com a permissão conferida. `emitir(evento, ref)`
 * entrega um evento público a quem o pediu. Depois de `revogar` nada entra e nada sai, nem a resposta que estava a caminho.
 */
export function criarIsolado({ codigo, permissoes, atender, aoInterromper = () => {}, montar = montarNoIframe, agora = Date.now }) {
  const canal = new MessageChannel();
  const porta = canal.port1;
  const ouve = new Set();
  let vivo = true;
  let desmontar = null;
  let janela = 0;
  let pedidos = 0;

  function revogar() {
    if (!vivo) return;
    vivo = false;
    ouve.clear();
    porta.onmessage = null;
    porta.close();
    desmontar?.();
  }

  porta.onmessage = async ({ data }) => {
    if (!vivo) return;
    const t = agora();
    if (t - janela >= 1000) { janela = t; pedidos = 0; }
    pedidos += 1;
    if (pedidos > PEDIDOS_POR_SEGUNDO) { revogar(); aoInterromper(A.INTERROMPIDA); return; }
    const { n, metodo } = ehObjeto(data) ? data : {};
    const args = ehObjeto(data?.args) ? data.args : {};
    let resposta;
    try {
      if (!Object.hasOwn(METODOS, metodo ?? "")) throw new Error(A.METODO);
      if (!permissoes.includes(METODOS[metodo])) throw new Error(A.PERMISSAO);
      if (metodo === "ouvir") { ouve.add(args.tipo); resposta = { n, valor: true }; } else resposta = { n, valor: await atender(metodo, args) ?? null };
    } catch (e) {
      resposta = { n, erro: String(e?.message ?? e) };
    }
    if (vivo) porta.postMessage(resposta);
  };
  desmontar = montar(PRELUDIO + codigo, canal.port2);

  return {
    revogar,
    vivo: () => vivo,
    emitir(evento, ref) {
      if (vivo && permissoes.includes("ouvirEventos") && ouve.has(evento.tipo)) porta.postMessage({ evento: { ...evento, ref } });
    },
  };
}

/* ============================================================ */
/* A EXTENSÃO DE REFERÊNCIA                                      */
/* ============================================================ */

/* Os nomes de CONDICAO_252_PARA_AFTY (automacao/ataque.js), que as duas edições têm. O t-vtt-extensao confere. */
const CONDICOES = [
  "Abalado", "Caído", "Desorientado", "Desprevenido", "Sofrendo", "Agarrado", "Amedrontado", "Condenado", "Confuso", "Enfeitiçado",
  "Engasgando", "Enjoado", "Enredado", "Envenenado", "Lento", "Surdo", "Aterrorizado", "Cego", "Exposto", "Fragilizado", "Imóvel",
  "Invisível", "Surpreso", "Atordoado", "Inconsciente", "Paralisado", "Desmembramento",
];

/** Luzes e Condições Visuais (seção 3.10). Os números são de exemplo: o Mestre edita o pacote e instala de novo. */
export const EXTENSAO_DE_REFERENCIA = Object.freeze({
  id: "luzes_e_condicoes",
  nome: "Luzes e Condições Visuais",
  versao: "1.0.0",
  autor: "Grimório",
  permissoes: ["desenhar", "criarMacros", "ouvirEventos"],
  conteudo: {
    publico: {
      marcadores: CONDICOES.map((nome) => ({ id: semAcento(nome), nome, icone: null })),
      gabaritos: [],
      cenas: [{ id: "tocha", nome: "Tocha", pisos: [{ id: "p", luzes: [{ id: "tocha", raioClaroM: 6, raioPenumbraM: 12, cor: "#ffb347" }] }] }],
      tabelas: [],
    },
    mestre: {
      macros: [{
        id: "queimando", nome: "Queimando", versao: 1, gatilho: "fimDoTurno",
        passos: [
          { escolher: { tipo: "alvos" } },
          { rolar: { formula: "1d6" } },
          { operar: { tipo: "dano", valor: "rolagem_1", tipoDano: "queimante", porAlvo: true } },
          { registrar: { texto: "Queimando" } },
        ],
      }],
      soMarcados: ["queimando"],
    },
  },
});
