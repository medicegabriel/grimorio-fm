/* PV E PE TEMPORÁRIOS NO PACOTE PARA ALIADOS (2026-11-28, autor). Os canais `pvTemporario` e `peTemporario` são GANHO AO ATIVAR:
   o valor entra na reserva por fonte da sessão de quem recebe, não vira bônus na conta, e sai junto do benefício. Aqui:
     1. o arquivo: aceita os dois, recusa o malformado com o motivo, e o pacote antigo não muda;
     2. o ganho na ativação: a fonte, o teto do PV (metade do máximo, como a Vida Temporária à mão), o PE sem teto, a mesma fonte sem acumular;
     3. nada contínuo: o derive não muda e o começo do combate não entrega de novo;
     4. o fim junto da instância: encerrar, prazo, parte com prazo próprio, Encontro e Descanso. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const loja = new Map();
globalThis.localStorage = { getItem: (k) => (loja.has(k) ? loja.get(k) : null), setItem: (k, v) => loja.set(k, String(v)), removeItem: (k) => loja.delete(k) };

const R = new URL("../src/systems/afty/", import.meta.url).href;
const { deriveAfty } = await import(R + "afty-derive.js");
const { createBlankAfty } = await import(R + "afty-schema.js");
const S = await import(R + "ficha/ficha-sessao.js");
const PA = await import(R + "ficha/pacotes-aliados.js");
const FAM = await import(R + "ficha/pacotes-familias.js");
const { calcularRecebidos } = await import(R + "ficha/ficha-recebidos.js");
const { opcoesDeriveDaSessao } = await import(R + "ficha/ficha-opcoes-derive.js");
const M = await import(R + "encontros/modelo.js");
const O = await import(R + "encontros/operacoes.js");
const { mundoDe } = await import(R + "encontros/redutor.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

/* ---------- o caminho real: o efeito definido à mão, o arquivo e a biblioteca ---------- */
const AGORA = "2026-11-28T12:00:00Z";
const manual = (nome, beneficios, extra = {}) => ({ nome, regra: "outro", beneficios, duracao: "cena", ...extra });
function arquivo(emissorId, emissorNome, opcoes, pacoteNome = "Apoio do Grupo") {
  const prontas = opcoes.map(([id, m]) => FAM.paraArquivo(id, FAM.resolverManual(m)));
  const pacote = { ...PA.novoPacoteDoEmissor(pacoteNome), id: `pac-${emissorId}` };
  return PA.montarArquivo({ pacote, emissorId, emissor: { nome: emissorNome, sistema: "player" }, opcoes: prontas, agora: AGORA }).arquivo;
}
const conhecidos = FAM.conhecidosDaFicha();
const ler = (a) => PA.lerArquivoDePacote(JSON.stringify(a), { conhecidos });
const biblio = (...arquivos) => arquivos.reduce((b, a) => { const l = ler(a); return PA.gravarNaBiblioteca(b, l.pacote, l.recusadas, AGORA).biblioteca; }, []);
const opcao = (bib, nome) => { for (const e of bib) { const o = e.opcoes.find((x) => x.nome === nome); if (o) return { entrada: e, opcao: o }; } return null; };
let nInst = 0;
const inst = (bib, nome, extra = {}) => { const x = opcao(bib, nome); return PA.instanciaDaOpcao(x.entrada, x.opcao, { id: `i${++nInst}`, ...extra }); };

/* ---------- o receptor ---------- */
function receptor(sistema = "player") {
  const g = { ...createBlankAfty(), id: `rec-${sistema}`, name: "Kai", rulesVersion: sistema };
  g.core = { ...g.core, nd: 10, patamar: "comum", origem: { id: "inato" } };
  g.attributes = { ...g.attributes, forca: 16, destreza: 14, constituicao: 14 };
  g.especializacoes = [{ id: "combatente", nivel: 10 }];
  return g;
}
const kai = receptor();
const d0 = deriveAfty({ ...kai, combate: { ativo: true } });
const max = d0.hp;
const metadeMax = Math.floor(max / 2);
const base = { ...S.sessaoEmBranco(d0), combate: { ativo: true }, rodada: 1 };
/* A MESMA composição do Ativar do G2: a instância e a reserva numa escrita só, e a sessão aparada. */
const ativa = (s, i, d = d0) => S.aparaSessao(S.registraReservaDoPacote({ ...s, buffs: [...s.buffs, i] }, i, d), d);
const sem = (s, i, d = d0) => S.aparaSessao({ ...s, buffs: s.buffs.filter((b) => b.id !== i.id) }, d);

