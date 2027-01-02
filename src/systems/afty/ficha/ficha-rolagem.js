/**
 * ============================================================
 * ROLAGEM — o motor de dados da Ficha Final
 * ============================================================
 * Puro e sem React, com o sorteio ENTRANDO POR PARÂMETRO: é o que deixa os
 * asserts rodarem com dado viciado, e um motor de dados que não dá para testar
 * é um motor em que ninguém confia.
 *
 * ⚠ Não há nada para parsear. O `deriveAfty` já entrega tudo estruturado, e é
 * de propósito: a linha de dano vem com `{ dados, dado, fixo, margemCritico }`,
 * a de cura com `{ dados, dado, fixo, blocos }` e todo teste com `{ bonus }`.
 * Ler "3d8+12" de volta de uma string seria desfazer trabalho já feito.
 *
 * As duas regras que o autor fechou em 2026-08-05:
 *
 *   • **CRÍTICO DOBRA OS DADOS ROLADOS.** `3d8+12` vira `6d8+12`. O valor fixo
 *     entra UMA vez, porque ele não é dado.
 *   • **VANTAGEM E DESVANTAGEM SÃO 2d20**, ficando o maior ou o menor. Os dois
 *     saem no registro, e o descartado aparece riscado.
 * ============================================================
 */

import { formulaModoDano, grupoMultiplicavel, grupoNoRaioNegro, dadosNoModo, multiplicadorCriticoDoGrupo, multiplicadorFinalDosGrupos } from "../afty-dano";

let sequencia = 0;
const novoId = () => `rol_${Date.now().toString(36)}_${(sequencia += 1)}`;

export const MODOS = [
  { id: "desvantagem", label: "Desvantagem" },
  { id: "normal", label: "Normal" },
  { id: "vantagem", label: "Vantagem" },
];

/** Um dado de N faces. `rng` devolve [0, 1), igual ao `Math.random`. */
const umDado = (faces, rng) => 1 + Math.floor(rng() * Math.max(1, faces));

/** N dados de F faces, na ordem em que caíram. */
export function rolarDados(quantidade, faces, rng = Math.random) {
  const n = Math.max(0, Math.trunc(quantidade) || 0);
  return Array.from({ length: n }, () => umDado(faces, rng));
}

// Uma troca de dado recompõe o mesmo resultado, sem sortear bônus ou extras.
function resultadoD20({ d20, modo, bonus, somaExtras, minimoNatural, margem, cd, tipoTeste, criticoPorDefesa, limiarEmperrar }) {
  const dupla = d20.length > 1 && (modo === "vantagem" || modo === "desvantagem");
  const escolhido = !dupla ? d20[0] : modo === "vantagem" ? Math.max(...d20) : Math.min(...d20);
  const natural = Math.max(escolhido, Math.trunc(Number(minimoNatural) || 0));
  const cdFinal = cd == null ? null : Math.trunc(Number(cd));
  const ataque = tipoTeste === "ataque";
  const regraEcl = ataque && criticoPorDefesa && Number.isFinite(cdFinal);
  const atingiuMargem = (regraEcl ? escolhido : natural) >= Math.max(2, Math.trunc(margem) || 20);
  const bonusMargem = regraEcl && atingiuMargem ? 10 : 0;
  const total = natural + bonus + somaExtras + bonusMargem;
  const sucesso = ataque && natural === 20 ? true : ataque && natural === 1 ? false
    : Number.isFinite(cdFinal) ? total >= cdFinal : null;
  return {
    descartado: dupla ? (d20[0] === escolhido ? 1 : 0) : null,
    natural, ...(natural !== escolhido ? { naturalOriginal: escolhido } : {}), total,
    cd: Number.isFinite(cdFinal) ? cdFinal : null, sucesso,
    ...(regraEcl ? { bonusMargem } : {}),
    critico: regraEcl ? sucesso === true && total >= cdFinal + 10 : atingiuMargem && (!ataque || sucesso !== false),
    pifia: natural === 1,
    ...(limiarEmperrar ? { emperrou: escolhido <= limiarEmperrar } : {}),
  };
}

/** Reavalia os d20 de um teste existente, conservando seu recibo e os extras. */
export function recalculaTesteD20(rolagem, d20) {
  const base = { ...rolagem };
  delete base.naturalOriginal;
  return { ...base, d20, ...resultadoD20({ ...base, d20, somaExtras: base.somaExtras ?? 0, margem: base.margemCritico }) };
}

