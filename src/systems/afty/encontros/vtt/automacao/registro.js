/* VTT dos Encontros, AUTOMAÇÃO: o registro dos itens (seção 2.9 e C-19).
   Tarefa T-37, 2026-12-08. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 2.9, 4.4 e 6.3.

   Cada item do catálogo mora em arquivo próprio, de quem o escreve (alcance e linha de visão em T-38,
   área e alvos em T-39, ataque, crítico, TR, dano e custos em T-40, cobertura em T-41, reações em T-42,
   revelar em T-17), e entra aqui com `registrarItem(chave, { calcular })`. Ninguém mexe neste arquivo
   para acrescentar item: o import do arquivo novo vai em ./itens.js, o carregador que a tela importa.
   T-17 registra Revelar de um módulo da linha principal, porque dentro de um Worker o `registrarItem`
   enche a cópia do registro do próprio Worker.

   O CONTRATO DO ITEM. `calcular(ctx)` é síncrono e puro, recebe
   `{ chave, modo, entrada, motorDoAtacante, motorDoAlvo, contexto }` e devolve
   `{ resultado, faltaDado?, avisos? }`:
   - `resultado` tem a forma da C-19 (`dados`, `critico`, `raioNegro`, `tipo`, `rdAplicada`, `operacoes`)
     e vem do motor dono de cada número. O item nunca calcula multiplicador, RD ou custo por conta própria.
   - `faltaDado` (true ou o texto do aviso) põe o item em Desligado, sem erro.
   - `avisos` são os avisos do resultado (Fora de Alcance, Sem Linha de Visão), em Title Case.
   A rolagem chega pronta em `entrada.rolagem`: o item não sorteia.

   ITEM SEM ARQUIVO REGISTRADO fica Desligado (`semImplementacao`), para a tela mostrar o estado
   Indisponível em vez de um interruptor que não faz nada. Item que estoura também fica Desligado.

   Este módulo não aplica nada: `prepararPasso` devolve o passo e a ação (`aplicar`, `previa` ou
   `nada`), e quem aplica as operações é a tela, pelas operações de hoje (`OPERACAO`). */

import {
  ITEM_POR_CHAVE, MODO, ACAO_DO_MODO, MANUAL_PORQUE, resolverModo, modoDaMesa, montarPasso,
} from "./catalogo.js";

const ITENS = new Map();

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const textoDeAviso = (v) => (typeof v === "string" && v.length > 0 && v.length <= 80 ? v : null);

/** Registra o arquivo de um item. Chave fora do catálogo ou sem `calcular` volta false. Registrar de novo troca (HMR). */
export function registrarItem(chave, impl) {
  if (!ITEM_POR_CHAVE[chave] || !ehObjeto(impl) || typeof impl.calcular !== "function") return false;
  ITENS.set(chave, Object.freeze({ calcular: impl.calcular }));
  return true;
}

export function desregistrarItem(chave) {
  return ITENS.delete(chave);
}

export function itemRegistrado(chave) {
  return ITENS.has(chave);
}

export function chavesRegistradas() {
  return [...ITENS.keys()];
}

/** O modo efetivo, já com o item sem arquivo em Desligado. Mesmos argumentos de `resolverModo`. */
export function modoEfetivo(args = {}) {
  return resolverModo({ ...args, semImplementacao: !ITENS.has(args.chave) });
}

/** Para a tela de Configurações: o modo da mesa e se o item já funciona. Item desconhecido volta null. */
export function estadoNaMesa(chaveVtt, chave) {
  const mesa = modoDaMesa(chaveVtt, chave);
  if (!mesa) return null;
  return { ...mesa, implementado: ITENS.has(chave) };
}

/**
 * Prepara um passo da automação. Devolve
 * `{ passo, acao, modo, camada, manualPorque, aviso, avisos }`, ou null com chave fora do catálogo.
 * Desligado não chama o item: nada acontece sozinho.
 */
export function prepararPasso({
  chave, chaveVtt = null, combatenteId = null, entrada = {},
  motorDoAtacante = null, motorDoAlvo = null, contexto = null,
} = {}) {
  if (!ITEM_POR_CHAVE[chave]) return null;
  const usoId = ehObjeto(entrada) ? entrada.usoId ?? null : null;
  const base = { chave, chaveVtt, combatenteId, usoId, motorDoAtacante, motorDoAlvo };
  const manual = (r, avisos = []) => ({
    passo: montarPasso({ chave, modo: MODO.DESLIGADO, motorDoAtacante, motorDoAlvo, entrada }),
    acao: ACAO_DO_MODO[MODO.DESLIGADO],
    modo: MODO.DESLIGADO,
    camada: r.camada,
    manualPorque: r.manualPorque,
    aviso: r.aviso,
    avisos,
  });

  const r = modoEfetivo(base);
  if (r.modo === MODO.DESLIGADO) return manual(r);

  let saida;
  try {
    saida = ITENS.get(chave).calcular({ chave, modo: r.modo, entrada, motorDoAtacante, motorDoAlvo, contexto });
  } catch {
    return manual({ ...r, manualPorque: MANUAL_PORQUE.FALHA_DO_ITEM, aviso: null });
  }
  const s = ehObjeto(saida) ? saida : {};
  const avisos = (Array.isArray(s.avisos) ? s.avisos : []).map(textoDeAviso).filter(Boolean);
  if (s.faltaDado) return manual(modoEfetivo({ ...base, faltaDado: s.faltaDado }), avisos);

  return {
    passo: montarPasso({ chave, modo: r.modo, motorDoAtacante, motorDoAlvo, entrada, resultado: s.resultado }),
    acao: ACAO_DO_MODO[r.modo],
    modo: r.modo,
    camada: r.camada,
    manualPorque: null,
    aviso: null,
    avisos,
  };
}

/** Assumir, na prévia: o resultado editado vira a linha Ajustado. Só existe com o passo em Sugerir. */
export function assumirPasso(passo, resultado) {
  if (!ehObjeto(passo) || passo.modoEfetivo !== MODO.SUGERIR) return null;
  return montarPasso({
    chave: passo.chave,
    modo: MODO.SUGERIR,
    motorDoAtacante: passo.motorDoAtacante,
    motorDoAlvo: passo.motorDoAlvo,
    entrada: passo.entrada,
    resultado,
    ajustado: true,
  });
}
