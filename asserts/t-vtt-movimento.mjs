/* T-14, E-07, C-09. Livro 2.5.2, p.291 a 293 e 301.
   Fonte: 1d0713d52c818a9ab9f47b883d9887a0d227d174d30ffcce358874669a7a733a. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.js'))return n(s+'.js',c);throw e}}",
  import.meta.url,
);

await import("../src/systems/afty/afty-derive.js");
const { planejarMovimento, responderPedidoMovimento, operarMovimentoLocal, desfazerMovimentoLocal } =
  await import("../src/systems/afty/encontros/vtt/movimento.js");
const { aplicarNoVtt } = await import("../src/systems/afty/encontros/usar-encontro.js");
const { redutorDoEncontro } = await import("../src/systems/afty/encontros/redutor.js");
const { normalizarChaveVtt, CAMINHO_MAX, TRILHA_MAX } = await import("../src/systems/afty/encontros/vtt/contrato-chave.js");
const { normalizarCena } = await import("../src/systems/afty/encontros/vtt/contrato-cena.js");

let ok = 0;
const bad = [];
function t(nome, achou, esperado) {
  if (JSON.stringify(achou) === JSON.stringify(esperado)) ok++;
  else bad.push(nome + ": " + JSON.stringify(achou) + " != " + JSON.stringify(esperado));
}

const autor = { conta: "bia", papel: "jogador", combatente: "p" };
const mestre = { papel: "mestre", conta: "ana" };
const encontro = {
  id: "encontro", status: "ativo", ativoId: "p",
  combatentes: [
    { id: "p", nome: "Bia", tipo: "personagem", flags: { lado: "jogador" } },
    { id: "c", nome: "Cai", tipo: "criatura", flags: { lado: "inimigo" } },
  ],
};
const cenaDe = (piso = {}, grade = {}) => normalizarCena({
  id: "cena", versao: 1, nome: "Cena", largura: 4000, altura: 4000,
  grade: { tipo: "quadrada", celulaPx: 100, metrosPorCelula: 1.5, ...grade },
  pisos: [{ id: "piso", ...piso }, { id: "outro" }],
});
const token = { cenaId: "cena", piso: "piso", x: 50, y: 50, elevacao: 0, versao: 3 };
const monstro = { ...token, x: 150 };
const c08 = (caminhada = 9, voo = 9, escalada = 6) => ({ deslocamentoM: { caminhada, voo, escalada }, alcanceCorpoM: 1.5 });
const base = {
  chave: normalizarChaveVtt({ versao: 1, encontroId: "encontro", tokens: { p: token } }),
  encontro, cena: cenaDe(), espacos: { p: c08(), c: c08() }, autor, controla: ["p"],
  controladores: { p: ["bia", "lia"], c: ["cai"] }, mestres: ["ana", "rui"],
};
const entrada = { id: "p", opId: "op1", em: 1000, destino: { x: 250, y: 50 } };
const conf = (movimento, b = base) => ({ ...b, chave: { ...b.chave, movimento } });
const cm = (tokenC = monstro, b = base) => ({ ...b, chave: { ...b.chave, tokens: { p: token, c: tokenC } } });
const plano = (contexto = base, muda = {}) => planejarMovimento(contexto, { ...entrada, ...muda });
const destino = (x, y = 50, elevacao) => ({ destino: { x, y, elevacao } });
const auto = conf({ limitar: "automatico" });
const turno = (saldosM = {}, acoes = ["movimento", "bonus", "comum"]) => ({ saldosM, acoes });

t("C-01, sem configuração, só na vez na luta", plano().acao?.movimento.modo, "naVez");
t("o padrão deixa limitar desligado mesmo além de 9 m", plano({ ...base, turno: turno() }, destino(1050)).estado, "mover");
const foraDaVez = { ...encontro, ativoId: "c" };
const outraVez = { ...base, encontro: foraDaVez };
t("Só na Vez recusa fora da vez", plano(outraVez).erro, "Fora da Vez");
t("Livre aceita fora da vez", plano(conf({ modo: "livre" }, outraVez)).estado, "mover");
t("a exceção por token vence o modo da mesa", plano(conf({ modo: "naVez", excecoes: { p: "livre" } }, outraVez)).estado, "mover");
t("a exceção também pode ser mais restritiva", plano(conf({ modo: "livre", excecoes: { p: "naVez" } }, outraVez)).erro, "Fora da Vez");
for (const modo of ["livre", "naVez", "aprovacao"]) {
  const preparo = conf({ modo }, { ...outraVez, encontro: { ...encontro, status: "planejando" } });
  t("no preparo " + modo + " é efetivamente Livre", plano(preparo).acao?.movimento.modo, "livre");
}
t("espectador não move, mesmo com o id na lista", plano({ ...base, autor: { papel: "espectador" } }).erro, "Sem Permissão");
t("jogador sem controle não move", plano({ ...base, controla: [] }).erro, "Sem Permissão");
t("delegado fornecido no controle atual segue o modo", plano({ ...outraVez, autor: { papel: "jogador", conta: "lia" } }).erro, "Fora da Vez");
t("Mestre ou co-Mestre usa o papel Mestre e ignora vez e aprovação", plano(conf({ modo: "aprovacao" }, { ...outraVez, autor: mestre, controla: [] })).estado, "mover");
t("sem movimento não escreve trilha", plano(base, destino(50)).estado, "semMovimento");
t("versão que mudou recusa o arrasto", plano(base, { versaoEsperada: 2 }).erro, "Movido por Outra Pessoa");

const aprovar = conf({ modo: "aprovacao" });
const aceitando = { ...aprovar, autor: mestre };
const pedido = plano(aprovar).pedido;
t("pedido só guarda intenção e versão, com destino para o fantasma", [pedido?.versaoEsperada, pedido?.destino, plano(aprovar).acao],
  [3, { x: 250, y: 50, elevacao: 0 }, undefined]);
t("o solicitante não aprova o próprio pedido", responderPedidoMovimento(aprovar, pedido, true).erro, "Sem Permissão");
t("o Mestre pode recusar o pedido", responderPedidoMovimento(aceitando, pedido, false).estado, "negado");
t("aprovação usa o autor e o modo de quem moveu", responderPedidoMovimento(aceitando, pedido, true).acao?.movimento.autor, autor);
t("revogar controle invalida o pedido", responderPedidoMovimento({ ...aceitando, controla: [] }, pedido, true).erro, "Pedido Desatualizado");
t("nova versão invalida o pedido", responderPedidoMovimento({
  ...aceitando, chave: { ...aceitando.chave, tokens: { p: { ...token, versao: 4 } } },
}, pedido, true).erro, "Pedido Desatualizado");
const parede = { id: "parede", a: [125, 0], b: [125, 100], tipo: "parede" };
const bloqueada = { ...base, cena: cenaDe({ paredes: [parede] }) };
t("parede bloqueia o segmento sem waypoints", plano(bloqueada).erro, "Caminho Bloqueado");
t("Mestre passa pela parede", plano({ ...bloqueada, autor: mestre }).estado, "mover");
t("waypoints contornam a parede", plano(bloqueada, { caminho: [[100, 150], [180, 150]] }).estado, "mover");
t("parede acrescentada depois invalida o pedido", responderPedidoMovimento({ ...aceitando, cena: bloqueada.cena }, pedido, true).erro, "Pedido Desatualizado");
const porta = { ...parede, id: "porta", estado: "fechada" };
t("porta fechada bloqueia", plano({ ...base, cena: cenaDe({ portas: [porta] }) }).erro, "Caminho Bloqueado");
t("porta aberta libera", plano({ ...base, cena: cenaDe({ portas: [{ ...porta, estado: "aberta" }] }) }).estado, "mover");

const p291 = plano({ ...auto, turno: turno({}, ["movimento"]) }, destino(650));
t("p.291, Andar padrão percorre 9 m usando a Ação de Movimento", [p291.custoM, p291.gasto],
  [9, { tipo: "caminhada", acoes: ["movimento"], saldoM: 0 }]);
const p292 = { ...auto, espacos: { p: c08(12) }, turno: turno({}, ["movimento"]) };
const seis = plano(p292, destino(450));
const outrosSeis = plano({ ...p292, turno: turno({ caminhada: seis.gasto?.saldoM }, []) }, destino(450));
t("p.292, 12 m divididos em 6 m antes e 6 m depois da outra ação", [seis.gasto?.saldoM, outrosSeis.gasto?.saldoM, outrosSeis.gasto?.acoes], [6, 0, []]);
const autosaldo = { ...auto, turno: turno({ caminhada: 0 }, ["bonus", "comum"]) };
t("Automático usa a ação disponível de menor hierarquia para o deslocamento extra", plano(autosaldo, destino(350)).gasto?.acoes, ["bonus"]);
t("Livre fora da vez também respeita o orçamento da mesa", plano(conf({ modo: "livre", limitar: "automatico" }, {
  ...outraVez, turno: turno({ caminhada: 1 }, []),
})).erro, "Deslocamento Insuficiente");
t("Automático bloqueia quando nem as ações cobrem", plano({ ...autosaldo, turno: turno({ caminhada: 1 }, []) }).erro, "Deslocamento Insuficiente");
const sugerir = conf({ limitar: "sugerir" }, autosaldo);
t("DR-14, Sugerir pergunta já com a ação escolhida", plano(sugerir, destino(350)).escolha,
  { disponiveis: ["bonus", "comum"], sugeridas: ["bonus"], faltamM: 4.5 });
t("Sugerir respeita a ação escolhida ao confirmar", plano(sugerir, { ...destino(350), usarAcoes: ["comum"] }).gasto?.acoes, ["comum"]);
t("Sugerir não consome ação indisponível", plano(sugerir, { usarAcoes: ["movimento"] }).estado, "escolherAcao");
/* N2 (autor, 2026-12-22): no mapa do Mestre, sem ação que baste ou fora da vez, ele anda mesmo assim. */
const semTeto = { andarSemAcoes: true };
const nemTudo = conf({ limitar: "sugerir" }, { ...base, autor: mestre, turno: turno({}, ["movimento"]) });
t("N2, sem a marca a Sugerir segue perguntando o que não fecha", plano(nemTudo, destino(1050)).estado, "escolherAcao");
const andou = plano(nemTudo, { ...destino(1050), ...semTeto });
t("N2, sem ação que baste o Mestre anda, e gasta só o Movimento que iniciou", [andou.estado, andou.gasto], ["mover", { tipo: "caminhada", acoes: ["movimento"], saldoM: 0 }]);
const sugerirFora = conf({ limitar: "sugerir" }, { ...outraVez, autor: mestre });
t("N2, fora da vez o Mestre anda", [plano(sugerirFora, destino(350)).estado, plano(sugerirFora, { ...destino(350), ...semTeto }).estado], ["escolherAcao", "mover"]);
t("N2, quando as ações cobrem ainda pergunta", plano({ ...sugerir, autor: mestre }, { ...destino(350), ...semTeto }).escolha?.sugeridas, ["bonus"]);
t("N2, no Automático continua bloqueando", plano({ ...autosaldo, autor: mestre, turno: turno({ caminhada: 1 }, []) }, semTeto).erro, "Deslocamento Insuficiente");
const doJogador = { ...conf({ limitar: "sugerir", modo: "livre" }, outraVez), autor: { papel: "jogador" }, controla: ["p"] };
t("N2, a marca não vale para o jogador", plano(doJogador, { ...destino(350), ...semTeto }).estado, "escolherAcao");
const outroTipo = plano({ ...auto, turno: turno({ caminhada: 8, escalada: 0 }, ["bonus"]) }, { tipo: "escalada" });
t("escalada usa ação própria e não reutiliza saldo de caminhada", outroTipo.gasto, { tipo: "escalada", acoes: ["bonus"], saldoM: 3 });
t("voo usa saldo próprio entre dois movimentos", plano({ ...auto, turno: turno({ caminhada: 0, voo: 4 }, []) }, { tipo: "voo" }).gasto?.saldoM, 1);
t("zero no motor, como Caído, bloqueia voo no Automático",
  plano({ ...auto, turno: turno(), espacos: { p: c08(9, 0) } }, { tipo: "voo" }).erro, "Deslocamento Insuficiente");
