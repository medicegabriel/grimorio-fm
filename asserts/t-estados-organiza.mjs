/* ORGANIZAÇÃO DOS ESTADOS DA ABA BUFFS, 2026-08-28.

   A aba desenhava os 54 estados de combate numa lista só, na ordem do catálogo.
   (57 desde 2026-09-02. O total ficou preso no texto por uma sessão, porque
   só a CONTA DE FAMÍLIA tinha assert. Agora as duas têm.)
   Numa criatura de ND 40 medida isso dá 46 linhas e 40 caixas de primeiro
   nível, com as três ou quatro LIGADAS espalhadas no meio das apagadas, sem
   filtro, sem divisão e sem grupo.

   O `organizaEstados` é a resposta, e o ponto dele é não inventar dimensão
   nenhuma: as duas que organizam a aba já estavam escritas nos dados.

     O DONO     sai do mesmo `requer*` que a aba já usa para decidir se a linha
                aparece.
     A FAMÍLIA  sai do RÓTULO: 33 dos 54 se chamam `Família · Parte`.

   Este arquivo prova as duas contas e as bordas delas. Prova NÚMERO e ESTRUTURA,
   e não aparência.

   ⚠ O derive entra PRIMEIRO, e não é enfeite: `afty-habilidades.js` importado
   como primeiro módulo do processo estoura o ciclo com `afty-combate.js`. Ver
   docs/a-fazer.md, "Importar afty-habilidades.js PRIMEIRO estoura um ciclo". */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };

