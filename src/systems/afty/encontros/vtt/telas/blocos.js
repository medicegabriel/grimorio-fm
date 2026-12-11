/* VTT dos Encontros, a FONTE DE BLOCOS que o Desenhista recebe em `desenharCena({ cena, piso, blocos })`.
   Tarefa T-11, 2026-12-08, a partir do benchmark (T-08).

   `blocos` é um objeto, não uma lista: a câmera mora no desenhista, então é ele quem sabe o que falta.
   `obter(midia, nome)` devolve a imagem ou null (e começa a decodificar), `reter` descarta o que saiu da
   tela quando passa do orçamento, e `assinar` avisa quem chegou, quem saiu e o que falhou. Um orçamento só
   serve a todas as imagens da cena.

   Quem sabe onde os bytes moram é o chamador: `ler(midia, nome)` devolve o Blob do bloco (o depósito de
   mídia é de T-09). Imagem sem manifesto ou sem bloco legível é Imagem Ausente (seção 2.2). */

import { nivelDosJogadores } from "./mapas.js";

export const ORCAMENTO_DE_BLOCOS = 128 * 1024 * 1024;
const PARALELOS = 2;

export const chaveDoBloco = (midia, nome) => `${midia}/${nome}`;

export function criarFonteDeBlocos({
  ler, manifestos = {}, jogadores = false, orcamento = ORCAMENTO_DE_BLOCOS,
  decodificar = (blob) => createImageBitmap(blob),
}) {
  const prontos = new Map(); // chave -> { imagem, bytes, uso }
  const pedidos = new Set();
  const falhas = new Set();
  const comImagem = new Set(); // mídias das quais algum bloco já chegou
  const comFalha = new Set();
  const fila = [];
  const ouvintes = new Set();
  let emVoo = 0;
  let relogio = 0;
  let bytes = 0;
  let encerrada = false;

  const avisar = (qual, ...dados) => { for (const o of ouvintes) o[qual]?.(...dados); };

  function andar() {
    while (emVoo < PARALELOS && fila.length) {
      const { chave, midia, nome } = fila.shift();
      emVoo++;
      Promise.resolve()
        .then(() => ler(midia, nome))
        .then((blob) => {
          if (!blob) throw new Error("Bloco Ausente");
          return decodificar(blob);
        })
        .then((imagem) => {
          if (encerrada) {
            imagem.close?.();
            return;
          }
          const custo = imagem.width * imagem.height * 4;
          prontos.set(chave, { imagem, bytes: custo, uso: ++relogio });
          bytes += custo;
          comImagem.add(midia);
          avisar("aoChegar", chave);
        })
        .catch(() => {
          falhas.add(chave);
          comFalha.add(midia);
          if (!encerrada) avisar("aoFalhar", midia);
        })
        .finally(() => {
          emVoo--;
          pedidos.delete(chave);
          andar();
        });
    }
  }

  function descartar(chave, item) {
    avisar("aoDescartar", chave);
    item.imagem.close?.();
    prontos.delete(chave);
    bytes -= item.bytes;
  }

  return {
    manifestoDe: (midia) => manifestos[midia] ?? null,
    nivelMinimoDe: (midia) => (jogadores && manifestos[midia] ? nivelDosJogadores(manifestos[midia]) : 0),
    /** Sem manifesto, ou nenhum bloco legível dela. */
    ausente: (midia) => !manifestos[midia] || (comFalha.has(midia) && !comImagem.has(midia)),
    obter(midia, nome) {
      const chave = chaveDoBloco(midia, nome);
      const item = prontos.get(chave);
      if (item) {
        item.uso = ++relogio;
        return item.imagem;
      }
      if (!encerrada && !pedidos.has(chave) && !falhas.has(chave)) {
        pedidos.add(chave);
        fila.push({ chave, midia, nome });
        andar();
      }
      return null;
    },
    reter(emUso) {
      if (bytes <= orcamento) return;
      const velhos = [...prontos].filter(([chave]) => !emUso.has(chave)).sort((a, b) => a[1].uso - b[1].uso);
      for (const [chave, item] of velhos) {
        if (bytes <= orcamento) break;
        descartar(chave, item);
      }
    },
    assinar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },
    pendentes: () => pedidos.size,
    /** Volta a ler depois de `encerrar` (o efeito do React que monta, desmonta e monta de novo). */
    abrir() {
      encerrada = false;
    },
    bytes: () => bytes,
    /** Fecha as imagens e para de ler. */
    encerrar() {
      encerrada = true;
      fila.length = 0;
      for (const [chave, item] of [...prontos]) descartar(chave, item);
    },
  };
}
