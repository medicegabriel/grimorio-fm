import { useState } from "react";
import { CONDICAO_TEXTOS } from "../../afty/afty-condicoes";
import { TIPOS_DANO } from "../../afty/afty-equipamentos";
import { AFTY_TAMANHOS } from "../../afty/afty-schema";
import { pedidoAcerto, pedidoDano } from "../../afty/ficha/abas-g2/rolagens-acoes";
import { gastaAcao } from "../../afty/ficha/ficha-acoes";
import { saldoParaUso, usandoEmMesa } from "../../afty/ficha/ficha-modo-mesa";
import { rolaTesteDeConcentracao, testeDeConcentracaoPendente } from "../../afty/ficha/ficha-concentracao";
import { aplicaDanoRecebido, preparaDanoRecebido } from "../../afty/ficha/ficha-dano-recebido";
import { rolarDano } from "../../afty/ficha/ficha-rolagem";
import { aplicaCura, defineCondicoes, gastaPe, peTempTotal, registraRolagem } from "../../afty/ficha/ficha-sessao";
import { aprimoramentoFuriaAtivo, lerCombateLutador, nivelFuriaDoLutador } from "./combate";
import { curaSedeSanguinaria } from "./furia-v2";
import { ataqueCorpoACorpoEcl, CUSTO_REVIDE_ECL, executaRevideEcl } from "../ataques";
import { habilidadeLutadorEcl, ID_LUTADOR_ECL } from "./catalogo";
import { CONTEXTOS_LUTADOR } from "./operacoes";

const tem = (derived, chave) => derived.habilidades?.efetivas?.includes(ID_LUTADOR_ECL + chave)
  && !derived.habilidades.inacessiveis?.includes(ID_LUTADOR_ECL + chave);
const custoDisponivel = (s) => saldoParaUso(s, (Number(s.peAtual) || 0) + peTempTotal(s));
const exigeAprimoramento = (id) => ["arremesso_violento", "sede_sanguinaria", "revide"].includes(id);

