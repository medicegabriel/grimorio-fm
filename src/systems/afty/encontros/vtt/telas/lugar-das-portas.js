/* VTT dos Encontros, o BOTÃO NA PORTA: quais portas a pessoa alcança, como cada uma se chama e onde o botão dela cabe na tela.
   Revisão visual do VTT, etapa 14B, 2026-12-24 (_revisao-visual-vtt-20261222/maquetes/piso-e-portas, opção B).

   FOLHA, zero imports: só conta. Quem desenha é BotoesDasPortas.jsx, e quem decide de verdade é o banco (`abrir_porta`). A porta
   secreta chega à tela como parede, sem `id`, e por isso nunca passa daqui. */

export const ATE_ONDE = 96; // px da tela: o mais longe da porta que o botão vai
const PASSO = 8;
const RESPIRO = 6; // px entre o botão e o que ele não pode cobrir
export const LIGAR_DE = 10; // px de vão entre o botão e a porta a partir dos quais o traço liga os dois

const meioDe = (p) => ({ x: (p.a[0] + p.b[0]) / 2, y: (p.a[1] + p.b[1]) / 2 });

function distanciaAoSegmento(p, [ax, ay], [bx, by]) {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - ax - t * dx, p.y - ay - t * dy);
}

/**
 * As portas que se abrem e fecham agora: nem secretas nem trancadas, e a até uma casa do centro de um token de `meus` que a vê
 * (`ve(porta, token)`, de olharDasPortas em src/nuvem/sala-vtt.js). `por` é o token.
 */
export function portasAoAlcance(portas, meus, celula, ve = () => true) {
  return (portas ?? []).filter((p) => p.id && p.estado !== "trancada")
    .map((p) => ({ ...p, por: meus.find((t) => distanciaAoSegmento(t, p.a, p.b) <= celula && ve(p, t)) ?? null })).filter((p) => p.por);
}

/* ---- o nome ---- */

const DIRECOES = ["ao Norte de", "a Nordeste de", "a Leste de", "a Sudeste de", "ao Sul de", "a Sudoeste de", "a Oeste de", "a Noroeste de"];

/**
 * O nome de cada porta, por id: a ação, a direção a partir do token e o token ("Abrir Porta ao Norte de Lia"). Os que se
 * repetem ganham número, em ordem horária a partir do norte. `nomeDoToken` é o nome sem a marca de delegado.
 */
export function nomesDasPortas(portas, celula, nomeDoToken = (t) => t.nome) {
  const lista = portas.map((p) => {
    const m = meioDe(p);
    const giro = (Math.atan2(m.x - p.por.x, p.por.y - m.y) + Math.PI * 2) % (Math.PI * 2); // 0 é o norte, e cresce no sentido do relógio
    const junto = distanciaAoSegmento(p.por, p.a, p.b) <= celula / 4;
    return { p, giro, onde: `${junto ? "Junto de" : DIRECOES[Math.round(giro / (Math.PI / 4)) % 8]} ${nomeDoToken(p.por)}` };
  }).sort((x, y) => x.giro - y.giro || (x.p.id < y.p.id ? -1 : 1));
  const vezes = {};
  return Object.fromEntries(lista.map(({ p, onde }) => {
    vezes[onde] = (vezes[onde] ?? 0) + 1;
    const numero = lista.filter((o) => o.onde === onde).length > 1 ? ` ${vezes[onde]}` : "";
    return [p.id, `${p.estado === "aberta" ? "Fechar" : "Abrir"} Porta${numero} ${onde}`];
  }));
}

/* ---- o lugar ---- */

const cruza = (a, b, folga = 0) => a.left < b.right + folga && a.right > b.left - folga && a.top < b.bottom + folga && a.bottom > b.top - folga;
const caixaEm = (x, y, tamanho) => ({ left: x - tamanho / 2, top: y - tamanho / 2, right: x + tamanho / 2, bottom: y + tamanho / 2 });
const dentro = (p, r) => p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;

/* Do mais perto ao mais longe, e em cada distância: o lado oposto ao token, o lado dele, e ao longo da porta. */
function* candidatos({ a, b, token }, tamanho) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const comprimento = Math.hypot(dx, dy) || 1;
  const longo = { x: dx / comprimento, y: dy / comprimento };
  let fora = { x: -longo.y, y: longo.x };
  if (token && fora.x * (token.x - (a.x + b.x) / 2) + fora.y * (token.y - (a.y + b.y) / 2) > 0) fora = { x: -fora.x, y: -fora.y };
  const r = Math.SQRT1_2;
  const rumos = [
    [1, 0], [-1, 0], [0, 1], [0, -1], [r, r], [r, -r], [-r, r], [-r, -r],
  ].map(([f, l]) => ({ x: fora.x * f + longo.x * l, y: fora.y * f + longo.y * l }));
  for (let d = tamanho / 2 + RESPIRO; d <= ATE_ONDE; d += PASSO) for (const u of rumos) yield { x: u.x * d, y: u.y * d };
}

