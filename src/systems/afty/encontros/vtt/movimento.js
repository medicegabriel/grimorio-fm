/* VTT dos Encontros, T-14 (E-07 e C-09). Livro 2.5.2, p.291 a 293 e 301.
   Fonte: 1d0713d52c818a9ab9f47b883d9887a0d227d174d30ffcce358874669a7a733a.
   O contexto vem da mesa: controle atual, espaços C-08, ataques escolhidos e ações livres no turno.
   Na Sala, a RPC tem a última palavra. O plano local não é uma autorização do servidor. */
import { AVISOS_DO_VTT, passoDoVtt } from "../redutor.js";
import { LOG_TIPOS } from "../afty-encontro.js";
import { bloqueioDeOportunidadeConteudo } from "../../ficha/ficha-conteudo-acesso.js";
import {
  CAMINHO_MAX, LIMITAR_DESLOCAMENTO, MODO_MOVIMENTO, normalizarAutorDoMovimento,
  normalizarConfMovimento, normalizarMovimento, normalizarPosicao,
} from "./contrato-chave.js";
import { RECUSAS } from "./contrato-sala.js";
import { arredondar2, celulaDoPonto, centroDaCelula, DIAGONAL, distancia3dM, distanciaEmCelulas, medirCaminho, medirPixels } from "./grade.js";
import { bloqueioNoPiso } from "./paredes.js";
import { estaNoPiso, ladoEmQuadrados } from "./tokens.js";
import { pisoDaCena } from "./telas/mapas.js";

const TIPOS = ["caminhada", "escalada", "voo"];
const ACOES = ["movimento", "bonus", "comum"];
const EPS = 1e-8;
const par = (p) => Array.isArray(p) ? p : [p?.x, p?.y];
const mesmoPonto = (a, b) => a[0] === b[0] && a[1] === b[1];
const altura = (t) => t.elevacao ?? 0;
const ehMestre = (autor) => autor.papel === "mestre";
const controlaToken = (autor, controla, id) => ehMestre(autor) || (autor.papel === "jogador" && controla.includes(id));
const recusa = (erro) => ({ estado: "recusado", erro });

/* Só retira pontos que não alteram a reta percorrida. Uma volta pelo mesmo lugar continua no caminho. */
function simplificarCaminho(pontos) {
  const caminho = [];
  for (const ponto of pontos) {
    const xy = par(ponto);
    if (xy.length !== 2) return null;
    const p = [arredondar2(xy[0]), arredondar2(xy[1])];
    if (!p.every(Number.isFinite)) return null;
    const b = caminho.at(-1);
    if (b && mesmoPonto(b, p)) continue;
    const a = caminho.at(-2);
    if (a) {
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const [ex, ey] = [p[0] - b[0], p[1] - b[1]];
      if (Math.abs(dx * ey - dy * ex) < EPS && dx * ex + dy * ey >= 0) caminho.pop();
    }
    caminho.push(p);
  }
  return caminho.length <= CAMINHO_MAX ? caminho : null;
}

function dentroDaForma({ tipo, pontos }, x, y) {
  if (tipo === "circulo") {
    const [[cx, cy], [bx, by]] = pontos;
    return Math.hypot(x - cx, y - cy) <= Math.hypot(bx - cx, by - cy);
  }
  if (tipo === "retangulo") {
    const [[ax, ay], [bx, by]] = pontos;
    return x >= Math.min(ax, bx) && x <= Math.max(ax, bx) && y >= Math.min(ay, by) && y <= Math.max(ay, by);
  }
  let dentro = false;
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) {
    const [ax, ay] = pontos[j];
    const [bx, by] = pontos[i];
    if (Math.abs((x - ax) * (by - ay) - (y - ay) * (bx - ax)) < EPS
        && x >= Math.min(ax, bx) && x <= Math.max(ax, bx) && y >= Math.min(ay, by) && y <= Math.max(ay, by)) return true;
    if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) dentro = !dentro;
  }
  return dentro;
}

function pegada(x, y, lado, grade) {
  const meia = (lado - 1) * grade.celulaPx / 2;
  const { c, l } = celulaDoPonto(x - meia, y - meia, grade);
  return { c, l, lado };
}

