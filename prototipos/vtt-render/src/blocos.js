/* T-08: a mídia do benchmark no aparelho (IndexedDB, como a loja `blobs` da seção 4.2) e a fonte de
   blocos que os desenhistas recebem em `desenharCena({ cena, piso, blocos })`.

   `blocos` é um objeto, não uma lista: a câmera mora no Desenhista, então é ele quem sabe quais
   blocos faltam. `obter(chave)` devolve o ImageBitmap ou null (e começa a decodificar), `reter`
   descarta o que saiu da tela quando passa do orçamento, e `assinar` avisa quem chegou e quem saiu. */

const BANCO = "vtt_bancada_midia";
const LOJA = "blobs";
const ORCAMENTO = 128 * 1024 * 1024;

function abrirBanco() {
  return new Promise((ok, erro) => {
    const pedido = indexedDB.open(BANCO, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(LOJA);
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => erro(pedido.error);
  });
}

const naLoja = (banco, modo, usar) => new Promise((ok, erro) => {
  const t = banco.transaction(LOJA, modo);
  const pedido = usar(t.objectStore(LOJA));
  t.oncomplete = () => ok(pedido.result);
  t.onerror = () => erro(t.error);
});

/** Garante o manifesto, o original e os blocos no aparelho. Da segunda vez em diante nada vem da rede. */
export async function prepararMidia() {
  const banco = await abrirBanco();
  const ler = (nome) => naLoja(banco, "readonly", (loja) => loja.get(nome));
  let manifesto = await ler("manifesto.json");
  const daRede = async (nome) => {
    const resposta = await fetch(`./midia/${nome}`, { cache: "no-store" });
    if (!resposta.ok) throw new Error(`Mídia ausente: ${nome}`);
    return resposta;
  };
  const publicado = manifesto ? null : await (await daRede("manifesto.json")).json();
  if (publicado) {
    for (const nome of publicado.arquivos) {
      const blob = await (await daRede(nome)).blob();
      await naLoja(banco, "readwrite", (loja) => loja.put(blob, nome));
    }
    await naLoja(banco, "readwrite", (loja) => loja.put(publicado, "manifesto.json"));
    manifesto = publicado;
  }
  return { manifesto, ler, veioDaRede: Boolean(publicado) };
}

/**
 * A fonte de blocos. `origem: "blocos"` decodifica cada bloco recortado no preparo. `origem:
 * "original"` abre o JPEG inteiro e recorta na hora, para medir quanto custa não recortar antes.
 */
export function criarFonteDeBlocos({ manifesto, ler, origem = "blocos", nivelMinimo = 0 }) {
  const prontos = new Map(); // chave -> { imagem, bytes, uso }
  const pedidos = new Set();
  const fila = [];
  const ouvintes = new Set();
  let emVoo = 0;
  let relogio = 0;
  let bytes = 0;
  let inteiro = null;

  async function decodificar(chave) {
    if (origem === "blocos") return createImageBitmap(await ler(chave));
    inteiro ??= ler(manifesto.original).then((blob) => createImageBitmap(blob));
    const [, n, c, l] = /^n(\d+)_(\d+)_(\d+)/.exec(chave).map(Number);
    const passo = manifesto.lado * 2 ** n;
    return createImageBitmap(await inteiro, c * passo, l * passo, passo, passo, {
      resizeWidth: manifesto.lado,
      resizeHeight: manifesto.lado,
      resizeQuality: "medium",
    });
  }

  function andar() {
    while (emVoo < 2 && fila.length) {
      const chave = fila.shift();
      emVoo++;
      decodificar(chave).then((imagem) => {
        const custo = imagem.width * imagem.height * 4;
        prontos.set(chave, { imagem, bytes: custo, uso: ++relogio });
        bytes += custo;
        for (const o of ouvintes) o.aoChegar?.(chave);
      }).finally(() => {
        emVoo--;
        pedidos.delete(chave);
        andar();
      });
    }
  }

  return {
    manifesto,
    nivelMinimo,
    obter(chave) {
      const item = prontos.get(chave);
      if (item) {
        item.uso = ++relogio;
        return item.imagem;
      }
      if (!pedidos.has(chave)) {
        pedidos.add(chave);
        fila.push(chave);
        andar();
      }
      return null;
    },
    reter(emUso) {
      if (bytes <= ORCAMENTO) return;
      const velhos = [...prontos].filter(([chave]) => !emUso.has(chave)).sort((a, b) => a[1].uso - b[1].uso);
      for (const [chave, item] of velhos) {
        if (bytes <= ORCAMENTO) break;
        for (const o of ouvintes) o.aoDescartar?.(chave);
        item.imagem.close();
        prontos.delete(chave);
        bytes -= item.bytes;
      }
    },
    assinar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },
    pendentes: () => pedidos.size,
    bytes: () => bytes,
    limpar() {
      fila.length = 0;
      for (const [chave, item] of prontos) {
        for (const o of ouvintes) o.aoDescartar?.(chave);
        item.imagem.close();
      }
      prontos.clear();
      bytes = 0;
    },
  };
}