const arq = arquivo("emi-a", "Yuki", [
  ["opv", manual("Fôlego", [{ canal: "pvTemporario", valor: 12 }])],
  ["ope", manual("Ímpeto", [{ canal: "peTemporario", valor: 4 }])],
  ["ogr", manual("Muralha", [{ canal: "pvTemporario", valor: 900 }, { canal: "defesa", valor: 2 }])],
]);
const bib = biblio(arq);
const FOLEGO = "Pacote · Fôlego · Apoio do Grupo · De Yuki";
const IMPETO = "Pacote · Ímpeto · Apoio do Grupo · De Yuki";
const MURALHA = "Pacote · Muralha · Apoio do Grupo · De Yuki";

/* ============================================================ */
/* 1. O ARQUIVO                                                  */
/* ============================================================ */
t("o arquivo com os dois canais entra inteiro", [ler(arq).ok, ler(arq).recusadas, ler(arq).pacote.opcoes.map((o) => o.beneficios.map((b) => [b.canal, b.valor]))], [true, [], [[["pvTemporario", 12]], [["peTemporario", 4]], [["pvTemporario", 900], ["defesa", 2]]]]);
t("o rótulo e o valor, sem sinal", [{ canal: "pvTemporario", valor: 12 }, { canal: "peTemporario", valor: 4 }].map((b) => PA.textoDoBeneficio(b)), ["PV Temporário 12", "PE Temporário 4"]);
t("os outros canais seguem com o sinal", PA.textoDoBeneficio({ canal: "defesa", valor: 2 }), "Defesa +2");
const mexe = (fn) => { const a = JSON.parse(JSON.stringify(arq)); fn(a.opcoes[0].beneficios[0]); return ler(a); };
const motivo = (fn) => mexe(fn).recusadas.map((r) => r.motivo);
t("recusa valor negativo", motivo((b) => { b.valor = -5; }), ["PV Temporário: Valor Precisa Ser Inteiro e Positivo"]);
t("recusa valor quebrado", motivo((b) => { b.valor = 2.5; }), ["PV Temporário: Valor Precisa Ser Inteiro e Positivo"]);
t("recusa zero, texto e faixa", [motivo((b) => { b.valor = 0; }), motivo((b) => { b.valor = "12"; }), motivo((b) => { b.valor = 1001; })], [["PV Temporário: Valor Zero"], ["PV Temporário: Valor Não Numérico"], ["PV Temporário: Valor Fora da Faixa"]]);
t("recusa alvo", motivo((b) => { b.alvo = "atletismo"; }), ["PV Temporário: Alvo Onde o Canal Não Aceita"]);
t("recusa condição, inclusive Só em Combate", motivo((b) => { b.quando = "em_combate"; }), ["PV Temporário: Condição Não Representada"]);
t("recusa prazo próprio malformado", motivo((b) => { b.duracao = { tipo: "rodadas" }; }), ["PV Temporário: Duração em Rodadas Inválida"]);
t("recusa canal desconhecido", motivo((b) => { b.canal = "pvTemp"; }), ["Canal Não Representado: pvTemp"]);
t("a recusa é só da opção malformada", mexe((b) => { b.valor = -5; }).pacote.opcoes.map((o) => o.nome), ["Ímpeto", "Muralha"]);

/* O pacote antigo (sem os canais novos) abre e ativa igual: nenhum campo novo na instância. */
const antigo = arquivo("emi-v", "Rin", [["ov", manual("Guarda", [{ canal: "defesa", valor: 3 }], { regra: "outro" })]]);
const iV = inst(biblio(antigo), "Guarda", { somaPresumida: true });
t("pacote antigo: a opção lida é a mesma do arquivo", ler(antigo).pacote.opcoes, antigo.opcoes);
t("pacote antigo: sem reserva na instância", [Object.hasOwn(iV, "reserva"), iV.somaPresumida], [false, true]);
t("pacote antigo: Somar Mesmo Assim continua sendo do receptor", inst(biblio(antigo), "Guarda").somaPresumida, false);
const comV = ativa(base, iV);
t("pacote antigo: ativar não cria reserva", [comV.pvTempFontes, comV.peTempFontes], [{}, {}]);

