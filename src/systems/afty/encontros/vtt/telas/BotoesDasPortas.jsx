import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DoorClosed, DoorOpen } from "lucide-react";

import { celulaDe, ladoDoToken } from "./geometria.js";
import { LIGAR_DE, lugarDasPortas } from "./lugar-das-portas.js";
import { faixaDoToken, marcasDoToken } from "./medidas-do-token.js";
import { aroDeste } from "./retrato-do-token.js";

/* VTT dos Encontros, o BOTÃO NA PORTA (revisão visual, etapa 14B, 2026-12-24): uma camada de botões entre o palco e as ilhas.

   A conta do lugar é de ./lugar-das-portas.js e roda a cada quadro que o desenhista pinta (`pintarRef.current`), porque em Seguir
   Token a câmera anda dentro do desenho sem avisar ninguém. A posição vai direto ao elemento. O React só renderiza quando muda
   QUEM aparece: porta que some, que se junta a outra ou que vai para a ilha. */

const SEM_ARRANJO = Object.freeze({ botoes: [], fora: [], naIlha: [] });
const quemAparece = ({ botoes, fora, naIlha }) => JSON.stringify([botoes.map((b) => b.ids), fora, naIlha]);
const ESPERA_DA_VISTA = 6000; // ms: a vista que não chegou não deixa a porta presa

/* O retângulo que um token toma na tela, com o aro, os anéis, a ponta, a Vida e o nome. O nome que só o mouse acende não conta. */
function caixaDoToken(t, { camera, celula, vez, selecao }) {
  const { z } = camera.estado;
  const { x, y } = camera.paraTela(t.x, t.y);
  const d = ladoDoToken(t, celula) * z;
  const foco = { fora: aroDeste(t, d).fora, vez: t.id === vez, selecionado: selecao.includes(t.id) };
  const { topo } = marcasDoToken({ d, ...foco });
  const { baixo, lados } = faixaDoToken({ d, casa: celula * z, nome: t.nome, vida: t.vida, abatido: t.abatido, ...foco });
  return { left: x - lados, right: x + lados, top: y - topo, bottom: y + baixo };
}

/* Põe cada botão no lugar da conta. Afastado, um traço o liga à porta. */
function escrever({ botoes }, elementos) {
  for (const b of botoes) {
    const el = elementos.get(b.ids.join("|"));
    if (!el) continue;
    el.style.transform = `translate(${b.x}px, ${b.y}px)`;
    const [dx, dy] = [b.de.x - b.x, b.de.y - b.y];
    const longe = Math.hypot(dx, dy);
    el.firstElementChild.style.cssText = longe - el.lastElementChild.offsetWidth / 2 > LIGAR_DE ? `width:${longe}px;transform:rotate(${Math.atan2(dy, dx)}rad)` : "display:none";
  }
}

/* A ordem da lista é a do lado e a do número, sem a ação, para a porta que abriu não trocar de lugar. */
const naLista = (p) => p.nome.replace(/^\S+ Porta( \d+)?(.*)$/, "$2$1");

function Lista({ portas, aoFechar, botao }) {
  const ref = useRef(null);
  const devolver = useRef(null);
  useLayoutEffect(() => {
    devolver.current = document.activeElement;
    /* Para baixo ou para cima, onde houver mais lugar entre a barra e o pé do mapa, e sem passar dos lados. O resto rola. */
    const el = ref.current;
    const mapa = el.closest(".vtt").getBoundingClientRect();
    const barra = el.closest(".vtt").querySelector(".vtt-cima")?.getBoundingClientRect();
    const dono = el.parentElement.getBoundingClientRect();
    const abaixo = mapa.bottom - dono.bottom - 16;
    const acima = dono.top - Math.max(mapa.top, barra?.bottom ?? 0) - 16;
    const sobe = el.offsetHeight > abaixo && acima > abaixo;
    el.dataset.lado = sobe ? "cima" : "baixo";
    el.style.maxHeight = `${Math.max(sobe ? acima : abaixo, 96)}px`;
    const { left, right } = el.getBoundingClientRect();
    el.style.marginLeft = `${Math.max(mapa.left + 12 - left, 0) - Math.max(right - mapa.right + 12, 0)}px`;
    el.querySelector("button")?.focus({ preventScroll: true });
    const fora = (e) => { if (!ref.current?.parentElement.contains(e.target)) aoFechar(); };
    document.addEventListener("pointerdown", fora, true);
    return () => document.removeEventListener("pointerdown", fora, true);
  }, [aoFechar]);
  return (
    <div ref={ref} className="vtt-portas-lista" role="group" aria-label="Portas" onKeyDown={(e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      aoFechar();
      devolver.current?.focus({ preventScroll: true });
    }}>
      {[...portas].sort((p, q) => naLista(p).localeCompare(naLista(q), "pt-BR", { numeric: true })).map((p) => botao(p, { comNome: true }))}
    </div>
  );
}