/**
 * Teste de d20: perícia, Teste de Resistência, Jogada de Ataque, manobra.
 *
 * `margem` é a margem de crítico DAQUELA linha (o motor já a calcula, com o piso
 * de 2 aplicado). Sem ela, crítico é só no 20 natural.
 */
export function rolarTeste(
  { rotulo, detalhe, bonus = 0, dados = [], modo = "normal", margem = 20, cd = null, minimoNatural = 0, tipoTeste = "teste", linhaArma = null, periciaId = null, resistenciaId = null, contextoConteudo = null, contextoTurno = null, fontes = null, criticoPorDefesa = false, limiarEmperrar = 0 },
  rng = Math.random,
) {
  const bonusInt = Math.trunc(Number(bonus) || 0);
  /* DADOS SOMADOS AO RESULTADO, quando a regra escreve um dado em vez de um
     número ("adicionar 2d3 ao resultado", Resiliência pela Adrenalina). Eles não
     são o d20: entram por cima dele, como o bônus, e por isso não mexem em
     crítico nem em pifia, que são do d20 e só dele. */
  const extras = (Array.isArray(dados) ? dados : [])
    .filter((d) => d && d.qtd > 0 && d.faces > 0)
    .map((d) => ({ qtd: Math.trunc(d.qtd), faces: Math.trunc(d.faces), valores: rolarDados(Math.trunc(d.qtd), Math.trunc(d.faces), rng) }));
  const somaExtras = extras.reduce((s, d) => s + d.valores.reduce((a, b) => a + b, 0), 0);
  const textoExtras = extras.map((d) => `${d.qtd}d${d.faces}`).join(" + ");
  const dupla = modo === "vantagem" || modo === "desvantagem";
  const d20 = rolarDados(dupla ? 2 : 1, 20, rng);
  const resultado = resultadoD20({ d20, modo, bonus: bonusInt, somaExtras, minimoNatural, margem, cd, tipoTeste, criticoPorDefesa, limiarEmperrar });
  return {
    id: novoId(),
    ts: Date.now(),
    tipo: "teste",
    tipoTeste,
    ...(criticoPorDefesa ? { criticoPorDefesa } : {}),
    ...(limiarEmperrar ? { limiarEmperrar } : {}),
    margemCritico: Math.max(2, Math.trunc(margem) || 20),
    minimoNatural: Math.max(0, Math.trunc(minimoNatural) || 0),
    ...(periciaId ? { periciaId } : {}),
    ...(resistenciaId ? { resistenciaId } : {}),
    ...(contextoConteudo ? { contextoConteudo } : {}),
    ...(contextoTurno ? { contextoTurno } : {}),
    ...(fontes ? { fontes } : {}),
    ...(linhaArma ? { armaId: linhaArma.id, chaveArma: linhaArma.chaveArma ?? null } : {}),
    rotulo,
    detalhe: detalhe ?? null,
    formula: `d20${bonusInt >= 0 ? "+" : "−"}${Math.abs(bonusInt)}${textoExtras ? ` + ${textoExtras}` : ""}`,
    d20,
    ...resultado,
    bonus: bonusInt,
    // O que os dados extras somaram, e o detalhe de cada um, para o log poder
    // mostrar a rolagem em vez de um número que apareceu do nada.
    extras,
    somaExtras,
    modo,
  };
}

/**
 * Rolagem de dados sem d20: dano, cura, regeneração.
 *
 * `blocos` multiplica só os DADOS, e serve à cura que escala por ponto gasto
 * (a escada de 10/15/20 vale por ponto, autor 2026-08-03, e o modificador entra
 * uma vez porque o texto diz "ao TOTAL de cura"). O crítico faz o mesmo com o
 * dobro, então os dois se compõem sem regra nova.
 */