/**
 * Onde cada botão fica, em px da tela.
 *
 * `portas` são `[{ id, a, b, token }]`, com as pontas e o centro do token já na tela. `ocupado` são os retângulos dos tokens à
 * vista e `ilhas` os das peças da interface. `antes` é o `lugares` da conta passada: enquanto servir, o botão não sai do lugar.
 * Devolve:
 * - `botoes`: `[{ ids, x, y, de }]`, o centro do botão e o meio da porta (`de`). Com mais de um id, é um botão só para as que
 *   disputam o espaço
 * - `fora`: as que têm a porta fora da tela ou embaixo de uma ilha. Não aparecem, e seguem no teclado
 * - `naIlha`: as que não couberam em lugar nenhum
 */
export function lugarDasPortas({ portas, tamanho, tela, ocupado = [], ilhas = [], antes = {} }) {
  const area = { left: 0, top: 0, right: tela.largura, bottom: tela.altura };
  const ancora = (p) => ({ x: (p.a.x + p.b.x) / 2, y: (p.a.y + p.b.y) / 2 });
  const semLugar = (p) => !dentro(ancora(p), area) || ilhas.some((r) => dentro(ancora(p), r));
  const fora = portas.filter(semLugar).map((p) => p.id);
  const aVista = portas.filter((p) => !fora.includes(p.id));

  const serve = (de, { x, y }, postos) => {
    const c = caixaEm(de.x + x, de.y + y, tamanho);
    return c.left >= RESPIRO && c.top >= RESPIRO && c.right <= tela.largura - RESPIRO && c.bottom <= tela.altura - RESPIRO
      && ![...ocupado, ...ilhas].some((r) => cruza(c, r, 2)) && !postos.some((b) => cruza(c, caixaEm(b.x, b.y, tamanho), RESPIRO));
  };
  const lugares = {};
  const por = (ids, de, opcoes, postos) => {
    const chave = ids.join("|");
    const velho = antes[chave];
    const vale = (l) => serve(de, l, postos);
    let lugar = velho && vale(velho) ? velho : null;
    if (!lugar) for (const l of opcoes) if (vale(l)) { lugar = l; break; }
    if (!lugar) return false;
    lugares[chave] = lugar;
    postos.push({ ids, x: de.x + lugar.x, y: de.y + lugar.y, de });
    return true;
  };
  /* Quem já tinha lugar escolhe antes, para uma porta que chega não empurrar o botão da outra. */
  const emOrdem = (lista) => [...lista].sort((p, q) => (q.id in antes) - (p.id in antes) || (p.id < q.id ? -1 : 1));

  let botoes = [];
  const sozinhas = emOrdem(aVista);
  const faltam = sozinhas.filter((p) => !por([p.id], ancora(p), candidatos(p, tamanho), botoes));
  const naIlha = [];
  const vizinhas = (p, q) => Math.hypot(ancora(p).x - ancora(q).x, ancora(p).y - ancora(q).y) <= ATE_ONDE + tamanho;
  while (faltam.length) {
    // Todas as que disputam o mesmo espaço, de vizinha em vizinha.
    const grupo = [faltam.shift()];
    for (const p of grupo) for (const q of aVista) if (!grupo.includes(q) && !naIlha.includes(q.id) && vizinhas(p, q)) grupo.push(q);
    const ids = grupo.map((p) => p.id).sort();
    for (const id of ids) {
      const i = faltam.findIndex((p) => p.id === id);
      if (i >= 0) faltam.splice(i, 1);
      delete lugares[id];
    }
    botoes = botoes.filter((b) => !b.ids.some((id) => ids.includes(id)));
    const cabe = grupo.length > 1 && [...grupo].sort((p, q) => (p.id < q.id ? -1 : 1)).some((p) => por(ids, ancora(p), candidatos(p, tamanho), botoes));
    if (!cabe) naIlha.push(...ids);
  }
  return { botoes: botoes.sort((p, q) => (p.ids[0] < q.ids[0] ? -1 : 1)), fora, naIlha: naIlha.sort(), lugares };
}
