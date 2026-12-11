/**
 * A LINHA DO FEITIÇO DE ECLESIASTES NA FICHA (2026-11-23)
 *
 * Sai no MESMO formato do `linhaDoFeitico` (`afty-feiticos.js`), então a Ficha
 * G2, a clássica, o Encontro e a Sala mostram, rolam e cobram o PE sem saber que
 * o modelo mudou. Tudo vem do `calc` do extrato: nada é recalculado aqui.
 *
 * ⚠ `vezes` NÃO multiplica os dados (mesma regra do `rolagensDoFeitico`): cada
 * disparo tem acerto próprio, então a Ficha rola um por clique.
 */
import { ACOES_ECL, AUX_POR_ID_ECL, REQUISITOS_ECL } from "./tabelas";

const ROTULO_ACAO = { ...Object.fromEntries(ACOES_ECL.map((a) => [a.value, a.label])), ritualEstendido: "Ritual Estendido" };
const ROTULO_REQ = Object.fromEntries(REQUISITOS_ECL.map((r) => [r.value, r.label]));
const ROTULO_ALVO = { proprio: "Próprio", alvo: "Alvo", area: "Área" };
const sinal = (v, sentido) => `${sentido === "debuff" ? "−" : "+"}${String(v).replace(".", ",")}`;

export function textoDoEfeitoEcl(e) {
  const def = AUX_POR_ID_ECL[e.efeito];
  const escolha = e.escolhaLabel ?? e.escolha;
  return `${sinal(e.valor, e.sentido)}${def?.unidade ? ` ${def.unidade}` : ""} ${def?.label ?? e.efeito}${escolha ? ` (${escolha})` : ""}`;
}

function tipoDaLinha(calc) {
  if (calc.feitico.natureza === "passivo") return "passivo";
  if (calc.dano) return "dano";
  if (calc.cura) return "curativo";
  return "auxiliar";
}

const comFixo = (txt, fixo) => (fixo ? `${txt}${fixo > 0 ? "+" : ""}${fixo}` : txt);

/* O fixo de uma rolagem de dano: o Dano Fixo do impacto (só no impacto) mais o dano por
   dado vezes os dados daquela rolagem (também nos pulsos). As partes vão para o hover. */
function fixoDaRolagem(dano, dados, { impacto }) {
  const partes = [];
  let fixo = 0;
  if (impacto && dano?.fixo?.total) {
    fixo += dano.fixo.total;
    partes.push(...dano.fixo.partes);
  }
  if (dano?.porDado?.total && dados > 0) {
    for (const p of dano.porDado.partes) {
      partes.push(p.suplantado ? p : { label: `${p.label} (${p.valor} × ${dados})`, valor: p.valor * dados });
    }
    fixo += dano.porDado.total * dados;
  }
  return { fixo, partes };
}

/** A RD redutível que o impacto ignora (Domínio Elemental, Destruição Focada). */
const ignoraRDDe = (dano) => (dano?.ignoraRD?.total ? { total: dano.ignoraRD.total, partes: dano.ignoraRD.partes } : null);

function valorPrincipal(calc) {
  const { dano, cura } = calc;
  if (dano) {
    const porParte = dano.porParte != null && dano.porParte > 0;
    const dados = porParte ? dano.porParte : dano.dados;
    const { fixo } = fixoDaRolagem(dano, dados, { impacto: true });
    const d = porParte ? `${dano.partes}× ${comFixo(`${dano.porParte}d${dano.faces}`, fixo)}` : comFixo(`${dano.dados}d${dano.faces}`, fixo);
    return { valor: d, rotulo: "Dano" };
  }
  if (cura) return { valor: `${cura.dados}d${cura.faces}`, rotulo: cura.temporaria ? "PV Temporário" : "Cura" };
  const e = calc.efeitos[0];
  if (e) return { valor: textoDoEfeitoEcl(e), rotulo: "Efeito" };
  const c = calc.condicoes[0];
  if (c) return { valor: c.rotulo, rotulo: "Condição" };
  return { valor: null, rotulo: "Efeito" };
}