const R = new URL("../src/systems/afty/", import.meta.url).href;
await import(R + "afty-derive.js");
const { COMBATE_ESTADOS, resolveCombate } = await import(R + "afty-combate.js");
const { organizaEstados, donoDoEstado, familiaEParte } = await import(R + "ficha/ficha-estados.js");
const { estaLigado } = await import(R + "ficha/ficha-buffs.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const acha = (id) => COMBATE_ESTADOS.find((e) => e.id === id);
const rotulos = (blocos) => blocos.map((b) => [b.familia, b.grupos.map((g) => g.pai.rotulo)]);

/* ============================================================ */
/* 1. FAMÍLIA E PARTE, PELO RÓTULO                               */
/* ============================================================ */

t("quebra no separador", familiaEParte("Manobra · Ajuste"), { familia: "Manobra", parte: "Ajuste" });
t("rótulo sem separador não tem família",
  familiaEParte("Brutalidade"), { familia: null, parte: "Brutalidade" });
t("só o PRIMEIRO separador conta",
  familiaEParte("Golpe Especial · Atroz · Extra"), { familia: "Golpe Especial", parte: "Atroz · Extra" });
t("vazio não quebra", familiaEParte(undefined), { familia: null, parte: "" });

/* A convenção existe mesmo, e em quantidade: se um dia ela sumir do catálogo,
   este número cai e o cabeçalho de família deixa de valer a pena. */
/* ⚠ 58 desde 2026-09-07, com o "Conhecimento Aplicado · PE Gasto" do Conjurador,
   que entra na convenção pelo separador. 59 desde 2026-09-12, com o "Ataque
   Concentrado" do Combatente, que NÃO entra: é uma linha só, sem família. */
/* 38 de 63 desde 2026-09-21, com o estado de Fluxo Invencível. 39 de 64 desde
   2026-09-24, com o "Golpe Especial · Longo", que entra na família do Golpe.
   40 de 65 desde 2026-10-07, com o "Golpe Especial · Preciso", pelo mesmo motivo. */
/* 70 desde 2026-11-06 (CX6), com os dois contadores de posição do Controlador, que não entram na convenção (sem família). */
t("a convenção cobre 40 dos 70",
  COMBATE_ESTADOS.filter((e) => familiaEParte(e.label).familia).length, 40);
/* 71 desde 2026-11-28 (P4 do Suporte do Eclesiastes): a Inspiração Ativa, também fora da convenção. */
t("e o catálogo tem 71 estados", COMBATE_ESTADOS.length, 71);

/* ============================================================ */
/* TODA FAIXA PRECISA DE TETO NO `resolveCombate`                */
/* ============================================================ */
/* ⚠ ESTA É A ARMADILHA MAIS SILENCIOSA DO MÓDULO, e o cabeçalho do `tetoFaixa`
   já a descrevia em prosa: o clamp usa `tetoFaixa[e.id] ?? 0`, então uma faixa
   que não esteja no mapa é aparada em ZERO e o contador nunca sai do lugar. O
   `max` do catálogo é só da UI e não chega lá.

   Ela pegou de verdade em 2026-09-07, ao ligar o Conhecimento Aplicado: o
   catálogo tinha o `max`, o mapa não tinha a linha, e o efeito lia uma variável
   que era sempre 0. Nenhum erro, nenhum aviso, bônus nenhum.

   O teste roda o `resolveCombate` com um valor ALTO em cada faixa e cobra que
   alguma coisa saia diferente de zero. Faixa nova sem teto cai aqui. */
const faixas = COMBATE_ESTADOS.filter((e) => e.tipo === "faixa");
t("existem faixas para medir", faixas.length > 0, true);

/* Params generosos: todo teto que o deriveAfty passa, no talo. As chaves saem
   do próprio módulo, então uma faixa nova não precisa ser acrescentada aqui. */
const paramsCheios = Object.fromEntries(faixas.map((e) => [e.id, 99]));
const semTeto = [];
for (const e of faixas) {
  /* ⚠ O ESTADO-DONO PRECISA ESTAR LIGADO. Brutalidade · PE, Brutalidade ·
     Pilhas e Surto · Atletismo são zeradas de propósito quando o `requerEstado`
     delas está desligado (ver o fim do `resolveCombate`), e sem esta linha o
     teste as acusaria de estarem sem teto. Foi o que aconteceu ao escrevê-lo. */
  const alto = { ativo: true, [e.id]: 99, ...(e.requerEstado ? { [e.requerEstado]: true } : {}) };
  const res = resolveCombate({ combate: alto }, { ...paramsCheios, maestria: 20 });
  if (!(res[e.id] > (e.min ?? 0))) semTeto.push(e.id);
}
t("nenhuma faixa fica presa em zero", semTeto, []);

/* E a prova do contrário: uma faixa cujo teto ninguém declarou sai zerada. É o
   defeito que o bloco inteiro existe para pegar. */
const inventada = resolveCombate(
  { combate: { ativo: true, faixaSemTeto: 99 } },
  { estadosExtras: [{ id: "faixaSemTeto", tipo: "faixa", min: 0, max: 0 }] },
);
t("faixa sem teto sai zerada, e e por isso que o teste existe", inventada.faixaSemTeto, 0);

/* ============================================================ */
/* 2. O DONO DE CADA ESTADO                                      */
/* ============================================================ */

t("por requerHabilidade, a Especialização",
  donoDoEstado(acha("brutalidade")), { id: "lutador", label: "Lutador" });
t("a Postura é do Combatente",
  donoDoEstado(acha("postura")), { id: "combatente", label: "Combatente" });
/* A Manobra de Empolgação chega por `requerEscolha`, e o dono dela é a
   Especialização de quem OFERECE a escolha, e não um balde "Escolhas". */
t("por requerEscolha, a Especialização de quem oferece",
  donoDoEstado(acha("manobraAjuste")), { id: "lutador", label: "Lutador" });
t("Aptidão vai para o balde das Aptidões",
  donoDoEstado({ requerAptidao: "regeneracao" }), { id: "aptidao", label: "Aptidões" });
/* ⚠ TALENTO PERDEU A SUB-ABA PRÓPRIA em 2026-09-17: a divisão que o autor
   pediu tem seis nomes e Talentos não é um deles, então ele cai no balde. */
t("Talento cai em Outros, que é o balde",
  donoDoEstado({ requerTalento: "tal_x" }), { id: "outros", label: "Outros" });
t("sem requisito nenhum cai em Outros",
  donoDoEstado({ id: "x", label: "X" }), { id: "outros", label: "Outros" });
/* Os `estadosExtras` nascem no derive sem `requer*`, então podem dizer o dono. */
t("o `dono` declarado manda em tudo",
  donoDoEstado({ dono: { id: "estilo", label: "Estilo" }, requerAptidao: "regeneracao" }),
  { id: "estilo", label: "Estilo" });

/* TODO estado do catálogo tem dono achável. Um `requerHabilidade` apontando
   para id que não existe mais cairia em "Outras" calado, e o balde encheria sem
   ninguém ver. */
t("nenhum estado do catálogo cai no balde sem querer",
  COMBATE_ESTADOS.filter((e) => donoDoEstado(e).id === "outros" && !e.requerTalento).map((e) => e.id),
  []);

/* ============================================================ */
/* 3. A ÁRVORE: SUB-ABAS, BLOCOS E PARENTESCO                    */
/* ============================================================ */

/* Uma amostra pequena e escrita à mão, para a estrutura ficar legível no teste.
   As quatro Manobras são família com quatro membros, a Brutalidade é raiz com
   dois filhos, e o Impacto Misto não tem família nenhuma. */
const amostra = [
  acha("manobraAjuste"), acha("manobraDesarme"), acha("manobraEsquiva"),
  acha("brutalidade"), acha("brutalidadePE"), acha("brutalidadePilha"),
  acha("impactoMisto"),
].filter(Boolean);
t("a amostra montou", amostra.length, 7);

const arv = organizaEstados(amostra, "");
t("uma sub-aba só, o Lutador", arv.subs.map((s) => [s.id, s.quantos]), [["lutador", 5]]);
t("a contagem da sub-aba conta RAÍZES, não filhos",
  arv.subs[0].quantos, 5);

t("os blocos, com a família virando cabeçalho", rotulos(arv.blocosDaSub.lutador), [
  ["Manobra", ["Ajuste", "Desarme", "Esquiva"]],
  [null, ["Brutalidade", "Impacto Misto"]],
]);

/* Os dois filhos da Brutalidade continuam dentro dela, e não viraram raiz. */
const brut = arv.blocosDaSub.lutador[1].grupos.find((g) => g.pai.id === "brutalidade");
t("a Brutalidade guardou os dois filhos",
  brut.filhos.map((f) => f.id), ["brutalidadePE", "brutalidadePilha"]);

/* O pai é o cabeçalho dos filhos dele, então o nome dele sai do rótulo dos dois:
   dentro da caixa "Brutalidade", "Brutalidade · Pilhas" é só "Pilhas". */
t("o filho perde o nome do pai", brut.filhos.map((f) => f.rotulo), ["PE Extra", "Pilhas"]);
t("e o label do catálogo continua inteiro",
  brut.filhos.map((f) => f.label), ["Brutalidade · PE Extra", "Brutalidade · Pilhas"]);

/* ⚠ Só encurta com igualdade EXATA. O "Surto de Adrenalina" tem filhos chamados
   "Surto · Absoluto", e cortar por prefixo parecido esconderia que são duas
   palavras diferentes. */
const surto = organizaEstados(
  [acha("surtoAdrenalina"), acha("adrenalinaAbsoluta")].filter(Boolean), "",
);
t("família parecida com o pai NÃO encurta",
  surto.blocosDaSub.restringido[0].grupos[0].filhos.map((f) => f.rotulo),
  ["Surto · Absoluto"]);

/* O rótulo do catálogo continua inteiro no `label`, e é ele que vira o `title`
   da linha: o `rotulo` é só o que a tela desenha. */
t("o label do catálogo sobrevive ao encurtamento",
  arv.blocosDaSub.lutador[0].grupos[0].pai.label, "Manobra · Ajuste");

/* ============================================================ */
/* 4. FAMÍLIA DE UM SÓ NÃO VIRA CABEÇALHO                        */
/* ============================================================ */
/* "Duelando" em cima de "Uma Arma, Mão Livre" agrupa zero linhas e ainda rouba
   a palavra do rótulo. Com um membro só, a linha fica inteira. */

const soUma = organizaEstados([acha("manobraAjuste"), acha("impactoMisto")], "");
t("família de um membro não abre bloco", rotulos(soUma.blocosDaSub.lutador), [
  [null, ["Manobra · Ajuste", "Impacto Misto"]],
]);

/* ============================================================ */
/* 5. O FILTRO                                                   */
/* ============================================================ */

/* Casa contra o rótulo INTEIRO: a palavra "manobra" sumiu das linhas, que agora
   se chamam "Ajuste" e "Desarme", e procurar por ela tem de achar as três. */
t("o filtro acha pela família, que já não está na linha",
  rotulos(organizaEstados(amostra, "manobra").blocosDaSub.lutador),
  [["Manobra", ["Ajuste", "Desarme", "Esquiva"]]]);

t("acha pela parte", rotulos(organizaEstados(amostra, "desarme").blocosDaSub.lutador),
  [[null, ["Manobra · Desarme"]]]);

t("sem acento e sem caixa",
  rotulos(organizaEstados(amostra, "IMPACTO").blocosDaSub.lutador), [[null, ["Impacto Misto"]]]);

t("termos somam, não trocam",
  rotulos(organizaEstados(amostra, "manobra ajuste").blocosDaSub.lutador),
  [[null, ["Manobra · Ajuste"]]]);

t("filtro que não casa com nada devolve nada",
  organizaEstados(amostra, "xyz").subs, []);

/* ⚠ O PARENTESCO SOBREVIVE AO FILTRO, nos dois sentidos. Um filho que casa
   sozinho traz o pai, senão apareceria solto e sem a caixa que diz de quem ele
   é. E um pai que casa leva os filhos, senão o filtro esconderia parte do que a
   linha faz. */
const pilhas = organizaEstados(amostra, "pilhas");
t("filho que casa traz o pai junto",
  rotulos(pilhas.blocosDaSub.lutador), [[null, ["Brutalidade"]]]);
t("e continua sendo filho, não virou raiz",
  pilhas.blocosDaSub.lutador[0].grupos[0].filhos.map((f) => f.id), ["brutalidadePilha"]);

const pai = organizaEstados(amostra, "brutalidade");
t("pai que casa leva os dois filhos",
  pai.blocosDaSub.lutador[0].grupos[0].filhos.map((f) => f.id),
  ["brutalidadePE", "brutalidadePilha"]);

/* ============================================================ */
/* 6. A CRIATURA CHEIA: A AULA DE NÚMEROS DA AUDITORIA           */
/* ============================================================ */
/* O catálogo inteiro, que é o pior caso possível da aba. Prova que a divisão
   por dono não deixa nenhuma sub-aba do tamanho da lista original. */

const tudo = organizaEstados(COMBATE_ESTADOS, "");
const maior = Math.max(...tudo.subs.map((s) => s.quantos));
/* ⚠ 21 DESDE 2026-10-07: o Preciso do Golpe Especial virou estado de bancada,
   porque a vantagem passou a ser do Motor (`vantagemAtaque`), e ele entra na
   caixa "Golpe Especial" que já tinha cinco irmãos. A aula da auditoria era sobre
   CAIXAS de primeiro nível (40 numa lista só), e é ela que segue presa em 20 logo
   abaixo: a raiz a mais não abre caixa nova. */
t("nenhuma sub-aba passa de 21 raízes", maior <= 21, true);
const caixas = Math.max(...Object.values(tudo.blocosDaSub)
  .map((blocos) => blocos.reduce((n, b) => n + (b.familia ? 1 : b.grupos.length), 0)));
t("nenhuma sub-aba passa de 20 caixas de primeiro nível", caixas <= 20, true);
t("as sub-abas somam as raízes todas",
  tudo.subs.reduce((a, s) => a + s.quantos, 0),
  COMBATE_ESTADOS.filter((e) => !e.requerEstado
    || !COMBATE_ESTADOS.some((x) => x.id === e.requerEstado)).length);
/* A ordem é a DIVISÃO PEDIDA pelo autor em 2026-09-17: Técnica primeiro,
   Outros por último, e as Especializações no meio na ordem do catálogo. Dentro
   do mesmo peso a ordem de chegada é preservada, porque o `sort` é estável. */
t("as divisões saem na ordem pedida, com Outros por último",
  tudo.subs.map((s) => s.id),
  ["lutador", "combatente", "conjurador", "restringido", "controlador", "suporte", "aptidao", "outros"]);

/* Nenhum estado se perde no caminho: toda raiz de toda sub-aba, somada aos
   filhos, devolve o catálogo inteiro. É o assert que pega um bloco esquecido. */
const desenhados = new Set();
for (const blocos of Object.values(tudo.blocosDaSub)) {
  for (const b of blocos) {
    for (const g of b.grupos) {
      desenhados.add(g.pai.id);
      for (const f of g.filhos) desenhados.add(f.id);
    }
  }
}
t("todo estado do catálogo é desenhado uma vez", desenhados.size, COMBATE_ESTADOS.length);

/* ============================================================ */
/* 7. LIGADOS AGORA LÊ O MESMO CRITÉRIO DO DELTA                 */
/* ============================================================ */
/* A seção do topo mostra exatamente as linhas para as quais o `deltaDosEstados`
   calcula um chip. Se as duas divergirem, a seção lista linha sem chip ou
   esconde linha que tem. O `estaLigado` exportado é o que amarra as duas. */

t("bool ligado", estaLigado({ tipo: "bool" }, true), true);
t("bool desligado", estaLigado({ tipo: "bool" }, false), false);
t("faixa no piso não conta", estaLigado({ tipo: "faixa", min: 1 }, 1), false);
t("faixa acima do piso conta", estaLigado({ tipo: "faixa", min: 1 }, 2), true);
t("opcao sem escolha", estaLigado({ tipo: "opcao" }, null), false);
t("opcao escolhida", estaLigado({ tipo: "opcao" }, "devastacao"), true);
t("multi vazio não conta", estaLigado({ tipo: "multi" }, []), false);
t("multi com um conta", estaLigado({ tipo: "multi" }, ["aura_lacerante"]), true);

/* ============================================================ */
/* 6. AS SEIS DIVISÕES NUMA CRIATURA DE VERDADE (2026-09-17)     */
/* ============================================================ */
/* Autor: *"Técnica | Especialização 1 | Especialização 2 | Aptidões |
   Interlúdio | Outros"*. As três divisões que não saem de `requer*` chegam
   pelo `dono` carimbado no `deriveAfty`, e este bloco prova a ponta a ponta:
   se alguém tirar o carimbo de uma fonte, ela cai calada no balde. */
const { deriveAfty } = await import(R + "afty-derive.js");
const { createBlankAfty } = await import(R + "afty-schema.js");

const fichaRica = () => {
  const c = createBlankAfty();
  // ND alto: libera o Grau Especial, que é quem pode ter três aliados.
  c.core.nd = 21;
  c.core.tipo = "conjurador";
  c.especializacoes = [{ id: "conjurador", nivel: 11 }, { id: "lutador", nivel: 10 }];
  return c;
};
const derivada = deriveAfty({ ...fichaRica(), combate: { ativo: true } });
const linhasDaFicha = (derivada.combate.estadosExtras ?? []).map((e) => ({ tipo: "bool", ...e }));
const subsDe = (linhas) => organizaEstados(linhas, "").subs.map((s) => s.id);

/* Interlúdio: as duas Ferramentas, Cozinheiro e Ferreiro. */
const donoPorId = new Map(linhasDaFicha.map((e) => [e.id, donoDoEstado(e).id]));
t("as refeições são Interlúdio", donoPorId.get("comidas_refeicoes"), "interludio");
t("o Grau do cozinheiro também", donoPorId.get("comidas_grau"), "interludio");
t("o ferreiro é Interlúdio", donoPorId.get("armeiro_melhorias"), "interludio");
/* Outros: o que não tem casa. */
t("os aliados caem em Outros", donoPorId.get("aliados_escolhidos"), "outros");
t("os Estados da Alma não têm interruptor", donoPorId.has("alma_info"), false);

/* A ordem final, com as duas Especializações no meio. O Conjurador entra na
   Técnica pelos estados de ativação dele, então a lista tem as seis. */
const ordem = subsDe(linhasDaFicha);
t("Outros é sempre a última divisão", ordem[ordem.length - 1], "outros");
t("Interlúdio vem logo antes de Outros", ordem[ordem.length - 2], "interludio");
t("nenhuma divisão aparece duas vezes", ordem.length, new Set(ordem).size);

/* ⚠ E O CARIMBO NÃO PODE SUMIR. Uma fonte de `estadosExtras` sem `dono` cai em
   Outros sem erro nenhum, que é o jeito silencioso de a aba voltar a ser uma
   lista só. Este assert quebra no dia em que alguém acrescentar uma fonte e
   esquecer o carimbo. */
const semDono = linhasDaFicha.filter((e) => !e.dono && !e.requerEstado
  && !e.requerAptidao && !e.requerTalento && !e.requerHabilidade && !e.requerEscolha);
t("toda fonte de estadosExtras carimba a divisão dela", semDono.map((e) => e.id), []);

/* ============================================================ */
/* 8. O ESTILO QUE VEM PELO TALENTO TEM INTERRUPTOR (2026-10-02) */
/* ============================================================ */
/* O Adepto de Combate empresta os Estilos do Combatente com o MESMO id de
   opção, e a escolha mora em `talentos.escolhas`, não em `habilidades.escolhas`.
   A aba só lia a segunda, e um Lutador de Faixas com o Estilo do Duelista pelo
   Talento não tinha o "Duelando": o Motor somava com o interruptor ligado, e
   ninguém conseguia ligá-lo. */
const { linhasDeEstado } = await import(R + "ficha/ficha-buffs.js");
const adepto = (estilo, classe = "lutador") => {
  const c = createBlankAfty();
  c.rulesVersion = "player";
  c.core = { ...c.core, nd: 10, tipo: "combatente", patamar: "comum" };
  c.especializacoes = [{ id: classe, nivel: 10 }];
  c.talentos = ["tal_adepto_de_combate"];
  c.escolhasTalento = { tal_adepto_de_combate: [estilo] };
  c.equipamentos = { itens: [{ id: "e1", tipo: "arma", refId: "arm_faixas", qtd: 1, equipado: true }] };
  return c;
};
const linhaDe = (ficha, id) => linhasDeEstado(deriveAfty(ficha)).find((e) => e.id === id);
t("Duelista pelo Talento: o Duelando aparece",
  !!linhaDe(adepto("cmb_estilo_do_duelista"), "duelando"), true);
t("Duplo pelo Talento: o Lutando com Duas Armas aparece",
  !!linhaDe(adepto("cmb_estilo_duplo"), "lutandoComDuasArmas"), true);
t("sem o Estilo, nada de Duelando",
  !!linhaDe(adepto("cmb_estilo_duplo"), "duelando"), false);
t("só pelo Talento, o Duelando mora em Outros",
  donoDoEstado(linhaDe(adepto("cmb_estilo_do_duelista"), "duelando")).id, "outros");
{
  const combatente = adepto("cmb_estilo_do_duelista", "combatente");
  combatente.talentos = [];
  combatente.escolhasTalento = {};
  combatente.escolhasHabilidade = { cmb_repertorio_do_especialista: ["cmb_estilo_do_duelista"] };
  t("pela classe, o Duelando segue na sub-aba do Combatente",
    donoDoEstado(linhaDe(combatente, "duelando")).id, "combatente");
}
{
  const ligado = adepto("cmb_estilo_do_duelista");
  ligado.combate = { ativo: true, duelando: true };
  const basico = (f) => deriveAfty(f).dano.entradas.find((x) => x.id === "basico");
  const desligado = adepto("cmb_estilo_do_duelista");
  /* Nível 10 pelo ND: +2 no acerto ("1, mais 1 no 8") e +4 no dano ("2, mais 1
     no 4 e no 8"), no Ataque Básico das Faixas. */
  t("e ligado ele soma no Ataque Básico das Faixas",
    [basico(ligado).acerto - basico(desligado).acerto, basico(ligado).fixo - basico(desligado).fixo], [2, 4]);
}

console.log(bad.length ? `FALHAS (${bad.length}):\n` + bad.join("\n") : `TODOS OS ${ok} ASSERTS PASSARAM`);
process.exitCode = bad.length ? 1 : 0;
