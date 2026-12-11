/**
 * CICLOS DE ADAPTAÇÃO DE ADDON
 *
 * O motor oferece o verbo genérico. O pacote escolhe se o usa. O estado mora
 * na sessão, porque giros, narrativas e a adaptação mecânica são fatos da luta.
 */

import { comConcessao, normalizaConcedido } from "./afty-concessao";
import { AFTY_HABILIDADES, getHabilidade, habilidadesDaEdicaoDaClasse } from "./afty-habilidades";
import { AFTY_ESPECIALIZACOES } from "./afty-especializacoes";
import { coletarEfeitos, coletarEfeitosDeEscolha } from "./afty-efeitos";
import { HABILIDADE_EFEITOS, ESCOLHA_EFEITOS } from "./afty-efeitos-conteudo";
import { calcularEfeitoAux, custoEfeitoMult } from "./afty-feiticos";
import { pressaoAcerto, rupturaRd } from "./afty-liberacoes";
import { ECLESIASTES, ehFichaEclesiastes, habilidadeValeNaFicha, vetaEspecializacaoEclesiastes } from "../eclesiastes/regras";
import { calcularAdaptacaoMecanicaEcl } from "../eclesiastes/feiticos/adaptacao";
import { criarFeiticoEcl, normalizarFeiticoEcl } from "../eclesiastes/feiticos/modelo";

const inteiro = (v, padrao = 0) => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? n : padrao;
};