/* O que uma rolagem de dano leva além dos dados (P6): a explosão, que o rolador faz, e o `feiticoEcl`, que a rolagem
   guarda para a mesa contar a conjuração e para o Encontro puxar o Dano, o Tipo e a RD ignorada. `parte` é "impacto",
   "pulso" ou "liberacao". */
function automacoesDaRolagem(calc, dano, parte) {
  const ignoraRD = parte === "pulso" ? 0 : dano.ignoraRD?.total ?? 0;
  return {
    ...(dano.explosao ? { explosiva: true, explosao: { fixoPorDado: dano.explosao.fixoPorDado } } : {}),
    feiticoEcl: {
      feiticoId: calc.feitico.id,
      parte,
      partes: parte === "impacto" ? dano.situacao.partes : 1,
      tipoDano: dano.tipo,
      ignoraRD,
      ciclagem: parte !== "pulso" && dano.situacao.ciclagem,
      ofensiva: parte !== "pulso" && dano.situacao.ofensiva,
    },
  };
}

function rolagensDeCura(cura, dados, rotulo, extra = {}) {
  const partes = cura.partes ?? 1;
  const base = Math.floor(dados / partes);
  const resto = dados % partes;
  return [
    ...(resto ? [{ dados: base + 1, vezes: resto }] : []),
    ...(base ? [{ dados: base, vezes: partes - resto }] : []),
  ].map((p) => ({ ...p, rotulo, faces: cura.faces, tom: "cura", ...extra }));
}

/**
 * As rolagens da linha, que o rolador da Ficha lê (`AbaAcoes`/`AcoesG2`, `rolarFeitico`, e
 * `ficha/efeitos/feitico.js`): `{ rotulo, dados, faces, fixo, partes, vezes, tom,
 * continuacao, ignoraRD, explosiva, explosao, feiticoEcl }`. O `fixo` do impacto traz o Dano
 * Fixo de classe e o comprado (uma vez por criatura: cada parte de um Feitiço dividido é uma
 * criatura), e o pulso (`continuacao`) só o dano por dado. `ignoraRD` é a RD redutível que o
 * impacto ignora, com as partes, e o Encontro a lê no `feiticoEcl` da rolagem (P6).
 */
function rolagensEcl(calc) {
  const out = [];
  const { dano, cura, liberacao } = calc;
  if (dano) {
    const porParte = dano.porParte != null && dano.porParte > 0;
    const dados = porParte ? dano.porParte : dano.dados;
    const impacto = fixoDaRolagem(dano, dados, { impacto: true });
    const ignoraRD = ignoraRDDe(dano);
    out.push({
      rotulo: "Dano", dados, faces: dano.faces, tom: "dano", vezes: porParte ? dano.partes : 1,
      ...(impacto.fixo ? { fixo: impacto.fixo } : {}), ...(impacto.partes.length ? { partes: impacto.partes } : {}),
      ...(ignoraRD ? { ignoraRD } : {}),
      ...automacoesDaRolagem(calc, dano, "impacto"),
    });
    if (dano.porRodada) {
      const pulso = fixoDaRolagem(dano, dano.porRodada, { impacto: false });
      out.push({
        rotulo: "Por Rodada", dados: dano.porRodada, faces: dano.faces, tom: "dano", vezes: 1, continuacao: true,
        ...(pulso.fixo ? { fixo: pulso.fixo } : {}), ...(pulso.partes.length ? { partes: pulso.partes } : {}),
        ...automacoesDaRolagem(calc, dano, "pulso"),
      });
    }
  }
  if (cura) {
    out.push(...rolagensDeCura(cura, cura.dados, cura.temporaria ? "PV Temporário" : "Cura"));
    if (cura.porRodada) out.push(...rolagensDeCura(cura, cura.porRodada, "Cura por Rodada", { continuacao: true }));
  }
  if (liberacao?.temCompra) {
    if (dano && liberacao.dadosDano > dano.dados) {
      // O liberado é outro extrato (`liberacao.calc`), com as marcas da Liberação Máxima.
      const danoL = liberacao.calc?.dano ?? dano;
      const impactoL = fixoDaRolagem(danoL, liberacao.dadosDano, { impacto: true });
      const ignoraRDL = ignoraRDDe(danoL);
      out.push({
        rotulo: "Liberação Máxima", dados: liberacao.dadosDano, faces: dano.faces, tom: "dano", vezes: 1,
        ...(impactoL.fixo ? { fixo: impactoL.fixo } : {}), ...(impactoL.partes.length ? { partes: impactoL.partes } : {}),
        ...(ignoraRDL ? { ignoraRD: ignoraRDL } : {}),
        ...(liberacao.calc?.dano ? automacoesDaRolagem(calc, danoL, "liberacao") : {}),
      });
    }
    if (liberacao.dadosCura > (cura?.dados ?? 0)) {
      const curaLiberada = liberacao.calc?.cura ?? cura ?? { faces: calc.dano?.faces ?? 8 };
      out.push(...rolagensDeCura(curaLiberada, liberacao.dadosCura, "Liberação Máxima (Cura)", { curaLiberada: true }));
    }
  }
  return out;
}

