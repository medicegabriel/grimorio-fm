/* Formatos e utilidades do painel de balanceamento, fora dos arquivos de componente (o atualizador do Vite pede que um
   .jsx exporte só componentes). */
export const fmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
export const fmtInteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
export const fmtPct = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });
export const pct = (v) => (v == null ? "·" : fmtPct.format(v));
export const num = (v) => (v == null ? "·" : fmt.format(v));

// Marcas redondas do eixo: 0, 5, 10 ou 0, 250, 500. Passo de 1, 2, 2,5 ou 5 vezes uma potência de 10.
export function marcasDoEixo(min, max, alvo = 4) {
  if (!(max > min)) return [min];
  const bruto = (max - min) / alvo;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= bruto) ?? bruto;
  const marcas = [];
  // A última marca cobre o máximo, para a coluna mais alta nunca passar da grade.
  for (let v = Math.floor(min / passo) * passo; v < max + passo - passo * 1e-9; v += passo) marcas.push(Number(v.toFixed(10)));
  return marcas;
}

export function baixarArquivo(nome, conteudo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nome });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
