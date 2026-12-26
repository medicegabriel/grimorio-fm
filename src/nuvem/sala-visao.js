/* O AVISO "VISÃO PARADA" (autor, 2026-12-25). Com o Mestre na Sala e o cálculo da visão parado (mapa desligado no aparelho dele,
   aba congelada), o jogador ficava no escuro sem saber. Só os Mestres leem `sala_projetor`, então ele pergunta ao banco por
   `vista_em_dia`, que responde verdadeiro, falso ou nulo (não se sabe) e mais nada.

   SEM ALARME FALSO. O banco só diz falso 30 s depois da última renovação do mandato, que é de 4 em 4 s e segue com a aba
   escondida e com a luta parada (o relógio do projetor mora num Worker). Aqui a primeira pergunta espera o Mestre abrir a Sala,
   e o aviso pede duas respostas falsas seguidas. Rede caída e resposta nula não mudam nada para pior.

   LIMITE. O mandato diz que há um projetor de pé, e não que a conta dele deu certo: a falha do cálculo aparece só para o Mestre.

   Só importa folhas. */

export const AVISO_DA_VISAO_PARADA = "Visão Parada";
export const ESPERA_DO_MESTRE_MS = 15_000;
export const PERGUNTAR_MS = 20_000;
export const CONFIRMAR_MS = 5_000;

const FUNCAO_AUSENTE = ["PGRST202", "42883"]; // o banco sem a migração 20261225230000: fica como antes dela

const RELOGIO = Object.freeze({ depois: (fn, ms) => { const t = setTimeout(fn, ms); return () => clearTimeout(t); } });

/**
 * Pergunta enquanto vive e avisa por `aoMudar(parada)` a cada mudança. Quem chama liga só com o mapa em uso, a página à vista e um
 * Mestre na Sala. `parada` é o que já se sabia: a volta à aba com o aviso na tela pergunta na hora.
 */
export function vigiarVisao({ rpc, salaId, aoMudar, parada = false, relogio = RELOGIO }) {
  let vivo = true;
  let cancelar = null;
  let falsas = parada ? 1 : 0;
  let agora = parada;
  const marcar = (v) => { if (v !== agora) { agora = v; aoMudar(v); } };

  async function perguntar() {
    let ms = PERGUNTAR_MS;
    try {
      const r = await rpc("vista_em_dia", { p_sala: salaId });
      if (!vivo) return;
      falsas = r === false ? falsas + 1 : 0;
      if (r !== false || falsas >= 2) marcar(r === false);
      if (r === false) ms = CONFIRMAR_MS;
    } catch (e) {
      if (!vivo) return;
      if (FUNCAO_AUSENTE.includes(String(e?.original?.code ?? e?.code ?? ""))) { marcar(false); return; }
    }
    cancelar = relogio.depois(perguntar, ms);
  }
  cancelar = relogio.depois(perguntar, parada ? 0 : ESPERA_DO_MESTRE_MS);
  return () => { vivo = false; cancelar?.(); };
}