function duracaoTexto(calc) {
  if (calc.acao === "reacao") return "Até o Gatilho";
  const partes = [];
  if (calc.duracao.duradouro) partes.push(`${calc.duracao.duradouro.rodadas} Rodadas${calc.duracao.duradouro.concentracao ? " (Concentração)" : ""}`);
  if (calc.duracao.sustentado) partes.push(`Sustentado, ${calc.duracao.sustentado.manutencao} PE por Rodada${calc.duracao.sustentado.concentracao ? " (Concentração)" : ""}`);
  return partes.length ? partes.join(" e ") : "Imediata";
}

/* O que da linha depende da mesa (P6): Ciclagem, Esplendor, Supremacia e a Ofensiva Irrestrita. */
const CAMPOS_DE_MESA = ["valor", "rolagens", "ignoraRD", "danoFixoFeitico"];
const PROPRIEDADES_DE_MESA = ["valor", "penetracao"];

/**
 * A linha da mesa guardando o que ela seria sem mesa, quando as duas diferem. A Inscrição
 * congela os parâmetros do Feitiço, e o bônus de uma conjuração não viaja nela.
 */
export function comLinhaSemMesaEcl(linha, semMesa) {
  const recorte = (l) => ({
    ...Object.fromEntries(CAMPOS_DE_MESA.map((k) => [k, l[k]])),
    propriedades: l.propriedades.filter((p) => PROPRIEDADES_DE_MESA.includes(p.id)),
  });
  return JSON.stringify(recorte(linha)) === JSON.stringify(recorte(semMesa)) ? linha : { ...linha, semMesa: recorte(semMesa) };
}

/** A linha sem nada da mesa. Sem diferença, a própria linha. */
export function linhaSemMesaEcl(linha) {
  if (!linha?.semMesa) return linha;
  const { semMesa, ...resto } = linha;
  const { propriedades, ...campos } = semMesa;
  const trocadas = new Map(propriedades.map((p) => [p.id, p]));
  return {
    ...resto, ...campos,
    propriedades: resto.propriedades.flatMap((p) => (PROPRIEDADES_DE_MESA.includes(p.id)
      ? (trocadas.has(p.id) ? [trocadas.get(p.id)] : []) : [p])),
  };
}

