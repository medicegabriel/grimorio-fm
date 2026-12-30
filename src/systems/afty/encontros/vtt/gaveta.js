/* VTT dos Encontros, a CONTA da gaveta de baixo e do soltar arquivo (2026-12-28).

   FOLHA, zero imports: sem tela, sem depósito e sem loja. A tela é de `telas/GavetaDoMapa.jsx` e `telas/soltar.js`, e quem liga as
   duas ao Encontro é `encontros/telas/usar-gaveta.jsx`. */

/** As abas da gaveta. */
export const ABA = Object.freeze({ MAPAS: "mapas", TOKENS: "tokens", CRIATURAS: "criaturas", IMAGENS: "imagens" });

const IMAGEM = /\.(png|jpe?g|webp)$/i;
const DE_MAPA = /\.(dd2vtt|df2vtt|uvtt|json|grimorio-cena)$/i;
export const IMAGENS_ACEITAS = "image/png,image/jpeg,image/webp";
export const MAPAS_ACEITOS = ".dd2vtt,.df2vtt,.uvtt,.json,.grimorio-cena,.png,.jpg,.jpeg,.webp";

/** Os arquivos soltos, por destino. Pelo nome, e o tipo do navegador só decide o arquivo sem extensão conhecida. */
export function separarArquivos(arquivos) {
  const saida = { imagens: [], mapas: [], recusados: [] };
  for (const a of arquivos ?? []) {
    if (DE_MAPA.test(a.name)) saida.mapas.push(a);
    else if (IMAGEM.test(a.name) || IMAGENS_ACEITAS.split(",").includes(a.type)) saida.imagens.push(a);
    else saida.recusados.push(a);
  }
  return saida;
}

/** O nome de tela de um arquivo: sem a extensão, sem o tamanho entre colchetes e sem traço baixo. */
export const nomeDoArquivo = (nome, padrao = "Imagem") => String(nome ?? "").replace(/\.[^.]*$/, "")
  .replace(/[[(]?\b\d{1,3}\s?x\s?\d{1,3}\b[\])]?/i, " ").replace(/[_\s]+/g, " ").replace(/^[\s-]+|[\s-]+$/g, "").slice(0, 60) || padrao;

/** O peso em MB, com uma casa só abaixo de 10. O que pesa algo nunca vira zero. */
export function textoMB(bytes) {
  const mb = Math.max(0, Number(bytes) || 0) / (1024 * 1024);
  if (mb === 0) return "0 MB";
  return `${(mb < 10 ? Math.max(0.1, Math.round(mb * 10) / 10) : Math.round(mb)).toLocaleString("pt-BR")} MB`;
}

