/* A automação do VTT dos Encontros: catálogo, modos e precedência (T-37, 2026-12-08).
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 2.9 e 4.4 (C-19). Os módulos moram em
   src/systems/afty/encontros/vtt/automacao/ (catalogo.js e registro.js).

   Este assert prende:
   1. os imports: só a folha do contrato C-19 e o próprio catálogo, nada do motor, e nenhum U+2014;
   2. o catálogo: os 14 itens da tabela da seção 2.9, com o padrão de cada um, os verbos que faltam ao
      motor 252, os textos de AUTOMACOES_FUTURAS e a manutenção fora do catálogo;
   3. a precedência, na matriz inteira (item x mesa x exceção x pausa x motores x uso):
      Pausa leva Automático a Sugerir e deixa o resto, nenhuma exceção sobe algo durante a pausa,
      exceção vence mesa, mesa vence padrão, e item sem verbo, sem dado ou sem arquivo fica Desligado;
   4. Revelar ao Ser Visto lê e grava a mesa em `visao`, não em `automacao.itens`;
   5. as funções de escrita não mudam a entrada e o resultado sobrevive ao normalizador da C-01;
   6. o registro: item sem arquivo fica Desligado, Desligado não chama o item, cada modo dá a sua
      ação e a sua origem, falta de dado e item que estoura caem para Desligado sem erro, Assumir só na
      prévia, e o passo sai na forma da C-19;
   7. os textos de tela: Title Case, sem ponto e vírgula, travessão ou ponto final. */

import { readFileSync } from "node:fs";

const PASTA = new URL("../src/systems/afty/encontros/vtt/", import.meta.url);
const ler = (rel) => readFileSync(new URL(rel, PASTA), "utf8");
const CAT = await import(new URL("automacao/catalogo.js", PASTA).href);
const REG = await import(new URL("automacao/registro.js", PASTA).href);
const AU = await import(new URL("contrato-automacao.js", PASTA).href);
const K = await import(new URL("contrato-chave.js", PASTA).href);

let ok = 0;
const bad = [];
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const t = (nome, real, esp) => {
  if (JSON.stringify(ordenar(real)) === JSON.stringify(ordenar(esp))) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};
const clone = (v) => JSON.parse(JSON.stringify(v));
const TRAVESSAO = String.fromCharCode(0x2014);
const { MODO } = CAT;
const D = MODO.DESLIGADO;
const S = MODO.SUGERIR;
const A = MODO.AUTOMATICO;

/* ---------------------------------------------------------------- 1. imports */

const importsDe = (texto) => [...texto.matchAll(/^\s*(?:import|export)\s[^;]*?from\s+"([^"]+)"/gms)].map((m) => m[1]);
t("imports do catálogo", importsDe(ler("automacao/catalogo.js")), ["../contrato-automacao.js"]);
t("imports do registro", importsDe(ler("automacao/registro.js")), ["./catalogo.js"]);
/* O carregador: repassa o registro e só importa arquivos de item da própria pasta (um por linha, por acréscimo). */
const doCarregador = [...ler("automacao/itens.js").matchAll(/^\s*(?:import|export)\s(?:[^;]*?from\s+)?"([^"]+)"/gms)].map((m) => m[1]);
t("carregador: começa pelo registro", doCarregador[0], "./registro.js");
t("carregador: só itens da pasta", doCarregador.slice(1).filter((f) => !/^\.\/[a-z][A-Za-z0-9-]*\.js$/.test(f) || ["./catalogo.js", "./registro.js", "./itens.js"].includes(f)), []);
/* Lido como texto, sem importar: quando os itens entrarem, importar o carregador encheria o registro e puxaria o motor. */
t("carregador: repassa o registro inteiro", /^export \* from "\.\/registro\.js";$/m.test(ler("automacao/itens.js")), true);
t("sem travessão nos módulos", ["automacao/catalogo.js", "automacao/registro.js", "automacao/itens.js"].filter((f) => ler(f).includes(TRAVESSAO)), []);
t("o catálogo repassa os modos do contrato", [CAT.MODO === AU.MODO, CAT.ORIGEM === AU.ORIGEM, CAT.MOTORES === AU.MOTORES], [true, true, true]);

/* ---------------------------------------------------------------- 2. catálogo */

