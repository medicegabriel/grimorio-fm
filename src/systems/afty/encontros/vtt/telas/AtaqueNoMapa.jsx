import { useMemo, useState } from "react";
import { EscolhaDeReacao } from "../../../ficha/PainelConteudo";
import { confirmaAtaqueConteudo } from "../../../ficha/ficha-conteudo-combate";
import { rolaSorte, escolheSorte, rerrolaDanoTalento } from "../../../ficha/ficha-conteudo-uso";
import { novaOperacao } from "../../../ficha/ficha-uso";
import { Swords } from "lucide-react";
import { Aviso, Dialogo } from "../../telas/pecas-encontro";
import { chanceDeFalha, saoInimigos } from "../automacao/cobertura";
import { ITEM_POR_CHAVE } from "../automacao/catalogo";
import { AVISO_COBERTURA_TOTAL } from "../automacao/ataque";
import {
  analisarAtaqueNoMapa, combatenteDe, estadoDoCombatente, modoDoAtaque, passosDoAtaque, posicaoParaAtaque, rolarAtaqueNoMapa, rolarDanoDoUso, rolarTRDoAlvo,
  usosDoCombatente, ataqueDaFicha, danoDaFicha, consumirUso, TIPOS_DANO,
  acoesAcimaDoLimite, avisoAcimaDoLimite, comAcaoContada,
} from "../automacao/ataque-no-mapa";

/* VTT dos Encontros, o ATAQUE NO MAPA (T-38, T-41 e T-42 na tela de T-19). 2026-12-21.

   O Mestre escolhe o alvo e o uso, vê o que o mapa diz (distância, alcance, linha de visão, cobertura, camuflagem, flanco e a
   desvantagem por distância), confirma a posição e rola. Cada item da automação sai pelo modo da mesa: Automático aplica na
   hora, Sugerir mostra a prévia com Aplicar, Desligado fica com a mesa. As contas são dos itens (./automacao), nunca daqui.

   No Ataque de Oportunidade (\`posicaoDoAlvo\`), o golpe é medido do ponto de saída do movimento, e só os usos corpo a corpo
   aparecem. */

const NIVEIS_DE_COBERTURA = [["", "Nenhuma"], ["meia", "Meia"], ["tres_quartos", "Três Quartos"], ["total", "Total"]];
const NIVEIS_DE_CAMUFLAGEM = [["", "Nenhuma"], ["leve", "Leve"], ["total", "Total"]];
const MODOS = [["normal", "Normal"], ["vantagem", "Vantagem"], ["desvantagem", "Desvantagem"]];
const ROTULO_DO_MODO = Object.fromEntries(MODOS);
const DO_DANO = new Set(["critico", "danoPorTipo", "danoECura"]);
const dado = (faces) => Math.floor(Math.random() * faces) + 1;
const texto = (v) => (Number.isFinite(v) ? String(v).replace(".", ",") : "?");

function Campo({ rotulo, children }) {
  return (
    <label className="ec-rotulado ec-rotulado-linha">
      <span>{rotulo}</span>
      {children}
    </label>
  );
}

