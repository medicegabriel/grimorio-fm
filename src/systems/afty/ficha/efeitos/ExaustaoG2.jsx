/* ============================================================
   EXAUSTÃO DESDE ZERO (fechamento funcional do G2, 2026-10-20)
   ============================================================
   O G2 só mostra o cartão de Exaustão quando o nível já é maior que zero, e o jogador precisava da Apresentação Anterior para começar o contador.
   Este é o acesso discreto: um botão pequeno nos Ativos (e no painel compacto) que abre um painel flutuante com o nível, os passos e o Zerar.

   ⚠ ABRIR O CONTROLE NÃO MUDA O CONTADOR. O nível é da SESSÃO (`sessao.exaustao`, inteiro de 0 a 6, com as penalidades de `afty-exaustao.js`) e não é a
   Exaustão de Técnica (`exaustaoTecnica`), que a virada entrega uma vez só. Os passos agem sobre o valor de AGORA.
   ============================================================ */
import React, { useCallback, useState } from "react";
import { Minus, Plus, Gauge } from "lucide-react";
import { Flutuante } from "./pecas";
import { nivelDeExaustao, EXAUSTAO_MAXIMA } from "./exaustao-logica";
import { fadigaEclDe, limiteFadigaEcl } from "../ficha-sessao";

export function AcessoAExaustao({ g, m, onde = "completa" }) {
  const [ancora, setAncora] = useState(null);
  /* O `Flutuante` refaz o foco quando o `onFechar` muda: ele tem de ser estável. */
  const fechar = useCallback(() => setAncora(null), []);
  const n = nivelDeExaustao(m.sessao);
  // Só a ficha do Eclesiastes tem o contador de Fadiga (autor, 2026-11-29). Ele mora junto da Exaustão em que se converte.
  const eclesiastes = !!m.derived?.eclesiastes;
  const fadiga = eclesiastes ? fadigaEclDe(m.sessao) : 0;
  const limite = eclesiastes ? limiteFadigaEcl(m.derived.maestria) : 0;
  const nome = eclesiastes ? "Exaustão e Fadiga" : "Exaustão";
  return (
    <>
      <button type="button" className={onde === "compacta" ? "m-botao c2-exaustao" : "m-botao x-exaustao"} aria-haspopup="dialog" aria-expanded={!!ancora}
        data-acesso-exaustao={onde} aria-label={`Exaustão, nível ${n}${eclesiastes ? `, Fadiga ${fadiga}` : ""}`} title={nome}
        onClick={(e) => setAncora((a) => (a ? null : e.currentTarget))}>
        <Gauge aria-hidden="true" />{onde === "compacta" ? null : "Exaustão"}{n > 0 && <b data-exaustao-nivel>{n}</b>}
        {fadiga > 0 && <span data-fadiga-nivel>{onde === "compacta" ? "F" : "Fadiga"} <b>{fadiga}</b></span>}
      </button>
      {ancora && (
        <Flutuante ancora={ancora} onFechar={fechar} largura={260} rotulo={eclesiastes ? nome : "Nível de Exaustão"}>
          <div className="x-ctrl" data-painel-exaustao>
            <span className="x-ctrl-nome">Nível de Exaustão</span>
            <span className="m-passos">
              <button type="button" className="m-passo" aria-label="Exaustão menos 1" disabled={n === 0} onClick={() => g.acoes.exaustaoMais(-1)} data-exaustao-menos><Minus aria-hidden="true" /></button>
              <span className="m-passos-valor" aria-live="polite" data-exaustao-valor={n}>{n}</span>
              <button type="button" className="m-passo" aria-label="Exaustão mais 1" disabled={n >= EXAUSTAO_MAXIMA} onClick={() => g.acoes.exaustaoMais(1)} data-exaustao-mais><Plus aria-hidden="true" /></button>
            </span>
            <button type="button" className="m-link" disabled={n === 0} onClick={() => g.acoes.exaustao(0)} data-exaustao-zerar>Zerar</button>
            {eclesiastes && (
              <>
                <span className="x-ctrl-nome">Fadiga</span>
                <span className="m-passos">
                  <button type="button" className="m-passo" aria-label="Fadiga menos 1" disabled={fadiga === 0} onClick={() => g.acoes.fadigaMais(-1)} data-fadiga-menos><Minus aria-hidden="true" /></button>
                  <span className="m-passos-valor" aria-live="polite" data-fadiga-valor={fadiga} title={`Vira 1 Exaustão em ${limite}`}>{fadiga}/{limite}</span>
                  <button type="button" className="m-passo" aria-label="Fadiga mais 1" onClick={() => g.acoes.fadigaMais(1)} data-fadiga-mais><Plus aria-hidden="true" /></button>
                </span>
              </>
            )}
          </div>
        </Flutuante>
      )}
    </>
  );
}