/* A tabela da seção 2.9, linha por linha: chave, padrão, lado do motor, motores sem verbo, alcançado pela exceção. */
const TABELA = [
  ["alvosPeloMapa", A, "nenhum", [], false],
  ["alcance", S, "atacante", [], true],
  ["linhaDeVisao", S, "nenhum", [], true],
  ["areaEmVariosAlvos", S, "nenhum", [], true],
  ["ataqueContraDefesa", S, "atacante", [], true],
  ["critico", A, "atacante", [], true],
  ["trDoAlvo", S, "alvo", [], true],
  ["danoPorTipo", S, "alvo", [], true],
  ["danoECura", S, "alvo", [], true],
  ["custosDePe", D, "atacante", [], true],
  ["cobertura", S, "alvo", [], true],
  ["reacoes", S, "nenhum", [], false],
  ["buffsEmAliados", S, "atacante", ["252"], true],
  ["revelarAoSerVisto", S, "nenhum", [], false],
];
t("catálogo: os itens da tabela, na ordem", CAT.ITENS_DE_AUTOMACAO.map((i) => [i.chave, i.padrao, i.lado, [...i.semVerboEm], i.porUso]), TABELA);
t("catálogo: chaves no formato do contrato e sem repetição", [
  CAT.ITENS_DE_AUTOMACAO.every((i) => AU.CHAVE_DO_ITEM.test(i.chave)),
  new Set(CAT.ITENS_DE_AUTOMACAO.map((i) => i.chave)).size,
], [true, 14]);
t("catálogo: índice por chave", Object.keys(CAT.ITEM_POR_CHAVE), CAT.ITENS_DE_AUTOMACAO.map((i) => i.chave));
t("catálogo: congelado", [Object.isFrozen(CAT.ITENS_DE_AUTOMACAO), CAT.ITENS_DE_AUTOMACAO.every((i) => Object.isFrozen(i) && Object.isFrozen(i.semVerboEm))], [true, true]);
t("catálogo: só Revelar mora em visao", CAT.ITENS_DE_AUTOMACAO.filter((i) => i.mesaEm !== "automacao").map((i) => [i.chave, i.mesaEm]), [["revelarAoSerVisto", "visao"]]);
t("catálogo: o padrão de Revelar é o da C-01", CAT.ITEM_POR_CHAVE.revelarAoSerVisto.padrao, K.PADRAO_VISAO.revelarAoSerVisto);
t("catálogo: dona de cada item", CAT.ITENS_DE_AUTOMACAO.map((i) => i.tarefa), [
  "T-39", "T-38", "T-38", "T-39", "T-40", "T-40", "T-40", "T-40", "T-40", "T-40", "T-41", "T-42", "T-40", "T-17",
]);
t("catálogo: manutenção fora dele", CAT.MANUTENCAO_FORA_DO_CATALOGO.filter((k) => k in CAT.ITEM_POR_CHAVE), []);
t("catálogo: nada de duração nem iniciativa", CAT.ITENS_DE_AUTOMACAO.filter((i) => /duracao|iniciativa|abate|aceitar|voltar|turno/i.test(i.chave)).length, 0);

/* Os textos que a tela mostrava como "Em Breve" (AUTOMACOES_FUTURAS, trocada pelo catálogo em T-19). */
const futuras = Object.keys(CAT.EQUIVALENCIA_FUTURAS);
t("futuras: os cinco textos de antes, na ordem", futuras, ["Rolar Contra a Defesa", "Dano por Tipo pelas Defesas", "Área em Vários Alvos", "Buffs em Aliados", "Confirmar Antes com Desfazer"]);
t("futuras: cada uma tem resposta", futuras.filter((f) => !CAT.EQUIVALENCIA_FUTURAS[f]), []);
t("futuras: o item guarda o texto de lá", Object.entries(CAT.EQUIVALENCIA_FUTURAS).filter(([, v]) => v.item).map(([txt, v]) => CAT.ITEM_POR_CHAVE[v.item]?.rotulo === txt), [true, true, true, true]);
t("futuras: Confirmar Antes com Desfazer é o Sugerir", CAT.EQUIVALENCIA_FUTURAS["Confirmar Antes com Desfazer"], { modo: S });
t("ação de cada modo", CAT.ACAO_DO_MODO, { automatico: "aplicar", sugerir: "previa", desligado: "nada" });

/* ---------------------------------------------------------------- 3. precedência, a matriz */