/* ============================================================ */
/* 2. O GANHO NA ATIVAÇÃO                                        */
/* ============================================================ */
const iPv = inst(bib, "Fôlego");
const iPe = inst(bib, "Ímpeto");
t("a instância leva o benefício e o nome da fonte", [iPv.reserva, iPv.beneficios, iPe.reserva], [FOLEGO, [{ canal: "pvTemporario", valor: 12 }], IMPETO]);
t("a ficha de teste comporta o caso", [max > 40, metadeMax > 12], [true, true]);
t("importar não cria reserva", [base.pvTempFontes, base.peTempFontes], [{}, {}]);
const comPv = ativa(base, iPv);
t("ativar põe o PV na fonte e não mexe na Vida", [comPv.pvTempFontes, comPv.hpAtual === base.hpAtual, S.pvTempTotal(comPv)], [{ [FOLEGO]: 12 }, true, 12]);
const comOs2 = ativa(comPv, iPe);
t("ativar põe o PE na fonte e não mexe na Energia", [comOs2.peTempFontes, comOs2.peAtual === base.peAtual, S.peTempTotal(comOs2)], [{ [IMPETO]: 4 }, true, 4]);

const iGr = inst(bib, "Muralha");
const comGr = ativa(base, iGr);
t("o PV para na metade do PV máximo", comGr.pvTempFontes, { [MURALHA]: metadeMax });
t("a prévia diz o pedido, o valor e o limite", S.ganhosDaReserva(iGr, d0), [{ canal: "pvTemporario", pote: "pv", valor: metadeMax, fonte: MURALHA, pedido: 900, limite: metadeMax }]);
t("o PE não tem teto", S.ganhosDaReserva({ ...iPe, beneficios: [{ canal: "peTemporario", valor: 999 }] }, d0)[0], { canal: "peTemporario", pote: "pe", valor: 999, fonte: IMPETO, pedido: 999, limite: null });
t("o teto é de cada fonte: soma com o que já há", ativa({ ...base, pvTempFontes: { "Ajuste Manual": metadeMax } }, iGr).pvTempFontes, { "Ajuste Manual": metadeMax, [MURALHA]: metadeMax });

t("a mesma fonte não acumula", S.registraReservaDoPacote(comOs2, iPv, d0) === comOs2 && S.registraReservaDoPacote(comOs2, iPe, d0) === comOs2, true);
const gasta = S.gastaPe(S.aplicaDano(comOs2, 5, d0), 3);
t("o dano e o gasto comem a reserva", [gasta.pvTempFontes, gasta.peTempFontes], [{ [FOLEGO]: 7 }, { [IMPETO]: 1 }]);
const renova = S.registraReservaDoPacote(S.registraReservaDoPacote(gasta, iPv, d0), iPe, d0);
t("a mesma fonte renova até o valor", [renova.pvTempFontes, renova.peTempFontes], [{ [FOLEGO]: 12 }, { [IMPETO]: 4 }]);
t("uma reserva maior da fonte não encolhe", S.registraReservaDoPacote({ ...comPv, pvTempFontes: { [FOLEGO]: 30 } }, iPv, d0).pvTempFontes, { [FOLEGO]: 30 });
const dois = ativa(comPv, inst(biblio(arquivo("emi-b", "Rin", [["opv", manual("Fôlego", [{ canal: "pvTemporario", valor: 8 }])]])), "Fôlego"));
t("fontes de emissores diferentes somam", S.pvTempTotal(dois), 20);
t("só reserva: a origem sem regra conhecida não fica esperando decisão", iPv.somaPresumida, true);
t("com outro bônus junto, a decisão segue do receptor", iGr.somaPresumida, false);

