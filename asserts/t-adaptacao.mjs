/* Ciclo de Adaptação do Mahoraga. */
import { readFileSync } from "node:fs";
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const R = new URL("../src/systems/afty/", import.meta.url).href;
const { createBlankAfty } = await import(R + "afty-schema.js");
const { deriveAfty } = await import(R + "afty-derive.js");
const { aplicarAddons, normalizarPacote, validarPacote } = await import(R + "afty-addons.js");
const { sessaoEmBranco, proximaRodada } = await import(R + "ficha/ficha-sessao.js");
const {
  girarAdaptacao, escolherAdaptacaoNarrativa, escolherAdaptacaoMecanica, habilidadesDeAcerto,
  origensDiretasDasAdaptacoes, resetarAdaptacao,
} = await import(R + "afty-adaptacao.js");
/* ⚠ O PACOTE VEM DO JSON, e não de um módulo do app (2026-09-01). Ele e o
   Flugel saíram do bundle no mesmo dia: addon é conteúdo de MESA, e conteúdo de
   mesa não viaja dentro do aplicativo de todo mundo. O arquivo em `addons/` é o
   mesmo texto que se cola no campo Instalar, então este assert mede exatamente
   o que o usuário instala. */
const CICLO_ADAPTACAO_MAHORAGA = JSON.parse(
  readFileSync(new URL("../addons/ciclo-adaptacao-mahoraga.json", import.meta.url), "utf8"),
);

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok += 1;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};

const pacote = normalizarPacote(CICLO_ADAPTACAO_MAHORAGA);
t("pacote valido", validarPacote(pacote), []);
t("primitiva preservada", pacote.permite, ["adaptacao"]);
t("configuracao preservada", pacote.adaptacoes.length, 1);
t("ciclo exige a primitiva", validarPacote({ ...pacote, permite: [] }).length > 0, true);

const criatura = createBlankAfty();
criatura.core.nd = 20;
criatura.addons = [pacote];
aplicarAddons(criatura.addons);

let sessao = sessaoEmBranco();
let d = deriveAfty(criatura, { concedido: sessao.concedido, adaptacoes: sessao.adaptacoes });
const chave = d.adaptacoes[0].chave;
t("painel liberado", d.primitivas.includes("adaptacao"), true);
t("ciclo chega ao derivado", d.adaptacoes[0].nome, "Roda de Adaptação");

sessao = girarAdaptacao(sessao, d, chave);
t("primeiro giro concede", sessao.concedido.length, 1);
t("primeiro giro inicia ciclo", sessao.adaptacoes[chave].giros, 1);
t("primeira rodada guardada", sessao.adaptacoes[chave].primeiraRodada, 0);

d = deriveAfty(criatura, { concedido: sessao.concedido, adaptacoes: sessao.adaptacoes });
const rodada = proximaRodada(sessao, d).sessao;
t("rodada gira automaticamente", rodada.adaptacoes[chave].giros, 2);
t("rodada concede outra habilidade", rodada.concedido.length, 2);

sessao = sessaoEmBranco();
d = deriveAfty(criatura, { concedido: [], adaptacoes: {} });
for (let i = 0; i < 5; i += 1) {
  sessao = girarAdaptacao(sessao, d, chave);
  d = deriveAfty(criatura, { concedido: sessao.concedido, adaptacoes: sessao.adaptacoes });
}
t("quinto giro cria marco", sessao.adaptacoes[chave].pendentes, 1);
t("quinto giro nao concede", sessao.concedido.length, 4);

sessao = escolherAdaptacaoMecanica(sessao, d, chave);
t("mecanica consome marco", sessao.adaptacoes[chave].pendentes, 0);
t("primeira mecanica passiva", sessao.adaptacoes[chave].mecanica.modo, "passiva");
const passiva = sessao.adaptacoes[chave].mecanica.bonusAcerto;
d = deriveAfty(criatura, { concedido: sessao.concedido, adaptacoes: sessao.adaptacoes });
t("mecanica entra no motor", d.efeitos.detalhes.some((e) => e.nome === "Adaptação Mecânica"), true);

let narrativa = sessaoEmBranco();
narrativa.adaptacoes[chave] = {
  giros: 5, primeiraRodada: 0, ultimaRodadaAutomatica: 0, pendentes: 1,
  narrativas: [], mecanica: null, ganhos: [],
};
narrativa = escolherAdaptacaoNarrativa(narrativa, chave, "Cortar");
t("narrativa guarda texto", narrativa.adaptacoes[chave].narrativas[0].texto, "Cortar");
t("narrativa vira requisito", narrativa.adaptacoes[chave].narrativas.length, 1);
narrativa.adaptacoes[chave].pendentes = 1;
narrativa = escolherAdaptacaoMecanica(narrativa, d, chave);
t("segunda mecanica ativa", narrativa.adaptacoes[chave].mecanica.modo, "ativa");
t("uma narrativa e facil", narrativa.adaptacoes[chave].mecanica.requisitoNome, "Fácil");
t("ativa inteira supera metade", narrativa.adaptacoes[chave].mecanica.bonusAcerto >= passiva, true);

