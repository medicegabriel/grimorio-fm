/* Os motores entram PRIMEIRO, pela mesma porta do modelo (ver o topo de ../modelo.js). */
import { espacoDoCombatente } from "../motores/index";
import {
  TIPO, VISAO, VISAO_ORDEM, VISAO_ROTULO, combatenteDe, estadoDoCombatente, fichaDoCombatente, semIniciativa,
} from "../modelo";
import { ENCONTRO_STATUS, ordenarPorIniciativa } from "../afty-encontro";
import { passoDoVtt, ACOES_DO_VTT, AVISOS_DO_VTT } from "../redutor";
import { tokensDoEncontro, TAMANHOS } from "./contrato-chave";
import { pisoDaCena } from "./telas/mapas";

/**
 * ============================================================
 * OS TOKENS LIGADOS AOS COMBATENTES (tarefa T-13, 2026-12-09)
 * ============================================================
 * Plano PLANO-VTT-GRIMORIO-v1.2, seções 1.8, 2.4, 4.4 (C-01 e C-08) e 4.6, e DR-10.
 *
 * O token é só posição (C-01). Nome, lado, Vida, Abatido e retrato vêm do COMBATENTE DE AGORA a cada chamada, e
 * nada do combatente vai para a chave. É isso que deixa a lista e o mapa sempre no mesmo estado: renomear, Abatido,
 * Levantar Todos e o dano aparecem no token sem gravar nada no VTT, e Remover tira o token (o órfão some na leitura e
 * sai na próxima gravação, pelo gancho de T-04).
 *
 * A BANDEJA: o combatente sem token, e o que tem token numa cena que não existe mais (Apagar Cena com Forçar, T-10),
 * na ordem da lista. Por isso a tela usa `separarTokens` e não o `vtt.bandeja` do gancho, que não conhece as cenas.
 *
 * ⚠ VISTA DO MESTRE. `tokensDoMapa` monta o mapa de quem conduz: o token Escondido vai com a marca e toda barra de
 * Vida aparece. O corte do jogador e do espectador é da projeção (T-54) e, na Sala, do banco (T-32). Nunca só daqui.
 *
 * AS AÇÕES vão por `acoes.vtt(passoDoVtt(acao))` (`operarNoMapa`), e as que tocam o Encontro e o mapa juntas
 * (Remover, o reforço que pede iniciativa) moram aqui, em `removerComToken` e `colocarDaBandeja`.
 * ============================================================
 */

export { ACOES_DO_VTT, AVISOS_DO_VTT, VISAO_ORDEM, VISAO_ROTULO, TAMANHOS };

/**
 * A PEGADA em quadrados por lado, na grade quadrada (DR-10, decisão do autor de 2026-12-08: Médio em 1 quadrado,
 * Grande em 4 e Enorme em 9). Minúsculo e Pequeno ocupam 1,5 m (Livro p.297), um quadrado. Colossal em 6 por 6,
 * pelos 9 m do livro (decisão do autor de 2026-12-09), igual ao que os metros do motor já davam.
 */
export const PEGADA_EM_QUADRADOS = Object.freeze({ minusculo: 1, pequeno: 1, medio: 1, grande: 2, enorme: 3, colossal: 6 });

export const tamanhoTemPegada = (tamanho) => Object.hasOwn(PEGADA_EM_QUADRADOS, tamanho);

/**
 * O lado do token em quadrados. O Tamanho Manual vence o do motor. Sem pegada, os metros que o motor diz (C-08)
 * divididos pelos metros da célula. Sem nada, um quadrado, só para desenhar: o nulo não vira Médio na regra.
 */
export function ladoEmQuadrados({ tamanhoManual = null, espaco = null, metrosPorCelula = 1.5 } = {}) {
  const tamanho = tamanhoManual ?? espaco?.tamanho ?? null;
  if (tamanhoTemPegada(tamanho)) return PEGADA_EM_QUADRADOS[tamanho];
  const metros = espaco?.metrosOcupados;
  const mpc = metrosPorCelula > 0 ? metrosPorCelula : 1.5;
  if (!tamanhoManual && typeof metros === "number" && metros > 0) return Math.max(1, Math.round(metros / mpc));
  return 1;
}

/** O espaço (C-08) de cada combatente, pelo motor dele. `derivados` é o do gancho (`derivado.derivados`). */
export function espacosDoEncontro({ encontro, sessoes = {}, fichas = {}, derivados = {} } = {}) {
  const out = {};
  for (const c of encontro?.combatentes ?? []) {
    try {
      out[c.id] = espacoDoCombatente(c, {
        ficha: fichaDoCombatente(c, fichas), estado: estadoDoCombatente(c, sessoes), derivado: derivados[c.id] ?? null,
      });
    } catch {
      out[c.id] = null;
    }
  }
  return out;
}

/**
 * Os tokens que valem e a bandeja. `chave` é a do VTT (ou o `vtt` do gancho, que traz `tokens`). `cenaExiste(id)`
 * diz se a cena ainda está na biblioteca: sem ela, toda cena vale. Volta `{ noMapa: { [id]: token }, bandeja: [id] }`.
 */
export function separarTokens({ encontro, chave, cenaExiste = null } = {}) {
  const ids = (encontro?.combatentes ?? []).map((c) => c.id);
  const { tokens, bandeja } = tokensDoEncontro(chave, ids);
  const noMapa = {};
  const semCena = new Set();
  for (const [id, t] of Object.entries(tokens)) {
    if (typeof cenaExiste === "function" && !cenaExiste(t.cenaId)) semCena.add(id);
    else noMapa[id] = t;
  }
  const naBandeja = new Set([...bandeja, ...semCena]);
  return { noMapa, bandeja: ids.filter((id) => naBandeja.has(id)) };
}