function sobrepoe(a, b) {
  return a.c < b.c + b.lado && a.c + a.lado > b.c && a.l < b.l + b.lado && a.l + a.lado > b.l;
}

function emTerrenoDificil(ocupacao, grade, terrenos) {
  for (let c = ocupacao.c; c < ocupacao.c + ocupacao.lado; c++) {
    for (let l = ocupacao.l; l < ocupacao.l + ocupacao.lado; l++) {
      const { x, y } = centroDaCelula(c, l, grade);
      if (terrenos.some((r) => dentroDaForma(r.forma, x, y))) return true;
    }
  }
  return false;
}

function medirTrajeto(caminho, de, para, grade, diagonal, tipo, lado, criaturas, piso) {
  const delta = para.elevacao - de.elevacao;
  const verticalM = Math.abs(delta);
  const custoVertical = tipo === "voo" ? verticalM * (delta > 0 ? 2 : 0.5) : verticalM;
  const deslocouNoPlano = caminho.length > 1;
  if (!(grade?.celulaPx > 0) || (grade.tipo ?? "quadrada") !== "quadrada") {
    const medida = deslocouNoPlano ? medirPixels(caminho, grade, { diagonal }) : { metros: 0 };
    return { metros: medida ? arredondar2(medida.metros + verticalM) : null, custoM: deslocouNoPlano ? null : custoVertical, ocupado: false };
  }

  const terrenos = (piso?.regioes ?? []).filter((r) => r.comportamento === "terrenoDificil");
  const outras = criaturas.map((c) => ({ ...pegada(c.x, c.y, c.lado, grade), elevacao: c.elevacao }));
  const ocupada = (p, z) => outras.some((a) => a.elevacao === z && sobrepoe(p, a));
  const chegada = pegada(para.x, para.y, lado, grade);
  const centros = caminho.map(([x, y]) => {
    const { c, l } = pegada(x, y, lado, grade);
    // No modo Euclidiano a reta começa no centro da célula, inclusive na conta do terreno.
    const centro = diagonal === DIAGONAL.EUCLIDIANA ? 0.5 : 0;
    return [c + centro, l + centro];
  });
  const medida = deslocouNoPlano ? medirCaminho(centros, {
    diagonal,
    metrosPorCelula: grade.metrosPorCelula,
    custoCelula: (c, l) => {
      const p = { c, l, lado };
      const dificil = emTerrenoDificil(p, grade, terrenos) || ocupada(p, de.elevacao);
      return dificil ? 2 : 1;
    },
  }) : { metros: 0, custoM: 0 };
  const verticalDificil = verticalM > 0 && emTerrenoDificil(chegada, grade, terrenos);
  return {
    metros: arredondar2(medida.metros + verticalM),
    custoM: medida.custoM + custoVertical * (verticalDificil ? 2 : 1),
    ocupado: ocupada(chegada, para.elevacao),
  };
}

function criaturasDoPiso(chave, encontro, cena, piso, id, espacos) {
  const criaturas = [];
  for (const c of encontro.combatentes) {
    const t = Object.hasOwn(chave.tokens, c.id) ? chave.tokens[c.id] : null;
    if (c.id === id || c.tipo === "marcador" || !estaNoPiso(t, cena, piso?.id)) continue;
    const espaco = espacos[c.id];
    criaturas.push({
      id: c.id, x: t.x, y: t.y, elevacao: altura(t), flags: c.flags,
      lado: ladoEmQuadrados({ tamanhoManual: t.tamanhoManual, espaco, metrosPorCelula: cena.grade?.metrosPorCelula }),
      alcanceCorpoM: espaco?.alcanceCorpoM,
    });
  }
  return criaturas;
}

function saoInimigos(a, b) {
  const doGrupo = (lado) => lado === "jogador" || lado === "aliado";
  return (a === "inimigo" && doGrupo(b)) || (b === "inimigo" && doGrupo(a));
}

