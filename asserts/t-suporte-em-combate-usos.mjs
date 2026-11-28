/* USOS DAS CURAS COM LIMITE NA FICHA, 2026-11-27.

   Livro 2.5.2, página 102: a cura vale "uma quantidade de vezes igual ao seu
   modificador de Presença ou Sabedoria, por descanso curto ou longo".

   A Ficha mostrava só o máximo na linha de Cura. Este arquivo prende o saldo:
   o contador da Ficha e o botão Curar gastam a MESMA chave da sessão, o limite
   vale nos dois, o saldo sobrevive a reabrir a ficha e o Descansar o devolve.

   A segunda parte faz o mesmo com as outras curas que têm limite: cada linha lê
   o recurso que a regra e o resto da Ficha já usavam. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const guardado = new Map();
globalThis.localStorage ??= {
  getItem: (k) => guardado.get(k) ?? null,
  setItem: (k, v) => { guardado.set(k, String(v)); },
  removeItem: (k) => { guardado.delete(k); },
};

const R = new URL("../src/systems/afty/", import.meta.url).href;
const { deriveAfty } = await import(R + "afty-derive.js");
const { createBlankAfty } = await import(R + "afty-schema.js");
const { recursoDeCuraConteudo } = await import(R + "afty-cura.js");
const S = await import(R + "ficha/ficha-sessao.js");
const { usaCuraConteudo } = await import(R + "ficha/ficha-conteudo-uso.js");
const { conteudoDaFicha } = await import(R + "ficha/ficha-conteudo.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const ID = "sup_suporte_em_combate", CURA = "cura_suporte_em_combate", CHAVE = `cura:${CURA}`;
const fichaCom = (sistema, habilidades, { nd = 10, presenca = 16, sabedoria = 12 } = {}) => {
  const c = createBlankAfty();
  c.rulesVersion = sistema;
  c.core.nd = nd; c.core.nivel = nd;
  c.especializacoes = [{ id: "suporte", nivel: nd }];
  c.habilidades = habilidades;
  c.attrMethod = "fixos";
  c.attributes = { forca: 10, destreza: 10, constituicao: 10, inteligencia: 10, presenca, sabedoria };
  return c;
};
const linhaDoSuporte = (c, d) => conteudoDaFicha(c, d).find((i) => i.id === ID);

for (const sistema of ["afty", "player"]) {
  const tag = `[${sistema}]`;
  const ficha = fichaCom(sistema, [ID]);
  const d = deriveAfty(ficha);
  const max = d.cura.linhas.find((l) => l.id === CURA).usos;
  const recurso = recursoDeCuraConteudo(CURA, d);

  /* O máximo é o modificador, e a habilidade mostra o mesmo recurso da cura. */
  t(`${tag}: máximo igual ao modificador`, max, 3);
  t(`${tag}: chave e máximo do recurso`, recurso, { chave: CHAVE, max });
  t(`${tag}: a linha da habilidade usa o mesmo recurso`, linhaDoSuporte(ficha, d).usos, recurso);

  /* Gasto, devolução e limites pelo contador. */
  const nova = S.sessaoEmBranco(d);
  const um = S.marcaUso(nova, recurso, 1);
  t(`${tag}: gastar um uso`, S.usosGastosDe(um, CHAVE), 1);
  t(`${tag}: devolver o uso`, S.usosGastosDe(S.marcaUso(um, recurso, -1), CHAVE), 0);
  t(`${tag}: não devolve abaixo de zero gasto`, S.marcaUso(nova, recurso, -1) === nova, true);
  let cheia = nova;
  for (let i = 0; i < max + 2; i++) cheia = S.marcaUso(cheia, recurso, 1);
  t(`${tag}: não gasta além do máximo`, S.usosGastosDe(cheia, CHAVE), max);

  /* O botão Curar lê o contador: o que um gasta o outro enxerga. */
  const curou = usaCuraConteudo(um, d, { id: CURA }, { opId: `${sistema}:cura:1` });
  t(`${tag}: Curar gasta no mesmo saldo`, [curou.aplicado, S.usosGastosDe(curou.sessao, CHAVE)], [true, 2]);
  const semUso = usaCuraConteudo(cheia, d, { id: CURA }, { opId: `${sistema}:cura:2` });
  t(`${tag}: sem saldo o Curar recusa`, [semUso.aplicado, semUso.erro], [false, "Sem Usos Restantes"]);

  /* Persistência: grava, relê e o saldo é o mesmo. */
  S.salvarSessao(`ficha-${sistema}`, um);
  const relida = S.carregarSessao(`ficha-${sistema}`, d);
  t(`${tag}: o saldo sobrevive a reabrir a ficha`, S.usosGastosDe(relida, CHAVE), 1);

  /* Recuperação: por descanso, e nada antes dele. */
  t(`${tag}: a virada de rodada não devolve`, S.usosGastosDe(S.proximaRodada(um, d).sessao, CHAVE), 1);
  t(`${tag}: o descanso devolve tudo`, S.usosGastosDe(S.descansar(cheia, d), CHAVE), 0);

  /* Suporte Absoluto dobra e Purificação da Alma soma o Bônus de Treinamento.
     No Personagem o Absoluto é base automática do nível 20. */
  const dobrado = deriveAfty(fichaCom(sistema, [ID, "sup_suporte_absoluto"], { nd: 20 }));
  t(`${tag}: Suporte Absoluto dobra o máximo`, recursoDeCuraConteudo(CURA, dobrado).max, 2 * max);
  const purificado = deriveAfty(fichaCom(sistema, [ID, "sup_purificacao_da_alma"], { nd: 19 }));
  t(`${tag}: Purificação da Alma soma o treinamento`, recursoDeCuraConteudo(CURA, purificado).max, max + purificado.contextoDsl.maestria);

  /* Modificador zero são zero usos, e não uso livre. */
  const zerada = fichaCom(sistema, [ID], { presenca: 10, sabedoria: 10 });
  const dz = deriveAfty(zerada);
  t(`${tag}: modificador zero dá zero usos`, dz.cura.linhas.find((l) => l.id === CURA).usos, 0);
  t(`${tag}: e o contador existe zerado`, linhaDoSuporte(zerada, dz).usos, { chave: CHAVE, max: 0 });
  const recusada = usaCuraConteudo(S.sessaoEmBranco(dz), dz, { id: CURA }, { opId: `${sistema}:cura:3` });
  t(`${tag}: com zero usos o Curar recusa`, [recusada.aplicado, recusada.erro], [false, "Sem Usos Restantes"]);
}