/** Piso não informado usa o primeiro. Um piso explícito apagado fica fora do mapa. */
export function estaNoPiso(token, cena, pisoId = null) {
  if (!token || !cena || token.cenaId !== cena.id) return false;
  if (token.piso != null && !cena.pisos?.some((p) => p.id === token.piso)) return false;
  return (pisoDaCena(cena, token.piso)?.id ?? null) === (pisoDaCena(cena, pisoId)?.id ?? null);
}

/**
 * Onde está cada um nesta cena (Outro Piso, decisão A7): `de` leva o piso `{ id, nome }` por combatente, e `contagem` quantos há em
 * cada piso. Quem não tem token, ou está noutra cena ou num piso apagado, fica fora dos dois. Só para o Mestre.
 */
export function pisosDosCombatentes({ encontro, chave, cena } = {}) {
  const { noMapa } = separarTokens({ encontro, chave });
  const contagem = Object.fromEntries((cena?.pisos ?? []).map((p) => [p.id, 0]));
  const de = {};
  for (const [id, t] of Object.entries(noMapa)) {
    const piso = estaNoPiso(t, cena, t.piso) ? pisoDaCena(cena, t.piso) : null;
    if (!piso) continue;
    de[id] = { id: piso.id, nome: piso.nome };
    contagem[piso.id] += 1;
  }
  return { contagem, de };
}

const vidaDe = (resumo) => (resumo && resumo.pvMax > 0 ? Math.max(0, Math.min(1, resumo.pv / resumo.pvMax)) : null);

/**
 * Os tokens de uma cena e de um piso, na forma de `desenharTokens` (C-21, cabeçalho de telas/desenho-comum.js), na
 * ordem da iniciativa (o Tab do teclado segue a ordem). Tudo do combatente vem do Encontro de agora.
 *
 * `resumos` é o do gancho (`derivado.resumos`), `espacos` o de `espacosDoEncontro`, `cores` a cor por lado em
 * `#rrggbb` (`{ jogador, aliado, inimigo }`, que a tela lê do tema) e `retratos` a imagem já carregada por id.
 */
export function tokensDoMapa({
  encontro, chave, cena, pisoId = null, resumos = {}, espacos = {}, cores = {}, retratos = {}, cenaExiste = null,
} = {}) {
  if (!encontro || !cena) return [];
  const { noMapa } = separarTokens({ encontro, chave, cenaExiste });
  const metrosPorCelula = cena.grade?.metrosPorCelula;
  const out = [];
  for (const c of ordenarPorIniciativa(encontro.combatentes)) {
    const t = noMapa[c.id];
    if (!t || !estaNoPiso(t, cena, pisoId)) continue;
    out.push({
      id: c.id,
      x: t.x,
      y: t.y,
      lado: ladoEmQuadrados({ tamanhoManual: t.tamanhoManual, espaco: espacos[c.id], metrosPorCelula }),
      nome: c.nome,
      cor: cores[c.flags?.lado] ?? null,
      vida: vidaDe(resumos[c.id]),
      retrato: retratos[c.id] ?? null,
      personagem: c.tipo === TIPO.PERSONAGEM,
      abatido: !!c.flags?.abatido,
      escondido: t.escondido === true,
      // A Visão Oculta não é Esconder no Mapa: o menu lê `escondido`. Só o Mestre recebe este campo.
      oculto: c.tipo !== TIPO.PERSONAGEM && c.visao === VISAO.OCULTA,
      elevacao: t.elevacao ?? 0,
      versao: t.versao ?? 0,
      ladoDaMesa: c.flags?.lado ?? null,
      // T-41: o marcador não é criatura, e fica fora da cobertura e do flanco.
      marcador: c.tipo === TIPO.MARCADOR,
    });
  }
  return out;
}

/* ---------- as ações, pelo encaixe do gancho ---------- */

/** Uma ação do VTT pelo gancho: lê, aplica e grava no mesmo passo. Volta o que `acoes.vtt` volta. */
export const operarNoMapa = (acoes, acao) => acoes.vtt(passoDoVtt(acao));

/**
 * Remover do Encontro: tira o token PRIMEIRO (a remoção fica gravada com a versão, C-01) e depois o combatente.
 * Assim um combatente que voltasse com o mesmo id voltaria sem token, na bandeja (seção 4.6). Sem o VTT ligado, só remove.
 */
export function removerComToken(acoes, id) {
  const mapa = operarNoMapa(acoes, { tipo: "TIRAR_TOKEN", id });
  acoes.remover(id);
  return mapa;
}

/** Colocar este combatente com a luta ativa é reforço e pede iniciativa (seção 1.8, Reforços)? */
export function precisaIniciativa(encontro, id) {
  const c = combatenteDe(encontro, id);
  return !!c && encontro.status === ENCONTRO_STATUS.ATIVO && semIniciativa(c);
}

/**
 * Da bandeja para o mapa. Com a luta ativa e sem iniciativa, nada é gravado e volta `{ ok: false, precisaIniciativa }`:
 * a tela pergunta e chama de novo com `iniciativa` (o total). O token entra primeiro e a iniciativa depois, para
 * a recusa do mapa não deixar meia ação.
 */
export function colocarDaBandeja(acoes, encontro, { id, cenaId, piso = null, x, y, iniciativa = null } = {}) {
  const precisa = precisaIniciativa(encontro, id);
  if (precisa && iniciativa == null) return { ok: false, precisaIniciativa: true };
  const r = operarNoMapa(acoes, { tipo: "COLOCAR_TOKEN", id, cenaId, piso, x, y });
  if (r?.ok && precisa) acoes.despachar({ tipo: "DEFINIR_INICIATIVA", id, total: iniciativa });
  return r;
}
