/* VTT dos Encontros, os itens da DELEGAÇÃO no menu do token. Tarefa T-34, 2026-12-21. Plano v1.2, seções 2.4 e 2.7.

   Entram pelo encaixe de ./menu-do-token.js, junto de Dono. O dono delega e retoma, o delegado devolve, o Mestre delega, revoga e
   intervém. Tudo vem de `contexto.delegacao`, que só a Sala manda (`ler().menu` de src/nuvem/sala-delegacao.js): fora dela, ou numa
   Sala do modelo 1, nenhum item aparece. O Encontro não importa a Sala.

   Quem confere é o banco. Aqui só se esconde o que a pessoa não pode fazer. */
import { Ban, Hand, HandHelping, PauseCircle, PlayCircle, Undo2 } from "lucide-react";
import { ATE, ESCOPO, PADRAO_DELEGACAO } from "../contrato-delegacao.js";
import { registrarItemDoMenu } from "./menu-do-token.js";

export const MOTIVOS_DA_DELEGACAO = Object.freeze({ SEM_JOGADOR: "Nenhum Outro Jogador na Sala", ENVIANDO: "Enviando" });

const da = (ctx) => (ctx.contexto?.delegacao?.carregado ? ctx.contexto.delegacao : null);
const ativa = (ctx) => da(ctx)?.ativa(ctx.id) ?? null;
const ocupado = (ctx) => (da(ctx)?.ocupado(ctx.id) ? MOTIVOS_DA_DELEGACAO.ENVIANDO : null);
const encerrar = (ctx) => { da(ctx)?.encerrar(ctx.id); };

/** Para quem, o que e até quando. Os padrões são os de D-18: Mover e Agir, até o Fim do Encontro. */
const campos = (ctx) => {
  const jogadores = da(ctx)?.candidatos(ctx.id) ?? [];
  return [
    { id: "para", rotulo: "Jogador", padrao: jogadores.length === 1 ? jogadores[0].conta : null,
      opcoes: jogadores.map((j) => ({ valor: j.conta, rotulo: j.nome })) },
    { id: "escopo", rotulo: "Permissão", padrao: PADRAO_DELEGACAO.escopo, opcoes: [
      { valor: ESCOPO.MOVER_E_AGIR, rotulo: "Mover e Agir" },
      { valor: ESCOPO.MOVER, rotulo: "Mover" },
    ] },
    { id: "ate", rotulo: "Duração", padrao: PADRAO_DELEGACAO.ate, opcoes: [
      { valor: ATE.FIM_DO_TURNO, rotulo: "Fim do Turno" },
      { valor: ATE.FIM_DA_RODADA, rotulo: "Fim da Rodada" },
      { valor: ATE.FIM_DO_ENCONTRO, rotulo: "Fim do Encontro" },
      { valor: ATE.REVOGAR, rotulo: "Até Revogar" },
    ] },
  ];
};
const delegar = {
  icone: HandHelping,
  ordem: 75,
  campos,
  rotuloDoEnvio: "Delegar",
  indisponivel: (ctx) => ocupado(ctx) ?? (da(ctx).candidatos(ctx.id).length ? null : MOTIVOS_DA_DELEGACAO.SEM_JOGADOR),
  aoAcionar: (ctx, valores) => { da(ctx)?.delegar(ctx.id, valores); },
};

registrarItemDoMenu({
  ...delegar, id: "delegarPersonagem", rotulo: "Delegar Meu Personagem", papeis: ["jogador"],
  visivel: (ctx) => !!da(ctx)?.souDono(ctx.id) && !ativa(ctx),
});
registrarItemDoMenu({
  id: "retomarControle", rotulo: "Retomar Controle", icone: Hand, ordem: 75, papeis: ["jogador"],
  visivel: (ctx) => da(ctx)?.motivoDeEncerrar(ctx.id) === "retomada", indisponivel: ocupado, aoAcionar: encerrar,
});
registrarItemDoMenu({
  id: "devolverControle", rotulo: "Devolver Controle", icone: Undo2, ordem: 75, papeis: ["jogador"],
  visivel: (ctx) => da(ctx)?.motivoDeEncerrar(ctx.id) === "devolvida", indisponivel: ocupado, aoAcionar: encerrar,
});
registrarItemDoMenu({ ...delegar, id: "delegar", rotulo: "Delegar", papeis: ["mestre"], visivel: (ctx) => !!da(ctx) && !ativa(ctx) });
registrarItemDoMenu({
  id: "intervir", rotulo: "Intervir", icone: PauseCircle, ordem: 75, papeis: ["mestre"],
  visivel: (ctx) => !!ativa(ctx) && !ativa(ctx).intervencao, indisponivel: ocupado, aoAcionar: (ctx) => { da(ctx)?.intervir(ctx.id, true); },
});
registrarItemDoMenu({
  id: "encerrarIntervencao", rotulo: "Encerrar Intervenção", icone: PlayCircle, ordem: 75, papeis: ["mestre"],
  visivel: (ctx) => !!ativa(ctx)?.intervencao, indisponivel: ocupado, aoAcionar: (ctx) => { da(ctx)?.intervir(ctx.id, false); },
});
registrarItemDoMenu({
  id: "revogarDelegacao", rotulo: "Revogar Delegação", icone: Ban, ordem: 76, papeis: ["mestre"],
  visivel: (ctx) => da(ctx)?.motivoDeEncerrar(ctx.id) === "revogada", indisponivel: ocupado, aoAcionar: encerrar,
});