export function rolarDano(
  {
    rotulo, detalhe, dados, faces, grupos, fixo = 0, blocos = 1,
    critico = false, modoDano = null, explosiva = false, tom = "dano", rerrola = null, maximizado = false, linhaArma = null, fontes = null,
    detalharDados = false,
    /* A EXPLOSÃO DOS DADOS (Explosão Encadeada do Eclesiastes, 2026-11-29): `{ fixoPorDado }`. Cada dado de dano no máximo
       rola mais um do mesmo tamanho, que não explode de novo, e cada dado gerado soma o fixo (Explosão Máxima). Sem o
       campo, nada muda. A marca `explosiva` continua só escrevendo o "!" na fórmula. */
    explosao = null,
    /* O que o Encontro e a mesa leem da rolagem de um Feitiço do Eclesiastes (`feiticos/resumo.js`). */
    feiticoEcl = null, golpePessoal = null, ataqueEcl = null,
  },
  rng = Math.random,
) {
  /* Cada dado até `rerrola.ate` rola de novo uma vez. Por padrão fica o novo,
     como no Estilo Massivo. `melhor: true` conserva o maior das duas tentativas,
     como em Cura Aperfeiçoada. `continua` na cura repete até superar o limite.
     O registro guarda cada tentativa e seu descartado. */
  const ateRerrola = Math.max(0, Math.trunc(Number(rerrola?.ate) || 0));
  const continua = tom === "cura" && rerrola?.continua === true;
  const rerrolados = [];
  const fixoInt = Math.trunc(Number(fixo) || 0);
  const multBlocos = Math.max(1, Math.trunc(blocos) || 1);
  const modo = modoDano ?? (critico ? "critico" : "normal");

  /* ⚠ `grupos` existe porque a escada de dano do Afty tem degraus de DOIS dados
     diferentes: `"2d12 + 1d6"`. Sem ele, quem quisesse rolar isso teria de
     chamar duas vezes e somar de cabeça, e o log mostraria duas rolagens onde a
     regra vê uma. O caminho de UM grupo (`dados`/`faces`) continua igual, porque
     é o de quase toda linha da Ficha. */
  const bruta = Array.isArray(grupos) && grupos.length
    ? grupos
    : [{ dados, faces, fixo: fixoInt, momento: "durante", multiplica: true }];
  const lista = bruta
    .filter((g) => ["critico", "raio_negro"].includes(modo) || !g.apenasCritico)
    .map((g, indice) => ({
      ...g,
      dados: dadosNoModo(g, modo) * multBlocos,
      ...(g.dadosCritico != null ? { dadosCritico: dadosNoModo(g, modo) * multBlocos } : {}),
      faces: Math.max(2, Math.trunc(Number(
        ["critico", "raio_negro"].includes(modo) && g.facesCritico ? g.facesCritico : g.faces,
      ) || 6)),
      fixo: Math.trunc(Number(g.fixo) || 0) + (Array.isArray(grupos) && indice === 0 ? fixoInt : 0),
    }));

  // Reprova uma configuração sem resultado possível antes de sortear dados.
  if (continua && lista.some((g) => g.dados > 0 && ateRerrola >= g.faces)) {
    throw new RangeError("O limite da rerrolagem contínua de cura precisa ser menor que as faces do dado.");
  }
  const rolados = [];
  const gruposRolados = [];
  const explodidos = [];
  const fixoPorExplosao = Math.max(0, Math.trunc(Number(explosao?.fixoPorDado) || 0));
  let total = 0;
  let subtotalRaioNegro = 0;
  let danoPorMaximos = 0;
  for (const g of lista) {
    const criticoAtivo = ["critico", "raio_negro"].includes(modo);
    const multDados = criticoAtivo && grupoMultiplicavel(g) ? multiplicadorCriticoDoGrupo(g) : 1;
    const dadosGrupo = (maximizado ? Array.from({ length: Math.max(0, Math.trunc(g.dados * multDados) || 0) }, () => g.faces)
      : rolarDados(g.dados * multDados, g.faces, rng)).map((n, i) => {
      if (n > ateRerrola) return n;
      const melhor = rerrola?.melhor === true;
      let atual = n;
      do {
        const novo = umDado(g.faces, rng);
        rerrolados.push({ indice: rolados.length + i, de: atual, para: novo,
          ...(melhor ? { descartado: Math.min(atual, novo) } : {}),
        });
        atual = melhor ? Math.max(atual, novo) : novo;
      } while (continua && atual <= ateRerrola);
      return atual;
    });
    rolados.push(...dadosGrupo);
    // Um dado a mais por resultado máximo. Os gerados não voltam para a contagem, e por isso não há cascata.
    const extras = explosao && tom === "dano"
      ? rolarDados(dadosGrupo.filter((n) => n === g.faces).length, g.faces, rng) : [];
    rolados.push(...extras);
    explodidos.push(...extras);
    const fixoGerado = extras.length * fixoPorExplosao;
    const maximos = g.fixoPorMaximo ? dadosGrupo.filter((n) => n === g.faces).length : 0;
    const fixoPorMaximos = maximos * (g.fixoPorMaximo ?? 0);
    danoPorMaximos += fixoPorMaximos;
    const somaDados = dadosGrupo.reduce((s, n) => s + n, 0) + extras.reduce((s, n) => s + n, 0);
    const multiplicaNoRaio = modo === "raio_negro" && grupoNoRaioNegro(g);
    gruposRolados.push({ nome: g.nome, tipoDano: g.tipoDano ?? linhaArma?.tipoDano ?? null,
      momento: g.momento, total: somaDados + g.fixo + fixoGerado + fixoPorMaximos,
      ...(maximos ? { maximos, fixoPorMaximos } : {}),
      ...(modo === "raio_negro" ? { subtotalRaioNegro: multiplicaNoRaio ? somaDados : 0 } : {}),
      ...(detalharDados ? { quantidade: dadosGrupo.length, faces: g.faces } : {}) });
    /* ⚠ SÓ OS DADOS CRITÁVEIS vão para o 1,5x do Raio Negro (autor, 2026-09-15).
       O fixo de todo grupo soma uma vez, por fora, e era ele que também subia
       junto até aqui. */
    if (multiplicaNoRaio) subtotalRaioNegro += somaDados;
    else total += somaDados;
    total += g.fixo + fixoGerado + fixoPorMaximos;
  }
  if (modo === "raio_negro") {
    // "dano adicional igual a metade do total": o total mais a metade, com piso
    // na metade. `piso(x / 2) × 3` perdia 1 ponto em todo subtotal ímpar.
    total += subtotalRaioNegro + Math.floor(subtotalRaioNegro / 2);
  }
  total = Math.floor(total * multiplicadorFinalDosGrupos(lista));
  const soma = rolados.reduce((s, n) => s + n, 0);
  const ajuste = total - soma;
  const formulaBase = [formulaModoDano(lista, modo), danoPorMaximos].filter(Boolean).join(" + ");
  return {
    id: novoId(),
    ts: Date.now(),
    tipo: "dano",
    tom,
    ...(fontes ? { fontes } : {}),
    ...(linhaArma ? { armaId: linhaArma.id, chaveArma: linhaArma.chaveArma ?? null,
      tipoDano: linhaArma.tipoDano, categoriaArma: linhaArma.categoria,
      pedidoDano: { rotulo, detalhe, dados, faces, grupos, fixo, blocos, critico, modoDano, explosiva, tom, rerrola, maximizado,
        linhaArma: { id: linhaArma.id, chaveArma: linhaArma.chaveArma, tipoDano: linhaArma.tipoDano, categoria: linhaArma.categoria } } } : {}),
    rotulo,
    detalhe: detalhe ?? null,
    formula: explosiva ? formulaBase.replace(/d(\d+)/g, "d$1!") : formulaBase,
    // Os dados que ficaram, já com os rolados de novo no lugar dos velhos.
    dados: rolados,
    // Os dados gerados pela explosão (já dentro de `dados`) e o Dano Fixo que eles trouxeram.
    ...(explodidos.length ? { explosao: { dados: explodidos, fixo: explodidos.length * fixoPorExplosao } } : {}),
    ...(feiticoEcl ? { feiticoEcl } : {}),
    ...(golpePessoal ? { golpePessoal } : {}),
    ...(ataqueEcl ? { ataqueEcl } : {}),
    ...(danoPorMaximos ? { danoPorMaximos } : {}),
    // Recibo dos tipos para o consumidor CL1, com os dados elegíveis ao adicional do Raio Negro.
    gruposRolados,
    rerrolados,
    rerrolaFonte: rerrolados.length ? (rerrola?.fonte ?? null) : null,
    // O `faces` do registro é o do PRIMEIRO grupo. Ele só serve ao painel para
    // rotular a rolagem, e a fórmula acima é quem conta a história inteira.
    faces: lista[0]?.faces ?? faces,
    fixo: ajuste,
    total,
    critico: ["critico", "raio_negro"].includes(modo),
    raioNegro: modo === "raio_negro",
  };
}

/** `d8` vira 8. As linhas de dano e cura guardam o dado como texto. */
export function facesDe(dado) {
  const n = Math.trunc(Number(String(dado ?? "").replace(/^d/i, "")));
  return Number.isFinite(n) && n > 1 ? n : 6;
}

/** O texto curto de uma rolagem, para o painel: `17 + 21`. */
export function textoDaRolagem(r) {
  if (r.tipo === "info") return r.detalhe ?? "";
  if (r.tipo === "teste") {
    return `${r.natural} ${r.bonus >= 0 ? "+" : "−"} ${Math.abs(r.bonus)}`;
  }
  const soma = r.dados.reduce((s, n) => s + n, 0);
  return r.fixo ? `${soma} ${r.fixo > 0 ? "+" : "−"} ${Math.abs(r.fixo)}` : String(soma);
}
