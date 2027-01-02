import { useState } from "react";
import { pedidoAcerto } from "../afty/ficha/abas-g2/rolagens-acoes";
import { emCombateNaSessao } from "../afty/ficha/ficha-sessao";
import { sinalDe } from "../afty/ui/formato";
import { formulaModoDano, hoverDoDano } from "../afty/afty-dano";
import { combateCombatente, danoDuelo, situacaoDevastacao, temPoderCombatente } from "./combatente/combate";
import { ajusteAcertoGolpePessoal, pedidoAcertoGolpePessoal } from "./combatente/golpe-pessoal";
import { danoPendenteEcl, executaAtaqueEcl, pedidoDanoDaLinhaEcl, podeAtaqueExtraEcl, realizaAtaqueDaLinhaEcl, resolveDanoDaLinhaEcl,
  CUSTO_GOLPE_RELAMPAGO_ECL } from "./ataques";
import { CUSTO_ATAQUE_EXTRA_ECL } from "./pacotes-nativos";
import { ativaSurtoEcl, gruposConcentradosEcl, gruposFioDoVazioEcl, intensidadesConcentracaoEcl, situacaoSurtoEcl } from "./concentracao";
import { grupoCargaAmaldicoada, preparaCargaAmaldicoada, situacaoCargaAmaldicoada,
  planejaDisparoPistoleiro, registraMiraEcl, situacaoDisparoEcl } from "./combatente/pistoleiro";
import { dadosEscaramucador } from "./combatente/bucaneiro";
import { bonusTrocaArsenal, registraTrocaArsenal } from "./combatente/arsenal";

