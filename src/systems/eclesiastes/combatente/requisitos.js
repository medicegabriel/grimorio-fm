import { ID_TALENTO_ATAQUE_EXTRA_ECL, ID_TALENTO_SURTO_ECL } from "../pacotes-nativos";

export const chaveCombatente = (texto) => String(texto).normalize("NFD").replace(/\p{M}/gu, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const linhagensAlternativas = {
  esgrima: "esgrimista", exploracao: "explorador", armadilhas: "armadilheiro", posturas: "mestre de posturas",
};

const afinidades = {
  Duelista: ["Extensão do Corpo", "Valentão", "En Garde", "Sincronia Perfeita", "Duelista Escudado"],
  Bucaneiro: ["Ataque Acrobático", "Corte Ágil", "Passo Entre Ameaças", "Dança de Evasão", "Passo Fluido", "Evasão", "Equilíbrio Sob Pressão"],
  Esgrimista: ["Desafiar a Sorte", "Equilíbrio Sob Pressão", "Escaramuçador", "Mobilidade Incessante", "Evasão", "Esquiva Sagaz", "Manobra Dupla"],
  Assassino: ["Último Sangue", "Crítico Melhorado", "Crítico Aperfeiçoado", "Crítico Potente", "Camuflagem"],
  Arqueiro: ["Marca da Presa", "Espreitar", "Olho do Falcão", "Ponto Fraco", "Posicionamento Ameaçador", "Disparos Sincronizados"],
  Pistoleiro: ["Olhos de Águia", "Mira Destrutiva", "Disparos Sincronizados", "Tiro de Abate"],
  Caçador: ["Arqueiro", "Tiro Trespassante", "Tiro de Abate", "Rastreador", "Ímpeto"],
  Explorador: ["Escalada Tática", "Equilíbrio Sob Pressão", "Disfarce Operacional"],
  Armadilheiro: ["Investigador de Áreas Amaldiçoadas", "Bombardeiro Furtivo", "Veneno Potente", "Veneno Persistente", "Mestre Envenenador"],
  Envenenador: ["Armadilheiro", "Armadilha com Preparado", "Bombardeiro Furtivo"],
  "Duas Armas": ["Esgrima de Duas Lâminas", "Arremessos Potentes"],
  "Mestre de Armas": ["Extensão do Corpo", "Sincronia Perfeita", "Arsenal Cíclico", "Técnicas de Saque"],
  "Arsenal Cíclico": ["Extensão do Corpo", "Ambidestria", "Golpes Potentes"],
  Investidas: ["Ímpeto", "Aríete Implacável", "Ataque Acrobático", "Técnicas da Força"],
  "Mestre de Posturas": ["En Garde"],
  Guardião: ["Castigo de Ferro", "Muralha Intransponível", "Torre Inabalável", "Provocação Petulante", "Lâminas Guardiãs", "Investida Defensiva", "Firmeza de Espírito", "Postura da Lua", "Postura da Terra"],
  Resiliência: ["Evasão", "Bloqueio Brutal", "Especialização em Armadura", "Postura da Terra"],
  Estrategista: ["Oportunismo", "Olhos nas Costas", "Golpe de Raspão"],
};

const porAfinidade = new Map(Object.entries(afinidades).map(([linhagem, poderes]) =>
  [chaveCombatente(linhagem), poderes.map(chaveCombatente)]));

export function pertenceALinhagem(poder, linhagem) {
  const chave = chaveCombatente(linhagem);
  const grupo = linhagensAlternativas[chave] ?? chave;
  const nome = chaveCombatente(poder.nome).replace(/^postura de combate /, "");
  return chaveCombatente(poder.linhagem) === grupo || !!porAfinidade.get(grupo)?.includes(nome);
}

const numeros = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3 };
const atributos = "forca|destreza|constituicao|inteligencia|sabedoria|presenca";
const tiposEquipamento = new Map([
  ["escudo", "escudo"], ["escudo empunhado", "escudo"], ["arma corpo a corpo de duas maos", "duasMaos"],
  ["armadura pesada", "armaduraPesada"], ["duas armas de grupos diferentes", "armasDeGruposDiferentes"],
]);