const chaveCom = ({ chave, mesa, exc, pausa }) => {
  const it = CAT.ITEM_POR_CHAVE[chave];
  const vtt = { automacao: { pausada: pausa, itens: {}, excecoes: {} }, visao: {} };
  if (mesa) {
    if (it.mesaEm === "visao") vtt.visao.revelarAoSerVisto = mesa;
    else vtt.automacao.itens[chave] = mesa;
  }
  if (exc) vtt.automacao.excecoes.c1 = { u1: exc };
  return vtt;
};
const MOTORES = ["afty", "252", null];
const disponivel = (it, atk, alvo) => {
  const lados = it.lado === "atacante" ? [atk] : it.lado === "alvo" ? [alvo] : it.lado === "ambos" ? [atk, alvo] : [];
  return lados.every((m) => m !== null && !it.semVerboEm.includes(m));
};

let casos = 0;
const falhasMatriz = {
  pausaDeuAutomatico: [], pausaMudouOResto: [], excecaoNaoVenceu: [], mesaNaoVenceu: [], padraoErrado: [],
  indisponivelLigado: [], disponivelDesligado: [], excecaoForaDeUso: [], camadaErrada: [],
};
for (const it of CAT.ITENS_DE_AUTOMACAO) {
  for (const mesa of [null, D, S, A]) {
    for (const exc of [null, D, S, A]) {
      for (const pausa of [false, true]) {
        for (const atk of MOTORES) {
          for (const alvo of MOTORES) {
            for (const usoId of ["u1", null]) {
              casos++;
              const vtt = chaveCom({ chave: it.chave, mesa, exc, pausa });
              const args = { chave: it.chave, chaveVtt: vtt, combatenteId: "c1", usoId, motorDoAtacante: atk, motorDoAlvo: alvo };
              const r = CAT.resolverModo(args);
              const id = `${it.chave}/${mesa}/${exc}/${pausa}/${atk}/${alvo}/${usoId}`;
              const excVale = exc && it.porUso && usoId;
              const semPausa = excVale ? exc : (mesa || it.padrao);
              if (pausa && r.calculado === A) falhasMatriz.pausaDeuAutomatico.push(id);
              if (pausa && semPausa !== A && r.calculado !== semPausa) falhasMatriz.pausaMudouOResto.push(id);
              if (pausa && semPausa === A && r.calculado !== S) falhasMatriz.pausaDeuAutomatico.push(id);
              if (!pausa && excVale && r.calculado !== exc) falhasMatriz.excecaoNaoVenceu.push(id);
              if (!pausa && !excVale && mesa && r.calculado !== mesa) falhasMatriz.mesaNaoVenceu.push(id);
              if (!pausa && !excVale && !mesa && r.calculado !== it.padrao) falhasMatriz.padraoErrado.push(id);
              if (exc && !excVale && r.camada === "excecao") falhasMatriz.excecaoForaDeUso.push(id);
              const camadaEsperada = pausa && semPausa === A ? "pausa" : excVale ? "excecao" : mesa ? "mesa" : "padrao";
              if (r.camada !== camadaEsperada) falhasMatriz.camadaErrada.push(id);
              const disp = disponivel(it, atk, alvo);
              if (!disp && (r.modo !== D || !r.manualPorque)) falhasMatriz.indisponivelLigado.push(id);
              if (disp && (r.modo !== r.calculado || r.manualPorque)) falhasMatriz.disponivelDesligado.push(id);
            }
          }
        }
      }
    }
  }
}
t("matriz: casos percorridos", casos, 14 * 4 * 4 * 2 * 3 * 3 * 2);
for (const [nome, lista] of Object.entries(falhasMatriz)) t(`matriz: ${nome}`, lista.slice(0, 5), []);