const uid = () => `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const chaveDe = (pacoteId, cicloId) => `${pacoteId}:${cicloId}`;

/* ⚠ SÃO DOIS CANAIS, e não um. O Acerto se escreve de duas formas conforme o
   recorte da regra: `bonusAcerto` mira a jogada de ataque inteira e `acertoArma`
   mira UMA fonte de dano ("desarmado", "arma marcial", "com a arma escolhida").
   Para a roda de Adaptação os dois valem igual, porque a pergunta dela é "esta
   habilidade dá Acerto?", e não onde.

   ⚠ Isto quase virou bug calado em 2026-09-01: o Caminho da Mão Vazia, o Impacto
   Misto e o Gosto pela Luta trocaram de canal ao ganharem o recorte certo, e com
   a lista olhando só o `bonusAcerto` eles teriam sumido do pool do Mahoraga sem
   uma linha de aviso. Quem pegou foi o assert de t-adaptacao.mjs. */
const CANAIS_DE_ACERTO = ["bonusAcerto", "acertoArma"];
const efeitoAcertoPositivo = (efeito) => (
  CANAIS_DE_ACERTO.includes(efeito?.canal)
  && !String(efeito.expr ?? "").trim().startsWith("-")
);

/** Configurações declaradas pelos addons desta criatura. */
export function ciclosDaCriatura(creature) {
  const out = [];
  for (const pacote of Array.isArray(creature?.addons) ? creature.addons : []) {
    if (pacote?.ativo === false || !Array.isArray(pacote?.permite) || !pacote.permite.includes("adaptacao")) continue;
    for (const ciclo of Array.isArray(pacote?.adaptacoes) ? pacote.adaptacoes : []) {
      if (!ciclo?.id || !ciclo?.nome) continue;
      out.push({
        ...ciclo,
        pacoteId: pacote.id,
        chave: chaveDe(pacote.id, ciclo.id),
        intervalo: Math.max(1, inteiro(ciclo.intervalo, 5)),
      });
    }
  }
  return out;
}

export function normalizaAdaptacoes(bruta) {
  if (!bruta || typeof bruta !== "object" || Array.isArray(bruta)) return {};
  const out = {};
  for (const [chave, valor] of Object.entries(bruta)) {
    if (!valor || typeof valor !== "object") continue;
    out[chave] = {
      giros: Math.max(0, inteiro(valor.giros)),
      ndAdaptativo: valor.ndAdaptativo == null ? null : Math.max(0, inteiro(valor.ndAdaptativo)),
      inicioEm: Number.isFinite(valor.inicioEm) ? valor.inicioEm : null,
      dificuldadeDeAcerto: typeof valor.dificuldadeDeAcerto === "boolean" ? valor.dificuldadeDeAcerto : null,
      dificuldadeDeAcertoEm: Number.isFinite(valor.dificuldadeDeAcertoEm) ? valor.dificuldadeDeAcertoEm : null,
      primeiraRodada: valor.primeiraRodada == null ? null : Math.max(0, inteiro(valor.primeiraRodada)),
      ultimaRodadaAutomatica: valor.ultimaRodadaAutomatica == null
        ? null
        : Math.max(0, inteiro(valor.ultimaRodadaAutomatica)),
      pendentes: Math.max(0, inteiro(valor.pendentes)),
      narrativas: (Array.isArray(valor.narrativas) ? valor.narrativas : [])
        .filter((n) => n && typeof n === "object")
        .map((n) => ({ id: String(n.id || uid()), texto: String(n.texto ?? ""), giro: Math.max(0, inteiro(n.giro)),
          ...(n.feitico?.natureza === "passivo" ? { feitico: n.feitico } : {}),
        })),
      narrativasConsumidas: Math.max(0, inteiro(valor.narrativasConsumidas ?? valor.mecanica?.narrativas)),
      mecanica: valor.mecanica && typeof valor.mecanica === "object" ? { ...valor.mecanica } : null,
      ganhos: (Array.isArray(valor.ganhos) ? valor.ganhos : [])
        .filter((g) => g && typeof g === "object")
        .map((g) => ({ ...g, giro: Math.max(0, inteiro(g.giro)) })),
    };
  }
  return out;
}

/** Origens cujos efeitos uma roda instalada aplica sem esperar o gatilho normal. */
export function origensDiretasDasAdaptacoes(creature, bruta) {
  const configs = new Set(ciclosDaCriatura(creature).map((ciclo) => ciclo.chave));
  const out = new Set();
  for (const [chave, estado] of Object.entries(normalizaAdaptacoes(bruta))) {
    if (!configs.has(chave)) continue;
    for (const ganho of estado.ganhos) {
      if (ganho.esgotado || !ganho.habilidadeId) continue;
      out.add(ganho.habilidadeId);
      for (const opcao of Array.isArray(ganho.opcoes) ? ganho.opcoes : []) out.add(opcao);
    }
  }
  return [...out];
}

const vazio = () => ({
  giros: 0,
  ndAdaptativo: null,
  inicioEm: null,
  primeiraRodada: null,
  ultimaRodadaAutomatica: null,
  pendentes: 0,
  narrativas: [],
  narrativasConsumidas: 0,
  mecanica: null,
  ganhos: [],
});

function opcoesDeAcerto(habilidade, eclesiastes = false) {
  return (habilidade?.escolha?.opcoes ?? [])
    .filter((opcao) => (eclesiastes
      ? coletarEfeitosDeEscolha({ [habilidade.id]: [opcao.id] }, {}, getHabilidade)
      : ESCOLHA_EFEITOS[opcao.id] ?? []).some(efeitoAcertoPositivo))
    .map((opcao) => opcao.id);
}

const fichaEcl = { edicaoDeRegras: ECLESIASTES.id };
const habilidadeValeNaRodaEcl = (h) => habilidadeValeNaFicha(h, fichaEcl)
  && !vetaEspecializacaoEclesiastes(fichaEcl, h.especializacaoId)
  && habilidadesDaEdicaoDaClasse(h.especializacaoId, fichaEcl).some((p) => p.id === h.id);

const nivelBase = (h) => h.nivelMin ?? h.nivel;
const requisitosDeHabilidade = (h) => (h?.requisitos ?? []).filter((r) => r?.tipo === "habilidade" && r.id);

function compativelComARoda(habilidade, ciclo, resolver, visitadas = new Set()) {
  if (!habilidade || visitadas.has(habilidade.id) || ciclo?.vetaHabilidades?.includes(habilidade.id)) return false;
  const caminho = new Set(visitadas).add(habilidade.id);
  return requisitosDeHabilidade(habilidade).every((r) => compativelComARoda(resolver(r.id), ciclo, resolver, caminho));
}

export function adaptacoesGuardadasDaFicha(ficha) {
  if (!ehFichaEclesiastes(ficha)) return [];
  const ciclos = new Map(ciclosDaCriatura(ficha).filter((c) => c.generalDivino === true).map((c) => [c.chave, c]));
  const guardadas = new Set();
  const feiticos = Array.isArray(ficha.feiticosEcl) ? ficha.feiticosEcl : [];
  return feiticos.filter((f) => {
    const a = f?.adaptacaoDaRoda;
    if (!a?.id || !ciclos.has(a.chave)) return false;
    if (a.habilidadeId && ciclos.get(a.chave).vetaHabilidades?.length
      && !compativelComARoda(getHabilidade(a.habilidadeId), ciclos.get(a.chave), getHabilidade)) return false;
    const chave = `${a.chave}:${a.habilidadeId || a.id}`;
    if (guardadas.has(chave)) return false;
    guardadas.add(chave);
    return true;
  }).map((f) => {
    const h = getHabilidade(f.adaptacaoDaRoda.habilidadeId);
    return normalizarFeiticoEcl(habilidadeValeNaRodaEcl(h) ? { ...f, adaptacaoDaRoda: {
      ...f.adaptacaoDaRoda, nivel: h.nivelMin ?? h.nivel,
    } } : f);
  });
}

function feiticoDaNarrativa(chave, n) {
  const [primeira, ...linhas] = n.texto.trim().split(/\r?\n/);
  const nome = n.feitico?.nome || (linhas.length ? primeira : `Adaptação Narrativa (Giro ${n.giro})`);
  return normalizarFeiticoEcl({
    ...n.feitico, id: `${chave}:narrativa:${n.id}`, natureza: "passivo", nome,
    descricao: linhas.length ? linhas.join("\n").trim() : (primeira || n.feitico?.descricao),
    adaptacaoDaRoda: { chave, id: n.id },
  });
}

export function narrativasTemporariasDaFicha(creature, bruta, guardadas) {
  if (!ehFichaEclesiastes(creature)) return [];
  const estados = normalizaAdaptacoes(bruta);
  return ciclosDaCriatura(creature).filter((c) => c.generalDivino).flatMap(({ chave }) => {
    const guardadasDoCiclo = new Set(guardadas.filter((f) => f.adaptacaoDaRoda.chave === chave).map((f) => f.adaptacaoDaRoda.id));
    return (estados[chave]?.narrativas ?? []).filter((n) => (n.texto.trim() || n.feitico) && !guardadasDoCiclo.has(n.id))
      .map((n) => feiticoDaNarrativa(chave, n));
  });
}

export function adaptacoesParaGuardar(ciclo) {
  const narrativas = ciclo.estado.narrativas.filter((n) => n.texto.trim() || n.feitico).map((n) => {
    const feitico = feiticoDaNarrativa(ciclo.chave, n);
    return { id: n.id, nome: feitico.nome, descricao: feitico.descricao, feitico };
  });
  const memorias = Array.isArray(ciclo.memorias) ? ciclo.memorias : [];
  const mecanica = ciclo.estado.mecanica;
  const candidatas = [...memorias, ...ciclo.estado.ganhos, ...narrativas, ...(mecanica ? [{
    id: idDaMecanica(mecanica), nome: `Adaptação Mecânica (${mecanica.requisitoNome})`,
    descricao: "Concede Acerto e pode conceder Negação de RD de acordo com a dificuldade. Os efeitos acompanham o ND e o BT da ficha.",
    narrativas: mecanica.narrativas,
  }] : [])];
  const resolvidas = candidatas.filter((a) => a?.id && a.nome && !a.esgotado).map((a) => {
    if (!a.habilidadeId) return a;
    const h = getHabilidade(a.habilidadeId);
    if (!habilidadeValeNaRodaEcl(h) || (ciclo.vetaHabilidades?.length && !compativelComARoda(h, ciclo, getHabilidade))) return null;
    return { ...a, descricao: h.descricao, nivel: h.nivelMin ?? h.nivel };
  }).filter(Boolean);
  // O giro efetivo substitui a sugestão histórica da mesma habilidade.
  return [...new Map(resolvidas.map((a) => [a.habilidadeId || a.id, a])).values()];
}

export function vagasParaGuardarAdaptacao(orcamento) {
  if (!orcamento?.proprioFeiticoAtivo || orcamento.excedeuFeitico) return 0;
  return Math.max(0, orcamento.proprioFeitico - orcamento.proprioFeiticoUsado
    + orcamento.exclusivasFeitico - orcamento.exclusivasUsadas);
}

export function guardarAdaptacao(feiticos, derived, chave, id) {
  const ciclo = derived?.eclesiastes && derived.adaptacoes?.find((c) => c.chave === chave && c.generalDivino === true);
  if (!ciclo || !vagasParaGuardarAdaptacao(derived.orcamentoHabilidades)) return feiticos;
  const candidata = adaptacoesParaGuardar(ciclo).find((a) => a.id === id);
  if (!candidata || feiticos.some(({ adaptacaoDaRoda: a }) => a?.chave === chave
    && (a.id === id || (candidata.habilidadeId && a.habilidadeId === candidata.habilidadeId)))) return feiticos;
  if (candidata.feitico) return [...feiticos, candidata.feitico];
  return [...feiticos, criarFeiticoEcl({
    natureza: "passivo", nome: candidata.nome, descricao: candidata.descricao,
    adaptacaoDaRoda: { chave, id, habilidadeId: candidata.habilidadeId, nivel: candidata.nivel,
      escolhas: candidata.opcoes, narrativas: candidata.narrativas },
  })];
}

const catalogoDaEdicao = (creature) => AFTY_ESPECIALIZACOES
  .filter((e) => !vetaEspecializacaoEclesiastes(creature, e.id))
  .flatMap((e) => habilidadesDaEdicaoDaClasse(e.id, creature));

export function habilidadesDeAcerto(eclesiastes = false, catalogo = eclesiastes ? catalogoDaEdicao(fichaEcl)
  : AFTY_HABILIDADES.filter((h) => habilidadeValeNaFicha(h))) {
  const nivel = (h) => eclesiastes ? nivelBase(h) : h.nivel;
  return catalogo
    .map((habilidade, indice) => {
      const opcoes = opcoesDeAcerto(habilidade, eclesiastes);
      const diretos = (eclesiastes ? coletarEfeitos([habilidade.id], HABILIDADE_EFEITOS, getHabilidade)
        : HABILIDADE_EFEITOS[habilidade.id] ?? habilidade.efeitos ?? [])
        .filter(efeitoAcertoPositivo);
      const efeitosDeOpcao = eclesiastes ? coletarEfeitosDeEscolha({ [habilidade.id]: opcoes }, {}, getHabilidade) : [];
      // Um requisito permanente (atributo, arma ou nível) ainda pode limitar um Passivo.
      const passiva = !habilidade.postura && [...diretos, ...efeitosDeOpcao]
        .some((e) => efeitoAcertoPositivo(e) && e.duracao !== "temporaria" && !e.gatilho);
      return { habilidade, indice, opcoes, direta: diretos.length > 0, passiva };
    })
    .filter((item) => item.direta || item.opcoes.length)
    .sort((a, b) => (nivel(a.habilidade) - nivel(b.habilidade)) || (a.indice - b.indice));
}

/** Captura o catálogo no escopo da ficha, antes que a ação da UI troque de contexto. */
export function prepararPoderesDaRoda(creature) {
  if (!ehFichaEclesiastes(creature) || !ciclosDaCriatura(creature).length) return null;
  const catalogo = catalogoDaEdicao(creature);
  return { acerto: habilidadesDeAcerto(true, catalogo), porId: Object.fromEntries(catalogo.map((h) => [h.id, h])) };
}

function primeiroPreRequisitoPendente(id, possuidas, resolver, visitadas = new Set()) {
  if (visitadas.has(id)) return false;
  visitadas.add(id);
  const habilidade = resolver(id);
  for (const requisito of habilidade?.requisitos ?? []) {
    if (requisito?.tipo !== "habilidade" || !requisito.id || possuidas.has(requisito.id)) continue;
    const pendente = resolver(requisito.id);
    if (!pendente) return false;
    const anterior = primeiroPreRequisitoPendente(requisito.id, possuidas, resolver, visitadas);
    return anterior ?? pendente;
  }
  return null;
}

function proximaHabilidade(derived, sessao, config, ndAdaptativo) {
  const concedidas = (Array.isArray(sessao?.concedido) ? sessao.concedido : [])
    .filter((c) => c?.familia === "habilidades")
    .map((c) => c.id);
  const eclesiastes = !!derived?.eclesiastes;
  const possuidas = new Set([...(eclesiastes ? derived?.habilidades?.efetivas ?? [] : derived?.habilidades?.escolhidas ?? []), ...concedidas]);
  const catalogo = eclesiastes ? derived.poderesDaRoda : null;
  const buscar = catalogo ? (id) => catalogo.porId[id] : (id) => {
    const h = getHabilidade(id);
    return (eclesiastes ? habilidadeValeNaRodaEcl(h) : habilidadeValeNaFicha(h)) ? h : null;
  };
  const vetadas = new Set(derived?.habilidades?.vetadas ?? []);
  const resolver = (id) => {
    const h = buscar(id);
    if (!h || (ndAdaptativo != null && (nivelBase(h) > ndAdaptativo || vetadas.has(id)))) return null;
    return !eclesiastes || !config.vetaHabilidades?.length || compativelComARoda(h, config, buscar) ? h : null;
  };
  const candidatos = catalogo?.acerto ?? habilidadesDeAcerto(eclesiastes);
  const porPrioridade = ndAdaptativo == null ? candidatos : [...candidatos.filter((a) => a.passiva), ...candidatos.filter((a) => !a.passiva)];
  let requisitoParaPassiva = null;
  for (const alvo of porPrioridade) {
    if (!alvo.passiva && requisitoParaPassiva) return requisitoParaPassiva;
    if (!resolver(alvo.habilidade.id)) continue;
    if (possuidas.has(alvo.habilidade.id)) continue;
    const requisito = primeiroPreRequisitoPendente(alvo.habilidade.id, possuidas, resolver);
    if (requisito === false) continue;
    const habilidade = requisito ?? alvo.habilidade;
    const ganho = {
      habilidade,
      alvoId: alvo.habilidade.id,
      requisito: !!requisito,
      opcoes: requisito ? opcoesDeAcerto(requisito, eclesiastes) : alvo.opcoes,
    };
    if (ndAdaptativo != null && alvo.passiva && requisito) {
      requisitoParaPassiva ??= ganho;
      continue;
    }
    return ganho;
  }
  return requisitoParaPassiva;
}

export function rodaSemAcertar(sessao, estado) {
  const ultimo = (sessao?.log ?? []).find((r) => r.rotulo === "Ataque Confirmado" && typeof r.ataque?.acertou === "boolean"
    && (estado.inicioEm == null ? r.rodada >= (estado.primeiraRodada ?? 0) : r.ts >= estado.inicioEm));
  if (ultimo && (estado.dificuldadeDeAcertoEm == null || ultimo.ts > estado.dificuldadeDeAcertoEm)) return !ultimo.ataque.acertou;
  return estado.dificuldadeDeAcerto === true;
}

export function marcarDificuldadeDeAcerto(sessao, chave, valor) {
  const adaptacoes = normalizaAdaptacoes(sessao?.adaptacoes);
  const atual = adaptacoes[chave] ?? vazio();
  return { ...sessao, adaptacoes: { ...adaptacoes, [chave]: {
    ...atual, dificuldadeDeAcerto: valor === true, dificuldadeDeAcertoEm: Date.now(),
  } } };
}

export function nivelDaRodaNaSessao(creature, bruta) {
  if (!bruta || !ehFichaEclesiastes(creature)) return 0;
  const estados = normalizaAdaptacoes(bruta);
  return Math.max(0, ...ciclosDaCriatura(creature).filter((c) => c.ndAdaptativo)
    .map(({ chave }) => estados[chave]?.giros ? estados[chave].ndAdaptativo ?? 0 : 0));
}

function girarUm(sessao, derived, config, { automatico = false, rodada = null } = {}) {
  const adaptacoes = normalizaAdaptacoes(sessao?.adaptacoes);
  const atual = adaptacoes[config.chave] ?? vazio();
  const giro = atual.giros + 1;
  const rodadaAtual = Math.max(0, inteiro(rodada ?? sessao?.rodada));
  let concedido = sessao?.concedido ?? [];
  let ganhos = atual.ganhos;
  let pendentes = atual.pendentes;
  let ndAdaptativo = derived?.eclesiastes && config.ndAdaptativo === true
    ? Math.min(derived.ndMaximo ?? Infinity, Math.max(derived.ndBase ?? derived.nd, atual.ndAdaptativo ?? 0)) : null;
  const inicioEm = atual.inicioEm ?? (atual.giros === 0 ? Date.now() : null);

  if (giro % config.intervalo === 0) {
    pendentes += 1;
  } else {
    const ganho = proximaHabilidade(derived, sessao, config, ndAdaptativo);
    if (ganho) {
      concedido = comConcessao(concedido, "habilidades", ganho.habilidade.id, null, ganho.opcoes);
      const concessaoUid = concedido.at(-1)?.uid ?? null;
      ganhos = [...ganhos, {
        id: uid(),
        giro,
        concessaoUid,
        habilidadeId: ganho.habilidade.id,
        nivel: ganho.habilidade.nivelMin ?? ganho.habilidade.nivel,
        nome: ganho.habilidade.nome,
        alvoId: ganho.alvoId,
        requisito: ganho.requisito,
        opcoes: ganho.opcoes,
      }];
    } else if (ndAdaptativo != null && ndAdaptativo < (derived.ndMaximo ?? Infinity)
      && rodaSemAcertar(sessao, { ...atual, inicioEm })) {
      ndAdaptativo += 1;
      ganhos = [...ganhos, { id: uid(), giro, ndAdaptativo }];
    } else {
      ganhos = [...ganhos, { id: uid(), giro, esgotado: true }];
    }
  }

  const primeira = atual.primeiraRodada ?? rodadaAtual;
  const proximo = {
    ...atual,
    giros: giro,
    ndAdaptativo,
    inicioEm,
    primeiraRodada: primeira,
    ultimaRodadaAutomatica: automatico ? rodadaAtual : (atual.ultimaRodadaAutomatica ?? rodadaAtual),
    pendentes,
    ganhos,
  };
  return { ...sessao, concedido, adaptacoes: { ...adaptacoes, [config.chave]: proximo } };
}

/** Giro acionado pelo botão. O primeiro liga o avanço automático por rodada. */
export function girarAdaptacao(sessao, derived, chave) {
  if (derived?.mahoraga?.chave === chave && (sessao.estagiosMahoraga?.aguardaTurno || sessao.estagiosMahoraga?.destruido)) return sessao;
  const config = (derived?.adaptacoes ?? []).find((c) => c.chave === chave);
  return config ? girarUm(sessao, derived, config) : sessao;
}

const instanteDoGanho = (ganho) => {
  const id = String(ganho?.id ?? "");
  if (!/^a[0-9a-z]{14}$/.test(id)) return null;
  const instante = Number.parseInt(id.slice(1, -5), 36);
  return Number.isFinite(instante) ? instante : null;
};

const mesmasEscolhas = (concessao, ganho) => {
  const a = [...new Set(concessao?.escolhas ?? [])].sort();
  const b = [...new Set(ganho?.opcoes ?? [])].sort();
  return a.length === b.length && a.every((id, indice) => id === b[indice]);
};

function concessoesDosGanhos(ganhos, concedido) {
  const remover = new Set();
  for (const ganho of ganhos) {
    if (ganho.esgotado || !ganho.habilidadeId) continue;
    if (ganho.concessaoUid) {
      remover.add(ganho.concessaoUid);
      continue;
    }

    const candidatos = concedido.filter((c) => (
      !remover.has(c.uid)
      && c.familia === "habilidades"
      && c.id === ganho.habilidadeId
      && mesmasEscolhas(c, ganho)
    ));
    const instante = instanteDoGanho(ganho);
    const correspondente = instante == null
      ? candidatos[0]
      : candidatos.sort((a, b) => Math.abs(a.em - instante) - Math.abs(b.em - instante))[0];
    if (correspondente) remover.add(correspondente.uid);
  }
  return remover;
}

export function concessoesDaRodaEcl(creature, bruta, concedido, guardadas) {
  if (!ehFichaEclesiastes(creature)) return { lista: concedido, niveis: {} };
  const estados = normalizaAdaptacoes(bruta);
  const ativas = new Map(ciclosDaCriatura(creature).map((c) => [c.chave, c]));
  const idsDaRoda = new Set();
  const porPoder = new Map();
  for (const [chave, estado] of Object.entries(estados)) {
    const uids = concessoesDosGanhos(estado.ganhos, concedido);
    for (const c of concedido) {
      if (c.familia !== "habilidades" || !uids.has(c.uid)) continue;
      idsDaRoda.add(c.uid);
      const ciclo = ativas.get(chave);
      if (ciclo && (!ciclo.vetaHabilidades?.length || compativelComARoda(getHabilidade(c.id), ciclo, getHabilidade))) {
        porPoder.set(c.id, c);
      }
    }
  }
  // O poder armazenado é a mesma aquisição para o motor. Suas escolhas
  // prevalecem sobre a cópia de combate enquanto ambas existirem.
  for (const { adaptacaoDaRoda: a } of guardadas) {
    if (!a.habilidadeId) continue;
    porPoder.set(a.habilidadeId, {
      uid: `guardada:${a.chave}:${a.id}`, familia: "habilidades", id: a.habilidadeId, escolhas: a.escolhas, em: 0,
    });
  }
  const niveis = {};
  const lista = concedido.filter((c) => !idsDaRoda.has(c.uid));
  for (const c of porPoder.values()) {
    const h = getHabilidade(c.id);
    if (!habilidadeValeNaRodaEcl(h)) continue;
    niveis[h.id] = h.nivelMin ?? h.nivel;
    lista.push(c);
  }
  return { lista, niveis };
}

/** Encerra um ciclo e desfaz somente as concessões produzidas pelos giros dele. */
export function resetarAdaptacao(sessao, chave) {
  const adaptacoes = normalizaAdaptacoes(sessao?.adaptacoes);
  const atual = adaptacoes[chave];
  if (!atual) return sessao;

  const concedido = normalizaConcedido(sessao?.concedido);
  const remover = concessoesDosGanhos(atual.ganhos, concedido);

  const proximasAdaptacoes = { ...adaptacoes };
  delete proximasAdaptacoes[chave];
  return {
    ...sessao,
    concedido: concedido.filter((c) => !remover.has(c.uid)),
    adaptacoes: proximasAdaptacoes,
  };
}

/** Um giro automático para cada ciclo iniciado quando a rodada avança. */
export function avancarAdaptacoesNaRodada(sessao, derived, rodada) {
  let proxima = sessao;
  for (const config of derived?.adaptacoes ?? []) {
    if (derived.mahoraga?.chave === config.chave && proxima.estagiosMahoraga?.destruido) continue;
    const estado = normalizaAdaptacoes(proxima.adaptacoes)[config.chave];
    if (!estado || estado.primeiraRodada == null) continue;
    if ((estado.ultimaRodadaAutomatica ?? estado.primeiraRodada) >= rodada) continue;
    proxima = girarUm(proxima, derived, config, { automatico: true, rodada });
  }
  return proxima;
}

const REQUISITOS = [
  { minimo: 4, id: "impossivel", nome: "Impossível", pe: 10 },
  { minimo: 3, id: "dificil", nome: "Difícil", pe: 6 },
  { minimo: 2, id: "medio", nome: "Médio", pe: 4 },
  { minimo: 1, id: "facil", nome: "Fácil", pe: 2 },
  { minimo: 0, id: null, nome: "Sem requisito", pe: 0 },
];

function requisitoDe(narrativas) {
  return REQUISITOS.find((r) => narrativas >= r.minimo);
}

function nivelNegacao(pe) {
  let nivel = null;
  for (let n = 0; n <= 5; n += 1) if (custoEfeitoMult(n) <= pe) nivel = n;
  return nivel;
}

function calcularMecanica(derived, narrativas) {
  const nivel = Math.max(1, inteiro(derived?.feiticos?.nivelMax, 1));
  const requisito = requisitoDe(narrativas);
  const impossivel = narrativas >= 4;
  const acao = impossivel ? "completa" : "bonus";
  const ataque = calcularEfeitoAux({ efeito: "ataque", nivel, duracao: "sustentada", acao }, { nd: derived?.nd });
  let bonusAcerto = Number(ataque.valor) || 0;
  if (narrativas === 0) bonusAcerto = Math.floor(bonusAcerto / 2);

  const nivelRd = narrativas >= 2 ? nivelNegacao(requisito.pe) : null;
  const negacao = nivelRd == null
    ? 0
    : Math.abs(Number(calcularEfeitoAux(
      { efeito: "negacaoRd", nivel: nivelRd, duracao: "sustentada", acao },
      { nd: derived?.nd },
    ).valor) || 0);
  const liberacao = { melhorias: ["pressao_amaldicoada", "ruptura_absoluta"] };

  return {
    em: Date.now(),
    narrativas,
    requisito: requisito.id,
    requisitoNome: requisito.nome,
    peExtra: requisito.pe,
    nivelFeitico: nivel,
    modo: narrativas === 0 ? "passiva" : "ativa",
    acao: impossivel ? "completa" : narrativas === 0 ? "passiva" : "bonus",
    bonusAcerto: bonusAcerto + (impossivel ? pressaoAcerto(liberacao, nivel) : 0),
    ignoraRD: negacao + (impossivel ? rupturaRd(liberacao, nivel) : 0),
    melhorias: impossivel ? ["Ação Completa", "Pressão Amaldiçoada", "Ruptura Absoluta"] : [],
  };
}

export function escolherAdaptacaoNarrativa(sessao, chave, texto, feitico = null) {
  const adaptacoes = normalizaAdaptacoes(sessao?.adaptacoes);
  const atual = adaptacoes[chave];
  if (!atual || atual.pendentes < 1) return sessao;
  const narrativa = { id: uid(), giro: atual.giros, texto: String(texto ?? "").trim(),
    ...(feitico?.natureza === "passivo" ? { feitico: normalizarFeiticoEcl(feitico) } : {}),
  };
  return {
    ...sessao,
    adaptacoes: {
      ...adaptacoes,
      [chave]: { ...atual, pendentes: atual.pendentes - 1, narrativas: [...atual.narrativas, narrativa] },
    },
  };
}

export function escolherAdaptacaoMecanica(sessao, derived, chave) {
  const adaptacoes = normalizaAdaptacoes(sessao?.adaptacoes);
  const atual = adaptacoes[chave];
  if (!atual || atual.pendentes < 1) return sessao;
  const mecanica = derived?.eclesiastes
    ? calcularAdaptacaoMecanicaEcl({ nd: derived.nd, bt: derived.maestria }, Math.max(0, atual.narrativas.length - atual.narrativasConsumidas),
      Math.max(Date.now(), (atual.mecanica?.em ?? 0) + 1))
    : calcularMecanica(derived, atual.narrativas.length);
  return {
    ...sessao,
    adaptacoes: {
      ...adaptacoes,
      [chave]: {
        ...atual,
        pendentes: atual.pendentes - 1,
        ...(derived?.eclesiastes ? { narrativasConsumidas: atual.narrativas.length } : {}),
        mecanica,
      },
    },
  };
}

/** Efeitos calculados e gravados quando a adaptação mecânica foi escolhida. */
function mecanicaDaFicha(creature, mecanica, contexto) {
  if (!mecanica || !ehFichaEclesiastes(creature)) return mecanica;
  return calcularAdaptacaoMecanicaEcl(contexto, mecanica.narrativas, mecanica.em);
}

const idDaMecanica = (m) => `mecanica:${m.em}`;

export function mecanicasDasAdaptacoes(creature, bruta, contexto, guardadas) {
  const configs = new Set(ciclosDaCriatura(creature).map((c) => c.chave));
  const estados = normalizaAdaptacoes(bruta);
  const memorias = guardadas.filter((f) => f.adaptacaoDaRoda.narrativas != null);
  const mecanicas = memorias.map((f) => ({
    origem: f.id, nome: f.nome, guardada: true, valor: calcularAdaptacaoMecanicaEcl(contexto, f.adaptacaoDaRoda.narrativas, 0),
  }));
  for (const [chave, estado] of Object.entries(estados)) {
    if (!configs.has(chave) || !estado.mecanica) continue;
    const id = idDaMecanica(estado.mecanica);
    if (memorias.some((f) => f.adaptacaoDaRoda.chave === chave && f.adaptacaoDaRoda.id === id)) continue;
    mecanicas.push({ origem: chave, nome: "Adaptação Mecânica", valor: mecanicaDaFicha(creature, estado.mecanica, contexto) });
  }
  return mecanicas;
}

export function efeitosDasAdaptacoes(mecanicas) {
  const out = [];
  for (const { origem, nome, valor: m } of mecanicas) {
    const exclusivo = m.modo === "passiva" ? "feiticoAuxiliarPassivo" : "feiticoAuxiliarAtivo";
    if (m.bonusAcerto > 0) out.push({
      canal: "bonusAcerto", expr: String(m.bonusAcerto), origem, nome, exclusivo,
    });
    if (m.ignoraRD > 0) out.push({
      canal: "ignoraRD", expr: String(m.ignoraRD), origem, nome, exclusivo,
    });
  }
  return out;
}

/** Dados prontos para as duas telas de jogo. */
export function resumoAdaptacoes(creature, bruta, contexto) {
  const estados = normalizaAdaptacoes(bruta);
  return ciclosDaCriatura(creature).map((config) => ({
    ...config,
    estado: {
      ...(estados[config.chave] ?? vazio()),
      ...(config.ndAdaptativo && ehFichaEclesiastes(creature) ? {
        ndAdaptativo: Math.min(contexto.ndMaximo ?? Infinity,
          Math.max(estados[config.chave]?.ndAdaptativo ?? 0, contexto.ndBase ?? contexto.nd)),
      } : {}),
      mecanica: mecanicaDaFicha(creature, estados[config.chave]?.mecanica ?? null, contexto),
    },
  }));
}
