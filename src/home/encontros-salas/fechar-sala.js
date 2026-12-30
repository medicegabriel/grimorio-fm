import * as rede from "../../nuvem/sala-rede";

/* FECHAR E RECUPERAR PELA ABA (2026-12-28). Com a luta em andamento a Sala não fecha daqui: o Encerrar é do Mestre, dentro dela. O
   banco recusa isso só na Sala com mapa, então na outra a conferência é aqui. Fechada, o Finalizado volta para a lista pelo mesmo
   caminho de quem não estava no fechamento (`recuperarSalasFechadas` e a recuperação do criador). */

const LUTA = "Luta em Andamento";

async function trazerFinalizado(salaId, lista) {
  const [{ recuperarEncontrosDoCriador }, { recuperarSalasFechadas }] = await Promise.all([
    import("../../nuvem/sala-recuperacao"), import("../../nuvem/sala-fechamento"),
  ]);
  const feitas = await recuperarEncontrosDoCriador({
    lista, so: salaId,
    antes: async (viva) => { await recuperarSalasFechadas({ importarPorGrupo: { [viva.grupo]: viva.importar }, denovo: true }).catch(() => []); },
  });
  return feitas.find((f) => f.salaId === salaId) ?? null;
}

/** `lista()` devolve a lista viva. Recusa com `codigo: "Luta em Andamento"` quando há combate. */
export async function fecharPelaAba({ sala, lista }) {
  if (sala.modelo !== 2) {
    const [estado] = await rede.lerTabela("sala_estado", sala.id);
    if (estado?.status === "ativo" || sala.encontro?.status === "ativo") throw new rede.ErroDaSala(LUTA);
  }
  await rede.fecharSala(sala.id);
  // A Sala já fechou. Se o Finalizado não vier agora, ela fica em Salas Fechadas com o Recuperar.
  await trazerFinalizado(sala.id, lista).catch((e) => console.warn("[salas] finalizado", e?.codigo ?? e));
}

/** Devolve `null` quando deu certo, ou o motivo em Title Case. */
export async function recuperarPelaAba({ sala, lista }) {
  try {
    const r = await trazerFinalizado(sala.id, lista);
    return !r || r.ok ? null : r.motivo ?? "Falha na Recuperação";
  } catch (e) {
    return e?.codigo ?? "Falha na Recuperação";
  }
}