/* Os casos que a seção 2.9 escreve com todas as letras. */
const modo = (args) => CAT.resolverModo(args).modo;
const base = { combatenteId: "c1", usoId: "u1", motorDoAtacante: "afty", motorDoAlvo: "afty" };
t("Pausar leva Automático a Sugerir", modo({ ...base, chave: "critico", chaveVtt: { automacao: { pausada: true } } }), S);
t("Pausar leva a mesa Automática a Sugerir", modo({ ...base, chave: "alcance", chaveVtt: { automacao: { pausada: true, itens: { alcance: A } } } }), S);
t("Pausar não mexe em Desligado", modo({ ...base, chave: "custosDePe", chaveVtt: { automacao: { pausada: true } } }), D);
t("Sempre Automático Aqui não sobe durante a pausa", modo({ ...base, chave: "alcance", chaveVtt: { automacao: { pausada: true, excecoes: { c1: { u1: A } } } } }), S);
t("Sempre Automático Aqui sobe o Desligado da mesa, sem pausa", modo({ ...base, chave: "alcance", chaveVtt: { automacao: { itens: { alcance: D }, excecoes: { c1: { u1: A } } } } }), A);
t("Sempre Automático Aqui sobre Desligado, na pausa, para em Sugerir", modo({ ...base, chave: "custosDePe", chaveVtt: { automacao: { pausada: true, excecoes: { c1: { u1: A } } } } }), S);
/* O caso que as duas leituras separam: a seção 2.9 só proíbe subir para Automático durante a pausa, e é ela que vale. */
t("Sempre Perguntar Aqui sobre a mesa Desligada, na pausa, fica Sugerir", modo({ ...base, chave: "alcance", chaveVtt: { automacao: { pausada: true, itens: { alcance: D }, excecoes: { c1: { u1: S } } } } }), S);
t("Nunca Aqui vence a mesa Automática", modo({ ...base, chave: "critico", chaveVtt: { automacao: { itens: { critico: A }, excecoes: { c1: { u1: D } } } } }), D);
t("a exceção de outro uso não vale", modo({ ...base, chave: "critico", chaveVtt: { automacao: { excecoes: { c1: { u2: D } } } } }), A);
t("a exceção de outro combatente não vale", modo({ ...base, chave: "critico", chaveVtt: { automacao: { excecoes: { c9: { u1: D } } } } }), A);
t("a exceção não alcança item do mapa", modo({ ...base, chave: "reacoes", chaveVtt: { automacao: { excecoes: { c1: { u1: D } } } } }), S);
t("sem chave do VTT vale o padrão", CAT.ITENS_DE_AUTOMACAO.map((i) => CAT.resolverModo({ chave: i.chave, motorDoAtacante: "afty", motorDoAlvo: "afty" }).modo), TABELA.map((l) => l[1]));
t("valor ruim na mesa vale o padrão", modo({ ...base, chave: "alcance", chaveVtt: { automacao: { itens: { alcance: "talvez" } } } }), S);
/* T-40 (2026-12-09): o 252 passou a rolar ataque, crítico e TR. O que segue sem verbo nele é Buffs em Aliados. */
t("o 252 não aplica buff em aliado", CAT.resolverModo({ ...base, chave: "buffsEmAliados", motorDoAtacante: "252" }), { modo: D, calculado: S, camada: "padrao", manualPorque: "semVerbo", aviso: null });
t("o 252 rola ataque (T-40)", modo({ ...base, chave: "ataqueContraDefesa", motorDoAtacante: "252" }), S);
t("o 252 alvo não impede o ataque do afty", modo({ ...base, chave: "ataqueContraDefesa", motorDoAlvo: "252" }), S);
t("TR olha o alvo", [modo({ ...base, chave: "trDoAlvo", motorDoAtacante: null }), modo({ ...base, chave: "trDoAlvo", motorDoAlvo: null })], [S, D]);
t("Tipo de Dano Entre Motores não é mais item: chave salva não vale modo", CAT.resolverModo({ ...base, chave: "tipoEntreMotores", chaveVtt: { automacao: { itens: { tipoEntreMotores: A } } } }).manualPorque, "itemDesconhecido");
t("tipo sem par: Manual com o aviso do item de dano", CAT.resolverModo({ ...base, chave: "danoECura", faltaDado: "Tipo Sem Equivalente" }), { modo: D, calculado: S, camada: "padrao", manualPorque: "semDado", aviso: "Tipo Sem Equivalente" });
t("falta de dado com aviso próprio", CAT.resolverModo({ ...base, chave: "alcance", faltaDado: "Sem Alcance no Snapshot" }).aviso, "Sem Alcance no Snapshot");
t("falta de dado vence a exceção Automática", modo({ ...base, chave: "custosDePe", faltaDado: true, chaveVtt: { automacao: { excecoes: { c1: { u1: A } } } } }), D);
t("motor desconhecido: Manual", CAT.resolverModo({ ...base, chave: "danoECura", motorDoAlvo: "pf2e" }).manualPorque, "motorDesconhecido");
t("item desconhecido: Manual", CAT.resolverModo({ chave: "duracao" }).manualPorque, "itemDesconhecido");
t("chave __proto__ na exceção não vale", CAT.excecaoDaAcao(JSON.parse('{"automacao":{"excecoes":{"__proto__":{"u1":"automatico"}}}}'), "__proto__", "u1"), null);

