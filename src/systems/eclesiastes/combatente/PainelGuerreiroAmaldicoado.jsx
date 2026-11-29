import { useState } from "react";
import { motivoDaRecusa, prepararRolagem } from "../../afty/ficha/abas-g2/rolagem-g2";
import { aplicaEfeitoGuerreiroComAlvo, aplicaEfeitoProprioGuerreiro, podeAplicarEfeitoGuerreiro } from "./impacto";
import { combateCombatente, temPoderCombatente } from "./combate";
import {
  fontesConjuracaoCombatente, feiticosDeGuerreiroAmaldicoado, marcaRolagemConjuracaoGuerreiro,
  podeConjurarComoGuerreiro, preparaApararTecnica, preparaConjuracaoGuerreiro,
  resultadoApararTecnica, rolagensConjuracaoGuerreiro,
} from "./guerreiro";

const resultadoAparar = { refletiu: "Técnica refletida", resistiu: "TR bem-sucedido", falhou: "TR falhou" };

function AplicarFeitico({ ativo, indice, origem, derived, sessao, onSessao, onOperacaoAlvo, nomeOrigem }) {
  const [alcance, setAlcance] = useState(false);
  const [efeitoTR, setEfeitoTR] = useState("");
  const [aparar, setAparar] = useState(false);
  const [cobertura, setCobertura] = useState("");
  const [camuflagem, setCamuflagem] = useState("");
  const [d10, setD10] = useState("");
  const [erro, setErro] = useState(null);
  const externo = origem === "ataque" && !!onOperacaoAlvo;
  const meta = ativo.f.resolucaoGuerreiro;
  const aplicado = ativo.registro.aplicadas?.[indice];
  if (aplicado) return <output className="text-sm">{aplicado}</output>;
  if ((!externo && origem !== "preparacao") || !podeAplicarEfeitoGuerreiro(sessao, derived, origem, indice)) return null;
  const alvoId = ativo.registro.alvoId;
  return <div className="flex flex-wrap items-center gap-2 text-xs">
    {externo && <label><input type="checkbox" checked={alcance} onChange={(e) => setAlcance(e.target.checked)} /> Alvo em alcance</label>}
    {externo && meta.ataque && <>
      <label>Cobertura <select className="afty-input" value={cobertura} onChange={(e) => setCobertura(e.target.value)}>
        <option value="">Sem cobertura</option><option value="meia">Meia</option><option value="tres_quartos">Três quartos</option>
        <option value="total">Total</option>
      </select></label>
      <label>Camuflagem <select className="afty-input" value={camuflagem} onChange={(e) => setCamuflagem(e.target.value)}>
        <option value="">Sem camuflagem</option><option value="leve">Leve</option><option value="total">Total</option>
      </select></label>
      {camuflagem && <label>d10 <input className="afty-input w-16" type="number" min="1" max="10" value={d10}
        onChange={(e) => setD10(e.target.value)} /></label>}
    </>}
    {externo && meta.resistenciaId && <>
      <label>Sucesso no TR
        <select className="afty-input" value={efeitoTR} onChange={(e) => setEfeitoTR(e.target.value)}>
          <option value="">Escolha conforme o Feitiço</option>
          <option value="metade">Reduz à metade</option>
          <option value="anula">Anula</option>
          <option value="nenhum">Mantém o dano</option>
        </select>
      </label>
      <label><input type="checkbox" checked={aparar} onChange={(e) => setAparar(e.target.checked)} /> Aparar Técnica se o alvo falhar e tiver o poder</label>
    </>}
    <button type="button" className="afty-botao"
      disabled={externo && (!alcance || (meta.resistenciaId && !efeitoTR)
        || (camuflagem && (!Number.isInteger(Number(d10)) || Number(d10) < 1 || Number(d10) > 10)))}
      onClick={() => {
        if (!externo) {
          onSessao((s) => aplicaEfeitoProprioGuerreiro(s, derived, indice).sessao);
          return;
        }
        const r = onOperacaoAlvo(alvoId, (s, d, sa, da) => aplicaEfeitoGuerreiroComAlvo(s, d, sa, da, {
          indice, alvoId, emAlcance: alcance, efeitoTR, aparar, nomeOrigem,
          cobertura: cobertura || null, camuflagem: camuflagem || null, camuflagemD10: Number(d10),
        }));
        setErro(r?.erro ?? null);
      }}>{externo ? "Aplicar ao alvo" : "Aplicar em si"}</button>
    {erro && <span role="alert">{erro}</span>}
  </div>;
}