let impossivel = sessaoEmBranco();
impossivel.adaptacoes[chave] = {
  giros: 25, primeiraRodada: 0, ultimaRodadaAutomatica: 0, pendentes: 1,
  narrativas: [1, 2, 3, 4].map((n) => ({ id: `n${n}`, giro: n * 5, texto: String(n) })),
  mecanica: null, ganhos: [],
};
impossivel = escolherAdaptacaoMecanica(impossivel, d, chave);
const mi = impossivel.adaptacoes[chave].mecanica;
t("quatro narrativas e impossivel", mi.requisitoNome, "Impossível");
t("impossivel usa acao completa", mi.acao, "completa");
t("impossivel aplica as tres melhorias", mi.melhorias,
  ["Ação Completa", "Pressão Amaldiçoada", "Ruptura Absoluta"]);
t("impossivel ignora rd", mi.ignoraRD > 0, true);

/* Escolha aninhada concedida passa pelo resolvedor. */
const escolha = deriveAfty(criatura, {
  concedido: [{
    familia: "habilidades", id: "lut_empolgacao", escolhas: ["lut_manobra_ajuste"],
  }],
});
t("escolha de acerto entra junto", escolha.habilidades.escolhas.mapa.lut_empolgacao,
  ["lut_manobra_ajuste"]);

/* Pré-requisito que não dá Acerto ocupa um giro próprio. */
const ateArmas = habilidadesDeAcerto().map((x) => x.habilidade.id);
const indiceArmas = ateArmas.indexOf("lut_armas_absolutas");
const comAnteriores = createBlankAfty();
comAnteriores.core.nd = 20;
comAnteriores.addons = [pacote];
comAnteriores.habilidades = ateArmas.slice(0, indiceArmas);
let sessaoReq = sessaoEmBranco();
let dReq = deriveAfty(comAnteriores, { concedido: [], adaptacoes: {} });
sessaoReq = girarAdaptacao(sessaoReq, dReq, chave);
t("raiz do pre requisito vem antes", sessaoReq.concedido[0].id, "lut_dedicacao_em_arma");
t("alvo ainda nao veio", sessaoReq.concedido.some((c) => c.id === "lut_armas_absolutas"), false);
dReq = deriveAfty(comAnteriores, { concedido: sessaoReq.concedido, adaptacoes: sessaoReq.adaptacoes });
sessaoReq = girarAdaptacao(sessaoReq, dReq, chave);
dReq = deriveAfty(comAnteriores, { concedido: sessaoReq.concedido, adaptacoes: sessaoReq.adaptacoes });
t("segundo pre requisito vem depois", sessaoReq.concedido[1].id, "lut_um_com_a_arma");
sessaoReq = girarAdaptacao(sessaoReq, dReq, chave);
t("alvo vem no giro seguinte", sessaoReq.concedido.some((c) => c.id === "lut_armas_absolutas"), true);

/* A roda aplica a Habilidade recebida sem exigir o interruptor normal dela. */
const poolAcerto = habilidadesDeAcerto();
const indiceImpacto = poolAcerto.findIndex((x) => x.habilidade.id === "lut_impacto_misto");
const direta = createBlankAfty();
direta.core.nd = 20;
direta.addons = [pacote];
direta.habilidades = poolAcerto.slice(0, indiceImpacto).map((x) => x.habilidade.id);
let sessaoDireta = sessaoEmBranco();
let dDireta = deriveAfty(direta, { concedido: [], adaptacoes: {} });
sessaoDireta = girarAdaptacao(sessaoDireta, dDireta, chave);
t("giro alcanca habilidade com gatilho", sessaoDireta.concedido[0].id, "lut_impacto_misto");
t("origem do ganho fica direta", origensDiretasDasAdaptacoes(direta, sessaoDireta.adaptacoes),
  ["lut_impacto_misto"]);
dDireta = deriveAfty(direta, {
  concedido: sessaoDireta.concedido, adaptacoes: sessaoDireta.adaptacoes,
});
/* ⚠ O CANAL DO ACERTO AQUI É `acertoArma`, e não `bonusAcerto` (2026-09-01). O
   Impacto Misto diz "jogadas de ataque desarmados", e passou a mirar a linha
   `basico` em vez do tipo de ataque `corpo`, que pegava toda arma de corpo a
   corpo. O que este assert mede não é o canal, é que o efeito entra SEM o
   interruptor da bancada, e isso não mudou. */