function ConfirmarNoMapa({ atacante, alvoId, nomeAlvo, uso, resultado, acoes, faces }) {
  const [danoId, setDanoId] = useState(null);
  const [erro, setErro] = useState(null);
  const [janela, setJanela] = useState(null);
  const [feito, setFeito] = useState(false);
  const s = atacante.estado, d = atacante.derivado;
  const ataque = s.log.find((r) => r.id === resultado.ataqueId);
  const dano = s.log.find((r) => r.id === danoId);
  const tem = (id) => d.talentos?.escolhidas?.includes(id) && !d.talentos.inacessiveis?.includes(id);
  const atualizar = (fn, entrada) => {
    const r = acoes.sessao(atacante.id, (atual) => {
      const uso = fn(atual, d, entrada, { opId: novaOperacao(), registraAcao: true });
      if (!uso.aplicado) throw Error(uso.erro);
      return uso.sessao;
    });
    setErro(r?.erro);
  };
  const rolarDano = () => {
    let id;
    const r = acoes.sessao(atacante.id, (atual) => {
      const proxima = danoDaFicha(atual, d, uso, ataque);
      id = proxima.log.find((l) => l.tipo === "dano")?.id;
      return proxima;
    });
    if (r?.ok) setDanoId(id);
    setErro(r?.erro);
  };
  const resolver = (pedido, resposta) => {
    const antes = janela?.etapa === "ataque";
    const janelaAntesDoAcerto = antes ? resposta : janela?.janelaAntesDoAcerto;
    const r = acoes.ataqueComAlvo(atacante.id, alvoId, (s, d, sa, da, mesa) =>
      confirmaAtaqueConteudo(s, d, sa, da, { ...resultado.posicao, ataqueId: ataque.id, danoId, alvoId,
        camuflagemD10: resultado.dado, inimigo: resultado.inimigo, mesa, janelaAntesDoAcerto, janelaReacao: antes ? undefined : resposta }, pedido));
    setJanela(r.janelaReacao ? { ...r.janelaReacao, pedido, janelaAntesDoAcerto } : null);
    setErro(r.erro);
    setFeito(r.aplicado);
  };
  if (!ataque) return <Aviso>Ataque Indisponível</Aviso>;
  const sorte = ataque.sorte;
  return <>
    <Campo rotulo="Acerto"><span>{ataque.total}{ataque.critico || dano?.critico ? " · Crítico" : ""}{resultado.dado ? " · d" + faces + " da Camuflagem " + resultado.dado : ""}</span></Campo>
    {dano && <Campo rotulo="Dano"><span>{dano.total}</span></Campo>}
    {feito ? <Aviso>Ataque Confirmado</Aviso> : janela
      ? <EscolhaDeReacao key={janela.chave} janela={janela} nomeAlvo={nomeAlvo} onResponder={resolver} onCancelar={() => setJanela(null)} />
      : <>
        {!dano && !sorte && tem("tal_favorecido_pela_sorte") && <button type="button" className="afty-botao" onClick={() => atualizar(rolaSorte, { id: ataque.id })}>Gastar Sorte</button>}
        {sorte?.escolha === null ? ["original", "novo"].map((escolha) =>
          <button key={escolha} type="button" className="afty-botao" onClick={() => atualizar(escolheSorte, { id: ataque.id, escolha })}>
            {escolha === "original" ? "Original " + sorte.original.natural : "Novo " + sorte.d20}
          </button>) : <>
          {!dano && <button type="button" className="afty-botao" onClick={rolarDano}>Rolar Dano</button>}
          {dano && ["tal_ataque_infalivel", "tal_especialista_em_perfuracao"].filter(tem).map((talento) =>
            <button type="button" className="afty-botao" key={talento} onClick={() => atualizar(rerrolaDanoTalento, { id: danoId, talento, acertou: true })}>
              {talento === "tal_ataque_infalivel" ? "Ataque Infalível" : "Especialista em Perfuração"}
            </button>)}
          <button type="button" className="afty-botao" data-afty-tom="destaque" onClick={() => resolver({ opId: novaOperacao(), registraAcao: true })}>Confirmar Ataque e Aplicar Dano</button>
        </>}
      </>}
    {erro && <Aviso>{erro}</Aviso>}
  </>;
}

