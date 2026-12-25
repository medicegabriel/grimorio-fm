/* O espaço das Salas no menu Conta (2026-12-24): o texto que sai da resposta de `meu_armazenamento()`. O banco é provado
   no PGlite por supabase/prova-apoiadores-pglite.mjs (fora do lançador, precisa do PGlite). */

import { readFileSync } from "node:fs";

const { resumoDoArmazenamento: resumo } = await import(new URL("../src/nuvem/armazenamento.js", import.meta.url).href);
const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};
const MB = 1024 * 1024;
const r = (usadoBytes, contaBytes, extra = {}) => resumo({ faixa: null, validoAte: null, usadoBytes, contaBytes, ...extra });

t("sem resposta", [resumo(null), resumo(undefined), resumo({}), r(0, 0)], [null, null, null, null]);
t("gratuito sem imagem não aparece", r(0, 200 * MB), null);
t("gratuito com imagem", r(50 * MB, 200 * MB),
  { faixa: null, validade: null, uso: "50 MB de 200 MB", porcento: 25, aviso: null });
t("apoiador aparece mesmo sem imagem", r(0, 1024 * MB, { faixa: 10, validoAte: "2027-02-07" }),
  { faixa: "Apoio de R$ 10", validade: "Até 07/02/2027", uso: "0 MB de 1 GB", porcento: 0, aviso: null });
t("meio giga e uma casa", [r(1536 * MB, 2048 * MB).uso, r(1, 500 * MB).uso], ["1,5 GB de 2 GB", "Menos de 1 MB de 500 MB"]);
t("o uso arredonda para baixo", r(200 * MB - 1, 200 * MB).uso, "199 MB de 200 MB");
t("os avisos", [r(179 * MB, 200 * MB).aviso, r(180 * MB, 200 * MB).aviso, r(200 * MB, 200 * MB).aviso],
  [null, "Espaço Quase Cheio", "Espaço Cheio"]);
t("acima do limite a barra para em 100", [r(900 * MB, 200 * MB).porcento, r(900 * MB, 200 * MB).aviso], [100, "Espaço Cheio"]);
t("o aviso não usa travessão nem ponto e vírgula", /[\u2014;]/.test(Object.values(r(200 * MB, 200 * MB, { faixa: 5, validoAte: "2027-01-01" })).join("")), false);
t("o banco devolve os campos que a tela lê", ["'faixa'", "'validoAte'", "'usadoBytes'", "'contaBytes'"]
  .every((c) => ler("../supabase/salas.sql").includes(c)), true);
t("a migração tem a mesma função", ler("../supabase/migrations/20261224120000_apoio_armazenamento.sql").includes("public.meu_armazenamento()"), true);

if (bad.length) {
  console.error(bad.join("\n"));
  console.error(`${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