/* ============================================================ */
/* 3. NADA CONTÍNUO                                              */
/* ============================================================ */
for (const sistema of ["player", "afty"]) {
  const f = receptor(sistema);
  const deriva = (x, s) => deriveAfty({ ...x, combate: s.combate, buffsSessao: s.buffs }, opcoesDeriveDaSessao(s));
  const d = deriva(f, base);
  const regras = ["catalogo", "feitico", "outro"].map((regra, k) => {
    const a = arquivo(`emi-${regra}`, "Yuki", [["o1", manual(`R${k}`, [{ canal: "pvTemporario", valor: 12 }, { canal: "peTemporario", valor: 4 }], { regra, ...(regra === "catalogo" ? { origemId: "habilidade:sup_presenca_inspiradora" } : {}) })]]);
    return inst(biblio(a), `R${k}`, { somaPresumida: true });
  });
  const s = regras.reduce((x, i) => ativa(x, i, d), { ...base, hpAtual: d.hp, peAtual: d.pe });
  const calc = calcularRecebidos(f, s, deriva);
  const linhas = (calc.derived.efeitos?.detalhes ?? []).filter((x) => ["pvTemporario", "peTemporario"].includes(x.canal));
  t(`${sistema}: nenhuma regra de acúmulo leva o ganho à conta`, [linhas, calc.derived.pvTemporario, calc.derived.peTemporario], [[], d.pvTemporario, d.peTemporario]);
  t(`${sistema}: sem análise nem Passivo gerado`, [calc.analise, calc.sessaoCalc.buffs, calc.fichaCalc.feiticos?.length ?? 0], [{}, [], f.feiticos?.length ?? 0]);
  const gasto = { ...s, pvTempFontes: {}, peTempFontes: {} };
  const inicio = S.iniciaCombate({ ...gasto, rodada: 0 }, calc.derived);
  const virada = S.proximaRodada({ ...gasto, rodada: 0 }, calc.derived).sessao;
  t(`${sistema}: começar o combate não entrega de novo`, [inicio.pvTempFontes, inicio.peTempFontes], [{}, {}]);
  t(`${sistema}: a virada não entrega de novo`, [virada.pvTempFontes, virada.peTempFontes], [{}, {}]);
}

/* ============================================================ */
/* 4. O FIM JUNTO DA INSTÂNCIA                                   */
/* ============================================================ */
const outras = { ...comOs2, pvTempFontes: { ...comOs2.pvTempFontes, "Ajuste Manual": 5, "Cobrir-se": 3 }, peTempFontes: { ...comOs2.peTempFontes, "Treino": 2 } };
const semPv = sem(S.aplicaDano(outras, 6, d0), iPv);
t("encerrar tira o que sobrou daquela fonte, e só dela", [Object.keys(semPv.pvTempFontes).includes(FOLEGO), semPv.peTempFontes], [false, { [IMPETO]: 4, "Treino": 2 }]);
t("as outras fontes ficam como estavam", semPv.pvTempFontes, { "Ajuste Manual": 5, "Cobrir-se": 3 });
t("a outra instância mantém a reserva dela", sem(semPv, iPe).peTempFontes, { "Treino": 2 });
t("encerrada e ativada de novo, a reserva vem cheia", ativa(sem(S.aplicaDano(comPv, 5, d0), iPv), iPv).pvTempFontes, { [FOLEGO]: 12 });
t("sem fonte de pacote, aparar devolve a mesma sessão", PA.semReservaOrfa(base) === base, true);
t("com a instância viva, devolve a mesma sessão", PA.semReservaOrfa(comOs2) === comOs2, true);
t("a reserva atravessa o armazenamento", (() => { const x = S.aparaSessao(S.normalizaSessao(JSON.parse(JSON.stringify(comOs2)), d0), d0); return [x.pvTempFontes, x.peTempFontes]; })(), [{ [FOLEGO]: 12 }, { [IMPETO]: 4 }]);

/* Prazo em rodadas: a Ficha encerra o turno. */
const rod = biblio(arquivo("emi-r", "Yuki", [["o1", manual("Pulso", [{ canal: "pvTemporario", valor: 10 }, { canal: "peTemporario", valor: 3 }], { duracao: "rodadas", rodadas: "1" })]]));
const iR = inst(rod, "Pulso");
const comR = ativa(base, iR);
const v1 = S.aparaSessao(S.proximaRodada(comR, d0).sessao, d0);
t("o prazo da opção acaba e leva a reserva", [v1.buffs, v1.pvTempFontes, v1.peTempFontes], [[], {}, {}]);