/* DR-08 e DR-09. Mede entre os quadrados mais próximos das duas pegadas, pelo modo de diagonal da mesa, e combina com a elevação. */
function aoAlcance(p, z, inimigo, grade, diagonal) {
  const mpc = grade.metrosPorCelula ?? 1.5;
  const gap = (a, at, b, bt) => Math.max(0, a - b - bt + 1, b - a - at + 1);
  const dc = gap(p.c, p.lado, inimigo.c, inimigo.lado);
  const dl = gap(p.l, p.lado, inimigo.l, inimigo.lado);
  return distancia3dM(distanciaEmCelulas(dc, dl, diagonal) * mpc, z - inimigo.elevacao) <= inimigo.alcance + EPS;
}

function oferecerReacoes({ caminho, de, para, lado, grade, diagonal, criaturas, combatente, opId, contexto }) {
  if (contexto.desengajou || !(grade?.celulaPx > 0) || (grade.tipo ?? "quadrada") !== "quadrada") return [];
  const alcances = contexto.alcancesCorpoM ?? {};
  const inimigos = criaturas.flatMap((c) => {
    const alcance = Object.hasOwn(alcances, c.id) ? alcances[c.id] : c.alcanceCorpoM;
    if (c.flags?.abatido || !saoInimigos(c.flags?.lado, combatente.flags?.lado)
        || !Number.isFinite(alcance) || alcance <= 0
        || bloqueioDeOportunidadeConteudo(contexto.sessaoMovente, c.id)) return [];
    return [{ ...c, ...pegada(c.x, c.y, c.lado, grade), alcance }];
  });
  if (!inimigos.length) return [];

  const pontos = caminho.map(([x, y]) => pegada(x, y, lado, grade));
  const dentro = new Set(inimigos.filter((c) => aoAlcance(pontos[0], de.elevacao, c, grade, diagonal)).map((c) => c.id));
  const pedidos = new Map();
  /* T-42 (2026-12-21): o ataque acontece ANTES de o token sair, no último ponto ainda ao alcance. `saida` é o centro do token
     nesse ponto (pixels do mapa) com a elevação dele, para a análise do ataque medir distância, cobertura e flanco de lá. */
  const centroDe = (p) => {
    const centro = centroDaCelula(p.c, p.l, grade);
    const meia = ((p.lado ?? lado) - 1) * grade.celulaPx / 2;
    return centro ? { x: centro.x + meia, y: centro.y + meia } : null;
  };
  let anterior = { p: pontos[0], z: de.elevacao };
  const conferir = (p, z, elevacaoAnterior = z) => {
    for (const c of inimigos) {
      if (c.elevacao > Math.min(elevacaoAnterior, z) && c.elevacao < Math.max(elevacaoAnterior, z)
          && aoAlcance(p, c.elevacao, c, grade, diagonal)) dentro.add(c.id);
      if (aoAlcance(p, z, c, grade, diagonal)) {
        dentro.add(c.id);
      } else if (dentro.delete(c.id) && !pedidos.has(c.id)) {
        const centro = centroDe(anterior.p);
        pedidos.set(c.id, {
          tipo: "ataqueDeOportunidade", estado: "pendente", rotulo: "Ataque de Oportunidade",
          opId, atacanteId: c.id, alvoId: combatente.id,
          destinatarios: contexto.controladores?.[c.id] ?? [],
          ...(centro ? { saida: { ...centro, elevacao: anterior.z } } : {}),
        });
      }
    }
    anterior = { p, z };
  };
  // A medição da grade percorre o traçado a cada quadrado, mesmo em um caminho com dois pontos.
  medirCaminho(pontos.map(({ c, l }) => [c, l]), {
    custoCelula: (c, l) => { conferir({ c, l, lado }, de.elevacao); return 1; },
  });
  conferir(pontos.at(-1), para.elevacao, de.elevacao);
  return [...pedidos.values()];
}