t("nulo do C-08 vai para Manual, distinto de zero",
  plano({ ...auto, turno: turno(), espacos: { p: c08(9, null) } }, { tipo: "voo" }).aviso, "Deslocamento Manual");

t("subida de 1,5 m custa 3 m", plano(base, { ...destino(50, 50, 1.5), tipo: "voo" }).custoM, 3);
t("descida de 3 m custa 1,5 m", plano(base, { ...destino(50, 50, -3), tipo: "voo" }).custoM, 1.5);
t("escalada mantém custo vertical 1 para 1", plano(base, { ...destino(50, 50, 3), tipo: "escalada" }).custoM, 3);
t("caminhada não altera elevação", plano(base, destino(50, 50, 3)).estado, "recusado");
t("voo paga as partes horizontal e vertical", plano(base, { ...destino(250, 50, 1.5), tipo: "voo" }).custoM, 6);

const caixa = { id: "lama", comportamento: "terrenoDificil", forma: { tipo: "retangulo", pontos: [[100, 0], [199, 99]] } };
const circulo = { ...caixa, forma: { tipo: "circulo", pontos: [[150, 50], [180, 50]] } };
const poligono = { ...caixa, forma: { tipo: "poligono", pontos: [[100, 0], [200, 0], [200, 100], [100, 100]] } };
const lama = (regiao, b = base) => ({ ...b, cena: cenaDe({ regioes: [regiao] }) });
for (const regiao of [caixa, circulo, poligono]) {
  t("terreno " + regiao.forma.tipo + ": 1 quadrado difícil e 1 normal", plano(lama(regiao)).custoM, 4.5);
}
t("terreno difícil também pode afetar o voo", plano(lama(caixa), { ...destino(150, 50, 1.5), tipo: "voo" }).custoM, 9);
t("só a região de Terreno Difícil muda o custo", plano(lama({ ...caixa, comportamento: "escuridao" })).custoM, 3);
t("espaço de inimigo custa em dobro", plano(cm()).custoM, 4.5);
const comAliado = { ...cm(), encontro: { ...encontro, combatentes: [encontro.combatentes[0], { id: "c", flags: { lado: "aliado" } }] } };
t("espaço de aliado custa em dobro, Livro p.293", plano(comAliado).custoM, 4.5);
t("criatura e região difícil no mesmo quadrado dobram uma só vez", plano(lama(caixa, cm())).custoM, 4.5);
t("DR-13 bloqueia terminar em espaço ocupado", plano(cm(), destino(150)).erro, "Espaço Ocupado");
t("Mestre pode permitir a sobreposição deliberadamente", plano({ ...cm(), autor: mestre }, { ...destino(150), permitirOcupado: true }).estado, "mover");
t("outra elevação permite terminar acima da criatura", plano(cm(), { ...destino(150, 50, 3), tipo: "voo" }).estado, "mover");
t("outro piso não interfere no custo", plano(cm({ ...monstro, piso: "outro" })).custoM, 3);
t("pegada Grande bloqueia o destino além da célula central", plano(cm({ ...monstro, x: 200, y: 100, tamanhoManual: "grande" })).erro, "Espaço Ocupado");
t("três quadrados de diagonal pelos três modos", ["chebyshev", "alternada", "euclidiana"].map((diagonal) => plano(conf({ diagonal }), destino(350, 350)).custoM),
  [4.5, 6, 6.36]);