/* ---------------------------------------------------------------- 4. Revelar ao Ser Visto */

t("Revelar lê visao", modo({ chave: "revelarAoSerVisto", chaveVtt: { visao: { revelarAoSerVisto: A } } }), A);
t("Revelar ignora automacao.itens", modo({ chave: "revelarAoSerVisto", chaveVtt: { automacao: { itens: { revelarAoSerVisto: D } } } }), S);
t("Revelar Automático pausa em Sugerir", modo({ chave: "revelarAoSerVisto", chaveVtt: { automacao: { pausada: true }, visao: { revelarAoSerVisto: A } } }), S);
const comRevelar = CAT.comModoDaMesa({ automacao: { pausada: false, itens: {}, excecoes: {} }, visao: { compartilhadaEntreJogadores: false } }, "revelarAoSerVisto", D);
t("Revelar grava só em visao", [comRevelar.visao, comRevelar.automacao.itens], [{ compartilhadaEntreJogadores: false, revelarAoSerVisto: D }, {}]);
t("Revelar com null volta ao padrão", CAT.comModoDaMesa(comRevelar, "revelarAoSerVisto", null).visao.revelarAoSerVisto, S);

/* ---------------------------------------------------------------- 5. escrita */

const vttBase = K.normalizarChaveVtt({ encontroId: "e1", automacao: { itens: { alcance: D } } });
const copia = clone(vttBase);
const v1 = CAT.comModoDaMesa(vttBase, "critico", S);
const v2 = CAT.comPausa(v1, true);
const v3 = CAT.comExcecao(v2, "c1", "u1", A);
t("escrita não muda a entrada", vttBase, copia);
t("escrita: modo da mesa", [CAT.modoDaMesa(v3, "critico"), CAT.modoDaMesa(v3, "alcance"), CAT.modoDaMesa(v3, "reacoes")], [
  { modo: S, camada: "mesa" }, { modo: D, camada: "mesa" }, { modo: S, camada: "padrao" },
]);
t("escrita: pausa e exceção", [CAT.automacaoPausada(v3), CAT.excecaoDaAcao(v3, "c1", "u1"), CAT.automacaoPausada(CAT.comPausa(v3, false))], [true, A, false]);
t("escrita: sobrevive ao normalizador da C-01", K.normalizarChaveVtt(v3).automacao, { pausada: true, itens: { alcance: D, critico: S }, excecoes: { c1: { u1: A } } });
t("escrita: null tira o modo e a exceção", [CAT.comModoDaMesa(v3, "alcance", null).automacao.itens, CAT.comExcecao(v3, "c1", "u1", null).automacao.excecoes], [{ critico: S }, {}]);
t("escrita: item, modo ou id ruim devolve a mesma chave", [
  CAT.comModoDaMesa(v3, "duracao", A) === v3, CAT.comModoDaMesa(v3, "critico", "talvez") === v3,
  CAT.comExcecao(v3, "", "u1", A) === v3, CAT.comExcecao(v3, "c1", "__proto__", A) === v3,
], [true, true, true, true]);
t("escrita: sem chave do VTT ainda funciona", CAT.comPausa(null, true).automacao, { pausada: true, itens: {}, excecoes: {} });
t("modo da mesa: item desconhecido", CAT.modoDaMesa(v3, "duracao"), null);

/* ---------------------------------------------------------------- 6. registro */

const chamadas = [];
const resultadoDoMotor = { dados: [{ lados: 10, valor: 7 }], critico: true, raioNegro: false, tipo: "cortante", rdAplicada: 2, operacoes: [{ tipo: "dano", valor: 12 }] };
const falso = { calcular: (ctx) => { chamadas.push(ctx.chave); return { resultado: resultadoDoMotor, avisos: ["Fora de Alcance", 3, "x".repeat(200)] }; } };