t("acerto do giro entra sem ativar", dDireta.efeitos.detalhes.some((e) => (
  e.origem === "lut_impacto_misto" && e.canal === "acertoArma" && e.valor === 2
)), true);
t("efeito irmao entra sem ativar", dDireta.efeitos.detalhes.some((e) => (
  e.origem === "lut_impacto_misto" && e.canal === "danoBonus" && e.valor === 2
)), true);
const concessaoComum = deriveAfty(direta, {
  concedido: [{ familia: "habilidades", id: "lut_impacto_misto" }], adaptacoes: {},
});
t("concessao comum ainda exige ativacao", concessaoComum.efeitos.detalhes.some((e) => (
  e.origem === "lut_impacto_misto"
)), false);

/* Encerrar o combate limpa o ciclo e só as concessões produzidas por ele. */
let sessaoReset = sessaoEmBranco();
sessaoReset.concedido = [{
  uid: "manual", familia: "talentos", id: "tal_adepto_de_briga", escolhas: [], em: 1,
}];
let dReset = deriveAfty(criatura, { concedido: sessaoReset.concedido, adaptacoes: {} });
sessaoReset = girarAdaptacao(sessaoReset, dReset, chave);
dReset = deriveAfty(criatura, {
  concedido: sessaoReset.concedido, adaptacoes: sessaoReset.adaptacoes,
});
sessaoReset = girarAdaptacao(sessaoReset, dReset, chave);
t("ganho guarda concessao exata", !!sessaoReset.adaptacoes[chave].ganhos[0].concessaoUid, true);
t("reset parte de dois giros", sessaoReset.adaptacoes[chave].giros, 2);
const resetada = resetarAdaptacao(sessaoReset, chave);
t("reset zera estado do ciclo", resetada.adaptacoes[chave], undefined);
t("reset tira concessoes da roda", resetada.concedido.some((c) => c.familia === "habilidades"), false);
t("reset preserva concessao alheia", resetada.concedido.map((c) => c.uid), ["manual"]);
t("reset sem ciclo nao altera sessao", resetarAdaptacao(resetada, chave), resetada);

const legado = structuredClone(sessaoReset);
for (const ganho of legado.adaptacoes[chave].ganhos) delete ganho.concessaoUid;
const legadoResetado = resetarAdaptacao(legado, chave);
t("reset reconhece giros antigos", legadoResetado.concedido.map((c) => c.uid), ["manual"]);
const ganhoAntesDoReset = sessaoReset.adaptacoes[chave].ganhos[0];
const outraFonte = { ...sessaoReset, concedido: [{ uid: "outro", familia: "habilidades", id: ganhoAntesDoReset.habilidadeId }] };
t("Reset não toma concessão independente quando a concessão da Roda já saiu", resetarAdaptacao(outraFonte, chave).concedido.map((c) => c.uid), ["outro"]);

/* A edição seleciona o catálogo e o orçamento da roda, em fichas de jogador e criatura. */
const fichaEcl = { ...criatura, edicaoDeRegras: "eclesiastes" };
const derivarEcl = (s) => deriveAfty(fichaEcl, { concedido: s.concedido, adaptacoes: s.adaptacoes });
let sessaoEcl = sessaoEmBranco();
let dEcl = derivarEcl(sessaoEcl);
const semGiro = proximaRodada(sessaoEcl, dEcl).sessao;
t("Eclesiastes não gira antes de iniciar", semGiro.adaptacoes[chave], undefined);
t("Primeiro giro registra a rodada em andamento", girarAdaptacao(semGiro, dEcl, chave)
  .adaptacoes[chave].primeiraRodada, semGiro.rodada);
sessaoEcl = girarAdaptacao(sessaoEcl, dEcl, chave);
for (let giro = 2; giro <= 15; giro += 1) {
  dEcl = derivarEcl(sessaoEcl);
  sessaoEcl = proximaRodada(sessaoEcl, dEcl).sessao;
}
dEcl = derivarEcl(sessaoEcl);
t("Eclesiastes mantém marcos a cada cinco giros", sessaoEcl.adaptacoes[chave].pendentes, 3);
t("Eclesiastes concede doze habilidades nos primeiros quinze giros", sessaoEcl.concedido.length, 12);
t("Eclesiastes troca os catálogos antigos de Lutador e Combatente", sessaoEcl.concedido.every((c) => !/^(lut|cmb)_/.test(c.id)), true);
t("Eclesiastes começa pelas Passivas de Acerto que já podem ser adquiridas", sessaoEcl.concedido.slice(0, 2).map((c) => c.id),
  ["ecl_lut_caminho_da_mao_vazia", "ecl_cmb_c104"]);