function avaliarOrcamento(custoM, tipo, limite, deslocamentoM, turno, usarAcoes, andarSemAcoes) {
  if (custoM === null || !Number.isFinite(deslocamentoM)) return { aviso: "Deslocamento Manual" };
  if (!turno || limite === LIMITAR_DESLOCAMENTO.NAO) return {};
  const saldo = turno.saldosM?.[tipo] ?? 0;
  const disponiveis = ACOES.filter((a) => turno.acoes?.includes(a));
  const iniciar = custoM > EPS && saldo === 0 && turno.saldosM?.[tipo] == null && disponiveis[0] === "movimento";
  const escolhidas = iniciar ? [disponiveis.shift()] : [];
  const falta = Math.max(0, custoM - saldo - escolhidas.length * deslocamentoM);
  if (falta > EPS) {
    const quantidade = deslocamentoM > 0 ? Math.ceil((falta - EPS) / deslocamentoM) : Infinity;
    const sugeridas = disponiveis.slice(0, quantidade);
    if (limite === LIMITAR_DESLOCAMENTO.AUTOMATICO) {
      if (quantidade > disponiveis.length) return recusa("Deslocamento Insuficiente");
      escolhidas.push(...sugeridas);
    } else if (!(andarSemAcoes && quantidade > disponiveis.length)) {
      const selecao = new Set(usarAcoes);
      if (selecao.size !== quantidade || [...selecao].some((a) => !disponiveis.includes(a))) {
        return { estado: "escolherAcao", escolha: { disponiveis, sugeridas, faltamM: arredondar2(falta) } };
      }
      escolhidas.push(...selecao);
    }
  }
  return { gasto: { tipo, acoes: escolhidas, saldoM: Math.max(0, saldo + escolhidas.length * deslocamentoM - custoM) } };
}

/*
 * caminho contém os pontos intermediários em pixels. O início e o fim vêm do token e do destino.
 * turno.saldosM guarda os metros restantes por tipo após Andar, Escalar ou Voar. O chamador aplica
 * gasto somente após a gravação e fornece o saldo corrente ao repetir ou aceitar um pedido.
 * Em controle da Sala, controladores e mestres vêm da projeção autorizada para a operação.
 * entrada.andarSemAcoes (autor, 2026-12-22): no mapa do Mestre, em Sugerir, quando nem as ações que sobram cobrem o caminho (ou
 * não é a vez do token) não há o que perguntar e o Mestre anda. Só vale com o autor Mestre.
 */
