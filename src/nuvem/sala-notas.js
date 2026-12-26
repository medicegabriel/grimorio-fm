/* NOTAS E MATERIAIS COM PÚBLICO NA SALA (VTT dos Encontros, tarefa T-45, entrega E-21, 2026-12-22).
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.10, 4.3, 4.9, 6.3, contratos C-06 e C-15, decisões D-15 e T-01.

   ⚠ NENHUM CORTE MORA AQUI. Quem lê desenho, nota de jogador, material e a imagem dele é a RLS e o Storage (`salas.sql`).
   O que esta conta não pode ler nunca chega, e por isso nada é guardado no aparelho: tudo mora na memória desta loja.

   ONDE CADA COISA MORA.
     Nota do Mestre        `cena.notas`, na cena canônica (só Mestres). Ao jogador ela chega pela vista projetada
                           (`projecao.js`, `notasDaVista`), só a quem está no público. A presa pede também o ponto na área dele,
                           e a solta não. Nunca vai a `sala_desenhos`.
     Nota de jogador       linha de `sala_desenhos` (`dados.tipo = "nota"`), pelas RPCs `gravar_desenho` e `apagar_desenho`.
                           A solta sobe sem lugar (`x` e `y` nulos), e o banco não pede área para ela: chega a todo o público
                           que está na cena, em qualquer piso. O piso da linha dela não quer dizer nada: o banco grava sempre o
                           primeiro da cena, para não contar onde o autor está. Presa, ela volta a pedir área no piso.
     Desenho do jogador    linha de `sala_desenhos`.
     Desenho do Mestre     na cena canônica. O da camada pública ganha também uma linha, senão o jogador nunca o veria: a
                           cena é o que sobrevive à Sala fechada, porque nada lê `sala_desenhos` na recuperação.
     Material              linha de `sala_materiais` (RPC `mostrar_material`), e a imagem em `<sala>/materiais/<sha256>.webp`.

   O AUTOR, O PÚBLICO, O PISO E A CAMADA de uma linha são lidos das COLUNAS, nunca de `dados`, que o cliente escreve livre.

   COMO OS APARELHOS SABEM DA MUDANÇA. A RLS não manda o UPDATE a quem acabou de perder o público, então quem grava avisa por
   Broadcast, sem conteúdo: o Mestre no tópico `todos` (evento `notas`), e o jogador no dos Mestres (evento `ping` com
   `{ sinal: "notas" }`, o único que o banco deixa o jogador emitir, e que o mapa ignora por não ter ponto). O Mestre que ouve
   um jogador repassa para `todos`. Sem Mestre ligado, a releitura periódica e a volta para a aba resolvem.

   Fica atrás de `dev_vtt` até a T-52: quem importa este módulo confere a chave antes. */

import { normalizarMaterial, notaSolta, PUBLICO, TIPO_MATERIAL, CAMADA_DESENHO } from "../systems/afty/encontros/vtt/contrato-cena.js";
import { LIMITES_DE_EDICAO, montarDesenho, montarNota } from "../systems/afty/encontros/vtt/ferramentas/edicao.js";
import { AVISOS_MIDIA_SALA, caminhoDoMaterial, paraWebp, sha256Hex, TETO_MATERIAL_BYTES } from "./sala-midia.js";
import { criarAcoesDaSala, opDoMapa, registrarAcaoDaSala } from "./sala-vtt.js";

export const AVISOS_DAS_NOTAS = Object.freeze({
  SEM_PERMISSAO: "Sem Permissão",
  CENA: "Cena Indisponível",
  SEM_CONEXAO: "Sem Conexão com a Sala",
  TEXTO_GRANDE: "Texto Grande Demais",
  MATERIAL_INVALIDO: "Material Inválido",
  IMAGENS_INDISPONIVEIS: "Imagens da Sala Indisponíveis",
  IMAGEM_AUSENTE: "Escolha uma Imagem",
  PUBLICO: "Escolha ao Menos um Jogador",
});
const A = AVISOS_DAS_NOTAS;