/* Prazo próprio do benefício: o PE sai na virada, o PV fica com a cena. */
const arqM = arquivo("emi-m", "Yuki", [["o1", manual("Misto", [{ canal: "pvTemporario", valor: 10 }, { canal: "peTemporario", valor: 3 }])]]);
arqM.opcoes[0].beneficios[1].duracao = { tipo: "rodadas", rodadas: 1 };
const iM = inst(biblio(arqM), "Misto");
const MISTO = "Pacote · Misto · Apoio do Grupo · De Yuki";
const comM = ativa(base, iM);
const vM = S.aparaSessao(S.proximaRodada(comM, d0).sessao, d0);
t("cada ganho acaba no próprio prazo", [vM.buffs.length, vM.pvTempFontes, vM.peTempFontes], [1, { [MISTO]: 10 }, {}]);
const parte = PA.partesDaInstancia(comM.buffs[0]).find((p) => !p.contada);
const semAparte = S.aparaSessao({ ...comM, buffs: [PA.semParteDaInstancia(comM.buffs[0], parte.chave)] }, d0);
t("encerrar uma parte tira só a reserva dela", [semAparte.pvTempFontes, semAparte.peTempFontes], [{}, { [MISTO]: 3 }]);

/* O Descanso já apagava a reserva, e continua. */
const des = S.descansar(comOs2, d0);
t("o Descanso apaga a reserva, com a instância indo ou ficando", [des.pvTempFontes, des.peTempFontes], [{}, {}]);

/* No Encontro: o fim do turno de quem aplicou (sem aparar depois), a operação e o Desfazer. */
const fimDoTurno = S.desceDuracoesDe(comR, "proprio", { derived: d0 });
t("o fim do turno no Encontro tira a instância e a reserva", [fimDoTurno.sessao.buffs, fimDoTurno.sessao.pvTempFontes, fimDoTurno.sessao.peTempFontes], [[], {}, {}]);
t("o fim do turno de outro não tira nada", S.desceDuracoesDe(comR, "outro", { derived: d0 }).sessao === comR, true);
const c = M.criarCriatura(kai, { chave: "fm_creatures_afty_v1", motor: "afty", id: "c_rec", derived: d0 });
const m0 = mundoDe({ ...M.criarEncontro({ grupo: "afty", id: "e_rec", agora: () => 1 }), combatentes: [{ ...c, sessao: base }] }, {}, {});
let nId = 0;
let relogio = 100;
const ctx = (m) => ({ derivados: M.derivarEncontro(m).mapa, gerarId: (p) => `${p}_a${nId++}`, agora: () => relogio++ });
const MESTRE = { conta: null, papel: "mestre", combatente: null };
const sessaoDe = (m) => m.encontro.combatentes[0].sessao;
const dar = O.operar(m0, { tipo: "sessao", alvo: c.id, autor: MESTRE, passo: (s) => S.registraReservaDoPacote({ ...s, buffs: [...s.buffs, iPv] }, iPv, d0) }, ctx(m0));
t("ativar pelo Encontro grava a instância e a reserva", [dar.ok, sessaoDe(dar.mundo).buffs.length, sessaoDe(dar.mundo).pvTempFontes], [true, 1, { [FOLEGO]: 12 }]);
const volta = O.desfazer(dar.mundo, { alvo: c.id, operacaoId: dar.operacao.id }, MESTRE, ctx(dar.mundo));
t("o Desfazer devolve as duas", [volta.ok, sessaoDe(volta.mundo).buffs, sessaoDe(volta.mundo).pvTempFontes], [true, [], {}]);
const tira = O.operar(dar.mundo, { tipo: "sessao", alvo: c.id, autor: MESTRE, passo: (s) => ({ ...s, buffs: [] }) }, ctx(dar.mundo));
t("remover a instância pelo Encontro leva a reserva", sessaoDe(tira.mundo).pvTempFontes, {});

if (bad.length) {
  console.log(`FALHAS (${bad.length}):`);
  for (const b of bad) console.log("  " + b);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