function planejar(contexto, entrada, aprovado = false) {
  const { chave, encontro, cena, espacos = {}, controla = [], naSala = false } = contexto;
  const { id, destino, caminho = [], tipo = "caminhada", versaoEsperada, opId, em, usarAcoes = [], permitirOcupado = false } = entrada;
  const autor = normalizarAutorDoMovimento(contexto.autor);
  if (!controlaToken(autor, controla, id)) return recusa(RECUSAS.SEM_PERMISSAO);
  if (encontro?.status === "finalizado") return recusa(AVISOS_DO_VTT.MAPA_INDISPONIVEL);
  const token = chave?.tokens && Object.hasOwn(chave.tokens, id) ? chave.tokens[id] : null;
  const combatente = encontro?.combatentes?.find((c) => c.id === id);
  if (!token || token.cenaId !== cena?.id) return recusa(AVISOS_DO_VTT.FORA_DO_MAPA);
  if (!combatente) return recusa(AVISOS_DO_VTT.COMBATENTE_AUSENTE);
  if (chave.trilha?.some((m) => m.opId === opId)) return { estado: "repetido" };
  if (versaoEsperada != null && (token.versao ?? 0) !== versaoEsperada) return recusa(AVISOS_DO_VTT.MOVIDO_POR_OUTRA_PESSOA);

  const conf = normalizarConfMovimento(chave.movimento);
  const emLuta = encontro.status === "ativo";
  const modoNaLuta = Object.hasOwn(conf.excecoes, id) ? conf.excecoes[id] : conf.modo;
  const modo = emLuta ? modoNaLuta : MODO_MOVIMENTO.LIVRE;
  if (!ehMestre(autor) && modo === MODO_MOVIMENTO.NA_VEZ && encontro.ativoId !== id) return recusa("Fora da Vez");

  const de = { x: token.x, y: token.y, elevacao: altura(token) };
  const para = normalizarPosicao({ cenaId: token.cenaId, piso: token.piso, x: destino?.x, y: destino?.y });
  if (!para || !Array.isArray(caminho) || !TIPOS.includes(tipo)) return recusa(AVISOS_DO_VTT.MOVIMENTO_INVALIDO);
  para.elevacao = destino.elevacao === undefined ? de.elevacao : arredondar2(destino.elevacao);
  if (!Number.isFinite(para.elevacao) || (tipo === "caminhada" && para.elevacao !== de.elevacao)) {
    return recusa(AVISOS_DO_VTT.MOVIMENTO_INVALIDO);
  }

  const pontos = simplificarCaminho([[de.x, de.y], ...caminho, [para.x, para.y]]);
  if (!pontos) return recusa(AVISOS_DO_VTT.MOVIMENTO_INVALIDO);
  if (pontos.length === 1 && de.elevacao === para.elevacao) return { estado: "semMovimento" };
  const piso = pisoDaCena(cena, token.piso);
  if (!ehMestre(autor) && pontos.some((p, i) => i > 0 && bloqueioNoPiso({ a: pontos[i - 1], b: p }, piso).movimento)) {
    return recusa(RECUSAS.CAMINHO_BLOQUEADO);
  }

  const espaco = espacos[id];
  const grade = cena.grade;
  const lado = ladoEmQuadrados({ tamanhoManual: token.tamanhoManual, espaco, metrosPorCelula: grade?.metrosPorCelula });
  const criaturas = criaturasDoPiso(chave, encontro, cena, piso, id, espacos);
  const medida = medirTrajeto(pontos, de, para, grade, conf.diagonal, tipo, lado, criaturas, piso);
  if (medida.ocupado && !(ehMestre(autor) && permitirOcupado)) return recusa("Espaço Ocupado");

  const deslocamentoM = espaco?.deslocamentoM?.[tipo] ?? null;
  const turno = emLuta ? (contexto.turno ?? {}) : null;
  const orcamento = avaliarOrcamento(medida.custoM, tipo, conf.limitar, deslocamentoM, turno, usarAcoes,
    ehMestre(autor) && entrada.andarSemAcoes === true);
  const medicao = { metros: medida.metros, custoM: arredondar2(medida.custoM), deslocamentoM };
  if (orcamento.estado) return { ...orcamento, ...medicao };

  const publico = naSala ? [...(contexto.mestres ?? []), ...(contexto.controladores?.[id] ?? [])] : [];
  // C-09 conserva de/para em 2D. Esta extensão local dá precondição e inverso ao Desfazer de elevação.
  const elevacaoM = para.elevacao !== de.elevacao ? { de: de.elevacao, para: para.elevacao } : null;
  const gravado = normalizarMovimento({
    opId, tokenId: id, de: token, para: { cenaId: para.cenaId, piso: para.piso, x: para.x, y: para.y },
    caminho: pontos, custoM: medicao.custoM, autor, modo, publico, em,
    ...(!naSala && elevacaoM ? { elevacaoM } : {}),
  });
  if (!gravado) return recusa(AVISOS_DO_VTT.MOVIMENTO_INVALIDO);
  if (!aprovado && modo === MODO_MOVIMENTO.APROVACAO && !ehMestre(autor)) {
    return {
      estado: "pedido", aviso: RECUSAS.PRECISA_DE_APROVACAO, ...medicao,
      pedido: {
        opId, id, autor, versaoEsperada: token.versao ?? 0, em: gravado.em, tipo, usarAcoes,
        destino: { x: para.x, y: para.y, elevacao: para.elevacao }, caminho: pontos.slice(1, -1),
      },
    };
  }

  const movimento = {
    opId: gravado.opId, caminho: gravado.caminho, custoM: gravado.custoM, autor: gravado.autor,
    modo: gravado.modo, publico: gravado.publico, em: gravado.em,
    ...(gravado.elevacaoM ? { elevacaoM: gravado.elevacaoM } : {}),
  };
  const acao = { tipo: "MOVER_TOKEN", id, x: para.x, y: para.y, versaoEsperada: token.versao ?? 0, movimento };
  const reacoes = emLuta ? oferecerReacoes({
    caminho: pontos, de, para, lado, grade, diagonal: conf.diagonal, criaturas, combatente, opId, contexto,
  }) : [];
  return { estado: "mover", ...medicao, ...orcamento, acao, elevacaoM, reacoes };
}