/* ============================================================ */
/* AS OUTRAS CURAS COM LIMITE                                    */
/* ============================================================ */
const { recursosDeEspecializacao, usarEfeitoEspecializacao } = await import(R + "ficha/ficha-especializacoes.js");

for (const sistema of ["afty", "player"]) {
  /* [classe, habilidade, linha de cura, chave da sessão, volta na cena nova] */
  for (const [classe, hab, cura, chave, porCena] of [
    ["combatente", "cmb_revigorar", "cura_revigorar", "hab:cmb_revigorar", false],
    ["lutador", "lut_puxar_um_ar", "cura_puxar_um_ar", "cura:cura_puxar_um_ar", false],
    ["lutador", "lut_insistencia", "cura_insistencia", "cena:cura:cura_insistencia", true],
    ["restringido", "res_ainda_de_pe", "cura_ainda_de_pe", "hab:res_ainda_de_pe", false],
    ["controlador", "ctr_invocacao_as", "cura_invocacao_as", "cura:cura_invocacao_as", false],
    ["suporte", "sup_criar_medicina", "cura_criar_medicina", "cura:cura_criar_medicina", false],
    ["suporte", null, "tal_adepto_de_medicina", "talento:tal_adepto_de_medicina", false],
  ]) {
    const tag = `[${sistema}] ${cura}`;
    const c = fichaCom(sistema, hab ? [hab] : []);
    c.especializacoes = [{ id: classe, nivel: 10 }];
    if (!hab) c.talentos = [cura];
    const d = deriveAfty(c);
    const linha = d.cura.linhas.find((l) => l.id === cura);
    const recurso = recursoDeCuraConteudo(cura, d);
    t(`${tag}: chave e máximo da linha`, [recurso.chave, recurso.max, recurso.max > 0], [chave, linha?.usos, true]);

    let cheia = S.sessaoEmBranco(d);
    for (let i = 0; i < recurso.max + 1; i++) cheia = S.marcaUso(cheia, recurso, 1);
    t(`${tag}: limite`, S.usosGastosDe(cheia, chave), recurso.max);
    S.salvarSessao(`${sistema}-${cura}`, cheia);
    t(`${tag}: saldo gravado`, S.usosGastosDe(S.carregarSessao(`${sistema}-${cura}`, d), chave), recurso.max);
    t(`${tag}: cena nova`, S.usosGastosDe(S.iniciaCombate(cheia, d), chave), porCena ? 0 : recurso.max);
    t(`${tag}: descanso`, S.usosGastosDe(S.descansar(cheia, d), chave), 0);
  }

  /* Ainda de Pé é um contador só: o botão da habilidade gasta o da linha, e o
     que a linha gasta tira a habilidade. */
  const c = fichaCom(sistema, ["res_ainda_de_pe"]);
  c.especializacoes = [{ id: "restringido", nivel: 10 }];
  const d = deriveAfty(c);
  const recurso = recursoDeCuraConteudo("cura_ainda_de_pe", d);
  const caido = { ...S.sessaoEmBranco(d), hpAtual: 0 };
  t(`[${sistema}] Ainda de Pé: a habilidade gasta o contador`,
    S.usosGastosDe(usarEfeitoEspecializacao(caido, d, "res_ainda_de_pe", () => 0.5), recurso.chave), 1);
  t(`[${sistema}] Ainda de Pé: gasto na linha tira a habilidade`,
    recursosDeEspecializacao(S.marcaUso(caido, recurso, 1), d).ainda, false);
}

/* A fonte que uma Habilidade de pacote declara usa o contador da própria
   habilidade, que é o que a linha dela mostra. */
const daHabilidade = { chave: "hab:pacote__folego", max: 2, recarga: "descanso" };
t("fonte declarada usa o contador da habilidade",
  recursoDeCuraConteudo("pacote__folego", { usosHabilidades: { pacote__folego: daHabilidade } }), daHabilidade);

console.log(bad.length ? `FALHAS (${bad.length}):\n` + bad.join("\n") : `TODOS OS ${ok} ASSERTS PASSARAM`);
process.exitCode = bad.length ? 1 : 0;
