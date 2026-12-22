import { macrosDoEncontro, gravadorDaSala } from "../systems/afty/encontros/vtt/macros-execucoes";
import { idDaExecucao } from "../systems/afty/encontros/vtt/contrato-macro";
import { eventosParaMacro } from "../systems/afty/encontros/vtt/extensoes";

// A definição, as escolhas de alvos e o contexto ficam nas linhas privadas dos Mestres.
export async function publicarMacros(cliente, antes, saida, novoId) {
  const atual = macrosDoEncontro(saida.mundo.encontro);
  const anterior = macrosDoEncontro(antes.encontro);
  const privado = (dados) => cliente.registrar("rolagem", {
    id: novoId(), rolagem: { tipo: "info", rotulo: "Macros", total: 0 }, ...dados,
  }, { escondida: true });
  if (atual.eventos !== anterior.eventos || JSON.stringify(atual.lista) !== JSON.stringify(anterior.lista)) {
    await privado({ catalogo: { eventos: atual.eventos, lista: atual.lista } });
  }
  const gravar = gravadorDaSala((_, especie, dados, escondida) => cliente.registrar(especie, dados, { escondida }), cliente.salaId);
  for (const registro of atual.execucoes) {
    const velho = anterior.execucoes.find((e) => e.idExecucao === registro.idExecucao);
    if (JSON.stringify(velho) === JSON.stringify(registro)) continue;
    const passos = new Set(velho?.passos.map((p) => p.opId));
    for (const { opId, resultado } of registro.passos) {
      if (passos.has(opId) || !resultado.rolagem) continue;
      const r = await gravar(opId, resultado, { especie: "rolagem", escondida: true });
      if (r.erro) throw Error(r.erro);
    }
    await privado({ registroMacro: registro });
  }
}

export function receberMacros(operacoes, locais) {
  const linhas = Object.values(operacoes ?? {}).filter((o) => o.papel === "mestre" && o.escondida === true &&
    o.especie === "rolagem" && (o.dados?.catalogo || o.dados?.registroMacro)).sort((a, b) => b.seq - a.seq);
  if (!linhas.length) return null;
  const atual = macrosDoEncontro({ macros: locais });
  const catalogo = linhas.find((o) => o.dados.catalogo)?.dados.catalogo;
  const registros = linhas.map((o) => o.dados.registroMacro).filter(Boolean);
  return macrosDoEncontro({ macros: { ...atual, ...catalogo, execucoes: [...registros, ...atual.execucoes] } });
}

// O lance da Sala só traz `turno` e `rodada`: `eventosParaMacro` os traduz em Fim do Turno, Início do Turno e Nova Rodada (T-47).
export function eventosDaSala(lance, encontro, autor, acoes) {
  if (!lance || !acoes || !encontro?.macros?.eventos) return;
  const { lista, execucoes } = macrosDoEncontro(encontro);
  const concluidas = new Set(execucoes.map((e) => e.idExecucao));
  for (const evento of eventosParaMacro(lance, { encontroId: encontro.id, autor })) {
    for (const macro of lista) {
      const id = macro.gatilho === evento.tipo ? idDaExecucao(evento.id, macro) : null;
      if (!id || concluidas.has(id)) continue;
      const token = evento.dados?.combatente;
      acoes.macro({ macro, origem: evento.id, executor: token, contexto: token ? { token, alvos: [token] } : {} });
    }
  }
}