export default function BotoesDasPortas({ portas, aoAcionar, camera, cena, tokens, vez, selecao, toque, ilhasRef, pintarRef, palcoRef, lugarNaIlha, aoPrecisarDaIlha, mostrar }) {
  const [arranjo, setArranjo] = useState(SEM_ARRANJO);
  const [aberta, setAberta] = useState(null); // os ids do grupo com a lista aberta
  const [pendentes, setPendentes] = useState({}); // por id, o estado da porta quando o pedido saiu
  const camada = useRef(null);
  const elementos = useRef(new Map());
  const conta = useRef(SEM_ARRANJO);
  const lugares = useRef({});
  const comFoco = useRef(null);

  useLayoutEffect(() => {
    const celula = celulaDe(cena);
    let feito = null;
    const contar = () => {
      const { x, y, z } = camera.estado;
      const tela = camera.tamanho();
      const agora = [x, y, z, tela.largura, tela.altura].join();
      if (agora === feito?.agora && ilhasRef.current === feito.ilhas) return;
      feito = { agora, ilhas: ilhasRef.current };
      const naTela = ([px, py]) => camera.paraTela(px, py);
      const nova = lugarDasPortas({
        portas: portas.map((p) => ({ id: p.id, a: naTela(p.a), b: naTela(p.b), token: camera.paraTela(p.por.x, p.por.y) })),
        tamanho: toque ? 44 : 36, tela, ilhas: ilhasRef.current, antes: lugares.current,
        ocupado: tokens.map((t) => caixaDoToken(t, { camera, celula, vez, selecao })),
      });
      const mudou = quemAparece(nova) !== quemAparece(conta.current);
      conta.current = nova;
      lugares.current = nova.lugares;
      escrever(nova, elementos.current);
      if (mudou) setArranjo(nova);
    };
    pintarRef.current = contar;
    contar();
    return () => { pintarRef.current = null; };
  }, [portas, tokens, vez, selecao, toque, cena, camera, ilhasRef, pintarRef]);

  /* Quem acabou de entrar ainda não tem posição. */
  useLayoutEffect(() => { escrever(conta.current, elementos.current); }, [arranjo]);

  const temNaIlha = arranjo.naIlha.length > 0;
  useLayoutEffect(() => { aoPrecisarDaIlha(temNaIlha); }, [temNaIlha, aoPrecisarDaIlha]);
  useLayoutEffect(() => () => aoPrecisarDaIlha(false), [aoPrecisarDaIlha]);

  /* O botão com foco sumiu: o foco vai a quem ficou com a porta dele, ou volta ao mapa. */
  useLayoutEffect(() => {
    const id = comFoco.current;
    if (!id || (document.activeElement && document.activeElement !== document.body)) return;
    const raiz = camada.current?.closest(".vtt");
    const novo = [...(raiz?.querySelectorAll("[data-portas]") ?? [])].find((el) => el.dataset.portas.split("|").includes(id));
    if (!novo && arranjo.naIlha.includes(id)) return; // a ilha ainda vai montar
    if (!novo) comFoco.current = null;
    (novo ?? palcoRef.current)?.focus({ preventScroll: true });
  });

  /* O pedido acaba quando a vista nova traz a porta em outro estado, ou sem ela. */
  const vivos = Object.fromEntries(Object.entries(pendentes).filter(([id, estado]) => portas.some((p) => p.id === id && p.estado === estado)));
  if (Object.keys(vivos).length !== Object.keys(pendentes).length) setPendentes(vivos);
  const prazos = useRef(new Set());
  useEffect(() => {
    const todos = prazos.current;
    return () => { for (const p of todos) clearTimeout(p); };
  }, []);
  const soltar = (id) => setPendentes((m) => { const { [id]: _, ...resto } = m; return resto; });
  const acionar = async (p) => {
    if (vivos[p.id]) return;
    setPendentes((m) => ({ ...m, [p.id]: p.estado }));
    const r = await aoAcionar(p.id);
    if (r?.ok === false) soltar(p.id);
    else prazos.current.add(setTimeout(() => soltar(p.id), ESPERA_DA_VISTA));
  };

  // O React cala os eventos enquanto remove um elemento: quem some com o foco não passa por aqui.
  const focos = { onBlur: () => { comFoco.current = null; } };
  const botao = (p, { comNome = false, fora = false } = {}) => {
    const Icone = p.estado === "aberta" ? DoorClosed : DoorOpen;
    return (
      <button
        key={p.id} type="button" className={comNome ? "vtt-botao" : "vtt-porta-botao"} data-portas={p.id} aria-label={p.nome} title={p.nome}
        aria-disabled={vivos[p.id] ? "true" : undefined} onClick={() => acionar(p)} {...focos}
        onFocus={() => { comFoco.current = p.id; if (fora) mostrar(p); }}
      >
        <Icone size={18} aria-hidden="true" />{comNome && <span>{p.nome}</span>}
      </button>
    );
  };
  const fechar = useCallback(() => setAberta(null), []);
  const grupo = (ids) => {
    const chave = ids.join("|");
    const dele = ids.map((id) => portas.find((p) => p.id === id)).filter(Boolean);
    return (
      <React.Fragment key={chave}>
        <button
          type="button" className="vtt-porta-botao" data-portas={chave} aria-expanded={aberta === chave} aria-label={`Portas: ${dele.length}`} title={`Portas: ${dele.length}`}
          onClick={() => setAberta(aberta === chave ? null : chave)} onFocus={() => { comFoco.current = ids[0]; }} {...focos}
        >
          <DoorOpen size={18} aria-hidden="true" /><small aria-hidden="true">{dele.length}</small>
        </button>
        {aberta === chave && <Lista portas={dele} aoFechar={fechar} botao={botao} />}
      </React.Fragment>
    );
  };
  const guardar = (chave) => (el) => { if (el) elementos.current.set(chave, el); else elementos.current.delete(chave); };
  const porId = (id) => portas.find((p) => p.id === id);
  const soltos = [...arranjo.botoes.filter((b) => b.ids.length === 1).map((b) => b.ids[0]), ...arranjo.fora].filter(porId).sort();
  const naIlha = arranjo.naIlha.filter(porId);

  return (
    <div ref={camada} className="vtt-portas" role="group" aria-label="Portas">
      {/* A porta fora da tela é a mesma peça, só que recortada: ela não troca de elemento, e o foco fica nela quando a câmera chega. */}
      {soltos.map((id) => {
        const fora = arranjo.fora.includes(id);
        return <div key={id} ref={guardar(id)} className="vtt-porta" data-fora={fora ? "sim" : undefined}><i style={{ display: "none" }} />{botao(porId(id), { fora })}</div>;
      })}
      {arranjo.botoes.filter((b) => b.ids.length > 1).map((b) => (
        <div key={b.ids.join("|")} ref={guardar(b.ids.join("|"))} className="vtt-porta" data-grupo="sim"><i style={{ display: "none" }} /><span className="vtt-porta-grupo">{grupo(b.ids)}</span></div>
      ))}
      {lugarNaIlha && naIlha.length > 0 && createPortal(naIlha.length === 1 ? botao(porId(naIlha[0])) : <span className="vtt-porta-grupo">{grupo(naIlha)}</span>, lugarNaIlha)}
    </div>
  );
}