t("diagonal Alternada conta os pontos de passagem", plano(conf({ diagonal: "alternada" }), { ...destino(250, 50), caminho: [[150, 150]] }).custoM, 4.5);
t("Euclidiana mede Terreno Difícil atravessado em ambas as direções", [plano(lama(caixa, conf({ diagonal: "euclidiana" }))).custoM,
  plano(lama(caixa, { ...conf({ diagonal: "euclidiana" }), chave: { ...conf({ diagonal: "euclidiana" }).chave, tokens: { p: { ...token, x: 250 } } } }), destino(50)).custoM], [4.5, 4.5]);
t("calibração ausente mantém custo manual", plano({ ...base, cena: cenaDe({}, { celulaPx: 0 }) }).custoM, null);

const reagente = cm();
const reacao = plano(reagente, destino(350)).reacoes?.[0];
t("p.293 e DR-08, sair do alcance oferece somente um pedido ao controlador",
  reacao, { tipo: "ataqueDeOportunidade", estado: "pendente", rotulo: "Ataque de Oportunidade", opId: "op1", atacanteId: "c", alvoId: "p", destinatarios: ["cai"], saida: { x: 250, y: 50, elevacao: 0 } });
t("permanecer ao alcance não oferece reação", plano(reagente).reacoes, []);
t("Desengajar suprime o pedido", plano({ ...reagente, desengajou: true }, destino(350)).reacoes, []);
t("Desengajar nativo da sessão também impede o pedido", plano({
  ...reagente, sessaoMovente: { uso: { ativos: { agil: { origem: "lut_acao_agil", parametros: { comando: "desengajar" } } } } },
}, destino(350)).reacoes, []);
t("reação de oportunidade só durante a luta", plano({ ...reagente, encontro: { ...encontro, status: "planejando" } }, destino(350)).reacoes, []);
t("aliado não faz Ataque de Oportunidade", plano(comAliado, destino(350)).reacoes, []);
t("entrar e sair do alcance no meio do mesmo trecho oferece a reação", plano(cm({ ...monstro, x: 350 }), destino(650)).reacoes?.length, 1);
t("sair duas vezes no mesmo movimento gera um pedido, preservando a volta", plano(reagente, { ...destino(350), caminho: [[350, 50], [50, 50]] }).reacoes?.length, 1);
t("perder o alcance vertical oferece a reação", plano(reagente, { ...destino(50, 50, 3), tipo: "voo" }).reacoes?.length, 1);
// T-42: o ataque acontece no último ponto ainda ao alcance, de onde a análise do ataque mede.
t("a saída é o último ponto ao alcance, com a elevação de lá", plano(reagente, { ...destino(50, 50, 3), tipo: "voo" }).reacoes?.[0]?.saida, { x: 50, y: 50, elevacao: 0 });
t("saindo pela volta, a saída é o ponto antes da volta", plano(cm({ ...monstro, x: 350 }), destino(650)).reacoes?.[0]?.saida, { x: 450, y: 50, elevacao: 0 });
t("alcance da arma escolhida mantém o inimigo engajado", plano({ ...reagente, alcancesCorpoM: { c: 3 } }, destino(350)).reacoes, []);
t("alcance desconhecido na linha escolhida não vira o valor base", plano({ ...reagente, alcancesCorpoM: { c: null } }, destino(350)).reacoes, []);