t("Eclesiastes aplica a parcela passiva do Caminho da Mão Vazia", dEcl.efeitos.detalhes.some((e) =>
  e.origem === "ecl_lut_caminho_da_mao_vazia" && e.canal === "danoBonus" && e.valor === 4), true);
t("O Acerto do Caminho da Mão Vazia exige nível 6", dEcl.efeitos.detalhes.some((e) =>
  e.origem === "ecl_lut_caminho_da_mao_vazia" && e.canal === "acertoArma"), false);
t("Postura do Sol não ativa gratuitamente no giro", dEcl.efeitos.detalhes.some((e) => e.origem === "ecl_cmb_c129"), false);
const comPostura = deriveAfty({ ...fichaEcl, attributes: Object.fromEntries(Object.keys(fichaEcl.attributes).map((id) => [id, 20])) }, {
  concedido: sessaoEcl.concedido, adaptacoes: sessaoEcl.adaptacoes, combatenteEcl: { posturas: ["ecl_cmb_c129"] },
});
t("Postura do Sol ativa usa nível-base e preserva bônus e penalidade", comPostura.efeitos.detalhes
  .filter((e) => e.origem === "ecl_cmb_c129").map((e) => [e.canal, e.valor]), [["bonusAcerto", 3], ["defesa", -4], ["dadosDano", 1]]);
t("Eclesiastes aplica faixa de Combatente sem exigir níveis investidos na classe", dEcl.efeitos.detalhes.some((e) =>
  e.origem === "ecl_cmb_c104" && e.canal === "acertoArma" && e.valor === Math.floor(dEcl.maestria / 2)), true);
t("Concessão comum continua sem liberar poder de Combatente", derivarEcl({
  ...sessaoEmBranco(), concedido: [{ familia: "habilidades", id: "ecl_cmb_c104" }],
}).habilidades.efetivas.includes("ecl_cmb_c104"), false);
t("Eclesiastes remove as concessões da roda no reset", derivarEcl(resetarAdaptacao(sessaoEcl, chave))
  .habilidades.efetivas.includes("ecl_cmb_c104"), false);

const passivaEcl = escolherAdaptacaoMecanica(sessaoEcl, dEcl, chave);
t("Fácil compra Acerto no orçamento novo até o teto do BT", passivaEcl.adaptacoes[chave].mecanica.bonusAcerto, dEcl.maestria);
t("Adaptação de Eclesiastes aparece no Motor", derivarEcl(passivaEcl).efeitos.detalhes.some((e) =>
  e.nome === "Adaptação Mecânica" && e.canal === "bonusAcerto"), true);
const impossivelEcl = escolherAdaptacaoMecanica({ ...impossivel, adaptacoes: {
  [chave]: { ...impossivel.adaptacoes[chave], pendentes: 1 },
} }, dEcl, chave).adaptacoes[chave].mecanica;
t("Eclesiastes usa Liberação Máxima no marco Impossível", impossivelEcl.melhorias, ["Ação Completa", "Liberação Máxima"]);
t("Eclesiastes respeita o teto nativo de Acerto", impossivelEcl.bonusAcerto, dEcl.maestria);
t("Eclesiastes respeita o teto nativo de Negação de RD", impossivelEcl.ignoraRD, 2 * dEcl.maestria);
const poucoBt = escolherAdaptacaoMecanica({ ...impossivel, adaptacoes: {
  [chave]: { ...impossivel.adaptacoes[chave], pendentes: 1 },
} }, { ...dEcl, nd: 5, maestria: 3 }, chave).adaptacoes[chave].mecanica;
t("Liberação Máxima exige BT 4", poucoBt.melhorias, ["Ação Completa"]);
t("Liberação Máxima ainda permite a Negação de RD do efeito-base", poucoBt.ignoraRD, 6);
t("Jogador de Eclesiastes recebe a mesma adaptação", deriveAfty({ ...fichaEcl, rulesVersion: "player" }, {
  concedido: passivaEcl.concedido, adaptacoes: passivaEcl.adaptacoes,
}).adaptacoes[0].estado.mecanica.bonusAcerto, dEcl.maestria);
t("Sessão antiga do Eclesiastes lê o marco com a regra atual", derivarEcl(impossivel).adaptacoes[0].estado.mecanica.melhorias,
  ["Ação Completa", "Liberação Máxima"]);

if (bad.length) {
  console.error(`FALHOU t-adaptacao (${bad.length})`);
  for (const erro of bad) console.error(`  ${erro}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