export const RELER_NOTAS_MS = 30_000;
export const JUNTAR_NOTAS_MS = 150;
export const LADO_DA_IMAGEM = 2048;
const TENTATIVAS = 3;
const ESPERA_MS = 1_500;
const COLUNAS_DOS_DESENHOS = "desenho_id,autor,cena_id,piso,camada,dados,publico,apagado,versao";
const COLUNAS_DOS_MATERIAIS = "material_id,dados,publico,atualizado_em";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

registrarAcaoDaSala({
  id: "mostrarMaterial", rpc: "mostrar_material",
  corpo: (a) => ({ p_material_id: a.material, p_dados: a.dados, p_publico: a.publico }),
});

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const igual = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const codigoDe = (e) => e?.codigo ?? e?.message ?? "Falha na Sala";
/* O que vai à tela: a recusa do banco pelo nome, e o resto (rede caída, erro do navegador) como falta de conexão, nunca a mensagem crua. */
const avisoDaFalha = (e) => (e?.rede || !e?.codigo ? AVISOS_DAS_NOTAS.SEM_CONEXAO : e.codigo);
const porId = (lista) => new Map((lista ?? []).map((x) => [x.id, x]));

/** Só as contas, sem repetir, até o teto do banco. */
const contas = (v) => [...new Set((Array.isArray(v) ? v : []).filter((c) => typeof c === "string" && UUID.test(c)))].slice(0, 50);

/** O público que vai à coluna de um desenho ou nota: "todos" ou a lista. "mestre" é só o autor, além dos Mestres. */
export function publicoDaLinha(publico, autor) {
  if (publico === PUBLICO.TODOS) return PUBLICO.TODOS;
  return contas(Array.isArray(publico) ? publico : [autor]);
}

/** A linha de `sala_desenhos` como elemento da cena (C-06), ou null quando não serve. Os tetos da T-15 valem na leitura. */
export function elementoDaLinha(l) {
  const d = ehObjeto(l?.dados) ? l.dados : null;
  if (!d || l.apagado) return null;
  const publico = l.publico === PUBLICO.TODOS ? PUBLICO.TODOS : contas(l.publico);
  const base = { id: l.desenho_id, piso: l.piso, publico };
  if (d.tipo === "nota") {
    const r = montarNota({ ...base, x: d.x, y: d.y, titulo: d.titulo, texto: d.texto, autor: l.autor ?? null });
    return r.ok ? { tipo: "nota", cenaId: l.cena_id, el: r.nota } : null;
  }
  const r = montarDesenho({
    ...base, autor: l.autor ?? null, camada: l.camada === CAMADA_DESENHO.MESTRE ? CAMADA_DESENHO.MESTRE : CAMADA_DESENHO.PUBLICA,
    forma: d.forma, cor: d.cor, pontos: d.pontos, texto: d.texto ?? "",
  });
  return r.ok ? { tipo: "desenho", cenaId: l.cena_id, el: r.desenho } : null;
}

/** O que sobe de um elemento: o `dados` (com a camada escrita, que o banco lê dali) e a coluna `publico`. */
export function linhaDoElemento({ tipo, el }) {
  const comum = { tipo, camada: tipo === "desenho" && el.camada === CAMADA_DESENHO.MESTRE ? CAMADA_DESENHO.MESTRE : CAMADA_DESENHO.PUBLICA };
  const dados = tipo === "nota"
    ? { ...comum, x: el.x, y: el.y, titulo: el.titulo ?? "", texto: el.texto ?? "" }
    : { ...comum, forma: el.forma, cor: el.cor, pontos: el.pontos, ...(el.texto ? { texto: el.texto } : {}) };
  return { dados, publico: publicoDaLinha(el.publico, el.autor) };
}

/** O material que esta conta recebeu, pelo normalizador da C-06, ou null. */
export function materialDaLinha(l) {
  const d = ehObjeto(l?.dados) ? l.dados : null;
  if (!d) return null;
  const m = normalizarMaterial({ ...d, id: l.material_id, publico: l.publico === PUBLICO.TODOS ? PUBLICO.TODOS : contas(l.publico) });
  if (!m) return null;
  const titulo = typeof m.titulo === "string" ? m.titulo.slice(0, LIMITES_DE_EDICAO.tituloDaNota) : "";
  // A assinatura diz quando o material é NOVO para quem já o tinha: mudar só o público não reabre a janela.
  return { ...m, titulo, texto: m.texto.slice(0, LIMITES_DE_EDICAO.textoDaNota), assinatura: JSON.stringify(d) };
}