export function useAtaqueDaLinhaEcl(combate, arma) {
  const [tipo, setTipo] = useState("atacar");
  const [vezes, setVezes] = useState(null);
  const [dueloEscolhido, setDuelo] = useState(null);
  const [golpeEscolhido, setGolpe] = useState(null);
  const [reforcar, setReforcar] = useState(false);
  const [defesa, setDefesa] = useState("");
  const [alvo, setAlvo] = useState("");
  const [disparo, setDisparo] = useState({});
  const [margemMira, setMargemMira] = useState(false);
  const [ferimento, setFerimento] = useState("");
  const [alcanceCurto, setAlcanceCurto] = useState(false);
  const [hostil, setHostil] = useState(false);
  if (!combate || arma.acerto == null) return null;
  const { sessao, derived, onSessao } = combate;
  const estado = combateCombatente(sessao);
  const emCombate = emCombateNaSessao(sessao);
  const duelo = emCombate && temPoderCombatente(derived, "c004") ? estado.duelo : null;
  const config = emCombate && temPoderCombatente(derived, "c007") && estado.golpePessoal?.armaId === arma.id
    ? estado.golpePessoal : null;
  const configAtiva = config && golpeEscolhido === config ? config : null;
  const reforcoDisponivel = config && temPoderCombatente(derived, "c190") && !estado.autossuficienteUsado;
  const opcoes = [{ id: "atacar", nome: "Ataque Comum" }];
  if (executaAtaqueEcl(sessao, derived, arma, "extra") !== sessao) opcoes.push({ id: "extra", nome: `Ataque Extra · ${CUSTO_ATAQUE_EXTRA_ECL} PE` });
  if (executaAtaqueEcl(sessao, derived, arma, "relampago") !== sessao) opcoes.push({ id: "relampago", nome: `Golpe Relâmpago · ${CUSTO_GOLPE_RELAMPAGO_ECL} PE` });
  if (executaAtaqueEcl(sessao, derived, arma, "blindada") !== sessao) opcoes.push({ id: "blindada", nome: "Sequência Blindada" });
  const surto = emCombate && arma.id === "basico" ? situacaoSurtoEcl(sessao, derived) : null;
  const fio = emCombate && estado.fioDoVazio?.armaId === arma.id ? estado.fioDoVazio : null;
  const intensidades = emCombate && !estado.fioDoVazio && !estado.disparoUnico
    ? intensidadesConcentracaoEcl(sessao, derived, podeAtaqueExtraEcl(derived), arma) : [];
  const concentracao = intensidades.find((opcao) => opcao.vezes === vezes);
  const tipoAtivo = fio ? "fioDoVazio" : concentracao?.id ?? (opcoes.some((opcao) => opcao.id === tipo) ? tipo : "atacar");
  const carga = situacaoCargaAmaldicoada(sessao, derived, arma);
  const opcoesDisparo = situacaoDisparoEcl(sessao, derived, arma);
  const previsto = planejaDisparoPistoleiro(sessao, derived, arma, disparo);
  const armaPrevista = previsto?.arma ?? arma;
  const arsenal = bonusTrocaArsenal(sessao, derived, armaPrevista);
  const dadosEscaramuca = dadosEscaramucador(sessao, derived, arma, alcanceCurto);
  const especial = !!(fio || concentracao || carga?.cargas || previsto?.mira || previsto?.emperrar || dadosEscaramuca.length || arsenal);
  const devastacao = emCombate ? situacaoDevastacao(sessao, derived, alvo) : null;
  const selecao = { tipo: tipoAtivo, duelo: duelo && dueloEscolhido === duelo ? duelo : null,
    golpe: configAtiva, reforcar: !!reforcoDisponivel && reforcar, alvo, disparo, alcanceCurto, hostil };
  const pendente = danoPendenteEcl(sessao, arma.id);
  const temPendente = !!(pendente.duelo || pendente.golpe || pendente.especial);
  const defesaAlvo = defesa.trim() ? Number(defesa) : null;
  const faltaDefesa = emCombate && !Number.isInteger(defesaAlvo);
  const faltaAlvo = devastacao && !devastacao.alvo;
  const faltaPlano = concentracao && !concentracao.id;
  const efetuar = emCombate ? (s, resultado) => faltaDefesa || faltaAlvo || faltaPlano ? s
    : realizaAtaqueDaLinhaEcl(s, derived, arma, selecao, resultado) : undefined;
  const acerto = selecao.golpe ? pedidoAcertoGolpePessoal(arma, selecao.golpe) : pedidoAcerto(arma);
  if (selecao.duelo) acerto.rotulo += ` · Duelo com ${selecao.duelo.alvo}`;
  if (emCombate) Object.assign(acerto, { tipoTeste: "ataque", cd: defesaAlvo, criticoPorDefesa: true });
  if (especial) Object.assign(acerto, {
    rotulo: `${arma.nome} · ${fio?.nome ?? (concentracao ? "Ataque Concentrado" : opcoesDisparo ? "Disparo" : "Ataque")}` });
  if (previsto?.emperrar) acerto.limiarEmperrar = 1 + previsto.emperrar;
  if (previsto?.mira) {
    if (previsto.mira.ferimento) {
      acerto.bonus -= 5;
      acerto.detalhe = [acerto.detalhe, `Mira Destrutiva · ${previsto.mira.ferimento}`].filter(Boolean).join(" · ");
    } else acerto.modo = "vantagem";
    acerto.margem = Math.max(2, (acerto.margem ?? 20) - previsto.mira.margem);
  }
  if (devastacao?.acumulos) acerto.bonus += devastacao.acumulos;
  if (arsenal?.acerto) acerto.bonus += arsenal.acerto;
  const ajuste = (selecao.golpe ? ajusteAcertoGolpePessoal(selecao.golpe) : 0) + (devastacao?.acumulos ?? 0)
    + (arsenal?.acerto ?? 0) - (previsto?.mira?.ferimento ? 5 : 0);
  const danoAdicional = pendente.duelo ? danoDuelo(pendente.duelo.pe) : 0;
  const atroz = !!pendente.golpe?.propriedades.atroz;
  const previaEspecial = fio ? { nome: fio.nome, grupos: gruposFioDoVazioEcl(armaPrevista, fio) }
    : concentracao?.id ? { nome: "Ataque Concentrado", grupos:
      gruposConcentradosEcl(armaPrevista, concentracao.vezes, selecao.duelo ? danoDuelo(selecao.duelo.pe) : 0,
        temPoderCombatente(derived, "concentracao_potente")) } : especial && !concentracao ? { nome: "Disparo", grupos: [] } : null;
  if (previaEspecial) {
    previaEspecial.grupos.push(...grupoCargaAmaldicoada(arma, carga?.cargas), ...(previsto?.extras ?? []),
      ...dadosEscaramuca, ...(arsenal?.grupos ?? []));
    Object.assign(previaEspecial, { base: armaPrevista.gruposDano, horizonte: previsto?.horizonte,
      ignoraRD: (previsto?.ignoraRD ?? 0) + (devastacao?.ignoraRD ?? 0) });
  }

  return {
    acerto, efetuar, emCombate, temPendente, pendente, tipoAtivo, opcoes, duelo, selecao,
    escolherTipo: (id) => { setVezes(null); setTipo(id); },
    escolherIntensidade: (intensidade) => { setTipo("atacar"); setVezes(vezes === intensidade ? null : intensidade); },
    setDuelo, config, setGolpe, reforcoDisponivel, setReforcar,
    especial, defesa, setDefesa, alvo, setAlvo, devastacao, surto, intensidades, concentracao, fio,
    opcoesDisparo, disparo, setDisparo, margemMira, setMargemMira, ferimento, setFerimento,
    confirmaAlcanceCurto: !dadosEscaramucador(sessao, derived, arma, false).length
      && !!dadosEscaramucador(sessao, derived, arma, true).length, alcanceCurto, setAlcanceCurto,
    confirmaHostil: estado.sucessoAtraiSucesso === "preparado", hostil, setHostil,
    podeTrocarArsenal: registraTrocaArsenal(sessao, derived, arma) !== sessao,
    registraTrocaArsenal: () => onSessao((s) => registraTrocaArsenal(s, derived, arma)),
    podeMirar: !!opcoesDisparo && registraMiraEcl(sessao, derived, arma, margemMira, ferimento) !== sessao,
    registrarMira: () => {
      onSessao((s) => registraMiraEcl(s, derived, arma, margemMira, ferimento));
      setMargemMira(false); setFerimento("");
    },
    carga, podePrepararCarga: !!carga && preparaCargaAmaldicoada(sessao, derived, arma) !== sessao,
    prepararCarga: () => onSessao((s) => preparaCargaAmaldicoada(s, derived, arma)),
    podeAtivarSurto: !!surto && ativaSurtoEcl(sessao, derived) !== sessao,
    ativarSurto: () => onSessao((s) => ativaSurtoEcl(s, derived)),
    golpeUsado: emCombate && estado.golpeNaRodada === sessao.rodada,
    golpeEmCurso: estado.golpeEmCurso?.armaId === arma.id ? estado.golpeEmCurso : null,
    aguardaAtaque: emCombate && !temPendente,
    motivo: temPendente ? "Resolva o Ataque Anterior"
      : faltaPlano ? "Concentração Indisponível"
      : faltaDefesa ? "Informe a Defesa do Alvo"
      : faltaAlvo ? "Informe o Alvo da Devastação"
      : !previsto ? "Disparo Indisponível"
      : efetuar?.(sessao) === sessao ? "Ataque Indisponível" : null,
    ...(ajuste ? {
      acertoTexto: [sinalDe(acerto.bonus), ...(acerto.dados ?? []).map(({ qtd, faces }) => `${qtd}d${faces}`)].join(" + "),
      partesAcerto: [...(arma.partesAcerto ?? []),
        ...(selecao.golpe ? [{ label: "Golpe Pessoal", valor: ajusteAcertoGolpePessoal(selecao.golpe) }] : []),
        ...(devastacao?.acumulos ? [{ label: "Devastação", valor: devastacao.acumulos }] : []),
        ...(arsenal?.acerto ? [{ label: "Ciclagem Absoluta", valor: arsenal.acerto }] : []),
        ...(previsto?.mira?.ferimento ? [{ label: "Mira Destrutiva", valor: -5 }] : []),
      ],
    } : {}),
    danoExtraTexto: (modo) => [atroz && (modo === "normal" ? "1d12" : "2d12"), danoAdicional || null]
      .filter(Boolean).map((parcela) => ` + ${parcela}`).join(""),
    previaDeDano: (modo) => {
      const especial = pendente.especial ? pendente : previaEspecial ? { ...selecao, especial: previaEspecial } : null;
      if (!especial) return null;
      const pedido = pedidoDanoDaLinhaEcl(arma, modo, especial);
      const formula = formulaModoDano(pedido.grupos, modo);
      return { pedido, formula, partes: hoverDoDano({ ...arma, gruposDano: pedido.grupos }).partes };
    },
    dano: (modo) => temPendente ? pedidoDanoDaLinhaEcl(arma, modo, pendente) : null,
    resolver: (modo) => temPendente ? (s) => resolveDanoDaLinhaEcl(s, derived, arma.id, pendente, { critico: modo === "critico" }) : undefined,
    errar: () => onSessao((s) => resolveDanoDaLinhaEcl(s, derived, arma.id, pendente, { acertou: false })),
    aposRolar: () => {
      setGolpe(null); setReforcar(false); setTipo("atacar"); setVezes(null); setDisparo({}); setAlcanceCurto(false); setHostil(false);
    },
  };
}
