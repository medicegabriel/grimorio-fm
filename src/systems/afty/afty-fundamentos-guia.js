// Guia de Fundamentos Amaldiçoados, PDF fornecido em 2026-11-08.
// SHA-256 e limites de integração registrados em docs/afty-fundamentos-guia.md.
// Divergências do PDF resolvidas pelo autor em 2026-11-08.
export const ITENS_POR_BT_FUNDAMENTO = 5;
export const NIVEIS_APTIDAO_FUNDAMENTO = Object.freeze([1, 5, 9, 13]);
export function quantidadeItensFundamento(bt) {
  const valor = Number(bt);
  return Number.isFinite(valor) ? Math.max(0, valor) * ITENS_POR_BT_FUNDAMENTO : 0;
}

export const FUNDAMENTOS_GUIA = [
  ["aptidao", "Aptidão", 1, 4],
  ["nivelAptidao", "Nível de Aptidão", 2, 4],
  ["dominio", "Expansão de Domínio", 2, 4],
  ["itens", "Quantidade de Itens", 2, 5],
  ["shikigami", "Shikigami de Técnica", 2, 5],
  ["equipamento", "Equipamento de Técnica", 1, 6],
  ["oficio", "Ofício ou Criação", 1, 2],
  ["acumulos", "Acúmulos", 2, 7],
  ["terreno", "Terreno Favorito", 2, 8],
  ["tipoDano", "Tipo de Dano", 1, 6],
  ["condicao", "Tipo de Condição", 3, 6],
  ["anularFisico", "Anular Danos Não Mentais", 2, 9],
  ["anularMental", "Anular Danos Mentais", 2, 9],
  ["bonusInteiro", "Benefício de BT inteiro", 1, 10],
  ["bonusMetade", "Benefício de metade do BT", 1, 10],
  ["copia", "Cópia", 2, 10],
  ["aleatoriedade", "Aleatoriedade", 4, 11],
  ["transformacao", "Transformação", 2, 12],
  ["invocacaoDefinitiva", "Invocação Definitiva", 4, 2],
  ["verAlma", "Ver Traçado da Alma", 2, 2],
  ["compreenderAlma", "Compreender o Traçado da Alma", 2, 2],
  ["critico", "Crítico", 2, 2],
  ["teletransporte", "Movimento de Teletransporte ou dobra Espacial", 3, 3],
].map(([id, nome, custo, pagina]) => ({ id, nome, custo, pagina }));

export const BONUS_FUNDAMENTO = [
  { id: "bonusPericia", nome: "Perícia", grupo: "bonusInteiro", alvo: "pericia" },
  { id: "rdTipo", nome: "RD por tipo", grupo: "bonusInteiro", alvo: "tipoDano" },
  { id: "movimento", nome: "Deslocamento", grupo: "bonusInteiro" },
  { id: "danoBonus", nome: "Dano fixo", grupo: "bonusInteiro", alvo: "fonte" },
  { id: "bonusAcerto", nome: "Acerto", grupo: "bonusMetade", alvo: "ataque" },
  { id: "cdFeitico", nome: "CD de Feitiço", grupo: "bonusMetade" },
  { id: "bonusTR", nome: "Teste de Resistência", grupo: "bonusMetade", alvo: "tr" },
  { id: "defesa", nome: "Defesa", grupo: "bonusMetade" },
];

export const TERRENO_FUNDAMENTO = {
  2: { area: 4.5, profundidade: 9, pe: 2 },
  3: { area: 6, profundidade: 12, pe: 4 },
  4: { area: 9, profundidade: 15, pe: 6 },
  5: { area: 12, profundidade: 18, pe: 8 },
  6: { area: 18, profundidade: 21, pe: 10 },
};

// Não transforma escolhas narrativas em imunidades ou concessões irrestritas.
// Efeitos compilados não são gravados no editor livre, evitando duplicação.
export function resolverFundamentoGuia(guia, nivel = 1) {
  const escolhas = Array.isArray(guia?.escolhas) ? guia.escolhas : [];
  const avisos = [];
  const efeitos = [];
  let pontos = 0;
  for (const [i, escolha] of escolhas.entries()) {
    const def = FUNDAMENTOS_GUIA.find((d) => d.id === escolha?.tipo);
    if (!def) { avisos.push(`Escolha ${i + 1}: fundamento desconhecido`); continue; }
    pontos += def.custo;
    const aviso = (texto) => avisos.push(`${def.nome}: ${texto}`);
    if (def.id.startsWith("bonus")) {
      const bonus = Array.isArray(escolha.bonus) ? escolha.bonus : [];
      const quantidade = def.id === "bonusInteiro" && escolha.dividir ? 2 : 1;
      if (bonus.length !== quantidade) { aviso(`selecione ${quantidade} benefício(s)`); continue; }
      const pendentes = [];
      for (const b of bonus) {
        const regra = BONUS_FUNDAMENTO.find((r) => r.id === b.canal && r.grupo === def.id);
        if (!regra || (regra.alvo && !String(b.alvo ?? "").trim())) {
          aviso("benefício ou alvo incompleto"); continue;
        }
        pendentes.push({ canal: regra.id, ...(regra.alvo ? { alvo: b.alvo } : {}),
          expr: def.id === "bonusMetade" || quantidade === 2 ? "piso(bt / 2)" : "bt" });
      }
      if (quantidade === 2 && bonus[0].canal === bonus[1].canal && bonus[0].alvo === bonus[1].alvo) {
        aviso("escolha dois benefícios diferentes"); continue;
      }
      if (pendentes.length === quantidade) efeitos.push(...pendentes);
    } else if (def.id === "critico") {
      const alvo = String(escolha.alvo ?? "").trim();
      if (!alvo || ["arma", "feitico"].includes(alvo) || /^(cat|grupo|prop|tipo|feitico):/.test(alvo)) {
        aviso("selecione uma única arma ou o ataque desarmado");
      } else {
        const valor = Number(nivel >= 9) + Number(nivel >= 15);
        if (valor) efeitos.push({ canal: "margemCritico", alvo, expr: String(valor) });
      }
    } else {
      if (!String(escolha.detalhes ?? "").trim()) aviso("definição pendente");
      aviso("execução específica não automatizada por esta seleção");
    }
    if (def.id === "compreenderAlma" && !escolhas.some((e) => e?.tipo === "verAlma")) aviso("requer Ver Traçado da Alma");
    if (def.id === "invocacaoDefinitiva" && !escolha.restricaoMecamaru) aviso("requer Restrição do Mecamaru");
  }
  if (pontos > 4) avisos.unshift(`Orçamento excedido: ${pontos}/4 pontos. Bônus do guia suspensos`);
  return { pontos, restantes: 4 - pontos, avisos, efeitos: pontos > 4 ? [] : efeitos };
}