export const planejarMovimento = (contexto, entrada) => planejar(contexto, entrada);

/* Só o Mestre/co-Mestre responde. O chamador fornece os controles e o turno atuais do solicitante. */
export function responderPedidoMovimento(contexto, pedido, aceitar) {
  if (!ehMestre(normalizarAutorDoMovimento(contexto.autor))) return recusa(RECUSAS.SEM_PERMISSAO);
  if (pedido?.autor?.papel !== "jogador" || !Number.isInteger(pedido.versaoEsperada)) return recusa(RECUSAS.PEDIDO_DESATUALIZADO);
  if (!aceitar) return { estado: "negado" };
  const plano = planejar({ ...contexto, autor: pedido.autor }, { ...pedido, permitirOcupado: false }, true);
  return plano.estado === "mover" || plano.estado === "repetido" ? plano : recusa(RECUSAS.PEDIDO_DESATUALIZADO);
}

/** Revalida sobre a chave e o Encontro do gancho. Só entrega reações e gasto se tiver gravado.
 *  filtrarReacoes(plano) devolve os pedidos que a mesa mantém (o item Reações, montado pela tela). Sem ele valem
 *  todas as reações do plano. Com ele, o retorno traz só os pedidos devolvidos e o Registro nomeia só esses atacantes. */
export function operarMovimentoLocal(acoes, contexto, entrada, resposta = null, filtrarReacoes = null) {
  if (contexto.naSala) return recusa(RECUSAS.SEM_PERMISSAO);
  let plano;
  let encontroAtual;
  const gravacao = acoes.vtt((chave, ctx) => {
    encontroAtual = ctx.encontro;
    const atual = { ...contexto, chave, encontro: ctx.encontro };
    plano = resposta === null ? planejarMovimento(atual, entrada) : responderPedidoMovimento(atual, entrada, resposta);
    if (plano.estado !== "mover") return chave;
    const movida = passoDoVtt(plano.acao)(chave, ctx);
    if (movida === chave || !plano.elevacaoM) return movida;
    return passoDoVtt({ tipo: "AJUSTAR_TOKEN", id: plano.acao.id, campos: { elevacao: plano.elevacaoM.para } })(movida, ctx);
  });
  if (!gravacao.ok) return recusa(gravacao.erro);
  if (plano?.estado === "mover" && !gravacao.mudou) return { estado: "semMovimento" };
  if (plano?.estado !== "mover") return plano;
  if (typeof filtrarReacoes === "function") {
    const mantidas = filtrarReacoes(plano);
    plano = { ...plano, reacoes: Array.isArray(mantidas) ? mantidas : [] };
  }
  if (plano.reacoes.length) {
    const nome = (id) => encontroAtual.combatentes.find((c) => c.id === id)?.nome ?? id;
    const alvoId = plano.acao.id;
    const atacantes = plano.reacoes.map((r) => nome(r.atacanteId)).join(", ");
    const registro = acoes.despachar({
      tipo: "REGISTRAR", tipoLog: LOG_TIPOS.LIVRE, combatenteId: alvoId,
      mensagem: `Ataque de Oportunidade: pedido de reação de ${atacantes} contra ${nome(alvoId)}.`,
    });
    if (!registro?.ok) return { ...plano, aviso: registro?.erro ?? "Registro de Reação Indisponível" };
  }
  return plano;
}

export function desfazerMovimentoLocal(acoes, opId) {
  return acoes.vtt((chave, ctx) => {
    const mov = chave.trilha?.find((m) => m.opId === opId);
    const elevacao = mov?.elevacaoM;
    const desfeita = passoDoVtt({ tipo: "DESFAZER_MOVIMENTO", opId })(chave, ctx);
    if (!Number.isFinite(elevacao?.de) || !Number.isFinite(elevacao.para)) return desfeita;
    if (altura(chave.tokens[mov.tokenId]) !== elevacao.para) throw new Error(AVISOS_DO_VTT.TOKEN_MUDOU);
    return passoDoVtt({ tipo: "AJUSTAR_TOKEN", id: mov.tokenId, campos: { elevacao: elevacao.de } })(desfeita, ctx);
  });
}
