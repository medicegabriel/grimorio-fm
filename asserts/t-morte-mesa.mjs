/* TESTE DE MORTE E MEDICINA PELOS BOTÕES, 2026-12-23. Livro 2.5.2, p.313:
   três sucessos estabilizam, três falhas matam, CD de Medicina 15 + 1 a cada 5 PV negativos,
   como ação comum. Primeiros socorros não pedem treino (p.286). */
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
const S = await import(R + "ficha/ficha-sessao.js");
const M = await import(R + "ficha/ficha-morte-mesa.js");
const V = await import(R + "ficha/ficha-vital.js");
const { recursos } = await import(R + "ficha/efeitos/pecas-logica.js");
const { nivelDoMedidor } = await import(R + "ficha/ficha-estado-tema.js");
const { motorAfty } = await import(R + "encontros/motores/afty.js");
const { comModoMesa } = await import(R + "ficha/ficha-modo-mesa.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};
let seq = 0;
const p = (extra = {}) => ({ opId: `morte-mesa-${++seq}`, registraAcao: true, ...extra });
// O rng que faz o d20 cair no número pedido.
const d20 = (n) => () => (n - 0.5) / 20;

for (const sistema of ["afty", "player"]) {
  const tag = `[${sistema}]`;
  const c = createBlankAfty();
  c.rulesVersion = sistema;
  c.core.nd = 5; c.core.nivel = 5;
  c.especializacoes = [{ id: "suporte", nivel: 5 }];
  const d = deriveAfty(c);
  const base = S.iniciaCombate(S.normalizaSessao(null, d), d);
  const caido = S.aplicaDano({ ...base, hpAtual: 10 }, 22, d);
  t(`${tag} de pé não há CD`, M.cdParaEstabilizar(base), null);
  t(`${tag} 12 negativos: CD 17`, [caido.vital.saldo, M.cdParaEstabilizar(caido)], [12, 17]);
  /* A Vida negativa na barra: só a exibição muda, a conta segue em `hpAtual` e `saldo`. */
  const barra = (s) => recursos({ ficha: c, derived: d, sessao: s })[0].atual;
  t(`${tag} a barra mostra -12 e a sessão segue em 0`, [barra(caido), V.pvExibido(caido), caido.hpAtual], [-12, -12, 0]);
  t(`${tag} de pé a barra mostra a Vida`, [barra(base), V.pctNegativo(base.hpAtual, d.hp)], [base.hpAtual, 0]);
  t(`${tag} em 0 sem saldo não há negativo`, V.pvExibido({ hpAtual: 0, vital: V.vitalEmBranco() }), 0);
  t(`${tag} a barra cheia de negativo é o PV máximo`, [V.pctNegativo(-d.hp / 2, d.hp), V.pctNegativo(-d.hp, d.hp), V.pctNegativo(-d.hp * 3, d.hp)], [50, 100, 100]);
  t(`${tag} dano 5 leva a -17, cura 5 volta a -12`, [barra(S.aplicaDano(caido, 5, d)), barra(S.aplicaCura(S.aplicaDano(caido, 5, d), 5, d.hp))], [-17, -12]);
  t(`${tag} cura 12 chega a 0 e cura 15 a 3`, [barra(S.aplicaCura(caido, 12, d.hp)), barra(S.aplicaCura(caido, 15, d.hp))], [0, 3]);
  t(`${tag} o nível da barra segue critico`, nivelDoMedidor(barra(caido), d.hp), "critico");
  const resumo = motorAfty.resumo(caido, d);
  t(`${tag} a linha de iniciativa leva o negativo`, [resumo.pv, resumo.caido, resumo.morto], [-12, true, false]);
  t(`${tag} o teste só abre no começo do turno`, [M.podeRolarMorte(caido), M.rolaMorteDaFicha(caido, d, {}, p()).aplicado], [false, false]);
  t(`${tag} Usando em Mesa rola sem passar turno`, M.rolaMorteDaFicha(comModoMesa(caido), d, { rng: d20(12) }, p()).sessao?.vital.sucessos, 1);

  const turno = S.iniciaTurnoFicha(caido, d);
  const rola = (s, n, der = d) => M.rolaMorteDaFicha(s, der, { rng: d20(n) }, p());
  for (const [n, falhas, sucessos] of [[1, 2, 0], [2, 1, 0], [9, 1, 0], [10, 0, 1], [19, 0, 1], [20, 0, 2]]) {
    const r = rola(turno, n);
    t(`${tag} d20 ${n}`, [r.sessao.vital.falhas, r.sessao.vital.sucessos, r.rolagem.sucesso, r.sessao.log[0].rotulo], [falhas, sucessos, n >= 10, "Teste de Morte"]);
  }
  t(`${tag} uma linha no histórico por teste`, rola(turno, 12).sessao.log.length, turno.log.length + 1);
  t(`${tag} um teste por turno`, rola(rola(turno, 12).sessao, 12).aplicado, false);
  const dois = S.iniciaTurnoFicha(rola(turno, 20).sessao, d);
  const de = rola(dois, 15);
  t(`${tag} três sucessos levantam com 1 PV`, [de.estabilizou, de.sessao.hpAtual, de.sessao.vital.estado], [true, 1, "vivo"]);
  const quase = S.iniciaTurnoFicha(rola(turno, 1).sessao, d);
  t(`${tag} três falhas matam`, [rola(quase, 5).morreu, rola(quase, 5).sessao.vital.estado], [true, "morto"]);
  const exausto = deriveAfty(c, { exaustao: 2 });
  if (M.bonusDoTesteDeMorte(exausto)) {
    t(`${tag} a Exaustão entra no resultado`, rola(turno, 11, exausto).sessao.vital.falhas, 1);
  }

  // Medicina de quem socorre.
  const linha = M.medicinaDaFicha(d);
  const socorre = (n, s = base) => M.socorreAliado(s, d, caido, d, { nome: "Fulano", rng: d20(n) }, p());
  const passa = socorre(20);
  t(`${tag} 20 + bônus passa da CD 17 e levanta`, [passa.aplicado, passa.estabilizou, passa.sessaoAlvo.hpAtual, passa.sessaoAlvo.vital.estado], [true, 20 + linha.bonus >= 17, 1, "vivo"]);
  const falha = socorre(1);
  t(`${tag} falha não muda o corpo`, [falha.aplicado, falha.estabilizou, falha.sessaoAlvo.hpAtual, falha.sessaoAlvo.vital.saldo], [true, false, 0, 12]);
  t(`${tag} a CD vai para o histórico de quem socorre`, [falha.sessao.log[0].cd, falha.sessao.log[0].detalhe], [17, "Estabilizar Fulano"]);
  t(`${tag} gasta a ação comum`, JSON.stringify(falha.sessao.uso.acoes) !== JSON.stringify(base.uso?.acoes ?? null), true);
  t(`${tag} quem está caído não socorre`, socorre(20, turno).aplicado, false);
  t(`${tag} aliado de pé é recusa`, M.socorreAliado(base, d, base, d, {}, p()).aplicado, false);
}
/* Na ficha de colega (só leitura) o cartão mostra a CD sem botão que não grava. */
{
  const { readFileSync } = await import("node:fs");
  const ler = (c) => readFileSync(new URL(`../src/${c}`, import.meta.url), "utf8");
  t("a ficha do colega não oferece Rolar nem Estabilizar", [/<AftyFichaG2 [^>]*onSessao=\{naoGrava\}[^>]*\ssemEfeito\s/.test(ler("nuvem/sala-ui/TelaDoJogador.jsx")),
    ler("systems/afty/ficha/AftyFichaG2.jsx").includes("soLeitura={soLeitura || semEfeito}")], [true, true]);
}
if (bad.length) { console.log(`FALHAS (${bad.length}):`); for (const b of bad) console.log("  " + b); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