export default function AtaqueNoMapa({
  encontro, derivados, sessoes, espacos, tokens, cena, pisoId, chaveVtt, diagonal, alcancesCorpoM, acoes,
  turno, oportunidade, arma, atacanteId, alvoId: alvoInicial = null, posicaoDoAlvo = null, titulo = "Atacar", onFechar,
}) {
  const atacanteC = combatenteDe(encontro, atacanteId);
  const lado = (id) => {
    const c = combatenteDe(encontro, id);
    return c ? { id, motor: c.motor, derivado: derivados[id] ?? null, estado: estadoDoCombatente(c, sessoes), espaco: espacos[id] ?? null } : null;
  };
  const alvosPossiveis = tokens.filter((t) => t.id !== atacanteId && !t.marcador);
  const [alvoId, setAlvoId] = useState(alvoInicial ?? alvosPossiveis.find((t) => t.ladoDaMesa !== tokens.find((x) => x.id === atacanteId)?.ladoDaMesa)?.id ?? alvosPossiveis[0]?.id ?? "");
  const usos = useMemo(() => {
    const todos = usosDoCombatente({ combatente: atacanteC, derivado: derivados[atacanteId], estado: estadoDoCombatente(atacanteC, sessoes), espaco: espacos[atacanteId] });
    if (!posicaoDoAlvo) return todos;
    const corpo = todos.filter((u) => u.uso.ataque?.categoria === "corpo");
    return arma && corpo.some((u) => u.id === arma) ? corpo.filter((u) => u.id === arma) : corpo.length ? corpo : todos;
  }, [atacanteC, atacanteId, derivados, sessoes, espacos, posicaoDoAlvo, arma]);
  const [usoId, setUsoId] = useState(usos[0]?.id ?? "");
  const [magia, setMagia] = useState({});
  const base = usos.find((u) => u.id === usoId)?.uso ?? null;
  const uso = base?.feitico ? {
    ...base, dano: { ...base.dano, tipo: magia.tipo || base.dano.tipo },
    tr: base.tr && { ...base.tr, tipo: magia.tr || null, efeito: magia.efeito ?? base.tr.efeito },
  } : base;
  const atacante = lado(atacanteId);
  const alvo = lado(alvoId);

  const analise = useMemo(() => (uso && atacante && alvo ? analisarAtaqueNoMapa({
    chaveVtt, cena, pisoId, tokens, atacante, alvo, uso, diagonal, alcancesCorpoM, posicaoDoAlvo,
  }) : null), [chaveVtt, cena, pisoId, tokens, uso, alvoId, atacanteId, diagonal, alcancesCorpoM, posicaoDoAlvo, derivados, sessoes]); // eslint-disable-line react-hooks/exhaustive-deps

  const sugestao = analise?.posicao ?? null;
  const chaveDaSugestao = JSON.stringify([alvoId, usoId, sugestao?.cobertura, sugestao?.camuflagem, sugestao?.flanqueado, sugestao?.fontesFalha, sugestao?.podeFurtividade, analise?.distanciaM]);
  const [posicao, setPosicao] = useState({ chave: null });
  const confirmada = posicao.chave === chaveDaSugestao ? posicao : {
    chave: chaveDaSugestao, cobertura: sugestao?.cobertura ?? "", camuflagem: sugestao?.camuflagem ?? "", flanqueado: sugestao?.flanqueado === true,
  };
  const mudarPosicao = (campo, valor) => setPosicao({ ...confirmada, [campo]: valor });
  const [modo, setModo] = useState("normal");
  const [ditos, setDitos] = useState({ acertou: null, trResultado: null });
  const [resultado, setResultado] = useState(null);
  const [erroFicha, setErroFicha] = useState(null);
  const [aplicados, setAplicados] = useState({});

  const fontes = { ...sugestao?.fontesFalha };
  if (confirmada.camuflagem !== (sugestao?.camuflagem ?? "")) {
    delete fontes.luz;
    if (!confirmada.camuflagem) delete fontes.ficha;
    delete fontes.terreno;
    if (confirmada.camuflagem) fontes.mesa = { leve: 20, total: 50 }[confirmada.camuflagem];
  }
  if (confirmada.furtividade && fontes.pontoCego) fontes.pontoCego = 40;
  if (confirmada.aprimorada) fontes.aprimorada = 10;
  const chance = chanceDeFalha(fontes);
  const faces = chance === 75 ? 4 : 10;
  const posicaoFinal = posicaoParaAtaque({
    chanceFalha: chance, cobertura: confirmada.cobertura || null, camuflagem: confirmada.camuflagem || null, flanqueado: confirmada.flanqueado,
  });
  const mestre = !encontro.sala?.papel || encontro.sala.papel === "mestre";
  const bloqueio = uso?.feitico && uso.tr && !uso.tr.tipo && !ditos.trResultado ? "Escolha a Resistência do Feitiço" : posicaoFinal.cobertura === "total" && !uso?.area ? AVISO_COBERTURA_TOTAL : analise?.fora && !(mestre && confirmada.excecao) ? "Fora de Alcance" : null;
  const modoEfetivo = uso?.ataque ? modoDoAtaque(uso, { modo, desvantagemPorDistancia: analise?.desvantagem?.desvantagem === true }) : null;
  const nome = (id) => combatenteDe(encontro, id)?.nome ?? id;

  const aplicar = (item) => {
    const r = acoes.automacao(item.passo);
    const erro = r?.erro ?? r?.resultados?.find((x) => !x.ok && !x.pendente)?.erro ?? null;
    setAplicados((a) => ({ ...a, [item.chave]: erro ?? "Aplicado" }));
  };

  const rolar = () => {
    if (!analise || bloqueio) return;
    setErroFicha(null);
    const contexto = { ...analise.contexto, acertou: ditos.acertou ?? undefined, trResultado: ditos.trResultado ?? undefined };
    const rolagens = {};
    // A 2.5.2 só conta a Ação, sem impedir (decisão do autor, 2026-12-28). A oportunidade já gastou a Reação no aceite.
    if (uso.motor === "252" && !oportunidade) {
      const conta = acoes.sessao(atacanteId, (s) => comAcaoContada(s, encontro.rodada, uso.acao));
      if (!conta?.ok && !conta?.semMudanca) setErroFicha(conta?.erro ?? "Ação Não Contada");
    }
    // Resultado dito pela mesa: não rola, e o item fica Manual com o que a mesa disse (contrato de ataque.js).
    if (uso.feitico) {
      const id = novaOperacao();
      const custo = acoes.sessao(atacanteId, (s) => consumirUso(s, atacante.derivado, uso, encontro.rodada, id));
      if (!custo?.ok && !custo?.semMudanca) { setErroFicha(custo?.erro ?? "Feitiço Indisponível"); return; }
      contexto.uso = { ...uso, custoPe: null };
    }
    if (uso.ataque && ditos.acertou == null) {
      if (uso.motor === "afty" && !uso.feitico) {
        try {
          const ficha = ataqueDaFicha({ atacante, alvoId, uso, modo, oportunidade, turno, distancia: analise.desvantagem.desvantagem });
          const pago = acoes.sessao(atacanteId, ficha.registrar);
          if (!pago?.ok) { setErroFicha(pago?.erro ?? "Ataque Indisponível"); return; }
          setErroFicha(null);
          rolagens.ataque = ficha.ataque;
          if (alvo.motor === "afty" && alvo.derivado && uso.dano) {
            setResultado({ ficha: true, inimigo: saoInimigos(tokens.find((t) => t.id === atacanteId)?.ladoDaMesa, tokens.find((t) => t.id === alvoId)?.ladoDaMesa), ataqueId: ficha.ataque.id, posicao: posicaoFinal, dado: chance ? dado(faces) : null, partes: [], passos: [] });
            return;
          }
          contexto.uso = { ...uso, custoPe: null };
        } catch (erro) { setErroFicha(erro.message); return; }
      } else rolagens.ataque = rolarAtaqueNoMapa(uso, analise, { modo });
    }
    if (chance) rolagens.camuflagemD10 = dado(faces);
    if (uso.tr?.tipo && !ditos.trResultado) rolagens.tr = rolarTRDoAlvo(alvo, uso.tr.tipo) ?? undefined;
    // O acerto e o crítico saem do item de ataque antes do dano, para a rolagem de dano vir no modo certo.
    const previa = rolagens.ataque ? passosDoAtaque({ chaveVtt, contexto, rolagens, posicao: posicaoFinal })[0] : null;
    const errou = previa?.avisos?.includes("Errou") || ditos.acertou === false;
    const critico = previa?.passo?.resultado?.critico === true;
    const natural = rolagens.ataque?.natural;
    const raio = !errou && uso.raioNegro && uso.ataque?.categoria === "corpo" && Number.isInteger(natural) && natural >= uso.raioNegro.limiar;
    if (uso.dano && !errou) rolagens.dano = rolarDanoDoUso(uso, { modoDano: raio ? "raio_negro" : critico ? "critico" : "normal" });
    // Quem errou não rola dano: os itens de dano saem da lista em vez de pedir a rolagem.
    const passos = passosDoAtaque({ chaveVtt, contexto, rolagens, posicao: posicaoFinal })
      .filter((p) => !(errou && DO_DANO.has(p.chave)));
    const feitos = {};
    for (const p of passos) {
      if (p.acao !== "aplicar" || !p.passo?.resultado?.operacoes?.length) continue;
      const r = acoes.automacao(p.passo);
      feitos[p.chave] = r?.erro ?? r?.resultados?.find((x) => !x.ok && !x.pendente)?.erro ?? "Aplicado";
    }
    setAplicados(feitos);
    const partes = [
      uso.ataque && ditos.acertou != null ? (ditos.acertou ? "Acertou pela Mesa" : "Errou pela Mesa") : null,
      rolagens.ataque ? `Acerto ${rolagens.ataque.total}${modoEfetivo !== "normal" ? ` (${ROTULO_DO_MODO[modoEfetivo]})` : ""}` : null,
      rolagens.camuflagemD10 ? `d${faces} da Camuflagem ${rolagens.camuflagemD10}` : null,
      rolagens.tr ? `TR ${rolagens.tr.total}` : null,
      rolagens.dano ? `Dano ${rolagens.dano.total}` : null,
    ].filter(Boolean);
    setResultado({ rolagens, passos, partes, dito: uso.ataque && !rolagens.ataque ? ditos.acertou : null });
    acoes.despachar({
      tipo: "REGISTRAR", tipoLog: "livre", combatenteId: atacanteId,
      mensagem: `${nome(atacanteId)} usa ${uso.rotulo} contra ${nome(alvoId)}: ${partes.join(", ") || "sem rolagem"}.`,
    });
  };

  const avisos = analise ? [
    ...(analise.alcance?.avisos ?? []), ...(analise.linhaDeVisao?.avisos ?? []), ...(analise.cobertura?.avisos ?? []),
    ...(analise.desvantagem?.motivos ?? []).map((m) => `Desvantagem: ${m}`),
    ...(uso?.tiposMistos ? ["Dano de Vários Tipos"] : []),
  ] : [];
  const acimaDoLimite = atacante?.motor === "252" && atacante.derivado
    ? acoesAcimaDoLimite(atacante.estado, encontro.rodada, atacante.derivado.snapshot) : [];
  const manuais = analise ? [analise.alcance, analise.linhaDeVisao, analise.cobertura].filter((p) => p?.aviso).map((p) => p.aviso) : [];

  const rodape = resultado ? (
    <button type="button" className="afty-botao" data-afty-tom="destaque" onClick={onFechar}>Fechar</button>
  ) : (
    <>
      <button type="button" className="afty-botao" onClick={onFechar}>Cancelar</button>
      <button type="button" className="afty-botao" data-afty-tom="destaque" disabled={!analise || !!bloqueio} onClick={rolar}>Rolar</button>
    </>
  );

  return (
    <Dialogo titulo={titulo} icone={Swords} onFechar={onFechar} rodape={rodape} largura="30rem">
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <Campo rotulo="Atacante"><span>{nome(atacanteId)}</span></Campo>
        <Campo rotulo="Alvo">
          <select className="ec-campo" value={alvoId} disabled={!!resultado || !!posicaoDoAlvo} onChange={(e) => setAlvoId(e.target.value)} data-foco-inicial>
            {alvosPossiveis.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Uso">
          <select className="ec-campo" value={usoId} disabled={!!resultado} onChange={(e) => { setUsoId(e.target.value); setMagia({}); setDitos({ acertou: null, trResultado: null }); setErroFicha(null); }}>
            {usos.map((u) => <option key={u.id} value={u.id}>{u.rotulo}</option>)}
          </select>
        </Campo>
        {uso?.feitico && !resultado && <>
          <Campo rotulo="Custo do Feitiço"><span>{uso.custoPe ?? 0} PE</span></Campo>
          {!uso.dano.cura && <Campo rotulo="Tipo de Dano">
            <select className="ec-campo" value={uso.dano.tipo ?? ""} onChange={(e) => setMagia({ ...magia, tipo: e.target.value })}>
              <option value="">Sem Tipo</option>
              {Object.entries(TIPOS_DANO).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
            </select>
          </Campo>}
          {uso.tr && <>
            <Campo rotulo={"Resistência · CD " + uso.tr.cd}>
              <select className="ec-campo" value={magia.tr ?? ""} onChange={(e) => setMagia({ ...magia, tr: e.target.value })}>
                <option value="">Escolha a Resistência</option>
                {["fortitude", "reflexos", "vontade", "integridade"].map((id) => <option key={id} value={id}>{id[0].toUpperCase() + id.slice(1)}</option>)}
              </select>
            </Campo>
            <Campo rotulo="Sucesso no TR">
              <select className="ec-campo" value={uso.tr.efeito} onChange={(e) => setMagia({ ...magia, efeito: e.target.value })}>
                <option value="metade">Metade do Dano</option><option value="anula">Anula o Dano</option><option value="nenhum">Dano Integral</option>
              </select>
            </Campo>
          </>}
        </>}
        {!usos.length && <Aviso>Sem Ataque na Ficha</Aviso>}
        {analise && <Campo rotulo="Distância"><span>{analise.distanciaM == null ? "Sem Medida" : `${texto(analise.distanciaM)} m`}</span></Campo>}
        {avisos.map((a) => <Aviso key={a}>{a}</Aviso>)}
        {manuais.map((a) => <Aviso key={`m-${a}`}>{a}</Aviso>)}
        {analise && !resultado && (
          <>
            {mestre && analise.fora && <Campo rotulo="Exceção do Mestre">
              <input type="checkbox" checked={!!confirmada.excecao} onChange={(e) => mudarPosicao("excecao", e.target.checked)} />
            </Campo>}
            <Campo rotulo="Cobertura">
              <select className="ec-campo" value={confirmada.cobertura} onChange={(e) => mudarPosicao("cobertura", e.target.value)}>
                {NIVEIS_DE_COBERTURA.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
              </select>
            </Campo>
            <Campo rotulo="Camuflagem">
              <select className="ec-campo" value={confirmada.camuflagem} onChange={(e) => mudarPosicao("camuflagem", e.target.value)}>
                {NIVEIS_DE_CAMUFLAGEM.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
              </select>
            </Campo>
            {uso?.ataque && !uso.area && <>
              {sugestao?.podeFurtividade && <Campo rotulo="Furtividade Superou a Atenção do Atacante">
                <input type="checkbox" checked={!!confirmada.furtividade} onChange={(e) => mudarPosicao("furtividade", e.target.checked)} />
              </Campo>}
              <Campo rotulo="Invocação com Camuflagem Aprimorada">
                <input type="checkbox" checked={!!confirmada.aprimorada} onChange={(e) => mudarPosicao("aprimorada", e.target.checked)} />
              </Campo>
              {!!chance && <Campo rotulo="Chance de Falha"><span>{Object.entries(fontes).filter(([, n]) => n).map(([id, n]) => ({ ficha: "Aura", luz: "Luz", terreno: "Terreno", pontoCego: "Ponto Cego", aprimorada: "Invocação", mesa: "Mesa" }[id] + " " + n + "%")).join(" + ")} · {chance}% (1 a {chance === 75 ? 3 : chance / 10} no d{faces})</span></Campo>}
            </>}
            <Campo rotulo="Flanqueado">
              <input type="checkbox" checked={confirmada.flanqueado} onChange={(e) => mudarPosicao("flanqueado", e.target.checked)} />
            </Campo>
            {uso?.ataque && (
              <Campo rotulo="Modo">
                <select className="ec-campo" value={modo} onChange={(e) => setModo(e.target.value)}>
                  {MODOS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                </select>
              </Campo>
            )}
            {modoEfetivo && modoEfetivo !== modo && <Campo rotulo="Rola com"><span>{ROTULO_DO_MODO[modoEfetivo]}</span></Campo>}
            {uso?.ataque && !(uso.motor === "afty" && !uso.feitico && alvo?.motor === "afty" && uso.dano) && (
              <Campo rotulo="Resultado do Ataque">
                <select className="ec-campo" value={ditos.acertou == null ? "" : String(ditos.acertou)}
                  onChange={(e) => setDitos((d) => ({ ...d, acertou: e.target.value === "" ? null : e.target.value === "true" }))}>
                  <option value="">Pela Rolagem</option><option value="true">Acertou</option><option value="false">Errou</option>
                </select>
              </Campo>
            )}
            {uso?.tr && (
              <Campo rotulo="Resultado do TR">
                <select className="ec-campo" value={ditos.trResultado ?? ""} onChange={(e) => setDitos((d) => ({ ...d, trResultado: e.target.value || null }))}>
                  <option value="">Pela Rolagem</option><option value="sucesso">Sucesso</option><option value="falha">Falha</option>
                </select>
              </Campo>
            )}
          </>
        )}
        {bloqueio && !avisos.includes(bloqueio) && <Aviso>{bloqueio}</Aviso>}
        {acimaDoLimite.map((a) => <Aviso key={a.tipo}>{avisoAcimaDoLimite(a)}</Aviso>)}
        {erroFicha && <Aviso>{erroFicha}</Aviso>}
        {resultado?.ficha && <ConfirmarNoMapa {...{ atacante, alvoId, uso, resultado, acoes, faces }} nomeAlvo={nome(alvoId)} />}
        {resultado?.partes.length > 0 && <Campo rotulo="Rolagens"><span>{resultado.partes.join(", ")}</span></Campo>}
        {resultado && resultado.passos.map((p) => {
          const temOperacao = p.passo?.resultado?.operacoes?.length > 0;
          const feito = aplicados[p.chave];
          const acao = p.acao === "previa" && temOperacao && !feito
            ? <button type="button" className="afty-botao" onClick={() => aplicar(p)}>Aplicar</button> : null;
          const dito = p.chave === "ataqueContraDefesa" && resultado.dito != null ? (resultado.dito ? "Acertou pela Mesa" : "Errou pela Mesa") : null;
          const estado = feito ?? dito ?? (p.acao === "nada" ? p.aviso ?? "Manual" : null);
          const linha = [ITEM_POR_CHAVE[p.chave]?.rotulo ?? p.chave, ...(p.avisos ?? []), estado].filter(Boolean).join(": ");
          return (
            <div key={p.chave} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ flex: 1, minWidth: 0 }}>{linha}</span>
              {acao}
            </div>
          );
        })}
      </div>
    </Dialogo>
  );
}
