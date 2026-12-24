/* ORDENAR OS FEITIÇOS, 2026-12-23.

   A ordem é a da lista gravada na ficha (`feiticos`). As setas da lista lateral
   movem o item, a Ficha segue a mesma ordem e nenhum número muda com isso. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const R = new URL("../src/systems/afty/", import.meta.url).href;
const { deriveAfty } = await import(R + "afty-derive.js");
const { createBlankAfty } = await import(R + "afty-schema.js");
const { createBlankFeitico } = await import(R + "afty-feiticos.js");
const { organizarLista, alvoDoMovimento } = await import(R + "afty-lista-lateral.js");
const { moverNaCarteira } = await import(R + "afty-carteira.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const itens = [
  { id: "a", nome: "a", tipo: "dano" },
  { id: "x", nome: "x", tipo: "auxiliar" },
  { id: "b", nome: "b", tipo: "dano" },
  { id: "d", nome: "d", tipo: "especial", dominio: true },
];
const TIPOS = [{ value: "dano", label: "Dano" }, { value: "auxiliar", label: "Auxiliar" }, { value: "especial", label: "Especial" }];
const agrupada = organizarLista(itens, { agrupar: true, tipos: TIPOS }).grupos;
const solta = organizarLista(itens, { tipos: TIPOS }).grupos;
const movivel = (i) => !i.dominio;
t("agrupada anda só dentro do Tipo", alvoDoMovimento(agrupada, "b", -1, movivel), "a");
t("sozinho no Tipo não anda", alvoDoMovimento(agrupada, "x", 1, movivel), null);
t("sem agrupar passa por outro Tipo", alvoDoMovimento(solta, "b", -1, movivel), "x");
t("ponta de cima", alvoDoMovimento(solta, "a", -1, movivel), null);
t("não troca com a Expansão", alvoDoMovimento(solta, "b", 1, movivel), null);
t("id desconhecido", alvoDoMovimento(solta, "zzz", 1, movivel), null);

const feitico = (id, extra) => ({ ...createBlankFeitico(), id, nome: id, nivel: 1, ...extra });
for (const sistema of ["afty", "player"]) {
  const c = createBlankAfty();
  c.rulesVersion = sistema;
  c.core.nd = 5; c.core.nivel = 5;
  c.especializacoes = [{ id: "conjurador", nivel: 5 }];
  c.feiticos = [
    feitico("f1"), feitico("f2", { tipo: "auxiliar" }), feitico("f3", { tipo: "passivo" }),
    feitico("f4"), feitico("f1v", { variacaoDe: "f1" }),
    ...Array.from({ length: 12 }, (_, i) => feitico(`e${i}`)),
  ];
  const movida = { ...c, feiticos: moverNaCarteira(c.feiticos, "f4", "f1") };
  const antes = deriveAfty(c), depois = deriveAfty(movida);
  t(`[${sistema}] a lista da Ficha segue a ordem nova`, depois.feiticos.lista.slice(0, 4).map((f) => f.id), ["f4", "f1", "f2", "f3"]);
  const porId = (d) => d.feiticos.lista.map((f) => [f.id, f.custoPE, f.valor, !!f.bloqueado, f.avisos]).sort((a, b) => a[0].localeCompare(b[0]));
  t(`[${sistema}] reordenar não muda custo, bloqueio nem aviso`, porId(depois), porId(antes));
  t(`[${sistema}] nem o orçamento e o PE`, [depois.orcamentoHabilidades, depois.pe.total ?? depois.pe], [antes.orcamentoHabilidades, antes.pe.total ?? antes.pe]);
}

if (bad.length) {
  console.log(`FALHAS (${bad.length}):`);
  for (const b of bad) console.log("  " + b);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
