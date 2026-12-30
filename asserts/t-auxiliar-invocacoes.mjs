/* O FEITIÇO AUXILIAR NAS INVOCAÇÕES, 2026-12-23.

   O Auxiliar ligado ganha o Alvo (a própria ficha e as invocações, até o número de alvos dele), e o número cai nos
   canais da invocação escolhida. Sem escolha vale na própria ficha, como antes. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };

const R = new URL("../src/systems/afty/", import.meta.url).href;
const { deriveAfty } = await import(R + "afty-derive.js");
const { createBlankAfty } = await import(R + "afty-schema.js");
const { createBlankFeitico } = await import(R + "afty-feiticos.js");
const { createBlankInvocacao, createBlankQuimera, createBlankAcao } = await import(R + "afty-invocacoes.js");
const { estadoVisivel } = await import(R + "afty-combate.js");
const { estadoLigadoDoFeitico, estadoAlvoDoFeitico } = await import(R + "afty-combate-conjurador.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const LIGA = estadoLigadoDoFeitico("a");
const ALVO = estadoAlvoDoFeitico(LIGA);
for (const sistema of ["afty", "player"]) {
  const ficha = (feiticos, combate = {}, muda = null) => {
    const c = createBlankAfty();
    c.rulesVersion = sistema;
    c.core.nd = 10; c.core.nivel = 10;
    c.especializacoes = [{ id: "controlador", nivel: 10 }];
    c.invocacoes = ["i1", "i2"].map((id) => {
      const i = { ...createBlankInvocacao("terceiro"), id, nome: id };
      if (createBlankAcao) i.acoes = [{ ...createBlankAcao(), id: `${id}a` }];
      return i;
    });
    c.feiticos = feiticos.map((f, n) => ({ ...createBlankFeitico(), id: "abc"[n], nome: `Aux ${n}`, tipo: "auxiliar", nivel: 3,
      efeitoAux: "defesa", duracaoAux: "imediata", ...f }));
    c.combate = { ativo: true, ...combate };
    muda?.(c);
    return deriveAfty(c);
  };
  const def = (d, n = 0) => d.invocacoes.lista[n].defesa;
  const estado = (d, id) => d.combate.estadosExtras.find((e) => e.id === id);

  const solto = ficha([{}]);
  const naFicha = ficha([{}], { [LIGA]: true });
  t(`${sistema}: sem Alvo vale na ficha`, [naFicha.defesa - solto.defesa, def(naFicha) - def(solto)], [6, 0]);
  t(`${sistema}: um alvo é escolha única`, [estado(solto, ALVO)?.tipo, estado(solto, ALVO)?.opcoes.map((o) => o.id)], ["opcao", ["proprio", "i1", "i2"]]);
  const na1 = ficha([{}], { [LIGA]: true, [ALVO]: "i1" });
  t(`${sistema}: na invocação, só nela`, [na1.defesa - solto.defesa, def(na1) - def(solto), def(na1, 1) - def(solto, 1)], [0, 6, 0]);
  const desligado = ficha([{}], { [ALVO]: "i1" });
  t(`${sistema}: desligado não vale`, def(desligado) - def(solto), 0);
  t(`${sistema}: invocação apagada volta para a ficha`, ficha([{}], { [LIGA]: true, [ALVO]: "sumiu" }).defesa - solto.defesa, 6);

  const dois = ficha([{ alvosAux: 2 }], { [LIGA]: true, [ALVO]: ["proprio", "i2", "i1"] });
  t(`${sistema}: dois alvos, metade em cada`, [dois.defesa - solto.defesa, def(dois) - def(solto), def(dois, 1) - def(solto, 1)], [3, 0, 3]);
  t(`${sistema}: teto dos alvos`, estado(dois, ALVO)?.maxSelecionados, 2);

  const LIGA_B = estadoLigadoDoFeitico("b");
  const par = ficha([{}, { nivel: 2 }], { [LIGA]: true, [LIGA_B]: true, [ALVO]: "i1", [estadoAlvoDoFeitico(LIGA_B)]: "i1" });
  t(`${sistema}: dois Feitiços no mesmo alvo não somam`, def(par) - def(solto), 6);

  const sust = { duracaoAux: "sustentada" };
  const S = "sustentacaoFeitico1";
  const s0 = ficha([sust]);
  const s1 = ficha([sust], { [S]: "a" });
  const s2 = ficha([sust], { [S]: "a", [estadoAlvoDoFeitico(S, "a")]: "i2" });
  t(`${sistema}: Sustentado na invocação`, [s2.defesa - s0.defesa, def(s2, 1) - def(s0, 1)], [0, s1.defesa - s0.defesa]);
  t(`${sistema}: Sustentado segue custando a manutenção`, s2.auxiliaresAtivos.ativos, s1.auxiliaresAtivos.ativos);

  // Na vaga, o tipo e o limite são do Feitiço que está nela, e não do mais largo da ficha.
  const vaga = [{ ...sust, alcancePropria: true }, sust, { ...sust, alvosAux: 2 }];
  const doAlvo = (id) => estadoAlvoDoFeitico(S, id);
  const v0 = ficha(vaga);
  t(`${sistema}: vaga com Alcance Próprio não tem Alvo`, estado(v0, doAlvo("a")), undefined);
  t(`${sistema}: vaga com um alvo é escolha única`, estado(v0, doAlvo("b"))?.tipo, "opcao");
  t(`${sistema}: vaga com dois alvos`, [estado(v0, doAlvo("c"))?.tipo, estado(v0, doAlvo("c"))?.maxSelecionados], ["multi", 2]);
  const visiveis = (na) => ["b", "c"].filter((id) => estadoVisivel(estado(v0, doAlvo(id)), { [S]: na, [doAlvo("b")]: "i1", [doAlvo("c")]: ["i1", "i2"] }));
  t(`${sistema}: só aparece o Alvo do Feitiço da vaga`, [visiveis("a"), visiveis("b"), visiveis("c"), visiveis(null)], [[], ["b"], ["c"], []]);
  const marcado = { [doAlvo("b")]: "i1", [doAlvo("c")]: ["i1", "i2"] };
  const naVaga = (id) => { const d = ficha(vaga, { [S]: id, ...marcado }); return [d.defesa > v0.defesa, def(d) > def(v0), def(d, 1) > def(v0, 1)]; };
  t(`${sistema}: cada Feitiço usa o Alvo dele`, ["a", "b", "c"].map(naVaga), [[true, false, false], [false, true, false], [false, true, true]]);

  t(`${sistema}: Alcance Próprio não oferece Alvo`, estado(ficha([{ alcancePropria: true }]), ALVO), undefined);
  t(`${sistema}: Margem de Crítico não cai em invocação`, estado(ficha([{ efeitoAux: "margemCritico", nivel: 4 }]), ALVO), undefined);
  t(`${sistema}: sem invocação não há Alvo`, estado(ficha([{}], {}, (c) => { c.invocacoes = []; }), ALVO), undefined);

  // Cada canal muda algum número da invocação escolhida, e só dela.
  for (const efeitoAux of ["rd", "tr", "rolagem", "movimento", "ataque", "cd", "danoFixo", "niveisDano", "danoDurante", "atributo"]) {
    for (const duracaoAux of ["imediata", "duradoura", "sustentada"]) {
      const f = { efeitoAux, duracaoAux, nivel: 4, rodadasDur: 2, alvoAuxAtributo: "forca", alvoAuxTR: "fortitude" };
      const l = duracaoAux === "sustentada" ? S : LIGA;
      const antes = ficha([f]);
      const alvo = estadoAlvoDoFeitico(l, l === S ? "a" : null);
      if (!estado(antes, alvo)) continue;
      const x = ficha([f], { [l]: l === S ? "a" : true, [alvo]: "i1" });
      const texto = (d, n) => JSON.stringify(d.invocacoes.lista[n]);
      t(`${sistema}: ${efeitoAux} ${duracaoAux} chega na escolhida`, texto(x, 0) !== texto(antes, 0), true);
      t(`${sistema}: ${efeitoAux} ${duracaoAux} não vaza`, texto(x, 1) === texto(antes, 1), true);
      t(`${sistema}: ${efeitoAux} ${duracaoAux} sem aviso novo`, x.invocacoes.lista[0].warnings, antes.invocacoes.lista[0].warnings);
    }
  }

  // Livro, p.219: o aumento por Feitiço passa do limite natural, e nunca de 30.
  const atr = (grau, valor) => {
    const d = ficha([{ efeitoAux: "atributo", duracaoAux: "duradoura", nivel: 4, alvoAuxAtributo: "forca" }], { [LIGA]: true, [ALVO]: "i1" }, (c) => {
      c.invocacoes[0].grau = grau;
      c.invocacoes[0].atributos = { ...c.invocacoes[0].atributos, forca: valor };
    });
    const i = d.invocacoes.lista[0];
    return [i.atributos.valores.forca, i.atributos.partes?.forca.reduce((s, x) => s + x.valor, 0), i.warnings.filter((w) => /acima do máximo/.test(w))];
  };
  const ganho = Number(ficha([{ efeitoAux: "atributo", duracaoAux: "duradoura", nivel: 4, alvoAuxAtributo: "forca" }], { [LIGA]: true, [ALVO]: "i1" }).auxiliaresAtivos.efeitosInvocacao[0].expr);
  t(`${sistema}: o Feitiço passa do máximo do grau`, atr("quarto", 16), [16 + ganho, 16 + ganho, []]);
  t(`${sistema}: e para em 30`, atr("segundo", 24), [30, 30, [`Força: ${24 + ganho - 30} de bônus acima do máximo 30.`]]);
  t(`${sistema}: no Especial o máximo já é 30`, atr("especial", 28)[0], 30);

  const q = (combate) => ficha([{}], combate, (c) => {
    c.quimeras = [{ ...createBlankQuimera(), id: "q", nome: "Q", principalId: "i1", fundidasIds: ["i2"] }];
  });
  const defQ = (d) => d.quimeras.lista[0]?.defesa ?? d.quimeras.lista[0]?.invocacao?.defesa;
  t(`${sistema}: Quimera`, defQ(q({ [LIGA]: true, [ALVO]: "quimera:q" })) - defQ(q({})), 6);
}

if (bad.length) { console.error(`FALHOU ${bad.length}:\n${bad.join("\n")}`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