export function requisitosCombatente(texto, idsPorNome) {
  const encontrarIds = (resto) => {
    const direta = idsPorNome.get(chaveCombatente(resto));
    if (direta) return [direta];
    const nomes = resto.split(/\s+ou\s+/i);
    for (let fim = nomes.length - 1; fim >= 1; fim--) {
      const primeiro = idsPorNome.get(chaveCombatente(nomes.slice(0, fim).join(" ou ")));
      const restoIds = primeiro && encontrarIds(nomes.slice(fim).join(" ou "));
      if (restoIds?.length) return [primeiro, ...restoIds];
    }
    return [];
  };

  const requisitos = [];
  const antecedentes = [];
  for (const trecho of texto.replace(/\.$/, "").split(/;\s*/)) {
    const chave = chaveCombatente(trecho.replaceAll(",", " ou ").replaceAll("/", " ou "));
    if (!chave || /^(acesso geral|\d+ nivel)$/.test(chave)) continue;
    if (chave === "ataque extra") {
      requisitos.push({ tipo: "talento", id: ID_TALENTO_ATAQUE_EXTRA_ECL, nome: "Ataque Extra" });
      continue;
    }
    if (chave === "talento surto de acao") {
      requisitos.push({ tipo: "talento", id: ID_TALENTO_SURTO_ECL, nome: "Surto de Ação" });
      continue;
    }
    const ids = encontrarIds(trecho);
    if (ids.length) {
      antecedentes.push(...ids);
      requisitos.push({ tipo: "cmbEclPoder", ids, label: trecho });
      if (ids.length === 1 && ids[0] === "ecl_cmb_c088") {
        requisitos.push({ tipo: "pericia", pericia: "feiticaria", nivel: "treinado" });
      }
      continue;
    }
    const atributo = new RegExp(`^(${atributos}) (\\d+)$`).exec(chave);
    if (atributo) {
      requisitos.push({ tipo: "atributo", attr: atributo[1], valor: Number(atributo[2]) });
      continue;
    }
    const treino = /^(treinado|mestre) em (.+)$/.exec(chave);
    if (treino) {
      const [, nivel, pericias] = treino;
      for (const pericia of pericias.split(" e ")) {
        if (pericia === "oficio alquimista") requisitos.push({ tipo: "oficio", nome: "Alquimista", nivel });
        else if (["luta", "pontaria", "iniciativa"].includes(pericia)) requisitos.push({ tipo: "cmbEclTreino", pericia, nivel });
        else requisitos.push({ tipo: "pericia", pericia, nivel });
      }
      continue;
    }
    const grupo = /^(mais )?(um|dois|tres) poder(?:es)? de (.+)$/.exec(chave);
    if (grupo) {
      requisitos.push({ tipo: "cmbEclLinhagens", qtd: numeros[grupo[2]], linhagens: grupo[3].split(/(?:\s+ou\s+|\s*\/\s*)/),
        excluirNomes: !!grupo[1], label: trecho });
      continue;
    }
    if (/^(ao menos )?(uma|duas|tres) posturas?( conhecidas?)?$/.test(chave)) {
      const quantidade = chave.match(/\b(uma|duas|tres)\b/)[1];
      requisitos.push({ tipo: "cmbEclPosturas", qtd: numeros[quantidade], label: trecho });
      continue;
    }
    const posturasOuLinhagem = /^(uma|duas) posturas?( conhecidas?)? ou poder(?:es)? de (.+)$/.exec(chave);
    if (posturasOuLinhagem) {
      requisitos.push({ tipo: "cmbEclPosturas", qtd: numeros[posturasOuLinhagem[1]], linhagem: posturasOuLinhagem[3], label: trecho });
      continue;
    }
    if (tiposEquipamento.has(chave)) requisitos.push({ tipo: "cmbEclEquipamento", chave: tiposEquipamento.get(chave), label: trecho });
    else if (chave === "uma armadilha escolhida" || chave === "dois modelos de armadilha") {
      requisitos.push({ tipo: "cmbEclArmadilha", qtd: chave.startsWith("dois") ? 2 : 1, label: trecho });
    }
    else requisitos.push({ tipo: "nota", texto: trecho });
  }
  return requisitos.map((r) => r.excluirNomes ? { ...r, excluir: antecedentes } : r);
}

export function avaliarRequisitoCombatente(requisito, ctx, catalogo) {
  const escolhidas = new Set(ctx.escolhidas ?? []);
  const poderes = [...escolhidas].map((id) => catalogo[id]).filter((p) => p?.tipo === "nivel"
    && !p.aprimoramento && p.id !== ctx.habilidadeId);
  const resposta = (ok, label = requisito.label, verificavel = true) => ({ ok, label, verificavel });
  switch (requisito.tipo) {
    case "cmbEclPoder":
      return resposta(requisito.ids.some((id) => escolhidas.has(id)));
    case "cmbEclLinhagens":
      return resposta(poderes.filter((p) => !requisito.excluir?.includes(p.id)
        && requisito.linhagens.some((l) => pertenceALinhagem(p, l))).length >= requisito.qtd);
    case "cmbEclPosturas":
      return resposta(poderes.filter((p) => p.postura || (requisito.linhagem
        && requisito.linhagem.split(/\s+ou\s+/).some((linhagem) => pertenceALinhagem(p, linhagem)))).length >= requisito.qtd);
    case "cmbEclArmadilha":
      return resposta(poderes.filter((p) => /^Armadilha:/.test(p.nome)).length >= (requisito.qtd ?? 1));
    case "cmbEclEquipamento":
      return resposta(ctx.equipamentoCombatente?.[requisito.chave] ?? true, requisito.label, !!ctx.equipamentoCombatente);
    case "cmbEclTreino": {
      const chave = { luta: "corpo", pontaria: "distancia", iniciativa: "iniciativa" }[requisito.pericia];
      const treino = ctx.treinosCombatente?.[chave];
      return resposta(treino ?? true, `Treinado em ${requisito.pericia === "iniciativa" ? "Iniciativa" : requisito.pericia === "luta" ? "Corpo a Corpo" : "Ataque a Distância"}`,
        typeof treino === "boolean");
    }
    default: return null;
  }
}