// Defeito T-38 e T-42: o vão entre as pegadas segue o modo de diagonal da mesa. Inimigo em (1,0), o token vai de (0,0) a (2,1).
const nasDiagonais = (diagonal, ...resto) => plano(conf({ diagonal }, reagente), { ...destino(250, 150), ...resto[0] }).reacoes?.length;
t("vizinho na diagonal segue engajado em Chebyshev", nasDiagonais("chebyshev"), 0);
t("vizinho na diagonal segue engajado em Alternada", nasDiagonais("alternada"), 0);
t("Euclidiana mede a diagonal em linha reta e oferece a reação", nasDiagonais("euclidiana"), 1);
t("sem modo escolhido vale o padrão Chebyshev", plano(reagente, destino(250, 150)).reacoes?.length, 0);
t("dois quadrados de vão em diagonal saem do alcance nos três modos", ["chebyshev", "alternada", "euclidiana"].map((d) => nasDiagonais(d, destino(450, 250))), [1, 1, 1]);
t("o vão em diagonal mantém a parte vertical", plano(conf({ diagonal: "chebyshev" }, reagente), { ...destino(250, 150, 3), tipo: "voo" }).reacoes?.length, 1);

// T-38 e T-42 (2026-12-21): a medida do engajamento e a do alcance do ataque (automacao/alcance.js) são a mesma conta nos três
// modos de diagonal. O inimigo fica em (0,0), o token sai de (1,1) e se afasta: a reação sai se, e só se, o alcance diz que o
// ponto final ficou além do alcance corpo a corpo do inimigo.
{
  const { distanciaEntreTokens } = await import("../src/systems/afty/encontros/vtt/automacao/alcance.js");
  const GRADE = { tipo: "quadrada", celulaPx: 100, metrosPorCelula: 1.5 };
  const pos = (c, l) => ({ x: c * 100 + 50, y: l * 100 + 50 });
  const divergem = [];
  for (const diagonal of ["chebyshev", "alternada", "euclidiana"]) {
    for (const alcance of [3, 4.5, 6]) {
      for (let c = 1; c <= 6; c++) for (let l = 1; l <= 6; l++) {
        const ctx = { ...base, alcancesCorpoM: { c: alcance }, chave: { ...base.chave, movimento: { diagonal }, tokens: { p: { ...token, ...pos(1, 1) }, c: { ...token, ...pos(0, 0) } } } };
        const oferece = (plano(ctx, destino(pos(c, l).x, pos(c, l).y)).reacoes?.length ?? 0) > 0;
        const m = distanciaEntreTokens({ atacante: { id: "c", ...pos(0, 0), lado: 1, elevacao: 0 }, alvo: { id: "p", ...pos(c, l), lado: 1, elevacao: 0 }, grade: GRADE, diagonal }).distanciaM;
        if (oferece !== m > alcance + 0.005) divergem.push([diagonal, alcance, c, l, m, oferece]);
      }
    }
  }
  t("engajamento e alcance do ataque concordam nos três modos de diagonal", divergem, []);
  t("Alternada: dois passos na diagonal valem 4,5 m nas duas contas", [
    distanciaEntreTokens({ atacante: { id: "c", ...pos(0, 0) }, alvo: { id: "p", ...pos(2, 2) }, grade: GRADE, diagonal: "alternada" }).distanciaM,
    plano({ ...base, alcancesCorpoM: { c: 4.5 }, chave: { ...base.chave, movimento: { diagonal: "alternada" }, tokens: { p: { ...token, ...pos(1, 1) }, c: { ...token, ...pos(0, 0) } } } }, destino(pos(2, 2).x, pos(2, 2).y)).reacoes?.length,
  ], [4.5, 0]);
}

