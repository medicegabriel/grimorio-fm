import { useCallback, useEffect, useRef, useState } from "react";

import * as rede from "../../nuvem/sala-rede";

/* As Salas da conta para a aba Encontros e Salas (2026-12-28). `minhas_salas` primeiro, porque é ela que passa a varredura das
   paradas, e depois o resto junto. Relê ao trocar de conta, ao voltar para a aba e quando a página volta do cache do navegador (o
   Voltar de dentro da Sala). Sem a função `uso_das_salas` no banco, `uso` vem `null` e a tela segue sem os números. */

const VAZIO = Object.freeze({ salas: [], detalhes: [], uso: null, lutas: {} });
const ESPERA_ENTRE_LEITURAS = 4000;

export function useMinhasSalas(conta) {
  const [estado, setEstado] = useState({ conta: null, dados: VAZIO, erro: null, lida: false });
  const rodada = useRef(0);
  const ultima = useRef(0);

  const recarregar = useCallback(async () => {
    if (!conta) return;
    const minha = ++rodada.current;
    ultima.current = Date.now();
    try {
      const salas = await rede.minhasSalas();
      const [detalhes, uso, lutas] = await Promise.all([
        rede.detalhesDasSalas(salas.map((s) => s.sala_id)).catch(() => []),
        rede.usoDasSalas().catch((e) => { console.warn("[salas] armazenamento", e?.codigo ?? e); return null; }),
        rede.lutasDasSalas(salas.filter((s) => s.papel === "mestre" && s.status === "aberta").map((s) => s.sala_id)).catch(() => ({})),
      ]);
      if (minha === rodada.current) setEstado({ conta, dados: { salas, detalhes, uso, lutas }, erro: null, lida: true });
    } catch (e) {
      if (minha === rodada.current) {
        setEstado((s) => ({ conta, dados: s.conta === conta ? s.dados : VAZIO, erro: e?.codigo ?? "Falha nas Salas", lida: s.conta === conta && s.lida }));
      }
    }
  }, [conta]);

  useEffect(() => {
    if (!conta) return undefined;
    recarregar();
    const aoVoltar = (e) => {
      if (document.visibilityState !== "visible") return;
      if (e.type === "pageshow" ? !e.persisted : Date.now() - ultima.current < ESPERA_ENTRE_LEITURAS) return;
      recarregar();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("pageshow", aoVoltar);
    return () => {
      rodada.current += 1;
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("pageshow", aoVoltar);
    };
  }, [conta, recarregar]);

  const daConta = !!conta && estado.conta === conta;
  return {
    dados: daConta ? estado.dados : VAZIO,
    erro: daConta ? estado.erro : null,
    lida: daConta && estado.lida,
    carregando: !!conta && !(daConta && (estado.lida || estado.erro)),
    recarregar,
  };
}