t("registro: começa vazio", REG.chavesRegistradas(), []);
t("registro: item sem arquivo fica Desligado", REG.modoEfetivo({ ...base, chave: "critico" }), { modo: D, calculado: A, camada: "padrao", manualPorque: "semImplementacao", aviso: null });
t("registro: estado na mesa sem arquivo", REG.estadoNaMesa(null, "critico"), { modo: A, camada: "padrao", implementado: false });
const semArquivo = REG.prepararPasso({ ...base, chave: "critico", entrada: { usoId: "u1", alvos: ["c2"] } });
t("registro: sem arquivo não aplica nada", [semArquivo.acao, semArquivo.passo.origem, semArquivo.passo.resultado.operacoes, chamadas.length], ["nada", "manual", [], 0]);
t("registro: recusa chave fora do catálogo e item sem calcular", [REG.registrarItem("duracao", falso), REG.registrarItem("critico", {}), REG.registrarItem("critico", null)], [false, false, false]);
t("registro: aceita e troca", [REG.registrarItem("critico", falso), REG.registrarItem("critico", falso), REG.chavesRegistradas()], [true, true, ["critico"]]);

const entrada = { usoId: "u1", alvos: ["c2", "c2", "c3"], rolagem: { formula: "1d20+5", dados: [{ lados: 20, valor: 20 }], total: 25 } };
const auto = REG.prepararPasso({ ...base, chave: "critico", entrada });
t("registro: Automático aplica", [auto.acao, auto.modo, auto.passo.origem, auto.passo.modoEfetivo, auto.camada], ["aplicar", A, "automatico", A, "padrao"]);
t("registro: o resultado é o do motor", auto.passo.resultado, resultadoDoMotor);
t("registro: avisos do item filtrados", auto.avisos, ["Fora de Alcance"]);
t("registro: passo na forma da C-19", AU.normalizarPassoDeAutomacao(auto.passo), auto.passo);
t("registro: alvos sem repetição", auto.passo.entrada.alvos, ["c2", "c3"]);

const pausado = REG.prepararPasso({ ...base, chave: "critico", entrada, chaveVtt: { automacao: { pausada: true, excecoes: { c1: { u1: A } } } } });
t("registro: na pausa, a exceção Automática vira prévia", [pausado.acao, pausado.passo.origem, pausado.camada], ["previa", "sugerido", "pausa"]);

chamadas.length = 0;
const nunca = REG.prepararPasso({ ...base, chave: "critico", entrada, chaveVtt: { automacao: { excecoes: { c1: { u1: D } } } } });
t("registro: Nunca Aqui não chama o item", [nunca.acao, nunca.passo.origem, chamadas.length, nunca.camada], ["nada", "manual", 0, "excecao"]);
const no252 = REG.prepararPasso({ ...base, chave: "buffsEmAliados", entrada, motorDoAtacante: "252" });
t("registro: sem verbo no 252 não chama o item", [no252.acao, no252.manualPorque, chamadas.length], ["nada", "semVerbo", 0]);

const ajustado = REG.assumirPasso(pausado.passo, { ...resultadoDoMotor, operacoes: [{ tipo: "dano", valor: 9 }] });
t("registro: Assumir marca Ajustado", [ajustado.origem, ajustado.modoEfetivo, ajustado.resultado.operacoes], ["ajustado", S, [{ tipo: "dano", valor: 9 }]]);
t("registro: Assumir fora da prévia não existe", [REG.assumirPasso(auto.passo, resultadoDoMotor), REG.assumirPasso(nunca.passo, resultadoDoMotor), REG.assumirPasso(null, {})], [null, null, null]);

REG.registrarItem("danoPorTipo", { calcular: () => ({ faltaDado: "Tipo Sem Equivalente", resultado: resultadoDoMotor }) });
const semPar = REG.prepararPasso({ ...base, chave: "danoPorTipo", entrada, motorDoAlvo: "252" });
t("registro: tipo sem par vira Manual com aviso", [semPar.acao, semPar.manualPorque, semPar.aviso, semPar.passo.resultado.operacoes], ["nada", "semDado", "Tipo Sem Equivalente", []]);
REG.registrarItem("alcance", { calcular: () => { throw new Error("quebrou"); } });
const estourou = REG.prepararPasso({ ...base, chave: "alcance", entrada });
t("registro: item que estoura cai para Manual sem erro", [estourou.acao, estourou.manualPorque], ["nada", "falhaDoItem"]);
REG.registrarItem("custosDePe", { calcular: () => ({ resultado: { operacoes: [{ tipo: "gastarPe", valor: 3 }, { tipo: "inventado" }] } }) });
t("registro: Custos de PE começa Manual", REG.prepararPasso({ ...base, chave: "custosDePe", entrada }).acao, "nada");
const sugerePe = REG.prepararPasso({ ...base, chave: "custosDePe", entrada, chaveVtt: { automacao: { itens: { custosDePe: S } } } });
t("registro: a mesa liga Custos de PE em Sugerir", [sugerePe.acao, sugerePe.passo.origem, sugerePe.passo.resultado.operacoes], ["previa", "sugerido", [{ tipo: "gastarPe", valor: 3 }]]);
t("registro: chave fora do catálogo", REG.prepararPasso({ chave: "duracao" }), null);
t("registro: estado na mesa com arquivo", REG.estadoNaMesa({ automacao: { itens: { critico: S } } }, "critico"), { modo: S, camada: "mesa", implementado: true });
t("registro: desregistrar", [REG.desregistrarItem("critico"), REG.itemRegistrado("critico"), REG.desregistrarItem("critico")], [true, false, false]);

