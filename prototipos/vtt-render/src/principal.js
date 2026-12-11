/* T-08: a tela do protótipo. Endereço: ?d=automatico|canvas2d|pixijs, &vista=perto|inteiro,
   &versao=inteira|jogadores (no toque o padrão é jogadores, a imagem de até 4096 px),
   &origem=blocos|original, &painel=0 (o roteiro esconde) e &gerar=1 (só a geração da mídia). */

import { OPERACOES, abrirBancada } from "./bancada.js";
import { PREFERENCIAS } from "./selecao.js";
import { gerarMidia } from "./midia-geradora.js";

const CHAVE = "vtt_bancada_roteiro";
const NOMES = { automatico: "Automático", canvas2d: "Canvas 2D", pixijs: "PixiJS" };
const NOMES_DAS_OPERACOES = { arrastar: "Arrastar", zoom: "Zoom", token: "Mover Token", seguir: "Seguir Token" };
const parametros = new URLSearchParams(location.search);
const painel = document.getElementById("painel");

const triangulo = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>';

const noEndereco = (extra) => {
  const novo = new URLSearchParams(location.search);
  for (const [k, v] of Object.entries(extra)) {
    if (v === null) novo.delete(k);
    else novo.set(k, v);
  }
  location.search = novo.toString();
};

const roteiro = () => JSON.parse(sessionStorage.getItem(CHAVE) ?? "null");
const guardar = (r) => sessionStorage.setItem(CHAVE, JSON.stringify(r));

function mostrarAviso(texto) {
  const aviso = document.getElementById("aviso");
  aviso.hidden = !texto;
  aviso.innerHTML = texto ? `${triangulo}<span></span>` : "";
  if (texto) aviso.querySelector("span").textContent = texto;
}

function mostrarResultados(r) {
  const tabela = document.getElementById("resultados");
  const linhas = [["Medida", ...r.fila.map((d) => NOMES[d])]];
  const de = (d) => r.por[d] ?? {};
  linhas.push(["Primeira Pintura (ms)", ...r.fila.map((d) => de(d).primeiraPinturaMs ?? "")]);
  for (const op of OPERACOES) linhas.push([`${NOMES_DAS_OPERACOES[op]} (Quadros por Segundo)`, ...r.fila.map((d) => de(d)[op]?.quadrosPorSegundo ?? "")]);
  linhas.push(["Memória do Navegador (MB)", ...r.fila.map((d) => de(d).memoria?.medidaDoNavegadorMb ?? "")]);
  linhas.push(["Visão de 1 Token (ms, p95)", ...r.fila.map(() => r.visao?.semAlcanceComMemoria.p95 ?? "")]);
  linhas.push(["Projeção de 8 Vistas (ms, p95)", ...r.fila.map(() => r.projecao?.ciclo.p95 ?? "")]);
  tabela.replaceChildren(...linhas.map((colunas) => {
    const tr = document.createElement("tr");
    for (const texto of colunas) {
      const td = document.createElement("td");
      td.textContent = texto;
      tr.appendChild(td);
    }
    return tr;
  }));
  const baixar = document.getElementById("baixar");
  baixar.hidden = false;
  baixar.href = URL.createObjectURL(new Blob([JSON.stringify(r, null, 2)], { type: "application/json" }));
}

async function continuarRoteiro(bancada, r) {
  const d = r.fila[r.indice];
  const atual = { desenhista: bancada.desenhista.nome, primeiraPinturaMs: bancada.marcas.primeiraPintura };
  painel.hidden = true;
  for (const op of OPERACOES) atual[op] = await bancada.operacao(op, 6);
  atual.memoria = await bancada.memoria();
  r.visao ??= await bancada.medirVisao(100);
  r.projecao ??= await bancada.medirProjecao(30);
  r.por[d] = atual;
  r.indice++;
  painel.hidden = false;
  guardar(r);
  if (r.indice < r.fila.length) noEndereco({ d: r.fila[r.indice] });
  else mostrarResultados(r);
}

async function iniciar() {
  if (parametros.get("gerar") === "1") {
    window.gerarMidia = gerarMidia;
    painel.hidden = true;
    return;
  }
  const preferencia = PREFERENCIAS.includes(parametros.get("d")) ? parametros.get("d") : "automatico";
  const escolha = document.getElementById("desenhista");
  escolha.replaceChildren(...PREFERENCIAS.map((p) => new Option(NOMES[p], p, false, p === preferencia)));
  escolha.onchange = () => noEndereco({ d: escolha.value });
  if (parametros.get("painel") === "0") painel.hidden = true;

  const versao = parametros.get("versao") ?? (matchMedia("(pointer: coarse)").matches ? "jogadores" : "inteira");
  const bancada = await abrirBancada({
    elemento: document.getElementById("mesa"),
    preferencia,
    versao,
    vista: parametros.get("vista") ?? "perto",
    origem: parametros.get("origem") ?? "blocos",
    aoTrocar: (nome, aviso) => {
      document.getElementById("em-uso").textContent = NOMES[nome];
      mostrarAviso(aviso);
    },
  });
  window.bancada = bancada;
  document.getElementById("em-uso").textContent = NOMES[bancada.desenhista.nome];
  mostrarAviso(bancada.desenhista.aviso);

  const botao = document.getElementById("medir");
  botao.disabled = false;
  botao.onclick = () => {
    guardar({ fila: ["canvas2d", "pixijs"], indice: 0, por: {}, aparelho: navigator.userAgent, versao, tela: [innerWidth, innerHeight, devicePixelRatio], sonda: bancada.sonda });
    noEndereco({ d: "canvas2d", vista: "perto", origem: "blocos", versao });
  };

  const r = roteiro();
  if (r && r.indice < r.fila.length && r.fila[r.indice] === preferencia) await continuarRoteiro(bancada, r);
  else if (r && r.indice >= r.fila.length) mostrarResultados(r);
}

iniciar().catch((erro) => {
  window.erroDaBancada = String(erro?.stack ?? erro);
  mostrarAviso(String(erro?.message ?? erro));
});