/** Os lados que o material tenta, do maior ao menor, quando nem a qualidade mínima cabe no teto (transparência com ruído). */
const LADOS_DA_IMAGEM = Object.freeze([LADO_DA_IMAGEM, LADO_DA_IMAGEM / 2, LADO_DA_IMAGEM / 4]);

/** A imagem do material em WebP, sem metadados, com o lado maior em `LADO_DA_IMAGEM` e até `TETO_MATERIAL_BYTES`. */
export async function imagemDoMaterial(arquivo) {
  const imagem = await createImageBitmap(arquivo);
  try {
    let r = null;
    for (const lado of LADOS_DA_IMAGEM) {
      const escala = Math.min(1, lado / Math.max(imagem.width, imagem.height));
      const tela = new OffscreenCanvas(Math.max(1, Math.round(imagem.width * escala)), Math.max(1, Math.round(imagem.height * escala)));
      tela.getContext("2d").drawImage(imagem, 0, 0, tela.width, tela.height);
      r = await paraWebp(tela, { teto: TETO_MATERIAL_BYTES });
      if (r.ok || r.aviso !== AVISOS_MIDIA_SALA.IMAGEM_GRANDE) break;
    }
    return r;
  } finally { imagem.close?.(); }
}

const RELOGIO = Object.freeze({
  depois: (fn, ms) => { const t = setTimeout(fn, ms); return () => clearTimeout(t); },
  aCada: (fn, ms) => { const t = setInterval(fn, ms); return () => clearInterval(t); },
});

const VAZIO = Object.freeze({
  pronto: false, erro: null, aviso: null, avisoDoMaterial: null, materiais: Object.freeze([]), chegaram: Object.freeze([]), enviando: false, revisao: 0,
});

/**
 * A loja de notas, desenhos e materiais de UMA conta numa Sala.
 *   transporte   `transporteDoMapa` (sala-vtt.js): `rpc`, `ler` e `ouvirEventos`
 *   midia        `criarMidiaDaSala`
 *   membros()     os membros da Sala (`retrato.membros`), de onde saem os jogadores que se pode escolher
 *   epocaVista() a época da própria conta, do retrato. Quando muda, a memória é limpa antes de reler
 */
