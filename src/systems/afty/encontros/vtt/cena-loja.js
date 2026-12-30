/* VTT dos Encontros, a LOJA E A BIBLIOTECA DE CENAS: `afty_cena_v1:<id>` no aparelho e o índice derivado.
   Tarefa T-10, 2026-12-09. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.1, 4.2 e 6.3, contratos C-02 a C-06 e C-22.

   QUEM GRAVA. A cena só é gravada aqui, e só pelo `localStorage` do navegador (o armazém o intercepta, e o gancho da
   nuvem pessoal vê o `setItem` e leva a chave pelo caminho do VTT, `gravar_chave_vtt`, C-22). A sincronia genérica
   deixa o prefixo de fora. Este módulo não importa `src/nuvem/`: apagar vai pela ponte `globalThis.__fmNuvemVtt` e, sem
   ela, só tira a chave do aparelho. Nada é lido para edição nem gravado com o mapa desligado no grupo da página
   (`vttLigado`, rota-encontros.js).

   O QUE MORA NA CENA E O QUE MORA NO ÍNDICE. Nome, etiquetas, pasta, miniatura e `atualizadoEm` moram na própria cena.
   O índice da biblioteca é CACHE no IndexedDB `grimorio_midia_v1`, loja `indice` (T-09), uma entrada por chave de cena.
   Nunca é gravado no `localStorage`, então nunca sobe para a nuvem e nunca discorda das cenas entre aparelhos. Ele é refeito
   a cada `listar`: o que vale são as chaves `afty_cena_v1:` de AGORA, e a entrada só é reaproveitada quando a assinatura
   (tamanho do texto e um hash dele) bate. É o que cobre a Cópia de Conflito e a lápide que a nuvem grava na mesma aba,
   para as quais o evento `storage` nunca dispara. Cena de versão mais nova e cena ilegível ficam na biblioteca, com marca.

   TETO. 1.200.000 caracteres, com aviso a partir de 1.000.000 (`medirCena`, `.length` do texto gravado, como a nuvem pessoal
   mede). A edição que passaria do teto é RECUSADA na hora, com o aviso Cena no Limite, e nada é cortado. A medida é a do
   texto exato que vai para o `setItem`.

   EDIÇÃO COM ATRASO. `editar(id, passo)` aplica o passo, mede e recusa na hora, mas só grava 300 ms depois do último
   passo (no máximo 2 s depois do primeiro). No momento de gravar, a cena é lida DE NOVO e os passos refeitos sobre ela,
   como T-04 faz com a chave do Encontro: duas abas que mexem em partes diferentes ficam as duas. O passo recebe a cena e
   devolve a próxima. Ele NUNCA muda a que recebeu. `gravarCena`, `criar`, `duplicar` e `apagar` são imediatos.

   RECUSAS, sem gravar nada: cena de versão mais nova (`versaoFutura`, Cena de Versão Mais Nova), texto que não é cena
   (Cena Ilegível), cena acima do teto, VTT desligado, e aparelho migrado com o armazém desligado (as chaves pesadas estão
   fora da vista, e gravar iria para o localStorage nativo). Nesse último a biblioteca responde Cenas Indisponíveis, nunca
   uma lista vazia, e o índice não é tocado. Também não se poda o índice quando o armazém tem chave desconhecida.

   `deposito` de `gravarLote` (T-59): `lerCena`, `gravarCena` e `apagarCena` desta loja são os três que ele espera.
   `gravarCena(cena)` troca a cena inteira e mantém o `atualizadoEm` que ela traz (só a edição o renova). `{ grupo }` é para a
   recuperação da Sala (T-66), que grava a cena de um grupo com a página em outro.

   Não é FOLHA: importa as folhas do contrato e o depósito de mídia. Nada abre banco ao importar. */

import {
  PREFIXO_CENA, VERSAO_CENA, GRUPOS, AVISOS_CENA, chaveDaCena, cenaDaChave, estadoDoTamanhoDaCena,
  normalizarCena, versaoFutura,
} from "./contrato-cena.js";
import { PREFIXO_CHAVE_VTT } from "./contrato-chave.js";
import { LOJAS, depositoDoAparelho } from "./midia.js";
import { vttLigado } from "./telas/preferencia.js";

export const VERSAO_INDICE = 1;
export const ATRASO_DA_GRAVACAO_MS = 300;
/** Quanto uma edição contínua (arrasto) espera, no máximo, antes de gravar. */
export const ESPERA_MAXIMA_MS = 2000;
/** O que todas as cenas do aparelho somam (caracteres do texto gravado), a decisão do autor de 2026-12-09 (Supabase Pro), para testar. */
export const TETO_DA_CONTA = 40000000;
/** A partir daqui a biblioteca avisa (80% do teto). */
export const AVISO_DA_CONTA = 32000000;
/** Cópia de MARCA_MIGRADO de src/armazem/armazem.js (o assert confere). */
const MARCA_ARMAZEM_MIGRADO = "armazem_migrado_aparelho_v1";
const MAX_LEITURAS_GUARDADAS = 6;