export default function PassivasLutador({ derived, sessao, onSessao, rolar, poderId = null }) {
  const [chave, setChave] = useState("");
  const [arma, setArma] = useState("");
  const [tr, setTr] = useState("vontade");
  const [manobra, setManobra] = useState("agarrar");
  const [alvos, setAlvos] = useState(1);
  const [tamanhoAlvo, setTamanhoAlvo] = useState("");
  const [alcance, setAlcance] = useState("curto");
  const [tipo, setTipo] = useState("im");
  const [valor, setValor] = useState("");
  const [pe, setPe] = useState(1);
  const [condicao, setCondicao] = useState("");
  const [gatilhoRevide, setGatilhoRevide] = useState(false);
  const nivel = derived.habilidades?.lutadorEcl?.nivel ?? 0;
  const estado = lerCombateLutador(sessao);
  const turno = sessao.especializacaoSessao?.turno ?? sessao.rodada ?? 0;
  const rodada = sessao.rodada ?? 0;
  const opcoes = CONTEXTOS_LUTADOR.filter(([id]) => (!poderId || poderId === id) && tem(derived, id)
    && (id !== "bracos_calejados" || (nivel < 6 && !derived.contextoDsl?.armadura_equipada))
    && (!exigeAprimoramento(id) || aprimoramentoFuriaAtivo(estado, id)));
  if (!opcoes.length) {
    if (!poderId) return null;
    const motivo = exigeAprimoramento(poderId)
      ? "Requer Aprimoramento Ativo" : "Indisponível nas Condições Atuais";
    return <p className="afty-rotulo">{motivo}</p>;
  }
  const ativa = opcoes.some(([id]) => id === chave) ? chave : opcoes[0][0];
  const poder = habilidadeLutadorEcl(ID_LUTADOR_ECL + ativa);
  const entradas = derived.dano?.entradas ?? [];
  const linhas = ativa === "quebrando_tudo" ? entradas.filter((e) => e.fonte === "arma")
    : ativa === "revide" ? entradas.filter(ataqueCorpoACorpoEcl) : entradas;
  const chaveArma = (e) => e.chaveArma ?? e.id;
  const linha = linhas.find((e) => chaveArma(e) === arma) ?? linhas[0];
  const teste = (base, bonus = 0, nome = poder.nome) => base && rolar({
    tipo: "teste", rotulo: nome, bonus: (base.bonus ?? base.executar) + bonus, dados: base.dadosExtras, margem: base.margemCritico,
  });
  const publica = (mudanca) => onSessao((atual) => {
    const anterior = lerCombateLutador(atual);
    return mudanca(atual, anterior);
  });
  const movimento = custoDisponivel(sessao) > 0 ? gastaAcao(sessao, derived, "movimento").erro : true;
  const dado = (faces, dados = 1, tipoDano = linha?.tipoDano ?? "im") => ({
    nome: poder.nome, dados, faces, tipoDano, fixo: 0, multiplica: true, momento: "durante",
  });

  let campos = null;
  if (["finta_melhorada", "quebrando_tudo"].includes(ativa)) {
    campos = <>
      <label className="afty-rotulo">{ativa === "quebrando_tudo" ? "Objeto improvisado" : "Ataque"}
        <select className="afty-campo" value={linha ? chaveArma(linha) : ""} onChange={(e) => setArma(e.target.value)}>
          {linhas.map((e) => <option key={chaveArma(e)} value={chaveArma(e)}>{e.nome}</option>)}
        </select>
      </label>
      {ativa === "quebrando_tudo" ? <button type="button" className="afty-botao" disabled={!linha}
        aria-pressed={!!linha && estado.objetoImprovisado === chaveArma(linha)}
        onClick={() => publica((s, anterior) => ({ ...s, lutadorEcl: { ...anterior,
          objetoImprovisado: anterior.objetoImprovisado === chaveArma(linha) ? null : chaveArma(linha),
        } }))}>{linha && estado.objetoImprovisado === chaveArma(linha) ? "Soltar Objeto" : "Apanhar Objeto"}</button>
        : <button type="button" className="afty-botao" disabled={!linha}
          onClick={() => rolar({ ...pedidoDano(linha, "normal"), rotulo: poder.nome, grupos: [...linha.gruposDano, dado(6)] })}>Rolar Dano</button>}
    </>;
  } else if (["bracos_calejados", "sarado"].includes(ativa)) {
    const id = ativa === "sarado" ? "persuasao" : "acrobacia";
    const base = derived.testes.pericias.find((p) => p.id === id);
    campos = <button type="button" className="afty-botao" disabled={!base}
      onClick={() => teste(base, derived.mods.forca - (derived.mods[base.atributo] ?? 0))}>
      {ativa === "sarado" ? "Persuasão" : "Acrobacia"} · Força
    </button>;
  } else if (["convencido", "determinacao_da_dor"].includes(ativa)) {
    const base = derived.testes.resistencias.find((r) => r.value === (ativa === "convencido" ? tr : "vontade"));
    campos = <>
      {ativa === "convencido" && <label className="afty-rotulo">Resistência
        <select className="afty-campo" value={tr} onChange={(e) => setTr(e.target.value)}>
          {derived.testes.resistencias.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </label>}
      <button type="button" className="afty-botao" disabled={!base} onClick={() => {
        if (ativa === "determinacao_da_dor" && testeDeConcentracaoPendente(sessao)) {
          const opId = crypto.randomUUID();
          const valores = [];
          publica((s) => {
            let indice = 0;
            return rolaTesteDeConcentracao(s, derived, {
              resistencia: "vontade", bonusExtra: 3, opId, rng: () => (valores[indice++] ??= Math.random()),
            }).sessao;
          });
        } else teste(base, 3);
      }}>Rolar {base?.label} +3</button>
      {ativa === "determinacao_da_dor" && <button type="button" className="afty-botao"
        onClick={() => publica((s, anterior) => ({ ...s, lutadorEcl: { ...anterior, determinacaoAte: turno + 1 } }))}>
        {estado.determinacaoAte >= turno ? "Limite de PE de Feitiços +2" : "Registrar dano hostil"}
      </button>}
    </>;
  } else if (ativa === "supersticao") {
    const entrada = { total: Number(valor), tipo, fonte: "feitico" };
    const previsao = Number(valor) > 0 ? preparaDanoRecebido(derived, entrada) : null;
    campos = <>
      <label className="afty-rotulo">Tipo
        <select className="afty-campo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          {Object.entries(TIPOS_DANO).filter(([id]) => id !== "alma").map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
        </select>
      </label>
      <label className="afty-rotulo">Dano
        <input className="afty-campo w-20" type="number" min={1} value={valor} onChange={(e) => setValor(e.target.value)} />
      </label>
      <button type="button" className="afty-botao" disabled={!previsao?.ok} onClick={() => {
        const opId = crypto.randomUUID();
        publica((s) => aplicaDanoRecebido(s, derived, entrada, { opId }).sessao);
      }}>{previsao?.ok ? `Aplicar ${previsao.calculo.final} de dano` : "Aplicar Dano"}</button>
    </>;
  } else if (ativa === "a_arte_da_alavanca") {
    const tamanho = AFTY_TAMANHOS.findIndex((t) => t.value === derived.tamanho);
    const efetivo = AFTY_TAMANHOS[Math.min(AFTY_TAMANHOS.length - 1, tamanho + 1)];
    const opcoesManobra = derived.testes.manobras.filter((m) => ["agarrar", "derrubar", "empurrar"].includes(m.id));
    campos = <>
      <label className="afty-rotulo">Manobra
        <select className="afty-campo" value={manobra} onChange={(e) => setManobra(e.target.value)}>
          {opcoesManobra.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </select>
      </label>
      <output className="afty-rotulo" aria-label="Tamanho para a manobra">{efetivo.label}</output>
      <button type="button" className="afty-botao" onClick={() => teste(opcoesManobra.find((m) => m.id === manobra))}>Rolar Manobra</button>
    </>;
  } else if (ativa === "dominio_do_clinche" || ativa === "seja_agua") {
    const controleDuplo = tem(derived, "dominio_do_clinche_controle_duplo");
    const tamanho = AFTY_TAMANHOS.find((t) => t.value === derived.tamanho);
    const maiorAlvo = AFTY_TAMANHOS.find((t) => t.value === (tamanhoAlvo || derived.tamanho));
    const tamanhoValido = maiorAlvo?.passo <= tamanho?.passo;
    campos = <>
      {ativa === "dominio_do_clinche" && controleDuplo && <label className="afty-rotulo">Alvos agarrados
        <select className="afty-campo" value={alvos} onChange={(e) => setAlvos(Number(e.target.value))}>
          <option value={1}>1</option><option value={2}>2</option>
        </select>
      </label>}
      {ativa === "dominio_do_clinche" && <label className="afty-rotulo">{controleDuplo && alvos === 2 ? "Tamanho do maior alvo" : "Tamanho do alvo"}
        <select className="afty-campo" value={maiorAlvo?.value ?? ""} onChange={(e) => setTamanhoAlvo(e.target.value)}>
          {AFTY_TAMANHOS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>}
      {ativa === "dominio_do_clinche" && !tamanhoValido ? <output role="status" className="afty-rotulo">Alvo maior que o Lutador</output>
        : <output className="afty-rotulo" aria-label="Deslocamento disponível">
          {derived.movimento / (ativa === "dominio_do_clinche" && controleDuplo && alvos === 2 ? 2 : 1)} m
        </output>}
    </>;
  } else if (["punhos_de_demolicao", "punhos_da_ruina"].includes(ativa)) {
    const basico = entradas.find((e) => e.id === "basico");
    campos = <button type="button" className="afty-botao" disabled={!basico} onClick={() => {
      const pedido = pedidoDano(basico, "normal");
      const grupos = ativa === "punhos_de_demolicao"
        ? pedido.grupos.map((g, i) => i === 0 ? { ...g, multiplicadorFinal: 2 * (g.multiplicadorFinal ?? 1) } : g)
        : [...pedido.grupos, { ...dado(6, 0, basico.tipoDano ?? "im"), fixo: nivel, multiplica: false }];
      rolar({ ...pedido, rotulo: poder.nome, grupos });
    }}>Rolar Dano Desarmado</button>;
  } else if (ativa === "arremesso_violento") {
    campos = <>
      <label className="afty-rotulo">Alcance da arma
        <select className="afty-campo" value={alcance} onChange={(e) => setAlcance(e.target.value)}>
          <option value="curto">Curto</option><option value="medio">Médio</option><option value="longo">Longo</option><option value="sem">Sem Alcance</option>
        </select>
      </label>
      {alcance === "sem" ? <button type="button" className="afty-botao" onClick={() => {
        const base = derived.testes.ataques.find((t) => t.id === "distancia");
        teste(base, -2);
      }}>Rolar Arremesso −2</button> : <output className="afty-rotulo">{alcance === "curto" ? "Médio" : "Longo"}</output>}
    </>;
  } else if (ativa === "sede_sanguinaria") {
    const cura = curaSedeSanguinaria(nivelFuriaDoLutador(derived));
    campos = <button type="button" className="afty-botao" disabled={estado.sedeRodada === rodada || sessao.vital?.estado === "morto"}
      onClick={() => publica((s, anterior) => {
        if (anterior.sedeRodada === s.rodada || !aprimoramentoFuriaAtivo(anterior, ativa) || s.vital?.estado === "morto") return s;
        return { ...aplicaCura(s, cura, derived.hp), peAtual: Math.max(s.peAtual, Math.min(derived.pe, s.peAtual + 2)),
          lutadorEcl: { ...anterior, sedeRodada: s.rodada } };
      })}>Recuperar {cura} PV e 2 PE</button>;
  } else if (ativa === "revide") {
    const transicao = (s) => executaRevideEcl(s, derived, linha, gatilhoRevide);
    campos = <>
      <label className="afty-rotulo" title="O ataque que causou o dano não pode ter sido outro Revide">
        <input type="checkbox" checked={gatilhoRevide} onChange={(e) => setGatilhoRevide(e.target.checked)} />
        Dano corpo a corpo de agressor ao alcance, sem Revide
      </label>
      <label className="afty-rotulo">Ataque
        <select className="afty-campo" value={linha ? chaveArma(linha) : ""} onChange={(e) => setArma(e.target.value)}>
          {linhas.map((e) => <option key={chaveArma(e)} value={chaveArma(e)}>{e.nome}</option>)}
        </select>
      </label>
      <button type="button" className="afty-botao" disabled={transicao(sessao) === sessao}
        onClick={() => {
          rolar({ ...pedidoAcerto(linha), rotulo: "Revide" }, transicao);
          setGatilhoRevide(false);
        }}>Revide · {CUSTO_REVIDE_ECL} PE · Reação</button>
    </>;
  } else if (ativa === "golpe_concentrado") {
    const faces = tem(derived, "o_ultimo_ensinamento") ? 12 : tem(derived, "harmonia_do_dojo") ? 10 : 8;
    campos = <>
      {!estado.golpeConcentrado && <button type="button" className="afty-botao" disabled={!!movimento || custoDisponivel(sessao) < 2}
        onClick={() => publica((s, anterior) => {
          if (anterior.golpeConcentrado || custoDisponivel(s) < 2) return s;
          const gasta = gastaAcao(s, derived, "movimento");
          return gasta.erro ? s : { ...gastaPe(gasta.sessao, 2),
            lutadorEcl: { ...anterior, golpeConcentrado: true, golpeConcentradoDisponivel: true } };
        })}>Ativar Golpe Concentrado · 2 PE</button>}
      {estado.golpeConcentrado && <>
        <output className="afty-rotulo">Primeiro Acerto · +1d{faces}</output>
        {usandoEmMesa(sessao) && estado.golpeConcentradoDisponivel === false && <button type="button" className="afty-botao"
          onClick={() => publica((s, anterior) => ({ ...s, lutadorEcl: { ...anterior, golpeConcentradoDisponivel: true } }))}>
          Preparar Próximo Acerto
        </button>}
        {usandoEmMesa(sessao) && <button type="button" className="afty-botao"
          onClick={() => publica((s, anterior) => ({ ...s, lutadorEcl: { ...anterior, golpeConcentrado: false } }))}>
          Encerrar Golpe Concentrado
        </button>}
      </>}
    </>;
  } else if (ativa === "controlar_a_respiracao") {
    const ultimo = tem(derived, "o_ultimo_ensinamento") && !estado.ultimoEnsinamento;
    const opcoesCondicao = tem(derived, "harmonia_do_dojo") ? (sessao.condicoes ?? []).map((c, i) => ({
      i: String(i), nome: typeof c === "string" ? c : c.nome,
    })).filter(({ nome }) => ["fisica", "movimento", "incapacitacao"].includes(CONDICAO_TEXTOS[nome]?.grupo)) : [];
    const remove = pe >= 2 ? opcoesCondicao.find((c) => c.i === condicao) : null;
    campos = <>
      <label className="afty-rotulo">PE
        <select className="afty-campo" value={pe} onChange={(e) => setPe(Number(e.target.value))}>
          {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      {!!opcoesCondicao.length && pe >= 2 && <label className="afty-rotulo">Condição física autorizada
        <select className="afty-campo" value={condicao} onChange={(e) => setCondicao(e.target.value)}>
          <option value="">Manter</option>
          {opcoesCondicao.map(({ i, nome }) => <option key={i} value={i}>{nome}</option>)}
        </select>
      </label>}
      <button type="button" className="afty-botao" disabled={!!movimento || custoDisponivel(sessao) < pe}
        onClick={() => {
          const r = rolarDano({ tom: "cura", rotulo: poder.nome, dados: 2 * (pe - (remove ? 2 : 0)), faces: 8 });
          publica((s, anterior) => {
            if (custoDisponivel(s) < pe) return s;
            const gasta = gastaAcao(s, derived, "movimento");
            if (gasta.erro) return s;
            const bonus = ultimo && !anterior.ultimoEnsinamento ? 25 : 0;
            const registra = bonus ? { ...r, total: r.total + bonus, fixo: r.fixo + bonus, formula: `${r.formula} + 25` } : r;
            let nova = aplicaCura(registraRolagem(gastaPe(gasta.sessao, pe), registra), registra.total, derived.hp);
            if (remove) nova = defineCondicoes(nova, nova.condicoes.filter((c, i) => String(i) !== remove.i));
            return { ...nova, lutadorEcl: { ...anterior, ultimoEnsinamento: !!bonus || anterior.ultimoEnsinamento } };
          });
        }}>{remove ? "Encerrar Condição" : "Recuperar PV"}</button>
    </>;
  }

  if (poderId) return <div className="flex flex-wrap items-end gap-2">{campos}</div>;

  return <details className="space-y-2" title={poder?.descricao}>
    <summary className="afty-rotulo cursor-pointer">Efeitos situacionais</summary>
    <div className="flex flex-wrap items-end gap-2">
      <label className="afty-rotulo">Situação
        <select className="afty-campo" value={ativa} onChange={(e) => setChave(e.target.value)}>
          {opcoes.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      {campos}
    </div>
  </details>;
}
