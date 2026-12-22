/* VTT dos Encontros, AUTOMAÇÃO: o item Revelar ao Ser Visto (D-08). Tarefa T-17, 2026-12-14.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 2.9 e 3.5, contrato C-19.

   Criatura que começa Oculta pode passar a Só Nome quando entra na visão de algum personagem. Nasce em Sugerir (D-08), e
   o modo da mesa mora em `visao.revelarAoSerVisto` da chave do VTT (C-01), que o catálogo já lê.

   COMO A TELA USA (T-19). Com a vista de cada personagem calculada, a tela pergunta ao cliente da visão quem foi visto
   (`cliente.vistos(entrada, candidatos)`, que roda `vistosPor` no Worker: os candidatos são as criaturas Ocultas no mesmo
   piso, e os observadores os personagens). Para cada criatura vista, `prepararRevelar` monta o passo pelo registro, com o
   alvo e os avisos Visto por. No Sugerir, o Mestre recebe os avisos e o botão Revelar. No Automático a tela aplica sem
   perguntar. Aplicar é despachar `acoesDoRevelar(passo)`, as ações `DEFINIR_VISAO` do redutor de hoje.

   ATENÇÃO: a C-19 não tem operação para o nível de visão (as operações são de vida, energia e sessão, e `DEFINIR_VISAO` é ação
   do redutor, não operação medida). Por isso o resultado sai sem operações, o alvo vai em `entrada.alvos` e quem aplica
   é `acoesDoRevelar`. Ver docs/a-fazer.md, seção VTT, T-17.

   O item é registrado AQUI, na linha principal, e não no Worker: o Worker tem a própria cópia do registro. Quem carrega
   este arquivo é ./itens.js (o carregador das ferramentas, que a moldura importa): o carregador da automação só aceita
   arquivo da própria pasta (asserts/t-vtt-automacao.mjs), e a T-17 não escreve em automacao/. Ver docs/a-fazer.md. */

import { prepararPasso, registrarItem } from "../automacao/registro.js";

export const CHAVE_REVELAR = "revelarAoSerVisto";
/** O nível de visão (encontros/modelo.js, VISAO) de quem é revelado, e o de quem pode ser. */
export const VISAO_REVELADA = "nome";
export const VISAO_OCULTA = "oculta";

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const AVISO_MAX = 80;

/**
 * `contexto`: `{ visto: { combatenteId, vistoPor: [ids] }, nomes: { [id]: nome } }`. Sem `visto` o item fica Desligado
 * (falta o dado). Os avisos são Visto por, um por observador, com o nome dele.
 */
function calcular({ entrada, contexto }) {
  const visto = contexto?.visto;
  const alvo = entrada?.alvos?.[0];
  if (!ehObjeto(visto) || !Array.isArray(visto.vistoPor) || !visto.vistoPor.length || visto.combatenteId !== alvo) {
    return { faltaDado: "Visão Indisponível" };
  }
  const nomes = ehObjeto(contexto.nomes) ? contexto.nomes : {};
  const avisos = visto.vistoPor
    .map((id) => `Visto por ${typeof nomes[id] === "string" && nomes[id].trim() ? nomes[id].trim() : "Personagem"}`)
    .map((t) => (t.length > AVISO_MAX ? `${t.slice(0, AVISO_MAX - 3)}...` : t));
  return { resultado: { operacoes: [] }, avisos: [...new Set(avisos)] };
}

registrarItem(CHAVE_REVELAR, { calcular });

/**
 * O passo de uma criatura vista, pelo registro (modo da mesa, Desligado sem arquivo, falha do item). `visto` é uma linha
 * de `vistosPor`. Volta o que `prepararPasso` volta, ou null.
 */
export function prepararRevelar({ chaveVtt = null, visto, nomes = {} }) {
  if (!ehObjeto(visto) || typeof visto.combatenteId !== "string") return null;
  return prepararPasso({
    chave: CHAVE_REVELAR,
    chaveVtt,
    combatenteId: visto.combatenteId,
    entrada: { alvos: [visto.combatenteId] },
    contexto: { visto, nomes },
  });
}

/** Os candidatos de `vistosPor`: as criaturas Ocultas da lista de combatentes, com a posição do token. */
export function candidatosAoRevelar(combatentes, posicoes) {
  const out = [];
  for (const c of Array.isArray(combatentes) ? combatentes : []) {
    if (!ehObjeto(c) || c.tipo === "personagem" || c.visao !== VISAO_OCULTA) continue;
    const p = posicoes?.[c.id];
    if (ehObjeto(p) && Number.isFinite(p.x) && Number.isFinite(p.y)) out.push({ id: c.id, x: p.x, y: p.y, lado: p.lado ?? 1 });
  }
  return out;
}

/** As ações do redutor que aplicam o passo: `DEFINIR_VISAO` para Só Nome, uma por alvo. */
export function acoesDoRevelar(passo) {
  if (!ehObjeto(passo) || passo.chave !== CHAVE_REVELAR || passo.modoEfetivo === "desligado") return [];
  return (passo.entrada?.alvos ?? []).map((id) => ({ tipo: "DEFINIR_VISAO", id, visao: VISAO_REVELADA }));
}