const colineares = Array.from({ length: 100 }, (_, i) => [51 + i, 50]);
t("caminho longo colinear fica só com as pontas", plano(base, { caminho: colineares }).acao?.movimento.caminho, [[50, 50], [250, 50]]);
const zig = Array.from({ length: CAMINHO_MAX - 2 }, (_, i) => [51 + i, 60 + 20 * (i % 2)]);
t("C-09, caminho no teto passa com as duas extremidades", plano(base, { caminho: zig }).acao?.movimento.caminho.length, CAMINHO_MAX);
t("caminho irredutível acima do teto é recusado inteiro", plano(base, { caminho: [...zig, [220, 110]] }).estado, "recusado");
t("caminho com ponto inválido não remove um trecho", plano(base, { caminho: [[NaN, 50]] }).estado, "recusado");
t("público local fica vazio", plano().acao?.movimento.publico, []);
t("público da Sala tem os Mestres e os controladores", plano({ ...base, naSala: true }).acao?.movimento.publico, ["ana", "rui", "bia", "lia"]);

function dadosDoGancho(contexto, chave = contexto.chave) {
  let texto = JSON.stringify(normalizarChaveVtt(chave));
  let mundo = { encontro: { ...contexto.encontro, rodada: 1, log: [] }, sessoes: {}, fichas: {} };
  const acoes = {
    vtt(passo) {
      const r = aplicarNoVtt(texto, passo, {
        encontroId: mundo.encontro.id, contexto: { encontro: mundo.encontro }, agora: () => 1000,
      });
      if (r.ok) texto = r.texto;
      return r;
    },
    despachar(acao) {
      mundo = redutorDoEncontro(mundo, acao);
      return { ok: true, mundo };
    },
  };
  return { acoes, ler: () => JSON.parse(texto), log: () => mundo.encontro.log };
}
const pedidoLocal = dadosDoGancho(aprovar);
t("criar pedido local não muda o token", [operarMovimentoLocal(pedidoLocal.acoes, aprovar, entrada).estado, pedidoLocal.ler().tokens.p.x],
  ["pedido", 50]);