export function criarNotasDaSala({
  salaId, conta, papel, transporte, midia, membros = () => ({}), epocaVista = () => 0, relogio = RELOGIO, converter = imagemDoMaterial,
}) {
  const acoes = criarAcoesDaSala({ salaId, rpc: transporte.rpc, papel: () => papel });
  const mestre = papel === "mestre";
  const ouvintes = new Set();
  const saidas = [];
  let linhas = new Map();          // desenho_id -> { tipo, cenaId, el }
  const pendentes = new Map();     // desenho_id -> { alvo: elemento ou null (apagado), seq }
  const filas = new Map();         // desenho_id -> a promessa da última escrita
  const vistos = new Map();        // material_id -> assinatura já mostrada
  let montadas = new WeakMap();    // cena -> { revisao, cena }
  let ultimasLinhas = "";          // o que a última leitura trouxe, para não redesenhar à toa
  let estado = VAZIO;
  let desligado = false;
  let primeira = true;
  let escritas = 0;
  let seq = 0;
  let epocaLida = null;
  let topicos = null;
  let sairDosTopicos = [];
  let lendo = null;
  let deNovo = false;
  let cancelarLeitura = null;
  let cancelarSinal = null;

  const mudar = (parte = {}) => {
    estado = Object.freeze({ ...estado, ...parte, revisao: estado.revisao + 1 });
    for (const fn of [...ouvintes]) { try { fn(); } catch (e) { console.warn("[sala] notas", e); } }
  };

  function limpar() {
    linhas = new Map();
    pendentes.clear();
    vistos.clear();
    primeira = true;
    mudar({ pronto: false, materiais: [], chegaram: [] });
  }

  /* ---------- a leitura ---------- */

  async function ouvirTopicos(sala) {
    const lista = [[`sala:${salaId}:todos:${Number(sala.epoca_todos) || 0}`, ["notas"]]];
    if (mestre) lista.push([`sala:${salaId}:mestres:${Number(sala.epoca_mestres) || 0}`, ["ping"]]);
    const chave = JSON.stringify(lista);
    if (chave === topicos || desligado) return;
    topicos = chave;
    for (const s of sairDosTopicos) s();
    sairDosTopicos = [];
    try {
      // `soExistente`: os canais são do mapa e da Sala. Criar um aqui quebraria a escuta de tabela de quem é o dono.
      const saidasNovas = await Promise.all(lista.map(([topico, eventos]) => transporte.ouvirEventos(
        topico, eventos, receber, { soExistente: true, aoReligar: pedirLeitura },
      )));
      if (desligado || topicos !== chave) for (const s of saidasNovas) s();
      else sairDosTopicos = saidasNovas;
    } catch (e) {
      topicos = null;
      console.warn("[sala] tempo real das notas", codigoDe(e));
    }
  }

  function receber(evento, mensagem) {
    if (!mensagem || mensagem.autor === conta) return;
    if (evento === "ping" && mensagem.dados?.sinal !== "notas") return;
    pedirLeitura();
    // O sinal de quem joga só alcança os Mestres: este repassa para todos.
    if (evento === "ping" && mestre) sinalizar();
  }

  async function lerUmaVez() {
    const epoca = epocaVista();
    if (epocaLida !== null && epocaLida !== epoca) limpar();
    epocaLida = epoca;
    const antes = escritas;
    const [sala] = await transporte.ler("salas", "id,epoca_todos,epoca_mestres", { igual: { id: salaId }, ordem: "id" });
    if (!sala) { limpar(); return; }
    await ouvirTopicos(sala);
    const [desenhos, materiais] = await Promise.all([
      transporte.ler("sala_desenhos", COLUNAS_DOS_DESENHOS, { igual: { sala_id: salaId, apagado: false }, ordem: "id" }),
      transporte.ler("sala_materiais", COLUNAS_DOS_MATERIAIS, { igual: { sala_id: salaId }, ordem: "id" }),
    ]);
    // Uma escrita terminou ou a época andou enquanto lia: o que chegou pode ser de antes.
    if (desligado || escritas !== antes || epocaVista() !== epoca) { deNovo = !desligado; return; }
    linhas = new Map();
    for (const l of desenhos) {
      const e = elementoDaLinha(l);
      if (e) linhas.set(l.desenho_id, e);
    }
    const lista = materiais.map(materialDaLinha).filter(Boolean);
    const novos = [];
    for (const m of lista) {
      if (vistos.get(m.id) !== m.assinatura && !primeira && !mestre) novos.push(m.id);
      vistos.set(m.id, m.assinatura);
    }
    // Quem saiu do público deixa de ter visto: se voltar, a janela abre de novo.
    for (const id of [...vistos.keys()]) if (!lista.some((m) => m.id === id)) vistos.delete(id);
    primeira = false;
    const chegaram = [...estado.chegaram.filter((id) => !novos.includes(id)), ...novos].filter((id) => lista.some((m) => m.id === id));
    const mesmos = estado.pronto && !estado.erro && igual(estado.materiais, lista) && igual(estado.chegaram, chegaram);
    const assinatura = JSON.stringify([...linhas]);
    if (mesmos && assinatura === ultimasLinhas) return;
    ultimasLinhas = assinatura;
    mudar({ pronto: true, erro: null, materiais: lista, chegaram });
  }

  function reler() {
    if (desligado) return Promise.resolve();
    if (lendo) { deNovo = true; return lendo; }
    lendo = (async () => {
      do {
        deNovo = false;
        await lerUmaVez();
      } while (deNovo && !desligado);
    })().catch((e) => {
      console.warn("[sala] notas", codigoDe(e));
      mudar({ erro: avisoDaFalha(e) });
    }).finally(() => { lendo = null; });
    return lendo;
  }

  function pedirLeitura() {
    if (cancelarLeitura || desligado) return;
    cancelarLeitura = relogio.depois(() => { cancelarLeitura = null; reler(); }, JUNTAR_NOTAS_MS);
  }

  /* ---------- o aviso aos outros aparelhos ---------- */

  function sinalizar() {
    if (cancelarSinal || desligado) return;
    cancelarSinal = relogio.depois(() => {
      cancelarSinal = null;
      transporte.rpc("emitir", {
        p_sala: salaId, p_publico: mestre ? "todos" : "mestres", p_conta: null, p_evento: mestre ? "notas" : "ping",
        p_payload: mestre ? {} : { sinal: "notas" },
      }).catch((e) => console.warn("[sala] sinal das notas", codigoDe(e)));
    }, JUNTAR_NOTAS_MS);
  }

  /* ---------- a cena com o que veio das linhas ---------- */

  const efetivas = () => {
    const out = new Map(linhas);
    for (const [id, p] of pendentes) if (p.alvo) out.set(id, p.alvo); else out.delete(id);
    return out;
  };

  /* OS IDS DA CENA DO MESTRE. Quem joga escolhe o id da linha que grava, e pode repetir o de uma nota que recebeu pela vista
     ou o de um desenho que ficou sem linha (Sala reaberta). Uma linha assim nunca recebe texto do Mestre e não aparece para ele,
     nem depois de o original ser apagado, senão um formulário aberto gravaria nela. A única linha legítima com id da cena é o
     espelho de um desenho, de autor que é Mestre agora: essa o banco não deixa o jogador escrever. */
  const daCanonica = new Set();
  const marcar = (cena) => { if (mestre) for (const x of [...(cena.notas ?? []), ...(cena.desenhos ?? [])]) daCanonica.add(x.id); };
  const deMestre = (autor) => autor === conta || membros()?.[autor]?.papel === "mestre";
  const alheia = (id, l) => daCanonica.has(id) && !(l.tipo === "desenho" && deMestre(l.el.autor));

  const soltaEm = (l) => l.tipo === "nota" && notaSolta(l.el);
  const daCena = (cena) => {
    const pisos = new Set((cena?.pisos ?? []).map((p) => p.id));
    const notas = [];
    const desenhos = [];
    for (const [id, l] of efetivas()) {
      if (l.cenaId !== cena.id || !(pisos.has(l.el.piso) || soltaEm(l)) || alheia(id, l)) continue;
      (l.tipo === "nota" ? notas : desenhos).push(l.el);
    }
    return { notas, desenhos };
  };

  /** A cena com as notas e os desenhos das linhas. O mesmo objeto enquanto nada muda, e a própria cena quando não há linha. */
  function cenaCom(cena) {
    if (!cena) return cena;
    const m = montadas.get(cena);
    if (m && m.revisao === estado.revisao) return m.cena;
    marcar(cena);
    const extra = daCena(cena);
    const soma = (base, novos) => {
      const ids = new Set((base ?? []).map((x) => x.id));
      const faltam = novos.filter((x) => !ids.has(x.id));
      return faltam.length ? [...(base ?? []), ...faltam] : base;
    };
    const notas = soma(cena.notas, extra.notas);
    const desenhos = soma(cena.desenhos, extra.desenhos);
    const pronta = notas === cena.notas && desenhos === cena.desenhos ? cena : { ...cena, notas, desenhos };
    montadas.set(cena, { revisao: estado.revisao, cena: pronta });
    return pronta;
  }

  /* ---------- a escrita de desenho e nota ---------- */

  async function comTentativas(fazer) {
    for (let i = 1; ; i++) {
      try { return await fazer(); } catch (e) {
        if (!e?.rede || i >= TENTATIVAS || desligado) throw e;
        await new Promise((ok) => { relogio.depois(ok, ESPERA_MS); });
      }
    }
  }

  /** Põe na tela na hora e grava em ordem por id. `alvo` null apaga. A recusa desfaz e avisa. */
  function gravar(id, alvo) {
    const meu = ++seq;
    pendentes.set(id, { alvo, seq: meu });
    const anterior = filas.get(id) ?? Promise.resolve();
    const op = opDoMapa(alvo ? "desenho" : "apagar");
    const fim = anterior.then(async () => {
      try {
        if (alvo) {
          const { dados, publico } = linhaDoElemento(alvo);
          await comTentativas(() => acoes.executar("gravarDesenho", { desenho: id, cenaId: alvo.cenaId, piso: alvo.el.piso, dados, publico }, { op }));
        } else {
          await comTentativas(() => acoes.executar("apagarDesenho", { desenho: id }, { op }));
        }
        escritas += 1;
        if (pendentes.get(id)?.seq === meu) {
          if (alvo) linhas.set(id, alvo); else linhas.delete(id);
          pendentes.delete(id);
          ultimasLinhas = "";
          mudar();
        }
        sinalizar();
      } catch (e) {
        escritas += 1;
        if (pendentes.get(id)?.seq === meu) pendentes.delete(id);
        ultimasLinhas = "";
        mudar({ aviso: avisoDaFalha(e) });
        pedirLeitura();
      }
    });
    filas.set(id, fim);
  }

  const recusa = (erro) => ({ ok: false, erro });
  const KINDS = [["notas", "nota"], ["desenhos", "desenho"]];
  const semElementos = (cena) => ({ ...cena, notas: null, desenhos: null });

  /** O que o passo fez nas listas: `{ novos, mudados, apagados }`, cada item com o tipo. */
  function diferenca(antes, depois) {
    const out = { novos: [], mudados: [], apagados: [] };
    for (const [campo, tipo] of KINDS) {
      if (antes[campo] === depois[campo]) continue;
      const a = porId(antes[campo]);
      const d = porId(depois[campo]);
      for (const [id, el] of d) {
        if (!a.has(id)) out.novos.push({ id, tipo, el });
        else if (!igual(a.get(id), el)) out.mudados.push({ id, tipo, el, de: a.get(id) });
      }
      for (const [id, el] of a) if (!d.has(id)) out.apagados.push({ id, tipo, el });
    }
    return out;
  }

  const primeiroPisoDe = (cena) => [...(cena.pisos ?? [])].sort((x, y) => x.ordem - y.ordem)[0]?.id ?? null;
  /* A cena de quem joga só tem o piso em que ele está. A nota solta de outro piso é mandada com este, e o banco grava o primeiro. */
  const alvoDe = (cena, tipo, el) => {
    const outro = tipo === "nota" && notaSolta(el) && !(cena.pisos ?? []).some((p) => p.id === el.piso);
    return { tipo, cenaId: cena.id, el: { ...el, piso: (outro ? null : el.piso) ?? primeiroPisoDe(cena) } };
  };
  const autorDaLinha = (tipo, el, atual) => ({ ...el, autor: atual?.el?.autor ?? conta, ...(tipo === "nota" ? { publico: publicoDaLinha(el.publico, atual?.el?.autor ?? conta) } : {}) });

  function aplicar(cena, { novos = [], mudados = [], apagados = [] }) {
    for (const x of [...novos, ...mudados]) gravar(x.id, alvoDe(cena, x.tipo, autorDaLinha(x.tipo, x.el, pendentes.get(x.id)?.alvo ?? linhas.get(x.id))));
    for (const x of apagados) gravar(x.id, null);
    if (novos.length || mudados.length || apagados.length) mudar({ aviso: null });
  }

  /** O jogador: só nota e desenho, e só os dele. O resto da cena não é dele para mudar. */
  function editarDoJogador(cena, passo) {
    const antes = cenaCom(cena);
    const depois = passo(antes);
    if (depois === antes) return { ok: true };
    if (!igual(semElementos(antes), semElementos(depois))) return recusa(A.SEM_PERMISSAO);
    const d = diferenca(antes, depois);
    const minhas = efetivas();
    const daMesa = new Set((cena.notas ?? []).map((x) => x.id)); // o que veio pela vista é do Mestre, haja linha de id igual ou não
    if ([...d.mudados, ...d.apagados].some((x) => daMesa.has(x.id) || minhas.get(x.id)?.el?.autor !== conta)) return recusa(A.SEM_PERMISSAO);
    if (d.novos.some((x) => x.el.camada === CAMADA_DESENHO.MESTRE)) return recusa(A.SEM_PERMISSAO);
    aplicar(cena, d);
    return { ok: true };
  }

  /**
   * O Mestre: o que é dele segue na cena canônica (`gravarNaCena`), o que veio de uma linha volta para a linha, e o desenho
   * público novo vai aos DOIS: à cena, que é o que sobrevive à Sala fechada, e a uma linha, que é o único caminho até quem joga.
   */
  function editarDoMestre(cena, passo, gravarNaCena) {
    marcar(cena);
    const extra = daCena(cena);
    const soLinhas = { ...cena, notas: extra.notas, desenhos: extra.desenhos };
    const nasLinhas = diferenca(soLinhas, passo(soLinhas));
    const depois = passo(cena);
    let novos = [];
    const sobras = []; // linha alheia com o id do que mudou na cena: sai, sem conteúdo (o desenho de quem deixou de ser Mestre)
    if (depois !== cena) {
      const antes = porId(cena.desenhos);
      const emLinha = efetivas();
      novos = (depois.desenhos ?? []).filter((x) => !antes.has(x.id) && !emLinha.has(x.id) && x.camada !== CAMADA_DESENHO.MESTRE && x.publico !== PUBLICO.MESTRE);
      const r = gravarNaCena?.(passo) ?? recusa(A.CENA);
      if (!r.ok) return r;
      const naCena = diferenca(cena, depois);
      sobras.push(...[...naCena.mudados, ...naCena.apagados].filter((x) => emLinha.has(x.id) && alheia(x.id, emLinha.get(x.id))));
    }
    aplicar(cena, { novos: novos.map((el) => ({ id: el.id, tipo: "desenho", el })), mudados: nasLinhas.mudados, apagados: [...nasLinhas.apagados, ...sobras] });
    return { ok: true };
  }

  /**
   * O `editarCena` das ferramentas na Sala. `cena` é a SEM as linhas (a canônica do Mestre, a da vista do jogador) e
   * `gravarNaCena` é o `loja.editar` da cena canônica, só do Mestre. Volta `{ ok, erro? }` na hora.
   */
  function editar(cena, passo, gravarNaCena = null) {
    if (!cena) return recusa(A.CENA);
    if (papel === "espectador") return recusa(A.SEM_PERMISSAO);
    try {
      return mestre ? editarDoMestre(cena, passo, gravarNaCena) : editarDoJogador(cena, passo);
    } catch (e) {
      return recusa(codigoDe(e));
    }
  }

  /* ---------- os materiais ---------- */

  const falhou = (aviso) => { mudar({ avisoDoMaterial: aviso, enviando: false }); return { ok: false, aviso }; };

  async function enviarMaterial(id, dados, publico) {
    try {
      await comTentativas(() => acoes.executar("mostrarMaterial", { material: id, dados, publico }, { op: opDoMapa("material") }));
    } catch (e) {
      return falhou(avisoDaFalha(e));
    }
    escritas += 1;
    mudar({ avisoDoMaterial: null, enviando: false });
    sinalizar();
    await reler();
    return { ok: true, id };
  }

  /**
   * Mostra um material (só o Mestre). `publico` é "todos" ou a lista de contas, e lista vazia o esconde. A imagem sobe ANTES
   * da linha, senão quem abrisse a janela não acharia o arquivo. `id` de um material que existe o troca.
   */
  async function mostrar({ id = null, tipo, titulo = "", texto = "", arquivo = null, midia: atual = null, publico }) {
    if (!mestre) return falhou(A.SEM_PERMISSAO);
    if (titulo.length > LIMITES_DE_EDICAO.tituloDaNota || texto.length > LIMITES_DE_EDICAO.textoDaNota) return falhou(A.TEXTO_GRANDE);
    const para = publico === PUBLICO.TODOS ? PUBLICO.TODOS : contas(publico);
    const materialId = id ?? `m-${globalThis.crypto.randomUUID()}`;
    mudar({ enviando: true, avisoDoMaterial: null });
    let sha = tipo === TIPO_MATERIAL.IMAGEM ? atual : null;
    if (tipo === TIPO_MATERIAL.IMAGEM && arquivo) {
      if (!midia.ligada()) return falhou(A.IMAGENS_INDISPONIVEIS);
      try {
        const webp = await converter(arquivo);
        if (!webp.ok) return falhou(webp.aviso);
        sha = await sha256Hex(webp.bytes);
        const envio = await midia.enviar(caminhoDoMaterial(salaId, sha), webp.bytes);
        if (!envio.ok) return falhou(envio.aviso);
      } catch (e) {
        console.warn("[sala] imagem do material", e?.message ?? e);
        return falhou("Imagem Inválida");
      }
    }
    if (tipo === TIPO_MATERIAL.IMAGEM && !sha) return falhou(A.IMAGEM_AUSENTE);
    const m = normalizarMaterial({ id: materialId, tipo, midia: sha, texto: texto.trim(), publico: para });
    if (!m) return falhou(A.MATERIAL_INVALIDO);
    return enviarMaterial(materialId, { tipo: m.tipo, titulo: titulo.trim(), texto: m.texto, midia: m.midia, mostradoEm: Date.now() }, para);
  }

  /** Muda só o público de um material, ou o mostra de novo (`deNovo`), que reabre a janela de quem já o tinha. */
  function publicar(id, publico, { deNovo: outraVez = false } = {}) {
    const m = estado.materiais.find((x) => x.id === id);
    if (!m) return Promise.resolve(falhou(A.MATERIAL_INVALIDO));
    const dados = JSON.parse(m.assinatura);
    if (outraVez) dados.mostradoEm = Date.now();
    return enviarMaterial(id, dados, publico === PUBLICO.TODOS ? PUBLICO.TODOS : contas(publico));
  }

  /** O Blob da imagem de um material, ou null quando o banco não deixa ou o Worker não está ligado. */
  const imagem = async (sha) => {
    const caminho = caminhoDoMaterial(salaId, sha);
    return caminho ? midia.baixar(caminho) : null;
  };

  /* ---------- a vida ---------- */

  const jogadores = () => Object.values(membros() ?? {})
    .filter((m) => m?.conta && !m.removido_em && m.papel === "jogador" && m.conta !== conta)
    .map((m) => ({ id: m.conta, nome: m.nome || "Participante" }));
  const nomeDe = (id) => (id === conta ? "Você" : membros()?.[id]?.nome || "Participante");

  const ler = () => estado;
  const ouvir = (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); };
  const materiais = Object.freeze({
    ler, ouvir, reler, mostrar, publicar, imagem, temImagem: () => midia.ligada(),
    jogadores, limparAviso: () => mudar({ avisoDoMaterial: null }),
  });
  const notas = Object.freeze({ ler, ouvir, reler, jogadores, nomeDe, limparAviso: () => mudar({ aviso: null }) });
  /** O que a tela do mapa soma ao `contexto` da moldura, sempre o mesmo objeto. */
  const contexto = Object.freeze({ notas, materiais });

  saidas.push(relogio.aCada(() => pedirLeitura(), RELER_NOTAS_MS));
  if (typeof document !== "undefined") {
    const voltou = () => { if (document.visibilityState === "visible") pedirLeitura(); };
    document.addEventListener("visibilitychange", voltou);
    saidas.push(() => document.removeEventListener("visibilitychange", voltou));
  }
  const pronto = reler();

  return {
    pronto, papel, conta, ler, ouvir, reler, cenaCom, editar, mostrar, publicar, imagem, contexto,
    /** A janela do material foi aberta: ele não abre de novo sozinho. */
    vi: (id) => { if (estado.chegaram.includes(id)) mudar({ chegaram: estado.chegaram.filter((x) => x !== id) }); },
    conferirEpoca() {
      if (epocaLida === null || epocaVista() === epocaLida) return;
      limpar();
      epocaLida = epocaVista();
      reler();
    },
    /** Espera o que está saindo (o assert). */
    async esperar() {
      await Promise.all([...filas.values()]);
      if (lendo) await lendo;
    },
    desligar() {
      desligado = true;
      cancelarLeitura?.();
      cancelarSinal?.();
      for (const s of sairDosTopicos) s();
      for (const s of saidas) s();
      ouvintes.clear();
      linhas = new Map();
      montadas = new WeakMap();
    },
  };
}
