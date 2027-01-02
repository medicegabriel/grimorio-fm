import { pedidoFeitico } from "../../afty/ficha/abas-g2/rolagens-acoes";
import { combateCombatente } from "./combate";
import { conjuraGolpePessoal, consomeElementoGolpePessoal, ELEMENTOS_PESSOAIS, feiticosDoGolpePessoal } from "./golpe-pessoal";

export default function GolpePessoalNaArma({ golpe, arma, derived, sessao, onSessao, rolar }) {
  const noMesmoGolpe = (s, aplicar) => combateCombatente(s).golpeEmCurso === golpe ? aplicar(s) : s;
  const feitico = golpe.propriedades.conjurador && feiticosDoGolpePessoal(derived).find((f) => f.id === golpe.feiticoId);
  const conjurar = (s) => noMesmoGolpe(s, (atual) => conjuraGolpePessoal(atual, derived, feitico?.id));
  const rolarFeitico = () => {
    const rolagens = feitico.rolagens.filter((r) => !r.continuacao);
    if (!rolagens.length) {
      onSessao(conjurar);
      return;
    }
    const primeira = rolar(pedidoFeitico(feitico, rolagens[0], 0, rolagens.length), conjurar);
    if (primeira) rolagens.slice(1).forEach((r, i) => rolar(pedidoFeitico(feitico, r, i + 1, rolagens.length)));
  };

  return <>
    {Object.entries(ELEMENTOS_PESSOAIS).filter(([id]) => Number(golpe.elementos?.[id]) > 0)
      .map(([id, nome]) => <button type="button" key={id} className="afty-botao" disabled={golpe.elementosRolados?.includes(id)}
        onClick={() => rolar({ tipo: "dano", rotulo: `${arma.nome} · Elemental · ${nome}`, dados: Number(golpe.elementos[id]),
          grupos: [{ dados: Number(golpe.elementos[id]), faces: 12, momento: "apos", multiplica: false, fixoPorMaximo: golpe.impacto }],
          faces: 12, golpePessoal: { tipoDano: id } }, (s) => noMesmoGolpe(s, (atual) => consomeElementoGolpePessoal(atual, id)))}>{nome} · Elemental</button>)}
    {feitico && <button type="button" className="afty-botao" disabled={conjurar(sessao) === sessao}
      onClick={rolarFeitico}>{feitico.nome} · {feitico.custoPE} PE</button>}
  </>;
}