export default function PainelGuerreiroAmaldicoado({ derived, sessao, onSessao, rolar, arma, onOperacaoAlvo, nomeOrigem }) {
  const [escolhidos, setEscolhidos] = useState({});
  const [tr, setTr] = useState("");
  const [cd, setCd] = useState("");
  const [fonte, setFonte] = useState("");
  const [feiticoFogo, setFeiticoFogo] = useState("");
  const estado = combateCombatente(sessao);
  const tem = (ref) => temPoderCombatente(derived, ref);
  if (!tem("c135")) return null;
  const feiticos = derived.feiticos?.lista ?? [];
  const fontesFogo = feiticos.filter((f) => f.nivel != null && !f.bloqueado && !f.bloqueiosDeConjuracao?.length);
  const fogo = fontesFogo.find((f) => f.id === feiticoFogo);
  const dadosAparar = { cd: cd === "" ? NaN : Number(cd), tr: tr === "" ? NaN : Number(tr), fonte };
  const aparar = tem("c174") ? preparaApararTecnica(sessao, derived, arma, dadosAparar) : null;
  const aplicarAparar = () => {
    if (!aparar?.pedido) return;
    const rolagem = rolar(aparar.pedido);
    if (!rolagem) return;
    onSessao((s) => {
      const proxima = preparaApararTecnica(s, derived, arma, dadosAparar);
      if (proxima.erro) return s;
      return { ...proxima.sessao, combatenteEcl: { ...combateCombatente(proxima.sessao),
        aparouTecnica: {
          resultado: resultadoApararTecnica(rolagem.total, dadosAparar.cd),
          total: rolagem.total, cd: dadosAparar.cd, fonte: proxima.fonte,
        },
      } };
    });
  };
  return (
    <div className="space-y-2">
      {Object.entries(fontesConjuracaoCombatente).map(([origem, { nome }]) => {
        const ativa = rolagensConjuracaoGuerreiro(sessao, derived, origem);
        if (ativa) return (
          <div key={origem} className="flex flex-wrap items-center gap-2 text-sm">
            <span>{ativa.f.nome} · {ativa.registro.alvo ?? "alcance próprio"}</span>
            {ativa.rolagens.map(({ id, nome: label, pedido }) => {
              const usada = ativa.registro.rolagens?.[id];
              const motivo = motivoDaRecusa(prepararRolagem(pedido, { sessao, derived }), pedido);
              const exigeAcerto = pedido.tipo === "dano" && pedido.tom !== "cura" && !!ativa.f.acertoFeitico;
              const acerto = (sessao.log ?? []).find((r) => r.id === ativa.registro.rolagens?.acerto);
              const rola = () => {
                const critico = exigeAcerto && acerto?.critico;
                const r = rolar(critico ? { ...pedido, modoDano: "critico" } : pedido);
                if (r) onSessao((s) => marcaRolagemConjuracaoGuerreiro(s, origem, ativa.f.id, id, r.id));
              };
              return <div key={id} className="flex flex-wrap items-center gap-2">
                <button type="button" className="afty-botao" title={motivo ?? undefined}
                  disabled={!!usada || !!motivo || (exigeAcerto && !acerto)}
                  onClick={rola}>{label}{usada ? " · rolado" : ""}</button>
                {usada && <AplicarFeitico ativo={ativa} indice={id} origem={origem} derived={derived} sessao={sessao}
                  onSessao={onSessao} onOperacaoAlvo={onOperacaoAlvo} nomeOrigem={nomeOrigem} />}
              </div>;
            })}
          </div>
        );
        if (!podeConjurarComoGuerreiro(sessao, derived, origem)) return null;
        const lista = feiticosDeGuerreiroAmaldicoado(feiticos, origem);
        const id = escolhidos[origem] ?? "";
        const preparo = preparaConjuracaoGuerreiro(sessao, derived, origem, id);
        return <div key={origem} className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm">{nome}
            <select className="afty-input" value={id} onChange={(e) => setEscolhidos((s) => ({ ...s, [origem]: e.target.value }))}>
              <option value="">{lista.length ? "Escolher feitiço" : "Nenhum feitiço elegível"}</option>
              {lista.map((f) => <option key={f.id} value={f.id}>{f.nome} · {f.custoPE} PE</option>)}
            </select>
          </label>
          <button type="button" className="afty-botao" disabled={!!preparo.erro} title={preparo.erro}
            onClick={() => onSessao((s) => preparaConjuracaoGuerreiro(s, derived, origem, id).sessao ?? s)}>
            {origem === "ataque" ? "Conjurar sobre " + estado.ataqueAmaldicoado.alvo : "Conjurar em si"}
          </button>
        </div>;
      })}
      {aparar && (estado.aparouTecnica ? (
        typeof estado.aparouTecnica === "object" && <output className="text-sm">
          {resultadoAparar[estado.aparouTecnica.resultado]} · {estado.aparouTecnica.fonte} · {estado.aparouTecnica.total} contra CD {estado.aparouTecnica.cd}
        </output>
      ) : <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1 text-sm">Fonte da técnica
          <input className="afty-input" value={fonte} onChange={(e) => setFonte(e.target.value)} maxLength={120} />
        </label>
        <label className="flex items-center gap-1 text-sm">CD da técnica
          <input className="afty-input w-20" type="number" min="1" step="1" value={cd} onChange={(e) => setCd(e.target.value)} />
        </label>
        <label className="flex items-center gap-1 text-sm">Resultado do TR
          <input className="afty-input w-20" type="number" step="1" value={tr} onChange={(e) => setTr(e.target.value)} />
        </label>
        <button type="button" className="afty-botao" disabled={!!aparar.erro} title={aparar.erro}
          onClick={aplicarAparar}>Aparar Técnica · 2 PE</button>
      </div>)}
      {fontesFogo.length > 0 && <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm">Feitiço conjurado
          <select className="afty-input" value={feiticoFogo} onChange={(e) => setFeiticoFogo(e.target.value)}>
            <option value="">Escolher feitiço</option>
            {fontesFogo.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
          </select>
        </label>
        <button type="button" className="afty-botao" disabled={!fogo}
          onClick={() => onSessao((s) => ({ ...s, combatenteEcl: { ...combateCombatente(s),
            fogoAco: { nivel: fogo.nivel, expira: s.rodada + 1 },
          } }))}>Registrar Fogo e Aço</button>
      </div>}
    </div>
  );
}