export function linhaDoFeiticoEcl(calc, { cd: cdBase = null, partesCd = null } = {}) {
  const f = calc.feitico;
  const passivo = f.natureza === "passivo";
  // A CD do Feitiço: a de Feitiço da ficha mais a de classe daquele Feitiço (Especialista, Intrusão).
  const cdExtra = calc.cdClasse?.total ?? 0;
  const cd = cdBase != null ? cdBase + cdExtra : null;
  const cdFeitico = cd != null ? {
    total: cd,
    partes: [...(partesCd?.length ? partesCd : [{ label: "CD de Feitiço", valor: cdBase }]), ...(calc.cdClasse?.partes ?? [])],
  } : null;
  const ignoraRD = calc.dano?.ignoraRD?.total ? calc.dano.ignoraRD : null;
  const { valor, rotulo } = valorPrincipal(calc);
  const efeitosTexto = calc.efeitos.map((e) => `${textoDoEfeitoEcl(e)} (${ROTULO_ALVO[e.alvo] ?? e.alvo})`).join(", ");
  const temTR = calc.dano?.resolucao !== "ataque" && (calc.dano || calc.condicoes.length || calc.efeitos.some((e) => e.sentido === "debuff"));
  const propriedades = passivo ? [
    { id: "valor", nome: rotulo, valor },
    { id: "natureza", nome: "Passivo", valor: { permanente: "Permanente", condicional: "Condicional", semiativo: "Semiativo" }[f.passivo.modo] },
    { id: "efeitos", nome: "Efeitos", valor: efeitosTexto || null },
    { id: "usos", nome: "Usos", valor: calc.usosSemiativo != null ? `${calc.usosSemiativo} por ${{ cena: "Cena", descanso: "Descanso Longo", interludio: "Interlúdio" }[f.passivo.recarga]}` : null },
    { id: "gatilho", nome: "Gatilho", valor: f.passivo.gatilho || null },
    { id: "requisitos", nome: "Condição", valor: f.passivo.requisitos.map((r) => `${r.texto || "Requisito"} (${ROTULO_REQ[r.dificuldade]})`).join(", ") || null },
  ] : [
    { id: "valor", nome: rotulo, valor },
    { id: "conjuracao", nome: "Conjuração", valor: ROTULO_ACAO[calc.acao] ?? null },
    { id: "alcance", nome: "Alcance", valor: calc.entrega.alcance?.texto ?? null },
    { id: "area", nome: "Área", valor: calc.entrega.area?.texto ?? null },
    { id: "alvo", nome: "Alvos", valor: calc.entrega.multiplos ? [
      calc.entrega.multiplos.alvos && `${calc.entrega.multiplos.alvos} Alvos`,
      calc.entrega.multiplos.disparos && `${calc.entrega.multiplos.disparos} Disparos`,
      calc.entrega.multiplos.areas && `${calc.entrega.multiplos.areas} Áreas`,
    ].filter(Boolean).join(", ") : null },
    { id: "duracao", nome: "Duração", valor: duracaoTexto(calc) },
    { id: "resolucao", nome: "Resolução", valor: calc.dano ? (calc.dano.resolucao === "ataque" ? "Jogada de Ataque" : `Teste de ${calc.dano.trLabel ?? calc.dano.tr}${calc.dano.desvantagemTR ? " com Desvantagem" : ""}`) : null },
    { id: "cd", nome: "CD", valor: temTR && cd != null ? String(cd) : null },
    { id: "efeitos", nome: "Efeitos", valor: calc.dano || calc.cura ? efeitosTexto || null : calc.efeitos.slice(1).map((e) => textoDoEfeitoEcl(e)).join(", ") || null },
    { id: "condicoes", nome: "Condições", valor: calc.condicoes.map((c) => c.rotulo).join(", ") || null },
    { id: "vampirico", nome: "Vampírico", valor: calc.dano?.vampirico ? "Drena um Terço" : null },
    { id: "ignora", nome: "Ignora", valor: calc.dano?.ignorarResistencias ? "Resistências e RD Redutível" : null },
    { id: "penetracao", nome: "Ignora RD", valor: ignoraRD ? String(ignoraRD.total) : null, partes: ignoraRD?.partes },
    { id: "preparado", nome: "Preparado", valor: calc.pePreparado ? `${calc.pePreparado.total} PE` : null, partes: calc.pePreparado?.partes },
    { id: "morte", nome: "Morte Direta", valor: calc.dano?.morteDireta ? "Sim" : null },
    { id: "requisitos", nome: "Requisitos", valor: f.requisitos.map((r) => `${r.texto || "Requisito"} (${ROTULO_REQ[r.dificuldade]})`).join(", ") || null },
    { id: "desgaste", nome: "Desgaste", valor: [f.fadiga && `${f.fadiga} de Fadiga`, f.exaustao && `${f.exaustao} de Exaustão`].filter(Boolean).join(" e ") || null },
    { id: "liberacao", nome: "Liberação Máxima", valor: calc.liberacao?.temCompra
      ? `${calc.liberacao.pe.total} PE (+${calc.liberacao.peExtraPago ?? calc.liberacao.peExtra}), ${calc.liberacao.fadiga} de Fadiga` : null,
    partes: calc.liberacao?.temCompra ? calc.liberacao.pe.partes : undefined },
    { id: "recarga", nome: "Recarga", valor: calc.recarga != null ? `${calc.recarga} Rodadas` : null },
  ];
  return {
    id: f.id,
    nome: f.nome || "",
    tipo: tipoDaLinha(calc),
    edicao: "eclesiastes",
    nivel: passivo ? null : f.nd,
    nd: passivo ? null : f.nd,
    nivelLabel: passivo ? "Passivo" : `ND ${f.nd}`,
    acertoDelta: !passivo && calc.dano?.resolucao === "ataque" ? 0 : null,
    custoPE: calc.pe?.total ?? null,
    custoPEBase: calc.peBruto ?? calc.pe?.total ?? null,
    custoPETexto: null,
    reducoesCustoPE: (calc.pe?.partes ?? []).filter((p) => p.valor < 0 && !p.suplantado && p.label !== "Custo Mínimo")
      .map((p) => ({ fonte: p.label, valor: -p.valor })),
    partesCustoPE: calc.pe?.partes ?? [],
    // A camada de classe, para a Ficha, o Encontro e o rolador (P5 e P6).
    cdFeitico,
    ignoraRD,
    danoFixoFeitico: calc.dano?.fixo?.total ? calc.dano.fixo : null,
    custoPEPreparado: calc.pePreparado?.total ?? null,
    partesCustoPEPreparado: calc.pePreparado?.partes ?? null,
    /* A Fadiga que a Liberação Máxima dá ao conjurar, para o contador do P3 (`somaFadigaEcl`). A
       Liberação Refinada (-1) e a Transcendente (+1) são usos do P5 que já mexem no contador, e por
       isso ficam fora daqui. */
    fadigaLiberacao: calc.liberacao ? {
      total: calc.liberacao.fadiga,
      partes: [{ label: `Liberação Máxima (${calc.liberacao.peExtra} PE Adicionais)`, valor: calc.liberacao.fadiga }],
    } : null,
    beneficiosOrigem: null,
    valor,
    valorLabel: rotulo,
    descricao: f.descricao || "",
    conjuracaoTexto: "",
    propriedades: propriedades.filter((p) => p.valor != null && p.valor !== ""),
    variacao: false,
    marcial: false,
    tipoLabel: passivo ? "Passivo" : { comum: "Feitiço", destrutivo: "Destrutivo", cataclismico: "Cataclísmico" }[f.tipo],
    ataque: null,
    tecnicaMaxima: f.tecnicaMaxima && !passivo ? { identidade: true, oficial: true, legacy: false, escala: "max", inicioRecarga: "aoUsar", recarga: calc.recarga } : null,
    liberacao: null,
    consomeEstado: null,
    ritual: null,
    rolagens: passivo ? [] : rolagensEcl(calc),
    custoVidaAtivacao: null,
    custoVidaAtual: null,
    custoVidaDisponivel: null,
    custoPeMaximo: null,
    avisos: [...calc.bloqueios, ...calc.avisos],
  };
}