const semAcento = (v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
export const buscarPorNome = (lista, busca) => {
  const alvo = semAcento(busca).trim();
  return alvo ? lista.filter((x) => semAcento(x.nome).includes(alvo)) : lista;
};

/* ---------- a calibração ---------- */

const CELULAS_COMUNS = [140, 100, 70, 128, 150, 200, 256, 64, 72, 50];
/** Sem nada no nome nem na imagem, o lado maior fica com estas casas. */
export const CASAS_DO_PADRAO = 30;
/* Uma célula comum só vale sozinha quando dá um mapa de tamanho usual. Fora disso, só as linhas desenhadas a confirmam. */
const CASAS_DA_CELULA_COMUM = Object.freeze({ min: 15, max: 40 });

const noMeio = ({ largura, altura }, celula, n = 1) => ({
  x: Math.floor(largura / 2 / celula) * celula, y: Math.floor(altura / 2 / celula) * celula, lado: celula * n, n,
});
const divide = ({ largura, altura }, c) => largura % c === 0 && altura % c === 0;

/* O tamanho que o nome do arquivo diz ("Templo 32x32"), quando bate com a imagem. "8000x8000" é a imagem em px, e não casas. */
function celulaDoNome({ largura, altura }, nome) {
  const dito = /(?<!\d)(\d{1,3})\s?x\s?(\d{1,3})(?!\d)/i.exec(nome);
  if (!dito) return null;
  const [porX, porY] = [largura / Number(dito[1]), altura / Number(dito[2])];
  return porX >= 4 && Number.isFinite(porX) && Math.abs(porX - porY) <= porX * 0.02 ? (porX + porY) / 2 : null;
}

/**
 * A primeira marca, para a pessoa só conferir: o tamanho que o nome do arquivo diz, senão a célula comum que divide os dois lados
 * e dá um mapa de tamanho usual, senão `CASAS_DO_PADRAO` no lado maior.
 */
export function marcaInicial(ficha, nome = "") {
  const maior = Math.max(ficha.largura, ficha.altura);
  const usual = (c) => divide(ficha, c) && maior / c >= CASAS_DA_CELULA_COMUM.min && maior / c <= CASAS_DA_CELULA_COMUM.max;
  return noMeio(ficha, celulaDoNome(ficha, nome) ?? CELULAS_COMUNS.find(usual) ?? Math.max(4, maior / CASAS_DO_PADRAO));
}

/**
 * As marcas de 3 casas que valem procurar nas linhas desenhadas, da menor célula para a maior (o dobro da célula certa também
 * cai em linhas, então a menor confirmada é a da imagem). Com o tamanho dito no nome não há o que procurar.
 */
export const marcasAConferir = (ficha, nome = "") => (celulaDoNome(ficha, nome) ? []
  : CELULAS_COMUNS.filter((c) => divide(ficha, c)).sort((a, b) => a - b).map((c) => noMeio(ficha, c, 3)));

/** Quantas casas cabem com esta marca, como o campo Casas mostra. */
export const casasDaMarca = ({ largura, altura }, marca) => {
  const celula = marca.lado / marca.n;
  return `${Math.round(largura / celula)} x ${Math.round(altura / celula)}`;
};
/** O que a pessoa escreveu em Casas ("32", "32 x 24"): a marca que dá essa conta, ou null. */
export function marcaDasCasas({ largura, altura }, texto, marca) {
  const [colunas, linhas] = (String(texto).match(/\d+/g) ?? []).map(Number);
  if (!(colunas >= 1 && colunas <= 500)) return null;
  const celula = linhas >= 1 ? (largura / colunas + altura / linhas) / 2 : largura / colunas;
  if (!(celula >= 4)) return null;
  const encostar = (v) => Math.round(v / celula) * celula;
  return { x: encostar(marca.x), y: encostar(marca.y), lado: celula, n: 1 };
}

/* ---------- o ajuste da grade de um mapa já na cena ---------- */

/* A marca é em px da IMAGEM, e a grade da cena em px da cena. Depois de uma troca de imagem os dois diferem. */
const lugarNaCena = ({ largura, altura }, mapa) => {
  const [sx, sy] = [(mapa?.largura ?? largura) / largura, (mapa?.altura ?? altura) / altura];
  return { x: mapa?.x ?? 0, y: mapa?.y ?? 0, sx, sy, s: (sx + sy) / 2 };
};
const resto = (v, c) => ((v % c) + c) % c;
const quatroCasas = (v) => Math.round(v * 10000) / 10000 || 0;

/** A grade de agora como marca na imagem, para a calibração reabrir onde estava. */
export function marcaDaGrade(ficha, grade, mapa) {
  const l = lugarNaCena(ficha, mapa);
  const celula = grade.celulaPx / l.s;
  const canto = (desloc, origem, s, lado) => {
    const sobra = resto((desloc - origem) / s, celula);
    return sobra + Math.floor((lado / 2 - sobra) / celula) * celula;
  };
  return { x: canto(grade.deslocX ?? 0, l.x, l.sx, ficha.largura), y: canto(grade.deslocY ?? 0, l.y, l.sy, ficha.altura), lado: celula, n: 1 };
}

/** O caminho de volta: a grade marcada na imagem, nos px da cena. A imagem não sai do lugar. */
export function gradeNaCena(grade, ficha, mapa) {
  const l = lugarNaCena(ficha, mapa);
  const celulaPx = quatroCasas(grade.celulaPx * l.s);
  const livre = grade.tipo === "livre";
  return {
    ...grade, celulaPx,
    deslocX: livre ? 0 : quatroCasas(resto(l.x + (grade.deslocX ?? 0) * l.sx, celulaPx)),
    deslocY: livre ? 0 : quatroCasas(resto(l.y + (grade.deslocY ?? 0) * l.sy, celulaPx)),
  };
}

/**
 * O passo de `editar` que muda a grade, e SÓ ela: imagem, paredes, névoa, tamanho da cena e tokens estão em px e ficam onde
 * estão. O token mede em casas, então acompanha a casa nova sozinho.
 */
export const passoDaGrade = (grade) => (cena) => ({ ...cena, grade: { ...cena.grade, ...grade } });

/* ---------- a troca da imagem do piso ---------- */

const quadrada = (g) => g?.celulaPx > 0 && (g.tipo ?? "quadrada") === "quadrada";
/* O lugar congruente a `alvo` (mod célula) mais perto de `perto`. */
const maisPerto = (alvo, perto, celula) => alvo + Math.round((perto - alvo) / celula) * celula;

/**
 * Onde a imagem nova entra na cena. Com a grade marcada, a casa dela vira a casa da cena e encosta na mesma linha, perto de onde
 * a antiga estava, para paredes, luzes e tokens continuarem na casa certa. Sem grade marcada, ela cabe no lugar da antiga sem
 * esticar (sem antiga, na casa escolhida). `antiga` é `{ x, y, largura, altura }` em px da cena, ou null.
 */
export function lugarDaImagemNova({ ficha, grade, gradeDaCena, antiga }) {
  const [x0, y0] = [antiga?.x ?? 0, antiga?.y ?? 0];
  if (quadrada(grade) && quadrada(gradeDaCena)) {
    const escala = gradeDaCena.celulaPx / grade.celulaPx;
    const eixo = (doMapa, daCena, perto) => maisPerto(daCena - doMapa * escala, perto, gradeDaCena.celulaPx);
    return {
      x: eixo(grade.deslocX ?? 0, gradeDaCena.deslocX ?? 0, x0), y: eixo(grade.deslocY ?? 0, gradeDaCena.deslocY ?? 0, y0),
      largura: ficha.largura * escala, altura: ficha.altura * escala,
    };
  }
  /* Sem imagem antiga (a Cena em Branco), o tamanho de casa que a pessoa escolheu vale mesmo sem grade. */
  const escala = antiga?.largura > 0 && antiga?.altura > 0 ? Math.min(antiga.largura / ficha.largura, antiga.altura / ficha.altura)
    : grade?.celulaPx > 0 && gradeDaCena?.celulaPx > 0 ? gradeDaCena.celulaPx / grade.celulaPx : 1;
  return { x: x0, y: y0, largura: ficha.largura * escala, altura: ficha.altura * escala };
}

/**
 * O passo de `editar` que troca a imagem de um piso, e só ela. As outras imagens do piso (os enfeites de um mapa importado) ficam.
 * O tamanho da cena acompanha quando ela tem um piso só, senão o mapa pequeno ficaria preso ao tamanho do antigo.
 */
export const passoDaTrocaDeImagem = ({ pisoId, sha256, lugar, miniatura = null }) => (cena) => {
  const pisos = cena.pisos.map((p) => (p.id !== pisoId ? p : {
    ...p, mapas: [{ midia: sha256, ...lugar, rotacao: 0 }, ...(p.mapas ?? []).slice(1)],
  }));
  if (!pisos.some((p) => p.id === pisoId)) return cena;
  const tamanho = pisos.length === 1 && lugar.x + lugar.largura > 0 && lugar.y + lugar.altura > 0
    ? { largura: Math.ceil(lugar.x + lugar.largura), altura: Math.ceil(lugar.y + lugar.altura) } : {};
  return { ...cena, ...tamanho, ...(miniatura && pisos[0].id === pisoId ? { miniatura } : {}), pisos };
};

/* ---------- o arrasto ---------- */

export const FOLGA_DO_ARRASTO = 5; // px: menos que isto é clique
export const comecouAArrastar = (de, x, y) => Math.hypot(x - de.x, y - de.y) > FOLGA_DO_ARRASTO;