t("aceite grava deslocamento no redutor", [operarMovimentoLocal(pedidoLocal.acoes, aceitando, pedido, true).estado, pedidoLocal.ler().tokens.p.x],
  ["mover", 250]);
const r = pedidoLocal.ler().trilha[0];
t("trilha do redutor tem posições, caminho, custo, data e versão nova do token",
  [r.de, r.para, r.caminho, r.custoM, r.em, r.desfeito, pedidoLocal.ler().tokens.p.versao], [
    { cenaId: "cena", piso: "piso", x: 50, y: 50 }, { cenaId: "cena", piso: "piso", x: 250, y: 50 },
    [[50, 50], [250, 50]], 3, 1000, false, 4,
  ]);
t("reenvio do mesmo id não duplica", [operarMovimentoLocal(pedidoLocal.acoes, aceitando, pedido, true).estado, pedidoLocal.ler().trilha.length], ["repetido", 1]);
t("Desfazer guarda o registro e devolve a posição", [desfazerMovimentoLocal(pedidoLocal.acoes, "op1").ok, pedidoLocal.ler().trilha[0].desfeito, pedidoLocal.ler().tokens.p.x],
  [true, true, 50]);

const voo = dadosDoGancho(base);
const subir = { ...entrada, ...destino(50, 50, 1.5), tipo: "voo" };
t("mover em elevação grava custo e posição na mesma escrita",
  [operarMovimentoLocal(voo.acoes, base, subir).estado, voo.ler().trilha[0]?.custoM, voo.ler().tokens.p.elevacao], ["mover", 3, 1.5]);