export const AVISOS_CENA_LOJA = Object.freeze({
  DESLIGADO: "VTT Desligado",
  INDISPONIVEL: "Cenas Indisponíveis",
  NAO_ENCONTRADA: "Cena Não Encontrada",
  ILEGIVEL: "Cena Ilegível",
  VERSAO_NOVA: "Cena de Versão Mais Nova",
  INVALIDA: "Cena Inválida",
  SEM_ESPACO: "Sem Espaço",
  EM_USO: "Cena em Uso",
  CONTA_LIMITE: "Biblioteca no Limite",
  CONTA_PERTO: "Biblioteca Perto do Limite",
  LIMITE: AVISOS_CENA.LIMITE,
  PERTO: AVISOS_CENA.PERTO,
});
const A = AVISOS_CENA_LOJA;

/* ============================================================ */
/* UTILIDADES                                                    */
/* ============================================================ */

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/** FNV-1a de 32 bits, em base 36. Linear no texto, o bastante para notar uma troca de conteúdo. */
export function hashDoTexto(texto) {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}
const assinaturaDe = (texto) => `${texto.length}:${hashDoTexto(texto)}`;

/** Id novo e único, para a cena e para tudo o que mora nela (parede e porta saem do mesmo gerador, então nunca repetem). */
export function novoId(prefixo = "") {
  const c = globalThis.crypto;
  const base = typeof c?.randomUUID === "function"
    ? c.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefixo}${base}`;
}
export const novoIdDeCena = () => novoId("cena-");

/** A chave da memória de exploração (loja `exploracao`) de um piso: o par em JSON, que nunca confunde `a` com `a:b`. */
export const chaveDaExploracao = (cenaId, pisoId) => JSON.stringify([cenaId, pisoId]);
/** A chave da loja `exploracao` é de um piso desta cena? */
export const ehExploracaoDaCena = (chave, cenaId) => typeof chave === "string"
  && chave.startsWith(`[${JSON.stringify(cenaId)},`);

const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/* ============================================================ */
/* LEITURA DO TEXTO                                              */
/* ============================================================ */

/**
 * O texto gravado, lido como cena. O nome da chave manda no `id`. `cena` null com `existe` falso é a falta da chave.
 * Cena de versão mais nova volta como veio (só leitura), e o texto que não é cena volta `ilegivel`.
 */
export function interpretarCena(texto, id) {
  if (texto == null) return { existe: false, cena: null, futura: false, ilegivel: false, caracteres: 0, estado: "ok", aviso: null };
  const base = { existe: true, caracteres: texto.length, ...estadoDoTamanhoDaCena(texto.length) };
  let bruto;
  try { bruto = JSON.parse(texto); } catch { return { ...base, cena: null, futura: false, ilegivel: true }; }
  if (!ehObjeto(bruto)) return { ...base, cena: null, futura: false, ilegivel: true };
  if (versaoFutura(bruto)) return { ...base, cena: bruto, futura: true, ilegivel: false };
  const cena = normalizarCena({ ...bruto, id });
  if (!cena) return { ...base, cena: null, futura: false, ilegivel: true };
  return { ...base, cena, futura: false, ilegivel: false };
}

/** A entrada do índice, tirada do texto. Só campos pequenos: o índice nunca guarda a cena. */
function montarEntrada(chave, texto) {
  const id = cenaDaChave(chave);
  const r = interpretarCena(texto, id);
  const entrada = {
    v: VERSAO_INDICE, chave, id, assinatura: assinaturaDe(texto), caracteres: texto.length,
    estado: r.estado, aviso: r.aviso, futura: r.futura, ilegivel: r.ilegivel,
    nome: "", grupo: null, etiquetas: [], pasta: null, miniatura: null, criadoEm: null, atualizadoEm: null,
    pisos: 0, mapas: 0, paredes: 0, portas: 0, luzes: 0, comParedes: false, comPisos: false, importada: false,
  };
  const c = r.cena;
  if (!c) return entrada;
  entrada.nome = typeof c.nome === "string" ? c.nome : "";
  entrada.grupo = GRUPOS.includes(c.grupo) ? c.grupo : null;
  entrada.etiquetas = Array.isArray(c.etiquetas) ? c.etiquetas.filter((e) => typeof e === "string") : [];
  entrada.pasta = typeof c.pasta === "string" ? c.pasta : null;
  entrada.miniatura = typeof c.miniatura === "string" ? c.miniatura : null;
  entrada.criadoEm = Number.isInteger(c.criadoEm) ? c.criadoEm : null;
  entrada.atualizadoEm = Number.isInteger(c.atualizadoEm) ? c.atualizadoEm : null;
  if (r.futura) return entrada;
  const pisos = Array.isArray(c.pisos) ? c.pisos : [];
  const somar = (campo) => pisos.reduce((s, p) => s + (Array.isArray(p?.[campo]) ? p[campo].length : 0), 0);
  entrada.pisos = pisos.length;
  entrada.mapas = somar("mapas");
  entrada.paredes = somar("paredes");
  entrada.portas = somar("portas");
  entrada.luzes = somar("luzes");
  entrada.comParedes = entrada.paredes + entrada.portas > 0;
  entrada.comPisos = pisos.length > 1;
  entrada.importada = c.origem != null;
  return entrada;
}

const entradaValida = (e) => ehObjeto(e) && e.v === VERSAO_INDICE && typeof e.chave === "string" && typeof e.assinatura === "string";

/** Mais recente primeiro, e por nome quando o instante empata. */
export function ordenarIndice(entradas) {
  return [...entradas].sort((a, b) => (b.atualizadoEm ?? 0) - (a.atualizadoEm ?? 0)
    || semAcento(a.nome).localeCompare(semAcento(b.nome)) || (a.id < b.id ? -1 : 1));
}

/**
 * A busca da biblioteca (seção 3.1), pura. `texto`: toda palavra tem de estar no nome ou numa etiqueta. `grupo`: a lista
 * (D-10), e a cena sem lista aparece em todas. Filtros: Com Paredes (parede ou porta), Com Pisos (mais de um piso) e
 * Importadas (a cena tem `origem`).
 */
export function filtrarIndice(entradas, { texto = "", etiqueta = null, grupo = null, pasta = undefined, comParedes = false, comPisos = false, importadas = false } = {}) {
  const palavras = semAcento(texto).split(/\s+/).filter(Boolean);
  const alvoEtiqueta = etiqueta == null ? null : semAcento(etiqueta);
  return entradas.filter((e) => {
    if (grupo && e.grupo && e.grupo !== grupo) return false;
    if (pasta !== undefined && (e.pasta ?? null) !== pasta) return false;
    if (comParedes && !e.comParedes) return false;
    if (comPisos && !e.comPisos) return false;
    if (importadas && !e.importada) return false;
    const etiquetas = e.etiquetas.map(semAcento);
    if (alvoEtiqueta !== null && !etiquetas.includes(alvoEtiqueta)) return false;
    if (palavras.length) {
      const palheiro = `${semAcento(e.nome)} ${etiquetas.join(" ")}`;
      if (!palavras.every((p) => palheiro.includes(p))) return false;
    }
    return true;
  });
}

/* ============================================================ */
/* A LOJA                                                        */
/* ============================================================ */

/**
 * `armazem` é o `localStorage` do navegador (o armazém o intercepta). `deposito` é função, lida na primeira vez que o
 * índice ou a exploração são tocados, para o módulo nunca abrir o banco ao importar. `estadoDoArmazem` dá o
 * `globalThis.__fmArmazem`, e `ponte` o `globalThis.__fmNuvemVtt`.
 */
export function criarLojaDeCenas({
  armazem = globalThis.localStorage,
  deposito = () => depositoDoAparelho(),
  estadoDoArmazem = () => globalThis.__fmArmazem,
  ponte = () => globalThis.__fmNuvemVtt,
  agora = () => Date.now(),
  gerarId = novoIdDeCena,
  esperar = (fn, ms) => setTimeout(fn, ms),
  cancelar = (t) => clearTimeout(t),
  atraso = ATRASO_DA_GRAVACAO_MS,
  esperaMaxima = ESPERA_MAXIMA_MS,
} = {}) {
  const ouvintes = new Map(); // chave (ou "*") para Set de funções
  const leituras = new Map(); // chave para { texto, resultado }, no máximo MAX_LEITURAS_GUARDADAS
  const pendentes = new Map(); // id para { passos, visao, timer, primeiro, erro }
  const erros = new Map(); // id para a última recusa da gravação com atraso
  let cacheIndice = null; // a loja `indice`, aberta na primeira vez

  const lojaIndice = () => (cacheIndice ??= deposito().loja(LOJAS.INDICE));
  const lojaExploracao = () => deposito().loja(LOJAS.EXPLORACAO);

  /* ---------- o que o aparelho deixa fazer ---------- */

  const ligado = (grupo) => vttLigado(armazem, grupo); // sem grupo, vale o da página

  /** Aparelho migrado com o armazém desligado: as cenas estão fora da vista e nada pode ser lido, gravado ou podado. */
  function armazemIndisponivel() {
    try {
      // A regra de `armazemFaltandoNoMigrado` da nuvem pessoal: sem a ponte do armazém também conta como desligado.
      return armazem?.getItem(MARCA_ARMAZEM_MIGRADO) === "1" && estadoDoArmazem()?.ligado?.() !== true;
    } catch {
      return true;
    }
  }
  /** Chave desconhecida no armazém: o inventário pode estar incompleto, então não se poda o índice. */
  function armazemComDesconhecidas() {
    try { return (estadoDoArmazem()?.desconhecidas?.().size ?? 0) > 0; } catch { return true; }
  }
  const porta = (grupo) => {
    if (!ligado(grupo)) return A.DESLIGADO;
    if (armazemIndisponivel()) return A.INDISPONIVEL;
    return null;
  };

  const avisar = (chave) => {
    for (const k of [chave, "*"]) {
      for (const fn of [...(ouvintes.get(k) ?? [])]) {
        try { fn(chave); } catch (e) { console.warn("[cenas] aviso", e); }
      }
    }
  };
  /** Avisa quando a cena `id` muda (ou qualquer uma, sem id). Devolve o cancelamento. */
  function ouvir(id, fn) {
    const k = id == null ? "*" : chaveDaCena(id);
    if (!k) return () => {};
    if (!ouvintes.has(k)) ouvintes.set(k, new Set());
    ouvintes.get(k).add(fn);
    const aoMudar = (e) => { if (e.key == null || e.key === k || (k === "*" && cenaDaChave(e.key))) fn(e.key); };
    const janela = typeof window === "undefined" ? null : window;
    janela?.addEventListener?.("storage", aoMudar);
    return () => {
      ouvintes.get(k)?.delete(fn);
      janela?.removeEventListener?.("storage", aoMudar);
    };
  }

  /* ---------- leitura ---------- */

  function textoDe(chave) {
    try { return armazem.getItem(chave) ?? null; } catch { return null; }
  }

  /** Lê a cena guardada, sem os passos pendentes. A mesma leitura devolve o MESMO objeto enquanto o texto não mudar. */
  function lerGuardada(id) {
    const chave = chaveDaCena(id);
    if (!chave) return interpretarCena(null, id);
    const texto = textoDe(chave);
    if (texto == null) { leituras.delete(chave); return interpretarCena(null, id); }
    const guardada = leituras.get(chave);
    if (guardada?.texto === texto) return guardada.resultado;
    const resultado = interpretarCena(texto, id);
    leituras.delete(chave);
    leituras.set(chave, { texto, resultado });
    while (leituras.size > MAX_LEITURAS_GUARDADAS) leituras.delete(leituras.keys().next().value);
    return resultado;
  }

  /** A cena como a tela a vê: a guardada, com os passos pendentes já aplicados. */
  function ler(id) {
    const chave = chaveDaCena(id);
    if (!chave) return { ...interpretarCena(null, id), erro: A.NAO_ENCONTRADA };
    if (armazemIndisponivel()) return { ...interpretarCena(null, id), erro: A.INDISPONIVEL };
    const p = pendentes.get(id);
    if (p) return { existe: true, cena: p.visao, futura: false, ilegivel: false, pendente: true, ...p.medida };
    return lerGuardada(id);
  }

  /** O que o `gravarLote` espera: a cena, ou null quando não existe (ou não dá para lê-la). */
  const lerCena = (id) => {
    const r = ler(id);
    return r.existe && r.cena ? r.cena : null;
  };

  /* ---------- o índice ---------- */

  const emBlocos = (chaves, n = 16) => {
    const lotes = [];
    for (let i = 0; i < chaves.length; i += n) lotes.push(chaves.slice(i, i + n));
    return lotes;
  };

  async function lerCache() {
    const mapa = new Map();
    try {
      const loja = lojaIndice();
      const chaves = await loja.chaves();
      for (const lote of emBlocos(chaves)) {
        const valores = await Promise.all(lote.map((k) => loja.ler(k)));
        lote.forEach((k, i) => { if (entradaValida(valores[i]) && valores[i].chave === k) mapa.set(k, valores[i]); });
      }
    } catch { /* sem cache: tudo é refeito das cenas */ }
    return mapa;
  }

  /** As chaves `afty_cena_v1:` do aparelho agora, e só as de nome aceito. */
  function chavesDasCenas() {
    const chaves = [];
    try {
      for (let i = 0; i < armazem.length; i++) {
        const k = armazem.key(i);
        if (typeof k === "string" && k.startsWith(PREFIXO_CENA) && cenaDaChave(k)) chaves.push(k);
      }
    } catch { return []; }
    return chaves;
  }

  /**
   * A biblioteca, refeita das cenas do aparelho. `{ ok, entradas, erro? }`. Sem `ok` não há lista: o aparelho migrado
   * com o armazém desligado responde Cenas Indisponíveis, e o índice não é tocado. O que a loja `indice` guarda é só cache.
   */
  async function listar(filtro = null) {
    if (!ligado()) return { ok: false, erro: A.DESLIGADO, entradas: [] };
    if (armazemIndisponivel()) return { ok: false, erro: A.INDISPONIVEL, entradas: [] };
    await flush();
    const chaves = chavesDasCenas();
    const cache = await lerCache();
    const entradas = [];
    const novas = [];
    for (const chave of chaves) {
      const texto = textoDe(chave);
      if (texto == null) continue;
      const guardada = cache.get(chave);
      if (guardada && guardada.assinatura === assinaturaDe(texto)) { entradas.push(guardada); continue; }
      const e = montarEntrada(chave, texto);
      entradas.push(e);
      novas.push(e);
    }
    const vivas = new Set(chaves);
    const orfas = armazemComDesconhecidas() ? [] : [...cache.keys()].filter((k) => !vivas.has(k));
    try {
      const loja = lojaIndice();
      for (const e of novas) await loja.gravar(e.chave, e);
      for (const k of orfas) await loja.apagar(k);
    } catch { /* o cache é só cache */ }
    const ordenadas = ordenarIndice(entradas);
    return { ok: true, entradas: filtro ? filtrarIndice(ordenadas, filtro) : ordenadas };
  }

  /** Refaz do zero: esquece o cache e lê todas as cenas de novo. */
  async function refazerIndice() {
    if (!ligado()) return { ok: false, erro: A.DESLIGADO, entradas: [] };
    if (armazemIndisponivel()) return { ok: false, erro: A.INDISPONIVEL, entradas: [] };
    try {
      const loja = lojaIndice();
      for (const k of await loja.chaves()) await loja.apagar(k);
    } catch { /* segue sem cache */ }
    return listar();
  }

  async function indexar(chave) {
    try {
      const texto = textoDe(chave);
      const loja = lojaIndice();
      if (texto == null) await loja.apagar(chave);
      else await loja.gravar(chave, montarEntrada(chave, texto));
    } catch { /* o cache é só cache: o próximo `listar` refaz */ }
  }

  /* ---------- gravação ---------- */

  function escrever(chave, texto) {
    try {
      armazem.setItem(chave, texto);
    } catch {
      return { ok: false, erro: A.SEM_ESPACO };
    }
    leituras.delete(chave);
    return { ok: true };
  }

  /** O que todas as cenas do aparelho somam, sem a cena `exceto` (a que está sendo trocada). */
  function somaDasCenas(exceto = null) {
    let soma = 0;
    for (const k of chavesDasCenas()) if (k !== exceto) soma += textoDe(k)?.length ?? 0;
    return soma;
  }

  function estadoDaConta(caracteres) {
    if (caracteres > TETO_DA_CONTA) return { estado: "limite", aviso: A.CONTA_LIMITE };
    if (caracteres >= AVISO_DA_CONTA) return { estado: "perto", aviso: A.CONTA_PERTO };
    return { estado: "ok", aviso: null };
  }

  /** O uso da conta agora: `{ caracteres, teto, estado, aviso }`. É o que a biblioteca mostra perto do teto. */
  function usoDaConta() {
    const caracteres = somaDasCenas();
    return { caracteres, teto: TETO_DA_CONTA, ...estadoDaConta(caracteres) };
  }

  /**
   * O texto que vai para o `setItem` e a sua medida. A recusa de tamanho é aqui: a da cena (1.200.000) e a da conta (40.000.000).
   * A conta só recusa quando a cena CRESCE, então encolher, editar sem crescer e apagar passam mesmo com a conta cheia.
   */
  function prepararTexto(cena, chave) {
    const texto = JSON.stringify(cena);
    const m = estadoDoTamanhoDaCena(texto.length);
    if (m.estado === "limite") return { ok: false, erro: A.LIMITE, caracteres: texto.length };
    const antes = textoDe(chave)?.length ?? 0;
    if (texto.length <= antes) return { ok: true, texto, caracteres: texto.length, estado: m.estado, aviso: m.aviso };
    const total = somaDasCenas(chave) + texto.length;
    const c = estadoDaConta(total);
    if (c.estado === "limite") return { ok: false, erro: A.CONTA_LIMITE, caracteres: texto.length, conta: total };
    return { ok: true, texto, caracteres: texto.length, estado: m.estado, aviso: m.aviso ?? c.aviso, ...(c.aviso ? { conta: total } : {}) };
  }

  /** A próxima cena: normaliza com o id da chave e marca criação e edição. `renovar`: troca o `atualizadoEm`. */
  function fechar(proposta, id, { renovar }) {
    if (!ehObjeto(proposta)) return { ok: false, erro: A.INVALIDA };
    if (versaoFutura(proposta)) return { ok: false, erro: A.VERSAO_NOVA };
    const cena = normalizarCena({ ...proposta, id });
    if (!cena) return { ok: false, erro: A.INVALIDA };
    const t = agora();
    if (cena.criadoEm == null) cena.criadoEm = t;
    if (renovar || cena.atualizadoEm == null) cena.atualizadoEm = t;
    return { ok: true, cena };
  }

  /** Aplica a lista de passos, em ordem, sobre a cena. Um passo que lança ou devolve cena de versão nova recusa tudo. */
  function aplicarPassos(base, passos, id) {
    let atual = base;
    for (const passo of passos) {
      let proximo;
      try { proximo = passo(atual); } catch (e) { return { ok: false, erro: e?.message ?? String(e) }; }
      if (proximo == null || proximo === atual) continue;
      const f = fechar(proximo, id, { renovar: true });
      if (!f.ok) return f;
      atual = f.cena;
    }
    return { ok: true, cena: atual };
  }

  function soltarTimer(p) {
    if (p?.timer != null) { cancelar(p.timer); p.timer = null; }
  }

  /**
   * Muda a cena `id` por um passo (`cena` para a próxima cena, sem mudar a recebida). Mede e recusa na hora, e grava 300 ms
   * depois do último passo. Volta `{ ok, cena, caracteres, estado, aviso }` ou `{ ok: false, erro }`. Sem mudança, `ok` sem `mudou`.
   */
  function editar(id, passo) {
    const chave = chaveDaCena(id);
    if (!chave) return { ok: false, erro: A.NAO_ENCONTRADA };
    const fechada = porta();
    if (fechada) return { ok: false, erro: fechada };
    const atual = pendentes.get(id);
    const lida = atual ? null : lerGuardada(id);
    if (!atual) {
      if (!lida.existe) return { ok: false, erro: A.NAO_ENCONTRADA };
      if (lida.futura) return { ok: false, erro: A.VERSAO_NOVA };
      if (lida.ilegivel) return { ok: false, erro: A.ILEGIVEL };
    }
    const base = atual ? atual.visao : lida.cena;
    const r = aplicarPassos(base, [passo], id);
    if (!r.ok) return r;
    if (r.cena === base) return { ok: true, mudou: false, cena: base, ...(atual?.medida ?? { caracteres: lida.caracteres, estado: lida.estado, aviso: lida.aviso }) };
    const texto = prepararTexto(r.cena, chave);
    if (!texto.ok) return texto;
    const medida = { caracteres: texto.caracteres, estado: texto.estado, aviso: texto.aviso };
    const t = agora();
    const p = atual ?? { passos: [], primeiro: t, timer: null };
    soltarTimer(p);
    p.passos.push(passo);
    p.visao = r.cena;
    p.medida = medida;
    const espera = Math.max(0, Math.min(atraso, esperaMaxima - (t - p.primeiro)));
    p.timer = esperar(() => { p.timer = null; void gravarPendente(id); }, espera);
    pendentes.set(id, p);
    erros.delete(id);
    avisar(chave);
    return { ok: true, mudou: true, pendente: true, cena: r.cena, ...medida };
  }

  /** Grava os passos de uma cena sobre o texto de AGORA. Recusa o que mudou desde a edição (apagada, versão nova, teto). */
  function gravarPendenteJa(id) {
    const p = pendentes.get(id);
    if (!p) return { ok: true, mudou: false };
    soltarTimer(p);
    pendentes.delete(id);
    const chave = chaveDaCena(id);
    const recusar = (erro) => {
      erros.set(id, erro);
      avisar(chave);
      return { ok: false, erro };
    };
    const fechada = porta();
    if (fechada) return recusar(fechada);
    const lida = interpretarCena(textoDe(chave), id);
    if (!lida.existe) return recusar(A.NAO_ENCONTRADA);
    if (lida.futura) return recusar(A.VERSAO_NOVA);
    if (lida.ilegivel) return recusar(A.ILEGIVEL);
    const r = aplicarPassos(lida.cena, p.passos, id);
    if (!r.ok) return recusar(r.erro);
    const texto = prepararTexto(r.cena, chave);
    if (!texto.ok) return recusar(texto.erro);
    if (texto.texto === textoDe(chave)) { avisar(chave); return { ok: true, mudou: false, ...texto }; }
    const e = escrever(chave, texto.texto);
    if (!e.ok) return recusar(e.erro);
    avisar(chave);
    return { ok: true, mudou: true, cena: r.cena, ...texto };
  }

  /** O `setItem` já, e o índice depois: o índice é assíncrono e a página pode morrer entre uma cena e a outra. */
  async function gravarPendente(id) {
    const r = gravarPendenteJa(id);
    if (r.mudou) await indexar(chaveDaCena(id));
    return r;
  }

  /**
   * Grava já o que está esperando. Sem `id`, todas as cenas. Volta a lista de resultados. Todos os `setItem` saem
   * antes da primeira espera (ao sair da página, `flush()` sem `await` já gravou tudo), e só então o índice é atualizado.
   */
  async function flush(id = null) {
    const ids = id == null ? [...pendentes.keys()] : pendentes.has(id) ? [id] : [];
    const saidas = ids.map((i) => ({ id: i, ...gravarPendenteJa(i) }));
    await Promise.all(saidas.filter((s) => s.mudou).map((s) => indexar(chaveDaCena(s.id))));
    return saidas;
  }

  /** A última recusa de uma gravação com atraso (a edição já tinha voltado `ok`), ou null. */
  const ultimoErro = (id) => erros.get(id) ?? null;

  /**
   * Troca a cena inteira, já. Cria quando não existe e substitui quando existe, mantendo o `atualizadoEm` que ela traz.
   * Recusa trocar uma cena de versão mais nova ou ilegível (o texto dela pode valer mais que a troca).
   */
  async function gravarCena(cena, { grupo } = {}) {
    const fechada = porta(grupo);
    if (fechada) return { ok: false, erro: fechada, aviso: fechada };
    const id = cena?.id;
    const chave = chaveDaCena(id);
    if (!chave) return { ok: false, erro: A.INVALIDA, aviso: A.INVALIDA };
    const f = fechar(cena, id, { renovar: false });
    if (!f.ok) return { ...f, aviso: f.erro };
    const existente = interpretarCena(textoDe(chave), id);
    if (existente.existe && existente.futura) return { ok: false, erro: A.VERSAO_NOVA, aviso: A.VERSAO_NOVA };
    if (existente.existe && existente.ilegivel) return { ok: false, erro: A.ILEGIVEL, aviso: A.ILEGIVEL };
    const texto = prepararTexto(f.cena, chave);
    if (!texto.ok) return { ...texto, aviso: texto.erro };
    soltarTimer(pendentes.get(id));
    pendentes.delete(id);
    const e = escrever(chave, texto.texto);
    if (!e.ok) return { ...e, aviso: e.erro };
    await indexar(chave);
    avisar(chave);
    return { ok: true, id, cena: f.cena, caracteres: texto.caracteres, estado: texto.estado, aviso: texto.aviso, conta: texto.conta ?? null };
  }

  /** Uma id que não existe no aparelho. */
  function idLivre() {
    for (let i = 0; i < 20; i++) {
      const id = gerarId();
      const chave = chaveDaCena(id);
      if (chave && textoDe(chave) == null) return id;
    }
    return null;
  }

  /**
   * Cena nova, com id novo (a que vier em `cena.id` é ignorada), nome e um piso. `base` leva o que a importação já sabe
   * (pisos, grade, origem). Vem de uma ação do Mestre, então grava na hora.
   */
  async function criar({ nome = "Nova Cena", grupo = null, etiquetas = [], pasta = null, ...base } = {}) {
    const fechada = porta();
    if (fechada) return { ok: false, erro: fechada };
    const id = idLivre();
    if (!id) return { ok: false, erro: A.INVALIDA };
    const pisos = Array.isArray(base.pisos) && base.pisos.length ? base.pisos : [{ id: novoId("piso-"), nome: "Piso 1", ordem: 0 }];
    return gravarCena({ ...base, id, versao: VERSAO_CENA, nome, grupo, etiquetas, pasta, pisos, criadoEm: null, atualizadoEm: null });
  }

  /** Duplica: id novo, tudo igual, as mesmas imagens por SHA-256 (a mídia não é copiada). O nome ganha o sufixo. */
  async function duplicar(id, { nome = null } = {}) {
    const fechada = porta();
    if (fechada) return { ok: false, erro: fechada };
    const r = ler(id);
    if (!r.existe) return { ok: false, erro: A.NAO_ENCONTRADA };
    if (r.futura) return { ok: false, erro: A.VERSAO_NOVA };
    if (r.ilegivel || !r.cena) return { ok: false, erro: A.ILEGIVEL };
    const novo = idLivre();
    if (!novo) return { ok: false, erro: A.INVALIDA };
    const copia = JSON.parse(JSON.stringify(r.cena));
    const rotulo = nome ?? `${r.cena.nome || "Cena"} (Cópia)`;
    return gravarCena({ ...copia, id: novo, nome: rotulo, criadoEm: null, atualizadoEm: null });
  }

  /** A miniatura da cena é a `miniatura` que o depósito devolveu ao guardar a imagem (T-09). */
  const definirMiniatura = (id, sha256) => editar(id, (c) => ({ ...c, miniatura: sha256 }));

  /* ---------- usos, avisos e apagar ---------- */

  /** Os Encontros que citam a cena: as chaves `afty_vtt_v1:` do aparelho com `cenaId` igual (token, avulso ou posição). */
  function usosDaCena(id) {
    const alvo = `"cenaId":${JSON.stringify(id)}`;
    const ativa = `"cenaAtiva":${JSON.stringify(id)}`;
    const usos = [];
    try {
      for (let i = 0; i < armazem.length; i++) {
        const k = armazem.key(i);
        if (typeof k !== "string" || !k.startsWith(PREFIXO_CHAVE_VTT)) continue;
        const texto = textoDe(k);
        if (texto && (texto.includes(alvo) || texto.includes(ativa))) usos.push({ chave: k, encontroId: k.slice(PREFIXO_CHAVE_VTT.length) });
      }
    } catch { /* sem usos conhecidos */ }
    return usos;
  }

  /** Os avisos de conflito da nuvem pessoal desta cena (Mudou em Outro Aparelho, Apagada em Outro Aparelho). */
  function avisosDaCena(id) {
    const chave = chaveDaCena(id);
    try {
      return (ponte()?.avisos?.() ?? []).filter((a) => a?.chave === chave);
    } catch {
      return [];
    }
  }

  /**
   * Apaga a cena, por ação explícita. Vai pela ponte da nuvem pessoal (`apagar_chave_vtt`, com lápide) e, sem ela, só
   * tira a chave do aparelho. Leva junto a entrada do índice e as da memória de exploração. Cena citada por Encontro só
   * sai com `forcar` (a mesma cena pode estar em vários Encontros, D-10), e volta `usos`.
   */
  async function apagar(id, { forcar = false } = {}) {
    const fechada = porta();
    if (fechada) return { ok: false, erro: fechada };
    const chave = chaveDaCena(id);
    if (!chave) return { ok: false, erro: A.NAO_ENCONTRADA };
    if (textoDe(chave) == null) return { ok: false, erro: A.NAO_ENCONTRADA };
    const usos = usosDaCena(id);
    if (usos.length && !forcar) return { ok: false, erro: A.EM_USO, usos };
    try {
      const p = ponte();
      if (armazem === globalThis.localStorage && typeof p?.apagar === "function") {
        // A ponte que diz não deixa tudo como está: a cena, o índice e a exploração seguem.
        if (p.apagar(chave) === false) return { ok: false, erro: A.INDISPONIVEL, usos };
      } else armazem.removeItem(chave);
    } catch {
      return { ok: false, erro: A.SEM_ESPACO, usos };
    }
    soltarTimer(pendentes.get(id));
    pendentes.delete(id);
    erros.delete(id);
    const ok = true;
    leituras.delete(chave);
    await indexar(chave);
    try {
      const loja = lojaExploracao();
      for (const k of await loja.chaves()) if (ehExploracaoDaCena(k, id)) await loja.apagar(k);
    } catch { /* a exploração é só do aparelho: a próxima limpeza a recolhe */ }
    avisar(chave);
    return { ok, usos };
  }

  /**
   * Recolhe a mídia que nenhuma cena nem Encontro usa (T-09). Chamar depois de `armazemPronto` e da leitura da nuvem, no
   * mesmo ponto da limpeza de órfãos. As edições esperando são gravadas antes, e com o mapa desligado na página nada é feito.
   */
  async function recolherMidiaSemUso(opcoes = {}) {
    if (!ligado() || armazemIndisponivel()) return { ok: false, motivo: "indisponivel", apagadas: [] };
    await flush();
    return deposito().recolher(opcoes);
  }

  return {
    ler, lerCena, ouvir, listar, refazerIndice, editar, flush, ultimoErro, gravarCena, criar, duplicar, apagar,
    definirMiniatura, usoDaConta, usosDaCena, avisosDaCena, recolherMidiaSemUso, chaveDaCena, filtrarIndice,
    /** Quantas edições esperam, e por quais cenas. Para os asserts e para o aviso de saída. */
    pendentes: () => [...pendentes.keys()],
  };
}

let doAparelho = null;
/** A loja do site: uma por aba. Ao sair da aba, o que esperava os 300 ms é gravado. */
export function lojaDeCenasDoAparelho() {
  if (doAparelho) return doAparelho;
  doAparelho = criarLojaDeCenas();
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    const descarregar = () => { void doAparelho.flush(); };
    window.addEventListener("pagehide", descarregar);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") descarregar(); });
  }
  return doAparelho;
}