/* Cada modo efetivo dá a sua ação e a sua origem, em todos os itens. */
const obedece = [];
for (const it of CAT.ITENS_DE_AUTOMACAO) {
  REG.registrarItem(it.chave, { calcular: () => ({ resultado: { operacoes: [{ tipo: "cura", valor: 1 }] } }) });
  for (const m of [D, S, A]) {
    for (const pausa of [false, true]) {
      const r = REG.prepararPasso({ chave: it.chave, combatenteId: "c1", entrada: { usoId: "u1" }, motorDoAtacante: "afty", motorDoAlvo: "afty", chaveVtt: chaveCom({ chave: it.chave, mesa: m, exc: null, pausa }) });
      const esperado = pausa && m === A ? S : m;
      const origem = { [D]: "manual", [S]: "sugerido", [A]: "automatico" }[esperado];
      if (r.modo !== esperado || r.acao !== CAT.ACAO_DO_MODO[esperado] || r.passo.origem !== origem || (esperado === D) !== (r.passo.resultado.operacoes.length === 0)) {
        obedece.push(`${it.chave}/${m}/${pausa}`);
      }
    }
  }
  REG.desregistrarItem(it.chave);
}
t("cada item obedece ao modo efetivo", obedece, []);
t("origem de cada modo", [CAT.origemDoModo(A), CAT.origemDoModo(S), CAT.origemDoModo(S, true), CAT.origemDoModo(D), CAT.origemDoModo(D, true), CAT.origemDoModo("x")], ["automatico", "sugerido", "ajustado", "manual", "manual", "manual"]);
t("montarPasso: chave fora do catálogo", CAT.montarPasso({ chave: "duracao", modo: A }), null);

/* ---------------------------------------------------------------- 7. textos de tela */

const CONECTORES = new Set(["a", "o", "e", "de", "do", "da", "dos", "das", "no", "na", "por", "para", "com", "em", "ao", "pelo", "pela", "pelos", "pelas"]);
const textosDeTela = [
  ...CAT.ITENS_DE_AUTOMACAO.map((i) => i.rotulo), ...CAT.ITENS_DE_AUTOMACAO.map((i) => i.avisoSemDado).filter(Boolean),
  ...Object.values(CAT.ROTULOS_DE_MODO), ...CAT.EXCECOES_DE_ACAO.map((e) => e.rotulo), ...Object.values(CAT.ROTULOS_DA_PAUSA),
  CAT.ROTULO_ASSUMIR, ...Object.values(CAT.ROTULOS_DE_ORIGEM),
];
const emTitleCase = (texto) => texto.split(" ").every((p, i) => (i > 0 && CONECTORES.has(p)) || /^\p{Lu}/u.test(p));
t("tela: Title Case, sem ponto e vírgula, travessão ou ponto final", textosDeTela.filter((x) => !emTitleCase(x) || /[;.]/.test(x) || x.includes(TRAVESSAO)), []);
t("tela: um rótulo por modo e por origem", [Object.keys(CAT.ROTULOS_DE_MODO).sort(), Object.keys(CAT.ROTULOS_DE_ORIGEM).sort(), CAT.EXCECOES_DE_ACAO.map((e) => e.modo)], [
  [A, D, S], ["ajustado", "automatico", "manual", "sugerido"], [A, S, D],
]);

/* ---------------------------------------------------------------- fim */

if (bad.length) {
  console.log(`${bad.length} FALHA(S) de ${ok + bad.length}:`);
  for (const b of bad) console.log(`  - ${b}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