t("Desfazer também restaura a elevação", [desfazerMovimentoLocal(voo.acoes, "op1").ok, voo.ler().tokens.p.elevacao], [true, 0]);
const mudouEmAltura = dadosDoGancho(base, { ...voo.ler(), trilha: [{ ...voo.ler().trilha[0], desfeito: false }], tokens: { p: { ...token, elevacao: 3 } } });
t("Desfazer recusa se a elevação foi editada depois", [desfazerMovimentoLocal(mudouEmAltura.acoes, "op1").erro, mudouEmAltura.ler().tokens.p.elevacao], ["Token Mudou", 3]);
const saidaDoAlcance = { ...entrada, ...destino(350) };
const semGravar = { vtt: () => ({ ok: false, erro: "Mapa Desligado" }) };
t("gravação recusada não oferece reação", operarMovimentoLocal(semGravar, reagente, saidaDoAlcance), { estado: "recusado", erro: "Mapa Desligado" });
const comReacao = dadosDoGancho(reagente);
t("pedido de reação só entra no Registro após a gravação", [plano(reagente, destino(350)).reacoes.length, comReacao.log().length], [1, 0]);
const pedidoReacao = operarMovimentoLocal(comReacao.acoes, reagente, saidaDoAlcance);
t("movimento devolve a reação pendente e registra o pedido sem atacar", [pedidoReacao.reacoes, comReacao.log().map(({ tipo, combatenteId, mensagem }) => [tipo, combatenteId, mensagem])],
  [[reacao], [["livre", "p", "Ataque de Oportunidade: pedido de reação de Cai contra Bia."]]]);
t("repetir o movimento não duplica o pedido no Registro", [operarMovimentoLocal(comReacao.acoes, reagente, saidaDoAlcance).estado, comReacao.log().length], ["repetido", 1]);
const doisInimigos = {
  ...reagente, encontro: { ...encontro, combatentes: [...encontro.combatentes, { ...encontro.combatentes[1], id: "d", nome: "Davi" }] },
  chave: { ...reagente.chave, tokens: { ...reagente.chave.tokens, d: { ...monstro, x: 50, y: 150 } } },
  espacos: { ...reagente.espacos, d: c08() }, controladores: { ...reagente.controladores, d: ["rui"] },
};
const grupoReacao = dadosDoGancho(doisInimigos);
const pedidosDoGrupo = operarMovimentoLocal(grupoReacao.acoes, doisInimigos, saidaDoAlcance).reacoes;
t("dois inimigos recebem pedidos distintos e constam no mesmo registro do movimento", [pedidosDoGrupo.map(({ atacanteId, destinatarios }) => [atacanteId, destinatarios]), grupoReacao.log().map((linha) => linha.mensagem)],
  [[["d", ["rui"]], ["c", ["cai"]]], ["Ataque de Oportunidade: pedido de reação de Davi, Cai contra Bia."]]);
// Item Reações: o chamador passa os pedidos que a mesa mantém, e o Registro nomeia só esses atacantes.
const semFiltro = dadosDoGancho(doisInimigos);
const filtroVazio = dadosDoGancho(doisInimigos);
const vazio = operarMovimentoLocal(filtroVazio.acoes, doisInimigos, saidaDoAlcance, null, () => []);
t("filtro vazio não registra e devolve a lista vazia", [vazio.estado, vazio.reacoes, filtroVazio.log().length], ["mover", [], 0]);
const filtroUm = dadosDoGancho(doisInimigos);
const soUm = operarMovimentoLocal(filtroUm.acoes, doisInimigos, saidaDoAlcance, null, (p) => p.reacoes.filter((r) => r.atacanteId === "c"));
t("filtro com um atacante registra só ele", [soUm.reacoes.map((r) => r.atacanteId), filtroUm.log().map((l) => l.mensagem)],
  [["c"], ["Ataque de Oportunidade: pedido de reação de Cai contra Bia."]]);
const recebido = [];
operarMovimentoLocal(dadosDoGancho(doisInimigos).acoes, doisInimigos, saidaDoAlcance, null, (p) => { recebido.push([p.estado, p.reacoes.length]); return p.reacoes; });
t("o filtro recebe o plano gravado com as duas reações", recebido, [["mover", 2]]);
t("sem filtro segue como hoje", [operarMovimentoLocal(semFiltro.acoes, doisInimigos, saidaDoAlcance).reacoes.length, semFiltro.log().map((l) => l.mensagem)],
  [2, ["Ataque de Oportunidade: pedido de reação de Davi, Cai contra Bia."]]);
const filtroTorto = dadosDoGancho(doisInimigos);
t("filtro que não devolve lista é tratado como vazio", [operarMovimentoLocal(filtroTorto.acoes, doisInimigos, saidaDoAlcance, null, () => null).reacoes, filtroTorto.log().length], [[], 0]);
let chamado = 0;
const contaChamada = (p) => { chamado++; return p.reacoes; };
operarMovimentoLocal(semGravar, doisInimigos, saidaDoAlcance, null, contaChamada);
t("gravação recusada não chama o filtro", chamado, 0);
const semSair = dadosDoGancho(reagente);
const andouSemSair = operarMovimentoLocal(semSair.acoes, reagente, { ...entrada, ...destino(50, 150) }, null, contaChamada);
t("movimento sem reação passa pelo filtro e nada registra", [chamado, andouSemSair.reacoes, semSair.log().length], [1, [], 0]);
const protegido = { ...reagente, sessaoMovente: { uso: { ativos: { agil: { origem: "lut_acao_agil", parametros: { comando: "desengajar" } } } } } };
const semReacao = dadosDoGancho(protegido);
t("Desengajar permite o movimento sem registrar pedido", [operarMovimentoLocal(semReacao.acoes, protegido, saidaDoAlcance).reacoes, semReacao.log().length], [[], 0]);
const aprovarReacao = conf({ modo: "aprovacao" }, reagente);
const antesDeAceitar = dadosDoGancho(aprovarReacao);
const aguardando = operarMovimentoLocal(antesDeAceitar.acoes, aprovarReacao, saidaDoAlcance);
t("pedido de mover ainda pendente ou recusado não registra reação", [aguardando.estado, operarMovimentoLocal(antesDeAceitar.acoes, { ...aprovarReacao, autor: mestre }, aguardando.pedido, false).estado, antesDeAceitar.log().length], ["pedido", "negado", 0]);
t("aceite do Mestre registra a reação somente ao mover", [operarMovimentoLocal(antesDeAceitar.acoes, { ...aprovarReacao, autor: mestre }, aguardando.pedido, true).estado, antesDeAceitar.log().length], ["mover", 1]);
const falhaRegistro = dadosDoGancho(reagente);
falhaRegistro.acoes.despachar = () => ({ ok: false, erro: "Sem Espaço" });
const movidoSemRegistro = operarMovimentoLocal(falhaRegistro.acoes, reagente, saidaDoAlcance);
t("falha no Registro é informada sem repetir um movimento já gravado", [movidoSemRegistro.estado, movidoSemRegistro.aviso, falhaRegistro.ler().tokens.p.x], ["mover", "Sem Espaço", 350]);
const local = dadosDoGancho(base);
for (let i = 1; i <= TRILHA_MAX + 1; i++) {
  operarMovimentoLocal(local.acoes, base, { ...entrada, opId: "mov" + i, ...destino(i % 2 === 0 ? 50 : 150) });
}
t("trilha guarda os 50 movimentos mais novos", [local.ler().trilha.length, local.ler().trilha[0].opId, local.ler().trilha.at(-1).opId],
  [TRILHA_MAX, "mov51", "mov2"]);
const futura = dadosDoGancho(base, { ...base.chave, versao: 99 });
t("C-22 recusa escrever sobre chave futura", [operarMovimentoLocal(futura.acoes, base, entrada).estado, futura.ler().versao], ["recusado", 99]);

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(bad.length + " FALHA(S), " + ok + " passaram");
} else {
  console.log("TODOS OS " + ok + " ASSERTS PASSARAM");
}
process.exitCode = bad.length ? 1 : 0;
